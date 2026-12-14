// Abre o APK pronto no Edge/Chrome do PC e confere se ele chega à tela de login.
// Usa os arquivos de dentro do APK e a mesma ponte do Capacitor, na mesma ordem em que o Android
// a injeta. O `npm run build` e os testes de unidade não passam por esse caminho.
// Uso: npm run android:check [-- caminho/do/app.apk]
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { readAndroidVersion } from './vite-plugins.mjs';

const BUILT = 'android/app/build/outputs/apk/release/app-release.apk';
const apk = process.argv[2] ?? BUILT;
const ORIGIN = 'https://localhost';
const LIMIT = 15000;
const BROWSERS = [
  process.env.ELO_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome'
];
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', woff2: 'font/woff2', png: 'image/png', webp: 'image/webp' };

function readZip(file) {
  const data = readFileSync(file);
  const end = data.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  const entries = new Map();
  let at = data.readUInt32LE(end + 16);
  for (let left = data.readUInt16LE(end + 10); left > 0; left--) {
    const nameSize = data.readUInt16LE(at + 28);
    const name = data.toString('utf8', at + 46, at + 46 + nameSize);
    const local = data.readUInt32LE(at + 42);
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    const body = data.subarray(start, start + data.readUInt32LE(at + 20));
    const packed = data.readUInt16LE(at + 10) === 8;
    entries.set(name, () => packed ? inflateRawSync(body) : body);
    at += 46 + nameSize + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
  }
  return entries;
}

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith('.java') ? [join(dir, entry.name)] : []);

// Mesmo formato do JSExport.java do Capacitor: addListener devolve só { remove }, sem Promise.
function pluginScript() {
  const sources = [
    'android/app/src/main/java',
    'node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor/plugin',
    'node_modules/@capacitor/push-notifications/android/src/main/java',
    'node_modules/@capacitor-firebase/authentication/android/src/main/java'
  ].flatMap(walk).map(file => readFileSync(file, 'utf8'));
  const headers = [];
  const lines = sources.flatMap(source => {
    const plugin = source.match(/@CapacitorPlugin\b([\s\S]*?)public class (\w+)/);
    if (!plugin) return [];
    const id = plugin[1].match(/\bname\s*=\s*"([^"]+)"/)?.[1] ?? plugin[2];
    const methods = [...source.matchAll(/@PluginMethod(?:\(([^)]*)\))?\s+(?:@\w+(?:\([^)]*\))?\s+)*public (?:synchronized )?void (\w+)\(/g)]
      .map(([, options = '', name]) => ({ name, rtype: options.match(/RETURN_(\w+)/)?.[1].toLowerCase() ?? 'promise' }));
    headers.push({ name: id, methods });
    const plain = JSON.stringify(id);
    return [
      `(w => { const t = w.Capacitor.Plugins[${plain}] = {};`,
      `t.addListener = (event, callback) => w.Capacitor.addListener(${plain}, event, callback);`,
      ...methods.map(({ name, rtype }) => rtype === 'promise'
        ? `t.${name} = options => w.Capacitor.nativePromise(${plain}, '${name}', options);`
        : `t.${name} = (options, callback) => w.Capacitor.nativeCallback(${plain}, '${name}', options, callback);`),
      '})(window);'
    ];
  });
  return lines.join('\n') + `\nwindow.Capacitor.PluginHeaders = ${JSON.stringify(headers)};`;
}

async function openBrowser() {
  const path = BROWSERS.find(file => file && existsSync(file));
  if (!path) throw new Error('Edge ou Chrome não encontrado. Informe o caminho em ELO_BROWSER.');
  const profile = mkdtempSync(join(tmpdir(), 'elo-apk-'));
  const child = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=393,851', 'about:blank']);
  const port = await new Promise((resolve, reject) => {
    child.stderr.on('data', chunk => { const found = String(chunk).match(/127\.0\.0\.1:(\d+)/); if (found) resolve(found[1]); });
    child.once('exit', code => reject(new Error(`O navegador fechou ao abrir (código ${code}).`)));
  });
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  const waiting = new Map(), listeners = new Map();
  let last = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = waiting.get(message.id);
      waiting.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    } else listeners.get(message.sessionId)?.(message.method, message.params);
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    waiting.set(++last, { resolve, reject });
    socket.send(JSON.stringify({ id: last, method, params, sessionId }));
  });
  return {
    send, listeners,
    async close() {
      const gone = new Promise(resolve => child.once('exit', resolve));
      await send('Browser.close').catch(() => {});
      await gone;
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  };
}

const files = readZip(apk);
const text = name => files.get(name)().toString('utf8');
const version = JSON.parse(text('assets/public/index.html').match(/android: Object\.freeze\((\{[^}]+\})\)/)[1].replace(/(\w+):(?=\s)/g, '"$1":'));
const bridge = [
  'window.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {} };',
  `window.WEBVIEW_SERVER_URL = '${ORIGIN}';`,
  `window.androidBridge = { postMessage(raw) {
    const call = JSON.parse(raw);
    if (call.methodName === 'addListener') return;
    setTimeout(() => window.Capacitor.fromNative({ callbackId: call.callbackId, pluginId: call.pluginId, methodName: call.methodName, success: true, data: {} }));
  } };`,
  text('assets/native-bridge.js'),
  pluginScript()
].join('\n\n');

const manifest = { available: true, versionName: 'teste', versionCode: version.versionCode + 1, downloadUrl: 'https://example.com/elo.apk', sha256: 'a'.repeat(64) };
// `manifest` ausente: sem internet. `null`: o servidor nunca responde.
const SCENES = [
  { name: 'sem internet', expect: 'login' },
  { name: 'servidor sem resposta', manifest: null, expect: 'login' },
  { name: 'atualização opcional', manifest: { ...manifest, minimumVersionCode: 0 }, expect: 'login' },
  { name: 'atualização obrigatória', manifest: { ...manifest, minimumVersionCode: manifest.versionCode }, expect: 'bloqueio' }
];

async function run(browser, scene) {
  const { browserContextId } = await browser.send('Target.createBrowserContext');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  const errors = [];
  browser.listeners.set(sessionId, (method, params) => {
    if (method === 'Runtime.exceptionThrown') {
      const { exceptionDetails: error } = params;
      errors.push(error.exception?.description ?? error.text);
    }
    if (method !== 'Fetch.requestPaused') return;
    const { requestId, request } = params;
    const url = new URL(request.url);
    const reply = (status, body, type) => send('Fetch.fulfillRequest', {
      requestId, responseCode: status, body: Buffer.from(body).toString('base64'),
      responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Access-Control-Allow-Origin', value: '*' }]
    }).catch(() => {});
    if (url.origin === ORIGIN) {
      const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
      const file = files.get(`assets/public/${name}`);
      reply(file ? 200 : 404, file?.() ?? '', TYPES[name.split('.').pop()] ?? 'application/octet-stream');
    } else if (url.pathname.endsWith('/android-version.json') && 'manifest' in scene) {
      if (scene.manifest) reply(200, JSON.stringify(scene.manifest), 'application/json');
    } else send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => {});
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: 'http*' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: bridge });
  await send('Page.navigate', { url: ORIGIN + '/' });

  const started = Date.now();
  let screen = 'carregando';
  while (Date.now() - started < LIMIT && (screen === 'carregando' || errors.length === 0 && screen !== scene.expect)) {
    await new Promise(resolve => setTimeout(resolve, 200));
    const { result } = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
      const shown = id => { const node = document.getElementById(id); return !!node && !node.classList.contains('hidden'); };
      if (document.querySelector('.elo-update-required[open]')) return 'bloqueio';
      return !shown('loading-screen') && shown('auth-screen') ? 'login' : 'carregando';
    })()` });
    screen = result.value;
  }
  await browser.send('Target.disposeBrowserContext', { browserContextId });
  browser.listeners.delete(sessionId);
  const ok = screen === scene.expect && errors.length === 0;
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${scene.name}: ${screen} em ${((Date.now() - started) / 1000).toFixed(1)} s`);
  errors.forEach(error => console.log(`      ${error.split('\n').slice(0, 3).join('\n      ')}`));
  return ok;
}

console.log(`${apk} · ${version.versionName} (${version.versionCode})`);
if (apk === BUILT && version.versionCode !== readAndroidVersion().versionCode) throw new Error('O APK é de uma geração antiga. Rode npm run android:release.');
const browser = await openBrowser();
let failed = 0;
try {
  for (const scene of SCENES) if (!await run(browser, scene)) failed++;
} finally {
  await browser.close();
}
if (failed) {
  console.error(`O APK não passou em ${failed} de ${SCENES.length} aberturas. Não publique este arquivo.`);
  process.exitCode = 1;
} else {
  const data = readFileSync(apk);
  console.log(`O APK abre até o login.\nsha256: ${createHash('sha256').update(data).digest('hex').toUpperCase()}\nsizeBytes: ${data.length}`);
}
