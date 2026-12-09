// Presença do parceiro: online, digitando e leitura.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { updateChatPresenceOnly } from './interactions.js';
import { updateChatBadge } from './sync.js';

let lastTypingState = false;
let lastTypingWriteAt = 0;

// V37 · Presença (digitando/online) vive em relationships/{id}/presence/{uid}.
// Antes ficava no documento principal: cada "digitando…" fazia o parceiro baixar
// o Elo inteiro e disputava as transações de compras e missões.
const presenceDocRef = uid => doc(db, 'relationships', coupleId, 'presence', uid);
let partnerPresence = null, partnerPresenceUid = '', unsubscribePresence = null, presenceHeartbeat = null;
export const writeMyPresence = (fields = {}) => {
    if (!coupleId || !currentUser) return Promise.resolve();
    return setDoc(presenceDocRef(currentUser.uid), { lastSeen: Date.now(), ...fields }, { merge: true }).catch(() => {});
};
// Compatível com parceiro em versão antiga, que ainda grava em users.{uid}.
export const effectivePartnerPresence = partner => {
    const legacySeen = Number(partner?.lastSeen || 0), modernSeen = Number(partnerPresence?.lastSeen || 0);
    const useModern = !!partnerPresence && modernSeen >= legacySeen;
    const lastSeen = Math.max(legacySeen, modernSeen);
    const typing = !!(useModern ? partnerPresence.typing : partner?.typing) && Date.now() - lastSeen < 30000;
    return { typing, lastSeen, online: !!lastSeen && Date.now() - lastSeen < 90000 };
};
export const stopPresenceSync = () => {
    if (unsubscribePresence) { unsubscribePresence(); unsubscribePresence = null; }
    clearInterval(presenceHeartbeat); presenceHeartbeat = null;
    clearInterval(chatOpenWatcher); chatOpenWatcher = null;
    chatOpenNow = false;
    partnerPresence = null; partnerPresenceUid = '';
};
let chatReadRestoredFor = '';
const restoreChatReadState = async () => {
    const key = `${coupleId}|${currentUser?.uid}`;
    if (!coupleId || !currentUser || chatReadRestoredFor === key) return;
    chatReadRestoredFor = key;
    try {
        const snap = await getDoc(presenceDocRef(currentUser.uid));
        const cloudReadAt = Number(snap.data()?.chatLastReadAt || 0);
        S.chatReadSyncedAt = Math.max(S.chatReadSyncedAt, cloudReadAt);
        if (cloudReadAt > S.chatLastSeenAt) {
            S.chatLastSeenAt = cloudReadAt;
            localStorage.setItem('elo_chat_last_seen', String(S.chatLastSeenAt));
            S.chatUnreadCount = S.chatMessages.filter(m => m.senderId !== currentUser.uid && m.timestamp > S.chatLastSeenAt).length;
            updateChatBadge();
        }
    } catch (e) { chatReadRestoredFor = ''; console.warn('Leitura do chat na nuvem:', e); }
};
export const ensurePresenceSync = () => {
    if (!coupleId || !currentUser) return;
    restoreChatReadState();
    const partnerUid = Object.keys(coupleData?.users || {}).find(id => id !== currentUser.uid) || '';
    if (partnerUid && partnerUid !== partnerPresenceUid) {
        if (unsubscribePresence) unsubscribePresence();
        partnerPresenceUid = partnerUid; partnerPresence = null;
        unsubscribePresence = onSnapshot(presenceDocRef(partnerUid), snap => {
            partnerPresence = snap.exists() ? snap.data() : null;
            updateChatPresenceOnly();
        }, err => console.warn('Presença do parceiro:', err));
    }
    if (!presenceHeartbeat) {
        // "Online" e "com o chat aberto" só com o chat do casal na tela: 1 escrita a cada 30 s nesse
        // caso, nenhuma fora dele. O Worker lê chatOpenAt e não manda push de mensagem para quem
        // está com a conversa aberta (V37); o sinal vale por 50 s, então some sozinho se o app morrer.
        presenceHeartbeat = setInterval(() => syncChatOpen(true), 30000);
        chatOpenWatcher = setInterval(() => syncChatOpen(false), 2000);
    }
};

// ---------- Chat aberto (V37) ----------
let chatOpenNow = false, chatOpenWatcher = null, chatOpenRejected = false;
const isCoupleChatOnScreen = () => !document.hidden && window.activeTab === 'chat' && S.chatView === 'couple';
// Se as Rules do servidor ainda não aceitarem chatOpenAt, grava só o "online" como antes.
const writeChatOpen = at => {
    if (!coupleId || !currentUser) return;
    if (chatOpenRejected) { if (at) writeMyPresence(); return; }
    setDoc(presenceDocRef(currentUser.uid), { lastSeen: Date.now(), chatOpenAt: at }, { merge: true })
        .catch(e => { if (e?.code === 'permission-denied') { chatOpenRejected = true; if (at) writeMyPresence(); } });
};
const syncChatOpen = heartbeat => {
    if (!coupleId || !currentUser) return;
    const open = isCoupleChatOnScreen();
    if (open === chatOpenNow && !(open && heartbeat)) return;
    const opened = open && !chatOpenNow;
    chatOpenNow = open;
    writeChatOpen(open ? Date.now() : 0);
    if (opened) clearChatNotifications();
};
document.addEventListener('visibilitychange', () => syncChatOpen(false));
window.addEventListener('pagehide', () => { if (chatOpenNow) { chatOpenNow = false; writeChatOpen(0); } });
// Abriu a conversa: tira da central as notificações de mensagem já vistas (como o WhatsApp).
export const clearChatNotifications = () => {
    try {
        navigator.serviceWorker?.getRegistration?.().then(reg => reg?.getNotifications?.({ tag: `elo-chat-${coupleId}` }))
            .then(list => (list || []).forEach(n => n.close())).catch(() => {});
    } catch (_) { /* sem service worker */ }
};

export const setTyping = (value) => {
    if (!coupleId || !currentUser) return;

    const next = !!value;
    clearTimeout(S.typingTimer);

    const now = Date.now();
    const shouldWrite =
        next !== lastTypingState ||
        (next && now - lastTypingWriteAt > 12000);

    if (shouldWrite) {
        lastTypingState = next;
        lastTypingWriteAt = now;

        writeMyPresence({typing: next});
    }

    if (next) {
        S.typingTimer = setTimeout(() => {
            lastTypingState = false;
            lastTypingWriteAt = Date.now();

            writeMyPresence({typing: false});
        }, 2500);
    }
};
