// O segredo do Recanto (capítulo 1): senha do casal, bilhete rasgado, pedidos do Nó, surpresa do dia e avisos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    SECRET_SIGNS, canPullForPartner, cleanSecret, codeOf, coraHasHalf, doneWhen, harvestNotice, harvestReady, knock, knownHalf, noticeTime,
    secretId, secretStep, surpriseFor, takeNotice, wholeNote
} from '../shared/recanto-segredo.js';
import { RECANTO_CROPS, recantoOrderDay } from '../shared/recanto.js';

const HOUR = 3600000, DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 30, 15, 0); // 12:00 em Brasília
const two = { ana: { name: 'Ana Souza' }, beto: { name: 'Beto' } }, solo = { ana: { name: 'Ana' } };
const at = (state, step, uid, extra = {}) => secretStep(state, { step, uid, users: two, id: 'casal-1', now: NOW, ...extra });
// Faz vários passos seguidos e devolve o estado final. Cada passo: [nome, quem, extras].
const run = (steps, state = null) => steps.reduce((s, [step, uid, extra]) => at(s, step, uid, extra).state, state);
const refused = (go, code) => assert.throws(go, error => (assert.equal(error.code, code), true));
const open = extra => ['abrir', 'ana', { code: codeOf('casal-1').map(c => c.n), ...extra }];
const inside = [['achar', 'ana'], ['achar', 'beto'], open()];

// ---------- Senha e bilhete ----------
test('a senha é sempre a mesma para o casal e muda de um casal para outro', () => {
    const list = Array.from({ length: 60 }, (_, i) => codeOf(`casal-${i}`));
    for (const code of list) {
        assert.deepEqual(code.map(c => c.sign).sort(), [...SECRET_SIGNS].sort(), 'os três desenhos, uma vez cada');
        assert.equal(new Set(code.map(c => c.n)).size, 3, 'três números diferentes');
        assert.ok(code.every(c => c.n >= 1 && c.n <= 4));
    }
    assert.deepEqual(codeOf('casal-7'), list[7]);
    assert.ok(new Set(list.map(c => JSON.stringify(c))).size > 25);
});

test('uma metade só não abre a porta: a primeira diz a ordem e a segunda diz os números', () => {
    const state = run([['achar', 'ana'], ['achar', 'beto']]);
    assert.equal(knownHalf(state, 'ana'), 'ordem');
    assert.equal(knownHalf(state, 'beto'), 'numeros');
    assert.equal(knownHalf(state, 'carla'), '');
    const alone = run([['achar', 'beto']]);
    assert.equal(knownHalf(alone, 'beto'), 'ordem', 'quem chega primeiro fica com a ordem');
    assert.equal(wholeNote(alone), false);
    assert.equal(wholeNote(state), true);
});

test('achar de novo não troca a metade nem avisa outra vez', () => {
    const first = at(null, 'achar', 'ana');
    assert.equal(first.notice, null);
    const again = at(first.state, 'achar', 'ana', { now: NOW + HOUR });
    assert.deepEqual(again.state, first.state);
    const second = at(again.state, 'achar', 'beto');
    assert.deepEqual([second.notice.to, second.notice.title, second.notice.body], ['ana', 'Beto achou a outra metade', 'Agora vocês podem abrir a porta da árvore.']);
    assert.equal(at(second.state, 'achar', 'beto').notice, null);
});

test('chamar o par: só para quem achou a sua metade, e uma vez por dia', () => {
    refused(() => at(null, 'chamar', 'ana'), 'no_half');
    const called = at(run([['achar', 'ana']]), 'chamar', 'ana');
    assert.deepEqual([called.notice.to, called.notice.title, called.notice.body], ['beto', 'Ana achou um bilhete rasgado', 'A outra metade está na sua fazenda.']);
    assert.equal(at(called.state, 'chamar', 'ana', { now: NOW + HOUR }).notice, null, 'no mesmo dia não repete');
    assert.equal(at(called.state, 'chamar', 'ana', { now: NOW + DAY }).notice.to, 'beto');
    refused(() => at(run([['achar', 'ana'], ['achar', 'beto']]), 'chamar', 'ana'), 'already');
    refused(() => at(at(null, 'achar', 'ana', { users: solo }).state, 'chamar', 'ana', { users: solo }), 'no_partner');
});

test('a Cora entrega a outra metade a quem está sem par ou esperou um dia', () => {
    const waiting = run([['achar', 'ana']]);
    assert.equal(coraHasHalf(waiting, 'ana', two, NOW + 23 * HOUR), false);
    refused(() => at(waiting, 'cora', 'ana', { now: NOW + 23 * HOUR }), 'too_soon');
    assert.equal(coraHasHalf(waiting, 'ana', two, NOW + DAY), true);
    const got = at(waiting, 'cora', 'ana', { now: NOW + DAY });
    assert.equal(wholeNote(got.state), true);
    const alone = at(null, 'achar', 'ana', { users: solo }).state;
    assert.equal(coraHasHalf(alone, 'ana', solo, NOW), true, 'sem par, não precisa esperar');
    assert.equal(wholeNote(at(alone, 'cora', 'ana', { users: solo }).state), true);
    assert.equal(coraHasHalf(got.state, 'ana', two, NOW + 2 * DAY), false, 'já entregou');
    assert.equal(coraHasHalf(null, 'ana', solo, NOW), false, 'ainda não achou a primeira metade');
});

// ---------- Bater na porta ----------
test('três números certos na ordem abrem; um erro volta ao começo e o segundo erro traz a dica', () => {
    const code = [{ sign: '🐟', n: 2 }, { sign: '🌙', n: 1 }, { sign: '🌾', n: 3 }];
    let p = knock(code, undefined, 2); assert.deepEqual([p.step, p.miss, p.result], [1, 0, 'certo']);
    p = knock(code, p, 1); assert.deepEqual([p.step, p.result], [2, 'certo']);
    assert.equal(knock(code, p, 3).result, 'aberta');
    p = knock(code, p, 2); assert.deepEqual([p.step, p.miss, p.result, p.hint], [0, 1, 'errado', '']);
    p = knock(code, p, 5); assert.deepEqual([p.miss, p.hint], [2, 'Comece pelo 🐟: duas batidas e espere.']);
    assert.equal(knock([{ sign: '🌙', n: 1 }, ...code.slice(1)], { step: 0, miss: 1 }, 4).hint, 'Comece pelo 🌙: uma batida e espere.');
});

test('o servidor só abre com o bilhete inteiro e com a senha certa', () => {
    const right = codeOf('casal-1').map(c => c.n);
    refused(() => at(run([['achar', 'ana']]), 'abrir', 'ana', { code: right }), 'half_note');
    const whole = run([['achar', 'ana'], ['achar', 'beto']]);
    refused(() => at(whole, 'abrir', 'ana', { code: [...right].reverse().map(n => n + 1) }), 'wrong_code');
    refused(() => at(whole, 'abrir', 'ana'), 'wrong_code');
    const opened = at(whole, 'abrir', 'beto', { code: right });
    assert.deepEqual(opened.state.open, { by: 'beto', at: NOW });
    assert.equal(opened.notice.to, 'ana');
    const later = at(opened.state, 'abrir', 'ana', { code: right, now: NOW + HOUR });
    assert.deepEqual([later.state.open.by, later.notice], ['beto', null], 'quem abriu primeiro continua sendo quem abriu');
});

// ---------- O Nó ----------
test('cada um faz uma das duas perguntas', () => {
    const state = run([...inside, ['perguntar', 'ana', { pick: 1 }]]);
    assert.equal(state.asked.ana, 1);
    assert.equal(at(state, 'perguntar', 'beto', { pick: 1 }).state.asked.beto, 0, 'a que sobrou');
    assert.equal(at(state, 'perguntar', 'ana', { pick: 0 }).state.asked.ana, 1, 'a escolha não muda');
    refused(() => at(run([['achar', 'ana']]), 'perguntar', 'ana', { pick: 0 }), 'closed');
    refused(() => at(run(inside), 'perguntar', 'ana', { pick: 7 }), 'invalid');
});

test('os três pedidos podem ser feitos por qualquer um, em qualquer hora, e o último acorda a árvore', () => {
    refused(() => at(run([['achar', 'ana']]), 'pedido', 'ana', { gift: 'pao' }), 'closed');
    refused(() => at(run(inside), 'pedido', 'ana', { gift: 'bolo' }), 'invalid');
    let state = run([...inside, ['pedido', 'beto', { gift: 'pao', now: NOW + 1 }], ['pedido', 'ana', { gift: 'pao', now: NOW + 9 }]]);
    assert.deepEqual(state.gifts.pao, { by: 'beto', at: NOW + 1 }, 'vale quem fez primeiro');
    state = run([['pedido', 'ana', { gift: 'peixe' }], ['pedido', 'ana', { gift: 'fio' }], ['pedido', 'ana', { gift: 'fio' }]], state);
    assert.equal(state.awake, 0, 'falta o Beto puxar');
    const last = at(state, 'pedido', 'beto', { gift: 'fio', now: NOW + HOUR });
    assert.equal(last.state.awake, NOW + HOUR);
    assert.deepEqual([last.notice.to, last.notice.title], ['ana', 'A árvore acordou']);
    assert.equal(at(state, 'pedido', 'beto', { gift: 'pao' }).notice, null, 'um pedido repetido não avisa');
});

test('sozinho, um puxão basta; se o par sumir por um dia, dá para puxar por ele', () => {
    const alone = { users: solo, id: 'ana' }, code = codeOf('ana').map(c => c.n);
    let mine = ['achar', 'cora'].reduce((s, step) => at(s, step, 'ana', alone).state, null);
    mine = at(mine, 'abrir', 'ana', { ...alone, code }).state;
    for (const gift of ['pao', 'peixe', 'fio']) mine = at(mine, 'pedido', 'ana', { ...alone, gift }).state;
    assert.equal(mine.awake, NOW);
    const waiting = run([...inside, ['pedido', 'ana', { gift: 'pao' }], ['pedido', 'ana', { gift: 'peixe' }], ['pedido', 'ana', { gift: 'fio' }]]);
    assert.equal(canPullForPartner(waiting, 'ana', two, NOW + HOUR), false);
    assert.equal(canPullForPartner(waiting, 'ana', two, NOW + DAY), true);
    assert.equal(canPullForPartner(waiting, 'beto', two, NOW + DAY), false, 'o Beto puxa por ele mesmo');
    assert.equal(at(waiting, 'pedido', 'ana', { gift: 'fio', now: NOW + DAY }).state.awake, NOW + DAY);
});

test('o fim do capítulo só vale com a árvore acordada e guarda a primeira vez', () => {
    refused(() => at(run(inside), 'fim', 'ana'), 'asleep');
    const awake = run([...inside, ...['pao', 'peixe', 'fio'].map(gift => ['pedido', 'ana', { gift }]), ['pedido', 'beto', { gift: 'fio' }]]);
    const end = at(awake, 'fim', 'beto', { now: NOW + 5 });
    assert.deepEqual([end.state.end, end.notice], [{ by: 'beto', at: NOW + 5 }, null]);
    assert.deepEqual(at(end.state, 'fim', 'ana', { now: NOW + 9 }).state.end, { by: 'beto', at: NOW + 5 });
});

test('quem não é do casal e passos desconhecidos são recusados', () => {
    refused(() => at(null, 'achar', 'xavier'), 'forbidden');
    refused(() => at(null, 'voar', 'ana'), 'invalid');
});

test('quem jogava sem par leva o avanço para o casal', () => {
    const alone = { users: solo, id: 'ana' };
    const mine = ['achar', 'cora'].reduce((s, step) => at(s, step, 'ana', alone).state, null);
    const both = at(mine, 'achar', 'beto').state;
    assert.equal(wholeNote(both), true);
    assert.equal(knownHalf(both, 'beto'), 'numeros');
});

test('o que vem estragado do banco vira um estado vazio e válido', () => {
    for (const raw of [null, 'x', [], { half: 3, gifts: 'a', open: { by: 1 }, day: { d: 'z' } }]) {
        const state = cleanSecret(raw);
        assert.deepEqual([state.half, state.open, state.awake, state.gifts, state.day], [{}, null, 0, { pao: null, peixe: null, fio: {} }, null]);
    }
    const good = run([...inside, ['pedido', 'ana', { gift: 'fio' }], ['surpresa', 'ana', { did: 'pegar', now: NOW + DAY }]]);
    assert.deepEqual(cleanSecret(JSON.parse(JSON.stringify(good))), good);
});

test('o avanço fica num documento do casal, ou no da própria pessoa quando ela está sem par', () => {
    assert.deepEqual(secretId({ uid: 'ana', coupleId: '7501', partner: 'beto' }), { id: '7501', path: ['relationships', '7501', 'recanto', 'segredo'] });
    assert.deepEqual(secretId({ uid: 'ana', coupleId: '7501', partner: '' }), { id: 'ana', path: ['userProfiles', 'ana', 'recanto', 'segredo'] });
    assert.deepEqual(secretId({ uid: 'ana', coupleId: '', partner: 'beto' }).id, 'ana');
});

// ---------- Quem fez e quando ----------
test('o pedido feito diz quem e quando, sem inventar hora', () => {
    const say = when => doneWhen('Beto', 'assou', when, NOW);
    assert.equal(say(Date.UTC(2026, 11, 30, 10, 0)), 'Beto assou hoje cedo');
    assert.equal(say(Date.UTC(2026, 11, 30, 14, 20)), 'Beto assou às 11:20');
    assert.equal(say(NOW - 30000), 'Beto assou agora há pouco');
    assert.equal(say(NOW - DAY), 'Beto assou ontem');
    assert.equal(say(NOW - 3 * DAY), 'Beto assou há 3 dias');
});

// ---------- Surpresa do dia ----------
test('a surpresa começa no segundo dia, é uma por dia, igual para os dois e não repete no dia seguinte', () => {
    const state = run([['achar', 'ana']]), day = recantoOrderDay(NOW);
    assert.equal(surpriseFor(null, 'casal-1', day), null);
    assert.equal(surpriseFor(state, 'casal-1', day), null);
    const kinds = Array.from({ length: 9 }, (_, i) => surpriseFor(state, 'casal-1', day + 1 + i));
    assert.equal(new Set(kinds.map(k => k.kind)).size, 3);
    kinds.slice(1).forEach((k, i) => assert.notEqual(k.kind, kinds[i].kind));
    assert.deepEqual(surpriseFor(state, 'casal-1', day + 1), kinds[0]);
    assert.ok(new Set(Array.from({ length: 12 }, (_, i) => surpriseFor(state, 'casal-1', day + 1 + i * 3).spot)).size > 1, 'muda de lugar');
});

test('quem acha a surpresa pega ou deixa para o outro; no dia seguinte tem outra', () => {
    const state = run([['achar', 'ana']]), tomorrow = NOW + DAY;
    refused(() => at(state, 'surpresa', 'ana', { did: 'pegar' }), 'no_surprise');
    const left = at(state, 'surpresa', 'ana', { did: 'deixar', now: tomorrow });
    assert.equal(left.state.day.left, 'ana');
    assert.deepEqual([left.notice.to, left.notice.title], ['beto', 'Ana deixou uma surpresa para você']);
    const taken = at(left.state, 'surpresa', 'beto', { did: 'pegar', now: tomorrow + HOUR });
    assert.deepEqual([taken.state.day.by, taken.notice], ['beto', null]);
    refused(() => at(taken.state, 'surpresa', 'ana', { did: 'pegar', now: tomorrow + HOUR }), 'taken');
    assert.equal(at(taken.state, 'surpresa', 'ana', { did: 'pegar', now: tomorrow + DAY }).state.day.by, 'ana');
    refused(() => at(state, 'surpresa', 'ana', { did: 'deixar', now: tomorrow, users: solo }), 'no_partner');
    refused(() => at(state, 'surpresa', 'ana', { did: 'comer', now: tomorrow }), 'invalid');
});

// ---------- Avisos ----------
test('nenhum aviso entre 22h e 8h: ele espera as 8h', () => {
    const brasilia = (d, h, m = 0) => Date.UTC(2026, 11, d, h + 3, m);
    assert.equal(noticeTime(brasilia(30, 12)), brasilia(30, 12));
    assert.equal(noticeTime(brasilia(30, 8)), brasilia(30, 8));
    assert.equal(noticeTime(brasilia(30, 21, 59)), brasilia(30, 21, 59));
    assert.equal(noticeTime(brasilia(30, 22)), brasilia(31, 8));
    assert.equal(noticeTime(brasilia(30, 3, 15)), brasilia(30, 8));
});

test('no máximo 2 avisos por dia, e a contagem zera no dia seguinte', () => {
    let log = takeNotice(undefined, NOW); assert.deepEqual(log, { d: recantoOrderDay(NOW), n: 1 });
    log = takeNotice(log, NOW + 1); assert.equal(log.n, 2);
    assert.equal(takeNotice(log, NOW + 2), null);
    assert.deepEqual(takeNotice(log, NOW + DAY), { d: recantoOrderDay(NOW) + 1, n: 1 });
});

test('a colheita avisa uma vez só, quando a plantação inteira fica pronta', () => {
    const wheat = RECANTO_CROPS.wheat.growMs, berries = RECANTO_CROPS.berries.growMs;
    const farm = { fast: false, tiles: { '0,0': { c: 'wheat', w: NOW }, '0,1': { c: 'berries', w: NOW }, '0,2': { c: '', w: 0 }, '0,3': { s: 1, c: '', w: 0 } } };
    assert.deepEqual(harvestReady(farm, NOW), { at: NOW + berries, crops: { wheat: 1, berries: 1 }, n: 2 });
    farm.tiles['0,1'] = { c: 'berries', w: 0 };
    assert.equal(harvestReady(farm, NOW), null, 'uma planta sem água não fica pronta sozinha');
    assert.equal(harvestReady({ tiles: { '0,0': { c: 'wheat', w: NOW - wheat - 1 } } }, NOW).at, NOW, 'o que já está pronto vale agora');
    assert.equal(harvestReady({ tiles: {} }, NOW), null);
    const quick = harvestReady({ tiles: { '0,0': { c: 'wheat', w: NOW, f: 1 } } }, NOW).at;
    assert.ok(quick > NOW && quick < NOW + wheat, 'adubo e carinho aceleram');
});

test('o aviso da colheita conta as plantas', () => {
    const say = (crops, n) => harvestNotice({ crops, n }).body;
    assert.equal(harvestNotice({ crops: { wheat: 9 }, n: 9 }).title, 'Sua colheita está pronta');
    assert.equal(say({ wheat: 9 }, 9), '9 trigos esperando por você.');
    assert.equal(say({ carrot: 1 }, 1), '1 cenoura esperando por você.');
    assert.equal(say({ wheat: 6, berries: 3 }, 9), '9 plantas esperando por você.');
});
