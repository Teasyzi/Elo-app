// Testes das Firestore Rules do Elo (V37 · Etapa 3) no emulador.
//   firebase emulators:start --only firestore --project demo-elo
//   cd database/tests && npm install && npm test
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, increment, deleteField, arrayUnion, query, orderBy, limit, writeBatch } from 'firebase/firestore';
// O mesmo código que o app usa para montar a fazenda: se ele passar a gravar um campo que as Rules não aceitam, o teste quebra.
import { migrateFarmState, newFarmState } from '../../src/recanto/farm-model.js';
import { RECANTO_GARDEN_DECOR_IDS } from '../../shared/recanto-garden.js';
import { RECANTO_VILLAGER_IDS } from '../../shared/recanto-vila.js';
import { RECANTO_PERK_IDS, RECANTO_TREE_IDS } from '../../shared/recanto-perks.js';

const RULES = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
let env;

const ANA = 'anaUid', BETO = 'betoUid', ESTRANHO = 'estranhoUid', ADMIN = 'adminUid';
const ELO = '7501', OUTRO = '8802', AMIGO = '9903';
const as = uid => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-elo-rules', firestore: { rules: RULES, host, port: Number(port) } });
});
after(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    const user = (name, coins) => ({ name, coins, xp: 0, character: { hair: 'x' }, photoUrl: '', checkedInToday: false, lastCheckInDate: '' });
    await setDoc(doc(db, 'relationships', ELO), {
      schemaVersion: 4, users: { [ANA]: user('Ana', 100), [BETO]: user('Beto', 50) },
      stats: { synergy: 50, streak: 3 }, streak: { current: 3 }, inventory: [], quests: {},
      social: { code: 'ANABE2', friends: { [AMIGO]: { displayName: 'Amigos' } } },
      dailyQuestion: { date: '2026-11-30', question: 'Q?', answers: { [BETO]: 'resposta do Beto' } },
      achievements: { first_message: 1 }, moodCheckins: { [BETO]: { mood: 'feliz' } }
    });
    await setDoc(doc(db, 'relationships', OUTRO), { schemaVersion: 4, users: { [ESTRANHO]: user('Estranho', 10) } });
    await setDoc(doc(db, 'relationships', AMIGO), { schemaVersion: 4, users: { amigoA: user('A', 0), amigoB: user('B', 0) }, social: { friends: { [ELO]: {} } } });
    await setDoc(doc(db, 'userProfiles', ANA), { uid: ANA, coupleId: ELO, name: 'Ana', appearance: { ownedThemes: ['sakura'], themeId: 'sakura', customParticles: [] } });
    await setDoc(doc(db, 'relationships', ELO, 'messages', 'msgBeto'), { senderId: BETO, type: 'text', text: 'oi', timestamp: 1, reactions: {}, readBy: { [BETO]: true } });
    await setDoc(doc(db, 'relationships', ELO, 'messages', 'giftParaAna'), { senderId: BETO, recipientUid: ANA, type: 'gift', text: '🌹', timestamp: 2, gift: { itemId: '301', price: 100 } });
    await setDoc(doc(db, 'relationships', ELO, 'notifications', 'n1'), { senderUid: BETO, recipientUid: ANA, title: 't', read: false });
    await setDoc(doc(db, 'eloInvites', OUTRO), { relationshipId: OUTRO, createdBy: ESTRANHO, status: 'open' });
    await setDoc(doc(db, 'socialProfiles', 'ANABE2'), { relationshipId: ELO, code: 'ANABE2', displayName: 'Ana & Beto' });
    await setDoc(doc(db, 'admins', ADMIN), { enabled: true });
    await setDoc(doc(db, 'users', 'legado'), { x: 1 });
  });
});

const relAna = () => doc(as(ANA), 'relationships', ELO);

// ---------------- Leitura e isolamento entre casais ----------------
test('ninguém sem login lê nada; casal só lê o próprio Elo', async () => {
  await assertFails(getDoc(doc(anon(), 'relationships', ELO)));
  await assertSucceeds(getDoc(relAna()));
  await assertFails(getDoc(doc(as(ESTRANHO), 'relationships', ELO)));
  await assertFails(getDocs(collection(as(ESTRANHO), 'relationships')));
  await assertFails(getDoc(doc(as(ESTRANHO), 'relationships', ELO, 'messages', 'msgBeto')));
  await assertSucceeds(getDoc(doc(as(ANA), 'relationships', ELO, 'messages', 'msgBeto')));
});

test('perfis: só o próprio; caminhos legados e desconhecidos fechados', async () => {
  await assertSucceeds(getDoc(doc(as(ANA), 'userProfiles', ANA)));
  await assertFails(getDoc(doc(as(BETO), 'userProfiles', ANA)));
  await assertFails(getDoc(doc(as(ANA), 'users', 'legado')));
  await assertFails(setDoc(doc(as(ANA), 'qualquerCoisa', 'x'), { a: 1 }));
});

// ---------------- O segredo do Recanto: avanço do casal, gravado só pelo Worker ----------------
test('segredo do Recanto: o casal lê, ninguém grava pelo app; sem par, cada um lê o seu', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'relationships', ELO, 'recanto', 'segredo'), { at: 1, half: { [ANA]: 1 } });
    await setDoc(doc(ctx.firestore(), 'userProfiles', ANA, 'recanto', 'segredo'), { at: 1 });
  });
  const couple = uid => doc(as(uid), 'relationships', ELO, 'recanto', 'segredo'), mine = uid => doc(as(uid), 'userProfiles', ANA, 'recanto', 'segredo');
  await assertSucceeds(getDoc(couple(ANA))); await assertSucceeds(getDoc(couple(BETO)));
  await assertFails(getDoc(couple(ESTRANHO)));
  await assertFails(setDoc(couple(ANA), { awake: 1 })); await assertFails(updateDoc(couple(BETO), { awake: 1 })); await assertFails(deleteDoc(couple(ANA)));
  await assertSucceeds(getDoc(mine(ANA))); await assertFails(getDoc(mine(BETO)));
  await assertFails(setDoc(mine(ANA), { awake: 1 }));
});

// ---------------- Bolsa (E2): subcoleção só de leitura para o casal ----------------
test('Bolsa: o casal lê os próprios vales; ninguém grava pelo app (só ADM/Worker)', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'relationships', ELO, 'inventory', 'inv1'), { id: 'inv1', owner: ANA, status: 'available', title: 'Café' });
  });
  const inv = uid => doc(as(uid), 'relationships', ELO, 'inventory', 'inv1');
  await assertSucceeds(getDoc(inv(ANA)));
  await assertSucceeds(getDocs(collection(as(BETO), 'relationships', ELO, 'inventory')));
  await assertFails(getDoc(inv(ESTRANHO)));
  await assertFails(updateDoc(inv(ANA), { status: 'available', owner: BETO }));
  await assertFails(setDoc(doc(as(ANA), 'relationships', ELO, 'inventory', 'inv2'), { id: 'inv2', owner: ANA, status: 'available' }));
  await assertFails(deleteDoc(inv(BETO)));
  await assertSucceeds(updateDoc(inv(ADMIN), { status: 'used' }));
});

// ---------------- Momentos (P2): foto no R2 só com chave do próprio Elo e de quem envia ----------------
test('Momentos: mediaKey precisa ser da pasta deste Elo e de quem envia', async () => {
  const moments = uid => collection(as(uid), 'relationships', ELO, 'moments');
  const base = { caption: 'nós', timestamp: 1, senderId: ANA, url: '' };
  await assertSucceeds(addDoc(moments(ANA), { ...base, mediaKey: `relationships/${ELO}/media/image/${ANA}/1_abc.jpg` }));
  await assertSucceeds(addDoc(moments(ANA), { ...base, url: 'data:image/jpeg;base64,AAAA' }));
  await assertFails(addDoc(moments(ANA), { ...base, mediaKey: `relationships/${OUTRO}/media/image/${ANA}/1.jpg` }));
  await assertFails(addDoc(moments(ANA), { ...base, mediaKey: `relationships/${ELO}/media/image/${BETO}/1.jpg` }));
  await assertFails(addDoc(moments(ANA), { ...base, mediaKey: `relationships/${ELO}/media/image/${ANA}/../../x` }));
  await assertFails(addDoc(moments(ESTRANHO), { ...base, senderId: ESTRANHO, mediaKey: `relationships/${ELO}/media/image/${ESTRANHO}/1.jpg` }));
});

// ---------------- Pensando em você e contagem regressiva (Etapa 5) ----------------
test('Pensando em você: só o próprio registro, hora atual, intervalo e total +1', async () => {
  const now = Date.now();
  await assertSucceeds(updateDoc(relAna(), { [`thinkingOfYou.${ANA}`]: { at: now, total: 1 } }));
  await assertFails(updateDoc(relAna(), { [`thinkingOfYou.${ANA}`]: { at: now + 1000, total: 2 } }), 'menos de 30 s depois');
  await assertFails(updateDoc(relAna(), { [`thinkingOfYou.${BETO}`]: { at: now, total: 1 } }), 'registro do outro');
  await assertFails(updateDoc(doc(as(BETO), 'relationships', ELO), { [`thinkingOfYou.${BETO}`]: { at: now - 3600000, total: 1 } }), 'hora antiga');
  await assertFails(updateDoc(doc(as(BETO), 'relationships', ELO), { [`thinkingOfYou.${BETO}`]: { at: now, total: 50 } }), 'pular o total');
  await assertFails(updateDoc(doc(as(BETO), 'relationships', ELO), { [`thinkingOfYou.${BETO}`]: { at: now, total: 1, coins: 9 } }), 'campo extra');
  await assertSucceeds(updateDoc(doc(as(BETO), 'relationships', ELO), { [`thinkingOfYou.${BETO}`]: { at: now, total: 1 } }));
  await assertFails(updateDoc(doc(as(ESTRANHO), 'relationships', ELO), { [`thinkingOfYou.${ESTRANHO}`]: { at: now, total: 1 } }));
});

test('Contagem regressiva: título e data válidos, quem definiu; pode apagar', async () => {
  const ok = { title: 'Nosso reencontro', date: '2027-01-15', emoji: '✈️', setBy: ANA, updatedAt: Date.now() };
  await assertSucceeds(updateDoc(relAna(), { countdown: ok }));
  await assertFails(updateDoc(relAna(), { countdown: { ...ok, setBy: BETO } }));
  await assertFails(updateDoc(relAna(), { countdown: { ...ok, date: '15/01/2027' } }));
  await assertFails(updateDoc(relAna(), { countdown: { ...ok, title: '' } }));
  await assertFails(updateDoc(relAna(), { countdown: { ...ok, title: 'x'.repeat(41) } }));
  await assertFails(updateDoc(relAna(), { countdown: { ...ok, extra: 1 } }));
  await assertSucceeds(updateDoc(relAna(), { countdown: deleteField() }));
});

test('Cápsula do Tempo: o texto só abre na data (ou para quem escreveu)', async () => {
  const caps = uid => collection(as(uid), 'relationships', ELO, 'capsules');
  const future = Date.now() + 30 * 86400e3;
  const seal = async (uid, id, openAt, message) => {
    const db = as(uid); const b = writeBatch(db);
    b.set(doc(db, 'relationships', ELO, 'capsules', id), { title: 'Para nós', openAt, createdAt: Date.now(), createdBy: uid, sealed: true });
    b.set(doc(db, 'relationships', ELO, 'capsules', id, 'sealed', 'content'), { message });
    return b.commit();
  };
  await assertSucceeds(seal(ANA, 'c1', future, 'segredo'));
  const content = (uid, id) => doc(as(uid), 'relationships', ELO, 'capsules', id, 'sealed', 'content');
  // Envelope visível para o casal; texto fechado para o par até a data, aberto para quem escreveu.
  await assertSucceeds(getDoc(doc(as(BETO), 'relationships', ELO, 'capsules', 'c1')));
  await assertFails(getDoc(content(BETO, 'c1')));
  await assertSucceeds(getDoc(content(ANA, 'c1')));
  await assertFails(getDoc(content(ESTRANHO, 'c1')));
  // Data no passado, texto em cápsula de outra pessoa, texto alterado ou campos extras: recusados.
  await assertFails(seal(ANA, 'c2', Date.now() - 1000, 'x'));
  await assertFails(setDoc(content(BETO, 'c1'), { message: 'troca' }));
  await assertFails(setDoc(content(ANA, 'c1'), { message: 'troca' }));
  await assertFails(addDoc(caps(ANA), { title: 'x', openAt: future, createdBy: ANA, sealed: true, message: 'x' }));
  await assertFails(updateDoc(doc(as(ANA), 'relationships', ELO, 'capsules', 'c1'), { openAt: Date.now() }));
  // Formato antigo (texto no envelope) continua aceito.
  await assertSucceeds(addDoc(caps(BETO), { title: 'velha', message: 'oi', openAt: future, createdAt: 1, createdBy: BETO }));
  // Depois da data o par lê.
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'relationships', ELO, 'capsules', 'aberta'), { title: 't', openAt: Date.now() - 1000, createdAt: 1, createdBy: ANA, sealed: true });
    await setDoc(doc(db, 'relationships', ELO, 'capsules', 'aberta', 'sealed', 'content'), { message: 'abriu' });
  });
  await assertSucceeds(getDoc(content(BETO, 'aberta')));
  // Só quem criou apaga.
  await assertFails(deleteDoc(content(BETO, 'c1')));
  await assertSucceeds(deleteDoc(content(ANA, 'c1')));
});

test('Duelos: o app não cria nem mexe no tabuleiro (só o Worker)', async () => {
  const msgs = uid => collection(as(uid), 'relationships', ELO, 'messages');
  await assertFails(addDoc(msgs(ANA), { senderId: ANA, type: 'duel', text: 'x', timestamp: 1 }));
  await assertFails(addDoc(msgs(ANA), { senderId: ANA, type: 'text', text: 'x', timestamp: 1, duel: { status: 'done', winner: ANA } }));
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'relationships', ELO, 'messages', 'duelo1'), { senderId: BETO, recipientUid: ANA, type: 'duel', text: '⭕', timestamp: 3, duel: { status: 'active', turn: ANA, board: '.........' } });
  });
  const d = uid => doc(as(uid), 'relationships', ELO, 'messages', 'duelo1');
  await assertFails(updateDoc(d(ANA), { 'duel.board': 'XXX......' }));
  await assertFails(updateDoc(d(ANA), { 'duel.winner': ANA }));
  await assertSucceeds(getDoc(d(ANA)));
});

// ---------------- Economia: nada de moedas pelo app ----------------
test('app não altera moedas, XP, Bolsa, Chama, missões nem social', async () => {
  await assertFails(updateDoc(relAna(), { [`users.${ANA}.coins`]: 999999 }));
  await assertFails(updateDoc(relAna(), { [`users.${ANA}.coins`]: increment(10) }));
  await assertFails(updateDoc(relAna(), { [`users.${ANA}.xp`]: 500 }));
  await assertFails(updateDoc(relAna(), { inventory: [{ id: 'x', owner: ANA, status: 'available' }] }));
  await assertFails(updateDoc(relAna(), { 'streak.current': 365 }));
  await assertFails(updateDoc(relAna(), { 'stats.streak': 365 }));
  await assertFails(updateDoc(relAna(), { [`quests.q1_${ANA}`]: 'completed' }));
  await assertFails(updateDoc(relAna(), { [`quests.q1_${ANA}`]: 'pending_approval' }));
  await assertFails(updateDoc(relAna(), { 'social.friends.9999': { displayName: 'x' } }));
  await assertFails(updateDoc(relAna(), { schemaVersion: 1 }));
});

test('app não mexe no perfil do parceiro dentro do Elo', async () => {
  await assertFails(updateDoc(relAna(), { [`users.${BETO}.name`]: 'hackeado' }));
  await assertFails(updateDoc(relAna(), { [`users.${BETO}.coins`]: 0 }));
  await assertFails(updateDoc(relAna(), { [`moodCheckins.${BETO}`]: { mood: 'triste' } }));
});

test('presentes e vales não podem ser forjados no chat', async () => {
  const msgs = collection(as(ANA), 'relationships', ELO, 'messages');
  await assertFails(addDoc(msgs, { senderId: ANA, type: 'gift', text: '🌹', timestamp: 3 }));
  await assertFails(addDoc(msgs, { senderId: ANA, type: 'text', text: 'oi', timestamp: 3, gift: { price: 9999 } }));
  await assertFails(addDoc(msgs, { senderId: ANA, type: 'voucher', text: 'vale', timestamp: 3, voucher: { status: 'pending' } }));
  await assertFails(updateDoc(doc(as(ANA), 'relationships', ELO, 'messages', 'giftParaAna'), { 'gift.price': 0 }));
  await assertFails(deleteDoc(doc(as(BETO), 'relationships', ELO, 'messages', 'giftParaAna')));
});

test('compras de aparência: só temas grátis pelo app; pagos só pelo servidor', async () => {
  const profile = doc(as(ANA), 'userProfiles', ANA);
  await assertSucceeds(updateDoc(profile, { 'appearance.themeId': 'akai' }));
  await assertSucceeds(updateDoc(profile, { 'appearance.ownedThemes': arrayUnion('museum') }));
  await assertFails(updateDoc(profile, { 'appearance.ownedThemes': arrayUnion('celestial') }));
  await assertFails(updateDoc(profile, { 'appearance.customParticles': arrayUnion('stars') }));
  await assertFails(updateDoc(profile, { 'appearance.customThemeUnlocked': true }));
  // Perfil novo também não nasce com tema pago.
  await assertFails(setDoc(doc(as(BETO), 'userProfiles', BETO), { uid: BETO, appearance: { ownedThemes: ['midnight'] } }));
  await assertSucceeds(setDoc(doc(as(BETO), 'userProfiles', BETO), { uid: BETO, name: 'Beto', appearance: { ownedThemes: ['akai'] } }));
});

test('perfil: vínculo só com o próprio Elo; campos desconhecidos recusados', async () => {
  const profile = doc(as(ANA), 'userProfiles', ANA);
  await assertFails(updateDoc(profile, { coupleId: OUTRO }));
  await assertSucceeds(updateDoc(profile, { coupleId: null }));
  await assertSucceeds(updateDoc(profile, { coupleId: ELO }));
  await assertSucceeds(updateDoc(profile, { notificationPrefs: { messages: false } }));
  await assertFails(updateDoc(profile, { isAdmin: true }));
});

// ---------------- O que o app PODE fazer ----------------
test('perfil no Elo, humor, data, pergunta do dia, conquistas e jogos', async () => {
  await assertSucceeds(updateDoc(relAna(), { [`users.${ANA}.name`]: 'Ana Clara', [`users.${ANA}.character`]: { hair: 'y' }, [`users.${ANA}.photoUrl`]: 'https://x/y.png' }));
  await assertSucceeds(updateDoc(relAna(), { [`moodCheckins.${ANA}`]: { mood: 'feliz', date: '2026-11-30', updatedAt: 1 } }));
  await assertSucceeds(updateDoc(relAna(), { relationshipStartDate: '2024-02-14', relationshipStartDateUpdatedAt: 1 }));
  await assertSucceeds(updateDoc(relAna(), { [`dailyQuestion.answers.${ANA}`]: 'minha resposta', 'dailyQuestion.question': 'Q?' }));
  await assertFails(updateDoc(relAna(), { [`dailyQuestion.answers.${BETO}`]: 'falsifiquei' }));
  await assertSucceeds(updateDoc(relAna(), { dailyQuestion: { date: '2026-12-01', question: 'Nova?', answers: { [ANA]: 'oi' } } }));
  await assertSucceeds(updateDoc(relAna(), { 'achievements.streak_7': 123 }));
  await assertFails(updateDoc(relAna(), { 'achievements.first_message': 999 }));
  await assertFails(updateDoc(relAna(), { 'achievements.first_message': deleteField() }));
  await assertSucceeds(updateDoc(relAna(), { quickGame: { id: 'qg_1', choices: {}, status: 'open' }, quickGameSequence: 1, 'quickGameModeSeq.either': 1 }));
  await assertSucceeds(updateDoc(relAna(), { [`quickGame.choices.${ANA}`]: 0, 'quickStats.rounds': increment(1) }));
});

test('Sinergia só sobe pouco por vez', async () => {
  await assertSucceeds(updateDoc(relAna(), { 'stats.synergy': increment(0.25) }));
  await assertSucceeds(updateDoc(relAna(), { 'stats.synergy': increment(0.5) }));
  await assertFails(updateDoc(relAna(), { 'stats.synergy': increment(50) }));
  await assertFails(updateDoc(relAna(), { 'stats.synergy': increment(-10) }));
  await assertFails(updateDoc(relAna(), { 'stats.synergy': 100 }));
});

test('chat: mandar, reagir, favoritar, ler, editar o próprio e abrir presente', async () => {
  const msgs = collection(as(ANA), 'relationships', ELO, 'messages');
  await assertSucceeds(setDoc(doc(msgs, 'm2'), { id: 'm2', senderId: ANA, type: 'text', text: 'oi amor', timestamp: 3, reactions: {}, readBy: { [ANA]: true } }));
  await assertSucceeds(addDoc(msgs, { senderId: ANA, type: 'image', text: '', mediaKey: 'relationships/7501/media/x.jpg', timestamp: 4 }));
  await assertFails(addDoc(msgs, { senderId: BETO, type: 'text', text: 'me passando pelo Beto', timestamp: 3 }));
  const beto = doc(as(ANA), 'relationships', ELO, 'messages', 'msgBeto');
  await assertSucceeds(updateDoc(beto, { [`reactions.${ANA}`]: '❤️' }));
  await assertFails(updateDoc(beto, { [`reactions.${BETO}`]: '😡' }));
  await assertSucceeds(updateDoc(beto, { [`favorites.${ANA}`]: true }));
  await assertSucceeds(updateDoc(beto, { [`readBy.${ANA}`]: true }));
  await assertSucceeds(updateDoc(beto, { pinned: true }));
  await assertFails(updateDoc(beto, { text: 'editei a mensagem do Beto', edited: true }));
  await assertSucceeds(updateDoc(doc(msgs, 'm2'), { text: 'oi amor!', edited: true }));
  await assertFails(deleteDoc(beto));
  await assertSucceeds(deleteDoc(doc(msgs, 'm2')));
  await assertSucceeds(updateDoc(doc(as(ANA), 'relationships', ELO, 'messages', 'giftParaAna'), { [`gift.openedBy.${ANA}`]: 5 }));
  await assertFails(updateDoc(doc(as(BETO), 'relationships', ELO, 'messages', 'giftParaAna'), { [`gift.openedBy.${BETO}`]: 5 }));
});

test('presença: cada um a sua', async () => {
  await assertSucceeds(setDoc(doc(as(ANA), 'relationships', ELO, 'presence', ANA), { lastSeen: 1, typing: true, chatLastReadAt: 1 }, { merge: true }));
  await assertFails(setDoc(doc(as(ANA), 'relationships', ELO, 'presence', BETO), { typing: true }));
  await assertFails(setDoc(doc(as(ANA), 'relationships', ELO, 'presence', ANA), { coins: 1 }, { merge: true }));
  await assertSucceeds(getDoc(doc(as(BETO), 'relationships', ELO, 'presence', ANA)));
  await assertFails(getDoc(doc(as(ESTRANHO), 'relationships', ELO, 'presence', ANA)));
});

test('notificações: só para o par, e só o destinatário marca como lida', async () => {
  const col = collection(as(BETO), 'relationships', ELO, 'notifications');
  await assertSucceeds(addDoc(col, { senderUid: BETO, recipientUid: ANA, title: 'oi', pushStatus: 'pending' }));
  await assertFails(addDoc(col, { senderUid: ANA, recipientUid: BETO, title: 'forjada' }));
  await assertFails(addDoc(col, { senderUid: BETO, recipientUid: ESTRANHO, title: 'spam' }));
  await assertFails(addDoc(col, { senderUid: BETO, recipientUid: ANA, title: 'oi', pushStatus: 'sent' }));
  await assertSucceeds(updateDoc(doc(as(ANA), 'relationships', ELO, 'notifications', 'n1'), { read: true }));
  await assertFails(updateDoc(doc(as(ANA), 'relationships', ELO, 'notifications', 'n1'), { title: 'alterada' }));
  await assertFails(updateDoc(doc(as(BETO), 'relationships', ELO, 'notifications', 'n1'), { read: true }));
});

test('Elos só nascem, mudam de dono e morrem pelo servidor', async () => {
  await assertFails(setDoc(doc(as(ESTRANHO), 'relationships', '1234'), { users: { [ESTRANHO]: { coins: 50 } } }));
  await assertFails(deleteDoc(relAna()));
  // Entrar direto no Elo de alguém (sem passar pelo Worker) é recusado.
  await assertFails(updateDoc(doc(as(ANA), 'relationships', OUTRO), { [`users.${ANA}`]: { name: 'Ana', coins: 50 } }));
  await assertFails(updateDoc(doc(as(ESTRANHO), 'eloInvites', OUTRO), { status: 'closed', joinedBy: ESTRANHO }));
});

test('convites: ler aberto/inexistente; reabrir só no próprio Elo sem par', async () => {
  await assertSucceeds(getDoc(doc(as(ANA), 'eloInvites', OUTRO)));
  await assertSucceeds(getDoc(doc(as(ANA), 'eloInvites', '0000')));
  await assertFails(getDocs(collection(as(ANA), 'eloInvites')));
  await assertFails(setDoc(doc(as(ESTRANHO), 'eloInvites', 'tmp'), { relationshipId: 'tmp', createdBy: ESTRANHO, status: 'open' }));
  await env.withSecurityRulesDisabled(ctx => deleteDoc(doc(ctx.firestore(), 'eloInvites', OUTRO)));
  await assertSucceeds(setDoc(doc(as(ESTRANHO), 'eloInvites', OUTRO), { relationshipId: OUTRO, createdBy: ESTRANHO, status: 'open', createdAt: 1 }));
  await assertFails(setDoc(doc(as(ANA), 'eloInvites', ELO), { relationshipId: ELO, createdBy: ANA, status: 'open' }));
});

test('perfil social público: dá para buscar um código, não para listar', async () => {
  await assertSucceeds(getDoc(doc(as(ESTRANHO), 'socialProfiles', 'ANABE2')));
  await assertFails(getDocs(collection(as(ESTRANHO), 'socialProfiles')));
  await assertFails(setDoc(doc(as(ANA), 'socialProfiles', 'ANABE2'), { relationshipId: OUTRO }));
});

test('chat entre Elos amigos', async () => {
  const chatId = [ELO, AMIGO].sort().join('__');
  await assertSucceeds(setDoc(doc(as(ANA), 'eloSocialChats', chatId), { members: [ELO, AMIGO], updatedAt: 1 }, { merge: true }));
  // O outro lado grava a lista na ordem dele: permitido.
  await assertSucceeds(setDoc(doc(as('amigoA'), 'eloSocialChats', chatId), { members: [AMIGO, ELO], updatedAt: 2 }, { merge: true }));
  await assertSucceeds(addDoc(collection(as(ANA), 'eloSocialChats', chatId, 'messages'), { senderCoupleId: ELO, text: 'oi casal', timestamp: 3 }));
  await assertFails(addDoc(collection(as(ANA), 'eloSocialChats', chatId, 'messages'), { senderCoupleId: AMIGO, text: 'fingindo ser o outro', timestamp: 3 }));
  // V37 · nome de quem mandou: só o próprio uid, nome curto.
  await assertSucceeds(addDoc(collection(as(ANA), 'eloSocialChats', chatId, 'messages'), { senderCoupleId: ELO, senderUid: ANA, senderPersonName: 'Ana', text: 'oi', timestamp: 4 }));
  await assertFails(addDoc(collection(as(ANA), 'eloSocialChats', chatId, 'messages'), { senderCoupleId: ELO, senderUid: BETO, senderPersonName: 'Beto', text: 'sou o Beto', timestamp: 4 }));
  await assertFails(addDoc(collection(as(ANA), 'eloSocialChats', chatId, 'messages'), { senderCoupleId: ELO, senderUid: ANA, senderPersonName: 'A'.repeat(41), text: 'oi', timestamp: 4 }));
  await assertSucceeds(getDocs(collection(as('amigoB'), 'eloSocialChats', chatId, 'messages')));
  await assertFails(getDocs(collection(as(ESTRANHO), 'eloSocialChats', chatId, 'messages')));
  // Sem amizade, não abre conversa.
  const strangerChat = [ELO, OUTRO].sort().join('__');
  await assertFails(setDoc(doc(as(ANA), 'eloSocialChats', strangerChat), { members: [ELO, OUTRO], updatedAt: 1 }));
  await assertFails(setDoc(doc(as(ANA), 'eloSocialChats', chatId), { members: [ELO, OUTRO] }, { merge: true }));
});

test('lista de conversas: resumo, "lido até" por pessoa e conversa ainda vazia', async () => {
  const chatId = [ELO, AMIGO].sort().join('__');
  const chat = uid => doc(as(uid), 'eloSocialChats', chatId);
  // Antes da primeira mensagem, os dois Elos já podem escutar o documento (vazio); estranho não.
  await assertSucceeds(getDoc(chat(ANA)));
  await assertSucceeds(getDoc(chat('amigoA')));
  await assertFails(getDoc(chat(ESTRANHO)));
  await assertFails(getDoc(doc(as(ESTRANHO), 'eloSocialChats', [ELO, '9999'].sort().join('__'))));
  await assertFails(getDoc(doc(as(ESTRANHO), 'eloSocialChats', 'semformato')));
  // Resumo da última mensagem + lido até de quem mandou.
  await assertSucceeds(setDoc(chat(ANA), { members: [ELO, AMIGO], updatedAt: 1, lastMessage: 'oi', lastAt: 1, lastSenderCoupleId: ELO, lastSenderName: 'Ana & Beto', readBy: { [ANA]: 1 } }, { merge: true }));
  // Cada um marca só o próprio "lido até".
  await assertSucceeds(setDoc(chat('amigoA'), { members: [AMIGO, ELO], readBy: { amigoA: 5 } }, { merge: true }));
  await assertFails(setDoc(chat('amigoA'), { members: [AMIGO, ELO], readBy: { [ANA]: 0 } }, { merge: true }));
  // Ninguém se passa pelo outro Elo como autor da última mensagem.
  await assertFails(setDoc(chat(ANA), { members: [ELO, AMIGO], lastAt: 9, lastSenderCoupleId: AMIGO }, { merge: true }));
  await assertSucceeds(setDoc(chat('amigoB'), { members: [AMIGO, ELO], lastAt: 9, lastSenderCoupleId: AMIGO, lastMessage: 'olá' }, { merge: true }));
  await assertFails(setDoc(chat(ANA), { members: [ELO, AMIGO], outroCampo: 1 }, { merge: true }));
});

test('Recanto: só o dono lê e grava a própria fazenda, com formato válido', async () => {
  const farm = { v: 2, coins: 150, energy: 87.5, energyAt: 1, water: 20, inv: { 'seed:carrot': 6 }, tiles: { '0,0': { c: 'carrot', w: 0 } }, sel: '', look: { body: 'f' }, fast: true, shift: 0, stats: { harvested: 0, earned: 0 }, updatedAt: 2 };
  const mine = doc(as(ANA), 'userProfiles', ANA, 'recanto', 'state');
  await assertSucceeds(setDoc(mine, farm));
  await assertSucceeds(getDoc(mine));
  await assertSucceeds(setDoc(mine, { ...farm, coins: 300 }));
  // Mochila: cabe tudo o que o jogo tem, com os 24 pratos do fogão; lista sem fim é recusada.
  const bag = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [`item:coisa_${i}`, 1]));
  await assertSucceeds(setDoc(mine, { ...farm, inv: bag(128) }));
  await assertFails(setDoc(mine, { ...farm, inv: bag(129) }));
  // Pedidos do dia (Fase 2): formato aceito; chave estranha ou lista maior recusadas.
  await assertSucceeds(setDoc(mine, { ...farm, daily: { d: 20795, p: [2, 0, 9], c: [0, 0, 1] } }));
  await assertFails(setDoc(mine, { ...farm, daily: { d: 20795, p: [0, 0, 0], c: [0, 0, 0], bonus: 999 } }));
  await assertFails(setDoc(mine, { ...farm, daily: { d: 20795, p: [0, 0, 0, 0], c: [0, 0, 0] } }));
  // Skins (Fase 2, bloco C): lista de ids e o que está vestindo dentro do look.
  await assertSucceeds(setDoc(mine, { ...farm, skins: ['f-scifi'], look: { body: 'f', wear: { head: '', body: 'f-scifi', legs: 'f-scifi', feet: '' } } }));
  await assertFails(setDoc(mine, { ...farm, skins: 'f-scifi' }));
  await assertSucceeds(setDoc(mine, { ...farm, skins: Array.from({ length: 300 }, (_, i) => `s${i}`) }));
  await assertFails(setDoc(mine, { ...farm, skins: Array.from({ length: 301 }, (_, i) => `s${i}`) }));
  // Casa por dentro: modelo, casas compradas, móveis colocados e guardados.
  const house = { m: 'chale', hs: ['casinha', 'chale'], it: [{ i: 'wardrobe', x: 2, z: 1, r: 0 }], st: { plant: 2 } };
  await assertSucceeds(setDoc(mine, { ...farm, house }));
  await assertFails(setDoc(mine, { ...farm, house: { ...house, extra: 1 } }));
  await assertFails(setDoc(mine, { ...farm, house: { ...house, it: Array.from({ length: 81 }, () => ({ i: 'plant', x: 0, z: 0, r: 0 })) } }));
  await assertFails(setDoc(mine, { ...farm, house: { ...house, it: 'muitos' } }));
  // Bloco C3: terrenos, plantação que cresce, móveis guardados e construções.
  // Planta mudada pelo casal (shared/recanto-house-plan.js), dentro do terreno.
  await assertSucceeds(setDoc(mine, { ...farm, plots: { p1: { k: 'house', ...house, pl: { chale: { d: 100, g: ['0:200:1'], w: ['b:-250'], f: ['oak', 'rose'], p: ['stripes', 'plain'], o: '#cfe6f7', t: '#3f6fb0' } } } } }));
  const estate = { field: 2, plots: { p1: { k: 'house', ...house }, p2: { k: 'field' } }, furn: { plant: 2 }, builds: ['silo'] };
  await assertSucceeds(setDoc(mine, { ...farm, ...estate }));
  await assertFails(setDoc(mine, { ...farm, ...estate, field: 11 }));
  await assertFails(setDoc(mine, { ...farm, ...estate, builds: 'silo' }));
  // Bloco C5: animais.
  const animals = [{ s: 'cow', n: 'Mimosa', h: 3, f: 1700000000000, p: 20000 }, { s: 'chicken', n: 'Pipoca', h: 0, f: 0, p: 0 }];
  await assertSucceeds(setDoc(mine, { ...farm, ...estate, animals }));
  await assertFails(setDoc(mine, { ...farm, ...estate, animals: Array.from({ length: 21 }, () => animals[1]) }));
  await assertFails(setDoc(mine, { ...farm, ...estate, animals: 'muitos' }));
  // Bloco C4: ferramentas e regador grande.
  await assertSucceeds(setDoc(mine, { ...farm, ...estate, tools: { hoe: 2, can: 2 }, water: 80 }));
  await assertFails(setDoc(mine, { ...farm, ...estate, tools: { hoe: 2, can: 2 }, water: 81 }));
  await assertFails(setDoc(mine, { ...farm, ...estate, tools: 'ouro' }));
  // Bloco C6: máquinas.
  await assertSucceeds(setDoc(mine, { ...farm, ...estate, machines: { queijeira: { n: 2, g: 1, s: 1700000000000 }, moinho: { n: 0, g: 0, s: 0 } } }));
  await assertFails(setDoc(mine, { ...farm, ...estate, machines: ['queijeira'] }));
  await assertFails(setDoc(mine, { ...farm, ...estate, plots: Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['p' + i, { k: '' }])) }));
  // Sem perfil ligado ao Elo ninguém lê; e ninguém além do dono grava (a visita do parceiro está no teste abaixo).
  await assertFails(getDoc(doc(as(BETO), 'userProfiles', ANA, 'recanto', 'state')));
  await assertFails(setDoc(doc(as(BETO), 'userProfiles', ANA, 'recanto', 'state'), farm));
  // Formato: campos desconhecidos, moeda negativa, energia acima do máximo e outro documento são recusados.
  await assertFails(setDoc(mine, { ...farm, eloCoins: 999 }));
  await assertFails(setDoc(mine, { ...farm, coins: -1 }));
  await assertFails(setDoc(mine, { ...farm, energy: 500 }));
  await assertFails(setDoc(doc(as(ANA), 'userProfiles', ANA, 'recanto', 'outro'), farm));
  // Câmbio (Fase 2): o controle do limite diário é só do Worker; o dono lê, mas não grava.
  const ledger = doc(as(ANA), 'userProfiles', ANA, 'recanto', 'exchange');
  await assertSucceeds(getDoc(ledger));
  await assertFails(setDoc(ledger, { day: 1, today: 0, totalEloCoins: 0, totalFarmCoins: 0 }));
  await assertSucceeds(deleteDoc(mine));
});

test('Recanto: a fazenda que o app monta (nova, antiga e cheia) é aceita', async () => {
  const mine = doc(as(ANA), 'userProfiles', ANA, 'recanto', 'state');
  const sent = state => JSON.parse(JSON.stringify(state)); // como o app envia (src/recanto/farm-state.js)
  await assertSucceeds(setDoc(mine, sent(newFarmState())));
  // Save de antes da vila e do quintal, completado pelo app ao abrir.
  const old = sent(newFarmState());
  delete old.vila; delete old.garden;
  await assertSucceeds(setDoc(mine, old));
  await assertSucceeds(setDoc(mine, sent(migrateFarmState(old))));
  // Quintal e vila no limite do jogo.
  const people = value => Object.fromEntries(RECANTO_VILLAGER_IDS.map(id => [id, value]));
  const full = migrateFarmState({
    ...newFarmState(),
    garden: {
      items: Array.from({ length: 140 }, (_, i) => ({ i: RECANTO_GARDEN_DECOR_IDS[i % RECANTO_GARDEN_DECOR_IDS.length], x: i % 46, z: -(i % 46), r: i % 4 })),
      stock: Object.fromEntries(RECANTO_GARDEN_DECOR_IDS.map(id => [id, 99]))
    },
    vila: { w: 2971, p: [999, 999, 999], c: [1, 1, 1], f: people(5), t: people(20797), g: people(20797), r: people(2971), td: 20797, tc: 5000 }
  });
  await assertSucceeds(setDoc(mine, sent(full)));
});

test('Recanto: melhorias e equipamentos da loja, como o app monta, são aceitos', async () => {
  const mine = doc(as(ANA), 'userProfiles', ANA, 'recanto', 'state');
  const farm = JSON.parse(JSON.stringify(migrateFarmState({
    ...newFarmState(), energy: 150,
    perks: Object.fromEntries(RECANTO_PERK_IDS.map(id => [id, 5])),
    gear: { gh: 1, gd: 20797, gn: 12, tr: Object.fromEntries(RECANTO_TREE_IDS.map(id => [id, { t: 5, h: 9 }])) },
    tiles: { '4,5': { s: 1, d: 20797, n: 24 }, '5,5': { c: 'corn', w: 1, f: 2 } }
  })));
  assert.equal(farm.energy, 150);
  await assertSucceeds(setDoc(mine, farm));
  await assertFails(setDoc(mine, { ...farm, energy: 151 }));
  await assertFails(setDoc(mine, { ...farm, perks: { ...farm.perks, sorte: 5 } }));
  await assertFails(setDoc(mine, { ...farm, perks: [5, 5] }));
  await assertFails(setDoc(mine, { ...farm, gear: { ...farm.gear, moedas: 1 } }));
  await assertFails(setDoc(mine, { ...farm, gear: { ...farm.gear, tr: { ...farm.gear.tr, baoba: { t: 1, h: 0 } } } }));
});

test('Recanto (E4 a E7): quintal, moradores e limite dos minijogos com formato válido', async () => {
  const farm = JSON.parse(JSON.stringify(newFarmState()));
  const mine = doc(as(ANA), 'userProfiles', ANA, 'recanto', 'state');
  const item = { i: 'rock', x: 4, z: -6, r: 1 };
  // Quintal (E7): só itens (até 100) e estoque (até 20 tipos).
  await assertSucceeds(setDoc(mine, { ...farm, garden: { items: [item], stock: { rock: 2 } } }));
  await assertSucceeds(setDoc(mine, { ...farm, garden: { items: Array.from({ length: 100 }, () => item), stock: {} } }));
  await assertFails(setDoc(mine, { ...farm, garden: { items: Array.from({ length: 101 }, () => item), stock: {} } }));
  await assertFails(setDoc(mine, { ...farm, garden: { items: [], stock: Object.fromEntries(Array.from({ length: 21 }, (_, i) => ['d' + i, 1])) } }));
  await assertFails(setDoc(mine, { ...farm, garden: { items: [], stock: {}, moedas: 999 } }));
  await assertFails(setDoc(mine, { ...farm, garden: { items: [] } }));
  await assertFails(setDoc(mine, { ...farm, garden: { items: 'muitos', stock: {} } }));
  await assertFails(setDoc(mine, { ...farm, garden: 'florido' }));
  // Moradores (E4): f = amizade, t = conversa, g = presente, r = pedido da semana, um valor por morador.
  for (const field of ['f', 't', 'g', 'r']) {
    await assertSucceeds(setDoc(mine, { ...farm, vila: { ...farm.vila, [field]: { lina: 3 } } }));
    await assertFails(setDoc(mine, { ...farm, vila: { ...farm.vila, [field]: { ...farm.vila[field], intruso: 1 } } }));
    await assertFails(setDoc(mine, { ...farm, vila: { ...farm.vila, [field]: [1, 2, 3] } }));
  }
  // Minijogos (E5/E6): td = dia, tc = moedas ganhas no dia (de 0 a 200).
  // Pedidos por conversa: amizade em quartos de coração e o andamento dentro de r.
  const quest = { n: 12, s: 1, p: 9, k: 'crop:watermelon', g: 10, d: 20800 };
  await assertSucceeds(setDoc(mine, { ...farm, vila: { ...farm.vila, f: { ...farm.vila.f, lina: 1.25 }, r: Object.fromEntries(RECANTO_VILLAGER_IDS.map(id => [id, quest])) } }));
  // Móvel pintado.
  await assertSucceeds(setDoc(mine, { ...farm, plots: { p1: { k: 'house', m: 'casinha', hs: ['casinha'], it: [{ i: 'bed_double', x: 1, z: 1, r: 0, c: ['#3a74cf', ''] }] } } }));
  await assertSucceeds(setDoc(mine, { ...farm, vila: { ...farm.vila, td: 20797, tc: 200 } }));
  for (const tc of [201, -1, 10.5, '50']) await assertFails(setDoc(mine, { ...farm, vila: { ...farm.vila, td: 20797, tc } }));
  await assertFails(setDoc(mine, { ...farm, vila: { ...farm.vila, td: 'hoje' } }));
});

test('Recanto (bloco D1): o parceiro do mesmo Elo lê a fazenda para visitar, mas não grava', async () => {
  const farm = { v: 2, coins: 150, energy: 80, energyAt: 1, water: 20, inv: {}, tiles: {}, sel: '', look: { body: 'f' }, fast: false, shift: 0, stats: { harvested: 0, earned: 0 }, updatedAt: 2 };
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'userProfiles', BETO), { uid: BETO, coupleId: ELO, name: 'Beto' });
    await setDoc(doc(db, 'userProfiles', ESTRANHO), { uid: ESTRANHO, coupleId: OUTRO, name: 'E' });
    await setDoc(doc(db, 'userProfiles', ANA, 'recanto', 'state'), farm);
    await setDoc(doc(db, 'userProfiles', ANA, 'recanto', 'exchange'), { day: 1, today: 0 });
  });
  const anaFarm = uid => doc(as(uid), 'userProfiles', ANA, 'recanto', 'state');
  await assertSucceeds(getDoc(anaFarm(BETO)));
  await assertFails(setDoc(anaFarm(BETO), { ...farm, coins: 9999 }));
  await assertFails(deleteDoc(anaFarm(BETO)));
  // Só a fazenda: o controle do câmbio continua privado.
  await assertFails(getDoc(doc(as(BETO), 'userProfiles', ANA, 'recanto', 'exchange')));
  // Quem é de outro Elo não visita.
  await assertFails(getDoc(anaFarm(ESTRANHO)));
  // Bloco D2: a ajuda da visita fica em recanto/visits e recanto/visitlog, gravados só pelo Worker.
  // O dono lê as visitas e guarda no save o último lote aplicado (visitSeq).
  await assertSucceeds(getDoc(doc(as(ANA), 'userProfiles', ANA, 'recanto', 'visits')));
  await assertFails(getDoc(doc(as(BETO), 'userProfiles', ANA, 'recanto', 'visits')));
  await assertFails(setDoc(doc(as(BETO), 'userProfiles', ANA, 'recanto', 'visits'), { seq: 1, items: [] }));
  await assertFails(setDoc(doc(as(ANA), 'userProfiles', ANA, 'recanto', 'visits'), { seq: 1, items: [] }));
  await assertFails(setDoc(doc(as(BETO), 'userProfiles', ANA, 'recanto', 'visitlog'), { day: 1 }));
  await assertSucceeds(setDoc(anaFarm(ANA), { ...farm, visitSeq: 3, tiles: { '0,0': { c: 'carrot', w: 5, h: 1 } } }));
  await assertFails(setDoc(anaFarm(ANA), { ...farm, visitSeq: 'muitos' }));
  // Bloco D3: caixa de correio (até 30 presentes) e placa de recados (até 10 bilhetes).
  const mail = [{ f: 'Beto', k: 'crop:carrot', n: 5, at: 1 }];
  const notes = [{ f: 'Beto', t: 'Oi amor 💗', at: 1 }];
  await assertSucceeds(setDoc(anaFarm(ANA), { ...farm, mail, notes }));
  await assertFails(setDoc(anaFarm(ANA), { ...farm, mail: Array.from({ length: 31 }, () => mail[0]) }));
  await assertFails(setDoc(anaFarm(ANA), { ...farm, notes: Array.from({ length: 11 }, () => notes[0]) }));
  await assertFails(setDoc(anaFarm(ANA), { ...farm, mail: 'presentes' }));
  // Bloco E3: Akai Ville guarda a semana do mural e o andamento das 3 encomendas.
  await assertSucceeds(setDoc(anaFarm(ANA), { ...farm, vila: { w: 2971, p: [3, 0, 6], c: [0, 0, 1] } }));
  await assertFails(setDoc(anaFarm(ANA), { ...farm, vila: { w: 2971, p: [0, 0, 0, 0], c: [0, 0, 0] } }));
  await assertFails(setDoc(anaFarm(ANA), { ...farm, vila: { w: 2971, p: [], c: [], moedas: 999 } }));
  await assertFails(setDoc(anaFarm(ANA), { ...farm, vila: 'cheia' }));
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await deleteDoc(doc(db, 'userProfiles', BETO));
    await deleteDoc(doc(db, 'userProfiles', ESTRANHO));
    await deleteDoc(doc(db, 'userProfiles', ANA, 'recanto', 'state'));
    await deleteDoc(doc(db, 'userProfiles', ANA, 'recanto', 'exchange'));
  });
});

test('Amizades: cartão e mural do Elo só para o próprio Elo e Elos amigos; ninguém grava pelo app', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'userProfiles', 'amigoA'), { uid: 'amigoA', coupleId: AMIGO, name: 'A' });
    await setDoc(doc(db, 'userProfiles', ESTRANHO), { uid: ESTRANHO, coupleId: OUTRO, name: 'E' });
    await setDoc(doc(db, 'socialCards', ELO), { coupleId: ELO, displayName: 'Ana & Beto', people: [], updatedAt: 1 });
    await setDoc(doc(db, 'socialCards', ELO, 'posts', 'level_2_ana'), { kind: 'level', value: 2, createdAt: 1, reactions: {} });
    await setDoc(doc(db, 'socialCards', OUTRO), { coupleId: OUTRO, displayName: 'Outros', people: [], updatedAt: 1 });
  });
  // O próprio Elo lê.
  await assertSucceeds(getDoc(doc(as(ANA), 'socialCards', ELO)));
  await assertSucceeds(getDoc(doc(as(BETO), 'socialCards', ELO, 'posts', 'level_2_ana')));
  // Elo amigo lê o cartão e o mural (lista também).
  await assertSucceeds(getDoc(doc(as('amigoA'), 'socialCards', ELO)));
  await assertSucceeds(getDocs(query(collection(as('amigoA'), 'socialCards', ELO, 'posts'), orderBy('createdAt', 'desc'), limit(5))));
  // Quem não é amigo não lê; nem um Elo amigo lê o cartão de quem não é amigo dele.
  await assertFails(getDoc(doc(as(ESTRANHO), 'socialCards', ELO)));
  await assertFails(getDocs(collection(as(ESTRANHO), 'socialCards', ELO, 'posts')));
  await assertFails(getDoc(doc(as('amigoA'), 'socialCards', OUTRO)));
  // Listar todos os cartões não é permitido.
  await assertFails(getDocs(collection(as(ANA), 'socialCards')));
  // Ninguém grava pelo app (nem no próprio cartão, nem reação direta no mural).
  await assertFails(setDoc(doc(as(ANA), 'socialCards', ELO), { coupleId: ELO, people: [], updatedAt: 2 }));
  await assertFails(updateDoc(doc(as('amigoA'), 'socialCards', ELO, 'posts', 'level_2_ana'), { 'reactions.x': { emoji: '❤️' } }));
});

test('admin (admins/{uid}.enabled) tem acesso total', async () => {
  await assertSucceeds(getDoc(doc(as(ADMIN), 'relationships', ELO)));
  await assertSucceeds(updateDoc(doc(as(ADMIN), 'relationships', ELO), { [`users.${ANA}.coins`]: 1000 }));
  await assertFails(setDoc(doc(as(ANA), 'admins', ANA), { enabled: true }));
});
