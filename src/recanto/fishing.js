// Recanto do Elo · pesca no lago da fazenda e no da vila, do píer ou da margem, com um botão só:
// segurar e soltar lança (quanto mais tempo, mais longe), tocar quando a boia afunda fisga, e na luta segurar puxa.
// Os peixes nadam no lago o tempo todo: a sombra que chega na boia é o peixe que sai da água, e o personagem mostra ele na mão.
// phase: 'off' → 'stance' (de vara na mão) → 'aim' → 'cast' → 'wait' → 'bite' → 'fight' → 'land' → 'show'; 'reel' recolhe
// a linha vazia e 'lost' é quando o peixe escapa. 'gift' é o peixe que veio do par, na mão de quem ganhou. No inverno, a boia abre um buraco no gelo e a luta é nele.
//
// Quem é quem: shared/recanto-fishing.js (peixes, iscas, varas, cesto), fishing-shoal.js (os peixes nadando), fishing-fight.js
// (a luta), fishing-line.js (vara e linha), fishing-water.js (o que se vê na água), fishing-ui.js (telas), live-fishing.js (o par).

import * as THREE from 'three';
import {
    FISH_ENERGY, RECANTO_BAITS, RECANTO_RODS, ROD_KEY, addCatch, castSpot, giveCatch, inWater, openWater, pickJunk, rodLevel, useBait
} from '../../shared/recanto-fishing.js';
import { price } from './balcao.js';
import { fightAngle, fightStep, newFight, openSide } from './fishing-fight.js';
import { createFishingLine, createRodBend } from './fishing-line.js';
import { createShoal } from './fishing-shoal.js';
import { catchCard, createFishUi, giftCard } from './fishing-ui.js';
import { SURFACE, clearWater, createWaterMarks, fishShadow, fishThing, onWater, sizeShadow } from './fishing-water.js';
import { snowLevel } from './painted.js';
import { thing } from './things.js';

const SHORE = 1.35, REST = 28, FLOAT_TOP = 0.2, NEAR_LAKE = 14; // distância da margem para pescar; ângulo da vara parada; até onde os peixes aparecem
const { PI, abs, atan2, cos, exp, hypot, max, min, random, sin } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = k => { const x = clamp(k); return x * x * (3 - 2 * x); };
const between = (a, b) => a + random() * (b - a);
const turn = (from, to) => atan2(sin(to - from), cos(to - from));

// ctx: { root, scene, camera, player, waters: [{ x, z, rx, rz, place, deck(p), boat, here() }], cam, camBase(), sfx, fx, burst, toast, world(),
//   paused(), allowed(), own() (quem joga: inv, coins), keep() (gravar), energy(), spendEnergy(n), caught(peixe, done) (o que a ficha conta: fishNews),
//   mate() (o nome do par, se dá para dar o peixe para ele agora), give(peixe) (promessa: chegou?), coinsChanged(), leaveFace(),
//   prize(lago, boia): a garrafa da surpresa do dia, se a boia caiu perto dela (surpresa.js), ou null }
export function createFishing(ctx) {
    const { root, scene, camera, player, sfx, fx, burst, toast, own } = ctx;
    const group = new THREE.Group(); scene.add(group);
    const tip = new THREE.Vector3(), from = new THREE.Vector3(), hand = new THREE.Vector3(), end = new THREE.Vector3(), bob = new THREE.Vector3();
    let phase = 'off', t = 0, held = false, holdT = 0, finger = null, water = null, run = {}, power = 0, bend = 0, home = 0, steer = 0, view = null;
    const told = new Set(), aim = { swing: 0, pitch: REST, level: 0 };

    const buyRod = level => {
        const rod = RECANTO_RODS[level], who = own();
        if (!rod || level <= rodLevel(who.inv)) return false;
        if (who.coins < rod.price) { sfx('error'); toast(`Faltam 🪙 ${price(rod.price - who.coins)}`); return false; }
        who.coins -= rod.price; who.inv[ROD_KEY] = level;
        ctx.keep(); ctx.coinsChanged(); sfx('claim'); toast(`🎣 ${rod.name} é sua!`);
        return true;
    };
    const ui = createFishUi({ root, own, onRod: buyRod, onBait: () => sfx('select') });
    const rod = () => RECANTO_RODS[rodLevel(own().inv)];
    const tell = (id, text) => { if (told.has(id)) return; told.add(id); toast(text); };
    const icy = () => snowLevel.value > 0.5;

    // ---------- O que aparece ----------
    const marks = createWaterMarks(group, burst), { mark, splash } = marks;
    const aimRing = onWater('aim', { size: 0.8, order: 3, lift: 0.012, group }), hole = onWater('hole', { size: 1.7, order: 0, lift: -0.006, group });
    const dotShape = new THREE.SphereGeometry(0.035, 8, 6), dotLook = new THREE.MeshBasicMaterial({ color: '#ffe98a', transparent: true, opacity: 0.95 });
    const dots = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(dotShape, dotLook); m.visible = false; m.userData.seeThrough = true; group.add(m); return m; });
    const float = thing('FishFloat', { group, seeThrough: true, scale: 1.25 }); float.visible = false;
    const line = createFishingLine(group), bender = createRodBend();

    // ---------- Peixes do lago ----------
    let shoal = null, stocked = null;
    const shadows = [];
    const stock = lake => {
        if (stocked === lake) return;
        stocked = lake;
        shoal = createShoal({ water: lake, world: () => ({ ...ctx.world(), place: lake.place }) });
        while (shadows.length < shoal.list.length) shadows.push(fishShadow(group));
    };
    const drawShoal = time => shoal.list.forEach((f, i) => {
        const m = shadows[i];
        m.visible = f.state !== 'gone' && !f.leaping;
        m.position.x = f.x; m.position.z = f.z; sizeShadow(m, f.length);
        m.rotation.y = f.yaw + sin(time * (f.state === 'swim' ? 5 : 13) + f.wiggle) * 0.13;
        m.material.opacity = f.alpha * (icy() ? (f.state === 'hook' ? 0.6 : 0.3) : 1);
    });

    // ---------- Lugar e câmera ----------
    const lakeside = () => {
        if (!ctx.allowed() || !player.char?.rod) return null;
        return ctx.waters.find(w => {
            if (!w.here()) return false;
            if (w.deck?.(player)) return true;
            const dx = w.x - player.x, dz = w.z - player.z, d = hypot(dx, dz) || 1;
            return (inWater(w, player.x, player.z) - 1) * min(w.rx, w.rz) < SHORE && (dx * player.dir.x + dz * player.dir.z) / d > 0.2;
        }) || null;
    };
    const yaw = () => atan2(player.dir.x, player.dir.z), face = a => player.dir.set(sin(a), 0, cos(a));
    const spotAt = far => castSpot(water, player.x, player.z, yaw(), far);
    const aimed = () => spotAt(mix(1.4, rod().reach, power));
    // Sem água na frente: vira sozinho para o meio do lago.
    const faceWater = () => { if (!spotAt(2.6)) face(atan2(water.x - player.x, water.z - player.z)); };
    // Barco ou píer no meio do caminho do peixe.
    const blocked = (angle, d) => { const x = player.x + sin(angle) * d, z = player.z + cos(angle) * d, { boat } = water; return !!water.deck?.({ x, z }) || (!!boat && hypot(x - boat.x, z - boat.z) < boat.r); };
    const ahead = d => ({ x: player.x + player.dir.x * d, z: player.z + player.dir.z * d });
    const toward = (at, k) => ({ x: mix(player.x, at.x, k), z: mix(player.z, at.z, k) });
    // A câmera desce para trás da pessoa. shot: para onde olha, de que lado (side), altura (pitch) e distância (zoom).
    const SHOT = { side: 0.52, pitch: 0.46, zoom: 0.4 }, far = zoom => zoom * (camera.aspect > 1.2 ? 1 : 1.35);
    let flip = 1; // de que lado das costas ela fica: muda se um telhado tapar a pessoa
    const pickSide = () => { const { y, z } = ctx.camBase(); flip = openSide({ ...ahead(1.7), ...SHOT, back: yaw(), dist: hypot(y, z) * far(SHOT.zoom) }, ctx.clear); };
    const look = (dt, { x, z, back = yaw(), side = SHOT.side, pitch = SHOT.pitch, zoom = SHOT.zoom, quick }) => {
        const { cam } = ctx, base = ctx.camBase(), low = atan2(base.y, base.z);
        view ??= { old: { yaw: cam.tYaw, pitch: cam.tPitch, zoom: cam.tZoom }, x: player.x, z: player.z };
        const k = 1 - exp(-dt * 4), want = turn(cam.yaw, back + PI + side * flip);
        view.x = mix(view.x, x, k); view.z = mix(view.z, z, k);
        cam.tYaw = cam.yaw + want * (quick || abs(want) > 0.5 ? 1 : 0.5);
        cam.tPitch = pitch - low; cam.tZoom = far(zoom);
    };
    const leaveView = () => { if (!view) return; const { cam } = ctx, { old } = view; cam.tYaw = cam.yaw + turn(cam.yaw, old.yaw); cam.tPitch = old.pitch; cam.tZoom = old.zoom; view = null; };

    // ---------- Passos ----------
    const go = (next, more = {}) => { phase = next; t = 0; Object.assign(run, more); ui.phase(next === 'gift' ? 'show' : next); };
    const drop = key => { if (run[key]) group.remove(run[key]); run[key] = null; };
    const tidy = () => {
        player.char?.carry?.(null);
        float.visible = line.visible = hole.visible = aimRing.visible = false;
        dots.forEach(m => { m.visible = false; });
        run.prize?.back(); drop('object'); drop('leap'); shoal?.list.forEach(f => { f.leaping = false; }); shoal?.calm();
        run = {};
    };
    const stance = () => { const again = ['show', 'gift', 'lost', 'fight'].includes(phase); tidy(); if (again) face(home); faceWater(); pickSide(); held = false; go('stance'); };
    const leave = () => { if (phase === 'off') return; tidy(); held = false; go('off'); player.char?.rod?.(null); leaveView(); };
    const start = () => {
        const lake = lakeside(); if (!lake || phase !== 'off') return;
        water = lake; stock(lake); ctx.leaveFace();
        if (!lake.deck?.(player)) face(atan2(lake.x - player.x, lake.z - player.z));
        pickSide(); go('stance'); sfx('select');
        tell('start', 'Segure o botão para lançar e solte na distância que quiser');
    };
    const wait = () => { const heavy = random() < 0.08; go('wait', { fish: null, heavy, prize: null, until: heavy ? between(4, 7) : between(1.6, 4.2) / RECANTO_BAITS[ui.bait].call, blip: 0.6 }); };
    // A garrafa da surpresa do dia: a boia que cai perto dela enrosca, e ela vem no lugar do peixe.
    const settle = () => { const prize = ctx.prize?.(water.place, bob); if (prize) go('wait', { fish: null, heavy: true, prize, until: 1.1, blip: 0.6 }); else wait(); };
    const throwLine = () => {
        const spot = aimed();
        if (!spot) { sfx('error'); toast('Vire para a água'); stance(); return; }
        go('cast', { spot, air: 0.42 + spot.d * 0.085, thrown: false }); sfx('whoosh');
    };
    const callFish = () => { const fish = shoal.call(bob, ui.bait); if (fish) Object.assign(run, { fish, nibbles: Math.floor(random() * 3), nibbleT: 0, nibbleAt: between(0.4, 0.9) }); else run.until = t + 1; };
    const bite = () => { go('bite', { window: run.heavy ? 1.6 : 1.05, drip: 0 }); splash(bob, true); sfx('splash'); fx.float(bob, '!', 'bite', { y: 0.5 }); navigator.vibrate?.(80); };
    const spendBait = () => { const bait = ui.bait; useBait(own().inv, bait); if (ui.bait !== bait) toast('A isca acabou. Troque na caixa de pesca'); ctx.keep(); };
    const hook = () => {
        home = yaw();
        const { fish, heavy, prize } = run, dist = hypot(bob.x - player.x, bob.z - player.z), free = !!prize || ctx.energy() < FISH_ENERGY;
        if (fish) { shoal.hook(fish); fish.x = bob.x; fish.z = bob.z; }
        go('fight', { junk: heavy && !prize ? pickJunk() : null, fight: newFight({ cm: fish?.cm, heavy, dist, line: rod().line }), angle: home, free, tick: 0, creak: 0, drip: 0, jump: 0 });
        if (!free) { ctx.spendEnergy(FISH_ENERGY); ctx.keep(); fx.float({ x: player.x, z: player.z }, `−${FISH_ENERGY} ⚡`, 'cost', { y: 1.9 }); }
        sfx('splash'); navigator.vibrate?.([40, 30, 60]);
        if (!prize) tell('fight', 'Segure para puxar. Quando o peixe correr, solte!');
    };
    const lose = text => {
        drop('leap'); run.prize?.back();
        if (run.fish) { run.fish.leaping = false; shoal.scare(run.fish, 2.6); run.fish = null; }
        splash(bob, true); fx.float({ x: bob.x, z: bob.z }, text, 'info', { y: 0.7 }); navigator.vibrate?.(200); sfx('error');
        float.visible = line.visible = false; go('lost');
    };
    const land = () => {
        drop('leap');
        const { fish, junk, prize } = run, got = prize ? { id: '' } : junk || { id: fish.id, name: fish.name, model: fish.model, cm: fish.cm, grow: fish.grow };
        if (fish) shoal.take(fish);
        from.set(bob.x, 0.05, bob.z); splash(bob, true); sfx('splash'); float.visible = false;
        const object = prize ? prize.lift() : fishThing(got.model, got.cm, group);
        if (prize) group.add(object);
        go('land', { got, object });
    };
    // Na mão: vai para o cesto e para o álbum.
    const show = () => {
        if (run.prize) { // o que vem dentro da garrafa é com a surpresa do dia
            const now = run, { prize } = run;
            now.prize = null; line.visible = false; go('show', { back: ctx.cam.yaw, mate: '', until: Infinity }); cheer();
            prize.take().then(() => { if (run === now) now.until = t + 0.4; });
            return;
        }
        const done = addCatch(own().inv, run.got, { free: run.free });
        const news = ctx.caught(run.got, done), mate = done.worth && run.got.cm ? ctx.mate() : ''; // a bota e a concha não dá para dar
        spendBait(); ctx.keep();
        line.visible = false; go('show', { back: ctx.cam.yaw, mate, until: mate ? 8 : 4.2 }); ui.card(catchCard(run.got, done, { free: run.free, news, mate }));
        cheer();
    };
    const cheer = () => { burst({ x: player.x, z: player.z }, 'harvest', 1.2); player.char?.setMood?.('happy'); sfx('claim'); };
    // Dá para o par o peixe que está na mão. Só sai do cesto quando chega no dele.
    const give = async () => {
        if (phase !== 'show' || !run.mate) return;
        const now = run, { got, mate } = now;
        now.mate = ''; now.until = Infinity; ui.giving(); player.char?.act?.('Interact', { speed: 1.2 });
        const arrived = await ctx.give(got);
        if (arrived) { giveCatch(own().inv, got); ctx.keep(); }
        const here = run === now && phase === 'show';
        if (here) now.until = t + (arrived ? 3.6 : 2);
        if (!arrived) toast('Não deu para entregar agora. O peixe continua no seu cesto.');
        else if (!here) toast(`${mate} adorou o presente!`);
        else { drop('object'); ui.card(giftCard(got, { name: mate, given: true })); player.char?.setMood?.('happy'); sfx('claim'); }
    };
    // Ganhou um peixe do par: vem da mão dele para a sua. more: { worth, feira } para a ficha. at: onde o par está.
    const receive = (got, name, more, at) => {
        if (!['off', 'stance'].includes(phase) || ctx.paused() || !ctx.allowed() || !player.char?.rod) { toast(`${name} deu um presente para você: ${got.name.toLowerCase()} de ${got.cm} cm`); sfx('claim'); return; }
        const fishing = phase === 'stance';
        water = ctx.waters.find(w => w.here()) || ctx.waters[0]; home = yaw(); held = false; ctx.leaveFace();
        go('gift', { got, fishing, until: 4.2, back: ctx.cam.yaw, object: fishThing(got.model, got.cm, group) });
        run.object.position.set(at.x, 1, at.z); ui.card(giftCard(got, { name, ...more })); cheer();
    };
    const putAway = () => { if (phase !== 'gift' || run.fishing) stance(); else leave(); };

    // ---------- O botão ----------
    const press = () => {
        held = true; holdT = 0;
        if (phase === 'stance') { if (t < 0.15) { held = false; return; } power = 0; faceWater(); go('aim'); }
        else if (phase === 'wait') {
            if (run.fish?.state === 'near') { shoal.scare(run.fish, 2.4); splash(bob); sfx('plop'); fx.float(bob, 'Cedo demais!', 'info', { y: 0.6 }); wait(); } // beliscava, ainda não era a hora
            else { shoal.calm(); from.copy(bob); go('reel', { fish: null }); sfx('plop'); }
        } else if (phase === 'bite') hook();
        else if ((phase === 'show' || phase === 'gift') && t > 0.5) putAway();
    };
    const release = () => {
        if (!held) return;
        held = false;
        if (phase !== 'aim') return;
        if (holdT < 0.16) { stance(); tell('hold', 'Segure mais um pouco: quanto mais tempo, mais longe'); } else throwLine();
    };

    // ---------- Cada passo, quadro a quadro ----------
    // Devolvem a pose da vara (swing, pitch), quanto ela enverga, a folga da linha e para onde a câmera olha.
    const steps = {
        stance: () => ({ pitch: REST + 8 }),
        aim(dt, time, deck) {
            face(yaw() - steer * dt * 1.15);
            const k = holdT / 1.25, up = smooth(holdT * 3);
            power = k <= 1 ? smooth(k) * 0.5 + k * 0.5 : 0.5 + 0.5 * cos((k - 1) * PI); // passa do ponto e volta: soltar na hora
            const spot = aimed();
            aimRing.visible = !!spot; ui.power(power);
            if (spot) { aimRing.position.x = spot.x; aimRing.position.z = spot.z; aimRing.rotation.y = time; aimRing.scale.setScalar(1 + sin(time * 7) * 0.06); }
            dots.forEach((m, i) => {
                m.visible = !!spot; if (!spot) return;
                const s = (i + 1) / (dots.length + 1);
                m.position.set(mix(player.x, spot.x, s), mix(deck + 1.5, 0, s) + 2.2 * s * (1 - s), mix(player.z, spot.z, s)); m.scale.setScalar(0.75 + 0.35 * sin(time * 8 - i * 0.7));
            });
            return { swing: -20 - 46 * up - 8 * power, pitch: REST + 40 + 58 * up, shot: spot && toward(spot, 0.5) };
        },
        cast() {
            const { spot } = run, k = smooth(t / 0.15), back = smooth((t - 0.15) / 0.4);
            dots.forEach(m => { m.visible = false; });
            if (t > 0.1 && !run.thrown) { run.thrown = true; from.copy(tip); float.visible = line.visible = true; }
            if (run.thrown) {
                const s = min(1, (t - 0.1) / run.air);
                bob.set(mix(from.x, spot.x, s), from.y * (1 - s) + 3 * s * (1 - s), mix(from.z, spot.z, s));
                if (s >= 1) {
                    bob.y = 0; aimRing.visible = false; hole.visible = icy(); hole.position.x = bob.x; hole.position.z = bob.z;
                    if (hole.visible) { burst(bob, 'snow', 0.08); sfx('ice'); }
                    splash(bob); sfx('plop'); shoal.splash(bob.x, bob.z, 0.55); settle();
                }
            }
            return { swing: mix(-70, 14, k) - 12 * back, pitch: mix(REST + 98, REST - 16, k) + 14 * back, bend: 0.3 * sin(clamp(t / 0.3) * PI), slack: 0.1, shot: toward(spot, 0.5) };
        },
        wait(dt, time) {
            bob.y = sin(time * 2.3) * 0.018;
            const { fish } = run;
            if (fish?.state === 'near') { // belisca: a boia treme, mas ainda não é a hora
                const d = (run.nibbleT += dt) - run.nibbleAt;
                if (d > 0 && d < 0.16) bob.y -= 0.05 * sin(d / 0.16 * PI);
                else if (d >= 0.16) {
                    if (run.nibbles-- > 0) { run.nibbleT = 0; run.nibbleAt = between(0.45, 1.1); mark(bob.x, bob.z, { ring: true, size: 0.16, life: 0.8, grow: 2.4 }); sfx('plop'); } else bite();
                }
            } else if (t > run.until && run.heavy) bite();
            else if (t > run.until && !fish) callFish();
            if ((run.blip -= dt) < 0) { run.blip = between(0.9, 2.4); const a = random() * PI * 2, r = random() * 0.7; mark(water.x + cos(a) * r * water.rx, water.z + sin(a) * r * water.rz, { ring: true, size: 0.13, life: 1.2, grow: 2.4 }); }
            return { shot: toward(bob, 0.55) };
        },
        bite(dt, time) {
            bob.y = -0.16 + sin(time * 30) * 0.03;
            if ((run.drip -= dt) < 0) { run.drip = 0.06; const a = random() * PI * 2; mark(bob.x + cos(a) * 0.2, bob.z + sin(a) * 0.2, { size: 0.15, life: 0.45, grow: 1.7 }); }
            if (t > run.window) { if (run.fish) shoal.scare(run.fish, 1.6); fx.float(bob, 'Escapou!', 'info', { y: 0.6 }); if (run.prize) settle(); else wait(); }
            return { pitch: REST - 8, bend: 0.14 + 0.05 * sin(time * 25), slack: 0.04, shot: toward(bob, 0.55) };
        },
        fight(dt, time) {
            const { fight, fish } = run, { p } = fight, ice = hole.visible;
            // Onde há água nesta direção: o peixe sai na beira de cá e não passa da de lá.
            if (!ice && !(abs(run.angle - run.seen) < 0.02)) {
                let first = 0, last = 0; run.seen = run.angle;
                for (let d = 0.6; d < 11; d += 0.1) if (openWater(water, player.x + sin(run.angle) * d, player.z + cos(run.angle) * d, 0.9)) { first ||= d; last = d; }
                if (first) { fight.land = max(1.25, first + 0.05); fight.far = max(fight.land + 0.4, min(run.far ??= fight.far, last)); }
            }
            const bolt = fightStep(fight, dt, held), dash = fight.dash > 0, tired = fight.wind < 0.18, { tension } = fight;
            if (bolt) { splash(bob, true); sfx('splash'); navigator.vibrate?.(35); if (!ice && p > 0.35 && random() < 0.55) run.jump = 0.7; }
            run.angle = fightAngle(fight, run.angle, home, dt, ice ? () => false : blocked);
            const was = { x: bob.x, z: bob.z }, ease = 1 - exp(-dt * 9), way = run.angle * 3;
            bob.x = mix(bob.x, ice ? hole.position.x + sin(way) * 0.16 : player.x + sin(run.angle) * fight.dist, ease);
            bob.z = mix(bob.z, ice ? hole.position.z + cos(way) * 0.12 : player.z + cos(run.angle) * fight.dist, ease);
            bob.y = -0.07 + sin(time * 20) * 0.02 * (dash ? 1.6 : 1);
            if (fish && ice) { const under = clamp((fight.dist - 1.2) * 0.7, 0, 1.7); fish.yaw = way + fight.swing * 1.3; fish.x = bob.x + sin(way) * under; fish.z = bob.z + cos(way) * under; } // nada por baixo do gelo
            else if (fish) {
                const moved = hypot(bob.x - was.x, bob.z - was.z) > 0.001 && dash, to = moved ? atan2(bob.x - was.x, bob.z - was.z) : atan2(bob.x - player.x, bob.z - player.z) + sin(time * 6) * 0.5;
                fish.yaw += turn(fish.yaw, to) * ease; fish.x = bob.x + sin(fish.yaw) * fish.length * 0.25; fish.z = bob.z + cos(fish.yaw) * fish.length * 0.25;
            }
            if ((run.drip -= dt) < 0) { run.drip = dash ? 0.035 : tired ? 0.06 : 0.12; mark(bob.x + (random() - 0.5) * 0.3, bob.z + (random() - 0.5) * 0.3, { size: dash ? 0.2 : 0.13, life: 0.5, grow: 1.8 }); if (random() < 0.25) mark(bob.x, bob.z, { ring: true, size: 0.25, life: 0.7, grow: 2.4 }); }
            // O peixe grande salta no meio da corrida.
            if (run.jump > 0 && fish) {
                const k = 1 - max(0, run.jump -= dt) / 0.7;
                run.leap ||= fishThing(fish.model, fish.cm, group); fish.leaping = true;
                run.leap.position.set(bob.x, 4.6 * k * (1 - k) * (0.4 + 0.4 * min(p, 1)) - 0.1, bob.z); run.leap.rotation.set(0, run.angle + PI / 2, mix(0.9, -0.9, k));
                if (run.jump <= 0) { drop('leap'); fish.leaping = false; splash(bob, true); sfx('splash'); }
            }
            face(yaw() + turn(yaw(), run.angle) * (1 - exp(-dt * 3)));
            if (held || dash) { if ((run.tick -= dt * (held && dash ? 0.5 : 1)) < 0) { run.tick = held ? 0.075 : 0.045; sfx('reel', { fast: !held }); } }
            if (tension > 0.78 && (run.creak -= dt) < 0) { run.creak = 0.22; sfx('creak', { pull: tension }); navigator.vibrate?.(25); }
            ui.tension(tension);
            const shake = tension > 0.75 ? sin(time * 48) * 2.2 : 0;
            if (fight.end === 'landed') land(); else if (fight.end === 'snapped') { if (!run.prize) spendBait(); lose('A linha arrebentou!'); } else if (fight.end) lose(run.prize ? 'A garrafa se soltou!' : 'O peixe se soltou!');
            return {
                swing: -14 - 26 * tension + shake, pitch: REST + 34 + 16 * tension + shake, bend: 0.1 + 0.72 * clamp(tension, 0, 1.1), slack: 0.3 * (1 - clamp(tension * 2.4)), pull: tension,
                shot: { ...toward(bob, 0.55), back: home, side: 0.68, pitch: 0.5, zoom: 0.37 } // a câmera fica parada na luta: quem vira é a pessoa
            };
        },
        reel() {
            const k = smooth(t / 0.55);
            bob.lerpVectors(from, end.copy(tip).setY(tip.y - 0.3), k); bob.y += sin(k * PI) * 0.3;
            if (t > 0.55) stance();
            return { pitch: REST + 30 * sin(clamp(t / 0.5) * PI), slack: 0.05 };
        },
        land(dt, time, deck) {
            const k = clamp(t / 0.5), { object } = run;
            hand.set(player.x + player.dir.x * 0.8, deck + 1.2, player.z + player.dir.z * 0.8);
            bob.lerpVectors(from, hand, smooth(k)); bob.y += 2.8 * k * (1 - k);
            object.position.copy(bob); object.rotation.set(sin(time * 28) * 0.4, yaw() + PI / 2, sin(time * 22) * 0.35);
            if (k >= 1) show();
            return { swing: -40 * sin(min(1, k * 1.15) * PI * 0.5), pitch: REST + 52 * smooth(k * 2), bend: 0.5 * (1 - k), slack: 0.03 };
        },
        show(dt, time, deck) {
            // Vira para a câmera com o peixe nas mãos.
            const { object, back } = run, now = yaw() + turn(yaw(), ctx.cam.yaw - 0.35) * (1 - exp(-dt * 7));
            face(now); player.char.carry?.(object ? { empty: true } : null);
            if (t > 0.12 && player.char.hands?.(hand)) hand.set(hand.x + sin(now) * 0.11, hand.y + 0.04, hand.z + cos(now) * 0.11); else hand.set(player.x + sin(now) * 0.4, deck + 0.9, player.z + cos(now) * 0.4);
            if (object) {
                object.position.lerp(hand, 1 - exp(-dt * (phase === 'gift' ? 7 : 16))); object.rotation.set(0, now + object.userData.face, t < 1 ? sin(t * 30) * 0.22 * (1 - t) : 0);
                object.scale.setScalar(object.userData.size * (1 + 0.1 * smooth(t * 5)));
            }
            if (t > run.until) putAway();
            return { free: true, shot: { x: player.x, z: player.z, back: back + PI, side: 0, pitch: 0.3, zoom: 0.27, quick: true } };
        },
        gift: (dt, time, deck) => steps.show(dt, time, deck),
        lost() { if (t > 1) stance(); return { pitch: REST + 20 * (1 - smooth(t / 0.4)) }; }
    };

    const update = (dt, time) => {
        marks.update(dt);
        const lake = ctx.waters.find(w => w.here() && hypot(w.x - player.x, w.z - player.z) < NEAR_LAKE);
        group.visible = !!lake;
        if (lake) { stock(lake); shoal.update(dt, bob); drawShoal(time); }
        if (phase === 'off') return;
        if (!ctx.allowed() || !player.char?.rod || !water.here()) { leave(); return; }
        if (ctx.paused()) return;
        t += dt; if (held) holdT += dt;
        const drawn = phase, pose = steps[phase](dt, time, water.deck?.(player) || 0) || {};
        if (phase === 'off') return; // o presente já foi guardado
        if (phase === 'bite' || phase === 'fight') run.prize?.follow(bob);
        aim.swing = pose.swing || 0; aim.pitch = pose.pitch ?? REST + sin(time * 1.7) * 1.2; aim.level = rodLevel(own().inv); aim.pull = pose.pull || 0;
        player.char.rod(phase === 'show' || pose.free ? null : aim);
        bend = mix(bend, pose.bend || 0, 1 - exp(-dt * 16));
        if (!bender.bend(player.char.rodProp, line.visible ? bob : end.set(player.x + player.dir.x * 3, 0, player.z + player.dir.z * 3), bend, tip)) player.char.rodTip?.(tip);
        if (line.visible) {
            end.copy(bob); if (float.visible) end.y += FLOAT_TOP;
            line.draw(tip, end, pose.slack ?? 0.34, camera.position); line.tint(aim.pull, icy());
        }
        float.position.copy(bob); float.rotation.set(drawn === 'bite' ? 0.35 : drawn === 'fight' ? 0.5 : sin(time * 1.9) * 0.08, 0, drawn === 'bite' ? sin(time * 30) * 0.2 : cos(time * 1.6) * 0.1);
        look(dt, pose.shot || ahead(1.7));
    };

    // Segurar e soltar valem no botão de ação, na tela, no E, no Enter e no espaço.
    const KEYS = ['KeyE', 'Enter', 'Space'];
    let pressedAt = -Infinity;
    const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    const onDown = e => {
        if (phase === 'off' || ctx.paused() || e.button > 0 || !e.target.closest?.('.recanto-action, .recanto-canvas-host')) return;
        stop(e); pressedAt = performance.now();
        if (held) return; // o outro dedo não atrapalha
        finger = e.pointerId;
        try { e.target.setPointerCapture?.(finger); } catch (_) { /* ponteiro já solto */ }
        press();
    };
    const onUp = e => { if (held && e.pointerId === finger) { if (e.type === 'pointerup') stop(e); finger = null; release(); } };
    const onClick = e => { if (e.target.closest?.('.recanto-action') && (phase !== 'off' || performance.now() - pressedAt < 400)) stop(e); };
    const onKey = e => {
        if (!KEYS.includes(e.code) || phase === 'off' || ctx.paused() || e.target.closest?.('input, textarea, button:focus-visible')) return;
        stop(e);
        if (e.type === 'keyup') release(); else if (!e.repeat && !held) { finger = null; press(); }
    };
    const onBlur = () => { if (!held) return; held = false; if (phase === 'aim') stance(); };
    const onMenu = e => { if (held) e.preventDefault(); }; // dedo parado no celular não abre menu
    const events = [['contextmenu', onMenu], ['pointerdown', onDown], ['pointerup', onUp], ['pointercancel', onUp], ['click', onClick], ['keydown', onKey], ['keyup', onKey], ['blur', onBlur]];
    events.forEach(([name, listen]) => window.addEventListener(name, listen, true));

    const LABEL = { stance: ['water', 'Segure para lançar'], aim: ['water', 'Solte para lançar'], wait: ['line', 'Recolher a linha'], bite: ['bite', 'Fisgar!'] };
    const button = (kind, label, at, icon = 'ph-fish') => ({ kind, label, icon, at, visitOk: true, anim: null, run() {} }); // quem aperta é onDown/onKey
    const cents = value => Math.round(value * 100) / 100;
    return {
        update, leave, give, receive,
        // O personagem não anda: o direcional só mira (steer). walkAway: andar com a linha parada guarda a vara (ou o peixe que ganhou).
        get grab() { return !['off', 'stance', 'wait'].includes(phase) && !(phase === 'gift' && t > 1.2); },
        set steer(x) { steer = x; },
        walkAway() { if (['stance', 'wait', 'gift'].includes(phase)) leave(); },
        get center() { return view; },
        get busy() { return phase !== 'off'; },
        // Perto da água, oferece pescar. null: nada a ver com pesca aqui.
        action() {
            if (phase === 'off') return lakeside() ? { ...button('water', 'Pescar'), run: start } : null;
            if (phase === 'fight') {
                const { dash, p, tension } = run.fight, at = { x: bob.x, z: bob.z, y: 0.9 };
                return dash > 0 && p > 0.12 && tension > 0.5 ? button('bite', 'Solte!', at, 'ph-hand-palm') : button('water', held ? 'Puxando…' : dash > 0 ? 'Espere ele cansar' : 'Segure para puxar', at);
            }
            const [kind, label] = LABEL[phase] || [];
            if (!kind) return { kind: 'idle', label: '', disabled: true, visitOk: true };
            return button(kind, label, phase === 'wait' || phase === 'bite' ? { x: bob.x, z: bob.z, y: 0.75 } : { x: player.x, z: player.z, y: 2.15 });
        },
        // O que o par vê (live-fishing.js).
        livePose() {
            if (phase === 'off') return null;
            const { fish, got, object, leap } = run, at = object?.position || (line.visible ? bob : player.char.group.position), prey = phase === 'fight' && fish;
            return {
                bob: at.toArray().map(cents), swing: Math.round(aim.swing), pitch: Math.round(aim.pitch), rod: aim.level, shown: line.visible, got: object ? got.id : '',
                ...(object && got.cm ? { cm: got.cm } : {}), ...(phase === 'fight' ? { pull: cents(clamp(run.fight.tension, 0, 2)) } : {}),
                ...(prey ? { prey: { id: fish.id, cm: fish.cm, at: (leap ? leap.position.toArray() : [fish.x, SURFACE, fish.z]).map(cents), yaw: cents(turn(0, fish.yaw)) } } : {})
            };
        },
        // Caixa de pesca.
        box: { show(id) { if (phase !== 'stance' && !ui.open) return; if (!ui.open) sfx('open'); ui.show(id); }, close() { ui.close(); sfx('close'); }, bait: id => ui.choose(id), rod: level => ui.buy(level), get open() { return ui.open; } },
        get state() { return { phase, t, held, power, fight: run.fight, fish: run.fish, got: run.got, heavy: run.heavy, bait: ui.bait }; },
        debug: { press, release, bob, tip, get shoal() { return shoal; }, get run() { return run; } },
        dispose() { events.forEach(([name, listen]) => window.removeEventListener(name, listen, true)); leave(); ui.dispose(); bender.dispose(); line.dispose(); clearWater(group); }
    };
}
