// Renderização da aba Chat e ajuste ao teclado (visualViewport).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { setChatMessagesHtml } from './incremental-render.js';
import { S } from '../core/state.js';
import { bindAudioPlayers, updateRecordingUI } from './audio.js';
import { chatDateKey, chatDateLabel, resizeChatComposer, syncChatComposerAction } from './composer.js';
import { isChatGiftOpened } from './gifts.js';
import { bindChatMessageGestures, bindChatScrollBehavior, isChatNearBottom, updateChatNewMessagesButton } from './interactions.js';
import { cachedPrivateChatMediaUrl, formatAudioDuration, hydrateChatMedia } from './media.js';
import { chatFileIcon, chatFileLabel, chatMessagePreviewText, renderChatText } from './messages.js';
import { effectivePartnerPresence } from './presence.js';
import { getProfileName } from '../core/people.js';
import { applyChatAppearance } from '../themes/chat-appearance.js';
import { escapeHTML } from '../ui/html.js';
import { duelCardHTML } from '../games/duel.js';
import { chatPartnerAvatarHTML, chatStatus, chatStatusClass } from './chat-header.js';
import './emoji-panel.js';
import { bindHoldToRecord } from './hold-record.js';
import { renderChatList } from './chat-list.js';
import { renderSocialChatOnly } from '../social/social.js';

export const renderChatOnly = () => {
    if (window.activeTab !== 'chat') return;
    document.body.dataset.eloChatView = S.chatView;
    if (S.chatView === 'list') return renderChatList();
    if (S.chatView === 'friend') return renderSocialChatOnly();
    const main=document.getElementById('main-content'); if(!main)return;

    const oldInput=document.getElementById('chat-input');
    if(oldInput) S.chatDraft=oldInput.value;
    const oldScroller=document.getElementById('chat-messages');
    if(oldScroller) S.chatWasNearBottom=(oldScroller.scrollHeight-oldScroller.scrollTop-oldScroller.clientHeight)<110;
    const hadFocus=document.activeElement===oldInput;

    const users=coupleData?.users||{};
    const partnerUid=Object.keys(users).find(id=>id!==currentUser.uid);
    const partner=partnerUid?users[partnerUid]:null;
    const presence=effectivePartnerPresence(partner);
    const typing=presence.typing;
    const online=presence.online;
    const formatTime=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    const reactionsFor=m=>Object.values(m.reactions||{}).filter(Boolean).reduce((a,e)=>(a[e]=(a[e]||0)+1,a),{});
    const readState=m=>Object.keys(m.readBy||{}).length>1?'<i class="ph-bold ph-checks text-[11px] text-sky-400" title="Lida"></i>':'<i class="ph-bold ph-check text-[11px] text-white/55" title="Enviada"></i>';
    let lastDay='';

    // Fotos escolhidas no mesmo envio continuam sendo mensagens independentes no Firestore/R2,
    // mas são apresentadas como um único álbum no Chat (estilo mensageiro moderno).
    const renderMessages=[];
    const consumedPhotoBatches=new Set();
    S.chatMessages.forEach(message=>{
        if(message.type==='image' && message.mediaBatchId){
            if(consumedPhotoBatches.has(message.mediaBatchId))return;
            consumedPhotoBatches.add(message.mediaBatchId);
            const group=S.chatMessages
                .filter(x=>x.type==='image' && x.mediaBatchId===message.mediaBatchId && x.senderId===message.senderId)
                .sort((a,b)=>(a.mediaBatchIndex-b.mediaBatchIndex)||(a.timestamp-b.timestamp));
            if(group.length>1){
                const first=group[0], last=group[group.length-1];
                renderMessages.push({...first,id:first.id,type:'image_group',imageGroup:group,text:group.find(x=>x.text)?.text||'',timestamp:last.timestamp,readBy:last.readBy||{},_uploading:group.some(x=>x._uploading),_failed:group.some(x=>x._failed),sendState:group.some(x=>x.sendState==='uploading')?'uploading':'sent'});
                return;
            }
        }
        renderMessages.push(message);
    });

    const unreadAt=Number(S.chatUnreadMarkerAt||0), unreadUntil=Number(S.chatUnreadMarkerUntil||0);
    const unreadN=unreadAt?renderMessages.filter(x=>x.senderId!==currentUser.uid&&x.timestamp>unreadAt&&x.timestamp<=unreadUntil).length:0;
    let unreadShown=false;
    const msgHTML=renderMessages.map((m,index)=>{
        const isMe=m.senderId===currentUser.uid;
        const prev=renderMessages[index-1], next=renderMessages[index+1];
        const closeInTime=(a,b)=>a&&b&&Math.abs(Number(a.timestamp||0)-Number(b.timestamp||0))<5*60*1000&&chatDateKey(a.timestamp)===chatDateKey(b.timestamp);
        const groupedPrev=!!(prev&&prev.senderId===m.senderId&&closeInTime(prev,m));
        const groupedNext=!!(next&&next.senderId===m.senderId&&closeInTime(m,next));
        const day=chatDateKey(m.timestamp);
        let divider=day!==lastDay?`<div class="elo-chat-day"><span>${chatDateLabel(m.timestamp)}</span></div>`:'';
        if(unreadN&&!unreadShown&&!isMe&&m.timestamp>unreadAt&&m.timestamp<=unreadUntil){unreadShown=true;divider+=`<div class="elo-chat-unread" id="elo-chat-unread"><span>${unreadN} mensage${unreadN===1?'m não lida':'ns não lidas'}</span></div>`;}
        lastDay=day;
        const reply=m.replyTo?`<button type="button" class="elo-message-reply" data-click="event.stopPropagation();jumpToChatMessage('${escapeHTML(m.replyTo.id||'')}')"><span>↩ ${escapeHTML(getProfileName(m.replyTo.senderId))}</span><b>${escapeHTML(m.replyTo.text||'Mídia')}</b></button>`:'';
        let content='';
        let mediaClass='';
        if(m.type==='image_group'){
            const group=m.imageGroup||[];
            const visible=group.slice(0,4);
            const tiles=visible.map((img,tileIndex)=>{
                const remaining=group.length-4;
                const more=(tileIndex===3&&remaining>0)?`<span class="elo-image-group-more">+${remaining}</span>`:'';
                let image='';
                if(img.localMediaUrl){
                    image=`<img src="${escapeHTML(img.localMediaUrl)}" decoding="async" alt="Foto ${tileIndex+1}" draggable="false">`;
                }else if(img.mediaKey){
                    const cachedSrc=cachedPrivateChatMediaUrl(img.mediaKey);
                    image=cachedSrc
                        ? `<span data-media-holder class="elo-image-group-holder"><img decoding="async" data-private-media-key="${escapeHTML(img.mediaKey)}" data-media-hydrated="1" src="${escapeHTML(cachedSrc)}" alt="Foto ${tileIndex+1}" draggable="false"></span>`
                        : `<span data-media-holder class="elo-image-group-holder"><span class="elo-chat-media-loading"><i class="ph-bold ph-image"></i></span><img loading="lazy" decoding="async" data-private-media-key="${escapeHTML(img.mediaKey)}" src="" class="opacity-0" alt="Foto ${tileIndex+1}" draggable="false"></span>`;
                }else{
                    image=`<img src="${escapeHTML(img.mediaUrl||img.text)}" loading="lazy" decoding="async" alt="Foto ${tileIndex+1}" draggable="false">`;
                }
                return `<button type="button" class="elo-image-group-tile" data-click="event.stopPropagation();openChatMediaViewer('${escapeHTML(img.id)}','${escapeHTML(m.mediaBatchId||'')}')" aria-label="Abrir foto ${tileIndex+1} de ${group.length}">${image}${more}</button>`;
            }).join('');
            content=`<div class="elo-image-group count-${Math.min(group.length,4)}">${tiles}</div>`;
            if(m.text)content+=`<div class="elo-image-caption">${renderChatText(m.text)}</div>`;
            mediaClass=' media image-album';
        } else if(m.type==='image'){
            if(m.localMediaUrl){
                const src=escapeHTML(m.localMediaUrl);
                content=`<img src="${src}" decoding="async" class="elo-message-image ${m._failed?'opacity-70':''}" alt="Imagem enviada no chat" draggable="false" data-click="event.stopPropagation();openChatMediaViewer('${m.id}')">`;
            } else if(m.mediaKey){
                const cachedSrc=cachedPrivateChatMediaUrl(m.mediaKey);
                content=cachedSrc
                    ? `<div data-media-holder><img decoding="async" data-private-media-key="${escapeHTML(m.mediaKey)}" data-media-hydrated="1" src="${escapeHTML(cachedSrc)}" class="elo-message-image" alt="Imagem enviada no chat" draggable="false" data-click="event.stopPropagation();openChatMediaViewer('${m.id}')"></div>`
                    : `<div data-media-holder class="elo-chat-media-loading-wrap"><div class="elo-chat-media-loading"><i class="ph-bold ph-image text-xl mb-1"></i><span>Carregando foto…</span></div><img loading="lazy" decoding="async" data-private-media-key="${escapeHTML(m.mediaKey)}" src="" class="elo-message-image opacity-0" alt="Imagem enviada no chat" draggable="false" data-click="event.stopPropagation();openChatMediaViewer('${m.id}')"></div>`;
            } else {
                const src=escapeHTML(m.mediaUrl||m.text); content=`<img src="${src}" loading="lazy" decoding="async" class="elo-message-image" alt="Imagem enviada no chat" draggable="false" data-click="event.stopPropagation();openChatMediaViewer('${m.id}')">`;
            }
            if(m.text) content += `<div class="elo-image-caption">${renderChatText(m.text)}</div>`;
            mediaClass=' media';
        } else if(m.type==='audio') {
            const duration=formatAudioDuration(m.duration);
            const localSrc=m.localMediaUrl ? escapeHTML(m.localMediaUrl) : '';
            const audioState=m._failed
                ? '<span class="elo-audio-state failed"><i class="ph-bold ph-warning-circle"></i> falhou</span>'
                : (m._uploading || m.sendState==='uploading')
                    ? '<span class="elo-audio-state"><i class="ph-bold ph-spinner-gap elo-spin"></i> sincronizando</span>'
                    : '<span class="elo-audio-state sent"><i class="ph-bold ph-check"></i> áudio</span>';
            const heard=isMe&&Object.keys(m.heardBy||{}).some(uid=>uid!==currentUser.uid);
            const waveHeights=[8,14,20,11,17,24,13,19,10,22,15,8,18,25,12,20,9,16,23,12,18,26,14,20,10,17,22,11];
            content=`<div class="elo-audio-player ${m._uploading?'is-uploading':''} ${m._failed?'is-failed':''}" data-duration="${Number(m.duration||0)}" data-message-id="${escapeHTML(m.id)}" data-media-holder><button class="elo-audio-play" data-click="event.stopPropagation();toggleChatAudio(this,'${escapeHTML(m.mediaKey||'')}')"><i class="ph-fill ph-play"></i></button><div class="elo-audio-main"><div class="elo-audio-wave elo-audio-seek-wave" aria-label="Progresso do áudio">${waveHeights.map((h,i)=>`<i data-wave-bar="${i}" style="height:${h}px"></i>`).join('')}</div><div class="elo-audio-track" role="slider" aria-label="Posição do áudio"><div class="elo-audio-progress"></div><span class="elo-audio-thumb"></span></div><div class="elo-audio-info"><span data-audio-time>0:00 / ${duration}</span>${heard?'<span class="elo-audio-heard"><i class="ph-bold ph-checks"></i> ouvido</span>':audioState}</div></div><button class="elo-audio-speed" data-click="event.stopPropagation();cycleChatAudioSpeed(this)">1x</button><audio ${localSrc?`src="${localSrc}"`:''} data-private-media-key="${escapeHTML(m.mediaKey||'')}" preload="metadata"></audio></div>`;
        } else if(['file','document'].includes(m.type)) {
            const progress=Math.max(0,Math.min(100,Number(m._uploadProgress||0)));
            const state=m._failed
                ? '<span class="elo-file-state failed"><i class="ph-bold ph-warning-circle"></i> falhou</span>'
                : (m._uploading||m.sendState==='uploading')
                    ? `<span class="elo-file-state" data-file-progress-label>Enviando… ${progress}%</span>`
                    : '<span class="elo-file-state sent"><i class="ph-bold ph-check"></i> arquivo</span>';
            const action=m._failed?'':`<button type="button" class="elo-file-download" data-click="event.stopPropagation();downloadChatFile('${m.id}')" aria-label="Baixar ${escapeHTML(m.fileName||'arquivo')}"><i class="ph-bold ph-download-simple"></i></button>`;
            content=`<div class="elo-chat-file ${m._uploading?'is-uploading':''} ${m._failed?'is-failed':''}"><div class="elo-file-icon"><i class="ph-fill ${chatFileIcon(m.fileName)}"></i></div><div class="elo-file-main"><b title="${escapeHTML(m.fileName||'Arquivo')}">${escapeHTML(m.fileName||'Arquivo')}</b><small>${escapeHTML(chatFileLabel(m))}</small>${state}${m._uploading?`<div class="elo-file-progress"><i style="width:${progress}%"></i></div>`:''}</div>${action}</div>`;
            mediaClass=' media file-card';
        } else if(m.type==='gift') {
            const g=m.gift||{}; const senderName=getProfileName(m.senderId); const giftText=g.message||m.text||'';
            const giftOpened=isChatGiftOpened(m);
            content=`<button type="button" data-chat-gift-id="${escapeHTML(m.id)}" data-click="openChatGiftMessage('${m.id}',event)" class="elo-chat-gift elo-gift-${escapeHTML(g.kind||'gift')} ${giftOpened?'is-open':''}" aria-label="${giftOpened?'Reproduzir animação do presente':'Abrir presente'}"><div class="elo-chat-gift-sparkles"><i>✦</i><i>♡</i><i>✦</i></div><div class="elo-chat-gift-sealed"><div class="elo-chat-gift-box">🎁</div><p>${escapeHTML(senderName)} enviou um presente</p><span>Toque para abrir</span></div><div class="elo-chat-gift-reveal"><div class="elo-chat-gift-emoji">${escapeHTML(g.emoji||'💝')}</div><p class="elo-chat-gift-label">${escapeHTML(senderName)} enviou</p><h4>${escapeHTML(g.title||'Um presente')}</h4><div class="elo-chat-gift-note">“${escapeHTML(giftText)}”</div><span class="elo-chat-gift-replay">Toque novamente para reviver ✨</span></div></button>`;
            mediaClass=' media special-card';
        } else if(m.type==='duel') {
            content=duelCardHTML(m);
            mediaClass=' media special-card';
        } else if(m.type==='voucher') {
            const v=m.voucher||{}; const status=v.status||'pending'; const debtorName=getProfileName(v.debtorUid); const beneficiaryName=getProfileName(v.beneficiaryUid); const isDebtor=currentUser?.uid===v.debtorUid; const isBeneficiary=currentUser?.uid===v.beneficiaryUid;
            let statusHtml='',actions='';
            if(status==='pending'){
                statusHtml=`<span class="elo-voucher-status pending">${v.gifted?'🎁 Presente · ':''}● Pendente</span><p>${v.gifted?`${escapeHTML(debtorName)} presenteou ${escapeHTML(beneficiaryName)} e vai realizar`: `${escapeHTML(debtorName)} está devendo`} <b>${escapeHTML(v.title||m.text)}</b>${v.gifted?'.':` para ${escapeHTML(beneficiaryName)}.`}</p>`;
                if(isDebtor)actions=`<button data-click="event.stopPropagation();markVoucherCompleted('${m.id}')" class="elo-voucher-action primary">Marcar como concluído</button>`;
            }else if(status==='awaiting_confirmation'){
                statusHtml=`<span class="elo-voucher-status waiting">● Aguardando confirmação</span><p>${escapeHTML(debtorName)} marcou como realizado. ${escapeHTML(beneficiaryName)} precisa confirmar.</p>`;
                if(isBeneficiary)actions=`<div class="elo-voucher-actions"><button data-click="event.stopPropagation();reviewVoucherCompletion('${m.id}',false)" class="elo-voucher-action secondary">Ainda não</button><button data-click="event.stopPropagation();reviewVoucherCompletion('${m.id}',true)" class="elo-voucher-action primary">Confirmar ❤️</button></div>`;
            }else{
                statusHtml=`<span class="elo-voucher-status completed">✓ Concluído</span><p>Combinado realizado e confirmado por vocês.</p>`;
            }
            content=`<div class="elo-chat-voucher"><div class="elo-chat-voucher-icon">🎟️</div><div class="elo-chat-voucher-title">${escapeHTML(v.title||m.text)}</div>${statusHtml}${actions}</div>`;
            mediaClass=' media special-card';
        } else {
            content=`<div class="elo-message-text">${renderChatText(m.text)}</div>`;
        }
        const reactions=reactionsFor(m);
        const reactHTML=Object.entries(reactions).map(([e,n])=>`<button data-click="event.stopPropagation();reactChatMessage('${m.id}','${e}')" class="elo-reaction-pill">${e}${n>1?` ${n}`:''}</button>`).join('');
        const isNewVisual=S.chatRenderedMessageIds.size>0 && !S.chatForceBottomOnOpen && !S.chatRenderedMessageIds.has(m.id);
        const selected=S.chatSelectedMessageIds.has(m.id);
        const rowClasses=[isMe?'me':'them',groupedPrev?'grouped grouped-prev':'',groupedNext?'grouped-next':'',isNewVisual?'elo-message-enter':'',selected?'is-selected':'',S.chatSelectionMode?'selection-mode':''].filter(Boolean).join(' ');
        const deliveryMeta=isMe
            ? (m._failed ? '<i class="ph-bold ph-warning-circle text-red-300"></i>' : (m._uploading || m.sendState==='uploading') ? '<i class="ph-bold ph-spinner-gap elo-spin text-white/60"></i>' : readState(m))
            : '';
        return `${divider}<div class="elo-message-row ${rowClasses}" ${S.chatSelectionMode?`data-click="toggleChatMessageSelection('${m.id}')"`:''}><div class="elo-message-select-check"><i class="ph-bold ${selected?'ph-check':'ph-circle'}"></i></div><div class="elo-swipe-reply-cue"><i class="ph-bold ph-arrow-bend-up-left"></i></div><div class="elo-message-stack"><div class="elo-message-bubble${mediaClass}${m.edited?' is-edited':''}" data-chat-message="${m.id}" aria-label="Mensagem. Deslize para responder ou segure para reagir.">${reply}${content}<div class="elo-message-meta"><span>${formatTime(m.timestamp)}</span>${m.edited?'<span>· editada</span>':''}${deliveryMeta}</div></div>${reactHTML?`<div class="elo-message-reactions">${reactHTML}</div>`:''}</div></div>`;
    }).join('');
    const typingBubble = typing && !S.chatSelectionMode ? `<div class="elo-message-row them elo-typing-row"><div class="elo-message-stack"><div class="elo-typing-bubble" aria-label="${escapeHTML(partner?.name||'Seu amor')} está digitando"><i></i><i></i><i></i></div></div></div>` : '';
    const renderedMessagesHTML = `${msgHTML}${typingBubble}`;

    const historyHTML = S.chatLoadingOlder
        ? '<div class="elo-chat-history-status loading"><i class="ph-bold ph-spinner-gap"></i> Carregando mensagens antigas…</div>'
        : S.chatHasMoreHistory
            ? '<div class="elo-chat-history-status"><i class="ph-bold ph-arrow-up"></i> Suba para carregar mensagens antigas</div>'
            : (S.chatMessages.length ? '<div class="elo-chat-history-status">Início da conversa ❤️</div>' : '');

    const partnerAvatar=chatPartnerAvatarHTML(partner,partnerUid);
    const status=chatStatus(presence);
    const statusText=status.text;
    const statusClassName=chatStatusClass(status.live);
    const replyBar=S.chatReplyTo?`<div class="elo-chat-replybar"><i class="ph-bold ph-arrow-bend-up-left text-pink-400"></i><div class="flex-1 min-w-0"><span>${S.chatEditingId?'Editando':'Respondendo'}:</span> <b class="text-slate-200">${escapeHTML(S.chatReplyTo.text||'Imagem')}</b></div><button data-click="cancelChatReply()" class="w-7 h-7 rounded-lg bg-slate-800 text-slate-300">✕</button></div>`:'';
    const pinnedMessages=S.chatMessages.filter(m=>m.pinned).slice(-3);
    const pinnedBar=!S.chatSelectionMode&&pinnedMessages.length?`<button type="button" data-click="jumpToChatMessage('${pinnedMessages[pinnedMessages.length-1].id}')" class="elo-pinned-bar"><i class="ph-fill ph-push-pin"></i><span><small>Mensagem fixada</small><b>${escapeHTML(chatMessagePreviewText(pinnedMessages[pinnedMessages.length-1])).slice(0,85)}</b></span><i class="ph-bold ph-caret-right"></i></button>`:'';
    const selectionBar=S.chatSelectionMode?`<div class="elo-chat-selection-bar"><button data-click="exitChatSelection()" class="elo-selection-close"><i class="ph-bold ph-x"></i></button><b>${S.chatSelectedMessageIds.size} selecionada${S.chatSelectedMessageIds.size===1?'':'s'}</b><div class="flex-1"></div><button data-click="copySelectedChatMessages()" title="Copiar"><i class="ph-bold ph-copy"></i></button><button data-click="favoriteSelectedChatMessages()" title="Favoritar"><i class="ph-bold ph-star"></i></button><button data-click="deleteSelectedChatMessages()" title="Excluir"><i class="ph-bold ph-trash"></i></button></div>`:'';


    const emptyHTML='<div class="elo-chat-empty"><div class="w-14 h-14 mx-auto rounded-2xl bg-pink-500/10 text-pink-400 grid place-items-center mb-3"><i class="ph-fill ph-chat-teardrop-text text-3xl"></i></div><p class="font-bold text-slate-300">Comecem uma conversa ❤️</p><p class="mt-1 text-xs">Mensagens, fotos, áudios e carinho ficam aqui.</p></div>';
    const existingShell=main.querySelector('.elo-chat-shell:not(.is-social)');
    const existingSelection=!!main.querySelector('.elo-chat-selection-bar');
    const selectionChanged=existingShell && (existingSelection!==S.chatSelectionMode);
    if(selectionChanged) existingShell.remove();

    // IMPORTANTE: depois que o chat é montado, nunca recriamos o composer.
    // O listener do Firestore atualiza apenas mensagens/cabeçalho/reply bar.
    // Isso preserva foco, teclado aberto, seleção e todo o rascunho digitado.
    if(existingShell && !selectionChanged && document.getElementById('chat-input')){
        const headerAvatar=document.getElementById('elo-chat-partner-avatar');
        const headerName=document.getElementById('elo-chat-partner-name');
        const headerStatus=document.getElementById('elo-chat-partner-status');
        const headerDot=document.getElementById('elo-chat-partner-dot');
        if(headerAvatar && headerAvatar.dataset.avatarHtml !== partnerAvatar) {
            headerAvatar.innerHTML=partnerAvatar;
            headerAvatar.dataset.avatarHtml=partnerAvatar;
        }
        const nextPartnerName=partner?.name||'Seu amor';
        if(headerName && headerName.textContent!==nextPartnerName) headerName.textContent=nextPartnerName;
        if(headerStatus){
            if(headerStatus.textContent!==statusText) headerStatus.textContent=statusText;
            if(headerStatus.className!==statusClassName) headerStatus.className=statusClassName;
        }
        if(headerDot){
            const nextDotClass=`w-1.5 h-1.5 rounded-full ${online?'bg-emerald-400':'bg-slate-600'}`;
            if(headerDot.className!==nextDotClass) headerDot.className=nextDotClass;
        }

        const existingPinned=document.querySelector('.elo-pinned-bar');
        if(existingPinned && !pinnedBar) existingPinned.remove();
        else if(existingPinned && pinnedBar){const tmp=document.createElement('div');tmp.innerHTML=pinnedBar;existingPinned.replaceWith(tmp.firstElementChild);}
        else if(!existingPinned && pinnedBar){const header=document.querySelector('.elo-chat-header');header?.insertAdjacentHTML('afterend',pinnedBar);}

        const messagesEl=document.getElementById('chat-messages');
        if(messagesEl){
            const wasNearBottom=isChatNearBottom(messagesEl);
            const previousTop=messagesEl.scrollTop;
            const previousHeight=messagesEl.scrollHeight;
            const preservePrependAnchor=S.chatPreservePrependAnchor;
            S.chatPreservePrependAnchor=false;
            const newlyArrived = S.chatSuppressNewMessageCounter
                ? 0
                : S.chatMessages.filter(m => !S.chatRenderedMessageIds.has(m.id) && m.senderId !== currentUser.uid).length;
            if (S.chatUserAwayFromBottom && newlyArrived > 0) S.chatNewMessagesWhileAway += newlyArrived;
            setChatMessagesHtml(messagesEl,historyHTML + (renderedMessagesHTML||emptyHTML));
            bindChatScrollBehavior(messagesEl);
            requestAnimationFrame(()=>{
                if(S.chatForceBottomOnOpen || (!S.chatUserAwayFromBottom && wasNearBottom)) {
                    messagesEl.scrollTop=messagesEl.scrollHeight;
                    S.chatForceBottomOnOpen=false;
                } else if(preservePrependAnchor) {
                    // Mensagens antigas foram inseridas ACIMA: compensa apenas neste caso.
                    messagesEl.scrollTop=previousTop+(messagesEl.scrollHeight-previousHeight);
                } else {
                    // Uploads/atualizações acontecem abaixo. Não puxe quem decidiu subir a conversa.
                    messagesEl.scrollTop=previousTop;
                }
                updateChatNewMessagesButton();
            });
        }
        const replySlot=document.getElementById('elo-chat-reply-slot');
        if(replySlot) replySlot.innerHTML=replyBar;
        S.chatRenderedMessageIds = new Set(S.chatMessages.map(m => m.id));
        bindChatMessageGestures();
        bindAudioPlayers();
        hydrateChatMedia();
        return;
    }

    main.innerHTML=`<div class="elo-chat-shell">${selectionBar}<div class="elo-chat-header elo-wa-header ${S.chatSelectionMode?'selection-hidden':''}"><button type="button" data-click="closeChat()" class="elo-wa-back" aria-label="Voltar"><i class="ph-bold ph-arrow-left"></i></button><button type="button" data-click="openPartnerChatProfile()" class="elo-wa-who" aria-label="Abrir perfil de ${escapeHTML(partner?.name||'seu amor')}"><div id="elo-chat-partner-avatar" class="elo-chat-avatar">${partnerAvatar}</div><div class="flex-1 min-w-0 text-left"><p id="elo-chat-partner-name" class="elo-wa-name">${escapeHTML(partner?.name||'Seu amor')}</p><p id="elo-chat-partner-status" class="${statusClassName}">${escapeHTML(statusText)}</p></div></button><button data-click="searchChatMessages()" class="elo-wa-icon" aria-label="Pesquisar conversa"><i class="ph-bold ph-magnifying-glass"></i></button><button data-click="openChatMenu()" class="elo-wa-icon" aria-label="Mais opções"><i class="ph-bold ph-dots-three-vertical"></i></button></div>${pinnedBar}<div class="elo-chat-stage relative flex-1 min-h-0"><div class="elo-chat-messages hide-scrollbar h-full" id="chat-messages">${historyHTML}${renderedMessagesHTML||emptyHTML}</div><button id="chat-new-messages" data-click="scrollChatToLatest()" class="hidden elo-wa-down" aria-label="Ir para a última mensagem"><i class="ph-bold ph-caret-double-down"></i></button></div><div id="elo-chat-reply-slot">${replyBar}</div><div class="elo-chat-composer"><div id="chat-compose-normal" class="elo-compose-row${String(S.chatDraft||'').trim()?' has-text':''}"><input id="elo-chat-image-input" type="file" accept="image/*" multiple class="hidden" data-change="sendChatImage(event)"><input id="elo-chat-camera-input" type="file" accept="image/*" capture="environment" class="hidden" data-change="sendChatImage(event)"><input id="elo-chat-file-input" type="file" class="hidden" data-change="sendChatFile(event)"><div class="elo-chat-input-wrap elo-wa-input"><button type="button" id="chat-emoji-toggle" data-click="toggleChatEmojiPanel()" class="elo-wa-in-btn" aria-label="Emojis"><i class="ph-bold ph-smiley"></i></button><textarea id="chat-input" rows="1" maxlength="2000" placeholder="Mensagem" data-input="handleChatComposerInput(this)" onfocus="setChatFocusState(true)" onblur="setChatFocusState(false)" data-enter="sendChatMessage()">${escapeHTML(S.chatDraft)}</textarea><button type="button" data-click="openChatAttachmentMenu()" class="elo-wa-in-btn elo-attach-action" aria-label="Anexar"><i class="ph-bold ph-paperclip"></i></button><button type="button" data-click="openChatCamera()" class="elo-wa-in-btn elo-wa-cam" aria-label="Câmera"><i class="ph-bold ph-camera"></i></button></div><button id="chat-mic-action" type="button" class="elo-chat-send elo-mic-primary" aria-label="Gravar áudio: segure para gravar, solte para enviar" title="Segure para gravar"><i class="ph-fill ph-microphone text-xl"></i></button><button id="chat-send-action" data-chat-send onpointerdown="event.preventDefault()" onmousedown="event.preventDefault()" data-click="sendChatMessage()" class="elo-chat-send hidden" aria-label="Enviar mensagem"><i class="ph-fill ph-paper-plane-right text-xl"></i></button></div><div id="chat-recording-panel" class="elo-chat-recording" style="display:none"><button data-click="cancelChatAudioRecording()" class="elo-rec-trash" aria-label="Cancelar gravação"><i class="ph-bold ph-trash text-lg"></i></button><span class="elo-rec-dot"></span><div class="min-w-0 flex-1 elo-rec-main"><span class="elo-rec-slide"><i class="ph-bold ph-caret-left"></i> deslize para cancelar</span><div class="elo-rec-wave">${[10,18,13,23,16,9,20,14,25,12,18,8,22,15,11,19].map(h=>`<i style="height:${h}px"></i>`).join('')}</div><div class="flex items-center justify-between gap-2"><div id="chat-record-time" class="elo-rec-time">0:00</div><div class="elo-rec-label">Gravando…</div></div></div><button data-click="finishChatAudioRecording()" class="elo-rec-send-round" aria-label="Enviar áudio"><i class="ph-fill ph-paper-plane-right text-xl"></i></button></div></div></div>`;
    requestAnimationFrame(() => applyChatAppearance());

    const c=document.getElementById('chat-messages');
    if(c){
        bindChatScrollBehavior(c);
        S.chatUserAwayFromBottom=false;
        S.chatNewMessagesWhileAway=0;
        requestAnimationFrame(()=>{ c.scrollTop=c.scrollHeight; updateChatNewMessagesButton(); });
    }
    const input=document.getElementById('chat-input');
    if(input){
        resizeChatComposer(input);
        syncChatComposerAction();
        if(hadFocus || S.chatShouldKeepFocus){
            requestAnimationFrame(()=>{input.focus({preventScroll:true});input.setSelectionRange(input.value.length,input.value.length);});
        }
    }
    S.chatRenderedMessageIds = new Set(S.chatMessages.map(m => m.id));
    bindChatMessageGestures();
    bindAudioPlayers();
    hydrateChatMedia();
    updateRecordingUI();
    bindHoldToRecord();
};

let chatViewportRaf=0,lastChatViewportHeight=0,chatViewportBaseline=Math.round(window.visualViewport?.height||window.innerHeight);
export const syncChatVisualViewport=()=>{if(chatViewportRaf)return;chatViewportRaf=requestAnimationFrame(()=>{
    chatViewportRaf=0;
    const vv=window.visualViewport;
    const h=Math.round(vv?vv.height:window.innerHeight);
    const top=Math.round(vv?vv.offsetTop:0);
    if(!S.chatInputFocused && h>chatViewportBaseline-40) chatViewportBaseline=Math.max(chatViewportBaseline,h);
    if(Math.abs(h-lastChatViewportHeight)>2){lastChatViewportHeight=h;document.documentElement.style.setProperty('--elo-visible-vh',`${h}px`);}
    document.documentElement.style.setProperty('--elo-vv-top',`${top}px`);
    const viewportShrunk=(chatViewportBaseline-h)>110;
    const chatOpen=window.activeTab==='chat' && (S.chatInputFocused || viewportShrunk);
    document.body.classList.toggle('elo-keyboard-open',chatOpen);
    if(chatOpen){requestAnimationFrame(()=>{const list=document.getElementById('chat-messages');if(list&&!S.chatUserAwayFromBottom)list.scrollTop=list.scrollHeight;});}
});};
