// Recanto do Elo: "Como ganhar moedas", aberto pelo número de moedas no alto da tela. Só informa e aponta o caminho:
// comprar e vender continuam nos lugares de sempre. As contas estão em earnings.js.
import { balcao, esconder, mostrar, price } from './balcao.js';
import { waysToEarn } from './earnings.js';
import { moneyGoal } from './goals.js';

// ctx: root, getSave, world(): { season, night, orders }, sfx, go(lugar, { e, title, text })
export function createEarnPanel(ctx) {
    const { root, getSave, sfx } = ctx;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="earn"></div>');
    const el = root.querySelector('[data-recanto="earn"]');
    let isOpen = false, ways = [];
    const render = () => {
        if (!isOpen) { esconder(el); return; }
        const farm = getSave(), next = moneyGoal(farm);
        ways = waysToEarn(farm, ctx.world());
        const goal = next ? `<div class="jeito largo"><span class="e">🎯</span><b>Seu objetivo: ${next.name}</b><span class="barra"><i style="width:${Math.round(Math.min(1, next.have / next.cost) * 100)}%"></i></span><em>${price(Math.min(next.have, next.cost))} de ${price(next.cost)}</em></div>` : '';
        mostrar(el, balcao({
            place: 'mural', kind: 'is-jeitos', title: 'Como ganhar moedas', coins: farm.coins, close: 'recantoEarnClose()',
            body: `<div class="jeitos">${goal}${ways.map((w, i) => `<div class="jeito"><span class="e">${w.e}</span><b>${w.title}</b><small>${w.text}</small>${w.at ? `<button data-click="recantoEarnGo(${i})">Me leve</button>` : w.note ? `<em>${w.note}</em>` : ''}</div>`).join('')}</div>`
        }));
    };
    return {
        show() { isOpen = true; render(); sfx('open'); },
        close(quiet) { if (!isOpen) return; isOpen = false; render(); if (!quiet) sfx('close'); },
        go(i) { const way = ways[i]; if (!isOpen || !way?.at) return; this.close(true); ctx.go(way.at, way); },
        render,
        get open() { return isOpen; }
    };
}
