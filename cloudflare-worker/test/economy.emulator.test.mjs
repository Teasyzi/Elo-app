// Testes de integração da economia contra o emulador do Firestore.
// Uso (com o emulador rodando: firebase emulators:start --only firestore --project demo-elo):
//   node --test cloudflare-worker/test/economy.emulator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleEconomyAction, fromDoc } from '../src/economy.js';
import { THEME_PRICES, CUSTOM_THEME_PRICE, CUSTOM_PARTICLE_PRICES, STORE_ITEMS, isStoreItemLive } from '../../shared/elo-economy-v37.js';

const env = { FIREBASE_PROJECT_ID: 'demo-elo', FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080' };
const base = `http://${env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-elo/databases/(default)/documents`;
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
// UIDs começando com número exercitam o escape de caminhos (`users.\`9abc\`.coins`).
const A = '9AliceUid000000000000000001', B = 'bobUid00000000000000000002', X = 'intruderUid000000000000003';

const toFs = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : Array.isArray(v) ? { arrayValue: { values: v.map(toFs) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
const put = (path, data) => fetch(`${base}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: toFs(data).mapValue.fields }) });
const get = async path => { const r = await fetch(`${base}/${path}`, { headers: H }); return r.status === 404 ? null : fromDoc(await r.json()); };
const act = (uid, body) => handleEconomyAction(env, 'owner', uid, body);
const rejects = async (p, code) => { await assert.rejects(p, e => (assert.equal(e.code, code), true)); };

let couple = 0;
async function freshCouple({ alice = 5000, bob = 100, inventory = [] } = {}) {
  const id = `T${Date.now()}${couple++}`;
  await put(`relationships/${id}`, { users: { [A]: { name: 'Alice', coins: alice }, [B]: { name: 'Bob', coins: bob } }, inventory, stats: { synergy: 50 } });
  await fetch(`${base}/userProfiles/${A}`, { method: 'DELETE', headers: H });
  return id;
}
// Bolsa (E2): vales em relationships/{id}/inventory.
const bag = async id => { const r = await fetch(`${base}/relationships/${id}/inventory?pageSize=300`, { headers: H }); const j = await r.json(); return (j.documents || []).map(fromDoc); };
const coins = async (id, uid) => (await get(`relationships/${id}`)).users[uid].coins;
const voucherItem = STORE_ITEMS.find(i => isStoreItemLive(i) && i.delivery !== 'chat_gift' && i.price <= 300);
const giftItem = STORE_ITEMS.find(i => i.delivery === 'chat_gift');

test('emulador está no ar', async () => {
  const r = await fetch(`http://${env.FIRESTORE_EMULATOR_HOST}/`).catch(() => null);
  assert.ok(r, 'Inicie o emulador: firebase emulators:start --only firestore --project demo-elo');
});

test('store.buy cobra o preço do catálogo e guarda na Bolsa', async () => {
  const id = await freshCouple();
  const r = await act(A, { action: 'store.buy', coupleId: id, itemId: voucherItem.id, price: 0 /* ignorado */ });
  assert.equal(r.balance, 5000 - voucherItem.price);
  const rel = await get(`relationships/${id}`);
  assert.equal(rel.users[A].coins, 5000 - voucherItem.price);
  assert.equal(rel.users[B].coins, 100, 'saldo do parceiro intacto');
  const items = await bag(id);
  assert.equal(items.length, 1);
  assert.deepEqual([items[0].owner, items[0].status, items[0].itemId, items[0].id], [A, 'available', String(voucherItem.id), r.inventoryId]);
  assert.ok(!rel.inventory?.length, 'nada de vales no documento do casal');
  assert.equal(rel.stats.synergy, 50, 'outros campos preservados');
});

test('store.buy recusa saldo insuficiente, item inexistente e quem não é do Elo', async () => {
  const id = await freshCouple({ alice: 10 });
  await rejects(act(A, { action: 'store.buy', coupleId: id, itemId: voucherItem.id }), 'insufficient_funds');
  await rejects(act(A, { action: 'store.buy', coupleId: id, itemId: 'nao-existe' }), 'unavailable');
  await rejects(act(X, { action: 'store.buy', coupleId: id, itemId: voucherItem.id }), 'forbidden');
  await rejects(act(A, { action: 'store.buy', coupleId: 'nao-existe-123', itemId: voucherItem.id }), 'not_found');
  await rejects(act(A, { action: 'store.buy', coupleId: '../../admins/x', itemId: voucherItem.id }), 'invalid_couple');
  assert.equal(await coins(id, A), 10);
  assert.equal((await bag(id)).length, 0);
});

test('revisão da Loja: item retirado não é vendido, mas o vale que já está na Bolsa ainda vale', async () => {
  const live = STORE_ITEMS.filter(isStoreItemLive);
  const titles = live.map(i => i.title.trim().toLowerCase());
  assert.equal(new Set(titles).size, titles.length, 'nenhum título repetido à venda');
  const retired = STORE_ITEMS.find(i => i.retired && i.id === '30'); // Beijo Extra → Vale-Beijo
  assert.ok(retired && !isStoreItemLive(retired));
  const legacy = [{ id: 'inv_beijo', itemId: '30', title: 'Beijo Extra', owner: A, status: 'available', purchasedAt: 1, price: 100 }];
  const id = await freshCouple({ inventory: legacy });
  await rejects(act(A, { action: 'store.buy', coupleId: id, itemId: '30' }), 'unavailable');
  await rejects(act(A, { action: 'store.giftVoucher', coupleId: id, itemId: '30' }), 'unavailable');
  assert.equal(await coins(id, A), 5000, 'nada cobrado');
  const used = await act(A, { action: 'inventory.use', coupleId: id, invId: 'inv_beijo' });
  assert.equal(used.title, 'Beijo Extra');
  const novo = STORE_ITEMS.find(i => i.id === '308');
  assert.ok(isStoreItemLive(novo), 'item novo à venda');
  const r = await act(A, { action: 'store.buy', coupleId: id, itemId: '308' });
  assert.equal(r.balance, 5000 - novo.price);
});

test('compras simultâneas não gastam mais do que o saldo', async () => {
  const id = await freshCouple({ alice: voucherItem.price * 3 });
  const results = await Promise.allSettled(Array.from({ length: 6 }, () => act(A, { action: 'store.buy', coupleId: id, itemId: voucherItem.id })));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  const rel = await get(`relationships/${id}`);
  assert.equal(ok, 3, JSON.stringify(results.map(r => r.reason?.code || 'ok')));
  assert.equal(rel.users[A].coins, 0);
  assert.equal((await bag(id)).length, 3, 'um item na Bolsa por compra aprovada');
});

test('store.gift cria a mensagem de presente e cobra', async () => {
  const id = await freshCouple();
  const r = await act(A, { action: 'store.gift', coupleId: id, itemId: giftItem.id, note: '  te amo  ', messageId: 'abcdefghijABCDEFGHIJ' });
  assert.equal(r.messageId, 'abcdefghijABCDEFGHIJ');
  const msg = await get(`relationships/${id}/messages/abcdefghijABCDEFGHIJ`);
  assert.deepEqual([msg.type, msg.senderId, msg.recipientUid, msg.text, msg.gift.price], ['gift', A, B, 'te amo', giftItem.price]);
  assert.equal(await coins(id, A), 5000 - giftItem.price);
  // Repetir o mesmo messageId não pode cobrar de novo (mensagem já existe → commit falha).
  await assert.rejects(act(A, { action: 'store.gift', coupleId: id, itemId: giftItem.id, messageId: 'abcdefghijABCDEFGHIJ' }));
  assert.equal(await coins(id, A), 5000 - giftItem.price);
});

test('store.giftVoucher cria pendência para o parceiro', async () => {
  const id = await freshCouple();
  const r = await act(A, { action: 'store.giftVoucher', coupleId: id, itemId: voucherItem.id });
  const [inv] = await bag(id);
  assert.deepEqual([inv.status, inv.beneficiaryUid, inv.debtorUid, inv.voucherMessageId], ['pending', B, A, r.messageId]);
  const msg = await get(`relationships/${id}/messages/${r.messageId}`);
  assert.equal(msg.voucher.invId, inv.id);
});

test('Bolsa antiga (array) migra para a subcoleção, sozinha ou na próxima compra', async () => {
  const legacy = [
    { id: 'inv_old_1', itemId: '6', title: 'Café na Cama', owner: A, status: 'available', purchasedAt: 1, price: 300 },
    { id: 'inv_old_2', itemId: '7', title: 'Massagem', owner: B, status: 'used', purchasedAt: 2, price: 400 }
  ];
  const id = await freshCouple({ inventory: legacy });
  const r = await act(A, { action: 'inventory.migrate', coupleId: id });
  assert.equal(r.migrated, 2);
  let rel = await get(`relationships/${id}`);
  assert.equal(rel.inventory, undefined);
  assert.equal(rel.inventoryVersion, 2);
  assert.deepEqual((await bag(id)).map(i => [i.id, i.status]).sort(), [['inv_old_1', 'available'], ['inv_old_2', 'used']]);
  assert.equal((await act(A, { action: 'inventory.migrate', coupleId: id })).migrated, 0, 'repetir não faz nada');

  const id2 = await freshCouple({ inventory: legacy });
  await act(A, { action: 'store.buy', coupleId: id2, itemId: voucherItem.id });
  rel = await get(`relationships/${id2}`);
  assert.equal(rel.inventory, undefined);
  assert.equal((await bag(id2)).length, 3, 'os 2 antigos + a compra nova');
  assert.equal(rel.users[A].coins, 5000 - voucherItem.price);
});

test('theme.buy cobra uma vez e registra na nuvem', async () => {
  const id = await freshCouple();
  await act(A, { action: 'theme.buy', coupleId: id, themeId: 'sakura' });
  assert.equal(await coins(id, A), 5000 - THEME_PRICES.sakura);
  const again = await act(A, { action: 'theme.buy', coupleId: id, themeId: 'sakura' });
  assert.equal(again.alreadyOwned, true);
  assert.equal(await coins(id, A), 5000 - THEME_PRICES.sakura, 'não cobra duas vezes');
  assert.deepEqual((await get(`userProfiles/${A}`)).appearance.ownedThemes, ['sakura']);
  await rejects(act(A, { action: 'theme.buy', coupleId: id, themeId: 'hacker' }), 'unknown_theme');
});

test('theme.custom cobra base + partícula só na primeira vez', async () => {
  const id = await freshCouple();
  const cfg = { primary: '#AABBCC', background: '#000000', surface: 'javascript:alert(1)', particle: 'hearts' };
  const r1 = await act(A, { action: 'theme.custom', coupleId: id, cfg });
  assert.equal(r1.charged, CUSTOM_THEME_PRICE + CUSTOM_PARTICLE_PRICES.hearts);
  const profile = await get(`userProfiles/${A}`);
  assert.equal(profile.appearance.customThemeUnlocked, true);
  assert.equal(profile.appearance.customTheme.primary, '#aabbcc');
  assert.equal(profile.appearance.customTheme.surface, undefined, 'valor inválido descartado');
  const r2 = await act(A, { action: 'theme.custom', coupleId: id, cfg: { ...cfg, primary: '#112233' } });
  assert.equal(r2.charged, 0);
  const r3 = await act(A, { action: 'theme.custom', coupleId: id, cfg: { particle: 'stars' } });
  assert.equal(r3.charged, CUSTOM_PARTICLE_PRICES.stars);
  assert.equal(await coins(id, A), 5000 - CUSTOM_THEME_PRICE - CUSTOM_PARTICLE_PRICES.hearts - CUSTOM_PARTICLE_PRICES.stars);
});

// ---------- Chama e missões ----------
import { STREAK_REWARDS, CHECKIN_REWARD, CHECKIN_REWARD_FIRST_DAY, DAILY_QUEST_POOL } from '../../shared/elo-economy-v37.js';
const dayKey = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

test('streak.checkin: só completa quando os dois fazem, e paga os dois', async () => {
  const id = await freshCouple({ alice: 0, bob: 0 });
  const today = dayKey();
  const r1 = await act(A, { action: 'streak.checkin', coupleId: id, today });
  assert.deepEqual([r1.both, r1.completed, r1.reward], [false, false, 0]);
  const again = await act(A, { action: 'streak.checkin', coupleId: id, today });
  assert.equal(again.already, true);
  const r2 = await act(B, { action: 'streak.checkin', coupleId: id, today });
  assert.deepEqual([r2.both, r2.completed, r2.streak, r2.reward], [true, true, 1, CHECKIN_REWARD_FIRST_DAY]);
  const rel = await get(`relationships/${id}`);
  assert.deepEqual([rel.users[A].coins, rel.users[B].coins, rel.streak.current, rel.stats.streak], [CHECKIN_REWARD_FIRST_DAY, CHECKIN_REWARD_FIRST_DAY, 1, 1]);
});

test('streak.checkin: continua a sequência e paga o marco de 7 dias uma vez', async () => {
  const id = await freshCouple({ alice: 0, bob: 0 });
  const yesterday = dayKey(-1), today = dayKey();
  await put(`relationships/${id}`, { users: { [A]: { name: 'Alice', coins: 0 }, [B]: { name: 'Bob', coins: 0 } }, streak: { current: 6, longest: 6, lastCompletedDate: yesterday, today: {}, status: 'completed' } });
  await act(A, { action: 'streak.checkin', coupleId: id, today });
  const r = await act(B, { action: 'streak.checkin', coupleId: id, today });
  assert.deepEqual([r.streak, r.reward, r.milestone], [7, CHECKIN_REWARD, STREAK_REWARDS[7]]);
  const rel = await get(`relationships/${id}`);
  assert.equal(rel.users[A].coins, CHECKIN_REWARD + STREAK_REWARDS[7]);
  assert.equal(rel.streak.rewards['7'], true);
});

test('streak.checkin: recusa data fora do relógio e quem não é do Elo', async () => {
  const id = await freshCouple();
  await rejects(act(A, { action: 'streak.checkin', coupleId: id, today: dayKey(5) }), 'invalid_date');
  await rejects(act(A, { action: 'streak.checkin', coupleId: id, today: 'ontem' }), 'invalid_date');
  await rejects(act(X, { action: 'streak.checkin', coupleId: id, today: dayKey() }), 'forbidden');
});

test('quest.approve: paga a recompensa do catálogo uma única vez', async () => {
  const quest = DAILY_QUEST_POOL.find(q => q.reward >= 100);
  const instance = `${dayKey()}_${quest.id}`;
  const stateKey = `${instance}_${B}`;
  const id = await freshCouple({ alice: 0, bob: 10 });
  await put(`relationships/${id}`, { users: { [A]: { name: 'Alice', coins: 0 }, [B]: { name: 'Bob', coins: 10, xp: 5 } }, quests: { [stateKey]: 'pending_approval' } });
  // Quem pediu não pode aprovar a própria missão.
  await rejects(act(B, { action: 'quest.approve', coupleId: id, questId: instance, partnerId: B }), 'forbidden');
  const r = await act(A, { action: 'quest.approve', coupleId: id, questId: instance, partnerId: B, reward: 999999 });
  assert.equal(r.reward, quest.reward, 'recompensa vem do catálogo, não do pedido');
  const rel = await get(`relationships/${id}`);
  assert.deepEqual([rel.users[B].coins, rel.users[B].xp, rel.quests[stateKey], rel.users[A].coins], [10 + quest.reward, 5 + quest.xp, 'completed', 0]);
  await rejects(act(A, { action: 'quest.approve', coupleId: id, questId: instance, partnerId: B }), 'quest_not_pending');
  assert.equal((await get(`relationships/${id}`)).users[B].coins, 10 + quest.reward);
});

test('quest.request / cancel / reject: só o dono pede e desfaz; só o par recusa', async () => {
  const quest = DAILY_QUEST_POOL[0];
  const instance = `${dayKey()}_${quest.id}`;
  const id = await freshCouple();
  await act(B, { action: 'quest.request', coupleId: id, questId: instance });
  assert.equal((await get(`relationships/${id}`)).quests[`${instance}_${B}`], 'pending_approval');
  await rejects(act(B, { action: 'quest.request', coupleId: id, questId: instance }), 'quest_changed');
  await act(B, { action: 'quest.cancel', coupleId: id, questId: instance });
  assert.equal((await get(`relationships/${id}`)).quests?.[`${instance}_${B}`], undefined);
  await rejects(act(B, { action: 'quest.cancel', coupleId: id, questId: instance }), 'quest_not_pending');
  await act(B, { action: 'quest.request', coupleId: id, questId: instance });
  await rejects(act(B, { action: 'quest.reject', coupleId: id, questId: instance, partnerId: B }), 'forbidden');
  await act(A, { action: 'quest.reject', coupleId: id, questId: instance, partnerId: B });
  assert.equal((await get(`relationships/${id}`)).quests[`${instance}_${B}`], 'rejected');
  // Recusada pode ser enviada de novo.
  await act(B, { action: 'quest.request', coupleId: id, questId: instance });
  await rejects(act(B, { action: 'quest.request', coupleId: id, questId: 'x_naoexiste' }), 'unknown_quest');
});

// ---------------- Duelos no chat (Etapa 5) ----------------
const play = (uid, id, messageId, cell) => act(uid, { action: 'duel.move', coupleId: id, messageId, cell });

test('duelo: desafiar → aceitar → jogadas validadas → vitória cria o vale devido por quem perdeu', async () => {
  const id = await freshCouple();
  await rejects(act(A, { action: 'duel.create', coupleId: id, game: 'xadrez' }), 'unknown_game');
  await rejects(act(A, { action: 'duel.create', coupleId: id, stakeId: 'carro-novo' }), 'unknown_stake');
  const { messageId } = await act(A, { action: 'duel.create', coupleId: id, game: 'velha', stakeId: 'massagem' });
  let msg = await get(`relationships/${id}/messages/${messageId}`);
  assert.deepEqual([msg.type, msg.duel.status, msg.duel.challenger, msg.duel.opponent, msg.duel.stake.id], ['duel', 'pending', A, B, 'massagem']);

  await rejects(play(A, id, messageId, 0), 'duel_not_active');
  await rejects(act(A, { action: 'duel.respond', coupleId: id, messageId, accept: true }), 'forbidden');
  await rejects(act(X, { action: 'duel.respond', coupleId: id, messageId, accept: true }), 'forbidden');
  await act(B, { action: 'duel.respond', coupleId: id, messageId, accept: true });
  await rejects(act(B, { action: 'duel.respond', coupleId: id, messageId, accept: true }), 'duel_changed');

  // A começa (X). B tenta jogar fora da vez; casa ocupada; casa inválida.
  await rejects(play(B, id, messageId, 4), 'not_your_turn');
  await play(A, id, messageId, 0);
  await rejects(play(B, id, messageId, 0), 'cell_taken');
  await rejects(play(B, id, messageId, 9), 'invalid_cell');
  await play(B, id, messageId, 3);
  await play(A, id, messageId, 1);
  await play(B, id, messageId, 4);
  const last = await play(A, id, messageId, 2); // X X X na primeira linha
  assert.deepEqual([last.status, last.winner], ['done', A]);
  await rejects(play(B, id, messageId, 5), 'duel_not_active');

  msg = await get(`relationships/${id}/messages/${messageId}`);
  assert.deepEqual([msg.duel.board, msg.duel.winner, msg.duel.line], ['XXXOO....', A, [0, 1, 2]]);
  const voucherMsg = await get(`relationships/${id}/messages/${last.voucherMessageId}`);
  assert.deepEqual([voucherMsg.type, voucherMsg.voucher.status, voucherMsg.voucher.beneficiaryUid, voucherMsg.voucher.debtorUid, voucherMsg.voucher.title],
    ['voucher', 'pending', A, B, 'Massagem de 10 minutos']);
  const [inv] = await bag(id);
  assert.deepEqual([inv.id, inv.status, inv.beneficiaryUid, inv.debtorUid, inv.price], [last.inventoryId, 'pending', A, B, 0]);
  assert.equal(await coins(id, A), 5000, 'duelo não mexe em Elo Coins');

  // O vale segue o fluxo normal: quem perdeu marca feito, quem ganhou confirma.
  await act(B, { action: 'voucher.claim', coupleId: id, messageId: last.voucherMessageId });
  await act(A, { action: 'voucher.review', coupleId: id, messageId: last.voucherMessageId, accepted: true });
  assert.equal((await bag(id))[0].status, 'used');
});

test('duelo: empate não cria vale; recusar e cancelar', async () => {
  const id = await freshCouple();
  const { messageId } = await act(A, { action: 'duel.create', coupleId: id, stakeId: 'louca' });
  await act(B, { action: 'duel.respond', coupleId: id, messageId, accept: true });
  // X O X / X O O / O X X → empate
  for (const [who, cell] of [[A, 0], [B, 1], [A, 2], [B, 4], [A, 3], [B, 5], [A, 7], [B, 6], [A, 8]]) await play(who, id, messageId, cell);
  const msg = await get(`relationships/${id}/messages/${messageId}`);
  assert.deepEqual([msg.duel.status, msg.duel.winner], ['done', 'draw']);
  assert.equal((await bag(id)).length, 0, 'empate: ninguém deve nada');

  const second = await act(A, { action: 'duel.create', coupleId: id });
  await act(B, { action: 'duel.respond', coupleId: id, messageId: second.messageId, accept: false });
  assert.equal((await get(`relationships/${id}/messages/${second.messageId}`)).duel.status, 'declined');

  const third = await act(A, { action: 'duel.create', coupleId: id });
  await rejects(act(B, { action: 'duel.cancel', coupleId: id, messageId: third.messageId }), 'forbidden');
  await act(A, { action: 'duel.cancel', coupleId: id, messageId: third.messageId });
  assert.equal((await get(`relationships/${id}/messages/${third.messageId}`)).duel.status, 'cancelled');
});
