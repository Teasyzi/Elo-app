// Recanto do Elo: prepara os animais do Quaternius (Ultimate Animated Animals, CC0) para o jogo.
//
// Uso: node scripts/recanto-animals.mjs <pasta com os .gltf do pacote>
// (pasta "glTF" do zip, ex.: ../assets-work/animals)
//
// Gera public/recanto/models/animal-<id>.glb: malha + esqueleto + só as animações usadas, comprimido (meshopt).

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const SRC = resolve(process.argv[2] || '../assets-work/animals');
const OUT = resolve('public/recanto/models');

const ANIMALS = { cow: 'Cow', alpaca: 'Alpaca' };
const ANIMS = ['Idle', 'Idle_2', 'Idle_Headlow', 'Walk', 'Gallop', 'Eating', 'Jump_toIdle', 'Idle_HitReact1'];

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const dropAnimation = a => { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose(); };

await mkdir(OUT, { recursive: true });
for (const [id, name] of Object.entries(ANIMALS)) {
    const doc = await io.read(join(SRC, `${name}.gltf`));
    doc.getRoot().listAnimations().filter(a => !ANIMS.includes(a.getName())).forEach(dropAnimation);
    await doc.transform(resample(), prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const bytes = await io.writeBinary(doc);
    await writeFile(join(OUT, `animal-${id}.glb`), bytes);
    console.log(`animal-${id}.glb`, `${Math.round(bytes.byteLength / 1024)} KB`);
}
