// Recanto do Elo · Akai Ville (bloco E3): a vila, uma área separada da fazenda.
//
// Fica na mesma cena, longe da fazenda (VILA_ORIGIN, além da neblina e do alcance da câmera): entrar é
// trocar a posição do jogador, os limites e as colisões, com uma transição curta. Os prédios e a praça são
// montados em town.js, com modelos do Blender carregados só na primeira ida.
//
// Na vila: praça com fogueira, feira (preço do dia), mural (encomendas da semana), moradores (E4),
// Trio da Colheita na estalagem (E5), pesca no píer e memória no gazebo (E6), interiores fechados e cantinho de fotos (E9).
// À noite as janelas acendem e a fogueira ilumina a praça; o sino toca às 6h, 12h e 18h.

import * as THREE from 'three';
import { VILLAGE_HALF as HALF } from './outskirts.js';
import { buildTrails } from './trails.js';
import { VILLAGE_PIER, pierHeight } from './pier.js';
import { createWater } from './water.js';
import { createGround } from './ground.js';
import { loadVilaAssets } from './world-assets.js';
import { FIRE, TOWN_ROADS, buildTown } from './town.js';
import { fenceLine, fitLine, paintedText, thing, things } from './things.js';
import { loadCharacter } from './character-gltf.js';
import { buildCharacter } from './character.js';
import { defaultRecantoLook } from './appearance.js';
import { RECANTO_CROPS, recantoClockLabel } from '../../shared/recanto.js';
import { productInfo } from '../../shared/recanto-animals.js';
import {
    RECANTO_VILLAGERS, RECANTO_VILLAGER_NIGHT, VILA_NAME, cleanVila, recantoFeiraDay, recantoFeiraDeals, recantoFeiraPrice, recantoMuralOrders, recantoMuralWeek, recantoVillagerRequest, recantoVillagerSlot
} from '../../shared/recanto-vila.js';
import { feiraBoost } from '../../shared/recanto-perks.js';
import {
    createRecantoTrio, playRecantoTrio, recantoTrioReward,
    RECANTO_TRIO_DAILY_CAP, RECANTO_TRIO_MOVES, RECANTO_TRIO_TILES
} from '../../shared/recanto-trio.js';

export const VILA_ORIGIN = { x: 0, z: 170 };

// Pontos (coordenadas da vila; somadas a VILA_ORIGIN).
const SPOTS = {
    gate: { x: 0, z: 17.6, r: 1.9 },
    feira: { x: 6.1, z: 1, r: 2.5 },
    mural: { x: 2.4, z: 10.6, r: 1.8 },
    inn: { x: 0, z: -5, r: 1.8 },
    fishing: { x: -7.9, z: 13.3, r: 2.2 },
    memory: { x: -9.6, z: -0.9, r: 2 },
    photo: { x: 7, z: 10.2, r: 3.2 }
};
// Palco das fotos: onde a pessoa fica (à frente do centro) e a altura do piso.
export const PHOTO_STAGE = { z: 0.95, y: 0.168 };
export const VILA_SPAWN = { x: VILA_ORIGIN.x, z: VILA_ORIGIN.z + 15.6 };

// Portão da fazenda: no fim da estrada principal (lado leste).
export const FARM_GATE = { x: 21.6, z: -1.6, r: 1.9 };
const GATE_FACE = 0.065; // frente da tábua do nome (vila_gate, em scripts/blender/farm_things.py)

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
//        escapeText, clockNow, progressOrder, makeInstanced, root (para os modais) }
export function createVila(ctx) {
    const { scene } = ctx;
    const O = VILA_ORIGIN;
    const group = new THREE.Group();
    group.position.set(O.x, 0, O.z);
    group.visible = false;
    scene.add(group);
    const colliders = [];
    let fireLight = null, photoStool = null, ground = null, water = null, town = null;
    const villagers = RECANTO_VILLAGERS.map(person => ({
        person, character: null, placed: false, x: person.spots[0][0], z: person.spots[0][1], yaw: 0,
        idleFor: 0, nextGesture: 6 + Math.random() * 10
    }));
    let villagersLoading = false, disposed = false;

    const makeVillagerNameplate = person => {
        const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 96;
        const g = canvas.getContext('2d');
        g.fillStyle = 'rgba(15,23,42,.78)'; g.beginPath(); g.roundRect(8, 8, 368, 80, 34); g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 44px system-ui, sans-serif';
        g.fillText(`${person.emoji} ${person.name}`, 192, 48);
        const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
        sprite.scale.set(1.28, 0.32, 1); sprite.position.y = 2.03; sprite.renderOrder = 5;
        return sprite;
    };
    const loadVillagers = () => {
        if (villagersLoading) return;
        villagersLoading = true;
        const queue = [...villagers];
        const loadOne = async npc => {
            const p = npc.person;
            const look = { ...defaultRecantoLook(), body: p.body, skin: p.skin, hair: p.hair, hairColor: p.hairColor, top: p.top, topColor: p.topColor,
                facialHair: p.facialHair || 'none', facialHairColor: p.facialHairColor || p.hairColor,
                glasses: p.glasses || 'none', glassesColor: p.glassesColor || '#1f2937' };
            let character;
            try { character = await loadCharacter(look); }
            catch (error) {
                console.warn(`Recanto: modelo de ${p.name} indisponível`, error);
                character = buildCharacter(look);
            }
            if (!character) return;
            if (disposed) { character.dispose(); return; }
            npc.character = character;
            character.group.position.set(npc.x, 0, npc.z);
            character.group.add(makeVillagerNameplate(p));
            group.add(character.group);
            character.group.visible = false;
        };
        const worker = async () => {
            while (queue.length && !disposed) await loadOne(queue.shift());
        };
        // Limita o decode simultâneo de modelos na primeira ida à vila; cinco pessoas carregando
        // cabeça, roupa e animações ao mesmo tempo causavam picos no notebook.
        Promise.all([worker(), worker()]).finally(() => { villagersLoading = false; });
    };
    let built = false, loading = null;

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
        // Chão: grama, praça de pedra, caminhos de terra e o lago.
        ground = createGround({ x: O.x, z: O.z, half: HALF, size: HALF * 2 + 100 });
        group.add(ground.mesh);
        buildTrails(group, ground, colliders, O);
        const shapes = TOWN_ROADS.map(r => ({ kind: 'earth', line: r.line.map(([x, z]) => [O.x + x, O.z + z]), w: r.w }));
        ground.set('vila', [...shapes, { kind: 'cobble', x: O.x, z: O.z + 2, rx: 6.8 }, { kind: 'sand', x: O.x - 11, z: O.z + 15, rx: 4.95 }]);
        water = createWater({ x: -11, z: 15, rx: 4.2, rz: 4.2 });
        group.add(water.mesh);
        colliders.push({ type: 'circle', lake: true, x: O.x - 11, z: O.z + 15, r: 3.9 });

        // Prédios, praça, mural e cantinho de fotos. O mato não nasce onde se passa, se conversa ou se joga.
        const keep = [...Object.values(SPOTS).map(p => [p.x, p.z, 1.2]), ...RECANTO_VILLAGERS.flatMap(v => v.spots.map(([x, z]) => [x, z, 0.8]))];
        town = buildTown({ group, assets, colliders, origin: O, photo: { ...SPOTS.photo, y: PHOTO_STAGE.y, stand: PHOTO_STAGE.z }, half: HALF, keep });
        photoStool = town.photoStool;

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
        loadVillagers();
    };

    const ensure = () => {
        if (built) return Promise.resolve();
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
    const basePrice = key => (key.startsWith('prod:') ? productInfo(key)?.sellPrice : RECANTO_CROPS[key.slice(5)]?.sellPrice) || 0;

    const feiraPrice = (key, day) => recantoFeiraPrice(key, basePrice(key) * feiraBoost(ctx.save), day); // com a melhoria Boa de conversa

    // ---------- Modais ----------
    let open = '';
    let trioRun = null, trioMessage = '';
    let fishing = null, fishingTimer = null, fishingMessage = '';
    let memoryRun = null, memoryTimer = null, memoryMessage = '';
    const memoryTiles = ['🍓', '🐣', '🧀', '🐝', '🌻', '🥕', '🐄', '🍇'];
    const shuffleMemory = items => {
        const result = [...items];
        for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
        return result;
    };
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
        if (!open) { el.classList.add('is-hidden'); return; }
        const esc = ctx.escapeText;
        const day = recantoFeiraDay(ctx.clockNow());
        if (open === 'feira') {
            const deals = recantoFeiraDeals(day);
            const keys = Object.keys(ctx.save.inv).filter(k => (k.startsWith('crop:') || k.startsWith('prod:')) && ctx.invCount(ctx.save, k) > 0 && basePrice(k) > 0)
                .sort((a, b) => (deals[b.replace(/_gold$/, '')] || 1) - (deals[a.replace(/_gold$/, '')] || 1)); // ofertas do dia primeiro
            const tag = k => { const m = deals[k.replace(/_gold$/, '')]; return m > 1 ? `<span class="recanto-deal is-up">+${Math.round((m - 1) * 100)}%</span>` : m < 1 ? '<span class="recanto-deal is-down">−20%</span>' : ''; };
            const info = k => (k.startsWith('prod:') ? productInfo(k) : RECANTO_CROPS[k.slice(5)]);
            const rows = keys.map(k => {
                const it = info(k), n = ctx.invCount(ctx.save, k), price = feiraPrice(k, day);
                return `<div class="recanto-shop-row">
                    <span class="recanto-shop-emoji">${it.emoji}</span>
                    <div><b>${esc(it.name)} ${tag(k)}</b><small>você tem ${n} · 🪙 ${price} cada (caixa: ${basePrice(k)})</small></div>
                    <button class="recanto-pill is-active" data-click="recantoFeiraSell('${k}')">Vender ${n} · 🪙 ${price * n}</button>
                </div>`;
            }).join('');
            const today = Object.entries(deals).map(([k, m]) => { const it = info(k); return it ? `${it.emoji} ${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%` : ''; }).join(' · ');
            el.innerHTML = `<div class="recanto-modal-card recanto-shop">
                <div class="recanto-settings-head recanto-vila-head"><div><p class="recanto-eyebrow">Feira de ${esc(VILA_NAME)}</p><b>Preços de hoje</b><small class="recanto-muted">${esc(today)}</small></div>
                <button class="recanto-btn is-small" data-click="recantoVilaClose()"><i class="ph-bold ph-x"></i></button></div>
                <div class="recanto-shop-list">${rows || '<p class="recanto-muted">Nada para vender. Traga colheitas e produtos da fazenda!</p>'}</div>
            </div>`;
        } else if (open === 'mural') {
            const v = vilaState();
            const orders = recantoMuralOrders(v.w);
            const rows = orders.map((o, i) => {
                const have = ctx.invCount(ctx.save, o.key), got = Math.min(o.goal, v.p[i]), done = got >= o.goal, claimed = v.c[i] === 1;
                const btn = claimed ? '<span class="recanto-muted">Entregue ✓</span>'
                    : done ? `<button class="recanto-pill is-active" data-click="recantoMuralClaim(${i})">Receber 🪙 ${o.reward}</button>`
                        : `<button class="recanto-pill" ${have > 0 ? '' : 'disabled'} data-click="recantoMuralGive(${i})">Entregar${have > 0 ? ` ${Math.min(have, o.goal - got)}` : ''}</button>`;
                return `<div class="recanto-shop-row">
                    <span class="recanto-shop-emoji">${o.emoji}</span>
                    <div><b>${o.goal} ${esc(o.name.toLowerCase())}</b><small>${got}/${o.goal} entregues · você tem ${have} · prêmio 🪙 ${o.reward}</small></div>
                    ${btn}
                </div>`;
            }).join('');
            el.innerHTML = `<div class="recanto-modal-card recanto-shop">
                <div class="recanto-settings-head recanto-vila-head"><div><p class="recanto-eyebrow">Mural de ${esc(VILA_NAME)}</p><b>Encomendas da semana</b><small class="recanto-muted">Trocam na segunda. Dá para entregar aos poucos.</small></div>
                <button class="recanto-btn is-small" data-click="recantoVilaClose()"><i class="ph-bold ph-x"></i></button></div>
                <div class="recanto-shop-list">${rows}</div>
            </div>`;
        } else if (open === 'trio') {
            const v = vilaState();
            if (v.td !== day) { v.td = day; v.tc = 0; }
            const left = Math.max(0, RECANTO_TRIO_DAILY_CAP - v.tc);
            const board = trioRun ? trioRun.board.flatMap(row => row).map((id, i) => {
                const tile = RECANTO_TRIO_TILES[id];
                return `<button class="recanto-trio-tile ${trioRun.selected === i ? 'is-selected' : ''}" data-click="recantoTrioTap(${i})" aria-label="${tile.name}">${tile.emoji}</button>`;
            }).join('') : '';
            const round = trioRun ? `<div class="recanto-trio-stats"><b>🌾 ${trioRun.score} pontos</b><span>${trioRun.moves} movimentos</span></div>
                <div class="recanto-trio-board" role="group" aria-label="Tabuleiro do Trio da Colheita">${board}</div>
                <small class="recanto-trio-notice">${esc(trioRun.notice || 'Toque em duas peças vizinhas para formar uma linha de três.')}</small>
                <button class="recanto-pill" data-click="recantoTrioFinish()">Encerrar rodada e receber</button>`
                : `<p class="recanto-trio-result">${esc(trioMessage || `Você tem até ${left} moedas disponíveis hoje.`)}</p>
                <button class="recanto-pill is-active" data-click="recantoTrioStart()">Começar rodada · ${RECANTO_TRIO_MOVES} movimentos</button>`;
            el.innerHTML = `<div class="recanto-modal-card recanto-shop recanto-trio-card">
                <div class="recanto-settings-head recanto-vila-head"><div><p class="recanto-eyebrow">Estalagem de ${esc(VILA_NAME)}</p><b>🌾 Trio da Colheita</b><small class="recanto-muted">Combine 3 peças iguais · restam ${left} de ${RECANTO_TRIO_DAILY_CAP} moedas hoje</small></div>
                <button class="recanto-btn is-small" data-click="recantoVilaClose()" aria-label="Fechar"><i class="ph-bold ph-x"></i></button></div>
                ${round}
                <small class="recanto-trio-rules">12 trocas. A partir de 150 pontos: 50 moedas; com 300: 80. Limite diário compartilhado de 200.</small>
            </div>`;
        } else if (open === 'fishing') {
            const v = vilaState();
            if (v.td !== day) { v.td = day; v.tc = 0; }
            const left = Math.max(0, RECANTO_TRIO_DAILY_CAP - v.tc);
            const play = fishing ? `<div class="recanto-trio-stats"><b>🐟 ${fishing.catches}/3 peixes</b><span>${fishing.casts} arremessos</span></div>
                <p class="recanto-fishing-message">${esc(fishingMessage || (fishing.phase === 'bite' ? 'Agora! O peixe mordeu a isca!' : 'A boia está na água…'))}</p>
                <button class="recanto-pill ${fishing.phase === 'bite' ? 'is-active' : ''}" ${fishing.phase !== 'bite' ? 'disabled' : ''} data-click="recantoFishReel()">${fishing.phase === 'bite' ? 'Puxar a vara!' : 'Esperar a mordida…'}</button>
                <button class="recanto-pill" data-click="recantoFishFinish()">Encerrar pescaria</button>`
                : `<p class="recanto-trio-result">${esc(fishingMessage || `Faça três arremessos. Cada peixe vale 30 moedas; restam ${left} de ${RECANTO_TRIO_DAILY_CAP} hoje.`)}</p>
                <button class="recanto-pill is-active" data-click="recantoFishStart()">Lançar a isca 🎣</button>`;
            el.innerHTML = `<div class="recanto-modal-card recanto-shop recanto-trio-card">
                <div class="recanto-settings-head recanto-vila-head"><div><p class="recanto-eyebrow">Píer da ${esc(VILA_NAME)}</p><b>🎣 Pesca tranquila</b><small class="recanto-muted">Aguarde a mordida e puxe no momento certo</small></div>
                <button class="recanto-btn is-small" data-click="recantoVilaClose()" aria-label="Fechar"><i class="ph-bold ph-x"></i></button></div>
                ${play}<small class="recanto-trio-rules">Três tentativas. As moedas da pesca e do Trio compartilham o mesmo limite diário.</small>
            </div>`;
        } else if (open === 'memory') {
            const v = vilaState();
            if (v.td !== day) { v.td = day; v.tc = 0; }
            const left = Math.max(0, RECANTO_TRIO_DAILY_CAP - v.tc);
            const board = memoryRun ? memoryRun.board.map((emoji, i) => {
                const found = memoryRun.found.has(i), faceUp = found || memoryRun.revealed.includes(i);
                return `<button class="recanto-memory-tile ${faceUp ? 'is-open' : ''} ${found ? 'is-found' : ''}" data-click="recantoMemoryTap(${i})" aria-label="${faceUp ? emoji : 'carta virada'}">${faceUp ? emoji : '🌱'}</button>`;
            }).join('') : '';
            const play = memoryRun ? `<div class="recanto-memory-scores"><b class="${memoryRun.turn === 0 ? 'is-turn' : ''}">Jogador 1 · ${memoryRun.scores[0]} pares</b><b class="${memoryRun.turn === 1 ? 'is-turn' : ''}">Jogador 2 · ${memoryRun.scores[1]} pares</b></div>
                <p class="recanto-memory-turn">Vez do Jogador ${memoryRun.turn + 1}${memoryRun.locked ? ' · passe o aparelho' : ''}</p>
                <div class="recanto-memory-grid" role="group" aria-label="Jogo da memória com 8 pares">${board}</div>
                <button class="recanto-pill" data-click="recantoMemoryAbort()">Encerrar partida</button>`
                : `<p class="recanto-trio-result">${esc(memoryMessage || `Revezem no mesmo aparelho. O vencedor recebe 40 moedas; empate vale 20 para a fazenda. Restam ${left} de ${RECANTO_TRIO_DAILY_CAP} hoje.`)}</p>
                <button class="recanto-pill is-active" data-click="recantoMemoryStart()">Começar partida</button>`;
            el.innerHTML = `<div class="recanto-modal-card recanto-shop recanto-memory-card">
                <div class="recanto-settings-head recanto-vila-head"><div><p class="recanto-eyebrow">Gazebo de ${esc(VILA_NAME)}</p><b>🧠 Memória a dois</b><small class="recanto-muted">Encontrem os oito pares e alternem as jogadas</small></div>
                <button class="recanto-btn is-small" data-click="recantoVilaClose()" aria-label="Fechar"><i class="ph-bold ph-x"></i></button></div>
                ${play}<small class="recanto-trio-rules">As moedas recebidas compartilham o limite diário dos outros minigames.</small>
            </div>`;
        } else {
            const id = open.slice(4);
            const person = RECANTO_VILLAGERS.find(npc => npc.id === id);
            if (!person) { el.classList.add('is-hidden'); return; }
            const v = vilaState(), today = recantoFeiraDay(ctx.clockNow()), slot = recantoVillagerSlot(Number(recantoClockLabel(ctx.clockNow()).slice(0, 2)));
            const hearts = v.f[id] || 0;
            const heartBar = '♥'.repeat(hearts) + '♡'.repeat(5 - hearts);
            const request = recantoVillagerRequest(id, v.w), have = ctx.invCount(ctx.save, request.key);
            const requestDone = v.r[id] === v.w;
            const requestButton = requestDone ? '<span class="recanto-muted">Feito nesta semana ✓</span>'
                : `<button class="recanto-pill is-active" ${have < request.goal ? 'disabled' : ''} data-click="recantoNpcRequest('${id}')">Entregar ${request.goal} ${request.name.toLowerCase()} · 🪙 ${request.reward}</button>`;
            const giftDone = v.g[id] === today, giftLocked = giftDone || hearts >= 5;
            const gifts = Object.keys(ctx.save.inv || {})
                .filter(key => (key.startsWith('crop:') || key.startsWith('prod:')) && ctx.invCount(ctx.save, key) > 0)
                .sort((a, b) => Number(person.likes.includes(b)) - Number(person.likes.includes(a)))
                .slice(0, 4)
                .map(key => {
                    const item = key.startsWith('prod:') ? productInfo(key) : RECANTO_CROPS[key.slice(5)];
                    if (!item) return '';
                    const bonus = person.likes.includes(key) ? 2 : 1;
                    return `<button class="recanto-pill" ${giftLocked ? 'disabled' : ''} data-click="recantoNpcGift('${id}','${key}')">${item.emoji} ${esc(item.name)} · +${bonus} ♥</button>`;
                }).join('');
            const talked = v.t[id] === today;
            el.innerHTML = `<div class="recanto-modal-card recanto-shop recanto-villager-card">
                <div class="recanto-settings-head recanto-vila-head"><div><p class="recanto-eyebrow">${person.emoji} ${esc(person.role)} da vila</p><b>${esc(person.name)}</b><small class="recanto-muted">Amizade <span class="recanto-villager-hearts">${heartBar}</span></small></div>
                <button class="recanto-btn is-small" data-click="recantoVilaClose()"><i class="ph-bold ph-x"></i></button></div>
                <p class="recanto-villager-dialogue">“${esc(person.greetings[Math.min(slot, 2)])}”</p>
                <button class="recanto-pill ${talked ? '' : 'is-active'}" ${talked ? 'disabled' : ''} data-click="recantoNpcTalk('${id}')">${talked ? 'Já conversaram hoje' : hearts >= 5 ? 'Conversar' : 'Conversar · +1 amizade'}</button>
                <p class="recanto-settings-label">Pedido desta semana</p>
                <div class="recanto-shop-row"><span class="recanto-shop-emoji">${request.emoji}</span><div><b>${request.goal} ${esc(request.name.toLowerCase())}</b><small>Você tem ${have} · recompensa 🪙 ${request.reward} · amizade +2</small></div>${requestButton}</div>
                <p class="recanto-settings-label">Presente do dia</p>
                <div class="recanto-pills">${gifts || '<span class="recanto-muted">Traga colheitas ou produtos da fazenda.</span>'}</div>
                <p class="recanto-settings-note">${hearts >= 5 ? 'Amizade máxima alcançada.' : giftDone ? 'Você já deu um presente hoje.' : 'A pessoa gosta mais de alguns itens; o presente favorito rende mais amizade.'}</p>
            </div>`;
        }
        el.classList.remove('is-hidden');
    };
    const show = which => { open = which; ctx.sfx('open'); render(); };
    const stopFishing = () => { if (fishingTimer) clearTimeout(fishingTimer); fishingTimer = null; };
    const close = () => {
        const closingMemory = open === 'memory';
        if (open) { open = ''; ctx.sfx('close'); render(); }
        if (fishing) { stopFishing(); fishing = null; fishingMessage = 'Pescaria interrompida. Nenhum peixe desta rodada foi contabilizado.'; }
        if (closingMemory && memoryRun) { clearTimeout(memoryTimer); memoryTimer = null; memoryRun = null; memoryMessage = 'Partida encerrada sem prêmio.'; }
        closePhoto();
    };

    const trioStart = () => { trioMessage = ''; trioRun = createRecantoTrio(); ctx.sfx('select'); render(); };
    const trioFinish = () => {
        if (!trioRun) return;
        const score = trioRun.score, baseReward = recantoTrioReward(score), v = vilaState(), day = recantoFeiraDay(ctx.clockNow());
        if (v.td !== day) { v.td = day; v.tc = 0; }
        const reward = Math.min(baseReward, Math.max(0, RECANTO_TRIO_DAILY_CAP - v.tc));
        v.tc += reward;
        if (reward) { ctx.save.coins += reward; ctx.save.stats.earned += reward; }
        trioMessage = reward ? `Rodada encerrada · +${reward} 🪙 (${score} pontos). Restam ${RECANTO_TRIO_DAILY_CAP - v.tc} hoje.`
            : baseReward ? `Você fez ${score} pontos, mas já alcançou o limite de moedas de hoje.`
                : `Você fez ${score} pontos. Chegue a 150 para ganhar moedas.`;
        trioRun = null;
        ctx.sfx(reward ? 'claim' : 'select');
        if (reward) ctx.updateCoins();
        ctx.persist(); ctx.toast(trioMessage); render();
    };
    const trioTap = index => {
        if (!trioRun) return;
        const next = playRecantoTrio(trioRun, Number(index));
        if (next === trioRun) return;
        if (next.score > trioRun.score) ctx.sfx('claim');
        trioRun = next;
        if (trioRun.done) trioFinish(); else render();
    };
    const fishFinish = () => {
        if (!fishing) return;
        stopFishing();
        const catches = fishing.catches, baseReward = catches * 30, v = vilaState(), day = recantoFeiraDay(ctx.clockNow());
        if (v.td !== day) { v.td = day; v.tc = 0; }
        const reward = Math.min(baseReward, Math.max(0, RECANTO_TRIO_DAILY_CAP - v.tc));
        v.tc += reward;
        if (reward) { ctx.save.coins += reward; ctx.save.stats.earned += reward; ctx.updateCoins(); }
        fishingMessage = reward ? `Pescaria encerrada · ${catches} peixe${catches === 1 ? '' : 's'} · +${reward} 🪙.`
            : catches ? `Você pescou ${catches}, mas já alcançou o limite diário de moedas.` : 'Nenhum peixe desta vez. Tente de novo!';
        fishing = null;
        ctx.sfx(reward ? 'claim' : 'select');
        ctx.persist(); ctx.toast(fishingMessage); render();
    };
    const fishWait = () => {
        if (!fishing) return;
        fishing.phase = 'waiting'; render();
        fishingTimer = setTimeout(() => {
            fishingTimer = null;
            if (!fishing || open !== 'fishing') return;
            fishing.phase = 'bite'; fishingMessage = ''; ctx.sfx('bell'); render();
            fishingTimer = setTimeout(() => {
                fishingTimer = null;
                if (!fishing || open !== 'fishing') return;
                fishing.casts--; fishingMessage = 'A mordida passou. Vamos tentar outra vez.';
                if (fishing.casts <= 0) fishFinish(); else fishWait();
            }, 1150);
        }, 900 + Math.random() * 1900);
    };
    const fishStart = () => {
        if (fishing) return;
        fishingMessage = ''; fishing = { casts: 3, catches: 0, phase: 'waiting' };
        ctx.sfx('select'); fishWait();
    };
    const fishReel = () => {
        if (!fishing || fishing.phase !== 'bite') return;
        stopFishing(); fishing.catches++; fishing.casts--; fishingMessage = 'Boa! Você fisgou um peixe.'; ctx.sfx('claim');
        if (fishing.casts <= 0) fishFinish(); else fishWait();
    };
    const memoryStart = () => {
        const pairList = [...memoryTiles, ...memoryTiles];
        memoryRun = { board: shuffleMemory(pairList), found: new Set(), revealed: [], scores: [0, 0], turn: 0, locked: false };
        memoryMessage = ''; ctx.sfx('select'); render();
    };
    const memoryFinish = () => {
        if (!memoryRun) return;
        clearTimeout(memoryTimer); memoryTimer = null;
        const [one, two] = memoryRun.scores, winner = one === two ? -1 : one > two ? 0 : 1;
        const baseReward = winner < 0 ? 20 : 40, v = vilaState(), day = recantoFeiraDay(ctx.clockNow());
        if (v.td !== day) { v.td = day; v.tc = 0; }
        const reward = Math.min(baseReward, Math.max(0, RECANTO_TRIO_DAILY_CAP - v.tc));
        v.tc += reward;
        if (reward) { ctx.save.coins += reward; ctx.save.stats.earned += reward; ctx.updateCoins(); }
        const result = winner < 0 ? 'Empate' : `Jogador ${winner + 1} venceu`;
        memoryMessage = reward ? `${result} · +${reward} 🪙 (${one} a ${two}).` : `${result} (${one} a ${two}), mas o limite diário de moedas já foi alcançado.`;
        memoryRun = null; ctx.sfx(reward ? 'claim' : 'select'); ctx.persist(); ctx.toast(memoryMessage); render();
    };
    const memoryAbort = () => {
        if (!memoryRun) return;
        clearTimeout(memoryTimer); memoryTimer = null; memoryRun = null;
        memoryMessage = 'Partida encerrada sem prêmio.'; ctx.sfx('close'); render();
    };
    const memoryTap = index => {
        if (!memoryRun || memoryRun.locked || !Number.isInteger(Number(index))) return;
        index = Number(index);
        if (index < 0 || index >= memoryRun.board.length || memoryRun.found.has(index) || memoryRun.revealed.includes(index)) return;
        memoryRun.revealed.push(index);
        if (memoryRun.revealed.length < 2) { ctx.sfx('select'); render(); return; }
        const [a, b] = memoryRun.revealed;
        if (memoryRun.board[a] === memoryRun.board[b]) {
            memoryRun.found.add(a); memoryRun.found.add(b); memoryRun.scores[memoryRun.turn]++;
            memoryRun.revealed = []; ctx.sfx('claim');
            if (memoryRun.found.size === memoryRun.board.length) memoryFinish(); else render();
            return;
        }
        memoryRun.locked = true; render();
        memoryTimer = setTimeout(() => {
            memoryTimer = null;
            if (!memoryRun) return;
            memoryRun.revealed = []; memoryRun.turn = 1 - memoryRun.turn; memoryRun.locked = false; render();
        }, 900);
    };

    const feiraSell = key => {
        const n = ctx.invCount(ctx.save, key);
        if (n <= 0) return;
        const day = recantoFeiraDay(ctx.clockNow());
        const total = feiraPrice(key, day) * n;
        ctx.invAdd(ctx.save, key, -n);
        ctx.save.coins += total;
        ctx.save.stats.earned += total;
        ctx.progressOrder('sell', '', n);
        ctx.sfx('sell');
        ctx.toast(`+${total} 🪙 na feira`);
        ctx.updateCoins(); ctx.persist(); render();
    };
    const muralGive = i => {
        const v = vilaState();
        const o = recantoMuralOrders(v.w)[i];
        if (!o || v.c[i]) return;
        const n = Math.min(ctx.invCount(ctx.save, o.key), o.goal - v.p[i]);
        if (n <= 0) return;
        ctx.invAdd(ctx.save, o.key, -n);
        v.p[i] += n;
        ctx.sfx(v.p[i] >= o.goal ? 'orderDone' : 'select');
        ctx.persist(); render();
    };
    const muralClaim = i => {
        const v = vilaState();
        const o = recantoMuralOrders(v.w)[i];
        if (!o || v.c[i] || v.p[i] < o.goal) return;
        v.c[i] = 1;
        ctx.save.coins += o.reward;
        ctx.save.stats.earned += o.reward;
        ctx.sfx('claim');
        ctx.toast(`Encomenda entregue! +${o.reward} 🪙`);
        ctx.updateCoins(); ctx.persist(); render();
    };

    const villagerFor = id => RECANTO_VILLAGERS.find(person => person.id === id);
    const addFriendship = (v, id, amount) => { v.f[id] = Math.min(5, Math.max(0, v.f[id] || 0) + amount); };
    const villagerTalk = id => {
        const person = villagerFor(id);
        if (!person) return;
        const v = vilaState(), day = recantoFeiraDay(ctx.clockNow());
        if (v.t[id] === day) return;
        v.t[id] = day; addFriendship(v, id, 1);
        ctx.sfx('select'); ctx.toast(`Você e ${person.name} ficaram mais próximos · +1 ♥`);
        ctx.persist(); render();
    };
    const villagerGift = (id, key) => {
        const person = villagerFor(id);
        const item = key?.startsWith('prod:') ? productInfo(key) : key?.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)] : null;
        if (!person || !item) return;
        const v = vilaState(), day = recantoFeiraDay(ctx.clockNow());
        if (v.g[id] === day) { ctx.toast(`${person.name} já recebeu um presente hoje`); return; }
        if (v.f[id] >= 5) { ctx.toast(`${person.name} já é seu grande amigo`); return; }
        if (ctx.invCount(ctx.save, key) < 1) return;
        ctx.invAdd(ctx.save, key, -1); v.g[id] = day;
        const bonus = person.likes.includes(key) ? 2 : 1;
        addFriendship(v, id, bonus);
        ctx.sfx('claim'); ctx.toast(person.likes.includes(key) ? `${person.name} adorou o presente · +2 ♥` : `${person.name} agradeceu o presente · +1 ♥`);
        ctx.persist(); render();
    };
    const villagerRequest = id => {
        const person = villagerFor(id);
        if (!person) return;
        const v = vilaState(), request = recantoVillagerRequest(id, v.w);
        if (v.r[id] === v.w) return;
        if (ctx.invCount(ctx.save, request.key) < request.goal) { ctx.toast(`Ainda faltam ${request.goal - ctx.invCount(ctx.save, request.key)} ${request.name.toLowerCase()}`); return; }
        ctx.invAdd(ctx.save, request.key, -request.goal);
        v.r[id] = v.w; addFriendship(v, id, 2);
        ctx.save.coins += request.reward; ctx.save.stats.earned += request.reward;
        ctx.sfx('claim'); ctx.toast(`Pedido de ${person.name} concluído · +${request.reward} 🪙 · +2 ♥`);
        ctx.updateCoins(); ctx.persist(); render();
    };

    // ---------- Ações (no lugar do que a fazenda oferece) ----------
    const near = (player, s) => Math.hypot(player.x - (O.x + s.x), player.z - (O.z + s.z)) < s.r;
    const action = (player, { leave }) => {
        const at = s => W(s.x, s.z);
        if (near(player, SPOTS.gate)) return { kind: 'vila', label: 'Voltar para a fazenda', icon: 'ph-house-line', at: at(SPOTS.gate), run: leave };
        // O mais perto: na fogueira eles ficam lado a lado.
        const far = npc => Math.hypot(player.x - (O.x + npc.x), player.z - (O.z + npc.z));
        const person = villagers.filter(npc => npc.character?.group.visible && far(npc) < 1.45).sort((a, b) => far(a) - far(b))[0];
        if (person) return { kind: 'vila', label: `${person.person.emoji} Falar com ${person.person.name}`, icon: 'ph-chat-circle-dots', at: W(person.x, person.z), run: () => show(`npc:${person.person.id}`) };
        if (near(player, SPOTS.feira)) return { kind: 'vila', label: 'Feira 🧺', icon: 'ph-storefront', at: at(SPOTS.feira), run: () => show('feira') };
        if (near(player, SPOTS.mural)) {
            const v = vilaState(), orders = recantoMuralOrders(v.w);
            const ready = orders.filter((o, i) => !v.c[i] && v.p[i] >= o.goal).length;
            return { kind: 'vila', label: ready ? `Mural 📋 (${ready} pronta${ready > 1 ? 's' : ''})` : 'Mural da vila 📋', icon: 'ph-clipboard-text', at: at(SPOTS.mural), run: () => show('mural') };
        }
        if (near(player, SPOTS.photo)) return { kind: 'vila', label: 'Cantinho de fotos 📸', icon: 'ph-camera', at: at(SPOTS.photo), run: () => ctx.startPhoto?.(player) };
        if (near(player, SPOTS.fishing)) return { kind: 'vila', label: 'Pescar no píer 🎣', icon: 'ph-fish', at: at(SPOTS.fishing), run: () => show('fishing') };
        if (near(player, SPOTS.memory)) return { kind: 'vila', label: 'Memória a dois 🧠', icon: 'ph-brain', at: at(SPOTS.memory), run: () => show('memory') };
        if (near(player, SPOTS.inn)) return { kind: 'vila', label: 'Trio da Colheita 🌾', icon: 'ph-game-controller', at: at(SPOTS.inn), run: () => show('trio') };
        return null;
    };

    const deckAt = p => pierHeight(VILLAGE_PIER, p.x - O.x, p.z - O.z);
    const collide = (player, R) => {
        player.x = Math.max(O.x - HALF, Math.min(O.x + HALF, player.x));
        player.z = Math.max(O.z - HALF, Math.min(O.z + HALF, player.z));
        colliders.forEach(c => { if (!c.lake || !deckAt(player)) pushOut(player, c, R); });
        villagers.forEach(npc => { if (npc.character?.group.visible) pushOut(player, { type: 'circle', x: O.x + npc.x, z: O.z + npc.z, r: 0.34 }, R); });
    };

    // ---------- Dia e noite, fogo, sino ----------
    let lastHour = -1, flick = 0;
    const update = (dt, { night, active, hour, time }) => {
        if (!built) return;
        if (active) { water.update(time, night); town.update(dt, time, night, ctx.clockNow()); }
        const slot = recantoVillagerSlot(hour);
        villagers.forEach(npc => {
            const character = npc.character;
            if (!character) return;
            character.group.visible = active;
            if (!active) return;
            const [tx, tz] = npc.person.spots[slot];
            const gathered = slot === RECANTO_VILLAGER_NIGHT;
            const faceFire = Math.atan2(FIRE.x - tx, FIRE.z - tz);
            // Chegou na vila agora: cada um já está no lugar do horário (não vem andando de onde parou).
            if (!npc.placed) { npc.placed = true; npc.x = tx; npc.z = tz; if (gathered) npc.yaw = faceFire; }
            const dx = tx - npc.x, dz = tz - npc.z, distance = Math.hypot(dx, dz);
            const speed = npc.person.walkSpeed || 1.05;
            const moving = distance > 0.08;
            if (moving) {
                // Desacelera antes do ponto e não troca a direção do corpo num único quadro.
                const step = Math.min(distance, speed * Math.min(1, Math.max(0.42, distance / 0.7)) * dt);
                npc.x += dx / distance * step; npc.z += dz / distance * step;
                const targetYaw = Math.atan2(dx, dz);
                const yawDiff = Math.atan2(Math.sin(targetYaw - npc.yaw), Math.cos(targetYaw - npc.yaw));
                npc.yaw += yawDiff * Math.min(1, dt * 5.5);
                npc.idleFor = 0;
            } else {
                // Na fogueira, todos viram para o fogo.
                if (gathered) npc.yaw += Math.atan2(Math.sin(faceFire - npc.yaw), Math.cos(faceFire - npc.yaw)) * Math.min(1, dt * 4);
                npc.idleFor += dt;
                if (npc.idleFor >= npc.nextGesture) {
                    character.setMood?.(Math.random() < 0.22 ? 'wave' : 'yes');
                    npc.idleFor = 0;
                    npc.nextGesture = 16 + Math.random() * 18;
                }
            }
            character.group.rotation.y = npc.yaw;
            character.group.position.set(npc.x, 0, npc.z);
            character.update(dt, moving, moving ? Math.min(1, speed / 1.5) : 0, { gait: 'walk', speed: moving ? speed : 0, airborne: false });
        });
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
        group, colliders, farmColliders, farmGate, SPOTS, ensure, deckAt,
        get built() { return built; },
        setActive(on) { group.visible = on; if (on) villagers.forEach(npc => { npc.placed = false; }); (group.userData.trees || []).forEach(t => { t.visible = on; }); if (!on) close(); },
        action, collide, update, render, close, feiraSell, muralGive, muralClaim, villagerTalk, villagerGift, villagerRequest,
        trioStart, trioTap, trioFinish,
        fishStart, fishReel, fishFinish,
        memoryStart, memoryTap, memoryAbort,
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
            disposed = true;
            ground?.dispose();
            water?.dispose();
            town?.dispose();
            stopFishing(); fishing = null;
            villagers.forEach(npc => {
                if (!npc.character) return;
                npc.character.group.traverse(object => {
                    if (!object.isSprite) return;
                    object.material?.map?.dispose();
                    object.material?.dispose();
                });
                npc.character.dispose();
                group.remove(npc.character.group);
            });
            scene.remove(group, farmGate, ...(group.userData.trees || []));
        }
    };
}
