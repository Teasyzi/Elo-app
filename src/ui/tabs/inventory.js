// Aba Bolsa (vouchers): monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Renovada na Etapa 5 (design): "Para usar" e "Combinados", emoji do item e sugestões da Loja quando vazia.
// Devolve a string de HTML.

import { STORE_ITEMS, isStoreItemLive } from '../../../shared/elo-economy-v37.js';
import { getUserCoins } from '../../core/progress.js';
import { escapeHTML } from '../html.js';
import { storeItemEmoji } from '../../store/item-emoji.js';

const catalogById = new Map(STORE_ITEMS.map(i => [String(i.id), i]));
// O vale guarda só id/título; categoria, descrição e emoji vêm do catálogo (vale de duelo não tem).
const withCatalog = v => {
    const c = catalogById.get(String(v.itemId || ''));
    return { ...v, category: v.category || c?.category || '', desc: c?.desc || '', emoji: c?.emoji };
};

// Sugestões para a Bolsa vazia: o item mais caro que cabe no saldo de cada categoria (até 4); sem saldo, os mais baratos.
const suggestions = coins => {
    const live = STORE_ITEMS.filter(isStoreItemLive);
    const fit = live.filter(i => i.price <= coins).sort((a, b) => b.price - a.price);
    const seen = new Set();
    const varied = fit.filter(i => !seen.has(i.category) && seen.add(i.category));
    if (fit.length) return { fit: true, items: (varied.length >= 2 ? varied : fit).slice(0, 4) };
    return { fit: false, items: live.sort((a, b) => a.price - b.price).slice(0, 3) };
};

export function renderInventoryTab({ partnerData } = {}) {
    const inventory = coupleData.inventory || [];
    const uid = currentUser.uid;
    const partnerName = escapeHTML(String(partnerData?.name || 'seu amor').split(' ')[0]);
    const myItems = inventory.filter(i => i.owner === uid && i.status === 'available').map(withCatalog);
    const theyOwe = inventory.filter(i => i.beneficiaryUid === uid && i.status === 'pending').map(withCatalog);
    const iOwe = inventory.filter(i => i.debtorUid === uid && i.status === 'pending').map(withCatalog);
    const used = inventory.filter(i => (i.owner === uid || i.beneficiaryUid === uid) && i.status === 'used').length;
    const coins = getUserCoins(coupleData, uid);

    const ico = v => `<span class="elo-store-ico is-${escapeHTML(v.category || '')}" aria-hidden="true">${storeItemEmoji(v)}</span>`;
    const useCard = v => `
        <article class="elo-bag-card">
            ${ico(v)}
            <div class="min-w-0 flex-1"><h4>${escapeHTML(v.title)}</h4>${v.desc ? `<p>${escapeHTML(v.desc)}</p>` : ''}</div>
            <button data-click="useInventoryItem('${v.id}')" class="elo-bag-use">Usar</button>
        </article>`;
    const dealCard = (v, mine) => `
        <button data-click="switchTab('chat')" class="elo-bag-deal ${mine ? 'is-owe' : 'is-owed'}">
            ${ico(v)}
            <div class="min-w-0 flex-1"><small>${mine ? `Você faz para ${partnerName}` : `${partnerName} faz para você`}</small><h4>${escapeHTML(v.title)}</h4><p>Combinem e concluam pelo Chat</p></div>
            <i class="ph-bold ph-chat-circle-text"></i>
        </button>`;

    let empty = '';
    if (!myItems.length) {
        const sug = suggestions(coins);
        empty = `
        <div class="elo-bag-empty">
            <span class="text-4xl">🎒</span>
            <p class="font-black">Nenhum vale para usar</p>
            <p class="text-sm">${sug.fit ? `Com <b>${coins.toLocaleString('pt-BR')}</b> Coins, você já pode pegar:` : 'Junte Coins nas Missões. Os mais em conta da Loja:'}</p>
            <div class="elo-bag-sug">${sug.items.map(i => `
                <button data-click="openStoreItemDetails('${i.id}')" class="elo-bag-sug-item">${ico(i)}<span class="min-w-0 flex-1 text-left"><b>${escapeHTML(i.title)}</b><small><i class="ph-fill ph-coin"></i> ${i.price.toLocaleString('pt-BR')}</small></span><i class="ph-bold ph-caret-right"></i></button>`).join('')}
            </div>
            <button data-click="switchTab('store')" class="elo-bag-store">Ver a Loja toda</button>
        </div>`;
    }

    return `
            <div class="elo-bag space-y-5 pb-4">
                <div class="flex items-end justify-between gap-3">
                    <div><p class="elo-bag-kicker">Vales do casal</p><h2 class="font-black text-xl flex items-center gap-2"><i class="ph-fill ph-backpack text-pink-500"></i> Minha Bolsa</h2></div>
                    <div class="elo-bag-coins"><i class="ph-fill ph-coin"></i> ${coins.toLocaleString('pt-BR')}</div>
                </div>
                <div class="elo-bag-stats">
                    <span><b>${myItems.length}</b> para usar</span><span><b>${iOwe.length + theyOwe.length}</b> combinado${iOwe.length + theyOwe.length === 1 ? '' : 's'}</span><span><b>${used}</b> já usado${used === 1 ? '' : 's'}</span>
                </div>
                <section class="space-y-2">
                    <p class="elo-bag-title">🎟️ Para usar</p>
                    ${myItems.length ? `<p class="elo-bag-hint">Ao usar, o vale vira um combinado no Chat para ${partnerName} cumprir.</p>${myItems.map(useCard).join('')}` : empty}
                </section>
                ${(iOwe.length || theyOwe.length) ? `
                <section class="space-y-2">
                    <p class="elo-bag-title">🤝 Combinados</p>
                    ${iOwe.map(v => dealCard(v, true)).join('')}${theyOwe.map(v => dealCard(v, false)).join('')}
                </section>` : ''}
            </div>`;
}
