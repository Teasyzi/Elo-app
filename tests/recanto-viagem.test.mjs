// Ir juntos a Akai Ville: o convite na placa, a resposta e a volta de cada um.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_VERSION, liveMessage } from '../shared/recanto-live.js';
import { parseLiveMessage } from '../cloudflare-worker/src/live-core.js';
import { createVillageTrip } from '../src/recanto/live-trip.js';

const members = ['ana', 'beto'];
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

// ---------- Mensagens ----------
test('o protocolo conhece o convite para a vila e limpa o que não é dele', () => {
    const base = { t: 'trip', id: 'v1', place: 'f:ana' };
    for (const step of ['ask', 'yes', 'no']) assert.deepEqual(liveMessage({ ...base, step, extra: 1 }, members), { ...base, step });
    for (const wrong of [{ step: 'talvez' }, { step: 'ask', id: '' }, { step: 'ask', id: 'x'.repeat(60) }, { step: 'ask', place: 'f:intruso' }]) {
        assert.equal(liveMessage({ ...base, ...wrong }, members), null, JSON.stringify(wrong));
    }
});

test('cada aparelho avisa se já sabe ir junto para a vila', () => {
    const hello = { t: 'oi', place: 'f:ana', v: LIVE_VERSION, look: {} };
    assert.equal(liveMessage({ ...hello, trips: true }, members).trips, true);
    assert.equal('trips' in liveMessage(hello, members), false);
    assert.equal('trips' in liveMessage({ ...hello, trips: 'sim' }, members), false);
});

test('a sala só passa o convite de quem está na tela e no lugar que diz', () => {
    const sender = { uid: 'beto', partnerUid: 'ana', tokens: 20, at: 0, hello: { place: 'f:ana' }, active: true };
    const send = (message, more = {}) => parseLiveMessage(JSON.stringify(message), { ...sender, ...more }, 0).message;
    const ask = { t: 'trip', id: 'v1', step: 'ask', place: 'f:ana' };
    assert.deepEqual(send(ask), { ...ask, uid: 'beto' });
    assert.equal(send({ ...ask, place: 'f:beto' }), undefined, 'não está nessa fazenda');
    assert.equal(send(ask, { active: false }), undefined, 'o jogo está fora da tela');
});

// ---------- Convite ----------
// Dois aparelhos ligados um no outro. places: onde cada um está.
function couple({ places = ['f:ana', 'f:ana'], updated = true } = {}) {
    const device = (uid, mate, place) => {
        const listeners = new Set(), notices = [], left = [];
        const state = { connected: true, online: true, active: true, profile: { place: '', trips: updated }, position: null };
        const live = { state, listen(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
        const one = { uid, place, live, notices, left, busy: false, receive(message) { for (const fn of [...listeners]) fn(state, message); } };
        one.trip = createVillageTrip({
            live, place: () => one.place, notice: text => notices.push(text), name: () => mate, busy: () => one.busy, onChange() {}, go: world => left.push(world)
        });
        return one;
    };
    const ana = device('ana', 'Beto', places[0]), beto = device('beto', 'Ana', places[1]);
    ana.live.state.profile.place = beto.place; beto.live.state.profile.place = ana.place;
    for (const [local, other] of [[ana, beto], [beto, ana]]) {
        local.live.trip = message => {
            const wire = liveMessage(JSON.parse(JSON.stringify(message)), members);
            assert.ok(wire, 'a sala deve aceitar: ' + JSON.stringify(message));
            queueMicrotask(() => other.receive(wire));
            return true;
        };
    }
    return { ana, beto, dispose() { ana.trip.dispose(); beto.trip.dispose(); } };
}

test('quem está na placa convida; com o sim, os dois vão para o mundo da mesma fazenda', async () => {
    const { ana, beto, dispose } = couple();
    try {
        assert.equal(beto.trip.possible, true);
        beto.trip.ask();
        await settle();
        assert.deepEqual([beto.trip.offer.incoming, ana.trip.offer.incoming], [false, true]);
        assert.deepEqual([ana.left, beto.left], [[], []], 'ninguém sai antes da resposta');
        ana.trip.accept();
        await settle();
        assert.deepEqual([ana.left, beto.left], [['ana'], ['ana']]);
        assert.deepEqual([ana.trip.offer, beto.trip.offer], [null, null]);
        assert.deepEqual([ana.notices, beto.notices], [[], []]);
    } finally { dispose(); }
});

test('cada um na sua fazenda também pode ir junto: vale o mundo de quem convidou', async () => {
    const { ana, beto, dispose } = couple({ places: ['f:ana', 'f:beto'] });
    try {
        beto.trip.ask();
        await settle();
        ana.trip.accept();
        await settle();
        assert.deepEqual([ana.left, beto.left], [['beto'], ['beto']]);
    } finally { dispose(); }
});

test('recusar não muda nada para ninguém e avisa quem convidou', async () => {
    const { ana, beto, dispose } = couple();
    try {
        beto.trip.ask();
        await settle();
        ana.trip.refuse();
        await settle();
        assert.deepEqual([ana.left, beto.left], [[], []]);
        assert.deepEqual([ana.trip.offer, beto.trip.offer], [null, null]);
        assert.deepEqual([ana.notices, beto.notices], [[], ['Ana não quis ir agora.']]);
    } finally { dispose(); }
});

test('quem convidou pode desistir, e o convite some do outro aparelho', async () => {
    const { ana, beto, dispose } = couple();
    try {
        beto.trip.ask();
        await settle();
        beto.trip.refuse();
        await settle();
        assert.deepEqual([ana.trip.offer, beto.trip.offer], [null, null]);
        assert.deepEqual([ana.notices, beto.notices], [[], []]);
    } finally { dispose(); }
});

test('sem resposta, o convite acaba sozinho nos dois aparelhos', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const { ana, beto, dispose } = couple();
    try {
        beto.trip.ask();
        await settle();
        mock.timers.tick(30000);
        await settle();
        assert.deepEqual([ana.trip.offer, beto.trip.offer], [null, null]);
        assert.deepEqual(beto.notices, ['Ana não respondeu ao convite.']);
        assert.deepEqual([ana.left, beto.left], [[], []]);
    } finally { dispose(); mock.timers.reset(); }
});

test('um sim que chega depois de desistir não leva quem convidou, só avisa que o par já foi', async () => {
    const { ana, beto, dispose } = couple();
    try {
        beto.trip.ask();
        await settle();
        ana.trip.accept();
        beto.trip.refuse(); // no mesmo instante: o sim ainda não chegou
        await settle();
        assert.deepEqual([ana.left, beto.left], [['ana'], []]);
        assert.deepEqual(beto.notices, ['Ana já foi para Akai Ville.']);
    } finally { dispose(); }
});

test('os dois convidam ao mesmo tempo: já é um sim, e vão para o mesmo mundo', async () => {
    const { ana, beto, dispose } = couple({ places: ['f:ana', 'f:beto'] });
    try {
        ana.trip.ask();
        beto.trip.ask();
        await settle();
        assert.equal(ana.left.length, 1);
        assert.deepEqual(ana.left, beto.left);
        assert.deepEqual([ana.trip.offer, beto.trip.offer], [null, null]);
    } finally { dispose(); }
});

test('se o par saiu do jogo, o convite some', async () => {
    const { ana, beto, dispose } = couple();
    try {
        beto.trip.ask();
        await settle();
        ana.live.state.online = ana.live.state.active = false;
        ana.receive({ t: 'peer', online: false });
        assert.equal(ana.trip.offer, null);
        beto.live.state.connected = false;
        beto.receive({ t: 'disconnect' });
        assert.equal(beto.trip.offer, null);
        assert.deepEqual([ana.left, beto.left], [[], []]);
    } finally { dispose(); }
});

test('só dá para ir junto com o par na tela, fora da vila e com o Elo atualizado', () => {
    const { ana, beto, dispose } = couple();
    try {
        beto.live.state.active = false;
        assert.equal(beto.trip.possible, false);
        beto.live.state.active = true;
        beto.live.state.profile.place = 'v';
        assert.equal(beto.trip.possible, false, 'já está lá: é só ir');
        beto.live.state.profile = null;
        assert.equal(beto.trip.possible, false);
        ana.live.state.profile.trips = false;
        assert.equal(ana.trip.possible, false);
        ana.trip.ask();
        assert.equal(ana.trip.offer, null);
    } finally { dispose(); }
});

test('com uma janela aberta, o convite espera, e aceitar continua valendo', async () => {
    const { ana, beto, dispose } = couple();
    try {
        ana.busy = true;
        beto.trip.ask();
        await settle();
        assert.equal(ana.trip.offer.incoming, true);
        assert.equal(ana.trip.busy, true);
        ana.busy = false;
        ana.trip.accept();
        await settle();
        assert.deepEqual([ana.left, beto.left], [['ana'], ['ana']]);
    } finally { dispose(); }
});
