// Permissões, novidades da versão e primeira entrada.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { getToken, onMessage } from 'firebase/messaging';
import { S } from '../core/state.js';
import { requestNativeMicrophoneAccess } from '../chat/audio.js';
import { isNativeApp } from '../core/platform.js';
import { ELO_RELEASE_NOTES, ELO_WHATSNEW_VERSION } from '../core/version.js';
import { saveNotificationPrefs } from './center.js';
import { DEFAULT_NOTIFICATION_PREFS, FCM_VAPID_KEY, messaging, messagingSupported, nativePush } from './config.js';
import { initNativePush, saveFcmToken } from './native-push.js';
import { escapeHTML } from '../ui/html.js';

export const isIOSWebRuntime = () => !isNativeApp && !!window.eloIsIOS;
const isStandaloneWebRuntime = () => !isNativeApp && (!!window.eloIsStandalone || window.matchMedia?.('(display-mode: standalone)')?.matches || navigator.standalone === true);
const notificationIntroKey = () => `elo_push_intro_seen_v1_${currentUser?.uid || 'device'}`;
const whatsNewRuntime = () => isNativeApp
    ? 'android'
    : (isIOSWebRuntime() ? (isStandaloneWebRuntime() ? 'ios-pwa' : 'ios-safari') : 'web');
const whatsNewKey = () => `elo_whatsnew_seen_${currentUser?.uid || 'device'}_${whatsNewRuntime()}_${ELO_WHATSNEW_VERSION}`;

const getNotificationPermissionState = async () => {
    if (isNativeApp) {
        if (!nativePush?.checkPermissions) return 'unsupported';
        try { return (await nativePush.checkPermissions())?.receive || 'prompt'; }
        catch (_) { return 'unsupported'; }
    }
    if (!messagingSupported || !('Notification' in window)) return 'unsupported';
    return Notification.permission || 'default';
};

const ensurePushRegistrationSilently = async () => {
    if (!currentUser) return false;
    if (isNativeApp) {
        try { return await initNativePush({requestPermission:false, silent:true}); }
        catch (_) { return false; }
    }
    if (!messagingSupported || Notification.permission !== 'granted') return false;
    try {
        const registration = await navigator.serviceWorker.ready;
        const token = await getToken(messaging, {vapidKey:FCM_VAPID_KEY, serviceWorkerRegistration:registration});
        if (!token) return false;
        await saveFcmToken(token, 'web');
        S.pushInitialized = true;
        return true;
    } catch (e) {
        console.warn('Registro silencioso de push web:', e);
        return false;
    }
};

// O aviso de "Notificações bloqueadas" cobria o topo de todas as telas sem como fechar.
// Dispensar esconde por 7 dias neste aparelho.
const NUDGE_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
const nudgeSnoozeKey = () => `elo_notification_nudge_snooze_${currentUser?.uid || 'device'}`;
const nudgeSnoozed = () => { try { return Date.now() - Number(localStorage.getItem(nudgeSnoozeKey()) || 0) < NUDGE_SNOOZE_MS; } catch (_) { return false; } };
window.dismissNotificationNudge = () => {
    try { localStorage.setItem(nudgeSnoozeKey(), String(Date.now())); } catch (_) {}
    document.getElementById('elo-notification-nudge')?.classList.add('hidden');
};

window.refreshNotificationNudge = async () => {
    const box = document.getElementById('elo-notification-nudge');
    if (!box) return;
    if (!currentUser) { box.classList.add('hidden'); return; }
    const state = await getNotificationPermissionState();
    const enabled = state === 'granted';
    // O primeiro acesso já tenta abrir a permissão do sistema. O banner superior
    // só faz sentido como recuperação quando a pessoa realmente recusou/bloqueou.
    const denied = state === 'denied';
    box.classList.toggle('hidden', !denied || nudgeSnoozed());
    const title = document.getElementById('elo-notification-nudge-title');
    const text = document.getElementById('elo-notification-nudge-text');
    const action = document.getElementById('elo-notification-nudge-action');
    if (enabled) {
        await ensurePushRegistrationSilently();
        return;
    }
    if (!denied) return;
    if (title) title.textContent = 'Notificações bloqueadas';
    if (text) text.textContent = 'Você recusou as notificações neste aparelho. Ative nas configurações para não perder mensagens do seu amor.';
    if (action) action.textContent = 'Como ativar';
};

window.openNotificationHelp = () => window.openNotificationPermissionPrompt({manual:true});
window.openNotificationPermissionPrompt = async ({manual=false}={}) => {
    if (!currentUser) return;
    const state = await getNotificationPermissionState();
    if (state === 'granted') {
        await ensurePushRegistrationSilently();
        await window.refreshNotificationNudge();
        if (manual) showToast('🔔 As notificações já estão ativas neste aparelho.', 'success');
        return;
    }
    const iosNeedsInstall = isIOSWebRuntime() && !isStandaloneWebRuntime();
    const denied = state === 'denied';
    const unsupported = state === 'unsupported';
    if (!iosNeedsInstall && !denied && !unsupported) {
        return window.enablePushNotifications();
    }
    const html = `<div class="space-y-5 text-center">
                <div class="mx-auto w-16 h-16 rounded-3xl bg-pink-500/10 border border-pink-500/20 text-pink-400 grid place-items-center text-3xl"><i class="ph-fill ph-bell-ringing"></i></div>
                <div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">Não perca o que importa</p><h3 class="text-2xl font-black text-white mt-1">O Elo fica melhor com notificações</h3><p class="text-sm text-slate-400 mt-2 leading-relaxed">Receba mensagens, presentes, lembretes da Chama e novidades do seu amor mesmo quando não estiver olhando o app.</p></div>
                ${iosNeedsInstall ? `<div class="text-left rounded-2xl bg-slate-900 border border-slate-800 p-4"><p class="text-xs font-black text-white">🍎 No iPhone</p><p class="text-[11px] text-slate-400 mt-1">Para receber notificações, primeiro adicione o Elo à Tela de Início pelo Safari e abra pelo ícone instalado.</p></div><button data-click="eloAfterModal('showIOSInstallGuide', 120)" class="w-full bg-pink-600 text-white font-black py-3.5 rounded-2xl">Ver como instalar</button>` : unsupported ? `<div class="rounded-2xl bg-slate-900 border border-slate-800 p-4 text-xs text-slate-400">Este navegador não disponibilizou notificações para o Elo. Tente pelo app instalado ou por um navegador compatível.</div>` : denied ? `<div class="text-left rounded-2xl bg-slate-900 border border-amber-500/20 p-4"><p class="text-xs font-black text-amber-300">Permissão bloqueada</p><p class="text-[11px] text-slate-400 mt-1">Como o bloqueio já foi feito pelo sistema, o Elo não pode reabrir a caixa de permissão sozinho. Libere as notificações nas configurações do site/aplicativo e volte aqui.</p></div><button data-click="closeGenericModal()" class="w-full bg-slate-800 text-white font-black py-3.5 rounded-2xl">Entendi</button>` : `<button data-click="enablePushNotifications()" class="w-full bg-pink-600 text-white font-black py-3.5 rounded-2xl flex items-center justify-center gap-2"><i class="ph-bold ph-bell"></i> Ativar notificações</button>`}
                <button data-click="closeGenericModal()" class="w-full py-2 text-xs font-black text-slate-500">Agora não</button>
            </div>`;
    openGenericModal(html);
};

window.confirmWhatsNew = () => {
    try { localStorage.setItem(whatsNewKey(), '1'); } catch (_) {}
    closeGenericModal();
    // Permissões são tratadas diretamente pelos prompts do sistema; não abrimos outro modal interno.
};

window.showWhatsNew = ({force=false}={}) => {
    const key = whatsNewKey();
    if (!force && localStorage.getItem(key) === '1') return false;
    // Só registramos como visualizada depois que a pessoa toca em Continuar.
    // Assim, se outro modal disputar a tela no carregamento web, a atualização
    // não é perdida silenciosamente.
    openGenericModal(`<div class="space-y-5 elo-whatsnew-themes">
                <div class="elo-whatsnew-theme-hero"><div class="elo-thread-mark">∞</div><p class="elo-kicker">✨ O Elo é seu</p><h3>TEMAS chegaram</h3><p>Akai Ito é a nova identidade do Elo. Escolha outro estilo ou crie o seu com Elo Coins.</p><div class="elo-theme-orbs"><span>🧵</span><span>🌸</span><span>🌙</span><span>🧸</span><span>🎨</span></div></div>
                <div class="space-y-2">${ELO_RELEASE_NOTES.map((note,i)=>`<div class="flex gap-3 rounded-2xl bg-slate-900 border border-slate-800 p-3"><div class="w-7 h-7 rounded-xl bg-pink-500/10 text-pink-400 grid place-items-center text-xs font-black shrink-0">${i+1}</div><p class="text-xs text-slate-300 leading-relaxed">${escapeHTML(note)}</p></div>`).join('')}</div>
                <div class="grid grid-cols-2 gap-2"><button data-click="confirmWhatsNew()" class="elo-secondary-action">Continuar</button><button data-click="confirmWhatsNew();setTimeout(openThemeStudio,100)" class="elo-primary-action">Conhecer temas</button></div>
            </div>`);
    return true;
};

const directPermissionKey=()=>`elo_direct_permissions_v1_${currentUser?.uid||'device'}_${isNativeApp?'android':(isIOSWebRuntime()?'ios':'web')}`;
window.requestEloMicrophonePermission=async({silent=false}={})=>{
    try{
        if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microfone indisponível');
        const stream=await navigator.mediaDevices.getUserMedia({audio:true}); stream.getTracks().forEach(t=>t.stop());
        if(!silent)showToast('🎙️ Microfone pronto para os áudios do Chat.','success'); return true;
    }catch(e){if(!silent)showToast('O microfone não foi liberado. Você poderá tentar novamente ao gravar um áudio.','info');return false;}
};
window.requestDirectFirstRunPermissions=async()=>{
    if(!currentUser)return false;
    const key=directPermissionKey();
    if(localStorage.getItem(key)==='1')return false;
    // Marca a tentativa antes dos prompts para evitar loops se o SO suspender/recriar a WebView.
    localStorage.setItem(key,'1');
    try{
        if(isNativeApp){
            S.nativePushInitialized=false;
            await initNativePush({requestPermission:true});
            await new Promise(r=>setTimeout(r,180));
            await requestNativeMicrophoneAccess();
            await window.requestEloMicrophonePermission({silent:true});
        }else{
            // Sites não têm uma permissão geral de armazenamento. Fotos/documentos usam o seletor seguro.
            if(!isIOSWebRuntime() || isStandaloneWebRuntime()){
                if(messagingSupported && 'Notification' in window && Notification.permission==='default'){
                    try{await Notification.requestPermission();}catch(_){}
                }
                await ensurePushRegistrationSilently();
            }
            // Alguns navegadores bloqueiam getUserMedia sem gesto; se isso ocorrer, o pedido reaparece ao gravar.
            await window.requestEloMicrophonePermission({silent:true});
        }
    }catch(e){console.warn('Permissões iniciais:',e);}
    await window.refreshNotificationNudge?.();
    return true;
};
window.maybeShowFirstRunPermissions=()=>false;

window.maybeShowNotificationIntro = async () => {
    if (!currentUser) return;
    await window.refreshNotificationNudge();
    const state = await getNotificationPermissionState();
    if (state === 'granted' || state === 'unsupported') return;
    const key = notificationIntroKey();
    if (localStorage.getItem(key) === '1') return;
    localStorage.setItem(key, '1');
    window.openNotificationPermissionPrompt();
};

export const scheduleFirstEntryExperience = () => {
    if (S.firstEntryExperienceScheduled || !currentUser) return;
    S.firstEntryExperienceScheduled = true;
    setTimeout(async () => {
        if (S.firstEntryExperienceRunning || !currentUser) return;
        S.firstEntryExperienceRunning = true;
        try {
            await window.refreshNotificationNudge();
            await window.requestDirectFirstRunPermissions?.();
            await ensurePushRegistrationSilently();
            const opened = window.showWhatsNew();
            // Sem modal interno de permissões: o sistema já foi solicitado acima.
        } finally { S.firstEntryExperienceRunning = false; }
    }, 700);
};

window.openNotificationSettings = () => {
    const p = {...DEFAULT_NOTIFICATION_PREFS, ...(window.notificationPrefs||{})};
    const rows = [
        ['messages','💬 Mensagens','Novas mensagens do seu parceiro'],
        ['quests','🎯 Missões','Missões concluídas e aprovações'],
        ['streak','🔥 Chama','Check-ins e alertas da Chama'],
        ['vouchers','🎁 Vouchers','Vouchers enviados ou usados'],
        ['moments','📸 Momentos','Novos momentos adicionados'],
        ['achievements','🏆 Conquistas','Conquistas e recompensas'],
        ['daily','💭 Pergunta do Dia','Respostas e novidades da pergunta'],
        ['games','🎲 Jogos','Novas rodadas e desafios do seu amor'],
        ['recanto','🌱 Recanto do Elo','Quando seu amor visita e ajuda na sua fazenda'],
        ['system','✨ Sistema','Avisos gerais do Elo'],
        ['hideContent','🔐 Ocultar conteúdo','Mostra apenas “Você recebeu uma nova notificação no Elo” na tela bloqueada']
    ];
    openGenericModal(`<div class="space-y-4"><div class="flex items-center justify-between"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">⚙️ Preferências</p><h3 class="text-xl font-black text-white">Notificações</h3></div><button data-click="closeGenericModal()" class="text-slate-500">✕</button></div><p class="text-xs text-slate-400">Escolha quais tipos podem gerar notificações no seu aparelho. O Elo não cria uma segunda central de avisos dentro do app.</p><div class="space-y-2">${rows.map(([key,title,desc])=>`<label class="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900 border border-slate-800 cursor-pointer"><div><p class="text-sm font-bold text-white">${title}</p><p class="text-[10px] text-slate-500 mt-1">${desc}</p></div><input type="checkbox" class="w-5 h-5 accent-pink-600" data-notif-pref="${key}" ${p[key]?'checked':''}></label>`).join('')}</div><button data-click="saveNotificationSettingsFromUI()" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Salvar preferências</button></div>`);
};

window.saveNotificationSettingsFromUI = async () => {
    const prefs = {};
    document.querySelectorAll('[data-notif-pref]').forEach(el => prefs[el.dataset.notifPref] = el.checked);
    await saveNotificationPrefs(prefs);
    closeGenericModal();
};

window.enablePushNotifications = async () => {
    if (isNativeApp) {
        S.nativePushInitialized = false;
        const ok = await initNativePush({requestPermission:true});
        if (ok) closeGenericModal();
        await window.refreshNotificationNudge?.();
        return ok;
    }
    if (!messagingSupported) return showToast('Este aparelho/navegador não suporta notificações push.', 'error');
    if (FCM_VAPID_KEY.includes('COLE_SUA')) return showToast('Configure a chave VAPID do Firebase antes de ativar as notificações.', 'info');
    try {
        if (Notification.permission === 'denied') return showToast('As notificações estão bloqueadas no navegador. Ative-as nas configurações do site.', 'info');
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') return showToast('Permissão de notificações não concedida.', 'info');
        const registration = await navigator.serviceWorker.ready;
        const token = await getToken(messaging, { vapidKey: FCM_VAPID_KEY, serviceWorkerRegistration: registration });
        if (!token || !currentUser) throw new Error('Token FCM não disponível.');
        await saveFcmToken(token, 'web');
        S.pushInitialized = true;
        closeGenericModal();
        await window.refreshNotificationNudge?.();
        showToast('🔔 Notificações ativadas neste aparelho!', 'success');
    } catch (e) { console.error('FCM:', e); showToast('Não foi possível ativar as notificações. Verifique o FCM/VAPID.', 'error'); }
};

export const initForegroundPush = () => {
    if (!messagingSupported || S.foregroundPushInitialized) return;
    S.foregroundPushInitialized = true;
    try {
        onMessage(messaging, payload => {
            // V36.6.2 · sem "notificação dentro da notificação". O conteúdo
            // do Elo é atualizado pelos listeners do Firestore naturalmente.
            // Mantemos o listener apenas para o ciclo de vida do FCM em foreground.
        });
    } catch(e) {
        S.foregroundPushInitialized = false;
        console.warn('FCM foreground:', e);
    }
};
