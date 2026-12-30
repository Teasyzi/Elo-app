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
  const objects = new Map();
  return { keys, objects, async put(k, body, meta) { keys.add(k); objects.set(k, { body, meta }); }, async list({ prefix }) { return { objects: [...keys].filter(k => k.startsWith(prefix)).map(key => ({ key })), truncated: false }; }, async delete(k) { [].concat(k).forEach(x => keys.delete(x)); } };
};
let n = 0;
const person = name => { const uid = `${name.toLowerCase()}${Date.now()}${n++}`; return { uid, claims: { sub: uid, name, email: `${name}@exemplo.test`, picture: `https://foto.test/${name}.png` } }; };
const elo = (p, body, extra) => handleEloAction(env, 'owner', p.uid, p.claims, body, extra);
const econ = (p, body) => handleEconomyAction(env, 'owner', p.uid, body);

test('create → join: Elo com dois, convite fechado, perfis vinculados', async () => {
  const ana = person('Ana'), beto = person('Beto');
  const { coupleId, inviteCode, inviteExpiresAt } = await elo(ana, { action: 'elo.create', name: '  Ana  ' });
  assert.match(coupleId, /^[A-Za-z0-9]{20}$/, 'ID aleatório, não um código de 4 dígitos');
  assert.match(inviteCode, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  assert.ok(inviteExpiresAt > Date.now() + 6 * 864e5, 'convite vale ~7 dias');
  let rel = await get(`relationships/${coupleId}`);
  assert.deepEqual([rel.users[ana.uid].name, rel.users[ana.uid].coins, rel.schemaVersion], ['Ana', 50, 4]);
  assert.equal(rel.inviteCode, inviteCode);
  const invite = await get(`eloInvites/${inviteCode}`);
  assert.deepEqual([invite.status, invite.relationshipId], ['open', coupleId]);
  assert.equal(await get(`eloInvites/${coupleId}`), null, 'o ID do Elo não é um convite');
  assert.equal((await get(`userProfiles/${ana.uid}`)).coupleId, coupleId);

  await rejects(elo(ana, { action: 'elo.create' }), 'already_linked');
  await rejects(elo(beto, { action: 'elo.join', code: coupleId }), 'invalid_code');
  await elo(beto, { action: 'elo.join', code: ` ${inviteCode.toLowerCase()} `, name: 'Beto', character: { hair: 'curly', '$evil': 'x', coins: 999 } });
  rel = await get(`relationships/${coupleId}`);
  assert.equal(Object.keys(rel.users).length, 2);
  assert.equal(rel.users[beto.uid].coins, 50, 'saldo inicial do servidor, não do cliente');
  assert.equal(rel.users[beto.uid].character.$evil, undefined);
  assert.equal((await get(`eloInvites/${inviteCode}`)).status, 'closed');
  assert.equal((await get(`userProfiles/${beto.uid}`)).coupleId, coupleId);

  const caio = person('Caio');
  await rejects(elo(caio, { action: 'elo.join', code: inviteCode }), 'full');
  await rejects(elo(caio, { action: 'elo.join', code: '12' }), 'invalid_code');
});

test('join recusa quem já tem outro Elo; switch leva o saldo e apaga o Elo vazio', async () => {
  const dani = person('Dani'), eli = person('Eli');
  const { coupleId: daniElo, inviteCode: daniCode } = await elo(dani, { action: 'elo.create' });
  const { coupleId: eliElo, inviteCode: eliCode } = await elo(eli, { action: 'elo.create' });
  await put(`relationships/${eliElo}/messages/m1`, { senderId: eli.uid, text: 'oi', timestamp: 1 });
  // Simula saldo acumulado no Elo antigo.
  const eliRel = await get(`relationships/${eliElo}`);
  const character = { provider: 'dicebear', style: 'avataaars', seed: 'elo', options: { topVariant: 'bob', hairColor: '724133', facialHairProbability: '0' } };
  await put(`relationships/${eliElo}`, { ...eliRel, users: { [eli.uid]: { ...eliRel.users[eli.uid], coins: 777, xp: 12, character } } });

  await rejects(elo(eli, { action: 'elo.join', code: daniCode }), 'already_linked');
  const r = await elo(eli, { action: 'elo.switch', code: daniCode });
  assert.equal(r.coupleId, daniElo, 'o servidor devolve o ID do Elo, não o código');
  assert.equal(r.previousCoupleId, eliElo);
  const rel = await get(`relationships/${daniElo}`);
  assert.deepEqual([rel.users[eli.uid].coins, rel.users[eli.uid].xp], [777, 12]);
  assert.deepEqual(rel.users[eli.uid].character, character, 'o personagem montado vai junto');
  assert.equal(await get(`relationships/${eliElo}`), null, 'Elo antigo apagado');
  assert.equal(await get(`eloInvites/${eliCode}`), null, 'convite do Elo antigo apagado');
  assert.equal((await list(`relationships/${eliElo}/messages`)).length, 0, 'subcoleções limpas');
  assert.equal((await get(`userProfiles/${eli.uid}`)).coupleId, daniElo);
});

test('switch não rouba Elo com parceiro; leave apaga tudo dos dois lados', async () => {
  const fe = person('Fe'), gui = person('Gui'), hugo = person('Hugo');
  const { coupleId, inviteCode: feCode } = await elo(fe, { action: 'elo.create' });
  await elo(gui, { action: 'elo.join', code: feCode });
  const { coupleId: hugoElo, inviteCode: hugoCode } = await elo(hugo, { action: 'elo.create' });
  await rejects(elo(fe, { action: 'elo.switch', code: hugoCode }), 'current_has_partner');

  // Amizade com outro Elo + mídia no R2 + subcoleções.
  const friendRel = await get(`relationships/${hugoElo}`);
  await put(`relationships/${hugoElo}`, { ...friendRel, social: { friends: { [coupleId]: { displayName: 'Fe & Gui' } } } });
  const rel = await get(`relationships/${coupleId}`);
  await put(`relationships/${coupleId}`, { ...rel, social: { code: 'FEGUI2', friends: { [hugoElo]: { displayName: 'Hugo' } } } });
  await put(`socialProfiles/FEGUI2`, { relationshipId: coupleId, code: 'FEGUI2', displayName: 'Fe & Gui' });
  for (const sub of ['messages', 'notifications', 'moments', 'capsules', 'presence', 'recanto']) await put(`relationships/${coupleId}/${sub}/x1`, { a: 1 });
  // O que fica dentro da cápsula e no cartão que os amigos veem também é do casal.
  await put(`relationships/${coupleId}/capsules/x1/sealed/content`, { text: 'segredo' });
  for (const id of [coupleId, hugoElo]) { await put(`socialCards/${id}`, { name: 'x' }); await put(`socialCards/${id}/posts/p1`, { text: 'x' }); }
  const bucket = fakeBucket();
  bucket.keys.add(`relationships/${coupleId}/media/image/${fe.uid}/1.jpg`);
  bucket.keys.add(`relationships/${hugoElo}/media/image/${hugo.uid}/2.jpg`);

  await rejects(elo(hugo, { action: 'elo.leave', coupleId }), 'forbidden');
  await elo(gui, { action: 'elo.leave', coupleId }, { bucket });
  assert.equal(await get(`relationships/${coupleId}`), null);
  assert.equal(await get(`eloInvites/${feCode}`), null);
  assert.equal(await get('socialProfiles/FEGUI2'), null);
  for (const sub of ['messages', 'notifications', 'moments', 'capsules', 'presence', 'inventory', 'recanto']) assert.equal((await list(`relationships/${coupleId}/${sub}`)).length, 0, sub);
  assert.equal(await get(`relationships/${coupleId}/capsules/x1/sealed/content`), null, 'texto da cápsula apagado');
  assert.equal(await get(`socialCards/${coupleId}`), null, 'cartão apagado');
  assert.equal((await list(`socialCards/${coupleId}/posts`)).length, 0, 'mural apagado');
  assert.ok(await get(`socialCards/${hugoElo}`), 'o cartão do outro Elo fica');
  assert.equal((await list(`socialCards/${hugoElo}/posts`)).length, 1, 'o mural do outro Elo fica');
  assert.equal((await get(`relationships/${hugoElo}`)).social.friends[coupleId], undefined, 'amizade removida do outro Elo');
  assert.equal((await get(`userProfiles/${fe.uid}`)).coupleId, null);
  assert.equal((await get(`userProfiles/${gui.uid}`)).coupleId, null);
  assert.deepEqual([...bucket.keys], [`relationships/${hugoElo}/media/image/${hugo.uid}/2.jpg`], 'só a mídia deste Elo foi apagada');
});

test('vales: usar → marcar feito → confirmar (com as pessoas certas)', async () => {
  const ivo = person('Ivo'), jade = person('Jade');
  const { coupleId, inviteCode } = await elo(ivo, { action: 'elo.create' });
  await elo(jade, { action: 'elo.join', code: inviteCode });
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

test('moments.migrate: fotos base64 dos Momentos vão para o R2, 5 por vez', async () => {
  const mel = person('Mel'), nico = person('Nico');
  const { coupleId, inviteCode } = await elo(mel, { action: 'elo.create' });
  await elo(nico, { action: 'elo.join', code: inviteCode });
  const png = 'data:image/png;base64,' + Buffer.from('foto-de-teste').toString('base64');
  for (let i = 0; i < 6; i++) await put(`relationships/${coupleId}/moments/m${i}`, { url: png, caption: `c${i}`, senderId: i % 2 ? nico.uid : mel.uid, timestamp: i });
  await put(`relationships/${coupleId}/moments/novo`, { url: '', mediaKey: 'x', caption: 'já no R2', senderId: mel.uid, timestamp: 9 });
  const bucket = fakeBucket();
  await rejects(elo(person('Intrusa'), { action: 'moments.migrate', coupleId }, { bucket }), 'forbidden');
  await rejects(elo(mel, { action: 'moments.migrate', coupleId }, {}), 'r2_unavailable');
  const first = await elo(mel, { action: 'moments.migrate', coupleId }, { bucket });
  assert.deepEqual([first.migrated, first.more], [5, true]);
  const second = await elo(nico, { action: 'moments.migrate', coupleId }, { bucket });
  assert.deepEqual([second.migrated, second.more], [1, false]);
  assert.equal((await elo(mel, { action: 'moments.migrate', coupleId }, { bucket })).migrated, 0);
  const m1 = await get(`relationships/${coupleId}/moments/m1`);
  assert.equal(m1.url, '');
  assert.equal(m1.mediaKey, `relationships/${coupleId}/media/image/${nico.uid}/moment_m1.png`, 'chave no nome de quem enviou');
  assert.equal(m1.caption, 'c1', 'legenda preservada');
  const obj = bucket.objects.get(m1.mediaKey);
  assert.equal(Buffer.from(obj.body).toString(), 'foto-de-teste');
  assert.deepEqual([obj.meta.httpMetadata.contentType, obj.meta.customMetadata.ownerUid, obj.meta.customMetadata.coupleId], ['image/png', nico.uid, coupleId]);
  assert.equal((await get(`relationships/${coupleId}/moments/novo`)).mediaKey, 'x', 'momento já no R2 fica como está');
});

test('convites: Elo antigo de 4 dígitos continua entrando; convite expirado e renovação', async () => {
  // Elo antigo (ID = código de 4 dígitos), como os que já existem em produção.
  const olga = person('Olga'), pedro = person('Pedro');
  const legacyId = String(1000 + Math.floor(Math.random() * 9000));
  await fetch(`${base}/relationships/${legacyId}`, { method: 'DELETE', headers: H });
  await put(`relationships/${legacyId}`, { schemaVersion: 4, users: { [olga.uid]: { name: 'Olga', coins: 10 } } });
  await put(`eloInvites/${legacyId}`, { relationshipId: legacyId, createdBy: olga.uid, status: 'open', createdAt: 1 });
  const joined = await elo(pedro, { action: 'elo.join', code: legacyId });
  assert.equal(joined.coupleId, legacyId);
  assert.equal((await get(`eloInvites/${legacyId}`)).status, 'closed');
  await rejects(elo(olga, { action: 'elo.renewInvite', coupleId: legacyId }), 'full');

  // Convite expirado → recusa; o dono gera outro e o antigo some.
  const quel = person('Quel'), rui = person('Rui');
  const { coupleId, inviteCode } = await elo(quel, { action: 'elo.create' });
  const inv = await get(`eloInvites/${inviteCode}`);
  await put(`eloInvites/${inviteCode}`, { ...inv, expiresAt: Date.now() - 1000 });
  await rejects(elo(rui, { action: 'elo.join', code: inviteCode }), 'invite_expired');
  await rejects(elo(rui, { action: 'elo.renewInvite', coupleId }), 'forbidden');
  const renewed = await elo(quel, { action: 'elo.renewInvite', coupleId });
  assert.notEqual(renewed.inviteCode, inviteCode);
  assert.equal(await get(`eloInvites/${inviteCode}`), null, 'código antigo apagado');
  assert.equal((await get(`relationships/${coupleId}`)).inviteCode, renewed.inviteCode);
  await rejects(elo(rui, { action: 'elo.join', code: inviteCode }), 'not_found');
  assert.equal((await elo(rui, { action: 'elo.join', code: renewed.inviteCode })).coupleId, coupleId);
});
