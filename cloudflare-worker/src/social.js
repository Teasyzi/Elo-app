// Elo V37 · Amizades entre Elos no servidor.
// Antes, o app lia o documento INTEIRO do outro casal (respostas, humor, inventário)
// para achar o código e gravava direto nele. Agora:
//   - socialProfiles/{código} é público e mínimo (nome do casal + id interno);
//   - pedidos, aceite, recusa e remoção passam pelo Worker, que escreve nos dois Elos.
// Isso permite fechar as Rules: nenhum cliente precisa tocar no Elo de outro casal.

import { runFirestoreTransaction, patchWrite, setWrite, createWrite, DELETE_FIELD, EconomyError as SocialError } from './economy.js';
import {
  ACHIEVEMENT_IDS, FEED_KIND_SHARE, SOCIAL_FEED_MAX_PER_CALL, SOCIAL_REACTIONS, SOCIAL_SHARE_KEYS, STREAK_MILESTONES,
  brDateKey, brDateKeyOffset, levelFromXp, liveStreak, monthsTogether, socialShare
} from '../../shared/elo-social.js';

export const SOCIAL_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const normalizeSocialCode = value => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[01IO]/g, '').slice(0, 6);
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => SOCIAL_CODE_ALPHABET[b % SOCIAL_CODE_ALPHABET.length]).join('');
const isId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(v);

export function socialName(rel) {
  const names = Object.values(rel?.users || {}).map(u => String(u?.name || '').trim()).filter(Boolean).slice(0, 2);
  if (names.length >= 2) return `${names[0]} & ${names[1]}`;
  if (names.length === 1) return `Elo de ${names[0]}`;
  return 'Um Elo';
}

function requireMember(rel, uid) {
  if (!rel) throw new SocialError('Elo não encontrado.', 404, 'not_found');
  if (!rel.users?.[uid]) throw new SocialError('Você não faz parte deste Elo.', 403, 'forbidden');
}

// Busca o Elo dono de um código: primeiro o perfil público; depois (Elos antigos que
// ainda não têm perfil público) uma consulta no servidor, que nunca volta ao cliente.
async function resolveCode(env, accessToken, code, root) {
  const { host, docsPrefix } = root;
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
  const prof = await fetch(`${host}/v1/${docsPrefix}/socialProfiles/${code}`, { headers });
  if (prof.ok) {
    const doc = await prof.json();
    const id = doc.fields?.relationshipId?.stringValue;
    if (id) return id;
  }
  const res = await fetch(`${host}/v1/${docsPrefix}:runQuery`, {
    method: 'POST', headers,
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'relationships' }],
      where: { fieldFilter: { field: { fieldPath: 'social.code' }, op: 'EQUAL', value: { stringValue: code } } },
      limit: 1
    } })
  });
  if (!res.ok) throw new Error(`runQuery ${res.status}`);
  const rows = await res.json();
  const name = rows.find(r => r.document)?.document?.name || '';
  return name ? name.split('/').pop() : '';
}

const profileDoc = (relationshipId, rel, code, now) => ({ relationshipId, code, displayName: socialName(rel), updatedAt: now });

// ---------- Cartão do Elo (socialCards/{id}) ----------
// O Elo de cada casal é privado. O cartão é a parte que os Elos amigos podem ver, montada aqui
// a partir do próprio Elo (ninguém consegue inventar nível ou chama) e respeitando a privacidade
// escolhida pelo casal (social.share). As Rules deixam ler só quem é do Elo ou de um Elo amigo.
export function buildSocialCard(coupleId, rel, now = Date.now()) {
  const share = socialShare(rel);
  const people = Object.values(rel.users || {}).slice(0, 2).map(u => {
    const person = { name: String(u?.name || '').trim().slice(0, 40) || 'Alguém', character: u?.character && typeof u.character === 'object' ? u.character : null };
    if (share.level) { const lv = levelFromXp(u?.xp); person.level = lv.level; person.levelTitle = lv.title; }
    return person;
  });
  const card = {
    coupleId,
    code: normalizeSocialCode(rel.social?.code),
    displayName: socialName(rel),
    people,
    share,
    friendsCount: Object.keys(rel.social?.friends || {}).length,
    eloSince: Number(rel.createdAt || 0) || 0,
    updatedAt: now
  };
  if (share.streak) card.streak = liveStreak(rel.streak, now);
  if (share.achievements) card.achievements = ACHIEVEMENT_IDS.filter(id => rel.achievements?.[id]);
  if (share.dates && /^\d{4}-\d{2}-\d{2}$/.test(String(rel.relationshipStartDate || ''))) card.togetherSince = rel.relationshipStartDate;
  return card;
}

// ---------- Mural (socialCards/{id}/posts/{postId}) ----------
// Só acontecimentos conferidos no Elo, sem texto livre. O id é determinístico: o mesmo
// acontecimento nunca aparece duas vezes, mesmo que os dois aparelhos avisem.
function anniversaryKey(startKey, months) {
  const [y, m, d] = startKey.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}
export function validateFeedItem(rel, item, now = Date.now()) {
  const kind = String(item?.kind || '');
  const share = socialShare(rel);
  if (!FEED_KIND_SHARE[kind]) return null;
  if (!share[FEED_KIND_SHARE[kind]]) return null;
  const today = brDateKey(now);
  if (kind === 'level') {
    const entry = Object.entries(rel.users || {}).find(([uid]) => uid === item.uid);
    const value = Number(item.value);
    if (!entry || !Number.isInteger(value) || value < 2) return null;
    if (levelFromXp(entry[1]?.xp).level < value) return null;
    return { id: `level_${value}_${String(item.uid).replace(/[^A-Za-z0-9]/g, '').slice(0, 12)}`, kind, value, person: String(entry[1]?.name || '').slice(0, 40), title: levelFromXp(entry[1]?.xp).level === value ? levelFromXp(entry[1]?.xp).title : '' };
  }
  if (kind === 'streak') {
    const value = Number(item.value);
    const streak = liveStreak(rel.streak, now);
    // Só o marco alcançado há até 2 dias (não dá para "postar" um marco antigo).
    if (!STREAK_MILESTONES.includes(value) || streak.current < value || streak.current > value + 2) return null;
    const reachedOn = brDateKeyOffset(streak.lastCompletedDate, -(streak.current - value));
    return { id: `streak_${value}_${reachedOn.replace(/-/g, '')}`, kind, value };
  }
  if (kind === 'achievement') {
    const value = String(item.value || '');
    const at = Number(rel.achievements?.[value] || 0);
    if (!ACHIEVEMENT_IDS.includes(value) || !at || now - at > 14 * 24 * 60 * 60 * 1000) return null;
    return { id: `ach_${value}`, kind, value };
  }
  if (kind === 'anniversary') {
    const value = Number(item.value);
    const start = String(rel.relationshipStartDate || '');
    if (!Number.isInteger(value) || value < 1 || monthsTogether(start, now) !== value) return null;
    const on = anniversaryKey(start, value);
    if (on > today || on < brDateKeyOffset(today, -3)) return null;
    return { id: `anniv_${value}`, kind, value };
  }
  return null;
}

export async function handleSocialAction(env, accessToken, uid, body, root) {
  const action = String(body?.action || '');
  const coupleId = String(body?.coupleId || '');
  if (!isId(coupleId)) throw new SocialError('Elo inválido.', 400, 'invalid_couple');
  const now = Date.now();
  const myPath = `relationships/${coupleId}`;
  const result = { ok: true, action };

  if (action === 'social.ensureProfile') {
    // Gera (ou confirma) o código do Elo e publica o perfil público mínimo.
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = randomCode();
      let done = false;
      await runFirestoreTransaction(env, accessToken, async tx => {
        const rel = await tx.get(myPath);
        requireMember(rel, uid);
        if (Object.keys(rel.users || {}).length < 2) { Object.assign(result, { pending: true }); done = true; return []; }
        const existing = normalizeSocialCode(rel.social?.code);
        const code = existing.length === 6 ? existing : candidate;
        const profilePath = `socialProfiles/${code}`;
        const profile = await tx.get(profilePath);
        if (profile && profile.relationshipId !== coupleId) {
          if (existing.length === 6) throw new SocialError('Conflito no código social deste Elo.', 409, 'code_conflict');
          return []; // código sorteado já em uso: tenta outro
        }
        done = true;
        const name = socialName(rel);
        Object.assign(result, { code, displayName: name });
        const writes = [patchWrite(tx.name(profilePath), Object.entries(profileDoc(coupleId, rel, code, now)).map(([k, v]) => [[k], v]))];
        const sets = [[['social', 'displayName'], name]];
        if (existing.length !== 6) {
          sets.push([['social', 'code'], code], [['social', 'createdAt'], now], [['social', 'enabled'], true]);
          if (!rel.social?.friends) sets.push([['social', 'friends'], {}]);
          if (!rel.social?.friendRequestsIncoming) sets.push([['social', 'friendRequestsIncoming'], {}]);
          if (!rel.social?.friendRequestsOutgoing) sets.push([['social', 'friendRequestsOutgoing'], {}]);
        }
        writes.push(patchWrite(tx.name(myPath), sets, { exists: true }));
        return writes;
      });
      if (done) return result;
    }
    throw new SocialError('Não foi possível gerar o código agora.', 503, 'code_exhausted');
  }

  if (action === 'social.request') {
    const code = normalizeSocialCode(body.code);
    if (code.length !== 6) throw new SocialError('Digite os 6 caracteres do código de amizade.', 400, 'invalid_code');
    const targetId = await resolveCode(env, accessToken, code, root);
    if (!targetId) throw new SocialError('Não encontramos nenhum Elo com esse código.', 404, 'code_not_found');
    if (targetId === coupleId) throw new SocialError('Esse é o seu próprio Elo.', 400, 'self');
    await runFirestoreTransaction(env, accessToken, async tx => {
      const [mine, target] = [await tx.get(myPath), await tx.get(`relationships/${targetId}`)];
      requireMember(mine, uid);
      if (!target) throw new SocialError('Não encontramos nenhum Elo com esse código.', 404, 'code_not_found');
      if (Object.keys(target.users || {}).length < 2) throw new SocialError('Esse Elo ainda não está completo.', 409, 'target_incomplete');
      if (mine.social?.friends?.[targetId] || target.social?.friends?.[coupleId]) throw new SocialError('Vocês já são Elos amigos ❤️', 409, 'already_friends');
      const myCode = normalizeSocialCode(mine.social?.code);
      // Se o outro Elo já tinha pedido para nós, o pedido vira amizade direto.
      if (mine.social?.friendRequestsIncoming?.[targetId]) {
        Object.assign(result, { becameFriends: true, displayName: socialName(target) });
        return [
          patchWrite(tx.name(myPath), [[['social', 'friends', targetId], { code, displayName: socialName(target), friendsSince: now }], [['social', 'friendRequestsIncoming', targetId], DELETE_FIELD]], { exists: true }),
          patchWrite(tx.name(`relationships/${targetId}`), [[['social', 'friends', coupleId], { code: myCode, displayName: socialName(mine), friendsSince: now }], [['social', 'friendRequestsOutgoing', coupleId], DELETE_FIELD]], { exists: true })
        ];
      }
      Object.assign(result, { displayName: socialName(target) });
      return [
        patchWrite(tx.name(`relationships/${targetId}`), [[['social', 'friendRequestsIncoming', coupleId], { code: myCode, displayName: socialName(mine), sentAt: now }]], { exists: true }),
        patchWrite(tx.name(myPath), [[['social', 'friendRequestsOutgoing', targetId], { code, displayName: socialName(target), sentAt: now }]], { exists: true })
      ];
    });
    return result;
  }

  if (action === 'social.refreshCard' || action === 'social.setShare') {
    await runFirestoreTransaction(env, accessToken, async tx => {
      const rel = await tx.get(myPath);
      requireMember(rel, uid);
      if (Object.keys(rel.users || {}).length < 2 || normalizeSocialCode(rel.social?.code).length !== 6) {
        Object.assign(result, { pending: true });
        return [];
      }
      const writes = [];
      let source = rel;
      if (action === 'social.setShare') {
        const share = { ...socialShare(rel) };
        for (const key of SOCIAL_SHARE_KEYS) if (typeof body.share?.[key] === 'boolean') share[key] = body.share[key];
        source = { ...rel, social: { ...rel.social, share } };
        writes.push(patchWrite(tx.name(myPath), [[['social', 'share'], share]], { exists: true }));
      }
      const card = buildSocialCard(coupleId, source, now);
      Object.assign(result, { card });
      writes.push(setWrite(tx.name(`socialCards/${coupleId}`), card));
      return writes;
    });
    return result;
  }

  if (action === 'social.post') {
    const items = Array.isArray(body.items) ? body.items.slice(0, SOCIAL_FEED_MAX_PER_CALL) : [];
    result.posted = [];
    await runFirestoreTransaction(env, accessToken, async tx => {
      result.posted = [];
      const rel = await tx.get(myPath);
      requireMember(rel, uid);
      if (normalizeSocialCode(rel.social?.code).length !== 6) return [];
      const writes = [];
      const seen = new Set();
      for (const item of items) {
        const post = validateFeedItem(rel, item, now);
        if (!post || seen.has(post.id)) continue;
        seen.add(post.id);
        if (await tx.get(`socialCards/${coupleId}/posts/${post.id}`)) continue; // já publicado
        const { id, ...data } = post;
        writes.push(createWrite(tx.name(`socialCards/${coupleId}/posts/${id}`), { ...data, coupleId, displayName: socialName(rel), createdAt: now, reactions: {} }));
        result.posted.push(id);
      }
      return writes;
    });
    return result;
  }

  if (action === 'social.react') {
    const ownerId = String(body.ownerCoupleId || '');
    const postId = String(body.postId || '');
    const emoji = String(body.emoji || '');
    if (!isId(ownerId) || !isId(postId)) throw new SocialError('Publicação inválida.', 400, 'invalid_post');
    if (emoji && !SOCIAL_REACTIONS.includes(emoji)) throw new SocialError('Reação inválida.', 400, 'invalid_reaction');
    await runFirestoreTransaction(env, accessToken, async tx => {
      const rel = await tx.get(myPath);
      requireMember(rel, uid);
      if (ownerId !== coupleId && !rel.social?.friends?.[ownerId]) throw new SocialError('Vocês não são Elos amigos.', 403, 'not_friends');
      const postPath = `socialCards/${ownerId}/posts/${postId}`;
      if (!(await tx.get(postPath))) throw new SocialError('Essa publicação não existe mais.', 404, 'post_not_found');
      Object.assign(result, { emoji });
      return [patchWrite(tx.name(postPath), [[['reactions', coupleId], emoji ? { emoji, name: socialName(rel), at: now } : DELETE_FIELD]], { exists: true })];
    });
    return result;
  }

  const otherId = String(body.otherCoupleId || '');
  if (!isId(otherId) || otherId === coupleId) throw new SocialError('Elo amigo inválido.', 400, 'invalid_other');
  const otherPath = `relationships/${otherId}`;

  await runFirestoreTransaction(env, accessToken, async tx => {
    const [mine, other] = [await tx.get(myPath), await tx.get(otherPath)];
    requireMember(mine, uid);
    switch (action) {
      case 'social.accept': {
        if (!mine.social?.friendRequestsIncoming?.[otherId]) throw new SocialError('Este pedido não existe mais.', 404, 'request_not_found');
        if (!other) throw new SocialError('Esse Elo não existe mais.', 404, 'not_found');
        Object.assign(result, { displayName: socialName(other) });
        return [
          patchWrite(tx.name(myPath), [[['social', 'friends', otherId], { code: normalizeSocialCode(other.social?.code), displayName: socialName(other), friendsSince: now }], [['social', 'friendRequestsIncoming', otherId], DELETE_FIELD]], { exists: true }),
          patchWrite(tx.name(otherPath), [[['social', 'friends', coupleId], { code: normalizeSocialCode(mine.social?.code), displayName: socialName(mine), friendsSince: now }], [['social', 'friendRequestsOutgoing', coupleId], DELETE_FIELD]], { exists: true })
        ];
      }
      case 'social.decline': {
        const writes = [patchWrite(tx.name(myPath), [[['social', 'friendRequestsIncoming', otherId], DELETE_FIELD]], { exists: true })];
        if (other) writes.push(patchWrite(tx.name(otherPath), [[['social', 'friendRequestsOutgoing', coupleId], DELETE_FIELD]], { exists: true }));
        return writes;
      }
      case 'social.cancel': {
        const writes = [patchWrite(tx.name(myPath), [[['social', 'friendRequestsOutgoing', otherId], DELETE_FIELD]], { exists: true })];
        if (other) writes.push(patchWrite(tx.name(otherPath), [[['social', 'friendRequestsIncoming', coupleId], DELETE_FIELD]], { exists: true }));
        return writes;
      }
      case 'social.remove': {
        const writes = [patchWrite(tx.name(myPath), [[['social', 'friends', otherId], DELETE_FIELD]], { exists: true })];
        if (other) writes.push(patchWrite(tx.name(otherPath), [[['social', 'friends', coupleId], DELETE_FIELD]], { exists: true }));
        return writes;
      }
      default:
        throw new SocialError('Ação desconhecida.', 400, 'unknown_action');
    }
  });
  return result;
}

