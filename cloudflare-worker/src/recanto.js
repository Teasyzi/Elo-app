// Elo V37 · Recanto do Elo no servidor (Fase 2).
// O jogo roda no aparelho e grava a fazenda em userProfiles/{uid}/recanto/state; o que vale
// Elo Coins passa por aqui, numa transação:
//   recanto.exchange: troca moeda da fazenda por Elo Coins (10:1), até 50 Elo Coins por dia
//   (virada à meia-noite de Brasília). Só conta a moeda GANHA no jogo (stats.earned) que ainda
//   não foi trocada, então as moedas iniciais e as de teste não viram Elo Coins.
// O controle do câmbio fica em userProfiles/{uid}/recanto/exchange, que só o Worker grava
// (as Rules deixam o dono ler e gravar só o "state").

import { EconomyError, patchWrite, runFirestoreTransaction, setWrite } from './economy.js';
import {
  RECANTO_DAILY_ELO_COIN_CAP, RECANTO_FARM_COINS_PER_ELO_COIN, recantoExchangeDay, recantoExchangeableCoins
} from '../../shared/recanto.js';

const isId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(v);

export async function handleRecantoAction(env, accessToken, uid, body) {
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
        Object.assign(result, { eloCoins, farmCost, balance, farmCoins, today, left: RECANTO_DAILY_ELO_COIN_CAP - today, cap: RECANTO_DAILY_ELO_COIN_CAP });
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
    default:
      throw new EconomyError('Ação desconhecida.', 400, 'unknown_action');
  }
}

