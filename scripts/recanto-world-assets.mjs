// Recanto do Elo: prepara o cenário do jogo a partir dos pacotes do Quaternius (CC0).
//
// Uso: node scripts/recanto-world-assets.mjs <pasta de trabalho>
// Espera dentro da pasta:
//   crops/  → OBJ + MTL do "Ultimate Crops Pack" (pasta OBJ do zip)
//   farm/   → OBJ + MTL do "Farm Buildings Pack" (pasta OBJ do zip)
//   nature/ → glTF + texturas do "Stylized Nature MegaKit" (pastas glTF e Textures do zip)
//   interior/ → OBJ + MTL do "Ultimate House Interior Pack" e do "Furniture Pack" (pastas OBJ dos zips)
// Só um arquivo: node scripts/recanto-world-assets.mjs <pasta> interior
//
// Gera em public/recanto/models/ quatro arquivos, cada um com vários modelos lado a lado
// (cada modelo é um nó com o nome original, ex.: "Carrot_3", "Well", "CommonTree_2"):
//   crops.glb, farm.glb, nature.glb, interior.glb
// Os OBJ só têm cores (sem texturas); as texturas da natureza são reduzidas para 256 px em WebP.

import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, mergeDocuments, prune, textureCompress, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const SRC = resolve(process.argv[2] || '../assets-work');
const ONLY = process.argv[3] || '';
const wants = name => !ONLY || ONLY === name;
const OUT = resolve('public/recanto/models');

// Culturas do jogo (shared/recanto.js): estágios 1–4 crescendo, "Crop" (o produto) e "Harvested" (pé colhido, nem todas têm).
const CROPS = ['Lettuce', 'Carrot', 'Tomato', 'Watermelon', 'Corn', 'Pumpkin', 'Beet', 'Mushroom', 'Wheat', 'BushBerries', 'Rice'];
const CROP_PARTS = ['1', '2', '3', '4', 'Crop', 'Harvested'];
const FARM = ['Well', 'Fence', 'Fence2', 'Silo', 'SmallBarn', 'Barn', 'Windmill', 'WaterTower', 'ChickenCoop', 'OpenBarn'];
const NATURE = [
    'CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5',
    'Pine_1', 'Pine_2', 'Pine_3', 'Bush_Common', 'Bush_Common_Flowers',
    'Flower_3_Group', 'Flower_4_Group', 'Fern_1', 'Plant_1_Big', 'Mushroom_Common',
    'Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3', 'Pebble_Round_1', 'Pebble_Round_2',
    'RockPath_Round_Wide', 'RockPath_Round_Small_1', 'Grass_Common_Short', 'Grass_Wispy_Short', 'Clover_1'
];

// Casa por dentro (shared/recanto-house.js): móveis + portas e janelas das paredes.
const INTERIOR = [
    'Bed_Single', 'BedDouble', 'Bed_King', 'Bed_Bunk', 'NightStand_1', 'NightStand_3', 'Drawer_1', 'Drawer_4', 'Closet', 'Desk',
    'Couch_Small2', 'Couch_Medium1', 'Couch_Large1', 'Couch_L', 'Sofa2', 'Table_RoundSmall', 'Chair_1', 'Chair_3', 'Bookshelf', 'Shelf_Small1', 'Fireplace',
    'Kitchen_Fridge', 'Kitchen_Oven', 'Kitchen_Sink', 'Kitchen_2Drawers', 'Kitchen_Cabinet1', 'Table_RoundLarge', 'Stool', 'Trashcan_Cylindric',
    'Bathroom_Toilet2', 'Bathroom_Sink', 'Bathroom_Bathtub', 'Bathroom_Shower1', 'Bathroom_WashingMachine',
    'Carpet_1', 'Carpet_2', 'Carpet_Round', 'Houseplant_3', 'Houseplant_6', 'Houseplant_7', 'Houseplant_8',
    'Light_Floor1', 'Light_Floor3', 'Light_Stand1', 'Window_Large1', 'Window_Small1', 'Door_1'
];

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// ---------- OBJ + MTL → glTF (só cores, que é o que esses pacotes usam) ----------
const parseMtl = text => {
    const out = new Map();
    let current = null;
    text.split(/\r?\n/).forEach(line => {
        const [key, ...rest] = line.trim().split(/\s+/);
        if (key === 'newmtl') { current = rest.join(' '); out.set(current, [0.8, 0.8, 0.8]); }
        else if (key === 'Kd' && current) out.set(current, rest.slice(0, 3).map(Number));
    });
    return out;
};

const addObj = (doc, scene, name, objText, mtl, materials) => {
    const v = [], vn = [];
    const groups = new Map(); // material → { pos: [], nor: [] }
    let mat = 'Default';
    const group = () => { if (!groups.has(mat)) groups.set(mat, { pos: [], nor: [] }); return groups.get(mat); };
    objText.split(/\r?\n/).forEach(line => {
        const parts = line.trim().split(/\s+/);
        const key = parts[0];
        if (key === 'v') v.push(parts.slice(1, 4).map(Number));
        else if (key === 'vn') vn.push(parts.slice(1, 4).map(Number));
        else if (key === 'usemtl') mat = parts.slice(1).join(' ');
        else if (key === 'f') {
            const corners = parts.slice(1).map(c => {
                const [vi, , ni] = c.split('/');
                const p = v[Number(vi) - 1 < 0 ? v.length + Number(vi) : Number(vi) - 1];
                const n = ni ? vn[Number(ni) - 1 < 0 ? vn.length + Number(ni) : Number(ni) - 1] : null;
                return { p, n };
            });
            const g = group();
            for (let i = 1; i + 1 < corners.length; i++) {
                const tri = [corners[0], corners[i], corners[i + 1]];
                // Sem normal no OBJ: calcula a da face.
                let fn = null;
                if (tri.some(c => !c.n)) {
                    const [a, b, c] = tri.map(t => t.p);
                    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
                    fn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
                    const l = Math.hypot(...fn) || 1; fn = fn.map(x => x / l);
                }
                tri.forEach(c => { g.pos.push(...c.p); g.nor.push(...(c.n || fn)); });
            }
        }
    });
    const buffer = doc.getRoot().listBuffers()[0];
    const mesh = doc.createMesh(name);
    for (const [matName, g] of groups) {
        if (!g.pos.length) continue;
        if (!materials.has(matName)) {
            const [r, gg, b] = mtl.get(matName) || [0.8, 0.8, 0.8];
            materials.set(matName, doc.createMaterial(matName).setBaseColorFactor([r, gg, b, 1]).setRoughnessFactor(1).setMetallicFactor(0));
        }
        const prim = doc.createPrimitive()
            .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.pos)).setBuffer(buffer))
            .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.nor)).setBuffer(buffer))
            .setMaterial(materials.get(matName));
        mesh.addPrimitive(prim);
    }
    scene.addChild(doc.createNode(name).setMesh(mesh));
};

const buildFromObj = async (dir, names) => {
    const doc = new Document();
    doc.createBuffer();
    const scene = doc.createScene('Scene');
    const materials = new Map(); // materiais com o mesmo nome são compartilhados entre modelos
    for (const name of names) {
        const objText = await readFile(join(dir, `${name}.obj`), 'utf8');
        let mtl = new Map();
        try { mtl = parseMtl(await readFile(join(dir, `${name}.mtl`), 'utf8')); } catch (_) {}
        addObj(doc, scene, name, objText, mtl, materials);
    }
    return doc;
};

// ---------- glTF da natureza → um arquivo só ----------
const buildFromGltf = async (dir, names) => {
    const doc = new Document();
    const scene = doc.createScene('Scene');
    for (const name of names) {
        const src = await io.read(join(dir, `${name}.gltf`));
        const map = mergeDocuments(doc, src);
        const holder = doc.createNode(name);
        src.getRoot().listScenes().forEach(s => {
            const merged = map.get(s);
            merged.listChildren().forEach(child => holder.addChild(child));
            merged.dispose();
        });
        scene.addChild(holder);
    }
    await doc.transform(unpartition());
    return doc;
};

const write = async (doc, file, { textures = false } = {}) => {
    const steps = [dedup(), weld(), prune()];
    if (textures) steps.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256] }));
    steps.push(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    await doc.transform(...steps);
    const bytes = await io.writeBinary(doc);
    await writeFile(join(OUT, file), bytes);
    console.log(`${file.padEnd(14)} ${(bytes.byteLength / 1024).toFixed(0).padStart(6)} KB`);
};

if (wants('interior')) await write(await buildFromObj(join(SRC, 'interior'), INTERIOR), 'interior.glb');
if (ONLY && ONLY !== 'crops' && ONLY !== 'farm' && ONLY !== 'nature') process.exit(0);

const cropNames = CROPS.flatMap(c => CROP_PARTS.map(p => `${c}_${p}`)).filter(n => existsSync(join(SRC, 'crops', `${n}.obj`)));
if (wants('crops')) await write(await buildFromObj(join(SRC, 'crops'), cropNames), 'crops.glb');
if (wants('farm')) await write(await buildFromObj(join(SRC, 'farm'), FARM), 'farm.glb');
if (ONLY && ONLY !== 'nature') process.exit(0);

// Normais e texturas de rugosidade não são usadas (material Lambert): saem antes de comprimir.
const nature = await buildFromGltf(join(SRC, 'nature'), NATURE);
nature.getRoot().listMaterials().forEach(m => { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); });
await write(nature, 'nature.glb', { textures: true });
