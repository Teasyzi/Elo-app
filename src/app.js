// Elo · inicialização. Os domínios vivem em src/<domínio>/; este arquivo carrega todos eles
// (o que registra as funções em window.* usadas pelo HTML) e executa, na ordem original do
// antigo app.js, os passos de inicialização: listeners globais, primeiro render e o fluxo de login.

import './core/platform.js';
import './notifications/config.js';
import './core/version.js';
import './core/state.js';
import './core/utils.js';
import './store/catalog.js';
import './ui/toast.js';
import './quests/daily-quests.js';
import './streak/countdown.js';
import './profile/avatar.js';
import './elo/invite.js';
import './streak/streak.js';
import './elo/membership.js';
import './core/auth.js';
import './themes/themes.js';
import './themes/chat-appearance.js';
import './profile/profile.js';
import './ui/dialogs.js';
import './core/people.js';
import './core/worker-client.js';
import './store/store.js';
import './chat/gifts.js';
import './store/vouchers.js';
import './chat/messages.js';
import './chat/sync.js';
import './chat/presence.js';
import './chat/actions.js';
import './chat/media.js';
import './chat/audio.js';
import './chat/attachments.js';
import './chat/composer.js';
import './chat/interactions.js';
import './chat/media-viewer.js';
import './chat/render.js';
import './notifications/center.js';
import './notifications/native-push.js';
import './notifications/onboarding.js';
import './core/progress.js';
import './quests/quests.js';
import './social/social.js';
import './ui/navigation.js';
import './store/store-ui.js';
import './ui/html.js';
import './elo/couple.js';
import './home/extras.js';
import './home/achievements.js';
import './ui/modal.js';
import './games/daily-question.js';
import './games/quick-game.js';
import './recanto/index.js';
import './moments/moments.js';
import './chat/search.js';
import './chat/partner-profile.js';
import './ui/render.js';
import './core/sync.js';

import { androidEntryReady } from './android/update-gate.js';
import { auth } from './core/firebase.js';
import { onAuthStateChanged } from 'firebase/auth';
import { S } from './core/state.js';
import { closeChatProfileFromHistory } from './chat/partner-profile.js';
import { syncChatVisualViewport } from './chat/render.js';
import './ui/keyboard.js';
import { updateGoogleAccountUI } from './core/auth.js';
import { isNativeApp } from './core/platform.js';
import { setupSync } from './core/sync.js';
import { inviteCode, updateInviteUI } from './elo/invite.js';
import { restoreCoupleFromProfile } from './elo/membership.js';
import { loadNotificationPrefs } from './notifications/center.js';
import { nativeNotificationActions } from './notifications/config.js';
import { consumeDeferredNativeAction, consumeNativeNotificationAction, consumePendingNativeNotification, initNativePush, syncNativeChatVisibility } from './notifications/native-push.js';
import { refreshDailyQuests, startDailyQuestTimer, stopDailyQuestTimer } from './quests/daily-quests.js';
import { startHomeStreakCountdown, stopHomeStreakCountdown } from './streak/countdown.js';
import { reapplyPersistedTheme, restoreCloudAppearanceEntitlements } from './themes/themes.js';
import { installActionDelegation } from './ui/actions.js';

// Etapa 5 · Cliques, digitação e Enter do HTML (data-click, data-input, data-change, data-enter)
// passam por um único listener, antes de qualquer tela ser desenhada.
installActionDelegation();

refreshDailyQuests();
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        stopDailyQuestTimer();
        stopHomeStreakCountdown();
    } else {
        if (window.activeTab === 'quests') startDailyQuestTimer();
        if (window.activeTab === 'home') startHomeStreakCountdown();
    }
});
updateInviteUI();
window.addEventListener('pageshow', () => setTimeout(reapplyPersistedTheme, 80));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(reapplyPersistedTheme, 80); });
applyEloTheme();
if(window.visualViewport){visualViewport.addEventListener('resize',syncChatVisualViewport,{passive:true});visualViewport.addEventListener('scroll',syncChatVisualViewport,{passive:true});}
window.addEventListener('resize',syncChatVisualViewport,{passive:true});
syncChatVisualViewport();

if (isNativeApp) {
    document.addEventListener('visibilitychange', syncNativeChatVisibility);
    window.addEventListener('blur', () => {
        if (nativeNotificationActions?.setChatActive) nativeNotificationActions.setChatActive({active:false, coupleId:coupleId || ''}).catch(()=>{});
    });
    window.addEventListener('focus', () => {
        syncNativeChatVisibility();
        consumeNativeNotificationAction().catch(()=>{});
        consumeDeferredNativeAction().catch(()=>{});
    });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            consumeNativeNotificationAction().catch(()=>{});
            consumeDeferredNativeAction().catch(()=>{});
        }
    });
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('generic-modal'))closeGenericModal();});
window.addEventListener('popstate',()=>{
    const modal=document.getElementById('generic-modal');
    if(modal?.dataset?.eloModal==='chat-profile') closeChatProfileFromHistory();
});

// Auth Loop — Google obrigatório, sem login anônimo.
onAuthStateChanged(auth, async (u) => {
    await androidEntryReady;
    if (auth.currentUser !== u) return;
    currentUser = u || null;
    S.firstEntryExperienceScheduled = false;
    S.firstEntryExperienceRunning = false;
    const finishBoot = () => {
        const boot=document.getElementById('loading-screen');
        if(!boot)return;
        boot.classList.add('opacity-0','pointer-events-none');
        setTimeout(()=>boot.classList.add('hidden'),220);
    };
    updateGoogleAccountUI(currentUser);
    updateInviteUI();
    if (u && isNativeApp) initNativePush({requestPermission:false, silent:true}).then(()=>window.refreshNotificationNudge?.()).catch(()=>{});

    if (!u) {
        coupleId = '';
        coupleData = null;
        document.getElementById('main-header').classList.add('hidden');
        document.getElementById('main-content').classList.add('hidden');
        document.getElementById('main-nav').classList.add('hidden');
        document.getElementById('auth-screen').classList.remove('hidden');
        finishBoot();
        return;
    }

    if (u.isAnonymous) {
        await auth.signOut();
        return;
    }

    // V37 · Em segundo plano: preferências salvas (antes nunca eram lidas, então a
    // tela abria tudo ligado e sobrescrevia as escolhas) e compras de aparência.
    loadNotificationPrefs().catch(()=>{});
    // O tema salvo é por usuário: reaplica assim que o uid é conhecido (antes era um hotfix com polling).
    try { applyEloTheme(); } catch (_) {}
    restoreCloudAppearanceEntitlements().then(()=>{ try { applyEloTheme(); } catch (_) {} }).catch(()=>{});

    try {
        // V36.12 / Fase 30: quando já temos um coupleId local previamente validado
        // pelo próprio fluxo do Elo, não bloqueamos a entrada esperando uma leitura
        // de userProfiles. A sincronização do relationship acontece imediatamente e
        // a atualização do perfil é feita em segundo plano. Isso reduz a sensação de
        // tela parada após a seleção da conta Google no Android.
        const cachedCoupleId = String(coupleId || localStorage.getItem('elo_coupleId') || '').trim();
        if (cachedCoupleId && !inviteCode && !S.inviteAutoJoinInProgress) {
            const initialCoupleId = cachedCoupleId;
            coupleId = initialCoupleId;
            window.coupleId = initialCoupleId;
            setupSync();
            setTimeout(consumePendingNativeNotification, 500);
            finishBoot();

            // Atualiza/valida o perfil sem segurar a abertura do app.
            restoreCoupleFromProfile(u.uid).then(restored => {
                if (restored && coupleId && coupleId !== initialCoupleId) {
                    window.coupleId = coupleId;
                    setupSync();
                }
            }).catch(error => console.warn('Atualização de perfil após entrada rápida:', error));
            return;
        }

        // Primeiro login neste dispositivo, convite ou recuperação sem cache local:
        // aqui ainda precisamos restaurar o vínculo oficial antes de abrir o Elo.
        const restored = await restoreCoupleFromProfile(u.uid);
        if (restored && coupleId) {
            window.coupleId = coupleId;
            setupSync();
            setTimeout(consumePendingNativeNotification, 500);
            finishBoot();
            return;
        }

        if (inviteCode && !S.inviteAutoJoinInProgress) {
            S.inviteAutoJoinInProgress = true;
            const input = document.getElementById('elo-code');
            if (input) input.value = inviteCode;
            const nameInput = document.getElementById('user-name');
            if (nameInput && !nameInput.value.trim()) nameInput.value = u.displayName || '';
            await joinElo(inviteCode);
            finishBoot();
            return;
        }

        document.getElementById('auth-screen').classList.remove('hidden');
        const nameInput = document.getElementById('user-name');
        if (nameInput && !nameInput.value.trim()) nameInput.value = u.displayName || '';
        finishBoot();
    } catch (err) {
        console.error('Erro ao iniciar sessão:', err);
        document.getElementById('auth-screen').classList.remove('hidden');
        showToast('Não foi possível carregar sua conta. Tente novamente.', 'error');
        finishBoot();
    }
});
