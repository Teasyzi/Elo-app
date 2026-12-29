// Recanto do Elo · Akai Ville: o balcão da feira (peixes e colheitas, com o preço do dia) e o mural de encomendas da semana.
// As regras estão em shared/recanto-vila.js e shared/recanto-peixaria.js; a barraca com os peixes no gelo, em fish-stall.js.

import { RECANTO_CROPS } from '../../shared/recanto.js';
import { productInfo } from '../../shared/recanto-animals.js';
import { RECANTO_CATCH, catchList, fishKey, fishOfKey, readCatch, takeCatch } from '../../shared/recanto-fishing.js';
import { claimMuralFish, feiraFishTotal, fishDeals, giveMuralFish, muralFish, readMuralFish } from '../../shared/recanto-peixaria.js';
import { feiraBoost } from '../../shared/recanto-perks.js';
import { VILA_NAME, recantoFeiraDay, recantoFeiraDeals, recantoFeiraPrice, recantoMuralOrders } from '../../shared/recanto-vila.js';
import { abas, balcao, barra, botao, foto, nota, passo, price, pronto, receber, segurar } from './balcao.js';

const TABS = [['peixes', 'Peixes', 'ph-fish'], ['colheitas', 'Colheitas', 'ph-carrot']];
const FISH_PAPER = 3; // o quarto papel do mural pede peixe
const infoOf = key => (key.startsWith('prod:') ? productInfo(key) : key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)] : null);

// O que a pessoa tem para vender: as ofertas do dia primeiro, depois o que vale mais. unit: quanto a caixa da fazenda paga.
export const feiraRows = (save, tab, day) => {
    const deals = tab === 'peixes' ? fishDeals(day) : recantoFeiraDeals(day);
    const list = tab === 'peixes' ? catchList(save.inv).map(({ id, name, n, sum }) => ({ key: fishKey(id), id, name, n, unit: sum / n, deal: deals[id] || 1 }))
        : Object.keys(save.inv).map(key => ({ key, info: infoOf(key), n: save.inv[key] })).filter(({ info, n }) => info?.sellPrice > 0 && n > 0)
            .map(({ key, info, n }) => ({ key, id: '', name: info.name, emoji: info.emoji, n, unit: info.sellPrice, deal: deals[key.replace(/_gold$/, '')] || 1 }));
    return list.sort((a, b) => b.deal - a.deal || b.unit - a.unit);
};

// ctx: o da vila · state(): campo vila limpo, com as encomendas da semana · el(): a janela da vila na tela
export function createFeira(ctx, { state, el, redraw = () => {} }) {
    const chosen = new Map(); // chave → quantos vender; sem escolha, tudo
    let tab = 'peixes';
    const today = () => recantoFeiraDay(ctx.clockNow());
    const stock = key => { const fish = fishOfKey(key); return fish ? readCatch(ctx.save.inv, fish.id).n : infoOf(key) ? ctx.invCount(ctx.save, key) : 0; };
    const picked = key => Math.max(1, Math.min(stock(key), chosen.get(key) ?? stock(key)));
    // Peixe vale pelo tamanho de cada um; colheita, o preço do dia vezes a quantidade.
    const total = (key, n) => {
        const fish = fishOfKey(key), boost = feiraBoost(ctx.save);
        return fish ? feiraFishTotal(ctx.save.inv, fish.id, n, today(), boost) : recantoFeiraPrice(key, infoOf(key).sellPrice * boost, today()) * n;
    };
    const earn = coins => { ctx.save.coins += coins; ctx.save.stats.earned += coins; ctx.updateCoins(); };
    const finish = () => { ctx.persist(); redraw(); };

    // ---------- Feira ----------
    const label = (key, n) => `Vender ${price(n)} por 🪙 ${price(total(key, n))}`;
    const board = day => {
        const fish = tab === 'peixes', percent = m => { const pct = Math.round(Math.abs(m - 1) * 100); return m > 1 ? `<b>+${pct}%</b>` : `<i>−${pct}%</i>`; };
        const list = Object.entries(fish ? fishDeals(day) : recantoFeiraDeals(day)).map(([key, m], i) => {
            const info = fish ? RECANTO_CATCH.find(one => one.id === key) : infoOf(key);
            return info ? `<span>${fish ? (i ? '' : 'Peixe do dia: ') : `${info.emoji} `}${info.name} ${percent(m)}</span>` : '';
        });
        return `<p class="lousa">${list.join('')}${fish ? '<span class="dica">Amanhã? Pergunte para a Nami.</span>' : ''}</p>`;
    };
    const page = () => {
        const day = today(), boost = feiraBoost(ctx.save);
        const rows = feiraRows(ctx.save, tab, day).map(({ key, id, name, emoji, n, unit, deal }) => {
            const tag = `<span class="placa ${deal > 1 ? 'is-alta' : deal < 1 ? 'is-baixa' : ''}">🪙 ${price(id ? Math.round(unit * deal * boost) : total(key, 1))}</span>`;
            return `<article class="caixote" data-key="${key}">${id ? `<div class="gelo">${foto('peixe', id).repeat(Math.min(3, n))}${tag}</div>` : `<span class="e">${emoji.repeat(Math.min(n, 4))}${tag}</span>`}
                <div class="ripas"><b>${ctx.escapeText(name)}</b><small>Tem ${price(n)}<br>Na caixa: 🪙 ${price(Math.round(unit))}</small>${passo(key, picked(key), { name: ctx.escapeText(name), low: 1, high: n, fn: 'recantoFeiraStep' })}${receber(label(key, picked(key)), `recantoFeiraSell('${key}')`)}</div></article>`;
        }).join('');
        return balcao({ place: 'feira', title: `Feira de ${ctx.escapeText(VILA_NAME)}`, sub: 'Venda aqui o que você colheu e pescou', coins: ctx.save.coins, close: 'recantoVilaClose()', tela: `feira-${tab}`, nav: abas(TABS, tab, 'recantoFeiraTab'),
            body: `${board(day)}${rows ? `<div class="caixotes is-contando">${rows}</div>` : nota(tab === 'peixes' ? 'Seu cesto está vazio. Pesque no lago e volte aqui.' : 'Nada para vender. Traga colheitas e produtos da fazenda!')}` });
    };
    // Muda só o caixote tocado: redesenhar tudo soltaria o botão que a pessoa está segurando.
    const paint = key => {
        const card = [...el()?.querySelectorAll('.caixote') || []].find(one => one.dataset.key === key);
        if (!card) return;
        const n = picked(key), [less, more] = card.querySelectorAll('.passo button'), was = document.activeElement;
        card.querySelector('output').textContent = price(n);
        less.disabled = n <= 1; more.disabled = n >= stock(key);
        if (was === less && less.disabled) more.focus({ preventScroll: true });
        if (was === more && more.disabled) less.focus({ preventScroll: true });
        card.querySelector('.balcao-receber').textContent = label(key, n);
    };
    const step = (key, by) => {
        if (!stock(key)) return false;
        const before = picked(key);
        chosen.set(key, Math.max(1, Math.min(stock(key), before + by)));
        if (picked(key) === before) return false;
        ctx.sfx('select'); paint(key);
        return true;
    };
    const sell = key => {
        if (!stock(key)) return;
        const n = picked(key), coins = total(key, n), fish = fishOfKey(key);
        if (fish) takeCatch(ctx.save.inv, fish.id, n); else ctx.invAdd(ctx.save, key, -n);
        chosen.delete(key);
        ctx.progressOrder('sell', '', n);
        ctx.sfx('sell'); ctx.toast(`+${price(coins)} 🪙 na feira`);
        earn(coins); finish();
    };
    if (el()) segurar(el(), ctx.root, step);

    // ---------- Mural ----------
    const papers = () => {
        const v = state(), o = muralFish(v.w), now = readMuralFish(ctx.save.inv, v.w);
        return [...recantoMuralOrders(v.w).map((order, i) => ({ ...order, have: ctx.invCount(ctx.save, order.key), given: v.p[i], paid: v.c[i] === 1 })), { ...o, have: readCatch(ctx.save.inv, o.id).n, ...now }];
    };
    const mural = () => {
        const rows = papers().map((o, i) => {
            const given = Math.min(o.given, o.goal), prize = `🪙 ${price(o.reward)}`;
            return `<article class="papel">${o.id ? foto('peixe', o.id) : `<span class="e">${o.emoji}</span>`}<b>${o.goal}× ${ctx.escapeText(o.name.toLowerCase())}</b>${barra(given, o.goal)}<small>${given} de ${o.goal} entregues</small>${o.paid ? `${pronto('Entregue')}<small>Você ganhou ${prize}</small>`
                : given >= o.goal ? receber(`Receber ${prize}`, `recantoMuralClaim(${i})`)
                    : `${botao(o.have > 0 ? `Entregar ${Math.min(o.have, o.goal - given)}` : 'Você não tem', `recantoMuralGive(${i})`, o.have <= 0)}<small>Prêmio: ${prize}</small>`}</article>`;
        }).join('');
        return balcao({ place: 'mural', title: 'Encomendas da semana', sub: 'Trocam na segunda. Dá para entregar aos poucos.', close: 'recantoVilaClose()', body: `<div class="papeis is-quatro">${rows}</div>` });
    };
    const give = i => {
        const v = state(), o = papers()[i];
        if (!o || o.paid) return;
        const n = Math.min(o.have, o.goal - o.given);
        if (n <= 0) return;
        if (i === FISH_PAPER) giveMuralFish(ctx.save.inv, v.w); else { ctx.invAdd(ctx.save, o.key, -n); v.p[i] += n; }
        ctx.sfx(o.given + n >= o.goal ? 'orderDone' : 'select');
        finish();
    };
    const claim = i => {
        const v = state(), o = papers()[i];
        if (!o || o.paid || o.given < o.goal) return;
        if (i === FISH_PAPER) claimMuralFish(ctx.save.inv, v.w); else v.c[i] = 1;
        ctx.sfx('claim'); ctx.toast(`Encomenda entregue! +${price(o.reward)} 🪙`);
        earn(o.reward); finish();
    };

    return {
        page, mural, total, picked, step, sell, give, claim,
        get tab() { return tab; },
        // Abre onde há o que vender.
        open() { chosen.clear(); tab = !catchList(ctx.save.inv).length && feiraRows(ctx.save, 'colheitas', today()).length ? 'colheitas' : 'peixes'; },
        show(id) { if (!TABS.some(([key]) => key === id)) return; tab = id; redraw(); },
        get ready() { return papers().filter(o => !o.paid && o.given >= o.goal).length; }
    };
}
