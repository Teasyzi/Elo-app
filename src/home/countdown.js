// Contagem regressiva do casal (Etapa 5): uma data que os dois esperam (reencontro, viagem,
// aniversário). Fica em relationships/{id}.countdown = { title, date: 'AAAA-MM-DD', emoji, setBy, updatedAt }.
// Qualquer um dos dois pode definir, trocar ou apagar.

import { deleteField, doc, updateDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { getGameDateKey } from '../quests/daily-quests.js';
import { escapeHTML } from '../ui/html.js';

const EMOJIS = ['✈️', '💑', '🎂', '🏖️', '💍', '🎉', '🏠', '❤️'];
const DAY_MS = 24 * 60 * 60 * 1000;

// Dias inteiros entre hoje (data local do aparelho) e a data alvo.
export const daysUntil = date => {
    const [y, m, d] = String(date || '').split('-').map(Number);
    const [ty, tm, td] = getGameDateKey().split('-').map(Number);
    if (!y || !m || !d) return null;
    return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / DAY_MS);
};

export const countdownCardHTML = () => {
    const c = coupleData?.countdown;
    if (!c?.date) {
        return `
                    <button data-click="openCountdownModal()" class="elo-home-panel elo-home-countdown is-empty">
                        <span class="elo-home-countdown-emoji">⏳</span>
                        <div><p class="elo-home-eyebrow">Contagem regressiva</p><b>Esperando por algum dia especial?</b><small>Reencontro, viagem, aniversário… contem os dias juntos.</small></div>
                        <i class="ph-bold ph-plus"></i>
                    </button>`;
    }
    const days = daysUntil(c.date);
    const when = new Date(`${c.date}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    const big = days > 0 ? `${days.toLocaleString('pt-BR')}` : days === 0 ? '🎉' : '✓';
    const label = days > 1 ? 'dias' : days === 1 ? 'dia' : days === 0 ? 'Chegou o dia!' : `Foi há ${Math.abs(days)} ${Math.abs(days) === 1 ? 'dia' : 'dias'}`;
    return `
                    <button data-click="openCountdownModal()" class="elo-home-panel elo-home-countdown ${days === 0 ? 'is-today' : ''} ${days < 0 ? 'is-past' : ''}">
                        <span class="elo-home-countdown-emoji">${escapeHTML(c.emoji || '⏳')}</span>
                        <div><p class="elo-home-eyebrow">Contagem regressiva</p><b>${escapeHTML(c.title)}</b><small>${when}</small></div>
                        <div class="elo-home-countdown-days"><strong>${big}</strong><span>${label}</span></div>
                    </button>`;
};

window.openCountdownModal = () => {
    const c = coupleData?.countdown || {};
    const emoji = c.emoji || EMOJIS[0];
    openGenericModal(`<div class="space-y-4">
        <div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">⏳ Contagem regressiva</p><h3 class="text-xl font-black text-white">Qual dia vocês estão esperando?</h3></div><button data-click="closeGenericModal()" class="text-slate-500">✕</button></div>
        <label class="block"><span class="text-[10px] uppercase tracking-widest font-black text-slate-500">Nome</span>
            <input id="countdown-title" maxlength="40" value="${escapeHTML(c.title || '')}" placeholder="Nosso reencontro" class="mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-pink-500"></label>
        <label class="block"><span class="text-[10px] uppercase tracking-widest font-black text-slate-500">Data</span>
            <input id="countdown-date" type="date" min="${getGameDateKey()}" value="${escapeHTML(c.date || '')}" class="mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:border-pink-500"></label>
        <div><span class="text-[10px] uppercase tracking-widest font-black text-slate-500">Ícone</span>
            <div id="countdown-emojis" class="mt-1 grid grid-cols-8 gap-1">${EMOJIS.map(e => `<button type="button" data-click="pickCountdownEmoji(this)" data-emoji="${e}" class="py-2 rounded-xl border ${e === emoji ? 'border-pink-500 bg-pink-500/10' : 'border-slate-800 bg-slate-900'}">${e}</button>`).join('')}</div></div>
        <button data-click="saveCountdown()" class="w-full bg-pink-600 text-white font-black py-3.5 rounded-xl">Salvar</button>
        ${c.date ? '<button data-click="clearCountdown()" class="w-full py-2 text-xs font-black text-slate-500">Remover contagem</button>' : ''}
    </div>`);
};
window.pickCountdownEmoji = btn => {
    document.querySelectorAll('#countdown-emojis [data-emoji]').forEach(b => {
        const on = b === btn;
        b.classList.toggle('border-pink-500', on); b.classList.toggle('bg-pink-500/10', on);
        b.classList.toggle('border-slate-800', !on); b.classList.toggle('bg-slate-900', !on);
    });
};
window.saveCountdown = async () => {
    const title = (document.getElementById('countdown-title')?.value || '').trim().slice(0, 40);
    const date = document.getElementById('countdown-date')?.value || '';
    const emoji = document.querySelector('#countdown-emojis .border-pink-500')?.dataset.emoji || '⏳';
    if (!title) return showToast('Dê um nome para o dia (ex.: Nosso reencontro).', 'info');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return showToast('Escolha a data.', 'info');
    if (daysUntil(date) < 0) return showToast('Escolha hoje ou uma data no futuro.', 'info');
    try {
        await updateDoc(doc(db, 'relationships', coupleId), { countdown: { title, date, emoji, setBy: currentUser.uid, updatedAt: Date.now() } });
        closeGenericModal();
        showToast('⏳ Contagem regressiva salva para vocês dois!', 'success');
    } catch (e) { console.warn('Contagem regressiva:', e); showToast('Não foi possível salvar agora.', 'error'); }
};
window.clearCountdown = async () => {
    try {
        await updateDoc(doc(db, 'relationships', coupleId), { countdown: deleteField() });
        closeGenericModal();
        showToast('Contagem removida.', 'info');
    } catch (e) { console.warn('Contagem regressiva:', e); showToast('Não foi possível remover agora.', 'error'); }
};
