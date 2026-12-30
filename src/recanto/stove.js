// Recanto do Elo: cozinhar no fogão. O caderno de receitas, a panela e o prato pronto na tela.
// As receitas e as contas estão em shared/recanto-cozinha.js; o tempo da panela, em cook-pan.js; o 3D, em stove-scene.js.
import { RECANTO_RECIPES, canCook, dishKey, dishOf, recipeMade, recipesDone } from '../../shared/recanto-cozinha.js';
import { esc, price } from './balcao.js';
import { BOOK_PAGES, recipePage, recipeSeason } from './cook-book.js';
import { PAN_ZONES, newPan, panAt, panHeat, stepPan, tapPan } from './cook-pan.js';

const STEPS = [['Vire quando chegar na primeira marca', 'Vire', 'Virar', 'ph-bold ph-arrows-clockwise'], ['Agora espere e tire do fogo na segunda', 'Tire do fogo', 'Tirar do fogo', 'ph-fill ph-fire']];
const SHOUT = { hit: 'No ponto!', early: 'Cedo demais', late: 'Passou um pouco' };
const LOOK_S = 1; // quanto a pessoa vê a panela pronta antes do prato (s)
const TOTAL = RECANTO_RECIPES.length;

// ctx: root, sfx, getInv(), season(): 0 a 3, full(): energia cheia, mate(): nome do par que pode comer junto agora, ou ''.
// lead(lugar, { e, title, text }): a seta leva até o que falta; null na visita. pan: { begin(id), heat, hit(), miss(), end() }, o que acontece no 3D.
// cook(id, n, caprichado): gasta e guarda; false se não deu. show(prato): a pessoa segura o prato; null guarda. eat(chave), invite(chave).
export function createStove(ctx) {
    const { root, sfx, pan: stage } = ctx;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="stoveBook"></div><div class="recanto-cozinha is-hidden" data-recanto="stove"></div>');
    const book = root.querySelector('[data-recanto="stoveBook"]'), over = root.querySelector('[data-recanto="stove"]');
    let state = '', id = RECANTO_RECIPES[0].id, n = 1, pan = null, rest = 0, result = null, shoutTimer = 0;
    const page = () => recipePage(ctx.getInv(), id, n, ctx.season());

    // ---------- Caderno ----------
    const card = (recipe, inv) => {
        const made = recipeMade(inv, recipe.id), season = recipeSeason(recipe);
        return `<button class="prato ${canCook(inv, recipe.id) ? 'da' : 'falta'}" data-click="recantoStove('pick', '${recipe.id}')" aria-pressed="${recipe.id === id}"><span class="e">${recipe.emoji}</span>${esc(recipe.name)}${season ? `<small>${season}</small>` : ''}${made ? `<span class="feito"><i class="${made === 2 ? 'ph-fill ph-star' : 'ph-bold ph-check'}" role="img" aria-label="${made === 2 ? 'Já feita caprichada' : 'Já feita'}"></i></span>` : ''}</button>`;
    };
    const sheet = () => {
        const { recipe, dish, need, max, n: many, go, note } = page();
        return `<section class="ficha-prato"><div class="cabeca"><span class="e">${recipe.emoji}</span><b>${esc(recipe.name)}</b><small>+${dish.energy} ⚡, vale ${price(dish.sellPrice)} 🪙</small></div>
            <ul class="precisa">${need.map(i => `<li class="${i.ok ? '' : 'nao'}"><span class="e">${i.emoji}</span><span>${i.n}× ${esc(i.name.toLowerCase())}</span><em>tem ${i.have}</em>${i.ok ? '' : `<small>${i.from}</small>`}</li>`).join('')}</ul>
            <p class="obs">${note}</p>
            <div class="fazer">${max ? `<div class="passo"><button data-click="recantoStove('more', -1)" ${many <= 1 ? 'disabled' : ''} aria-label="Menos">−</button><output>${many}</output><button data-click="recantoStove('more', 1)" ${many >= max ? 'disabled' : ''} aria-label="Mais">+</button></div>
                <button class="principal" data-click="recantoStove('start')"><i class="ph-fill ph-cooking-pot"></i>Cozinhar</button>`
        : go && ctx.lead ? `<button class="principal leve" data-click="recantoStove('lead')">Me leve ${go.label}</button>` : ''}</div></section>`;
    };
    const drawBook = () => {
        const inv = ctx.getInv(), old = book.querySelector('.caderno'), focus = old?.contains(document.activeElement) ? document.activeElement.dataset.click : '', top = book.querySelector('.lista')?.scrollTop || 0;
        book.innerHTML = `<section class="caderno" role="dialog" aria-modal="true" aria-label="Caderno de receitas" tabindex="-1"><header><h3>Caderno de receitas</h3><span class="selos">${recipesDone(inv)} de ${TOTAL} feitas</span><button class="x" data-click="recantoStove('close')" aria-label="Fechar"><i class="ph-bold ph-x"></i></button></header>
            <div class="lista">${BOOK_PAGES.map(([key, title]) => `<h4>${title}</h4>${RECANTO_RECIPES.filter(r => r.page === key).map(r => card(r, inv)).join('')}`).join('')}</div>${sheet()}</section>`;
        book.classList.remove('is-hidden');
        book.querySelector('.lista').scrollTop = top;
        ([...book.querySelectorAll('[data-click]')].find(b => b.dataset.click === focus && !b.disabled) || book.firstElementChild).focus({ preventScroll: true });
    };
    const hideBook = () => { book.classList.add('is-hidden'); book.innerHTML = ''; };
    const hideOver = () => { clearTimeout(shoutTimer); over.classList.add('is-hidden'); over.innerHTML = ''; root.classList.remove('is-cooking'); };

    // ---------- Panela ----------
    const drawPan = () => {
        over.innerHTML = `<section class="fogo"><p role="status">${STEPS[0][0]}</p><div class="trilho">${PAN_ZONES.map(([a, b], i) => `<span class="zona" data-zona="${i}" style="left:${a}%;width:${b - a}%"><i class="ph-fill ph-star"></i></span>`).join('')}<span class="agulha"></span></div>
            <div class="legenda">${PAN_ZONES.map(([a, b], i) => `<span style="left:${(a + b) / 2}%">${STEPS[i][1]}</span>`).join('')}</div></section>
            <button class="pular" data-click="recantoStove('skip')">Pular</button><button class="virar" data-panela aria-label="${STEPS[0][2]}"><i class="${STEPS[0][3]}"></i></button>`;
        over.classList.remove('is-hidden'); root.classList.add('is-cooking');
        over.querySelector('[data-panela]').focus({ preventScroll: true });
    };
    const shout = (text, good) => {
        over.querySelector('.grito')?.remove();
        over.insertAdjacentHTML('beforeend', `<span class="grito ${good ? '' : 'fraco'}">${text}</span>`);
        clearTimeout(shoutTimer); shoutTimer = setTimeout(() => over.querySelector('.grito')?.remove(), 1100);
    };
    // Um toque valeu, ou a agulha passou da marca.
    const react = what => {
        if (!what) return;
        const good = what === 'hit';
        over.querySelector(`[data-zona="${pan.step - 1}"]`)?.classList.add(good ? 'sim' : 'nao');
        shout(SHOUT[what], good);
        if (good) stage.hit(); else stage.miss();
        const status = over.querySelector('.fogo p'), button = over.querySelector('[data-panela]');
        if (pan.done) { status.textContent = pan.good ? 'Caprichado!' : 'Pronto, ficou bom!'; button.disabled = true; over.querySelector('.pular').remove(); return; }
        status.textContent = STEPS[pan.step][0];
        button.setAttribute('aria-label', STEPS[pan.step][2]); button.innerHTML = `<i class="${STEPS[pan.step][3]}"></i>`;
    };
    const tap = () => { if (state === 'pan') react(tapPan(pan)); };
    const start = () => {
        const { max, n: many } = page();
        if (state !== 'book' || !max) return;
        n = many; pan = newPan(); rest = 0; state = 'pan';
        hideBook(); stage.begin(id); drawPan(); sfx('select');
    };
    // Só aqui os ingredientes são gastos: desistir no meio não perde nada.
    const finish = good => {
        const inv = ctx.getInv(), first = !recipeMade(inv, id);
        result = { key: dishKey(id, good), n, first, done: recipesDone(inv) + (first ? 1 : 0) };
        if (!ctx.cook(id, n, good)) { close(); return; }
        state = 'done'; stage.end(); ctx.show(id); sfx('claim');
        drawResult();
    };

    // ---------- Prato pronto ----------
    const drawResult = () => {
        const dish = dishOf(result.key), each = result.n > 1 ? ' cada um' : '', name = ctx.mate(), full = ctx.full();
        const eat = main => `<button class="${main ? 'principal' : 'outro'}" data-click="recantoStove('eat')" ${full ? 'disabled' : ''}>${main ? '<i class="ph-fill ph-fork-knife"></i>' : ''}Comer</button>`, keep = main => `<button class="${main ? 'principal' : 'outro'}" data-click="recantoStove('close')">Guardar</button>`;
        over.innerHTML = `<section class="saiu" role="dialog" aria-label="Prato pronto" tabindex="-1">${dish.good ? '<span class="estrela"><i class="ph-fill ph-star"></i>Caprichado</span>' : ''}<h3>${result.n > 1 ? `${result.n}× ` : ''}${esc(RECANTO_RECIPES.find(r => r.id === dish.id).name)}</h3>
            <dl><dt>Energia ao comer${each}</dt><dd>+${dish.energy} ⚡</dd><dt>Na caixa de venda${each}</dt><dd>${price(dish.sellPrice)} 🪙</dd>${result.first ? `<dt>Receita nova, ${result.done} de ${TOTAL}</dt><dd>+10 🪙</dd>` : ''}</dl>
            <div class="botoes">${name ? `<button class="principal" data-click="recantoStove('invite')"><i class="ph-fill ph-fork-knife"></i>Comer com ${esc(name)}</button><div>${eat(false)}${keep(false)}</div>` : full ? `${keep(true)}` : `${eat(true)}${keep(false)}`}</div></section>`;
        over.classList.remove('is-hidden'); root.classList.add('is-cooking');
        over.firstElementChild.focus({ preventScroll: true });
    };

    const close = () => {
        const was = state;
        if (!was) return;
        state = ''; pan = null;
        hideBook(); hideOver(); stage.end(); ctx.show(null);
        if (was === 'pan') { state = 'book'; drawBook(); } // desistiu no meio: volta para o caderno
        sfx('close');
    };
    const leave = then => { state = ''; hideBook(); hideOver(); stage.end(); ctx.show(null); then(); };
    over.addEventListener('pointerdown', e => { if (e.button <= 0 && e.target.closest('[data-panela]')) tap(); });
    over.addEventListener('click', e => { if (!e.detail && e.target.closest('[data-panela]')) tap(); }); // teclado e leitor de tela

    const ACTS = {
        close, start,
        pick(next) { if (state !== 'book' || !RECANTO_RECIPES.some(r => r.id === next)) return; id = next; n = 1; sfx('select'); drawBook(); },
        more(by) { if (state !== 'book') return; n = page().n + by; sfx('select'); drawBook(); },
        lead() {
            const { go, need, recipe } = page(), missing = need.find(i => !i.ok);
            if (state !== 'book' || !go || !ctx.lead) return;
            leave(() => ctx.lead(go.place, { e: recipe.emoji, title: `Para fazer ${recipe.name.toLowerCase()}`, text: `Falta ${missing.name.toLowerCase()}. ${missing.from}` }));
        },
        skip() { if (state === 'pan' && !pan.done) finish(false); },
        eat() { if (state === 'done' && !ctx.full()) leave(() => ctx.eat(result.key)); },
        invite() { if (state === 'done') leave(() => ctx.invite(result.key)); }
    };
    return {
        show() {
            if (state) return;
            const inv = ctx.getInv();
            if (!canCook(inv, id)) id = RECANTO_RECIPES.find(r => canCook(inv, r.id))?.id || id;
            state = 'book'; n = 1; drawBook(); sfx('open');
        },
        act(what, value) { ACTS[what]?.(value); },
        update(dt) {
            if (state !== 'pan') return;
            if (pan.done) { if ((rest += dt) >= LOOK_S) finish(pan.good); return; }
            const slip = stepPan(pan, dt * 1000);
            stage.heat(panHeat(pan.ms));
            over.querySelector('.agulha').style.left = `${panAt(pan.ms)}%`;
            react(slip);
        },
        tap, close,
        // O inventário mudou por fora (o par mexeu na fazenda).
        sync() { if (state === 'book') drawBook(); else if (state === 'done') drawResult(); },
        // Na panela, E, Espaço e Enter são o toque. No caderno e no prato pronto, Enter é o botão principal. Devolve se usou a tecla.
        key(code, repeat, target) {
            const main = code === 'Enter' && state !== 'pan' && !target?.closest?.('button') && (state === 'book' ? book : over).querySelector('.principal:not(:disabled)');
            if (state && main) { if (!repeat) main.click(); return true; }
            if (state !== 'pan' || !['KeyE', 'Space', 'Enter'].includes(code) || (code !== 'KeyE' && target?.closest?.('.pular'))) return false;
            if (!repeat) tap();
            return true;
        },
        get state() { return state; },
        get open() { return !!state; }
    };
}
