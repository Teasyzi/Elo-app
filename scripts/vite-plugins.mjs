// Plugins do build do Elo (Vite).
// - eloServiceWorker: gera sw.js a partir de src/sw.js com a lista real de arquivos (com hash).
// - eloAndroidBuild: injeta a versão do APK (lida do Gradle) no index.html e na distribuição Android.
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const SW_TEMPLATE = new URL('../src/sw.js', import.meta.url);
const WEB_VERSION_PATTERN = /const ELO_WEB_VERSION\s*=\s*['"]([^'"]+)['"]/;

export function readWebVersion() {
  const app = readFileSync(new URL('../src/core/version.js', import.meta.url), 'utf8');
  const version = app.match(WEB_VERSION_PATTERN)?.[1];
  if (!version) throw new Error('ELO_WEB_VERSION não encontrado em src/core/version.js');
  return version;
}

export function readAndroidVersion() {
  const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
  const versionCode = Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1] || 0);
  const versionName = gradle.match(/\bversionName\s+["']([^"']+)["']/)?.[1] || '';
  if (!versionCode || !versionName) throw new Error('Não foi possível ler versionCode/versionName de android/app/build.gradle');
  return { versionName, versionCode };
}

// Arquivos estáticos (public/) que entram no cache inicial do Service Worker.
const PUBLIC_CORE = ['./manifest.json', './icons/icon-192.png', './icons/icon-512.png'];

export function eloServiceWorker() {
  const template = () => readFileSync(SW_TEMPLATE, 'utf8');
  return {
    name: 'elo-service-worker',
    // No dev server o SW real atrapalharia o HMR (cache de /@vite/*). Servimos um SW que se desregistra.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/sw.js') return next();
        res.setHeader('Content-Type', 'text/javascript');
        res.end("self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',event=>event.waitUntil(self.registration.unregister()));\n");
      });
    },
    generateBundle(_options, bundle) {
      // Só JS/CSS do app; fontes e imagens do bundle entram no cache sob demanda (fetch handler).
      const hashed = Object.values(bundle)
        .map(item => item.fileName)
        .filter(name => /\.(?:js|css)$/.test(name))
        .sort()
        .map(name => `./${name}`);
      const core = ['./', './index.html', ...hashed, ...PUBLIC_CORE];
      const digest = createHash('sha256').update(core.join('\n')).digest('hex').slice(0, 8);
      const cache = `elo-v${readWebVersion().replace(/\./g, '-')}-${digest}`;
      const source = template()
        .replace('__ELO_SW_CACHE__', JSON.stringify(cache))
        .replace('__ELO_SW_CORE__', JSON.stringify(core, null, 2));
      if (source.includes('__ELO_SW_')) throw new Error('src/sw.js: marcador do build não substituído');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    }
  };
}

// Arquivos que precisam continuar na RAIZ do repositório e também sair no build.
// android-version.json: APKs instalados leem raw.githubusercontent.com/Teasyzi/Elo-app/main/android-version.json,
// e a web/PWA lê ./android-version.json. Mover o arquivo quebraria a atualização dos APKs antigos.
const ROOT_FILES = ['android-version.json'];

export function eloRootFiles() {
  const read = name => readFileSync(new URL(`../${name}`, import.meta.url));
  return {
    name: 'elo-root-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split('?')[0].replace(/^\//, '');
        if (!ROOT_FILES.includes(name)) return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(read(name));
      });
    },
    generateBundle() {
      for (const name of ROOT_FILES) this.emitFile({ type: 'asset', fileName: name, source: read(name) });
    }
  };
}

// Nomes que podem ser ícones: `ph-nome` ou qualquer texto entre aspas (há `ph-${item.icon}`, com o
// nome guardado num catálogo). Um nome a mais só custa uma linha de CSS; um a menos some da tela.
export function phosphorIconNames(root = new URL('../', import.meta.url)) {
  const files = ['src', 'shared'].flatMap(dir => readdirSync(new URL(`${dir}/`, root), { recursive: true, withFileTypes: true })
    .filter(f => f.isFile() && /\.(?:m?js|css|html)$/.test(f.name)).map(f => join(f.parentPath, f.name)));
  const names = new Set();
  for (const file of [...files, new URL('index.html', root)]) {
    for (const [, prefixed, quoted] of readFileSync(file, 'utf8').matchAll(/\bph-([a-z][a-z0-9-]*)|(?<=['"`])([a-z][a-z0-9-]*)(?=['"`])/g)) names.add(prefixed || quoted);
  }
  return names;
}

// O CSS do Phosphor declara woff2, woff, ttf e svg (~9 MB no total). Todo navegador/WebView
// suportado usa woff2, então só ele entra no bundle (e no APK). Das 1.530 regras de ícone de cada
// peso ficam só as que o app cita.
export function eloPhosphorWoff2() {
  let used = null;
  return {
    name: 'elo-phosphor-woff2',
    enforce: 'pre',
    buildStart() { used = phosphorIconNames(); },
    transform(code, id) {
      if (!/@phosphor-icons[\\/]web[\\/]src[\\/][a-z]+[\\/]style\.css$/.test(id)) return null;
      const next = code.replace(/src:\s*url\("(\.\/[^"]+\.woff2)"\) format\("woff2"\),[^;]*;/g, 'src: url("$1") format("woff2");');
      if (next === code) throw new Error(`@font-face do Phosphor mudou de formato: ${id}`);
      // No servidor de desenvolvimento ficam todos: um ícone novo aparece sem reiniciar.
      if (this.environment?.mode === 'dev') return next;
      let rules = 0, kept = 0;
      const slim = next.replace(/\.ph(?:-[a-z]+)?\.ph-([a-z0-9-]+):before\s*\{[^}]*\}\s*/g, (rule, name) => { rules++; if (!used.has(name)) return ''; kept++; return rule; });
      if (rules < 1000 || !kept) throw new Error(`As regras de ícone do Phosphor mudaram de formato: ${id}`);
      return slim;
    }
  };
}

const ANDROID_RELEASE_PATTERN = /const ANDROID_RELEASE = \{ versionName: '[^']+', versionCode: \d+ \};/;

export function eloAndroidBuild() {
  const { versionName, versionCode } = readAndroidVersion();
  const buildInfo = `window.__ELO_BUILD_INFO__ = Object.freeze({ android: Object.freeze({ versionName: ${JSON.stringify(versionName)}, versionCode: ${versionCode} }) });`;
  return {
    name: 'elo-android-build',
    // O comparador de atualização precisa conhecer a versão REAL empacotada no APK.
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/src/android/android-distribution-v36-12.js')) return null;
      if (!ANDROID_RELEASE_PATTERN.test(code)) throw new Error('ANDROID_RELEASE não encontrado em android-distribution-v36-12.js');
      return code.replace(ANDROID_RELEASE_PATTERN, `const ANDROID_RELEASE = { versionName: '${versionName}', versionCode: ${versionCode} };`);
    },
    // O Gradle é a fonte de verdade da versão do APK: o runtime nativo lê window.__ELO_BUILD_INFO__.
    transformIndexHtml() {
      return [{ tag: 'script', children: buildInfo, injectTo: 'head' }];
    }
  };
}
