// Conquistas: 28 em 7 categorias, com níveis bronze/prata/ouro, progresso ("6/10 missões"),
// data de quando abriu e uma comemoração por pessoa. Sem Elo Coins por enquanto.
// A lista fica em shared/elo-social.js (o Worker também usa, no cartão e no mural dos Elos amigos).
// As Rules só deixam ADICIONAR conquistas (achievementsChangeIsHonest).

import { db } from '../core/firebase.js';
import { collection, doc, getCountFromServer, getDoc, query, updateDoc, where } from 'firebase/firestore';
import { S } from '../core/state.js';
import { getUserCoins } from '../core/progress.js';
import { getStreakData } from '../streak/streak.js';
import { escapeHTML } from '../ui/html.js';
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES } from '../../shared/elo-social.js';

const getAchievements = data => data?.achievements || {};
export const countCompletedQuests = data => Object.values(data?.quests || {}).filter(v => v === 'completed').length;

const TIERS = { bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro' };
const TIER_RANK = { bronze: 1, prata: 2, ouro: 3 };
const byId = id => ACHIEVEMENTS.find(a => a[0] === id);

// ----- Números para o progresso -----
// Os que vêm do próprio Elo são lidos na hora. Contagens (mensagens, momentos…) usam count() do
// Firestore e ficam guardadas por 30 min (ou são relidas ao abrir a tela de Conquistas).
let remote = { at: 0, coupleId: '', values: {} };
let remoteLoading = null;
const REMOTE_TTL = 30 * 60 * 1000;

const countOf = async (path, ...c) => {
    try { return (await getCountFromServer(query(collection(db, ...path), ...c))).data().count; }
    catch (_) { return null; }
};
const loadRemoteMetrics = async (force = false) => {
    const cid = window.coupleId; const uid = window.currentUser?.uid;
    if (!cid || !uid) return remote.values;
    if (!force && remote.coupleId === cid && Date.now() - remote.at < REMOTE_TTL) return remote.values;
    if (remoteLoading) return remoteLoading;
    remoteLoading = (async () => {
        const rel = ['relationships', cid];
        const [messages, audios, gifts, moments, capsules, opened, bag, farm] = await Promise.all([
            countOf([...rel, 'messages']),
            countOf([...rel, 'messages'], where('type', '==', 'audio')),
            countOf([...rel, 'messages'], where('type', '==', 'gift')),
            countOf([...rel, 'moments']),
            countOf([...rel, 'capsules']),
            countOf([...rel, 'capsules'], where('openAt', '<=', Date.now())),
            countOf([...rel, 'inventory']),
            getDoc(doc(db, 'userProfiles', uid, 'recanto', 'state')).then(s => Number(s.data()?.stats?.harvested) || 0).catch(() => null)
        ]);
        const values = { messages, audios, gifts, moments, capsules, opened, bag, harvested: farm };
        Object.keys(values).forEach(k => { if (values[k] === null) values[k] = remote.coupleId === cid ? remote.values[k] ?? null : null; });
        remote = { at: Date.now(), coupleId: cid, values };
        return values;
    })().finally(() => { remoteLoading = null; });
    return remoteLoading;
};

const metricsFor = (data, r = remote.coupleId === window.coupleId ? remote.values : {}) => {
    const st = getStreakData(data);
    const streak = Math.max(Number(st.current) || 0, Number(st.longest) || 0);
    const legacyMoments = (data?.moments || []).length;
    const n = v => (v === null || v === undefined ? null : Number(v));
    // Contagem do servidor quando houver; sem ela, o que já está na tela (ou "ainda não sei").
    const atLeast = (counted, local) => counted === null ? (local || null) : Math.max(counted, local);
    return {
        chama: streak,
        synergy: Math.floor(Number(data?.stats?.synergy || 0)),
        quests: countCompletedQuests(data),
        messages: atLeast(n(r.messages), S.chatMessages.length),
        audios: n(r.audios),
        moments: atLeast(n(r.moments), Math.max(legacyMoments, S.momentsLoadedCoupleId === window.coupleId ? S.momentsCache.length : 0)),
        capsules: n(r.capsules),
        opened: n(r.opened),
        coins: getUserCoins(data, window.currentUser?.uid),
        gifts: n(r.gifts),
        bag: n(r.bag),
        friends: Object.keys(data?.social?.friends || {}).length,
        harvested: n(r.harvested)
    };
};
const METRIC = {
    streak_: 'chama', synergy_: 'synergy', quests_: 'quests', first_message: 'messages', msgs_: 'messages', audio_: 'audios',
    first_moment: 'moments', moments_: 'moments', capsule_1: 'capsules', capsule_open: 'opened', coins_: 'coins',
    gift_: 'gifts', bag_: 'bag', friends_: 'friends', recanto_: 'harvested'
};
const metricKey = id => METRIC[id] || METRIC[Object.keys(METRIC).find(p => p.endsWith('_') && id.startsWith(p))];
const progressOf = (a, m) => {
    const v = m[metricKey(a[0])];
    return v === null || v === undefined ? null : Math.max(0, Number(v) || 0);
};

window.unlockAchievement = async id => {
    if (!coupleData || coupleData.achievements?.[id] || !byId(id)) return;
    try { await updateDoc(doc(db, 'relationships', coupleId), { [`achievements.${id}`]: Date.now() }); } catch (_) {}
};

let evaluating = false;
export const evaluateAchievements = async data => {
    if (evaluating || !data || !window.coupleId) return;
    evaluating = true;
    try {
        maybeCelebrateAchievements(data);
        const a = getAchievements(data);
        const check = m => ACHIEVEMENTS.filter(x => !a[x[0]]).filter(x => { const p = progressOf(x, m); return p !== null && p >= x[6]; }).map(x => x[0]);
        let todo = check(metricsFor(data));
        // Só busca contagens quando falta alguma conquista que depende delas.
        if (ACHIEVEMENTS.some(x => !a[x[0]] && progressOf(x, metricsFor(data)) === null) || Date.now() - remote.at > REMOTE_TTL) {
            await loadRemoteMetrics();
            todo = check(metricsFor(data));
        }
        if (!todo.length) return;
        const patch = {}; const now = Date.now();
        todo.forEach(id => { patch[`achievements.${id}`] = now; });
        try { await updateDoc(doc(db, 'relationships', window.coupleId), patch); } catch (_) {}
    } finally { evaluating = false; }
};

// ----- Comemoração (uma vez por pessoa, guardada no aparelho) -----
const seenKey = () => `elo_ach_seen_${window.coupleId}_${window.currentUser?.uid}`;
let partyOpen = false;
export const maybeCelebrateAchievements = data => {
    if (!window.coupleId || !window.currentUser || partyOpen) return;
    const a = getAchievements(data);
    const ids = Object.keys(a).filter(id => byId(id));
    let seen;
    try { seen = JSON.parse(localStorage.getItem(seenKey()) || 'null'); } catch { seen = null; }
    if (!Array.isArray(seen)) { localStorage.setItem(seenKey(), JSON.stringify(ids)); return; }
    const recent = Date.now() - 3 * 86400000;
    const fresh = ids.filter(id => !seen.includes(id) && Number(a[id]) >= recent);
    const stale = ids.filter(id => !seen.includes(id) && Number(a[id]) < recent);
    if (stale.length) localStorage.setItem(seenKey(), JSON.stringify([...seen, ...stale]));
    if (!fresh.length) return;
    localStorage.setItem(seenKey(), JSON.stringify([...seen, ...stale, ...fresh]));
    fresh.sort((x, y) => TIER_RANK[byId(y)[5]] - TIER_RANK[byId(x)[5]]);
    celebrateAchievement(fresh[0], fresh.length - 1);
};

export const celebrateAchievement = (id, others = 0) => {
    const a = byId(id); if (!a || partyOpen) return;
    partyOpen = true;
    const el = document.createElement('div');
    el.className = `elo-ach-party t-${a[5]}`;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', `Conquista desbloqueada: ${a[1]}`);
    el.innerHTML = `
        <div class="elo-ach-party-rays"></div>
        <div class="elo-ach-party-medal"><span>${a[3]}</span></div>
        <p class="elo-ach-party-kicker">Conquista desbloqueada · ${TIERS[a[5]]}</p>
        <h2 class="elo-ach-party-title">${escapeHTML(a[1])}</h2>
        <p class="elo-ach-party-desc">${escapeHTML(a[2])}</p>
        ${others > 0 ? `<p class="elo-ach-party-more">+ ${others} ${others === 1 ? 'outra conquista' : 'outras conquistas'}</p>` : ''}
        <p class="elo-ach-party-hint">Toque para continuar</p>`;
    document.body.appendChild(el);
    const close = () => {
        if (!el.isConnected) return;
        el.classList.add('is-leaving');
        setTimeout(() => { el.remove(); partyOpen = false; }, 350);
    };
    requestAnimationFrame(() => el.classList.add('is-in'));
    try { navigator.vibrate?.([30, 50, 30]); } catch (_) {}
    setTimeout(() => el.addEventListener('click', close), 500);
    setTimeout(close, 8000);
};
// Para testar no Sandbox (console): eloTestAchievement('streak_100')
window.eloTestAchievement = (id = 'streak_30', others = 0) => celebrateAchievement(id, others);

// ----- Tela de Conquistas -----
const fmtNum = n => Number(n).toLocaleString('pt-BR');
const fmtDay = ts => new Date(Number(ts)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

const cardHTML = (a, at, m) => {
    const [id, name, desc, emoji, , tier, goal, unit] = a;
    if (at) {
        return `<div class="elo-ach is-on t-${tier}"><span class="elo-ach-medal">${emoji}</span><b>${escapeHTML(name)}</b><small>${escapeHTML(desc)}</small><em>${TIERS[tier]} · ${fmtDay(at)}</em></div>`;
    }
    const p = progressOf(a, m);
    const pct = p === null ? 0 : Math.min(100, Math.round(p / goal * 100));
    const text = p === null ? '…' : `${fmtNum(Math.min(p, goal))}/${fmtNum(goal)} ${unit}`;
    return `<div class="elo-ach t-${tier}" data-ach="${id}"><span class="elo-ach-medal">${emoji}</span><b>${escapeHTML(name)}</b><small>${escapeHTML(desc)}</small><span class="elo-ach-bar"><i style="width:${pct}%"></i></span><em>${TIERS[tier]} · ${text}</em></div>`;
};

const renderActivity = () => {
    const ach = getAchievements(coupleData);
    const m = metricsFor(coupleData);
    const total = ACHIEVEMENTS.length;
    const done = ACHIEVEMENTS.filter(a => ach[a[0]]).length;
    const medals = ['ouro', 'prata', 'bronze'].map(t => [t, ACHIEVEMENTS.filter(a => a[5] === t && ach[a[0]]).length]);
    return `<div class="elo-ach-screen">
        <div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">🏆 Progresso</p><h3 class="text-xl font-black text-white">Conquistas</h3></div><button data-click="closeGenericModal()" class="elo-caps-x" aria-label="Fechar">✕</button></div>
        <div class="elo-ach-summary">
            <div><b>${done}<small>/${total}</small></b><span>desbloqueadas</span></div>
            <div class="elo-ach-summary-medals">${medals.map(([t, n]) => `<span class="t-${t}"><i></i>${n}</span>`).join('')}</div>
            <span class="elo-ach-bar"><i style="width:${Math.round(done / total * 100)}%"></i></span>
        </div>
        ${ACHIEVEMENT_CATEGORIES.map(([cat, label, icon]) => {
            const list = ACHIEVEMENTS.filter(a => a[4] === cat);
            const got = list.filter(a => ach[a[0]]).length;
            const ordered = [...list.filter(a => ach[a[0]]), ...list.filter(a => !ach[a[0]])];
            return `<section><p class="elo-ach-cat">${icon} ${label} <span>${got}/${list.length}</span></p><div class="elo-ach-grid">${ordered.map(a => cardHTML(a, ach[a[0]], m)).join('')}</div></section>`;
        }).join('')}
        <p class="text-[10px] text-center text-slate-500">Cada conquista aparece uma vez para cada um, com uma comemoração.</p>
    </div>`;
};

window.openActivityModal = () => {
    openGenericModal(renderActivity());
    loadRemoteMetrics(true).then(() => {
        const el = document.querySelector('.elo-ach-screen');
        if (!el) return;
        el.outerHTML = renderActivity();
        evaluateAchievements(coupleData);
    }).catch(() => {});
};
