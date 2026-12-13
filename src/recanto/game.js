// Recanto do Elo — Fase 1 (fazenda). Carregado sob demanda por src/recanto/index.js.
// Fazenda com casa, campo de 12×8, poço, loja de sementes, caixa de venda e cenário (Quaternius, CC0);
// 8 culturas por estação, energia, regador, barra de itens; save no aparelho e no Firestore.
// Ciclo de dia e noite global, câmera giratória, pulo, níveis de qualidade. Desenho em docs/RECANTO-DO-ELO.md.

import * as THREE from 'three';
import {
    RECANTO_CROPS, RECANTO_DAILY_ELO_COIN_CAP, RECANTO_DAYLIGHT_FRACTION, RECANTO_ENERGY_COST, RECANTO_ENERGY_MAX, RECANTO_FARM_COINS_PER_ELO_COIN,
    RECANTO_FIELD, RECANTO_WATER_MAX, recantoExchangeDay, recantoExchangeableCoins,
    recantoClockLabel, recantoCropProgress, recantoCropStage, recantoDailyOrders, recantoDayFraction, recantoEnergyNow,
    recantoOrderDay, recantoOrderMatches, recantoSeasonIndex, recantoSeasonName, recantoSeedsForSeason
} from '../../shared/recanto.js';
import {
    RECANTO_SKINS, RECANTO_SKIN_GROUPS, RECANTO_SKIN_OFFERS, RECANTO_WEAR_PARTS, recantoShopDaysLeft, recantoSkinBackInDays, recantoSkinOffers, recantoSkinsFor
} from '../../shared/recanto-skins.js';
import { createRecantoAudio } from './audio.js';
import { buildCharacter } from './character.js';
import { loadCharacter, setCharacterLight, setClothingMotionEnabled } from './character-gltf.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHudFx } from './hud-fx.js';
import { closeRecantoShowcase, openRecantoShowcase } from './showcase.js';
import { defaultRecantoLook, lookFromAvatar } from './appearance.js';
import { isRecantoFullscreen, toggleRecantoFullscreen } from './immersive.js';
import { openFarm } from './farm-gate.js';
import { cleanWear, createFarmSaver, emptyDaily, invAdd, invCount, loadExchangeLedger, loadFarm, migrateFarmState, newFarmState } from './farm-state.js';
import { callRecanto } from '../core/worker-client.js';
import { RECANTO_WORKSHOP } from '../../shared/recanto-machines.js';
import { isAdminSandboxActive } from '../admin/admin.js';
import { loadWorldAssets, makeInstanced, makeProp } from './world-assets.js';
import { HOUSE_CAMERA, createHouses } from './house.js';
import { createFarmDecor } from './farm-decor.js';
import { ESTATE_RESERVED, createEstate, inAnyPlot } from './estate.js';
import { createAnimals } from './animals.js';
import { createToolBench } from './tools.js';
import { WORKSHOP_RESERVED, createMachines } from './machines.js';
import { createPortal, heartShape } from './portal.js';
import { startTravel } from './travel.js';
import { loadPartnerFarm, sendVisitHelp, testFarmState, watchVisits } from './visit.js';
import { RECANTO_CARE_BOOST, RECANTO_VISIT_LIMITS, applyVisits, canCareWater, visitDoneText, visitSummaryText } from '../../shared/recanto-visits.js';
import { createMailbox } from './mailbox.js';
import { FARM_GATE, PHOTO_STAGE, VILA_ORIGIN, VILA_SPAWN, createVila } from './vila.js';
import { VILA_NAME } from '../../shared/recanto-vila.js';
import { createPartnerNotification } from '../notifications/center.js';
import { toolCells, toolNow, waterMax } from '../../shared/recanto-tools.js';
import { RECANTO_FEED, productInfo } from '../../shared/recanto-animals.js';
import { FIELD_LEVELS, RECANTO_ADUBO, cellInRects, unlockedFieldRects } from '../../shared/recanto-farm.js';
import { LAKE_BENCH, MAIN_ROAD, SCENERY_PATHS, SCENERY_RESERVED, WORLD_HALF, buildScenery } from './scenery.js';
import {
    QUALITY_PRESETS, lowerQuality, pixelRatioFor, qualityFromFrameTime, readQualitySetting, saveQualitySetting
} from './quality.js';

const FIELD = RECANTO_FIELD;
const SKIN_PHOTOS_URL = `${import.meta.env.BASE_URL || '/'}recanto/skins/`;
// Centro da plantação inicial (3×3), para o tutorial apontar.
const FIELD_START = { x: FIELD.x0 + (FIELD_LEVELS[0].i0 + FIELD_LEVELS[0].i1) / 2, z: FIELD.z0 + (FIELD_LEVELS[0].j0 + FIELD_LEVELS[0].j1) / 2 };
const MAX_TILES = 260; // plantação principal (12×8) + plantações dos terrenos
const HALF_WORLD = WORLD_HALF; // 23 (era 17): lago, pomar, cercado e celeiro aberto em volta (scenery.js)
const PLAYER_RADIUS = 0.25;
// Andar e correr (Bloco E1): anda por padrão; Shift (computador) ou o botão 🏃 (celular) corre.
const WALK_SPEED = 1.75;
const RUN_SPEED = 4.1;
const STEP_EVERY = { walk: 0.55, run: 0.82 }; // distância entre um som de passo e outro
const RUN_PREF_KEY = 'elo_recanto_run_v1';
const CAMERA_OFFSET = new THREE.Vector3(0, 9.4, 9.6);
const SEASON_GROUND = ['#7cc46a', '#93cf5c', '#a9b45a', '#dce6ec'];
const SKY = { day: new THREE.Color('#a7dcff'), dusk: new THREE.Color('#f5ad86'), night: new THREE.Color('#1c2445') };
const SOIL_DRY = new THREE.Color('#8b5a3c');
const SOIL_WET = new THREE.Color('#5b3a26');
const PROTO_SPEED = 60; // Sandbox de ADM: crescimento e energia 60× mais rápidos (1 h → 1 min)
// BETA (V37): ferramentas de teste (×60, moedas, avançar tempo…) e câmbio liberado só no Sandbox de ADM.
const recantoTestTools = () => isAdminSandboxActive();
const JUMP_SPEED = 4.6;
const JUMP_GRAVITY = 15;
// Animação de cada ação (Bloco E1). Uma ação pode trocar com `anim` (ou `anim: null` para nenhuma).
const ACTION_ANIM = {
    till: { name: 'Hoe', speed: 1.1, prop: 'hoe' }, // feita pelo jogo (hoe-anim.js)
    plant: { name: 'Plant', speed: 1.7, from: 0.25, prop: 'seeds' },
    water: { name: 'Water', speed: 1.8, from: 0.3, upTo: 3.4, prop: 'can' },
    harvest: { name: 'Harvest', speed: 1.6, prop: 'sickle' },
    eat: { name: 'Eat', speed: 1.15 },
    sell: { name: 'PickUp', speed: 1.1 }
};
// Cor do monte no caixote de carregar (o emoji vai em cima).
const CARRY_COLOR = { lettuce: '#86c95a', carrot: '#f97316', tomato: '#ef4444', corn: '#facc15', watermelon: '#22a35a', beet: '#9d174d', pumpkin: '#ea7a1a', mushroom: '#e7d5c0' };
// Enquadramentos do cantinho de fotos: altura do centro, altura e largura que precisam caber (m) e quanto o centro desce sentado.
const PHOTO_SHOTS = {
    full: { y: 1.14, h: 2.75, w: 1.9, sit: 0.1 },
    portrait: { y: 1.12, h: 1.15, w: 0.95, sit: 0.21 },
    close: { y: 1.24, h: 0.8, w: 0.7, sit: 0.21 }
};
// Bancos onde dá para sentar (x, z = meio do assento).
const SEATS = [{ ...LAKE_BENCH, id: 'lake-bench', label: 'Sentar no banco' }];
const CURSOR_COLORS = { till: '#b45309', plant: '#22c55e', water: '#0ea5e9', harvest: '#f59e0b', wait: '#e2e8f0', blocked: '#ef4444' };

// Pontos de interação.
const SPOTS = {
    well: { x: -4.6, z: 3.5, r: 1.7 },
    crate: { x: 10.8, z: 2, r: 1.6 },
    shop: { x: -7.6, z: 6.4, r: 1.9 },
    portal: { x: 11, z: -5, r: 2 },
    bank: { x: 7.6, z: -3.6, r: 1.7 },
};

let G = null;

const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const escapeText = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hours = ms => { const h = ms / 3600000; return h < 1 ? `${Math.round(h * 60)} min` : `${h % 1 ? h.toFixed(1) : h} h`; };

// visit (bloco D1): { ownerName, state, visitorLook, test } → abre a fazenda de outra pessoa só para olhar, sem salvar nada.
async function createGame({ uid, avatarCharacter, onClose, partner = null, visit = null, viaPortal = false }) {
    const visiting = !!visit;
    const opened = visiting ? { state: migrateFarmState(visit.state), cloud: 'visit' } : await openFarm(uid);
    if (!opened) return null; // saiu antes de abrir (sem internet ou sem escolher a fazenda)
    const save = opened.state;
    let cloudStatus = opened.cloud;
    let saveFailing = false; // a última gravação na conta falhou: aviso no HUD até voltar
    const saver = visiting
        ? { touch() {}, flush: async () => 'visit', stop() {} }
        : createFarmSaver(uid, () => save, status => {
            const failing = status !== 'on';
            const changed = failing !== saveFailing;
            cloudStatus = status;
            saveFailing = failing;
            syncCloud();
            if (changed) toast(failing ? '📱 Salvando só neste aparelho por enquanto' : '☁️ Voltou a salvar na sua conta');
            if (settingsOpen) renderSettings();
            if (!failing && exchangeOpen && !ex.saved && !ex.loading && !ex.busy) openExchange(); // o câmbio estava esperando o save
        }, { read: opened.read });
    // Na visita, o inventário de quem visita (para dar presentes, bloco D3). Na fazenda de teste nada é salvo.
    const myFarm = visiting ? await loadFarm(uid) : opened;
    const mine = myFarm.state;
    // pick = 'ask': a escolha fica para quando voltar para casa; até lá, nada vai para a conta.
    const mySaver = visiting && !visit.test && myFarm.pick !== 'unread' ? createFarmSaver(uid, () => mine, undefined, { read: myFarm.read && myFarm.pick !== 'ask' }) : null;

    const root = document.createElement('div');
    root.className = `recanto-root${visiting ? ' is-visiting' : ''}`;
    root.innerHTML = `
        <div class="recanto-canvas-host"></div>
        <div class="recanto-hud-top">
            <button class="recanto-btn" data-click="recantoClose()" aria-label="Sair do Recanto"><i class="ph-bold ph-arrow-left"></i></button>
            <div class="recanto-hud-stack">
                <div class="recanto-chip" data-recanto="clock">☀️ --:--</div>
                <div class="recanto-energy" data-recanto="energy" title="Energia"><i class="ph-fill ph-lightning"></i><span><b></b></span></div>
            </div>
            <button class="recanto-cloud is-hidden" data-click="recantoRetrySave()" data-recanto="cloud" title="Sua fazenda não está salvando na sua conta. Toque para tentar de novo."><i class="ph-bold ph-cloud-slash"></i><span>Não salvou na conta</span></button>
            <button class="recanto-btn recanto-orders-btn" data-click="recantoToggleOrders()" data-recanto="ordersBtn" aria-label="Pedidos do dia"><i class="ph-bold ph-clipboard-text"></i><span class="recanto-badge" data-recanto="ordersBadge"></span></button>
            <div class="recanto-chip" data-recanto="coins">🪙 0</div>
            <button class="recanto-btn recanto-desktop-only" data-click="recantoToggleFreeLook()" data-recanto="freeLook" aria-label="Câmera livre (C)" title="Câmera livre (C): é só mexer o mouse · Esc sai"><i class="ph-bold ph-mouse-simple"></i></button>
            <button class="recanto-btn" data-click="recantoToggleMute()" data-recanto="mute" aria-label="Som"><i class="ph-bold ph-speaker-high"></i></button>
            <button class="recanto-btn" data-click="recantoToggleFullscreen()" data-recanto="fullscreen" aria-label="Tela cheia"><i class="ph-bold ph-corners-out"></i></button>
            <button class="recanto-btn" data-click="recantoToggleSettings()" aria-label="Configurações"><i class="ph-bold ph-gear-six"></i></button>
        </div>
        <div class="recanto-chip recanto-fps" data-recanto="fps">-- fps</div>
        ${visiting ? `<div class="recanto-visit-banner"><b>Visitando a fazenda de ${escapeText(visit.ownerName || 'seu amor')} 💗</b><small>Só para olhar · volte pelo portal</small></div>` : ''}
        <div class="recanto-settings is-hidden" data-recanto="settings"></div>
        <div class="recanto-joystick" data-recanto="joystick"><div class="recanto-joystick-knob"></div></div>
        <div class="recanto-hotbar" data-recanto="hotbar"></div>
        <button class="recanto-jump" data-click="recantoJump()" aria-label="Pular"><i class="ph-bold ph-arrow-fat-up"></i></button>
        <button class="recanto-run" data-click="recantoToggleRun()" data-recanto="run" aria-label="Correr" aria-pressed="false"><i class="ph-bold ph-person-simple-walk"></i><small>Andar</small></button>
        <button class="recanto-btn recanto-face-btn" data-click="recantoFaceView()" data-recanto="faceView" aria-label="Ver meu personagem (V)" title="Ver meu personagem de frente (V)"><i class="ph-bold ph-user-focus"></i></button>
        <div class="recanto-action-wrap">
            <button class="recanto-action" data-click="recantoAction()" data-recanto="action"><i class="ph-fill ph-hand-pointing"></i></button>
            <span class="recanto-action-label" data-recanto="actionLabel"></span>
        </div>
        <div class="recanto-hint is-hidden" data-recanto="hint"></div>
        <div class="recanto-tour-pin is-hidden" data-recanto="tourPin">⬇</div>
        <div class="recanto-tour is-hidden" data-recanto="tour"></div>
        <div class="recanto-steps is-hidden" data-recanto="steps"></div>
        <div class="recanto-toast" data-recanto="toast"></div>
        <div class="recanto-modal is-hidden" data-recanto="chooser"></div>
        <div class="recanto-modal is-hidden" data-recanto="shop"></div>
        <div class="recanto-modal is-hidden" data-recanto="orders"></div>
        <div class="recanto-modal is-hidden" data-recanto="exchange"></div>
        <div class="recanto-modal is-hidden" data-recanto="vila"></div>
        <div class="recanto-fade" data-recanto="fade"><b></b></div>
        <div class="recanto-modal is-side is-hidden" data-recanto="wardrobe"></div>
        <div class="recanto-loading" data-recanto="loading"><i class="ph-bold ph-spinner"></i> Preparando a fazenda…</div>
        <div class="recanto-rotate is-hidden" data-recanto="rotate">
            <i class="ph-bold ph-device-rotate"></i>
            <b>Gire o celular</b>
            <small>O Recanto é jogado com o celular deitado.</small>
            <button class="recanto-pill" data-click="recantoClose()">Sair</button>
        </div>`;
    document.body.appendChild(root);
    document.body.classList.add('recanto-open');
    const $ = name => root.querySelector(`[data-recanto="${name}"]`);
    const host = root.querySelector('.recanto-canvas-host');

    // ---------- Som ----------
    const audio = createRecantoAudio();
    const sfx = name => audio.play(name);
    const unlockAudio = () => audio.unlock();
    root.addEventListener('pointerdown', unlockAudio, true);
    const renderMute = () => {
        const btn = $('mute');
        btn.innerHTML = `<i class="ph-bold ${audio.settings.muted ? 'ph-speaker-slash' : 'ph-speaker-high'}"></i>`;
        btn.classList.toggle('is-muted', audio.settings.muted);
    };
    renderMute();

    // ---------- Cena ----------
    const scene = new THREE.Scene();
    scene.background = SKY.day.clone();
    scene.fog = new THREE.Fog(SKY.day.clone(), 20, 42);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 90);
    const hemi = new THREE.HemisphereLight('#ffffff', '#6b8f4e', 1.4);
    const sun = new THREE.DirectionalLight('#fff4e0', 2.4);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -10;
    sun.shadow.camera.right = sun.shadow.camera.top = 10;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 45;
    sun.shadow.bias = -0.0015;
    scene.add(hemi, sun, sun.target);

    const lambert = color => new THREE.MeshLambertMaterial({ color });
    const colliders = [];
    const staticMeshes = []; // projetam sombra só no nível Alto

    const groundMat = lambert(SEASON_GROUND[recantoSeasonIndex()]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    // Caminhos de terra batida.
    const pathMat = lambert('#dcc391');
    const PATHS = [
        MAIN_ROAD,               // estrada principal, de ponta a ponta (x, z, largura, profundidade)
        [-7, -2.4, 1.2, 1.8],    // porta da casa
        [3, 8.2, 1.4, 1.6],      // entrada do campo
        [-7.6, 2.4, 1.2, 7.2],   // até a loja
        [10.8, 0.2, 1.2, 3.6],   // até a caixa de venda
        ...SCENERY_PATHS
    ];
    PATHS.forEach(([x, z, w, d]) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), pathMat);
        p.position.set(x, 0.01, z);
        p.receiveShadow = true;
        scene.add(p);
    });
    const onPath = (x, z, pad = 0.4) => PATHS.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + pad && Math.abs(z - pz) < d / 2 + pad);

    const addStatic = (obj, x, y, z) => { obj.position.set(x, y, z); staticMeshes.push(obj); scene.add(obj); return obj; };
    const scenery = buildScenery({ scene, lambert, colliders, staticMeshes });

    // Casas, terrenos e construções: src/recanto/house.js e src/recanto/estate.js (criados mais abaixo).

    // Caixa de venda.
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.68), lambert('#b7793f')), SPOTS.crate.x, 0.31, SPOTS.crate.z);
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.78), lambert('#8f5a2c')), SPOTS.crate.x, 0.66, SPOTS.crate.z);
    colliders.push({ type: 'box', minX: SPOTS.crate.x - 0.5, maxX: SPOTS.crate.x + 0.5, minZ: SPOTS.crate.z - 0.4, maxZ: SPOTS.crate.z + 0.4 });

    // Portal do fio vermelho (bloco D1): liga a fazenda à do parceiro. Acende quando a outra fazenda existe.
    const portalFx = createPortal({ scene, lambert, x: SPOTS.portal.x, z: SPOTS.portal.z, staticMeshes });
    let partnerFarm = null; // estado da fazenda do parceiro (null = ainda não abriu o Recanto)
    portalFx.setActive(visiting);
    if (!visiting && partner?.uid) {
        loadPartnerFarm(partner.uid).then(state => {
            if (!root.isConnected) return;
            partnerFarm = state;
            portalFx.setActive(!!state);
        });
    }
    colliders.push({ type: 'circle', x: SPOTS.portal.x, z: SPOTS.portal.z, r: 1.0 });

    // Balcão de câmbio (Fase 2): moeda da fazenda → Elo Coins, com toldo rosa e uma moeda girando em cima.
    const bankCoinMat = new THREE.MeshLambertMaterial({ color: '#facc15', emissive: '#a16207', emissiveIntensity: 0.35 });
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.7), lambert('#f6e7d4')), SPOTS.bank.x, 0.45, SPOTS.bank.z);
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.85), lambert('#b7793f')), SPOTS.bank.x, 0.94, SPOTS.bank.z);
    [-0.75, 0.75].forEach(dx => addStatic(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), lambert('#b7793f')), SPOTS.bank.x + dx, 1.55, SPOTS.bank.z - 0.25));
    const awning = addStatic(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 1.05), lambert('#f472b6')), SPOTS.bank.x, 2.18, SPOTS.bank.z + 0.05);
    awning.rotation.x = 0.22;
    for (let s = 0; s < 4; s++) addStatic(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 1.07), lambert('#fdf2f8')), SPOTS.bank.x - 0.66 + s * 0.44, 2.23, SPOTS.bank.z + 0.05).rotation.x = 0.22;
    const bankCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 20).rotateX(Math.PI / 2), bankCoinMat);
    bankCoin.position.set(SPOTS.bank.x, 2.75, SPOTS.bank.z);
    scene.add(bankCoin);
    const bankHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: '#db2777' }));
    bankHeart.position.set(0, 0, 0.05);
    bankCoin.add(bankHeart);
    colliders.push({ type: 'box', minX: SPOTS.bank.x - 0.85, maxX: SPOTS.bank.x + 0.85, minZ: SPOTS.bank.z - 0.45, maxZ: SPOTS.bank.z + 0.4 });

    const m4 = new THREE.Matrix4();
    // Área máxima da plantação principal (as cercas das partes liberadas ficam em estate.js).
    const fx0 = FIELD.x0 - 0.7, fx1 = FIELD.x0 + FIELD.cols - 0.3, fz0 = FIELD.z0 - 0.7, fz1 = FIELD.z0 + FIELD.rows - 0.3;
    const inFieldArea = (x, z, pad = 0.8) => x > fx0 - pad && x < fx1 + pad && z > fz0 - pad && z < fz1 + pad;

    // Área reservada para cenário (casa, loja, poço, construções): nada de árvore/flor em cima.
    const reserved = [
        { x: -7, z: -5, r: 3.4 }, { x: -9.4, z: 6.4, r: 3 }, { x: SPOTS.well.x, z: SPOTS.well.z, r: 1.6 },
        { x: SPOTS.crate.x, z: SPOTS.crate.z, r: 1.4 }, { x: SPOTS.portal.x, z: SPOTS.portal.z, r: 2.2 }, { x: SPOTS.bank.x, z: SPOTS.bank.z, r: 1.6 },
        { x: 13, z: -9.5, r: 3 }, { x: 13.5, z: 8.5, r: 2.4 }, { x: -13, z: -10, r: 2.6 }, { x: 4, z: -9.5, r: 3.4 },
        ...SCENERY_RESERVED
    ];
    reserved.push(...ESTATE_RESERVED, ...WORKSHOP_RESERVED);
    const isFree = (x, z, pad = 0) => !inFieldArea(x, z, 0.8 + pad) && !inAnyPlot(x, z, 0.6 + pad) && !onPath(x, z, 0.4 + pad) && !reserved.some(r => Math.hypot(x - r.x, z - r.z) < r.r + pad);

    let seed = 11;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    // Tufos de grama (a quantidade depende da qualidade).
    const GRASS_MAX = 720;
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.26, 3), lambert('#5aa64a'), GRASS_MAX);
    // Vento: a ponta de cada tufo balança; a onda anda pelo mapa (fase pela posição). Desligado no Baixo/Médio.
    const grassWind = { value: 0 }, grassTime = { value: 0 };
    grass.material.onBeforeCompile = shader => {
        shader.uniforms.uWind = grassWind;
        shader.uniforms.uTime = grassTime;
        shader.vertexShader = 'uniform float uWind;\nuniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            float tip = clamp((position.y + 0.13) / 0.26, 0.0, 1.0);
            vec3 root = instanceMatrix[3].xyz;
            float gust = sin(uTime * 1.6 + root.x * 0.42 + root.z * 0.27) + 0.45 * sin(uTime * 3.3 + root.x * 1.3 - root.z * 0.8);
            transformed += transpose(mat3(instanceMatrix)) * vec3(0.055, 0.0, 0.03) * gust * tip * tip * uWind;`);
    };
    for (let i = 0, tries = 0; i < GRASS_MAX && tries < 5000; tries++) {
        const x = (rand() - 0.5) * 2 * HALF_WORLD, z = (rand() - 0.5) * 2 * HALF_WORLD;
        if (!isFree(x, z)) continue;
        grass.setMatrixAt(i++, m4.compose(new THREE.Vector3(x, 0.13, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 3, 0)), new THREE.Vector3(1, 0.7 + rand() * 0.6, 1)));
    }
    scene.add(grass);

    // Terra arada: um InstancedMesh com cor por quadrado (seca/molhada).
    const soilMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.08, 0.94), new THREE.MeshLambertMaterial({ color: '#ffffff' }), MAX_TILES);
    soilMesh.count = 0;
    soilMesh.receiveShadow = true;
    scene.add(soilMesh);

    // Seleção do quadrado: na cor da ação, pulsando.
    const cursor = new THREE.Group();
    const cursorFill = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false }));
    const cursorEdge = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.68, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false }));
    cursor.add(cursorFill, cursorEdge);
    cursor.position.y = 0.1;
    cursor.visible = false;
    scene.add(cursor);
    // Área das ferramentas melhores (bloco C4): os outros quadrados que a ação alcança.
    const areaMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false });
    const areaMarks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2), areaMat, 9);
    areaMarks.count = 0;
    areaMarks.frustumCulled = false;
    scene.add(areaMarks);

    // Estrelinhas sobre plantas prontas para colher.
    const readyStars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: '#fde047' }), MAX_TILES);
    readyStars.count = 0;
    scene.add(readyStars);
    // Coraçãozinho nos quadrados regados com carinho numa visita (bloco D2), até a colheita.
    const careHearts = new THREE.InstancedMesh(new THREE.ShapeGeometry(heartShape()).scale(0.2, 0.2, 0.2).rotateX(-0.75),
        new THREE.MeshBasicMaterial({ color: '#f472b6', side: THREE.DoubleSide }), MAX_TILES);
    careHearts.count = 0;
    scene.add(careHearts);

    // Sombra "mancha" (nível Baixo).
    const blobCanvas = document.createElement('canvas');
    blobCanvas.width = blobCanvas.height = 64;
    const bctx = blobCanvas.getContext('2d');
    const grad = bctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, 64, 64);
    const blobTexture = new THREE.CanvasTexture(blobCanvas);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false }));
    blob.position.y = 0.02;
    scene.add(blob);

    // Vaga-lumes (noite, níveis Médio e Alto).
    const FIREFLY_MAX = 60;
    const fireflyPos = new Float32Array(FIREFLY_MAX * 3);
    for (let i = 0; i < FIREFLY_MAX; i++) {
        fireflyPos[i * 3] = (rand() - 0.5) * 28;
        fireflyPos[i * 3 + 1] = 0.4 + rand() * 1.6;
        fireflyPos[i * 3 + 2] = (rand() - 0.5) * 28;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
    const fireflies = new THREE.Points(fireflyGeo, new THREE.PointsMaterial({ color: '#fde68a', size: 0.14, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(fireflies);

    // Partículas das ações.
    const PARTICLE_KINDS = {
        till: { colors: ['#7c4a2a', '#a0673f', '#5b3a26'], geo: 'box', up: [1.6, 2.4], spread: 1.6, gravity: 9, life: 0.6, size: 1 },
        plant: { colors: ['#4ade80', '#86efac', '#a16207'], geo: 'leaf', up: [1.4, 2.2], spread: 1.2, gravity: 7, life: 0.7, size: 1 },
        water: { colors: ['#38bdf8', '#7dd3fc', '#e0f2fe'], geo: 'drop', rain: true, spread: 0.5, gravity: 10, life: 0.65, size: 0.9 },
        harvest: { colors: ['#f472b6', '#fde047', '#4ade80'], geo: 'star', up: [2.4, 3.4], spread: 2.2, gravity: 6, life: 0.9, size: 1.1 },
        sell: { colors: ['#facc15', '#eab308'], geo: 'coin', up: [2.6, 3.4], spread: 1.4, gravity: 7, life: 0.9, size: 1 },
        eat: { colors: ['#fb7185', '#fde047', '#f9a8d4'], geo: 'star', up: [1.8, 2.6], spread: 1.0, gravity: 5, life: 0.8, size: 0.9 },
        dust: { colors: ['#e7dcc3', '#d6c7a1'], geo: 'leaf', up: [0.6, 1.0], spread: 2.4, gravity: 4, life: 0.45, size: 1.2 }
    };
    const PARTICLE_GEOS = {
        box: new THREE.BoxGeometry(0.07, 0.07, 0.07),
        leaf: new THREE.SphereGeometry(0.06, 6, 4).scale(1, 0.4, 0.7),
        drop: new THREE.SphereGeometry(0.045, 6, 4).scale(0.8, 1.4, 0.8),
        star: new THREE.OctahedronGeometry(0.06, 0),
        coin: new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10).rotateX(Math.PI / 2)
    };
    const particleMats = new Map();
    const particleMat = color => {
        if (!particleMats.has(color)) particleMats.set(color, new THREE.MeshBasicMaterial({ color }));
        return particleMats.get(color);
    };
    const PARTICLE_MAX = 40;
    const sparks = Array.from({ length: PARTICLE_MAX }, () => {
        const m = new THREE.Mesh(PARTICLE_GEOS.box, particleMat('#ffffff'));
        m.visible = false; m.userData.v = new THREE.Vector3(); m.userData.life = 0; m.userData.gravity = 7; m.userData.spin = 0;
        scene.add(m);
        return m;
    });
    let sparkCursor = 0;
    const burst = (pos, kind = 'harvest', y = 0.2) => {
        const k = PARTICLE_KINDS[kind] || PARTICLE_KINDS.harvest;
        const count = preset.effects >= 2 ? 18 : preset.effects >= 1 ? 12 : 6;
        for (let n = 0; n < count; n++) {
            const p = sparks[sparkCursor];
            sparkCursor = (sparkCursor + 1) % PARTICLE_MAX;
            p.geometry = PARTICLE_GEOS[k.geo];
            p.material = particleMat(k.colors[n % k.colors.length]);
            p.scale.setScalar(k.size * (0.7 + Math.random() * 0.6));
            p.visible = true;
            if (k.rain) {
                p.position.set(pos.x + (Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.6, pos.z + (Math.random() - 0.5) * 0.7);
                p.userData.v.set((Math.random() - 0.5) * k.spread, -1.5 - Math.random(), (Math.random() - 0.5) * k.spread);
            } else {
                p.position.set(pos.x + (Math.random() - 0.5) * 0.3, y, pos.z + (Math.random() - 0.5) * 0.3);
                p.userData.v.set((Math.random() - 0.5) * k.spread, k.up[0] + Math.random() * (k.up[1] - k.up[0]), (Math.random() - 0.5) * k.spread);
            }
            p.userData.gravity = k.gravity;
            p.userData.life = k.life * (0.8 + Math.random() * 0.4);
            p.userData.spin = (Math.random() - 0.5) * 12;
        }
    };

    // ---------- Cenário com modelos (carrega em paralelo; a fazenda funciona antes de chegar) ----------
    const cropRender = { ready: false, byKey: new Map(), scale: {} }; // "Carrot_3" → instanced
    let cropsDirty = true;
    let farmDecor = null;
    const worldReady = loadWorldAssets().then(world => {
        if (!root.isConnected) return;
        worldAssets = world;
        farmDecor?.setWorld();
        estate.setWorld(world, (pack, name, opts) => { const model = world.get(pack, name); return model ? makeProp(model, opts) : null; });
        const prop = (pack, name, opts, collider) => {
            const model = world.get(pack, name);
            if (!model) return;
            const obj = makeProp(model, opts);
            staticMeshes.push(obj);
            scene.add(obj);
            if (collider) colliders.push(collider);
        };
        // Construções.
        prop('farm', 'Well', { x: SPOTS.well.x, z: SPOTS.well.z, height: 1.7, rotY: Math.PI / 2 }, { type: 'circle', x: SPOTS.well.x, z: SPOTS.well.z, r: 0.7 });
        prop('farm', 'SmallBarn', { x: -9.6, z: 6.4, height: 3.2, rotY: Math.PI / 2 }, { type: 'box', minX: -11.3, maxX: -8, minZ: 4.9, maxZ: 7.9 });

        // Árvores em volta, arbustos, flores e pedras espalhados (instanciados, um lote por modelo).
        const scatter = (names, count, test, heightRange, collideR = 0) => {
            const byName = new Map(names.map(n => [n, []]));
            for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
                const x = (rand() - 0.5) * 2 * (HALF_WORLD + 2), z = (rand() - 0.5) * 2 * (HALF_WORLD + 2);
                if (!test(x, z)) continue;
                const name = names[Math.floor(rand() * names.length)];
                byName.get(name).push({ x, z, height: heightRange[0] + rand() * (heightRange[1] - heightRange[0]), rotY: rand() * Math.PI * 2 });
                if (collideR) colliders.push({ type: 'circle', x, z, r: collideR });
                i++;
            }
            byName.forEach((items, name) => {
                const model = world.get('nature', name);
                if (!model || !items.length) return;
                const inst = makeInstanced(model, items.length);
                inst.setItems(items);
                staticMeshes.push(...inst.meshes);
                scene.add(inst.group);
            });
        };
        const edge = (x, z) => (Math.abs(x) > HALF_WORLD - 3.5 || Math.abs(z) > HALF_WORLD - 3.5) && isFree(x, z, 0.6);
        scatter(['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_3'], 74, edge, [3.6, 5.8], 0.55);
        scatter(['CommonTree_2', 'CommonTree_4', 'Pine_2'], 10, (x, z) => Math.abs(x) < HALF_WORLD - 4 && Math.abs(z) < HALF_WORLD - 4 && isFree(x, z, 1.5), [3.4, 4.6], 0.55);
        scatter(['Bush_Common', 'Bush_Common_Flowers', 'Fern_1', 'Plant_1_Big'], 56, (x, z) => isFree(x, z, 0.3), [0.6, 1.1]);
        scatter(['Flower_3_Group', 'Flower_4_Group', 'Clover_1', 'Mushroom_Common'], 96, (x, z) => isFree(x, z, 0.1), [0.25, 0.45]);
        scatter(['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], 16, (x, z) => isFree(x, z, 0.6), [0.5, 0.9], 0.45);
        scatter(['Pebble_Round_1', 'Pebble_Round_2'], 32, (x, z) => isFree(x, z, 0), [0.1, 0.2]);

        // Lago, cercado, pomar e celeiro aberto (scenery.js).
        scenery.addModels({
            prop,
            instanced: (name, items) => {
                const model = world.get('nature', name);
                if (!model || !items.length) return;
                const inst = makeInstanced(model, items.length);
                inst.setItems(items);
                staticMeshes.push(...inst.meshes);
                scene.add(inst.group);
            }
        });

        // Culturas: um lote instanciado por modelo de estágio, preenchido conforme o campo.
        Object.values(RECANTO_CROPS).forEach(crop => {
            const mature = world.get('crops', `${crop.model}_4`);
            if (!mature) return;
            const w = Math.max(mature.box.max.x - mature.box.min.x, mature.box.max.z - mature.box.min.z) || 1;
            const h = mature.box.max.y - mature.box.min.y || 1;
            cropRender.scale[crop.id] = Math.min(0.82 / w, 1.05 / h);
            [1, 2, 3, 4].forEach(stage => {
                const model = world.get('crops', `${crop.model}_${stage}`);
                if (!model) return;
                const inst = makeInstanced(model, MAX_TILES * (crop.cluster || 1));
                inst.meshes.forEach(m => { m.userData.crop = true; });
                cropRender.byKey.set(`${crop.id}_${stage}`, inst);
                scene.add(inst.group);
            });
        });
        cropRender.ready = true;
        cropsDirty = true;
        if (renderer) applyShadowFlags();
    }).catch(error => console.warn('Recanto: cenário indisponível', error));

    // ---------- Jogador ----------
    const player = visiting || viaPortal
        ? { y: 0, vy: 0, x: SPOTS.portal.x, z: SPOTS.portal.z + 1.7, dir: new THREE.Vector3(0, 0, 1), char: null } // chega pelo portal
        : { y: 0, vy: 0, x: -6.2, z: -1.6, dir: new THREE.Vector3(0, 0, 1), char: null };
    const placeCharacter = next => {
        const rotation = player.char?.group.rotation.y || 0;
        if (player.char) { scene.remove(player.char.group); player.char.dispose(); }
        player.char = next;
        next.group.position.set(player.x, 0, player.z);
        next.group.rotation.y = rotation;
        scene.add(next.group);
        if (renderer) applyShadowFlags();
    };
    let characterToken = 0;
    const setCharacter = look => {
        const token = ++characterToken;
        // O boneco de blocos antigo fica invisível enquanto o modelo 3D carrega (o jogo precisa de um
        // personagem desde o início); só aparece se o modelo não carregar.
        // Troca de roupa: o personagem que já está na tela fica até o novo modelo chegar.
        const placeholder = buildCharacter(look);
        placeholder.group.scale.setScalar(1.3);
        const keepCurrent = !!player.char?.group.visible;
        if (!keepCurrent) { placeholder.group.visible = false; placeCharacter(placeholder); }
        loadCharacter(look)
            .then(model => {
                if (keepCurrent) placeholder.dispose();
                if (token !== characterToken || !root.isConnected) { model.dispose(); return; }
                placeCharacter(model);
            })
            .catch(error => {
                console.warn('Recanto: modelo 3D indisponível, seguindo com o provisório', error);
                if (token !== characterToken || !root.isConnected) { if (keepCurrent) placeholder.dispose(); return; }
                if (keepCurrent) placeCharacter(placeholder);
                placeholder.group.visible = true;
            });
    };

    // ---------- Renderizador e qualidade ----------
    let quality = readQualitySetting();
    let benchmarking = quality.pref === 'auto' && !quality.resolved;
    let preset = QUALITY_PRESETS[quality.pref === 'auto' ? (quality.resolved || 'medium') : quality.pref];
    let renderer = null;

    const applyShadowFlags = () => {
        const mode = preset.shadows;
        scene.traverse(o => {
            if (!o.isMesh) return;
            if (o.userData.character) o.castShadow = mode !== 'blob';
            if (o.userData.crop) o.castShadow = mode === 'all';
        });
        staticMeshes.forEach(obj => obj.traverse(o => { if (o.isMesh) { o.castShadow = mode === 'all'; o.receiveShadow = mode !== 'blob'; } }));
        blob.visible = mode === 'blob';
        scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    };

    // Pós-processamento (só Ultra): módulo carregado sob demanda; até chegar, desenha direto.
    let post = null, charEnv = null;
    const draw = () => { if (post) post.render(); else renderer.render(scene, camera); };
    const viewportPixelRatio = (w, h, targetRenderer = renderer) => {
        const gl = targetRenderer?.getContext?.();
        const maxBuffer = gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 8192;
        // O Ultra mantém três buffers de pós-processamento em alta resolução; um teto menor
        // evita que abrir o quintal ou o editor de decoração derrube o contexto WebGL.
        const pixelBudget = preset.post ? 5_500_000 : 24_000_000;
        return Math.max(0.5, Math.min(
            pixelRatioFor(preset), maxBuffer / w, maxBuffer / h, Math.sqrt(pixelBudget / (w * h))
        ));
    };
    const makeRenderer = () => {
        post?.dispose();
        post = null;
        setClothingMotionEnabled(preset.id === 'ultra' || (preset.id === 'high' && quality.clothingMotionHigh !== false));
        if (renderer) { renderer.dispose(); renderer.domElement.remove(); }
        renderer = new THREE.WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance' });
        renderer.toneMapping = preset.post ? THREE.NeutralToneMapping : THREE.NoToneMapping;
        renderer.toneMappingExposure = preset.post ? 1.12 : 1;
        // Luz própria dos personagens (mapa de ambiente de uma sala clara); a textura é do renderer, então refaz.
        const pmrem = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        charEnv?.dispose();
        charEnv = pmrem.fromScene(room, 0.04).texture;
        room.dispose();
        pmrem.dispose();
        setCharacterLight({ envMap: charEnv });
        const width = Math.max(1, host.clientWidth || 1), height = Math.max(1, host.clientHeight || 1);
        renderer.setPixelRatio(viewportPixelRatio(width, height, renderer));
        renderer.setSize(width, height, false);
        renderer.shadowMap.enabled = preset.shadows !== 'blob';
        renderer.shadowMap.type = preset.shadows === 'all' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
        host.appendChild(renderer.domElement);
        sun.castShadow = preset.shadows !== 'blob';
        if (preset.shadowMapSize) {
            sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
            if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        }
        const span = preset.shadowSpan || 10;
        sun.shadow.camera.left = sun.shadow.camera.bottom = -span;
        sun.shadow.camera.right = sun.shadow.camera.top = span;
        sun.shadow.camera.updateProjectionMatrix();
        grassWind.value = preset.effects >= 2 ? 1 : 0;
        if (preset.post) {
            const mine = renderer;
            import('./post.js').then(({ createPost }) => {
                if (renderer !== mine || !preset.post || !root.isConnected) return;
                post = createPost(renderer, scene, camera);
                post.setSize(host.clientWidth || 1, host.clientHeight || 1);
            }).catch(error => console.warn('Recanto: pós-processamento indisponível', error));
        }
        grass.count = Math.min(GRASS_MAX, Math.round(preset.grass * 1.3));
        fireflyGeo.setDrawRange(0, preset.effects >= 2 ? FIREFLY_MAX : preset.effects >= 1 ? 24 : 0);
        applyShadowFlags();
    };

    const setPreset = (id, { persist = true, announce = false } = {}) => {
        preset = QUALITY_PRESETS[id];
        makeRenderer();
        if (persist) saveQualitySetting(quality);
        if (announce) toast(`Qualidade ajustada para ${preset.label}`);
        renderSettings();
    };

    try {
        makeRenderer();
    } catch (error) {
        console.error('Recanto: WebGL indisponível', error);
        root.remove();
        document.body.classList.remove('recanto-open');
        throw error;
    }

    const touchDevice = !!window.matchMedia?.('(pointer: coarse)').matches;
    let rotateBlocked = false;
    let resizeTimer = 0, lastResizeWidth = 0, lastResizeHeight = 0, lastResizeRatio = 0;
    const applyResize = () => {
        resizeTimer = 0;
        if (!renderer || !root.isConnected) return;
        const bounds = host.getBoundingClientRect();
        const w = Math.round(bounds.width), h = Math.round(bounds.height);
        // During a browser resize the host can briefly collapse; ignore that transient instead of
        // replacing the drawing buffer with a 1×1 blue frame.
        if (w < 2 || h < 2) return;
        rotateBlocked = touchDevice && h > w;
        $('rotate').classList.toggle('is-hidden', !rotateBlocked);
        const ratio = viewportPixelRatio(w, h);
        if (w === lastResizeWidth && h === lastResizeHeight && Math.abs(ratio - lastResizeRatio) < 0.01) return;
        lastResizeWidth = w; lastResizeHeight = h; lastResizeRatio = ratio;
        renderer.setPixelRatio(ratio);
        renderer.setSize(w, h, false);
        post?.setSize(w, h);
        camera.aspect = w / h;
        camera.fov = w < h ? 46 : 38;
        camera.updateProjectionMatrix();
    };
    const resize = () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        // Defer GPU target reallocations until the user finishes dragging the window.
        resizeTimer = setTimeout(applyResize, 100);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    window.addEventListener('resize', resize, { passive: true });
    window.visualViewport?.addEventListener('resize', resize, { passive: true });
    applyResize();

    // ---------- Retorno das ações (números que sobem, emojis que voam, câmera que treme, avisos no chão) ----------
    const fx = createHudFx({ root, camera, host });
    let shake = 0;
    const slotFor = key => $('hotbar').querySelector(`[data-key="${key}"]`);
    // Aviso no chão: anel pulsando + setinha, para "venda aqui" (caixa com colheita) e "encha aqui" (regador vazio).
    const makeBeacon = (spot, color) => {
        const group = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 32).rotateX(-Math.PI / 2), mat);
        ring.position.y = 0.03;
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color }));
        arrow.position.y = 2.1;
        group.add(ring, arrow);
        group.position.set(spot.x, 0, spot.z);
        group.visible = false;
        scene.add(group);
        return { group, ring, arrow, mat };
    };
    const beacons = { crate: makeBeacon(SPOTS.crate, '#facc15'), well: makeBeacon(SPOTS.well, '#38bdf8') };
    const updateBeacons = time => {
        const hasCrops = Object.keys(save.inv).some(k => k.startsWith('crop:') || k.startsWith('prod:'));
        beacons.crate.group.visible = hasCrops && !near(SPOTS.crate);
        beacons.well.group.visible = save.water === 0 && !near(SPOTS.well);
        Object.values(beacons).forEach(b => {
            if (!b.group.visible) return;
            const s = 1 + (Math.sin(time * 4) + 1) * 0.08;
            b.ring.scale.set(s, 1, s);
            b.mat.opacity = 0.35 + (Math.sin(time * 4) + 1) * 0.2;
            b.arrow.position.y = 2.1 + Math.sin(time * 5) * 0.12;
            b.arrow.rotation.y += 0.03;
        });
    };

    // ---------- Regras da fazenda ----------
    const speed = () => (save.fast && recantoTestTools() ? PROTO_SPEED : 1);
    const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
    let testWeekShift = 0;
    const energyNow = () => recantoEnergyNow(save.energy, save.energyAt, Date.now(), speed());
    const spendEnergy = n => { save.energy = Math.max(0, energyNow() - n); save.energyAt = Date.now(); };
    const gainEnergy = n => { save.energy = Math.min(RECANTO_ENERGY_MAX, energyNow() + n); save.energyAt = Date.now(); };
    const tileKey = (i, j) => `${i},${j}`;
    const tileAt = (i, j) => save.tiles[tileKey(i, j)];
    const growSpeed = t => speed() * (t?.f ? RECANTO_ADUBO.boost : 1) * (t?.h ? RECANTO_CARE_BOOST : 1);
    const tileProgress = t => (t?.c && t.w ? recantoCropProgress(RECANTO_CROPS[t.c], t.w, Date.now(), growSpeed(t)) : 0);
    const persist = () => saver.touch();

    // ---------- HUD ----------
    let toastTimer = 0;
    const toast = text => {
        const el = $('toast');
        el.textContent = text;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 1900);
    };

    // Aviso de que a fazenda não está salvando na conta (só no aparelho). Tocar tenta de novo.
    const syncCloud = () => {
        const el = $('cloud'), conflict = cloudStatus === 'conflict';
        el.classList.toggle('is-hidden', !saveFailing);
        el.querySelector('span').textContent = conflict ? 'Outra fazenda na conta' : 'Não salvou na conta';
        el.title = conflict ? 'Sua conta tem uma fazenda que este aparelho ainda não viu. Toque para escolher.' : 'Sua fazenda não está salvando na sua conta. Toque para tentar de novo.';
    };

    // Tremidinha num elemento do HUD (ação bloqueada, falta de moedas…).
    const nudge = el => { if (!el) return; el.classList.remove('is-nudge'); void el.offsetWidth; el.classList.add('is-nudge'); };

    // O contador de moedas "rola" até o valor novo (devagar ao vender, na hora nos menus).
    let shownCoins = save.coins, coinHold = 0;
    const updateCoins = () => { shownCoins = save.coins; $('coins').textContent = `🪙 ${save.coins}`; };
    const tickCoins = dt => {
        if (coinHold > 0) { coinHold -= dt; return; }
        if (shownCoins === save.coins) return;
        const diff = save.coins - shownCoins;
        shownCoins += Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * Math.min(1, dt * 7)));
        if ((diff > 0 && shownCoins > save.coins) || (diff < 0 && shownCoins < save.coins)) shownCoins = save.coins;
        $('coins').textContent = `🪙 ${shownCoins}`;
    };

    // ---------- Casa (fachada e por dentro) ----------
    const house = createHouses({
        scene, lambert, staticMeshes, root, toast, sfx, persist,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        onBuilt: () => { if (renderer) applyShadowFlags(); }
    });
    house.preload().catch(e => console.warn('Recanto: móveis indisponíveis', e));
    let fieldRects = unlockedFieldRects(save);
    const estate = createEstate({
        scene, lambert, root, toast, sfx, persist,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        onBuilt: () => { if (renderer) applyShadowFlags(); },
        onChange: () => { fieldRects = unlockedFieldRects(save); cropsDirty = true; house.sync(); animals?.sync(); toolBench?.sync(); workshop?.sync(); renderShop(); }
    });
    // Bancada de ferramentas (bloco C4), no Celeiro aberto.
    const toolBench = createToolBench({
        scene, lambert, root, toast, sfx, persist,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        onChange: () => { lastHotbar = ''; }
    });
    // Oficina de máquinas e moinho (bloco C6).
    const workshop = createMachines({
        scene, lambert, root, toast, sfx, persist, fx, burst, invAdd, invCount, slotFor,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        speed: () => speed()
    });
    // Animais (bloco C5): galinheiro e celeiro.
    const animals = createAnimals({
        scene, lambert, root, toast, sfx, persist, fx, burst, invAdd, invCount, slotFor,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        speed: () => speed(),
        today: () => recantoOrderDay(clockNow())
    });
    staticMeshes.push(...estate.groups);
    estate.rebuild();
    // Caixa de correio e placa de recados (bloco D3), ao lado da porta da casa principal.
    const mailbox = createMailbox({
        scene, lambert, root, sfx, toast, house, visiting, invAdd, fx, slotFor, persist,
        getSave: () => save,
        getMine: () => mine,
        left: () => careLeft,
        onGift: (k, n) => {
            invAdd(mine, k, -n);
            mySaver?.touch();
            save.mail = [...(save.mail || []), { f: 'Você', k, n, at: Date.now() }]; // aparece na hora na caixa
            queueHelp('gift', { k, n });
        },
        onNote: text => {
            save.notes = [{ f: 'Você', t: text, at: Date.now() }, ...(save.notes || [])].slice(0, 10);
            queueHelp('note', text);
        }
    });
    // Akai Ville (bloco E3): a vila fica na mesma cena, longe; o portão está no fim da estrada principal.
    let worldAssets = null, inVila = false, vilaBusy = false;
    let photoMode = null, photoReturn = null, startPhotoMode = () => {}, closePhotoMode = () => {};
    const vila = createVila({
        scene, lambert, groundMat, root, sfx, toast, invAdd, invCount, persist, escapeText, makeInstanced,
        get save() { return save; },
        worldGet: (pack, name) => worldAssets?.get(pack, name) || null,
        clockNow: () => clockNow(),
        updateCoins: () => updateCoins(),
        progressOrder: (type, cropId, n) => progressOrder(type, cropId, n),
        startPhoto: player => startPhotoMode(player)
    });
    farmDecor = createFarmDecor({
        scene, root, getSave: () => save, persist, toast, sfx, makeProp, staticMeshes,
        worldGet: (pack, name) => worldAssets?.get(pack, name) || null,
        getColliders: () => colliders.concat(estate.colliders, animals.colliders, toolBench.colliders, workshop.colliders, mailbox.colliders, vila.farmColliders),
        getFieldRects: () => fieldRects,
        getPlayer: () => player,
        canEdit: () => !visiting && !inVila && !house.inside && !!player.char,
        onCoins: () => { coinHold = 0; updateCoins(); },
        onBuilt: () => { if (renderer) applyShadowFlags(); }
    });
    if (worldAssets) farmDecor.setWorld();
    let lastEnergyPct = -1;
    const updateEnergy = () => {
        const pct = Math.round(energyNow() / RECANTO_ENERGY_MAX * 100);
        if (pct === lastEnergyPct) return;
        lastEnergyPct = pct;
        const el = $('energy');
        el.querySelector('b').style.width = `${pct}%`;
        el.classList.toggle('is-low', pct < 20);
        el.title = `Energia ${pct}%`;
    };

    // Barra de itens: regador, sementes e colheita. Tocar escolhe o item (semente para plantar, comida para comer).
    const hotbarItems = () => {
        const seeds = Object.keys(save.inv).filter(k => k.startsWith('seed:')).sort();
        const crops = Object.keys(save.inv).filter(k => k.startsWith('crop:')).sort();
        const prods = Object.keys(save.inv).filter(k => k.startsWith('prod:') && productInfo(k)).sort();
        return ['water', ...seeds, ...crops, ...prods];
    };
    const itemInfo = key => {
        if (key === 'water') return { emoji: '💧', label: 'Regador', count: `${save.water}/${waterMax(save)}` };
        if (key.startsWith('prod:')) { const p = productInfo(key); return { emoji: p?.emoji || '❔', label: p?.name || key, count: invCount(save, key), gold: p?.gold }; }
        const [kind, id] = key.split(':');
        const crop = RECANTO_CROPS[id];
        return { emoji: crop?.emoji || '❔', label: `${kind === 'seed' ? 'Semente de ' : ''}${crop?.name || id}`, count: invCount(save, key), seed: kind === 'seed' };
    };
    let lastHotbar = '';
    const renderHotbar = () => {
        const items = hotbarItems();
        if (save.sel && save.sel !== 'water' && !save.inv[save.sel]) save.sel = '';
        const sig = items.map(k => `${k}:${k === 'water' ? save.water : save.inv[k]}`).join('|') + `#${save.sel}`;
        if (sig === lastHotbar) return;
        lastHotbar = sig;
        $('hotbar').innerHTML = items.map(key => {
            const info = itemInfo(key);
            return `<button class="recanto-slot ${save.sel === key ? 'is-selected' : ''} ${info.seed ? 'is-seed' : ''} ${info.gold ? 'is-gold' : ''}" data-key="${key}" data-click="recantoSelect('${key}')" title="${escapeText(info.label)}">
                <span>${info.emoji}</span><small>${escapeText(String(info.count))}</small>${info.seed ? '<i class="ph-fill ph-plant"></i>' : ''}</button>`;
        }).join('');
    };

    let settingsOpen = false;
    let shopOpen = false;
    let ordersOpen = false;
    let exchangeOpen = false;
    let wardrobeOpen = false;
    let wardrobeTab = 'shop', wardrobeGroup = '', wardrobePart = '';
    const menuOpen = () => settingsOpen || shopOpen || ordersOpen || exchangeOpen || wardrobeOpen || !!house?.panelOpen || !!farmDecor?.active || !!photoMode || !!estate?.open || !!animals?.open || !!toolBench?.open || !!workshop?.open || !!mailbox?.open || !!vila?.open;
    let fps = 0;
    const cloudLabel = () => (cloudStatus === 'on' ? '☁️ Salvo na sua conta' : cloudStatus === 'denied' ? '📱 Salvo só neste aparelho (sua conta recusou a gravação)' : cloudStatus === 'conflict' ? '📱 Salvo só neste aparelho (sua conta tem outra fazenda)' : '📱 Salvo neste aparelho (sem conexão com a nuvem)');
    const renderSettings = () => {
        const el = $('settings');
        if (!settingsOpen) { el.classList.add('is-hidden'); return; }
        const autoLabel = quality.pref === 'auto' ? `Automático · ${preset.label}` : 'Automático';
        const opt = (id, label) => `<button class="recanto-pill ${quality.pref === id ? 'is-active' : ''}" data-click="recantoSetQuality('${id}')">${escapeText(label)}</button>`;
        el.innerHTML = `
            <div class="recanto-settings-head"><b>Configurações</b><button class="recanto-btn is-small" data-click="recantoToggleSettings()"><i class="ph-bold ph-x"></i></button></div>
            <p class="recanto-settings-label">Qualidade gráfica (salva neste aparelho)</p>
            <div class="recanto-pills">${opt('auto', autoLabel)}${opt('low', 'Baixo')}${opt('medium', 'Médio')}${opt('high', 'Alto')}${opt('ultra', 'Ultra ✨')}</div>
            <p class="recanto-settings-note">${Math.round(fps)} fps · limite ${preset.fps} · resolução ${Math.round(pixelRatioFor(preset) * 100)}% · sombras: ${preset.shadows === 'blob' ? 'simples' : preset.shadows === 'characters' ? 'personagem' : 'tudo'}${preset.post ? ' · brilho, oclusão e vento' : ''}</p>
            ${preset.id === 'high' ? `<p class="recanto-settings-label">Movimento secundário das roupas</p><div class="recanto-pills"><button class="recanto-pill ${quality.clothingMotionHigh === false ? 'is-active' : ''}" data-click="recantoToggleClothMotion()">${quality.clothingMotionHigh === false ? 'Ativar movimento das roupas' : 'Desativar movimento das roupas'}</button></div><p class="recanto-settings-note">Se o personagem pesar no Alto, desligue só este efeito. No Ultra ele fica ligado.</p>` : preset.id === 'ultra' ? '<p class="recanto-settings-note">Movimento das roupas ligado no Ultra.</p>' : ''}
            <p class="recanto-settings-label">Som (salvo neste aparelho)</p>
            <label class="recanto-volume"><span>🎵 Música</span><input type="range" min="0" max="100" step="5" value="${Math.round(audio.settings.music * 100)}" data-input="recantoSetVolume('music', this.value)"></label>
            <label class="recanto-volume"><span>🔔 Efeitos</span><input type="range" min="0" max="100" step="5" value="${Math.round(audio.settings.sfx * 100)}" data-input="recantoSetVolume('sfx', this.value)"></label>
            <p class="recanto-settings-note">${escapeText(cloudLabel())}</p>
            ${saveFailing ? `<div class="recanto-pills"><button class="recanto-pill" data-click="recantoRetrySave()">☁️ ${cloudStatus === 'conflict' ? 'Escolher a fazenda' : 'Tentar salvar agora'}</button></div>` : ''}
            ${visiting ? '' : '<div class="recanto-pills"><button class="recanto-pill" data-click="recantoStartTour()">📖 Ver tutorial de novo</button></div>'}
            ${recantoTestTools() ? `<p class="recanto-settings-label">Testes (Sandbox ADM)</p>
            <div class="recanto-pills">
                <button class="recanto-pill ${save.fast ? 'is-active' : ''}" data-click="recantoToggleFast()">Tempo ×${PROTO_SPEED}</button>
                <button class="recanto-pill" data-click="recantoShiftClock()">Avançar 5 min</button>
                <button class="recanto-pill" data-click="recantoTestCoins()">+1.000 moedas</button>
                <button class="recanto-pill" data-click="recantoNextWeek()">Avançar 1 semana${testWeekShift ? ` (+${Math.round(testWeekShift / WEEK_MS)})` : ''}</button>
                <button class="recanto-pill" data-click="recantoNextOrders()">Outros pedidos</button>
                <button class="recanto-pill" data-click="recantoOpenShowcase()">Vitrine</button>
                <button class="recanto-pill" data-click="recantoTestEnterHouse()">Entrar na casa</button>
                ${visiting ? '' : '<button class="recanto-pill" data-click="recantoTestVisit()">Visitar fazenda de teste</button>'}
                <button class="recanto-pill" data-click="recantoRemakeCharacter()">Refazer personagem</button>
                <button class="recanto-pill" data-click="recantoResetFarm()">Recomeçar fazenda</button>
            </div>` : '<p class="recanto-settings-note">🌱 Recanto em BETA: obrigado por testar!</p>'}`;
        el.classList.remove('is-hidden');
    };

    // Loja de sementes: só as da estação atual.
    const renderShop = () => {
        const el = $('shop');
        if (!shopOpen) { el.classList.add('is-hidden'); return; }
        const season = recantoSeasonIndex(clockNow());
        const rows = recantoSeedsForSeason(season).map(id => {
            const c = RECANTO_CROPS[id];
            const can1 = save.coins >= c.seedPrice, can5 = save.coins >= c.seedPrice * 5;
            return `<div class="recanto-shop-row">
                <span class="recanto-shop-emoji">${c.emoji}</span>
                <div><b>${escapeText(c.name)}</b><small>cresce em ${hours(c.growMs)} · vende por 🪙 ${c.sellPrice} · você tem ${invCount(save, `seed:${id}`)}</small></div>
                <button class="recanto-pill" ${can1 ? '' : 'disabled'} data-click="recantoBuy('${id}', 1)">🪙 ${c.seedPrice}</button>
                <button class="recanto-pill" ${can5 ? '' : 'disabled'} data-click="recantoBuy('${id}', 5)">5× 🪙 ${c.seedPrice * 5}</button>
            </div>`;
        }).join('');
        el.innerHTML = `
            <div class="recanto-modal-card recanto-shop">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">Loja de sementes · ${escapeText(recantoSeasonName(clockNow()))}</p><b>Você tem 🪙 ${save.coins}</b></div>
                <button class="recanto-btn is-small" data-click="recantoCloseShop()"><i class="ph-bold ph-x"></i></button></div>
                <div class="recanto-shop-list">${rows}
                    <div class="recanto-shop-row">
                        <span class="recanto-shop-emoji">${RECANTO_ADUBO.emoji}</span>
                        <div><b>${RECANTO_ADUBO.name}</b><small>num pé já regado, cresce 2× mais rápido · você tem ${invCount(save, RECANTO_ADUBO.key)}</small></div>
                        <button class="recanto-pill" ${save.coins >= RECANTO_ADUBO.price ? '' : 'disabled'} data-click="recantoBuyAdubo(1)">🪙 ${RECANTO_ADUBO.price}</button>
                        <button class="recanto-pill" ${save.coins >= RECANTO_ADUBO.price * 5 ? '' : 'disabled'} data-click="recantoBuyAdubo(5)">5× 🪙 ${RECANTO_ADUBO.price * 5}</button>
                    </div>
                    ${(save.builds || []).some(id => id === 'galinheiro' || id === 'celeiro') ? `<div class="recanto-shop-row">
                        <span class="recanto-shop-emoji">${RECANTO_FEED.emoji}</span>
                        <div><b>${RECANTO_FEED.name}</b><small>para os animais · você tem ${invCount(save, RECANTO_FEED.key)}</small></div>
                        <button class="recanto-pill" ${save.coins >= RECANTO_FEED.price ? '' : 'disabled'} data-click="recantoBuyFeed(1)">🪙 ${RECANTO_FEED.price}</button>
                        <button class="recanto-pill" ${save.coins >= RECANTO_FEED.price * 10 ? '' : 'disabled'} data-click="recantoBuyFeed(10)">10× 🪙 ${RECANTO_FEED.price * 10}</button>
                    </div>` : ''}
                </div>
                <p class="recanto-settings-note">Cada estação dura uma semana e tem sementes próprias. O que já está plantado continua crescendo.</p>
            </div>`;
        el.classList.remove('is-hidden');
    };

    // ---------- Guarda-roupa e loja semanal de skins (Fase 2, bloco C) ----------
    const myBody = () => (save.look?.body === 'f' ? 'f' : 'm');
    const wearNow = () => cleanWear(save.look?.wear, save.skins || [], myBody());
    const PART_LABEL = { head: 'Cabeça', body: 'Corpo', legs: 'Pernas', feet: 'Pés' };
    // Miniatura da skin (scripts/characters/photos.js); o emoji só aparece se ela demorar ou não carregar.
    $('wardrobe').addEventListener('load', e => e.target.classList.add('is-ready'), true);
    const skinPhoto = (id, part = '') => `<span class="recanto-skin-photo ${part ? `is-${part}` : ''}"><img src="${SKIN_PHOTOS_URL}${id}.webp" alt="" loading="lazy" decoding="async"><i>${RECANTO_SKINS[id].emoji}</i></span>`;
    const skinCard = (id, { offer = false } = {}) => {
        const sk = RECANTO_SKINS[id], price = `🪙 ${sk.price.toLocaleString('pt-BR')}`;
        const owned = (save.skins || []).includes(id), missing = sk.price - save.coins;
        let foot;
        if (owned) foot = '<span class="recanto-skin-owned"><i class="ph-bold ph-check"></i> Sua</span>';
        else if (offer) foot = `<button class="recanto-pill is-active" ${missing > 0 ? 'disabled' : ''} data-click="recantoBuySkin('${id}')" aria-label="Comprar ${escapeText(sk.name)}">${price}</button>${missing > 0 ? `<small>Faltam 🪙 ${missing.toLocaleString('pt-BR')}</small>` : ''}`;
        else { const back = recantoSkinBackInDays(id, clockNow()); foot = `<small>${price}</small><span class="recanto-skin-soon">${back ? `volta em ${back} ${back === 1 ? 'dia' : 'dias'}` : 'à venda agora'}</span>`; }
        return `<div class="recanto-skin-card ${offer ? 'is-offer' : ''} ${owned ? 'is-owned' : ''}">${skinPhoto(id)}<b>${escapeText(sk.name)}</b>${foot}</div>`;
    };
    const renderWardrobe = () => {
        const el = $('wardrobe');
        if (!wardrobeOpen) { el.classList.add('is-hidden'); return; }
        const body = myBody();
        const owned = (save.skins || []).filter(id => RECANTO_SKINS[id]?.body === body);
        const wear = wearNow();
        const tab = (id, label) => `<button class="recanto-pill ${wardrobeTab === id ? 'is-active' : ''}" data-click="recantoWardrobeTab('${id}')">${label}</button>`;
        const look = save.look || {};
        const facePills = (key, options) => `<div class="recanto-pills">${options.map(([value, label]) => `<button class="recanto-pill ${(look[key] || '') === value ? 'is-active' : ''}" data-click="recantoFace('${key}','${value}')">${label}</button>`).join('')}</div>`;
        const faceColors = (key, options) => `<div class="recanto-pills">${options.map(([value, label]) => `<button class="recanto-pill ${(look[key] || '') === value ? 'is-active' : ''}" title="${label}" aria-label="${label}" data-click="recantoFace('${key}','${value}')"><span style="display:inline-block;width:17px;height:17px;border-radius:50%;vertical-align:middle;background:${value};border:1px solid rgba(255,255,255,.45)"></span> ${label}</button>`).join('')}</div>`;
        let content;
        if (wardrobeTab === 'shop') {
            const offers = recantoSkinOffers(body, clockNow()), days = recantoShopDaysLeft(clockNow()), all = recantoSkinsFor(body);
            const group = RECANTO_SKIN_GROUPS[wardrobeGroup] ? wardrobeGroup : Object.keys(RECANTO_SKIN_GROUPS)[0];
            content = `
                <p class="recanto-settings-label">Esta semana · troca em ${days} ${days === 1 ? 'dia' : 'dias'}</p>
                <div class="recanto-skin-grid">${offers.map(id => skinCard(id, { offer: true })).join('')}</div>
                <p class="recanto-settings-label">Catálogo · você tem ${owned.length} de ${all.length}</p>
                <div class="recanto-pills recanto-skin-groups">${Object.entries(RECANTO_SKIN_GROUPS).map(([id, label]) => `<button class="recanto-pill ${group === id ? 'is-active' : ''}" data-click="recantoSkinGroup('${id}')">${label}</button>`).join('')}</div>
                <div class="recanto-skin-grid">${all.filter(id => RECANTO_SKINS[id].group === group).map(id => skinCard(id)).join('')}</div>
                <p class="recanto-settings-note">Toda segunda entram ${RECANTO_SKIN_OFFERS} skins, os mesmos temas para os dois corpos e para todo mundo. Pague com moedas da fazenda.</p>`;
        } else if (wardrobeTab === 'face') {
            content = `
                <p class="recanto-settings-label">Tom de pele</p>
                ${faceColors('skin', [['#f7d8c0','Claro'],['#edb98a','Pêssego'],['#c9875b','Dourado'],['#9b5e3c','Moreno'],['#663b2c','Escuro']])}
                <p class="recanto-settings-label">Cor dos olhos</p>
                ${faceColors('eyeColor', [['#59402f','Castanho'],['#27715d','Verde'],['#3979ad','Azul'],['#98733c','Mel'],['#6b7280','Cinza']])}
                <p class="recanto-settings-label">Olhos</p>
                ${facePills('eyes', [['default','Normal'],['happy','Felizes'],['hearts','Corações'],['wink','Piscando'],['surprised','Surpresos'],['squint','Apertados'],['closed','Fechados']])}
                <p class="recanto-settings-label">Boca</p>
                ${facePills('mouth', [['smile','Sorriso'],['serious','Neutra'],['open','Aberta'],['tongue','Língua']])}
                <p class="recanto-settings-label">Sobrancelhas</p>
                ${facePills('browStyle', [['soft','Suaves'],['natural','Naturais'],['defined','Marcadas']])}
                <p class="recanto-settings-label">Sardas</p>
                ${facePills('freckles', [['none','Sem sardas'],['few','Poucas'],['many','Mais sardas']])}
                <p class="recanto-settings-label">Bochechas</p>
                ${facePills('blush', [['none','Sem cor'],['soft','Leves'],['strong','Rosadas']])}
                <p class="recanto-settings-note">As mudanças aparecem no personagem e ficam salvas na sua fazenda.</p>`;
        } else {
            // '' = visual inteiro; ou só uma parte, para misturar.
            const part = RECANTO_WEAR_PARTS.includes(wardrobePart) ? wardrobePart : '';
            const wearing = id => (part ? (wear[part] || '') === id : RECANTO_WEAR_PARTS.every(p => (wear[p] || '') === id));
            const pick = id => (part ? `recantoWearPart('${part}','${id}')` : `recantoWearAll('${id}')`);
            content = owned.length ? `
                <div class="recanto-pills recanto-skin-parts">${[['', 'Inteiro'], ...Object.entries(PART_LABEL)].map(([id, label]) => `<button class="recanto-pill ${part === id ? 'is-active' : ''}" data-click="recantoWearSlot('${id}')">${label}</button>`).join('')}</div>
                <div class="recanto-looks">
                    <button class="recanto-look ${wearing('') ? 'is-active' : ''}" data-click="${pick('')}"><span class="recanto-skin-photo"><i>🧑‍🌾</i></span><b>Meu visual</b></button>
                    ${owned.map(id => `<button class="recanto-look ${wearing(id) ? 'is-active' : ''}" data-click="${pick(id)}">${skinPhoto(id, part)}<b>${escapeText(RECANTO_SKINS[id].name)}</b></button>`).join('')}
                </div>
                <p class="recanto-settings-note">Pele e cabelo seguem o seu avatar. "Meu visual" usa a roupa do avatar. Escolha uma parte para misturar skins.</p>`
                : '<p class="recanto-settings-note">Você ainda não tem skins. Compre na loja da semana para usar e misturar as partes aqui.</p>';
        }
        // A lista não volta ao começo quando algo muda na mesma aba.
        const view = `${wardrobeTab}:${wardrobeTab === 'wear' ? wardrobePart : ''}`, scroll = el.dataset.view === view ? el.querySelector('.recanto-wardrobe-body')?.scrollTop || 0 : 0;
        el.innerHTML = `
            <div class="recanto-modal-card recanto-wardrobe">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">Casa</p><b>Você tem 🪙 ${save.coins.toLocaleString('pt-BR')}</b></div>
                <button class="recanto-btn is-small" data-click="recantoCloseWardrobe()"><i class="ph-bold ph-x"></i></button></div>
                <div class="recanto-pills is-center">${tab('shop', '🛍️ Loja')}${tab('wear', '👕 Roupas')}${tab('face', '🙂 Rosto')}</div>
                <div class="recanto-wardrobe-body">${content}</div>
            </div>`;
        el.classList.remove('is-hidden');
        el.dataset.view = view;
        el.querySelector('.recanto-wardrobe-body').scrollTop = scroll;
        const groups = el.querySelector('.recanto-skin-groups'), chosen = groups?.querySelector('.is-active'); // no celular a faixa de categorias corre para o lado
        if (chosen) groups.scrollLeft = chosen.offsetLeft - groups.offsetLeft - (groups.clientWidth - chosen.clientWidth) / 2;
    };
    const applyWear = wear => {
        if (!save.look) return;
        save.look = { ...save.look, wear: cleanWear(wear, save.skins || [], myBody()) };
        persist();
        setCharacter(save.look);
        renderWardrobe();
    };
    const openWardrobe = () => {
        wardrobeOpen = true; wardrobePart = '';
        wardrobeTab = (save.skins || []).some(id => RECANTO_SKINS[id]?.body === myBody()) ? 'wear' : 'shop';
        player.dir.set(0, 0, 1); // vira para a câmera, para ver a roupa
        renderWardrobe();
        sfx('open');
    };

    // ---------- Pedidos do dia ----------
    // Os mesmos 3 pedidos para todo mundo no dia (shared/recanto.js); progresso e entrega ficam em save.daily.
    let orders = [], ordersDay = -1;
    const ensureDaily = () => {
        const today = recantoOrderDay(Date.now());
        if (!save.daily || save.daily.d < today) { save.daily = emptyDaily(today); persist(); }
        if (ordersDay !== save.daily.d) { ordersDay = save.daily.d; orders = recantoDailyOrders(ordersDay); renderOrdersBadge(); }
    };
    const orderReady = i => !save.daily.c[i] && save.daily.p[i] >= orders[i].goal;
    const renderOrdersBadge = () => {
        const ready = orders.filter((_, i) => orderReady(i)).length;
        const badge = $('ordersBadge');
        badge.textContent = ready ? String(ready) : '';
        $('ordersBtn').classList.toggle('has-ready', ready > 0);
        $('ordersBtn').classList.toggle('is-done', orders.length > 0 && save.daily.c.every(Boolean));
    };
    const progressOrder = (type, cropId = '', n = 1) => {
        ensureDaily();
        orders.forEach((order, i) => {
            if (save.daily.c[i] || save.daily.p[i] >= order.goal || !recantoOrderMatches(order, type, cropId)) return;
            save.daily.p[i] = Math.min(order.goal, save.daily.p[i] + n);
            if (save.daily.p[i] >= order.goal) {
                setTimeout(() => { sfx('orderDone'); fx.bump($('ordersBtn')); }, 380);
                toast(`📋 Pedido pronto: ${order.label}`);
            }
        });
        renderOrdersBadge();
    };
    const renderOrders = () => {
        const el = $('orders');
        if (!ordersOpen) { el.classList.add('is-hidden'); return; }
        ensureDaily();
        const rows = orders.map((order, i) => {
            const p = save.daily.p[i], done = !!save.daily.c[i], ready = orderReady(i);
            const pct = Math.round(Math.min(1, p / order.goal) * 100);
            const button = done
                ? '<span class="recanto-order-done"><i class="ph-bold ph-check"></i> Entregue</span>'
                : `<button class="recanto-pill ${ready ? 'is-active' : ''}" ${ready ? '' : 'disabled'} data-click="recantoClaimOrder(${i})">🪙 ${order.reward}</button>`;
            return `<div class="recanto-order ${done ? 'is-done' : ready ? 'is-ready' : ''}">
                <span class="recanto-order-emoji">${order.emoji}</span>
                <div><b>${escapeText(order.label)}</b>
                    <div class="recanto-order-bar"><i style="width:${pct}%"></i></div>
                    <small>${Math.min(p, order.goal)}/${order.goal}</small></div>
                ${button}
            </div>`;
        }).join('');
        const allDone = save.daily.c.every(Boolean);
        el.innerHTML = `
            <div class="recanto-modal-card recanto-shop">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">Pedidos do dia</p><b>${allDone ? 'Tudo entregue hoje 💗' : 'Entregue e ganhe moedas'}</b></div>
                <button class="recanto-btn is-small" data-click="recantoToggleOrders()"><i class="ph-bold ph-x"></i></button></div>
                <div class="recanto-shop-list">${rows}</div>
                <p class="recanto-settings-note">Pedidos novos todo dia à meia-noite (horário de Brasília). Seu amor recebe os mesmos pedidos.</p>
            </div>`;
        el.classList.remove('is-hidden');
    };

    // ---------- Câmbio por Elo Coins (Worker) ----------
    // ledger: controle gravado pelo Worker (dia, quanto já trocou hoje, total trocado). null = não deu para ler.
    // saved: a fazenda da conta está em dia? O Worker só enxerga a que está na conta.
    const ex = { amount: 1, busy: false, ledger: null, loading: false, saved: true, error: '' };
    const exLeftToday = () => {
        const l = ex.ledger;
        if (!l) return RECANTO_DAILY_ELO_COIN_CAP;
        return RECANTO_DAILY_ELO_COIN_CAP - (l.day === recantoExchangeDay(Date.now()) ? Number(l.today || 0) : 0);
    };
    const exMax = () => Math.max(0, Math.min(exLeftToday(), Math.floor(recantoExchangeableCoins(save, ex.ledger?.totalFarmCoins) / RECANTO_FARM_COINS_PER_ELO_COIN)));
    const renderExchange = () => {
        const el = $('exchange');
        if (!exchangeOpen) { el.classList.add('is-hidden'); return; }
        const inElo = !!window.coupleId;
        const max = exMax();
        ex.amount = Math.max(max ? 1 : 0, Math.min(ex.amount, max));
        const left = exLeftToday();
        const earnedFree = recantoExchangeableCoins(save, ex.ledger?.totalFarmCoins);
        const rate = RECANTO_FARM_COINS_PER_ELO_COIN;
        let body;
        if (!recantoTestTools()) {
            body = '<p class="recanto-exchange-note">🌱 O câmbio por Elo Coins chega quando o Recanto sair da BETA. Por enquanto, suas moedas continuam valendo aqui na fazenda.</p>';
        } else if (!inElo) {
            body = '<p class="recanto-exchange-note">💗 O câmbio funciona dentro de um Elo. Sem Elo, suas moedas continuam valendo aqui na fazenda.</p>';
        } else if (ex.loading) {
            body = '<p class="recanto-exchange-note"><i class="ph-bold ph-spinner recanto-spin"></i> Conferindo seu limite de hoje…</p>';
        } else if (!ex.saved) {
            body = `<p class="recanto-exchange-note">📱 ${cloudStatus === 'denied' ? 'Sua conta recusou a gravação da fazenda' : cloudStatus === 'conflict' ? 'Sua conta tem outra fazenda, que este aparelho ainda não viu' : 'Sem conexão com a sua conta'}. O câmbio usa a fazenda salva na conta, então não dá para trocar agora. Suas moedas continuam guardadas neste aparelho.</p>
                <button class="recanto-exchange-go" data-click="recantoExchangeRetry()">Tentar de novo</button>`;
        } else {
            const why = left <= 0 ? 'Você já trocou o máximo de hoje. Volte amanhã! 🌙'
                : earnedFree < rate ? `Venda colheitas ou entregue pedidos para ganhar moedas trocáveis (mínimo 🪙 ${rate}).` : '';
            const stuck = save.coins - earnedFree; // moedas do começo da fazenda ou de teste
            body = `
                <div class="recanto-exchange-rate"><span>🪙 ${rate}</span><i class="ph-bold ph-arrow-right"></i><span>1 Elo Coin 💗</span></div>
                <div class="recanto-exchange-stats">
                    <div><small>Trocáveis</small><b>🪙 ${earnedFree}</b></div>
                    <div><small>Hoje</small><b>${RECANTO_DAILY_ELO_COIN_CAP - left}/${RECANTO_DAILY_ELO_COIN_CAP}</b></div>
                </div>
                ${stuck > 0 ? `<p class="recanto-settings-note">Você tem 🪙 ${save.coins}. Dessas, 🪙 ${stuck} não entram no câmbio: só valem as que você ganhou jogando e ainda não trocou.</p>` : ''}
                ${why ? `<p class="recanto-exchange-note">${escapeText(why)}</p>` : `
                <div class="recanto-exchange-stepper">
                    <button class="recanto-btn is-small" data-click="recantoExchangeStep(-1)" ${ex.amount <= 1 ? 'disabled' : ''}><i class="ph-bold ph-minus"></i></button>
                    <div><b>${ex.amount}</b><small>Elo Coins</small></div>
                    <button class="recanto-btn is-small" data-click="recantoExchangeStep(1)" ${ex.amount >= max ? 'disabled' : ''}><i class="ph-bold ph-plus"></i></button>
                </div>
                <div class="recanto-pills is-center">
                    <button class="recanto-pill" data-click="recantoExchangeSet(1)">1</button>
                    <button class="recanto-pill" data-click="recantoExchangeSet(10)" ${max < 10 ? 'disabled' : ''}>10</button>
                    <button class="recanto-pill" data-click="recantoExchangeSet(${max})">Máx. ${max}</button>
                </div>
                <button class="recanto-exchange-go" data-click="recantoExchangeConfirm()" ${ex.busy || !max ? 'disabled' : ''}>
                    ${ex.busy ? '<i class="ph-bold ph-spinner recanto-spin"></i> Trocando…' : `Trocar 🪙 ${ex.amount * rate} por ${ex.amount} Elo Coin${ex.amount > 1 ? 's' : ''}`}
                </button>`}
                ${ex.error ? `<p class="recanto-exchange-error">${escapeText(ex.error)}</p>` : ''}`;
        }
        el.innerHTML = `
            <div class="recanto-modal-card recanto-exchange">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">Câmbio do Recanto</p><b>Moedas da fazenda → Elo Coins</b></div>
                <button class="recanto-btn is-small" data-click="recantoCloseExchange()"><i class="ph-bold ph-x"></i></button></div>
                ${body}
                <p class="recanto-settings-note">Até ${RECANTO_DAILY_ELO_COIN_CAP} Elo Coins por dia (vira à meia-noite de Brasília). Só contam moedas ganhas vendendo e entregando pedidos. As Elo Coins vão para o seu saldo no Elo.</p>
            </div>`;
        el.classList.remove('is-hidden');
    };
    const openExchange = async () => {
        exchangeOpen = true; ex.error = ''; ex.amount = 1;
        ex.loading = !!window.coupleId && recantoTestTools();
        renderExchange();
        if (!ex.loading) return;
        const [ledger, status] = await Promise.all([loadExchangeLedger(uid), saver.flush()]);
        if (!exchangeOpen || !root.isConnected) return;
        ex.ledger = ledger; ex.loading = false; ex.saved = status === 'on';
        ex.amount = Math.max(1, Math.min(10, exMax()));
        renderExchange();
    };

    const showChooser = () => {
        const el = $('chooser');
        el.innerHTML = `
            <div class="recanto-modal-card">
                <p class="recanto-eyebrow">Recanto do Elo</p>
                <h3>Escolha seu personagem</h3>
                <p class="recanto-settings-note">Ele nasce com as cores e o estilo do seu avatar. Depois, só pelo guarda-roupa da casa.</p>
                <div class="recanto-body-options">
                    <button class="recanto-body-option" data-click="recantoChooseBody('m')"><span>🧑</span><b>Homem</b></button>
                    <button class="recanto-body-option" data-click="recantoChooseBody('f')"><span>👩</span><b>Mulher</b></button>
                </div>
            </div>`;
        el.classList.remove('is-hidden');
    };

    // ---------- Entrada ----------
    const input = { x: 0, z: 0, keys: new Set(), shift: false, runToggle: (() => { try { return localStorage.getItem(RUN_PREF_KEY) === '1'; } catch (_) { return false; } })() };
    const running = () => input.shift !== input.runToggle; // Shift inverte o modo do botão
    const syncRunBtn = () => {
        const btn = $('run');
        if (!btn) return;
        btn.classList.toggle('is-active', input.runToggle);
        btn.setAttribute('aria-pressed', String(input.runToggle));
        btn.innerHTML = input.runToggle ? '<i class="ph-bold ph-person-simple-run"></i><small>Correr</small>' : '<i class="ph-bold ph-person-simple-walk"></i><small>Andar</small>';
    };
    syncRunBtn();
    const joystick = $('joystick');
    const knob = joystick.querySelector('.recanto-joystick-knob');
    let joyPointer = null;
    const joyMove = e => {
        const r = joystick.getBoundingClientRect();
        const max = r.width * 0.38;
        let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > max) { dx = dx / len * max; dy = dy / len * max; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        input.x = dx / max;
        input.z = dy / max;
    };
    const joyEnd = () => { joyPointer = null; input.x = input.z = 0; knob.style.transform = ''; };
    const onJoyDown = e => { joyPointer = e.pointerId; joystick.setPointerCapture(e.pointerId); joyMove(e); };
    const onJoyMove = e => { if (e.pointerId === joyPointer) joyMove(e); };
    const onJoyUp = e => { if (e.pointerId === joyPointer) joyEnd(); };
    joystick.addEventListener('pointerdown', onJoyDown);
    joystick.addEventListener('pointermove', onJoyMove);
    joystick.addEventListener('pointerup', onJoyUp);
    joystick.addEventListener('pointercancel', onJoyUp);

    const KEY_DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
    const onKeyDown = e => {
        if (e.target?.closest?.('input, textarea')) return;
        unlockAudio();
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { input.shift = true; return; }
        if (e.code === 'KeyC' && !e.repeat) { setFreeLook(!freeLook); return; }
        if (e.code === 'KeyV' && !e.repeat) { G?.faceView(); return; }
        if (e.code === 'KeyR' && !e.repeat && farmDecor.active) { e.preventDefault(); farmDecor.rotate(); return; }
        if (e.code === 'Escape') {
            e.preventDefault();
            if (freeLook || performance.now() - lockReleasedAt < 400) { setFreeLook(false); return; } // o Esc só soltou o mouse
            if (tour) { endTour(); return; }
            if (photoMode) { closePhotoMode(); return; }
            if (farmDecor.active) { farmDecor.done(); return; }
            if (isRecantoFullscreen()) toggleRecantoFullscreen();
            else if (wardrobeOpen) window.recantoCloseWardrobe();
            else if (mailbox.open) mailbox.close();
            else if (vila.open) vila.close();
            else if (shopOpen) window.recantoCloseShop();
            else if (ordersOpen) window.recantoToggleOrders();
            else if (exchangeOpen) window.recantoCloseExchange();
            else if (settingsOpen) window.recantoToggleSettings();
            else window.recantoClose();
            return;
        }
        if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) window.recantoJump(); return; }
        if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) window.recantoAction(); return; }
        const digit = /^Digit([1-9])$/.exec(e.code);
        if (digit) { const key = hotbarItems()[Number(digit[1]) - 1]; if (key) window.recantoSelect(key); return; }
        if (KEY_DIRS[e.code]) { e.preventDefault(); input.keys.add(e.code); }
    };
    const onKeyUp = e => {
        input.keys.delete(e.code);
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.shift = false;
    };
    const onBlurKeys = () => { input.keys.clear(); input.shift = false; };
    window.addEventListener('blur', onBlurKeys);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Câmera: arrastar gira, pinça/roda aproxima, dois toques voltam ao padrão.
    // Câmera livre (Bloco E1): arrastar para os lados gira, para cima/baixo muda a altura; pinça/roda
    // aproxima até ver o rosto. Os toques mexem nos alvos (t*) e a câmera vai até eles suavemente.
    const ZOOM_MIN = 0.22, ZOOM_MAX = 1.45;
    const cam = { yaw: 0, zoom: 1, pitch: 0, tYaw: 0, tZoom: 1, tPitch: 0, face: null, pointers: new Map(), pinch: 0, lastTap: 0 };
    const zoomTo = z => { cam.tZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z)); };
    const resetCam = () => { cam.tYaw = cam.yaw - Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)); cam.tPitch = 0; cam.tZoom = 1; cam.face = null; syncFaceBtn(); };
    const syncFaceBtn = () => $('faceView')?.classList.toggle('is-active', !!cam.face);
    const ndc = new THREE.Vector2();
    const pointFromScreen = (x, y) => {
        const rect = host.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
        return farmDecor.floorPoint(ndc, camera);
    };
    const onCamDown = e => {
        if (freeLook && e.pointerType === 'mouse') { if (e.button === 0) G?.doAction(); return; }
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        cam.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { host.setPointerCapture?.(e.pointerId); } catch (_) { /* ponteiro já solto */ }
        if (cam.pointers.size === 1) {
            const now = performance.now();
            if (now - cam.lastTap < 300 && !house.decorating && !farmDecor.active && !photoMode) resetCam();
            cam.down = { x: e.clientX, y: e.clientY, t: now };
            cam.lastTap = now;
        }
        if (cam.pointers.size === 2) { const [a, b] = [...cam.pointers.values()]; cam.pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const onCamMove = e => {
        const prev = cam.pointers.get(e.pointerId);
        if (!prev) {
            if (farmDecor.placing && e.pointerType === 'mouse') farmDecor.moveTo(pointFromScreen(e.clientX, e.clientY));
            return;
        }
        const cur = { x: e.clientX, y: e.clientY };
        cam.pointers.set(e.pointerId, cur);
        if (cam.pointers.size === 1) {
            if (farmDecor.placing) farmDecor.moveTo(pointFromScreen(cur.x, cur.y));
            else if (farmDecor.active && !farmDecor.panelOpen && cam.down && cam.pointers.has(e.pointerId)
                && Math.hypot(cur.x - cam.down.x, cur.y - cam.down.y) > 8
                && farmDecor.beginDrag(pointFromScreen(cam.down.x, cam.down.y))) {
                farmDecor.moveTo(pointFromScreen(cur.x, cur.y));
            }
            else {
                cam.tYaw -= (cur.x - prev.x) * 0.008;
                cam.tPitch += (cur.y - prev.y) * 0.005;
            }
        }
        else if (cam.pointers.size === 2) {
            const [a, b] = [...cam.pointers.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (cam.pinch > 0) zoomTo(cam.tZoom * cam.pinch / d);
            cam.pinch = d;
        }
    };
    // Computador: o botão direito faz a ação de onde você está, como o Enter. É "mousedown" (e não
    // "pointerdown") para valer também com o botão esquerdo segurado, girando a câmera.
    const onRightClick = e => { if (e.button === 2) window.recantoAction(); };
    const onContextMenu = e => e.preventDefault();
    const onLockedMove = e => {
        if (document.pointerLockElement !== host) return;
        cam.tYaw -= (e.movementX || 0) * 0.0045;
        cam.tPitch += (e.movementY || 0) * 0.003;
    };
    const releaseLock = () => { if (document.pointerLockElement === host) document.exitPointerLock?.(); };
    // Câmera livre (V37): liga com o botão 🖱️ ou a tecla C; o mouse fica preso e só de mexer a câmera gira.
    // Os dois botões fazem a ação de onde você está (como o Enter). Esc solta o mouse.
    let freeLook = false, lockReleasedAt = 0;
    const setFreeLook = on => {
        if (on === freeLook) return;
        if (on) {
            if (menuOpen() || tour) return;
            freeLook = true;
            try { const p = host.requestPointerLock?.(); p?.catch?.(() => { freeLook = false; syncFreeLookBtn(); toast('Este navegador não deixou prender o mouse.'); }); }
            catch (_) { freeLook = false; }
        } else {
            freeLook = false;
            releaseLock();
        }
        syncFreeLookBtn();
    };
    const syncFreeLookBtn = () => $('freeLook')?.classList.toggle('is-active', freeLook);
    const onLockChange = () => {
        const locked = document.pointerLockElement === host;
        if (!locked) lockReleasedAt = performance.now();
        if (freeLook && locked) toast('🖱️ Câmera livre · clique faz a ação · Esc sai');
        if (freeLook && !locked) { freeLook = false; syncFreeLookBtn(); }
    };
    document.addEventListener('pointerlockchange', onLockChange);
    host.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('mousemove', onLockedMove);
    host.addEventListener('mousedown', onRightClick);
    const onCamUp = e => {
        const wasSingle = cam.pointers.size === 1 && cam.pointers.has(e.pointerId);
        cam.pointers.delete(e.pointerId); if (cam.pointers.size < 2) cam.pinch = 0;
        if (wasSingle && farmDecor.placing && e.type === 'pointerup') {
            farmDecor.moveTo(pointFromScreen(e.clientX, e.clientY));
            farmDecor.confirm();
        } else if (wasSingle && (house.decorating || farmDecor.decorating) && cam.down && e.type === 'pointerup'
            && Math.hypot(e.clientX - cam.down.x, e.clientY - cam.down.y) < 12 && performance.now() - cam.down.t < 450) {
            if (farmDecor.decorating) farmDecor.tap(pointFromScreen(e.clientX, e.clientY));
            else house.tap(pointFromScreen(e.clientX, e.clientY));
        }
    };
    const onWheel = e => { e.preventDefault(); zoomTo(cam.tZoom * (e.deltaY > 0 ? 1.08 : 0.92)); };
    host.addEventListener('pointerdown', onCamDown);
    host.addEventListener('pointermove', onCamMove);
    host.addEventListener('pointerup', onCamUp);
    host.addEventListener('pointercancel', onCamUp);
    host.addEventListener('wheel', onWheel, { passive: false });

    const fullscreenSupported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    const onFullscreenChange = () => {
        const btn = $('fullscreen');
        btn.style.display = fullscreenSupported ? '' : 'none';
        btn.innerHTML = `<i class="ph-bold ${isRecantoFullscreen() ? 'ph-corners-in' : 'ph-corners-out'}"></i>`;
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    onFullscreenChange();
    const onVisibility = () => { if (document.hidden) saver.flush(); };
    document.addEventListener('visibilitychange', onVisibility);

    // Onde a ação acontece: o objeto (at) ou o quadrado da plantação.
    const actionSpot = a => a?.at || (a?.tile ? tilePos(a.tile) : null);

    // ---------- Tutorial (V37): passeio guiado na primeira vez ----------
    // A câmera desliza até cada lugar, um ⬇ marca o ponto e um cartão explica. Nada é gravado no jogo;
    // "já vi" fica só neste aparelho (localStorage), então não mexe na nuvem nem nas Rules.
    const TOUR_KEY = `elo-recanto-tour-v1:${uid || 'anon'}`;
    let tour = null;
    const tourSteps = () => {
        const fine = window.matchMedia?.('(pointer: fine)').matches;
        const door = house.doorOf('p1');
        const side = door?.front === 'north' ? -1 : 1;
        const mail = door ? { x: door.x - 1.35 * side, z: door.z + 0.55 * side } : null;
        return [
            { title: 'Bem-vindo ao Recanto! 🌱', text: 'Esta é a fazenda de vocês dois: plante, colha, cuide dos animais e visite a fazenda do seu amor. Está em BETA: pode ter falhas, mas seu progresso fica salvo.' },
            { title: 'Como andar', text: fine
                ? 'Ande com WASD (ou as setas). Chegando perto de algo, um rótulo aparece em cima dele: use com o botão direito do mouse ou Enter. Arraste com o botão esquerdo para girar a câmera; a rodinha aproxima. O botão 🖱️ lá em cima (ou a tecla C) liga a câmera livre: é só mexer o mouse, e o Esc sai.'
                : 'Ande com o joystick no canto. Arraste a tela para girar a câmera e use dois dedos para aproximar. Chegando perto de algo, um rótulo aparece em cima dele: toque no botão grande para usar.' },
            { title: 'Plantação', at: FIELD_START, text: 'O ciclo é: arar a terra, plantar, regar e colher quando estiver pronto. A sua primeira plantação já está pronta para colher! Cada ação gasta energia ⚡ (a barra lá em cima), que volta com o tempo ou comendo o que você colheu.' },
            { title: 'Loja de sementes', at: SPOTS.shop, text: 'Compre sementes com moedas 🪙. Trigo, amora e arroz crescem em minutos e servem para começar; as outras levam horas e rendem mais. Cada estação tem as suas.' },
            { title: 'Poço', at: SPOTS.well, text: 'Encha o regador 💧 aqui. Planta regada cresce.' },
            { title: 'Caixa de venda e pedidos', at: SPOTS.crate, text: 'Venda colheitas e produtos aqui para ganhar moedas 🪙. O quadro 📋 lá em cima tem os pedidos do dia: entregá-los dá moedas extras.' },
            { title: 'Moedas e câmbio', at: SPOTS.bank, text: '🪙 são as moedas da fazenda. No câmbio, moedas ganhas jogando viram Elo Coins 💗, que valem no app (com limite por dia). Durante a BETA o câmbio fica fechado.' },
            mail && { title: 'Casa, correio e recados', at: mail, text: 'Entre em casa para decorar e trocar de roupa no guarda-roupa. Na caixa de correio 📬 chegam presentes, e na placa 📌 ficam os bilhetes que o seu amor deixa quando visita.' },
            { title: 'Portal do coração', at: SPOTS.portal, text: 'Pelo portal 💗 você visita a fazenda do seu amor: dá para regar, fazer carinho nos animais e deixar presentes e bilhetes.' },
            { title: 'Fazenda crescendo', at: RECANTO_WORKSHOP.sign, text: 'Com mais moedas: aumente a plantação, compre terrenos, construa galinheiro e celeiro, melhore as ferramentas na bancada e monte máquinas na oficina. As placas mostram o que dá para comprar.' },
            { title: 'Pronto! 💗', text: 'Os "Primeiros passos" no canto da tela mostram o que fazer agora. Para rever este passeio: Configurações ⚙️ → "Ver tutorial de novo". Bom plantio!' }
        ].filter(Boolean);
    };
    const renderTour = () => {
        const el = $('tour'), pin = $('tourPin');
        root.classList.toggle('is-touring', !!tour);
        if (!tour) { el.classList.add('is-hidden'); pin.classList.add('is-hidden'); renderSteps(); return; }
        const st = tour.steps[tour.i], last = tour.i === tour.steps.length - 1;
        $('steps').classList.add('is-hidden');
        tour.focus = st.at || null;
        el.innerHTML = `
            <p class="recanto-eyebrow">Tutorial · ${tour.i + 1}/${tour.steps.length}</p>
            <b>${escapeText(st.title)}</b>
            <p>${escapeText(st.text)}</p>
            <div class="recanto-tour-actions">
                ${last ? '' : '<button class="recanto-pill" data-click="recantoTourSkip()">Pular</button>'}
                ${tour.i > 0 ? '<button class="recanto-pill" data-click="recantoTourBack()">Voltar</button>' : ''}
                <button class="recanto-pill is-active" data-click="recantoTourNext()">${last ? 'Começar!' : 'Próximo'}</button>
            </div>`;
        el.classList.remove('is-hidden');
        pin.classList.toggle('is-hidden', !st.at);
    };
    const tourVec = new THREE.Vector3();
    const placeTourPin = () => {
        const at = tour ? tour.focus : stepFocus(); if (!at) return;
        tourVec.set(at.x, 2.4, at.z).project(camera);
        const w = host.clientWidth || 1, h = host.clientHeight || 1;
        $('tourPin').style.transform = `translate(${((tourVec.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tourVec.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)`;
    };
    const startTour = () => {
        if (visiting || !player.char || tour) return;
        setFreeLook(false);
        settingsOpen = false; renderSettings();
        tour = { i: 0, steps: tourSteps(), focus: null };
        renderTour();
        sfx('open');
    };
    const endTour = () => {
        if (!tour) return;
        tour = null;
        try { localStorage.setItem(TOUR_KEY, '1'); } catch (_) { /* sem espaço */ }
        renderTour();
    };
    const tourStep = d => {
        if (!tour) return;
        const next = tour.i + d;
        if (next >= tour.steps.length) { endTour(); sfx('claim'); return; }
        tour.i = Math.max(0, next);
        renderTour();
        sfx('select');
    };
    // ---------- Primeiros passos (fazenda nova, V37) ----------
    // A fazenda nova começa com a plantação pronta e sem sementes. Uma lista curta guia o primeiro ciclo:
    // colher → vender → comprar sementes → plantar → regar. Fica só neste aparelho (localStorage), sem Rules.
    const STEPS_KEY = `elo-recanto-steps-v1:${uid || 'anon'}`;
    const STEP_LIST = [
        { id: 'harvest', text: 'Colha a plantação pronta', emoji: '🌾', at: () => FIELD_START },
        { id: 'sell', text: 'Venda na caixa de venda', emoji: '📦', at: () => SPOTS.crate },
        { id: 'buy', text: 'Compre sementes na loja', emoji: '🛒', at: () => SPOTS.shop },
        { id: 'plant', text: 'Plante numa terra arada', emoji: '🌱', at: () => FIELD_START },
        { id: 'water', text: 'Regue e espere crescer', emoji: '💧', at: () => FIELD_START }
    ];
    let steps = null;
    try { steps = JSON.parse(localStorage.getItem(STEPS_KEY) || 'null'); } catch (_) { steps = null; }
    if (!steps && !visiting && !save.stats.harvested && !save.stats.earned) {
        const ripe = Object.values(save.tiles).filter(t => t.c && RECANTO_CROPS[t.c]?.starter).length;
        if (ripe) steps = { n: {}, goal: ripe };
    }
    const stepGoal = id => (id === 'harvest' ? steps?.goal || 1 : 1);
    const stepDone = id => (steps?.n?.[id] || 0) >= stepGoal(id);
    const currentStep = () => (steps && !steps.done ? STEP_LIST.find(s => !stepDone(s.id)) : null);
    const stepFocus = () => (inVila ? null : currentStep()?.at() || null);
    const saveSteps = () => { try { localStorage.setItem(STEPS_KEY, JSON.stringify(steps)); } catch (_) { /* sem espaço */ } };
    const renderSteps = () => {
        const el = $('steps'), pin = $('tourPin');
        if (!el) return;
        const cur = currentStep();
        if (!cur || tour || visiting) { el.classList.add('is-hidden'); if (!tour) pin.classList.add('is-hidden'); return; }
        el.innerHTML = `<p class="recanto-eyebrow">Primeiros passos</p>${STEP_LIST.map(s => {
            const done = stepDone(s.id), n = Math.min(steps.n[s.id] || 0, stepGoal(s.id));
            const count = stepGoal(s.id) > 1 && !done ? ` (${n}/${stepGoal(s.id)})` : '';
            return `<div class="recanto-step${done ? ' is-done' : s === cur ? ' is-now' : ''}"><span>${done ? '✓' : s.emoji}</span>${escapeText(s.text)}${count}</div>`;
        }).join('')}`;
        el.classList.remove('is-hidden');
        pin.classList.remove('is-hidden');
    };
    const stepMark = (id, k = 1) => {
        if (!steps || steps.done || visiting) return;
        const before = currentStep();
        steps.n[id] = (steps.n[id] || 0) + k;
        if (!currentStep()) {
            steps.done = 1;
            toast('Você aprendeu o ciclo da fazenda! 🌱 Agora é com você.');
            sfx('claim');
        } else if (before && before !== currentStep()) sfx('select');
        saveSteps();
        renderSteps();
    };

    const maybeStartTour = () => {
        let seen = false;
        try { seen = localStorage.getItem(TOUR_KEY) === '1'; } catch (_) { /* sem acesso */ }
        if (!seen) startTour();
    };

    // ---------- Escolha do quadrado ----------
    const nearestTile = (x, z, maxDist) => {
        const i = Math.round(x - FIELD.x0), j = Math.round(z - FIELD.z0);
        let best = null, bestD = maxDist;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || !cellInRects(fieldRects, ii, jj)) continue;
            const d = Math.hypot(FIELD.x0 + ii - x, FIELD.z0 + jj - z);
            if (d < bestD) { bestD = d; best = { i: ii, j: jj }; }
        }
        return best;
    };
    // O mais perto de um ponto um pouco à frente; "gruda" no anterior para não ficar pulando.
    let sticky = null;
    const targetTile = () => {
        const fx = player.x + player.dir.x * 0.6, fz = player.z + player.dir.z * 0.6;
        if (sticky && Math.hypot(FIELD.x0 + sticky.i - fx, FIELD.z0 + sticky.j - fz) < 0.62) return sticky;
        sticky = nearestTile(fx, fz, 0.8) || nearestTile(player.x, player.z, 0.55);
        return sticky;
    };
    const near = (spot, d = spot.r) => Math.hypot(player.x - spot.x, player.z - spot.z) < d;
    const tilePos = t => ({ x: FIELD.x0 + t.i, z: FIELD.z0 + t.j });

    const seedToPlant = () => {
        if (save.sel.startsWith('seed:') && invCount(save, save.sel) > 0) return save.sel.slice(5);
        const first = Object.keys(save.inv).find(k => k.startsWith('seed:'));
        return first ? first.slice(5) : null;
    };

    // ---------- Ações ----------
    const rawAction = () => {
        if (!player.char) return { label: '', disabled: true };
        if (farmDecor.active) return { label: '', disabled: true };
        if (seat) return { kind: 'house', label: 'Levantar', icon: 'ph-person-simple', visitOk: true, anim: null, at: { x: seat.x, z: seat.z }, run: () => standUp() };
        if (inVila) return vila.action(player, { leave: () => goVila(false) }) || { kind: 'idle', label: '', disabled: true };
        if (!visiting && !house.inside && vila.nearFarmGate(player)) {
            return { kind: 'vila', label: `Ir para ${VILA_NAME}`, icon: 'ph-signpost', at: FARM_GATE, run: () => goVila(true) };
        }
        // Pela frente ou pelos lados: quem está atrás do encosto dá a volta.
        const bench = !house.inside && player.char.sitPose && SEATS.find(b => Math.hypot(player.x - b.x, player.z - b.z) < 1.4
            && (player.x - b.x) * Math.sin(b.rot) + (player.z - b.z) * Math.cos(b.rot) > -0.2);
        if (bench) return { kind: 'house', label: bench.label, icon: 'ph-armchair', visitOk: true, anim: null, at: { x: bench.x, z: bench.z }, run: () => sitOn(bench) };
        if (house.inside) {
            if (house.decorating) return { label: '', disabled: true };
            if (house.nearWardrobe(player)) return { kind: 'house', label: 'Guarda-roupa', icon: 'ph-t-shirt', run: () => { if (save.look) openWardrobe(); } };
            if (house.nearDoorInside(player)) return { kind: 'house', label: 'Sair de casa', icon: 'ph-door-open', visitOk: true, run: () => house.walkOut(player) };
        } else {
            const door = house.nearDoorOutside(player);
            if (door) return { kind: 'house', label: visiting ? 'Entrar na casa' : 'Entrar em casa', icon: 'ph-door-open', visitOk: true, run: () => house.walkIn(door, player) };
            const mb = mailbox.actionAt(player);
            if (mb) return mb;
            const animal = animals.actionAt(player);
            if (animal) return animal;
            const tb = toolBench.actionAt(player);
            if (tb) return tb;
            const mach = workshop.actionAt(player);
            if (mach) return mach;
            const est = estate.actionAt(player);
            if (est) return est;
        }
        if (near(SPOTS.shop)) return { kind: 'shop', label: 'Loja de sementes', icon: 'ph-storefront', run: () => { shopOpen = true; renderShop(); sfx('open'); } };
        if (near(SPOTS.well)) {
            const wMax = waterMax(save);
            return save.water < wMax
                ? { kind: 'water', label: `Encher regador (${save.water}/${wMax})`, icon: 'ph-drop-half-bottom', anim: { name: 'PickUp', speed: 0.9, prop: 'can' }, run: () => {
                    save.water = wMax; burst(SPOTS.well, 'water'); sfx('refill');
                    fx.float(SPOTS.well, `💧 ${wMax}/${wMax}`, 'water', { y: 2 });
                    fx.fly(SPOTS.well, '💧', () => slotFor('water'), { y: 1.2 });
                } }
                : { kind: 'idle', label: 'Regador cheio', icon: 'ph-drop', disabled: true };
        }
        if (near(SPOTS.crate)) {
            const unitPrice = k => (k.startsWith('prod:') ? productInfo(k)?.sellPrice : RECANTO_CROPS[k.slice(5)]?.sellPrice) || 0;
            const crops = Object.keys(save.inv).filter(k => (k.startsWith('crop:') || k.startsWith('prod:')) && unitPrice(k) > 0);
            const total = crops.reduce((s, k) => s + invCount(save, k) * unitPrice(k), 0);
            const n = crops.reduce((s, k) => s + invCount(save, k), 0);
            return n > 0
                ? { kind: 'sell', label: `Vender ${n} (🪙 ${total})`, icon: 'ph-coins', run: () => {
                    crops.forEach(k => { delete save.inv[k]; });
                    save.coins += total; save.stats.earned += total; coinHold = 0.55;
                    progressOrder('sell', '', n); stepMark('sell');
                    burst(SPOTS.crate, 'sell'); sfx('sell');
                    fx.float(SPOTS.crate, `+${total} 🪙`, 'coin', { y: 1.3 });
                    for (let c = 0; c < Math.min(6, 2 + Math.floor(n / 3)); c++) {
                        fx.fly(SPOTS.crate, '🪙', () => $('coins'), { y: 0.9, delay: c * 0.09, onArrive: () => sfx('coin') });
                    }
                } }
                : { kind: 'idle', label: 'Caixa de venda', icon: 'ph-package', disabled: true };
        }
        if (near(SPOTS.bank)) return { kind: 'bank', label: 'Câmbio 🪙 → 💗', icon: 'ph-swap', run: () => { sfx('open'); openExchange(); } };
        if (near(SPOTS.portal)) return portalAction();

        const tile = targetTile();
        if (tile) {
            const key = tileKey(tile.i, tile.j);
            const t = save.tiles[key];
            const at = tilePos(tile);
            // Ferramentas melhores (bloco C4): a ação vale para os quadrados da área que estão no mesmo ponto.
            const reach = (toolId, ok) => toolCells(toolNow(save, toolId).area, tile.i, tile.j, player.dir.x, player.dir.z)
                .filter(c => c.i >= 0 && c.j >= 0 && cellInRects(fieldRects, c.i, c.j) && ok(save.tiles[tileKey(c.i, c.j)]));
            const times = n => (n > 1 ? ` ×${n}` : '');
            if (!t) {
                const cost = toolNow(save, 'hoe').cost;
                if (energyNow() < cost) return { kind: 'blocked', label: 'Sem energia', icon: 'ph-battery-empty', tile, disabled: true };
                const cells = reach('hoe', x => !x).slice(0, Math.max(1, Math.floor(energyNow() / cost)));
                return { kind: 'till', label: `Arar${times(cells.length)}`, icon: 'ph-shovel', tile, tiles: cells, run: () => {
                    cells.forEach(c => { save.tiles[tileKey(c.i, c.j)] = { c: '', w: 0 }; burst(tilePos(c), 'till'); });
                    const spent = Math.round(cost * cells.length * 10) / 10;
                    spendEnergy(spent); sfx('till'); shake = 0.09 + 0.02 * (cells.length - 1); fx.float(at, `−${spent} ⚡`, 'cost', { y: 0.9 }); progressOrder('till', '', cells.length);
                } };
            }
            if (!t.c) {
                const id = seedToPlant();
                if (!id) return { kind: 'blocked', label: 'Sem sementes (loja)', icon: 'ph-storefront', tile, disabled: true };
                const crop = RECANTO_CROPS[id];
                const cells = reach('seeder', x => x && !x.c).slice(0, invCount(save, `seed:${id}`));
                return { kind: 'plant', label: `Plantar ${crop.emoji}${times(cells.length)}`, icon: 'ph-plant', tile, tiles: cells, run: () => {
                    cells.forEach(c => { const x = save.tiles[tileKey(c.i, c.j)]; x.c = id; x.w = 0; burst(tilePos(c), 'plant'); });
                    invAdd(save, `seed:${id}`, -cells.length); stepMark('plant'); sfx('plant'); fx.float(at, cells.length > 1 ? `🌱 ×${cells.length}` : '🌱', 'crop', { y: 0.8 }); cropsDirty = true;
                } };
            }
            if (!t.w) {
                if (save.water <= 0) return { kind: 'blocked', label: 'Regador vazio (poço)', icon: 'ph-drop-slash', tile, disabled: true };
                const cost = RECANTO_ENERGY_COST.water;
                if (energyNow() < cost) return { kind: 'blocked', label: 'Sem energia', icon: 'ph-battery-empty', tile, disabled: true };
                const cells = reach('can', x => x && x.c && !x.w).slice(0, Math.min(save.water, Math.max(1, Math.floor(energyNow() / cost))));
                return { kind: 'water', label: `Regar${times(cells.length)} (${save.water})`, icon: 'ph-drop', tile, tiles: cells, run: () => {
                    const now = Date.now();
                    cells.forEach(c => { save.tiles[tileKey(c.i, c.j)].w = now; burst(tilePos(c), 'water'); });
                    save.water -= cells.length; spendEnergy(cost * cells.length); stepMark('water'); sfx('water'); fx.float(at, `💧 ${save.water}`, 'water', { y: 1 }); progressOrder('water', '', cells.length); cropsDirty = true;
                } };
            }
            const p = tileProgress(t);
            const crop = RECANTO_CROPS[t.c];
            if (p < 1 && !t.f && invCount(save, RECANTO_ADUBO.key) > 0) {
                return { kind: 'plant', label: `Adubar ${RECANTO_ADUBO.emoji} (${invCount(save, RECANTO_ADUBO.key)})`, icon: 'ph-flask', tile, run: () => {
                    t.f = 1; invAdd(save, RECANTO_ADUBO.key, -1); burst(at, 'plant'); sfx('plant'); fx.float(at, `${RECANTO_ADUBO.emoji} 2× mais rápido`, 'crop', { y: 1 }); cropsDirty = true;
                } };
            }
            if (p < 1) {
                const left = crop.growMs * (1 - p) / growSpeed(t);
                return { kind: 'wait', label: `${crop.emoji} ${Math.floor(p * 100)}% · ${hours(left)}`, icon: 'ph-hourglass-medium', tile, disabled: true };
            }
            const ripe = reach('sickle', x => x && x.c && x.w && tileProgress(x) >= 1);
            return { kind: 'harvest', label: `Colher ${crop.emoji}${times(ripe.length)}`, icon: 'ph-basket', tile, tiles: ripe, run: () => {
                if (!t.c) return;
                ripe.forEach((c, k) => {
                    const x = save.tiles[tileKey(c.i, c.j)];
                    if (!x?.c) return;
                    const cr = RECANTO_CROPS[x.c], pos = tilePos(c);
                    invAdd(save, `crop:${x.c}`, 1); save.stats.harvested += 1;
                    x.c = ''; x.w = 0; delete x.f; delete x.h;
                    burst(pos, 'harvest');
                    if (k < 4) fx.fly(pos, cr.emoji, () => slotFor(`crop:${cr.id}`), { delay: k * 0.06 });
                    progressOrder('harvest', cr.id);
                });
                cropsDirty = true; sfx('harvest'); player.char.setMood('happy'); stepMark('harvest', ripe.length);
                fx.float(at, `+${ripe.length} ${crop.emoji}`, 'crop', { y: 1.2 });
            } };
        }

        // Ovo e leite também dão energia.
        if (save.sel.startsWith('prod:') && invCount(save, save.sel) > 0 && productInfo(save.sel)?.energy > 0) {
            const p = productInfo(save.sel);
            if (energyNow() >= RECANTO_ENERGY_MAX - 0.5) return { kind: 'idle', label: 'Energia cheia', icon: 'ph-lightning', disabled: true };
            return { kind: 'eat', label: `Comer ${p.emoji} (+${p.energy})`, icon: 'ph-fork-knife', run: () => {
                invAdd(save, save.sel, -1); gainEnergy(p.energy);
                burst({ x: player.x, z: player.z }, 'eat', 1.2); sfx('eat');
                fx.float({ x: player.x, z: player.z }, `+${p.energy} ⚡`, 'energy', { y: 2.3 });
            } };
        }
        // Fora do campo, com comida escolhida: comer.
        if (save.sel.startsWith('crop:') && invCount(save, save.sel) > 0) {
            const crop = RECANTO_CROPS[save.sel.slice(5)];
            if (energyNow() >= RECANTO_ENERGY_MAX - 0.5) return { kind: 'idle', label: 'Energia cheia', icon: 'ph-lightning', disabled: true };
            return { kind: 'eat', label: `Comer ${crop.emoji} (+${crop.energy})`, icon: 'ph-fork-knife', run: () => {
                invAdd(save, save.sel, -1); gainEnergy(crop.energy);
                burst({ x: player.x, z: player.z }, 'eat', 1.2); sfx('eat');
                fx.float({ x: player.x, z: player.z }, `+${crop.energy} ⚡`, 'energy', { y: 2.3 });
                fx.fly({ x: player.x, z: player.z }, '⚡', () => $('energy'), { y: 1.6, delay: 0.15 });
                progressOrder('eat');
            } };
        }
        return { label: '', disabled: true };
    };

    // Rótulo pequeno em cima do objeto (V37): só aparece perto dele e some ao se afastar.
    // Nos quadrados da plantação só aparece com o personagem parado, para não piscar ao andar pelo campo.
    const hintVec = new THREE.Vector3();
    let hintKey = '', hintSince = 0;
    const updateHint = (action, walking) => {
        const el = $('hint');
        const at = actionSpot(action) || (action?.label ? { x: player.x + player.dir.x * 0.9, z: player.z + player.dir.z * 0.9 } : null);
        const show = !!(action?.label && at && !menuOpen() && !house.decorating && !farmDecor.decorating && !traveling && !tour && !(action.tile && walking));
        const key = show ? `${action.label}|${action.kind}|${action.disabled ? 1 : 0}` : '';
        if (key !== hintKey) {
            hintKey = key; hintSince = performance.now();
            if (show) { el.textContent = action.label; el.dataset.kind = action.disabled ? 'idle' : (action.kind || 'idle'); }
        }
        const visible = show && performance.now() - hintSince > 140;
        el.classList.toggle('is-hidden', !visible);
        if (!visible) return;
        hintVec.set(at.x, action.tile ? 0.9 : 1.9, at.z).project(camera);
        const w = host.clientWidth || 1, h = host.clientHeight || 1;
        el.style.transform = `translate(${((hintVec.x + 1) / 2 * w).toFixed(1)}px, ${((1 - hintVec.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)`;
    };

    let lastActionKey = '';
    const refreshActionButton = action => {
        const key = `${action.kind}|${action.label}|${action.icon}|${action.disabled ? 1 : 0}`;
        if (key === lastActionKey) return;
        lastActionKey = key;
        const btn = $('action');
        btn.parentElement.dataset.kind = action.kind || 'idle';
        btn.classList.toggle('is-disabled', !!action.disabled || !action.label);
        btn.innerHTML = `<i class="ph-fill ${action.icon || 'ph-hand-pointing'}"></i>`;
        $('actionLabel').textContent = action.label || '';
    };

    // ---------- Visual do campo ----------
    const soilColor = new THREE.Color();
    let cropTimer = 0;
    const rebuildField = () => {
        const groups = new Map();
        let soil = 0, stars = 0, hearts = 0;
        Object.entries(save.tiles).forEach(([key, t]) => {
            const [i, j] = key.split(',').map(Number);
            if (!cellInRects(fieldRects, i, j)) return;
            const x = FIELD.x0 + i, z = FIELD.z0 + j;
            soilMesh.setMatrixAt(soil, m4.makeTranslation(x, 0.04, z));
            const p = tileProgress(t);
            soilMesh.setColorAt(soil, soilColor.copy(t.c && t.w && p < 1 ? SOIL_WET : SOIL_DRY));
            soil++;
            if (!t.c) return;
            const stage = t.w ? recantoCropStage(p) : 1;
            const gkey = `${t.c}_${stage}`;
            if (!groups.has(gkey)) groups.set(gkey, []);
            const scale = (cropRender.scale[t.c] || 0.3) * (t.w ? 1 : 0.7);
            const cluster = RECANTO_CROPS[t.c]?.cluster || 1;
            // Várias mudas no mesmo quadrado (arroz): uma no meio e as outras em volta, um pouco menores.
            for (let k = 0; k < cluster; k++) {
                const a = (k / Math.max(1, cluster - 1)) * Math.PI * 2 + i + j, r = k ? 0.24 : 0;
                groups.get(gkey).push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: 0.08, scale: scale * (k ? 0.85 : 1), rotY: (i * 7 + j * 3 + k * 2) % 6 });
            }
            if (p >= 1) { readyStars.setMatrixAt(stars++, m4.makeTranslation(x, 1.25, z)); }
            if (t.h) careHearts.setMatrixAt(hearts++, m4.makeTranslation(x + 0.3, 0.2, z + 0.32));
        });
        soilMesh.count = soil;
        soilMesh.instanceMatrix.needsUpdate = true;
        if (soilMesh.instanceColor) soilMesh.instanceColor.needsUpdate = true;
        readyStars.count = stars;
        readyStars.instanceMatrix.needsUpdate = true;
        careHearts.count = hearts;
        careHearts.instanceMatrix.needsUpdate = true;
        cropRender.byKey.forEach((inst, k) => inst.setItems(groups.get(k) || []));
    };

    // ---------- Dia e noite ----------
    // "Avançar 1 semana" (teste) só vale nesta sessão: estação e loja semanal andam juntas.
    const clockNow = () => Date.now() + (save.shift || 0) + testWeekShift;
    const skyColor = new THREE.Color();
    let lastSeason = -1;
    const updateDayNight = () => {
        const f = recantoDayFraction(clockNow());
        let edge, night;
        if (f < RECANTO_DAYLIGHT_FRACTION) {
            const p = f / RECANTO_DAYLIGHT_FRACTION;
            edge = smooth(Math.min(p, 1 - p) / 0.12);
            skyColor.copy(SKY.dusk).lerp(SKY.day, edge);
            sun.color.set('#ffd9b0').lerp(new THREE.Color('#fff4e0'), edge);
            sun.intensity = 0.5 + 2.0 * edge;
            hemi.intensity = 0.8 + 0.6 * edge;
            hemi.color.set('#ffffff');
            const angle = Math.PI * p;
            sun.position.set(player.x + Math.cos(angle) * 10, 2 + Math.sin(angle) * 12, player.z - 4);
            night = false;
        } else {
            const n = (f - RECANTO_DAYLIGHT_FRACTION) / (1 - RECANTO_DAYLIGHT_FRACTION);
            edge = smooth(Math.min(n, 1 - n) / 0.18);
            skyColor.copy(SKY.dusk).lerp(SKY.night, edge);
            sun.color.set('#a9bcff');
            sun.intensity = 0.8;
            hemi.intensity = 0.8;
            hemi.color.set('#b4c2ff');
            sun.position.set(player.x - 6, 12, player.z + 2);
            night = true;
        }
        sun.target.position.set(player.x, 0, player.z);
        scene.background.copy(skyColor);
        scene.fog.color.copy(skyColor);
        audio.setNight(night);
        post?.setNight(night);
        setCharacterLight({ intensity: night ? 0.08 : 0.08 + 0.12 * edge });
        fireflies.visible = night && preset.effects >= 1;
        const season = recantoSeasonIndex(clockNow());
        if (season !== lastSeason) { lastSeason = season; groundMat.color.set(SEASON_GROUND[season]); }
        return night;
    };

    let lastClock = '';
    const updateClock = night => {
        const label = `${night ? '🌙' : '☀️'} ${recantoClockLabel(clockNow())} · ${recantoSeasonName(clockNow())}`;
        if (label !== lastClock) { lastClock = label; $('clock').textContent = label; }
    };

    // ---------- Movimento ----------
    const collide = () => {
        if (inVila) { vila.collide(player, PLAYER_RADIUS); return; }
        player.x = Math.max(-HALF_WORLD, Math.min(HALF_WORLD, player.x));
        player.z = Math.max(-HALF_WORLD, Math.min(HALF_WORLD, player.z));
        colliders.concat(estate.colliders, animals.colliders, toolBench.colliders, workshop.colliders, mailbox.colliders, vila.farmColliders, farmDecor.colliders).forEach(c => {
            if (c.type === 'circle') {
                const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz), min = c.r + PLAYER_RADIUS;
                if (d < min && d > 0.0001) { player.x = c.x + dx / d * min; player.z = c.z + dz / d * min; }
            } else {
                const minX = c.minX - PLAYER_RADIUS, maxX = c.maxX + PLAYER_RADIUS, minZ = c.minZ - PLAYER_RADIUS, maxZ = c.maxZ + PLAYER_RADIUS;
                if (player.x > minX && player.x < maxX && player.z > minZ && player.z < maxZ) {
                    const pushes = [[player.x - minX, 'x', minX], [maxX - player.x, 'x', maxX], [player.z - minZ, 'z', minZ], [maxZ - player.z, 'z', maxZ]];
                    pushes.sort((a, b) => a[0] - b[0]);
                    player[pushes[0][1]] = pushes[0][2];
                }
            }
        });
        house.collide(player);
    };

    // ---------- Câmera que não atravessa construções (Bloco E1) ----------
    // Com a câmera livre ela pode ir para trás de uma casa. Se algo grande (parede, telhado, celeiro) fica
    // entre ela e o personagem, ela chega mais perto na hora e volta devagar. Grama, árvores (instanciadas),
    // postes e coisas baixas não contam.
    const camRay = new THREE.Raycaster();
    const camDir = new THREE.Vector3(), camFrom = new THREE.Vector3(), occBox = new THREE.Box3();
    let occluders = [], occludersAge = Infinity, camReach = Infinity;
    const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const refreshOccluders = () => {
        occluders = [];
        scene.traverse(o => {
            if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.character || o.userData.crop || o.isSprite) return;
            occBox.setFromObject(o);
            const tall = occBox.max.y - occBox.min.y >= 1.1 && occBox.max.y >= 1.5;
            const wide = Math.max(occBox.max.x - occBox.min.x, occBox.max.z - occBox.min.z) >= 0.8;
            if (tall && wide) occluders.push(o);
        });
    };
    const keepCameraClear = (dt, lookY) => {
        if ((occludersAge += dt) > 4) { occludersAge = 0; refreshOccluders(); }
        camFrom.set(focus.x, lookY, focus.z);
        camDir.subVectors(camera.position, camFrom);
        const full = camDir.length();
        if (full < 0.01) return;
        camDir.multiplyScalar(1 / full);
        camRay.set(camFrom, camDir);
        camRay.far = full;
        const hit = camRay.intersectObjects(occluders, false).find(h => shown(h.object));
        const want = hit ? Math.max(0.7, hit.distance - 0.35) : full;
        camReach = want < camReach ? want : camReach + (want - camReach) * (1 - Math.exp(-dt * 2.5));
        if (camReach < full) camera.position.copy(camFrom).addScaledVector(camDir, camReach);
        else camReach = full;
    };

    // ---------- Sentar, carregar e ver de frente (Bloco E1) ----------
    let seat = null, moveLock = 0;
    let seatMove = null, seatLift = 0; // ida e volta entre o chão e o assento
    const slideTo = (x, z, lift, dur) => { seatMove = { x0: player.x, z0: player.z, y0: seatLift, x, z, y: lift, t: 0, dur }; };
    const seatStep = dt => {
        if (!seatMove) return;
        const m = seatMove;
        m.t = Math.min(1, m.t + dt / m.dur);
        const k = smooth(m.t);
        player.x = m.x0 + (m.x - m.x0) * k; player.z = m.z0 + (m.z - m.z0) * k; seatLift = m.y0 + (m.y - m.y0) * k;
        if (m.t >= 1) seatMove = null;
    };
    const sitOn = b => {
        const pose = player.char?.sitPose;
        if (!player.char?.sit || !pose) return;
        seat = b;
        const fx = Math.sin(b.rot), fz = Math.cos(b.rot);
        player.dir.set(fx, 0, fz);
        // O quadril fica atrás da origem do personagem (os pés): é ele que vai para o meio do assento.
        slideTo(b.x + fx * pose.back, b.z + fz * pose.back, b.seatY - pose.height, 0.55);
        player.char.sit(true);
        sfx('select');
    };
    const standUp = () => {
        if (!seat) return;
        const b = seat;
        seat = null;
        const t = player.char?.sit?.(false) || 0;
        moveLock = Math.min(0.9, t * 0.75);
        // Sai pela frente, já fora do banco.
        slideTo(b.x + Math.sin(b.rot) * b.exit, b.z + Math.cos(b.rot) * b.exit, 0, Math.max(0.3, moveLock));
    };
    let carryKey = '';
    const updateCarry = () => {
        const sel = !visiting && save.sel && (save.sel.startsWith('crop:') || save.sel.startsWith('prod:')) && invCount(save, save.sel) > 0 ? save.sel : '';
        if (sel === carryKey || !player.char?.carry) return;
        carryKey = sel;
        if (!sel) { player.char.carry(null); return; }
        const info = itemInfo(sel);
        player.char.carry({ emoji: info?.emoji || '🧺', color: CARRY_COLOR[sel.slice(5)] || '#e9c46a' });
    };
    const faceAngle = () => Math.atan2(player.dir.x, player.dir.z);
    const leaveFaceView = () => {
        if (!cam.face) return;
        const back = cam.face;
        cam.face = null;
        cam.tPitch = back.pitch; cam.tZoom = back.zoom;
        syncFaceBtn();
    };
    const faceView = () => {
        if (!player.char || menuOpen() || tour) return;
        if (cam.face) { leaveFaceView(); return; }
        cam.face = { pitch: cam.tPitch, zoom: cam.tZoom };
        const target = faceAngle();
        cam.tYaw = cam.yaw + Math.atan2(Math.sin(target - cam.yaw), Math.cos(target - cam.yaw));
        cam.tPitch = 0.16 - Math.atan2(camBase.y, camBase.z);
        // Plano frontal deve aproximar o rosto, não apenas o tronco.
        cam.tZoom = 0.22;
        syncFaceBtn();
        if (!seat) setTimeout(() => { if (cam.face) player.char?.setMood('wave'); }, 450);
    };

    // Pulo "de desenho animado": estica ao subir e achata ao pousar (o pacote não tem animação de pulo).
    let squash = 0, wasAirborne = false, stepDist = 0;
    const focus = new THREE.Vector3(player.x, 0, player.z);
    const camOffset = new THREE.Vector3();
    const camBase = CAMERA_OFFSET.clone();
    let lastNight = false;
    const lookTarget = new THREE.Vector3();
    const update = (dt, time) => {
        farmDecor.update();
        let ix = input.x, iz = input.z;
        input.keys.forEach(code => { ix += KEY_DIRS[code][0]; iz += KEY_DIRS[code][1]; });
        const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
        let mx = ix * cy + iz * sy, mz = -ix * sy + iz * cy;
        let len = Math.hypot(mx, mz);
        if (tour) { mx = mz = 0; len = 0; }
        if (seat) {
            // Sentado: mexer o joystick/teclado levanta.
            if (len > 0.15 && !menuOpen()) standUp();
            mx = mz = 0; len = 0;
        }
        if (moveLock > 0) { moveLock -= dt; mx = mz = 0; len = 0; }
        seatStep(dt);
        if (traveling && !leaving && !traveling.step(dt) && !leaving) traveling = null;
        if (visiting && (helpTimer += dt) > 10) { helpTimer = 0; flushHelp(); }
        const moving = len > 0.15 && !!player.char && !menuOpen() && !traveling;
        // Só a direção do joystick importa (um toquinho na borda anda devagar); a velocidade vem do modo.
        const gait = running() ? 'run' : 'walk';
        const k = len >= 0.35 ? 1 : 0.6;
        const speedNow = (gait === 'run' ? RUN_SPEED : WALK_SPEED) * k;
        if (moving) {
            if (cam.face) leaveFaceView();
            mx /= len; mz /= len;
            player.x += mx * speedNow * dt;
            player.z += mz * speedNow * dt;
            player.dir.set(mx, 0, mz);
            collide();
            if (player.y === 0) { stepDist += speedNow * dt; if (stepDist > STEP_EVERY[gait]) { stepDist = 0; sfx('step'); } }
        }
        updateCarry();
        if (player.char) {
            const g = player.char.group;
            if (player.y > 0 || player.vy > 0) {
                player.vy -= JUMP_GRAVITY * dt;
                player.y = Math.max(0, player.y + player.vy * dt);
                if (player.y === 0) player.vy = 0;
            }
            const airborne = player.y > 0;
            if (wasAirborne && !airborne) { squash = 1; sfx('land'); } // pousou
            wasAirborne = airborne;
            squash = Math.max(0, squash - dt * 7);
            // Com as animações de pulo (UAL) o "estica e achata" fica bem mais leve.
            const soft = player.char.has?.('JumpAir') ? 0.4 : 1;
            const stretch = airborne ? 1 + Math.max(0, player.vy) * 0.025 * soft : 1 - Math.sin(squash * Math.PI) * 0.14 * soft;
            const base = g.userData.baseScale || (g.userData.baseScale = g.scale.x);
            g.scale.set(base / Math.sqrt(stretch), base * stretch, base / Math.sqrt(stretch));
            g.position.set(player.x, player.y + seatLift, player.z);
            const targetRot = Math.atan2(player.dir.x, player.dir.z);
            let diff = targetRot - g.rotation.y;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            g.rotation.y += diff * Math.min(1, dt * 14);
            player.char.update(dt, moving, k, { gait, speed: speedNow, airborne });
            if (photoMode && photoMode.pose !== 'sit') {
                photoMode.poseTimer -= dt;
                if (photoMode.poseTimer <= 0) {
                    player.char.setMood?.(photoMode.pose === 'wave' ? 'wave' : 'happy');
                    photoMode.poseTimer = photoMode.pose === 'wave' ? 1.7 : 1.25;
                }
            }
        }
        blob.position.set(player.x, 0.02 + (photoMode ? PHOTO_STAGE.y : 0), player.z);
        blob.scale.setScalar(1 - Math.min(0.5, player.y * 0.6));

        const ft = tour?.focus || player;
        focus.lerp(lookTarget.set(ft.x, 0, ft.z), 1 - Math.exp(-dt * (tour ? 2.6 : 6)));
        if (tour || steps) placeTourPin();
        // Dentro de casa a câmera sobe (vista de cima); a troca é suave.
        camBase.lerp(house.inside ? HOUSE_CAMERA : CAMERA_OFFSET, 1 - Math.exp(-dt * 5));
        // Câmera livre: altura (pitch) e distância em volta do personagem, indo até os alvos com suavidade.
        const basePitch = Math.atan2(camBase.y, camBase.z), baseDist = Math.hypot(camBase.y, camBase.z);
        const minPitch = house.inside ? 0.8 : 0.1, maxPitch = 1.38;
        cam.tPitch = Math.max(minPitch - basePitch, Math.min(maxPitch - basePitch, cam.tPitch));
        const ease = 1 - Math.exp(-dt * 10);
        if (photoMode) photoLens(ease, basePitch, baseDist);
        cam.yaw += (cam.tYaw - cam.yaw) * ease;
        cam.pitch += (cam.tPitch - cam.pitch) * ease;
        cam.zoom += (cam.tZoom - cam.zoom) * ease;
        const pitch = Math.max(minPitch, Math.min(maxPitch, basePitch + cam.pitch)), dist = baseDist * cam.zoom;
        camOffset.set(Math.sin(cam.yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(cam.yaw) * Math.cos(pitch) * dist);
        // De perto, a câmera olha para o peito/rosto em vez do pé.
        const lookY = photoMode ? photoMode.look : cam.face ? 1.42 : 0.6 + 0.55 * (1 - smooth((cam.zoom - 0.25) / 0.55)) + (seat ? -0.25 : 0);
        house.update(cam.yaw, player, lastNight);
        camera.position.copy(focus).add(camOffset);
        camera.position.y += photoMode ? lookY : lookY - 0.6;
        if (!photoMode) keepCameraClear(dt, lookY);
        camera.lookAt(focus.x, lookY, focus.z);
        if (shake > 0) {
            camera.position.x += (Math.random() - 0.5) * shake;
            camera.position.y += (Math.random() - 0.5) * shake;
            shake = Math.max(0, shake - dt * 0.55);
        }

        const action = currentAction();
        refreshActionButton(action);
        updateHint(action, len > 0.15);
        cursor.visible = !!action.tile;
        if (cursor.visible) {
            const at = tilePos(action.tile);
            cursor.position.set(at.x, 0.1, at.z);
            const color = CURSOR_COLORS[action.kind] || '#ffffff';
            cursorFill.material.color.set(color);
            cursorEdge.material.color.set(color);
            const pulse = 1 + Math.sin(time * 6) * 0.04;
            cursor.scale.set(pulse, 1, pulse);
            cursorFill.material.opacity = 0.22 + Math.sin(time * 6) * 0.08;
        }
        const extra = cursor.visible && action.tiles?.length > 1 ? action.tiles.filter(c => c.i !== action.tile.i || c.j !== action.tile.j).slice(0, 9) : [];
        extra.forEach((c, k) => { const p = tilePos(c); areaMarks.setMatrixAt(k, m4.makeTranslation(p.x, 0.09, p.z)); });
        areaMarks.count = extra.length;
        if (extra.length) { areaMarks.instanceMatrix.needsUpdate = true; areaMat.color.set(CURSOR_COLORS[action.kind] || '#ffffff'); areaMat.opacity = 0.16 + Math.sin(time * 6) * 0.06; }
        G.action = action;

        // O campo é refeito quando algo muda e, de vez em quando, para os estágios de crescimento.
        cropTimer -= dt;
        if (cropsDirty || cropTimer <= 0) { rebuildField(); cropsDirty = false; cropTimer = 1; }
        // Pequeno balanço das estrelinhas das plantas prontas (a malha inteira sobe e desce).
        if (readyStars.count) readyStars.position.y = Math.sin(time * 3) * 0.06;
        updateEnergy();
        renderHotbar();
        ensureDaily();
        tickCoins(dt);
        updateBeacons(time);
        fx.update(dt);
        const night = updateDayNight();
        lastNight = night;
        updateClock(night);
        scenery.update(time, night);
        vila.update(dt, { night, active: inVila, hour: Number(recantoClockLabel(clockNow()).slice(0, 2)) });
        animals.update(dt, time);
        mailbox.update(dt, time);
        updateOwner(dt);
        workshop.update(dt, time);
        if (fireflies.visible) fireflies.rotation.y += dt * 0.03;
        portalFx.update(dt, time, night);
        bankCoin.rotation.y += dt * 1.6;
        bankCoin.position.y = 2.75 + Math.sin(time * 2.2) * 0.07;
        sparks.forEach(s => {
            if (s.userData.life <= 0) { s.visible = false; return; }
            s.userData.life -= dt;
            s.userData.v.y -= s.userData.gravity * dt;
            s.position.addScaledVector(s.userData.v, dt);
            if (s.position.y < 0.05) { s.position.y = 0.05; s.userData.v.set(0, 0, 0); }
            s.rotation.y += s.userData.spin * dt;
        });
    };

    // ---------- Portal e visitas (bloco D1) ----------
    const partnerName = partner?.name || 'seu amor';
    const portalAction = () => {
        if (visiting) return { kind: 'portal', label: 'Voltar para casa 💗', icon: 'ph-house-line', visitOk: true, run: () => travel({ home: true }) };
        if (partnerFarm) return { kind: 'portal', label: `Visitar ${partnerName} 💗`, icon: 'ph-heart', run: () => travel({ ownerName: partnerName, state: partnerFarm, refresh: partner.uid }) };
        return { kind: 'idle', icon: 'ph-heart-break', disabled: true, label: partner?.uid ? `${partnerName} ainda não abriu o Recanto` : 'Entre num Elo para visitar' };
    };
    // Na visita: dá para andar, olhar, entrar na casa e voltar pelo portal; o resto é do dono.
    // Ajuda da visita (bloco D2): regar com carinho e carinho nos animais. Vale na hora na tela de quem
    // visita e vai em lotes para o Worker, que confere e guarda para o jogo do dono aplicar.
    // Bloco D3: o mesmo lote leva presentes (saem do inventário de quem visita na hora; se o Worker
    // recusar, voltam) e bilhetes. Ao sair, o último lote vai e o dono recebe a notificação da visita.
    const careLeft = { ...RECANTO_VISIT_LIMITS };
    const emptyQueue = () => ({ water: [], pet: [], gift: [], note: [] });
    const queueEmpty = q => !q.water.length && !q.pet.length && !q.gift.length && !q.note.length;
    const done = { water: 0, pet: 0, gift: 0, note: 0 }; // o que o Worker aceitou nesta visita
    let helpQueue = emptyQueue(), helpTimer = 0, helpSending = null, helpWarned = false, visitEnded = false;
    const testNotice = () => { if (visit.test && !helpWarned) { helpWarned = true; toast('Fazenda de teste: a ajuda fica só nesta tela'); } };
    const queueHelp = (kind, value) => {
        careLeft[kind] = Math.max(0, careLeft[kind] - 1);
        if (kind === 'gift' || kind === 'note' || !helpQueue[kind].includes(value)) helpQueue[kind].push(value);
        if (visit.test) done[kind]++;
        testNotice();
    };
    const refundGifts = gifts => {
        if (!gifts.length) return;
        gifts.forEach(g => invAdd(mine, g.k, g.n));
        mySaver?.touch();
    };
    const flushHelp = () => {
        if (!visiting) return Promise.resolve();
        if (helpSending) return helpSending;
        if (queueEmpty(helpQueue)) return Promise.resolve();
        const batch = helpQueue;
        helpQueue = emptyQueue();
        if (visit.test || !visit.ownerUid) return Promise.resolve();
        helpSending = sendVisitHelp(visit.ownerUid, batch)
            .then(res => {
                if (res?.left) Object.assign(careLeft, res.left);
                done.water += res?.watered?.length || 0;
                done.pet += res?.petted?.length || 0;
                done.gift += res?.gifted?.length || 0;
                done.note += res?.noted || 0;
                // Presentes recusados (limite do dia) voltam para quem deu.
                const refused = batch.gift.slice(res?.gifted?.length || 0);
                if (refused.length) { refundGifts(refused); if (root.isConnected) toast('Alguns presentes voltaram (limite de hoje)'); }
            })
            .catch(error => {
                // Volta para a fila e tenta de novo no próximo lote.
                batch.water.forEach(k => { if (!helpQueue.water.includes(k)) helpQueue.water.push(k); });
                batch.pet.forEach(n => { if (!helpQueue.pet.includes(n)) helpQueue.pet.push(n); });
                helpQueue.gift.push(...batch.gift);
                helpQueue.note.push(...batch.note);
                if (!helpWarned && root.isConnected) { helpWarned = true; toast(error?.message || 'Não deu para enviar sua ajuda agora'); }
            })
            .finally(() => { helpSending = null; });
        return helpSending;
    };
    // Fim da visita: manda o que falta, devolve os presentes que não foram e avisa o dono.
    const endVisit = async () => {
        if (!visiting || visitEnded) return;
        visitEnded = true;
        await flushHelp();
        await flushHelp(); // o que voltou para a fila numa falha tenta mais uma vez
        if (helpQueue.gift.length) { refundGifts(helpQueue.gift); helpQueue.gift = []; }
        await mySaver?.flush();
        mySaver?.stop();
        const text = visitDoneText(done);
        if (text && !visit.test && partner?.uid) {
            const myName = String(window.coupleData?.users?.[uid]?.name || '').trim().split(' ')[0] || 'Seu amor';
            createPartnerNotification({ title: '🌱 Visita no Recanto', body: `${myName} visitou sua fazenda 💗 ${text}`, type: 'recanto_visit' });
        }
    };
    const visitHelp = () => {
        if (house.inside) return null;
        const pet = animals.visitActionAt(player, a => queueHelp('pet', a.n), () => careLeft.pet > 0);
        if (pet) return pet;
        const tile = targetTile();
        if (!tile) return null;
        const key = tileKey(tile.i, tile.j), t = save.tiles[key];
        if (!canCareWater(t)) return null;
        if (careLeft.water <= 0) return { kind: 'idle', label: 'Limite de regas de hoje', icon: 'ph-drop', tile, disabled: true, visitOk: true };
        return { kind: 'water', label: 'Regar com carinho 💧💗', icon: 'ph-drop', tile, visitOk: true, run: () => {
            const at = tilePos(tile);
            t.w = Date.now(); t.h = 1;
            burst(at, 'water'); sfx('water'); fx.float(at, '💧💗', 'water', { y: 1 });
            cropsDirty = true;
            queueHelp('water', key);
        } };
    };
    // Ponto do objeto (at) das ações dos lugares fixos; os módulos já mandam o deles.
    const withSpot = a => {
        if (!a || a.at || a.tile || !a.label) return a;
        const spot = Object.values(SPOTS).find(sp => near(sp));
        return spot ? { ...a, at: spot } : a;
    };
    const currentAction = () => {
        const a = withSpot(rawAction());
        if (!visiting || !a || a.visitOk) return a;
        const help = visitHelp();
        if (help) return help;
        if (!a.label) return a;
        if (a.kind === 'wait') return a; // quanto falta para a planta ficar pronta (só informação)
        if (a.disabled || a.kind === 'idle') return { kind: 'idle', label: '', disabled: true };
        return { kind: 'blocked', label: 'Só o dono pode 💗', icon: 'ph-lock', disabled: true, tile: a.tile };
    };

    // Dono da fazenda (só na visita): fica na porta de casa e acena quando a visita chega perto.
    let ownerNpc = null, ownerSpot = null, ownerWave = 0;
    if (visiting && save.look) {
        const door = Object.keys(save.plots || {}).map(pid => house.doorOf(pid)).find(Boolean);
        if (door) {
            const side = door.front === 'north' ? -1 : 1;
            ownerSpot = { x: door.x + 1.1 * side, z: door.z + 0.3 * side, rot: door.front === 'north' ? Math.PI : 0 };
            colliders.push({ type: 'circle', x: ownerSpot.x, z: ownerSpot.z, r: 0.35 });
            const placeOwner = next => {
                if (!root.isConnected) { next.dispose(); return; }
                if (ownerNpc) { scene.remove(ownerNpc.group); ownerNpc.dispose(); }
                ownerNpc = next;
                next.group.position.set(ownerSpot.x, 0, ownerSpot.z);
                next.group.rotation.y = ownerSpot.rot;
                scene.add(next.group);
                if (renderer) applyShadowFlags();
            };
            const placeholder = buildCharacter(save.look);
            placeholder.group.scale.setScalar(1.3);
            placeholder.group.visible = false; // só aparece se o modelo 3D não carregar
            placeOwner(placeholder);
            loadCharacter(save.look).then(placeOwner).catch(error => { placeholder.group.visible = true; console.warn('Recanto: modelo do dono indisponível', error); });
        }
    }
    const updateOwner = dt => {
        if (!ownerNpc) return;
        ownerNpc.update(dt, false, 0);
        ownerWave = Math.max(0, ownerWave - dt);
        const d = Math.hypot(player.x - ownerSpot.x, player.z - ownerSpot.z);
        // Vira para a visita quando ela está perto; senão olha para a frente da casa.
        const want = d < 5 ? Math.atan2(player.x - ownerSpot.x, player.z - ownerSpot.z) : ownerSpot.rot;
        let diff = want - ownerNpc.group.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        ownerNpc.group.rotation.y += diff * Math.min(1, dt * 5);
        if (d < 3.2 && !ownerWave && !house.inside) {
            ownerWave = 6;
            ownerNpc.setMood('wave');
            fx.float({ x: ownerSpot.x, z: ownerSpot.z }, `${visit.ownerName || 'Seu amor'} 👋`, 'info', { y: 2.3 });
        }
    };

    // Viagem pelo portal: o fio vermelho sai da mão, puxa o personagem para o portal e a tela de transição assume.
    let traveling = null, leaving = false;

    // Akai Ville (bloco E3): uma tela curta com o nome, a troca de lugar e a volta. Na primeira ida os
    // prédios carregam enquanto a tela está fechada.
    const goVila = on => {
        if (vilaBusy || visiting || traveling || on === inVila) return;
        vilaBusy = true;
        const fade = $('fade');
        fade.querySelector('b').textContent = on ? VILA_NAME : 'Sua fazenda';
        fade.classList.add('is-on');
        sfx('open');
        const wait = ms => new Promise(r => setTimeout(r, ms));
        Promise.all([on ? vila.ensure() : null, wait(450)]).then(() => {
            if (!root.isConnected) return;
            if (!on && photoMode) closePhotoMode();
            inVila = on;
            vila.setActive(on);
            const spot = on ? VILA_SPAWN : { x: FARM_GATE.x - 2.3, z: FARM_GATE.z };
            player.x = spot.x; player.z = spot.z; player.y = 0; player.vy = 0;
            player.dir.set(on ? 0 : -1, 0, on ? -1 : 0);
            focus.set(player.x, 0, player.z);
            if (renderer) applyShadowFlags();
            occludersAge = Infinity;
            renderSteps();
        }).catch(error => {
            console.warn('Recanto: vila indisponível', error);
            toast('Não deu para abrir a vila agora. Tente de novo.');
        }).finally(() => {
            setTimeout(() => fade.classList.remove('is-on'), 160);
            vilaBusy = false;
        });
    };
    // Câmera das fotos: a distância sai do quanto precisa caber (altura e largura em metros) na parte da tela
    // que os botões não cobrem. Arrastar gira um pouco, sem sair da frente do painel.
    const photoLens = (ease, basePitch, baseDist) => {
        const p = photoMode, shot = PHOTO_SHOTS[p.frame], view = host.getBoundingClientRect();
        const panel = root.querySelector('.recanto-photo-controls')?.getBoundingClientRect();
        // Botões ao lado (tela deitada) tiram largura; embaixo (tela em pé), altura.
        const aside = !!panel && panel.width < view.width * 0.6, part = v => Math.max(0.35, Math.min(1, v));
        const freeW = aside ? part((panel.left - view.left) / view.width) : 1;
        const freeH = panel && !aside ? part((panel.top - view.top) / view.height) : 1;
        const look = PHOTO_STAGE.y + shot.y - (p.pose === 'sit' ? shot.sit : 0), first = !p.ready, k = first ? 1 : ease;
        p.ready = true;
        p.freeW += (freeW - p.freeW) * k; p.freeH += (freeH - p.freeH) * k; p.look += (look - p.look) * k;
        const span = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        cam.tZoom = Math.max(shot.h / p.freeH, shot.w / (camera.aspect * p.freeW)) / span / baseDist;
        cam.tYaw = Math.max(-0.55, Math.min(0.55, cam.tYaw));
        cam.tPitch = Math.max(0.1 - basePitch, Math.min(0.6 - basePitch, cam.tPitch));
        if (first) { cam.tPitch = cam.pitch = 0.16 - basePitch; cam.zoom = cam.tZoom; }
        // Desloca a imagem para a pessoa ficar no meio da parte livre.
        camera.setViewOffset(camera.aspect, 1, camera.aspect * (1 - p.freeW) / 2, (1 - p.freeH) / 2, camera.aspect, 1);
    };
    const applyPhotoPose = id => {
        if (!photoMode) return;
        if (!['smile', 'wave', 'sit'].includes(id)) return;
        photoMode.pose = id; photoMode.poseTimer = id === 'wave' ? 1.7 : 1.25;
        if (player.char?.sitting && id !== 'sit') player.char.sit(false);
        if (id === 'sit') player.char?.sit?.(true);
        else player.char?.setMood?.(id === 'wave' ? 'wave' : 'happy');
        vila.photoPose(id, player.char?.sitPose);
    };
    const applyPhotoFrame = id => {
        if (!photoMode) return;
        if (!PHOTO_SHOTS[id]) return;
        photoMode.frame = id;
        vila.photoFrame(id);
    };
    closePhotoMode = () => {
        if (!photoReturn) return;
        const back = photoReturn;
        photoReturn = null; photoMode = null;
        vila.closePhoto();
        if (player.char?.sitting) player.char.sit(false);
        player.x = back.x; player.z = back.z; player.y = back.y; player.vy = back.vy; player.dir.copy(back.dir);
        cam.yaw = back.cam.yaw; cam.tYaw = back.cam.tYaw; cam.pitch = back.cam.pitch; cam.tPitch = back.cam.tPitch;
        cam.zoom = back.cam.zoom; cam.tZoom = back.cam.tZoom; cam.face = back.cam.face;
        focus.copy(back.focus); input.x = input.z = 0; input.keys.clear();
        seatLift = 0; camReach = Infinity; camera.clearViewOffset();
        syncFaceBtn(); sfx('close');
    };
    startPhotoMode = playerAt => {
        if (!inVila || photoMode || !player.char || !playerAt) return;
        photoReturn = {
            x: player.x, z: player.z, y: player.y, vy: player.vy, dir: player.dir.clone(), focus: focus.clone(),
            cam: { yaw: cam.yaw, tYaw: cam.tYaw, pitch: cam.pitch, tPitch: cam.tPitch, zoom: cam.zoom, tZoom: cam.tZoom, face: cam.face }
        };
        const spot = vila.SPOTS.photo;
        player.x = VILA_ORIGIN.x + spot.x; player.z = VILA_ORIGIN.z + spot.z + PHOTO_STAGE.z; player.y = 0; player.vy = 0; seatMove = null; seatLift = PHOTO_STAGE.y;
        player.dir.set(0, 0, 1); input.x = input.z = 0; input.keys.clear();
        if (player.char.sitting) player.char.sit(false);
        cam.face = null; cam.yaw = cam.tYaw = 0;
        focus.set(player.x, 0, player.z); photoMode = { pose: 'smile', frame: 'full', poseTimer: 1.5, freeW: 1, freeH: 1, look: 0, ready: false };
        syncFaceBtn(); vila.openPhoto(); applyPhotoPose('smile'); applyPhotoFrame('full'); sfx('open');
    };
    const choosePhotoPose = id => applyPhotoPose(id);
    const choosePhotoFrame = id => applyPhotoFrame(id);
    const togglePhotoClean = () => vila.togglePhotoClean();
    const travel = target => {
        if (traveling || !player.char) return;
        settingsOpen = false; renderSettings();
        sfx('portal');
        const hand = new THREE.Vector3();
        const start = { x: player.x, z: player.z };
        const baseScale = player.char.group.userData.baseScale || player.char.group.scale.x;
        traveling = portalFx.pullThread({
            from: () => hand.set(player.x, 1.0 + player.y, player.z),
            duration: 1.1,
            onPull: (k, to) => {
                const e = smooth((k - 0.25) / 0.75);
                player.x = start.x + (to.x - start.x) * e;
                player.z = start.z + (to.z - start.z) * e;
                const dx = to.x - start.x, dz = to.z - start.z, len = Math.hypot(dx, dz) || 1;
                player.dir.set(dx / len, 0, dz / len);
                player.char.group.userData.baseScale = baseScale * (1 - e * 0.85);
            },
            onDone: () => {
                const overlay = startTravel({
                    fromName: target.home ? partnerName : 'Você',
                    toName: target.home ? 'Sua casa' : (target.ownerName || 'Seu amor'),
                    text: target.home ? 'Voltando para casa…' : `Indo até ${target.ownerName || 'seu amor'}…`
                });
                leaving = true;
                setTimeout(() => switchWorld(target, overlay), 380); // a tela do fio cobre tudo antes da troca
            }
        });
    };

    // Dono (bloco D2): aplica a ajuda das visitas ao abrir e enquanto joga.
    const onVisits = data => {
        if (!root.isConnected || visiting) return;
        const before = save.visitSeq || 0;
        const r = applyVisits(save, data);
        if (r.water || r.pet || r.gift || r.note) {
            cropsDirty = true;
            mailbox.sync();
            const text = visitSummaryText(r);
            if (text) toast(text);
            sfx('claim');
        }
        if ((save.visitSeq || 0) !== before) persist();
    };
    const stopVisits = visiting ? null : watchVisits(uid, onVisits);

    // ---------- Laço ----------
    let raf = 0;
    let last = performance.now();
    let frames = 0, fpsStart = last, slowSeconds = 0;
    const bench = { start: last, samples: [] };
    let audioAsleep = false;
    const loop = now => {
        raf = requestAnimationFrame(loop);
        const asleep = document.hidden || rotateBlocked;
        if (asleep !== audioAsleep) { audioAsleep = asleep; audio.setPaused(asleep); }
        if (asleep) { last = now; return; }
        if (!benchmarking && now - last < 1000 / preset.fps - 2) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        if (benchmarking && now - bench.start > 800 && now - last < 200) bench.samples.push(now - last);
        last = now;
        // Construção bloqueia as ações do personagem, mas precisa desenhar a grade,
        // a prévia e os objetos enquanto a pessoa coloca, move ou gira as peças.
        if (menuOpen() && !farmDecor.active && !benchmarking) return;
        update(dt, now / 1000);
        grassTime.value = now / 1000;
        draw();

        frames++;
        if (now - fpsStart >= 1000) {
            fps = frames * 1000 / (now - fpsStart);
            frames = 0; fpsStart = now;
            $('fps').textContent = `${Math.round(fps)} fps · ${preset.label}`;
            if (!benchmarking && quality.pref === 'auto' && preset.id !== 'low') {
                slowSeconds = fps >= 5 && fps < preset.fps * 0.7 ? slowSeconds + 1 : 0;
                if (slowSeconds >= 5) {
                    slowSeconds = 0;
                    quality.resolved = lowerQuality(preset.id);
                    setPreset(quality.resolved, { announce: true });
                }
            }
        }
        if (benchmarking && now - bench.start > 3000 && bench.samples.length >= 40) {
            benchmarking = false;
            const avg = bench.samples.reduce((a, b) => a + b, 0) / bench.samples.length;
            quality.resolved = qualityFromFrameTime(avg);
            setPreset(quality.resolved);
            toast(`Qualidade automática: ${preset.label}`);
        }
    };

    // ---------- Início ----------
    G = {
        action: null,
        toast,
        doAction() {
            // Recalcula na hora do toque (o último quadro pode estar velho, ex.: com a loja aberta).
            if (menuOpen() || traveling || tour) return;
            const a = currentAction();
            if (a?.disabled && a.label) { sfx('error'); nudge($('hint')); if (a.kind === 'blocked') player.char?.setMood?.('no'); return; }
            if (!a || a.disabled || !a.run) return;
            if (a.tile) {
                const tp = tilePos(a.tile);
                const dx = tp.x - player.x, dz = tp.z - player.z, len = Math.hypot(dx, dz);
                if (len > 0.05) player.dir.set(dx / len, 0, dz / len);
            }
            a.run();
            if (freeLook && menuOpen()) setFreeLook(false); // janela aberta: o mouse volta para clicar nela
            const anim = a.anim === undefined ? ACTION_ANIM[a.kind] : a.anim;
            if (anim) { if (player.char?.act) player.char.act(anim.name, anim); else player.char?.swing(); }
            persist();
            lastActionKey = '';
            lastHotbar = '';
            lastEnergyPct = -1;
            renderHotbar(); // já com o item novo, para o emoji que voa achar o lugar dele
        },
        select(key) {
            save.sel = save.sel === key ? '' : key;
            sfx('select');
            lastHotbar = '';
            lastActionKey = '';
            renderHotbar();
            persist();
            if (key !== 'water' && save.sel) toast(itemInfo(key).label);
        },
        buy(id, n) {
            const crop = RECANTO_CROPS[id];
            const cost = crop ? crop.seedPrice * n : Infinity;
            if (!crop || save.coins < cost) { sfx('error'); toast('Moedas insuficientes'); return; }
            save.coins -= cost;
            invAdd(save, `seed:${id}`, n);
            save.sel = `seed:${id}`;
            stepMark('buy');
            sfx('buy');
            updateCoins();
            persist();
            renderShop();
            toast(`+${n} ${crop.emoji} sementes`);
        },
        closeShop() { shopOpen = false; renderShop(); sfx('close'); },
        openWardrobe() { if (!house.inside || !house.nearWardrobe(player)) return; if (save.look) openWardrobe(); },
        house,
        farmDecor,
        mailbox,
        // Antes de atravessar o portal: o último lote da visita vai (com limite de tempo).
        beforeLeave: () => (visiting ? Promise.race([endVisit(), new Promise(r => setTimeout(r, 5000))]) : Promise.resolve()),
        testEnterHouse() { settingsOpen = false; renderSettings(); if (!house.inside) house.enterPlot('p1', player); },
        estateBuy() { estate.buy(); },
        estateBuild(what) { estate.build(what); },
        estateClose() { estate.close(); },
        toolBuy(id) { toolBench.buy(id); },
        toolsClose() { toolBench.close(); },
        machineBuy(id) { workshop.buy(id); },
        machinesClose() { workshop.close(); },
        animalBuy(id) { animals.buy(id); },
        buyFeed(n) { animals.buyFeed(n); renderShop(); },
        animalsClose() { animals.close(); },
        chickenChaseStart() { animals.startChickenChase(); },
        chickenChaseFinish() { animals.finishChickenChase(); },
        buyAdubo(n) {
            const cost = RECANTO_ADUBO.price * n;
            if (save.coins < cost) { sfx('error'); toast('Moedas insuficientes'); return; }
            save.coins -= cost; invAdd(save, RECANTO_ADUBO.key, n); sfx('buy'); updateCoins(); persist(); renderShop();
            toast(`+${n} ${RECANTO_ADUBO.emoji} adubo`);
        },
        houseBuy(id) { house.buy(id, player); },
        housePlace(id) { house.place(id, player); },
        houseSwitch(id) { house.switchHouse(id, player); },
        gardenOpen() { farmDecor.open(player); },
        gardenDone() { farmDecor.done(); },
        gardenPanel(tab) { farmDecor.setPanel(tab); },
        gardenPanelClose() { farmDecor.closePanel(); },
        gardenCat(id) { farmDecor.setCategory(id); },
        gardenBuy(id) { farmDecor.buy(id); },
        gardenPlace(id) { farmDecor.place(id); },
        gardenRotate() { farmDecor.rotate(); },
        gardenConfirm() { farmDecor.confirm(); },
        gardenCancel() { farmDecor.cancel(); },
        gardenMove() { farmDecor.moveSel(); },
        gardenStore() { farmDecor.storeSel(); },
        closeWardrobe() { wardrobeOpen = false; renderWardrobe(); sfx('close'); },
        skinGroup(id) { wardrobeGroup = id; renderWardrobe(); sfx('select'); },
        wearSlot(part) { wardrobePart = part; renderWardrobe(); sfx('select'); },
        wardrobeTab(id) { wardrobeTab = ['wear', 'face'].includes(id) ? id : 'shop'; renderWardrobe(); sfx('select'); },
        faceOption(key, value) {
            if (!save.look) return;
            const allowed = {
                skin: /^#[0-9a-f]{6}$/i,
                eyeColor: /^#[0-9a-f]{6}$/i,
                eyes: /^(default|happy|hearts|wink|surprised|squint|closed)$/,
                mouth: /^(smile|serious|open|tongue)$/,
                browStyle: /^(soft|natural|defined)$/,
                freckles: /^(none|few|many)$/,
                blush: /^(none|soft|strong)$/
            };
            if (!allowed[key]?.test(value)) return;
            save.look = { ...save.look, [key]: value };
            persist();
            setCharacter(save.look);
            renderWardrobe();
            sfx('select');
        },
        buySkin(id) {
            const sk = RECANTO_SKINS[id];
            if (!sk || sk.body !== myBody() || !recantoSkinOffers(myBody(), clockNow()).includes(id)) { sfx('error'); toast('Essa skin não está à venda esta semana'); return; }
            if ((save.skins || []).includes(id)) return;
            if (save.coins < sk.price) { sfx('error'); toast('Moedas insuficientes'); return; }
            save.coins -= sk.price;
            save.skins = [...(save.skins || []), id];
            updateCoins();
            sfx('buy');
            player.char?.setMood('wave');
            wardrobeTab = 'wear'; wardrobePart = '';
            applyWear({ head: id, body: id, legs: id, feet: id });
            toast(`${sk.emoji} Skin ${sk.name} comprada! Já está usando.`);
        },
        wearAll(id) { applyWear(Object.fromEntries(RECANTO_WEAR_PARTS.map(p => [p, id || '']))); sfx('select'); },
        wearPart(part, id) { if (!RECANTO_WEAR_PARTS.includes(part)) return; applyWear({ ...wearNow(), [part]: id || '' }); sfx('select'); },
        exchangeRetry() {
            if (!exchangeOpen || ex.loading || ex.busy) return;
            if (cloudStatus === 'conflict') reopenFarm(); else openExchange();
        },
        async retrySave() {
            if (visiting || !saveFailing) return;
            sfx('select');
            if (cloudStatus === 'conflict') { reopenFarm(); return; }
            if ((await saver.flush()) !== 'on' && root.isConnected) { nudge($('cloud')); toast('Ainda não deu. Vou continuar tentando.'); }
        },
        closeExchange() { if (ex.busy) return; exchangeOpen = false; renderExchange(); sfx('close'); },
        exchangeStep(d) { ex.amount += d; ex.error = ''; renderExchange(); sfx('select'); },
        exchangeSet(n) { ex.amount = Number(n) || 1; ex.error = ''; renderExchange(); sfx('select'); },
        async exchangeConfirm() {
            if (ex.busy || !exchangeOpen || !recantoTestTools()) return;
            const eloCoins = Math.min(ex.amount, exMax());
            if (eloCoins < 1) return;
            ex.busy = true; ex.error = '';
            renderExchange();
            try {
                // O Worker confere a fazenda salva na conta: manda a versão mais nova antes e só troca se ela chegou.
                ex.saved = (await saver.flush()) === 'on';
                if (!ex.saved) { sfx('error'); return; }
                const res = await callRecanto('recanto.exchange', { eloCoins });
                save.coins = Math.max(0, Number(res.farmCoins));
                const prev = ex.ledger || {};
                ex.ledger = { ...prev, day: recantoExchangeDay(Date.now()), today: res.today, totalFarmCoins: Number(prev.totalFarmCoins || 0) + res.farmCost };
                updateCoins();
                persist();
                sfx('claim');
                fx.bump($('coins'));
                toast(`+${res.eloCoins} Elo Coin${res.eloCoins > 1 ? 's' : ''} no seu Elo 💗`);
                ex.amount = Math.max(1, Math.min(ex.amount, exMax()));
            } catch (error) {
                sfx('error');
                ex.error = error?.message || 'Não foi possível trocar agora.';
            } finally {
                ex.busy = false;
                renderExchange();
            }
        },
        toggleOrders() {
            if (!ordersOpen && (settingsOpen || shopOpen)) return;
            ordersOpen = !ordersOpen;
            renderOrders();
            sfx(ordersOpen ? 'open' : 'close');
        },
        claimOrder(i) {
            ensureDaily();
            const order = orders[i];
            if (!order || !orderReady(i)) return;
            save.daily.c[i] = 1;
            save.coins += order.reward;
            save.stats.earned += order.reward;
            updateCoins();
            fx.bump($('coins'));
            sfx('claim');
            persist();
            renderOrders();
            renderOrdersBadge();
            toast(save.daily.c.every(Boolean) ? 'Todos os pedidos de hoje entregues! 💗' : `+${order.reward} moedas da fazenda`);
        },
        nextOrders() {
            ensureDaily();
            save.daily = emptyDaily(save.daily.d + 1);
            ensureDaily();
            persist();
            settingsOpen = false; renderSettings();
            toast('Pedidos trocados (teste)');
        },
        jump() {
            if (!player.char || player.y > 0 || menuOpen() || traveling) return;
            if (seat) { standUp(); return; }
            player.vy = JUMP_SPEED;
            player.y = 0.0001;
            player.char.jumped?.();
            burst({ x: player.x, z: player.z }, 'dust', 0.05);
            sfx('jump');
        },
        toggleSettings() { settingsOpen = !settingsOpen; renderSettings(); sfx(settingsOpen ? 'open' : 'close'); },
        toggleMute() { audio.unlock(); audio.toggleMute(); renderMute(); if (!audio.settings.muted) sfx('select'); },
        setVolume(kind, value) { audio.unlock(); audio.setVolume(kind, Number(value) / 100); renderMute(); if (kind === 'sfx') sfx('select'); },
        setQuality(id) {
            if (id === 'auto') { quality = { ...quality, pref: 'auto', resolved: null }; benchmarking = true; bench.start = performance.now(); bench.samples = []; setPreset('medium'); toast('Medindo o desempenho…'); return; }
            if (!QUALITY_PRESETS[id]) return;
            quality = { ...quality, pref: id, resolved: id };
            benchmarking = false;
            setPreset(id);
        },
        toggleClothMotion() {
            if (preset.id !== 'high') return;
            quality.clothingMotionHigh = quality.clothingMotionHigh === false;
            setClothingMotionEnabled(quality.clothingMotionHigh);
            saveQualitySetting(quality);
            renderSettings();
            toast(quality.clothingMotionHigh ? 'Movimento das roupas ligado' : 'Movimento das roupas desligado');
        },
        toggleFast() { save.energy = energyNow(); save.energyAt = Date.now(); save.fast = !save.fast; persist(); renderSettings(); },
        shiftClock() {
            save.shift = ((save.shift || 0) + 5 * 60 * 1000) % (20 * 60 * 1000);
            persist();
            updateClock(updateDayNight());
            draw();
            toast(`Relógio do jogo: ${recantoClockLabel(clockNow())}`);
        },
        testVisit() { if (!visiting) travel({ ownerName: 'Lia (teste)', state: testFarmState(), test: true }); },
        testCoins() { if (visiting) return; save.coins += 1000; updateCoins(); persist(); toast('+1.000 moedas (teste)'); },
        nextWeek() {
            testWeekShift += WEEK_MS;
            updateClock(updateDayNight());
            draw();
            renderSettings();
            toast(`Semana de teste: ${recantoSeasonName(clockNow())} · recarregue para voltar`);
        },
        remakeCharacter() { if (visiting) return; save.look = null; persist(); settingsOpen = false; renderSettings(); showChooser(); },
        resetFarm() {
            if (visiting) return;
            if (farmDecor.active) farmDecor.done();
            const fresh = newFarmState(Date.now(), save.look ? { ...save.look, wear: {} } : null);
            Object.keys(save).forEach(k => delete save[k]);
            Object.assign(save, fresh);
            if (house.inside) house.walkOut(player);
            cropsDirty = true; lastHotbar = ''; lastEnergyPct = -1; ordersDay = -1;
            fieldRects = unlockedFieldRects(save);
            house.rebuildAll(); estate.rebuild(); animals.sync(); toolBench.sync(); workshop.sync(); farmDecor.sync();
            updateCoins(); persist();
            settingsOpen = false; renderSettings();
            if (save.look) setCharacter(save.look);
            toast('Fazenda recomeçada');
        },
        chooseBody(body) {
            save.look = lookFromAvatar(avatarCharacter, body);
            persist();
            setCharacter(save.look);
            $('chooser').classList.add('is-hidden');
            lastActionKey = '';
            setTimeout(() => { maybeStartTour(); renderSteps(); }, 900); // primeira vez: logo depois de escolher o personagem
        },
        startTour,
        tourStep,
        endTour,
        toggleFreeLook() { setFreeLook(!freeLook); },
        feiraSell: key => vila.feiraSell(key),
        muralGive: i => vila.muralGive(i),
        muralClaim: i => vila.muralClaim(i),
        npcTalk: id => vila.villagerTalk(id),
        npcGift: (id, key) => vila.villagerGift(id, key),
        npcRequest: id => vila.villagerRequest(id),
        trioStart: () => vila.trioStart(),
        trioTap: index => vila.trioTap(index),
        trioFinish: () => vila.trioFinish(),
        fishStart: () => vila.fishStart(),
        fishReel: () => vila.fishReel(),
        fishFinish: () => vila.fishFinish(),
        memoryStart: () => vila.memoryStart(),
        memoryTap: index => vila.memoryTap(index),
        memoryAbort: () => vila.memoryAbort(),
        vilaClose: () => vila.close(),
        photoClose() { closePhotoMode(); },
        photoPose(id) { choosePhotoPose(id); },
        photoFrame(id) { choosePhotoFrame(id); },
        photoClean() { togglePhotoClean(); },
        goVila: on => goVila(on !== false),
        faceView() { faceView(); },
        toggleRun() {
            input.runToggle = !input.runToggle;
            try { localStorage.setItem(RUN_PREF_KEY, input.runToggle ? '1' : '0'); } catch (_) { /* sem armazenamento */ }
            syncRunBtn();
            sfx('select');
        },
        close({ travel = false } = {}) {
            cancelAnimationFrame(raf);
            ownerNpc?.dispose();
            vila.dispose();
            farmDecor.dispose();
            if (visiting && !visitEnded) endVisit(); // termina em segundo plano (o jogo já fechou)
            stopVisits?.();
            closeRecantoShowcase();
            audio.dispose();
            fx.dispose();
            root.removeEventListener('pointerdown', unlockAudio, true);
            clearTimeout(toastTimer);
            saver.flush();
            saver.stop();
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeObserver.disconnect();
            window.removeEventListener('resize', resize);
            window.visualViewport?.removeEventListener('resize', resize);
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlurKeys);
            host.removeEventListener('pointerdown', onCamDown);
            host.removeEventListener('pointermove', onCamMove);
            host.removeEventListener('pointerup', onCamUp);
            host.removeEventListener('pointercancel', onCamUp);
            host.removeEventListener('wheel', onWheel);
            host.removeEventListener('contextmenu', onContextMenu);
            document.removeEventListener('mousemove', onLockedMove);
            host.removeEventListener('mousedown', onRightClick);
            document.removeEventListener('pointerlockchange', onLockChange);
            releaseLock();
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
            document.removeEventListener('visibilitychange', onVisibility);
            player.char?.dispose();
            // Geometrias e materiais do cenário ficam em cache para reabrir rápido; o renderer libera a GPU.
            post?.dispose();
            post = null;
            charEnv?.dispose();
            charEnv = null;
            renderer.dispose();
            root.remove();
            document.body.classList.remove('recanto-open');
            G = null;
            if (!travel) onClose?.();
        }
    };

    // Só no `npm run dev`: atalhos para testes automáticos (somem do build de produção).
    if (import.meta.env.DEV) {
        G.debugPlace = (x, z, dx = 0, dz = -1) => { player.x = x; player.z = z; player.dir.set(dx, 0, dz).normalize(); };
        G.debugState = () => ({ x: player.x, z: player.z, energy: Math.round(energyNow()), water: save.water, coins: save.coins, inv: { ...save.inv }, action: G.action && { kind: G.action.kind, label: G.action.label, tile: G.action.tile } });
        G.debugSave = () => save;
        G.debugChar = () => player.char;
        G.debugCam = () => cam;
        G.debugSeat = () => seat;
        G.debugVila = () => vila;
        G.debugVisits = onVisits; // simula o documento recanto/visits chegando (bloco D2)
        // Avança o jogo n quadros sem esperar a tela (o navegador quase não desenha com a aba escondida).
        G.debugTick = (n = 1, dt = 1 / 30) => { const me = G; for (let i = 0; i < n && G === me; i++) update(dt, performance.now() / 1000 + i * dt); return G?.action && { kind: G.action.kind, label: G.action.label }; };
        G.debugAudio = () => ({ ready: audio.ready, ...audio.settings });
        // Avança n quadros e desenha (para capturas com o painel escondido).
        G.debugFrame = (n = 1, dt = 1 / 30) => { const t0 = performance.now() / 1000; for (let i = 0; i < n; i++) update(dt, t0 + i * dt); grassTime.value = t0 + n * dt; if (renderer) draw(); };
        G.debugPost = () => post;
        G.debugRenderer = () => ({ renderer, scene, camera });
        G.debugSetLook = patch => { save.look = { ...(save.look || defaultRecantoLook()), ...patch }; setCharacter(save.look); };
        window.__recanto = G;
    }

    updateCoins();
    ensureDaily();
    const myLook = visiting ? (visit.visitorLook || defaultRecantoLook()) : save.look;
    if (myLook) setCharacter(myLook); else showChooser();
    if (myLook && !visiting) worldReady.finally(() => setTimeout(() => { if (G && root.isConnected) { maybeStartTour(); renderSteps(); } }, 700));
    G.lookNow = () => (visiting ? myLook : save.look);
    camera.position.set(player.x, 0, player.z).add(CAMERA_OFFSET);
    if (benchmarking) toast('Medindo o desempenho…');
    worldReady.finally(() => $('loading')?.remove());
    raf = requestAnimationFrame(loop);
    return G;
}

// Funções chamadas pelo HUD (data-click).
window.recantoClose = () => G?.close();
window.recantoAction = () => G?.doAction();
window.recantoJump = () => G?.jump();
window.recantoToggleRun = () => G?.toggleRun();
window.recantoFaceView = () => G?.faceView();
window.recantoSelect = key => G?.select(key);
window.recantoBuy = (id, n) => G?.buy(id, n);
window.recantoCloseShop = () => G?.closeShop();
window.recantoToggleSettings = () => G?.toggleSettings();
window.recantoSetQuality = id => G?.setQuality(id);
window.recantoToggleClothMotion = () => G?.toggleClothMotion();
window.recantoToggleFast = () => recantoTestTools() && G?.toggleFast();
window.recantoShiftClock = () => recantoTestTools() && G?.shiftClock();
window.recantoTestCoins = () => recantoTestTools() && G?.testCoins();
window.recantoNextWeek = () => recantoTestTools() && G?.nextWeek();
window.recantoOpenShowcase = () => { if (!G) return; G.toggleSettings(); openRecantoShowcase(); };
window.recantoToggleFullscreen = () => toggleRecantoFullscreen();
window.recantoToggleMute = () => G?.toggleMute();
window.recantoToggleOrders = () => G?.toggleOrders();
window.recantoCloseExchange = () => G?.closeExchange();
window.recantoExchangeStep = d => G?.exchangeStep(d);
window.recantoExchangeSet = n => G?.exchangeSet(n);
window.recantoExchangeConfirm = () => G?.exchangeConfirm();
window.recantoExchangeRetry = () => G?.exchangeRetry();
window.recantoRetrySave = () => G?.retrySave();
window.recantoClaimOrder = i => G?.claimOrder(i);
window.recantoFeiraSell = key => G?.feiraSell(key);
window.recantoMuralGive = i => G?.muralGive(i);
window.recantoMuralClaim = i => G?.muralClaim(i);
window.recantoNpcTalk = id => G?.npcTalk(id);
window.recantoNpcGift = (id, key) => G?.npcGift(id, key);
window.recantoNpcRequest = id => G?.npcRequest(id);
window.recantoTrioStart = () => G?.trioStart();
window.recantoTrioTap = index => G?.trioTap(index);
window.recantoTrioFinish = () => G?.trioFinish();
window.recantoFishStart = () => G?.fishStart();
window.recantoFishReel = () => G?.fishReel();
window.recantoFishFinish = () => G?.fishFinish();
window.recantoMemoryStart = () => G?.memoryStart();
window.recantoMemoryTap = index => G?.memoryTap(index);
window.recantoMemoryAbort = () => G?.memoryAbort();
window.recantoVilaClose = () => G?.vilaClose();
window.recantoPhotoClose = () => G?.photoClose();
window.recantoPhotoPose = id => G?.photoPose(id);
window.recantoPhotoFrame = id => G?.photoFrame(id);
window.recantoPhotoClean = () => G?.photoClean();
window.recantoNextOrders = () => recantoTestTools() && G?.nextOrders();
window.recantoSetVolume = (kind, value) => G?.setVolume(kind, value);
window.recantoRemakeCharacter = () => recantoTestTools() && G?.remakeCharacter();
window.recantoResetFarm = () => recantoTestTools() && G?.resetFarm();
window.recantoChooseBody = body => G?.chooseBody(body);
window.recantoStartTour = () => G?.startTour();
window.recantoTourNext = () => G?.tourStep(1);
window.recantoTourBack = () => G?.tourStep(-1);
window.recantoTourSkip = () => G?.endTour();
window.recantoToggleFreeLook = () => G?.toggleFreeLook();
window.recantoOpenWardrobe = () => G?.openWardrobe();
window.recantoCloseWardrobe = () => G?.closeWardrobe();
window.recantoWardrobeTab = id => G?.wardrobeTab(id);
window.recantoFace = (key, value) => G?.faceOption(key, value);
window.recantoBuySkin = id => G?.buySkin(id);
window.recantoSkinGroup = id => G?.skinGroup(id);
window.recantoWearSlot = part => G?.wearSlot(part);
window.recantoWearAll = id => G?.wearAll(id);
window.recantoWearPart = (part, id) => G?.wearPart(part, id);
    window.recantoTestEnterHouse = () => G?.testEnterHouse();
window.recantoTestVisit = () => recantoTestTools() && G?.testVisit();
window.recantoMailClose = () => G?.mailbox.close();
window.recantoMailPick = k => G?.mailbox.pick(k);
window.recantoMailQty = d => G?.mailbox.qty(d);
window.recantoMailGive = () => G?.mailbox.give();
window.recantoMailSendNote = () => G?.mailbox.sendNote();
window.recantoEstateBuy = () => G?.estateBuy();
window.recantoToolBuy = id => G?.toolBuy(id);
window.recantoMachineBuy = id => G?.machineBuy(id);
window.recantoMachinesClose = () => G?.machinesClose();
window.recantoToolsClose = () => G?.toolsClose();
window.recantoAnimalBuy = id => G?.animalBuy(id);
window.recantoBuyFeed = n => G?.buyFeed(n);
window.recantoAnimalsClose = () => G?.animalsClose();
window.recantoChickenChaseStart = () => G?.chickenChaseStart();
window.recantoChickenChaseFinish = () => G?.chickenChaseFinish();
window.recantoEstateBuild = what => G?.estateBuild(what);
window.recantoEstateClose = () => G?.estateClose();
window.recantoBuyAdubo = n => G?.buyAdubo(n);
window.recantoHouseDecor = () => G?.house.decor(true);
window.recantoHouseDecorDone = () => G?.house.decor(false);
window.recantoHousePanel = tab => G?.house.openPanel(tab);
window.recantoHousePanelClose = () => G?.house.closePanel();
window.recantoHouseCat = id => G?.house.setCat(id);
window.recantoHouseBuy = id => G?.houseBuy(id);
window.recantoHousePlace = id => G?.housePlace(id);
window.recantoHouseSwitch = id => G?.houseSwitch(id);
window.recantoHouseRotate = () => G?.house.rotate();
window.recantoHouseConfirm = () => G?.house.confirm();
window.recantoHouseCancel = () => G?.house.cancel();
window.recantoHouseMove = () => G?.house.moveSel();
window.recantoHouseStore = () => G?.house.storeSel();
window.recantoGardenOpen = () => G?.gardenOpen();
window.recantoGardenDone = () => G?.gardenDone();
window.recantoGardenPanel = tab => G?.gardenPanel(tab);
window.recantoGardenPanelClose = () => G?.gardenPanelClose();
window.recantoGardenCat = id => G?.gardenCat(id);
window.recantoGardenBuy = id => G?.gardenBuy(id);
window.recantoGardenPlace = id => G?.gardenPlace(id);
window.recantoGardenRotate = () => G?.gardenRotate();
window.recantoGardenConfirm = () => G?.gardenConfirm();
window.recantoGardenCancel = () => G?.gardenCancel();
window.recantoGardenMove = () => G?.gardenMove();
window.recantoGardenStore = () => G?.gardenStore();

// Troca de mundo pelo portal (bloco D1): fecha esta fazenda sem sair do modo imersivo e abre a outra.
// A tela do fio vermelho cobre a troca; se algo falhar, volta para a própria fazenda.
let baseOptions = null;
async function switchWorld(target, overlay) {
    const base = baseOptions;
    if (!G || !base) { overlay.cancel(); return; } // fechou o jogo no meio da viagem
    await G.beforeLeave?.().catch(() => {});
    if (!G) { overlay.cancel(); return; }
    const myLook = G?.lookNow?.() || null;
    G?.close({ travel: true });
    let next;
    try {
        if (target.home) next = await createGame({ ...base, viaPortal: true });
        else {
            // Lê de novo na hora (a fazenda pode ter mudado desde que o portal acendeu).
            const fresh = target.refresh ? await loadPartnerFarm(target.refresh) : null;
            next = await createGame({ ...base, visit: { ownerUid: target.refresh || '', ownerName: target.ownerName, state: fresh || target.state, visitorLook: myLook, test: !!target.test } });
        }
    } catch (error) {
        console.error('Recanto: não deu para atravessar o portal', error);
        next = await createGame(base).catch(() => null);
        next?.toast('O portal falhou, você voltou para casa');
    }
    await overlay.finish();
    if (!next) base.onClose?.();
}

// Fecha e abre a própria fazenda de novo: a tela de abertura (farm-gate.js) resolve qual vale.
async function reopenFarm() {
    const base = baseOptions;
    if (!G || !base) return;
    G.close({ travel: true });
    await startRecanto(base).catch(error => { console.error('Recanto: não deu para reabrir', error); base.onClose?.(); });
}

let starting = null;
export function startRecanto(options) {
    baseOptions = options;
    if (G) return Promise.resolve(G);
    if (!starting) starting = createGame(options).then(game => { if (!game) options.onClose?.(); return game; }).finally(() => { starting = null; });
    return starting;
}
