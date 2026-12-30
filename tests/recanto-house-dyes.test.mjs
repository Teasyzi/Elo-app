import test from 'node:test';
import assert from 'node:assert/strict';
import { FURNITURE_PARTS, HOUSE_DYES, cleanDye } from '../shared/recanto-house-dyes.js';
import { RECANTO_FURNITURE, cleanHouseOnPlot, newHouseOnPlot } from '../shared/recanto-house.js';

test('todo móvel tem de 1 a 4 partes para pintar', () => {
    for (const id of Object.keys(RECANTO_FURNITURE).filter(key => !RECANTO_FURNITURE[key].gift)) assert.ok(FURNITURE_PARTS[id]?.length >= 1 && FURNITURE_PARTS[id].length <= 4, id);
    for (const id of Object.keys(FURNITURE_PARTS)) assert.ok(RECANTO_FURNITURE[id], `${id} não é um móvel`);
    for (const [hex, name] of HOUSE_DYES) assert.ok(/^#[0-9a-f]{6}$/.test(hex) && name);
});

test('cor inválida é descartada e cor válida fica', () => {
    const id = Object.keys(FURNITURE_PARTS).find(k => FURNITURE_PARTS[k].length === 2), blue = HOUSE_DYES[0][0];
    assert.deepEqual(cleanDye(id, [blue, '']), [blue, '']);
    for (const bad of [null, 'azul', [], ['', ''], ['red', 'javascript:1'], { 0: blue }]) assert.equal(cleanDye(id, bad), null, JSON.stringify(bad));
    assert.equal(cleanDye('naoexiste', [blue]), null);
});

test('a cor do móvel fica guardada na casa, e sem cor o campo não aparece', () => {
    const [id] = Object.entries(FURNITURE_PARTS).find(([, parts]) => parts.length === 2), blue = HOUSE_DYES[0][0];
    const house = { ...newHouseOnPlot(), it: [{ i: id, x: 1, z: 1, r: 0, c: [blue, ''] }, { i: id, x: 2, z: 2, r: 0, c: ['nada'] }] };
    const clean = cleanHouseOnPlot(house, { [id]: 2 });
    assert.deepEqual(clean.it.map(i => i.c), [[blue, ''], undefined]);
    assert.ok(!('c' in clean.it[1]));
});
