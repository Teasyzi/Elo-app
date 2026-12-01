// Valida a sintaxe dos arquivos do runtime como ES modules (o navegador os carrega assim).
// `node --check arquivo.js` NÃO serve: fora de um pacote "type":"module" ele pode aceitar
// código que o navegador recusa. Uso: node --experimental-vm-modules scripts/check-syntax.mjs
// O `npm run build` complementa: o Vite/Rollup falha em imports quebrados.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? walk(join(dir, entry.name)) : /\.(js|mjs)$/.test(entry.name) ? [join(dir, entry.name).replace(/\\/g, '/')] : []);

const files = [...walk('src'), ...walk('shared'), ...walk('cloudflare-worker/src'), ...walk('scripts'), 'vite.config.mjs'];
// O template do Service Worker é um script clássico com marcadores substituídos no build.
const SW_TEMPLATE = 'src/sw.js';
let failed = 0;
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  try {
    if (file === SW_TEMPLATE) new vm.Script(source.replace(/__ELO_SW_\w+__/g, 'null'), { filename: file });
    else new vm.SourceTextModule(source, { identifier: file });
    console.log(`OK   ${file}`);
  } catch (err) {
    failed++;
    console.log(`FAIL ${file}: ${err.message}`);
  }
}
if (failed) { console.error(`${failed} arquivo(s) com erro de sintaxe.`); process.exit(1); }
