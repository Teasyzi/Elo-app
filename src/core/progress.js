// Moedas, XP e níveis.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { DAILY_QUEST_POOL } from '../../shared/elo-economy-v37.js';

export const getQuestByInstanceId = (instanceId, ownerUid = null) => {
    const parts = String(instanceId || '').split('_');
    const baseId = parts[parts.length - 1];
    return DAILY_QUEST_POOL.find(q => q.id === baseId) || null;
};
export const getUserCoins = (data, uid) => Number(data?.users?.[uid]?.coins || 0);
export const getMissionXP = (data, uid) => Number(data?.users?.[uid]?.xp || 0);
const XP_LEVELS = [
    { level: 1, title: 'Faísca', min: 0 },
    { level: 2, title: 'Sintonia', min: 150 },
    { level: 3, title: 'Conexão', min: 400 },
    { level: 4, title: 'Cumplicidade', min: 800 },
    { level: 5, title: 'Parceria', min: 1400 },
    { level: 6, title: 'Elo Forte', min: 2200 },
    { level: 7, title: 'Inseparáveis', min: 3200 },
    { level: 8, title: 'Alma Gêmea', min: 4500 },
    { level: 9, title: 'Elo Épico', min: 6200 },
    { level: 10, title: 'Elo Lendário', min: 8500 }
];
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
