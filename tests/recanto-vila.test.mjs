import test from 'node:test';
import assert from 'node:assert/strict';
import { RECANTO_VILLAGERS, RECANTO_VILLAGER_NIGHT, recantoVillagerSlot } from '../shared/recanto-vila.js';

test('moradores da vila têm lugar em todas as horas do dia', () => {
    const slots = Array.from({ length: 24 }, (_, hour) => recantoVillagerSlot(hour));
    assert.deepEqual(slots, [3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3]);
    for (const person of RECANTO_VILLAGERS) {
        for (const slot of slots) assert.equal(person.spots[slot]?.length, 2, `${person.name} sem lugar no turno ${slot}`);
    }
});

test('das 22h às 6h todos ficam em volta da fogueira', () => {
    for (const { name, spots } of RECANTO_VILLAGERS) {
        const [x, z] = spots[RECANTO_VILLAGER_NIGHT], d = Math.hypot(x, z - 2);
        assert.ok(d > 1.6 && d < 3, `${name} a ${d.toFixed(1)} m da fogueira`);
    }
});

test('moradores não param um em cima do outro', () => {
    for (let slot = 0; slot < 4; slot++) {
        RECANTO_VILLAGERS.forEach((a, i) => RECANTO_VILLAGERS.slice(i + 1).forEach(b => {
            const d = Math.hypot(a.spots[slot][0] - b.spots[slot][0], a.spots[slot][1] - b.spots[slot][1]);
            assert.ok(d >= 1.5, `${a.name} e ${b.name} a ${d.toFixed(1)} m no turno ${slot}`);
        }));
    }
});
