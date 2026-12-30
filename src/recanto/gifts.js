// Recanto do Elo: as janelas de presente e de novidade. O aviso dos móveis que chegaram em Guardados, a escolha da primeira
// roupa e o aviso de que o fogão cozinha. O que cada pessoa ganha está em starter-kit.js.
import { RECANTO_FURNITURE } from '../../shared/recanto-house.js';
import { RECANTO_SKINS } from '../../shared/recanto-skins.js';
import { esc, foto } from './balcao.js';
import { firstOutfits, giveOutfit, kitToPlace, outfitWaiting } from './starter-kit.js';
import { cookNews } from './goals.js';

const BASE = `${import.meta.env?.BASE_URL || '/'}recanto/`, SKINS_URL = `${BASE}skins/`;

// ctx: root, uid, getSave, sfx, toMyHouse() (leva até Guardados), dressed(id) (a roupa escolhida já está no save), toStove() (a seta leva até o fogão)
export function createGifts(ctx) {
    const { root, getSave, sfx } = ctx;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="gift"></div>');
    const el = root.querySelector('[data-recanto="gift"]'), SEEN = `elo-recanto-moveis-v1:${ctx.uid || 'anon'}`, SEEN_STOVE = `elo-recanto-fogao-v1:${ctx.uid || 'anon'}`;
    const once = key => { try { if (localStorage.getItem(key) === '1') return false; localStorage.setItem(key, '1'); } catch (_) { /* sem acesso */ } return true; };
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
            const ids = kitToPlace(getSave()), first = once(SEEN);
            if (!ids.length || !first) return false;
            const one = ids.length === 1;
            show('moveis', `<h3>Você ganhou ${one ? 'um móvel' : `${ids.length} móveis`}! 🎁</h3>
                <p>${one ? 'Ele está' : 'Eles estão'} em <b>Guardados</b>, na sua casa. Escolha o lugar de cada um.</p>
                <div class="pecas">${ids.map(id => `<span>${foto('movel', id)}${esc(RECANTO_FURNITURE[id].name)}</span>`).join('')}</div>
                <div class="botoes"><button data-click="recantoGiftClose()">Depois</button><button class="sim" data-click="recantoGiftPlace()">Colocar agora</button></div>`);
            return true;
        },
        // O fogão agora cozinha: uma vez, para quem já passou do objetivo do pão. O aviso dos móveis vem antes, e este fica para a próxima vez.
        stove() {
            const at = cookNews(getSave());
            if (!at || open || !once(SEEN_STOVE)) return;
            show('fogao', `<span class="capa" style="background-image:url(${BASE}avisos/fogao.webp)"></span><div><h3>Seu fogão agora cozinha!</h3>
                <p>Junte o que você colhe e pesca. Um prato dá mais energia do que comer cru, e serve você e o seu amor.${at === 'stored' ? ' Seu fogão está em <b>Guardados</b>: coloque ele na casa primeiro.' : ''}</p>
                <div class="botoes"><button data-click="recantoGiftClose()">Depois</button><button class="sim" data-click="recantoGiftPlace()">${at === 'stored' ? 'Abrir Guardados' : 'Me leve até lá'}</button></div></div>`);
        },
        news() { if (!this.furniture()) this.stove(); },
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
        place() {
            if (open !== 'moveis' && open !== 'fogao') return;
            const there = open === 'fogao' && cookNews(getSave()) === 'placed';
            close();
            if (there) ctx.toStove(); else ctx.toMyHouse();
        },
        close,
        get open() { return open; }
    };
}
