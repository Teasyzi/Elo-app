// Missões diárias: sorteio determinístico por casal e cronômetro até o próximo dia.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { DAILY_QUEST_POOL } from '../../shared/elo-economy-v37.js';
import { updateUI } from '../ui/render.js';

export const getGameDateKey = (date = new Date()) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

// V36.1 · Catálogo de missões diárias.
// REGRA DE PRODUTO: toda missão abaixo precisa ser totalmente executável e verificável
// antes do reset diário. Não colocar aqui tarefas cuja conclusão real dependa de outro dia.
// Cada pessoa recebe 4 missões secretas e diferentes por dia.
// V37 · DAILY_QUEST_POOL movido para elo-economy-v37.js (o Worker valida as recompensas).

const hashDailySeed = str => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
};
export const seededShuffle = (items, seedText) => {
    const arr = items.slice(); let state = hashDailySeed(seedText) || 1;
    const rnd = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
};
const dateKeyOffset = (dateKey, delta) => {
    const [y,m,d] = dateKey.split('-').map(Number); const dt = new Date(y, m-1, d + delta, 12, 0, 0);
    return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
};
const getCoupleUserIds = () => Object.keys(coupleData?.users || {}).sort();
const dailyQuestSelectionCache = new Map();
const baseUserSelection = (uid, dayKey) => seededShuffle(DAILY_QUEST_POOL, `${coupleId || 'elo'}|${uid}|${dayKey}|missions`).slice(0, 4);
export const getDailyQuestsForUser = (uid, dayKey = getGameDateKey()) => {
    if (!uid) return [];
    const userIds = getCoupleUserIds();
    const cacheKey = `${coupleId||'elo'}|${dayKey}|${userIds.join(',')}|${uid}`;
    if (dailyQuestSelectionCache.has(cacheKey)) return dailyQuestSelectionCache.get(cacheKey);

    const assignedToday = new Set();
    let result = [];
    for (const userId of (userIds.length ? userIds : [uid])) {
        const previousIds = new Set(baseUserSelection(userId, dateKeyOffset(dayKey, -1)).map(q => q.id));
        let candidates = DAILY_QUEST_POOL.filter(q => !previousIds.has(q.id) && !assignedToday.has(q.id));
        let selected = seededShuffle(candidates, `${coupleId || 'elo'}|${userId}|${dayKey}|missions`).slice(0, 4);
        if (selected.length < 4) {
            const used = new Set(selected.map(q => q.id));
            const fallback = seededShuffle(DAILY_QUEST_POOL.filter(q => !used.has(q.id) && !assignedToday.has(q.id)), `${coupleId || 'elo'}|${userId}|${dayKey}|fallback`);
            selected = selected.concat(fallback.slice(0, 4 - selected.length));
        }
        selected.forEach(q => assignedToday.add(q.id));
        if (userId === uid) result = selected;
    }
    if (!result.length) result = baseUserSelection(uid, dayKey);

    const mapped = result.map(q => ({ ...q, instanceId: `${dayKey}_${uid}_${q.id}`, dayKey, ownerUid: uid }));
    if (dailyQuestSelectionCache.size > 24) dailyQuestSelectionCache.clear();
    dailyQuestSelectionCache.set(cacheKey,mapped);
    return mapped;
};
let DAILY_QUESTS = [];
export const refreshDailyQuests = () => {
    DAILY_QUESTS = getDailyQuestsForUser(currentUser?.uid);
    window.ALL_QUESTS = DAILY_QUESTS;
    return DAILY_QUESTS;
};

let dailyQuestTimerInterval = null;
let dailyQuestTimerDay = null;
export const getTimeUntilNextDay = () => {
    const now = new Date(); const next = new Date(now); next.setHours(24,0,0,0);
    return Math.max(0, next.getTime() - now.getTime());
};
export const formatDailyQuestCountdown = ms => {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600); const m = Math.floor((total % 3600) / 60); const sec = total % 60;
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
};
const updateDailyQuestTimer = () => {
    const el = document.getElementById('daily-quest-timer');
    const currentDay = getGameDateKey();
    if (dailyQuestTimerDay && dailyQuestTimerDay !== currentDay) { dailyQuestTimerDay = currentDay; refreshDailyQuests(); if (window.activeTab === 'quests') updateUI(); return; }
    dailyQuestTimerDay = currentDay;
    if (el) el.textContent = formatDailyQuestCountdown(getTimeUntilNextDay());
};
export const stopDailyQuestTimer = () => {
    if (dailyQuestTimerInterval) {
        clearInterval(dailyQuestTimerInterval);
        dailyQuestTimerInterval = null;
    }
};
export const startDailyQuestTimer = () => {
    if (window.activeTab !== 'quests' || document.hidden) return;
    updateDailyQuestTimer();
    if (!dailyQuestTimerInterval) dailyQuestTimerInterval = setInterval(updateDailyQuestTimer, 1000);
};
