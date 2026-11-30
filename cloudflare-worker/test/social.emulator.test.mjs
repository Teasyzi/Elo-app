// Testes de integração das amizades entre Elos (emulador do Firestore).
//   node --test cloudflare-worker/test/social.emulator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleSocialAction } from '../src/social.js';
import { firestoreRoot, fromDoc } from '../src/economy.js';

const env = { FIREBASE_PROJECT_ID: 'demo-elo', FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080' };
const root = firestoreRoot(env);
const base = `${root.host}/v1/${root.docsPrefix}`;
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const toFs = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? { integerValue: String(v) } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
const put = (path, data) => fetch(`${base}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: toFs(data).mapValue.fields }) });
const get = async path => { const r = await fetch(`${base}/${path}`, { headers: H }); return r.status === 404 ? null : fromDoc(await r.json()); };
const act = (uid, body) => handleSocialAction(env, 'owner', uid, body, root);
const rejects = async (p, code) => { await assert.rejects(p, e => (assert.equal(e.code, code), true)); };

let n = 0;
// IDs numéricos (como os Elos de 4 dígitos reais) exercitam o escape de caminhos.
async function couple(names, extra = {}) {
  const id = String(9000 + (Date.now() % 900) + n++);
  const users = Object.fromEntries(names.map((name, i) => [`${name.toLowerCase()}Uid${id}`, { name, coins: 0 }]));
  await put(`relationships/${id}`, { users, ...extra });
  return { id, uids: Object.keys(users) };
}

test('perfil público: código criado, perfil mínimo publicado e estável', async () => {
  const a = await couple(['Ana', 'Beto']);
  const r = await act(a.uids[0], { action: 'social.ensureProfile', coupleId: a.id });
  assert.match(r.code, /^[A-Z2-9]{6}$/);
  const pub = await get(`socialProfiles/${r.code}`);
  assert.deepEqual(Object.keys(pub).sort(), ['code', 'displayName', 'relationshipId', 'updatedAt']);
  assert.deepEqual([pub.relationshipId, pub.displayName], [a.id, 'Ana & Beto']);
  const again = await act(a.uids[1], { action: 'social.ensureProfile', coupleId: a.id });
  assert.equal(again.code, r.code);
});

test('perfil público: Elo incompleto espera o parceiro; intruso é barrado', async () => {
  const solo = await couple(['Solo']);
  assert.equal((await act(solo.uids[0], { action: 'social.ensureProfile', coupleId: solo.id })).pending, true);
  const a = await couple(['Ana', 'Beto']);
  await rejects(act('intrusoUid', { action: 'social.ensureProfile', coupleId: a.id }), 'forbidden');
});

test('pedido → aceite → remoção, escrevendo nos dois Elos', async () => {
  const a = await couple(['Ana', 'Beto']);
  const b = await couple(['Caio', 'Duda']);
  const codeB = (await act(b.uids[0], { action: 'social.ensureProfile', coupleId: b.id })).code;
  await act(a.uids[0], { action: 'social.ensureProfile', coupleId: a.id });

  const req = await act(a.uids[0], { action: 'social.request', coupleId: a.id, code: codeB.toLowerCase() });
  assert.equal(req.displayName, 'Caio & Duda');
  assert.ok((await get(`relationships/${b.id}`)).social.friendRequestsIncoming[a.id]);
  assert.ok((await get(`relationships/${a.id}`)).social.friendRequestsOutgoing[b.id]);

  await act(b.uids[1], { action: 'social.accept', coupleId: b.id, otherCoupleId: a.id });
  const [ra, rb] = [await get(`relationships/${a.id}`), await get(`relationships/${b.id}`)];
  assert.equal(rb.social.friends[a.id].displayName, 'Ana & Beto');
  assert.equal(ra.social.friends[b.id].displayName, 'Caio & Duda');
  assert.equal(rb.social.friendRequestsIncoming[a.id], undefined, 'pedido removido');
  assert.equal(ra.social.friendRequestsOutgoing[b.id], undefined);

  await rejects(act(a.uids[0], { action: 'social.request', coupleId: a.id, code: codeB }), 'already_friends');

  await act(a.uids[1], { action: 'social.remove', coupleId: a.id, otherCoupleId: b.id });
  assert.equal((await get(`relationships/${a.id}`)).social.friends[b.id], undefined);
  assert.equal((await get(`relationships/${b.id}`)).social.friends[a.id], undefined);
});

test('pedidos cruzados viram amizade direto; recusa limpa os dois lados', async () => {
  const a = await couple(['Eva', 'Fabio']);
  const b = await couple(['Gil', 'Hana']);
  const c = await couple(['Ivo', 'Jade']);
  const [codeA, codeB, codeC] = [
    (await act(a.uids[0], { action: 'social.ensureProfile', coupleId: a.id })).code,
    (await act(b.uids[0], { action: 'social.ensureProfile', coupleId: b.id })).code,
    (await act(c.uids[0], { action: 'social.ensureProfile', coupleId: c.id })).code
  ];
  await act(a.uids[0], { action: 'social.request', coupleId: a.id, code: codeB });
  const cross = await act(b.uids[0], { action: 'social.request', coupleId: b.id, code: codeA });
  assert.equal(cross.becameFriends, true);
  assert.ok((await get(`relationships/${a.id}`)).social.friends[b.id]);

  await act(c.uids[0], { action: 'social.request', coupleId: c.id, code: codeA });
  await act(a.uids[1], { action: 'social.decline', coupleId: a.id, otherCoupleId: c.id });
  assert.equal((await get(`relationships/${a.id}`)).social.friendRequestsIncoming?.[c.id], undefined);
  assert.equal((await get(`relationships/${c.id}`)).social.friendRequestsOutgoing?.[a.id], undefined);
  assert.ok(codeC);
});

test('código legado (sem perfil público) ainda é encontrado; erros claros', async () => {
  const legacyCode = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
  const legacy = await couple(['Leo', 'Mia'], { social: { code: legacyCode, displayName: 'Leo & Mia', friends: {}, friendRequestsIncoming: {}, friendRequestsOutgoing: {} } });
  const a = await couple(['Nina', 'Otto']);
  await act(a.uids[0], { action: 'social.ensureProfile', coupleId: a.id });
  const r = await act(a.uids[0], { action: 'social.request', coupleId: a.id, code: legacyCode });
  assert.equal(r.displayName, 'Leo & Mia');
  await rejects(act(a.uids[0], { action: 'social.request', coupleId: a.id, code: 'ZZZZZZ' }), 'code_not_found');
  await rejects(act(a.uids[0], { action: 'social.request', coupleId: a.id, code: '12' }), 'invalid_code');
  const own = (await get(`relationships/${a.id}`)).social.code;
  await rejects(act(a.uids[0], { action: 'social.request', coupleId: a.id, code: own }), 'self');
  // Depois do ensureProfile, o Elo legado passa a ter perfil público com o MESMO código.
  await act(legacy.uids[0], { action: 'social.ensureProfile', coupleId: legacy.id });
  assert.equal((await get(`socialProfiles/${legacyCode}`)).relationshipId, legacy.id);
});
