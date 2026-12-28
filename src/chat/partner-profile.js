// Perfil do parceiro no chat, botão voltar e mensagens fixadas.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { closeChatReactionPicker } from './interactions.js';
import { formatAudioDuration } from './media.js';
import { chatMessagePreviewText, messageDoc } from './messages.js';
import { ensureCompleteChatArchive, extractChatLinks } from './search.js';
import { countChatMessages, fetchFavoriteMessages, fetchMessagesByType } from './history.js';
import { getProfileName } from '../core/people.js';
import { isNativeApp } from '../core/platform.js';
import { partnerUidOf } from '../notifications/center.js';
import { escapeHTML } from '../ui/html.js';

const chatPartnerProfileSectionHTML = (tab='media', all=[]) => {
    const partnerUid=partnerUidOf();
    const images=all.filter(m=>m.type==='image');
    const audios=all.filter(m=>m.type==='audio');
    const files=all.filter(m=>['document','file'].includes(m.type));
    const links=all.flatMap(m=>extractChatLinks(m.text).map(url=>({m,url})));
    const itemLabel=m=>`${escapeHTML(getProfileName(m.senderId))} · ${new Date(m.timestamp).toLocaleDateString('pt-BR')}`;
    if(tab==='audio')return audios.length?`<div class="space-y-2">${audios.slice().reverse().map(m=>`<button data-click="jumpToChatMessage('${m.id}')" class="elo-profile-media-row"><span class="elo-profile-media-icon"><i class="ph-fill ph-microphone"></i></span><span class="min-w-0 flex-1 text-left"><b>Áudio · ${formatAudioDuration(m.duration)}</b><small>${itemLabel(m)}</small></span><i class="ph-bold ph-caret-right"></i></button>`).join('')}</div>`:'<div class="elo-profile-empty">Nenhum áudio enviado ainda.</div>';
    if(tab==='links')return links.length?`<div class="space-y-2">${links.slice().reverse().map(({m,url})=>`<a href="${escapeHTML(url)}" target="_blank" rel="noopener" class="elo-profile-media-row"><span class="elo-profile-media-icon"><i class="ph-bold ph-link"></i></span><span class="min-w-0 flex-1 text-left"><b class="truncate block">${escapeHTML(url)}</b><small>${itemLabel(m)}</small></span><i class="ph-bold ph-arrow-square-out"></i></a>`).join('')}</div>`:'<div class="elo-profile-empty">Nenhum link compartilhado ainda.</div>';
    if(tab==='files')return files.length?`<div class="space-y-2">${files.slice().reverse().map(m=>`<button data-click="jumpToChatMessage('${m.id}')" class="elo-profile-media-row"><span class="elo-profile-media-icon"><i class="ph-fill ph-file"></i></span><span class="min-w-0 flex-1 text-left"><b>${escapeHTML(m.fileName||'Arquivo')}</b><small>${itemLabel(m)}</small></span><i class="ph-bold ph-caret-right"></i></button>`).join('')}</div>`:'<div class="elo-profile-empty"><i class="ph-bold ph-file-dashed"></i><span>Nenhum documento enviado ainda.</span><small>PDFs, documentos, planilhas, compactados e outros arquivos enviados na conversa aparecem aqui.</small></div>';
    if(tab==='favorites'){const fav=all.filter(m=>!!m.favorites?.[currentUser.uid]);return fav.length?`<div class="space-y-2">${fav.slice().reverse().map(m=>`<button data-click="jumpToChatMessage('${m.id}')" class="elo-profile-media-row"><span class="elo-profile-media-icon amber"><i class="ph-fill ph-star"></i></span><span class="min-w-0 flex-1 text-left"><b class="line-clamp-1">${escapeHTML(chatMessagePreviewText(m))}</b><small>${itemLabel(m)}</small></span><i class="ph-bold ph-caret-right"></i></button>`).join('')}</div>`:'<div class="elo-profile-empty"><i class="ph-bold ph-star"></i><span>Nenhuma mensagem favorita.</span><small>Segure uma mensagem e toque em Favoritar.</small></div>';}
    return images.length?`<div class="elo-profile-media-grid">${images.slice().reverse().map(m=>m.localMediaUrl?`<button data-click="eloAfterModal('openChatMediaViewer', 80, '${m.id}')" class="elo-profile-media-thumb"><img src="${escapeHTML(m.localMediaUrl)}" alt="Foto do chat"></button>`:m.mediaKey?`<button data-click="eloAfterModal('openChatMediaViewer', 80, '${m.id}')" class="elo-profile-media-thumb"><span><i class="ph-bold ph-image"></i><small>Foto</small></span></button>`:`<button data-click="eloAfterModal('openChatMediaViewer', 80, '${m.id}')" class="elo-profile-media-thumb"><img src="${escapeHTML(m.mediaUrl||m.text)}" loading="lazy" alt="Foto do chat"></button>`).join('')}</div>`:'<div class="elo-profile-empty">Nenhuma foto enviada ainda.</div>';
};
// C2 · Cada aba busca só o que mostra. "Links" precisa ler o texto, então só ela usa o arquivo completo.
let activeProfileTab = 'media';
const profileLoading = n => `<div class="elo-profile-empty"><i class="ph-bold ph-spinner-gap elo-spin"></i><span>${n ? `${n} mensagens verificadas…` : 'Carregando…'}</span></div>`;
const archiveWithProgress = () => ensureCompleteChatArchive({onProgress:n=>{const sec=document.getElementById('elo-chat-profile-section');if(sec&&activeProfileTab==='links')sec.innerHTML=profileLoading(n);}});
const loadProfileTab = tab => {
    const fallback = archiveWithProgress;
    if(tab==='audio') return fetchMessagesByType(['audio'],{fallback});
    if(tab==='files') return fetchMessagesByType(['document','file'],{fallback});
    if(tab==='favorites') return fetchFavoriteMessages(currentUser.uid,{fallback});
    if(tab==='links') return archiveWithProgress();
    return fetchMessagesByType(['image'],{fallback});
};
window.setPartnerChatProfileTab = async tab => {
    activeProfileTab = tab;
    document.querySelectorAll('[data-chat-profile-tab]').forEach(b=>b.classList.toggle('active',b.dataset.chatProfileTab===tab));
    const body=document.getElementById('elo-chat-profile-section'); if(!body)return;
    body.innerHTML=profileLoading(0);
    try{
        const list=await loadProfileTab(tab);
        if(activeProfileTab!==tab)return;
        const sec=document.getElementById('elo-chat-profile-section'); if(sec)sec.innerHTML=chatPartnerProfileSectionHTML(tab,list);
    }catch(e){
        console.warn('Perfil do chat:',e);
        const sec=document.getElementById('elo-chat-profile-section'); if(sec&&activeProfileTab===tab)sec.innerHTML='<div class="elo-profile-empty">Não foi possível carregar agora.</div>';
    }
};
let chatProfileHistoryArmed = false;
const markChatProfileModal = () => {
    const modal=document.getElementById('generic-modal');
    if(modal) modal.dataset.eloModal='chat-profile';
};
export const closeChatProfileFromHistory = () => {
    const modal=document.getElementById('generic-modal');
    if(modal?.dataset?.eloModal==='chat-profile') modal.remove();
    chatProfileHistoryArmed=false;
};
window.closePartnerChatProfile = () => {
    if(chatProfileHistoryArmed && history.state?.eloOverlay==='chat-profile'){
        history.back();
        return;
    }
    closeChatProfileFromHistory();
};

// Chamado pelo MainActivity antes de o Android encerrar a Activity.
// Retorna true quando existe uma camada interna para fechar.
window.eloHandleAndroidBack = () => {
    if(window.avatarCreatorBack?.()) return true;
    const profileModal=document.getElementById('generic-modal');
    if(profileModal?.dataset?.eloModal==='chat-profile'){
        if(chatProfileHistoryArmed && history.state?.eloOverlay==='chat-profile') history.back();
        else closeChatProfileFromHistory();
        return true;
    }
    const reaction=document.getElementById('elo-chat-reaction-overlay');
    if(reaction){ closeChatReactionPicker(); return true; }
    const attach=document.getElementById('elo-chat-attach-sheet');
    if(attach){ attach.remove(); return true; }
    if(profileModal && !profileModal.classList.contains('hidden')){ closeGenericModal(); return true; }
    if(document.getElementById('elo-chat-menu')){ window.closeChatMenu?.(); return true; }
    if(window.activeTab==='chat'){ S.androidBackExitArmedAt = 0; window.closeChat?.(); return true; }
    if(window.activeTab && window.activeTab!=='home'){
        S.androidBackExitArmedAt = 0;
        window.switchTab?.('home');
        return true;
    }
    if(isNativeApp){
        const now=Date.now();
        if(now-S.androidBackExitArmedAt>1800){
            S.androidBackExitArmedAt=now;
            showToast('Pressione voltar novamente para sair do Elo.','info');
            return true;
        }
        S.androidBackExitArmedAt=0;
    }
    return false;
};

window.openPartnerChatProfile = async () => {
    const partnerUid=partnerUidOf(); const partner=partnerUid?coupleData?.users?.[partnerUid]:null;
    if(!partner)return;
    const avatar=partner.photoUrl?`<img src="${escapeHTML(partner.photoUrl)}" alt="${escapeHTML(partner.name||'Parceiro')}">`:`<span>${escapeHTML((partner.name||'A').charAt(0).toUpperCase())}</span>`;
    openGenericModal(`<div class="elo-chat-profile"><div class="flex items-start justify-between"><div></div><button data-click="closePartnerChatProfile()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-400"><i class="ph-bold ph-x"></i></button></div><div class="elo-chat-profile-hero"><div class="elo-chat-profile-avatar">${avatar}</div><h3>${escapeHTML(partner.name||'Seu amor')}</h3><p>${partner.lastSeen&&Date.now()-Number(partner.lastSeen)<90000?'online agora':'Seu par no Elo ❤️'}</p></div><div id="elo-chat-profile-stats" class="elo-chat-profile-stats"><div><b>…</b><span>mensagens</span></div><div><b>…</b><span>fotos</span></div><div><b>…</b><span>áudios</span></div></div><div class="elo-chat-profile-tabs hide-scrollbar">${[['media','Mídia'],['audio','Áudios'],['links','Links'],['favorites','Favoritos'],['files','Arquivos']].map(([id,label],i)=>`<button data-chat-profile-tab="${id}" data-click="setPartnerChatProfileTab('${id}')" class="${i===0?'active':''}">${label}</button>`).join('')}</div><div id="elo-chat-profile-section"><div class="elo-profile-empty"><i class="ph-bold ph-spinner-gap elo-spin"></i><span>Organizando a conversa…</span></div></div></div>`);
    markChatProfileModal();
    if(!chatProfileHistoryArmed){
        try{history.pushState({...history.state,eloOverlay:'chat-profile'},'',location.href);chatProfileHistoryArmed=true;}catch(_){}
    }
    try{
        window.setPartnerChatProfileTab('media');
        // Contagem por agregação (count): não baixa as mensagens.
        let c;
        try{ c=await countChatMessages(); }
        catch(_){ const all=await ensureCompleteChatArchive({}); c={total:all.length,images:all.filter(m=>m.type==='image').length,audios:all.filter(m=>m.type==='audio').length}; }
        const stats=document.getElementById('elo-chat-profile-stats'); if(stats)stats.innerHTML=`<div><b>${c.total}</b><span>mensagens</span></div><div><b>${c.images}</b><span>fotos</span></div><div><b>${c.audios}</b><span>áudios</span></div>`;
    }catch(e){console.warn('Perfil do chat:',e);}
};

window.pinChatMessage=async id=>{try{const m=S.chatMessages.find(x=>x.id===id)||S.chatArchiveMessages.find(x=>x.id===id);const next=!m?.pinned;await updateDoc(messageDoc(id),{pinned:next});showToast(next?'Mensagem fixada.':'Mensagem desafixada.','success')}catch(e){}};
window.favoriteChatMessage=async id=>{try{const m=S.chatMessages.find(x=>x.id===id);const fav=!!m?.favorites?.[currentUser.uid];await updateDoc(messageDoc(id),{[`favorites.${currentUser.uid}`]:!fav});showToast(!fav?'Mensagem favoritada.':'Removida dos favoritos.','info')}catch(e){}};
