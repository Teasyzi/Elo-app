// "Pensando em você" (Etapa 5): um toque rápido que avisa o parceiro, sem precisar escrever.
// Cada pessoa guarda o próprio registro em relationships/{id}.thinkingOfYou.{uid} = { at, total }
// (as Rules conferem a hora, o intervalo mínimo e o total +1). O aviso chega por push, pelo
// mesmo caminho das outras notificações do casal.

import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { createPartnerNotification, partnerUidOf } from '../notifications/center.js';
import { escapeHTML } from '../ui/html.js';

export const THINKING_COOLDOWN_MS = 60 * 1000;
let sending = false;

const entryOf = uid => coupleData?.thinkingOfYou?.[uid] || null;

export const timeAgo = at => {
    const diff = Math.max(0, Date.now() - Number(at || 0));
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'agora mesmo';
    if (min < 60) return `há ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'ontem' : `há ${d} dias`;
};

window.sendThinkingOfYou = async () => {
    const partnerUid = partnerUidOf();
    if (!coupleId || !currentUser || !partnerUid || sending) return;
    const mine = entryOf(currentUser.uid);
    const wait = Number(mine?.at || 0) + THINKING_COOLDOWN_MS - Date.now();
    if (wait > 0) return showToast(`Você acabou de mandar 💭 Espere ${Math.ceil(wait / 1000)} s.`, 'info');
    sending = true;
    const at = Date.now(), total = Number(mine?.total || 0) + 1;
    try {
        await updateDoc(doc(db, 'relationships', coupleId), { [`thinkingOfYou.${currentUser.uid}`]: { at, total } });
        const myName = coupleData?.users?.[currentUser.uid]?.name || 'Seu amor';
        createPartnerNotification({ title: `💭 ${myName} está pensando em você`, body: 'Toque para pensar de volta ❤️', type: 'thinking' });
        showToast('💭 Seu amor vai saber que você pensou nele(a).', 'success');
        window.pulseEloThread?.();
    } catch (e) {
        console.warn('Pensando em você:', e);
        showToast('Não foi possível enviar agora. Tente de novo.', 'error');
    } finally { sending = false; }
};

// Aviso na hora, com o app aberto, quando o parceiro acabou de pensar em você.
export const noticePartnerThinking = data => {
    const partnerUid = Object.keys(data?.users || {}).find(id => id !== currentUser?.uid);
    const at = Number(data?.thinkingOfYou?.[partnerUid]?.at || 0);
    if (!partnerUid || !at || Date.now() - at > 2 * 60 * 1000) return;
    const key = `elo_thinking_seen_${coupleId}_${currentUser.uid}`;
    try { if (Number(localStorage.getItem(key) || 0) >= at) return; localStorage.setItem(key, String(at)); } catch (_) {}
    const name = data.users?.[partnerUid]?.name || 'Seu amor';
    showToast(`💭 ${name} está pensando em você agora`, 'reward');
    setTimeout(() => window.pulseEloThread?.(), 120);
};

// Card da Home.
export const thinkingCardHTML = ({ partnerUid, partnerData }) => {
    if (!partnerUid || !partnerData) return '';
    const mine = entryOf(currentUser.uid), theirs = entryOf(partnerUid);
    const together = Number(mine?.total || 0) + Number(theirs?.total || 0);
    const recentFromPartner = theirs?.at && Date.now() - theirs.at < 24 * 60 * 60 * 1000 && (!mine?.at || theirs.at > mine.at);
    const title = recentFromPartner
        ? `${escapeHTML(partnerData.name)} pensou em você ${timeAgo(theirs.at)}`
        : mine?.at ? `Você pensou em ${escapeHTML(partnerData.name)} ${timeAgo(mine.at)}` : `Diga a ${escapeHTML(partnerData.name)} que pensou nele(a)`;
    return `
                    <section class="elo-home-panel elo-home-thinking ${recentFromPartner ? 'is-received' : ''}">
                        <span class="elo-home-thinking-icon">💭</span>
                        <div class="elo-home-thinking-text">
                            <p class="elo-home-eyebrow">Pensando em você</p>
                            <b>${title}</b>
                            <small>${together ? `Vocês já pensaram um no outro ${together.toLocaleString('pt-BR')} ${together === 1 ? 'vez' : 'vezes'}` : 'Um toque, sem precisar escrever nada'}</small>
                        </div>
                        <button data-click="sendThinkingOfYou()" class="elo-home-thinking-action">${recentFromPartner ? 'Pensar de volta' : 'Enviar 💭'}</button>
                    </section>`;
};
