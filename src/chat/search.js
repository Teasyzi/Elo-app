// Busca no chat e arquivo completo de mensagens.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { getDocs, limit, orderBy, query, startAfter } from 'firebase/firestore';
import { S } from '../core/state.js';
import { chatCollection, mergeChatMessages, normalizeMessage } from './messages.js';
import { renderChatOnly } from './render.js';
import { getProfileName } from '../core/people.js';
import { escapeHTML } from '../ui/html.js';
import { updateUI } from '../ui/render.js';

export const extractChatLinks = text => String(text||'').match(/https?:\/\/[^\s<]+/gi) || [];
export const ensureCompleteChatArchive = async ({force=false,onProgress=null}={}) => {
    if(S.chatArchiveComplete && !force) return S.chatArchiveMessages;
    if(S.chatArchiveLoadingPromise && !force) return S.chatArchiveLoadingPromise;
    S.chatArchiveLoadingPromise=(async()=>{
        let all=[]; let cursor=null; let pages=0;
        while(true){
            const parts=[orderBy('timestamp','desc')];
            if(cursor) parts.push(startAfter(cursor));
            parts.push(limit(150));
            const snap=await getDocs(query(chatCollection(),...parts));
            const batch=snap.docs.map(d=>normalizeMessage(d.data(),d.id));
            all=mergeChatMessages(all,batch);
            pages++; if(onProgress)onProgress(all.length);
            if(snap.docs.length<150)break;
            cursor=snap.docs[snap.docs.length-1];
            // Segurança contra loop acidental; ainda cobre chats muito longos.
            if(pages>100)break;
        }
        S.chatArchiveMessages=mergeChatMessages(all,S.chatMessages);
        S.chatArchiveComplete=true; S.chatArchiveLoadedAt=Date.now();
        return S.chatArchiveMessages;
    })().finally(()=>{S.chatArchiveLoadingPromise=null;});
    return S.chatArchiveLoadingPromise;
};

const chatSearchResultHTML = term => {
    const q=String(term||'').trim().toLowerCase();
    if(!q)return '<div class="text-center py-8 text-slate-600 text-sm">Digite algo para pesquisar em toda a conversa.</div>';
    const source=S.chatArchiveComplete?S.chatArchiveMessages:S.chatMessages;
    const found=source.filter(m=>`${m.text||''} ${m.gift?.title||''} ${m.voucher?.title||''} ${m.fileName||''}`.toLowerCase().includes(q));
    return found.slice().sort((a,b)=>b.timestamp-a.timestamp).map(m=>`<button onclick="jumpToChatMessage('${m.id}')" class="w-full text-left bg-slate-900 border border-slate-800 rounded-xl p-3 active:scale-[.99] transition-transform"><div class="flex items-center justify-between gap-2"><p class="text-[9px] uppercase tracking-widest font-black text-slate-500">${escapeHTML(getProfileName(m.senderId))}</p><span class="text-[9px] text-slate-600">${new Date(m.timestamp).toLocaleString('pt-BR')}</span></div><p class="text-sm text-white mt-1 line-clamp-2">${escapeHTML(m.text||m.gift?.title||m.voucher?.title||m.fileName||(m.type==='audio'?'🎙️ Áudio':m.type==='image'?'📷 Foto':'Mídia'))}</p></button>`).join('')||'<p class="text-sm text-slate-500 py-8 text-center">Nenhuma mensagem corresponde à pesquisa.</p>';
};
window.updateChatSearchResults = value => { const el=document.getElementById('chat-search-results'); if(el)el.innerHTML=chatSearchResultHTML(value); };
window.searchChatMessages = () => {
    openGenericModal(`<div class="space-y-3"><div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">🔎 Pesquisa completa</p><h3 class="font-black text-xl text-white">Pesquisar no Chat</h3></div><button onclick="closeGenericModal()" class="text-slate-500">✕</button></div><div class="relative"><i class="ph-bold ph-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"></i><input id="chat-search-modal-input" oninput="updateChatSearchResults(this.value)" class="w-full bg-slate-900 border border-slate-800 rounded-xl py-3 pl-10 pr-3 text-white outline-none focus:border-pink-500" placeholder="Mensagem, presente, link..."></div><div id="chat-search-index-status" class="text-[10px] text-slate-500 flex items-center gap-1.5"><i class="ph-bold ph-spinner-gap elo-spin text-pink-400"></i> Preparando o histórico completo…</div><div id="chat-search-results" class="space-y-2 max-h-[55vh] overflow-y-auto hide-scrollbar">${chatSearchResultHTML('')}</div></div>`);
    setTimeout(()=>document.getElementById('chat-search-modal-input')?.focus(),80);
    ensureCompleteChatArchive({onProgress:n=>{const st=document.getElementById('chat-search-index-status');if(st)st.innerHTML=`<i class="ph-bold ph-spinner-gap elo-spin text-pink-400"></i> ${n} mensagens verificadas…`;}}).then(list=>{
        const st=document.getElementById('chat-search-index-status');if(st)st.innerHTML=`<i class="ph-bold ph-check-circle text-emerald-400"></i> Conversa inteira pronta · ${list.length} mensagens`;
        const input=document.getElementById('chat-search-modal-input'); if(input)window.updateChatSearchResults(input.value);
    }).catch(e=>{console.warn('Pesquisa completa:',e);const st=document.getElementById('chat-search-index-status');if(st)st.textContent='Não foi possível carregar todo o histórico.';});
};
window.jumpToChatMessage = id => {
    const source=S.chatArchiveComplete?S.chatArchiveMessages:S.chatMessages;
    const idx=source.findIndex(m=>m.id===id); if(idx<0)return;
    const context=source.slice(Math.max(0,idx-18),Math.min(source.length,idx+19));
    S.chatSuppressNewMessageCounter=true;
    S.chatMessages=mergeChatMessages(S.chatMessages,context);
    closeGenericModal();
    if(window.activeTab!=='chat'){S.activeTab='chat';window.activeTab='chat';document.body.dataset.eloTab='chat';updateUI();}
    renderChatOnly();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
        const target=document.querySelector(`[data-chat-message="${CSS.escape(id)}"]`);
        target?.scrollIntoView({behavior:'smooth',block:'center'});
        target?.classList.add('elo-message-search-hit');
        setTimeout(()=>target?.classList.remove('elo-message-search-hit'),1500);
        S.chatSuppressNewMessageCounter=false;
    }));
};
