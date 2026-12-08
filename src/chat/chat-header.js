// Topo do Chat no padrão WhatsApp (V37 · Etapa 5, design): voltar, personagem do parceiro,
// status ("online", "digitando…", "visto por último hoje às 14:32") e o menu ⋮.

import { S } from '../core/state.js';
import { escapeHTML } from '../ui/html.js';

const hm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const lastSeenText = t => {
    if (!t) return '';
    const d = new Date(t), now = new Date();
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 86400000);
    if (diff <= 0) return `visto por último hoje às ${hm(t)}`;
    if (diff === 1) return `visto por último ontem às ${hm(t)}`;
    return `visto por último em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hm(t)}`;
};
export const chatStatus = presence => ({
    text: presence.typing ? 'digitando…' : presence.online ? 'online' : lastSeenText(presence.lastSeen),
    live: !!(presence.typing || presence.online)
});
export const chatStatusClass = live => `elo-wa-status${live ? ' is-live' : ''}`;

// Personagem do parceiro; sem personagem, a foto; sem foto, a inicial.
export const chatPartnerAvatarHTML = (partner, partnerUid) => {
    if (partner?.character && typeof window.renderAvatar === 'function') {
        try { return `<span class="elo-wa-character">${window.renderAvatar(partner.character, partnerUid)}</span>`; } catch (_) {}
    }
    if (partner?.photoUrl) return `<img src="${escapeHTML(partner.photoUrl)}" alt="${escapeHTML(partner?.name || 'Parceiro')}" referrerpolicy="no-referrer">`;
    return `<span class="text-lg font-black text-pink-300">${escapeHTML((partner?.name || 'A').charAt(0).toUpperCase())}</span>`;
};

// Voltar: para a aba de onde a pessoa veio (Início se veio direto).
window.closeChat = () => {
    if (window.activeTab === 'chat' && S.chatView !== 'list') {
        if (S.chatView === 'friend') return window.closeSocialChat?.();
        return window.eloEnterChatView?.('list');
    }
    const back = S.chatReturnTab && S.chatReturnTab !== 'chat' ? S.chatReturnTab : 'home';
    window.switchTab?.(back);
};

const closeMenu = () => document.getElementById('elo-chat-menu')?.remove();
window.closeChatMenu = closeMenu;
window.openChatMenu = () => {
    if (document.getElementById('elo-chat-menu')) return closeMenu();
    const partnerName = escapeHTML(String(Object.entries(coupleData?.users || {}).find(([id]) => id !== currentUser?.uid)?.[1]?.name || 'seu amor').split(' ')[0]);
    const items = [
        ['ph-user-circle', `Perfil de ${partnerName}`, 'openPartnerChatProfile()'],
        ['ph-magnifying-glass', 'Pesquisar', 'searchChatMessages()'],
        ['ph-images', 'Mídia, arquivos e favoritas', 'openPartnerChatProfile()'],
        ['ph-palette', 'Aparência da conversa', 'openChatAppearance()'],
        ['ph-check-square', 'Selecionar mensagens', 'startChatSelection()']
    ];
    const el = document.createElement('div');
    el.id = 'elo-chat-menu';
    el.className = 'elo-wa-menu-layer';
    el.innerHTML = `<div class="elo-wa-menu" role="menu">${items.map(([icon, label, call]) => `<button role="menuitem" data-click="closeChatMenu();${call}"><i class="ph-bold ${icon}"></i>${label}</button>`).join('')}</div>`;
    el.addEventListener('click', e => { if (e.target === el) closeMenu(); });
    document.body.appendChild(el);
};
// "Selecionar mensagens" pelo menu: entra no modo de seleção sem nenhuma marcada.
window.startChatSelection = () => {
    S.chatSelectionMode = true;
    S.chatSelectedMessageIds = new Set();
    import('./render.js').then(m => m.renderChatOnly());
};
