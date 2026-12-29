// O peixe que um dá para o outro, pela sala ao vivo.
import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { LIVE_VERSION, liveMessage } from '../shared/recanto-live.js';
import { createFishGifts } from '../src/recanto/live-gifts.js';

const members = ['ana', 'beto'], fish = { id: 'dourado', name: 'Dourado', model: 'FishDourado', cm: 53, grow: 0.5 }, sent = { id: 'dourado', cm: 53, grow: 0.5 };
const base = { t: 'gift', id: 'g1', place: 'v', area: 'outside' };

test('o protocolo leva só o peixe, com a resposta de quem ganhou', () => {
    assert.deepEqual(liveMessage({ ...base, step: 'give', fish, extra: 1 }, members), { ...base, step: 'give', fish: sent });
    for (const step of ['got', 'no']) assert.deepEqual(liveMessage({ ...base, step, fish }, members), { ...base, step });
    for (const wrong of [{ step: 'toma' }, { place: 'f:intruso' }, { area: 'um lugar' }, { id: '' }, { fish: null }, { fish: { ...sent, id: '<b>' } }, { fish: { ...sent, cm: 900 } }, { fish: { ...sent, grow: 3 } }]) {
        assert.equal(liveMessage({ ...base, step: 'give', fish, ...wrong }, members), null, JSON.stringify(wrong));
    }
});

test('cada aparelho avisa se já sabe receber peixe', () => {
    const hello = { t: 'oi', place: 'v', v: LIVE_VERSION, look: {} };
    assert.equal(liveMessage({ ...hello, gifts: true }, members).gifts, true);
    assert.equal('gifts' in liveMessage(hello, members), false);
    assert.equal('gifts' in liveMessage({ ...hello, gifts: 1 }, members), false);
});

const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
function couple({ full = false, updated = true, far = false } = {}) {
    const point = { place: 'v', area: 'outside', x: 0, y: 0, z: 0 };
    const player = position => {
        const listeners = new Set(), basket = [], state = { connected: true, active: true, online: true, position: null, profile: { gifts: updated, place: 'v' } };
        const one = { position, basket, live: { state, listen(fn) { listeners.add(fn); return () => listeners.delete(fn); } }, receive: message => { for (const fn of listeners) fn(state, message); } };
        one.gifts = createFishGifts({ live: one.live, position: () => one.position, receive: got => { if (full) return false; basket.push(got); return true; } });
        return one;
    };
    const ana = player(point), beto = player({ ...point, x: far ? 9 : 2 }), wire = [];
    for (const [local, other] of [[ana, beto], [beto, ana]]) {
        local.live.state.position = other.position;
        local.live.gift = message => { const clean = liveMessage(JSON.parse(JSON.stringify(message)), members); assert.ok(clean, JSON.stringify(message)); wire.push(clean); if (!local.offline) queueMicrotask(() => other.receive(clean)); return true; };
    }
    return { ana, beto, wire, dispose() { ana.gifts.dispose(); beto.gifts.dispose(); } };
}

test('o peixe chega inteiro no cesto do par, e quem deu fica sabendo', async () => {
    const { ana, beto, wire, dispose } = couple();
    try {
        assert.equal(ana.gifts.near, true);
        assert.equal(await ana.gifts.give(fish), true);
        assert.deepEqual(beto.basket, [fish]);
        assert.deepEqual([wire.map(m => m.step), ana.basket], [['give', 'got'], []]);
    } finally { dispose(); }
});

test('a mesma mensagem duas vezes não vira dois peixes', async () => {
    const { ana, beto, wire, dispose } = couple();
    try {
        await ana.gifts.give(fish);
        beto.receive(wire[0]); await settle();
        assert.equal(beto.basket.length, 1);
        assert.deepEqual(wire.map(m => m.step), ['give', 'got', 'got']);
    } finally { dispose(); }
});

test('cesto cheio, ou peixe que não existe: o peixe volta para quem deu', async () => {
    const { ana, beto, wire, dispose } = couple({ full: true });
    try {
        assert.equal(await ana.gifts.give(fish), false);
        beto.receive({ ...base, id: 'g9', step: 'give', fish: { id: 'baleia', cm: 200, grow: 1 } }); await settle();
        assert.deepEqual([wire.at(-1).step, beto.basket], ['no', []]);
    } finally { dispose(); }
});

test('sem resposta em 4 segundos, o presente não vale', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const { ana, beto, dispose } = couple();
    try {
        ana.offline = true;
        let out; ana.gifts.give(fish).then(ok => { out = ok; });
        mock.timers.tick(3900); await settle(); assert.equal(out, undefined);
        mock.timers.tick(200); await settle(); assert.equal(out, false);
        assert.deepEqual(beto.basket, []);
    } finally { dispose(); mock.timers.reset(); }
});

test('só dá para dar com o par por perto, na tela e com a versão nova', async () => {
    for (const options of [{ far: true }, { updated: false }]) {
        const { ana, beto, wire, dispose } = couple(options);
        try { assert.equal(ana.gifts.near, false); assert.equal(await ana.gifts.give(fish), false); assert.deepEqual([wire, beto.basket], [[], []]); } finally { dispose(); }
    }
    const { ana, dispose } = couple();
    try {
        ana.live.state.active = false; assert.equal(ana.gifts.near, false); ana.live.state.active = true;
        ana.live.state.position = { ...ana.live.state.position, area: 'p1' }; assert.equal(ana.gifts.near, false);
    } finally { dispose(); }
});
