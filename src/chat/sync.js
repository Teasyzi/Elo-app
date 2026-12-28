// Sincronização do chat: migração legada, histórico, badge e leitura.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { getDocs, limit, onSnapshot, orderBy, query, startAfter, writeBatch } from 'firebase/firestore';
import { S } from '../core/state.js';
import { forceChatToLatestOnEntry } from './interactions.js';
import { chatCollection, mergeChatMessages, messageDoc, messagesFromDocs } from './messages.js';
import { writeMyPresence } from './presence.js';
import { renderChatOnly } from './render.js';
import { isNativeApp } from '../core/platform.js';
import { CHAT_HISTORY_PAGE, CHAT_INITIAL_LIMIT, chatReadWritePending } from '../core/state.js';
import { callEloLifecycle } from '../core/worker-client.js';
import { partnerUidOf } from '../notifications/center.js';
import { nativeNotificationActions } from '../notifications/config.js';
import { forgetChatMessages, mergeIntoHistoryCache, resetHistoryCache } from './history.js';
import { deletedFrom } from '../core/live-list.js';

// Runtime migration gate: relacionamentos atuais não devem sofrer escritas
// automáticas só por abrir o aplicativo. Migrações antigas só executam quando
// um marcador legado concreto ainda estiver presente no documento.
export const getLegacyMigrationState = (data = {}) => {
    // Schema 4+ é o modelo moderno. Migrações históricas M2/M3/M4
    // deixam de executar no runtime normal; permanecem apenas como
    // referência/ferramenta de manutenção documentada.
    if (Number(data?.schemaVersion || 0) >= 4) {
        return Object.freeze({ messages: false, economy: false, cleanup: false, any: false });
    }

    const users = data?.users || {};
    const userStates = Object.values(users);
    const hasLegacyMessages = !data?.messagesMigrated
        && Array.isArray(data?.messages)
        && data.messages.length > 0;
    const hasLegacyEconomy = 'coins' in (data?.stats || {})
        || userStates.some(user => typeof user?.coins !== 'number' || 'missionCoins' in (user || {}));
    const hasLegacyCleanup = 'logs' in data
        || !data?.streak
        || userStates.some(user =>
            typeof user?.checkedInToday !== 'boolean'
            || typeof user?.lastCheckInDate !== 'string'
        );
    return Object.freeze({
        messages: hasLegacyMessages,
        economy: hasLegacyEconomy,
        cleanup: hasLegacyCleanup,
        any: hasLegacyMessages || hasLegacyEconomy || hasLegacyCleanup
    });
};

// V37 · Migração de Elos antigos (economia, Chama e chat em array) feita pelo servidor.
let legacyMigrationRequestedFor = '';
export const runServerLegacyMigration = async () => {
    if (!coupleId || legacyMigrationRequestedFor === coupleId) return;
    legacyMigrationRequestedFor = coupleId;
    try {
        const r = await callEloLifecycle('elo.migrateLegacy', {});
        if (r.legacyMessages) console.info(`[Elo] ${r.legacyMessages} mensagens antigas migradas.`);
    } catch (e) {
        legacyMigrationRequestedFor = '';
        console.warn('Migração do Elo antigo:', e);
    }
};
const migrateLegacyMessages = async () => {
    if (coupleData && getLegacyMigrationState(coupleData).messages) await runServerLegacyMigration();
};

export const startChatSync = async () => {
    if (!coupleId) return;
    if (S.unsubscribeMessages) S.unsubscribeMessages();
    await migrateLegacyMessages();
    S.chatRecentInitialized = false;
    S.chatHistoryCursor = null;
    S.chatHasMoreHistory = true;
    S.chatLoadingOlder = false;
    S.chatMessages = [];
    S.chatRenderedMessageIds = new Set();
    S.chatArchiveMessages = [];
    S.chatArchiveComplete = false;
    S.chatArchiveLoadingPromise = null;
    S.chatArchiveLoadedAt = 0;
    resetHistoryCache();
    try {
        const q = query(chatCollection(), orderBy('timestamp', 'desc'), limit(CHAT_INITIAL_LIMIT));
        S.unsubscribeMessages = onSnapshot(q, snap => {
            const recent = messagesFromDocs(snap.docs).reverse();
            if (!S.chatRecentInitialized) {
                S.chatMessages = recent;
                S.chatHistoryCursor = snap.docs.length ? snap.docs[snap.docs.length - 1] : null;
                S.chatHasMoreHistory = snap.docs.length === CHAT_INITIAL_LIMIT;
                S.chatRecentInitialized = true;
            } else {
                // Mantém páginas antigas já abertas e aplica em tempo real somente à janela recente.
                S.chatMessages = mergeChatMessages(S.chatMessages, recent);
                forgetChatMessages(deletedFrom(snap, CHAT_INITIAL_LIMIT));
            }
            if (S.chatArchiveComplete) S.chatArchiveMessages = mergeChatMessages(S.chatArchiveMessages, recent);
            mergeIntoHistoryCache(recent);
            const latest = recent.filter(m => m.senderId !== currentUser.uid && m.timestamp > S.chatLastSeenAt);
            S.chatUnreadCount = latest.length;
            updateChatBadge();
            if (window.activeTab === 'chat' && S.chatView === 'couple') {
                markChatRead();
                renderChatOnly();
                if (S.chatForceBottomOnOpen) forceChatToLatestOnEntry();
            } else if (window.activeTab === 'chat' && S.chatView === 'list') renderChatOnly();
        }, err => console.warn('Sincronização do chat:', err));
    } catch (e) { console.warn('Chat sync:', e); }
};

window.loadOlderChatMessages = async () => {
    if (S.chatLoadingOlder || !S.chatHasMoreHistory || !S.chatHistoryCursor || !coupleId) return;
    S.chatLoadingOlder = true;
    S.chatUserAwayFromBottom = true;
    renderChatOnly();
    try {
        const q = query(chatCollection(), orderBy('timestamp', 'desc'), startAfter(S.chatHistoryCursor), limit(CHAT_HISTORY_PAGE));
        const snap = await getDocs(q);
        const older = messagesFromDocs(snap.docs).reverse();
        if (snap.docs.length) S.chatHistoryCursor = snap.docs[snap.docs.length - 1];
        if (snap.docs.length < CHAT_HISTORY_PAGE) S.chatHasMoreHistory = false;
        // Esta atualização veio da paginação do histórico, não do listener em tempo real.
        // Suprime apenas este render do contador de "novas mensagens".
        S.chatSuppressNewMessageCounter = true;
        S.chatMessages = mergeChatMessages(older, S.chatMessages);
    } catch (e) {
        console.warn('Histórico do chat:', e);
        showToast('Não foi possível carregar mensagens antigas.', 'error');
    } finally {
        S.chatLoadingOlder = false;
        // Só a paginação do histórico precisa compensar a altura adicionada acima.
        // Atualizações normais (uploads, reações, leitura etc.) preservam o scrollTop absoluto.
        S.chatPreservePrependAnchor = true;
        renderChatOnly();
        S.chatSuppressNewMessageCounter = false;
    }
};

export const updateChatBadge = () => {
    const nav = document.getElementById('nav-chat');
    if (!nav) return;
    let badge = nav.querySelector('.chat-unread-badge');
    if (!badge) {
        badge = document.createElement('span');
        badge.className = 'chat-unread-badge absolute -top-0.5 right-0 min-w-4 h-4 px-1 rounded-full bg-pink-600 text-white text-[8px] font-black items-center justify-center';
        nav.appendChild(badge);
    }
    const total = Number(S.chatUnreadCount || 0) + Number(window.eloSocialUnreadTotal?.() || 0);
    badge.textContent = total > 99 ? '99+' : String(total);
    badge.classList.toggle('hidden', !total);
    badge.classList.toggle('flex', !!total);
};
window.eloUpdateChatBadge = () => updateChatBadge();

export const markChatRead = () => {
    if (!currentUser) return;
    S.chatLastSeenAt = Date.now();
    localStorage.setItem('elo_chat_last_seen', String(S.chatLastSeenAt));
    S.chatUnreadCount = 0;
    updateChatBadge();
    // V37 · "Lido até" também vai para a nuvem (presence/{uid}), então o contador de
    // não lidas fica igual no celular, na web e depois de reinstalar.
    if (S.chatLastSeenAt - S.chatReadSyncedAt > 15000) {
        S.chatReadSyncedAt = S.chatLastSeenAt;
        writeMyPresence({ chatLastReadAt: S.chatLastSeenAt });
    }

    // A lista de mensagens exibida pela NotificationCompat.MessagingStyle é mantida
    // no Android. Sempre que o Chat é efetivamente visualizado, limpamos essa fila
    // nativa para que a próxima notificação comece apenas pela nova mensagem.
    if (isNativeApp && nativeNotificationActions?.dismissConversation && coupleId) {
        const senderUid = partnerUidOf();
        if (senderUid) nativeNotificationActions.dismissConversation({coupleId, senderUid}).catch(()=>{});
    }

    const unread = S.chatMessages
        .filter(m =>
            m.senderId !== currentUser.uid &&
            !m.readBy?.[currentUser.uid] &&
            !chatReadWritePending.has(m.id)
        )
        .slice(-30);

    if (!unread.length) return;

    const batch = writeBatch(db);
    unread.forEach(m => {
        chatReadWritePending.add(m.id);
        batch.update(messageDoc(m.id), { [`readBy.${currentUser.uid}`]: true });
    });

    batch.commit()
        .catch(()=>{})
        .finally(()=>unread.forEach(m=>chatReadWritePending.delete(m.id)));
};
