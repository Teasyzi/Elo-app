// Recanto do Elo: a geladeira mostra a comida de quem joga, para escolher o que comer sem gastar o que vale mais.
import { RECANTO_CROPS } from '../../shared/recanto.js';
import { productInfo } from '../../shared/recanto-animals.js';
import { dishList, dishOf } from '../../shared/recanto-cozinha.js';
import { balcao, barra, botao, esc, esconder, mostrar, nota } from './balcao.js';

export const foodInfo = key => (key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)] : key.startsWith('prod:') ? productInfo(key) : dishOf(key));
// Os pratos do fogão primeiro (o que mais enche no alto); depois a comida crua, da mais barata à mais cara.
export const foodList = inv => [
    ...dishList(inv).map(food => ({ ...food, dish: true })),
    ...Object.keys(inv).filter(key => !dishOf(key)).map(key => ({ key, n: Math.floor(Number(inv[key]) || 0), ...foodInfo(key) }))
        .filter(food => food.n > 0 && food.energy > 0).map(({ key, n, name, emoji, energy, sellPrice }) => ({ key, n, name, emoji, energy, sellPrice })).sort((a, b) => a.sellPrice - b.sellPrice)
];

// mate: o nome de quem pode comer junto agora, ou ''. O prato enche os dois.
export const foodLine = (food, mate) => `Tem ${food.n}, +${food.energy} ⚡${food.dish && mate ? ' para cada um' : ''}${food.own ? ', na sua mochila' : ''}`;

// ctx: root, getInv(), ownDishes(): na visita, os pratos da mochila de quem visita (null em casa), energy(): { now, max }, sfx,
// mate(): o nome do par que pode comer junto agora, ou '', eat(key, own): devolve se comeu, invite(key, own)
export function createFridge(ctx) {
    const { root, sfx } = ctx;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="fridge"></div>');
    const el = root.querySelector('[data-recanto="fridge"]');
    let isOpen = false;
    const render = () => {
        if (!isOpen) { esconder(el); return; }
        const { now, max } = ctx.energy(), full = now >= max - 0.5, mate = ctx.mate(), list = [...dishList(ctx.ownDishes()).map(food => ({ ...food, dish: true, own: true })), ...foodList(ctx.getInv())];
        mostrar(el, balcao({
            place: 'casa', kind: 'is-geladeira', title: 'Geladeira', sub: full ? 'Sua energia está cheia' : 'Escolha o que comer', close: 'recantoFridgeClose()',
            body: `<div class="energia"><i class="ph-fill ph-lightning"></i>${barra(Math.round(now), max)}<span>${Math.round(now)} de ${max}</span></div>
                ${list.length ? `<div class="vendas">${list.map(food => `<article class="venda ${food.dish ? 'is-prato' : ''}"><div class="item"><span class="e">${food.emoji}</span><span><b>${esc(food.name)}</b><small>${foodLine(food, mate)}</small></span></div>${food.dish && mate
                    ? `<div class="botoes">${botao('Comer', `recantoFridgeEat('${food.key}', ${!!food.own})`, full)}${botao(`Comer com ${esc(mate)}`, `recantoFridgeInvite('${food.key}', ${!!food.own})`, false, 'is-dois')}</div>` : botao('Comer', `recantoFridgeEat('${food.key}', ${!!food.own})`, full)}</article>`).join('')}</div>`
                    : nota('Nada para comer ainda. O que você colhe na fazenda e cozinha no fogão aparece aqui.')}`
        }));
    };
    return {
        show() { isOpen = true; render(); sfx('open'); },
        close() { if (!isOpen) return; isOpen = false; render(); sfx('close'); },
        eat(key, own) { if (isOpen && ctx.eat(key, own)) render(); },
        invite(key, own) { if (!isOpen) return; isOpen = false; render(); ctx.invite(key, own); },
        render,
        get open() { return isOpen; }
    };
}
