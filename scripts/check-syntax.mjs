// Valida a sintaxe dos arquivos do runtime como ES modules (o navegador os carrega assim).
// `node --check arquivo.js` NÃO serve: fora de um pacote "type":"module" ele pode aceitar
// código que o navegador recusa. Uso: node scripts/check-syntax.mjs
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const files = readdirSync('.').filter(f => /\.(js|mjs)$/.test(f)).concat(
  readdirSync('cloudflare-worker/src').map(f => `cloudflare-worker/src/${f}`),
  ['scripts/prepare-capacitor.mjs']
);
let failed = 0;
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  try {
    if (file === 'sw.js') new vm.Script(source, { filename: file });         // service worker clássico
    else new vm.SourceTextModule(source, { identifier: file });             // ES module
    console.log(`OK   ${file}`);
  } catch (err) {
    failed++;
    console.log(`FAIL ${file}: ${err.message}`);
  }
}
if (failed) { console.error(`${failed} arquivo(s) com erro de sintaxe.`); process.exit(1); }
