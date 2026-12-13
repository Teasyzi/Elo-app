// Recanto do Elo: gera os modelos do boneco próprio do jogo (cabeças, cabelos, barbas, óculos, roupas e skins).
//
// Uso: node scripts/recanto-characters.mjs [filtro]   (ex.: "head-long", "f-dress", "skin-king"; sem filtro gera
// tudo, em vários processos ao mesmo tempo)
//
// Tudo é modelado por código em scripts/characters/ (sem arquivos de terceiros) e gravado comprimido em
// public/recanto/models/elo/. Cada arquivo traz as malhas em metros, na pose de ligação, com ossos e pesos
// (índices na ordem de BONES, em rig.mjs), o atributo _TONE (o número da cor na paleta gravada em extras.tones) e
// _CLOTH: sombra de contato, distância da costura e onde a estampa pega (prints.mjs). A estampa vai como textura. O jogo (src/recanto/character-elo.js) junta as peças e pinta com as cores do avatar.
// Nas skins (skin-<tema>[-m|-f].glb), extras.base e extras.hides dizem o que fazer com a cabeça do avatar.
// As animações e o esqueleto saem de scripts/recanto-characters-anims.mjs.

import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { polygonize } from './characters/sdf.mjs';
import { BONES, JOINTS, NECK_DROP, WEIGHTS, bodyToWorld, headToWorld } from './characters/rig.mjs';
import { BEARDS, HEADS, headPiece, skull } from './characters/head.mjs';
import { MORE } from './characters/hair-more.mjs';
import { GLASSES } from './characters/glasses.mjs';
import { outfitPieces } from './characters/outfits.mjs';
import { BASES, skinKit } from './characters/skin-kit.mjs';
import { SKINS } from './characters/skins.mjs';
import { PAINTED } from './characters/painted.mjs';
import { HEAD_SHADE, bakePrints, openness } from './characters/prints.mjs';
import { kit } from './characters/outfits.mjs';
import { ELO_FACE, ELO_HEADS_BY_BODY, ELO_OUTFITS } from '../src/recanto/elo-catalog.js';

const OUT = resolve('public/recanto/models/elo');
const shard = /^(\d+)\/(\d+)$/.exec(process.env.ELO_SHARD || ''); // "2/6": este processo faz um arquivo a cada seis
const filter = process.argv[2] || '';
const ERROR = 0.003;      // desvio máximo ao reduzir os triângulos (m)
const SKIN = 1.2;         // peso da mudança de osso nessa conta
const SHADE = 0.03;       // peso da sombra de contato nessa conta
const SEAM = 0.03;        // até onde a distância da costura é gravada (m)
const HIDDEN = 0.014;     // o que está mais fundo que isso dentro de outra peça não aparece: sai da malha
const FACE_FRONT = 0.04;  // o rosto pintado cobre a frente da cabeça (z maior que isto)

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

// Espaço de desenho → proporção final, com as normais corrigidas pelo esticado de cada eixo.
const toWorld = (mesh, piece, weights) => {
    const isHead = piece.weight === undefined, map = isHead || piece.weight === 'veil' ? headToWorld : bodyToWorld;
    const { position: P, normal: N } = mesh, E = 0.004;
    for (let i = 0; i < P.length; i += 3) {
        const p = [P[i], P[i + 1], P[i + 2]], q = map(p), n = [N[i], N[i + 1], N[i + 2]];
        for (let a = 0; a < 3; a++) { const moved = [...p]; moved[a] += E; n[a] /= Math.max(0.2, (map(moved)[a] - q[a]) / E); }
        // O pescoço desce junto com a cabeça, na medida em que segue os ossos dela.
        if (piece.weight === 'neck') { const k = weights[i / 3].filter(([b]) => b !== 'Chest').reduce((s, [, w]) => s + w, 0); for (let a = 0; a < 3; a++) q[a] += NECK_DROP[a] * k; }
        const l = Math.hypot(...n) || 1;
        for (let a = 0; a < 3; a++) { P[i + a] = q[a]; N[i + a] = n[a] / l; }
    }
};

// Peça → malha final: tira o que fica escondido dentro das outras, leva para a proporção e reduz.
const buildPiece = (piece, others, ease, shade) => {
    // A maioria é volume (shape); os óculos já trazem a malha pronta.
    const mesh = piece.mesh ? piece.mesh() : polygonize(piece.shape, piece.min, piece.max, piece.cell), P = mesh.position, count = P.length / 3;
    const hidden = new Uint8Array(count), front = new Uint8Array(count), weights = new Array(count), uv = new Float32Array(count * 2);
    const weigh = WEIGHTS[piece.weight || 'head'];
    for (let v = 0; v < count; v++) {
        const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
        hidden[v] = !piece.mesh && others.some(o => o.shape?.(x, y, z) < -HIDDEN) ? 1 : 0;
        front[v] = piece.face && z > FACE_FRONT ? 1 : 0;
        uv.set(mesh.uv ? mesh.uv.subarray(v * 2, v * 2 + 2) : [(x - ELO_FACE.x) / ELO_FACE.size, (y - ELO_FACE.y) / ELO_FACE.size].map(k => Math.max(0, Math.min(1, k))), v * 2);
        const list = weigh(x, y, z).filter(([, w]) => w > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((s, [, w]) => s + w, 0);
        weights[v] = list.map(([b, w]) => [b, w / sum]);
    }
    // Tecido: sombra de contato, distância até a costura e onde a estampa pega.
    const cloth = new Float32Array(count * 3), light = shade && !piece.mesh && openness(shade, piece);
    for (let v = 0; v < count; v++) {
        const p = P.subarray(v * 3, v * 3 + 3);
        cloth.set([light ? light(...p, ...mesh.normal.subarray(v * 3, v * 3 + 3)) : 1, piece.seam ? Math.max(-1, Math.min(1, piece.seam(...p) / SEAM)) : 1, piece.printable ? piece.printable(...p) : 0], v * 3);
    }
    toWorld(mesh, piece, weights);
    if (piece.mesh) return { mesh, weights, uv, cloth, face: new Uint32Array(), rest: mesh.index };
    // O rosto e o resto da cabeça são reduzidos separados, com a costura entre eles travada.
    const split = { face: [], rest: [] }, side = new Uint8Array(count);
    for (let t = 0; t < mesh.index.length; t += 3) {
        const tri = mesh.index.subarray(t, t + 3);
        if (tri.every(v => hidden[v])) continue;
        const isFace = tri.every(v => front[v]);
        (isFace ? split.face : split.rest).push(...tri);
        tri.forEach(v => { side[v] |= isFace ? 1 : 2; });
    }
    // Para o redutor, o que muda de osso também é detalhe: junto da normal vai o centro dos ossos de cada ponto.
    const detail = new Float32Array(count * 6);
    for (let v = 0; v < count; v++) {
        const centre = a => weights[v].reduce((s, [b, w]) => s + JOINTS[b][a] * w, 0);
        detail.set([...mesh.normal.subarray(v * 3, v * 3 + 3), centre(0), centre(1), cloth[v * 3]], v * 6);
    }
    const locked = side.map(s => (s === 3 ? 1 : 0));
    const reduce = index => (index.length ? MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index), P, 3, detail, 6, [0.35, 0.35, 0.35, SKIN, SKIN, SHADE], locked, Math.min(36, index.length), (piece.error || ERROR) * ease, ['ErrorAbsolute'])[0] : new Uint32Array());
    return { mesh, weights, uv, cloth, face: reduce(split.face), rest: reduce(split.rest) };
};

const tones = [];
const toneOf = ({ color, weight, fx, lens, fur }) => {
    const [slot, shift = 0, base] = Array.isArray(color) ? color : [color];
    const tone = slot.startsWith('#') ? { hex: slot } : { slot, ...(shift ? { shift } : {}), ...(base ? { base } : {}) };
    if (weight === 'skirt' || weight === 'cape') tone.sway = 1; // a barra da saia e a capa balançam
    if (fur) tone.fur = 1; // pelúcia
    if (lens) tone.lens = lens; // quanto a lente cobre embaixo e em cima
    if (fx) tone.fx = fx; // 'metal' ou 'glow' (aceso até de noite)
    const key = JSON.stringify(tone), found = tones.findIndex(t => JSON.stringify(t) === key);
    return found >= 0 ? found : tones.push(tone) - 1;
};

await mkdir(OUT, { recursive: true });
let total = 0, turn = 0;
const write = async (file, make, extras = {}) => {
    if (filter && !file.includes(filter)) return;
    if (shard && turn++ % Number(shard[2]) !== Number(shard[1])) return;
    const made = make(), pieces = made.filter(p => !p.decal);
    const skin = file.startsWith('skin-'); // são muitas: um pouco mais leves que o avatar
    tones.length = 0;
    const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buffer = doc.createBuffer(), scene = doc.createScene(file), nodes = new Map();
    const node = name => {
        if (!nodes.has(name)) nodes.set(name, { position: [], normal: [], joints: [], weights: [], tone: [], uv: [], cloth: [], index: [] });
        return nodes.get(name);
    };
    let triangles = 0;
    const dressed = pieces.some(p => p.part), occluders = dressed ? [HEAD_SHADE] : [];
    pieces.forEach((piece, i) => {
        // Só esconde o que está dentro de peças da mesma parte: no jogo dá para misturar a parte de cima de uma
        // roupa com a de baixo de outra.
        const built = buildPiece(piece, [...pieces.filter((p, j) => j !== i && p.part === piece.part), ...(piece.part === 'over' ? [{ shape: skull }] : [])], skin ? 1.3 : 1, dressed && [...pieces.filter(p => p !== piece), ...(piece.part === 'over' ? [] : occluders)]), tone = toneOf(piece);
        for (const [name, index] of [['face', built.face], [piece.part || 'head', built.rest]]) {
            if (!index.length) continue;
            const g = node(name), moved = new Map();
            index.forEach(v => {
                if (!moved.has(v)) {
                    moved.set(v, g.tone.length);
                    g.position.push(...built.mesh.position.subarray(v * 3, v * 3 + 3)); g.normal.push(...built.mesh.normal.subarray(v * 3, v * 3 + 3)); g.tone.push(tone); g.uv.push(...built.uv.subarray(v * 2, v * 2 + 2));
                    const [open, seam, print] = built.cloth.subarray(v * 3, v * 3 + 3); g.cloth.push(Math.round(open * 255), Math.round((seam * 0.5 + 0.5) * 255), Math.round((print * 0.5 + 0.5) * 254), 0);
                    for (let q = 0; q < 4; q++) { const [bone, w] = built.weights[v][q] || ['Root', 0]; g.joints.push(BONES.indexOf(bone)); g.weights.push(w); }
                }
                g.index.push(moved.get(v));
            });
            triangles += index.length / 3;
        }
    });
    const prints = await bakePrints(made.filter(p => p.decal).map(p => p.decal), pieces, kit(/^f-|-f$/.test(file) ? 'f' : 'm').k.torso(0));
    const material = prints && doc.createMaterial('prints').setBaseColorTexture(doc.createTexture('prints').setMimeType('image/webp').setImage(prints));
    if (prints) doc.createExtension(EXTTextureWebP).setRequired(true);
    for (const [name, g] of nodes) {
        const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
        const prim = doc.createPrimitive().setIndices(accessor('SCALAR', new Uint16Array(g.index)))
            .setAttribute('POSITION', accessor('VEC3', new Float32Array(g.position))).setAttribute('NORMAL', accessor('VEC3', new Float32Array(g.normal)))
            .setAttribute('JOINTS_0', accessor('VEC4', new Uint8Array(g.joints))).setAttribute('WEIGHTS_0', accessor('VEC4', new Float32Array(g.weights)))
            .setAttribute('_TONE', accessor('SCALAR', new Uint8Array(g.tone)));
        if (dressed) prim.setAttribute('_CLOTH', accessor('VEC4', new Uint8Array(g.cloth)));
        if (material) prim.setMaterial(material);
        if (name === 'face' || name === 'lens') prim.setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(g.uv)));
        scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
    }
    scene.setExtras({ tones: [...tones], ...extras });
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|WEIGHTS_0|TEXCOORD_0)$/, quantizePosition: skin ? 12 : 14, quantizeNormal: skin ? 8 : 10, quantizeWeight: 8 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    const bytes = await io.writeBinary(doc);
    await writeFile(join(OUT, `${file}.glb`), bytes);
    total += bytes.byteLength;
    console.log(`${file}.glb`.padEnd(26), `${Math.round(bytes.byteLength / 1024)} KB`.padStart(7), `${triangles} triângulos`);
};

if (!filter && !shard) {
    const n = Math.max(1, Math.min(8, availableParallelism() - 2));
    const codes = await Promise.all(Array.from({ length: n }, (_, i) => new Promise(done => spawn(process.execPath, ['--no-warnings', process.argv[1]], { env: { ...process.env, ELO_SHARD: `${i}/${n}` }, stdio: 'inherit' }).on('close', done))));
    process.exit(codes.some(Boolean) ? 1 : 0);
}
for (const [name, make] of Object.entries({ ...HEADS, ...MORE })) {
    for (const body of ELO_HEADS_BY_BODY.has(name) ? ['m', 'f'] : ['']) await write(`head-${name}${body && `-${body}`}`, () => [headPiece(), ...make(body)]);
}
for (const [name, make] of Object.entries(BEARDS)) await write(`beard-${name}`, make);
for (const [name, make] of Object.entries(GLASSES)) await write(`glasses-${name}`, make);
for (const body of ['m', 'f']) for (const name of ELO_OUTFITS[body]) await write(`${body}-${name}`, () => outfitPieces(body, name));
for (const [name, make] of Object.entries(BASES)) await write(`base-${name}`, make);
for (const [name, { both, make }] of Object.entries(SKINS)) {
    if (PAINTED[name] || PAINTED[name + '-m']) continue;
    for (const body of both ? ['m', 'f'] : ['']) { const extras = {}; await write(`skin-${name}${body && `-${body}`}`, () => { const kit = skinKit(body || 'm'); make(kit.k); Object.assign(extras, kit.extras); return kit.finish(); }, extras); }
}
console.log(`Total: ${Math.round(total / 1024)} KB`);
