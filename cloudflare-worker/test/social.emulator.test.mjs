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
// IDs só com números (como os Elos reais) exercitam o escape de caminhos.
async function couple(names, extra = {}) {
  const id = String(Date.now() * 10 + n++); // nunca repete, nem com o emulador guardando as rodadas anteriores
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

// ---------- Cartão do Elo, privacidade, mural e reações ----------
import { brDateKey, brDateKeyOffset } from '../../shared/elo-social.js';

async function friends(extraA = {}) {
  const a = await couple(['Ana', 'Beto'], extraA);
  const b = await couple(['Caio', 'Duda']);
  const codeB = (await act(b.uids[0], { action: 'social.ensureProfile', coupleId: b.id })).code;
  await act(a.uids[0], { action: 'social.ensureProfile', coupleId: a.id });
  await act(a.uids[0], { action: 'social.request', coupleId: a.id, code: codeB });
  await act(b.uids[0], { action: 'social.accept', coupleId: b.id, otherCoupleId: a.id });
  return { a, b };
}
const listPosts = async id => {
  const r = await fetch(`${base}/socialCards/${id}/posts?pageSize=50`, { headers: H });
  return ((await r.json()).documents || []).map(d => ({ id: d.name.split('/').pop(), ...fromDoc(d) }));
};

test('cartão: montado do próprio Elo (nível, chama viva, conquistas, data) e respeitando a privacidade', async () => {
  const today = brDateKey();
  const { a } = await friends({
    streak: { current: 9, longest: 12, lastCompletedDate: today },
    achievements: { first_message: 1, streak_7: 2, inventada: 3 },
    relationshipStartDate: '2024-02-10', createdAt: 1700000000000
  });
  // XP do Beto: nível 3 (Conexão).
  await put(`relationships/${a.id}`, {
    users: { [a.uids[0]]: { name: 'Ana', coins: 0, xp: 10 }, [a.uids[1]]: { name: 'Beto', coins: 0, xp: 450, character: { hair: 'curto' } } },
    streak: { current: 9, longest: 12, lastCompletedDate: today },
    achievements: { first_message: 1, streak_7: 2, inventada: 3 },
    relationshipStartDate: '2024-02-10', createdAt: 1700000000000,
    social: (await get(`relationships/${a.id}`)).social
  });
  const r = await act(a.uids[0], { action: 'social.refreshCard', coupleId: a.id });
  const card = await get(`socialCards/${a.id}`);
  assert.deepEqual(card, r.card);
  assert.equal(card.displayName, 'Ana & Beto');
  assert.deepEqual(card.people.map(p => [p.name, p.level, p.levelTitle]), [['Ana', 1, 'Faísca'], ['Beto', 3, 'Conexão']]);
  assert.deepEqual(card.people[1].character, { hair: 'curto' });
  assert.deepEqual([card.streak.current, card.streak.longest], [9, 12]);
  assert.deepEqual(card.achievements, ['streak_7', 'first_message'], 'só conquistas que existem (na ordem da lista)');
  assert.equal(card.togetherSince, '2024-02-10');
  assert.equal(card.friendsCount, 1);
  assert.ok(!('coins' in card.people[0]), 'moedas nunca vão para o cartão');

  // Privacidade: desliga nível e chama → somem do cartão (e ficam gravadas no Elo).
  const s = await act(a.uids[1], { action: 'social.setShare', coupleId: a.id, share: { level: false, streak: false, nada: true } });
  assert.deepEqual(s.card.share, { level: false, streak: false, achievements: true, dates: true });
  const hidden = await get(`socialCards/${a.id}`);
  assert.ok(!('streak' in hidden) && !('level' in hidden.people[1]));
  assert.deepEqual((await get(`relationships/${a.id}`)).social.share, { level: false, streak: false, achievements: true, dates: true });
});

test('cartão: chama que não foi feita ontem nem hoje aparece apagada; intruso e Elo incompleto', async () => {
  const { a } = await friends({ streak: { current: 40, longest: 40, lastCompletedDate: brDateKeyOffset(brDateKey(), -5) } });
  const r = await act(a.uids[0], { action: 'social.refreshCard', coupleId: a.id });
  assert.equal(r.card.streak.current, 0);
  assert.equal(r.card.streak.longest, 40);
  await rejects(act('intrusoUid', { action: 'social.refreshCard', coupleId: a.id }), 'forbidden');
  const solo = await couple(['Solo']);
  assert.equal((await act(solo.uids[0], { action: 'social.refreshCard', coupleId: solo.id })).pending, true);
});

test('mural: só publica acontecimento verdadeiro, recente, compartilhado e uma vez só', async () => {
  const today = brDateKey();
  const now = Date.now();
  const { a } = await friends();
  const social = (await get(`relationships/${a.id}`)).social;
  await put(`relationships/${a.id}`, {
    users: { [a.uids[0]]: { name: 'Ana', coins: 0, xp: 450 }, [a.uids[1]]: { name: 'Beto', coins: 0, xp: 0 } },
    streak: { current: 31, longest: 31, lastCompletedDate: today },
    achievements: { streak_30: now - 1000, first_message: now - 30 * 24 * 3600 * 1000 },
    relationshipStartDate: brDateKeyOffset(today, -365).slice(0, 8) + today.slice(8), // mesmo dia do mês, ~12 meses atrás
    social
  });
  const r = await act(a.uids[0], { action: 'social.post', coupleId: a.id, items: [
    { kind: 'level', uid: a.uids[0], value: 3 },        // ok
    { kind: 'level', uid: a.uids[1], value: 3 },        // Beto é nível 1: falso
    { kind: 'streak', value: 30 },                       // ok (31 dias, marco de ontem)
    { kind: 'streak', value: 7 },                        // marco antigo: recusado
    { kind: 'achievement', value: 'streak_30' },         // ok
    { kind: 'achievement', value: 'first_message' }      // antiga (30 dias): recusada
  ] });
  assert.equal(r.posted.length, 3, JSON.stringify(r.posted));
  // Até 6 por chamada: o 7º nem é olhado.
  const extra = await act(a.uids[0], { action: 'social.post', coupleId: a.id, items: [...Array(6).fill({ kind: 'streak', value: 7 }), { kind: 'anniversary', value: 12 }] });
  assert.equal(extra.posted.length, 0);
  assert.equal((await act(a.uids[0], { action: 'social.post', coupleId: a.id, items: [{ kind: 'anniversary', value: 12 }] })).posted.length, 1, '12 meses hoje');
  assert.equal((await act(a.uids[0], { action: 'social.post', coupleId: a.id, items: [{ kind: 'anniversary', value: 11 }] })).posted.length, 0, 'mês errado');
  const posts = await listPosts(a.id);
  assert.deepEqual(posts.map(p => p.kind).sort(), ['achievement', 'anniversary', 'level', 'streak']);
  const level = posts.find(p => p.kind === 'level');
  assert.deepEqual([level.value, level.person, level.title, level.displayName], [3, 'Ana', 'Conexão', 'Ana & Beto']);
  assert.ok(posts.find(p => p.kind === 'streak').id.startsWith('streak_30_'));

  // Os dois aparelhos avisando: nada duplica.
  const again = await act(a.uids[1], { action: 'social.post', coupleId: a.id, items: [{ kind: 'level', uid: a.uids[0], value: 3 }, { kind: 'achievement', value: 'streak_30' }] });
  assert.equal(again.posted.length, 0);
  assert.equal((await listPosts(a.id)).length, 4);

  // Privacidade desligada: não publica.
  await act(a.uids[0], { action: 'social.setShare', coupleId: a.id, share: { level: false } });
  await put(`relationships/${a.id}`, { ...(await get(`relationships/${a.id}`)), users: { [a.uids[0]]: { name: 'Ana', coins: 0, xp: 900 }, [a.uids[1]]: { name: 'Beto', coins: 0, xp: 0 } } });
  assert.equal((await act(a.uids[0], { action: 'social.post', coupleId: a.id, items: [{ kind: 'level', uid: a.uids[0], value: 4 }] })).posted.length, 0);
});

test('reações: Elo amigo e o próprio Elo reagem (uma por Elo, troca e remove); quem não é amigo não', async () => {
  const { a, b } = await friends();
  const social = (await get(`relationships/${a.id}`)).social;
  await put(`relationships/${a.id}`, { users: { [a.uids[0]]: { name: 'Ana', coins: 0, xp: 450 }, [a.uids[1]]: { name: 'Beto', coins: 0 } }, social });
  const [postId] = (await act(a.uids[0], { action: 'social.post', coupleId: a.id, items: [{ kind: 'level', uid: a.uids[0], value: 3 }] })).posted;

  await act(b.uids[0], { action: 'social.react', coupleId: b.id, ownerCoupleId: a.id, postId, emoji: '🔥' });
  await act(b.uids[1], { action: 'social.react', coupleId: b.id, ownerCoupleId: a.id, postId, emoji: '❤️' }); // troca (mesmo Elo)
  await act(a.uids[1], { action: 'social.react', coupleId: a.id, ownerCoupleId: a.id, postId, emoji: '👏' });
  let post = await get(`socialCards/${a.id}/posts/${postId}`);
  assert.deepEqual(Object.keys(post.reactions).sort(), [a.id, b.id].sort());
  assert.deepEqual([post.reactions[b.id].emoji, post.reactions[b.id].name], ['❤️', 'Caio & Duda']);

  await act(b.uids[0], { action: 'social.react', coupleId: b.id, ownerCoupleId: a.id, postId, emoji: '' });
  post = await get(`socialCards/${a.id}/posts/${postId}`);
  assert.deepEqual(Object.keys(post.reactions), [a.id]);

  const c = await couple(['Eva', 'Fabi']);
  await rejects(act(c.uids[0], { action: 'social.react', coupleId: c.id, ownerCoupleId: a.id, postId, emoji: '❤️' }), 'not_friends');
  await rejects(act(b.uids[0], { action: 'social.react', coupleId: b.id, ownerCoupleId: a.id, postId, emoji: '💩' }), 'invalid_reaction');
  await rejects(act(b.uids[0], { action: 'social.react', coupleId: b.id, ownerCoupleId: a.id, postId: 'nao_existe', emoji: '❤️' }), 'post_not_found');
});
