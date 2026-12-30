// Elo V37 · Ciclo de vida do Elo no servidor: criar, entrar, trocar, encerrar e migrar.
// Com as Rules fechadas, nenhum cliente cria/apaga relacionamentos nem mexe no Elo de
// outra pessoa: estas operações passam pelo Worker (conta de serviço), que valida tudo.

import {
  runFirestoreTransaction, patchWrite, createWrite, DELETE_FIELD, fromDoc, firestoreRoot,
  EconomyError as EloError, toFields
} from './economy.js';

// S2 · Elos novos: ID aleatório (não dá para listar nem adivinhar) e convite de 6 caracteres,
// sem letras/números ambíguos (I, O, 0, 1), válido por 7 dias. Elos antigos de 4 dígitos
// continuam entrando pelo código de sempre (o ID do Elo é o próprio código).
const isLegacyCode = v => /^\d{4}$/.test(String(v || ''));
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const isInviteCode = v => /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(String(v || ''));
const isCode = v => isLegacyCode(v) || isInviteCode(v);
// Sem cortar: um ID de Elo colado no campo (20 caracteres) não vira um "código" de 6.
const normalizeCode = v => String(v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const randomFrom = (alphabet, size) => Array.from(crypto.getRandomValues(new Uint32Array(size)), n => alphabet[n % alphabet.length]).join('');
const newRelationshipId = () => randomFrom('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 20);
const cleanName = (value, fallback) => String(value ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || fallback;

// Personagem DiceBear: só strings/números curtos, no máximo 30 chaves. As escolhas da pessoa
// ficam em `options`: sem elas, entrar em outro Elo trocava o personagem por um sorteado.
function cleanFields(value) {
  const out = {};
  for (const [k, v] of Object.entries(value).slice(0, 30)) {
    if (!/^[A-Za-z0-9_]{1,40}$/.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 60);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}
const isPlainObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
function cleanCharacter(value) {
  const fallback = { skin: 'fcd34d', face: 'round', eyes: 'normal', mouth: 'smile', hair: 'spiky', hairColor: '0f172a', shirt: 'tshirt', shirtColor: '3b82f6', facialHairVariant: 'none', facialHairProbability: '0', pants: 'jeans', pantsColor: '1e293b', accessory: 'none' };
  if (!isPlainObject(value)) return fallback;
  const out = cleanFields(value);
  if (isPlainObject(value.options)) out.options = cleanFields(value.options);
  return Object.keys(out).length ? out : fallback;
}

const newUserState = (claims, body, now, carry = {}) => ({
  name: cleanName(body?.name, cleanName(claims?.name, 'Eu')),
  photoUrl: /^https:\/\//.test(String(carry.photoUrl || '')) || String(carry.photoUrl || '').startsWith('data:image/') ? String(carry.photoUrl).slice(0, 200000) : (/^https:\/\//.test(String(claims?.picture || '')) ? String(claims.picture) : ''),
  character: cleanCharacter(carry.character || body?.character),
  checkedInToday: false,
  lastCheckInDate: '',
  typing: false,
  lastSeen: now,
  coins: Number.isFinite(Number(carry.coins)) ? Math.max(0, Math.trunc(Number(carry.coins))) : 50,
  xp: Number.isFinite(Number(carry.xp)) ? Math.max(0, Math.trunc(Number(carry.xp))) : 0
});

const profileSets = (uid, claims, coupleId, name, now) => [
  [['uid'], uid], [['coupleId'], coupleId], [['name'], name], [['updatedAt'], now],
  [['displayName'], String(claims?.name || '')], [['email'], String(claims?.email || '')],
  [['photoUrl'], /^https:\/\//.test(String(claims?.picture || '')) ? String(claims.picture) : '']
];

// ---------- exclusão em lote (fora de transação) ----------
async function listNames(root, accessToken, parentPath, collectionId) {
  const names = [];
  let pageToken = '';
  do {
    const qs = `pageSize=300&mask.fieldPaths=eloNoField${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(`${root.host}/v1/${root.docsPrefix}/${parentPath}/${collectionId}?${qs}`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw new Error(`list ${collectionId}: ${res.status}`);
    const page = await res.json();
    for (const d of page.documents || []) names.push(d.name);
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return names;
}
async function commitBatches(root, accessToken, writes) {
  for (let i = 0; i < writes.length; i += 400) {
    const res = await fetch(`${root.host}/v1/${root.docsPrefix}:commit`, {
      method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: writes.slice(i, i + 400) })
    });
    if (!res.ok) throw new Error(`commit em lote: ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
}
async function getDocument(root, accessToken, path) {
  const res = await fetch(`${root.host}/v1/${root.docsPrefix}/${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`get ${path}: ${res.status}`);
  return fromDoc(await res.json());
}

async function reserveInviteCode(tx) {
  for (let i = 0; i < 10; i++) {
    const code = randomFrom(INVITE_ALPHABET, 6);
    if (!await tx.get(`eloInvites/${code}`)) return code;
  }
  throw new EloError('Não foi possível gerar um código único agora. Tente de novo.', 503, 'code_exhausted');
}
// Convites de um Elo: o antigo (ID = código de 4 dígitos) e/ou o de 6 caracteres guardado no Elo.
const inviteIdsOf = (relationshipId, rel) => [...new Set([relationshipId, rel?.inviteCode].filter(Boolean).map(String))];

export async function handleEloAction(env, accessToken, uid, claims, body, { bucket } = {}) {
  const action = String(body?.action || '');
  const root = firestoreRoot(env);
  const now = Date.now();
  const result = { ok: true, action };
  const profilePath = `userProfiles/${uid}`;

  switch (action) {
    case 'elo.create': {
      await runFirestoreTransaction(env, accessToken, async tx => {
        const profile = await tx.get(profilePath);
        const current = String(profile?.coupleId || '');
        if (current) {
          const rel = await tx.get(`relationships/${current}`);
          if (rel?.users?.[uid]) throw new EloError('Sua conta já está em um Elo. Saia dele antes de criar outro.', 409, 'already_linked');
        }
        const code = newRelationshipId();
        const inviteCode = await reserveInviteCode(tx);
        const inviteExpiresAt = now + INVITE_TTL_MS;
        const user = newUserState(claims, body, now);
        Object.assign(result, { coupleId: code, inviteCode, inviteExpiresAt });
        return [
          createWrite(tx.name(`relationships/${code}`), {
            createdAt: now, schemaVersion: 4, users: { [uid]: user }, inviteCode, inviteExpiresAt,
            streak: { current: 0, longest: 0, lastCompletedDate: '', status: 'waiting_partner', today: {} },
            stats: { synergy: 50, streak: 0, lives: 0, lastStreakDate: '', checkedInToday: false, streakVersion: 2 },
            inventoryVersion: 2, quests: {}
          }),
          createWrite(tx.name(`eloInvites/${inviteCode}`), { relationshipId: code, createdBy: uid, status: 'open', createdAt: now, expiresAt: inviteExpiresAt }),
          patchWrite(tx.name(profilePath), profileSets(uid, claims, code, user.name, now))
        ];
      });
      return result;
    }

    case 'elo.join':
    case 'elo.switch': {
      const inviteId = normalizeCode(body?.code);
      if (!isCode(inviteId)) throw new EloError('Digite o código do convite (6 letras e números, ou os 4 dígitos de um Elo antigo).', 400, 'invalid_code');
      await runFirestoreTransaction(env, accessToken, async tx => {
        const invite = await tx.get(`eloInvites/${inviteId}`);
        // Elo antigo: o ID é o próprio código. Elo novo: o convite aponta para o ID aleatório.
        const code = isLegacyCode(inviteId) ? inviteId : String(invite?.relationshipId || '');
        if (!code) throw new EloError('Não encontramos um Elo com esse código. Confira o código do convite.', 404, 'not_found');
        const [profile, target] = [await tx.get(profilePath), await tx.get(`relationships/${code}`)];
        if (!target) throw new EloError('Não encontramos um Elo com esse código. Confira o código do convite.', 404, 'not_found');
        const targetIds = Object.keys(target.users || {});
        if (target.users?.[uid]) {
          Object.assign(result, { coupleId: code, alreadyMember: true });
          return [patchWrite(tx.name(profilePath), [[['coupleId'], code], [['updatedAt'], now]])];
        }
        if (targetIds.length >= 2) throw new EloError('Este Elo já está completo.', 409, 'full');
        if (!invite || invite.status !== 'open' || String(invite.relationshipId || code) !== code) {
          throw new EloError('Este convite já foi utilizado ou encerrado.', 409, 'invite_closed');
        }
        if (Number(invite.expiresAt || 0) && Number(invite.expiresAt) < now) {
          throw new EloError('Este convite expirou. Peça um código novo ao seu amor.', 410, 'invite_expired');
        }

        const currentId = String(profile?.coupleId || '');
        const current = currentId && currentId !== code ? await tx.get(`relationships/${currentId}`) : null;
        const writes = [];
        let carry = {};
        if (current?.users?.[uid]) {
          if (action === 'elo.join') throw new EloError('Sua conta já está vinculada a outro Elo. Saia ou troque de Elo antes de entrar neste convite.', 409, 'already_linked');
          // Troca: só quando o Elo atual ainda não tem parceiro. Leva saldo, XP e personagem.
          if (Object.keys(current.users).some(id => id !== uid)) throw new EloError('Seu Elo atual já possui um parceiro e não pode ser trocado automaticamente.', 409, 'current_has_partner');
          carry = current.users[uid] || {};
          writes.push({ delete: tx.name(`relationships/${currentId}`) });
          for (const id of inviteIdsOf(currentId, current)) if (await tx.get(`eloInvites/${id}`)) writes.push({ delete: tx.name(`eloInvites/${id}`) });
          Object.assign(result, { previousCoupleId: currentId });
        }
        const user = newUserState(claims, body, now, carry);
        writes.push(
          patchWrite(tx.name(`relationships/${code}`), [[['users', uid], user], [['streak', 'status'], 'waiting']], { exists: true }),
          patchWrite(tx.name(`eloInvites/${inviteId}`), [[['status'], 'closed'], [['joinedBy'], uid], [['joinedAt'], now]], { exists: true }),
          patchWrite(tx.name(profilePath), profileSets(uid, claims, code, user.name, now))
        );
        Object.assign(result, { coupleId: code });
        return writes;
      });
      // Subcoleções do Elo antigo (vazio, sem parceiro) são limpas fora da transação.
      if (result.previousCoupleId) await purgeRelationshipData(root, accessToken, result.previousCoupleId, bucket).catch(e => console.warn('limpeza do Elo antigo', e));
      return result;
    }

    case 'elo.leave': {
      const coupleId = String(body?.coupleId || '');
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(coupleId)) throw new EloError('Elo inválido.', 400, 'invalid_couple');
      const rel = await getDocument(root, accessToken, `relationships/${coupleId}`);
      if (!rel) throw new EloError('Este Elo já não existe.', 404, 'not_found');
      if (!rel.users?.[uid]) throw new EloError('Sua conta não pertence a este Elo.', 403, 'forbidden');
      const friends = Object.keys(rel.social?.friends || {});
      const pending = [...Object.keys(rel.social?.friendRequestsIncoming || {}), ...Object.keys(rel.social?.friendRequestsOutgoing || {})];
      await purgeRelationshipData(root, accessToken, coupleId, bucket);
      const writes = [{ delete: `${root.docsPrefix}/relationships/${coupleId}` }, ...inviteIdsOf(coupleId, rel).map(id => ({ delete: `${root.docsPrefix}/eloInvites/${id}` }))];
      const code = String(rel.social?.code || '');
      if (/^[A-Z0-9]{6}$/.test(code)) writes.push({ delete: `${root.docsPrefix}/socialProfiles/${code}` });
      for (const other of new Set([...friends, ...pending])) {
        if (!/^[A-Za-z0-9_-]{1,160}$/.test(other)) continue;
        if (!(await getDocument(root, accessToken, `relationships/${other}`))) continue;
        writes.push(patchWrite(`${root.docsPrefix}/relationships/${other}`, [
          [['social', 'friends', coupleId], DELETE_FIELD],
          [['social', 'friendRequestsIncoming', coupleId], DELETE_FIELD],
          [['social', 'friendRequestsOutgoing', coupleId], DELETE_FIELD]
        ], { exists: true }));
      }
      for (const memberUid of Object.keys(rel.users)) {
        const memberProfile = await getDocument(root, accessToken, `userProfiles/${memberUid}`);
        if (String(memberProfile?.coupleId || '') === coupleId) {
          writes.push(patchWrite(`${root.docsPrefix}/userProfiles/${memberUid}`, [[['coupleId'], null], [['updatedAt'], now]]));
        }
      }
      await commitBatches(root, accessToken, writes);
      Object.assign(result, { deleted: coupleId });
      return result;
    }

    case 'elo.migrateLegacy': {
      // Migrações de Elos muito antigos (antes do schema 4), agora feitas pelo servidor.
      const coupleId = String(body?.coupleId || '');
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(coupleId)) throw new EloError('Elo inválido.', 400, 'invalid_couple');
      const relPath = `relationships/${coupleId}`;
      let legacyMessages = [];
      await runFirestoreTransaction(env, accessToken, async tx => {
        const rel = await tx.get(relPath);
        if (!rel) throw new EloError('Elo não encontrado.', 404, 'not_found');
        if (!rel.users?.[uid]) throw new EloError('Sua conta não pertence a este Elo.', 403, 'forbidden');
        if (Number(rel.schemaVersion || 0) >= 4) { Object.assign(result, { alreadyModern: true }); return []; }
        const sets = [];
        const legacyShared = Number(rel.stats?.coins || 0);
        for (const [id, user] of Object.entries(rel.users)) {
          if (typeof user?.coins !== 'number') sets.push([['users', id, 'coins'], legacyShared + Number(user?.missionCoins || 0)]);
          else if (Number(user?.missionCoins || 0) > 0) sets.push([['users', id, 'coins'], Number(user.coins || 0) + Number(user.missionCoins || 0)]);
          if (typeof user?.xp !== 'number') sets.push([['users', id, 'xp'], 0]);
          if (user && 'missionCoins' in user) sets.push([['users', id, 'missionCoins'], DELETE_FIELD]);
          if (typeof user?.checkedInToday !== 'boolean') sets.push([['users', id, 'checkedInToday'], false]);
          if (typeof user?.lastCheckInDate !== 'string') sets.push([['users', id, 'lastCheckInDate'], '']);
        }
        if (rel.stats && 'coins' in rel.stats) sets.push([['stats', 'coins'], DELETE_FIELD]);
        if ('logs' in rel) sets.push([['logs'], DELETE_FIELD]);
        if (!rel.streak) sets.push([['streak'], { current: 0, longest: 0, lastCompletedDate: '', status: 'waiting_partner', today: {} }]);
        if (!rel.messagesMigrated && Array.isArray(rel.messages) && rel.messages.length) legacyMessages = rel.messages;
        sets.push([['messagesMigrated'], true], [['schemaVersion'], 4]);
        Object.assign(result, { migrated: sets.length });
        return [patchWrite(tx.name(relPath), sets, { exists: true })];
      });
      if (legacyMessages.length) {
        const writes = legacyMessages.filter(m => m && typeof m === 'object').map((m, i) => {
          const id = /^[A-Za-z0-9_-]{1,160}$/.test(String(m.id || '')) ? String(m.id) : `legacy_${Number(m.timestamp || 0)}_${i}`;
          return { update: { name: `${root.docsPrefix}/${relPath}/messages/${id}`, fields: toFields({ ...m, id }) } };
        });
        await commitBatches(root, accessToken, writes);
        Object.assign(result, { legacyMessages: writes.length });
      }
      return result;
    }

    case 'elo.renewInvite': {
      // S2 · Novo código de convite (o anterior expirou ou vazou). Só enquanto o Elo não tem par.
      const coupleId = String(body?.coupleId || '');
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(coupleId)) throw new EloError('Elo inválido.', 400, 'invalid_couple');
      const relPath = `relationships/${coupleId}`;
      await runFirestoreTransaction(env, accessToken, async tx => {
        const rel = await tx.get(relPath);
        if (!rel) throw new EloError('Elo não encontrado.', 404, 'not_found');
        if (!rel.users?.[uid]) throw new EloError('Sua conta não pertence a este Elo.', 403, 'forbidden');
        if (Object.keys(rel.users).length >= 2) throw new EloError('Este Elo já está completo.', 409, 'full');
        if (isLegacyCode(coupleId)) throw new EloError('Este Elo usa o código de 4 dígitos, que não expira.', 409, 'legacy_code');
        const inviteCode = await reserveInviteCode(tx);
        const inviteExpiresAt = now + INVITE_TTL_MS;
        const writes = [];
        if (rel.inviteCode && await tx.get(`eloInvites/${rel.inviteCode}`)) writes.push({ delete: tx.name(`eloInvites/${rel.inviteCode}`) });
        writes.push(
          createWrite(tx.name(`eloInvites/${inviteCode}`), { relationshipId: coupleId, createdBy: uid, status: 'open', createdAt: now, expiresAt: inviteExpiresAt }),
          patchWrite(tx.name(relPath), [[['inviteCode'], inviteCode], [['inviteExpiresAt'], inviteExpiresAt]], { exists: true })
        );
        Object.assign(result, { coupleId, inviteCode, inviteExpiresAt });
        return writes;
      });
      return result;
    }

    case 'moments.migrate': {
      // P2 · Momentos antigos guardam a foto em base64 dentro do Firestore (o listener baixava
      // todas). Aqui, 5 por chamada, a foto vai para o R2 (mesma chave da mídia do chat) e o
      // documento passa a ter só mediaKey. O app chama ao abrir a galeria, enquanto houver.
      const coupleId = String(body?.coupleId || '');
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(coupleId)) throw new EloError('Elo inválido.', 400, 'invalid_couple');
      if (!bucket?.put) throw new EloError('R2 não configurado no Worker.', 503, 'r2_unavailable');
      const relPath = `relationships/${coupleId}`;
      const rel = await getDocument(root, accessToken, relPath);
      if (!rel) throw new EloError('Elo não encontrado.', 404, 'not_found');
      if (!rel.users?.[uid]) throw new EloError('Sua conta não pertence a este Elo.', 403, 'forbidden');
      const BATCH = 5;
      const res = await fetch(`${root.host}/v1/${root.docsPrefix}/${relPath}:runQuery`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'moments' }],
          where: { compositeFilter: { op: 'AND', filters: [
            { fieldFilter: { field: { fieldPath: 'url' }, op: 'GREATER_THAN_OR_EQUAL', value: { stringValue: 'data:image/' } } },
            { fieldFilter: { field: { fieldPath: 'url' }, op: 'LESS_THAN', value: { stringValue: 'data:image0' } } }
          ] } },
          limit: BATCH
        } })
      });
      if (!res.ok) throw new Error(`moments.migrate query: ${res.status} ${(await res.text()).slice(0, 200)}`);
      const docs = (await res.json()).filter(r => r.document).map(r => r.document);
      const writes = [];
      for (const d of docs) {
        const m = fromDoc(d);
        const id = d.name.split('/').pop();
        const match = /^data:(image\/[A-Za-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(m.url || ''));
        if (!match) continue;
        const bin = atob(match[2].replace(/\s+/g, ''));
        const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
        const owner = /^[A-Za-z0-9_-]{1,160}$/.test(String(m.senderId || '')) ? String(m.senderId) : uid;
        const ext = match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg';
        const key = `relationships/${coupleId}/media/image/${owner}/moment_${id}.${ext}`;
        await bucket.put(key, bytes, {
          httpMetadata: { contentType: match[1] },
          customMetadata: { coupleId, ownerUid: owner, kind: 'image', fileName: `momento.${ext}` }
        });
        writes.push(patchWrite(d.name, [[['url'], ''], [['mediaKey'], key], [['bytes'], bytes.length], [['migratedAt'], now]], { exists: true }));
      }
      if (writes.length) await commitBatches(root, accessToken, writes);
      Object.assign(result, { migrated: writes.length, more: docs.length === BATCH });
      return result;
    }

    default:
      throw new EloError('Ação desconhecida.', 400, 'unknown_action');
  }
}

// Apaga as subcoleções do Elo, o texto das cápsulas, o cartão e o mural dos amigos e a mídia no R2.
async function purgeRelationshipData(root, accessToken, coupleId, bucket) {
  const parent = `relationships/${coupleId}`;
  for (const sub of ['messages', 'notifications', 'moments', 'capsules', 'presence', 'inventory', 'recanto']) {
    const names = await listNames(root, accessToken, parent, sub);
    // Apagar a cápsula não apaga o que está dentro dela.
    const inside = sub === 'capsules' ? names.map(name => `${name}/sealed/content`) : [];
    await commitBatches(root, accessToken, [...inside, ...names].map(name => ({ delete: name })));
  }
  const posts = await listNames(root, accessToken, `socialCards/${coupleId}`, 'posts');
  await commitBatches(root, accessToken, [...posts, `${root.docsPrefix}/socialCards/${coupleId}`].map(name => ({ delete: name })));
  if (bucket?.list) {
    let cursor;
    do {
      const page = await bucket.list({ prefix: `relationships/${coupleId}/`, cursor, limit: 500 });
      const keys = page.objects.map(o => o.key);
      if (keys.length) await bucket.delete(keys);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  }
}
