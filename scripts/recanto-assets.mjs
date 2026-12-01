// Recanto do Elo: prepara os personagens do Quaternius (Ultimate Modular Men/Women, CC0) para o jogo.
//
// Uso: node scripts/recanto-assets.mjs <pasta com men/*.gltf e women/*.gltf>
// (extraídos de "Individual Characters/glTF" de cada pacote)
//
// Gera em public/recanto/models/:
//   - <m|f>-<roupa>.glb: só malhas + esqueleto, sem armas e sem animações, comprimido (meshopt);
//   - <m|f>-anims.glb: só as animações usadas no jogo, sem malhas.
// As animações ficam separadas porque todas as roupas do mesmo corpo usam o mesmo esqueleto.

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const SRC = resolve(process.argv[2] || '../assets-work');
const OUT = resolve('public/recanto/models');

// Roupas do jogo. King, Swat, Spacesuit, SciFi e Soldier são skins temáticas (compráveis, Fase 2).
const OUTFITS = {
    m: ['Farmer', 'Casual_2', 'Casual_Hoodie', 'Suit', 'Worker', 'Beach', 'Adventurer', 'Punk', 'King', 'Swat', 'Spacesuit'],
    f: ['Casual', 'Formal', 'Suit', 'Worker', 'Adventurer', 'Punk', 'Medieval', 'Witch', 'SciFi', 'Soldier']
};
const ANIMS_FROM = { m: 'Farmer', f: 'Casual' };
const ANIMS = ['Idle', 'Idle_Neutral', 'Walk', 'Run', 'Interact', 'Wave'];
const PROPS = /^(Pistol|Sword|Backpack)$/;

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const dirFor = body => join(SRC, body === 'm' ? 'men' : 'women');
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const compress = () => meshopt({ encoder: MeshoptEncoder, level: 'medium' });
// Apagar a animação não solta os samplers/canais (e seus dados): apaga tudo explicitamente.
const dropAnimation = a => { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose(); };

await mkdir(OUT, { recursive: true });
const report = [];

for (const body of ['m', 'f']) {
    for (const outfit of OUTFITS[body]) {
        const doc = await io.read(join(dirFor(body), `${outfit}.gltf`));
        const root = doc.getRoot();
        root.listNodes().filter(n => PROPS.test(n.getName())).forEach(n => n.dispose());
        root.listAnimations().forEach(dropAnimation);
        await doc.transform(prune(), dedup(), compress());
        const file = `${body}-${slug(outfit)}.glb`;
        const bytes = await io.writeBinary(doc);
        await writeFile(join(OUT, file), bytes);
        report.push([file, bytes.byteLength]);
    }

    const doc = await io.read(join(dirFor(body), `${ANIMS_FROM[body]}.gltf`));
    const root = doc.getRoot();
    root.listAnimations().filter(a => !ANIMS.includes(a.getName())).forEach(dropAnimation);
    root.listNodes().forEach(n => { if (n.getMesh()) { n.setMesh(null); n.setSkin(null); } });
    root.listNodes().filter(n => PROPS.test(n.getName())).forEach(n => n.dispose());
    await doc.transform(resample(), prune({ keepLeaves: true }), dedup(), compress());
    const file = `${body}-anims.glb`;
    const bytes = await io.writeBinary(doc);
    await writeFile(join(OUT, file), bytes);
    report.push([file, bytes.byteLength]);
}

let total = 0;
for (const [file, size] of report) { total += size; console.log(`${file.padEnd(24)} ${(size / 1024).toFixed(0).padStart(5)} KB`); }
console.log(`${'total'.padEnd(24)} ${(total / 1024).toFixed(0).padStart(5)} KB`);
