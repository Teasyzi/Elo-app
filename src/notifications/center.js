// Notificações do casal: push para o parceiro, central e preferências.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { addDoc, collection, doc, getDoc, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { DEFAULT_NOTIFICATION_PREFS, ELO_PUSH_ENDPOINT } from './config.js';

export const partnerUidOf = () => {
    const users = coupleData?.users || {};
    return Object.keys(users).find(id => id !== currentUser?.uid) || null;
};

const dispatchPartnerPush = async notificationId => {
    if (!currentUser || !coupleId || !notificationId) return;
    if (!ELO_PUSH_ENDPOINT || ELO_PUSH_ENDPOINT.includes('COLE_AQUI')) {
        console.info('Push externo ainda não configurado: publique cloudflare-worker/ e configure ELO_PUSH_ENDPOINT.');
        return;
    }
    try {
        const idToken = await currentUser.getIdToken();
        const response = await fetch(ELO_PUSH_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${idToken}`
            },
            body: JSON.stringify({ coupleId, notificationId })
        });
        if (!response.ok) {
            const detail = await response.text().catch(()=> '');
            throw new Error(`Push ${response.status}: ${detail.slice(0,180)}`);
        }
    } catch (e) {
        // A notificação interna já foi salva; falha no push não deve impedir a ação principal.
        console.warn('Push externo:', e);
    }
};

// V37 · Os tipos de notificação (quest_approved, checkin, gift…) precisam cair na
// mesma chave das preferências (quests, streak, vouchers…). O Worker repete esta tabela.
const NOTIFICATION_PREF_CATEGORY = {
    chat:'messages', chat_image:'messages', chat_audio:'messages', chat_file:'messages', messages:'messages',
    quest:'quests', quests:'quests', quest_approved:'quests', quest_rejected:'quests', quest_cancelled:'quests',
    checkin:'streak', streak:'streak',
    gift:'vouchers', gifts:'vouchers', voucher:'vouchers', vouchers:'vouchers',
    moment:'moments', moments:'moments',
    achievement:'achievements', achievements:'achievements',
    daily:'daily', daily_question:'daily', game:'games', games:'games', quick_game:'games',
    recanto:'recanto', recanto_visit:'recanto',
    thinking:'messages'
};
const NOTIFICATION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const notificationPrefCategory = type => NOTIFICATION_PREF_CATEGORY[String(type || '').toLowerCase()] || 'system';

export const createPartnerNotification = async ({title, body, type='system', data={}}) => {
    const recipientUid = partnerUidOf();
    if (!recipientUid || !coupleId || !currentUser) return;
    try {
        const senderProfile = coupleData?.users?.[currentUser.uid] || {};
        const senderName = senderProfile.name || currentUser.displayName || 'Seu amor';
        const profilePhoto = String(senderProfile.photoUrl || '');
        const googlePhoto = String(currentUser.photoURL || '');
        // O FCM recebe apenas URL http(s). Se a foto personalizada do Elo for base64,
        // usamos a foto Google como fallback remoto. A foto personalizada é cacheada
        // nativamente nos aparelhos e usada primeiro pelo EloMessagingService.
        const senderPhotoUrl = /^https?:\/\//i.test(profilePhoto)
            ? profilePhoto
            : (/^https?:\/\//i.test(googlePhoto) ? googlePhoto : '');
        const notificationRef = await addDoc(collection(db, 'relationships', coupleId, 'notifications'), {
            recipientUid,
            senderUid: currentUser.uid,
            senderName,
            senderPhotoUrl,
            title, body, type,
            data: {...data, senderName, senderPhotoUrl},
            notificationCategory: notificationPrefCategory(type),
            createdAt: Date.now(), read: false,
            // N7 · A coleção é só a fila do push. A política de TTL do Firestore apaga em 30 dias.
            expiresAt: Timestamp.fromMillis(Date.now() + NOTIFICATION_TTL_MS),
            pushStatus: 'pending'
        });
        // Disparo serverless gratuito. O Worker valida o usuário e usa os dados reais do Firestore.
        dispatchPartnerPush(notificationRef.id);
    } catch (e) { console.warn('Notificação do casal:', e); }
};

export const markNotificationRead = async id => {
    try { await updateDoc(doc(db, 'relationships', coupleId, 'notifications', id), {read:true}); } catch(e) {}
};

// V36.6 · A coleção /notifications continua sendo usada apenas como fila segura para o push.
// Não mantemos mais uma segunda central de notificações dentro do Elo.
const startNotificationSync = () => {
    if (S.unsubscribeNotifications) { S.unsubscribeNotifications(); S.unsubscribeNotifications = null; }
    window.eloNotifications = [];
    const dot=document.getElementById('notification-dot'); if(dot)dot.classList.add('hidden');
};
window.openNotificationCenter = () => window.openNotificationSettings?.();

const notificationPrefEnabled = type => !!(window.notificationPrefs?.[type] ?? true);

export const loadNotificationPrefs = async () => {
    if (!currentUser) return;
    try {
        const snap = await getDoc(doc(db, 'userProfiles', currentUser.uid));
        const saved = snap.exists() ? (snap.data().notificationPrefs || {}) : {};
        window.notificationPrefs = {...DEFAULT_NOTIFICATION_PREFS, ...saved};
    } catch (e) { console.warn('Preferências de notificações:', e); }
};

export const saveNotificationPrefs = async prefs => {
    if (!currentUser) return;
    window.notificationPrefs = {...DEFAULT_NOTIFICATION_PREFS, ...prefs};
    try {
        await setDoc(doc(db, 'userProfiles', currentUser.uid), {notificationPrefs: window.notificationPrefs, updatedAt: Date.now()}, {merge:true});
        showToast('Preferências de notificações salvas.', 'success');
    } catch (e) { console.error(e); showToast('Não foi possível salvar as preferências.', 'error'); }
};
// Uma chave só, mudada dentro do jogo. Devolve false se não salvou.
export const saveNotificationPref = async (key, on) => {
    if (!currentUser) return false;
    const before = window.notificationPrefs;
    window.notificationPrefs = {...before, [key]: on};
    try {
        await setDoc(doc(db, 'userProfiles', currentUser.uid), {notificationPrefs: {[key]: on}, updatedAt: Date.now()}, {merge:true});
        return true;
    } catch (e) { console.error(e); window.notificationPrefs = before; return false; }
};
export const updateNotificationDot=()=>{const dot=document.getElementById('notification-dot');if(dot)dot.classList.add('hidden');};
