// Elo V37 · Amizades entre Elos no servidor.
// Antes, o app lia o documento INTEIRO do outro casal (respostas, humor, inventário)
// para achar o código e gravava direto nele. Agora:
//   - socialProfiles/{código} é público e mínimo (nome do casal + id interno);
//   - pedidos, aceite, recusa e remoção passam pelo Worker, que escreve nos dois Elos.
// Isso permite fechar as Rules: nenhum cliente precisa tocar no Elo de outro casal.

import { runFirestoreTransaction, patchWrite, DELETE_FIELD, EconomyError as SocialError } from './economy.js';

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

