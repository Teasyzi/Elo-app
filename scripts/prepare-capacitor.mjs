// Gera www/ para o Capacitor com o build do Vite (`--mode android`).
// O Gradle é a fonte de verdade da versão: o plugin eloAndroidBuild (scripts/vite-plugins.mjs)
// injeta window.__ELO_BUILD_INFO__ no index.html e o ANDROID_RELEASE na distribuição Android.
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { build } from 'vite';
import { readAndroidVersion } from './vite-plugins.mjs';

const { versionName, versionCode } = readAndroidVersion();

await build({ mode: 'android', logLevel: 'warn' });

const required = ['index.html', 'sw.js', 'manifest.json', '404.html', 'android-version.json', 'icons/icon-192.png', 'icons/icon-512.png'];
for (const file of required) {
  if (!existsSync(`www/${file}`)) throw new Error(`Asset obrigatório ausente no APK: www/${file}`);
}

const models = await readdir('www/recanto/models/elo');
if (models.some(file => /^skin-.*\.glb$/.test(file))) throw new Error('Modelos sob demanda entraram no APK.');
if (!models.includes('m-anims.glb') || !existsSync('www/recanto/skins/m-knight.webp')) {
  throw new Error('O APK deve conter o avatar básico e as fotos do catálogo.');
}

const nativeIndex = await readFile('www/index.html', 'utf8');
if (!nativeIndex.includes(`versionCode: ${versionCode}`)) throw new Error('window.__ELO_BUILD_INFO__ não foi injetado em www/index.html');

const assets = await readdir('www/assets');
const distribution = assets.find(name => /^android-distribution-v36-12-.+\.js$/.test(name));
if (!distribution) throw new Error('Chunk da distribuição Android ausente em www/assets');
const distributionSource = await readFile(`www/assets/${distribution}`, 'utf8');
if (!distributionSource.includes(versionName)) throw new Error(`ANDROID_RELEASE do APK não recebeu a versão ${versionName}`);

console.log(`Web assets gerados em ./www pelo Vite (Android ${versionName} · versionCode ${versionCode}).`);
console.log(`${assets.length} arquivos em www/assets.`);
