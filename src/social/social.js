// Amigos entre Elos: código social, pedidos e chat social.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc, startAfter } from 'firebase/firestore';
import { S } from '../core/state.js';
import { SOCIAL_CHAT_HISTORY_PAGE, SOCIAL_CHAT_INITIAL_LIMIT } from '../core/state.js';
import { callSocial } from '../core/worker-client.js';
import { escapeHTML } from '../ui/html.js';
import { updateUI } from '../ui/render.js';

/* =========================================================
   V34 · AMIZADES ENTRE ELOS
   ========================================================= */

const SOCIAL_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const getEloSocialName = (data = coupleData) => {
    const users = Object.values(data?.users || {});
    const names = users
        .map(u => String(u?.name || '').trim())
        .filter(Boolean)
        .slice(0,2);

    if (names.length >= 2) return `${names[0]} & ${names[1]}`;
    if (names.length === 1) return `Elo de ${names[0]}`;
    return 'Um Elo';
};

export const normalizeSocialCode = value =>
    String(value || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g,'')
        .replace(/[01IO]/g,'')
        .slice(0,6);

window.normalizeSocialCodeInput = input => {
    if (!input) return;
    input.value = normalizeSocialCode(input.value);
};

const makeRandomSocialCode = () => {
    let code = '';
    for (let i=0;i<6;i++) {
        code += SOCIAL_CODE_ALPHABET[
            Math.floor(Math.random()*SOCIAL_CODE_ALPHABET.length)
        ];
    }
    return code;
};

// V37 · Amizades entre Elos passam só pelo Worker (/social). O app nunca lê nem grava
// o documento de outro casal; o código público fica em socialProfiles/{código}.
let socialProfileEnsuredFor = '';
export const ensureSocialProfile = async () => {
    if (!coupleId || !coupleData || !currentUser) return;
    if (Object.keys(coupleData.users || {}).length < 2) return;
    // Roda uma vez por sessão/Elo, ou de novo quando o nome do casal muda.
    const signature = `${coupleId}|${normalizeSocialCode(coupleData?.social?.code || '')}|${getEloSocialName(coupleData)}`;
    if (socialProfileEnsuredFor === signature) return;
    try {
        const server = await callSocial('social.ensureProfile', {});
        if (!server.pending) socialProfileEnsuredFor = signature;
    } catch (e) { console.warn('Perfil social:', e); }
};

window.copySocialCode = async () => {
    const code = normalizeSocialCode(coupleData?.social?.code || '');
    if (!code) return showToast('O código social ainda está sendo preparado.', 'info');

    try {
        await navigator.clipboard.writeText(code);
        showToast('Código de amizade copiado! 🤝', 'success');
    } catch (_) {
        showToast(`Código de amizade: ${code}`, 'info');
    }
};

export const getSocialFriends = () =>
    Object.entries(coupleData?.social?.friends || {})
        .map(([id,friend]) => ({coupleId:id,...(friend||{})}))
        .sort((a,b)=>String(a.displayName||'').localeCompare(String(b.displayName||''),'pt-BR'));

export const getIncomingFriendRequests = () =>
    Object.entries(coupleData?.social?.friendRequestsIncoming || {})
        .map(([id,request]) => ({coupleId:id,...(request||{})}))
        .sort((a,b)=>Number(b.sentAt||0)-Number(a.sentAt||0));

export const getOutgoingFriendRequests = () =>
    Object.entries(coupleData?.social?.friendRequestsOutgoing || {})
        .map(([id,request]) => ({coupleId:id,...(request||{})}));

window.sendEloFriendRequest = async () => {
    if (!coupleId || !coupleData) return;
    const input = document.getElementById('elo-friend-code');
    const code = normalizeSocialCode(input?.value || '');
    if (code.length !== 6) {
        input?.focus({preventScroll:true});
        return showToast('Digite os 6 caracteres do código de amizade.', 'info');
    }
    if (code === normalizeSocialCode(coupleData?.social?.code || '')) {
        return showToast('Esse é o código do seu próprio Elo 😄', 'info');
    }
    if (getSocialFriends().some(friend => normalizeSocialCode(friend.code) === code)) {
        return showToast('Vocês já são Elos amigos ❤️', 'info');
    }
    try {
        const server = await callSocial('social.request', { code });
        if (input) input.value = '';
        showToast(server.becameFriends ? `Agora vocês e ${server.displayName} são Elos amigos! ❤️` : `Pedido enviado para ${server.displayName}! 🤝`, 'success');
    } catch (e) {
        console.error('Pedido de amizade:', e);
        const tone = ['already_friends','self','target_incomplete'].includes(e?.code) ? 'info' : 'error';
        showToast(e.message || 'Não foi possível enviar o pedido agora.', tone);
    }
};

window.acceptEloFriendRequest = async fromCoupleId => {
    if (!coupleId || !fromCoupleId || fromCoupleId === coupleId) return;
    try {
        await callSocial('social.accept', { otherCoupleId: fromCoupleId });
        showToast('Agora vocês são Elos amigos! ❤️','success');
    } catch (e) {
        console.error('Aceitar amizade:', e);
        showToast(e.message || 'Não foi possível aceitar este pedido.','error');
    }
};

window.declineEloFriendRequest = async fromCoupleId => {
    if (!coupleId || !fromCoupleId) return;
    try {
        await callSocial('social.decline', { otherCoupleId: fromCoupleId });
        showToast('Pedido recusado.','info');
    } catch (e) {
        console.error('Recusar amizade:', e);
        showToast(e.message || 'Não foi possível recusar o pedido.','error');
    }
};

window.removeEloFriend = async friendId => {
    if (!coupleId || !friendId) return;
    openEloConfirm({title:'Remover Elo amigo?',message:'O casal será removido da lista de amigos dos dois lados. As conversas antigas não serão apagadas automaticamente.',confirmLabel:'Remover amizade',danger:true,onConfirm:async()=>{
        try{
            await callSocial('social.remove',{otherCoupleId:friendId});
            if(S.socialChatFriendId===friendId) closeSocialChat();
            showToast('Amizade removida.','info');
        }catch(e){console.error('Remover amizade:',e);showToast(e.message||'Não foi possível remover a amizade.','error');}
    }});
};

export const getSocialChatId = friendId =>
    [String(coupleId),String(friendId)].sort().join('__');

export const getSocialChatMessagesCollection = friendId =>
    collection(
        db,
        'eloSocialChats',
        getSocialChatId(friendId),
        'messages'
    );

const mergeSocialMessages = (...groups) => {
    const byId = new Map();
    groups.flat().filter(Boolean).forEach(message => {
        byId.set(message.id, {...byId.get(message.id), ...message});
    });
    return [...byId.values()].sort((a,b)=>Number(a.timestamp||0)-Number(b.timestamp||0));
};

window.openSocialChat = friendId => {
    if (!friendId || !coupleData?.social?.friends?.[friendId]) return;

    if (S.unsubscribeSocialChat) {
        S.unsubscribeSocialChat();
        S.unsubscribeSocialChat = null;
    }

    S.socialChatFriendId = friendId;
    S.socialView = 'chat';
    S.socialChatMessages = [];
    S.socialChatReady = false;
    S.socialChatHistoryCursor = null;
    S.socialChatHasMore = true;
    S.socialChatLoadingOlder = false;
    S.socialScrollRestore = null;
    S.activeTab = 'friends';
    window.activeTab = 'friends';
    document.body.dataset.eloTab = 'friends';

    updateUI();

    try {
        const chatId = getSocialChatId(friendId);

        setDoc(
            doc(db,'eloSocialChats',chatId),
            {
                members:[coupleId,friendId],
                updatedAt:Date.now()
            },
            {merge:true}
        ).catch(()=>{});

        // V35: somente as mensagens mais recentes ficam em tempo real.
        S.unsubscribeSocialChat = onSnapshot(
            query(
                getSocialChatMessagesCollection(friendId),
                orderBy('timestamp','desc'),
                limit(SOCIAL_CHAT_INITIAL_LIMIT)
            ),
            snap => {
                const recent = snap.docs
                    .map(d=>({id:d.id,...d.data(),_optimistic:false}))
                    .reverse();

                if (!S.socialChatReady) {
                    S.socialChatMessages = recent;
                    S.socialChatHistoryCursor = snap.docs.length
                        ? snap.docs[snap.docs.length-1]
                        : null;
                    S.socialChatHasMore = snap.docs.length === SOCIAL_CHAT_INITIAL_LIMIT;
                } else {
                    // Preserva páginas antigas já carregadas e substitui mensagens otimistas pelo snapshot real.
                    S.socialChatMessages = mergeSocialMessages(S.socialChatMessages,recent);
                }

                S.socialChatReady = true;

                if (window.activeTab === 'friends' &&
                    S.socialView === 'chat' &&
                    S.socialChatFriendId === friendId) {
                    renderSocialChatOnly();
                }
            },
            err => {
                console.warn('Chat social:',err);
                S.socialChatReady = true;
                if (window.activeTab === 'friends') renderSocialChatOnly();
            }
        );
    } catch (e) {
        console.warn('Abrir chat social:',e);
    }
};

window.loadOlderSocialMessages = async () => {
    if (
        S.socialChatLoadingOlder ||
        !S.socialChatHasMore ||
        !S.socialChatHistoryCursor ||
        !S.socialChatFriendId
    ) return;

    const scroller = document.getElementById('social-chat-messages');
    S.socialScrollRestore = scroller
        ? {height:scroller.scrollHeight, top:scroller.scrollTop}
        : null;

    S.socialChatLoadingOlder = true;
    renderSocialChatOnly();

    try {
        const snap = await getDocs(
            query(
                getSocialChatMessagesCollection(S.socialChatFriendId),
                orderBy('timestamp','desc'),
                startAfter(S.socialChatHistoryCursor),
                limit(SOCIAL_CHAT_HISTORY_PAGE)
            )
        );

        const older = snap.docs
            .map(d=>({id:d.id,...d.data(),_optimistic:false}))
            .reverse();

        if (snap.docs.length) {
            S.socialChatHistoryCursor = snap.docs[snap.docs.length-1];
        }
        if (snap.docs.length < SOCIAL_CHAT_HISTORY_PAGE) {
            S.socialChatHasMore = false;
        }

        S.socialChatMessages = mergeSocialMessages(older,S.socialChatMessages);
    } catch (e) {
        console.warn('Histórico do chat social:',e);
        showToast('Não foi possível carregar mensagens antigas.','error');
    } finally {
        S.socialChatLoadingOlder = false;
        renderSocialChatOnly();
    }
};

window.closeSocialChat = () => {
    if (S.unsubscribeSocialChat) {
        S.unsubscribeSocialChat();
        S.unsubscribeSocialChat = null;
    }

    S.socialChatFriendId = '';
    S.socialChatMessages = [];
    S.socialChatReady = false;
    S.socialChatHistoryCursor = null;
    S.socialChatHasMore = true;
    S.socialChatLoadingOlder = false;
    S.socialScrollRestore = null;
    S.socialView = 'list';

    if (window.activeTab === 'friends') updateUI();
};

window.sendSocialMessage = async () => {
    if (!S.socialChatFriendId || !coupleId) return;

    const friendId = S.socialChatFriendId;
    const input = document.getElementById('social-chat-input');
    const text = String(input?.value || '').trim();
    if (!text) return;

    if (text.length > 1500) {
        return showToast('Mensagem muito longa.','info');
    }

    const friend = coupleData?.social?.friends?.[friendId];
    if (!friend) return showToast('Este Elo não está mais na sua lista de amigos.','error');

    const messageRef = doc(getSocialChatMessagesCollection(friendId));
    const message = {
        id:messageRef.id,
        senderCoupleId:coupleId,
        senderName:getEloSocialName(coupleData),
        text,
        timestamp:Date.now(),
        _optimistic:true
    };

    if (input) {
        input.value='';
        input.style.height='auto';
    }

    // A mensagem aparece no mesmo instante; Firestore sincroniza depois.
    S.socialChatMessages = mergeSocialMessages(S.socialChatMessages,message);
    renderSocialChatOnly();

    try {
        const {id,_optimistic,...remoteMessage} = message;
        await setDoc(messageRef,remoteMessage);

        setDoc(
            doc(db,'eloSocialChats',getSocialChatId(friendId)),
            {
                members:[coupleId,friendId],
                updatedAt:Date.now(),
                lastMessage:text.slice(0,100)
            },
            {merge:true}
        ).catch(()=>{});
    } catch (e) {
        console.error('Enviar mensagem social:',e);
        S.socialChatMessages = S.socialChatMessages.filter(m=>m.id!==messageRef.id);
        renderSocialChatOnly();
        showToast('Não foi possível enviar a mensagem.','error');
    }
};

export const renderSocialChatOnly = () => {
    if (window.activeTab !== 'friends' || S.socialView !== 'chat') return;

    const main = document.getElementById('main-content');
    if (!main) return;

    const friend = coupleData?.social?.friends?.[S.socialChatFriendId];

    if (!friend) {
        S.socialView='list';
        S.socialChatFriendId='';
        updateUI();
        return;
    }

    const oldInput = document.getElementById('social-chat-input');
    const draft = oldInput?.value || '';
    const hadFocus = document.activeElement === oldInput;
    const oldScroller = document.getElementById('social-chat-messages');
    const wasNearBottom = oldScroller
        ? oldScroller.scrollHeight-oldScroller.scrollTop-oldScroller.clientHeight < 100
        : true;

    const historyControl = S.socialChatHasMore
        ? `<div class="flex justify-center py-1"><button ${S.socialChatLoadingOlder?'disabled':''} onclick="loadOlderSocialMessages()" class="px-3 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-[9px] font-black text-slate-400 disabled:opacity-60">${S.socialChatLoadingOlder?'<i class="ph-bold ph-spinner-gap animate-spin mr-1"></i>Carregando…':'↑ Mensagens anteriores'}</button></div>`
        : (S.socialChatMessages.length ? '<p class="text-center text-[8px] text-slate-700 py-1">Início da conversa</p>' : '');

    const messagesHTML = S.socialChatMessages.length
        ? S.socialChatMessages.map(m=>{
            const mine = m.senderCoupleId === coupleId;
            return `
                        <div class="flex ${mine?'justify-end':'justify-start'}">
                            <div class="max-w-[82%] rounded-2xl ${mine?'bg-purple-600 text-white rounded-br-md':'bg-slate-800 text-slate-200 border border-slate-700 rounded-bl-md'} px-3 py-2 shadow-md ${m._optimistic?'opacity-80':''}">
                                ${mine?'':`<p class="text-[8px] uppercase tracking-widest font-black text-purple-300 mb-1">${escapeHTML(m.senderName||friend.displayName||'Elo amigo')}</p>`}
                                <p class="text-sm whitespace-pre-wrap break-words">${escapeHTML(m.text||'')}</p>
                                <p class="text-[8px] ${mine?'text-purple-100/70':'text-slate-500'} mt-1 text-right">${m._optimistic?'<i class="ph-bold ph-clock mr-1"></i>':''}${new Date(Number(m.timestamp||Date.now())).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</p>
                            </div>
                        </div>
                    `;
        }).join('')
        : S.socialChatReady
            ? `<div class="text-center text-slate-500 py-12"><i class="ph-fill ph-chat-circle-dots text-3xl text-purple-400"></i><p class="text-sm font-bold mt-3">Comecem a conversar 👋</p><p class="text-xs mt-1">Este chat é entre os dois Elos.</p></div>`
            : `<div class="text-center text-slate-500 py-12"><i class="ph-bold ph-spinner-gap animate-spin text-2xl text-purple-400"></i><p class="text-xs font-bold mt-3">Abrindo conversa…</p></div>`;

    main.innerHTML=`
                <div class="h-[calc(100dvh-175px)] flex flex-col">
                    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex items-center gap-3 shadow-lg">
                        <button onclick="closeSocialChat()" class="w-9 h-9 rounded-xl bg-slate-800 text-slate-300 grid place-items-center"><i class="ph-bold ph-arrow-left"></i></button>
                        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/20 grid place-items-center text-purple-300"><i class="ph-fill ph-users-three text-xl"></i></div>
                        <div class="min-w-0 flex-1">
                            <p class="font-black text-white truncate">${escapeHTML(friend.displayName||'Elo amigo')}</p>
                            <p class="text-[9px] text-slate-500">Chat entre Elos · ${escapeHTML(friend.code||'')}</p>
                        </div>
                        <button onclick="removeEloFriend('${S.socialChatFriendId}')" class="w-9 h-9 rounded-xl bg-slate-800 text-slate-500 grid place-items-center" title="Remover amizade"><i class="ph-bold ph-dots-three-vertical"></i></button>
                    </div>

                    <div id="social-chat-messages" class="flex-1 min-h-0 overflow-y-auto hide-scrollbar space-y-2 px-1 py-3 overscroll-contain">
                        ${historyControl}
                        ${messagesHTML}
                    </div>

                    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-2 flex items-end gap-2">
                        <textarea
                            id="social-chat-input"
                            rows="1"
                            maxlength="1500"
                            placeholder="Mensagem para este Elo…"
                            oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,100)+'px'"
                            onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendSocialMessage();}"
                            class="flex-1 min-w-0 resize-none bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500 max-h-[100px]"
                        >${escapeHTML(draft)}</textarea>
                        <button onclick="sendSocialMessage()" class="w-11 h-11 shrink-0 rounded-xl bg-purple-600 text-white grid place-items-center active:scale-95"><i class="ph-fill ph-paper-plane-right text-xl"></i></button>
                    </div>
                </div>
            `;

    const scroller = document.getElementById('social-chat-messages');
    if (scroller) {
        if (S.socialScrollRestore) {
            const restore = S.socialScrollRestore;
            S.socialScrollRestore = null;
            requestAnimationFrame(()=>{
                scroller.scrollTop = restore.top + Math.max(0,scroller.scrollHeight-restore.height);
            });
        } else if (wasNearBottom) {
            requestAnimationFrame(()=>{scroller.scrollTop=scroller.scrollHeight;});
        }
    }

    const input = document.getElementById('social-chat-input');
    if (hadFocus && input) {
        requestAnimationFrame(()=>input.focus({preventScroll:true}));
    }
};
