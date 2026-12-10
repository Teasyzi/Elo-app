// Recanto do Elo: modelos da Akai Ville (bloco E3).
//
// Uso: node scripts/recanto-vila.mjs <pasta assets-quaternius>
//   "Medieval Village Pack (poly.pizza)/glb" e "Animated Fish Bundle A (poly.pizza)/glb" (Quaternius, CC0,
//   baixados do poly.pizza). Gera public/recanto/models/vila.glb: um nó por modelo, com o nome do jogo
//   (VILA_MODELS abaixo), comprimido com meshopt. Carregado só na primeira ida à vila.

import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, textureCompress, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const SRC = resolve(process.argv[2] || '../assets-quaternius');
const OUT = resolve('public/recanto/models');
const VILLAGE = 'Medieval Village Pack (poly.pizza)/glb';
const FISH = 'Animated Fish Bundle A (poly.pizza)/glb';

// Nome no jogo ← arquivo.
const VILA_MODELS = {
    BellTower: [VILLAGE, 'Bell Tower'],
    Blacksmith: [VILLAGE, 'Blacksmith'],
    House2: [VILLAGE, 'Fantasy House-BH2XHWUNmF'],
    House3: [VILLAGE, 'Fantasy House-dcPho4SUA3'],
    Inn: [VILLAGE, 'Fantasy Inn'],
    Stable: [VILLAGE, 'Fantasy Stable'],
    Mill: [VILLAGE, 'Mill'],
    Stand1: [VILLAGE, 'Market Stand'],
    Stand2: [VILLAGE, 'Market Stand-DGIM5HGISb'],
    Well: [VILLAGE, 'Well'],
    Gazebo: [VILLAGE, 'Gazebo'],
    Cart: [VILLAGE, 'Cart'],
    Bonfire: [VILLAGE, 'Bonfire'],
    Cauldron: [VILLAGE, 'Cauldron'],
    Barrel: [VILLAGE, 'Barrel'],
    Crate: [VILLAGE, 'Crate'],
    Bench: [VILLAGE, 'Bench'],
    Fence: [VILLAGE, 'Fence'],
    Hay: [VILLAGE, 'Hay'],
    Bags: [VILLAGE, 'Bags'],
    Package: [VILLAGE, 'Package'],
    Dock: [FISH, 'Dock Long'],
    Boat: [FISH, 'Boat']
};

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const doc = new Document();
const scene = doc.createScene('Scene');
for (const [name, [dir, file]] of Object.entries(VILA_MODELS)) {
    const src = await io.read(join(SRC, dir, `${file}.glb`));
    src.getRoot().listAnimations().forEach(a => a.dispose());
    const map = mergeDocuments(doc, src);
    const holder = doc.createNode(name);
    src.getRoot().listScenes().forEach(s => {
        const merged = map.get(s);
        merged.listChildren().forEach(child => holder.addChild(child));
        merged.dispose();
    });
    scene.addChild(holder);
}
// Sem esqueletos nem animações (o barco e o píer vêm de um pacote animado).
doc.getRoot().listSkins().forEach(s => s.dispose());
doc.getRoot().listNodes().forEach(n => n.setSkin(null));
await doc.transform(
    unpartition(), dedup(), weld(), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256] }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
);
const bytes = await io.writeBinary(doc);
await writeFile(join(OUT, 'vila.glb'), bytes);
console.log(`vila.glb ${(bytes.byteLength / 1024).toFixed(0)} KB · ${Object.keys(VILA_MODELS).length} modelos`);
