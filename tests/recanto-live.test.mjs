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

test('a boia do par só passa com posição válida', () => {
    assert.equal(liveMessage({ ...point, fishing: { bob: [0, 1, 0], pitch: 30, swing: 0, shown: true } }, members).fishing.pitch, 30);
    assert.equal(liveMessage({ ...point, fishing: { bob: [0, 10000, 0], pitch: 30, swing: 0, shown: true } }, members).fishing, undefined);
});

const line = { bob: [1, 0, 2], pitch: 30, swing: 0, shown: true };
const fishingOf = extra => liveMessage({ ...point, fishing: { ...line, ...extra } }, members).fishing;

test('a luta do par passa com a vara, a força na linha e o peixe', () => {
    const fight = { rod: 2, pull: 0.8, prey: { id: 'dourado', cm: 64, at: [1.2, 0, 2.1], yaw: 1.5 } };
    assert.deepEqual(fishingOf(fight), { ...line, got: '', ...fight });
    assert.deepEqual(fishingOf({ got: 'dourado', cm: 64, shown: false }), { ...line, got: 'dourado', cm: 64, shown: false });
    assert.deepEqual(fishingOf({}), { ...line, got: '' }, 'aparelho antigo, sem os campos novos');
});

test('valores estranhos na luta são descartados sem derrubar a boia', () => {
    const strange = { rod: 9, pull: 'muito', cm: -4, prey: { id: 'dourado', cm: 9999, at: [1, 0], yaw: NaN } };
    assert.deepEqual(fishingOf(strange), { ...line, got: '' });
    assert.deepEqual(fishingOf({ prey: 'tubarão' }), { ...line, got: '' });
});

test('a boia e o peixe do par andam sem pulos entre duas mensagens', () => {
    const at = (x, pull) => ({ ...point, fishing: { ...line, bob: [x, 0, 0], pull, prey: { id: 'carpa', cm: 40, at: [x, 0, 1], yaw: 3.1 } } });
    const from = at(0, 0.2), to = at(1, 0.6); to.fishing.prey.yaw = -3.1;
    const { fishing } = interpolatePartner(from, to, 0.5);
    assert.deepEqual(fishing.bob, [0.5, 0, 0]);
    assert.ok(Math.abs(fishing.pull - 0.4) < 1e-9);
    assert.deepEqual(fishing.prey.at, [0.5, 0, 1]);
    assert.ok(Math.abs(Math.abs(fishing.prey.yaw) - Math.PI) < 0.01);
    assert.deepEqual(to.fishing.bob, [1, 0, 0], 'a mensagem recebida não muda');
});

test('boia nova aparece no lugar, sem atravessar o lago', () => {
    const cast = bob => ({ ...point, fishing: { ...line, bob } });
    assert.deepEqual(interpolatePartner(point, cast([3, 0, 3]), 0.2).fishing.bob, [3, 0, 3]);
    assert.deepEqual(interpolatePartner(cast([0, 0, 0]), cast([5, 0, 3]), 0.2).fishing.bob, [5, 0, 3]);
    assert.equal(interpolatePartner(cast([0, 0, 0]), point, 0.2).fishing, undefined);
});

test('pescar junto aumenta moderadamente a fração de peixes raros', async () => {
    const { pickFish, RECANTO_FISH } = await import('../shared/recanto-fishing.js');
    const rareIds = new Set(RECANTO_FISH.filter(fish => fish.weight <= 12).map(fish => fish.id));
    const rare = together => Array.from({ length: 1000 }, (_, i) => pickFish({ together }, () => (i + 0.5) / 1000))
        .filter(fish => rareIds.has(fish.id)).length;
    const alone = rare(false), together = rare(true);
    assert.ok(alone > 0 && together > alone && together < alone * 1.25);
});
