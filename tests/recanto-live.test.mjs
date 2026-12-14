import test from 'node:test';
import assert from 'node:assert/strict';
import { interpolatePartner, liveMessage, LIVE_VERSION } from '../shared/recanto-live.js';

const members = ['ana', 'beto'];
const point = { t: 'p', place: 'f:ana', area: 'outside', x: 0, y: 0, z: 0, yaw: 3.1, motion: 'idle' };

test('a posição e o visual da sala são limitados aos dois integrantes', () => {
    assert.deepEqual(liveMessage({ ...point, uid: 'intruso' }, members), point);
    assert.equal(liveMessage({ ...point, place: 'f:intruso' }, members), null);
    assert.equal(liveMessage({ ...point, y: Infinity }, members), null);
    assert.equal(liveMessage({ ...point, motion: 'voar' }, members), null);
    assert.equal(liveMessage({ t: 'oi', place: 'v', v: LIVE_VERSION + 1, look: {} }, members), null);
    const valid = liveMessage({ t: 'oi', place: 'v', v: LIVE_VERSION, look: { hair: 'bob', npc: 'nami', wear: { top: 'king' } } }, members);
    assert.deepEqual(valid.look, { hair: 'bob', wear: { top: 'king' } });
});

test('o movimento remoto interpola e atravessa o giro pelo caminho curto', () => {
    const next = { ...point, x: 2, yaw: -3.1 };
    const midway = interpolatePartner(point, next, 0.5);
    assert.equal(midway.x, 1);
    assert.ok(Math.abs(midway.yaw - Math.PI) < 0.01);
});

test('troca de lugar e salto acima de seis metros aparecem de uma vez', () => {
    const village = { ...point, place: 'v', x: 2 };
    const far = { ...point, x: 7 };
    assert.equal(interpolatePartner(point, village, 0.25), village);
    assert.equal(interpolatePartner(point, far, 0.25), far);
});
