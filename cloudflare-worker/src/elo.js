// Elo V37 · Ciclo de vida do Elo no servidor: criar, entrar, trocar, encerrar e migrar.
// Com as Rules fechadas, nenhum cliente cria/apaga relacionamentos nem mexe no Elo de
// outra pessoa: estas operações passam pelo Worker (conta de serviço), que valida tudo.

import {
  runFirestoreTransaction, patchWrite, createWrite, DELETE_FIELD, fromDoc, firestoreRoot,
  EconomyError as EloError, toFields
} from './economy.js';

const isCode = v => /^\d{4}$/.test(String(v || ''));
const cleanName = (value, fallback) => String(value ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || fallback;

// Personagem DiceBear: só strings/números curtos, no máximo 30 chaves.
function cleanCharacter(value) {
  const fallback = { skin: 'fcd34d', face: 'round', eyes: 'normal', mouth: 'smile', hair: 'spiky', hairColor: '0f172a', shirt: 'tshirt', shirtColor: '3b82f6', facialHairVariant: 'none', facialHairProbability: '0', pants: 'jeans', pantsColor: '1e293b', accessory: 'none' };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;
  const out = {};
  for (const [k, v] of Object.entries(value).slice(0, 30)) {
    if (!/^[A-Za-z0-9_]{1,40}$/.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 60);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
  }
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

async function reserveNewCode(env, accessToken, tx) {
  for (let i = 0; i < 25; i++) {
    const code = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
    const [rel, invite] = [await tx.get(`relationships/${code}`), await tx.get(`eloInvites/${code}`)];
    if (!rel && !invite) return code;
  }
  throw new EloError('Não foi possível gerar um código único agora. Tente de novo.', 503, 'code_exhausted');
}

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
        const code = await reserveNewCode(env, accessToken, tx);
        const user = newUserState(claims, body, now);
        Object.assign(result, { coupleId: code });
        return [
          createWrite(tx.name(`relationships/${code}`), {
            createdAt: now, schemaVersion: 4, users: { [uid]: user },
            streak: { current: 0, longest: 0, lastCompletedDate: '', status: 'waiting_partner', today: {} },
            stats: { synergy: 50, streak: 0, lives: 0, lastStreakDate: '', checkedInToday: false, streakVersion: 2 },
            inventoryVersion: 2, quests: {}
          }),
          createWrite(tx.name(`eloInvites/${code}`), { relationshipId: code, createdBy: uid, status: 'open', createdAt: now }),
          patchWrite(tx.name(profilePath), profileSets(uid, claims, code, user.name, now))
        ];
      });
      return result;
    }

    case 'elo.join':
    case 'elo.switch': {
      const code = String(body?.code || '');
      if (!isCode(code)) throw new EloError('Digite os 4 dígitos do código do Elo.', 400, 'invalid_code');
      await runFirestoreTransaction(env, accessToken, async tx => {
        const [profile, target, invite] = [await tx.get(profilePath), await tx.get(`relationships/${code}`), await tx.get(`eloInvites/${code}`)];
        if (!target) throw new EloError('Não encontramos um Elo com esse código. Confira os 4 dígitos.', 404, 'not_found');
        const targetIds = Object.keys(target.users || {});
        if (target.users?.[uid]) {
          Object.assign(result, { coupleId: code, alreadyMember: true });
          return [patchWrite(tx.name(profilePath), [[['coupleId'], code], [['updatedAt'], now]])];
        }
        if (targetIds.length >= 2) throw new EloError('Este Elo já está completo.', 409, 'full');
        if (!invite || invite.status !== 'open' || String(invite.relationshipId || code) !== code) {
          throw new EloError('Este convite já foi utilizado ou encerrado.', 409, 'invite_closed');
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
          const oldInvite = await tx.get(`eloInvites/${currentId}`);
          if (oldInvite) writes.push({ delete: tx.name(`eloInvites/${currentId}`) });
          Object.assign(result, { previousCoupleId: currentId });
        }
        const user = newUserState(claims, body, now, carry);
        writes.push(
          patchWrite(tx.name(`relationships/${code}`), [[['users', uid], user], [['streak', 'status'], 'waiting']], { exists: true }),
          patchWrite(tx.name(`eloInvites/${code}`), [[['status'], 'closed'], [['joinedBy'], uid], [['joinedAt'], now]], { exists: true }),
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
      const writes = [{ delete: `${root.docsPrefix}/relationships/${coupleId}` }, { delete: `${root.docsPrefix}/eloInvites/${coupleId}` }];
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

    default:
      throw new EloError('Ação desconhecida.', 400, 'unknown_action');
  }
}

// Apaga as subcoleções do Elo e a mídia do chat no R2.
async function purgeRelationshipData(root, accessToken, coupleId, bucket) {
  const parent = `relationships/${coupleId}`;
  for (const sub of ['messages', 'notifications', 'moments', 'capsules', 'presence', 'inventory']) {
    const names = await listNames(root, accessToken, parent, sub);
    await commitBatches(root, accessToken, names.map(name => ({ delete: name })));
  }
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
