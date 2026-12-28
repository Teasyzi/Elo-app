// Ações de mensagem: responder, editar, apagar, reagir e enviar.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { deleteDoc, doc, increment, setDoc, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { scrollChatToBottom, updateChatNewMessagesButton } from './interactions.js';
import { deletePrivateChatMedia } from './media.js';
import { forgetChatMessages } from './history.js';
import { messageDoc } from './messages.js';
import { setTyping } from './presence.js';
import { renderChatOnly } from './render.js';
import { createPartnerNotification } from '../notifications/center.js';

window.setChatReply = (id, options = {}) => {
    const chatEl = document.getElementById('chat-messages');
    const preserveScroll = options?.preserveScroll === true;
    const shouldFocus = options?.focus !== false;
    const savedTop = preserveScroll && chatEl ? chatEl.scrollTop : null;
    const savedAway = S.chatUserAwayFromBottom;
    const savedNearBottom = S.chatWasNearBottom;
    S.chatReplyTo = S.chatMessages.find(m => m.id === id) || null;
    S.chatShouldKeepFocus = shouldFocus;
    renderChatOnly();
    if (preserveScroll && savedTop !== null) {
        requestAnimationFrame(() => {
            const next = document.getElementById('chat-messages');
            if (!next) return;
            next.scrollTop = savedTop;
            S.chatUserAwayFromBottom = savedAway;
            S.chatWasNearBottom = savedNearBottom;
            updateChatNewMessagesButton();
        });
    }
    if (shouldFocus) setTimeout(()=>document.getElementById('chat-input')?.focus({preventScroll:true}),50);
};
window.cancelChatReply = () => { S.chatReplyTo = null; S.chatEditingId = null; S.chatShouldKeepFocus = true; renderChatOnly(); };
window.editChatMessage = id => {
    const m = S.chatMessages.find(x => x.id === id);
    if (!m || m.type !== 'text' || m.senderId !== currentUser.uid) return;
    S.chatEditingId = id;
    S.chatReplyTo = null;
    S.chatDraft = m.text; S.chatShouldKeepFocus = true; renderChatOnly();
    const input = document.getElementById('chat-input'); if (input) { input.value = m.text; window.handleChatComposerInput(input); input.focus(); input.setSelectionRange(input.value.length,input.value.length); }
};
window.deleteChatMessage = async id => {
    const m = S.chatMessages.find(x => x.id === id); if (!m || m.senderId !== currentUser.uid) return;
    openEloConfirm({title:'Excluir mensagem?',message:'Ela será removida do Chat para vocês dois. Essa ação não pode ser desfeita.',confirmLabel:'Excluir',danger:true,onConfirm:async()=>{
        try {
            await deleteDoc(messageDoc(id));
            forgetChatMessages([id]);
            renderChatOnly();
            if (m.mediaKey) backgroundChatTask(deletePrivateChatMedia(m.mediaKey), 'Exclusão de mídia R2');
            showToast('Mensagem excluída.', 'info');
        } catch(e) { showToast('Não foi possível excluir.', 'error'); }
    }});
};
window.reactChatMessage = async (id, emoji) => {
    const m = S.chatMessages.find(x => x.id === id); if (!m) return;
    const current = m.reactions?.[currentUser.uid];
    try { await updateDoc(messageDoc(id), { [`reactions.${currentUser.uid}`]: current === emoji ? null : emoji }); } catch(e) {}
};

export const backgroundChatTask=(p,label)=>Promise.resolve(p).catch(e=>console.warn(label,e));
window.sendChatMessage = async () => {
    const input=document.getElementById('chat-input');
    if(!input||!coupleData)return;
    const text=input.value.trim(); if(!text)return;
    const replySnapshot=S.chatReplyTo?{id:S.chatReplyTo.id,text:S.chatReplyTo.text||(S.chatReplyTo.type==='audio'?'Áudio':'Imagem'),senderId:S.chatReplyTo.senderId}:null;
    const editingSnapshot=S.chatEditingId;
    S.chatDraft=''; input.value=''; input.style.height='auto';
    S.chatReplyTo=null; S.chatEditingId=null; setTyping(false);
    const replySlot=document.getElementById('elo-chat-reply-slot'); if(replySlot)replySlot.innerHTML='';

    if(editingSnapshot){
        try{await updateDoc(messageDoc(editingSnapshot),{text,edited:true});}
        catch(e){console.error(e);showToast('Não foi possível editar a mensagem.','error')}
        requestAnimationFrame(()=>input.focus({preventScroll:true}));
        return;
    }

    // UI otimista: a mensagem entra no chat no mesmo instante do toque.
    // O write do Firestore, push e sinergia não bloqueiam o próximo envio.
    const id=`${Date.now()}_${currentUser.uid}_${Math.random().toString(36).slice(2,7)}`;
    const optimistic={id,senderId:currentUser.uid,type:'text',text,timestamp:Date.now(),replyTo:replySnapshot,reactions:{},readBy:{[currentUser.uid]:true},_optimistic:true};
    S.chatMessages=[...S.chatMessages,optimistic];
    S.chatUserAwayFromBottom=false;
    S.chatNewMessagesWhileAway=0;
    renderChatOnly();
    scrollChatToBottom(false);
    requestAnimationFrame(()=>input.focus({preventScroll:true}));

    const write=setDoc(messageDoc(id),{id,senderId:currentUser.uid,type:'text',text,timestamp:optimistic.timestamp,replyTo:replySnapshot,reactions:{},readBy:{[currentUser.uid]:true}});
    backgroundChatTask(write.then(()=>{
        backgroundChatTask(createPartnerNotification({title:`${coupleData?.users?.[currentUser.uid]?.name||'Seu amor'} enviou uma mensagem`,body:text.length>100?text.slice(0,100)+'…':text,type:'chat'}),'Push do chat');
        backgroundChatTask(updateDoc(doc(db,'relationships',coupleId),{'stats.synergy':increment(0.25)}),'Sinergia');
    }).catch(e=>{
        console.error(e);
        S.chatMessages=S.chatMessages.filter(m=>m.id!==id);
        renderChatOnly();
        showToast('Não foi possível enviar a mensagem.','error');
        throw e;
    }),'Envio do chat');
};
