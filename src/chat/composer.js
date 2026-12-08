// Campo de mensagem, datas e encaminhamento.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { doc, setDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { closeChatReactionPicker, scrollChatToBottom } from './interactions.js';
import { chatMessagePreviewText } from './messages.js';
import { setTyping } from './presence.js';
import { syncChatVisualViewport } from './render.js';
import { getEloSocialName, getSocialChatId, getSocialChatMessagesCollection } from '../social/social.js';
import { escapeHTML } from '../ui/html.js';

export const chatDateKey = ts => {
    const d = new Date(Number(ts || Date.now()));
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};
export const chatDateLabel = ts => {
    const d = new Date(Number(ts || Date.now()));
    const today = new Date();
    const yesterday = new Date(); yesterday.setDate(today.getDate()-1);
    if (chatDateKey(d) === chatDateKey(today)) return 'Hoje';
    if (chatDateKey(d) === chatDateKey(yesterday)) return 'Ontem';
    // Como no WhatsApp: dia da semana na última semana; antes disso, a data por extenso.
    const days = Math.round((new Date(today.getFullYear(),today.getMonth(),today.getDate()) - new Date(d.getFullYear(),d.getMonth(),d.getDate())) / 86400000);
    if (days > 1 && days < 7) return d.toLocaleDateString('pt-BR',{weekday:'long'});
    return d.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:d.getFullYear()!==today.getFullYear()?'numeric':undefined});
};
export const resizeChatComposer = el => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight,112)}px`;
};
export const syncChatComposerAction = () => {
    const hasText = !!String(document.getElementById('chat-input')?.value || S.chatDraft || '').trim();
    const mic = document.getElementById('chat-mic-action');
    const send = document.getElementById('chat-send-action');
    if (mic) mic.classList.toggle('hidden', hasText);
    if (send) send.classList.toggle('hidden', !hasText);
    // Câmera some enquanto há texto, como no WhatsApp.
    document.getElementById('chat-compose-normal')?.classList.toggle('has-text', hasText);
};
window.handleChatComposerInput = el => {
    S.chatDraft = el?.value || '';
    resizeChatComposer(el);
    syncChatComposerAction();
    setTyping(!!S.chatDraft.trim());
};
let chatKeyboardBlurTimer = null;
window.setChatFocusState = value => {
    S.chatShouldKeepFocus = !!value;
    S.chatInputFocused = !!value;
    clearTimeout(chatKeyboardBlurTimer);
    if (value) window.closeChatEmojiPanel?.();
    if (value && window.activeTab === 'chat') {
        document.body.classList.add('elo-keyboard-open');
        syncChatVisualViewport?.();
        requestAnimationFrame(()=>scrollChatToBottom(false));
    } else {
        chatKeyboardBlurTimer = setTimeout(()=>{
            if (document.activeElement?.id !== 'chat-input') {
                S.chatInputFocused = false;
                document.body.classList.remove('elo-keyboard-open');
                syncChatVisualViewport?.();
            }
        }, 180);
    }
};
window.openChatMessageActions = id => {
    closeChatReactionPicker();
    const m = S.chatMessages.find(x=>x.id===id) || S.chatArchiveMessages.find(x=>x.id===id); if(!m) return;
    const mine = m.senderId===currentUser.uid;
    const isFav = !!m.favorites?.[currentUser.uid];
    openGenericModal(`<div class="space-y-3 elo-message-actions-sheet"><div class="w-10 h-1 rounded-full bg-slate-700 mx-auto -mt-1 mb-2"></div><div class="flex items-center justify-between"><div><p class="text-[10px] uppercase tracking-widest text-pink-400 font-black">Mensagem</p><h3 class="text-lg font-black text-white">Ações</h3></div><button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-300">✕</button></div><div class="grid grid-cols-4 gap-2"><button data-click="closeGenericModal();setChatReply('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-bold ph-arrow-bend-up-left text-xl text-pink-400"></i><p class="text-[9px] text-slate-400 mt-1">Responder</p></button><button data-click="closeGenericModal();reactChatMessage('${m.id}','❤️')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><span class="text-xl">❤️</span><p class="text-[9px] text-slate-400 mt-1">Reagir</p></button><button data-click="closeGenericModal();favoriteChatMessage('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-${isFav?'fill':'bold'} ph-star text-xl text-amber-400"></i><p class="text-[9px] text-slate-400 mt-1">${isFav?'Desfavoritar':'Favoritar'}</p></button><button data-click="closeGenericModal();pinChatMessage('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-bold ph-push-pin text-xl text-violet-400"></i><p class="text-[9px] text-slate-400 mt-1">Fixar</p></button><button data-click="closeGenericModal();copyChatMessage('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-bold ph-copy text-xl text-sky-400"></i><p class="text-[9px] text-slate-400 mt-1">Copiar</p></button><button data-click="closeGenericModal();openChatMessageInfo('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-bold ph-info text-xl text-emerald-400"></i><p class="text-[9px] text-slate-400 mt-1">Info</p></button><button data-click="closeGenericModal();toggleChatMessageSelection('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-bold ph-check-square text-xl text-indigo-400"></i><p class="text-[9px] text-slate-400 mt-1">Selecionar</p></button><button data-click="closeGenericModal();forwardChatMessage('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-bold ph-share-fat text-xl text-cyan-400"></i><p class="text-[9px] text-slate-400 mt-1">Encaminhar</p></button><button data-click="closeGenericModal();jumpToChatMessage('${m.id}')" class="rounded-2xl bg-slate-900 border border-slate-800 py-3 text-center"><i class="ph-bold ph-crosshair text-xl text-slate-300"></i><p class="text-[9px] text-slate-400 mt-1">Localizar</p></button></div>${mine && m.type==='text'?`<button data-click="closeGenericModal();editChatMessage('${m.id}')" class="w-full flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl p-3 text-sm text-white"><i class="ph-bold ph-pencil-simple text-lg text-slate-400"></i> Editar mensagem</button>`:''}${mine?`<button data-click="closeGenericModal();deleteChatMessage('${m.id}')" class="w-full flex items-center gap-3 bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-sm text-red-300"><i class="ph-bold ph-trash text-lg"></i> Excluir mensagem</button>`:''}</div>`);
};

window.forwardChatMessage = id => {
    const m=S.chatMessages.find(x=>x.id===id)||S.chatArchiveMessages.find(x=>x.id===id); if(!m)return;
    const friends=Object.entries(coupleData?.social?.friends||{});
    const preview=chatMessagePreviewText(m);
    if(!friends.length){
        return openGenericModal(`<div class="space-y-4"><div><p class="text-[10px] uppercase tracking-widest font-black text-cyan-400">Encaminhar</p><h3 class="text-xl font-black text-white">Nenhum Elo amigo ainda</h3></div><p class="text-sm text-slate-400">Quando vocês adicionarem outros Elos, esta mensagem poderá ser encaminhada diretamente para o chat entre casais.</p><button data-click="closeGenericModal();switchTab('friends')" class="w-full bg-purple-600 text-white font-black py-3 rounded-xl">Ir para Amigos</button></div>`);
    }
    openGenericModal(`<div class="space-y-4"><div><p class="text-[10px] uppercase tracking-widest font-black text-cyan-400">Encaminhar</p><h3 class="text-xl font-black text-white">Enviar para um Elo amigo</h3><p class="text-xs text-slate-500 mt-1 line-clamp-2">“${escapeHTML(preview)}”</p></div><div class="space-y-2 max-h-[50vh] overflow-y-auto">${friends.map(([fid,f])=>`<button data-click="confirmForwardChatMessage('${escapeHTML(id)}','${escapeHTML(fid)}')" class="w-full flex items-center gap-3 p-3 rounded-2xl bg-slate-900 border border-slate-800 text-left"><span class="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-300 grid place-items-center"><i class="ph-fill ph-users-three"></i></span><span class="min-w-0 flex-1"><b class="text-white block truncate">${escapeHTML(f.displayName||'Elo amigo')}</b><small class="text-slate-500">${escapeHTML(f.code||'')}</small></span><i class="ph-bold ph-paper-plane-tilt text-cyan-400"></i></button>`).join('')}</div><button data-click="closeGenericModal()" class="w-full bg-slate-800 text-slate-300 font-bold py-3 rounded-xl">Cancelar</button></div>`);
};
window.confirmForwardChatMessage = async (id,friendId) => {
    const m=S.chatMessages.find(x=>x.id===id)||S.chatArchiveMessages.find(x=>x.id===id); const friend=coupleData?.social?.friends?.[friendId];
    if(!m||!friend||!coupleId)return;
    const text=`↪ Encaminhada do Chat do casal\n${chatMessagePreviewText(m)}`.slice(0,1500);
    try{
        const ref=doc(getSocialChatMessagesCollection(friendId));
        await setDoc(ref,{senderCoupleId:coupleId,senderName:getEloSocialName(coupleData),text,timestamp:Date.now(),forwarded:true,sourceType:m.type||'text'});
        await setDoc(doc(db,'eloSocialChats',getSocialChatId(friendId)),{members:[coupleId,friendId],updatedAt:Date.now(),lastMessage:text.slice(0,100)},{merge:true});
        closeGenericModal(); showToast(`Encaminhada para ${friend.displayName||'o Elo amigo'}.`,'success');
    }catch(e){console.error('Encaminhar:',e);showToast('Não foi possível encaminhar.','error');}
};
