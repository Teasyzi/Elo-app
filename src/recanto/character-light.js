// Versão leve do boneco, para quem está longe (moradores da vila): os mesmos pontos, com menos triângulos entre eles.
// Só o índice muda, então pele, estampa e animação continuam valendo.

import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const KEEP = 0.25;      // quanto dos triângulos tenta manter
const ERROR = 0.008;    // quanto a forma pode sair do lugar (m); manda mais que o KEEP
const NORMAL = 0.3, COLOR = 0.4;
const FEW = 60;         // pedaços pequenos (olhos, botões) ficam inteiros

// { body, shell }: a malha e o contorno, com os grupos de material na mesma ordem. `outlined`: até onde vai o contorno.
export async function lightGeometry(geometry, outlined) {
    await MeshoptSimplifier.ready;
    const { position, normal, color } = geometry.attributes, count = position.count, index = geometry.index.array;
    const detail = new Float32Array(count * 6);
    for (let v = 0; v < count; v++) {
        detail.set(normal.array.subarray(v * 3, v * 3 + 3), v * 6);
        detail.set(color.array.subarray(v * 3, v * 3 + 3), v * 6 + 3);
    }
    const parts = [], groups = [];
    let total = 0, edge = 0;
    const reduce = (start, end) => {
        if (end <= start) return;
        const piece = new Uint32Array(index.subarray(start, end));
        const less = piece.length <= FEW ? piece : MeshoptSimplifier.simplifyWithAttributes(piece, position.array, 3, detail, 6,
            [NORMAL, NORMAL, NORMAL, COLOR, COLOR, COLOR], null, Math.ceil(piece.length * KEEP / 3) * 3, ERROR, ['LockBorder', 'Sparse', 'ErrorAbsolute'])[0];
        parts.push(less); total += less.length;
    };
    geometry.groups.forEach(({ start, count: n, materialIndex }) => {
        const from = total, end = start + n, cut = Math.min(end, Math.max(start, outlined)); // o contorno para no meio do grupo? corta ali
        reduce(start, cut); edge = Math.max(edge, start < outlined ? total : 0); reduce(cut, end);
        groups.push([from, total - from, materialIndex]);
    });
    const all = new Uint16Array(total);
    let at = 0;
    parts.forEach(p => { all.set(p, at); at += p.length; });
    const make = names => { const g = new THREE.BufferGeometry(); names.forEach(name => g.setAttribute(name, geometry.attributes[name])); g.setIndex(new THREE.BufferAttribute(all, 1)); return g; };
    const body = make(Object.keys(geometry.attributes)), shell = make(['position', 'normal', 'color', 'skinIndex', 'skinWeight', 'fx'].filter(name => geometry.attributes[name]));
    groups.forEach(g => body.addGroup(...g));
    shell.setDrawRange(0, edge);
    return { body, shell };
}
