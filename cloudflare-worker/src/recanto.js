// Elo V37 · Recanto do Elo no servidor (Fase 2).
// O jogo roda no aparelho e grava a fazenda em userProfiles/{uid}/recanto/state; o que vale
// Elo Coins passa por aqui, numa transação:
//   recanto.exchange: troca moeda da fazenda por Elo Coins (10:1), até 50 Elo Coins por dia
//   (virada à meia-noite de Brasília). Só conta a moeda GANHA no jogo (stats.earned) que ainda
//   não foi trocada, então as moedas iniciais e as de teste não viram Elo Coins.
// O controle do câmbio fica em userProfiles/{uid}/recanto/exchange, que só o Worker grava
// (as Rules deixam o dono ler e gravar só o "state").
//   recanto.visit (bloco D2): o parceiro, visitando, rega com carinho e faz carinho nos animais.
//   Confere que os dois são do mesmo Elo, que os quadrados estão plantados e sem água e que os animais
//   existem e ainda não ganharam carinho hoje, com limite por dia. Não mexe no "state" do dono
//   (o jogo do dono regrava o documento inteiro): guarda o lote em userProfiles/{dono}/recanto/visits,
//   e o jogo do dono aplica. Os contadores do dia ficam em recanto/visitlog.
//   recanto.segredo: um passo do segredo do casal (shared/recanto-segredo.js). O avanço fica em relationships/{casal}/recanto/segredo,
//   ou em userProfiles/{uid}/recanto/segredo para quem está sem par. Devolve o estado novo; o aviso para o par sai por `notify`.
//   recanto.colheita: marca (ou desmarca) o aviso de quando a plantação inteira ficar pronta, pela fazenda guardada.
//   Bloco D3: o mesmo lote leva presentes (até 5 por dia, 10 unidades cada) e bilhetes (até 3 por dia).

import { EconomyError, patchWrite, runFirestoreTransaction, setWrite } from './economy.js';
import {
  RECANTO_DAILY_ELO_COIN_CAP, RECANTO_FARM_COINS_PER_ELO_COIN, recantoExchangeDay, recantoExchangeableCoins
} from '../../shared/recanto.js';
import { RECANTO_VISIT_KEEP, RECANTO_VISIT_LIMITS, canCarePet, canCareWater, cleanVisitBatch, recantoVisitDay } from '../../shared/recanto-visits.js';

import { SecretError, harvestReady, secretId, secretStep } from '../../shared/recanto-segredo.js';

const isId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(v);

// Quem são as pessoas do Elo. Sem Elo, a pessoa joga sozinha.
const usersOf = async (tx, coupleId, uid) => {
  if (!coupleId) return { [uid]: {} };
  if (!isId(coupleId)) throw new EconomyError('Elo inválido.', 400, 'invalid_couple');
  const relationship = await tx.get(`relationships/${coupleId}`);
  if (!relationship) throw new EconomyError('Elo não encontrado.', 404, 'not_found');
  if (!relationship.users?.[uid]) throw new EconomyError('Você não faz parte deste Elo.', 403, 'forbidden');
  return relationship.users;
};
const secretPlace = (uid, coupleId, users) => {
  const { id, path } = secretId({ uid, coupleId, partner: Object.keys(users).find(other => other !== uid) });
  return { id, path: path.join('/') };
};

// notify(sala, aviso) e schedule(sala, uid, hora): avisos do Recanto (notices.js). Um aviso que falha não derruba a ação.
export async function handleRecantoAction(env, accessToken, uid, body, { notify, schedule } = {}) {
  const action = String(body?.action || '');
  const coupleId = String(body?.coupleId || '');
  const now = Date.now();
  const result = { ok: true, action };

  switch (action) {
    case 'recanto.exchange': {
      if (!isId(coupleId)) throw new EconomyError('Entre num Elo para trocar por Elo Coins.', 400, 'invalid_couple');
      const eloCoins = body?.eloCoins;
      if (typeof eloCoins !== 'number' || !Number.isInteger(eloCoins) || eloCoins < 1 || eloCoins > RECANTO_DAILY_ELO_COIN_CAP) {
        throw new EconomyError(`Escolha de 1 a ${RECANTO_DAILY_ELO_COIN_CAP} Elo Coins.`, 400, 'invalid_amount');
      }
      const farmCost = eloCoins * RECANTO_FARM_COINS_PER_ELO_COIN;
      const relPath = `relationships/${coupleId}`;
      const statePath = `userProfiles/${uid}/recanto/state`;
      const ledgerPath = `userProfiles/${uid}/recanto/exchange`;
      const day = recantoExchangeDay(now);

      await runFirestoreTransaction(env, accessToken, async tx => {
        const relationship = await tx.get(relPath);
        if (!relationship) throw new EconomyError('Elo não encontrado.', 404, 'not_found');
        if (!relationship.users?.[uid]) throw new EconomyError('Você não faz parte deste Elo.', 403, 'forbidden');
        const state = await tx.get(statePath);
        if (!state) throw new EconomyError('Sua fazenda ainda não foi salva na sua conta. Abra o Recanto com internet e tente de novo.', 409, 'no_farm');
        const ledger = (await tx.get(ledgerPath)) || {};
        const usedToday = ledger.day === day ? Number(ledger.today || 0) : 0;
        const left = RECANTO_DAILY_ELO_COIN_CAP - usedToday;
        if (eloCoins > left) {
          throw new EconomyError(left > 0 ? `Hoje você ainda pode trocar ${left} Elo Coins.` : 'Você já trocou o máximo de hoje. Volte amanhã!', 409, 'daily_cap');
        }
        if (Number(state.coins || 0) < farmCost) throw new EconomyError('Moedas da fazenda insuficientes.', 409, 'insufficient_farm_coins');
        if (recantoExchangeableCoins(state, ledger.totalFarmCoins) < farmCost) {
          throw new EconomyError('Só dá para trocar moedas ganhas vendendo e entregando pedidos.', 409, 'not_earned');
        }

        const balance = Number(relationship.users[uid].coins || 0) + eloCoins;
        const farmCoins = Number(state.coins) - farmCost;
        const today = usedToday + eloCoins;
        Object.assign(result, { eloCoins, farmCost, balance, farmCoins, today, left: RECANTO_DAILY_ELO_COIN_CAP - today, cap: RECANTO_DAILY_ELO_COIN_CAP, updatedAt: now });
        return [
          patchWrite(tx.name(relPath), [[['users', uid, 'coins'], balance]], { exists: true }),
          patchWrite(tx.name(statePath), [[['coins'], farmCoins], [['updatedAt'], now]], { exists: true }),
          setWrite(tx.name(ledgerPath), {
            day, today,
            totalEloCoins: Number(ledger.totalEloCoins || 0) + eloCoins,
            totalFarmCoins: Number(ledger.totalFarmCoins || 0) + farmCost,
            lastCoupleId: coupleId,
            updatedAt: now
          })
        ];
      });
      return result;
    }
    case 'recanto.visit': {
      const ownerUid = String(body?.ownerUid || '');
      if (!isId(coupleId)) throw new EconomyError('Entre num Elo para visitar.', 400, 'invalid_couple');
      if (!isId(ownerUid) || ownerUid === uid) throw new EconomyError('Fazenda inválida.', 400, 'invalid_owner');
      const batch = cleanVisitBatch(body);
      const relPath = `relationships/${coupleId}`;
      const statePath = `userProfiles/${ownerUid}/recanto/state`;
      const visitsPath = `userProfiles/${ownerUid}/recanto/visits`;
      const logPath = `userProfiles/${ownerUid}/recanto/visitlog`;
      const day = recantoVisitDay(now);

      await runFirestoreTransaction(env, accessToken, async tx => {
        const relationship = await tx.get(relPath);
        if (!relationship) throw new EconomyError('Elo não encontrado.', 404, 'not_found');
        if (!relationship.users?.[uid] || !relationship.users?.[ownerUid]) throw new EconomyError('Vocês não são do mesmo Elo.', 403, 'forbidden');
        const state = await tx.get(statePath);
        if (!state) throw new EconomyError('Essa fazenda ainda não existe.', 404, 'no_farm');
        const log = (await tx.get(logPath)) || {};
        const mine = log.day === day ? (log.by?.[uid] || {}) : {};
        const wateredToday = Array.isArray(mine.w) ? mine.w : [];
        const pettedToday = Array.isArray(mine.p) ? mine.p : [];

        const tiles = state.tiles || {};
        const water = batch.water
          .filter(k => canCareWater(tiles[k]) && !wateredToday.includes(k))
          .slice(0, Math.max(0, RECANTO_VISIT_LIMITS.water - wateredToday.length));
        const animals = Array.isArray(state.animals) ? state.animals : [];
        const pets = batch.pet
          .map(n => animals.find(a => a?.n === n))
          .filter(a => canCarePet(a, day) && !pettedToday.includes(a.n))
          .slice(0, Math.max(0, RECANTO_VISIT_LIMITS.pet - pettedToday.length));

        // Bloco D3: presentes (o Worker não vê o inventário de quem dá, por isso o limite do dia) e bilhetes.
        const giftsToday = Number.isInteger(mine.g) ? mine.g : 0;
        const notesToday = Number.isInteger(mine.m) ? mine.m : 0;
        const gifts = batch.gift.slice(0, Math.max(0, RECANTO_VISIT_LIMITS.gift - giftsToday));
        const notes = batch.note.slice(0, Math.max(0, RECANTO_VISIT_LIMITS.note - notesToday));

        const left = {
          water: RECANTO_VISIT_LIMITS.water - wateredToday.length - water.length,
          pet: RECANTO_VISIT_LIMITS.pet - pettedToday.length - pets.length,
          gift: RECANTO_VISIT_LIMITS.gift - giftsToday - gifts.length,
          note: RECANTO_VISIT_LIMITS.note - notesToday - notes.length
        };
        Object.assign(result, { watered: water, petted: pets.map(a => a.n), gifted: gifts, noted: notes.length, left });
        if (!water.length && !pets.length && !gifts.length && !notes.length) return [];

        const visits = (await tx.get(visitsPath)) || {};
        const seq = (Number.isInteger(visits.seq) ? visits.seq : 0) + 1;
        const name = String(relationship.users[uid]?.name || '').trim().split(/\s+/)[0].slice(0, 20) || 'Seu amor';
        const item = { seq, at: now, from: uid, name, w: water.map(k => ({ k, c: tiles[k].c })), p: pets.map(a => ({ n: a.n, s: a.s })), g: gifts, m: notes };
        const items = [...(Array.isArray(visits.items) ? visits.items : []), item].slice(-RECANTO_VISIT_KEEP);
        result.seq = seq;
        return [
          setWrite(tx.name(visitsPath), { seq, items, updatedAt: now }),
          setWrite(tx.name(logPath), {
            day,
            by: { ...(log.day === day ? log.by || {} : {}), [uid]: { w: [...wateredToday, ...water], p: [...pettedToday, ...pets.map(a => a.n)], g: giftsToday + gifts.length, m: notesToday + notes.length, at: now } },
            updatedAt: now
          })
        ];
      });
      return result;
    }
    case 'recanto.segredo': {
      let notice = null;
      await runFirestoreTransaction(env, accessToken, async tx => {
        const users = await usersOf(tx, coupleId, uid), { id, path } = secretPlace(uid, coupleId, users);
        // Quem jogou sem par leva para o casal o que já tinha feito.
        const before = await tx.get(path) || (id === uid ? null : await tx.get(`userProfiles/${uid}/recanto/segredo`));
        let done;
        try { done = secretStep(before, { ...body, uid, users, id, now }); } catch (error) {
          throw error instanceof SecretError ? new EconomyError(error.message, error.code === 'forbidden' ? 403 : 409, error.code) : error;
        }
        notice = done.notice;
        Object.assign(result, { id, state: done.state });
        return [setWrite(tx.name(path), done.state)];
      });
      if (notice && notify) result.told = await notify(result.id, notice).then(() => true, error => { console.error('aviso do Recanto', error); return false; });
      return result;
    }
    case 'recanto.colheita': {
      await runFirestoreTransaction(env, accessToken, async tx => {
        const { id } = secretPlace(uid, coupleId, await usersOf(tx, coupleId, uid));
        const crop = body?.on === true ? harvestReady(await tx.get(`userProfiles/${uid}/recanto/state`), now) : null;
        await schedule?.(id, uid, crop && crop.at > now ? crop.at : 0);
        return [];
      });
      return result;
    }
    default:
      throw new EconomyError('Ação desconhecida.', 400, 'unknown_action');
  }
}

