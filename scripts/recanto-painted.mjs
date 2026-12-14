// Recanto do Elo: skins modeladas e pintadas no Blender (scripts/blender/).
//
// Uso: node scripts/recanto-painted.mjs [nome,nome...]   (Blender: ver scripts/blender/run.mjs). ELO_DRAFT=1 faz uma
// prova rápida, com a luz mais granulada; ELO_OUT=<pasta> grava fora de public/.
//
// O Blender modela em metros, na proporção do jogo, calcula luz de contato e quinas e pinta a textura. Aqui entram os
// ossos e pesos (os mesmos de rig.mjs), a redução das malhas e a gravação em public/recanto/models/elo/skin-*.glb (os
// moradores da vila, em npc-*.glb).
// extras.painted avisa o jogo (src/recanto/character-elo.js) que a cor vem da textura: no alfa, 1 é fosco, 0,5 é metal e
// daí para baixo, aceso. Peças de kind 'cosmos' viram céu estrelado em movimento; as da parte 'visor' são de vidro
// (kind 'visor:<quanto cobre>:<quanto espelha>').
// Peça com tint='skin' é pintada de branco, só com a sombra: o jogo multiplica pela cor de pele do avatar.

import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { BONES, JOINTS, WEIGHTS, bodyFromWorld } from './characters/rig.mjs';
import { blender, draft } from './blender/run.mjs';
import { COLLECTION, PAINTED, paintedFile } from './characters/painted.mjs';

const OUT = resolve(process.env.ELO_OUT || 'public/recanto/models/elo'), wanted = (process.argv[2] || '').split(',').filter(Boolean);
const ERROR = 0.0012, HEAD_ERROR = 0.0007; // desvio máximo ao reduzir os triângulos (m); a cabeça é o que a loja mostra de perto

const unknown = wanted.filter(name => !Object.hasOwn(PAINTED, name));
if (unknown.length) throw new Error('Modelo ausente no catálogo: ' + unknown.join(', '));
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

// Ossos de cada ponto: uma lista pronta ou a regra do boneco, que trabalha no espaço de desenho.
const weigh = (piece, p) => {
    const list = typeof piece.weight === 'string' ? WEIGHTS[piece.weight](...bodyFromWorld(p, piece.weight === 'neck')) : piece.weight;
    const kept = list.filter(([, w]) => w > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = kept.reduce((s, [, w]) => s + w, 0);
    return kept.map(([bone, w]) => [bone, w / sum]);
};

// Tira os triângulos que não mudam a forma; a normal, a textura e os ossos também contam.
const reduce = (piece, weights, error) => {
    const count = weights.length, P = new Float32Array(piece.position), detail = new Float32Array(count * 7);
    for (let v = 0; v < count; v++) {
        const centre = a => weights[v].reduce((s, [b, w]) => s + JOINTS[b][a] * w, 0);
        detail.set([...piece.normal.slice(v * 3, v * 3 + 3), ...piece.uv.slice(v * 2, v * 2 + 2), centre(0), centre(1)], v * 7);
    }
    return MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(piece.index), P, 3, detail, 7, [0.05, 0.05, 0.05, 0.5, 0.5, 0.6, 0.6], null, 12, error, ['ErrorAbsolute'])[0];
};

for (const [name, extras] of Object.entries(PAINTED)) {
    if (wanted.length && !wanted.includes(name)) continue;
    // Cortes da coleção usam atlas compacto, com filtragem de luz por peça.
    const compact = Object.hasOwn(COLLECTION, name);
    await blender('make.py', name, [compact ? 768 : 1024, draft ? 6 : compact ? 8 : 64], async base => {
        const { pieces } = JSON.parse(await readFile(`${base}.json`, 'utf8')), image = sharp(`${base}.png`);
        const { data: pixels, info } = await image.clone().raw().toBuffer({ resolveWithObject: true });
        // Alfa a 100: sem perda no metal/fosco, que tem borda dura.
        const texture = await image.clone().webp({ quality: 88, alphaQuality: 100, smartSubsample: true, effort: 6 }).toBuffer();
        const colorAt = (u, v) => { const x = Math.min(info.width - 1, Math.max(0, Math.round(u * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.round(v * info.height))); return pixels.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3); };

        const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buffer = doc.createBuffer(), scene = doc.createScene(paintedFile(name)), nodes = new Map();
        const tones = [{ hex: '#ffffff' }, { hex: '#ffffff', sway: 1 }, { slot: 'skin' }, { hex: '#ffffff', fx: 'cosmos' }, { hex: '#ffffff', fx: 'cosmos', sway: 1 }]; // o segundo balança com o movimento (capa e saia); o terceiro recebe a cor de pele do avatar
        const toneOf = piece => {
            if (piece.tint === 'skin') return 2;
            if (piece.kind === 'cosmos') return piece.sway ? 4 : 3;
            if (!piece.kind.startsWith('visor:')) return piece.sway ? 1 : 0;
            const [cover, mirror] = piece.kind.split(':').slice(1).map(Number), same = tones.findIndex(t => t.cover === cover && t.mirror === mirror);
            return same < 0 ? tones.push({ hex: '#ffffff', cover, mirror }) - 1 : same;
        };
        const tally = {}; // na prova: triângulos por peça, depois e antes da redução
        let triangles = 0;
        for (const piece of pieces) {
            // Cada bota é de uma perna só: a parte larga que passa do meio do corpo não pode ir para a outra.
            const count = piece.position.length / 3, side = piece.part === 'feet' && Math.sign(piece.position.reduce((sum, x, i) => (i % 3 ? sum : sum + x), 0));
            const weights = Array.from({ length: count }, (_, v) => { const [x, y, z] = piece.position.slice(v * 3, v * 3 + 3); return weigh(piece, [side ? side * Math.max(side * x, 0.01) : x, y, z]); });
            const index = reduce(piece, weights, piece.part === 'over' ? HEAD_ERROR : ERROR), moved = new Map();
            if (!nodes.has(piece.part)) nodes.set(piece.part, { position: [], normal: [], uv: [], joints: [], weights: [], tone: [], color: [], index: [] });
            const g = nodes.get(piece.part), tone = toneOf(piece);
            triangles += index.length / 3;
            if (draft) (tally[piece.name] ||= [0, 0]).forEach((_, i, t) => { t[i] += (i ? piece.index : index).length / 3; });
            index.forEach(v => {
                if (!moved.has(v)) {
                    moved.set(v, g.tone.length);
                    const uv = piece.uv.slice(v * 2, v * 2 + 2);
                    g.position.push(...piece.position.slice(v * 3, v * 3 + 3)); g.normal.push(...piece.normal.slice(v * 3, v * 3 + 3)); g.uv.push(...uv); g.tone.push(tone);
                    g.color.push(...[...colorAt(...uv)].map(c => Math.round((c / 255) ** 2.2 * 255)), 255); // cor do contorno (linear)
                    for (let q = 0; q < 4; q++) { const [bone, w] = weights[v][q] || ['Root', 0]; g.joints.push(BONES.indexOf(bone)); g.weights.push(w); }
                }
                g.index.push(moved.get(v));
            });
        }
        doc.createExtension(EXTTextureWebP).setRequired(true);
        const material = doc.createMaterial('paint').setBaseColorTexture(doc.createTexture('paint').setMimeType('image/webp').setImage(texture));
        for (const [part, g] of nodes) {
            const accessor = (type, array, normalized = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
            const prim = doc.createPrimitive().setMaterial(material).setIndices(accessor('SCALAR', new Uint16Array(g.index)))
                .setAttribute('POSITION', accessor('VEC3', new Float32Array(g.position))).setAttribute('NORMAL', accessor('VEC3', new Float32Array(g.normal))).setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(g.uv)))
                .setAttribute('JOINTS_0', accessor('VEC4', new Uint8Array(g.joints))).setAttribute('WEIGHTS_0', accessor('VEC4', new Float32Array(g.weights)))
                .setAttribute('_TONE', accessor('SCALAR', new Uint8Array(g.tone))).setAttribute('COLOR_0', accessor('VEC4', new Uint8Array(g.color), true));
            scene.addChild(doc.createNode(part).setMesh(doc.createMesh(part).addPrimitive(prim)));
        }
        scene.setExtras({ tones, painted: true, ...extras });
        await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|WEIGHTS_0|TEXCOORD_0)$/, quantizePosition: 13, quantizeNormal: 9, quantizeTexcoord: 13, quantizeWeight: 8 }));
        doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
        const bytes = await io.writeBinary(doc);
        await writeFile(join(OUT, `${paintedFile(name)}.glb`), bytes);
        console.log(`${paintedFile(name)}.glb`.padEnd(26), `${Math.round(bytes.byteLength / 1024)} KB`.padStart(7), `${triangles} triângulos, textura ${Math.round(texture.byteLength / 1024)} KB`);
        if (draft) console.log(Object.entries(tally).sort((a, b) => b[1][0] - a[1][0]).slice(0, 40).map(([n, [a, b]]) => `${n} ${a}/${b}`).join(', '));
    });
}
