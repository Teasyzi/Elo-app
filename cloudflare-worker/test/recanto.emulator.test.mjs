// Testes do Recanto no Worker (câmbio por Elo Coins) contra o emulador do Firestore.
// Uso (com o emulador rodando: firebase emulators:start --only firestore --project demo-elo):
//   node --test cloudflare-worker/test/recanto.emulator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromDoc } from '../src/economy.js';
import { handleRecantoAction } from '../src/recanto.js';
import { recantoExchangeDay } from '../../shared/recanto.js';
import { recantoVisitDay } from '../../shared/recanto-visits.js';

const env = { FIREBASE_PROJECT_ID: 'demo-elo', FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080' };
const base = `http://${env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-elo/databases/(default)/documents`;
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const B = 'bobUid00000000000000000002', X = 'intruderUid000000000000003';

const toFs = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : Array.isArray(v) ? { arrayValue: { values: v.map(toFs) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
const put = (path, data) => fetch(`${base}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: toFs(data).mapValue.fields }) });
const del = path => fetch(`${base}/${path}`, { method: 'DELETE', headers: H });
const get = async path => { const r = await fetch(`${base}/${path}`, { headers: H }); return r.status === 404 ? null : fromDoc(await r.json()); };
const act = (uid, body) => handleRecantoAction(env, 'owner', uid, body);
const rejects = async (p, code) => { await assert.rejects(p, e => (assert.equal(e.code, code), true)); };

const farm = (coins, earned) => ({ v: 2, coins, energy: 100, energyAt: 1, water: 20, inv: {}, tiles: {}, sel: '', look: null, fast: false, shift: 0, stats: { harvested: 0, earned }, updatedAt: 1 });
let n = 0;
// Cada teste usa uma pessoa nova (UID começando com número, para exercitar o escape de caminhos).
async function setup({ coins = 2000, earned = 2000, eloCoins = 100 } = {}) {
  const A = `9Ana${Date.now()}${n++}`;
  const id = `R${Date.now()}${n++}`;
  await put(`relationships/${id}`, { users: { [A]: { name: 'Ana', coins: eloCoins }, [B]: { name: 'Beto', coins: 7 } } });
  await put(`userProfiles/${A}/recanto/state`, farm(coins, earned));
  await del(`userProfiles/${A}/recanto/exchange`);
  return { A, id };
}

test('emulador está no ar', async () => {
  const r = await fetch(`http://${env.FIRESTORE_EMULATOR_HOST}/`).catch(() => null);
  assert.ok(r, 'Inicie o emulador: firebase emulators:start --only firestore --project demo-elo');
});

test('recanto.exchange troca 10 moedas da fazenda por 1 Elo Coin, na mesma transação', async () => {
  const { A, id } = await setup();
  const r = await act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 12 });
  assert.deepEqual([r.eloCoins, r.farmCost, r.balance, r.farmCoins, r.today, r.left], [12, 120, 112, 1880, 12, 38]);
  assert.equal((await get(`userProfiles/${A}/recanto/state`)).updatedAt, r.updatedAt, 'o jogo precisa saber a versão que ficou na conta');
  const rel = await get(`relationships/${id}`);
  assert.equal(rel.users[A].coins, 112);
  assert.equal(rel.users[B].coins, 7, 'parceiro intacto');
  const state = await get(`userProfiles/${A}/recanto/state`);
  assert.equal(state.coins, 1880);
  assert.equal(state.stats.earned, 2000, 'o resto da fazenda fica igual');
  const ledger = await get(`userProfiles/${A}/recanto/exchange`);
  assert.deepEqual([ledger.day, ledger.today, ledger.totalEloCoins, ledger.totalFarmCoins], [recantoExchangeDay(Date.now()), 12, 12, 120]);
});

test('recanto.exchange respeita o limite de 50 Elo Coins por dia e zera no dia seguinte', async () => {
  const { A, id } = await setup();
  await act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 45 });
  await rejects(act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 6 }), 'daily_cap');
  const r = await act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 5 });
  assert.equal(r.left, 0);
  await rejects(act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 1 }), 'daily_cap');
  // Dia seguinte: o controle guardado é de ontem, então o limite volta.
  const ledger = await get(`userProfiles/${A}/recanto/exchange`);
  await put(`userProfiles/${A}/recanto/exchange`, { ...ledger, day: ledger.day - 1 });
  const next = await act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 50 });
  assert.equal(next.today, 50);
  assert.equal((await get(`relationships/${id}`)).users[A].coins, 100 + 100);
});

test('recanto.exchange só troca moeda ganha no jogo e ainda não trocada', async () => {
  // 2000 moedas, mas só 300 ganhas (o resto veio do começo ou de testes).
  const { A, id } = await setup({ coins: 2000, earned: 300 });
  await rejects(act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 31 }), 'not_earned');
  await act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 30 });
  await rejects(act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 1 }), 'not_earned');
  // Sem moedas suficientes na fazenda.
  const poor = await setup({ coins: 50, earned: 5000 });
  await rejects(act(poor.A, { action: 'recanto.exchange', coupleId: poor.id, eloCoins: 6 }), 'insufficient_farm_coins');
});

test('recanto.exchange recusa quem não é do Elo, fazenda não salva e valores inválidos', async () => {
  const { A, id } = await setup();
  await rejects(act(X, { action: 'recanto.exchange', coupleId: id, eloCoins: 1 }), 'forbidden');
  await rejects(act(A, { action: 'recanto.exchange', coupleId: 'nao-existe-123', eloCoins: 1 }), 'not_found');
  await rejects(act(A, { action: 'recanto.exchange', coupleId: '', eloCoins: 1 }), 'invalid_couple');
  for (const eloCoins of [0, -5, 51, 2.5, '10', null]) await rejects(act(A, { action: 'recanto.exchange', coupleId: id, eloCoins }), 'invalid_amount');
  await del(`userProfiles/${A}/recanto/state`);
  await rejects(act(A, { action: 'recanto.exchange', coupleId: id, eloCoins: 1 }), 'no_farm');
  await rejects(act(A, { action: 'recanto.nada', coupleId: id }), 'unknown_action');
  assert.equal((await get(`relationships/${id}`)).users[A].coins, 100, 'nada mudou');
});

// ---------- Bloco D2: ajuda nas visitas ----------
async function setupVisit() {
  const A = `9Ana${Date.now()}${n++}`;
  const id = `R${Date.now()}${n++}`;
  await put(`relationships/${id}`, { users: { [A]: { name: 'Ana Souza', coins: 0 }, [B]: { name: 'Beto Lima', coins: 0 } } });
  const owner = {
    ...farm(100, 0),
    tiles: { '0,0': { c: 'carrot', w: 0 }, '1,0': { c: 'corn', w: 5 }, '2,0': { c: '', w: 0 }, '3,0': { c: 'lettuce', w: 0 } },
    animals: [{ s: 'cow', n: 'Mimosa', h: 2, f: 0, p: 0 }, { s: 'chicken', n: 'Pipoca', h: 1, f: 0, p: recantoVisitDay(Date.now()) }]
  };
  await put(`userProfiles/${A}/recanto/state`, owner);
  return { A, id };
}

test('recanto.visit guarda só a ajuda válida (planta sem água, animal sem carinho hoje) e não mexe no save do dono', async () => {
  const { A, id } = await setupVisit();
  const r = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: ['0,0', '1,0', '2,0', '9,9', 'x'], pet: ['Mimosa', 'Pipoca', 'Fantasma'] });
  assert.deepEqual(r.watered, ['0,0']);
  assert.deepEqual(r.petted, ['Mimosa']);
  assert.equal(r.seq, 1);
  const visits = await get(`userProfiles/${A}/recanto/visits`);
  assert.equal(visits.seq, 1);
  assert.deepEqual(visits.items[0].w, [{ k: '0,0', c: 'carrot' }]);
  assert.deepEqual(visits.items[0].p, [{ n: 'Mimosa', s: 'cow' }]);
  assert.equal(visits.items[0].name, 'Beto');
  const state = await get(`userProfiles/${A}/recanto/state`);
  assert.equal(state.tiles['0,0'].w, 0, 'o save do dono fica igual (o jogo dele aplica)');
  // De novo no mesmo dia: o que já foi feito não conta duas vezes.
  const again = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: ['0,0', '3,0'], pet: ['Mimosa'] });
  assert.deepEqual([again.watered, again.petted, again.seq], [['3,0'], [], 2]);
  assert.equal(again.left.water, 30 - 2);
  // Nada válido: não grava lote novo.
  const none = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: ['0,0'], pet: [] });
  assert.equal(none.seq, undefined);
  assert.equal((await get(`userProfiles/${A}/recanto/visits`)).seq, 2);
});

test('recanto.visit respeita o limite do dia e recusa quem não é do Elo', async () => {
  const { A, id } = await setupVisit();
  const tiles = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`${i % 12},${Math.floor(i / 12)}`, { c: 'carrot', w: 0 }]));
  await put(`userProfiles/${A}/recanto/state`, { ...farm(100, 0), tiles });
  const keys = Object.keys(tiles);
  const r1 = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: keys.slice(0, 25) });
  assert.equal(r1.watered.length, 25);
  const r2 = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: keys.slice(25) });
  assert.equal(r2.watered.length, 5);
  assert.equal(r2.left.water, 0);
  // Dia seguinte: o limite volta.
  const log = await get(`userProfiles/${A}/recanto/visitlog`);
  await put(`userProfiles/${A}/recanto/visitlog`, { ...log, day: log.day - 1 });
  const r3 = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: keys.slice(30) });
  assert.equal(r3.watered.length, 10);
  // Intruso, dono de outro Elo e visitar a si mesmo.
  await rejects(act(X, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: keys }), 'forbidden');
  await rejects(act(A, { action: 'recanto.visit', coupleId: id, ownerUid: A, water: keys }), 'invalid_owner');
  await rejects(act(B, { action: 'recanto.visit', coupleId: id, ownerUid: 'semFazenda123', water: keys }), 'forbidden');
});

test('recanto.visit (bloco D3) guarda presentes e bilhetes válidos, com limite do dia', async () => {
  const { A, id } = await setupVisit();
  const gift = [{ k: 'crop:carrot', n: 5 }, { k: 'prod:cheese_gold', n: 1 }, { k: 'seed:carrot', n: 3 }, { k: 'crop:carrot', n: 11 }, { k: 'item:racao', n: 0 }];
  const r = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, gift, note: ['  Oi   amor!\n💗 ', '', 'x'.repeat(119) + '💗' + 'x'.repeat(80)] });
  assert.deepEqual(r.gifted, [{ k: 'crop:carrot', n: 5 }, { k: 'prod:cheese_gold', n: 1 }], 'semente, mais de 10 e zero são recusados');
  assert.equal(r.noted, 2);
  const visits = await get(`userProfiles/${A}/recanto/visits`);
  // 120 letras contando o emoji como uma (o emoji na 120ª posição não é cortado ao meio).
  assert.deepEqual(visits.items[0].m, ['Oi amor! 💗', 'x'.repeat(119) + '💗']);
  assert.deepEqual(visits.items[0].g, r.gifted);
  // Limite: 5 presentes e 3 bilhetes por dia.
  const more = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, gift: Array.from({ length: 5 }, () => ({ k: 'item:racao', n: 2 })), note: ['um', 'dois'] });
  assert.equal(more.gifted.length, 3);
  assert.equal(more.noted, 1);
  assert.deepEqual([more.left.gift, more.left.note], [0, 0]);
  const none = await act(B, { action: 'recanto.visit', coupleId: id, ownerUid: A, gift: [{ k: 'item:racao', n: 1 }], note: ['três'] });
  assert.deepEqual([none.gifted.length, none.noted, none.seq], [0, 0, undefined]);
});

// ---------- O segredo do Recanto (capítulo 1) ----------
const { codeOf } = await import('../../shared/recanto-segredo.js');
const secretOf = id => get(`relationships/${id}/recanto/segredo`);
const step = (uid, id, name, extra = {}, deps) => handleRecantoAction(env, 'owner', uid, { action: 'recanto.segredo', coupleId: id, step: name, ...extra }, deps);

test('recanto.segredo guarda o avanço do casal e avisa o par', async () => {
  const { A, id } = await setup(), sent = [], deps = { notify: async (room, notice) => { sent.push([room, notice]); } };
  const first = await step(A, id, 'achar', {}, deps);
  assert.equal(first.id, id);
  assert.deepEqual(await secretOf(id), first.state);
  assert.deepEqual(sent, []);
  await step(B, id, 'achar', {}, deps);
  assert.deepEqual([sent[0][0], sent[0][1].to, sent[0][1].kind, sent[0][1].title], [id, A, 'segredo', 'Beto achou a outra metade']);
  await rejects(step(A, id, 'abrir', { code: [9, 9, 9] }, deps), 'wrong_code');
  const opened = await step(A, id, 'abrir', { code: codeOf(id).map(c => c.n) }, deps);
  assert.equal(opened.state.open.by, A);
  assert.equal((await secretOf(id)).open.by, A);
  await step(B, id, 'pedido', { gift: 'pao' }); await step(A, id, 'pedido', { gift: 'peixe' });
  await Promise.all([step(A, id, 'pedido', { gift: 'fio' }, deps), step(B, id, 'pedido', { gift: 'fio' }, deps)]);
  assert.ok((await secretOf(id)).awake > 0, 'os dois puxando ao mesmo tempo também acorda');
  assert.equal(sent.filter(([, n]) => n.title === 'A árvore acordou').length, 1, 'um aviso só');
  await rejects(step(X, id, 'achar'), 'forbidden');
  await rejects(step(A, 'nao-existe-123', 'achar'), 'not_found');
});

test('sem par, o avanço fica na conta da pessoa e vai com ela quando o casal se forma', async () => {
  const A = `9Sol${Date.now()}`, id = `S${Date.now()}`, mine = `userProfiles/${A}/recanto/segredo`;
  assert.equal((await step(A, '', 'achar')).id, A);
  await step(A, '', 'cora');
  assert.ok((await get(mine)).cora > 0);
  await put(`relationships/${id}`, { users: { [A]: { name: 'Ana', coins: 0 } } });
  assert.equal((await step(A, id, 'achar')).id, A, 'Elo com uma pessoa só ainda é sem par');
  await put(`relationships/${id}`, { users: { [A]: { name: 'Ana', coins: 0 }, [B]: { name: 'Beto', coins: 0 } } });
  const joined = await step(B, id, 'achar');
  assert.equal(joined.id, id);
  assert.ok(!joined.state.cora, 'o Beto não traz nada da Ana');
  const fresh = `T${Date.now()}`;
  await put(`relationships/${fresh}`, { users: { [A]: { name: 'Ana', coins: 0 }, [B]: { name: 'Beto', coins: 0 } } });
  assert.ok((await step(A, fresh, 'achar')).state.cora > 0, 'quem jogou sozinha leva o que já fez');
});

test('um aviso que falha não derruba o passo', async t => {
  t.mock.method(console, 'error', () => {});
  const { A, id } = await setup();
  await step(A, id, 'achar');
  const r = await step(A, id, 'chamar', {}, { notify: async () => { throw new Error('sem sala'); } });
  assert.equal(r.ok, true);
  assert.equal(r.told, false);
  assert.equal((await step(B, id, 'achar', {}, { notify: async () => {} })).told, true);
});

test('recanto.colheita marca a hora pela fazenda guardada, e desmarca ao voltar', async () => {
  const { A, id } = await setup(), asked = [], deps = { schedule: async (room, uid, at) => { asked.push([room, uid, at]); } };
  const w = Date.now(), crop = 5 * 60000;
  await put(`userProfiles/${A}/recanto/state`, { ...farm(0, 0), tiles: { '0,0': { c: 'wheat', w }, '0,1': { c: 'wheat', w: w - 60000 } } });
  const go = body => handleRecantoAction(env, 'owner', A, { action: 'recanto.colheita', ...body }, deps);
  await go({ coupleId: id, on: true });
  await go({ coupleId: id, on: false });
  await go({ coupleId: '', on: true });
  assert.deepEqual(asked, [[id, A, w + crop], [id, A, 0], [A, A, w + crop]]);
  await put(`userProfiles/${A}/recanto/state`, farm(0, 0));
  await go({ coupleId: id, on: true });
  assert.deepEqual(asked.at(-1), [id, A, 0], 'nada plantado: nada marcado');
  await rejects(handleRecantoAction(env, 'owner', X, { action: 'recanto.colheita', coupleId: id, on: true }, deps), 'forbidden');
});
