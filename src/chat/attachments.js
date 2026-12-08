// Anexos: lote de fotos, arquivos e mensagens especiais.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { addDoc, doc, increment, setDoc, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { backgroundChatTask } from './actions.js';
import { scrollChatToBottom } from './interactions.js';
import { cacheChatMediaObjectUrl, compressChatImage, dataUrlToBlob, fetchPrivateChatMedia, uploadChatFileWithProgress, uploadChatMedia } from './media.js';
import { chatCollection, chatFileExtension, chatMessagePreviewText, formatChatFileSize, mergeChatMessages, messageDoc } from './messages.js';
import { renderChatOnly } from './render.js';
import { createPartnerNotification } from '../notifications/center.js';
import { escapeHTML } from '../ui/html.js';

let chatMediaRenderTimer = null;
const scheduleChatMediaRender = (delay = 70) => {
    if (chatMediaRenderTimer) clearTimeout(chatMediaRenderTimer);
    chatMediaRenderTimer = setTimeout(() => {
        chatMediaRenderTimer = null;
        if (window.activeTab === 'chat') renderChatOnly();
    }, delay);
};

let pendingChatImageBatch = [];
const releasePendingChatImageBatch = () => {
    pendingChatImageBatch.forEach(item=>{try{URL.revokeObjectURL(item.previewUrl)}catch(_){}});
    pendingChatImageBatch=[];
};
const queueChatImageFile = async (file, caption='', batchMeta=null) => {
    if (!file || !coupleData || !currentUser || !coupleId) return;
    if (!file.type.startsWith('image/')) return showToast('Selecione uma imagem.', 'error');
    if (file.size > 12 * 1024 * 1024) return showToast(`${file.name||'A imagem'} deve ter até 12 MB.`, 'error');

    const id=`${Date.now()}_${currentUser.uid}_${Math.random().toString(36).slice(2,7)}`;
    const localUrl=URL.createObjectURL(file);
    const replySnapshot=S.chatReplyTo ? {
        id:S.chatReplyTo.id,
        text:S.chatReplyTo.text || (S.chatReplyTo.type==='audio'?'Áudio':'Imagem'),
        senderId:S.chatReplyTo.senderId
    } : null;
    const cleanCaption=String(caption||'').trim().slice(0,500);

    const optimistic={
        id,senderId:currentUser.uid,type:'image',mediaKey:'',mediaUrl:'',localMediaUrl:localUrl,
        mimeType:file.type,mediaSize:file.size,text:cleanCaption,timestamp:Date.now(),replyTo:replySnapshot,
        mediaBatchId:batchMeta?.id||'',mediaBatchIndex:Number(batchMeta?.index??-1),mediaBatchCount:Number(batchMeta?.count||0),
        reactions:{},readBy:{[currentUser.uid]:true},sendState:'uploading',_optimistic:true,_uploading:true
    };

    S.chatReplyTo=null;
    S.chatMessages=mergeChatMessages(S.chatMessages,optimistic);
    S.chatUserAwayFromBottom=false;
    if (!batchMeta?.deferRender) {
        renderChatOnly();
        scrollChatToBottom(false);
    }

    backgroundChatTask((async()=>{
        try{
            const dataUrl=await compressChatImage(file);
            const blob=dataUrlToBlob(dataUrl);
            const uploaded=await uploadChatMedia(blob,'image');
            cacheChatMediaObjectUrl(uploaded.key,localUrl);
            const finalMsg={
                id,senderId:currentUser.uid,type:'image',mediaKey:uploaded.key,mediaUrl:'',
                mimeType:uploaded.contentType,mediaSize:uploaded.size,text:cleanCaption,timestamp:optimistic.timestamp,
                replyTo:replySnapshot,mediaBatchId:batchMeta?.id||'',mediaBatchIndex:Number(batchMeta?.index??-1),mediaBatchCount:Number(batchMeta?.count||0),
                reactions:{},readBy:{[currentUser.uid]:true},sendState:'sent'
            };
            S.chatMessages=S.chatMessages.map(m=>m.id===id?{...finalMsg,localMediaUrl:localUrl}:m);
            // Um lote pode concluir vários uploads quase ao mesmo tempo. Renderizar o Chat
            // para cada arquivo causa tremelique; agrupamos as atualizações.
            if (batchMeta?.id) scheduleChatMediaRender(130); else renderChatOnly();
            await setDoc(messageDoc(id),finalMsg);
            backgroundChatTask(createPartnerNotification({
                title:`${coupleData?.users?.[currentUser.uid]?.name || 'Seu amor'} enviou uma foto`,
                body:cleanCaption ? `📷 ${cleanCaption.slice(0,100)}` : '📷 Abra o Elo para ver a foto.',
                type:'chat_image'
            }),'Push de imagem');
            backgroundChatTask(updateDoc(doc(db,'relationships',coupleId),{'stats.synergy':increment(0.5)}),'Sinergia');
        }catch(err){
            console.error('Envio de imagem:',err);
            S.chatMessages=S.chatMessages.map(m=>m.id===id?{...m,_uploading:false,_failed:true,sendState:'failed'}:m);
            if (batchMeta?.id) scheduleChatMediaRender(90); else renderChatOnly();
            showToast('Não foi possível sincronizar uma das fotos.','error');
        }
    })(),'Envio de imagem');
};

const renderChatImageBatchReview = () => {
    if(!pendingChatImageBatch.length){ closeGenericModal(); return; }
    const cards=pendingChatImageBatch.map((item,index)=>`<div class="elo-batch-photo"><img src="${escapeHTML(item.previewUrl)}" alt="Foto ${index+1}"><button type="button" data-click="removeChatImageFromBatch('${item.id}')" aria-label="Remover foto"><i class="ph-bold ph-x"></i></button><span>${index+1}</span></div>`).join('');
    openGenericModal(`<div class="elo-image-batch-review"><div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">Fotos</p><h3 class="text-xl font-black text-white">Revisar antes de enviar</h3><p class="text-xs text-slate-500 mt-1">${pendingChatImageBatch.length} foto${pendingChatImageBatch.length>1?'s':''} selecionada${pendingChatImageBatch.length>1?'s':''}</p></div><button data-click="cancelChatImageBatch()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-300"><i class="ph-bold ph-x"></i></button></div><div class="elo-batch-photo-grid">${cards}</div><textarea id="elo-image-batch-caption" maxlength="500" rows="2" class="elo-batch-caption" placeholder="Adicionar uma legenda (opcional)…"></textarea><div class="flex gap-2"><button data-click="addMoreChatBatchPhotos()" class="flex-1 bg-slate-900 border border-slate-800 text-slate-300 font-bold py-3 rounded-xl"><i class="ph-bold ph-plus mr-1"></i>Adicionar</button><button data-click="sendChatImageBatch()" class="flex-[1.4] bg-pink-600 text-white font-black py-3 rounded-xl"><i class="ph-fill ph-paper-plane-right mr-1"></i>Enviar ${pendingChatImageBatch.length}</button></div></div>`);
};
window.removeChatImageFromBatch = id => {
    const item=pendingChatImageBatch.find(x=>x.id===id); if(item)try{URL.revokeObjectURL(item.previewUrl)}catch(_){}
    pendingChatImageBatch=pendingChatImageBatch.filter(x=>x.id!==id);
    renderChatImageBatchReview();
};
window.cancelChatImageBatch = () => { releasePendingChatImageBatch(); closeGenericModal(); };
window.addMoreChatBatchPhotos = () => { closeGenericModal(); document.getElementById('elo-chat-image-input')?.click(); };
window.sendChatImageBatch = async () => {
    const caption=String(document.getElementById('elo-image-batch-caption')?.value||'').trim();
    const items=pendingChatImageBatch.slice(); pendingChatImageBatch=[]; closeGenericModal();
    const batchId=`photos_${Date.now()}_${currentUser?.uid||'user'}_${Math.random().toString(36).slice(2,7)}`;
    items.forEach((item,index)=>{ try{URL.revokeObjectURL(item.previewUrl)}catch(_){}; queueChatImageFile(item.file,index===0?caption:'',{id:batchId,index,count:items.length,deferRender:true}); });
    renderChatOnly();
    scrollChatToBottom(false);
    showToast(`${items.length} foto${items.length>1?'s':''} adicionada${items.length>1?'s':''} ao envio.`,'success');
};
window.sendChatImage = async (e) => {
    const files=[...(e.target.files||[])].filter(f=>f?.type?.startsWith('image/'));
    e.target.value='';
    if(!files.length)return;
    if(files.length===1 && !pendingChatImageBatch.length) return queueChatImageFile(files[0],'');
    const available=Math.max(0,10-pendingChatImageBatch.length);
    const chosen=files.slice(0,available);
    chosen.forEach(file=>pendingChatImageBatch.push({id:`img_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,file,previewUrl:URL.createObjectURL(file)}));
    if(files.length>available)showToast('Você pode enviar até 10 fotos por vez.','info');
    renderChatImageBatchReview();
};

// Câmera direto (no celular abre a câmera; no computador, o seletor de imagem).
window.openChatCamera = () => document.getElementById('elo-chat-camera-input')?.click();
window.openChatAttachmentMenu = () => {
    document.getElementById('elo-chat-attach-sheet')?.remove();
    const sheet=document.createElement('div');
    sheet.id='elo-chat-attach-sheet';
    sheet.className='elo-attach-backdrop';
    // Padrão WhatsApp: grade de ícones redondos coloridos.
    sheet.innerHTML=`<div class="elo-attach-sheet elo-wa-attach" role="dialog" aria-label="Anexar ao chat"><div class="elo-attach-handle"></div><div class="elo-wa-attach-grid"><button type="button" data-attach-file><span style="--c:#7f66ff"><i class="ph-fill ph-file-text"></i></span><b>Documento</b></button><button type="button" data-attach-camera><span style="--c:#ff2e74"><i class="ph-fill ph-camera"></i></span><b>Câmera</b></button><button type="button" data-attach-photo><span style="--c:#c861fa"><i class="ph-fill ph-image"></i></span><b>Galeria</b></button><button type="button" data-attach-gift><span style="--c:#f97316"><i class="ph-fill ph-gift"></i></span><b>Presente</b></button><button type="button" data-attach-voucher><span style="--c:#02a698"><i class="ph-fill ph-ticket"></i></span><b>Vale</b></button><button type="button" data-attach-duel><span style="--c:#2b8af0"><i class="ph-fill ph-sword"></i></span><b>Desafio</b></button></div></div>`;
    const close=()=>sheet.remove();
    sheet.addEventListener('click',e=>{if(e.target===sheet)close()});
    sheet.querySelector('[data-attach-camera]')?.addEventListener('click',()=>{close();window.openChatCamera()});
    sheet.querySelector('[data-attach-gift]')?.addEventListener('click',()=>{close();window.switchTab?.('store');window.setStoreFilter?.('presentes')});
    sheet.querySelector('[data-attach-voucher]')?.addEventListener('click',()=>{close();window.switchTab?.('inventory')});
    sheet.querySelector('[data-attach-photo]')?.addEventListener('click',()=>{close();document.getElementById('elo-chat-image-input')?.click()});
    sheet.querySelector('[data-attach-file]')?.addEventListener('click',()=>{close();document.getElementById('elo-chat-file-input')?.click()});
    sheet.querySelector('[data-attach-duel]')?.addEventListener('click',()=>{close();window.openDuelPicker?.()});
    document.body.appendChild(sheet);
};

window.sendChatFile = async e => {
    const file=e.target.files?.[0]; e.target.value='';
    if(!file||!coupleData||!currentUser||!coupleId)return;
    if(file.size>25*1024*1024)return showToast('O arquivo deve ter até 25 MB.','error');
    if(file.size<=0)return showToast('Este arquivo está vazio.','error');
    const ext=chatFileExtension(file.name);
    const blocked=['exe','msi','apk','bat','cmd','com','dll','scr','ps1','sh','html','htm','svg'];
    if(blocked.includes(ext))return showToast('Esse tipo de arquivo não é permitido por segurança.','error');

    const id=`${Date.now()}_${currentUser.uid}_${Math.random().toString(36).slice(2,7)}`;
    const replySnapshot=S.chatReplyTo?{id:S.chatReplyTo.id,text:chatMessagePreviewText(S.chatReplyTo),senderId:S.chatReplyTo.senderId}:null;
    const optimistic={
        id,senderId:currentUser.uid,type:'file',text:'',mediaKey:'',mimeType:file.type||'application/octet-stream',
        mediaSize:file.size,fileSize:file.size,fileName:file.name||'arquivo',timestamp:Date.now(),replyTo:replySnapshot,reactions:{},
        readBy:{[currentUser.uid]:true},sendState:'uploading',_optimistic:true,_uploading:true,_uploadProgress:0
    };
    S.chatReplyTo=null;
    S.chatMessages=mergeChatMessages(S.chatMessages,optimistic);
    S.chatUserAwayFromBottom=false;renderChatOnly();scrollChatToBottom(false);

    backgroundChatTask((async()=>{
        try{
            const uploaded=await uploadChatFileWithProgress(file,pct=>{
                const msg=S.chatMessages.find(m=>m.id===id);if(!msg)return;
                msg._uploadProgress=pct;
                const bar=document.querySelector(`[data-chat-message="${CSS.escape(id)}"] .elo-file-progress > i`);
                const label=document.querySelector(`[data-chat-message="${CSS.escape(id)}"] [data-file-progress-label]`);
                if(bar)bar.style.width=`${pct}%`;if(label)label.textContent=`Enviando… ${pct}%`;
            });
            const finalMsg={
                id,senderId:currentUser.uid,type:'file',text:'',mediaKey:uploaded.key,mimeType:uploaded.contentType||file.type||'application/octet-stream',
                mediaSize:Number(uploaded.size||file.size),fileSize:Number(uploaded.size||file.size),fileName:uploaded.fileName||file.name||'arquivo',
                timestamp:optimistic.timestamp,replyTo:replySnapshot,reactions:{},readBy:{[currentUser.uid]:true},sendState:'sent'
            };
            S.chatMessages=S.chatMessages.map(m=>m.id===id?finalMsg:m);renderChatOnly();
            await setDoc(messageDoc(id),finalMsg);
            backgroundChatTask(createPartnerNotification({
                title:`${coupleData?.users?.[currentUser.uid]?.name||'Seu amor'} enviou um arquivo`,
                body:`📎 ${finalMsg.fileName}${finalMsg.fileSize?` · ${formatChatFileSize(finalMsg.fileSize)}`:''}`,
                type:'chat_file'
            }),'Push de arquivo');
            backgroundChatTask(updateDoc(doc(db,'relationships',coupleId),{'stats.synergy':increment(0.25)}),'Sinergia');
        }catch(err){
            console.error('Envio de arquivo:',err);
            S.chatMessages=S.chatMessages.map(m=>m.id===id?{...m,_uploading:false,_failed:true,sendState:'failed'}:m);renderChatOnly();
            showToast(err?.message||'Não foi possível enviar o arquivo.','error');
        }
    })(),'Envio de arquivo');
};

window.downloadChatFile = async messageId => {
    const m=S.chatMessages.find(x=>x.id===messageId)||S.chatArchiveMessages.find(x=>x.id===messageId);
    if(!m?.mediaKey)return showToast('Arquivo indisponível.','error');
    try{
        const src=await fetchPrivateChatMedia(m.mediaKey);
        const a=document.createElement('a');a.href=src;a.download=m.fileName||'arquivo';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
    }catch(e){showToast('Não foi possível baixar o arquivo.','error')}
};

window.shareChatVoucher = id => { const item=(coupleData.inventory||[]).find(x=>x.id===id); if(!item)return; window.sendSpecialChat(`🎁 ${item.title || 'Voucher'} — enviado pelo seu amor ❤️`,'voucher'); };
window.sendSpecialChat = async (text,type='special') => { try { await addDoc(chatCollection(),{senderId:currentUser.uid,type,text,timestamp:Date.now(),reactions:{},readBy:{[currentUser.uid]:true}}); }catch(e){showToast('Não foi possível enviar.','error');} };
