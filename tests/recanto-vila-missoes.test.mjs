import test from 'node:test';
import assert from 'node:assert/strict';
import { RECANTO_CROPS, recantoSeedsForSeason } from '../shared/recanto.js';
import { RECANTO_VILLAGERS, cleanVila } from '../shared/recanto-vila.js';
import { VILLAGER_LINES } from '../shared/recanto-vila-falas.js';
import { acceptMission, deliverParcel, finishMission, parcelsFor, trackMissions, vilaItem, villagerMission } from '../shared/recanto-vila-missoes.js';

const MOODS = ['', 'wave', 'yes', 'no', 'happy'], IDS = RECANTO_VILLAGERS.map(p => p.id);
const now = (more = {}) => ({ season: 0, day: 10, animals: true, have: () => 0, ...more });

test('todo morador tem apresentação, cumprimentos, conversas e cinco capítulos', () => {
    assert.deepEqual(Object.keys(VILLAGER_LINES), IDS);
    const check = (id, line) => {
        const [mood, text] = Array.isArray(line) ? line : ['', line];
        assert.ok(MOODS.includes(mood), `${id}: gesto ${mood}`);
        assert.ok(typeof text === 'string' && text.trim() && text.length <= 170, `${id}: fala vazia ou longa demais: ${text}`);
    };
    for (const id of IDS) {
        const L = VILLAGER_LINES[id];
        const answers = list => { assert.ok(list.length >= 2 && list.length <= 4); list.forEach(([label, lines]) => { check(id, label); assert.ok(lines.length); lines.forEach(l => check(id, l)); }); };
        L.meet.say.forEach(l => check(id, l)); answers(L.meet.pick);
        assert.equal(L.hi.length, 4); L.hi.flat(1).forEach(l => check(id, l));
        assert.ok(L.chats.length >= 6); L.chats.forEach(c => { c.say.forEach(l => check(id, l)); answers(c.pick); });
        assert.equal(L.missions.length, 5);
        [...L.missions, ...L.again].forEach(m => [...m.say, m.ask, ...(m.why || []), ...m.yes, ...m.no, ...m.wait, ...m.done, ...(m.there || [])].forEach(l => check(id, l)));
        L.missions.forEach(m => { if (m.type === 'carry') assert.ok(IDS.includes(m.to) && m.to !== id && m.thing && m.there.length, `${id}: ${m.title}`); });
        for (const key of ['love', 'like', 'enough', 'full']) L.gift[key].forEach(l => check(id, l));
        [...L.more, ...L.friend, ...L.rest, ...L.bye].forEach(l => check(id, l));
    }
});

test('o pedido sempre cabe na estação, tem recompensa e não sobra marca no texto', () => {
    for (const id of IDS) for (let n = 0; n < 12; n++) for (let season = 0; season < 4; season++) {
        const m = villagerMission(id, { n }, now({ season }));
        assert.equal(m.state, 'new'); assert.ok(m.reward.coins >= 60 && m.reward.coins <= 1000, `${id} ${n}: ${m.reward.coins}`);
        if (m.type === 'bring') assert.ok(vilaItem(m.key) && m.goal > 0, `${id} ${n}`);
        if (m.lines.key === 'season' || n >= 5) assert.ok(recantoSeedsForSeason(season).includes(m.key.slice(5)), `${id} ${n} pede ${m.key} na estação ${season}`);
        if (m.reward.seeds) assert.ok(RECANTO_CROPS[m.reward.seed].seasons.includes(season));
        [...m.lines.say, m.lines.ask, ...m.lines.wait].flat().forEach(t => assert.ok(!/[{}]/.test(m.fill(t)), t));
    }
});

test('pedido de trazer: aceita, guarda o item mesmo se a estação virar e paga com corações', () => {
    const v = cleanVila({ r: { lina: { n: 3 } } });
    acceptMission(v, villagerMission('lina', v.r.lina, now()));
    const later = villagerMission('lina', v.r.lina, now({ season: 2 }));
    assert.equal(later.state, 'active'); assert.equal(later.key, v.r.lina.k);
    const ready = villagerMission('lina', v.r.lina, now({ have: () => 99 }));
    assert.equal(ready.state, 'ready');
    finishMission(v, ready, 10);
    assert.deepEqual([v.r.lina.n, v.r.lina.s, v.f.lina], [4, 0, 1]);
    assert.equal(villagerMission('lina', v.r.lina, now()).state, 'rest');
    assert.equal(villagerMission('lina', v.r.lina, now({ day: 11 })).state, 'new');
});

test('encomenda passa pelo outro morador antes de valer', () => {
    const v = cleanVila({ r: { lina: { n: 2 } } });
    assert.deepEqual(parcelsFor(v, 'ivo'), []);
    acceptMission(v, villagerMission('lina', v.r.lina, now()));
    assert.deepEqual(parcelsFor(v, 'ivo'), ['lina']); assert.deepEqual(parcelsFor(v, 'teo'), []);
    assert.equal(villagerMission('lina', v.r.lina, now()).state, 'active');
    deliverParcel(v, 'lina');
    assert.deepEqual(parcelsFor(v, 'ivo'), []); assert.equal(villagerMission('lina', v.r.lina, now()).state, 'ready');
});

test('pedido contado só soma depois de aceito e avisa uma vez', () => {
    const v = cleanVila({ r: { lina: { n: 1 } } });
    trackMissions(v, 'water', 5); assert.equal(v.r.lina.p, 0);
    acceptMission(v, villagerMission('lina', v.r.lina, now()));
    assert.deepEqual(trackMissions(v, 'till', 9), []); assert.deepEqual(trackMissions(v, 'water', 9), []);
    assert.deepEqual(trackMissions(v, 'water', 3), ['lina']); assert.deepEqual(trackMissions(v, 'water', 3), []);
    assert.equal(villagerMission('lina', v.r.lina, now()).state, 'ready');
});

test('save antigo (número no lugar do pedido) e save estragado viram um começo limpo', () => {
    const v = cleanVila({ f: { lina: 3, teo: 2.6, nami: 99 }, r: { lina: 2970, teo: { n: -4, s: 7, p: 'x', k: 'crop:nada' }, ivo: null } });
    assert.deepEqual([v.f.lina, v.f.teo, v.f.nami], [3, 2.5, 5]);
    assert.deepEqual(v.r.lina, { n: 0, s: 0, p: 0, k: '', g: 0, d: -1 });
    assert.deepEqual([v.r.teo.n, v.r.teo.p, v.r.teo.k], [0, 0, '']);
    assert.deepEqual(cleanVila(v), v); // limpar de novo não muda nada
});
