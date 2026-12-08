// Estado global do app: valores iniciais em window.* e o objeto S com o estado compartilhado.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

// Estado mutável compartilhado entre módulos (antes eram `let` no escopo único do app.js).
// Os globais currentUser, coupleId e coupleData continuam em window.
export const S = {
    nativePushInitialized: false,
    nativePushToken: '',
    firstEntryExperienceScheduled: false,
    firstEntryExperienceRunning: false,
    activeTab: 'home',
    unsubscribeSnapshot: null,
    unsubscribeMessages: null,
    chatMessages: [],
    chatRecentInitialized: false,
    chatHistoryCursor: null,
    chatHasMoreHistory: true,
    chatLoadingOlder: false,
    chatPreservePrependAnchor: false,
    chatAudioRecorder: null,
    nativeChatAudioRecording: false,
    chatAudioStream: null,
    chatAudioChunks: [],
    chatAudioStartedAt: 0,
    chatAudioTimer: null,
    chatAudioMimeType: '',
    chatInitialized: false,
    chatForceBottomOnOpen: false,
    chatEntryAnchorActive: false,
    chatEntryAnchorTimer: null,
    androidBackExitArmedAt: 0,
    chatUserAwayFromBottom: false,
    chatNewMessagesWhileAway: 0,
    chatRenderedMessageIds: new Set(),
    chatArchiveMessages: [],
    chatArchiveComplete: false,
    chatArchiveLoadingPromise: null,
    chatArchiveLoadedAt: 0,
    chatReactionPickerMessageId: null,
    chatSelectionMode: false,
    chatSelectedMessageIds: new Set(),
    chatMediaViewerIds: [],
    chatMediaViewerIndex: -1,
    quickGameCreating: false,
    quickGameLastNotifyAt: 0,
    chatUnreadCount: 0,
    chatSuppressNewMessageCounter: false,
    chatLastSeenAt: Number(localStorage.getItem('elo_chat_last_seen') || 0),
    chatReplyTo: null,
    chatEditingId: null,
    chatDraft: '',
    chatShouldKeepFocus: false,
    chatWasNearBottom: true,
    typingTimer: null,
    lastRelationshipRenderSignature: '',
    unsubscribeNotifications: null,
    unsubscribeMoments: null,
    // Bolsa (E2): vales ativos da subcoleção relationships/{id}/inventory.
    unsubscribeInventory: null,
    inventoryItems: [],
    inventoryCoupleId: '',
    momentsCache: [],
    momentsLoadedCoupleId: '',
    momentsOldestCursor: null,
    momentsHasMore: true,
    momentsHistoryLoaded: false,
    momentsLoadingOlder: false,
    socialView: 'list',
    chatView: 'list',       // aba Chat: 'list' (conversas), 'couple' ou 'friend'
    chatNextView: '',
    chatListQuery: '',
    chatListFilter: 'all',
    socialChatFriendId: '',
    socialChatMessages: [],
    unsubscribeSocialChat: null,
    socialChatReady: false,
    socialChatHistoryCursor: null,
    socialChatHasMore: true,
    socialChatLoadingOlder: false,
    socialScrollRestore: null,
    pushInitialized: false,
    foregroundPushInitialized: false,
    googlePhotoSyncedForCouple: '',
    inviteAutoJoinInProgress: false,
    chatReadSyncedAt: 0,
    chatInputFocused: false,
    storeSortMode: 'recommended',
    storeHighlight: 'novos',
};

// Estados Globais
window.currentUser = null;
window.coupleId = localStorage.getItem('elo_coupleId') || null;
window.coupleData = null;
window.activeTab = S.activeTab;
window.storeCategoryFilter = 'todos';
window.storeSearchQuery = '';
export const CHAT_INITIAL_LIMIT = 40;
export const CHAT_HISTORY_PAGE = 30;
export const chatMediaObjectUrls = new Map();
// V36.6 · arquivo completo do chat é carregado sob demanda para pesquisa e perfil do parceiro.
// V36.7 · modo de seleção estilo mensageiro e visualizador de mídia.
// V36.2.2: páginas antigas carregadas ao subir não são mensagens novas.
let presenceTimer = null;

// V35: Momentos deixam de baixar a galeria inteira de uma vez.
export const MOMENTS_PAGE_SIZE = 18;

// V34/V35 · Amizades entre Elos
export const SOCIAL_CHAT_INITIAL_LIMIT = 40;
export const SOCIAL_CHAT_HISTORY_PAGE = 30;

export const chatReadWritePending = new Set();
window.currentAvatarSeed = '';
