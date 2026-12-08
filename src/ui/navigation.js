// Navegação entre abas.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { markInteractionBusy, queueDomTune } from './fluidity.js';
import { S } from '../core/state.js';
import { forceChatToLatestOnEntry } from '../chat/interactions.js';
import { renderChatOnly } from '../chat/render.js';
import { markChatRead } from '../chat/sync.js';
import { syncNativeChatVisibility } from '../notifications/native-push.js';
import { stopDailyQuestTimer } from '../quests/daily-quests.js';
import { updateUI } from './render.js';
import { renderChatList } from '../chat/chat-list.js';

const stopSocialChat = () => {
    if (S.unsubscribeSocialChat) { S.unsubscribeSocialChat(); S.unsubscribeSocialChat = null; }
    S.socialView='list';S.socialChatFriendId='';S.socialChatMessages=[];S.socialChatReady=false;S.socialChatHistoryCursor=null;S.socialChatHasMore=true;S.socialChatLoadingOlder=false;S.socialScrollRestore=null;
};

// Troca o que a aba Chat mostra: lista de conversas, chat do casal ou chat com um Elo amigo.
window.eloEnterChatView = view => {
    S.chatView = view; document.body.dataset.eloChatView = view;
    document.getElementById('elo-chat-menu')?.remove();
    window.closeChatEmojiPanel?.();
    if (view !== 'friend' && S.socialChatFriendId) stopSocialChat();
    if (view === 'couple') { S.chatUnreadMarkerAt=S.chatLastSeenAt||0; S.chatUnreadMarkerUntil=Date.now(); S.chatForceBottomOnOpen=true; S.chatUserAwayFromBottom=false; S.chatNewMessagesWhileAway=0; markChatRead(); }
    else S.chatUnreadMarkerAt = 0;
    syncNativeChatVisibility();
    if (window.activeTab !== 'chat') return;
    const main = document.getElementById('main-content');
    if (main) { main.innerHTML = ''; main.scrollTop = 0; }
    if (view === 'list') { renderChatList(); return; }
    renderChatOnly();
    if (view === 'couple') forceChatToLatestOnEntry();
};

const eloTabScrollPositions = {};
window.switchTab = (tab) => {
    const main = document.getElementById('main-content');
    main?.setAttribute('data-elo-fluid-tab', tab || 'home');
    markInteractionBusy(170);
    requestAnimationFrame(queueDomTune);
    if (tab === S.activeTab) return;
    if (main && S.activeTab !== 'chat') eloTabScrollPositions[S.activeTab] = main.scrollTop || 0;
    if (tab !== 'quests') stopDailyQuestTimer();
    if (main) main.classList.add('elo-tab-changing');
    if (tab === 'chat' && S.activeTab && S.activeTab !== 'chat') S.chatReturnTab = S.activeTab;
    if (tab === 'chat') { S.chatView = S.chatNextView || 'list'; S.chatNextView = ''; document.body.dataset.eloChatView = S.chatView; }
    S.activeTab = tab; window.activeTab = tab; document.body.dataset.eloTab = tab;
    if (tab !== 'chat') document.getElementById('elo-chat-menu')?.remove();
    syncNativeChatVisibility();
    // Faixa "N mensagens não lidas": guarda até onde a pessoa tinha lido antes de abrir.
    const coupleOpen = tab === 'chat' && S.chatView === 'couple';
    if(coupleOpen){S.chatUnreadMarkerAt=S.chatLastSeenAt||0;S.chatUnreadMarkerUntil=Date.now();}else S.chatUnreadMarkerAt=0;
    if(coupleOpen){S.chatForceBottomOnOpen=true;S.chatUserAwayFromBottom=false;S.chatNewMessagesWhileAway=0;markChatRead();}
    if(tab!=='chat' && S.socialChatFriendId) stopSocialChat();
    updateUI();
    requestAnimationFrame(() => {
        if (main) { main.classList.remove('elo-tab-changing'); main.classList.add('elo-tab-enter'); setTimeout(()=>main.classList.remove('elo-tab-enter'),220); }
        if(tab==='chat') {
            renderChatOnly();
            if (S.chatView === 'couple') forceChatToLatestOnEntry();
        } else if (main) {
            const savedTop = Number(eloTabScrollPositions[tab] || 0);
            requestAnimationFrame(()=>{ main.scrollTop = savedTop; });
        }
    });
};

// Botão "Chama" do cabeçalho: vai para o Início e centraliza o card da Chama.
window.eloGoToStreakCard = () => {
    window.switchTab('home');
    setTimeout(() => document.getElementById('elo-streak-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
};
