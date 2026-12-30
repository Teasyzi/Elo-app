// A surpresa do dia: o que aparece, onde, o que cada um dos dois vê e o que ela dá. O que vale para o casal está em recanto-segredo.test.mjs.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { recantoOrderDay } from '../shared/recanto.js';
import { castSpot, inWater } from '../shared/recanto-fishing.js';
import { HOUSE_CELL, RECANTO_FURNITURE, cleanFurn } from '../shared/recanto-house.js';
import { cleanSecret } from '../shared/recanto-segredo.js';
import { migrateFarmState, newFarmState } from '../src/recanto/farm-model.js';
import { FARM_PIER, pierHeight } from '../src/recanto/pier.js';
import { leaveLines } from '../src/recanto/segredo-roteiro.js';
import { starLamp } from '../src/recanto/star-lamp.js';
import { CHALLENGES, SPOTS, foundCard, giveSurprise, henStep, nearestSpot, surpriseCard, surprisePrize, surpriseToday, surpriseView } from '../src/recanto/surpresa-regras.js';

const DAY = 24 * 3600 * 1000, NOW = Date.UTC(2026, 11, 28, 15), users = { ana: { name: 'Ana Lima' }, beto: { name: 'Beto' } };
const state = (more = {}) => cleanSecret({ half: { ana: NOW - 5 * DAY }, first: 'ana', at: NOW - 5 * DAY, ...more });
const farm = (more = {}) => ({ inv: {}, furn: {}, plots: {}, stats: {}, ...more });
const see = (more = {}) => surpriseToday({ seg: 3, state: state(), id: 'casal', uid: 'ana', now: NOW, farm: farm(), ...more });
// O primeiro dia, a partir de agora, em que a surpresa é esta.
const dayOf = (kind, more) => { for (let i = 0; i < 9; i++) { const today = see({ now: NOW + i * DAY, ...more }); if (today.kind === kind) return { now: NOW + i * DAY, today }; } throw new Error(kind); };

test('a surpresa começa no dia seguinte ao do bilhete, só para quem já pegou o papel', () => {
    assert.equal(see({ state: null }), null);
    assert.equal(see({ seg: 2 }), null);
    assert.equal(see({ state: state({ at: NOW }) }), null);
    assert.equal(see().status, 'livre');
    assert.equal(see().day, recantoOrderDay(NOW));
});

test('cada um dos dois vê a mesma surpresa, e ela some das duas fazendas quando alguém pega', () => {
    const d = recantoOrderDay(NOW), mine = see({ state: state({ day: { d, by: 'ana' } }) }), other = see({ uid: 'beto', state: state({ day: { d, by: 'ana' } }) });
    assert.equal(see().kind, see({ uid: 'beto' }).kind);
    assert.equal(mine.status, 'minha');
    assert.equal(other.status, 'dele');
    assert.equal(see({ state: state({ day: { d: d - 1, by: 'ana' } }) }).status, 'livre');
    assert.equal(see({ state: state({ day: { d, by: 'ana' } }), farm: farm({ stats: { sur: d } }) }).status, 'feita');
});

test('a galinha pega perto da meia-noite continua valendo no dia seguinte, até alguém pegar a nova', () => {
    const { now } = dayOf('galinha'), d = recantoOrderDay(now), day = { d, by: 'ana' }, next = { now: now + DAY, state: state({ day }) };
    assert.deepEqual([see(next).kind, see(next).status, see(next).day], ['galinha', 'minha', d]);
    assert.equal(see({ ...next, uid: 'beto' }).status, 'livre'); // o par já vê a surpresa nova
    assert.equal(see({ ...next, farm: farm({ stats: { sur: d } }) }).status, 'livre'); // já foi entregue
    assert.equal(see({ ...next, now: now + 2 * DAY }).status, 'livre'); // só vale até o dia seguinte
});

test('a surpresa vai para o lugar livre mais perto do ponto escolhido', () => {
    const spots = [{ x: 0, z: 0 }, { x: 5, z: 5 }, { x: 9, z: 9 }];
    assert.deepEqual(nearestSpot([6, 6], spots), { x: 5, z: 5 });
    assert.deepEqual(nearestSpot([6, 6], spots, s => s.x !== 5), { x: 9, z: 9 });
    assert.equal(nearestSpot([6, 6], spots, () => false), null);
});

test('a galinha deixa chegar quem vem andando, e foge de quem corre', () => {
    const free = (x, z) => Math.abs(x) < 20 && Math.abs(z) < 20;
    const chase = speed => {
        const hen = { x: 0, z: 0, yaw: 0, rest: 0 }, me = { x: 0, z: 8 }; let least = 99;
        for (let i = 0; i < 240; i++) {
            const dx = hen.x - me.x, dz = hen.z - me.z, d = Math.hypot(dx, dz) || 1;
            if (d > 0.8) { me.x += dx / d * speed / 30; me.z += dz / d * speed / 30; }
            henStep(hen, { ...me, fast: speed > 3 }, 1 / 30, free, () => 0.5);
            assert.ok(free(hen.x, hen.z)); least = Math.min(least, Math.hypot(hen.x - me.x, hen.z - me.z));
        }
        return least;
    };
    assert.ok(chase(2.2) < 1.2, 'andando, chega perto');
    assert.ok(chase(4.1) > 1.6, 'correndo, não alcança');
});

test('a garrafa dá 5 minhocas e um desafio, que muda a cada garrafa e só repete depois da lista toda', () => {
    const { today } = dayOf('garrafa'), save = farm({ inv: { 'item:minhoca': 2 } }), got = giveSurprise(save, today, true);
    assert.equal(save.inv['item:minhoca'], 7);
    assert.equal(save.stats.sur, today.day);
    assert.ok(CHALLENGES.includes(got.challenge));
    assert.equal(giveSurprise(save, today, true), null, 'não dá duas vezes');
    assert.equal(save.inv['item:minhoca'], 7);
    const papers = [];
    for (let i = 0; papers.length < CHALLENGES.length; i++) { const next = see({ now: NOW + i * DAY }); if (next.kind === 'garrafa') papers.push(giveSurprise(farm(), next, true).challenge); }
    assert.equal(new Set(papers).size, CHALLENGES.length);
});

test('quem joga sem par recebe um desafio para uma pessoa', () => {
    const { challenge } = giveSurprise(farm(), dayOf('garrafa').today, false);
    assert.ok(challenge && !CHALLENGES.includes(challenge));
});

test('a galinha dá 3 ovos', () => {
    const save = farm({ inv: { 'prod:egg': 1 } });
    giveSurprise(save, dayOf('galinha').today, true);
    assert.equal(save.inv['prod:egg'], 4);
});

test('a estrela vira luminária em Guardados, com aviso; com duas em casa, vem adubo da sorte', () => {
    const { today } = dayOf('estrela'), save = farm({ stats: { news: ['oven'] } });
    assert.match(surprisePrize(save, 'estrela')[1], /Luminária/);
    assert.equal(giveSurprise(save, today, true).item, 'lamp_star');
    assert.equal(save.furn.lamp_star, 1);
    const rich = farm({ furn: { lamp_star: 1 }, plots: { p1: { it: [{ i: 'lamp_star' }] } } });
    assert.match(surprisePrize(rich, 'estrela')[1], /adubos da sorte/i);
    assert.equal(giveSurprise(rich, today, true).item, undefined);
    assert.equal(rich.inv['item:adubo_sorte'], 2);
    assert.equal(rich.furn.lamp_star, 1);
});

test('o save guarda o dia da última surpresa', () => {
    const save = newFarmState(); save.stats.sur = 20450;
    assert.equal(migrateFarmState(JSON.parse(JSON.stringify(save))).stats.sur, 20450);
    save.stats.sur = 'x';
    assert.equal(migrateFarmState(JSON.parse(JSON.stringify(save))).stats.sur, undefined);
});

test('o cartão da surpresa: pegar ou deixar para o par', () => {
    const { today } = dayOf('garrafa'), card = surpriseCard({ today, farm: farm(), uid: 'ana', users });
    assert.deepEqual([card.title, card.leave], ['Uma garrafa no lago', 'Deixar para Beto ver']);
    assert.equal(surpriseCard({ today, farm: farm(), uid: 'ana', users: { ana: users.ana } }).leave, '');
    const left = { ...today, left: 'beto' };
    assert.equal(surpriseCard({ today: left, farm: farm(), uid: 'ana', users }).note, 'Beto deixou para você.');
    assert.equal(surpriseCard({ today: left, farm: farm(), uid: 'ana', users }).leave, '');
    assert.equal(surpriseCard({ today: left, farm: farm(), uid: 'beto', users }).note, 'Você deixou para Ana ver.');
});

test('o cartão do objetivo acompanha: primeiro o mistério, depois o que fazer', () => {
    const view = (kind, more = {}) => surpriseView({ today: dayOf(kind).today, uid: 'ana', night: false, place: 'farm', begun: false, cool: false, ...more });
    assert.deepEqual([view('garrafa').title, view('garrafa').at], ['Hoje tem algo diferente na fazenda', 'surpresa']);
    assert.equal(view('garrafa', { begun: true }).title, 'Pesque a garrafa');
    assert.equal(view('galinha', { begun: true }).title, 'Pegue a galinha fujona');
    // Com a galinha, o caminho é a vila.
    const mine = { ...dayOf('galinha').today, status: 'minha' };
    assert.deepEqual([surpriseView({ today: mine, uid: 'ana', place: 'farm' }).at, surpriseView({ today: mine, uid: 'ana', place: 'vila' }).at], ['gate', 'cora']);
    // A estrela só existe à noite: de dia não há seta, e ela não tira o objetivo da frente.
    assert.deepEqual([view('estrela').soft, view('estrela').at], [true, '']);
    assert.equal(view('estrela', { night: true }).at, 'surpresa');
    assert.equal(view('estrela', { night: true, begun: true }).title, 'Esfrie a estrela');
    assert.equal(view('estrela', { night: true, begun: true, cool: true }).title, 'Pegue a estrela');
    // Deixou para o par, ou alguém já pegou: não pede mais nada.
    assert.equal(surpriseView({ today: { ...dayOf('garrafa').today, left: 'ana' }, uid: 'ana', place: 'farm' }), null);
    assert.equal(surpriseView({ today: { ...dayOf('garrafa').today, status: 'dele' }, uid: 'ana', place: 'farm' }), null);
    assert.equal(surpriseView({ today: null, uid: 'ana', place: 'farm' }), null);
    // Quem recebeu do par sabe de quem veio.
    const given = surpriseView({ today: { ...dayOf('garrafa').today, left: 'beto' }, uid: 'ana', place: 'farm', users: { ana: { name: 'Ana' }, beto: { name: 'Beto Lima' } } });
    assert.deepEqual([given.title, given.at], ['Beto deixou algo para você ver', 'surpresa']);
});

test('ao entrar, a pessoa sabe que o par achou, e lê o mesmo desafio', () => {
    const { today } = dayOf('garrafa'), card = foundCard({ ...today, by: 'beto', status: 'dele' }, users);
    assert.equal(card.title, 'Beto pescou a garrafa de hoje');
    assert.equal(card.paper, giveSurprise(farm(), today, true).challenge);
    const hen = foundCard({ ...dayOf('galinha').today, by: 'beto' }, users);
    assert.match(hen.title, /^Beto pegou a galinha fujona/);
    assert.equal(hen.paper, '');
});

test('quem sai lembra da surpresa que ficou; se já foi pega, sabe que amanhã tem outra', () => {
    const base = { seg: 6, uid: 'ana', users, now: NOW, inv: {}, crop: null, state: state({ half: { ana: NOW - 5 * DAY, beto: NOW - 5 * DAY }, open: { by: 'ana', at: NOW - DAY }, awake: NOW - DAY, end: { by: 'ana', at: NOW - DAY } }) };
    assert.match(leaveLines({ ...base, today: see() })[0][1], /surpresa de hoje/);
    assert.match(leaveLines({ ...base, today: { ...see(), status: 'feita' } })[0][1], /Amanhã/);
    assert.deepEqual(leaveLines({ ...base, today: null }), [['✨', 'Amanhã tem algo diferente na fazenda']]);
});

test('toda garrafa fica na água aberta, ao alcance da vara de bambu', () => {
    const lake = { x: -15, z: 14, rx: 3.6, rz: 2.8, boat: { x: -13.9, z: 15, r: 1.15 }, deck: p => pierHeight(FARM_PIER, p.x, p.z) };
    SPOTS.garrafa.forEach(([x, z]) => {
        let near = Infinity;
        for (let a = 0; a < Math.PI * 2; a += 0.05) {
            const from = { x: lake.x + Math.cos(a) * (lake.rx + 1), z: lake.z + Math.sin(a) * (lake.rz + 1) }, spot = castSpot(lake, from.x, from.z, Math.atan2(x - from.x, z - from.z), Math.min(3.7, Math.hypot(x - from.x, z - from.z)));
            if (spot) near = Math.min(near, Math.hypot(spot.x - x, spot.z - z));
        }
        assert.ok(inWater(lake, x, z) < 0.84, `${x},${z}`);
        assert.ok(near < 0.6, `${x},${z}: a boia cai a ${near.toFixed(2)} m`);
    });
});

test('a luminária de estrela não se compra, cabe num quadradinho e fica apoiada no chão', () => {
    const def = RECANTO_FURNITURE.lamp_star, { box, parts } = starLamp();
    assert.equal(def.gift, true);
    assert.deepEqual(cleanFurn({ lamp_star: 2 }), { lamp_star: 2 });
    assert.ok(box instanceof THREE.Box3 && Math.abs(box.min.y) < 0.02 && box.max.y > 0.7);
    ['x', 'z'].forEach(k => assert.equal(Math.max(1, Math.ceil((box.max[k] - box.min[k]) / HOUSE_CELL - 0.2)), 1));
    assert.ok(parts.length <= 3, 'poucas chamadas de desenho');
});
