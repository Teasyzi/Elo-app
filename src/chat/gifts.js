// Presentes e surpresas enviados no chat.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { messageDoc } from './messages.js';

const chatGiftStorageKey = id => `elo_gift_open_${coupleId||'elo'}_${id}`;
export const isChatGiftOpened = m => {
    if(!m?.gift) return false;
    if(m.senderId===currentUser?.uid) return true;
    if(m.gift?.openedBy?.[currentUser?.uid]) return true;
    try{return localStorage.getItem(chatGiftStorageKey(m.id))==='1'}catch(_){return false}
};
const giftBurstSymbols = kind => ({rose:['🌹','🌸','✨','🌹','✨'],letter:['💌','💖','✨','✉️','💕'],chocolate:['🍫','🤎','✨','🍫','💝'],bouquet:['💐','🌷','🌸','✨','🌹'],teddy:['🧸','💗','✨','💕','🧸'],heart:['💖','💕','✨','❤️','💗'],heart_rain:['💕','💖','❤️','💗','✨']})[kind]||['🎁','✨','💖','🎉','💕'];
const playChatGiftReveal = (card,m) => {
    if(!card||!m?.gift)return;
    card.classList.remove('is-revealing'); void card.offsetWidth;
    card.classList.add('is-open','is-revealing');
    const fx=document.createElement('div'); fx.className='elo-gift-burst';
    fx.innerHTML=giftBurstSymbols(m.gift.kind).map((x,i)=>`<i style="--i:${i}">${x}</i>`).join('');
    card.appendChild(fx); setTimeout(()=>fx.remove(),1100);
    try{navigator.vibrate?.([15,28,25])}catch(_){}
};
window.openChatGiftMessage = async (id, event=null) => {
    event?.stopPropagation?.();
    const m=S.chatMessages.find(x=>x.id===id) || S.chatArchiveMessages.find(x=>x.id===id);
    if(!m?.gift)return;
    try{localStorage.setItem(chatGiftStorageKey(id),'1')}catch(_){}
    const card=document.querySelector(`[data-chat-gift-id="${CSS.escape(id)}"]`);
    playChatGiftReveal(card,m);
    if(m.senderId!==currentUser.uid && !m.gift?.openedBy?.[currentUser.uid]){
        try{await updateDoc(messageDoc(id),{[`gift.openedBy.${currentUser.uid}`]:Date.now()})}catch(_){}
    }
};
