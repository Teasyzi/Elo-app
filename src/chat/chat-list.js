// Lista de conversas (V37 · Etapa 5): a aba Chat abre a lista no padrão WhatsApp.
// "Seu amor" fica fixo no topo; abaixo, os Elos amigos pela última mensagem.
// S.chatView: 'list' (lista), 'couple' (chat do casal) ou 'friend' (chat com um Elo amigo).
//
// Resumo de cada conversa com amigos: eloSocialChats/{a__b} guarda lastMessage, lastAt,
// lastSenderCoupleId, lastSenderName e readBy.{uid} ("lido até", por pessoa).
// Um listener por amigo (poucos); a contagem de não lidas usa count() só quando há novidade.

import { db } from '../core/firebase.js';
import { collection, doc, getCountFromServer, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { S } from '../core/state.js';
import { escapeHTML } from '../ui/html.js';
import { chatMessagePreviewText } from './messages.js';
import { effectivePartnerPresence } from './presence.js';
import { chatPartnerAvatarHTML } from './chat-header.js';
import { couplePortrait } from '../social/social-cards.js';
import { flameTier } from '../streak/flame.js';

export const isCoupleChatOpen = () => window.activeTab === 'chat' && S.chatView === 'couple';
window.eloCoupleChatOpen = isCoupleChatOpen;

const socialChatId = friendId => [String(window.coupleId), String(friendId)].sort().join('__');

// ----- Resumos das conversas com amigos -----
const summaries = {};      // friendId → dados do doc eloSocialChats
const unreadCounts = {};   // friendId → número (ou null enquanto conta)
const listeners = new Map();
let listenSig = '';

const friendIds = () => Object.keys(window.coupleData?.social?.friends || {});
const myUid = () => window.currentUser?.uid;

const isFriendUnread = id => {
    const s = summaries[id];
    if (!s?.lastAt || s.lastSenderCoupleId === window.coupleId) return false;
    if (S.chatView === 'friend' && S.socialChatFriendId === id && window.activeTab === 'chat') return false;
    return Number(s.lastAt) > Number(s.readBy?.[myUid()] || 0);
};
window.eloSocialUnreadTotal = () => socialUnreadTotal();
export const socialUnreadTotal = () => friendIds().reduce((n, id) => n + (isFriendUnread(id) ? Math.max(1, Number(unreadCounts[id] || 1)) : 0), 0);

const refreshUnreadCount = async id => {
    if (!isFriendUnread(id)) { unreadCounts[id] = 0; return; }
    const since = Number(summaries[id]?.readBy?.[myUid()] || 0);
    try {
        const snap = await getCountFromServer(query(collection(db, 'eloSocialChats', socialChatId(id), 'messages'), where('timestamp', '>', since)));
        unreadCounts[id] = Math.min(99, snap.data().count || 1);
    } catch (_) { unreadCounts[id] = 1; }
    onSummariesChanged();
};

const onSummariesChanged = () => {
    window.eloUpdateChatBadge?.();
    if (window.activeTab === 'chat' && S.chatView === 'list') renderChatList();
};

export const syncSocialSummaries = () => {
    const ids = friendIds();
    const sig = `${window.coupleId}|${myUid()}|${ids.sort().join(',')}`;
    if (sig === listenSig) return;
    listenSig = sig;
    for (const [id, off] of listeners) if (!ids.includes(id)) { off(); listeners.delete(id); delete summaries[id]; delete unreadCounts[id]; }
    if (!window.coupleId || !myUid()) return;
    ids.forEach(id => {
        if (listeners.has(id)) return;
        const off = onSnapshot(doc(db, 'eloSocialChats', socialChatId(id)), snap => {
            const before = summaries[id]?.lastAt;
            summaries[id] = snap.exists() ? snap.data() : null;
            if (isFriendUnread(id) && (before !== summaries[id]?.lastAt || unreadCounts[id] === undefined)) refreshUnreadCount(id);
            else if (!isFriendUnread(id)) unreadCounts[id] = 0;
            onSummariesChanged();
        }, () => { summaries[id] = null; });
        listeners.set(id, off);
    });
};

// Fim da sessão. Sem isto, quem saía e entrava de novo ficava sem as novidades das conversas com amigos.
export const stopSocialSummaries = () => {
    for (const off of listeners.values()) off();
    listeners.clear();
    listenSig = '';
    for (const known of [summaries, unreadCounts]) for (const id of Object.keys(known)) delete known[id];
};

// Marca a conversa com o amigo como lida por esta pessoa (no máximo a cada 10 s).
const readSyncedAt = {};
export const markSocialChatRead = (friendId, force = false) => {
    if (!friendId || !window.coupleId || !myUid()) return;
    const now = Date.now();
    const s = summaries[friendId];
    if (!force && now - (readSyncedAt[friendId] || 0) < 10000) return;
    if (s && Number(s.readBy?.[myUid()] || 0) >= Number(s.lastAt || 0) && !force) return;
    readSyncedAt[friendId] = now;
    unreadCounts[friendId] = 0;
    if (s) s.readBy = { ...(s.readBy || {}), [myUid()]: now };
    setDoc(doc(db, 'eloSocialChats', socialChatId(friendId)), { members: [window.coupleId, friendId], readBy: { [myUid()]: now } }, { merge: true }).catch(() => {});
    window.eloUpdateChatBadge?.();
};
export const noteSocialMessageSent = (friendId, patch) => {
    summaries[friendId] = { ...(summaries[friendId] || {}), ...patch };
};

// ----- Formatação -----
const hm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const listTime = t => {
    if (!t) return '';
    const d = new Date(Number(t)); const now = new Date();
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 86400000);
    if (diff <= 0) return hm(t);
    if (diff === 1) return 'Ontem';
    if (diff < 7) return d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
};

const coupleRow = () => {
    const users = window.coupleData?.users || {};
    const partnerUid = Object.keys(users).find(id => id !== myUid());
    const partner = partnerUid ? users[partnerUid] : null;
    const presence = effectivePartnerPresence(partner);
    const last = [...S.chatMessages].reverse().find(m => !m.deleted && !m.deletedForAll);
    const mine = last && last.senderId === myUid();
    const unread = Number(S.chatUnreadCount || 0);
    const streak = Number(window.__eloStreak?.current || 0);
    const preview = presence.typing
        ? '<span class="is-live">digitando…</span>'
        : last ? `${mine ? '<i class="ph-bold ph-checks"></i> ' : ''}${escapeHTML(chatMessagePreviewText(last)).slice(0, 120)}` : 'Toque para conversar';
    return {
        name: partner?.name || 'Seu amor', at: Number(last?.timestamp || 0), unread,
        html: `<button class="elo-chat-row is-love ${unread ? 'is-unread' : ''}" data-click="openCoupleChat()" data-name="${escapeHTML((partner?.name || 'seu amor').toLowerCase())}">
            <span class="elo-chat-row-avatar">${chatPartnerAvatarHTML(partner, partnerUid)}${presence.online ? '<i class="elo-chat-row-online"></i>' : ''}</span>
            <span class="elo-chat-row-main">
                <span class="elo-chat-row-top"><b>${escapeHTML(partner?.name || 'Seu amor')} <span class="elo-chat-row-heart">💗</span></b><time>${escapeHTML(listTime(last?.timestamp))}</time></span>
                <span class="elo-chat-row-bottom"><span class="elo-chat-row-preview">${preview}</span>${streak ? `<span class="elo-chat-row-flame" style="color:${flameTier(streak).color}">🔥${streak}</span>` : ''}${unread ? `<span class="elo-chat-row-badge">${unread > 99 ? '99+' : unread}</span>` : ''}</span>
            </span>
        </button>`
    };
};

const friendRow = (id, friend) => {
    const s = summaries[id] || {};
    const card = S.socialCards?.[id] || { people: [] };
    const unread = isFriendUnread(id) ? Math.max(1, Number(unreadCounts[id] || 1)) : 0;
    const mine = s.lastSenderCoupleId === window.coupleId;
    const name = friend.displayName || card.displayName || 'Elo amigo';
    const preview = s.lastMessage
        ? `${mine ? 'Vocês: ' : (s.lastSenderName ? `${escapeHTML(String(s.lastSenderName).split(' & ')[0])}: ` : '')}${escapeHTML(String(s.lastMessage))}`
        : 'Toque para conversar';
    return {
        name, at: Number(s.lastAt || s.updatedAt || 0), unread,
        html: `<button class="elo-chat-row ${unread ? 'is-unread' : ''}" data-click="openSocialChat('${escapeHTML(id)}')" data-name="${escapeHTML(name.toLowerCase())}">
            <span class="elo-chat-row-avatar is-pair">${couplePortrait(card, 'sm')}</span>
            <span class="elo-chat-row-main">
                <span class="elo-chat-row-top"><b>${escapeHTML(name)}</b><time>${escapeHTML(listTime(s.lastAt || 0))}</time></span>
                <span class="elo-chat-row-bottom"><span class="elo-chat-row-preview">${preview}</span>${unread ? `<span class="elo-chat-row-badge">${unread > 99 ? '99+' : unread}</span>` : ''}</span>
            </span>
        </button>`
    };
};

export const renderChatList = () => {
    if (window.activeTab !== 'chat' || S.chatView !== 'list') return;
    const main = document.getElementById('main-content'); if (!main) return;
    document.body.dataset.eloChatView = 'list';
    syncSocialSummaries();
    const q = String(S.chatListQuery || '').trim().toLowerCase();
    const onlyUnread = S.chatListFilter === 'unread';
    const love = coupleRow();
    const friends = Object.entries(window.coupleData?.social?.friends || {}).map(([id, f]) => friendRow(id, f || {}))
        .sort((a, b) => (b.at - a.at) || a.name.localeCompare(b.name, 'pt-BR'));
    const keep = r => (!onlyUnread || r.unread) && (!q || r.name.toLowerCase().includes(q));
    const unreadTotal = (love.unread ? 1 : 0) + friends.filter(f => f.unread).length;
    const shownFriends = friends.filter(keep);
    const oldInput = document.getElementById('elo-chats-q');
    const hadFocus = document.activeElement === oldInput;
    const caret = oldInput?.selectionStart;
    main.innerHTML = `<div class="elo-chats">
        <div class="elo-chats-head"><h2>Conversas</h2></div>
        <label class="elo-chats-search"><i class="ph-bold ph-magnifying-glass"></i><input id="elo-chats-q" type="search" placeholder="Pesquisar" value="${escapeHTML(S.chatListQuery || '')}" data-input="setChatListQuery(this.value)" autocomplete="off"></label>
        <div class="elo-chats-chips">
            <button class="${onlyUnread ? '' : 'on'}" data-click="setChatListFilter('all')">Tudo</button>
            <button class="${onlyUnread ? 'on' : ''}" data-click="setChatListFilter('unread')">Não lidas${unreadTotal ? ` <span>${unreadTotal}</span>` : ''}</button>
        </div>
        <div class="elo-chats-list">
            ${keep(love) ? love.html : ''}
            ${friends.length ? `${shownFriends.length ? `<p class="elo-chats-label">Elos amigos</p>${shownFriends.map(f => f.html).join('')}` : ''}` : `<button class="elo-chats-invite" data-click="switchTab('friends')"><span>🤝</span><span><b>Converse com outros casais</b><small>Adicione um Elo amigo pelo código e conversem por aqui.</small></span><i class="ph-bold ph-caret-right"></i></button>`}
            ${(!keep(love) && !shownFriends.length) ? `<p class="elo-chats-empty">${onlyUnread ? 'Nenhuma conversa não lida 🎉' : 'Nada encontrado.'}</p>` : ''}
        </div>
    </div>`;
    if (hadFocus) {
        const input = document.getElementById('elo-chats-q');
        input?.focus({ preventScroll: true });
        try { if (caret != null) input.setSelectionRange(caret, caret); } catch (_) {}
    }
};

window.setChatListQuery = value => { S.chatListQuery = String(value || '').slice(0, 60); renderChatList(); };
window.setChatListFilter = value => { S.chatListFilter = value === 'unread' ? 'unread' : 'all'; renderChatList(); };

// Abre o chat do casal (da lista, da Home, de uma notificação…).
window.openCoupleChat = () => {
    if (window.activeTab !== 'chat') { S.chatNextView = 'couple'; window.switchTab?.('chat'); return; }
    window.eloEnterChatView?.('couple');
};

// Para testar no Sandbox (console), sem gravar nada: eloTestChatSummaries({ friendId: { lastMessage, lastAt, lastSenderCoupleId, lastSenderName, readBy } }, { friendId: 3 })
window.eloTestChatSummaries = (map = {}, counts = {}) => {
    Object.assign(summaries, map); Object.assign(unreadCounts, counts);
    onSummariesChanged();
};
