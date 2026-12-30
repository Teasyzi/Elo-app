// Recanto do Elo · Akai Ville (bloco E3): a vila, uma área separada da fazenda.
//
// Fica na mesma cena, longe da fazenda (VILA_ORIGIN, além da neblina e do alcance da câmera): entrar é
// trocar a posição do jogador, os limites e as colisões, com uma transição curta. Os prédios e a praça são
// montados em town.js, com modelos do Blender carregados só na primeira ida.
//
// Na vila: praça com fogueira, feira e mural (vila-feira.js), a barraca de peixe (fish-stall.js), moradores (E4),
// Trio da Colheita na estalagem (E5), pesca no píer e memória no gazebo (E6), interiores fechados e cantinho de fotos (E9).
// À noite as janelas acendem e a fogueira ilumina a praça; o sino toca às 6h, 12h e 18h.

import * as THREE from 'three';
import { VILLAGE_HALF as HALF } from './outskirts.js';
import { buildTrails } from './trails.js';
import { VILLAGE_PIER, pierHeight } from './pier.js';
import { createWater } from './water.js';
import { createGround } from './ground.js';
import { loadVilaAssets } from './world-assets.js';
import { TOWN_ROADS, buildTown } from './town.js';
import { fenceLine, fitLine, paintedText, thing, things } from './things.js';
import { recantoClockLabel } from '../../shared/recanto.js';
import { VILA_NAME, cleanVila, recantoFeiraDay, recantoMuralWeek } from '../../shared/recanto-vila.js';
import { RECANTO_TRIO_DAILY_CAP } from '../../shared/recanto-trio.js';
import { VILA_BEDS, VILA_PLACES } from '../../shared/recanto-vila-rotina.js';
import { createVillagerTalks } from './vila-conversas.js';
import { createVillagers } from './vila-moradores.js';
import { esconder, mostrar } from './balcao.js';
import { createFishStall } from './fish-stall.js';
import { createFeira } from './vila-feira.js';
import { createVilaGames } from './vila-jogos.js';

export const VILA_ORIGIN = { x: 0, z: 170 };

// Pontos (coordenadas da vila; somadas a VILA_ORIGIN).
const SPOTS = {
    gate: { x: 0, z: 16.2, r: 2.6 }, // a volta já aparece antes do portão, que esconde quem está embaixo dele
    feira: { x: 6.1, z: 1, r: 2.5 },
    mural: { x: 2.4, z: 10.6, r: 1.8 },
    inn: { x: 0, z: -5, r: 1.8 },
    fishing: { x: -7.9, z: 13.3, r: 2.2 },
    memory: { x: -9.6, z: -0.9, r: 2 },
    photo: { x: 7, z: 10.2, r: 3.2 }
};
// Palco das fotos: onde a pessoa fica (à frente do centro) e a altura do piso.
export const PHOTO_STAGE = { z: 0.95, y: 0.168 };
export const VILA_SPAWN = { x: VILA_ORIGIN.x, z: VILA_ORIGIN.z + 12.4 }; // longe do portão, que fica entre a câmera e quem chega

// Portão da fazenda: no fim da estrada principal (lado leste).
export const FARM_GATE = { x: 21.6, z: -1.6, r: 1.9 };
const GATE_FACE = 0.065; // frente da tábua do nome (vila_gate, em scripts/blender/farm_things.py)

// Calçada ou estrada? É por onde os moradores preferem andar.
const PLAZA = { x: 0, z: 2, r: 6.8 };
const onRoad = (x, z) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r || TOWN_ROADS.some(({ line, w }) => line.slice(1).some(([bx, bz], i) => {
    const [ax, az] = line[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < w / 2;
}));

// Portão da vila (dos dois lados): o nome e o fio vermelho embaixo (o "akai ito"), pintados na placa.
const makeGate = label => {
    const g = new THREE.Group();
    thing('VilaGate', { group: g, seeThrough: true });
    [0, Math.PI].forEach(turn => {
        const text = paintedText(2.2, 0.66, 240, (c, w, h) => {
            fitLine(c, label, 104, w * 0.9, 800, "Georgia, 'Times New Roman', serif");
            c.fillStyle = '#4a2417'; c.fillText(label, w / 2, h * 0.43);
            c.strokeStyle = '#d62839'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath();
            c.moveTo(w * 0.2, h * 0.84); c.bezierCurveTo(w * 0.4, h * 0.95, w * 0.6, h * 0.72, w * 0.8, h * 0.84); c.stroke();
        });
        text.position.set(0, 2.25, turn ? -GATE_FACE : GATE_FACE); text.rotation.y = turn;
        g.add(text);
    });
    return g;
};

const pushOut = (player, c, R) => {
    if (c.type === 'circle') {
        const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz), min = c.r + R;
        if (d < min && d > 0.0001) { player.x = c.x + dx / d * min; player.z = c.z + dz / d * min; }
        return;
    }
    if (c.type === 'turned') { // caixa girada: resolve no giro dela e volta
        const k = Math.cos(c.rot), s = Math.sin(c.rot), dx = player.x - c.x, dz = player.z - c.z, p = { x: dx * k - dz * s, z: dx * s + dz * k };
        pushOut(p, { minX: -c.hx, maxX: c.hx, minZ: -c.hz, maxZ: c.hz }, R);
        player.x = c.x + p.x * k + p.z * s; player.z = c.z - p.x * s + p.z * k;
        return;
    }
    const minX = c.minX - R, maxX = c.maxX + R, minZ = c.minZ - R, maxZ = c.maxZ + R;
    if (player.x > minX && player.x < maxX && player.z > minZ && player.z < maxZ) {
        const pushes = [[player.x - minX, 'x', minX], [maxX - player.x, 'x', maxX], [player.z - minZ, 'z', minZ], [maxZ - player.z, 'z', maxZ]];
        pushes.sort((a, b) => a[0] - b[0]);
        player[pushes[0][1]] = pushes[0][2];
    }
};

// ctx: { scene, worldGet(pack, name), save, invCount, invAdd, persist, updateCoins, sfx, toast,
//        escapeText, clockNow, progressOrder, makeInstanced, camYaw(), root (para os modais) }
export function createVila(ctx) {
    const { scene } = ctx;
    const O = VILA_ORIGIN;
    const group = new THREE.Group();
    group.position.set(O.x, 0, O.z);
    group.visible = false;
    scene.add(group);
    const colliders = [];
    let fireLight = null, photoStool = null, ground = null, water = null, town = null, stall = null;
    const villagers = createVillagers({ ctx, group, origin: O, talks: () => talks });
    let built = false, loading = null, disposed = false;

    // Portão do lado da fazenda (sempre presente).
    const farmGate = makeGate(VILA_NAME);
    farmGate.position.set(FARM_GATE.x + 0.9, 0, FARM_GATE.z);
    farmGate.rotation.y = Math.PI / 2;
    scene.add(farmGate);
    const farmColliders = [
        { type: 'circle', x: FARM_GATE.x + 0.9, z: FARM_GATE.z - 1.5, r: 0.3 },
        { type: 'circle', x: FARM_GATE.x + 0.9, z: FARM_GATE.z + 1.5, r: 0.3 }
    ];

    const W = (x, z) => ({ x: O.x + x, z: O.z + z });
    const build = assets => {
        if (disposed) return;
        // Chão: grama, praça de pedra, caminhos de terra e o lago.
        ground = createGround({ x: O.x, z: O.z, half: HALF, size: HALF * 2 + 100 });
        group.add(ground.mesh);
        buildTrails(group, ground, colliders, O);
        const shapes = TOWN_ROADS.map(r => ({ kind: 'earth', line: r.line.map(([x, z]) => [O.x + x, O.z + z]), w: r.w }));
        ground.set('vila', [...shapes, { kind: 'cobble', x: O.x + PLAZA.x, z: O.z + PLAZA.z, rx: PLAZA.r }, { kind: 'sand', x: O.x - 11, z: O.z + 15, rx: 4.95 }]);
        water = createWater({ x: -11, z: 15, rx: 4.2, rz: 4.2 });
        group.add(water.mesh);
        colliders.push({ type: 'circle', lake: true, x: O.x - 11, z: O.z + 15, r: 3.9 });

        // Prédios, praça, mural e cantinho de fotos. O mato não nasce onde se passa, se conversa ou se joga.
        const keep = [...Object.values(SPOTS).map(p => [p.x, p.z, 1.2]), ...Object.values(VILA_PLACES).map(({ at }) => [...at, 0.8]), ...VILA_BEDS.map(at => [...at, 0.9])];
        town = buildTown({ group, assets, colliders, origin: O, photo: { ...SPOTS.photo, y: PHOTO_STAGE.y, stand: PHOTO_STAGE.z }, half: HALF, keep });
        photoStool = town.photoStool;
        stall = createFishStall(group);

        // Mesma escala de água e madeira usada na fazenda.
        thing('Pier', { ...VILLAGE_PIER, group });
        thing('Rowboat', { x: -12.4, z: 16, rotY: 0.6, group });

        // Portão de volta.
        const gate = makeGate('Fazenda');
        gate.position.set(0, 0, 18.4);
        group.add(gate);
        // Cerca no sul (dos dois lados do portão) e árvores em volta.
        const posts = [], rails = [];
        [[-19.2, -15.8], [-6.2, -1.9], [1.9, 19.2]].forEach(([a, b]) => fenceLine(posts, rails, a, 18.6, b, 18.6));
        things('FencePost', posts, group); things('FenceRail', rails, group);
        const trees = ['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_3'];
        let seed = 77;
        const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        const treeItems = new Map();
        for (let k = 0; k < 70; k++) {
            const a = rand() * Math.PI * 2, d = HALF + 2 + rand() * 8;
            // Contorno quadrado deixa os quatro cantos do circuito livres.
            const radius = d / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
            const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
            if ((z > HALF && Math.abs(x) < 4) || Math.hypot(x + 11, z - 15) < 6) continue; // portão e lago
            const name = trees[Math.floor(rand() * trees.length)];
            if (!treeItems.has(name)) treeItems.set(name, []);
            treeItems.get(name).push({ x: O.x + x, z: O.z + z, height: 3.6 + rand() * 2.4, rotY: rand() * 6 });
        }
        treeItems.forEach((items, name) => {
            const model = ctx.worldGet?.('nature', name);
            if (!model) return;
            const inst = ctx.makeInstanced(model, items.length);
            inst.setItems(items);
            inst.meshes.forEach(m => { m.castShadow = true; });
            scene.add(inst.group);
            group.userData.trees = [...(group.userData.trees || []), inst.group];
        });

        // Luz da fogueira (só à noite aparece de verdade).
        fireLight = new THREE.PointLight('#ff9a3c', 0, 14, 1.6);
        group.add(fireLight);
        built = true;
        villagers.build({ colliders, half: HALF - 0.4, road: onRoad });
    };

    const ensure = () => {
        if (built || disposed) return Promise.resolve();
        if (!loading) loading = loadVilaAssets().then(build).catch(error => { loading = null; throw error; });
        return loading;
    };

    // ---------- Estado e regras ----------
    const vilaState = () => {
        const week = recantoMuralWeek(ctx.clockNow());
        const v = ctx.save.vila = cleanVila(ctx.save.vila);
        if (v.w !== week) {
            v.w = week; v.p = Array(3).fill(0); v.c = Array(3).fill(0);
        }
        ctx.save.vila = v;
        return v;
    };
    // ---------- Modais ----------
    let open = '';
    const modal = () => ctx.root.querySelector('[data-recanto="vila"]');
    ctx.root.insertAdjacentHTML('beforeend', '<div class="recanto-photo-overlay is-hidden" data-recanto="photoMode"></div>');
    const photo = { open: false, clean: false, pose: 'smile', frame: 'full' };
    const setStool = seat => {
        if (!photoStool) return;
        photoStool.visible = !!seat;
        if (seat) { photoStool.scale.y = seat.height; photoStool.position.z = PHOTO_STAGE.z - seat.back; }
    };
    const photoPoses = [['smile', '🙂 Sorriso'], ['wave', '👋 Acenar'], ['sit', '🪑 Sentado']];
    const photoFrames = [['full', 'Corpo todo'], ['portrait', 'Retrato'], ['close', 'Rosto']];
    const renderPhoto = () => {
        const el = ctx.root.querySelector('[data-recanto="photoMode"]');
        if (!el) return;
        if (!photo.open) { el.classList.add('is-hidden'); return; }
        if (photo.clean) {
            el.innerHTML = '<button class="recanto-photo-restore" data-click="recantoPhotoClean()" aria-label="Mostrar controles da foto"><i class="ph-bold ph-sliders-horizontal"></i></button>';
        } else {
            const buttons = (items, current, fn) => items.map(([id, label]) => `<button class="recanto-pill ${current === id ? 'is-active' : ''}" data-click="${fn}('${id}')">${label}</button>`).join('');
            el.innerHTML = `<div class="recanto-photo-controls">
                <div class="recanto-photo-heading"><div><p class="recanto-eyebrow">AKAI VILLE</p><b>📸 Cantinho de fotos</b></div><button class="recanto-btn is-small" data-click="recantoPhotoClose()" aria-label="Sair do modo foto"><i class="ph-bold ph-x"></i></button></div>
                <small class="recanto-photo-label">Pose</small><div class="recanto-pills">${buttons(photoPoses, photo.pose, 'recantoPhotoPose')}</div>
                <small class="recanto-photo-label">Enquadramento</small><div class="recanto-pills">${buttons(photoFrames, photo.frame, 'recantoPhotoFrame')}</div>
                <div class="recanto-photo-footer"><small>Use a captura de tela do aparelho para guardar a foto.</small><button class="recanto-pill" data-click="recantoPhotoClean()"><i class="ph-bold ph-eye-slash"></i> Limpar tela</button></div>
            </div>`;
        }
        el.classList.toggle('is-clean', photo.clean);
        el.classList.remove('is-hidden');
    };
    const openPhoto = () => { close(); photo.open = true; photo.clean = false; photo.pose = 'smile'; photo.frame = 'full'; ctx.root.classList.add('is-photo-mode'); ctx.root.classList.remove('is-photo-clean'); renderPhoto(); };
    const closePhoto = () => { if (!photo.open) return; photo.open = false; photo.clean = false; setStool(null); ctx.root.classList.remove('is-photo-mode', 'is-photo-clean'); renderPhoto(); };
    const photoPose = (id, seat = null) => { if (photoPoses.some(([key]) => key === id)) { photo.pose = id; setStool(id === 'sit' ? seat : null); renderPhoto(); } };
    const photoFrame = id => { if (photoFrames.some(([key]) => key === id)) { photo.frame = id; renderPhoto(); } };
    const togglePhotoClean = () => { if (!photo.open) return; photo.clean = !photo.clean; ctx.root.classList.toggle('is-photo-clean', photo.clean); renderPhoto(); };
    const render = () => {
        const el = modal();
        if (!el) return;
        if (!open || open === 'npc') { esconder(el); return; } // a conversa tem a caixa dela (conversa.js)
        if (open === 'trio' || open === 'memory') { games.draw(open); return; }
        if (open === 'feira' || open === 'mural') mostrar(el, open === 'feira' ? feira.page() : feira.mural());
    };
    const show = which => { open = which; if (which === 'feira') feira.open(); ctx.sfx('open'); render(); };
    const close = () => {
        const was = open;
        if (open) { open = ''; ctx.sfx('close'); if (was === 'npc') talks.stop(); games.leave(was); render(); }
        closePhoto();
    };

    const feira = createFeira(ctx, { state: vilaState, el: modal, redraw: render });

    // Jogos da vila (vila-jogos.js): pagam até o limite do dia, somado.
    const today = () => { const v = vilaState(), day = recantoFeiraDay(ctx.clockNow()); if (v.td !== day) { v.td = day; v.tc = 0; } return v; };
    const gameLeft = () => Math.max(0, RECANTO_TRIO_DAILY_CAP - today().tc);
    const payGame = base => {
        const v = today(), paid = Math.min(base, Math.max(0, RECANTO_TRIO_DAILY_CAP - v.tc));
        v.tc += paid;
        if (paid) { ctx.save.coins += paid; ctx.save.stats.earned += paid; ctx.updateCoins(); }
        ctx.sfx(paid ? 'orderDone' : 'select'); ctx.persist();
        return paid;
    };
    const games = createVilaGames({ modal, sfx: ctx.sfx, toast: ctx.toast, isOpen: id => open === id, left: gameLeft, pay: base => { talks.track('play'); return payGame(base); } });
    const talks = createVillagerTalks({
        ctx, villagers, state: vilaState, origin: O, today: () => recantoFeiraDay(ctx.clockNow()), season: () => recantoMuralWeek(ctx.clockNow()) % 4,
        hour: () => Number(recantoClockLabel(ctx.clockNow()).slice(0, 2)), onOpen: () => { open = 'npc'; ctx.sfx('open'); render(); }, onClose: () => close()
    });

    // ---------- Ações (no lugar do que a fazenda oferece) ----------
    const near = (player, s) => Math.hypot(player.x - (O.x + s.x), player.z - (O.z + s.z)) < s.r;
    const action = (player, { leave, owner }) => {
        const at = s => W(s.x, s.z);
        if (near(player, SPOTS.gate)) return { kind: 'vila', label: owner ? `Voltar para a fazenda de ${owner}` : 'Voltar para a fazenda', icon: 'ph-house-line', at: at(SPOTS.gate), run: leave };
        // Quem está parado vem antes do lugar; quem só está passando, depois.
        const talkTo = npc => npc && { kind: 'vila', label: `${npc.person.emoji} Falar com ${npc.person.name}`, icon: 'ph-chat-circle-dots', at: W(npc.x, npc.z), run: () => talks.start(npc.id, player) };
        const person = villagers.near(player);
        if (person) return talkTo(person);
        if (near(player, SPOTS.feira)) return { kind: 'vila', label: 'Feira 🧺', icon: 'ph-storefront', at: at(SPOTS.feira), run: () => show('feira') };
        if (near(player, SPOTS.mural)) {
            const { ready } = feira;
            return { kind: 'vila', label: ready ? `Mural 📋 (${ready} pronta${ready > 1 ? 's' : ''})` : 'Mural da vila 📋', icon: 'ph-clipboard-text', at: at(SPOTS.mural), run: () => show('mural') };
        }
        if (near(player, SPOTS.photo)) return { kind: 'vila', label: 'Cantinho de fotos 📸', icon: 'ph-camera', at: at(SPOTS.photo), run: () => ctx.startPhoto?.(player) };
        if (near(player, SPOTS.memory)) return { kind: 'vila', label: 'Memória a dois 🃏', icon: 'ph-brain', at: at(SPOTS.memory), run: () => show('memory') };
        if (near(player, SPOTS.inn)) return { kind: 'vila', label: 'Trio da Colheita 🌾', icon: 'ph-game-controller', at: at(SPOTS.inn), run: () => show('trio') };
        return talkTo(villagers.near(player, true)) || null;
    };

    const deckAt = p => pierHeight(VILLAGE_PIER, p.x - O.x, p.z - O.z);
    const collide = (player, R) => {
        player.x = Math.max(O.x - HALF, Math.min(O.x + HALF, player.x));
        player.z = Math.max(O.z - HALF, Math.min(O.z + HALF, player.z));
        colliders.forEach(c => { if (!c.lake || !deckAt(player)) pushOut(player, c, R); });
        villagers.circles().forEach(c => pushOut(player, c, R));
    };

    // ---------- Dia e noite, fogo, sino ----------
    let lastHour = -1, flick = 0;
    const update = (dt, { night, active, hour, time, player }) => {
        if (!built) return;
        if (active) { water.update(time, night); town.update(dt, time, night, ctx.clockNow()); stall.update(recantoFeiraDay(ctx.clockNow())); }
        if (active) talks.signs(dt, time);
        villagers.update(dt, { active, time, player });
        if (fireLight) {
            flick += dt * 9;
            // No modo foto, à noite, a mesma luz vira o refletor do palco (uma luz a mais pesaria em toda a vila).
            const studio = photo.open && night;
            fireLight.color.set(studio ? '#ffe0bd' : '#ff9a3c');
            fireLight.position.set(studio ? SPOTS.photo.x + 1.1 : 0, studio ? 2.5 : 1.2, studio ? SPOTS.photo.z + 3.6 : 2);
            if (studio) fireLight.intensity = 16;
            else fireLight.intensity = active ? (night ? 26 : 4) * (0.85 + Math.sin(flick) * 0.08 + Math.sin(flick * 2.3) * 0.06) : 0;
        }
        // O sino da torre toca às 6h, ao meio-dia e às 18h (hora do jogo).
        if (active && hour !== lastHour) {
            if (lastHour >= 0 && (hour === 6 || hour === 12 || hour === 18)) { ctx.sfx('bell'); town.ring(); }
            lastHour = hour;
        }
        if (!active) lastHour = -1;
    };

    return {
        group, colliders, farmColliders, farmGate, SPOTS, ensure, deckAt, villagers,
        get built() { return built; },
        setActive(on) { group.visible = on; if (on) villagers.replace(); (group.userData.trees || []).forEach(t => { t.visible = on; }); if (!on) close(); },
        action, collide, update, render, close, feira,
        talk: talks.box, track: talks.track, missions: talks.active, missionOf: talks.missionOf, talkTo: talks.start,
        get stage() { return talks.stage; },
        games,
        openPhoto, closePhoto, photoPose, photoFrame, togglePhotoClean,
        get photoState() { return photo; },
        get open() { return open; },
        // Som do passo: pedra na praça, madeira no píer, terra e grama no resto.
        groundAt: p => {
            const x = p.x - O.x, z = p.z - O.z;
            if (Math.hypot(x, z - 2) < 6.9) return 'stone';
            return deckAt(p) ? 'wood' : 'grass';
        },
        nearFarmGate: player => Math.hypot(player.x - FARM_GATE.x, player.z - FARM_GATE.z) < FARM_GATE.r,
        dispose() {
            if (disposed) return;
            disposed = true;
            ground?.dispose();
            water?.dispose();
            town?.dispose();
            stall?.dispose();
            games.dispose();
            villagers.dispose();
            scene.remove(group, farmGate, ...(group.userData.trees || []));
        }
    };
}
