// Aba Bolsa (vouchers): monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML.

import { escapeHTML } from '../html.js';

export function renderInventoryTab() {
    let html = '';
    const inventory = coupleData.inventory || [];
    const myItems = inventory.filter(i => i.owner === currentUser.uid && i.status === 'available');
    const requestedByMe = inventory.filter(i => i.beneficiaryUid === currentUser.uid && i.status === 'pending');
    const iOwe = inventory.filter(i => i.debtorUid === currentUser.uid && i.status === 'pending');
    const pendingCount=requestedByMe.length+iOwe.length;
    const pendingCard=(item,label,accent='pink')=>`<button data-click="switchTab('chat')" class="w-full text-left bg-slate-900 border border-${accent}-500/20 rounded-2xl p-4 flex items-center gap-3"><div class="w-10 h-10 rounded-xl bg-${accent}-500/10 text-${accent}-300 grid place-items-center">🎟️</div><div class="min-w-0 flex-1"><p class="text-[9px] uppercase tracking-widest font-black text-${accent}-400">${label}</p><p class="text-sm font-black text-white truncate">${escapeHTML(item.title)}</p><p class="text-[9px] text-slate-500 mt-1">Acompanhe e conclua pelo Chat</p></div><i class="ph-bold ph-chat-circle-text text-slate-500"></i></button>`;
    html = `
            <div class="space-y-5 pb-4">
                <div class="flex items-center justify-between"><div><p class="text-[9px] uppercase tracking-widest font-black text-pink-400">Vouchers do casal</p><h2 class="font-black text-xl text-white flex items-center gap-2"><i class="ph-fill ph-backpack text-pink-500"></i> Minha Bolsa</h2></div>${pendingCount?`<span class="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[10px] font-black">${pendingCount} pendente${pendingCount>1?'s':''}</span>`:''}</div>
                ${(requestedByMe.length||iOwe.length)?`<section class="space-y-2"><p class="text-[10px] uppercase tracking-widest font-black text-slate-500 px-1">Pendências</p>${iOwe.map(i=>pendingCard(i,'Você está devendo','amber')).join('')}${requestedByMe.map(i=>pendingCard(i,'Seu parceiro está devendo','pink')).join('')}</section>`:''}
                <section class="space-y-2"><p class="text-[10px] uppercase tracking-widest font-black text-slate-500 px-1">Disponíveis para usar</p>
                ${myItems.length === 0 ? `<div class="bg-slate-900 border border-slate-800 rounded-3xl p-7 text-center text-slate-500"><i class="ph-fill ph-ghost text-4xl mb-3 mx-auto"></i><p class="text-sm font-bold">Nenhum voucher disponível.</p><p class="text-xs mt-1">Compre um voucher na Loja para guardar aqui.</p></div>` : `<div class="space-y-3">${myItems.map(item => `<div class="bg-gradient-to-r from-slate-900 to-slate-800 rounded-2xl p-4 border border-pink-500/20 shadow-lg flex items-center gap-4"><div class="w-12 h-12 bg-pink-500/10 rounded-xl border border-pink-500/30 flex items-center justify-center text-pink-400 shrink-0"><i class="ph-fill ph-gift text-2xl"></i></div><div class="flex-1 min-w-0"><h4 class="font-bold text-slate-100 text-sm leading-tight truncate">${escapeHTML(item.title)}</h4><p class="text-[10px] text-slate-400 mt-0.5">Ao usar, vira uma pendência no Chat</p></div><button data-click="useInventoryItem('${item.id}')" class="bg-pink-600 hover:bg-pink-500 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow-lg active:scale-95 transition-all">Usar</button></div>`).join('')}</div>`}
                </section>
            </div>`;
    return html;
}
