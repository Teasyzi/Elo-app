// Recanto do Elo: mostra o objetivo de agora. Um cartão no canto, um pino em cima do lugar quando ele está na tela e, quando
// não está, uma seta na borda. No alto fica o relógio da próxima colheita. Os objetivos em si estão em goals.js.
import * as THREE from 'three';
import { RECANTO_CROPS } from '../../shared/recanto.js';
import { advanceGoals, goalView, startGoals, trackGoal } from './goals.js';
import { forgetKit, kitToPlace } from './starter-kit.js';

const EVERY = 0.35, CHEER = 1.9; // de quanto em quanto tempo confere o save; quanto fica o "feito" (s)
const ARRIVED = 2.2;
// O que a seta e o pino não podem cobrir.
const BUSY = '.recanto-goal,.recanto-joystick,.recanto-action-wrap,.recanto-jump,.recanto-run,.recanto-face-btn,.recanto-hotbar,.recanto-decor-btn,.recanto-garden-btn,.recanto-live-top,.recanto-live-ask,.recanto-live-wait,.recanto-trip';

const kitView = (farm, { place }) => {
    const n = kitToPlace(farm).length;
    if (!n) return null;
    const inside = place === 'house';
    return {
        id: 'moveis', e: '🎁', title: n === 1 ? 'Coloque seu móvel novo' : `Coloque seus ${n} móveis novos`, prize: '', bar: null, at: inside ? '' : 'house',
        text: inside ? 'Abra Guardados e escolha o lugar de cada um.' : 'Eles estão em Guardados. Entre na sua casa.', go: inside ? ['Abrir Guardados', 'recantoGuideStored()'] : null, drop: true
    };
};

// ctx: root, host, camera, $, uid, farm(): a fazenda de quem joga, state(): o que goals.js precisa saber, spot(lugar, vista): { x, y, z, e, label, via, ready } ou null (via: por onde passar antes; ready: o botão já faz o que o objetivo pede),
// player(), busy(): há janela aberta, clock(ms), escapeText, toast, sfx, onPrize(lista), persist().
export function createGuide(ctx) {
    const { root, host, camera, $, escapeText } = ctx;
    const HIDE_KEY = `elo-recanto-goal-hidden:${ctx.uid || 'anon'}`;
    const card = $('goal'), pin = $('goalPin'), arrow = $('goalArrow'), chip = $('cropClock');
    let target = null, hidden = false, wait = 0, view = null, drawn = '', pinned = '', trip = null, cheer = null, walls = [], size = { w: 0, h: 0 };
    try { hidden = localStorage.getItem(HIDE_KEY) === '1'; } catch (_) { /* sem acesso */ }

    const draw = () => {
        const v = cheer ? cheer.view : view, key = v && JSON.stringify([hidden && !v.stays, v.id, v.title, v.text, v.prize, v.bar, v.go, !!cheer]);
        if (key === drawn) return;
        const swap = drawn && v && !drawn.includes(`"${v.id}"`);
        drawn = key;
        card.classList.toggle('is-hidden', !v);
        if (!v) return;
        const mini = hidden && !v.stays;
        card.className = `recanto-goal${mini ? ' is-mini' : ''}${cheer ? ' is-done' : ''}${swap ? ' is-new' : ''}`;
        card.innerHTML = mini ? `<button class="mostrar" data-click="recantoGuideHide(false)" aria-label="Mostrar objetivo: ${escapeText(v.title)}">🎯</button>` : `
            <span class="e" aria-hidden="true">${cheer ? '<i class="ph-bold ph-check"></i>' : v.e}</span><b>${escapeText(v.title)}</b><small>${escapeText(v.text)}</small>
            ${v.prize ? `<span class="premio">${v.prize}</span>` : ''}
            ${v.bar === null || v.bar === undefined ? '' : `<span class="barra"><i style="width:${Math.round(v.bar * 100)}%"></i></span>`}
            ${v.go ? `<button class="ir" data-click="${v.go[1]}">${v.go[0]}</button>` : ''}
            ${cheer ? '' : `<button class="x" data-click="${v.stays ? 'recantoGuideTo()' : v.drop ? 'recantoGuideDrop()' : 'recantoGuideHide(true)'}" aria-label="${v.stays ? 'Cancelar' : v.drop ? 'Dispensar aviso' : 'Esconder objetivo'}"><i class="ph-bold ph-x"></i></button>`}`;
    };
    const drawClock = field => {
        const next = ctx.visiting ? null : field.next;
        chip.classList.toggle('is-hidden', !next);
        if (!next) return;
        const text = `${RECANTO_CROPS[next.crop].emoji} ${next.ms > 0 ? ctx.clock(next.ms) : 'Pronto!'}`;
        if (chip.textContent !== text) chip.textContent = text;
        chip.classList.toggle('is-ready', next.ms <= 0);
    };
    const measure = () => {
        const all = host.getBoundingClientRect();
        size = { w: all.width, h: all.height };
        const top = root.querySelector('.recanto-hud-top')?.getBoundingClientRect();
        size.top = (top?.bottom || 0) - all.top;
        walls = [...root.querySelectorAll(BUSY)].map(el => el.getBoundingClientRect()).filter(r => r.width && r.height)
            .map(r => ({ l: r.left - all.left, r: r.right - all.left, t: r.top - all.top, b: r.bottom - all.top }));
    };

    // Confere o save: entrega os prêmios, escolhe o cartão e refaz o que mudou.
    const look = () => {
        const farm = ctx.farm();
        if (!farm.look) { view = null; draw(); return; } // ainda escolhendo o personagem
        const state = ctx.state();
        startGoals(farm, state);
        if (!ctx.busy()) {
            const done = advanceGoals(farm, state);
            if (done.length) {
                const last = done.at(-1), worth = done.reduce((sum, g) => sum + (g.prize?.coins || 0), 0);
                cheer = { left: CHEER, view: { id: `feito-${last.id}`, e: '', title: last.title, text: 'Feito!', prize: last.prize?.label || (worth ? `+${worth} 🪙` : ''), bar: 1 } };
                ctx.onPrize(done, worth); ctx.persist();
            }
        }
        if (trip && ctx.reached(trip.at, ARRIVED)) { trip = null; ctx.sfx('select'); }
        // O segredo passa na frente dos objetivos quando há o que fazer nele; soft: só quando não há outro.
        // Depois dele, a surpresa do dia (surpresa.js), que também só espera quando não há o que fazer agora.
        const secret = ctx.secret?.() || null, extra = ctx.surprise?.() || null, first = v => (v && !v.soft ? v : null);
        view = trip || first(secret) || first(extra) || (ctx.visiting ? null : kitView(farm, state) || goalView(farm, state) || extra || secret);
        drawClock(state.field);
        draw(); measure();
    };

    // ---------- Seta e pino ----------
    const at = new THREE.Vector3(), from = new THREE.Vector3(), local = new THREE.Vector3();
    const toScreen = (v, x, y, z) => { v.set(x, y, z).project(camera); v.x = (v.x + 1) / 2 * size.w; v.y = (1 - v.y) / 2 * size.h; return v; };
    const free = (x, y, hw, hh) => !walls.some(b => x + hw > b.l && x - hw < b.r && y + hh > b.t && y - hh < b.b);
    const point = () => {
        const player = ctx.player();
        const ahead = local.set(target.x, target.y, target.z).applyMatrix4(camera.matrixWorldInverse).z < -0.5;
        toScreen(at, target.x, target.y, target.z);
        const slack = pinned === 'pin' ? 0 : 14; // folga para não ficar trocando entre o pino e a seta
        // Lugar alto na tela, mas à vista: o pino desce até caber embaixo da barra do alto.
        const top = size.top + 46 + slack;
        if (at.y < top && toScreen(from, target.x, 0.5, target.z).y > top) at.y = top + 1;
        const sees = ahead && at.x > 26 + slack && at.x < size.w - 26 - slack && at.y > top && at.y < size.h - 14 - slack && free(at.x, at.y - 22, 14 + slack, 20 + slack);
        pinned = sees ? 'pin' : 'arrow';
        pin.classList.toggle('is-hidden', !sees); arrow.classList.toggle('is-hidden', sees);
        if (sees) {
            if (pin.dataset.e !== target.e) { pin.dataset.e = target.e; pin.innerHTML = `<b><span>${target.e}</span></b>`; }
            pin.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
            return;
        }
        // A direção sai do chão, a partir de quem joga: vale também para o que está atrás da câmera.
        const to = target.via || target, dx = to.x - player.x, dz = to.z - player.z, d = Math.hypot(dx, dz) || 1;
        toScreen(from, player.x, 1, player.z);
        const fx = from.x, fy = from.y;
        toScreen(at, player.x + dx / d, 1, player.z + dz / d);
        let ux = at.x - fx, uy = at.y - fy;
        const u = Math.hypot(ux, uy) || 1; ux /= u; uy /= u;
        if (arrow.dataset.label !== target.label) { arrow.dataset.label = target.label; arrow.innerHTML = `<i class="ph-bold ph-arrow-right"></i>${escapeText(target.label)}`; }
        const hw = arrow.offsetWidth / 2, hh = arrow.offsetHeight / 2;
        const reach = (p, dir, low, high) => (dir > 0 ? (high - p) / dir : dir < 0 ? (low - p) / dir : Infinity);
        let far = Math.max(0, Math.min(reach(fx, ux, hw + 10, size.w - hw - 10), reach(fy, uy, size.top + hh + 8, size.h - hh - 10)));
        while (far > 60 && !free(fx + ux * far, fy + uy * far, hw + 6, hh + 6)) far -= 8;
        arrow.style.transform = `translate(${(fx + ux * far - hw).toFixed(1)}px,${(fy + uy * far - hh).toFixed(1)}px)`;
        arrow.style.setProperty('--giro', `${Math.atan2(uy, ux).toFixed(2)}rad`);
    };
    const hidePointers = () => { pinned = ''; pin.classList.add('is-hidden'); arrow.classList.add('is-hidden'); };

    return {
        update(dt) {
            wait -= dt;
            if (cheer && (cheer.left -= dt) <= 0) { cheer = null; draw(); }
            if (wait <= 0) { wait = EVERY; look(); }
            target = view && !cheer && (!hidden || view.stays) && !ctx.busy() ? ctx.spot(view.at, view) : null;
            if (target && !target.ready) point(); else hidePointers(); // no lugar, o rótulo da ação já diz o que fazer
            root.classList.toggle('is-guided', !!target?.ready);
        },
        look() { wait = 0; },
        mark(event) { const farm = ctx.farm(); startGoals(farm, ctx.state()); trackGoal(farm, event); ctx.persist(); wait = 0; },
        // "Me leve": a seta passa a apontar para um lugar escolhido, até chegar lá.
        to(place, info) { trip = place ? { id: `ir-${place}`, at: place, prize: '', bar: null, stays: true, ...info } : null; wait = 0; },
        hide(on) { hidden = on; try { localStorage.setItem(HIDE_KEY, on ? '1' : '0'); } catch (_) { /* sem espaço */ } wait = 0; ctx.sfx('select'); },
        drop() { forgetKit(ctx.farm()); ctx.persist(); wait = 0; ctx.toast('Os móveis continuam em Guardados.'); },
        get target() { return target; },
        get at() { return view && !hidden ? view.at : ''; },
        get goal() { return view?.id || ''; }
    };
}
