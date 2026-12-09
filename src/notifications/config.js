// Configuração de push: FCM web, endpoint do Worker, canais nativos e preferências padrão.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { app } from '../core/firebase.js';
import { getMessaging } from 'firebase/messaging';
import { isNativeApp } from '../core/platform.js';

export const messaging = isNativeApp ? null : getMessaging(app);
// Gere a chave pública VAPID em Firebase Console > Configurações do projeto > Cloud Messaging > Configuração da Web.
export const FCM_VAPID_KEY = "BApsBO4ttWBy3UNlw-slGfsOejxggS41iSv3W54XFtA6UlbV60bdW1q9htRGKRlif3iNZMYNlnctdwo-ltRMQq4";
// V17: endpoint gratuito do Cloudflare Worker que dispara o FCM sem Firebase Functions/Blaze.
// Após publicar cloudflare-worker/, cole aqui a URL https://SEU-WORKER.workers.dev/push
export const ELO_PUSH_ENDPOINT = "https://elo-push.luisinfosu.workers.dev/push";
export const ELO_MEDIA_ENDPOINT = ELO_PUSH_ENDPOINT.replace(/\/push\/?$/, '');
export const messagingSupported = !isNativeApp && typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
export const nativePush = isNativeApp ? window.Capacitor?.Plugins?.PushNotifications : null;
export const nativeNotificationActions = isNativeApp ? window.Capacitor?.Plugins?.EloNotificationActions : null;
export const NATIVE_PUSH_CHANNELS = {
    messages: 'elo_messages', gifts: 'elo_gifts', streak: 'elo_streak', general: 'elo_general'
};
const nativeAvatarCacheSignatures = new Map();
export const cacheNativeNotificationAvatars = async (users = {}) => {
    if (!isNativeApp) return;
    const avatarPlugin = window.Capacitor?.Plugins?.EloAvatar;
    if (!avatarPlugin?.cacheAvatar) return;
    for (const [uid, user] of Object.entries(users || {})) {
        const photo = String(user?.photoUrl || '');
        if (!uid || !photo) continue;
        if (!photo.startsWith('data:image/') && !/^https:\/\//i.test(photo)) continue;
        const signature = `${photo.length}:${photo.slice(0,48)}:${photo.slice(-24)}`;
        if (nativeAvatarCacheSignatures.get(uid) === signature) continue;
        try {
            await avatarPlugin.cacheAvatar({userId: uid, photo});
            nativeAvatarCacheSignatures.set(uid, signature);
        } catch (error) {
            console.warn('Cache nativo de avatar:', error);
        }
    }
};
export const DEFAULT_NOTIFICATION_PREFS = {
    messages: true,
    quests: true,
    streak: true,
    vouchers: true,
    moments: true,
    achievements: true,
    daily: true,
    games: true,
    recanto: true,
    system: true,
    hideContent: false
};
window.notificationPrefs = {...DEFAULT_NOTIFICATION_PREFS};
