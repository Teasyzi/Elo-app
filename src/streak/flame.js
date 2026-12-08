// Chama viva do casal (V37 · Etapa 5, nova Início).
// - A chama fica no coração do fio, animada (tremula, brilha e solta faíscas).
// - A cor muda nas marcas de dias seguidos (FLAME_TIERS). Ao chegar numa cor nova, cada pessoa
//   vê uma comemoração em tela cheia na próxima vez que abrir o app (guardado por pessoa e Elo).
// - Quando a chama cresce um dia, ela dá um pulo e o número sobe.

import { escapeHTML } from '../ui/html.js';
import { formatDailyQuestCountdown, getTimeUntilNextDay } from '../quests/daily-quests.js';
import { getNextStreakReward } from './streak.js';

export const FLAME_TIERS = [
    { min: 0, id: 'brasa', name: 'Brasa', color: '#fb923c' },
    { min: 1, id: 'laranja', name: 'Chama', color: '#f97316' },
    { min: 7, id: 'dourada', name: 'Chama dourada', color: '#fbbf24' },
    { min: 30, id: 'rosa', name: 'Chama rosa', color: '#f472b6' },
    { min: 50, id: 'azul', name: 'Chama azul', color: '#38bdf8' },
    { min: 100, id: 'violeta', name: 'Chama violeta', color: '#a78bfa' },
    { min: 200, id: 'esmeralda', name: 'Chama esmeralda', color: '#34d399' },
    { min: 365, id: 'eterna', name: 'Chama eterna', color: '#f0abfc' }
];
export const flameTierIndex = days => {
    const n = Math.max(0, Number(days) || 0);
    let idx = 0;
    FLAME_TIERS.forEach((t, i) => { if (n >= t.min) idx = i; });
    return idx;
};
export const flameTier = days => FLAME_TIERS[flameTierIndex(days)];
export const nextFlameTier = days => FLAME_TIERS[flameTierIndex(days) + 1] || null;

// O desenho: três línguas de fogo e faíscas. As cores vêm do CSS (.t-<cor>).
export const flameSVG = () => `
    <svg class="elo-flame-svg" viewBox="0 0 64 80" aria-hidden="true">
        <path class="elo-flame-l1" d="M32 2C40 18 56 28 56 50C56 66 45 78 32 78C19 78 8 66 8 50C8 36 18 30 22 18C24 28 28 30 30 30C30 20 28 10 32 2Z"/>
        <path class="elo-flame-l2" d="M32 24C37 35 47 42 47 55C47 65 40 73 32 73C24 73 17 65 17 56C17 47 24 44 26 35C28 41 30 43 31 43C31 37 30 31 32 24Z"/>
        <path class="elo-flame-l3" d="M32 44C35 51 40 55 40 62C40 68 36 72 32 72C28 72 24 68 24 63C24 57 29 53 32 44Z"/>
    </svg>
    <i class="elo-flame-ember e1"></i><i class="elo-flame-ember e2"></i><i class="elo-flame-ember e3"></i>`;

export const flameHTML = (days, { size = 'md', growing = false, tierId = '', dim = false } = {}) => {
    const tier = tierId || flameTier(days).id;
    const out = dim || (!tierId && !(Number(days) > 0));
    return `<span class="elo-flame t-${tier} is-${size}${growing ? ' is-growing' : ''}${out ? ' is-out' : ''}">${flameSVG()}</span>`;
};

// ---------- Memória por pessoa (o que esta pessoa já viu) ----------
const memKey = () => `elo_flame_seen_${coupleId}_${currentUser?.uid || ''}`;
const readMem = () => { try { return JSON.parse(localStorage.getItem(memKey()) || 'null'); } catch (_) { return null; } };
const writeMem = mem => { try { localStorage.setItem(memKey(), JSON.stringify(mem)); } catch (_) {} };

// A chama cresceu desde a última vez que esta pessoa viu a Início? (anima uma vez)
// Fica "true" por 1,6 s depois de notar o dia novo, para a animação não sumir num redesenho.
let growing = { key: '', until: 0 };
export const flameGrowingNow = days => {
    if (!coupleId || !currentUser) return false;
    const n = Number(days) || 0;
    const mem = readMem();
    if (!mem) return false; // primeira vez: maybeCelebrateFlame grava a memória
    const key = `${coupleId}|${n}`;
    if (n > Number(mem.count || 0)) {
        writeMem({ ...mem, count: n });
        growing = { key, until: performance.now() + 1600 };
        return true;
    }
    if (n < Number(mem.count || 0)) writeMem({ ...mem, count: n });
    return growing.key === key && performance.now() < growing.until;
};

// ---------- Comemoração de cor nova ----------
let celebrating = false;
export const maybeCelebrateFlame = streak => {
    if (celebrating || !coupleId || !currentUser || !streak?.hasPartner) return;
    const n = Number(streak.current) || 0;
    const idx = flameTierIndex(n);
    const mem = readMem();
    if (!mem) { writeMem({ count: n, tier: idx }); if (idx >= 2) celebrateFlame(idx - 1, idx, n); return; }
    if (idx > Number(mem.tier ?? 0) && idx >= 2) {
        const from = Number(mem.tier ?? 0);
        writeMem({ ...mem, tier: idx });
        celebrateFlame(from, idx, n);
    } else if (idx < Number(mem.tier ?? 0)) {
        writeMem({ ...mem, tier: idx }); // a chama apagou: começa de novo, sem festa
    }
};

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const celebrateFlame = (fromIdx, toIdx, days) => {
    if (celebrating) return;
    celebrating = true;
    const from = FLAME_TIERS[Math.max(0, fromIdx)] || FLAME_TIERS[1];
    const to = FLAME_TIERS[toIdx];
    const el = document.createElement('div');
    el.className = 'elo-flame-party';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', `${to.name}: ${days} dias seguidos`);
    el.innerHTML = `
        <div class="elo-flame-party-burst"></div>
        <div class="elo-flame-party-stage">
            <span class="elo-flame t-${from.id} is-xl">${flameSVG()}</span>
        </div>
        <p class="elo-flame-party-kicker">${days} dias seguidos</p>
        <h2 class="elo-flame-party-title">A chama de vocês mudou de cor!</h2>
        <p class="elo-flame-party-name" style="color:${to.color}">${escapeHTML(to.name)}</p>
        <p class="elo-flame-party-hint">Toque para continuar</p>`;
    document.body.appendChild(el);
    const flame = el.querySelector('.elo-flame');
    const close = () => {
        if (!el.isConnected) return;
        el.classList.add('is-leaving');
        setTimeout(() => { el.remove(); celebrating = false; }, 350);
    };
    requestAnimationFrame(() => el.classList.add('is-in'));
    setTimeout(() => {
        flame.classList.replace(`t-${from.id}`, `t-${to.id}`);
        el.classList.add('is-changed');
        try { navigator.vibrate?.([30, 60, 50]); } catch (_) {}
    }, reducedMotion() ? 200 : 1300);
    setTimeout(() => el.addEventListener('click', close), 600);
    setTimeout(close, 9000);
};
// Para testar no Sandbox (console): eloTestFlame(50)
window.eloTestFlame = days => { const idx = flameTierIndex(days); celebrateFlame(Math.max(1, idx - 1), idx, days); };

// ---------- Detalhes da chama (tocar na chama) ----------
window.openFlameSheet = () => {
    const streak = window.__eloStreak;
    if (!streak) return;
    const n = Number(streak.current) || 0;
    const tier = flameTier(n);
    const next = nextFlameTier(n);
    const reward = getNextStreakReward(n);
    openGenericModal(`
        <div class="elo-flame-sheet">
            <div class="elo-flame-sheet-hero">
                ${flameHTML(n, { size: 'lg' })}
                <h3>${n} ${n === 1 ? 'dia' : 'dias'} seguidos</h3>
                <p style="color:${tier.color}">${escapeHTML(n ? tier.name : 'A chama está apagada')}</p>
            </div>
            <div class="elo-flame-sheet-stats">
                <div><small>Recorde</small><b>${Number(streak.longest || 0)} dias</b></div>
                <div><small>${streak.bothChecked ? 'Hoje' : 'Vira em'}</small><b>${streak.bothChecked ? 'Garantida ✓' : formatDailyQuestCountdown(getTimeUntilNextDay())}</b></div>
            </div>
            ${next ? `<p class="elo-flame-sheet-next">Faltam <b>${next.min - n}</b> ${next.min - n === 1 ? 'dia' : 'dias'} para a <b style="color:${next.color}">${escapeHTML(next.name)}</b></p>` : '<p class="elo-flame-sheet-next">Vocês chegaram à última cor. Que chama! ✨</p>'}
            ${reward ? `<p class="elo-flame-sheet-next">Próximo prêmio: <b>${reward.days} dias</b> · +${reward.reward} Coins</p>` : ''}
            <p class="elo-friend-label">As cores da chama</p>
            <div class="elo-flame-sheet-tiers">
                ${FLAME_TIERS.slice(1).map(t => `<div class="${n >= t.min ? 'is-on' : ''}">${flameHTML(t.min, { size: 'sm', tierId: t.id, dim: n < t.min })}<b>${t.min}+</b><small>${escapeHTML(t.id === 'laranja' ? 'Laranja' : t.name.replace('Chama ', ''))}</small></div>`).join('')}
            </div>
            <p class="elo-privacy-note">Os dois precisam cuidar do Elo todo dia (fazer a parte de hoje) antes da virada, à meia-noite de Brasília.</p>
            <button class="elo-privacy-done" data-click="closeGenericModal()">Fechar</button>
        </div>`);
};
