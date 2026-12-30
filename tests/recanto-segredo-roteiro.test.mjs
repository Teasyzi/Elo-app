// O roteiro do segredo do Recanto: em que ponto cada pessoa está, o que o cartão pede, os pedidos do Nó e o "Até já".
import test from 'node:test';
import assert from 'node:assert/strict';
import { SEG, breadToGive, doorStep, firstCropDone, openingStep, fishToGive, leaveLines, noteParts, requestRows, secretView, seenBy, treeLook, noTalk } from '../src/recanto/segredo-roteiro.js';
import { cleanStart } from '../src/recanto/starter-kit.js';
import { cleanSecret, codeOf, secretStep } from '../shared/recanto-segredo.js';
import { addCatch } from '../shared/recanto-fishing.js';

const DAY = 86400000, NOW = Date.UTC(2026, 11, 30, 15, 0); // 12:00 em Brasília
const two = { ana: { name: 'Ana Souza' }, beto: { name: 'Beto' } }, solo = { ana: { name: 'Ana' } };
const run = (steps, users = two, at = NOW) => steps.reduce((s, [step, uid, extra]) => secretStep(s, { step, uid, users, id: 'casal-1', now: at, ...extra }).state, null);
const code = codeOf('casal-1').map(c => c.n), opened = [['achar', 'ana'], ['achar', 'beto'], ['abrir', 'ana', { code }]];
const awake = [...opened, ['pedido', 'ana', { gift: 'pao' }], ['pedido', 'beto', { gift: 'peixe' }], ['pedido', 'ana', { gift: 'fio' }], ['pedido', 'beto', { gift: 'fio' }]];
const me = (seg, steps, more = {}) => ({ seg, state: steps ? run(steps) : cleanSecret(null), uid: 'ana', users: two, now: NOW, inv: {}, ...more });

test('o ponto da história de cada pessoa fica no save dela', () => {
    assert.equal(cleanStart({ seg: 3 }).seg, 3);
    for (const bad of [-1, 7, 2.5, '3', null, undefined, NaN]) assert.equal('seg' in cleanStart({ seg: bad }), false, String(bad));
});

test('a primeira colheita termina com 9 pés, ou quando a pessoa já passou desse objetivo', () => {
    assert.equal(firstCropDone({ stats: { harvested: 8, goal: 0 } }), false);
    assert.equal(firstCropDone({ stats: { harvested: 9, goal: 0 } }), true);
    assert.equal(firstCropDone({ stats: { harvested: 2, goal: 1 } }), true);
    // Quem começa agora vê a abertura, e a faísca só depois da primeira colheita.
    const novato = (seg, wait, done = false) => openingStep({ seg, done, wait, heard: true });
    assert.deepEqual([novato(SEG.novo, 0.1), novato(SEG.novo, 0.3), novato(SEG.visto, 9), novato(SEG.visto, 1, true), novato(SEG.visto, 1.5, true)], ['', 'abertura', '', '', 'faisca']);
    // Quem já joga nunca vê a abertura de quem começa: espera o servidor contar o avanço, e a árvore aparece.
    const antigo = (wait, heard) => openingStep({ seg: SEG.novo, done: true, wait, heard });
    assert.deepEqual([antigo(0.3, true), antigo(1.9, true), antigo(2.1, true), antigo(2.1, false), antigo(6.1, false)], ['', '', 'faisca', '', 'faisca']);
    assert.equal(openingStep({ seg: SEG.bateram, done: true, wait: 99, heard: true }), '');
});

test('o que o servidor já sabe vale mesmo se o save perdeu o avanço (aparelho com a versão antiga)', () => {
    const base = { half: { ana: 1, beto: 2 }, first: 'ana', at: 1 };
    assert.equal(seenBy(null, 'ana'), SEG.novo);
    assert.equal(seenBy(cleanSecret({}), 'ana'), SEG.novo);
    assert.equal(seenBy(cleanSecret({ half: { beto: 1 } }), 'ana'), SEG.novo);
    assert.equal(seenBy(cleanSecret(base), 'ana'), SEG.papel);
    assert.equal(seenBy(cleanSecret({ ...base, asked: { ana: 1 } }), 'ana'), SEG.no);
    assert.equal(seenBy(cleanSecret({ ...base, asked: { ana: 1 }, awake: 5, end: { by: 'ana', at: 9 } }), 'ana'), SEG.fim);
    assert.equal(seenBy(cleanSecret({ ...base, asked: { ana: 1 }, awake: 5, end: { by: 'ana', at: 9 } }), 'beto'), SEG.papel);
});

// ---------- Porta ----------
test('a porta faz uma coisa por vez, na ordem da história', () => {
    const half = [['achar', 'ana']], whole = [['achar', 'ana'], ['achar', 'beto']];
    assert.equal(doorStep(me(SEG.novo, null)), 'silencio');
    assert.equal(doorStep(me(SEG.visto, null)), 'silencio');
    assert.equal(doorStep(me(SEG.bateram, null)), 'bater');
    assert.equal(doorStep(me(SEG.papel, half)), 'metade');
    assert.equal(doorStep(me(SEG.papel, whole)), 'senha');
    assert.equal(doorStep(me(SEG.papel, opened)), 'conhecer');
    assert.equal(doorStep(me(SEG.no, opened)), 'pedidos');
    assert.equal(doorStep(me(SEG.no, awake)), 'acordar');
    assert.equal(doorStep(me(SEG.acordou, awake)), 'entrar');
    assert.equal(doorStep(me(SEG.fim, awake)), 'entrar');
});
test('quem chega depois de o par abrir a porta não precisa bater: conhece o Nó', () => {
    assert.equal(doorStep(me(SEG.bateram, opened)), 'conhecer');
    assert.equal(doorStep(me(SEG.bateram, awake)), 'conhecer');
});
test('num casal novo, vale o que este casal já fez, e quem conhece o Nó não conhece de novo', () => {
    assert.equal(doorStep(me(SEG.fim, [['achar', 'ana']])), 'metade');
    assert.equal(treeLook(me(SEG.fim, [['achar', 'ana']])), 'bate');
    assert.equal(doorStep(me(SEG.fim, opened)), 'pedidos');
    assert.equal(treeLook(me(SEG.fim, opened)), 'aberta');
    assert.equal(doorStep(me(SEG.fim, awake)), 'entrar');
});
test('sem resposta do servidor, a porta espera', () => {
    assert.equal(doorStep({ ...me(SEG.papel, null), state: null }), 'espera');
    assert.equal(doorStep({ ...me(SEG.bateram, null), state: null }), 'bater', 'bater e ouvir a resposta não depende da internet');
});

test('a árvore fica como o casal deixou; quem visita vê a do casal', () => {
    assert.equal(treeLook(me(SEG.visto, null)), 'dorme');
    assert.equal(treeLook(me(SEG.bateram, null)), 'bate');
    assert.equal(treeLook(me(SEG.papel, opened)), 'aberta');
    assert.equal(treeLook(me(SEG.no, awake)), 'aberta', 'só floresce para quem já viu ela acordar');
    assert.equal(treeLook(me(SEG.acordou, awake)), 'acordada');
    assert.equal(treeLook(me(SEG.novo, awake, { visiting: true })), 'acordada');
    assert.equal(treeLook({ ...me(SEG.fim, null), state: null }), 'acordada', 'sem internet continua florida para quem já viu');
});

// ---------- Cartão do objetivo ----------
test('o cartão chama para a porta quando há o que fazer lá, e não atrapalha a espera', () => {
    const view = secretView(me(SEG.bateram, null));
    assert.deepEqual([view.e, view.title, view.text, view.at, !!view.soft], ['🚪', 'Descubra quem bateu', 'Bata de volta na porta.', 'tree', false]);
    assert.equal(secretView(me(SEG.visto, null)), null);
    assert.equal(secretView(me(SEG.papel, [['achar', 'ana']])), null, 'esperando o par: os objetivos de sempre seguem');
    assert.match(secretView(me(SEG.papel, [['achar', 'ana'], ['achar', 'beto']])).title, /Abra a porta/);
    assert.equal(secretView(me(SEG.acordou, awake)).at, 'tree');
});
test('a Cora só entra no cartão quando ela já achou a outra metade', () => {
    const waiting = me(SEG.papel, [['achar', 'ana']], { place: 'farm' });
    assert.equal(secretView(waiting), null);
    const later = secretView({ ...waiting, now: NOW + DAY });
    assert.equal(later.at, 'gate'); assert.match(later.text, /Cora/);
    assert.equal(secretView({ ...waiting, now: NOW + DAY, place: 'vila' }).at, 'cora');
    const alone = { ...me(SEG.papel, null), users: solo, state: run([['achar', 'ana']], solo) };
    assert.equal(secretView(alone).at, 'gate', 'sem par, a Cora já tem');
});
test('os pedidos do Nó só tomam o cartão quando dá para entregar agora', () => {
    const none = secretView(me(SEG.no, [...opened, ['pedido', 'ana', { gift: 'fio' }]]));
    assert.equal(none.soft, true);
    const ready = secretView(me(SEG.no, [...opened, ['pedido', 'ana', { gift: 'fio' }]], { inv: { 'item:prato_pao': 1 } }));
    assert.equal(!!ready.soft, false); assert.equal(ready.at, 'tree'); assert.match(ready.text, /pão/);
    assert.equal(!!secretView(me(SEG.no, opened)).soft, false, 'ainda falta o puxão dela');
});
test('no dia em que o capítulo termina o cartão fala do próximo, sem prometer data', () => {
    const ended = [...awake, ['fim', 'ana']], view = secretView(me(SEG.fim, ended));
    assert.equal(view.title, 'Capítulo 2: A tesoura'); assert.equal(view.soft, true); assert.doesNotMatch(view.text, /amanhã/i);
    assert.equal(secretView(me(SEG.fim, ended, { now: NOW + DAY })), null);
});

// ---------- Bilhete ----------
test('cada metade diz de quem é, e a senha do casal está nas duas', () => {
    const state = run([['achar', 'ana'], ['achar', 'beto']]), parts = noteParts({ state, uid: 'ana', users: two, id: 'casal-1' });
    assert.deepEqual(parts.order, codeOf('casal-1').map(c => c.sign));
    assert.deepEqual([...parts.numbers].sort((a, b) => a.sign.localeCompare(b.sign)).map(c => c.n), codeOf('casal-1').sort((a, b) => a.sign.localeCompare(b.sign)).map(c => c.n));
    assert.deepEqual(parts.numbers.map(c => c.sign), noteParts({ state, uid: 'ana', users: two, id: 'outro' }).numbers.map(c => c.sign), 'a lista dos números não entrega a ordem');
    assert.deepEqual([parts.mine, parts.orderOwner, parts.numbersOwner], ['ordem', 'Você', 'Beto']);
    const his = noteParts({ state, uid: 'beto', users: two, id: 'casal-1' });
    assert.deepEqual([his.mine, his.orderOwner, his.numbersOwner], ['numeros', 'Ana', 'Você']);
});
test('a metade que a Cora achou é da Cora', () => {
    const state = secretStep(run([['achar', 'ana']], solo), { step: 'cora', uid: 'ana', users: solo, id: 'ana', now: NOW }).state;
    assert.equal(noteParts({ state, uid: 'ana', users: solo, id: 'ana' }).numbersOwner, 'Cora');
});

// ---------- Pedidos ----------
test('cada pedido diz quem fez e quando, ou o que falta', () => {
    const rows = requestRows(me(SEG.no, [...opened, ['pedido', 'beto', { gift: 'pao' }], ['pedido', 'ana', { gift: 'fio' }]]));
    assert.deepEqual(rows.map(r => r.id), ['pao', 'peixe', 'fio']);
    assert.equal(rows[0].done, true); assert.match(rows[0].note, /^Beto assou/);
    assert.equal(rows[1].done, false); assert.equal(rows[1].go, ''); assert.match(rows[1].note, /lago/);
    assert.equal(rows[2].done, false); assert.equal(rows[2].go, ''); assert.equal(rows[2].note, 'Falta Beto puxar');
});
test('com o pão e o peixe na cesta, o botão é entregar; o peixe que vai é o que vale menos', () => {
    const inv = { 'item:prato_pao_bom': 1 };
    addCatch(inv, { id: 'carpa', cm: 60, grow: 0.5 }); addCatch(inv, { id: 'lambari', cm: 9, grow: 0.5 }); addCatch(inv, { id: 'bota', cm: 0, grow: 0.5 });
    const rows = requestRows(me(SEG.no, opened, { inv }));
    assert.equal(fishToGive(inv).id, 'lambari'); assert.equal(fishToGive({}), null);
    const boot = {}; addCatch(boot, { id: 'bota', cm: 0, grow: 0.5 }); assert.equal(fishToGive(boot), null, 'bota não é peixe');
    assert.equal(breadToGive(inv), 'item:prato_pao_bom'); assert.equal(breadToGive({ ...inv, 'item:prato_pao': 1 }), 'item:prato_pao'); assert.equal(breadToGive({}), '');
    assert.equal(rows[0].go, 'Entregar'); assert.equal(rows[1].go, 'Entregar'); assert.match(rows[1].note, /Lambari/); assert.match(rows[0].note, /^Você/);
    assert.equal(rows[2].go, 'Puxar o fio'); assert.equal(rows[2].note, 'Um de cada');
});
test('depois de um dia sem resposta dá para puxar pelos dois; sem par, um puxão basta', () => {
    const waiting = me(SEG.no, [...opened, ['pedido', 'ana', { gift: 'fio' }]], { now: NOW + DAY });
    assert.equal(requestRows(waiting)[2].go, 'Puxar por Beto');
    const alone = requestRows({ ...me(SEG.no, null), users: solo, state: cleanSecret({ half: { ana: NOW }, cora: NOW, open: { by: 'ana', at: NOW } }) });
    assert.match(alone[2].title, /Um puxão/);
});

// ---------- Nó ----------
test('o Nó cumprimenta os dois, ou quem está sem par, e cada um faz uma pergunta', () => {
    assert.match(noTalk(me(SEG.papel, opened)).hello, /Vocês são dois!/);
    const alone = noTalk({ ...me(SEG.papel, null), users: solo });
    assert.doesNotMatch(alone.hello + alone.name, /dois|vocês/i);
    assert.equal(alone.questions.length, 2);
    assert.deepEqual(noTalk(me(SEG.papel, opened)).questions.map(q => q.pick), [0, 1]);
    const left = noTalk(me(SEG.papel, [...opened, ['perguntar', 'beto', { pick: 0 }]]));
    assert.deepEqual(left.questions.map(q => q.pick), [1], 'a outra ficou para ela');
    assert.match(left.asked, /Beto/);
});

// ---------- Até já ----------
test('quem sai vê o que ficou esperando: a colheita, o bilhete e a porta', () => {
    const lines = leaveLines(me(SEG.papel, [['achar', 'ana']], { crop: { at: Date.UTC(2026, 11, 30, 17, 25), crops: { wheat: 9 }, n: 9 } }));
    assert.deepEqual(lines, [['🌾', 'Seu trigo fica pronto às 14:25'], ['📜', 'Beto ainda não achou a outra metade'], ['🌳', 'A porta abre quando as metades se juntarem']]);
});
test('o cartão de saída muda com a história e não inventa espera', () => {
    assert.deepEqual(leaveLines(me(SEG.novo, null)), []);
    assert.match(leaveLines(me(SEG.papel, [['achar', 'ana'], ['achar', 'beto']])).map(l => l[1]).join('|'), /metades já estão juntas/);
    assert.match(leaveLines(me(SEG.no, opened)).map(l => l[1]).join('|'), /O Nó ainda espera um pão, um peixe e dois puxões no fio/);
    assert.match(leaveLines(me(SEG.papel, [['achar', 'ana']], { crop: { at: NOW, crops: { wheat: 5, corn: 4 }, n: 9 } }))[0][1], /Sua plantação já está pronta/);
    assert.match(leaveLines(me(SEG.papel, [['achar', 'ana']], { crop: { at: NOW + 15 * 3600000, crops: { corn: 9 }, n: 9 } }))[0][1], /amanhã às 03:00/);
});
