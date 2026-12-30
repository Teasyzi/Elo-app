// A surpresa do dia na fazenda de quem joga: a garrafa boiando no lago, a galinha fujona e a estrela que cai à noite. Some das
// duas fazendas quando um dos dois pega. As regras e os textos estão em surpresa-regras.js; pescar a garrafa é com fishing.js,
// e a galinha termina na conversa com a Cora (vila-conversas.js).
import * as THREE from 'three';
import { esc, foto } from './balcao.js';
import { walkable } from './chicken-chase.js';
import { createCritter } from './critters.js';
import { createBottle, createStar } from './segredo-achados.js';
import { nameOf, partnerId } from './segredo-roteiro.js';
import { SPOTS, foundCard, giveSurprise, henFollow, henStep, nearestSpot, surpriseCard, surpriseToday, surpriseView } from './surpresa-regras.js';

const EVERY = 0.4;               // de quanto em quanto tempo confere o save e o casal (s)
const HEN = 0.3, STAR = 0.95;    // espaço livre em volta de cada uma
const HOOK = 1.2;                // a boia que cai a esta distância enrosca na garrafa
const SEE = { garrafa: 3.7, galinha: 4, estrela: 3.2 }; // de onde dá para olhar o que é
const NAMES = { garrafa: 'Ver a garrafa', galinha: 'Ver a galinha', estrela: 'Ver a estrela' };
const MARKS = { garrafa: ['🍾', 'Garrafa', 0.8], galinha: ['🐔', 'Galinha', 0.85], estrela: ['⭐', 'Estrela', 1] };

// ctx: root, scene, uid, users, secret (segredo.js), visiting, farm(), keep(), sfx, voice, toast, fx, burst, player(), running(), place(): 'farm' | 'house' | 'vila',
// night(), busy(): há outra janela ou viagem, walls(): o que não deixa passar, housed(x, z, r), collide(corpo): tira de dentro das coisas, taken(x, z): plantação ou caminho, water: { left(), use() }, toStored(): leva até Guardados, look(): refaz o cartão do objetivo
export function createSurprise(ctx) {
    const { root, scene, uid, users, secret, sfx, toast, fx, burst } = ctx;
    const partner = partnerId(users, uid), TOLD = `elo-recanto-surpresa:${uid || 'anon'}`;
    root.insertAdjacentHTML('beforeend', '<div class="recanto-segredo is-achado is-hidden" data-recanto="surpresa"></div>');
    const el = root.lastElementChild;
    // begun: o dia em que a pessoa quis pegar; cool: quanto a estrela já esfriou; claiming: esperando o servidor.
    let today = null, thing = null, making = '', begun = 0, cool = 0, cooling = false, claiming = false, open = '', wait = 0, map = null, told = 0;
    try { told = Number(localStorage.getItem(TOLD)) || 0; } catch (_) { /* sem acesso */ }

    // ---------- O cartão ----------
    const button = (what, text, kind = '') => `<button class="pilula ${kind}" data-click="recantoSurprise('${what}')">${text}</button>`;
    const prizeRow = ([e, text]) => `<div class="premio"><span class="e">${e}</span>${esc(text)}</div>`;
    const show = (what, html) => {
        open = what;
        el.innerHTML = `<section class="achado" role="dialog" aria-labelledby="recantoAchado">${html}<button class="x" data-click="recantoSurprise('fechar')" aria-label="Fechar"><i class="ph-bold ph-x"></i></button></section>`;
        el.classList.remove('is-hidden');
        el.querySelector('.pilula').focus({ preventScroll: true });
    };
    const close = () => { if (!open) return; open = ''; el.classList.add('is-hidden'); el.innerHTML = ''; };
    const title = text => `<h3 id="recantoAchado">${esc(text)}</h3>`;
    const showFind = () => {
        const card = surpriseCard({ today, farm: ctx.farm(), uid, users });
        sfx('open');
        show('ver', `${title(card.title)}<p>${esc(card.text)}</p>${card.note ? `<p class="quem-deixou">${esc(card.note)}</p>` : ''}${prizeRow(card.prize)}<div class="botoes">${button('pegar', card.go)}${card.leave ? button('deixar', esc(card.leave), 'clara') : ''}</div>`);
    };
    const showPrize = ({ prize, challenge, item }) => {
        sfx('claim');
        if (challenge) show('ganhou', `${title('Tinha um papel dentro')}<p class="bilhete">${esc(challenge)}</p>${partner ? `<p>${esc(nameOf(users, partner))} vai ler o mesmo papel ao entrar no jogo.</p>` : ''}${prizeRow(['🪱', '5 minhocas para a pesca'])}<div class="botoes">${button('fechar', 'Combinado')}</div>`);
        else if (item) show('ganhou', `${title('A estrela agora é sua')}<span class="foto">${foto('movel', item)}</span><p>Ela virou uma luminária e está em <b>Guardados</b>, na sua casa.</p><div class="botoes">${button('colocar', 'Colocar agora')}${button('fechar', 'Depois', 'clara')}</div>`);
        else show('ganhou', `${title('A estrela virou pó de sorte')}<p>Você já tem duas luminárias de estrela. Desta vez ela virou adubo.</p>${prizeRow(prize)}<div class="botoes">${button('fechar', 'Boa!')}</div>`);
    };
    const showFound = () => {
        const card = foundCard(today, users);
        told = today.day;
        try { localStorage.setItem(TOLD, String(told)); } catch (_) { /* sem espaço */ }
        sfx('open');
        show('par', `${title(card.title)}<p>${esc(card.text)}</p>${card.paper ? `<p class="bilhete">${esc(card.paper)}</p>` : ''}<div class="botoes">${button('fechar', card.paper ? 'Combinado' : 'Certo')}</div>`);
    };

    // ---------- O que aparece na fazenda ----------
    let walls = [];
    const free = (x, z, r = HEN) => Math.abs(x) < 20 && Math.abs(z) < 20 && !ctx.housed(x, z, r)
        && !walls.some(c => (c.type === 'circle' ? Math.hypot(x - c.x, z - c.z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
    const steps = (x, z) => free(x, z) && map.has(x, z);
    // A pé, a partir de onde a pessoa está: nada aparece num lugar fechado.
    const placeOf = kind => {
        const wish = SPOTS[kind][today.spot % SPOTS[kind].length], p = ctx.player();
        if (kind === 'garrafa') return { x: wish[0], z: wish[1] };
        walls = ctx.walls(); map = walkable(p.x, p.z, free, 20);
        const roomy = s => !ctx.taken(s.x, s.z) && [0, 1, 2, 3, 4, 5, 6, 7].every(i => free(s.x + Math.cos(i * Math.PI / 4) * STAR, s.z + Math.sin(i * Math.PI / 4) * STAR, 0.1));
        return nearestSpot(wish, map.spots, roomy) || nearestSpot(wish, map.spots);
    };
    const clear = group => group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    const bottle = home => {
        const group = new THREE.Group(), body = createBottle(), at = { x: home.x, z: home.z };
        group.add(body.group);
        let held = null, out = false;
        return {
            group, at,
            hold(p) { held = p; }, lift(on) { out = on; }, dispose: () => clear(group),
            update(dt, time) {
                const k = 1 - Math.exp(-dt * (held ? 9 : 1.4)), to = held || home;
                at.x += (to.x - at.x) * k; at.z += (to.z - at.z) * k;
                group.position.set(at.x, 0, at.z); group.visible = !out; body.update(time);
            }
        };
    };
    const star = home => {
        const body = createStar(), at = { x: home.x, z: home.z };
        body.group.position.set(home.x, 0, home.z); body.cool(0);
        return {
            group: body.group, at, dispose: () => clear(body.group),
            update(dt, time) {
                body.group.visible = ctx.night();
                if (!body.group.visible) { cool = 0; cooling = false; }
                if (cooling && cool < 1) cool = Math.min(1, cool + dt / 1.2);
                body.cool(cool); body.update(time);
            }
        };
    };
    const hen = async home => {
        const body = await createCritter('chicken', 3), at = { ...home, yaw: Math.random() * 6, rest: 2 };
        let cry = 0;
        return {
            group: body.object, at,
            update(dt, time) {
                const p = ctx.player(), mine = today?.status === 'minha', here = ctx.place(), hidden = mine ? here === 'house' : here !== 'farm';
                body.object.visible = !hidden;
                if (hidden) { if (mine) { at.x = p.x; at.z = p.z; } return; }
                const was = at.scared, { moved, pose } = mine ? henFollow(at, p, dt) : henStep(at, { x: p.x, z: p.z, fast: ctx.running() }, dt, steps);
                if (mine && moved) ctx.collide(at);
                if (at.scared && !was && (cry -= 1) <= 0) { ctx.voice?.('chicken', 'happy', { pitch: 1.12, volume: 0.8 }); cry = 2; }
                const look = Math.atan2(p.x - at.x, p.z - at.z) - at.yaw, near = Math.hypot(p.x - at.x, p.z - at.z) < 5;
                body.set(pose === 'idle' ? (near ? 'look' : 'eat') : pose);
                body.object.position.set(at.x, 0, at.z); body.object.rotation.y = at.yaw;
                body.update(dt, time, { moved, look: near && !moved ? Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(look), Math.cos(look)))) : 0 });
            },
            dispose: () => body.dispose?.()
        };
    };
    const MAKE = { garrafa: bottle, galinha: hen, estrela: star };
    const remove = () => { if (!thing) return; scene.remove(thing.group); thing.dispose?.(); thing = null; making = ''; };
    const build = async () => {
        const key = `${today.day}:${today.kind}`;
        if (making === key) return;
        remove(); making = key; cool = 0; cooling = false;
        const home = today.status === 'minha' ? { x: ctx.player().x, z: ctx.player().z } : placeOf(today.kind);
        if (!home) return;
        try {
            const made = await MAKE[today.kind](home);
            if (making !== key || !root.isConnected) { made.dispose?.(); return; }
            thing = { kind: today.kind, ...made }; scene.add(thing.group);
            if (ctx.farm().stats.sur !== today.day) ctx.look();
        } catch (error) { console.warn('Recanto: a surpresa do dia não carregou', error); }
    };

    // ---------- Pegar ----------
    const refresh = () => {
        const next = ctx.visiting ? null : surpriseToday({ seg: ctx.farm().stats.seg || 0, state: secret.state, id: secret.id, uid, now: Date.now(), farm: ctx.farm() });
        const changed = next?.status !== today?.status || next?.day !== today?.day || next?.left !== today?.left;
        today = next;
        if (changed) { if (open === 'ver' && next?.status !== 'livre') close(); ctx.look(); }
    };
    const receive = () => {
        const got = giveSurprise(ctx.farm(), today, !!partner);
        if (!got) return;
        ctx.keep(); refresh(); remove();
        setTimeout(() => { if (root.isConnected) showPrize(got); }, 260); // com a janela aberta a fazenda para: antes, ela some da tela
    };
    // Avisa o servidor que peguei. true: é minha, e o prêmio já foi entregue (o da galinha fica com a Cora).
    const claim = async () => {
        if (claiming || today?.status !== 'livre') return false;
        claiming = true;
        const fine = await secret.step('surpresa', { did: 'pegar' });
        claiming = false;
        if (!root.isConnected) return false;
        refresh();
        if (!fine || today?.status !== 'minha') return false;
        if (today.kind !== 'galinha') receive();
        return true;
    };
    const catchHen = async () => {
        const at = { ...thing.at };
        if (!await claim()) return;
        burst(at, 'eat', 0.6); sfx('claim'); fx.float(at, '🐔', 'crop', { y: 1 });
        toast('Ela vai com você. Leve até a Cora, na vila.', 3600);
    };
    const splash = () => { ctx.water.use(); cooling = true; burst(thing.at, 'water', 1.4); sfx('water'); fx.float(thing.at, 'Tssss', 'water', { y: 1.1 }); ctx.look(); };
    const leave = async () => {
        if (claiming) return;
        claiming = true; el.querySelectorAll('.pilula').forEach(b => { b.disabled = true; });
        const fine = await secret.step('surpresa', { did: 'deixar' });
        claiming = false;
        if (!root.isConnected) return;
        close(); refresh();
        if (fine && today?.left === uid) { sfx('orderDone'); toast(`${nameOf(users, partner)} recebeu um aviso para vir ver`, 3200); }
    };
    const DO = {
        fechar: close, deixar: leave,
        pegar() { begun = today?.day || 0; close(); sfx('select'); ctx.look(); },
        colocar() { close(); ctx.toStored(); }
    };

    return {
        get open() { return !!open; },
        get today() { return today; },
        act(what) { DO[what]?.(); },
        close,
        action(p) {
            if (!thing || !today || today.status !== 'livre' || claiming || ctx.place() !== 'farm') return null;
            const { kind, at } = thing, d = Math.hypot(p.x - at.x, p.z - at.z), mine = begun === today.day, base = { at: { x: at.x, z: at.z, y: MARKS[kind][2] + 0.25 }, visitOk: true, anim: null };
            if (kind === 'estrela' && !ctx.night()) return null;
            if (!mine) return d < SEE[kind] ? { ...base, kind: 'tree', label: NAMES[kind], icon: 'ph-eye', run: showFind } : null;
            if (kind === 'garrafa') return null; // daqui em diante é com a vara
            if (kind === 'galinha') return d < 1.75 && !at.scared ? { ...base, kind: 'plant', label: 'Pegar a galinha', icon: 'ph-hand-grabbing', anim: { name: 'PickUp', speed: 1.3 }, run: catchHen } : null;
            if (d > 2.1) return null;
            if (cooling) return cool < 1 ? { ...base, kind: 'idle', label: 'Esfriando…', icon: 'ph-hourglass-medium', disabled: true } : { ...base, kind: 'harvest', label: 'Pegar a estrela', icon: 'ph-hand-grabbing', anim: { name: 'PickUp', speed: 1.1 }, run: claim };
            const left = ctx.water.left();
            return left > 0 ? { ...base, kind: 'water', label: `Jogar água (${left})`, icon: 'ph-drop', anim: undefined, run: splash } : { ...base, kind: 'blocked', label: 'Regador vazio (poço)', icon: 'ph-drop-slash', disabled: true };
        },
        view: () => (thing || today?.kind === 'estrela' ? surpriseView({ today, uid, users, night: ctx.night(), place: ctx.place(), begun: !!today && begun === today.day, cool: cooling }) : null),
        // Para a seta do objetivo.
        spot() {
            if (!thing || today?.status !== 'livre') return null;
            const [e, label, y] = MARKS[thing.kind], known = begun === today.day;
            return { x: thing.at.x, z: thing.at.z, y, e: known ? e : '✨', label: known ? label : 'Algo diferente' };
        },
        // A boia caiu na água (fishing.js). Se foi perto da garrafa, ela vem no lugar do peixe.
        prize(lake, bob) {
            const it = thing;
            if (lake !== 'farm' || it?.kind !== 'garrafa' || today?.status !== 'livre' || claiming || Math.hypot(bob.x - it.at.x, bob.z - it.at.z) > HOOK) return null;
            return {
                follow: at => it.hold(at), back() { it.hold(null); it.lift(false); },
                lift() {
                    it.hold(null); it.lift(true);
                    const inHand = new THREE.Group(), { group } = createBottle();
                    group.position.set(0.12, -0.5, 0); group.rotation.set(0, 0, 0.22); inHand.add(group);
                    inHand.userData = { size: 0.44, face: 0, seeThrough: true }; inHand.scale.setScalar(0.44);
                    return inHand;
                },
                async take() { if (!await claim()) it.lift(false); }
            };
        },
        // A Cora recebe a galinha (vila-conversas.js).
        get henWaits() { return today?.kind === 'galinha' && today.status === 'minha'; },
        giveHen() {
            if (!this.henWaits || !giveSurprise(ctx.farm(), today, !!partner)) return false;
            ctx.keep(); refresh(); remove();
            return true;
        },
        update(dt, time) {
            if ((wait -= dt) <= 0) {
                wait = EVERY; refresh();
                const shown = today && (today.status === 'livre' || (today.status === 'minha' && today.kind === 'galinha'));
                if (!shown) remove();
                else if ((ctx.place() === 'farm' || today.status === 'minha') && !ctx.busy() && !claiming) build();
                if (today && !claiming && !ctx.busy() && !secret.open && ctx.place() === 'farm') {
                    if (today.status === 'minha' && today.kind !== 'galinha') receive(); // pegou, e o jogo fechou antes do prêmio
                    else if (today.status === 'dele' && told !== today.day) showFound();
                }
            }
            thing?.update(dt, time);
        },
        dispose() { remove(); close(); }
    };
}
