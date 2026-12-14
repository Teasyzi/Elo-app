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

test('gestos e boia ficam restritos aos tipos conhecidos e ao lugar do par', () => {
    assert.equal(liveMessage({ t: 'g', id: 'g1', place: 'f:intruso', area: 'outside', kind: 'hug', step: 'ask' }, members), null);
    const offer = { t: 'g', id: 'g1', place: 'f:ana', area: 'outside', kind: 'hug', step: 'ask' };
    assert.deepEqual(liveMessage(offer, members), offer);
    assert.equal(liveMessage({ ...offer, kind: 'bad' }, members), null);
    assert.equal(liveMessage({ ...point, fishing: { bob: [0, 1, 0], pitch: 30, swing: 0, shown: true } }, members).fishing.pitch, 30);
    assert.equal(liveMessage({ ...point, fishing: { bob: [0, 10000, 0], pitch: 30, swing: 0, shown: true } }, members).fishing, undefined);
});

test('o abraço começa e termina em repouso e tem transições para os dois personagens', async () => {
    const { hugSample } = await import('../src/recanto/partner-pose.js');
    for (const leader of [true, false]) {
        assert.deepEqual(hugSample(0, leader), [0, 0]);
        const [reach, lean] = hugSample(1400, leader);
        assert.ok(reach > 0.8 && reach <= 1);
        assert.ok(lean > 0 && lean <= 0.2);
        assert.deepEqual(hugSample(3200, leader), [0, 0]);
    }
});

test('pescar junto aumenta moderadamente a fração de peixes raros', async () => {
    const { pickCatch } = await import('../shared/recanto-fishing.js');
    const rare = together => Array.from({ length: 1000 }, (_, i) => pickCatch(false, () => (i + 0.5) / 1000, together))
        .filter(fish => fish.size && fish.weight <= 9).length;
    const alone = rare(false), together = rare(true);
    assert.ok(together > alone && together < alone * 1.25);
});
