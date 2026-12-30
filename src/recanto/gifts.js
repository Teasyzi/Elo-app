// Recanto do Elo: as duas janelas de presente do começo. O aviso dos móveis que chegaram em Guardados e a escolha da
// primeira roupa. O que cada pessoa ganha está em starter-kit.js.
import { RECANTO_FURNITURE } from '../../shared/recanto-house.js';
import { RECANTO_SKINS } from '../../shared/recanto-skins.js';
import { esc, foto } from './balcao.js';
import { firstOutfits, giveOutfit, kitToPlace, outfitWaiting } from './starter-kit.js';

const SKINS_URL = `${import.meta.env?.BASE_URL || '/'}recanto/skins/`;

// ctx: root, uid, getSave, sfx, toMyHouse() (leva até Guardados), dressed(id) (a roupa escolhida já está no save)
export function createGifts(ctx) {
    const { root, getSave, sfx } = ctx;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="gift"></div>');
    const el = root.querySelector('[data-recanto="gift"]'), SEEN = `elo-recanto-moveis-v1:${ctx.uid || 'anon'}`;
    let open = '', after = null;
    const show = (what, html) => {
        open = what;
        el.innerHTML = `<section class="recanto-gift is-${what}" role="dialog" aria-modal="true" tabindex="-1">${html}</section>`;
        el.classList.remove('is-hidden');
        el.firstElementChild.focus({ preventScroll: true });
        sfx('claim');
    };
    const close = () => {
        if (!open) return;
        const next = after;
        open = ''; after = null;
        el.classList.add('is-hidden'); el.innerHTML = '';
        next?.();
    };
    return {
        // Uma vez por aparelho; depois o cartão do objetivo continua lembrando.
        furniture() {
            const ids = kitToPlace(getSave());
            let seen = false;
            try { seen = localStorage.getItem(SEEN) === '1'; localStorage.setItem(SEEN, '1'); } catch (_) { /* sem acesso */ }
            if (!ids.length || seen) return;
            const one = ids.length === 1;
            show('moveis', `<h3>Você ganhou ${one ? 'um móvel' : `${ids.length} móveis`}! 🎁</h3>
                <p>${one ? 'Ele está' : 'Eles estão'} em <b>Guardados</b>, na sua casa. Escolha o lugar de cada um.</p>
                <div class="pecas">${ids.map(id => `<span>${foto('movel', id)}${esc(RECANTO_FURNITURE[id].name)}</span>`).join('')}</div>
                <div class="botoes"><button data-click="recantoGiftClose()">Depois</button><button class="sim" data-click="recantoGiftPlace()">Colocar agora</button></div>`);
        },
        // then(): o que abre depois (o guarda-roupa), com ou sem escolha. Devolve se a janela abriu.
        outfit(then) {
            const farm = getSave();
            if (!outfitWaiting(farm)) return false;
            after = then;
            show('roupa', `<h3>Sua primeira roupa é presente</h3><p>Escolha uma. Ela fica no seu guarda-roupa para sempre.</p>
                <div class="roupas">${firstOutfits(farm.look.body === 'f' ? 'f' : 'm', farm.skins).map(id => `<button data-click="recantoGiftOutfit('${id}')"><img src="${SKINS_URL}${id}.webp" alt="">${esc(RECANTO_SKINS[id].name)}</button>`).join('')}</div>`);
            return true;
        },
        pick(id) { if (open === 'roupa' && giveOutfit(getSave(), id)) { ctx.dressed(id); close(); } },
        place() { if (open !== 'moveis') return; close(); ctx.toMyHouse(); },
        close,
        get open() { return open; }
    };
}
