// Recanto do Elo: as casas por fora, modeladas e pintadas no Blender (scripts/blender/houses.py).
//
// Uso: node scripts/recanto-houses.mjs [casa]   (Blender: ver scripts/blender/run.mjs). ELO_DRAFT=1 faz uma prova rápida.
//
// Grava public/recanto/models/houses/<casa>.glb. Cada nó é uma parte (top, porch, post, frame, leaf, window) com a malha
// de cada material: detail (quadro de textura da casa), glass (o mesmo quadro, aceso à noite), roof e wall (azulejos que
// se repetem). No alfa das texturas, 1 é cor própria e 0,5 é "pinta com a cor do casal"; _TINT diz qual: 0 nenhuma, 1 telhado,
// 2 parede, 3 porta. _LIGHT é a luz de contato dos azulejos. extras: onde sai a fumaça (smoke), ficam os lampiões
// (lamps) e as colunas da porta (posts).

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { blender, draft } from './blender/run.mjs';
import { RECANTO_HOUSE_IDS } from '../shared/recanto-house.js';

const OUT = resolve('public/recanto/models/houses'), filter = process.argv[2] || '';
const ERROR = 0.004; // desvio máximo ao reduzir os triângulos (m)
const TINTS = [null, 'roof', 'wall', 'door'];

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const reduce = piece => {
    const count = piece.position.length / 3, detail = new Float32Array(count * 6);
    for (let v = 0; v < count; v++) detail.set([...piece.normal.slice(v * 3, v * 3 + 3), ...piece.uv.slice(v * 2, v * 2 + 2), piece.light?.[v] || 1], v * 6);
    return MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(piece.index), new Float32Array(piece.position), 3, detail, 6, [0.05, 0.05, 0.05, 1, 1, 0.06], null, 6, ERROR, ['ErrorAbsolute'])[0];
};

await mkdir(OUT, { recursive: true });
for (const id of RECANTO_HOUSE_IDS) {
    if (filter && filter !== id) continue;
    await blender('houses.py', id, [1024, draft ? 4 : 48], async base => {
        const { pieces, extras } = JSON.parse(await readFile(`${base}.json`, 'utf8'));
        const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buffer = doc.createBuffer(), scene = doc.createScene(id);
        doc.createExtension(EXTTextureWebP).setRequired(true);
        const texture = async (name, file) => doc.createTexture(name).setMimeType('image/webp').setImage(await sharp(file).webp({ quality: 86, alphaQuality: 90, smartSubsample: true, effort: 6 }).toBuffer());
        const paint = await texture('paint', `${base}.png`), materials = {
            detail: doc.createMaterial('detail').setBaseColorTexture(paint), glass: doc.createMaterial('glass').setBaseColorTexture(paint),
            roof: doc.createMaterial('roof').setBaseColorTexture(await texture('roof', `${base}-roof.png`)), wall: doc.createMaterial('wall').setBaseColorTexture(await texture('wall', `${base}-wall.png`))
        };
        const nodes = new Map();
        for (const piece of pieces) {
            const material = piece.kind === 'tile' ? piece.tint : piece.kind, key = `${piece.part}/${material}`;
            if (!nodes.has(key)) nodes.set(key, { position: [], normal: [], uv: [], tint: [], light: [], index: [] });
            const g = nodes.get(key), moved = new Map();
            reduce(piece).forEach(v => {
                if (!moved.has(v)) {
                    moved.set(v, g.tint.length);
                    g.position.push(...piece.position.slice(v * 3, v * 3 + 3)); g.normal.push(...piece.normal.slice(v * 3, v * 3 + 3)); g.uv.push(...piece.uv.slice(v * 2, v * 2 + 2));
                    g.tint.push(Math.max(0, TINTS.indexOf(piece.tint))); g.light.push(piece.light ? Math.round(piece.light[v] * 255) : 255);
                }
                g.index.push(moved.get(v));
            });
        }
        let triangles = 0;
        const parts = new Map();
        for (const [key, g] of nodes) {
            const [part, material] = key.split('/'), accessor = (type, array, normalized = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
            const prim = doc.createPrimitive().setMaterial(materials[material]).setIndices(accessor('SCALAR', new Uint32Array(g.index)))
                .setAttribute('POSITION', accessor('VEC3', new Float32Array(g.position))).setAttribute('NORMAL', accessor('VEC3', new Float32Array(g.normal))).setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(g.uv)))
                .setAttribute('_TINT', accessor('SCALAR', new Uint8Array(g.tint))).setAttribute('_LIGHT', accessor('SCALAR', new Uint8Array(g.light)));
            if (!parts.has(part)) { const node = doc.createNode(part); scene.addChild(node); parts.set(part, node); }
            parts.get(part).addChild(doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(prim)));
            triangles += g.index.length / 3;
        }
        scene.setExtras(extras);
        await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 9 }));
        doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
        const bytes = await io.writeBinary(doc);
        await writeFile(join(OUT, `${id}.glb`), bytes);
        console.log(`${id}.glb`.padEnd(16), `${Math.round(bytes.byteLength / 1024)} KB`.padStart(7), `${triangles} triângulos`, [...nodes].map(([k, g]) => `${k} ${g.index.length / 3}`).join(', '));
    });
}
