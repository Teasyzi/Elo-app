// Testes do Recanto no Worker (câmbio por Elo Coins) contra o emulador do Firestore.
// Uso (com o emulador rodando: firebase emulators:start --only firestore --project demo-elo):
//   node --test cloudflare-worker/test/recanto.emulator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromDoc } from '../src/economy.js';
import { handleRecantoAction } from '../src/recanto.js';
import { recantoExchangeDay } from '../../shared/recanto.js';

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
