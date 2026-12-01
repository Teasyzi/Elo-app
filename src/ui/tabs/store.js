// Aba Loja: monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML.

import { STORE_ITEMS, STORE_LIVE_CATEGORIES, isStoreItemLive } from '../../../shared/elo-economy-v37.js';
import { S } from '../../core/state.js';
import { getUserCoins } from '../../core/progress.js';
import { STORE_CATEGORY_INFO, STORE_RECOMMENDED_ORDER } from '../../store/catalog.js';
import { escapeHTML } from '../html.js';

export function renderStoreTab() {
    let html = '';
    const cats = [
        {id:'todos', icon:'squares-four', name:'Tudo'}, {id:'presentes', icon:'heart', name:'Presentes'},
        {id:'tarefas', icon:'broom', name:'Tarefas'}, {id:'mimos', icon:'gift', name:'Mimos'},
        {id:'experiencias', icon:'ticket', name:'Rolês'}, {id:'controle', icon:'game-controller', name:'Escolhas'},
        {id:'lembrancas', icon:'camera', name:'Recordar'}, {id:'epicos', icon:'crown', name:'Épicos'}
    ];
    const q = String(storeSearchQuery || '').toLowerCase();
    if(storeCategoryFilter!=='todos' && !STORE_LIVE_CATEGORIES.has(storeCategoryFilter)) storeCategoryFilter='todos';
    const categoryStoreItems = STORE_ITEMS
        .filter(isStoreItemLive)
        .filter(item => storeCategoryFilter === 'todos' || item.category === storeCategoryFilter)
        .sort((a,b) => {
            if (S.storeSortMode === 'price_asc') return a.price-b.price;
            if (S.storeSortMode === 'price_desc') return b.price-a.price;
            if (S.storeSortMode === 'alpha') return a.title.localeCompare(b.title,'pt-BR');
            const categoryDiff=(STORE_RECOMMENDED_ORDER[a.category]??99)-(STORE_RECOMMENDED_ORDER[b.category]??99);
            if(categoryDiff)return categoryDiff;
            return a.price-b.price || Number(a.id)-Number(b.id);
        });
    const storePendingCount=(coupleData.inventory||[]).filter(i=>i.status==='pending'&&(i.beneficiaryUid===currentUser.uid||i.debtorUid===currentUser.uid)).length;
    const initialVisibleCount = categoryStoreItems.filter(item => {
        const categoryName = STORE_CATEGORY_INFO[item.category]?.name || item.category;
        return !q || `${item.title} ${item.desc} ${categoryName}`.toLowerCase().includes(q);
    }).length;

    html = `
                <div class="space-y-3 flex flex-col h-[calc(100dvh-172px)]">
                    <div class="shrink-0 space-y-3">
                        <div class="flex items-center justify-between gap-3 px-1">
                            <div><p class="text-[10px] uppercase tracking-widest font-black text-purple-400">Loja do Elo</p><h2 class="text-xl font-black text-white">Escolha seu próximo mimo</h2></div>
                            <div class="flex items-center gap-2"><div class="text-right"><p class="text-[9px] uppercase font-black text-slate-500">Seu saldo</p><p class="text-sm font-black text-yellow-400"><i class="ph-fill ph-coin"></i> ${getUserCoins(coupleData,currentUser.uid).toLocaleString('pt-BR')}</p></div><button data-click="switchTab('inventory')" class="relative w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-pink-400 grid place-items-center" aria-label="Abrir minha Bolsa"><i class="ph-fill ph-backpack text-lg"></i>${storePendingCount?`<span class="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-amber-500 text-slate-950 text-[8px] font-black grid place-items-center">${storePendingCount>9?'9+':storePendingCount}</span>`:''}</button></div>
                        </div>
                        <div class="elo-store-toolbar">
                            <div class="relative flex-1 min-w-0">
                                <i class="ph-bold ph-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"></i>
                                <input id="store-search-input" value="${escapeHTML(storeSearchQuery)}" data-input="setStoreSearch(this.value)" placeholder="Pesquisar por nome, efeito ou categoria..." class="w-full bg-slate-900 border border-slate-800 focus:border-purple-500/70 outline-none rounded-2xl py-3 pl-10 pr-10 text-sm text-white placeholder:text-slate-600">
                                <button id="store-search-clear" data-click="clearStoreSearch()" class="${storeSearchQuery ? '' : 'hidden '}absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-800 text-slate-400 grid place-items-center"><i class="ph-bold ph-x"></i></button>
                            </div>
                            <select class="elo-store-sort" data-change="setStoreSort(this.value)" aria-label="Ordenar itens da loja">
                                <option value="recommended" ${S.storeSortMode==='recommended'?'selected':''}>Recomendados</option>
                                <option value="price_asc" ${S.storeSortMode==='price_asc'?'selected':''}>Menor preço</option>
                                <option value="price_desc" ${S.storeSortMode==='price_desc'?'selected':''}>Maior preço</option>
                                <option value="alpha" ${S.storeSortMode==='alpha'?'selected':''}>A–Z</option>
                            </select>
                        </div>
                        <div id="store-category-rail" class="flex gap-2 overflow-x-auto pb-1 px-1 hide-scrollbar scroll-smooth">
                            ${cats.map(c => `
                                <button data-store-category="${c.id}" data-click="setStoreFilter('${c.id}')" class="shrink-0 px-3.5 py-2 rounded-full flex items-center gap-2 text-xs font-bold transition-all ${storeCategoryFilter === c.id ? 'is-active-store-category bg-purple-600 text-white shadow-lg shadow-purple-950/20' : 'bg-slate-900 text-slate-400 border border-slate-800'}">
                                    <i class="ph-fill ph-${c.icon}"></i> ${c.name}
                                </button>
                            `).join('')}
                        </div>
                        <div class="flex items-center justify-between px-1">
                            <p class="text-[10px] text-slate-500"><span id="store-result-count" class="font-black text-slate-300">${initialVisibleCount}</span> itens encontrados</p>
                            <p class="text-[9px] text-slate-600">Só aparecem itens com uso implementado</p>
                        </div>
                    </div>
                    <div class="elo-store-results flex-1 overflow-y-auto space-y-2.5 hide-scrollbar pb-5 pr-0.5">
                        ${categoryStoreItems.map(item => {
                            const categoryName = STORE_CATEGORY_INFO[item.category]?.name || item.category;
                            const searchText = `${item.title} ${item.desc} ${categoryName}`.toLowerCase();
                            const hiddenBySearch = q && !searchText.includes(q);
                            return `
                            <div data-store-card data-store-search="${escapeHTML(searchText)}" role="button" data-click="openStoreItemDetails('${item.id}')" class="${hiddenBySearch ? 'hidden ' : ''}elo-store-card bg-slate-900 rounded-2xl p-3.5 border border-slate-800 flex gap-3 items-center cursor-pointer active:scale-[.992] transition-transform">
                                <div class="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                                    <i class="ph-fill ph-${STORE_CATEGORY_INFO[item.category]?.icon || 'bag'} text-xl"></i>
                                </div>
                                <div class="flex-1 min-w-0">
                                    <div class="flex items-start gap-2"><h4 class="font-bold text-slate-100 text-sm leading-tight flex-1">${escapeHTML(item.title)}</h4><span class="text-[8px] uppercase font-black text-slate-500 bg-slate-950/70 rounded-full px-2 py-0.5">${STORE_CATEGORY_INFO[item.category]?.name || item.category}</span></div>
                                    <p class="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">${escapeHTML(item.desc)}</p>
                                    <div class="flex items-center justify-between mt-2"><span class="text-xs font-black text-yellow-400"><i class="ph-fill ph-coin"></i> ${item.price.toLocaleString('pt-BR')}</span><span class="text-[10px] font-black text-purple-400">Ver detalhes <i class="ph-bold ph-caret-right"></i></span></div>
                                </div>
                            </div>
                        `}).join('')}
                        <div id="store-empty-search" class="${initialVisibleCount ? 'hidden ' : ''}h-full min-h-52 grid place-items-center text-center px-6"><div><div class="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 grid place-items-center mx-auto text-slate-600"><i class="ph-bold ph-magnifying-glass text-2xl"></i></div><p class="font-black text-slate-300 mt-3">Nenhum item encontrado</p><p class="text-xs text-slate-600 mt-1">Tente outro nome ou selecione “Tudo”.</p><button data-click="clearStoreSearch()" class="text-xs font-black text-purple-400 mt-3">Limpar pesquisa</button></div></div>
                    </div>
                </div>`;
    return html;
}
