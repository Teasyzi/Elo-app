// Ciclo de vida do Elo e vales no servidor (emulador do Firestore).
//   node --test cloudflare-worker/test/elo.emulator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleEloAction } from '../src/elo.js';
import { handleEconomyAction, firestoreRoot, fromDoc } from '../src/economy.js';

const env = { FIREBASE_PROJECT_ID: 'demo-elo', FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080' };
const root = firestoreRoot(env);
const base = `${root.host}/v1/${root.docsPrefix}`;
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const toFs = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(toFs) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
const put = (path, data) => fetch(`${base}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: toFs(data).mapValue.fields }) });
const get = async path => { const r = await fetch(`${base}/${path}`, { headers: H }); return r.status === 404 ? null : fromDoc(await r.json()); };
const list = async path => ((await (await fetch(`${base}/${path}`, { headers: H })).json()).documents || []);
const rejects = async (p, code) => { await assert.rejects(p, e => (assert.equal(e.code, code), true)); };

// R2 falso, só para conferir a limpeza de mídia.
const fakeBucket = () => {
  const keys = new Set();
  return { keys, async list({ prefix }) { return { objects: [...keys].filter(k => k.startsWith(prefix)).map(key => ({ key })), truncated: false }; }, async delete(k) { [].concat(k).forEach(x => keys.delete(x)); } };
};
let n = 0;
const person = name => { const uid = `${name.toLowerCase()}${Date.now()}${n++}`; return { uid, claims: { sub: uid, name, email: `${name}@exemplo.test`, picture: `https://foto.test/${name}.png` } }; };
const elo = (p, body, extra) => handleEloAction(env, 'owner', p.uid, p.claims, body, extra);
const econ = (p, body) => handleEconomyAction(env, 'owner', p.uid, body);

test('create → join: Elo com dois, convite fechado, perfis vinculados', async () => {
  const ana = person('Ana'), beto = person('Beto');
  const { coupleId } = await elo(ana, { action: 'elo.create', name: '  Ana  ' });
  assert.match(coupleId, /^\d{4}$/);
  let rel = await get(`relationships/${coupleId}`);
  assert.deepEqual([rel.users[ana.uid].name, rel.users[ana.uid].coins, rel.schemaVersion], ['Ana', 50, 4]);
  assert.equal((await get(`eloInvites/${coupleId}`)).status, 'open');
  assert.equal((await get(`userProfiles/${ana.uid}`)).coupleId, coupleId);

  await rejects(elo(ana, { action: 'elo.create' }), 'already_linked');
  await elo(beto, { action: 'elo.join', code: coupleId, name: 'Beto', character: { hair: 'curly', '$evil': 'x', coins: 999 } });
  rel = await get(`relationships/${coupleId}`);
  assert.equal(Object.keys(rel.users).length, 2);
  assert.equal(rel.users[beto.uid].coins, 50, 'saldo inicial do servidor, não do cliente');
  assert.equal(rel.users[beto.uid].character.$evil, undefined);
  assert.equal((await get(`eloInvites/${coupleId}`)).status, 'closed');
  assert.equal((await get(`userProfiles/${beto.uid}`)).coupleId, coupleId);

  const caio = person('Caio');
  await rejects(elo(caio, { action: 'elo.join', code: coupleId }), 'full');
  await rejects(elo(caio, { action: 'elo.join', code: '12' }), 'invalid_code');
});

test('join recusa quem já tem outro Elo; switch leva o saldo e apaga o Elo vazio', async () => {
  const dani = person('Dani'), eli = person('Eli');
  const { coupleId: daniElo } = await elo(dani, { action: 'elo.create' });
  const { coupleId: eliElo } = await elo(eli, { action: 'elo.create' });
  await put(`relationships/${eliElo}/messages/m1`, { senderId: eli.uid, text: 'oi', timestamp: 1 });
  // Simula saldo acumulado no Elo antigo.
  const eliRel = await get(`relationships/${eliElo}`);
  await put(`relationships/${eliElo}`, { ...eliRel, users: { [eli.uid]: { ...eliRel.users[eli.uid], coins: 777, xp: 12 } } });

  await rejects(elo(eli, { action: 'elo.join', code: daniElo }), 'already_linked');
  const r = await elo(eli, { action: 'elo.switch', code: daniElo });
  assert.equal(r.previousCoupleId, eliElo);
  const rel = await get(`relationships/${daniElo}`);
  assert.deepEqual([rel.users[eli.uid].coins, rel.users[eli.uid].xp], [777, 12]);
  assert.equal(await get(`relationships/${eliElo}`), null, 'Elo antigo apagado');
  assert.equal((await list(`relationships/${eliElo}/messages`)).length, 0, 'subcoleções limpas');
  assert.equal((await get(`userProfiles/${eli.uid}`)).coupleId, daniElo);
});

test('switch não rouba Elo com parceiro; leave apaga tudo dos dois lados', async () => {
  const fe = person('Fe'), gui = person('Gui'), hugo = person('Hugo');
  const { coupleId } = await elo(fe, { action: 'elo.create' });
  await elo(gui, { action: 'elo.join', code: coupleId });
  const { coupleId: hugoElo } = await elo(hugo, { action: 'elo.create' });
  await rejects(elo(fe, { action: 'elo.switch', code: hugoElo }), 'current_has_partner');

  // Amizade com outro Elo + mídia no R2 + subcoleções.
  const friendRel = await get(`relationships/${hugoElo}`);
  await put(`relationships/${hugoElo}`, { ...friendRel, social: { friends: { [coupleId]: { displayName: 'Fe & Gui' } } } });
  const rel = await get(`relationships/${coupleId}`);
  await put(`relationships/${coupleId}`, { ...rel, social: { code: 'FEGUI2', friends: { [hugoElo]: { displayName: 'Hugo' } } } });
  await put(`socialProfiles/FEGUI2`, { relationshipId: coupleId, code: 'FEGUI2', displayName: 'Fe & Gui' });
  for (const sub of ['messages', 'notifications', 'moments', 'capsules', 'presence']) await put(`relationships/${coupleId}/${sub}/x1`, { a: 1 });
  const bucket = fakeBucket();
  bucket.keys.add(`relationships/${coupleId}/media/image/${fe.uid}/1.jpg`);
  bucket.keys.add(`relationships/${hugoElo}/media/image/${hugo.uid}/2.jpg`);

  await rejects(elo(hugo, { action: 'elo.leave', coupleId }), 'forbidden');
  await elo(gui, { action: 'elo.leave', coupleId }, { bucket });
  assert.equal(await get(`relationships/${coupleId}`), null);
  assert.equal(await get(`eloInvites/${coupleId}`), null);
  assert.equal(await get('socialProfiles/FEGUI2'), null);
  for (const sub of ['messages', 'notifications', 'moments', 'capsules', 'presence', 'inventory']) assert.equal((await list(`relationships/${coupleId}/${sub}`)).length, 0, sub);
  assert.equal((await get(`relationships/${hugoElo}`)).social.friends[coupleId], undefined, 'amizade removida do outro Elo');
  assert.equal((await get(`userProfiles/${fe.uid}`)).coupleId, null);
  assert.equal((await get(`userProfiles/${gui.uid}`)).coupleId, null);
  assert.deepEqual([...bucket.keys], [`relationships/${hugoElo}/media/image/${hugo.uid}/2.jpg`], 'só a mídia deste Elo foi apagada');
});

test('vales: usar → marcar feito → confirmar (com as pessoas certas)', async () => {
  const ivo = person('Ivo'), jade = person('Jade');
  const { coupleId } = await elo(ivo, { action: 'elo.create' });
  await elo(jade, { action: 'elo.join', code: coupleId });
  const rel = await get(`relationships/${coupleId}`);
  await put(`relationships/${coupleId}`, { ...rel, inventory: [{ id: 'inv1', itemId: '6', title: 'Café na Cama', owner: ivo.uid, status: 'available', price: 300 }] });

  await rejects(econ(jade, { action: 'inventory.use', coupleId, invId: 'inv1' }), 'unavailable');
  const used = await econ(ivo, { action: 'inventory.use', coupleId, invId: 'inv1' });
  let msg = await get(`relationships/${coupleId}/messages/${used.messageId}`);
  assert.deepEqual([msg.voucher.status, msg.voucher.debtorUid, msg.voucher.beneficiaryUid], ['pending', jade.uid, ivo.uid]);
  await rejects(econ(ivo, { action: 'inventory.use', coupleId, invId: 'inv1' }), 'unavailable');

  await rejects(econ(ivo, { action: 'voucher.claim', coupleId, messageId: used.messageId }), 'voucher_changed');
  await econ(jade, { action: 'voucher.claim', coupleId, messageId: used.messageId });
  await rejects(econ(jade, { action: 'voucher.review', coupleId, messageId: used.messageId, accepted: true }), 'voucher_changed');
  await econ(ivo, { action: 'voucher.review', coupleId, messageId: used.messageId, accepted: false });
  assert.equal((await get(`relationships/${coupleId}/messages/${used.messageId}`)).voucher.status, 'pending');
  await econ(jade, { action: 'voucher.claim', coupleId, messageId: used.messageId });
  await econ(ivo, { action: 'voucher.review', coupleId, messageId: used.messageId, accepted: true });
  msg = await get(`relationships/${coupleId}/messages/${used.messageId}`);
  assert.equal(msg.voucher.status, 'completed');
  assert.equal((await get(`relationships/${coupleId}/inventory/inv1`)).status, 'used', 'o vale vive na subcoleção');
  assert.equal((await get(`relationships/${coupleId}`)).inventory, undefined, 'o array antigo foi migrado');
});

test('migrateLegacy: saldo antigo vira individual e chat antigo vira subcoleção', async () => {
  const kai = person('Kai'), lia = person('Lia');
  const id = `L${Date.now()}`;
  await put(`relationships/${id}`, {
    users: { [kai.uid]: { name: 'Kai', missionCoins: 30 }, [lia.uid]: { name: 'Lia', coins: 10, missionCoins: 5 } },
    stats: { coins: 200, synergy: 60 }, logs: ['x'],
    messages: [{ id: 'old1', senderId: kai.uid, text: 'antiga', timestamp: 5 }, { senderId: lia.uid, text: 'sem id', timestamp: 6 }]
  });
  await rejects(elo(person('Intruso'), { action: 'elo.migrateLegacy', coupleId: id }), 'forbidden');
  const r = await elo(kai, { action: 'elo.migrateLegacy', coupleId: id });
  assert.equal(r.legacyMessages, 2);
  const rel = await get(`relationships/${id}`);
  assert.deepEqual([rel.users[kai.uid].coins, rel.users[lia.uid].coins], [230, 15]);
  assert.equal(rel.users[kai.uid].missionCoins, undefined);
  assert.deepEqual([rel.stats.coins, rel.stats.synergy, rel.logs, rel.schemaVersion, rel.messagesMigrated], [undefined, 60, undefined, 4, true]);
  assert.equal((await list(`relationships/${id}/messages`)).length, 2);
  assert.equal((await elo(kai, { action: 'elo.migrateLegacy', coupleId: id })).alreadyModern, true, 'idempotente');
});
