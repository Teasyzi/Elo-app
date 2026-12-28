// Mensagens do chat: normalização, textos, arquivos e seleção múltipla.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { backgroundChatTask } from './actions.js';
import { deletePrivateChatMedia } from './media.js';
import { renderChatOnly } from './render.js';
import { getProfileName } from '../core/people.js';
import { escapeHTML } from '../ui/html.js';
import { cleanReactions, isPlainToken } from '../core/live-list.js';
import { forgetChatMessages } from './history.js';

export const chatCollection = () => collection(db, 'relationships', coupleId, 'messages');
export const messageDoc = id => doc(db, 'relationships', coupleId, 'messages', id);

// `docId` é o id do documento e vale mais que o campo `id`, que é escrito por quem mandou.
export const normalizeMessage = (m, docId = null) => ({
    id: docId || m.id || String(Date.now()),
    senderId: m.senderId || '',
    type: m.type || 'text',
    text: m.text || '',
    mediaUrl: m.mediaUrl || (m.type === 'image' && /^data:image/.test(m.text || '') ? m.text : ''),
    mediaKey: m.mediaKey || '',
    mimeType: m.mimeType || '',
    mediaSize: Number(m.mediaSize || 0),
    duration: Number(m.duration || 0),
    timestamp: Number(m.timestamp || Date.now()),
    edited: !!m.edited,
    replyTo: m.replyTo || null,
    reactions: cleanReactions(m.reactions),
    favorites: m.favorites || {},
    pinned: !!m.pinned,
    gift: m.gift || null,
    voucher: m.voucher || null,
    duel: m.duel || null,
    readBy: m.readBy || {},
    heardBy: m.heardBy || {},
    fileName: m.fileName || m.name || '',
    fileSize: Number(m.fileSize || m.mediaSize || 0),
    sendState: m.sendState || 'sent',
    localMediaUrl: m.localMediaUrl || '',
    mediaBatchId: m.mediaBatchId || m.batchId || '',
    mediaBatchIndex: Number.isFinite(Number(m.mediaBatchIndex)) ? Number(m.mediaBatchIndex) : -1,
    mediaBatchCount: Number(m.mediaBatchCount || 0),
    _optimistic: !!m._optimistic,
    _uploading: !!m._uploading,
    _failed: !!m._failed
});

export const formatChatFileSize = bytes => {
    const n=Number(bytes||0);
    if(!n)return '';
    if(n<1024)return `${n} B`;
    if(n<1024*1024)return `${(n/1024).toFixed(n<10*1024?1:0)} KB`;
    return `${(n/(1024*1024)).toFixed(1)} MB`;
};


export const chatFileExtension = name => String(name||'').split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g,'') || '';
export const chatFileIcon = name => {
    const ext=chatFileExtension(name);
    if(ext==='pdf')return 'ph-file-pdf';
    if(['doc','docx','odt','rtf'].includes(ext))return 'ph-file-doc';
    if(['xls','xlsx','ods','csv'].includes(ext))return 'ph-file-xls';
    if(['ppt','pptx','odp'].includes(ext))return 'ph-presentation-chart';
    if(['zip','7z','rar','tar','gz'].includes(ext))return 'ph-file-zip';
    if(['txt','md','json','xml'].includes(ext))return 'ph-file-text';
    return 'ph-file';
};
export const chatFileLabel = m => {
    const ext=chatFileExtension(m?.fileName||'');
    return `${ext?ext.toUpperCase():'ARQUIVO'}${m?.fileSize?` · ${formatChatFileSize(m.fileSize)}`:''}`;
};

export const chatMessagePreviewText = m => {
    if(!m)return 'Mensagem';
    if(m.type==='image')return '📷 Foto';
    if(m.type==='audio')return '🎙️ Áudio';
    if(['document','file'].includes(m.type))return `📎 ${m.fileName||'Documento'}`;
    if(m.type==='gift')return `${m.gift?.emoji||'🎁'} ${m.gift?.title||'Presente'}`;
    if(m.type==='voucher')return `🎟️ ${m.voucher?.title||m.text||'Voucher'}`;
    if(m.type==='duel')return '⚔️ Duelo: jogo da velha';
    return String(m.text||'Mensagem');
};

export const renderChatText = text => {
    const raw=String(text||'');
    const re=/(https?:\/\/[^\s<]+)/gi;
    let out='',last=0,match;
    while((match=re.exec(raw))){
        out += escapeHTML(raw.slice(last,match.index));
        const url=match[0];
        let label=url,host='';
        try{host=new URL(url).hostname.replace(/^www\./,'');}catch(_){}
        out += `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer" class="elo-chat-link" data-click="event.stopPropagation()"><i class="ph-bold ph-link-simple"></i><span>${escapeHTML(label)}</span>${host?`<small>${escapeHTML(host)}</small>`:''}</a>`;
        last=match.index+url.length;
    }
    out += escapeHTML(raw.slice(last));
    return out.replace(/\n/g,'<br>');
};

// Documentos do Firestore → mensagens. Um id que quebraria o HTML não entra na conversa.
export const messagesFromDocs = docs => docs.filter(d => isPlainToken(d.id)).map(d => normalizeMessage(d.data(), d.id));

const chatSelectedMessages = () => S.chatMessages.filter(m=>S.chatSelectedMessageIds.has(m.id));
const exitChatSelection = () => { S.chatSelectionMode=false; S.chatSelectedMessageIds.clear(); renderChatOnly(); };
window.exitChatSelection = exitChatSelection;
window.toggleChatMessageSelection = id => {
    S.chatSelectionMode=true;
    if(S.chatSelectedMessageIds.has(id))S.chatSelectedMessageIds.delete(id);else S.chatSelectedMessageIds.add(id);
    if(!S.chatSelectedMessageIds.size)S.chatSelectionMode=false;
    renderChatOnly();
};
window.copySelectedChatMessages = async () => {
    const selected=chatSelectedMessages(); if(!selected.length)return;
    const text=selected.map(m=>`${getProfileName(m.senderId)}: ${chatMessagePreviewText(m)}`).join('\n');
    try{await navigator.clipboard.writeText(text);showToast(`${selected.length} mensagem${selected.length>1?'s':''} copiada${selected.length>1?'s':''}.`,'success')}catch(_){showToast('Não foi possível copiar.','error')}
    exitChatSelection();
};
window.favoriteSelectedChatMessages = async () => {
    const selected=chatSelectedMessages(); if(!selected.length)return;
    try{await Promise.all(selected.map(m=>updateDoc(messageDoc(m.id),{[`favorites.${currentUser.uid}`]:true})));showToast('Mensagens salvas nos favoritos.','success')}catch(_){showToast('Não foi possível favoritar.','error')}
    exitChatSelection();
};
window.deleteSelectedChatMessages = () => {
    const own=chatSelectedMessages().filter(m=>m.senderId===currentUser.uid);
    if(!own.length)return showToast('Selecione ao menos uma mensagem enviada por você.','info');
    openEloConfirm({title:`Excluir ${own.length} mensagem${own.length>1?'s':''}?`,message:'Elas serão removidas para vocês dois.',confirmLabel:'Excluir',danger:true,onConfirm:async()=>{
        try{for(const m of own){await deleteDoc(messageDoc(m.id));forgetChatMessages([m.id]);if(m.mediaKey)backgroundChatTask(deletePrivateChatMedia(m.mediaKey),'Exclusão de mídia R2');}showToast('Mensagens excluídas.','info');exitChatSelection()}catch(_){showToast('Não foi possível excluir todas.','error')}
    }});
};

window.copyChatMessage = async id => {
    const m=S.chatMessages.find(x=>x.id===id)||S.chatArchiveMessages.find(x=>x.id===id); if(!m)return;
    try{await navigator.clipboard.writeText(m.text||chatMessagePreviewText(m));showToast('Mensagem copiada.','success')}catch(_){showToast('Não foi possível copiar.','error')}
};
window.openChatMessageInfo = id => {
    const m=S.chatMessages.find(x=>x.id===id)||S.chatArchiveMessages.find(x=>x.id===id); if(!m)return;
    const mine=m.senderId===currentUser.uid;
    const read=mine && Object.keys(m.readBy||{}).some(uid=>uid!==currentUser.uid);
    const sentAt=new Date(m.timestamp).toLocaleString('pt-BR');
    openGenericModal(`<div class="space-y-4"><div class="flex items-center justify-between"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">Informações</p><h3 class="text-xl font-black text-white">Mensagem</h3></div><button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-400">✕</button></div><div class="elo-message-info-preview">${escapeHTML(chatMessagePreviewText(m))}</div><div class="space-y-2"><div class="elo-message-info-row"><i class="ph-bold ph-clock"></i><span><b>Enviada</b><small>${escapeHTML(sentAt)}</small></span></div>${mine?`<div class="elo-message-info-row ${read?'read':''}"><i class="ph-bold ph-checks"></i><span><b>${read?'Lida pelo seu amor':'Ainda não lida'}</b><small>${read?'A confirmação de leitura chegou ao Elo.':'A mensagem foi enviada, mas ainda não foi marcada como lida.'}</small></span></div>`:''}${m.edited?'<div class="elo-message-info-row"><i class="ph-bold ph-pencil-simple"></i><span><b>Editada</b><small>Esta mensagem foi alterada após o envio.</small></span></div>':''}</div></div>`);
};

export const mergeChatMessages = (...groups) => {
    const byId = new Map();
    groups.flat().filter(Boolean).forEach(m => {
        const normalized = normalizeMessage(m, m?.id);
        byId.set(normalized.id, {...byId.get(normalized.id), ...normalized});
    });
    return [...byId.values()].sort((a,b) => Number(a.timestamp||0)-Number(b.timestamp||0));
};
