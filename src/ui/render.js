// Renderização das abas (updateUI): cabeçalho, navegação e montagem da aba ativa.
// Extraído de src/app.js na Etapa 4; o HTML de cada aba foi para src/ui/tabs/ na Etapa 5.

import { S } from '../core/state.js';
import { renderChatOnly } from '../chat/render.js';
import { syncSocialSummaries } from '../chat/chat-list.js';
import { updateChatBadge } from '../chat/sync.js';
import { defaultCharacter } from '../elo/membership.js';
import { updateNotificationDot } from '../notifications/center.js';
import { getGameDateKey, startDailyQuestTimer, stopDailyQuestTimer } from '../quests/daily-quests.js';
import { centerActiveStoreCategory } from '../store/store-ui.js';
import { startHomeStreakCountdown, stopHomeStreakCountdown } from '../streak/countdown.js';
import { getStreakData } from '../streak/streak.js';
import { getSpendableCoins } from '../core/progress.js';
import { renderHomeTab } from './tabs/home.js';
import { renderStoreTab } from './tabs/store.js';
import { renderQuestsTab } from './tabs/quests.js';
import { renderFriendsTab } from './tabs/friends.js';
import { renderInventoryTab } from './tabs/inventory.js';
import { flameTier, maybeCelebrateFlame } from '../streak/flame.js';
import { queueDomTune } from './fluidity.js';
import { patchHTML } from './patch-dom.js';

// O HTML de cada aba vem de src/ui/tabs/<aba>.js (Etapa 5). O chat tem render próprio.
const TAB_RENDERERS = { home: renderHomeTab, store: renderStoreTab, quests: renderQuestsTab, friends: renderFriendsTab, inventory: renderInventoryTab };

// Aba que está desenhada em #main-content. O chat desenha a própria tela e zera isto.
let drawnTab = '';

export const updateUI = () => {
    document.body.dataset.eloTab = S.activeTab;
    if (!coupleData) return;
    const { stats = {}, users = {} } = coupleData;
    const myData = users[currentUser.uid] || { name: 'Eu', character: defaultCharacter(), checkedInToday: false };
    const streak = getStreakData(coupleData);
    const today = getGameDateKey();
    const myCheckedToday = myData.lastCheckInDate === today;
    const uids = Object.keys(users);
    const partnerUid = uids.find(id => id !== currentUser.uid);
    const partnerData = partnerUid ? users[partnerUid] : null;

    // Header Setup
    const hAvatar = document.getElementById('header-avatar');
    const hInitial = document.getElementById('header-initial');
    const hCharacter = document.getElementById('header-character');
    // V37 · Etapa 5: o personagem do Elo vem primeiro; depois a foto da conta; por último a inicial.
    const charKey = myData.character ? JSON.stringify(myData.character) : '';
    const headerMode = charKey && hCharacter && typeof window.renderAvatar === 'function' ? 'character'
        : myData.photoUrl && hAvatar.dataset.failed !== myData.photoUrl ? 'photo' : 'initial';
    hCharacter?.classList.toggle('hidden', headerMode !== 'character');
    hAvatar.classList.toggle('hidden', headerMode !== 'photo');
    hInitial.classList.toggle('hidden', headerMode !== 'initial');
    if (headerMode === 'character' && hCharacter.dataset.key !== charKey) {
        hCharacter.dataset.key = charKey;
        hCharacter.innerHTML = window.renderAvatar(myData.character, currentUser.uid);
    }
    if (headerMode === 'photo' && hAvatar.getAttribute('src') !== myData.photoUrl) {
        hAvatar.onerror = () => { hAvatar.dataset.failed = myData.photoUrl; updateUI(); };
        hAvatar.src = myData.photoUrl;
    }
    if (headerMode === 'initial') {
        const initial = String(myData.name || '?').charAt(0).toUpperCase();
        if (hInitial.textContent !== initial) hInitial.textContent = initial;
    }

    // Chama viva: cor do foguinho do cabeçalho e a comemoração quando a chama muda de cor.
    window.__eloStreak = streak;
    const headerFire = document.querySelector('#main-header .ph-fire');
    if (headerFire) headerFire.style.color = streak.current ? flameTier(streak.current).color : '';
    maybeCelebrateFlame(streak);

    const headerName=document.getElementById('header-name');
    const headerCoins=document.getElementById('header-coins');
    const headerStreak=document.getElementById('header-streak');
    const nextCoins=String(getSpendableCoins(coupleData,currentUser.uid));
    const nextStreak=String(streak.current||0);
    if(headerName?.textContent!==myData.name) headerName.textContent=myData.name;
    if(headerCoins?.textContent!==nextCoins) headerCoins.textContent=nextCoins;
    if(headerStreak?.textContent!==nextStreak) headerStreak.textContent=nextStreak;

    document.querySelectorAll('.nav-btn').forEach(b => {
        const active = b.id === `nav-${S.activeTab}`;
        b.classList.toggle('text-pink-400',active);
        b.classList.toggle('elo-nav-active',active);
        b.classList.toggle('text-slate-500',!active);
    });

    const main = document.getElementById('main-content');
    let html = '';

    const ctx = { stats, users, myData, streak, today, myCheckedToday, uids, partnerUid, partnerData };
    syncSocialSummaries();
    if (S.activeTab === 'chat') {
        // O chat tem renderização própria e persistente. Não montamos uma tela temporária
        // antes dele, evitando flicker, salto de scroll e trabalho duplicado no iPhone.
        drawnTab = '';
        renderChatOnly();
        updateChatBadge();
        updateNotificationDot();
        return;
    }
    const renderTab = TAB_RENDERERS[S.activeTab];
    if (renderTab) {
        const tabHtml = renderTab(ctx);
        if (tabHtml === null) return; // o chat social atualiza o próprio DOM
        html = tabHtml;
    }

    // Enquanto o usuário está no chat, preserve o DOM do composer. Alterações do
    // documento do relacionamento (sinergia, typing, chama etc.) não devem recriar
    // o textarea e interromper a digitação.
    if (window.activeTab === 'chat' && main.querySelector('.elo-chat-shell') && document.getElementById('chat-input')) {
        updateChatBadge();
        updateNotificationDot();
        setTimeout(renderChatOnly, 0);
        return;
    }
    if (drawnTab === S.activeTab && main.firstElementChild) { patchHTML(main, html); queueDomTune(); }
    else main.innerHTML = html;
    drawnTab = S.activeTab;
    if (window.activeTab === 'quests') startDailyQuestTimer(); else stopDailyQuestTimer();
    if (window.activeTab === 'home') startHomeStreakCountdown(); else stopHomeStreakCountdown();
    if (window.activeTab === 'store') centerActiveStoreCategory(false);
    updateChatBadge();
    updateNotificationDot();
    if (window.activeTab === 'chat') setTimeout(renderChatOnly, 0);
};
