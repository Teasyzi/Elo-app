// Os móveis (public/recanto/models/furniture.glb) têm de ocupar os mesmos quadradinhos do piso: é o que mantém no lugar as
// casas já decoradas. O jogo conta pela caixa do modelo (sizeOf, em src/recanto/house.js).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { HOUSE_CELL, RECANTO_FURNITURE } from '../shared/recanto-house.js';

const CELLS = {
    wardrobe: [2, 1], bed_single: [2, 4], bed_double: [3, 4], bed_king: [3, 4], bed_bunk: [2, 4], nightstand: [1, 1], nightstand2: [1, 1], drawer: [3, 1], drawer_tall: [3, 1], desk: [3, 2],
    couch_small: [2, 2], couch_medium: [5, 2], couch_large: [5, 2], couch_l: [5, 4], sofa_classic: [4, 2], table_small: [2, 2], chair: [1, 1], chair2: [1, 1], bookshelf: [2, 1], shelf: [2, 1], fireplace: [3, 1],
    fridge: [1, 1], oven: [1, 1], sink: [1, 1], counter: [1, 1], cabinet: [1, 1], table_large: [4, 2], stool: [1, 1], trash: [1, 1],
    toilet: [1, 2], bath_sink: [2, 1], bathtub: [2, 4], shower: [2, 2], washer: [1, 1],
    carpet: [2, 3], carpet_big: [3, 3], carpet_round: [3, 3], plant_small: [1, 1], plant: [1, 1], plant_wide: [1, 1], plant_big: [1, 1], lamp_floor: [1, 1], lamp_small: [1, 1], lamp_stand: [1, 1]
};

const bytes = await readFile(new URL('../public/recanto/models/furniture.glb', import.meta.url));
const { nodes, meshes, accessors } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
// Caixa de um móvel, em metros: os pontos vêm comprimidos (inteiros de 16 bits) e o tamanho fica na escala do nó.
const boxOf = model => {
    const box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]], root = nodes.find(n => n.name === model);
    if (!root) return null;
    const visit = (node, scale, move) => {
        const s = scale.map((v, i) => v * (node.scale?.[i] ?? 1)), m = move.map((v, i) => v + scale[i] * (node.translation?.[i] ?? 0));
        meshes[node.mesh]?.primitives.forEach(p => { const a = accessors[p.attributes.POSITION], k = a.normalized ? 32767 : 1; [a.min, a.max].forEach(end => end.forEach((v, i) => { const at = v / k * s[i] + m[i]; box[0][i] = Math.min(box[0][i], at); box[1][i] = Math.max(box[1][i], at); })); });
        (node.children || []).forEach(i => visit(nodes[i], s, m));
    };
    visit(root, [1, 1, 1], [0, 0, 0]);
    return box;
};

test('todo móvel do catálogo tem modelo, apoiado no chão e nos mesmos quadradinhos de antes', () => {
    const made = Object.values(RECANTO_FURNITURE).filter(def => !def.gift); // o que se ganha é feito em código (recanto-surpresa.test.mjs)
    assert.deepEqual(Object.keys(CELLS).sort(), made.map(def => def.id).sort());
    made.forEach(({ id, model }) => {
        const box = boxOf(model);
        assert.ok(box, `${id}: falta o modelo ${model}`);
        const cells = [0, 2].map(i => Math.max(1, Math.ceil((box[1][i] - box[0][i]) / HOUSE_CELL - 0.2)));
        assert.deepEqual(cells, CELLS[id], `${id}: ${cells} quadradinhos em vez de ${CELLS[id]}`);
        assert.ok(Math.abs(box[0][1]) < 0.02, `${id}: o pé está em ${box[0][1].toFixed(3)} m`);
    });
});
