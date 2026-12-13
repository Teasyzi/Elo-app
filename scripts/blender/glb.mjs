// Junta as peças que saem do Blender num arquivo .glb: um nó por parte e, dentro dele, uma malha por material ("parte/material").
// Reduz os triângulos sem mudar a forma, grava as texturas em WebP e comprime as malhas.

import { writeFile } from 'node:fs/promises';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const TYPES = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' };

const reduce = (piece, error) => {
    const count = piece.position.length / 3, detail = new Float32Array(count * 6);
    for (let v = 0; v < count; v++) detail.set([...piece.normal.slice(v * 3, v * 3 + 3), ...piece.uv.slice(v * 2, v * 2 + 2), piece.light?.[v] || 1], v * 6);
    return MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(piece.index), new Float32Array(piece.position), 3, detail, 6, [0.05, 0.05, 0.05, 1, 1, 0.06], null, 6, error, ['ErrorAbsolute'])[0];
};

// pieces: [{ part, position, normal, uv, index, light? }] · materialOf(piece) → nome do material · textures: { material: arquivo PNG }
// data(piece, v) → { _NOME: [números de 0 a 255] }: medidas extras de cada ponto · error: desvio ao reduzir (m); 0 não reduz.
export async function writeGlb(file, { pieces, extras, materialOf, textures, data = () => ({}), error = () => 0.004, pattern = /^(POSITION|NORMAL)$/, quality = 86 }) {
    const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buffer = doc.createBuffer(), scene = doc.createScene('Scene');
    doc.createExtension(EXTTextureWebP).setRequired(true);
    const images = new Map(), materials = {};
    for (const [name, png] of Object.entries(textures)) {
        if (!images.has(png)) images.set(png, doc.createTexture(name).setMimeType('image/webp').setImage(await sharp(png).webp({ quality, alphaQuality: 90, smartSubsample: true, effort: 6 }).toBuffer()));
        materials[name] = doc.createMaterial(name).setBaseColorTexture(images.get(png));
    }
    const meshes = new Map();
    for (const piece of pieces) {
        const key = `${piece.part}/${materialOf(piece)}`, max = error(piece);
        if (!meshes.has(key)) meshes.set(key, { position: [], normal: [], uv: [], index: [], extra: {} });
        const g = meshes.get(key), moved = new Map();
        (max ? reduce(piece, max) : piece.index).forEach(v => {
            if (!moved.has(v)) {
                moved.set(v, g.position.length / 3);
                g.position.push(...piece.position.slice(v * 3, v * 3 + 3)); g.normal.push(...piece.normal.slice(v * 3, v * 3 + 3)); g.uv.push(...piece.uv.slice(v * 2, v * 2 + 2));
                Object.entries(data(piece, v)).forEach(([name, list]) => { (g.extra[name] ||= { size: list.length, array: [] }).array.push(...list); });
            }
            g.index.push(moved.get(v));
        });
    }
    const parts = new Map(), accessor = (size, array) => doc.createAccessor().setType(TYPES[size]).setArray(array).setBuffer(buffer);
    let triangles = 0;
    for (const [key, g] of meshes) {
        const [part, material] = key.split('/');
        const prim = doc.createPrimitive().setMaterial(materials[material]).setIndices(accessor(1, g.position.length / 3 > 65535 ? new Uint32Array(g.index) : new Uint16Array(g.index)))
            .setAttribute('POSITION', accessor(3, new Float32Array(g.position))).setAttribute('NORMAL', accessor(3, new Float32Array(g.normal))).setAttribute('TEXCOORD_0', accessor(2, new Float32Array(g.uv)));
        Object.entries(g.extra).forEach(([name, { size, array }]) => prim.setAttribute(name, accessor(size, new Uint8Array(array))));
        if (!parts.has(part)) { const node = doc.createNode(part); scene.addChild(node); parts.set(part, node); }
        parts.get(part).addChild(doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(prim)));
        triangles += g.index.length / 3;
    }
    if (extras) scene.setExtras(extras);
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern, quantizePosition: 14, quantizeNormal: 9, quantizeTexcoord: 14 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    const bytes = await io.writeBinary(doc);
    await writeFile(file, bytes);
    return { kb: Math.round(bytes.byteLength / 1024), triangles, parts: [...parts.keys()].map(p => `${p} ${[...meshes].filter(([k]) => k.startsWith(`${p}/`)).reduce((s, [, g]) => s + g.index.length / 3, 0)}`) };
}
