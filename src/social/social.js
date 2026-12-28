// Amigos entre Elos: código social, pedidos e chat social.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc, startAfter } from 'firebase/firestore';
import { S } from '../core/state.js';
import { docsWithId } from '../core/live-list.js';
import { SOCIAL_CHAT_HISTORY_PAGE, SOCIAL_CHAT_INITIAL_LIMIT } from '../core/state.js';
import { callSocial } from '../core/worker-client.js';
import { escapeHTML } from '../ui/html.js';
import { updateUI } from '../ui/render.js';
import { markSocialChatRead, noteSocialMessageSent } from '../chat/chat-list.js';
import { chatDateKey, chatDateLabel } from '../chat/composer.js';
import { renderChatText } from '../chat/messages.js';
import { couplePortrait } from './social-cards.js';
import { applyChatAppearance } from '../themes/chat-appearance.js';

/* =========================================================
   V34 · AMIZADES ENTRE ELOS
   ========================================================= */

const SOCIAL_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// V37 · Nome de quem mandou (a pessoa, não o casal): primeiro nome do perfil no Elo.
export const getMySocialPersonName = () => {
    const full = String(coupleData?.users?.[currentUser?.uid]?.name || currentUser?.displayName || '').trim();
    return (full.split(/\s+/)[0] || 'Alguém').slice(0, 40);
};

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
    // V37 · Etapa 5: a conversa com o Elo amigo abre na aba Chat (lista de conversas).
    if (window.activeTab !== 'chat' && window.activeTab) S.chatReturnTab = window.activeTab;
    S.activeTab = 'chat';
    window.activeTab = 'chat';
    document.body.dataset.eloTab = 'chat';
    S.chatView = 'friend';
    document.body.dataset.eloChatView = 'friend';
    const mainEl = document.getElementById('main-content');
    if (mainEl) mainEl.innerHTML = '';

    updateUI();
    markSocialChatRead(friendId, true);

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
                const recent = docsWithId(snap.docs)
                    .map(m=>({...m,_optimistic:false}))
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

                if (window.activeTab === 'chat' &&
                    S.chatView === 'friend' &&
                    S.socialChatFriendId === friendId) {
                    renderSocialChatOnly();
                    if (!document.hidden) markSocialChatRead(friendId);
                }
            },
            err => {
                console.warn('Chat social:',err);
                S.socialChatReady = true;
                if (window.activeTab === 'chat') renderSocialChatOnly();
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

        const older = docsWithId(snap.docs)
            .map(m=>({...m,_optimistic:false}))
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

    if (window.activeTab === 'chat') window.eloEnterChatView?.('list');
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
        senderUid:currentUser.uid,
        senderPersonName:getMySocialPersonName(),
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

        const now = Date.now();
        const summary = {
            members:[coupleId,friendId],
            updatedAt:now,
            lastMessage:text.slice(0,100),
            lastAt:message.timestamp,
            lastSenderCoupleId:coupleId,
            lastSenderName:message.senderPersonName || message.senderName,
            readBy:{[currentUser.uid]:now}
        };
        noteSocialMessageSent(friendId, summary);
        setDoc(doc(db,'eloSocialChats',getSocialChatId(friendId)), summary, {merge:true}).catch(()=>{});
    } catch (e) {
        console.error('Enviar mensagem social:',e);
        S.socialChatMessages = S.socialChatMessages.filter(m=>m.id!==messageRef.id);
        renderSocialChatOnly();
        showToast('Não foi possível enviar a mensagem.','error');
    }
};

export const renderSocialChatOnly = () => {
    if (window.activeTab !== 'chat' || S.chatView !== 'friend') return;

    const main = document.getElementById('main-content');
    if (!main) return;

    const friendId = S.socialChatFriendId;
    const friend = coupleData?.social?.friends?.[friendId];
    if (!friend) { window.closeSocialChat(); return; }

    const oldInput = document.getElementById('social-chat-input');
    const draft = oldInput?.value || '';
    const hadFocus = document.activeElement === oldInput;
    const oldScroller = document.getElementById('social-chat-messages');
    const wasNearBottom = oldScroller
        ? oldScroller.scrollHeight-oldScroller.scrollTop-oldScroller.clientHeight < 100
        : true;

    const card = S.socialCards?.[friendId] || { people: [] };
    const name = friend.displayName || card.displayName || 'Elo amigo';
    const hm = t => new Date(Number(t||Date.now())).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});

    const historyControl = S.socialChatHasMore && S.socialChatMessages.length
        ? `<div class="elo-chat-history"><button ${S.socialChatLoadingOlder?'disabled':''} data-click="loadOlderSocialMessages()">${S.socialChatLoadingOlder?'Carregando…':'Carregar mensagens antigas'}</button></div>`
        : '';

    let lastDay = '';
    const list = S.socialChatMessages;
    const messagesHTML = list.length
        ? list.map((m, i) => {
            const mine = m.senderCoupleId === coupleId;
            const day = chatDateKey(m.timestamp);
            const divider = day !== lastDay ? `<div class="elo-chat-day"><span>${chatDateLabel(m.timestamp)}</span></div>` : '';
            lastDay = day;
            const prev = list[i-1], next = list[i+1];
            // Agrupa por pessoa (mensagens antigas, sem senderUid, continuam agrupando pelo casal).
            const same = (a, b) => a && b && a.senderCoupleId === b.senderCoupleId && (a.senderUid || '') === (b.senderUid || '') && chatDateKey(a.timestamp) === chatDateKey(b.timestamp) && Math.abs(Number(a.timestamp)-Number(b.timestamp)) < 5*60*1000;
            const groupedPrev = !divider && same(prev, m);
            const groupedNext = same(m, next) && chatDateKey(next?.timestamp) === day;
            const cls = [mine?'me':'them', groupedPrev?'grouped grouped-prev':'', groupedNext?'grouped-next':''].filter(Boolean).join(' ');
            // Outro casal: nome da pessoa + o casal em cinza. Do nosso lado: só quando foi o seu amor.
            const partnerOnMySide = mine && m.senderUid && m.senderUid !== currentUser?.uid;
            const who = groupedPrev ? ''
                : !mine ? (m.senderPersonName
                    ? `<p class="elo-social-sender">${escapeHTML(m.senderPersonName)}<span> · ${escapeHTML(m.senderName||name)}</span></p>`
                    : `<p class="elo-social-sender">${escapeHTML(m.senderName||name)}</p>`)
                : partnerOnMySide ? `<p class="elo-social-sender is-partner">${escapeHTML(m.senderPersonName||'Seu amor')}</p>` : '';
            const meta = `<div class="elo-message-meta"><span>${hm(m.timestamp)}</span>${mine ? (m._optimistic ? '<i class="ph-bold ph-clock"></i>' : '<i class="ph-bold ph-check text-[11px] text-white/55"></i>') : ''}</div>`;
            return `${divider}<div class="elo-message-row ${cls}"><div class="elo-message-stack"><div class="elo-message-bubble">${who}<div class="elo-message-text">${renderChatText(m.text||'')}</div>${meta}</div></div></div>`;
        }).join('')
        : S.socialChatReady
            ? `<div class="elo-social-chat-empty">${couplePortrait(card,'md')}<b>Comecem a conversar 👋</b><small>Este chat é entre os dois Elos: vocês dois e ${escapeHTML(name)}.</small></div>`
            : `<div class="elo-social-chat-empty"><i class="ph-bold ph-spinner-gap animate-spin text-2xl"></i><small>Abrindo conversa…</small></div>`;

    const existing = main.querySelector('.elo-chat-shell.is-social');
    if (existing && existing.dataset.friend === friendId) {
        const box = document.getElementById('social-chat-messages');
        if (box) box.innerHTML = historyControl + messagesHTML;
    } else {
        main.innerHTML = `<div class="elo-chat-shell is-social" data-friend="${escapeHTML(friendId)}">
            <div class="elo-chat-header elo-wa-header">
                <button type="button" data-click="closeSocialChat()" class="elo-wa-back" aria-label="Voltar"><i class="ph-bold ph-arrow-left"></i></button>
                <button type="button" data-click="openFriendProfile('${escapeHTML(friendId)}')" class="elo-wa-who" aria-label="Ver o Elo amigo">
                    <span class="elo-social-chat-pair">${couplePortrait(card,'sm')}</span>
                    <span class="flex-1 min-w-0 text-left"><span class="elo-wa-name block truncate">${escapeHTML(name)}</span><span class="elo-wa-status block">Elo amigo${friend.code ? ' · #'+escapeHTML(friend.code) : ''}</span></span>
                </button>
                <button data-click="openFriendProfile('${escapeHTML(friendId)}')" class="elo-wa-icon" aria-label="Mais opções"><i class="ph-bold ph-dots-three-vertical"></i></button>
            </div>
            <div class="elo-chat-stage relative flex-1 min-h-0"><div class="elo-chat-messages hide-scrollbar h-full" id="social-chat-messages">${historyControl}${messagesHTML}</div></div>
            <div class="elo-chat-composer"><div class="elo-compose-row has-text">
                <div class="elo-chat-input-wrap elo-wa-input"><textarea id="social-chat-input" rows="1" maxlength="1500" placeholder="Mensagem" data-input="eloAutoGrow(this, 110)" data-enter="sendSocialMessage()">${escapeHTML(draft)}</textarea></div>
                <button data-click="sendSocialMessage()" class="elo-chat-send elo-social-send" aria-label="Enviar"><i class="ph-fill ph-paper-plane-right text-xl"></i></button>
            </div></div>
        </div>`;
        requestAnimationFrame(() => applyChatAppearance());
    }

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
    if (hadFocus && input && document.activeElement !== input) {
        requestAnimationFrame(()=>input.focus({preventScroll:true}));
    }
};
