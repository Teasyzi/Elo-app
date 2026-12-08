// Interface da Loja: filtros, busca, ordenação e detalhes.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { getStoreItem } from '../../shared/elo-economy-v37.js';
import { S } from '../core/state.js';
import { getPartnerProfile } from '../core/people.js';
import { getUserCoins } from '../core/progress.js';
import { STORE_CATEGORY_INFO, getStoreItemGuide } from './catalog.js';
import { storeItemEmoji } from './item-emoji.js';
import { escapeHTML } from '../ui/html.js';
import { updateUI } from '../ui/render.js';

export const centerActiveStoreCategory = (smooth = true) => {
    requestAnimationFrame(() => {
        const active = document.querySelector('[data-store-category].is-active-store-category');
        if (!active) return;
        try {
            active.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'nearest', inline: 'center' });
        } catch (_) {
            const rail = document.getElementById('store-category-rail');
            if (!rail) return;
            const target = active.offsetLeft - (rail.clientWidth - active.offsetWidth) / 2;
            rail.scrollTo({ left: Math.max(0, target), behavior: smooth ? 'smooth' : 'auto' });
        }
    });
};
window.setStoreFilter = (cat) => {
    storeCategoryFilter = cat;
    updateUI();
    centerActiveStoreCategory(true);
};
window.setStoreHighlight = id => {
    S.storeHighlight = ['novos','saldo','juntos'].includes(id) ? id : 'novos';
    updateUI();
    const rail = document.getElementById('store-highlight-rail');
    if (rail) rail.scrollLeft = 0;
};
window.setStoreSort = mode => {
    S.storeSortMode = ['recommended','price_asc','price_desc','alpha'].includes(mode) ? mode : 'recommended';
    updateUI();
    centerActiveStoreCategory(false);
};
let storeSearchFrame = 0;
const applyStoreSearch = () => {
    storeSearchFrame = 0;
    const cards = document.querySelectorAll('[data-store-card]');
    let visible = 0;
    cards.forEach(card => {
        const match = !storeSearchQuery || (card.dataset.storeSearch || '').includes(storeSearchQuery);
        card.classList.toggle('hidden', !match);
        if (match) visible++;
    });
    const count = document.getElementById('store-result-count');
    if (count && count.textContent !== String(visible)) count.textContent = String(visible);
    const clear = document.getElementById('store-search-clear');
    if (clear) clear.classList.toggle('hidden', !storeSearchQuery);
    const empty = document.getElementById('store-empty-search');
    if (empty) empty.classList.toggle('hidden', visible > 0);
    const highlights = document.getElementById('store-highlights');
    if (highlights) highlights.classList.toggle('hidden', !!storeSearchQuery);
};
window.setStoreSearch = (value = '') => {
    storeSearchQuery = String(value || '').trim().toLowerCase();
    if (storeSearchFrame) cancelAnimationFrame(storeSearchFrame);
    storeSearchFrame = requestAnimationFrame(applyStoreSearch);
};
window.clearStoreSearch = () => {
    storeSearchQuery = '';
    const input = document.getElementById('store-search-input');
    if (input) input.value = '';
    setStoreSearch('');
    if (input) input.focus({preventScroll:true});
};
window.buyStoreItemFromDetails = (id) => { const item=getStoreItem(id); if(!item)return; if(item.delivery==='chat_gift'){closeGenericModal();return openVirtualGiftComposer(item.id);} closeGenericModal(); buyStoreItem(item.id); };
window.openStoreItemDetails = (id) => {
    const item = getStoreItem(id);
    if (!item) return showToast('Item não encontrado.', 'error');
    const guide = getStoreItemGuide(item);
    const balance = getUserCoins(coupleData, currentUser.uid);
    const canBuy = balance >= item.price;
    openGenericModal(`
                <div class="space-y-4">
                    <div class="flex items-start justify-between gap-3">
                        <div>
                            <span class="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-black text-purple-300 bg-purple-500/10 border border-purple-500/20 rounded-full px-2.5 py-1"><i class="ph-fill ph-${STORE_CATEGORY_INFO[item.category]?.icon || 'bag'}"></i>${guide.categoryName}</span>
                            <h3 class="text-xl font-black text-white mt-2"><span class="mr-1">${storeItemEmoji(item)}</span>${escapeHTML(item.title)}</h3>
                            <p class="text-sm text-slate-300 mt-1">${escapeHTML(item.desc)}</p>
                        </div>
                        <button data-click="closeGenericModal()" class="w-9 h-9 shrink-0 rounded-full bg-slate-900 text-slate-400 grid place-items-center"><i class="ph-bold ph-x"></i></button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3"><p class="text-[9px] uppercase tracking-widest font-black text-slate-500">Preço</p><p class="text-lg font-black text-yellow-400 mt-1"><i class="ph-fill ph-coin"></i> ${item.price.toLocaleString('pt-BR')}</p></div>
                        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3"><p class="text-[9px] uppercase tracking-widest font-black text-slate-500">Seu saldo</p><p class="text-lg font-black ${canBuy ? 'text-emerald-400' : 'text-red-400'} mt-1">${balance.toLocaleString('pt-BR')}</p></div>
                    </div>
                    <div class="space-y-2">
                        <div class="bg-slate-900/70 border border-slate-800 rounded-2xl p-4"><p class="text-xs font-black text-white flex items-center gap-2"><i class="ph-fill ph-info text-purple-400"></i> O que é?</p><p class="text-xs text-slate-400 mt-1.5 leading-relaxed">${escapeHTML(guide.purpose)}</p></div>
                        <div class="bg-slate-900/70 border border-slate-800 rounded-2xl p-4"><p class="text-xs font-black text-white flex items-center gap-2"><i class="ph-fill ph-play-circle text-pink-400"></i> Como funciona?</p><p class="text-xs text-slate-400 mt-1.5 leading-relaxed">${escapeHTML(guide.activation)}</p></div>
                        <div class="bg-slate-900/70 border border-slate-800 rounded-2xl p-4"><p class="text-xs font-black text-white flex items-center gap-2"><i class="ph-fill ph-check-circle text-emerald-400"></i> O que acontece?</p><p class="text-xs text-slate-400 mt-1.5 leading-relaxed">${escapeHTML(guide.result)}</p></div>
                        <div class="bg-slate-900/70 border border-slate-800 rounded-2xl p-4"><p class="text-xs font-black text-white flex items-center gap-2"><i class="ph-fill ph-shield-check text-cyan-400"></i> Regras</p><p class="text-xs text-slate-400 mt-1.5 leading-relaxed">${escapeHTML(guide.rules)}</p></div>
                        <div class="bg-purple-500/5 border border-purple-500/15 rounded-2xl p-4"><p class="text-xs font-black text-purple-300 flex items-center gap-2"><i class="ph-fill ph-lightbulb"></i> Importante</p><p class="text-xs text-slate-400 mt-1.5 leading-relaxed">${escapeHTML(guide.note)}</p></div>
                    </div>
                    ${item.delivery==='chat_gift'
                        ? `<button ${canBuy ? '' : 'disabled'} data-click="buyStoreItemFromDetails('${item.id}')" class="w-full py-3.5 rounded-2xl font-black ${canBuy ? 'bg-pink-600 text-white active:scale-[.98]' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} transition-transform">${canBuy ? 'Personalizar e enviar · '+item.price.toLocaleString('pt-BR')+' Coins' : 'Elo Coins insuficientes'}</button>`
                        : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><button ${canBuy?'':'disabled'} data-click="buyStoreItemFromDetails('${item.id}')" class="py-3.5 rounded-2xl font-black ${canBuy?'bg-purple-600 text-white active:scale-[.98]':'bg-slate-800 text-slate-500 cursor-not-allowed'} transition-transform"><i class="ph-bold ph-backpack mr-1"></i> Guardar para mim</button><button ${canBuy?'':'disabled'} data-click="buyStoreItemAsGift('${item.id}')" class="py-3.5 rounded-2xl font-black ${canBuy?'bg-pink-600 text-white active:scale-[.98]':'bg-slate-800 text-slate-500 cursor-not-allowed'} transition-transform"><i class="ph-bold ph-gift mr-1"></i> Dar para ${escapeHTML(getPartnerProfile().name)}</button></div>`}
                </div>`);
};
