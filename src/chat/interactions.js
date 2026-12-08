// Reações, gestos nas mensagens e rolagem do chat.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { S } from '../core/state.js';
import { effectivePartnerPresence } from './presence.js';
import { chatStatus, chatStatusClass } from './chat-header.js';

const animateChatReactionBurst=(anchor,emoji)=>{
    if(!anchor)return; const r=anchor.getBoundingClientRect(); const el=document.createElement('div');el.className='elo-reaction-fly';el.textContent=emoji;el.style.left=`${r.left+r.width/2}px`;el.style.top=`${r.top+Math.min(28,r.height/2)}px`;document.body.appendChild(el);setTimeout(()=>el.remove(),620);
};

export const closeChatReactionPicker = () => {
    document.getElementById('elo-chat-reaction-overlay')?.remove();
    document.querySelectorAll('.elo-message-bubble.is-held').forEach(el=>el.classList.remove('is-held'));
    document.querySelectorAll('.elo-message-row.is-held-row').forEach(el=>el.classList.remove('is-held-row'));
    S.chatReactionPickerMessageId = null;
};
window.closeChatReactionPicker = closeChatReactionPicker;

const openChatReactionPicker = (id, anchor) => {
    closeChatReactionPicker();
    const m = S.chatMessages.find(x=>x.id===id); if(!m || !anchor) return;
    S.chatReactionPickerMessageId = id;
    anchor.classList.add('is-held');
    const overlay=document.createElement('div');
    overlay.id='elo-chat-reaction-overlay';
    overlay.className='elo-reaction-overlay';
    const picker=document.createElement('div');
    picker.className='elo-reaction-picker';
    picker.innerHTML=`${['❤️','😂','🥰','😮','😢','👍'].map(e=>`<button type="button" class="elo-reaction-choice" data-emoji="${e}">${e}</button>`).join('')}<button type="button" class="elo-reaction-choice more" aria-label="Outro emoji"><i class="ph-bold ph-plus"></i></button>`;
    overlay.appendChild(picker);
    // Padrão WhatsApp: a mensagem fica marcada e o topo vira a barra de ações dela.
    anchor.closest('.elo-message-row')?.classList.add('is-held-row');
    const mine=m.senderId===currentUser?.uid, fav=!!m.favorites?.[currentUser?.uid];
    const bar=document.createElement('div');
    bar.className='elo-wa-actionbar';
    bar.innerHTML=`<button type="button" data-act="close" aria-label="Fechar"><i class="ph-bold ph-arrow-left"></i></button><b>1</b><span class="flex-1"></span><button type="button" data-act="reply" aria-label="Responder"><i class="ph-bold ph-arrow-bend-up-left"></i></button><button type="button" data-act="fav" aria-label="${fav?'Desfavoritar':'Favoritar'}"><i class="ph-${fav?'fill':'bold'} ph-star"></i></button><button type="button" data-act="copy" aria-label="Copiar"><i class="ph-bold ph-copy"></i></button><button type="button" data-act="forward" aria-label="Encaminhar"><i class="ph-bold ph-share-fat"></i></button>${mine?'<button type="button" data-act="delete" aria-label="Excluir"><i class="ph-bold ph-trash"></i></button>':''}<button type="button" data-act="more" aria-label="Mais ações"><i class="ph-bold ph-dots-three-vertical"></i></button>`;
    overlay.appendChild(bar);
    const acts={close:()=>{},reply:()=>window.setChatReply(id),fav:()=>window.favoriteChatMessage(id),copy:()=>window.copyChatMessage(id),forward:()=>window.forwardChatMessage(id),delete:()=>window.deleteChatMessage(id),more:()=>window.openChatMessageActions(id)};
    bar.querySelectorAll('[data-act]').forEach(btn=>btn.addEventListener('click',()=>{closeChatReactionPicker();acts[btn.dataset.act]?.();}));
    document.body.appendChild(overlay);
    const rect=anchor.getBoundingClientRect();
    requestAnimationFrame(()=>{
        const w=picker.offsetWidth||310;
        const h=picker.offsetHeight||52;
        let left=Math.max(10,Math.min(window.innerWidth-w-10,rect.left+(rect.width-w)/2));
        let top=rect.top-h-10;
        if(top<8) top=Math.min(window.innerHeight-h-8,rect.bottom+10);
        picker.style.left=`${left}px`; picker.style.top=`${top}px`;
        picker.classList.add('is-visible');
    });
    overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)closeChatReactionPicker();});
    picker.querySelectorAll('[data-emoji]').forEach(btn=>btn.addEventListener('click',()=>{
        const emoji=btn.dataset.emoji; animateChatReactionBurst(anchor,emoji); closeChatReactionPicker(); window.reactChatMessage(id,emoji);
    }));
    // "+": qualquer emoji como reação.
    picker.querySelector('.more')?.addEventListener('click',()=>{
        picker.remove();
        const grid=document.createElement('div');
        grid.className='elo-reaction-anygrid';
        grid.innerHTML=window.eloReactionEmojiList().map(e=>`<button type="button" data-emoji="${e}">${e}</button>`).join('');
        grid.addEventListener('click',ev=>{const b=ev.target.closest('[data-emoji]');if(!b)return;const emoji=b.dataset.emoji;window.eloPushRecentEmoji?.(emoji);animateChatReactionBurst(anchor,emoji);closeChatReactionPicker();window.reactChatMessage(id,emoji);});
        overlay.appendChild(grid);
    });
};

export const bindChatMessageGestures = () => {
    const chatRoot=document.getElementById('chat-messages');
    if(!chatRoot) return;
    if(chatRoot.dataset.eloGestureRoot!=='1'){
        chatRoot.dataset.eloGestureRoot='1';
        let lastTouchEnd=0;
        chatRoot.addEventListener('touchend',e=>{
            if(!e.target.closest('.elo-message-row')) return;
            const now=Date.now(); if(now-lastTouchEnd<320)e.preventDefault(); lastTouchEnd=now;
        },{passive:false});
        chatRoot.addEventListener('dblclick',e=>{if(e.target.closest('.elo-message-row'))e.preventDefault()},{passive:false});
        chatRoot.addEventListener('selectstart',e=>{if(e.target.closest('.elo-message-row'))e.preventDefault();});
    }
    document.querySelectorAll('.elo-message-row').forEach(row => {
        if(row.dataset.eloGestureBound==='1') return;
        row.dataset.eloGestureBound='1';
        const bubble=row.querySelector('[data-chat-message]'); if(!bubble)return;
        const id=bubble.dataset.chatMessage;
        if(S.chatSelectionMode){
            row.onclick=null;
            row.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();window.toggleChatMessageSelection(id)});
            return;
        }
        const stack=row.querySelector('.elo-message-stack');
        const cue=row.querySelector('.elo-swipe-reply-cue');
        let holdTimer=null,startX=0,startY=0,lastX=0,lastY=0,held=false,swiping=false,pointerId=null;
        const interactive=t=>!!t.closest('a,button,input,textarea,.elo-audio-track,.elo-audio-speed,.elo-message-reply,.elo-reaction-pill');
        const clearHold=()=>{if(holdTimer){clearTimeout(holdTimer);holdTimer=null;}};
        const resetSwipe=(animate=true)=>{if(!stack)return;stack.classList.toggle('elo-swipe-reset',animate);stack.style.transform='';row.classList.remove('is-swiping','reply-ready');if(cue)cue.style.opacity='';setTimeout(()=>stack.classList.remove('elo-swipe-reset'),220);swiping=false;};
        row.addEventListener('pointerdown',e=>{
            if(e.pointerType==='mouse'&&e.button!==0)return;
            if(interactive(e.target))return;
            pointerId=e.pointerId; startX=lastX=e.clientX;startY=lastY=e.clientY;held=false;swiping=false;
            try{row.setPointerCapture(pointerId)}catch(_){}
            holdTimer=setTimeout(()=>{held=true;holdTimer=null;if(navigator.vibrate)navigator.vibrate(18);openChatReactionPicker(id,bubble);},390);
        },{passive:true});
        row.addEventListener('pointermove',e=>{
            if(pointerId!==e.pointerId)return;
            lastX=e.clientX;lastY=e.clientY;const dx=lastX-startX,dy=lastY-startY;
            if(Math.abs(dx)>7||Math.abs(dy)>7)clearHold();
            if(held)return;
            if(!swiping&&dx>7&&Math.abs(dx)>Math.abs(dy)*1.05)swiping=true;
            if(swiping&&stack){
                e.preventDefault();
                const pull=Math.max(0,Math.min(92,dx));const eased=pull<=60?pull:(60+(pull-60)*.25);
                stack.style.transform=`translate3d(${eased}px,0,0)`;row.classList.add('is-swiping');row.classList.toggle('reply-ready',pull>=54);if(cue)cue.style.opacity=String(Math.min(1,pull/42));
            }
        },{passive:false});
        const finish=e=>{
            if(pointerId!==null&&e.pointerId!==undefined&&pointerId!==e.pointerId)return;
            clearHold();const dx=(e.clientX??lastX)-startX,dy=(e.clientY??lastY)-startY;const reply=!held&&swiping&&dx>54&&Math.abs(dy)<64;
            resetSwipe(true);pointerId=null;if(reply){if(navigator.vibrate)navigator.vibrate(10);window.setChatReply(id,{focus:false,preserveScroll:true});}
        };
        row.addEventListener('pointerup',finish,{passive:true});
        row.addEventListener('pointercancel',e=>{clearHold();resetSwipe(true);pointerId=null;},{passive:true});
        row.addEventListener('contextmenu',e=>{if(interactive(e.target))return;e.preventDefault();openChatReactionPicker(id,bubble);});
    });
};

export const isChatNearBottom = (el, threshold = 90) => !el || (el.scrollHeight - el.scrollTop - el.clientHeight) <= threshold;
export const updateChatNewMessagesButton = () => {
    const btn = document.getElementById('chat-new-messages');
    if (!btn) return;
    // Padrão WhatsApp: botão redondo ↓ sempre que a conversa está longe do fim, com o número de novas.
    const show = !!S.chatUserAwayFromBottom;
    btn.classList.toggle('hidden', !show);
    const n = S.chatNewMessagesWhileAway;
    const html = `<i class="ph-bold ph-caret-double-down"></i>${n > 0 ? `<b>${n > 99 ? '99+' : n}</b>` : ''}`;
    if (btn.innerHTML !== html) btn.innerHTML = html;
    btn.setAttribute('aria-label', n > 0 ? `${n} mensage${n === 1 ? 'm nova' : 'ns novas'}: ir para o fim` : 'Ir para a última mensagem');
};
export const bindChatScrollBehavior = el => {
    if (!el || el.dataset.eloScrollBound === '1') return;
    el.dataset.eloScrollBound = '1';
    const cancelEntryAnchor = () => {
        S.chatEntryAnchorActive = false;
        if (S.chatEntryAnchorTimer) { clearTimeout(S.chatEntryAnchorTimer); S.chatEntryAnchorTimer = null; }
    };
    el.addEventListener('pointerdown', cancelEntryAnchor, {passive:true});
    el.addEventListener('touchstart', cancelEntryAnchor, {passive:true});
    el.addEventListener('wheel', cancelEntryAnchor, {passive:true});
    el.addEventListener('scroll', () => {
        const nearBottom = isChatNearBottom(el);
        S.chatUserAwayFromBottom = !nearBottom;
        S.chatWasNearBottom = nearBottom;
        if (nearBottom) S.chatNewMessagesWhileAway = 0;
        if (el.scrollTop < 140 && S.chatHasMoreHistory && !S.chatLoadingOlder) window.loadOlderChatMessages();
        updateChatNewMessagesButton();
    }, {passive:true});
};
export const scrollChatToBottom = (smooth = false) => {
    const el = document.getElementById('chat-messages');
    if (!el) return;
    S.chatUserAwayFromBottom = false;
    S.chatWasNearBottom = true;
    S.chatNewMessagesWhileAway = 0;
    updateChatNewMessagesButton();
    requestAnimationFrame(() => {
        if (smooth && el.scrollTo) el.scrollTo({top: el.scrollHeight, behavior: 'smooth'});
        else el.scrollTop = el.scrollHeight;
    });
};
window.scrollChatToLatest = () => {
    scrollChatToBottom(true);
    // Fotos/áudios podem terminar de hidratar enquanto a rolagem suave ainda está acontecendo.
    // Reancoramos no fim algumas vezes para que o botão sempre leve à mensagem mais recente de verdade.
    [140, 320, 650].forEach((delay,index)=>setTimeout(()=>{
        const el=document.getElementById('chat-messages');
        if(!el||window.activeTab!=='chat')return;
        S.chatUserAwayFromBottom=false; S.chatWasNearBottom=true; S.chatNewMessagesWhileAway=0; updateChatNewMessagesButton();
        if(index===0 && el.scrollTo) el.scrollTo({top:el.scrollHeight,behavior:'smooth'});
        else el.scrollTop=el.scrollHeight;
    },delay));
};
export const forceChatToLatestOnEntry = () => {
    if (window.activeTab !== 'chat') return;
    S.chatForceBottomOnOpen = true;
    S.chatEntryAnchorActive = true;
    S.chatUserAwayFromBottom = false;
    S.chatNewMessagesWhileAway = 0;
    if (S.chatEntryAnchorTimer) clearTimeout(S.chatEntryAnchorTimer);

    const apply = () => {
        const el = document.getElementById('chat-messages');
        if (!el || window.activeTab !== 'chat' || !S.chatEntryAnchorActive) return;
        el.scrollTop = el.scrollHeight;
        S.chatWasNearBottom = true;
        S.chatUserAwayFromBottom = false;
        S.chatNewMessagesWhileAway = 0;
        updateChatNewMessagesButton();
    };

    const el = document.getElementById('chat-messages');
    if (el) el.style.visibility = 'hidden';
    [0, 24, 70, 150, 280, 480, 760].forEach(delay => setTimeout(apply, delay));
    setTimeout(() => {
        apply();
        const current = document.getElementById('chat-messages');
        if (current) current.style.visibility = 'visible';
        S.chatForceBottomOnOpen = false;
    }, 80);
    S.chatEntryAnchorTimer = setTimeout(() => {
        apply();
        S.chatEntryAnchorActive = false;
        S.chatEntryAnchorTimer = null;
        S.chatForceBottomOnOpen = false;
    }, 950);
};

export const updateChatPresenceOnly = () => {
    if (window.activeTab !== 'chat' || !currentUser || !coupleData) return;
    const users=coupleData.users||{};
    const partnerUid=Object.keys(users).find(id=>id!==currentUser.uid);
    const partner=partnerUid?users[partnerUid]:null;
    if(!partner)return;

    const presence=effectivePartnerPresence(partner);
    const typing=presence.typing;
    const online=presence.online;
    const st=chatStatus(presence);
    const statusText=st.text;
    const statusClassName=chatStatusClass(st.live);

    const name=document.getElementById('elo-chat-partner-name');
    const status=document.getElementById('elo-chat-partner-status');
    const dot=document.getElementById('elo-chat-partner-dot');

    if(name && name.textContent !== (partner.name||'Seu amor')) name.textContent=partner.name||'Seu amor';
    if(status){
        if(status.textContent !== statusText) status.textContent=statusText;
        if(status.className !== statusClassName) status.className=statusClassName;
    }
    if(dot){
        const nextDot=`w-1.5 h-1.5 rounded-full ${online?'bg-emerald-400':'bg-slate-600'}`;
        if(dot.className !== nextDot) dot.className=nextDot;
    }
};
