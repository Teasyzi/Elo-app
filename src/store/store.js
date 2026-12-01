// Compras na Loja, presentes virtuais e uso de itens da Bolsa.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { getStoreItem, isStoreItemLive } from '../../shared/elo-economy-v37.js';
import { doc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { chatCollection, mergeChatMessages, normalizeMessage } from '../chat/messages.js';
import { renderChatOnly } from '../chat/render.js';
import { getPartnerProfile, getProfileName } from '../core/people.js';
import { getUserCoins } from '../core/progress.js';
import { callEconomy } from '../core/worker-client.js';
import { createPartnerNotification } from '../notifications/center.js';
import { escapeHTML } from '../ui/html.js';

const showPurchaseCelebration = (item, subtitle='Agora é seu!') => {
    if (!item) return;
    document.getElementById('elo-purchase-celebration')?.remove();
    const el=document.createElement('div');
    el.id='elo-purchase-celebration';
    el.className='elo-purchase-celebration';
    const icon=item.emoji || (item.delivery==='chat_gift'?'💝':'🎟️');
    el.innerHTML=`<div class="elo-purchase-burst">${Array.from({length:10},(_,i)=>`<i style="--i:${i}">✦</i>`).join('')}</div><div class="elo-purchase-card"><div class="elo-purchase-icon">${icon}</div><p class="elo-purchase-kicker">CONQUISTADO!</p><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(subtitle)}</p></div>`;
    document.body.appendChild(el);
    try { if (navigator.vibrate) navigator.vibrate([25,35,45]); } catch(_){}
    requestAnimationFrame(()=>el.classList.add('is-visible'));
    setTimeout(()=>{el.classList.remove('is-visible');setTimeout(()=>el.remove(),350)},1800);
};

window.buyStoreItem = async (id) => {
    if (!coupleData || !currentUser) return;
    // V37 · Preço e título vêm sempre do catálogo, nunca do clique.
    const item=getStoreItem(id);
    if (!item || !isStoreItemLive(item)) return showToast('Este item não está disponível na Loja.', 'error');
    if (item.delivery === 'chat_gift') return openVirtualGiftComposer(item.id);
    const price = Number(item.price || 0), title = item.title;
    if (!Number.isFinite(price) || price <= 0) return showToast('Preço inválido para este item.', 'error');
    const balance = getUserCoins(coupleData, currentUser.uid);
    if (balance < price) return showToast("Moedas insuficientes!", "error");
    try {
        await callEconomy('store.buy', { itemId: item.id });
        showPurchaseCelebration(item,'Guardado na sua Bolsa');
        showToast("Item comprado! Olhe na sua Bolsa.", "success");
    } catch(e){ console.error(e); showToast(e.message||'Não foi possível comprar.','error'); }
};

window.openVirtualGiftComposer = id => {
    const item=getStoreItem(id); if(!item||item.delivery!=='chat_gift')return;
    const partner=getPartnerProfile(); const balance=getUserCoins(coupleData,currentUser.uid);
    openGenericModal(`<div class="space-y-4 elo-gift-compose"><div class="flex justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">Presente para ${escapeHTML(partner.name)}</p><h3 class="text-2xl font-black text-white">${item.emoji||'💝'} ${escapeHTML(item.title)}</h3></div><button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-900 text-slate-400"><i class="ph-bold ph-x"></i></button></div><div class="elo-gift-preview"><span>${item.emoji||'💝'}</span><p>${escapeHTML(item.desc)}</p></div><textarea id="virtual-gift-message" maxlength="500" class="w-full h-28 bg-slate-900 border border-slate-800 rounded-2xl p-3 text-white text-sm outline-none focus:border-pink-500" placeholder="Escreva uma mensagem para acompanhar o presente..."></textarea><div class="flex items-center justify-between text-xs"><span class="text-slate-500">Seu saldo: <b class="text-yellow-400">${balance.toLocaleString('pt-BR')} Coins</b></span><span class="font-black text-pink-300">${item.price.toLocaleString('pt-BR')} Coins</span></div><button ${balance<item.price?'disabled':''} data-click="sendVirtualGift('${item.id}')" class="w-full py-3.5 rounded-2xl font-black ${balance>=item.price?'bg-pink-600 text-white active:scale-[.98]':'bg-slate-800 text-slate-500'}">${balance>=item.price?'Enviar presente ❤️':'Coins insuficientes'}</button></div>`);
    setTimeout(()=>document.getElementById('virtual-gift-message')?.focus(),120);
};

window.sendVirtualGift = async id => {
    const item=getStoreItem(id); const partner=getPartnerProfile();
    if(!item||item.delivery!=='chat_gift'||!partner.uid)return;
    const typedNote=(document.getElementById('virtual-gift-message')?.value||'').trim();
    const note=typedNote || 'Um carinho para você ❤️';
    const msgRef=doc(chatCollection()); const now=Date.now();
    try{
        await callEconomy('store.gift',{itemId:item.id,note,messageId:msgRef.id});
        closeGenericModal();
        S.chatMessages=mergeChatMessages(S.chatMessages,[normalizeMessage({id:msgRef.id,senderId:currentUser.uid,recipientUid:partner.uid,type:'gift',text:note,timestamp:now,gift:{itemId:item.id,title:item.title,emoji:item.emoji||'💝',kind:item.giftKind||'gift',price:item.price,message:note},readBy:{[currentUser.uid]:true}})]);
        showPurchaseCelebration(item,`Enviado para ${partner.name}`);
        createPartnerNotification({title:`${item.emoji||'💝'} Você recebeu ${item.title}`,body:note,type:'gift',data:{chatMessageId:msgRef.id,gift:true}});
        if(window.activeTab==='chat')renderChatOnly();
    }catch(e){console.error(e);showToast(e.message||'Não foi possível enviar o presente.','error')}
};

// V36.6.1 · Qualquer voucher ativo da Loja também pode ser comprado como presente.
// Quem compra assume a pendência e o parceiro vira beneficiário.
window.buyStoreItemAsGift = async id => {
    if (!coupleData || !currentUser) return;
    const item=getStoreItem(id);
    if(!item || item.delivery==='chat_gift' || !isStoreItemLive(item)) return;
    const partner=getPartnerProfile();
    if(!partner.uid) return showToast('Seu Elo ainda não tem parceiro.','error');
    const balance=getUserCoins(coupleData,currentUser.uid);
    if(balance<item.price) return showToast('Moedas insuficientes!','error');
    const now=Date.now();
    const msgRef=doc(chatCollection());
    try{
        await callEconomy('store.giftVoucher',{itemId:item.id,messageId:msgRef.id});
        closeGenericModal();
        showPurchaseCelebration(item,`Presenteado para ${partner.name}`);
        createPartnerNotification({title:'🎁 Você ganhou um vale do Elo',body:`${getProfileName(currentUser.uid)} te deu: ${item.title}`,type:'vouchers',data:{chatMessageId:msgRef.id,voucher:true,giftedVoucher:true}});
        showToast(`${item.title} foi presenteado para ${partner.name}!`,'reward');
        if(window.activeTab==='chat') renderChatOnly();
    }catch(e){console.error(e);showToast(e.message||'Não foi possível presentear.','error')}
};

window.useInventoryItem = async (invId, title = '') => {
    if (!coupleData || !currentUser || !coupleData.inventory) return;
    const partner=getPartnerProfile(); if(!partner.uid)return showToast('Seu Elo ainda não tem parceiro.','error');
    const item=coupleData.inventory.find(i=>i.id===invId&&i.owner===currentUser.uid);
    if(!item||item.status!=='available')return showToast('Este voucher não está mais disponível.','error');
    title=item.title||title||'Voucher do Elo';
    const msgRef=doc(chatCollection()); const now=Date.now();
    try{
        // V37 · A Bolsa só muda pelo servidor.
        await callEconomy('inventory.use',{invId,messageId:msgRef.id});
        showPurchaseCelebration(getStoreItem(item.itemId)||{title},`${partner.name} recebeu a pendência`);
        createPartnerNotification({title:'🎟️ Novo voucher usado',body:`Você está devendo: ${title}`,type:'vouchers',data:{chatMessageId:msgRef.id,voucher:true}});
        showToast("Voucher ativado e enviado ao Chat!", "reward");
    }catch(e){console.error(e);showToast(e.message||'Não foi possível ativar o voucher.','error')}
};
