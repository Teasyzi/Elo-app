// Push nativo (Capacitor): tokens, canais, ações e resposta rápida.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { doc, getDoc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getToken } from 'firebase/messaging';
import { S } from '../core/state.js';
import { backgroundChatTask } from '../chat/actions.js';
import { messageDoc } from '../chat/messages.js';
import { markChatRead } from '../chat/sync.js';
import { isNativeApp, nativePlatform } from '../core/platform.js';
import { createPartnerNotification, markNotificationRead, partnerUidOf } from './center.js';
import { ELO_PUSH_ENDPOINT, FCM_VAPID_KEY, NATIVE_PUSH_CHANNELS, messaging, nativeNotificationActions, nativePush } from './config.js';
import { escapeHTML } from '../ui/html.js';
import { noticeKind } from '../../shared/recanto-avisos.js';

const nativeChannelForType = type => {
    const t = String(type || '').toLowerCase();
    if (['chat','chat_image','chat_audio','messages'].includes(t)) return NATIVE_PUSH_CHANNELS.messages;
    if (['vouchers','gift','gifts'].includes(t)) return NATIVE_PUSH_CHANNELS.gifts;
    if (['checkin','streak'].includes(t)) return NATIVE_PUSH_CHANNELS.streak;
    return NATIVE_PUSH_CHANNELS.general;
};

export const saveFcmToken = async (token, platform='web') => {
    if (!token || !currentUser) return false;
    // O APK desta conta já recebe as notificações: o app do navegador não registra outra vez.
    if (platform === 'web' && window.eloPwaPushOffFor === currentUser.uid) return false;
    await setDoc(doc(db, 'userProfiles', currentUser.uid, 'fcmTokens', encodeURIComponent(token)), {
        token,
        platform,
        source: platform === 'android' ? 'capacitor-native' : 'firebase-web',
        updatedAt: serverTimestamp(),
        userAgent: navigator.userAgent
    }, {merge:true});
    return true;
};

const routeNativeNotification = data => {
    const type = String(data?.type || data?.notificationCategory || 'system').toLowerCase();
    if (noticeKind(type)) { window.openRecantoFromNotice?.(noticeKind(type)); return true; } // ele espera o Elo carregar
    const target = ['chat','chat_image','chat_audio','messages','vouchers','gift','gifts'].includes(type) ? 'chat'
        : ['quests','quest','mission'].includes(type) ? 'quests'
        : ['friends','friend','social'].includes(type) ? 'friends'
        : 'home';
    if (currentUser && coupleId && typeof window.switchTab === 'function') {
        if (target === 'chat') { if (window.activeTab === 'chat') window.eloEnterChatView?.('couple'); else S.chatNextView = 'couple'; }
        window.switchTab(target);
        if (target === 'home' && ['checkin','streak'].includes(type)) {
            setTimeout(()=>document.getElementById('elo-streak-card')?.scrollIntoView({behavior:'smooth',block:'center'}),180);
        }
        return true;
    }
    localStorage.setItem('elo_pending_native_notification', JSON.stringify({data, savedAt:Date.now()}));
    return false;
};

export const consumePendingNativeNotification = () => {
    try {
        const raw = localStorage.getItem('elo_pending_native_notification');
        if (!raw) return;
        const pending = JSON.parse(raw);
        if (!pending?.data || Date.now() - Number(pending.savedAt||0) > 86400000) {
            localStorage.removeItem('elo_pending_native_notification'); return;
        }
        if (routeNativeNotification(pending.data)) localStorage.removeItem('elo_pending_native_notification');
    } catch (_) { localStorage.removeItem('elo_pending_native_notification'); }
};

let nativeChatHeartbeat = 0;
export const syncNativeChatVisibility = () => {
    if (!isNativeApp || !nativeNotificationActions?.setChatActive) return;
    const active = document.visibilityState === 'visible' && window.activeTab === 'chat' && S.chatView === 'couple' && !!coupleId;
    nativeNotificationActions.setChatActive({active, coupleId: coupleId || ''}).catch(()=>{});
    if (active && nativeNotificationActions?.dismissConversation) {
        const senderUid = partnerUidOf();
        if (senderUid) nativeNotificationActions.dismissConversation({coupleId, senderUid}).catch(()=>{});
    }
    clearInterval(nativeChatHeartbeat);
    nativeChatHeartbeat = 0;
    if (active) {
        nativeChatHeartbeat = setInterval(() => {
            if (document.visibilityState !== 'visible' || window.activeTab !== 'chat' || S.chatView !== 'couple' || !coupleId) {
                clearInterval(nativeChatHeartbeat); nativeChatHeartbeat = 0;
                nativeNotificationActions.setChatActive({active:false, coupleId:coupleId || ''}).catch(()=>{});
                return;
            }
            nativeNotificationActions.setChatActive({active:true, coupleId}).catch(()=>{});
        }, 5000);
    }
};

let nativeNotificationActionBusy = false;
const sendNativeQuickReply = async text => {
    const cleanText = String(text || '').trim();
    if (!cleanText || !currentUser || !coupleId || !coupleData) return false;
    const id = `${Date.now()}_${currentUser.uid}_${Math.random().toString(36).slice(2,7)}`;
    const timestamp = Date.now();
    await setDoc(messageDoc(id), {
        id,
        senderId: currentUser.uid,
        type: 'text',
        text: cleanText,
        timestamp,
        replyTo: null,
        reactions: {},
        readBy: {[currentUser.uid]: true}
    });
    backgroundChatTask(createPartnerNotification({
        title: `${coupleData?.users?.[currentUser.uid]?.name || 'Seu amor'} enviou uma mensagem`,
        body: cleanText.length > 100 ? cleanText.slice(0,100) + '…' : cleanText,
        type: 'chat'
    }), 'Push da resposta rápida');
    backgroundChatTask(updateDoc(doc(db,'relationships',coupleId), {'stats.synergy': increment(0.25)}), 'Sinergia');
    return true;
};

const handleNativeNotificationAction = async actionData => {
    if (!actionData?.action) return true;
    const savedAt = Number(actionData.savedAt || Date.now());
    if (Date.now() - savedAt > 86400000) return true;
    if (!currentUser || !coupleId || !coupleData) return false;
    if (actionData.coupleId && String(actionData.coupleId) !== String(coupleId)) return false;

    const routeData = {type: actionData.type || 'chat', notificationCategory: actionData.type || 'chat'};
    if (actionData.action === 'reply') {
        const text = String(actionData.text || '').trim();
        if (!text) return true;
        await sendNativeQuickReply(text);
        routeNativeNotification(routeData);
        showToast('💬 Resposta enviada!', 'success');
        return true;
    }
    if (actionData.action === 'mark_read') {
        if (actionData.notificationId) await markNotificationRead(String(actionData.notificationId));
        markChatRead();
        routeNativeNotification(routeData);
        return true;
    }
    if (actionData.action === 'open_chat' || actionData.action === 'open') {
        routeNativeNotification(routeData);
        return true;
    }
    return true;
};

export const consumeNativeNotificationAction = async () => {
    if (!isNativeApp || !nativeNotificationActions?.consumePendingAction || nativeNotificationActionBusy) return;
    nativeNotificationActionBusy = true;
    try {
        const actionData = await nativeNotificationActions.consumePendingAction();
        if (!actionData?.action) return;
        for (let attempt = 0; attempt < 20; attempt++) {
            try {
                if (await handleNativeNotificationAction(actionData)) return;
            } catch (error) {
                console.warn('Ação da notificação:', error);
                return;
            }
            await new Promise(resolve => setTimeout(resolve, 350));
        }
        // Se a sessão ainda não ficou pronta, conserva a ação para a próxima abertura.
        localStorage.setItem('elo_pending_native_action', JSON.stringify(actionData));
    } finally {
        nativeNotificationActionBusy = false;
    }
};

export const consumeDeferredNativeAction = async () => {
    if (!isNativeApp || nativeNotificationActionBusy) return;
    try {
        const raw = localStorage.getItem('elo_pending_native_action');
        if (!raw) return;
        const actionData = JSON.parse(raw);
        if (await handleNativeNotificationAction(actionData)) localStorage.removeItem('elo_pending_native_action');
    } catch (_) {
        localStorage.removeItem('elo_pending_native_action');
    }
};

const createNativePushChannels = async () => {
    if (!nativePush?.createChannel) return;
    const channels = [
        {id:NATIVE_PUSH_CHANNELS.messages,name:'Mensagens',description:'Mensagens do seu parceiro no Elo',importance:5,visibility:1,vibration:true},
        {id:NATIVE_PUSH_CHANNELS.gifts,name:'Presentes e vouchers',description:'Presentes, vouchers e confirmações',importance:5,visibility:1,vibration:true},
        {id:NATIVE_PUSH_CHANNELS.streak,name:'Chama',description:'Check-ins e alertas importantes da Chama',importance:5,visibility:1,vibration:true},
        {id:NATIVE_PUSH_CHANNELS.general,name:'Elo',description:'Outras novidades importantes do Elo',importance:4,visibility:1,vibration:true}
    ];
    for (const channel of channels) {
        try { await nativePush.createChannel(channel); } catch (e) { console.warn('Canal push:', channel.id, e); }
    }
};

export const initNativePush = async ({requestPermission=false, silent=false}={}) => {
    if (!isNativeApp || !nativePush || S.nativePushInitialized) return false;
    try {
        await createNativePushChannels();
        await nativePush.addListener('registration', async token => {
            S.nativePushToken = token?.value || '';
            if (S.nativePushToken && currentUser) {
                try { await saveFcmToken(S.nativePushToken, 'android'); }
                catch (e) { console.warn('Salvar token Android:', e); }
            }
        });
        await nativePush.addListener('registrationError', err => console.error('FCM Android:', err));
        await nativePush.addListener('pushNotificationReceived', notification => {
            // V36.6.2 · o Android já exibe a notificação nativa. Não criamos uma
            // segunda notificação/toast dentro da interface do Elo.
            const data = notification?.data || {};
            if (window.activeTab === 'chat' && S.chatView === 'couple' && ['chat','chat_image','chat_audio'].includes(String(data.type||''))) return;
        });
        await nativePush.addListener('pushNotificationActionPerformed', action => {
            routeNativeNotification(action?.notification?.data || {});
        });
        let perm = await nativePush.checkPermissions();
        if (perm.receive === 'prompt' && requestPermission) perm = await nativePush.requestPermissions();
        if (perm.receive !== 'granted') {
            S.nativePushInitialized = false;
            if (!silent) showToast('Permissão de notificações não concedida.', 'info');
            return false;
        }
        S.nativePushInitialized = true;
        await nativePush.register();
        setTimeout(() => {
            consumeNativeNotificationAction().catch(()=>{});
            consumeDeferredNativeAction().catch(()=>{});
        }, 250);
        if (!silent) showToast('🔔 Notificações nativas ativadas!', 'success');
        return true;
    } catch (e) {
        S.nativePushInitialized = false;
        console.error('Push nativo:', e);
        if (!silent) showToast('Não foi possível ativar as notificações nativas.', 'error');
        return false;
    }
};

window.openPushDiagnostics = async () => {
    openGenericModal(`<div class="space-y-4"><h3 class="text-xl font-black text-white">🩺 Diagnóstico de notificações</h3><div id="push-diag" class="text-sm text-slate-400">Verificando…</div><button data-click="enablePushNotifications();setTimeout(openPushDiagnostics,1500)" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Registrar/atualizar este aparelho</button></div>`);
    const rows=[]; const add=(n,ok,d)=>rows.push([n,ok,d]);
    if (isNativeApp) {
        add('Plataforma nativa', !!nativePush, nativePush ? `Android / ${nativePlatform}` : 'Plugin PushNotifications não carregado');
        try {
            const perm = nativePush ? await nativePush.checkPermissions() : {receive:'indisponível'};
            add('Permissão Android', perm.receive === 'granted', perm.receive);
        } catch(e) { add('Permissão Android', false, e.message); }
        add('Token FCM Android', !!S.nativePushToken, S.nativePushToken ? S.nativePushToken.slice(0,18)+'…' : 'Abra/ative as notificações para registrar');
        let saved=false;
        if(S.nativePushToken&&currentUser) try{saved=(await getDoc(doc(db,'userProfiles',currentUser.uid,'fcmTokens',encodeURIComponent(S.nativePushToken)))).exists()}catch(_){}
        add('Token no Firestore',saved,saved?'Android registrado':'Não encontrado');
    } else {
        add('HTTPS',window.isSecureContext,window.isSecureContext?'OK':'Push exige HTTPS');
        add('Permissão','Notification'in window&&Notification.permission==='granted','Notification'in window?Notification.permission:'indisponível');
        let reg=null; try{reg=await navigator.serviceWorker.ready;add('Service Worker',!!reg.active,reg.active?'Ativo':'Inativo')}catch(e){add('Service Worker',false,e.message)}
        let token=''; if(reg&&Notification.permission==='granted')try{token=await getToken(messaging,{vapidKey:FCM_VAPID_KEY,serviceWorkerRegistration:reg});add('Token FCM Web',!!token,token?token.slice(0,18)+'…':'Não gerado')}catch(e){add('Token FCM Web',false,e.message)}
        let saved=false;if(token&&currentUser)try{saved=(await getDoc(doc(db,'userProfiles',currentUser.uid,'fcmTokens',encodeURIComponent(token)))).exists()}catch(_){} add('Token no Firestore',saved,saved?'Web registrado':'Não encontrado');
    }
    const ep=!!ELO_PUSH_ENDPOINT&&!ELO_PUSH_ENDPOINT.includes('COLE_AQUI');
    if(!ep){add('Cloudflare Worker',false,'URL ainda não configurada')}else{try{const healthUrl=ELO_PUSH_ENDPOINT.replace(/\/push\/?$/,'/health');const ctl=new AbortController();const tm=setTimeout(()=>ctl.abort(),5000);const hr=await fetch(healthUrl,{cache:'no-store',signal:ctl.signal});clearTimeout(tm);let hj=null;try{hj=await hr.json()}catch(_){}add('Cloudflare Worker',hr.ok&&hj?.ok===true,hr.ok&&hj?.ok===true?'Online e conectado ao Elo':`Health check HTTP ${hr.status}`)}catch(e){add('Cloudflare Worker',false,`Falha ao conectar: ${e?.message||'erro de rede'}`)}}
    const el=document.getElementById('push-diag');if(el)el.innerHTML=rows.map(r=>`<div class="flex justify-between gap-3 p-3 mb-2 rounded-xl bg-slate-900 border ${r[1]?'border-emerald-500/20':'border-rose-500/30'}"><div><b class="text-white">${escapeHTML(r[0])}</b><div class="text-[10px] text-slate-500 break-all">${escapeHTML(String(r[2]||''))}</div></div><span>${r[1]?'✅':'❌'}</span></div>`).join('');
};
