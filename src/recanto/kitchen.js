// Recanto do Elo: a cozinha dentro do jogo. Junta o fogão (stove.js), o 3D dele (stove-scene.js) e o convite para comer
// (live-meal.js) com a casa, o personagem e a câmera.
import { cook, dishOf } from '../../shared/recanto-cozinha.js';
import { dinnerSeat } from './house-seats.js';
import { createMealInvite } from './live-meal.js';
import { createStoveScene } from './stove-scene.js';
import { platePlace, stoveShot, tableShot } from './stove-shot.js';
import { createStove } from './stove.js';

const STIR = { name: 'Interact', at: 0.95, size: 0.12, turn: 3.1 }; // o vaivém do braço em volta desse ponto da animação (s)
const SHOW_EVERY = 1.7;                                             // de quanto em quanto tempo o par vê o gesto de mexer (s)
const DINE = { sit: 0.25, eat: 1.5, gain: 2.9, more: 3.9, end: 6.5, heart: 0.7 };

// Os ingredientes, os pratos e o caderno são de quem cozinha, mesmo na casa do par, como os peixes.
// ctx: scene, root, house, player, fx, sfx, toast, burst, visiting, farm(): a fazenda de quem joga, keep(): grava ela, ready(): dá para cozinhar aqui
// season(), lead(lugar, info), coins(ganhou), has(prato, own), take(prato, own): na geladeira da casa ou na mochila (own)
// energy(): { now, max }, gain(n), eat(prato, own), play(ação), show(ação): só para o par ver, slide(x, z), seat(): o assento em uso, use(lugar), dropSeat(), side()
// mate(): onde o par está nesta casa, ou null, mateName(), spot(): lugar e área de agora
export function createKitchen(ctx) {
    const { root, house, player, sfx, toast, fx } = ctx;
    const view = createStoveScene({ scene: ctx.scene });
    root.insertAdjacentHTML('beforeend', '<div class="recanto-veu" data-recanto="veil"></div>');
    const veil = root.querySelector('[data-recanto="veil"]');
    let oven = null, shot = null, stir = 0, shown = 0, plate = '', meal = null, dinner = null;
    const face = yaw => player.dir.set(Math.sin(yaw), 0, Math.cos(yaw));
    const stand = what => {
        const { at, rot, stage } = stoveShot(oven, what, { clear: house.clearLine, free: p => house.standable(p, 'oven'), me: player });
        shot = stage; ctx.slide(at.x, at.z); face(rot);
    };
    const full = () => { const { now, max } = ctx.energy(); return now >= max - 0.5; };

    const stove = createStove({
        root, sfx, getInv: () => ctx.farm().inv, season: ctx.season, full, lead: ctx.visiting ? null : ctx.lead,
        mate: () => (meal?.mate ? ctx.mateName() : ''),
        pan: {
            begin(id) { ctx.dropSeat(); view.pan.begin(id, oven); stand('pan'); stir = 0; shown = SHOW_EVERY; player.char.act(STIR.name, { speed: 0, from: STIR.at, loop: true, keep: true }); },
            heat: view.pan.heat,
            hit() { view.pan.flip(); sfx('whoosh'); },
            miss() { view.pan.flip(); sfx('plop'); },
            end() { if (!view.pan.on) return; view.pan.end(); shot = null; player.char.rest(); }
        },
        cook(id, n, good) {
            const done = cook(ctx.farm(), id, n, good);
            if (!done) return false;
            ctx.keep(); ctx.coins(done.coins);
            return true;
        },
        show(id) { if (id) { stand('plate'); player.char.setMood('happy'); } else if (plate) shot = null; plate = id || ''; },
        eat: key => ctx.eat(key, true),
        invite: key => invite(key, true, true)
    });
    // own: o prato é de quem joga (na visita, o da geladeira é da casa). fresh: acabou de sair do fogão.
    const invite = (key, own, fresh = false) => {
        if (!meal?.mate) toast(`${ctx.mateName()} não está aqui agora. O prato continua guardado.`);
        else if (!meal.ask(key, { own, fresh })) toast(meal.offer ? 'Você já convidou. Espere a resposta.' : `Chegue perto de ${ctx.mateName()}, na mesma casa, para comer junto.`);
    };

    // ---------- Jantar a dois ----------
    // Os dois já disseram sim, e o prato já saiu da geladeira. Cada aparelho cuida de quem joga nele.
    const dine = key => {
        endDinner();
        const { id, energy } = dishOf(key), mate = ctx.mate(), mid = mate ? { x: (player.x + mate.x) / 2, z: (player.z + mate.z) / 2 } : player;
        const table = house.dinnerTable(mid);
        dinner = { id, energy, t: 0, beat: 0, step: 0, table, seat: table?.seats[dinnerSeat(table.seats, ctx.seat(), mate?.motion === 'sit' ? mate : null, ctx.side())] || null };
        if (table && ctx.seat()?.key !== dinner.seat.key) veil.classList.add('is-on');
        else if (!table && mate && !ctx.seat()) face(Math.atan2(mate.x - player.x, mate.z - player.z));
    };
    const endDinner = () => { if (!dinner) return; dinner = null; plate = ''; view.serve(null); veil.classList.remove('is-on'); };
    const takeSeat = () => {
        const { seat, table, id } = dinner;
        if (ctx.seat()?.key !== seat.key) { ctx.dropSeat(); player.x = seat.stand.x; player.z = seat.stand.z; ctx.use(seat); }
        dinner.stage = tableShot(table, house.clearLine);
        view.serve(id, platePlace(table, dinner.stage));
        veil.classList.remove('is-on');
    };
    const dinnerStep = dt => {
        const d = dinner, was = d.t, at = s => was < s && d.t >= s;
        d.t += dt;
        if (at(DINE.sit)) { if (d.table) takeSeat(); else if (!ctx.seat()) plate = d.id; }
        if (d.table && d.t > DINE.sit && ctx.seat()?.key !== d.seat.key) { if (d.t < DINE.gain) finishMeal(); endDinner(); return; } // levantou da mesa
        if (at(DINE.eat) || at(DINE.more)) { plate = ''; ctx.play('eat'); }
        if (at(DINE.gain)) finishMeal();
        if (d.t > DINE.eat && d.t < DINE.end - 1 && (d.beat += dt) > DINE.heart) {
            d.beat = 0;
            const mate = ctx.mate(), x = mate ? (player.x + mate.x) / 2 : player.x, z = mate ? (player.z + mate.z) / 2 : player.z;
            fx.float({ x, z }, '💗', 'heart', { y: 1.6 });
        }
        if (d.t >= DINE.end) endDinner();
    };
    const finishMeal = () => {
        const { energy } = dinner, at = { x: player.x, z: player.z };
        ctx.gain(energy); sfx('eat'); ctx.burst(at, 'eat', 1.2);
        fx.float(at, `+${energy} ⚡`, 'energy', { y: 2.3 });
    };

    return {
        stove, invite,
        // O botão perto do fogão. tool: { id: 'oven', x, z, rot }.
        action: tool => ({ kind: 'house', label: 'Cozinhar', icon: 'ph-cooking-pot', visitOk: ctx.ready(), at: { x: tool.x, z: tool.z, y: 1.7 }, run: () => { oven = tool; stove.show(); } }),
        bindMeal(live, host, { onChange, busy }) {
            meal = createMealInvite({
                live, host, position: ctx.spot, name: ctx.mateName, notice: toast, onChange, busy,
                has: ctx.has, take: ctx.take, eat: dine
            });
            return meal;
        },
        freeMeal() { meal?.dispose(); meal = null; },
        get mate() { return meal?.mate ? ctx.mateName() : ''; },
        update(dt) {
            stove.update(dt);
            if (dinner) dinnerStep(dt);
            if (!view.pan.on) return;
            stir += dt; shown += dt;
            player.char.shotTo(STIR.name, STIR.at + Math.sin(stir * STIR.turn) * STIR.size);
            if (shown >= SHOW_EVERY) { shown = 0; ctx.show({ name: STIR.name, speed: 0.9 }); }
        },
        // O prato nas mãos: o que saiu do fogão, ou o que a pessoa escolheu na barra de itens.
        get plate() { return plate; },
        hold: view.hold,
        frame(dt) { view.pan.update(dt, player.char.wrist); view.carry(player.char); },
        get stage() { return shot ? { ...shot, el: plate && stove.open ? '.saiu' : '', beside: true } : dinner?.stage || null; },
        get dining() { return !!dinner; },
        dispose() { meal?.dispose(); meal = null; dinner = null; view.dispose(); }
    };
}
