// Elo V37 · Economia no servidor.
// Toda operação que mexe em Elo Coins passa por aqui: o Worker lê o saldo, confere
// preço no catálogo compartilhado e grava tudo numa transação do Firestore. O cliente
// só pede ("quero comprar o item 42"); nunca diz quanto custa nem quanto sobrou.

import {
  getStoreItem, isStoreItemLive, THEME_PRICES, CUSTOM_THEME_PRICE, CUSTOM_PARTICLE_PRICES,
  getQuestByInstanceId, STREAK_REWARDS, CHECKIN_REWARD_FIRST_DAY, CHECKIN_REWARD
} from '../../shared/elo-economy-v37.js';
import { DUEL_GAMES, EMPTY_BOARD, getDuelStake, applyVelhaMove } from '../../shared/elo-duels.js';

// Datas do jogo chegam como a data LOCAL do aparelho (YYYY-MM-DD). Aceitamos só datas
// a até ~1 dia do relógio do servidor (cobre todos os fusos, bloqueia "check-in no futuro").
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const dateKeyOffset = (key, delta) => {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
};
function validGameDate(key, now = Date.now()) {
  if (!DATE_KEY.test(String(key || ''))) return false;
  const t = Date.parse(`${key}T12:00:00Z`);
  return Number.isFinite(t) && Math.abs(t - now) <= 38 * 3600 * 1000;
}

export class EconomyError extends Error {
  constructor(message, status = 400, code = 'invalid') { super(message); this.status = status; this.code = code; }
}

// ---------- Firestore REST: valores e caminhos ----------

export function toValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  if (typeof value === 'object') return { mapValue: { fields: toFields(value) } };
  return { stringValue: String(value) };
}
export const toFields = obj => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toValue(v)]));

export function fromValue(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return Date.parse(v.timestampValue) || 0;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, val]) => [k, fromValue(val)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  return undefined;
}
export const fromDoc = doc => doc ? Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, fromValue(v)])) : null;

// Segmentos que não são identificadores simples (ex.: UID começando com número) vão entre crases.
const seg = s => /^[A-Za-z_][A-Za-z_0-9]*$/.test(s) ? s : '`' + String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`') + '`';
export const fieldPath = (...parts) => parts.map(seg).join('.');

const nestedFields = (parts, value) => {
  const [head, ...rest] = parts;
  return { [head]: rest.length ? { mapValue: { fields: nestedFields(rest, value) } } : toValue(value) };
};
const mergeFields = (a, b) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = out[k]?.mapValue && v.mapValue
      ? { mapValue: { fields: mergeFields(out[k].mapValue.fields || {}, v.mapValue.fields || {}) } }
      : v;
  }
  return out;
};

// Monta um Write de "update parcial": só os caminhos listados são alterados.
// Valor especial: o caminho entra na máscara mas não nos campos → o Firestore apaga o campo.
export const DELETE_FIELD = Symbol('delete');

export function patchWrite(name, sets = [], { transforms = [], exists } = {}) {
  let fields = {};
  for (const [parts, value] of sets) if (value !== DELETE_FIELD) fields = mergeFields(fields, nestedFields(parts, value));
  const write = { update: { name, fields }, updateMask: { fieldPaths: sets.map(([parts]) => fieldPath(...parts)) } };
  if (transforms.length) write.updateTransforms = transforms;
  if (exists !== undefined) write.currentDocument = { exists };
  return write;
}
export const createWrite = (name, data) => ({ update: { name, fields: toFields(data) }, currentDocument: { exists: false } });
// Grava o documento inteiro (cria ou substitui).
export const setWrite = (name, data) => ({ update: { name, fields: toFields(data) } });
export const appendTransform = (parts, values) => ({ fieldPath: fieldPath(...parts), appendMissingElements: { values: values.map(toValue) } });

// ---------- Transação ----------

export function firestoreRoot(env) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const host = env.FIRESTORE_EMULATOR_HOST ? `http://${env.FIRESTORE_EMULATOR_HOST}` : 'https://firestore.googleapis.com';
  return { host, docsPrefix: `projects/${project}/databases/(default)/documents` };
}

const backoff = attempt => new Promise(r => setTimeout(r, Math.min(1500, 60 * 2 ** attempt) * (0.5 + Math.random())));

export async function runFirestoreTransaction(env, accessToken, body, { attempts = 7 } = {}) {
  const { host, docsPrefix } = firestoreRoot(env);
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
  const api = (path, payload) => fetch(`${host}/v1/${docsPrefix}${path}`, { method: 'POST', headers, body: JSON.stringify(payload) });
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const begin = await api(':beginTransaction', { options: { readWrite: {} } });
    if (!begin.ok) throw new Error(`beginTransaction ${begin.status}`);
    const { transaction } = await begin.json();
    const tx = {
      name: path => `${docsPrefix}/${path}`,
      // batchGet (o mesmo que os SDKs oficiais usam): o GET com ?transaction= trava no emulador.
      async get(path) {
        const res = await api(':batchGet', { documents: [`${docsPrefix}/${path}`], transaction });
        if (!res.ok) throw new Error(`batchGet ${path}: ${res.status}`);
        const [entry] = await res.json();
        return entry?.found ? fromDoc(entry.found) : null;
      }
    };
    let writes;
    try {
      writes = await body(tx);
    } catch (err) {
      await api(':rollback', { transaction }).catch(() => {});
      throw err;
    }
    if (!writes?.length) { await api(':rollback', { transaction }).catch(() => {}); return; }
    const commit = await api(':commit', { writes, transaction });
    if (commit.ok) return;
    const detail = await commit.text();
    lastError = new Error(`commit ${commit.status}: ${detail.slice(0, 240)}`);
    // ABORTED/contended: outra escrita mexeu nos mesmos documentos. Tenta de novo.
    if (![409, 400].includes(commit.status) || !/ABORTED|contention|transaction/i.test(detail)) throw lastError;
    await backoff(attempt);
  }
  throw new EconomyError('O Elo está muito movimentado agora. Tente de novo.', 409, 'contention');
}

// ---------- Regras de negócio ----------

const isId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(v);
const randomId = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, b => chars[b % chars.length]).join('');
};
const cleanText = (value, max) => String(value ?? '').replace(/\u0000/g, '').trim().slice(0, max);
const HEX = /^#[0-9a-f]{6}$/i;

function requireMember(relationship, uid) {
  if (!relationship) throw new EconomyError('Elo não encontrado.', 404, 'not_found');
  const users = relationship.users || {};
  if (!users[uid]) throw new EconomyError('Você não faz parte deste Elo.', 403, 'forbidden');
  const partnerUid = Object.keys(users).find(id => id !== uid) || '';
  return { users, partnerUid, balance: Number(users[uid]?.coins || 0) };
}
// ---------- Bolsa (E2): inventário como subcoleção ----------
// Antes era um array dentro de relationships/{id}: cada compra reescrevia tudo, crescia sem
// limite (teto de 1 MB do documento) e disputava as transações com chat/missões. Agora cada
// vale é relationships/{id}/inventory/{invId}. Elos antigos migram na primeira ação que toca
// a Bolsa (ou em 'inventory.migrate', chamado pelo app ao abrir): o array vira documentos e
// o campo é apagado, tudo na mesma transação.
const legacyInventory = relationship => (Array.isArray(relationship?.inventory) ? relationship.inventory : []).filter(i => isId(i?.id));
function inventoryMigrationWrites(tx, relPath, legacy) {
  if (!legacy.length) return [];
  return [
    ...legacy.map(i => setWrite(tx.name(`${relPath}/inventory/${i.id}`), i)),
    patchWrite(tx.name(relPath), [[['inventory'], DELETE_FIELD], [['inventoryVersion'], 2]], { exists: true })
  ];
}
async function readInventoryItem(tx, relPath, legacy, invId) {
  if (!isId(invId)) return null;
  return legacy.find(i => i.id === invId) || await tx.get(`${relPath}/inventory/${invId}`);
}

function charge(balance, price) {
  if (!Number.isFinite(price) || price < 0) throw new EconomyError('Preço inválido.', 400, 'invalid_price');
  if (balance < price) throw new EconomyError('Moedas insuficientes!', 409, 'insufficient_funds');
  return balance - price;
}

export async function handleEconomyAction(env, accessToken, uid, body) {
  const action = String(body?.action || '');
  const coupleId = String(body?.coupleId || '');
  if (!isId(coupleId)) throw new EconomyError('Elo inválido.', 400, 'invalid_couple');
  const relPath = `relationships/${coupleId}`;
  const profilePath = `userProfiles/${uid}`;
  const now = Date.now();
  const result = { ok: true, action };

  await runFirestoreTransaction(env, accessToken, async tx => {
    const relationship = await tx.get(relPath);
    const { partnerUid, balance } = requireMember(relationship, uid);
    const coinsPath = ['users', uid, 'coins'];
    const messageId = /^[A-Za-z0-9]{20}$/.test(String(body?.messageId || '')) ? body.messageId : randomId();
    const messageName = tx.name(`${relPath}/messages/${messageId}`);
    const legacy = legacyInventory(relationship);
    const migrate = () => inventoryMigrationWrites(tx, relPath, legacy);
    const invName = invId => tx.name(`${relPath}/inventory/${invId}`);

    switch (action) {
      case 'store.buy': {
        const item = getStoreItem(body.itemId);
        if (!item || !isStoreItemLive(item) || item.delivery === 'chat_gift') throw new EconomyError('Este item não está disponível na Loja.', 400, 'unavailable');
        const next = charge(balance, Number(item.price));
        const inventoryId = `inv_${now}_${uid.slice(0, 6)}_${randomId().slice(0, 6)}`;
        const entry = { id: inventoryId, itemId: String(item.id), title: item.title, owner: uid, status: 'available', purchasedAt: now, price: Number(item.price) };
        Object.assign(result, { balance: next, inventoryId, item: { id: item.id, title: item.title } });
        return [...migrate(), patchWrite(tx.name(relPath), [[coinsPath, next]], { exists: true }), createWrite(invName(inventoryId), entry)];
      }
      case 'store.gift': {
        const item = getStoreItem(body.itemId);
        if (!item || item.delivery !== 'chat_gift') throw new EconomyError('Presente indisponível.', 400, 'unavailable');
        if (!partnerUid) throw new EconomyError('Seu Elo ainda não tem parceiro.', 409, 'no_partner');
        const next = charge(balance, Number(item.price));
        const note = cleanText(body.note, 500) || 'Um carinho para você ❤️';
        const gift = { itemId: String(item.id), title: item.title, emoji: item.emoji || '💝', kind: item.giftKind || 'gift', price: Number(item.price), message: note };
        const message = { id: messageId, senderId: uid, recipientUid: partnerUid, type: 'gift', text: note, timestamp: now, reactions: {}, readBy: { [uid]: true }, gift };
        Object.assign(result, { balance: next, messageId, message });
        return [patchWrite(tx.name(relPath), [[coinsPath, next]], { exists: true }), createWrite(messageName, message)];
      }
      case 'store.giftVoucher': {
        const item = getStoreItem(body.itemId);
        if (!item || item.delivery === 'chat_gift' || !isStoreItemLive(item)) throw new EconomyError('Este item não está disponível na Loja.', 400, 'unavailable');
        if (!partnerUid) throw new EconomyError('Seu Elo ainda não tem parceiro.', 409, 'no_partner');
        const next = charge(balance, Number(item.price));
        const inventoryId = `giftinv_${now}_${uid.slice(0, 6)}_${randomId().slice(0, 6)}`;
        const entry = { id: inventoryId, itemId: String(item.id), title: item.title, owner: uid, status: 'pending', purchasedAt: now, price: Number(item.price), gifted: true, giftedTo: partnerUid, activatedAt: now, voucherMessageId: messageId, beneficiaryUid: partnerUid, debtorUid: uid };
        const message = { id: messageId, senderId: uid, recipientUid: partnerUid, type: 'voucher', text: item.title, timestamp: now, reactions: {}, readBy: { [uid]: true }, voucher: { invId: inventoryId, itemId: String(item.id), title: item.title, status: 'pending', beneficiaryUid: partnerUid, debtorUid: uid, activatedAt: now, gifted: true } };
        Object.assign(result, { balance: next, inventoryId, messageId, message });
        return [
          ...migrate(),
          patchWrite(tx.name(relPath), [[coinsPath, next]], { exists: true }),
          createWrite(invName(inventoryId), entry),
          createWrite(messageName, message)
        ];
      }
      case 'theme.buy': {
        const themeId = String(body.themeId || '');
        if (!(themeId in THEME_PRICES)) throw new EconomyError('Tema desconhecido.', 400, 'unknown_theme');
        const profile = await tx.get(profilePath);
        const owned = new Set(profile?.appearance?.ownedThemes || []);
        const price = Number(THEME_PRICES[themeId]);
        if (owned.has(themeId) || price === 0) {
          Object.assign(result, { balance, alreadyOwned: true });
          return [patchWrite(tx.name(profilePath), [[['appearance', 'syncedAt'], now]], { transforms: [appendTransform(['appearance', 'ownedThemes'], [themeId])] })];
        }
        const next = charge(balance, price);
        Object.assign(result, { balance: next, themeId });
        return [
          patchWrite(tx.name(relPath), [[coinsPath, next]], { exists: true }),
          patchWrite(tx.name(profilePath), [[['appearance', 'syncedAt'], now]], { transforms: [appendTransform(['appearance', 'ownedThemes'], [themeId])] })
        ];
      }
      case 'theme.custom': {
        const particle = String(body.cfg?.particle || 'none');
        if (!(particle in CUSTOM_PARTICLE_PRICES)) throw new EconomyError('Partícula desconhecida.', 400, 'unknown_particle');
        const raw = body.cfg || {};
        const cfg = { particle };
        for (const key of ['primary', 'background', 'surface', 'thread', 'particleColor']) if (HEX.test(String(raw[key] || ''))) cfg[key] = String(raw[key]).toLowerCase();
        const profile = await tx.get(profilePath);
        const appearance = profile?.appearance || {};
        const particles = new Set(appearance.customParticles || []);
        const baseCost = appearance.customThemeUnlocked === true ? 0 : CUSTOM_THEME_PRICE;
        const particleCost = particle === 'none' || particles.has(particle) ? 0 : Number(CUSTOM_PARTICLE_PRICES[particle]);
        const total = baseCost + particleCost;
        const next = charge(balance, total);
        Object.assign(result, { balance: next, charged: total, cfg });
        const sets = [[['appearance', 'customThemeUnlocked'], true], [['appearance', 'customTheme'], cfg], [['appearance', 'syncedAt'], now]];
        const transforms = particleCost > 0 ? [appendTransform(['appearance', 'customParticles'], [particle])] : [];
        const writes = [patchWrite(tx.name(profilePath), sets, { transforms })];
        if (total > 0) writes.unshift(patchWrite(tx.name(relPath), [[coinsPath, next]], { exists: true }));
        return writes;
      }
      case 'streak.checkin': {
        const today = String(body.today || '');
        if (!validGameDate(today, now)) throw new EconomyError('Data do aparelho inválida. Confira o relógio do celular.', 400, 'invalid_date');
        const users = relationship.users || {};
        const ids = Object.keys(users);
        const old = { current: 0, longest: 0, lastCompletedDate: '', status: 'waiting_partner', today: {}, ...(relationship.streak || {}) };
        const todayChecks = Object.fromEntries(Object.entries(old.today || {}).filter(([, d]) => d === today));
        if (todayChecks[uid] === today) {
          Object.assign(result, { already: true, streak: Number(old.current || relationship.stats?.streak || 0) });
          return [];
        }
        todayChecks[uid] = today;
        const everyoneChecked = ids.length === 2 && ids.every(id => todayChecks[id] === today);
        let current = Number(old.current || relationship.stats?.streak || 0);
        let longest = Number(old.longest || current);
        let lastCompletedDate = old.lastCompletedDate || relationship.stats?.lastStreakDate || '';
        let rewards = { ...(old.rewards || {}) };
        let reward = 0, milestone = 0, completed = false;
        if (everyoneChecked && lastCompletedDate !== today) {
          current = lastCompletedDate === dateKeyOffset(today, -1) ? current + 1 : 1;
          if (current === 1) rewards = {}; // nova sequência: os marcos podem ser ganhos de novo
          longest = Math.max(longest, current);
          lastCompletedDate = today;
          reward = current === 1 ? CHECKIN_REWARD_FIRST_DAY : CHECKIN_REWARD;
          completed = true;
          if (STREAK_REWARDS[current] && !rewards[current]) { milestone = STREAK_REWARDS[current]; rewards[current] = true; }
        }
        const sets = [
          [['users', uid, 'checkedInToday'], true],
          [['users', uid, 'lastCheckInDate'], today],
          [['streak'], { current, longest, lastCompletedDate, status: everyoneChecked ? 'completed' : 'at_risk', today: todayChecks, rewards }],
          [['stats', 'streak'], current],
          [['stats', 'lastStreakDate'], lastCompletedDate],
          [['stats', 'checkedInToday'], everyoneChecked]
        ];
        if (reward + milestone > 0) for (const id of ids) sets.push([['users', id, 'coins'], Number(users[id]?.coins || 0) + reward + milestone]);
        Object.assign(result, { already: false, both: everyoneChecked, completed, streak: current, reward, milestone });
        return [patchWrite(tx.name(relPath), sets, { exists: true })];
      }
      // Estados de missão: pedir aprovação (dono), desfazer (dono) e recusar (par).
      case 'quest.request':
      case 'quest.cancel':
      case 'quest.reject': {
        const questId = String(body.questId || '');
        if (!/^[A-Za-z0-9_-]{1,120}$/.test(questId)) throw new EconomyError('Missão inválida.', 400, 'invalid_quest');
        if (!getQuestByInstanceId(questId)) throw new EconomyError('Missão desconhecida.', 400, 'unknown_quest');
        const ownerUid = action === 'quest.reject' ? String(body.partnerId || '') : uid;
        if (action === 'quest.reject' && (!ownerUid || ownerUid === uid || ownerUid !== partnerUid)) throw new EconomyError('Só dá para recusar missões do seu par.', 403, 'forbidden');
        const stateKey = `${questId}_${ownerUid}`;
        const current = relationship.quests?.[stateKey];
        if (action === 'quest.request') {
          if (current === 'pending_approval' || current === 'completed') throw new EconomyError('Essa missão já mudou de estado.', 409, 'quest_changed');
          Object.assign(result, { stateKey, state: 'pending_approval' });
          return [patchWrite(tx.name(relPath), [[['quests', stateKey], 'pending_approval']], { exists: true })];
        }
        if (current !== 'pending_approval') throw new EconomyError('Essa missão já foi aprovada, recusada ou cancelada.', 409, 'quest_not_pending');
        Object.assign(result, { stateKey, state: action === 'quest.cancel' ? null : 'rejected' });
        return [patchWrite(tx.name(relPath), [[['quests', stateKey], action === 'quest.cancel' ? DELETE_FIELD : 'rejected']], { exists: true })];
      }
      case 'quest.approve': {
        const questId = String(body.questId || '');
        const requesterUid = String(body.partnerId || '');
        if (!/^[A-Za-z0-9_-]{1,120}$/.test(questId)) throw new EconomyError('Missão inválida.', 400, 'invalid_quest');
        if (!requesterUid || requesterUid === uid || requesterUid !== partnerUid) throw new EconomyError('Só dá para aprovar missões do seu par.', 403, 'forbidden');
        const quest = getQuestByInstanceId(questId);
        if (!quest) throw new EconomyError('Missão desconhecida.', 400, 'unknown_quest');
        const stateKey = `${questId}_${requesterUid}`;
        if (relationship.quests?.[stateKey] !== 'pending_approval') throw new EconomyError('Essa missão já foi aprovada, recusada ou cancelada.', 409, 'quest_not_pending');
        const partner = relationship.users[requesterUid] || {};
        const reward = Number(quest.reward || 0), xp = Number(quest.xp || 0);
        Object.assign(result, { questId, reward, xp });
        return [patchWrite(tx.name(relPath), [
          [['quests', stateKey], 'completed'],
          [['users', requesterUid, 'coins'], Number(partner.coins || 0) + reward],
          [['users', requesterUid, 'xp'], Number(partner.xp || 0) + xp]
        ], { exists: true })];
      }
      // ---------- Vales (Bolsa) ----------
      case 'inventory.use': {
        // Usar um vale da própria Bolsa: vira pendência do parceiro e aparece no chat.
        const invId = String(body.invId || '');
        if (!partnerUid) throw new EconomyError('Seu Elo ainda não tem parceiro.', 409, 'no_partner');
        const item = await readInventoryItem(tx, relPath, legacy, invId);
        if (!item || item.owner !== uid || item.status !== 'available') throw new EconomyError('Este voucher não está mais disponível.', 409, 'unavailable');
        const title = String(item.title || 'Voucher do Elo');
        const next = { ...item, status: 'pending', activatedAt: now, voucherMessageId: messageId, beneficiaryUid: uid, debtorUid: partnerUid };
        const message = { id: messageId, senderId: uid, type: 'voucher', text: title, timestamp: now, reactions: {}, readBy: { [uid]: true }, voucher: { invId, itemId: String(item.itemId || ''), title, status: 'pending', beneficiaryUid: uid, debtorUid: partnerUid, activatedAt: now } };
        Object.assign(result, { messageId, message, title });
        return [...migrate(), setWrite(invName(invId), next), createWrite(messageName, message)];
      }
      case 'voucher.claim':
      case 'voucher.review': {
        const id = String(body.messageId || '');
        if (!/^[A-Za-z0-9_-]{1,160}$/.test(id)) throw new EconomyError('Voucher inválido.', 400, 'invalid_voucher');
        const msgPath = `${relPath}/messages/${id}`;
        const msg = await tx.get(msgPath);
        const v = msg?.voucher;
        if (!v) throw new EconomyError('Voucher não encontrado.', 404, 'not_found');
        if (action === 'voucher.claim') {
          // Quem deve marca que cumpriu; quem recebeu confirma depois.
          if (v.debtorUid !== uid || v.status !== 'pending') throw new EconomyError('Esta pendência mudou.', 409, 'voucher_changed');
          return [patchWrite(tx.name(msgPath), [[['voucher', 'status'], 'awaiting_confirmation'], [['voucher', 'claimedCompletedAt'], now]], { exists: true })];
        }
        if (v.beneficiaryUid !== uid || v.status !== 'awaiting_confirmation') throw new EconomyError('Esta confirmação mudou.', 409, 'voucher_changed');
        const accepted = body.accepted === true;
        Object.assign(result, { accepted });
        if (!accepted) return [patchWrite(tx.name(msgPath), [[['voucher', 'status'], 'pending'], [['voucher', 'rejectedAt'], now]], { exists: true })];
        const item = await readInventoryItem(tx, relPath, legacy, String(v.invId || ''));
        return [
          ...migrate(),
          patchWrite(tx.name(msgPath), [[['voucher', 'status'], 'completed'], [['voucher', 'completedAt'], now]], { exists: true }),
          ...(item ? [setWrite(invName(item.id), { ...item, status: 'used', usedAt: now })] : [])
        ];
      }
      // ---------- Duelos no chat (Etapa 5) ----------
      // O estado vive na mensagem (type 'duel'); o servidor valida turno, casa e vencedor.
      // Com aposta, quem perde fica devendo o vale a quem ganhou (fluxo normal de vales).
      case 'duel.create': {
        if (!partnerUid) throw new EconomyError('Seu Elo ainda não tem parceiro.', 409, 'no_partner');
        const game = String(body.game || 'velha');
        if (!DUEL_GAMES[game]) throw new EconomyError('Jogo desconhecido.', 400, 'unknown_game');
        const stake = body.stakeId ? getDuelStake(body.stakeId) : null;
        if (body.stakeId && !stake) throw new EconomyError('Aposta desconhecida.', 400, 'unknown_stake');
        const duel = {
          game, status: 'pending', challenger: uid, opponent: partnerUid,
          marks: { [uid]: 'X', [partnerUid]: 'O' }, board: EMPTY_BOARD, turn: null,
          stake: stake ? { id: stake.id, title: stake.title, emoji: stake.emoji } : null,
          winner: null, line: null, createdAt: now, updatedAt: now
        };
        const message = { id: messageId, senderId: uid, recipientUid: partnerUid, type: 'duel', text: `${DUEL_GAMES[game].emoji} Desafio: ${DUEL_GAMES[game].name}`, timestamp: now, reactions: {}, readBy: { [uid]: true }, duel };
        Object.assign(result, { messageId, message });
        return [createWrite(messageName, message)];
      }
      case 'duel.respond':
      case 'duel.cancel':
      case 'duel.move': {
        const id = String(body.messageId || '');
        if (!/^[A-Za-z0-9_-]{1,160}$/.test(id)) throw new EconomyError('Duelo inválido.', 400, 'invalid_duel');
        const msgPath = `${relPath}/messages/${id}`;
        const msg = await tx.get(msgPath);
        const duel = msg?.type === 'duel' ? msg.duel : null;
        if (!duel) throw new EconomyError('Duelo não encontrado.', 404, 'not_found');
        const setDuel = next => patchWrite(tx.name(msgPath), [[['duel'], { ...next, updatedAt: now }]], { exists: true });
        if (action === 'duel.respond') {
          if (duel.opponent !== uid) throw new EconomyError('Só quem foi desafiado pode responder.', 403, 'forbidden');
          if (duel.status !== 'pending') throw new EconomyError('Este desafio já foi respondido.', 409, 'duel_changed');
          const accepted = body.accept === true;
          Object.assign(result, { accepted });
          return [setDuel({ ...duel, status: accepted ? 'active' : 'declined', turn: accepted ? duel.challenger : null })];
        }
        if (action === 'duel.cancel') {
          if (duel.challenger !== uid) throw new EconomyError('Só quem desafiou pode cancelar.', 403, 'forbidden');
          if (duel.status !== 'pending') throw new EconomyError('O desafio já foi respondido.', 409, 'duel_changed');
          return [setDuel({ ...duel, status: 'cancelled' })];
        }
        let next;
        try { next = applyVelhaMove(duel, uid, body.cell); }
        catch (e) { throw new EconomyError(e.message, 409, e.code || 'invalid_move'); }
        Object.assign(result, { status: next.status, winner: next.winner || null, board: next.board });
        if (next.status !== 'done' || next.winner === 'draw' || !next.stake) return [setDuel(next)];
        // Vitória com aposta: o vale nasce pendente, devido por quem perdeu.
        const winner = next.winner, loser = winner === duel.challenger ? duel.opponent : duel.challenger;
        const invId = `duelinv_${now}_${winner.slice(0, 6)}_${randomId().slice(0, 6)}`;
        const voucherMessageId = randomId();
        const entry = { id: invId, itemId: `duel_${next.stake.id}`, title: next.stake.title, owner: winner, status: 'pending', purchasedAt: now, price: 0, fromDuel: id, activatedAt: now, voucherMessageId, beneficiaryUid: winner, debtorUid: loser };
        const voucherMessage = { id: voucherMessageId, senderId: winner, recipientUid: loser, type: 'voucher', text: next.stake.title, timestamp: now + 1, reactions: {}, readBy: { [winner]: true }, voucher: { invId, itemId: entry.itemId, title: next.stake.title, status: 'pending', beneficiaryUid: winner, debtorUid: loser, activatedAt: now, fromDuel: id } };
        Object.assign(result, { voucherMessageId, inventoryId: invId });
        return [
          ...migrate(),
          setDuel({ ...next, voucherMessageId }),
          createWrite(invName(invId), entry),
          createWrite(tx.name(`${relPath}/messages/${voucherMessageId}`), voucherMessage)
        ];
      }
      case 'inventory.migrate': {
        Object.assign(result, { migrated: legacy.length });
        return migrate();
      }
      default:
        throw new EconomyError('Ação desconhecida.', 400, 'unknown_action');
    }
  });
  return result;
}
