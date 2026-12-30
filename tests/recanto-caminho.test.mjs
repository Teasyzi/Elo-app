// Caminho da seta em volta da cerca da plantação.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fenceRoute } from '../src/recanto/goals.js';

const field = { x0: 1.3, x1: 4.7, z0: 4.3, z1: 7.7, doors: [{ x: 1.3, z: 5.5, side: true }, { x: 3, z: 7.7 }] };
const inside = p => p.x > field.x0 && p.x < field.x1 && p.z > field.z0 && p.z < field.z1;
// Anda de 10 em 10 cm atrás da seta, parando na cerca como o jogo faz, e diz por onde passou.
const walk = (from, to) => {
    const route = fenceRoute(), at = { ...from }, crossed = [];
    for (let i = 0; i < 900; i++) {
        const go = route(at, to, field) || to, d = Math.hypot(go.x - at.x, go.z - at.z);
        if (Math.hypot(to.x - at.x, to.z - at.z) < 0.3) return { ok: true, steps: i, crossed };
        const next = { x: at.x + (go.x - at.x) / d * 0.1, z: at.z + (go.z - at.z) / d * 0.1 };
        if (inside(next) !== inside(at)) {
            const door = field.doors.find(p => Math.hypot(p.x - next.x, p.z - next.z) < 0.75);
            assert.ok(door, `bateu na cerca em ${next.x.toFixed(1)}, ${next.z.toFixed(1)}`);
            crossed.push(door.side ? 'lado' : 'frente');
        }
        Object.assign(at, next);
    }
    return { ok: false, at };
};

test('da casa até a plantação, a seta entra pelo lado e chega no quadrado', () => {
    const trip = walk({ x: -7, z: -2.2 }, { x: 4, z: 7 });
    assert.ok(trip.ok); assert.deepEqual(trip.crossed, ['lado']);
});

test('da plantação até a caixa de venda, sai por uma entrada e dá a volta na cerca, sem entrar de novo', () => {
    for (const from of [{ x: 2, z: 5 }, { x: 3, z: 6 }, { x: 4, z: 7 }]) {
        const trip = walk(from, { x: 10.8, z: 2 });
        assert.ok(trip.ok, JSON.stringify(trip)); assert.equal(trip.crossed.length, 1);
        assert.ok(trip.steps < 220, `${trip.steps} passos`);
    }
});

test('quem vem do outro lado dá a volta antes de entrar', () => {
    const trip = walk({ x: 10, z: 6 }, { x: 4, z: 6 });
    assert.ok(trip.ok); assert.equal(trip.crossed.length, 1);
});

test('sem cerca no caminho, a seta aponta direto', () => {
    const route = fenceRoute();
    assert.equal(route({ x: -7, z: -2 }, { x: -7.6, z: 6.4 }, field), null);
    assert.equal(route({ x: 3, z: 5 }, { x: 4, z: 7 }, field), null);
});
