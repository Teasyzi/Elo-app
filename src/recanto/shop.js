// Recanto do Elo · loja da fazenda, por abas: sementes, fertilizantes, equipamentos, animais e melhorias.
// Esta tela só mostra e compra. O efeito de cada coisa fica em shared/recanto-perks.js, no game.js (plantação) e em
// equipment.js (aspersor, estufa e pomar).

import { RECANTO_CROPS, recantoSeasonIndex, recantoSeasonName, recantoSeedsForSeason } from '../../shared/recanto.js';
import { RECANTO_ADUBO, RECANTO_BUILDINGS } from '../../shared/recanto-farm.js';
import { RECANTO_ANIMALS, RECANTO_ANIMAL_IDS, RECANTO_FEED, productInfo } from '../../shared/recanto-animals.js';
import {
    PERK_MAX, RECANTO_GREENHOUSE, RECANTO_LUCKY, RECANTO_PERKS, RECANTO_PERK_IDS, RECANTO_SPRINKLER, RECANTO_SURPRISE, RECANTO_TREE, RECANTO_TREES, RECANTO_TREE_IDS,
    greenhouseSeedsLeft, hasGreenhouse, otherSeasonSeeds, perkLevel, perkNextPrice, surpriseSeed, treeOf
} from '../../shared/recanto-perks.js';

const TABS = [
    ['seeds', 'Sementes', 'ph-plant'],
    ['soil', 'Fertilizantes', 'ph-flask'],
    ['gear', 'Equipamentos', 'ph-drop-half-bottom'],
    ['animals', 'Animais', 'ph-bird'],
    ['perks', 'Melhorias', 'ph-trend-up']
];
const ITEMS = { adubo: RECANTO_ADUBO, lucky: RECANTO_LUCKY, sprinkler: RECANTO_SPRINKLER, feed: RECANTO_FEED };
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const price = n => Number(n).toLocaleString('pt-BR');
const hours = ms => { const h = ms / 3600000; return h < 1 ? `${Math.round(h * 60)} min` : `${price(h)} h`; };

// ctx: { el, getSave, persist, sfx, toast, clockNow, today, invAdd, invCount, onCoins, onGear, onPerk, onAnimal, wanted }
// wanted(): { id, n } quando o objetivo de agora pede sementes. Elas aparecem marcadas, na quantidade certa.
export function createShop(ctx) {
    const { el, getSave, sfx, toast, invAdd, invCount } = ctx;
    let isOpen = false, tab = 'seeds';

    // ---------- Compra ----------
    const pay = cost => {
        const s = getSave();
        if (s.coins < cost) { sfx('error'); toast(`Faltam 🪙 ${price(cost - s.coins)}`); return false; }
        s.coins -= cost;
        return true;
    };
    const done = text => { sfx('buy'); ctx.onCoins(); ctx.persist(); render(); toast(text); };
    const count = n => Math.max(1, Math.min(10, Math.floor(Number(n)) || 1));
    const addSeed = (id, n) => { const s = getSave(); invAdd(s, `seed:${id}`, n); s.sel = `seed:${id}`; };

    const buySeed = (id, n) => {
        const crop = RECANTO_CROPS[id], s = getSave(), q = count(n);
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'seed', target: id, amount: q }); return; }
        if (!crop) return;
        const inSeason = crop.seasons.includes(recantoSeasonIndex(ctx.clockNow())), day = ctx.today();
        if (!inSeason && greenhouseSeedsLeft(s, day) < q) { sfx('error'); toast('A estufa já vendeu as sementes de hoje'); return; }
        if (!pay(crop.seedPrice * q)) return;
        if (!inSeason) { s.gear.gn = (s.gear.gd === day ? s.gear.gn || 0 : 0) + q; s.gear.gd = day; }
        const fits = ctx.wanted?.()?.n <= q;
        addSeed(id, q);
        if (fits) isOpen = false; // comprou o que faltava: volta para a fazenda e planta
        done(`+${q} ${crop.emoji} semente${q > 1 ? 's' : ''}`);
    };
    const buySurprise = () => {
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'surprise' }); return; }
        if (!pay(RECANTO_SURPRISE.price)) return;
        const crop = RECANTO_CROPS[surpriseSeed(recantoSeasonIndex(ctx.clockNow()))];
        addSeed(crop.id, 1);
        done(`${RECANTO_SURPRISE.emoji} Saiu uma semente de ${crop.name.toLowerCase()} ${crop.emoji}`);
    };
    const buyItem = (id, n) => {
        const item = ITEMS[id], q = count(n);
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'item', target: id, amount: q }); return; }
        if (!item || !pay(item.price * q)) return;
        const s = getSave();
        invAdd(s, item.key, q);
        if (id === 'sprinkler') s.sel = item.key; // já sai da loja com ele na mão
        done(id === 'sprinkler' ? `${item.emoji} Escolha um quadrado da plantação para o aspersor` : `+${q} ${item.emoji} ${item.name}`);
    };
    const buyGreenhouse = () => {
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'greenhouse' }); return; }
        const s = getSave();
        if (hasGreenhouse(s) || !pay(RECANTO_GREENHOUSE.price)) return;
        s.gear = { ...(s.gear || {}), gh: 1 };
        ctx.onGear('greenhouse');
        done('🏡 Estufa montada, a leste da plantação');
    };
    const buyTree = id => {
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'tree', target: id }); return; }
        const s = getSave(), tree = RECANTO_TREES[id];
        if (!tree || treeOf(s, id) || !pay(RECANTO_TREE.price)) return;
        s.gear = { ...(s.gear || {}), tr: { ...(s.gear?.tr || {}), [id]: { t: Date.now(), h: 0 } } };
        ctx.onGear(id);
        done(`${tree.emoji} ${tree.name} plantada no pomar, ao sul da loja`);
    };
    const buyPerk = id => {
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'perk', target: id }); return; }
        const s = getSave(), perk = RECANTO_PERKS[id], cost = perk ? perkNextPrice(s, id) : null;
        if (cost === null || !pay(cost)) return;
        const level = perkLevel(s, id) + 1;
        s.perks = { ...(s.perks || {}), [id]: level };
        ctx.onPerk(id);
        done(`${perk.name}: ${perk.effect(level * perk.per)}`);
    };

    // ---------- Tela ----------
    const buyBtn = (cost, click, label = '') => `<button class="recanto-store-buy" ${getSave().coins >= cost ? '' : 'disabled'} data-click="${click}">${label ? `<span>${label}</span>` : ''}🪙 ${price(cost)}</button>`;
    const got = text => `<span class="recanto-store-got"><i class="ph-bold ph-check"></i> ${text}</span>`;
    const item = ({ emoji, icon = '', name, text, owned = '', extra = '', action, kind = '' }) => `
        <article class="recanto-store-item ${kind}">
            <span class="recanto-store-pic">${icon ? `<i class="ph-fill ${icon}"></i>` : emoji}</span>
            <div class="recanto-store-info"><b>${esc(name)}</b><p>${text}</p>${extra}${owned ? `<small>${esc(owned)}</small>` : ''}</div>
            <div class="recanto-store-actions">${action}</div>
        </article>`;
    const title = (text, note = '') => `<h3><b>${esc(text)}</b>${note ? `<span>${esc(note)}</span>` : ''}</h3>`;
    const grid = (html, kind = '') => `<div class="recanto-store-grid ${kind}">${html}</div>`;
    const have = key => { const n = invCount(getSave(), key); return n ? `Você tem ${n}` : ''; };

    const seedCard = (id, many = true) => {
        const c = RECANTO_CROPS[id], want = ctx.wanted?.(), n = want?.id === id ? want.n : 5;
        return item({
            kind: want?.id === id ? 'is-wanted' : '',
            emoji: c.emoji, name: c.name, owned: have(`seed:${id}`),
            text: `Cresce em ${hours(c.growMs)}<br>Vende por 🪙 ${c.sellPrice}`,
            action: buyBtn(c.seedPrice, `recantoBuy('${id}', 1)`) + (many ? buyBtn(c.seedPrice * n, `recantoBuy('${id}', ${n})`, `${n} por`) : '')
        });
    };
    const pages = {
        seeds() {
            const s = getSave(), season = recantoSeasonIndex(ctx.clockNow()), left = greenhouseSeedsLeft(s, ctx.today());
            const surprise = item({ emoji: RECANTO_SURPRISE.emoji, name: RECANTO_SURPRISE.name, text: 'Uma semente de outra estação, sorteada', action: buyBtn(RECANTO_SURPRISE.price, 'recantoBuySurprise()') });
            return title(recantoSeasonName(ctx.clockNow()), 'As sementes mudam toda segunda')
                + grid(recantoSeedsForSeason(season).map(id => seedCard(id)).join('') + surprise, 'is-small')
                + (hasGreenhouse(s) ? title('Para a estufa', left ? `${left} sementes hoje` : 'Mais sementes amanhã') + grid(left ? otherSeasonSeeds(season).map(id => seedCard(id, left >= 5)).join('') : '', 'is-small') : '');
        },
        soil() {
            return title('Fertilizantes', 'Um por pé, depois de regar') + grid([
                item({ emoji: RECANTO_ADUBO.emoji, name: RECANTO_ADUBO.name, text: 'O pé cresce 2 vezes mais rápido.', owned: have(RECANTO_ADUBO.key), action: buyBtn(RECANTO_ADUBO.price, "recantoBuyItem('adubo', 1)") + buyBtn(RECANTO_ADUBO.price * 5, "recantoBuyItem('adubo', 5)", '5 por') }),
                item({ emoji: RECANTO_LUCKY.emoji, name: RECANTO_LUCKY.name, text: `${RECANTO_LUCKY.chance * 100}% de chance de o pé render em dobro. Compensa nas colheitas caras.`, owned: have(RECANTO_LUCKY.key), action: buyBtn(RECANTO_LUCKY.price, "recantoBuyItem('lucky', 1)") + buyBtn(RECANTO_LUCKY.price * 5, "recantoBuyItem('lucky', 5)", '5 por') })
            ].join(''));
        },
        gear() {
            const s = getSave(), placed = Object.values(s.tiles).filter(t => t.s).length, kept = invCount(s, RECANTO_SPRINKLER.key);
            const owned = [placed && `${placed} na plantação`, kept && `${kept} para colocar`].filter(Boolean).join(' e ');
            return title('Plantação') + grid([
                item({ emoji: RECANTO_SPRINKLER.emoji, name: RECANTO_SPRINKLER.name, owned, text: `Ocupa um quadrado e rega sozinho os 8 em volta, até ${RECANTO_SPRINKLER.perDay} regas por dia.`, action: buyBtn(RECANTO_SPRINKLER.price, "recantoBuyItem('sprinkler', 1)") }),
                item({ emoji: RECANTO_GREENHOUSE.emoji, name: RECANTO_GREENHOUSE.name, text: `Mais 6 quadrados, e a loja passa a vender ${RECANTO_GREENHOUSE.seedsPerDay} sementes de outras estações por dia.`, action: hasGreenhouse(s) ? got('É sua') : buyBtn(RECANTO_GREENHOUSE.price, 'recantoBuyGreenhouse()') })
            ].join('')) + title('Pomar', 'Ao sul da loja')
                + grid(RECANTO_TREE_IDS.map(id => item({
                    emoji: RECANTO_TREES[id].emoji, name: RECANTO_TREES[id].name, text: `Dá ${RECANTO_TREE.fruits} frutas a cada ${hours(RECANTO_TREE.fruitMs)}, para sempre.`,
                    action: treeOf(s, id) ? got('Plantada') : buyBtn(RECANTO_TREE.price, `recantoBuyTree('${id}')`)
                })).join(''));
        },
        animals() {
            const s = getSave();
            return title('Ração') + grid(item({ emoji: RECANTO_FEED.emoji, name: RECANTO_FEED.name, text: 'Cada animal come e depois produz.', owned: have(RECANTO_FEED.key), action: buyBtn(RECANTO_FEED.price, "recantoBuyItem('feed', 1)") + buyBtn(RECANTO_FEED.price * 10, "recantoBuyItem('feed', 10)", '10 por') }))
                + title('Animais') + grid(RECANTO_ANIMAL_IDS.map(id => {
                    const d = RECANTO_ANIMALS[id], prod = productInfo(d.product), n = (s.animals || []).filter(a => a.s === id).length;
                    const hasHome = (s.builds || []).includes(d.home);
                    return item({
                        emoji: d.emoji, name: d.name, owned: hasHome ? `Você tem ${n} de ${d.max}` : '',
                        text: `${prod.name} a cada ${hours(d.prodMs)}, vende por 🪙 ${prod.sellPrice}.`,
                        action: !hasHome ? `<span class="recanto-store-need">Precisa do ${esc(RECANTO_BUILDINGS[d.home].name.toLowerCase())}</span>` : n >= d.max ? got('Completo') : buyBtn(d.price, `recantoShopAnimal('${id}')`)
                    });
                }).join(''));
        },
        perks() {
            const s = getSave();
            return title('Melhorias', 'Compre uma vez, vale para sempre') + grid(RECANTO_PERK_IDS.map(id => {
                const perk = RECANTO_PERKS[id], lv = perkLevel(s, id), cost = perkNextPrice(s, id), now = perk.effect(lv * perk.per);
                const pips = `<span class="recanto-store-pips" role="img" aria-label="Nível ${lv} de ${PERK_MAX}">${Array.from({ length: PERK_MAX }, (_, i) => `<i class="${i < lv ? 'is-on' : ''}"></i>`).join('')}</span>`;
                const next = cost === null ? `<strong>${now}</strong>` : `${lv ? `${now} <i class="ph-bold ph-caret-right"></i> ` : ''}<strong>${perk.effect((lv + 1) * perk.per)}</strong>`;
                return item({ icon: perk.icon, name: perk.name, text: perk.text, extra: `<div class="recanto-store-level">${pips}<span>${next}</span></div>`, action: cost === null ? got('No máximo') : buyBtn(cost, `recantoBuyPerk('${id}')`) });
            }).join(''));
        }
    };
    const render = () => {
        if (!isOpen) { el.classList.add('is-hidden'); return; }
        const page = el.querySelector('.recanto-store-page');
        const scroll = page?.dataset.tab === tab ? page.scrollTop : 0;
        const focused = el.contains(document.activeElement) ? document.activeElement.dataset.click : '';
        el.innerHTML = `
            <div class="recanto-store" role="dialog" aria-label="Loja da fazenda">
                <div class="recanto-store-awning" aria-hidden="true"></div>
                <header><h2>Loja da fazenda</h2><span class="recanto-store-coins">🪙 ${price(getSave().coins)}</span>
                    <button class="recanto-btn is-small" data-click="recantoCloseShop()" aria-label="Fechar a loja"><i class="ph-bold ph-x"></i></button></header>
                <nav>${TABS.map(([id, label, icon]) => `<button class="${id === tab ? 'is-active' : ''}" ${id === tab ? 'aria-current="page"' : ''} data-click="recantoShopTab('${id}')"><i class="ph-fill ${icon}"></i><span>${label}</span></button>`).join('')}</nav>
                <div class="recanto-store-page" data-tab="${tab}">${pages[tab]()}</div>
            </div>`;
        el.classList.remove('is-hidden');
        el.querySelector('.recanto-store-page').scrollTop = scroll;
        if (focused) [...el.querySelectorAll('button')].find(b => b.dataset.click === focused)?.focus({ preventScroll: true });
    };

    return {
        open(id) { if (pages[id]) tab = id; isOpen = true; render(); sfx('open'); },
        close() { if (!isOpen) return; isOpen = false; render(); sfx('close'); },
        setTab(id) { if (!pages[id] || id === tab) return; tab = id; render(); sfx('select'); },
        // O animal precisa de nome: a loja fecha e a janela dele continua a compra.
        animal(id) { isOpen = false; render(); ctx.onAnimal(id); },
        buySeed, buySurprise, buyItem, buyGreenhouse, buyTree, buyPerk, render,
        get isOpen() { return isOpen; }
    };
}
