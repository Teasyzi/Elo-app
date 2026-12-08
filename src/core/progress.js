// Moedas, XP e níveis.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { DAILY_QUEST_POOL } from '../../shared/elo-economy-v37.js';
import { XP_LEVELS } from '../../shared/elo-social.js';

export const getQuestByInstanceId = (instanceId, ownerUid = null) => {
    const parts = String(instanceId || '').split('_');
    const baseId = parts[parts.length - 1];
    return DAILY_QUEST_POOL.find(q => q.id === baseId) || null;
};
export const getUserCoins = (data, uid) => Number(data?.users?.[uid]?.coins || 0);
export const getMissionXP = (data, uid) => Number(data?.users?.[uid]?.xp || 0);
// Níveis em shared/elo-social.js (o Worker também usa, no cartão dos Elos amigos).
export const getUserLevelInfo = (data, uid) => {
    const xp = getMissionXP(data, uid);
    let current = XP_LEVELS[0];
    for (const entry of XP_LEVELS) if (xp >= entry.min) current = entry;
    const next = XP_LEVELS.find(entry => entry.level === current.level + 1) || null;
    const base = current.min;
    const span = next ? Math.max(1, next.min - base) : 1;
    return { ...current, xp, next, progress: next ? Math.min(100, Math.max(0, ((xp - base) / span) * 100)) : 100, remaining: next ? Math.max(0, next.min - xp) : 0 };
};
export const getSpendableCoins = (data, uid) => getUserCoins(data, uid);
