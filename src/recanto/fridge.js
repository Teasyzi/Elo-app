// Recanto do Elo: a geladeira mostra a comida de quem joga, para escolher o que comer sem gastar o que vale mais.
import { RECANTO_CROPS } from '../../shared/recanto.js';
import { productInfo } from '../../shared/recanto-animals.js';
import { balcao, barra, botao, esc, esconder, mostrar, nota } from './balcao.js';

export const foodInfo = key => (key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)] : key.startsWith('prod:') ? productInfo(key) : null);
// Do mais barato ao mais caro.
export const foodList = inv => Object.keys(inv).map(key => ({ key, n: Math.floor(Number(inv[key]) || 0), ...foodInfo(key) }))
    .filter(food => food.n > 0 && food.energy > 0).map(({ key, n, name, emoji, energy, sellPrice }) => ({ key, n, name, emoji, energy, sellPrice })).sort((a, b) => a.sellPrice - b.sellPrice);

// ctx: root, getInv(), energy(): { now, max }, eat(key): devolve se comeu, sfx
export function createFridge(ctx) {
    const { root, sfx } = ctx;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="fridge"></div>');
    const el = root.querySelector('[data-recanto="fridge"]');
    let isOpen = false;
    const render = () => {
        if (!isOpen) { esconder(el); return; }
        const { now, max } = ctx.energy(), full = now >= max - 0.5, list = foodList(ctx.getInv());
        mostrar(el, balcao({
            place: 'casa', kind: 'is-geladeira', title: 'Geladeira', sub: full ? 'Sua energia está cheia' : 'Escolha o que comer', close: 'recantoFridgeClose()',
            body: `<div class="energia"><i class="ph-fill ph-lightning"></i>${barra(Math.round(now), max)}<span>${Math.round(now)} de ${max}</span></div>
                ${list.length ? `<div class="vendas">${list.map(food => `<article class="venda"><div class="item"><span class="e">${food.emoji}</span><span><b>${esc(food.name)}</b><small>Tem ${food.n}, +${food.energy} ⚡</small></span></div>${botao('Comer', `recantoFridgeEat('${food.key}')`, full)}</article>`).join('')}</div>`
                    : nota('Nada para comer ainda. O que você colhe na fazenda aparece aqui.')}`
        }));
    };
    return {
        show() { isOpen = true; render(); sfx('open'); },
        close() { if (!isOpen) return; isOpen = false; render(); sfx('close'); },
        eat(key) { if (isOpen && ctx.eat(key)) render(); },
        render,
        get open() { return isOpen; }
    };
}
