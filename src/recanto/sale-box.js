// Recanto do Elo · janela da caixa de venda: escolher o que vender e quanto.
// - Tocar no item põe tudo na caixa (ou tira). O − e o + acertam a quantidade, e segurar vai mais rápido.
// - "Vender tudo" vende o estoque inteiro, sem precisar escolher.
// Na fazenda do par, a venda vai como comando para o aparelho do dono conferir (live-farm.js).

import { fishOfKey } from '../../shared/recanto-fishing.js';
import { fishDeals, muralFish, readMuralFish } from '../../shared/recanto-peixaria.js';
import { feiraBoost } from '../../shared/recanto-perks.js';
import { saleInfo, saleList, saleTotal, sellItems } from '../../shared/recanto-sale.js';
import { cleanVila, recantoFeiraDay, recantoFeiraDeals, recantoFeiraPrice, recantoMuralOrders, recantoMuralWeek } from '../../shared/recanto-vila.js';
import { balcao, botao, esconder, mostrar, nota, passo, price, receber, segurar } from './balcao.js';

// Motivo para guardar um item: o que falta no mural da vila, ou a feira pagando melhor hoje.
export const saleHints = (save, now) => {
    const week = recantoMuralWeek(now), day = recantoFeiraDay(now), deals = recantoFeiraDeals(day);
    const vila = cleanVila(save.vila), given = vila.w === week ? vila.p : [];
    const missing = new Map();
    recantoMuralOrders(week).forEach((order, i) => missing.set(order.key, (missing.get(order.key) || 0) + Math.max(0, order.goal - (given[i] || 0))));
    const paper = muralFish(week);
    missing.set(paper.key, Math.max(0, paper.goal - readMuralFish(save.inv, week).given));
    const fishes = fishDeals(day);
    return key => {
        if (missing.get(key) > 0) return { kind: 'mural', text: `Mural da vila pede ${missing.get(key)}` };
        const fish = fishOfKey(key), worth = saleInfo(key, save.inv)?.price * feiraBoost(save);
        if (fish ? fishes[fish.id] > 1 : deals[key.replace(/_gold$/, '')] > 1) return { kind: 'feira', text: `Feira paga 🪙 ${price(fish ? Math.round(worth * fishes[fish.id]) : recantoFeiraPrice(key, worth, day))} hoje` };
        return null;
    };
};

export function createSaleBox({ root, getSave, clockNow, escapeText, sfx, owner = '', submit = null, waiting = () => false, joined = () => true, onSold }) {
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="sale"></div>');
    const el = root.querySelector('[data-recanto="sale"]');
    const chosen = new Map(); // chave → quantidade; o último escolhido fica por último
    let isOpen = false, items = [];

    const picked = item => chosen.get(item.key) || 0;
    const choose = (item, n) => {
        const next = Math.max(0, Math.min(item.n, n)), before = picked(item);
        if (next === before) return false;
        if (!next) chosen.delete(item.key);
        else {
            if (!before) chosen.delete(item.key);
            chosen.set(item.key, next);
        }
        return true;
    };
    const footer = fresh => {
        const busy = waiting(), { inv } = getSave(), list = [...chosen].reverse().map(([key, n]) => ({ key, n, ...saleInfo(key, inv) }));
        const n = list.reduce((s, i) => s + i.n, 0), worth = of => of.reduce((s, i) => s + saleTotal(inv, i.key, i.n), 0), coins = worth(list), all = worth(items);
        const inside = busy ? 'Esperando a fazenda…' : list.map(i => `<span class="${fresh === i.key ? 'is-new' : ''}">${i.emoji}<sub>${i.n}</sub></span>`).join('') || 'A caixa está vazia.';
        return `<div class="dentro">${inside}</div>${botao(`Vender tudo por 🪙 ${price(all)}`, 'recantoSaleSell(true)', busy)}
            ${receber(n ? `Vender ${price(n)} por 🪙 ${price(coins)}` : 'Vender escolhidos', 'recantoSaleSell(false)', busy || !n)}`;
    };
    const render = () => {
        if (!isOpen) { esconder(el); return; }
        const save = getSave(), hint = saleHints(save, clockNow());
        items = saleList(save.inv);
        for (const [key, n] of [...chosen]) { // o estoque pode ter mudado (o par vendeu, comeu ou usou)
            const left = items.find(i => i.key === key)?.n || 0;
            if (!left) chosen.delete(key);
            else if (n > left) chosen.set(key, left);
        }
        const cards = items.map(item => {
            const n = picked(item), why = hint(item.key), name = escapeText(item.name);
            return `<article class="venda ${n ? 'is-on' : ''}" data-key="${item.key}">
                <button class="item" data-click="recantoSaleToggle('${item.key}')" aria-pressed="${!!n}"><span class="e">${item.emoji}</span><span><b>${name}</b><small>Tem ${price(item.n)}, 🪙 ${price(item.price)} ${item.fish && item.n > 1 ? 'em média' : 'cada'}</small>${why ? `<small class="is-${why.kind}">${why.text}</small>` : ''}</span></button>
                ${passo(item.key, n, { name, high: item.n, fn: 'recantoSaleStep' })}</article>`;
        }).join('');
        mostrar(el, balcao({
            place: 'caixa', kind: 'is-venda', title: 'Caixa de venda', sub: owner ? `Na fazenda de ${escapeText(owner)}` : 'Toque no que quer vender', coins: save.coins, close: 'recantoSaleClose()',
            body: items.length ? `<div class="vendas">${cards}</div>` : nota('Nada para vender. Colha algo na fazenda e volte aqui.'), foot: items.length ? footer() : ''
        }));
    };
    // Muda só o item tocado e o rodapé: redesenhar tudo a cada passo soltaria o botão que a pessoa está segurando.
    const paint = (item, entered) => {
        const n = picked(item), card = [...el.querySelectorAll('.venda')].find(c => c.dataset.key === item.key);
        if (!card) return;
        const [less, more] = card.querySelectorAll('.passo button'), was = document.activeElement;
        card.classList.toggle('is-on', n > 0);
        card.querySelector('.item').setAttribute('aria-pressed', String(n > 0));
        card.querySelector('output').textContent = n;
        less.disabled = !n; more.disabled = n >= item.n;
        if (was === less && less.disabled) more.focus({ preventScroll: true });
        if (was === more && more.disabled) less.focus({ preventScroll: true });
        el.querySelector('footer').innerHTML = footer(entered && n ? item.key : '');
    };
    const find = key => (isOpen ? items.find(i => i.key === key) : null);
    const toggle = key => {
        const item = find(key);
        if (!item) return;
        const before = picked(item);
        choose(item, before ? 0 : item.n);
        sfx('select'); paint(item, !before);
    };
    const step = (key, by) => {
        const item = find(key), before = item ? picked(item) : 0;
        if (!item || !choose(item, before + by)) return false;
        sfx('select'); paint(item, !before);
        return true;
    };

    const release = segurar(el, root, step);

    const open = () => { isOpen = true; chosen.clear(); render(); sfx('open'); };
    const close = () => { if (!isOpen) return; isOpen = false; release(); chosen.clear(); render(); sfx('close'); };
    const sell = all => {
        if (!isOpen || waiting()) return;
        const picks = all ? null : [...chosen];
        if (picks && !picks.length) return;
        if (submit) {
            if (!submit(all ? { kind: 'sell' } : { kind: 'sell-some', items: picks })) return;
            chosen.clear(); onSold(null); render();
            return;
        }
        const sold = sellItems(getSave(), picks);
        if (sold) { chosen.clear(); onSold(sold); }
        if (sold && !saleList(getSave().inv).length) close(); else render();
    };
    // A fazenda mudou por outro caminho (o par, ou a resposta do dono).
    const sync = () => { if (!isOpen) return; if (!joined() || (items.length && !saleList(getSave().inv).length)) { close(); return; } render(); };
    return { show: open, close, toggle, step, sell, sync, get open() { return isOpen; } };
}
