// Login Google, sessão e saída da conta.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { nativeGoogleLogin } from './auth-recovery.js';
import { auth, db } from './firebase.js';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { deleteDoc, doc } from 'firebase/firestore';
import { getToken } from 'firebase/messaging';
import { S } from './state.js';
import { stopSocialSummaries } from '../chat/chat-list.js';
import { stopPresenceSync } from '../chat/presence.js';
import { isNativeApp } from './platform.js';
import { resetMomentsPagination } from '../moments/moments.js';
import { resetSocialCards } from '../social/social-cards.js';
import { stopInventorySync } from '../store/inventory.js';
import { FCM_VAPID_KEY, messaging, messagingSupported } from '../notifications/config.js';

export const updateGoogleAccountUI = (user) => {
    const status = document.getElementById('google-account-status');
    const btn = document.getElementById('google-login-btn');
    const label = document.getElementById('google-login-label');
    if (!status || !btn || !label) return;
    if (user && !user.isAnonymous) {
        status.classList.remove('hidden');
        document.getElementById('google-account-name').textContent = user.displayName || 'Conta Google';
        document.getElementById('google-account-email').textContent = user.email || '';
        const photo = document.getElementById('google-account-photo');
        if (user.photoURL) { photo.src = user.photoURL; photo.classList.remove('hidden'); } else photo.classList.add('hidden');
        label.textContent = 'Conta Google conectada';
        btn.classList.add('opacity-70');
    } else {
        status.classList.add('hidden');
        label.textContent = 'Continuar com Google';
        btn.classList.remove('opacity-70');
    }
};

const getNativeFirebaseAuth = () => {
    if (!isNativeApp) return null;
    const plugin = window.Capacitor?.Plugins?.FirebaseAuthentication;
    if (!plugin) {
        console.error('FirebaseAuthentication não foi carregado pelo bridge do Capacitor.');
        return null;
    }
    return plugin;
};

window.signInWithGoogle = async () => {
    // APK: o Google Sign-In acontece na camada nativa, com etapas visíveis e timeouts
    // (core/auth-recovery.js). A credencial vai para o Firebase Web SDK, que continua
    // sendo a fonte única de auth para Firestore/R2 e para onAuthStateChanged.
    if (isNativeApp) return nativeGoogleLogin();
    const button = document.getElementById('google-login-btn');
    if (button) button.disabled = true;
    document.getElementById('loading-screen')?.classList.remove('hidden');
    try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithPopup(auth, provider);
    } catch (err) {
        console.error('Login Google:', err);
        let message = 'Não foi possível entrar com Google.';
        const code = String(err?.code || '');
        const detail = String(err?.message || '');
        if (code === 'auth/popup-closed-by-user' || /cancel/i.test(detail)) message = 'Login cancelado.';
        if (code === 'auth/unauthorized-domain') message = 'Este domínio ainda não está autorizado no Firebase Authentication.';
        if (code === 'auth/operation-not-allowed') message = 'Ative o provedor Google no Firebase Authentication.';
        if (code === 'elo/native-auth-plugin-missing') message = 'O login Android ainda não foi sincronizado. Rode npm install e npm run android:sync.';
        if (code === 'elo/native-google-credential-missing') message = 'O Android não conseguiu concluir a credencial Google. Confira SHA-1/SHA-256 e google-services.json.';
        if (/10:|developer_error|DEVELOPER_ERROR/i.test(detail)) message = 'Configuração Google do APK não confere. Revise o SHA e baixe novamente o google-services.json.';
        document.getElementById('loading-screen')?.classList.add('hidden');
        showToast(message, 'error');
    } finally {
        if (button) button.disabled = false;
    }
};

export const stopSessionListeners = () => {
    if (S.unsubscribeMessages) { S.unsubscribeMessages(); S.unsubscribeMessages = null; }
    if (S.unsubscribeNotifications) { S.unsubscribeNotifications(); S.unsubscribeNotifications = null; }
    if (S.unsubscribeMoments) { S.unsubscribeMoments(); S.unsubscribeMoments = null; }
    stopInventorySync();
    if (S.unsubscribeSocialChat) { S.unsubscribeSocialChat(); S.unsubscribeSocialChat = null; }
    if (S.unsubscribeSnapshot) { S.unsubscribeSnapshot(); S.unsubscribeSnapshot = null; }
    stopPresenceSync();
    stopSocialSummaries();
    resetSocialCards();
    // O próximo setupSync liga o chat de novo (no Elo em que a pessoa estiver).
    S.chatInitialized = false;
};

const removeCurrentDevicePushToken = async () => {
    if (!currentUser) return;
    const uid = currentUser.uid;
    try {
        if (isNativeApp && S.nativePushToken) {
            await deleteDoc(doc(db, 'userProfiles', uid, 'fcmTokens', encodeURIComponent(S.nativePushToken)));
            S.nativePushToken = '';
            return;
        }
        if (!isNativeApp && messagingSupported && Notification.permission === 'granted') {
            const registration = await navigator.serviceWorker.ready;
            const token = await getToken(messaging, { vapidKey: FCM_VAPID_KEY, serviceWorkerRegistration: registration });
            if (token) await deleteDoc(doc(db, 'userProfiles', uid, 'fcmTokens', encodeURIComponent(token)));
        }
    } catch (e) {
        // Logout nunca deve ficar bloqueado por falha ao limpar push.
        console.warn('Não foi possível remover o token deste aparelho:', e);
    }
};

const performAccountLogout = async () => {
    if (!currentUser) return;
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.remove('hidden');
    try {
        await removeCurrentDevicePushToken();
        stopSessionListeners();

        // O Elo permanece salvo no perfil Firebase. Limpamos apenas o estado
        // deste aparelho para que outra conta não herde a sessão anterior.
        localStorage.removeItem('elo_coupleId');
        localStorage.removeItem('elo_pending_native_notification');
        coupleId = null;
        coupleData = null;
        S.chatMessages = [];
        S.chatDraft = '';
        S.chatReplyTo = S.chatEditingId = null;
        S.chatRecentInitialized = false;
        S.chatRenderedMessageIds = new Set();
        S.chatUnreadCount = 0;
        resetMomentsPagination();
        S.socialView = 'list';
        S.socialChatFriendId = '';
        S.socialChatMessages = [];
        S.socialChatReady = false;
        S.lastRelationshipRenderSignature = '';

        // No APK encerramos também o estado mantido pelo bridge nativo.
        if (isNativeApp) {
            try {
                const nativeAuth = getNativeFirebaseAuth();
                if (nativeAuth?.signOut) await nativeAuth.signOut();
            } catch (e) { console.warn('Logout nativo:', e); }
        }
        await auth.signOut();
        if (document.getElementById('profile-modal')) closeProfileModal();
        if (document.getElementById('generic-modal')) closeGenericModal();
        showToast('Você saiu da sua conta.', 'success');
    } catch (e) {
        console.error('Logout:', e);
        showToast('Não foi possível sair da conta. Tente novamente.', 'error');
    } finally {
        if (loading) loading.classList.add('hidden');
    }
};

window.logoutEloAccount = () => {
    if (!currentUser) return;
    openEloConfirm({
        title: 'Sair da sua conta?',
        message: 'Você será desconectado deste aparelho. Seu Elo, mensagens, Coins, Chama e progresso continuarão salvos para quando entrar novamente.',
        confirmLabel: 'Sair da conta',
        danger: false,
        onConfirm: performAccountLogout
    });
};
