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
        // "Online" só aparece com o chat aberto: 1 escrita por minuto nesse caso, nenhuma fora dele.
        presenceHeartbeat = setInterval(() => {
            if (!document.hidden && window.activeTab === 'chat' && S.chatView === 'couple') writeMyPresence();
        }, 60000);
    }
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
