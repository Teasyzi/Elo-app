import test from 'node:test';
import assert from 'node:assert/strict';
import { interpolatePartner, liveMessage, LIVE_VERSION } from '../shared/recanto-live.js';
import { createPairGestures } from '../src/recanto/live-gestures.js';
import { handSlot, hugSlot, HAND_SPACING, HUG_DURATION } from '../src/recanto/pair-motion.js';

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

test('o abraço fecha a distância antes do contato e abre espaço ao soltar', () => {
    const first = { x: 0, z: 0, yaw: 0 }, second = { x: -1.6, z: 0.7, yaw: 1 };
    const at = time => {
        const a = hugSlot(first, second, time, true), b = hugSlot(second, first, time, false);
        return Math.hypot(a.x - b.x, a.z - b.z);
    };
    assert.ok(at(0) > 1.7);
    assert.ok(at(650) < at(250));
    assert.ok(at(1200) < 0.45);
    assert.equal(at(1200), at(2350));
    assert.ok(at(HUG_DURATION) > 0.85);
    const sameTile = { ...first, yaw: 2.9 };
    const a = hugSlot(first, sameTile, 1400, true), b = hugSlot(sameTile, first, 1400, false);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.31);
});

test('a posição de mãos dadas gira com quem guia sem ficar para trás', () => {
    for (const side of [-1, 1]) {
        for (const yaw of [0, Math.PI / 2, Math.PI, -2.4]) {
            const leader = { x: -4.4, z: 6, yaw };
            const follower = handSlot(leader, side);
            const dx = follower.x - leader.x, dz = follower.z - leader.z;
            assert.ok(Math.abs(Math.hypot(dx, dz) - HAND_SPACING) < 1e-9);
            assert.ok(Math.abs(Math.sin(yaw) * dx + Math.cos(yaw) * dz) < 1e-9);
            assert.equal(follower.yaw, yaw);
        }
    }
});

test('dois clientes pedem, aceitam e encerram abraço, mãos dadas e dança', async () => {
    function player(position) {
        const listeners = new Set();
        const state = { connected: true, active: true, position: null };
        const live = { state, listen(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
        const gestures = createPairGestures({ live, position: () => position, onChange() {}, notice: assert.fail });
        return { position, live, gestures, receive(message) { for (const fn of listeners) fn(state, message); } };
    }
    const ana = player(point), beto = player({ ...point, x: 1 });
    for (const [local, other] of [[ana, beto], [beto, ana]]) {
        local.live.state.position = other.position;
        local.live.gesture = message => {
            const wire = liveMessage(JSON.parse(JSON.stringify(message)), members);
            assert.ok(wire, 'o servidor deve aceitar a mensagem enviada: ' + JSON.stringify(message));
            queueMicrotask(() => other.receive(wire));
            return true;
        };
    }
    try {
        for (const kind of ['hug', 'hands', 'dance']) {
            ana.gestures.ask(kind);
            await Promise.resolve();
            assert.equal(beto.gestures.offer?.incoming, true);
            assert.equal(beto.gestures.offer.kind, kind);
            beto.gestures.accept();
            await Promise.resolve();
            assert.equal(ana.gestures.current?.kind, kind);
            assert.equal(beto.gestures.current?.kind, kind);
            assert.equal(ana.gestures.current.leader, true);
            assert.equal(beto.gestures.current.leader, false);
            beto.gestures.release();
            await Promise.resolve();
            assert.equal(ana.gestures.current, null);
            assert.equal(beto.gestures.current, null);
        }
    } finally {
        ana.gestures.dispose();
        beto.gestures.dispose();
    }
});

test('pescar junto aumenta moderadamente a fração de peixes raros', async () => {
    const { pickCatch } = await import('../shared/recanto-fishing.js');
    const rare = together => Array.from({ length: 1000 }, (_, i) => pickCatch(false, () => (i + 0.5) / 1000, together))
        .filter(fish => fish.size && fish.weight <= 9).length;
    const alone = rare(false), together = rare(true);
    assert.ok(together > alone && together < alone * 1.25);
});
