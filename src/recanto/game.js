// Recanto do Elo — Fase 1 (fazenda). Carregado sob demanda por src/recanto/index.js.
// Fazenda com casa, campo de 12×8, poço, loja de sementes, caixa de venda e cenário (Quaternius, CC0);
// 8 culturas por estação, energia, regador, barra de itens; save no aparelho e no Firestore.
// Ciclo de dia e noite global, câmera giratória, pulo, níveis de qualidade. Desenho em docs/RECANTO-DO-ELO.md.

import * as THREE from 'three';
import {
    RECANTO_CROP_IDS, RECANTO_CROPS, RECANTO_DAILY_ELO_COIN_CAP, RECANTO_DAYLIGHT_FRACTION, RECANTO_ENERGY_COST, RECANTO_FARM_COINS_PER_ELO_COIN,
    RECANTO_FIELD, RECANTO_WATER_MAX, recantoExchangeDay, recantoExchangeableCoins,
    recantoClockLabel, recantoCropProgress, recantoCropStage, recantoDailyOrders, recantoDayFraction, recantoEnergyNow,
    recantoOrderDay, recantoOrderMatches, recantoSeasonIndex, recantoSeasonName, recantoSeedsForSeason
} from '../../shared/recanto.js';
import { createRecantoAudio } from './audio.js';
import { buildCharacter } from './character.js';
import { loadCharacter, setCharacterLight, setClothingMotionEnabled } from './character-gltf.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { balcao, barra, esconder, mostrar, nota, receber, titulo } from './balcao.js';
import { createFishing } from './fishing.js';
import { WORM_KEY, addCatch, catchList, wormsFound } from '../../shared/recanto-fishing.js';
import { fishNews } from '../../shared/recanto-peixaria.js';
import { createHudFx } from './hud-fx.js';
import { closeRecantoShowcase, openRecantoShowcase } from './showcase.js';
import { defaultRecantoLook, lookFromAvatar } from './appearance.js';
import { isRecantoFullscreen, toggleRecantoFullscreen } from './immersive.js';
import { openFarm } from './farm-gate.js';
import { createFarmSaver, emptyDaily, invAdd, invCount, loadExchangeLedger, loadFarm, migrateFarmState, newFarmState } from './farm-state.js';
import { callRecanto } from '../core/worker-client.js';
import { saveNotificationPref } from '../notifications/center.js';
import { RECANTO_NOTICES, noticeOn, noticePref } from '../../shared/recanto-avisos.js';
import { createHarvestMark } from './avisos.js';
import { RECANTO_WORKSHOP } from '../../shared/recanto-machines.js';
import { isAdminSandboxActive } from '../admin/admin.js';
import { createInstanceCuller, limitInstances } from './instance-cull.js';
import { bakeGeometry, loadWorldAssets, makeInstanced, makeProp } from './world-assets.js';
import { setThingShadows, setThings, thing } from './things.js';
import { HOUSE_CAMERA, createHouses } from './house.js';
import { createHouseRest } from './house-rest.js';
import { createWardrobe } from './wardrobe.js';
import { createGuide } from './guide.js';
import { fenceRoute, fieldNow, seedsMissing } from './goals.js';
import { createGifts } from './gifts.js';
import { giveKit } from './starter-kit.js';
import { createEarnPanel } from './earn-panel.js';
import { createFridge, foodInfo } from './fridge.js';
import { TREE_AREA, createSecretScene, nearTree } from './segredo-cena.js';
import { SEG } from './segredo-roteiro.js';
import { createSurprise } from './surpresa.js';
import { createSecret } from './segredo.js';
import { DOOR_AT } from './segredo-momentos.js';
import { createKitchen } from './kitchen.js';
import { dishList, dishOf } from '../../shared/recanto-cozinha.js';
import { cleanLook } from './look.js';
import { createFarmDecor } from './farm-decor.js';
import { ESTATE_RESERVED, createEstate, inAnyPlot } from './estate.js';
import { createSaleBox } from './sale-box.js';
import { createAnimals } from './animals.js';
import { createShop } from './shop.js';
import { GREENHOUSE_BOX, createEquipment, inEquipmentArea, treeBox } from './equipment.js';
import { createToolBench } from './tools.js';
import { WORKSHOP_RESERVED, createMachines } from './machines.js';
import { createPortal, heartShape } from './portal.js';
import { harvestReady } from '../../shared/recanto-segredo.js';
import { startTravel } from './travel.js';
import { loadPartnerFarm, sendVisitHelp, testFarmState, watchPartnerFarm, watchSecret, watchVisits } from './visit.js';
import { RECANTO_CARE_BOOST, RECANTO_VISIT_LIMITS, applyVisits, canCareWater, refusedGifts, visitDoneText, visitSummaryText } from '../../shared/recanto-visits.js';
import { createMailbox } from './mailbox.js';
import { FARM_GATE, PHOTO_STAGE, VILA_ORIGIN, VILA_SPAWN, createVila } from './vila.js';
import { VILA_NAME, recantoFeiraDay } from '../../shared/recanto-vila.js';
import { createPartnerNotification } from '../notifications/center.js';
import { toolCells, toolNow, waterMax } from '../../shared/recanto-tools.js';
import { productInfo } from '../../shared/recanto-animals.js';
import { saleList } from '../../shared/recanto-sale.js';
import {
    COMPANY_RANGE, RECANTO_LUCKY, RECANTO_SPRINKLER, companyShift, companyStep, doubleChance, energyMax, feiraBoost, perkValue, RECANTO_ORCHARD_SIGN, RECANTO_TREES, soilBoost, sprinklerLeft, treeOf, walkBoost
} from '../../shared/recanto-perks.js';
import { FIELD_LEVELS, RECANTO_ADUBO, RECANTO_BUILDINGS, cellInRects, fieldLevelSize, unlockedFieldRects } from '../../shared/recanto-farm.js';
import { RECANTO_FURNITURE, housesHaveWardrobe } from '../../shared/recanto-house.js';
import { RECANTO_SKINS } from '../../shared/recanto-skins.js';
import { createGround, setGroundSeason } from './ground.js';
import { setFocus, setSeason, setWind, setWorldLights } from './painted.js';
import { FARM_CORE } from './outskirts.js';
import { FARM_PIER, VILLAGE_PIER, pierHeight, pierStep } from './pier.js';
import { LAKE_BENCH, MAIN_ROAD, POND, SCENERY_PATHS, SCENERY_RESERVED, WORLD_HALF, buildScenery } from './scenery.js';
import {
    QUALITY_PRESETS, lowerQuality, pixelRatioFor, qualityFromFrameTime, readQualitySetting, recoverQualitySetting, saveQualitySetting
} from './quality.js';
import { createUltraTuner, integratedGraphics, ULTRA_STEPS } from './ultra-tuner.js';
import { createRecantoLive, simulatedRecantoLive } from './live.js';
import { VISIT_ALONE, attachRecantoLive } from './live-ui.js';
import { attachLiveFarm } from './live-farm.js';
import { createPairGestures } from './live-gestures.js';
import { createFishGifts } from './live-gifts.js';
import { createVillageTrip } from './live-trip.js';
import { createCouple } from './couple.js';
import { poseCouple } from './partner-pose.js';
import { BENCH_HANDS } from './live-player.js';
import { liveTileProof } from '../../shared/recanto-live-farm.js';
import { LIVE_EMOTES_ENABLED } from '../../shared/recanto-live.js';

const FIELD = RECANTO_FIELD;
// Centro da plantação inicial (3×3), para o tutorial apontar.
const FIELD_START = { x: FIELD.x0 + (FIELD_LEVELS[0].i0 + FIELD_LEVELS[0].i1) / 2, z: FIELD.z0 + (FIELD_LEVELS[0].j0 + FIELD_LEVELS[0].j1) / 2 };
const MAX_TILES = 260; // plantação principal (12×8) + plantações dos terrenos
const HALF_WORLD = WORLD_HALF;
const PLAYER_RADIUS = 0.25;
// Andar e correr (Bloco E1): anda por padrão; Shift (computador) ou o botão 🏃 (celular) corre.
const WALK_SPEED = 1.75;
const RUN_SPEED = 4.1;
const STEP_EVERY = { walk: 0.55, run: 0.82 }; // distância entre um som de passo e outro
const RUN_PREF_KEY = 'elo_recanto_run_v1';
const CAMERA_OFFSET = new THREE.Vector3(0, 9.4, 9.6);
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
let liveSession = null, liveMock = null;
const FROM_VILA = { x: FARM_GATE.x - 2.3, z: FARM_GATE.z }; // onde se chega na fazenda voltando da vila
let carryFreeLook = false; // a câmera livre estava ligada ao atravessar o portal

const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const escapeText = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hours = ms => { const m = Math.max(1, Math.ceil(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };

// visit (bloco D1): { ownerName, state, visitorLook, test } → abre a fazenda de outra pessoa só para olhar, sem salvar nada.
async function createGame({ uid, avatarCharacter, onClose, partner = null, visit = null, viaPortal = false, users = {}, coupleId = '', toDoor = false }) {
    const visiting = !!visit;
    const opened = visiting ? { state: migrateFarmState(visit.state), cloud: 'visit' } : await openFarm(uid);
    if (!opened) return null; // saiu antes de abrir (sem internet ou sem escolher a fazenda)
    const save = opened.state;
    let cloudStatus = opened.cloud;
    let saveFailing = false; // a última gravação na conta falhou: aviso no HUD até voltar
    const saver = visiting
        ? { touch() {}, flush: async () => 'visit', look: async () => 'same', know() {}, stop() {} }
        : createFarmSaver(uid, () => save, status => {
            const failing = status !== 'on';
            const changed = failing !== saveFailing;
            cloudStatus = status;
            saveFailing = failing;
            syncCloud();
            if (changed) toast(failing ? '📱 Salvando só neste aparelho por enquanto' : '☁️ Voltou a salvar na sua conta');
            if (settingsOpen) renderSettings();
            if (!failing && exchangeOpen && !ex.saved && !ex.loading && !ex.busy) openExchange(); // o câmbio estava esperando o save
            if (status === 'conflict') reopenFarm(); // jogou em outro aparelho: escolher agora, antes de jogar mais nesta
        }, opened);
    // Na visita, o inventário de quem visita (para dar presentes, bloco D3). Na fazenda de teste nada é salvo.
    const myFarm = visiting ? await loadFarm(uid) : opened;
    const mine = myFarm.state;
    // pick = 'ask': a escolha fica para quando voltar para casa; até lá, nada vai para a conta.
    const mySaver = visiting && !visit.test && myFarm.pick !== 'unread' ? createFarmSaver(uid, () => mine, undefined, myFarm) : null;

    const root = document.createElement('div');
    root.className = `recanto-root${visiting ? ' is-visiting' : ''}`;
    root.innerHTML = `
        <div class="recanto-canvas-host"></div>
        <div class="recanto-sleep" aria-hidden="true"></div>
        <div class="recanto-hud-top">
            <button class="recanto-btn" data-click="recantoClose()" aria-label="Sair do Recanto"><i class="ph-bold ph-arrow-left"></i></button>
            <div class="recanto-hud-stack">
                <div class="recanto-chip" data-recanto="clock">☀️ --:--</div>
                <div class="recanto-energy" data-recanto="energy" title="Energia"><i class="ph-fill ph-lightning"></i><span><b></b></span></div>
                <div class="recanto-company is-hidden" data-recanto="company"></div>
            </div>
            <button class="recanto-chip recanto-crop-clock is-hidden" data-click="recantoGuideCrop()" data-recanto="cropClock" title="Próxima colheita"></button>
            <button class="recanto-cloud is-hidden" data-click="recantoRetrySave()" data-recanto="cloud" title="Sua fazenda não está salvando na sua conta. Toque para tentar de novo."><i class="ph-bold ph-cloud-slash"></i><span>Não salvou na conta</span></button>
            <button class="recanto-btn recanto-orders-btn" data-click="recantoToggleOrders()" data-recanto="ordersBtn" aria-label="Pedidos do dia"><i class="ph-bold ph-clipboard-text"></i><span class="recanto-badge" data-recanto="ordersBadge"></span></button>
            <button class="recanto-chip" data-click="recantoEarn()" data-recanto="coins" title="Como ganhar moedas" aria-label="Como ganhar moedas">🪙 0</button>
            <button class="recanto-btn recanto-desktop-only" data-click="recantoToggleFreeLook()" data-recanto="freeLook" aria-label="Câmera livre (C)" title="Câmera livre (C): é só mexer o mouse · Esc solta"><i class="ph-bold ph-mouse-simple"></i></button>
            <button class="recanto-btn" data-click="recantoToggleMute()" data-recanto="mute" aria-label="Som"><i class="ph-bold ph-speaker-high"></i></button>
            <button class="recanto-btn" data-click="recantoToggleFullscreen()" data-recanto="fullscreen" aria-label="Tela cheia (F11)" title="Tela cheia (F11)"><i class="ph-bold ph-corners-out"></i></button>
            <button class="recanto-btn" data-click="recantoToggleSettings()" aria-label="Configurações"><i class="ph-bold ph-gear-six"></i></button>
        </div>
        <div class="recanto-chip recanto-fps is-hidden" data-recanto="fps">-- fps</div>
        ${visiting ? `<div class="recanto-visit-banner"><b>Visitando a fazenda de ${escapeText(visit.ownerName || 'seu amor')} 💗</b><small>${VISIT_ALONE}</small></div>` : ''}
        <div class="recanto-live-top" data-live="hud" hidden>
            <button type="button" data-live="toggle" aria-expanded="false" aria-controls="recanto-live-controls"><span class="live-face" data-live="face" aria-hidden="true"></span><i class="live-heart ph-fill ph-heart" aria-hidden="true"></i></button>
            <div id="recanto-live-controls" class="live-card" data-live="card" role="group" aria-label="Ações com o par" hidden>
                <p class="live-status" data-live="status" aria-live="polite"></p>
                <p data-live="note" hidden></p>
                <div data-live="gestures" hidden>
                    <button type="button" data-gesture-kind="hug"><span aria-hidden="true">🤗</span>Abraçar</button>
                    <button type="button" data-gesture-kind="kiss"><span aria-hidden="true">😘</span>Beijar</button>
                    <button type="button" data-gesture-kind="dance"><span aria-hidden="true">💃</span>Dançar</button>
                    <button type="button" data-gesture-kind="hands"><span aria-hidden="true">🤝</span>Mãos dadas</button>
                </div>
                <button type="button" data-live="join">Entrar</button>
                <button type="button" data-live="invite">Convidar</button>
            </div>
        </div>
        <div class="recanto-live-wait" data-live="wait" role="status" hidden><b></b><button type="button" data-gesture="end">Cancelar</button></div>
        <div class="recanto-live-ask" data-live="ask" role="alertdialog" aria-label="Convite do seu par" hidden><span class="live-face" aria-hidden="true"></span><b></b><button type="button" data-gesture="end">Agora não</button><button type="button" data-gesture="yes">Aceitar</button></div>
        <div class="recanto-settings is-hidden" data-recanto="settings"></div>
        <div class="recanto-joystick" data-recanto="joystick"><div class="recanto-joystick-knob"></div></div>
        <div class="recanto-hotbar" data-recanto="hotbar"></div>
        <button class="recanto-jump" data-click="recantoJump()" aria-label="Pular"><i class="ph-bold ph-arrow-fat-up"></i></button>
        <button class="recanto-run" data-click="recantoToggleRun()" data-recanto="run" aria-label="Correr" aria-pressed="false"><i class="ph-bold ph-person-simple-walk"></i><small>Andar</small></button>
        <button class="recanto-btn recanto-face-btn" data-click="recantoFaceView()" data-recanto="faceView" aria-label="Ver meu personagem (V)" title="Ver meu personagem de frente (V)"><i class="ph-bold ph-user-focus"></i></button>
        <div class="recanto-action-wrap">
            <button class="recanto-action" data-click="recantoAction()" data-recanto="action"><i class="ph-fill ph-hand-pointing"></i></button>
            <span class="recanto-action-label" data-recanto="actionLabel"></span>
            <div class="recanto-trip"><button class="sim" data-click="recantoTrip(true)" data-recanto="tripWith"></button><button data-click="recantoTrip(false)">Ir só eu</button></div>
        </div>
        <div class="recanto-hint is-hidden" data-recanto="hint"></div>
        <div class="recanto-tour-pin is-hidden" data-recanto="tourPin">⬇</div>
        <div class="recanto-tour is-hidden" data-recanto="tour"></div>
        <div class="recanto-goal is-hidden" data-recanto="goal" role="status"></div>
        <div class="recanto-goal-pin is-hidden" data-recanto="goalPin" aria-hidden="true"></div>
        <div class="recanto-goal-arrow is-hidden" data-recanto="goalArrow" aria-hidden="true"></div>
        <div class="recanto-toast" data-recanto="toast"></div>
        <div class="recanto-modal is-hidden" data-recanto="chooser"></div>
        <div class="recanto-modal is-hidden" data-recanto="shop"></div>
        <div class="recanto-modal is-hidden" data-recanto="orders"></div>
        <div class="recanto-modal is-hidden" data-recanto="exchange"></div>
        <div class="recanto-modal is-hidden" data-recanto="vila"></div>
        <div class="recanto-fade" data-recanto="fade"><b></b></div>
        <div class="recanto-dress is-hidden" data-recanto="wardrobe"></div>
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
    const sfx = (name, options) => audio.play(name, options);
    const unlockAudio = () => audio.unlock();
    // Som do passo: madeira dentro de casa e no píer, pedra na vila, grama na fazenda.
    const deck = (body = player) => inVila ? vila.deckAt(body) : pierHeight(FARM_PIER, body.x, body.z);
    const groundSound = () => (house.inside || deck() ? 'wood' : inVila ? vila.groundAt(player) : 'grass');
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
    scene.fog = new THREE.Fog(SKY.day.clone(), 27, 64);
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

    const ground = createGround({ half: HALF_WORLD, size: HALF_WORLD * 2 + 100 }); // caminhos, areia e canteiros são pintados nele (ground.js)
    scene.add(ground.mesh);

    // Caminhos de terra batida.
    const PATHS = [
        MAIN_ROAD,               // estrada principal, de ponta a ponta (x, z, largura, profundidade)
        [3, 8.2, 1.4, 1.6],      // entrada do campo
        [-7.6, 2.4, 1.2, 7.2],   // até a loja
        [10.8, 0.2, 1.2, 3.6],   // até a caixa de venda
        ...SCENERY_PATHS
    ];
    ground.set('roads', PATHS.map(([x, z, w, d]) => ({ kind: 'earth', x, z, w: w + 0.2, d: d + 0.2 })));
    const onPath = (x, z, pad = 0.4) => PATHS.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + pad && Math.abs(z - pz) < d / 2 + pad);

    const scenery = buildScenery({ scene, colliders, ground });
    const secretScene = createSecretScene({ scene, colliders }); // a árvore do segredo; entra quando os modelos chegam
    let secret = null, secretHides = false, secretStand = null; // a história (segredo.js), criada junto com o guia
    let surprise = null; // a surpresa do dia (surpresa.js)

    // Casas, terrenos e construções: src/recanto/house.js e src/recanto/estate.js (criados mais abaixo).

    // Caixa de venda.
    thing('SellBox', { x: SPOTS.crate.x, z: SPOTS.crate.z, group: scene });
    colliders.push({ type: 'box', minX: SPOTS.crate.x - 0.5, maxX: SPOTS.crate.x + 0.5, minZ: SPOTS.crate.z - 0.4, maxZ: SPOTS.crate.z + 0.4 });

    // Portal do fio vermelho (bloco D1): liga a fazenda à do parceiro. Acende quando a outra fazenda existe.
    const portalFx = createPortal({ scene, x: SPOTS.portal.x, z: SPOTS.portal.z });
    let partnerFarm = null;
    let partnerFarmStatus = partner?.uid ? 'loading' : 'unavailable';
    let partnerFarmChecking = false, stopPartnerFarm = null;
    portalFx.setActive(visiting);
    colliders.push({ type: 'circle', x: SPOTS.portal.x, z: SPOTS.portal.z, r: 1.0 });

    // Balcão de câmbio (Fase 2): moeda da fazenda → Elo Coins, com toldo rosa e uma moeda girando em cima.
    thing('Exchange', { x: SPOTS.bank.x, z: SPOTS.bank.z, group: scene });
    const bankCoin = thing('Coin', { x: SPOTS.bank.x, y: 2.75, z: SPOTS.bank.z, group: scene });
    colliders.push({ type: 'box', minX: SPOTS.bank.x - 0.95, maxX: SPOTS.bank.x + 0.95, minZ: SPOTS.bank.z - 0.45, maxZ: SPOTS.bank.z + 0.4 });

    // Poço e loja de sementes (a frente da loja olha para a estradinha, no leste).
    thing('Well', { x: SPOTS.well.x, z: SPOTS.well.z, rotY: Math.PI / 2, group: scene });
    colliders.push({ type: 'circle', x: SPOTS.well.x, z: SPOTS.well.z, r: 0.75 });
    thing('Shop', { x: -9.8, z: 6.4, rotY: Math.PI / 2, group: scene });
    colliders.push({ type: 'box', minX: -11.6, maxX: -7.8, minZ: 4.7, maxZ: 8.3 });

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
    const grassSpots = [];
    let grass = null, wind = 0; // os tufos entram quando os modelos chegam; o vento fica desligado no Baixo e no Médio
    for (let i = 0, tries = 0; i < GRASS_MAX && tries < 5000; tries++) {
        const x = (rand() - 0.5) * 2 * FARM_CORE, z = (rand() - 0.5) * 2 * FARM_CORE;
        if (!isFree(x, z)) continue;
        if (inEquipmentArea(x, z) || nearTree(x, z, -0.4)) { rand(); rand(); continue; } // pomar, estufa e árvore do segredo: o resto do cenário fica onde estava
        grassSpots.push({ x, z, rotY: rand() * 3, height: 0.2 + rand() * 0.2 });
        i++;
    }
    const culler = createInstanceCuller(scene);
    const syncGrass = () => { grass?.forEach(inst => inst.meshes.forEach(m => limitInstances(m, Math.round(preset.grass * 0.65)))); culler.changed(); };

    // Terra arada: um InstancedMesh com cor por quadrado (seca/molhada).
    const soilMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.08, 0.94).translate(0, 0.04, 0), new THREE.MeshLambertMaterial({ color: '#ffffff' }), MAX_TILES);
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
        splash: { colors: ['#e0f2fe', '#ffffff', '#7dd3fc'], geo: 'drop', up: [1.5, 2.7], spread: 1.5, gravity: 9, life: 0.6, size: 1 },
        snow: { colors: ['#ffffff', '#e6f3fa'], geo: 'box', up: [1, 1.8], spread: 1.3, gravity: 8, life: 0.5, size: 0.9 },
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
    const cropRender = { ready: false, byKey: new Map() }; // "carrot_3" → instanced
    // As copas das árvores do jogo, menos a dos pinheiros, viram a copa da árvore do segredo.
    const crownLeaves = world => [1, 2, 3, 4, 5].flatMap(n => (world.get('nature', `CommonTree_${n}`)?.parts || []).filter(p => p.material.name === 'leaf').slice(0, 1))
        .map(p => ({ geometry: bakeGeometry(p), map: p.material.map })).slice(0, 4);
    let cropsDirty = true;
    let farmDecor = null;
    // Quem já jogava pode ter enfeites onde a árvore do segredo nasceu. O aviso espera a história mostrar a árvore.
    const decorReady = () => {
        farmDecor.setWorld();
        const n = visiting ? 0 : farmDecor.clearArea(TREE_AREA);
        if (!n) return;
        persist();
        const tell = () => { if (!root.isConnected) return; if (secret?.open || !(save.stats?.seg >= SEG.bateram)) setTimeout(tell, 900); else toast(`${n > 1 ? `${n} enfeites` : 'Um enfeite'} da frente da árvore ${n > 1 ? 'voltaram' : 'voltou'} para Guardados, em Meu quintal`); };
        setTimeout(tell, 3000);
    };
    const worldReady = loadWorldAssets().then(world => {
        if (!root.isConnected) return;
        worldAssets = world;
        if (farmDecor) decorReady();
        setThings(world); // casas da fazenda, cercas, placas e objetos que esperavam o modelo (things.js)
        const bed = world.get('farm', 'Soil')?.parts[0];
        if (bed) { soilMesh.geometry = bakeGeometry(bed); soilMesh.material = bed.material; }
        // Árvores em volta, arbustos, flores e pedras espalhados (instanciados, um lote por modelo).
        const scatter = (names, count, test, heightRange, collideR = 0) => {
            const byName = new Map(names.map(n => [n, []]));
            for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
                const x = (rand() - 0.5) * 2 * (FARM_CORE + 2), z = (rand() - 0.5) * 2 * (FARM_CORE + 2);
                if (!test(x, z)) continue;
                const name = names[Math.floor(rand() * names.length)];
                const at = { x, z, height: heightRange[0] + rand() * (heightRange[1] - heightRange[0]), rotY: rand() * Math.PI * 2 };
                if (inEquipmentArea(x, z, 0.4 + collideR) || nearTree(x, z, collideR)) { i++; continue; } // lugar do pomar, da estufa e da árvore do segredo
                byName.get(name).push(at);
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
        const edge = (x, z) => (Math.abs(x) > FARM_CORE - 3.5 || Math.abs(z) > FARM_CORE - 3.5) && isFree(x, z, 0.6);
        scatter(['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_3'], 74, edge, [3.6, 5.8], 0.55);
        scatter(['CommonTree_2', 'CommonTree_4', 'Pine_2'], 10, (x, z) => Math.abs(x) < FARM_CORE - 4 && Math.abs(z) < FARM_CORE - 4 && isFree(x, z, 1.5), [3.4, 4.6], 0.55);
        scatter(['Bush_Common', 'Bush_Common_Flowers', 'Fern_1', 'Plant_1_Big'], 56, (x, z) => isFree(x, z, 0.3), [0.6, 1.1]);
        scatter(['Flower_3_Group', 'Flower_4_Group', 'Clover_1', 'Mushroom_Common'], 96, (x, z) => isFree(x, z, 0.1), [0.25, 0.45]);
        scatter(['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], 16, (x, z) => isFree(x, z, 0.6), [0.5, 0.9], 0.45);
        scatter(['Pebble_Round_1', 'Pebble_Round_2'], 32, (x, z) => isFree(x, z, 0), [0.1, 0.2]);

        // Tufos de capim: dois modelos, meio a meio; a qualidade escolhe quantos aparecem.
        grass = ['Grass_1', 'Grass_2'].map((name, k) => {
            const items = grassSpots.filter((_, i) => i % 2 === k), inst = makeInstanced(world.get('nature', name), items.length);
            inst.setItems(items);
            inst.meshes.forEach(m => { m.receiveShadow = true; });
            scene.add(inst.group);
            return inst;
        });
        syncGrass();

        // Lago, cercado, pomar e celeiro aberto (scenery.js).
        const instanced = (name, items) => {
            const model = world.get('nature', name);
            if (!model || !items.length) return;
            const inst = makeInstanced(model, items.length);
            inst.setItems(items);
            staticMeshes.push(...inst.meshes);
            scene.add(inst.group);
        };
        scenery.addModels({ instanced });
        secretScene.build({ leaves: crownLeaves(world), plant: instanced });

        // Culturas: um lote instanciado por modelo de estágio, preenchido conforme o campo.
        RECANTO_CROP_IDS.forEach(id => [1, 2, 3, 4].forEach(stage => {
            const model = world.get('crops', `${id}_${stage}`);
            if (!model) return;
            const inst = makeInstanced(model, MAX_TILES);
            inst.meshes.forEach(m => { m.userData.crop = true; m.receiveShadow = true; });
            cropRender.byKey.set(`${id}_${stage}`, inst);
            scene.add(inst.group);
        }));
        cropRender.ready = true;
        cropsDirty = true;
        if (renderer) applyShadowFlags();
    }).catch(error => console.warn('Recanto: cenário indisponível', error));

    // ---------- Jogador ----------
    const player = visit?.gate ? { y: 0, vy: 0, ...FROM_VILA, dir: new THREE.Vector3(-1, 0, 0), char: null } // volta da vila pela placa
        : visiting || viaPortal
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
    const savedQuality = readQualitySetting();
    let quality = recoverQualitySetting(savedQuality);
    if (quality !== savedQuality) saveQualitySetting(quality);
    let ultra = quality.pref === 'ultra' ? createUltraTuner() : null;
    let ultraFrameAt = 0, confirmUltra = false, contextLost = false, recoverTimer = 0;
    function markUltraAttempt() {
        quality.trying = 'ultra';
        saveQualitySetting(quality);
    }
    if (ultra) markUltraAttempt();
    let benchmarking = quality.pref === 'auto' && !quality.resolved;
    let preset = QUALITY_PRESETS[quality.pref === 'auto' ? (quality.resolved || 'medium') : quality.pref];
    let renderer = null;

    const applyShadowFlags = () => {
        culler.changed();
        const mode = preset.shadows;
        setThingShadows(mode === 'all', mode !== 'blob');
        scene.traverse(o => {
            if (!o.isMesh) return;
            if (o.userData.character) o.castShadow = mode !== 'blob';
            if (o.userData.crop) o.castShadow = mode === 'all';
            if (o.userData.thing) { o.castShadow = mode === 'all'; o.receiveShadow = mode !== 'blob'; }
        });
        secretScene.shadows(mode === 'all');
        staticMeshes.forEach(obj => obj.traverse(o => { if (o.isMesh) { o.castShadow = mode === 'all' && !o.userData.glass; o.receiveShadow = mode !== 'blob' && !o.userData.ownLight; } }));
        blob.visible = mode === 'blob';
        scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    };

    // Pós-processamento (só Ultra): módulo carregado sob demanda; até chegar, desenha direto.
    let post = null, charEnv = null;
    const draw = () => { culler.update(camera, sun); if (post) post.render(); else renderer.render(scene, camera); };
    let closeUp = false; // guarda-roupa aberto: só um boneco na tela, então ele é desenhado maior em qualquer nível
    const viewportPixelRatio = (w, h, targetRenderer = renderer) => {
        const gl = targetRenderer?.getContext?.();
        const maxBuffer = gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 8192;
        // O Ultra mantém três buffers de pós-processamento em alta resolução; um teto menor
        // evita que abrir o quintal ou o editor de decoração derrube o contexto WebGL.
        const pixelBudget = closeUp ? 6_500_000 : preset.post ? 5_500_000 : 24_000_000;
        const wanted = closeUp ? Math.max(2, (window.devicePixelRatio || 1) * (preset.antialias ? 1 : 1.5)) : pixelRatioFor(preset);
        return Math.max(0.5, Math.min(
            wanted, maxBuffer / w, maxBuffer / h, Math.sqrt(pixelBudget / (w * h))
        ));
    };
    const setShadowMapSize = size => {
        if (sun.shadow.mapSize.x === size) return;
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        sun.shadow.needsUpdate = true;
    };
    const ultraPreset = () => {
        const step = ULTRA_STEPS[ultra.step];
        return { ...QUALITY_PRESETS.ultra, resolution: step.resolution, shadowMapSize: step.shadowSize };
    };
    const showHighFallback = (message = 'O Ultra ficou pesado aqui. Voltamos para o Alto.') => {
        quality = { ...quality, pref: 'high', resolved: 'high', trying: null, ultraOk: false };
        ultra = null;
        setPreset('high');
        toast(message);
    };
    const applyUltraStep = () => {
        if (ultra.step === ULTRA_STEPS.length) {
            showHighFallback();
            return;
        }
        preset = ultraPreset();
        applyResize();
        post?.configure(ULTRA_STEPS[ultra.step]);
        setShadowMapSize(preset.shadowMapSize);
        renderSettings();
    };
    const onContextLost = event => {
        event.preventDefault();
        if (contextLost || !root.isConnected) return;
        contextLost = true;
        saver.flush();
        mySaver?.flush();
        toast('O vídeo do Recanto está se recuperando…');
        const failed = renderer;
        recoverTimer = setTimeout(() => recoverContext(failed), 1200);
    };
    const onContextRestored = () => {
        if (!contextLost) return;
        clearTimeout(recoverTimer);
        const restored = renderer;
        recoverTimer = setTimeout(() => recoverContext(restored), 0);
    };
    const releaseRenderer = () => {
        if (!renderer) return;
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        renderer.domElement.remove();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer = null;
    };
    function recoverContext(failed) {
        if (renderer !== failed || !root.isConnected || !contextLost) return;
        contextLost = false;
        ultraFrameAt = 0;
        try {
            if (ultra) {
                if (ultra.lower() === ULTRA_STEPS.length) {
                    showHighFallback('O vídeo do Recanto foi restaurado no Alto.');
                    return;
                }
                markUltraAttempt();
                preset = ultraPreset();
            } else {
                const lower = lowerQuality(preset.id);
                quality = { ...quality, pref: quality.pref === 'auto' ? 'auto' : lower, resolved: lower };
                preset = QUALITY_PRESETS[lower];
                saveQualitySetting(quality);
            }
            makeRenderer();
            last = performance.now();
            renderSettings();
            toast('O vídeo do Recanto foi restaurado com a qualidade reduzida.');
        } catch (error) {
            console.error('Recanto: não deu para restaurar o WebGL', error);
            contextLost = true;
            closeAfterVideoError();
        }
    }
    const closeAfterVideoError = () => {
        G?.close();
        window.alert('O vídeo do Recanto não pôde ser restaurado. Abra o Recanto novamente.');
    };
    const makeRenderer = () => {
        post?.dispose();
        post = null;
        setClothingMotionEnabled(preset.id === 'ultra' || (preset.id === 'high' && quality.clothingMotionHigh !== false));
        releaseRenderer();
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
        renderer.shadowMap.type = THREE.PCFShadowMap;
        host.appendChild(renderer.domElement);
        renderer.domElement.addEventListener('webglcontextlost', onContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);
        sun.castShadow = preset.shadows !== 'blob';
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        if (preset.shadowMapSize) setShadowMapSize(preset.shadowMapSize);
        const span = preset.shadowSpan || 10;
        sun.shadow.camera.left = sun.shadow.camera.bottom = -span;
        sun.shadow.camera.right = sun.shadow.camera.top = span;
        sun.shadow.camera.updateProjectionMatrix();
        wind = preset.effects >= 2 ? 1 : 0;
        if (preset.post) {
            const mine = renderer;
            import('./post.js').then(({ createPost }) => {
                if (renderer !== mine || !preset.post || !root.isConnected) return;
                post = createPost(renderer, scene, camera);
                post.configure(ULTRA_STEPS[ultra.step]);
                post.setNight(lastNight);
            }).catch(error => {
                if (renderer !== mine || !ultra || !root.isConnected || contextLost) return;
                console.warn('Recanto: pós-processamento indisponível', error);
                showHighFallback('O Ultra está indisponível neste aparelho. Voltamos para o Alto.');
            });
        }
        syncGrass();
        fireflyGeo.setDrawRange(0, preset.effects >= 2 ? FIREFLY_MAX : preset.effects >= 1 ? 24 : 0);
        applyShadowFlags();
    };

    const setPreset = (id, { persist = true, announce = false } = {}) => {
        preset = id === 'ultra' ? ultraPreset() : QUALITY_PRESETS[id];
        ultraFrameAt = 0;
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
        if (!closeUp) post?.setSize(w, h);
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
        const hasCrops = Object.keys(save.inv).some(k => k.startsWith('crop:') || k.startsWith('prod:')) || catchList(save.inv).length > 0;
        beacons.crate.group.visible = hasCrops && !near(SPOTS.crate) && guide.at !== 'crate';
        beacons.well.group.visible = ownResources().water === 0 && !near(SPOTS.well) && guide.at !== 'well';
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
    let liveFarm = null, pairEnergy = false;
    const sharedEdit = visiting ? command => liveFarm?.submit(command) : null;
    const ownFarm = () => (visiting ? mine : save);
    const ownResources = () => visiting && liveFarm?.joined ? mine : save;
    const energyNow = (source = ownResources()) => recantoEnergyNow(
        source.energy, source.energyAt, Date.now(), speed() * (pairEnergy ? 1.25 : 1), energyMax(source)
    );
    const spendEnergy = (n, own = ownResources()) => { own.energy = Math.max(0, energyNow(own) - n); own.energyAt = Date.now(); };
    const gainEnergy = (n, own = ownResources()) => { own.energy = Math.min(energyMax(own), energyNow(own) + n); own.energyAt = Date.now(); };
    const syncPairEnergy = () => {
        const next = !!liveFarm?.joined;
        if (next === pairEnergy) return;
        const own = visiting ? mine : save;
        own.energy = energyNow(own);
        own.energyAt = Date.now();
        pairEnergy = next;
        if (next) house.preload().catch(() => {}); // o aparelho do dono confere os móveis que o par muda
        root.classList.toggle('is-joined', next); // na mesma fazenda, a visita vê energia, moedas, itens e decoração
        if (visiting) mySaver?.touch();
        else saver.touch();
        lastEnergyPct = -1;
        lastHotbar = '';
    };
    const tileKey = (i, j) => `${i},${j}`;
    const tileAt = (i, j) => save.tiles[tileKey(i, j)];
    const growSpeed = t => speed() * (t?.f === 1 ? RECANTO_ADUBO.boost : 1) * (t?.h ? RECANTO_CARE_BOOST : 1) * soilBoost(save);
    const tileProgress = t => (t?.c && t.w ? recantoCropProgress(RECANTO_CROPS[t.c], t.w, Date.now(), growSpeed(t)) : 0);
    const persist = () => { saver.touch(); liveFarm?.touch(); };

    // ---------- HUD ----------
    let toastTimer = 0;
    const toast = text => {
        const el = $('toast');
        el.textContent = text;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), Math.max(1900, String(text).length * 55)); // frase longa fica mais tempo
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
    let mailbox = null; // criado mais abaixo, ao lado da porta
    const clearFront = () => { const door = house.doorOf('p1'); if (door) scenery.clearDoor(door); };
    const house = createHouses({
        scene, lambert, ground, staticMeshes, root, toast, sfx, persist, sharedEdit,
        canEdit: () => !visiting || !!liveFarm?.joined,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        onBuilt: () => { if (renderer) applyShadowFlags(); if (mailbox) { mailbox.place(); clearFront(); occludersAge = Infinity; } } // paredes novas: sombra, correio e câmera
    });
    // Os móveis (1,9 MB) só vêm na primeira vez que alguém entra. Espera um pouco por eles; sem internet, entra assim mesmo.
    let entering = false;
    const enterHouse = door => {
        if (house.ready) { house.walkIn(door, player); return; }
        if (entering) return;
        entering = true;
        house.furnished().then(got => {
            entering = false;
            if (!root.isConnected || house.inside || inVila || house.nearDoorOutside(player) !== door) return; // saiu da porta
            house.walkIn(door, player);
            if (!got) toast('Os móveis não carregaram. Confira a internet e entre de novo.');
        });
    };
    let fieldRects = unlockedFieldRects(save);
    // Caixa de venda: a pessoa escolhe o que vender (sale-box.js).
    const saleBox = createSaleBox({
        root, escapeText, sfx, clockNow: () => clockNow(), getSave: () => save,
        owner: visiting ? visit.ownerName || 'seu amor' : '', submit: sharedEdit, waiting: () => !!liveFarm?.waiting, joined: () => !visiting || !!liveFarm?.joined,
        onSold(sold) {
            playAction(ACTION_ANIM.sell);
            if (!sold) return; // na fazenda do par, quem vende é o aparelho do dono
            coinHold = 0.55;
            toast(`+${sold.coins.toLocaleString('pt-BR')} 🪙`);
            progressOrder('sell', '', sold.n);
            burst(SPOTS.crate, 'sell'); sfx('sell');
            fx.float(SPOTS.crate, `+${sold.coins} 🪙`, 'coin', { y: 1.3 });
            for (let c = 0; c < Math.min(6, 2 + Math.floor(sold.n / 3)); c++) {
                fx.fly(SPOTS.crate, '🪙', () => $('coins'), { y: 0.9, delay: c * 0.09, onArrive: () => sfx('coin') });
            }
            persist();
            lastHotbar = ''; lastActionKey = '';
            renderHotbar();
        }
    });
    const estate = createEstate({
        scene, lambert, ground, root, toast, sfx, persist, sharedEdit,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        onBuilt: () => { if (renderer) applyShadowFlags(); },
        onChange: () => { fieldRects = unlockedFieldRects(save); cropsDirty = true; house.sync(); animals?.sync(); toolBench?.sync(); workshop?.sync(); shop?.render(); }
    });
    // Bancada de ferramentas (bloco C4), no Celeiro aberto.
    const toolBench = createToolBench({
        scene, lambert, root, toast, sfx, persist, sharedEdit,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        onChange: () => { lastHotbar = ''; }
    });
    // Oficina de máquinas e moinho (bloco C6).
    const workshop = createMachines({
        scene, lambert, root, toast, sfx, persist, sharedEdit, fx, burst, invAdd, invCount, slotFor,
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        speed: () => speed()
    });
    // Animais (bloco C5): galinheiro e celeiro.
    const animals = createAnimals({
        scene, root, toast, sfx, persist, sharedEdit, fx, burst, invAdd, invCount, slotFor, blob,
        voice: audio.animal, isNight: () => lastNight, away: () => inVila || house.inside,
        obstacles: () => blockers(), housed: (x, z, r) => house.contains(x, z, r), paused: () => menuOpen(),
        getSave: () => save,
        onCoins: () => { coinHold = 0; },
        speed: () => speed(),
        today: () => recantoOrderDay(clockNow())
    });
    staticMeshes.push(...estate.groups);
    estate.rebuild();
    // Equipamentos da loja: aspersores, estufa e pomar.
    const equipment = createEquipment({
        scene, lambert, ground, sfx, fx, burst, invAdd, slotFor, speed: () => speed(),
        getSave: () => save,
        today: () => recantoOrderDay(clockNow()),
        onBuilt: () => { if (renderer) applyShadowFlags(); },
        openShop: tab => shop.open(tab)
    });
    staticMeshes.push(...equipment.groups);
    equipment.sync();
    // Caixa de correio e placa de recados (bloco D3), ao lado da porta da casa principal.
    clearFront();
    mailbox = createMailbox({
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
    let worldAssets = null, inVila = false, vilaBusy = false, vilaBack = null;
    let liveView = null, gestures = null, fishGifts = null, trip = null, liveAnimalsStop = null;
    let lastLivePlace = '', livePosition = null, lastAnimalsAt = -Infinity;
    let photoMode = null, photoReturn = null, startPhotoMode = () => {}, closePhotoMode = () => {};
    const vila = createVila({
        scene, lambert, root, sfx, toast, invAdd, invCount, persist, escapeText, makeInstanced,
        get save() { return save; },
        worldGet: (pack, name) => worldAssets?.get(pack, name) || null,
        clockNow: () => clockNow(),
        updateCoins: () => updateCoins(),
        progressOrder: (type, cropId, n) => progressOrder(type, cropId, n),
        camYaw: () => cam.yaw,
        eye: () => camera.position,
        startPhoto: player => startPhotoMode(player),
        // A Cora guarda a outra metade do bilhete para quem está sem par ou espera há um dia (segredo.js).
        noteWaits: () => !!secret?.noteWaits, takeNote: () => secret.step('cora'),
        henWaits: () => !!surprise?.henWaits, giveHen: () => surprise.giveHen() // a galinha da surpresa do dia
    });
    // Os peixes, as iscas e a vara são de quem pesca, mesmo na fazenda do par.
    const keepOwn = () => { if (visiting) mySaver?.touch(); else persist(); };
    // Mexer na terra às vezes acha minhocas, a isca da pesca.
    const digWorms = (what, squares, at) => {
        const n = wormsFound(what, squares), own = ownFarm();
        if (!n) return;
        own.inv[WORM_KEY] = (own.inv[WORM_KEY] || 0) + n; keepOwn();
        fx.float(at, `+${n} 🪱`, 'crop', { y: 1.5, delay: 0.35 });
        if (!wormTold) { wormTold = true; toast('Achou minhoca! Ela serve de isca no lago'); }
    };
    let wormTold = false;
    const mateName = () => getLive()?.state.profile?.name || partner?.name || 'Seu amor';
    // O peixe que veio do par vai para o meu cesto, onde quer que eu esteja. false: não coube.
    const fishFromMate = got => {
        const own = ownFarm(), { worth } = addCatch(own.inv, got, { gift: true });
        if (!worth) return false;
        keepOwn();
        const { feira } = fishNews({}, got, { worth }, recantoFeiraDay(clockNow()), feiraBoost(own));
        fishing.receive(got, mateName(), { worth, feira }, getLive().state.position);
        return true;
    };
    // Pesca (fishing.js): no lago da fazenda e no da vila, do píer ou da margem.
    const fishing = createFishing({
        root, scene, camera, player, sfx, fx, burst, toast, get cam() { return cam; }, camBase: () => camBase, clear: eye => seenFrom(eye), leaveFace: () => leaveFaceView(),
        waters: [
            { ...POND, place: 'farm', boat: { x: POND.x + 1.1, z: POND.z + 1, r: 1.15 }, deck: p => pierHeight(FARM_PIER, p.x, p.z), here: () => !inVila && !house.inside },
            { x: VILA_ORIGIN.x - 11, z: VILA_ORIGIN.z + 15, rx: 4.2, rz: 4.2, place: 'vila', boat: { x: VILA_ORIGIN.x - 12.4, z: VILA_ORIGIN.z + 16, r: 1.2 }, deck: p => vila.deckAt(p), here: () => inVila }
        ],
        paused: () => menuOpen(),
        // Se a sala ao vivo cair no meio da pesca, a visita continua: tudo o que ela pesca é da fazenda dela.
        allowed: () => (!visiting || !!liveFarm?.joined || fishing.busy) && !seat && !tour && !photoMode && !farmDecor?.active && !animals.chasing && !gestures?.current,
        // Quem mora no lago agora depende da hora, da estação e de pescar com o par por perto.
        world() {
            const state = getLive()?.state, other = state?.active ? state.position : null;
            return {
                night: lastNight, season: debugSeason ?? recantoSeasonIndex(clockNow()),
                together: other?.place === getLivePlace() && other.area === getLiveArea() && !!other.fishing && Math.hypot(player.x - other.x, player.z - other.z) <= 3.2
            };
        },
        own: ownFarm, keep: keepOwn, energy: () => energyNow(ownFarm()), spendEnergy: n => spendEnergy(n, ownFarm()),
        caught(got, done) { if (!visiting) vila.track('fish'); guide.mark('fish'); return fishNews(ownFarm().inv, got, done, recantoFeiraDay(clockNow()), feiraBoost(ownFarm())); },
        prize: (lake, bob) => surprise?.prize(lake, bob),
        mate: () => (fishGifts?.near ? mateName() : ''), give: got => fishGifts?.give(got) ?? Promise.resolve(false), coinsChanged() { if (!visiting) updateCoins(); }
    });
    farmDecor = createFarmDecor({
        keepClear: [TREE_AREA], scene, root, getSave: () => save, persist, toast, sfx, makeProp, staticMeshes, sharedEdit,
        worldGet: (pack, name) => worldAssets?.get(pack, name) || null,
        getColliders: () => colliders.concat(estate.colliders, animals.colliders, toolBench.colliders, workshop.colliders, equipment.colliders, mailbox.colliders, vila.farmColliders),
        getFieldRects: () => fieldRects,
        getPlayer: () => player,
        canEdit: () => (!visiting || !!liveFarm?.joined) && !inVila && !house.inside && !!player.char,
        onCoins: () => { coinHold = 0; updateCoins(); },
        onBuilt: () => { if (renderer) applyShadowFlags(); }
    });
    if (worldAssets) decorReady();
    let lastEnergyPct = -1;
    const updateEnergy = () => {
        const own = ownResources();
        const pct = Math.round(rest.shownEnergy(energyNow(own), energyMax(own)) / energyMax(own) * 100);
        if (pct === lastEnergyPct) return;
        lastEnergyPct = pct;
        const el = $('energy');
        el.querySelector('b').style.width = `${pct}%`;
        el.classList.toggle('is-low', pct < 20);
        el.title = `Energia ${Math.round(energyNow(own))} de ${energyMax(own)}${pairEnergy ? ' · em dupla, recupera 25% mais rápido' : ''}`;
    };

    // Barra de itens: regador, sementes e colheita. Tocar escolhe o item (semente para plantar, comida para comer).
    const hotbarItems = () => {
        const seeds = Object.keys(save.inv).filter(k => k.startsWith('seed:')).sort();
        const crops = Object.keys(save.inv).filter(k => k.startsWith('crop:')).sort();
        const prods = Object.keys(save.inv).filter(k => k.startsWith('prod:') && productInfo(k)).sort();
        const items = [RECANTO_ADUBO, RECANTO_LUCKY, RECANTO_SPRINKLER].map(it => it.key).filter(k => invCount(save, k) > 0);
        return ['water', ...seeds, ...items, ...dishList(save.inv).map(dish => dish.key), ...crops, ...prods];
    };
    const itemInfo = key => {
        if (key === 'water') return { emoji: '💧', label: 'Regador', count: `${ownResources().water}/${waterMax(ownResources())}` };
        if (key.startsWith('prod:')) { const p = productInfo(key); return { emoji: p?.emoji || '❔', label: p?.name || key, count: invCount(save, key), gold: p?.gold }; }
        const dish = dishOf(key);
        if (dish) return { emoji: dish.emoji, label: dish.name, count: invCount(save, key), gold: dish.good };
        const tool = [RECANTO_ADUBO, RECANTO_LUCKY, RECANTO_SPRINKLER].find(it => it.key === key);
        if (tool) return { emoji: tool.emoji, label: tool.name, count: invCount(save, key) };
        const [kind, id] = key.split(':');
        const crop = RECANTO_CROPS[id];
        return { emoji: crop?.emoji || '❔', label: `${kind === 'seed' ? 'Semente de ' : ''}${crop?.name || id}`, count: invCount(save, key), seed: kind === 'seed' };
    };
    let lastHotbar = '';
    const renderHotbar = () => {
        const items = hotbarItems();
        if (save.sel && save.sel !== 'water' && !save.inv[save.sel]) save.sel = '';
        const sig = items.map(k => `${k}:${k === 'water' ? ownResources().water : save.inv[k]}`).join('|') + `#${save.sel}`;
        if (sig === lastHotbar) return;
        lastHotbar = sig;
        $('hotbar').innerHTML = items.map(key => {
            const info = itemInfo(key);
            return `<button class="recanto-slot ${save.sel === key ? 'is-selected' : ''} ${info.seed ? 'is-seed' : ''} ${info.gold ? 'is-gold' : ''}" data-key="${key}" data-click="recantoSelect('${key}')" title="${escapeText(info.label)}">
                <span>${info.emoji}</span><small>${escapeText(String(info.count))}</small>${info.seed ? '<i class="ph-fill ph-plant"></i>' : ''}</button>`;
        }).join('');
    };

    let settingsOpen = false;
    let ordersOpen = false;
    let exchangeOpen = false;
    const menuOpen = () => settingsOpen || !!shop?.isOpen || ordersOpen || exchangeOpen || wardrobe.isOpen || !!house?.panelOpen || !!farmDecor?.active || !!photoMode || !!estate?.open || !!animals?.open || !!toolBench?.open || !!workshop?.open || !!saleBox?.open || !!mailbox?.open || !!vila?.open || fishing.box.open || !!gifts.open || earn.open || fridge.open || kitchen.stove.open || !!secret?.open || !!surprise?.open;
    let fps = 0;
    const cloudLabel = () => (cloudStatus === 'on' ? '☁️ Salvo na sua conta' : cloudStatus === 'denied' ? '📱 Salvo só neste aparelho (sua conta recusou a gravação)' : cloudStatus === 'conflict' ? '📱 Salvo só neste aparelho (sua conta tem outra fazenda)' : '📱 Salvo neste aparelho (sem conexão com a nuvem)');
    const syncFpsChip = () => $('fps').classList.toggle('is-hidden', !quality.showFps);
    syncFpsChip();
    const renderSettings = () => {
        const el = $('settings');
        if (!settingsOpen) { el.classList.add('is-hidden'); return; }
        const autoLabel = quality.pref === 'auto' ? `Automático · ${preset.label}` : 'Automático';
        const opt = (id, label) => `<button class="recanto-pill ${quality.pref === id ? 'is-active' : ''}" data-click="recantoSetQuality('${id}')">${escapeText(label)}</button>`;
        el.innerHTML = `
            <div class="recanto-settings-head"><b>Configurações</b><button class="recanto-btn is-small" data-click="recantoToggleSettings()"><i class="ph-bold ph-x"></i></button></div>
            <p class="recanto-settings-label">Qualidade gráfica (salva neste aparelho)</p>
            <div class="recanto-pills">${opt('auto', autoLabel)}${opt('low', 'Baixo')}${opt('medium', 'Médio')}${opt('high', 'Alto')}${opt('ultra', 'Ultra ✨')}</div>
            <p class="recanto-settings-note">${Math.round(fps)} fps · limite ${preset.fps} · resolução ${Math.round(pixelRatioFor(preset) * 100)}% · sombras: ${preset.shadows === 'blob' ? 'simples' : preset.shadows === 'characters' ? 'personagem' : 'tudo'}${preset.post ? ' · brilho e vento' + (ULTRA_STEPS[ultra.step].aoScale ? ' · oclusão' : '') : ''}</p>
            ${confirmUltra ? '<p class="recanto-settings-note">Este aparelho usa vídeo integrado. O Ultra pode ficar lento.</p><div class="recanto-pills"><button class="recanto-pill" data-click="recantoConfirmUltra(true)">Usar Ultra</button><button class="recanto-pill" data-click="recantoConfirmUltra(false)">Ficar no Alto</button></div>' : ''}
            ${!quality.ultraOk ? '<button class="recanto-pill" data-click="recantoSetQuality(\'ultra\')">Tentar o Ultra de novo</button>' : ''}
            ${preset.id === 'high' ? `<p class="recanto-settings-label">Movimento secundário das roupas</p><div class="recanto-pills"><button class="recanto-pill ${quality.clothingMotionHigh === false ? 'is-active' : ''}" data-click="recantoToggleClothMotion()">${quality.clothingMotionHigh === false ? 'Ativar movimento das roupas' : 'Desativar movimento das roupas'}</button></div><p class="recanto-settings-note">Se o personagem pesar no Alto, desligue só este efeito. No Ultra ele fica ligado.</p>` : preset.id === 'ultra' ? '<p class="recanto-settings-note">Movimento das roupas ligado no Ultra.</p>' : ''}
            <div class="recanto-pills"><button class="recanto-pill ${quality.showFps ? 'is-active' : ''}" data-click="recantoToggleFps()">${quality.showFps ? 'Esconder os quadros por segundo' : 'Mostrar os quadros por segundo'}</button></div>
            <p class="recanto-settings-label">Som (salvo neste aparelho)</p>
            <label class="recanto-volume"><span>🎵 Música</span><input type="range" min="0" max="100" step="5" value="${Math.round(audio.settings.music * 100)}" data-input="recantoSetVolume('music', this.value)"></label>
            <label class="recanto-volume"><span>🔔 Efeitos</span><input type="range" min="0" max="100" step="5" value="${Math.round(audio.settings.sfx * 100)}" data-input="recantoSetVolume('sfx', this.value)"></label>
            ${uid ? `<div class="recanto-avisos"><p class="recanto-settings-label">Avisos do Recanto</p>${RECANTO_NOTICES.map(({ kind, name, text }) => `<label>${name}<small>${text}</small><input type="checkbox" role="switch" data-change="recantoNotice('${kind}', this.checked)" ${noticeOn(window.notificationPrefs, kind) ? 'checked' : ''}></label>`).join('')}<p class="recanto-settings-note">No máximo 2 por dia, e nenhum entre 22h e 8h.</p></div>` : ''}
            <p class="recanto-settings-note">${escapeText(cloudLabel())}</p>
            ${saveFailing ? `<div class="recanto-pills"><button class="recanto-pill" data-click="recantoRetrySave()">☁️ ${cloudStatus === 'conflict' ? 'Escolher a fazenda' : 'Tentar salvar agora'}</button></div>` : ''}
            <div class="recanto-pills">${visiting ? '' : '<button class="recanto-pill" data-click="recantoStartTour()">📖 Ver tutorial de novo</button>'}<button class="recanto-pill" data-click="recantoClose()"><i class="ph-bold ph-sign-out"></i> Sair do Recanto</button></div>
            ${recantoTestTools() ? `<p class="recanto-settings-label">Testes (Sandbox ADM)</p>
                <div class="recanto-pills"><button class="recanto-pill" data-click="recantoToggleLiveMock()">${liveMock ? 'Desligar parceiro de teste' : 'Simular parceiro ao vivo'}</button></div>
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

    // ---------- Loja da fazenda (shop.js) ----------
    const shop = createShop({
        el: $('shop'), getSave: () => save, persist, sfx, toast, invAdd, invCount, sharedEdit,
        clockNow: () => clockNow(),
        today: () => recantoOrderDay(clockNow()),
        onCoins: () => updateCoins(),
        wanted: () => (guide.goal === 'plantar' && !visiting ? seedsMissing(save) : null),
        onGear: what => {
            farmDecor.clearArea(what === 'greenhouse' ? GREENHOUSE_BOX : treeBox(what)); // enfeites que estavam no lugar voltam para os guardados
            fieldRects = unlockedFieldRects(save);
            equipment.sync();
            cropsDirty = true;
        },
        onPerk: id => { if (id === 'breath') gainEnergy(10); lastEnergyPct = -1; },
        onAnimal: id => animals.offer(id)
    });

    // ---------- Guarda-roupa: tela de skins (wardrobe.js) ----------
    const wardrobe = createWardrobe({
        el: $('wardrobe'), root, host, getSave: () => save, persist: () => persist(), sfx, toast, now: () => clockNow(),
        onCoins: () => updateCoins(), setCharacter: look => setCharacter(look), keys: () => input.keys,
        avatarLook: body => cleanLook(lookFromAvatar(avatarCharacter, body)),
        onToggle: open => { closeUp = open; applyResize(); }
    });
    const openWardrobe = () => {
        player.dir.set(0, 0, 1); // na fazenda, fica de frente para quando a tela fechar
        if (!gifts.outfit(() => wardrobe.open())) wardrobe.open();
    };

    // ---------- Pedidos do dia ----------
    // Os mesmos 3 pedidos para todo mundo no dia (shared/recanto.js); progresso e entrega ficam em save.daily.
    let orders = [], ordersDay = -1;
    const ensureDaily = () => {
        const today = recantoOrderDay(Date.now());
        if (!save.daily || save.daily.d < today) {
            save.daily = emptyDaily(today);
            if (!save.field) save.stats.small = today; else delete save.stats.small; // vale o dia todo, mesmo que a plantação cresça
            persist();
        }
        if (ordersDay !== save.daily.d) { ordersDay = save.daily.d; orders = recantoDailyOrders(ordersDay, save.stats.small === ordersDay); renderOrdersBadge(); }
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
        if (!visiting) vila.track(type, n); // pedidos dos moradores da vila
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
        if (!ordersOpen) { esconder(el); return; }
        ensureDaily();
        const rows = orders.map((order, i) => {
            const n = Math.min(save.daily.p[i], order.goal), prize = order.reward.toLocaleString('pt-BR');
            return `<article class="etiqueta"><span class="e">${order.emoji}</span><b>${escapeText(order.label)}</b>${save.daily.c[i]
                ? `<span class="carimbo">Entregue</span><small>Você ganhou 🪙 ${prize}</small>`
                : `${barra(n, order.goal)}<small>${n} de ${order.goal}</small>${receber(`Receber 🪙 ${prize}`, `recantoClaimOrder(${i})`, !orderReady(i))}`}</article>`;
        }).join('');
        const town = vila.missions().map(m => `<article class="etiqueta is-vila"><span class="e">${m.icon}</span><b>${escapeText(m.name)}: ${escapeText(m.label)}</b>${m.type === 'carry' ? '' : barra(m.done, m.goal)}<small>${m.ready ? `Pronto! ${escapeText(m.where)}` : m.type === 'carry' ? escapeText(m.where) : `${m.done} de ${m.goal}`}</small><small>Recompensa: 🪙 ${m.coins.toLocaleString('pt-BR')}</small></article>`).join('');
        mostrar(el, balcao({
            place: 'caixa', title: 'Pedidos do dia', sub: save.daily.c.every(Boolean) ? 'Tudo entregue hoje 💗' : 'Entregue e ganhe moedas', close: 'recantoToggleOrders()',
            body: `<div class="etiquetas">${rows}</div>${town ? `${titulo('Pedidos da vila', 'Aceitos em Akai Ville')}<div class="etiquetas">${town}</div>` : ''}`, foot: 'Pedidos novos todo dia à meia-noite (horário de Brasília). Seu amor recebe pedidos parecidos.'
        }));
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
        if (!exchangeOpen) { esconder(el); return; }
        const inElo = !!window.coupleId;
        const max = exMax();
        ex.amount = Math.max(max ? 1 : 0, Math.min(ex.amount, max));
        const left = exLeftToday();
        const earnedFree = recantoExchangeableCoins(save, ex.ledger?.totalFarmCoins);
        const rate = RECANTO_FARM_COINS_PER_ELO_COIN;
        const $n = n => n.toLocaleString('pt-BR');
        let body;
        if (!recantoTestTools()) body = nota('🌱 O câmbio por Elo Coins chega quando o Recanto sair da BETA. Por enquanto, suas moedas continuam valendo aqui na fazenda.');
        else if (!inElo) body = nota('💗 O câmbio funciona dentro de um Elo. Sem Elo, suas moedas continuam valendo aqui na fazenda.');
        else if (ex.loading) body = nota('<i class="ph-bold ph-spinner recanto-spin"></i> Conferindo seu limite de hoje…');
        else if (!ex.saved) {
            body = `${nota(`📱 ${cloudStatus === 'denied' ? 'Sua conta recusou a gravação da fazenda' : cloudStatus === 'conflict' ? 'Sua conta tem outra fazenda, que este aparelho ainda não viu' : 'Sem conexão com a sua conta'}. O câmbio usa a fazenda salva na conta, então não dá para trocar agora. Suas moedas continuam guardadas neste aparelho.`)}${receber('Tentar de novo', 'recantoExchangeRetry()')}`;
        } else {
            const why = left <= 0 ? 'Você já trocou o máximo de hoje. Volte amanhã! 🌙'
                : earnedFree < rate ? `Venda colheitas ou entregue pedidos para ganhar moedas trocáveis. O mínimo é 🪙 ${rate}.` : '';
            const stuck = save.coins - earnedFree; // moedas do começo da fazenda ou de teste
            const step = (text, click, off, label) => `<button data-click="${click}" ${off ? 'disabled' : ''} ${label ? `aria-label="${label}"` : ''}>${text}</button>`;
            body = `<div class="guiche"><div class="guiche-troca">
                    <div class="guiche-vidro"><div><span class="e">🪙</span><strong>${$n(ex.amount * rate)}</strong><small>moedas da fazenda</small></div><i class="ph-bold ph-arrow-right"></i><div><span class="e">💗</span><strong>${ex.amount}</strong><small>Elo Coin${ex.amount === 1 ? '' : 's'}</small></div></div>
                    ${why ? nota(escapeText(why)) : `<div class="guiche-passo">${step('<i class="ph-bold ph-minus"></i>', 'recantoExchangeStep(-1)', ex.amount <= 1, 'Menos 1')}${step('1', 'recantoExchangeSet(1)')}${step('10', 'recantoExchangeSet(10)', max < 10)}${step(`Máx. ${max}`, `recantoExchangeSet(${max})`)}${step('<i class="ph-bold ph-plus"></i>', 'recantoExchangeStep(1)', ex.amount >= max, 'Mais 1')}</div>
                    ${receber(ex.busy ? '<i class="ph-bold ph-spinner recanto-spin"></i> Trocando…' : `Trocar 🪙 ${$n(ex.amount * rate)} por ${ex.amount} Elo Coin${ex.amount > 1 ? 's' : ''}`, 'recantoExchangeConfirm()', ex.busy || !max)}`}
                    ${ex.error ? `<p class="balcao-erro" role="alert">${escapeText(ex.error)}</p>` : ''}</div>
                <div class="recibo"><dl><dt>Cada Elo Coin custa</dt><dd>🪙 ${rate}</dd><dt>Você pode trocar</dt><dd>🪙 ${$n(earnedFree)}</dd><dt>Já trocou hoje</dt><dd>${RECANTO_DAILY_ELO_COIN_CAP - left} de ${RECANTO_DAILY_ELO_COIN_CAP}</dd><dt>Sobra na fazenda</dt><dd>🪙 ${$n(save.coins - ex.amount * rate)}</dd></dl>
                    <div class="soma"><span>Você recebe</span><b>${ex.amount} 💗</b></div></div></div>
                ${stuck > 0 ? nota(`Das suas 🪙 ${$n(save.coins)}, 🪙 ${$n(stuck)} não entram no câmbio: só valem as que você ganhou jogando e ainda não trocou.`) : ''}`;
        }
        mostrar(el, balcao({
            place: 'cambio', title: 'Câmbio', sub: 'Moedas da fazenda viram Elo Coins', coins: save.coins, close: 'recantoCloseExchange()', body,
            foot: `Até ${RECANTO_DAILY_ELO_COIN_CAP} Elo Coins por dia (vira à meia-noite de Brasília). Só contam moedas ganhas vendendo e entregando pedidos.`
        }));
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
                <p class="recanto-settings-note">Ele nasce parecido com o seu avatar. Depois, dá para mudar tudo no guarda-roupa da sua casa.</p>
                <div class="recanto-body-options">
                    <button class="recanto-body-option" data-click="recantoChooseBody('m')"><span>🧑</span><b>Homem</b></button>
                    <button class="recanto-body-option" data-click="recantoChooseBody('f')"><span>👩</span><b>Mulher</b></button>
                </div>
            </div>`;
        el.classList.remove('is-hidden');
    };

    // ---------- Entrada ----------
    const input = { x: 0, z: 0, keys: new Set(), shift: false, runToggle: (() => { try { return localStorage.getItem(RUN_PREF_KEY) === '1'; } catch (_) { return false; } })() };
    const running = () => animals.chasing || input.shift !== input.runToggle; // Shift inverte o modo do botão; no pega-pega é sempre correndo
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
    // Esc: fecha a tela aberta ou volta um passo nela. Sem nada aberto, mostra as Configurações (a pausa do jogo).
    // Não sai do Recanto nem da tela cheia (immersive.js): para isso há o botão de voltar e o F11.
    const onEscape = () => {
        if (freeLook || performance.now() - lockReleasedAt < 400) { setFreeLook(false); return; } // o Esc só soltou o mouse
        if (closeRecantoShowcase() || !player.char || traveling) return;
        if (tour) { endTour(); return; }
        if (photoMode) { closePhotoMode(); return; }
        if (house.back() || farmDecor.back()) return;
        const screens = [
            [secret?.open, () => secret.back()],
            [surprise?.open, () => surprise.close()],
            [gifts.open, () => gifts.close()],
            [wardrobe.isOpen, () => window.recantoCloseWardrobe()],
            [earn.open, () => earn.close()],
            [fridge.open, () => fridge.close()],
            [kitchen.stove.open, () => kitchen.stove.close()], // no meio da receita volta para o caderno
            [animals.open, () => animals.back()], // escolhendo o nome volta para a lista
            [estate.open, () => estate.close()],
            [toolBench.open, () => toolBench.close()],
            [workshop.open, () => workshop.close()],
            [saleBox.open, () => saleBox.close()],
            [fishing.box.open, () => fishing.box.close()],
            [mailbox.open, () => mailbox.close()],
            [vila.open, () => vila.close()],
            [shop.isOpen, () => shop.close()],
            [ordersOpen, () => window.recantoToggleOrders()],
            [exchangeOpen, () => window.recantoCloseExchange()],
            [!settingsOpen && fishing.busy, () => fishing.leave()]
        ];
        (screens.find(([open]) => open)?.[1] || (() => window.recantoToggleSettings()))();
    };
    const onKeyDown = e => {
        if (e.code === 'F11' && isRecantoFullscreen()) { e.preventDefault(); toggleRecantoFullscreen(); return; }
        if (e.code === 'Escape') {
            e.preventDefault();
            if (!e.repeat) { if (e.target?.closest?.('input, textarea')) e.target.blur(); onEscape(); }
            return;
        }
        if (e.target?.closest?.('input, textarea')) return;
        unlockAudio();
        if (vila.talk.on && !e.target?.closest?.('.conversa-x') && vila.talk.key(e.code, e.repeat)) { e.preventDefault(); return; }
        if (secret.key(e.code, e.repeat, e.target)) { e.preventDefault(); return; }
        if (kitchen.stove.key(e.code, e.repeat, e.target)) { e.preventDefault(); return; }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { input.shift = true; return; }
        if (e.code === 'KeyC' && !e.repeat) { setFreeLook(!freeLook); return; }
        if (e.code === 'KeyV' && !e.repeat) { G?.faceView(); return; }
        if (e.code === 'KeyR' && !e.repeat && farmDecor.active) { e.preventDefault(); farmDecor.rotate(); return; }
        if (e.code === 'Space' || e.code === 'Enter') {
            if (menuOpen() && root.querySelector('.recanto-modal:not(.is-hidden),.recanto-settings:not(.is-hidden),.recanto-dress:not(.is-hidden),.recanto-cozinha:not(.is-hidden),.is-achado:not(.is-hidden)')) return; // aperta o botão em foco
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
        if (freeLookWait && e.pointerType === 'mouse') { freeLookWait = false; setFreeLook(true); return; }
        if (freeLook && e.pointerType === 'mouse') { if (e.button === 0) G?.doAction(); return; }
        if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
        cam.right = e.pointerType === 'mouse' && e.button === 2; // o direito só gira: não arrasta nem coloca móveis
        cam.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { host.setPointerCapture?.(e.pointerId); } catch (_) { /* ponteiro já solto */ }
        if (cam.pointers.size === 1) {
            const now = performance.now();
            if (now - cam.lastTap < 300 && !cam.right && !house.decorating && !farmDecor.active && !photoMode) resetCam();
            cam.down = { x: e.clientX, y: e.clientY, t: now, far: 0 };
            cam.lastTap = 0;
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
            if (cam.down) cam.down.far = Math.max(cam.down.far, Math.hypot(cur.x - cam.down.x, cur.y - cam.down.y));
            if (farmDecor.placing && !cam.right) farmDecor.moveTo(pointFromScreen(cur.x, cur.y));
            else if (!cam.right && farmDecor.active && !farmDecor.panelOpen && cam.down && cam.pointers.has(e.pointerId)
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
    // Computador: clicar com o botão direito faz a ação de onde você está, como o Enter; segurar e arrastar gira a
    // câmera. Com a câmera livre, ou já girando com o esquerdo, age na hora ("mousedown" vale com outro botão segurado).
    let rightClick = false;
    const onRightClick = e => {
        if (e.button !== 2) return;
        if (freeLook || (e.buttons & 1)) window.recantoAction();
        else rightClick = true;
    };
    const onRightUp = e => {
        if (e.button !== 2 || !rightClick) return;
        rightClick = false;
        if ((cam.down?.far || 0) < 6) window.recantoAction();
    };
    const onContextMenu = e => e.preventDefault();
    const onLockedMove = e => {
        if (document.pointerLockElement !== host) return;
        cam.tYaw -= (e.movementX || 0) * 0.0045;
        cam.tPitch += (e.movementY || 0) * 0.003;
    };
    const releaseLock = () => { if (document.pointerLockElement === host) document.exitPointerLock?.(); };
    // Câmera livre (V37): liga com o botão 🖱️ ou a tecla C; o mouse fica preso e só de mexer a câmera gira.
    // Os dois botões fazem a ação de onde você está (como o Enter). Esc solta o mouse.
    // Uma tela aberta solta o mouse para clicar nela e, ao fechar, o modo volta sozinho (syncFreeLook, a cada quadro).
    // `freeLookWait`: o navegador não deixou prender de novo sem um clique; o próximo clique na fazenda prende.
    let freeLook = false, lockReleasedAt = 0, freeLookBack = carryFreeLook, freeLookWait = false;
    carryFreeLook = false;
    const lockFailed = back => {
        freeLook = false;
        syncFreeLookBtn();
        freeLookWait = back;
        toast(back ? '🖱️ Clique na tela para voltar à câmera livre' : 'Este navegador não deixou prender o mouse.');
    };
    const setFreeLook = (on, back = false) => {
        freeLookWait = false;
        if (on === freeLook) return;
        if (on) {
            if (menuOpen() || tour) return;
            freeLook = true;
            freeLookQuiet = back;
            try { const p = host.requestPointerLock?.(); p?.catch?.(() => { if (freeLook) lockFailed(back); }); }
            catch (_) { freeLook = false; }
        } else {
            freeLook = false;
            releaseLock();
        }
        syncFreeLookBtn();
    };
    let freeLookQuiet = false; // voltou sozinho: sem repetir o aviso
    const syncFreeLook = () => {
        const busy = menuOpen() || !!tour;
        if (busy && freeLook) { setFreeLook(false); freeLookBack = true; }
        else if (!busy && freeLookBack && !traveling && player.char) { freeLookBack = false; setFreeLook(true, true); }
    };
    const syncFreeLookBtn = () => $('freeLook')?.classList.toggle('is-active', freeLook);
    const onLockChange = () => {
        const locked = document.pointerLockElement === host;
        if (!locked) lockReleasedAt = performance.now();
        if (locked && !freeLook) { releaseLock(); return; } // uma tela abriu antes de o mouse prender
        if (locked && !freeLookQuiet) toast('🖱️ Câmera livre · clique faz a ação · Esc sai');
        if (freeLook && !locked) { freeLook = false; syncFreeLookBtn(); }
    };
    document.addEventListener('pointerlockchange', onLockChange);
    host.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('mousemove', onLockedMove);
    host.addEventListener('mousedown', onRightClick);
    window.addEventListener('mouseup', onRightUp);
    const onCamUp = e => {
        const wasSingle = cam.pointers.size === 1 && cam.pointers.has(e.pointerId);
        cam.pointers.delete(e.pointerId); if (cam.pointers.size < 2) cam.pinch = 0;
        // Só conta como toque (dois seguidos voltam ao padrão) quem não arrastou: girar em puxões rápidos não volta.
        if (wasSingle && !cam.right && e.type === 'pointerup' && cam.down && cam.down.far < 8 && performance.now() - cam.down.t < 300) cam.lastTap = performance.now();
        if (wasSingle && cam.right) return;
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
    // "Colheita pronta": marcado ao sair, desmarcado ao voltar (avisos.js).
    const harvest = createHarvestMark({
        uid, farm: () => (visiting ? mine : save), wanted: () => !!uid && !visit?.test && noticeOn(window.notificationPrefs, 'colheita'),
        call: on => callRecanto('recanto.colheita', { on }, { needsCouple: false })
    });
    harvest.back();
    const onVisibility = async () => {
        if (document.hidden) { harvest.leave(visiting ? mySaver?.flush() : saver.flush()); return; }
        harvest.back();
        const seen = await saver.look();
        if (seen !== 'same' && root.isConnected) reopenFarm(seen === 'newer' ? 'Sua fazenda chegou do outro aparelho.' : '');
    };
    document.addEventListener('visibilitychange', onVisibility);
    const saveBeforeUpdate = () => { saver.flush(); mySaver?.flush(); };
    window.addEventListener('elo:android-update-required', saveBeforeUpdate);

    // Onde a ação acontece: o objeto (at) ou o quadrado da plantação.
    const actionSpot = a => a?.at || (a?.tile ? tilePos(a.tile) : null);

    // ---------- Tutorial (V37): passeio guiado na primeira vez ----------
    // A câmera desliza até cada lugar, um ⬇ marca o ponto e um cartão explica. Nada é gravado no jogo;
    // "já vi" fica só neste aparelho (localStorage), então não mexe na nuvem nem nas Rules.
    let tour = null;
    const tourSteps = () => {
        const fine = window.matchMedia?.('(pointer: fine)').matches;
        const door = house.doorOf('p1');
        const side = door?.front === 'north' ? -1 : 1;
        const mail = door ? { x: door.x - 1.35 * side, z: door.z + 0.55 * side } : null;
        return [
            { title: 'Bem-vindo ao Recanto! 🌱', text: 'Esta é a fazenda de vocês dois: plante, colha, cuide dos animais e visite a fazenda do seu amor. Está em BETA: pode ter falhas, mas seu progresso fica salvo.' },
            { title: 'Como andar', text: fine
                ? 'Ande com WASD (ou as setas). Chegando perto de algo, um rótulo aparece em cima dele: use com o botão direito do mouse ou Enter. Segure um botão do mouse e arraste para girar a câmera; a rodinha aproxima. O botão 🖱️ lá em cima (ou a tecla C) liga a câmera livre: é só mexer o mouse, e o Esc sai.'
                : 'Ande com o joystick no canto. Arraste a tela para girar a câmera e use dois dedos para aproximar. Chegando perto de algo, um rótulo aparece em cima dele: toque no botão grande para usar.' },
            { title: 'Plantação', at: FIELD_START, text: 'O ciclo é: arar a terra, plantar, regar e colher quando estiver pronto. A sua primeira plantação já está pronta para colher! Cada ação gasta energia ⚡ (a barra lá em cima), que volta com o tempo ou comendo o que você colheu.' },
            { title: 'Loja de sementes', at: SPOTS.shop, text: 'Compre sementes com moedas 🪙. Trigo, amora e arroz crescem em minutos e servem para começar; as outras levam horas e rendem mais. Cada estação tem as suas.' },
            { title: 'Poço', at: SPOTS.well, text: 'Encha o regador 💧 aqui. Planta regada cresce.' },
            { title: 'Caixa de venda e pedidos', at: SPOTS.crate, text: 'Escolha aqui quais colheitas e produtos vender para ganhar moedas 🪙. O quadro 📋 lá em cima tem os pedidos do dia: entregá-los dá moedas extras.' },
            { title: 'Moedas e câmbio', at: SPOTS.bank, text: '🪙 são as moedas da fazenda. No câmbio, moedas ganhas jogando viram Elo Coins 💗, que valem no app (com limite por dia). Durante a BETA o câmbio fica fechado.' },
            mail && { title: 'Casa, correio e recados', at: mail, text: 'Entre em casa para decorar e trocar de roupa no guarda-roupa. Na caixa de correio 📬 chegam presentes, e na placa 📌 ficam os bilhetes que o seu amor deixa quando visita.' },
            { title: 'Portal do coração', at: SPOTS.portal, text: 'Pelo portal 💗 você visita a fazenda do seu amor: dá para regar, fazer carinho nos animais e deixar presentes e bilhetes.' },
            { title: 'Fazenda crescendo', at: RECANTO_WORKSHOP.sign, text: 'Com mais moedas: aumente a plantação, compre terrenos, construa galinheiro e celeiro, melhore as ferramentas na bancada e monte máquinas na oficina. As placas mostram o que dá para comprar.' },
            { title: 'Pronto! 💗', text: 'O cartão no canto da tela mostra o que fazer agora, e tocar nas suas moedas mostra como ganhar mais. Para rever este passeio: Configurações ⚙️ → "Ver tutorial de novo". Bom plantio!' }
        ].filter(Boolean);
    };
    const renderTour = () => {
        const el = $('tour'), pin = $('tourPin');
        root.classList.toggle('is-touring', !!tour);
        if (!tour) { el.classList.add('is-hidden'); pin.classList.add('is-hidden'); return; }
        const st = tour.steps[tour.i], last = tour.i === tour.steps.length - 1;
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
        const at = tour?.focus; if (!at) return;
        tourVec.set(at.x, 2.4, at.z).project(camera);
        const w = host.clientWidth || 1, h = host.clientHeight || 1;
        $('tourPin').style.transform = `translate(${((tourVec.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tourVec.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)`;
    };
    const startTour = () => {
        if (visiting || !player.char || tour) return;
        settingsOpen = false; renderSettings();
        tour = { i: 0, steps: tourSteps(), focus: null };
        renderTour();
        sfx('open');
    };
    const endTour = () => {
        if (!tour) return;
        tour = null;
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
    // ---------- Objetivo de agora (guide.js) ----------
    // Emoji, nome e o rótulo da ação que se faz ali.
    const GUIDE = {
        field: ['🌾', 'Plantação', /^Colher/], crate: ['📦', 'Caixa de venda', /^Caixa de venda/], shop: ['🛒', 'Loja', /^Loja/], well: ['💧', 'Poço', /regador/], lake: ['🎣', 'Lago', /^Pescar/],
        house: ['🏠', 'Sua casa', /^Entrar/], wardrobe: ['👗', 'Guarda-roupa', /^Guarda-roupa/], sign: ['🏡', 'Placa da plantação', /^Expandir/], coop: ['🐔', 'Galinheiro', /galinheiro/i],
        tree: ['🚪', 'Porta da árvore', /porta|Nó$|bilhete|senha|árvore/], cora: ['🫖', 'Cora', /Cora/], surpresa: ['✨', 'Algo diferente', /^(Ver|Pegar|Jogar|Pescar|Segure)/],
        gate: ['🏮', VILA_NAME, /^Ir |^Akai/], portal: ['💗', 'Portal', /^Visitar|verificar|tentar de novo/], mail: ['📬', 'Correio', /correio/i], fair: ['🏮', 'Feira', /^Feira/], nami: ['💬', 'Nami', /Nami/],
        oven: ['🍳', 'Fogão', /^Cozinhar/], orchard: ['🍎', 'Pomar', /^Colher|🍎|[Mm]uda/], cheese: ['🧀', 'Queijeira', /Queijeira|Retirar|Colocar/], workshop: ['⚙️', 'Oficina', /^Oficina/]
    };
    const FIELD_CELL = { empty: { e: '🌱', act: /^(Plantar|Arar)/ }, dry: { e: '💧', act: /^Regar/ } };
    const inTown = p => ({ x: VILA_ORIGIN.x + p.x, z: VILA_ORIGIN.z + p.z });
    const aroundFence = fenceRoute();
    // O quadrado mais perto que pede a ação do objetivo.
    const guideField = cell => {
        const d = p => Math.hypot(p.x - player.x, p.z - player.z);
        let best = null;
        fieldRects.forEach(r => {
            for (let j = r.j0; j <= r.j1; j++) for (let i = r.i0; i <= r.i1; i++) {
                const t = save.tiles[tileKey(i, j)], ok = cell === 'empty' ? !t?.c && !t?.s : t?.c && (cell === 'dry' ? !t.w : t.w && tileProgress(t) >= 1);
                if (ok && (!best || d(tilePos({ i, j })) < d(best))) best = tilePos({ i, j });
            }
        });
        return { ...(best || FIELD_START), y: 1.35 };
    };
    const houseWith = has => house.doorOf(Object.keys(save.plots).find(id => save.plots[id]?.it?.some(has)) || 'p1');
    const guideHouse = () => houseWith(item => RECANTO_FURNITURE[item.i]?.wardrobe);
    // Onde fica cada lugar de agora: de dentro de casa e da vila, o caminho começa pela saída.
    const guideSpot = (key, view) => {
        if (!GUIDE[key]) return null;
        if (key === 'cheese' && !save.machines?.queijeira) return guideSpot('workshop', view);
        const [e, label, act] = GUIDE[key], town = key === 'nami' || key === 'cora' || key === 'fair' || (key === 'lake' && inVila);
        const mark = (p, more) => p && { y: 2.3, e, label, act, last: true, ...p, ...more, via: !inVila && !house.inside && aroundFence(player, p, estate.fieldDoors()) };
        if (house.inside) {
            const at = (key === 'wardrobe' || key === 'oven') && house.itemSpot(key);
            return at ? mark(at, key === 'oven' && { near: 1.3 }) : key === 'house' ? null : mark(house.insideDoor(), { e: '🚪', label: 'Saída', act: /^Sair/, last: false });
        }
        if (inVila) {
            if (!town) return key === 'gate' ? null : mark(inTown(vila.SPOTS.gate), { e: '🏠', label: 'Voltar para a fazenda', act: /^Voltar/, last: false });
            if (key === 'lake') return mark(inTown(VILLAGE_PIER));
            const who = vila.villagers.list.find(n => n.id === key);
            return mark(inTown(who || vila.SPOTS.feira), who && { y: 2.9 });
        }
        if (town || key === 'gate') return mark(FARM_GATE, { e: '🏮', label: VILA_NAME, last: key === 'gate' });
        if (key === 'oven') return mark(houseWith(item => item.i === 'oven'), { e: '🏠', label: 'Sua casa', act: /^Entrar/, last: false });
        const coop = RECANTO_BUILDINGS.galinheiro;
        return mark({
            tree: () => secretScene.ready && { x: DOOR_AT.x, z: DOOR_AT.z }, surpresa: () => surprise?.spot() || null, field: () => ({ ...guideField(view?.cell), ...FIELD_CELL[view?.cell] }), lake: () => FARM_PIER, house: guideHouse, wardrobe: guideHouse, sign: () => estate.fieldSignSpot(), mail: () => mailbox.reserved[0],
            coop: () => ({ x: coop.x, z: coop.z + coop.r * 0.7 + 0.5 }), orchard: () => (treeOf(save, 'apple') ? RECANTO_TREES.apple : RECANTO_ORCHARD_SIGN), cheese: () => RECANTO_WORKSHOP.slots.queijeira, workshop: () => RECANTO_WORKSHOP.sign
        }[key]?.() || SPOTS[key] || null);
    };
    const tileLeft = t => (t.w ? RECANTO_CROPS[t.c].growMs * (1 - tileProgress(t)) / growSpeed(t) : Infinity);
    const finePointer = !!window.matchMedia?.('(pointer: fine)').matches;
    const guide = createGuide({
        root, host, camera, $, uid, escapeText, toast, sfx, visiting, farm: ownFarm, player: () => player, clock: hours, persist: keepOwn,
        busy: () => menuOpen() || !!tour || !!traveling || vilaBusy || fishing.busy || house.decorating || farmDecor.decorating || !!photoMode || !!couple.center,
        secret: () => secret?.view(), surprise: () => surprise?.view(),
        state: () => {
            const own = ownFarm(), { x0, x1, z0, z1 } = estate.fieldDoors();
            return {
                field: fieldNow(own, tileLeft), place: inVila ? 'vila' : house.inside ? 'house' : 'farm', partner: !!partner?.uid && partnerFarmStatus !== 'missing', water: own.water, wardrobe: housesHaveWardrobe(own.plots), keys: finePointer,
                near: player.x > x0 - 1 && player.x < x1 + 1 && player.z > z0 - 1 && player.z < z1 + 1 ? 'field' : ''
            };
        },
        spot(key, view) {
            const at = guideSpot(key, view);
            return at && { ...at, ready: !at.via && !!G.action?.label && !G.action.disabled && at.act.test(G.action.label) && Math.hypot(at.x - player.x, at.z - player.z) < 3 };
        },
        reached(key, far) { const at = guideSpot(key); return !at ? key !== 'orders' && key !== 'wardrobe' : at.last && !at.via && Math.hypot(at.x - player.x, at.z - player.z) < (at.near || far); },
        onPrize(done, worth) {
            const last = done.at(-1);
            lastHotbar = ''; sfx('claim');
            if (visiting) { toast(`🎯 Objetivo feito: ${last.title.toLowerCase()}`); return; }
            updateCoins();
            if (worth) fx.bump($('coins'));
            if (last.id.startsWith('ampliar')) toast(`Plantação ${fieldLevelSize(save.field)}! 🎉`);
        }
    });
    // O segredo do Recanto (segredo.js): a árvore, o bilhete a dois, o Nó e os pedidos dele.
    const secretUsers = uid ? { ...users, [uid]: users[uid] || { name: '' } } : {};
    secret = createSecret({
        root, set: secretScene, uid, users: secretUsers, coupleId, visiting, sfx, toast, farm: ownFarm, keep: keepOwn, toDoor,
        place: () => (inVila ? 'vila' : house.inside ? 'house' : 'farm'), player: () => player,
        busy: () => menuOpen() || !!tour || !!traveling || vilaBusy || fishing.busy || house.decorating || farmDecor.decorating || !!couple.center || !worldAssets || !player.char,
        put(x, z, yaw) { dropSeat(); player.x = x; player.z = z; player.y = 0; player.vy = 0; player.dir.set(Math.sin(yaw), 0, Math.cos(yaw)); if (player.char) player.char.group.rotation.y = yaw; focus.set(x, 0, z); },
        hide(on) { secretHides = on; }, stand(at) { secretStand = at; },
        toScreen: (x, y, z) => fx.toScreen(x, y, z),
        fade(text, then) {
            const fade = $('fade');
            fade.querySelector('b').textContent = text; fade.classList.add('is-on'); sfx('open');
            setTimeout(() => { if (!root.isConnected) return; then(); setTimeout(() => fade.classList.remove('is-on'), 260); }, 450);
        },
        call: (step, extra) => (secretUsers[uid] ? callRecanto('recanto.segredo', { step, ...extra }, { needsCouple: false }) : Promise.reject(new Error('sem conta'))),
        watch: (path, onDoc) => watchSecret(secretUsers[uid] ? path : null, onDoc),
        crop: () => harvestReady(ownFarm(), Date.now()), today: () => surprise?.today,
        look: () => guide.look(), toCora: () => guide.to('cora', { e: '🫖', title: 'Procure a Cora', text: `Ela mora em ${VILA_NAME}. Siga a seta.` }),
        quit: () => G?.close()
    });
    // A surpresa do dia (surpresa.js): começa no dia seguinte ao do bilhete.
    surprise = createSurprise({
        root, scene, uid, users: secretUsers, secret, visiting, farm: ownFarm, keep: keepOwn, sfx, voice: audio.animal, toast, fx, burst, player: () => player,
        running: () => running() && Math.hypot(input.x, input.z) + input.keys.size > 0.2,
        place: () => (inVila ? 'vila' : house.inside ? 'house' : 'farm'), night: () => lastNight,
        busy: () => menuOpen() || !!tour || !!traveling || vilaBusy || fishing.busy || house.decorating || farmDecor.decorating || !!photoMode || !!couple.center || !worldAssets || !player.char,
        walls: () => blockers(), housed: (x, z, r) => house.contains(x, z, r), collide: body => collide(body), taken: (x, z) => inFieldArea(x, z, 1.2) || onPath(x, z, 0.5),
        water: { left: () => ownResources().water, use() { ownResources().water -= 1; keepOwn(); } },
        toStored: () => toMyHouse(), look: () => guide.look()
    });
    // As novidades esperam a abertura da história terminar.
    const giftNews = () => { if (!root.isConnected) return; if (secret.first) setTimeout(giftNews, 500); else gifts.news(); };
    // Aviso dos móveis novos e primeira roupa (gifts.js).
    const openStored = () => { if (house.inside) house.openPanel('stored'); };
    const toMyHouse = () => {
        house.furnished().then(() => {
            if (!root.isConnected || visiting || inVila || traveling) return;
            dropSeat();
            if (!house.inside) { house.enterPlot('p1', player); focus.set(player.x, 0, player.z); }
            setTimeout(() => { if (root.isConnected) openStored(); }, 500); // a casa abre primeiro
        });
    };
    const gifts = createGifts({
        root, uid, getSave: () => save, sfx, toMyHouse,
        dressed(id) { persist(); setCharacter(save.look); guide.look(); toast(`${RECANTO_SKINS[id].name}: a roupa é sua! 👗`); },
        toStove() { guide.to('oven', { e: '🍳', title: 'Cozinhe no seu fogão', text: 'Ele fica na sua casa. Siga a seta.' }); }
    });
    const earn = createEarnPanel({
        root, getSave: () => save, sfx, world: () => ({ season: recantoSeasonIndex(clockNow()), night: lastNight, orders }),
        go(place, { e, title, text }) { if (place === 'orders') window.recantoToggleOrders(); else guide.to(place, { e, title, text }); }
    });
    const fridge = createFridge({
        root, sfx, getInv: () => save.inv, energy: () => ({ now: energyNow(), max: energyMax(ownResources()) }),
        ownDishes: () => (visiting && cookReady() ? mine.inv : null), mate: () => kitchen.mate, invite: (key, own) => kitchen.invite(key, own), eat: (key, own) => eatOne(key, own)
    });
    // own: da mochila de quem joga. Na visita, a comida da casa sai pela fazenda do par.
    const eatOne = (key, own = false) => {
        const from = own ? ownFarm() : save;
        if (energyNow() >= energyMax(ownResources()) - 0.5 || invCount(from, key) < 1) return false;
        if (own && visiting) { if (!cookReady()) return false; playAction(ACTION_ANIM.eat); eatFood(key, from); keepOwn(); return true; }
        if (sharedEdit) return sharedEdit({ kind: 'eat', item: key });
        playAction(ACTION_ANIM.eat); eatFood(key); persist();
        return true;
    };
    const eatFood = (key, from = save) => {
        const food = foodInfo(key), at = { x: player.x, z: player.z };
        invAdd(from, key, -1); gainEnergy(food.energy);
        burst(at, 'eat', 1.2); sfx('eat');
        fx.float(at, `+${food.energy} ⚡`, 'energy', { y: 2.3 });
        fx.fly(at, '⚡', () => $('energy'), { y: 1.6, delay: 0.15 });
        if (from === save && !key.startsWith('prod:')) progressOrder('eat');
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
    let sprinklerAsk = { key: '', at: 0 };
    const shareMenu = action => liveFarm?.joined && !action.farmOp ? { ...action, visitOk: true } : action;
    const commandCells = (kind, cells, item) => {
        const keys = cells.map(({ i, j }) => tileKey(i, j));
        return { kind, target: keys[0], item, before: keys.map(key => [key, liveTileProof(save.tiles[key])]) };
    };
    const rawAction = () => {
        if (!player.char) return { label: '', disabled: true };
        if (farmDecor.active) return { label: '', disabled: true };
        const pairAction = couple.action();
        if (pairAction) return pairAction;
        if (animals.chasing && !house.inside && !inVila) return animals.chaseAction(player);
        if (seat) return { kind: 'house', label: 'Levantar', icon: 'ph-person-simple', visitOk: true, anim: null, at: seat.hint || { x: seat.x, z: seat.z }, run: () => standUp() };
        const fish = fishing.action();
        const find = !fishing.busy && surprise.action(player);
        if (find) return find;
        if (fish && (fishing.busy || deck())) return fish;
        const door = !fishing.busy && secret.action(player);
        if (door) return door;
        if (inVila) return vila.action(player, { leave: leaveVila, owner: vilaBack?.ownerName }) || fish || { kind: 'idle', label: '', disabled: true };
        if (!house.inside && vila.nearFarmGate(player)) {
            const gate = { icon: 'ph-signpost', at: FARM_GATE, visitOk: true, anim: null };
            // Com o par no jogo, a placa pergunta: ir com ele ou só eu. Esperando a resposta, o botão vira o "só eu".
            if (trip?.offer && !trip.offer.incoming) return { ...gate, kind: 'vila', label: 'Ir só eu', run: goAlone };
            if (trip?.possible) return { ...gate, kind: 'trip', label: VILA_NAME, run: () => trip?.ask() };
            return { ...gate, kind: 'vila', label: `Ir para ${VILA_NAME}`, run: goAlone };
        }
        // Pela frente ou pelos lados: quem está atrás do encosto dá a volta.
        const bench = !house.inside && player.char.sitPose && SEATS.find(b => Math.hypot(player.x - b.x, player.z - b.z) < 1.4
            && (player.x - b.x) * Math.sin(b.rot) + (player.z - b.z) * Math.cos(b.rot) > -0.2);
        if (bench) return { kind: 'house', label: bench.label, icon: 'ph-armchair', visitOk: true, anim: null, at: { x: bench.x, z: bench.z }, run: () => sitOn(pairSeat(bench)) };
        if (house.inside) {
            if (house.decorating) return { label: '', disabled: true };
            const furniture = !seatMove && rest.action();
            if (furniture) return furniture;
            const tool = house.nearTool(player);
            if (tool?.id === 'wardrobe') return { kind: 'house', label: 'Guarda-roupa', icon: 'ph-t-shirt', run: () => { if (save.look) openWardrobe(); } };
            if (tool?.id === 'oven') return kitchen.action(tool);
            if (tool) return { kind: 'house', label: 'Geladeira', icon: 'ph-fork-knife', visitOk: !!liveFarm?.joined, at: { ...house.itemSpot('fridge'), y: 2 }, run: () => fridge.show() };
            if (house.nearDoorInside(player)) return { kind: 'house', label: 'Sair de casa', icon: 'ph-door-open', visitOk: true, run: () => house.walkOut(player) };
        } else {
            const door = house.nearDoorOutside(player);
            if (door && entering) return { kind: 'house', label: 'Abrindo a casa…', icon: 'ph-hourglass-medium', disabled: true, visitOk: true };
            if (door) return { kind: 'house', label: visiting ? 'Entrar na casa' : 'Entrar em casa', icon: 'ph-door-open', visitOk: true, run: () => enterHouse(door) };
            const mb = mailbox.actionAt(player);
            if (mb) return mb;
            const animal = animals.actionAt(player);
            if (animal) return shareMenu(animal);
            const tb = toolBench.actionAt(player);
            if (tb) return shareMenu(tb);
            const mach = workshop.actionAt(player);
            if (mach) return shareMenu(mach);
            const est = estate.actionAt(player);
            if (est) return shareMenu(est);
            const eq = equipment.actionAt(player);
            if (eq) return eq.kind === 'shop' ? shareMenu(eq) : eq;
        }
        if (near(SPOTS.shop)) return shareMenu({ kind: 'shop', label: 'Loja da fazenda', icon: 'ph-storefront', run: () => shop.open() });
        if (near(SPOTS.well)) {
            const resources = ownResources();
            const wMax = waterMax(resources);
            return resources.water < wMax
                ? { kind: 'water', label: `Encher regador (${resources.water}/${wMax})`, visitOk: !!liveFarm?.joined, icon: 'ph-drop-half-bottom', anim: { name: 'PickUp', speed: 0.9, prop: 'can' }, run: () => {
                    resources.water = wMax; if (visiting) mySaver?.touch();
                    burst(SPOTS.well, 'water'); sfx('refill');
                    fx.float(SPOTS.well, `💧 ${wMax}/${wMax}`, 'water', { y: 2 });
                    fx.fly(SPOTS.well, '💧', () => slotFor('water'), { y: 1.2 });
                } }
                : { kind: 'idle', label: 'Regador cheio', icon: 'ph-drop', disabled: true };
        }
        if (near(SPOTS.crate)) {
            return saleList(save.inv).length
                ? shareMenu({ kind: 'shop', label: 'Caixa de venda', icon: 'ph-package', run: () => saleBox.show() })
                : { kind: 'idle', label: 'Caixa de venda', icon: 'ph-package', disabled: true };
        }
        if (fish) return fish;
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
            if (t?.s) {
                // Dois toques para guardar: quem está plantando em volta não tira o aspersor sem querer.
                const sure = sprinklerAsk.key === key && performance.now() - sprinklerAsk.at < 3000;
                return { kind: 'house', visitOk: !sure && !!liveFarm?.joined, farmOp: sure ? commandCells('sprinkler-store', [tile]) : null, label: sure ? `Guardar mesmo? ${RECANTO_SPRINKLER.emoji}` : `Guardar aspersor (${sprinklerLeft(t, recantoOrderDay(clockNow()))} regas hoje)`, icon: 'ph-drop-half-bottom', tile, anim: sure ? { name: 'PickUp', speed: 1.1 } : null, run: () => {
                    if (!sure) { sprinklerAsk = { key, at: performance.now() }; sfx('select'); return; }
                    save.tiles[key] = { c: '', w: 0 };
                    invAdd(save, RECANTO_SPRINKLER.key, 1); save.sel = RECANTO_SPRINKLER.key;
                    equipment.syncSprinklers(); sfx('close'); cropsDirty = true;
                } };
            }
            if (!t?.c && save.sel === RECANTO_SPRINKLER.key && invCount(save, RECANTO_SPRINKLER.key) > 0) {
                return { kind: 'water', farmOp: commandCells('sprinkler-place', [tile]), label: `Colocar aspersor ${RECANTO_SPRINKLER.emoji}`, icon: 'ph-drop-half-bottom', tile, anim: { name: 'PickUp', speed: 1.1 }, run: () => {
                    save.tiles[key] = { c: '', w: 0, s: 1, d: 0, n: 0 };
                    invAdd(save, RECANTO_SPRINKLER.key, -1);
                    equipment.syncSprinklers(); burst(at, 'till'); sfx('plant'); cropsDirty = true;
                } };
            }
            if (!t) {
                const cost = toolNow(save, 'hoe').cost;
                if (energyNow() < cost) return { kind: 'blocked', label: 'Sem energia', icon: 'ph-battery-empty', tile, disabled: true };
                const cells = reach('hoe', x => !x).slice(0, Math.max(1, Math.floor(energyNow() / cost)));
                return { kind: 'till', farmOp: commandCells('till', cells), label: `Arar${times(cells.length)}`, icon: 'ph-shovel', tile, tiles: cells, run: () => {
                    cells.forEach(c => { save.tiles[tileKey(c.i, c.j)] = { c: '', w: 0 }; burst(tilePos(c), 'till'); });
                    const spent = Math.round(cost * cells.length * 10) / 10;
                    spendEnergy(spent); digWorms('till', cells.length, at); sfx('till'); shake = 0.09 + 0.02 * (cells.length - 1); fx.float(at, `−${spent} ⚡`, 'cost', { y: 0.9 }); progressOrder('till', '', cells.length);
                } };
            }
            if (!t.c) {
                const id = seedToPlant();
                if (!id) return { kind: 'blocked', label: 'Sem sementes (loja)', icon: 'ph-storefront', tile, disabled: true };
                const crop = RECANTO_CROPS[id];
                const cells = reach('seeder', x => x && !x.c && !x.s).slice(0, invCount(save, `seed:${id}`));
                return { kind: 'plant', farmOp: commandCells('plant', cells, 'seed:' + id), label: `Plantar ${crop.emoji}${times(cells.length)}`, icon: 'ph-plant', tile, tiles: cells, run: () => {
                    cells.forEach(c => { const x = save.tiles[tileKey(c.i, c.j)]; x.c = id; x.w = 0; burst(tilePos(c), 'plant'); });
                    invAdd(save, `seed:${id}`, -cells.length); sfx('plant'); fx.float(at, cells.length > 1 ? `🌱 ×${cells.length}` : '🌱', 'crop', { y: 0.8 }); cropsDirty = true;
                } };
            }
            if (!t.w) {
                const own = ownResources();
                if (own.water <= 0) return { kind: 'blocked', label: 'Regador vazio (poço)', icon: 'ph-drop-slash', tile, disabled: true };
                const cost = RECANTO_ENERGY_COST.water;
                if (energyNow() < cost) return { kind: 'blocked', label: 'Sem energia', icon: 'ph-battery-empty', tile, disabled: true };
                const cells = reach('can', x => x && x.c && !x.w).slice(0, Math.min(own.water, Math.max(1, Math.floor(energyNow() / cost))));
                return { kind: 'water', farmOp: commandCells('water', cells), label: `Regar${times(cells.length)} (${own.water})`, icon: 'ph-drop', tile, tiles: cells, run: () => {
                    const now = Date.now();
                    cells.forEach(c => { save.tiles[tileKey(c.i, c.j)].w = now; burst(tilePos(c), 'water'); });
                    save.water -= cells.length; spendEnergy(cost * cells.length); sfx('water'); fx.float(at, `💧 ${save.water}`, 'water', { y: 1 }); progressOrder('water', '', cells.length); cropsDirty = true;
                } };
            }
            const p = tileProgress(t);
            const crop = RECANTO_CROPS[t.c];
            // O fertilizante escolhido na barra; sem escolha, o comum primeiro.
            const doses = [RECANTO_ADUBO, RECANTO_LUCKY].filter(it => invCount(save, it.key) > 0);
            const dose = doses.find(it => it.key === save.sel) || doses[0];
            if (p < 1 && !t.f && dose) {
                const lucky = dose === RECANTO_LUCKY;
                return { kind: 'plant', farmOp: commandCells('fertilize', [tile], dose.key), label: `${lucky ? 'Adubo da sorte' : 'Adubar'} ${dose.emoji} (${invCount(save, dose.key)})`, icon: 'ph-flask', tile, run: () => {
                    t.f = lucky ? 2 : 1; invAdd(save, dose.key, -1); burst(at, 'plant'); sfx('plant'); fx.float(at, `${dose.emoji} ${lucky ? 'chance de vir em dobro' : '2× mais rápido'}`, 'crop', { y: 1 }); cropsDirty = true;
                } };
            }
            if (p < 1) {
                const left = crop.growMs * (1 - p) / growSpeed(t);
                return { kind: 'wait', label: `${crop.emoji} ${Math.floor(p * 100)}% · ${hours(left)}`, icon: 'ph-hourglass-medium', tile, disabled: true };
            }
            const ripe = reach('sickle', x => x && x.c && x.w && tileProgress(x) >= 1);
            return { kind: 'harvest', farmOp: commandCells('harvest', ripe), label: `Colher ${crop.emoji}${times(ripe.length)}`, icon: 'ph-basket', tile, tiles: ripe, run: () => {
                if (!t.c) return;
                let total = 0, doubles = 0;
                ripe.forEach((c, k) => {
                    const x = save.tiles[tileKey(c.i, c.j)];
                    if (!x?.c) return;
                    const cr = RECANTO_CROPS[x.c], pos = tilePos(c);
                    const n = Math.random() < doubleChance(save, x) ? 2 : 1;
                    total += n; doubles += n - 1;
                    invAdd(save, `crop:${x.c}`, n); save.stats.harvested += n;
                    if (!visiting) secret.harvested(save.stats.harvested);
                    x.c = ''; x.w = 0; delete x.f; delete x.h;
                    burst(pos, 'harvest');
                    if (k < 4) fx.fly(pos, cr.emoji, () => slotFor(`crop:${cr.id}`), { delay: k * 0.06 });
                    progressOrder('harvest', cr.id, n);
                });
                cropsDirty = true; sfx('harvest'); player.char.setMood('happy'); digWorms('harvest', ripe.length, at);
                fx.float(at, `+${total} ${crop.emoji}`, 'crop', { y: 1.2 });
                if (doubles) fx.float(at, `✨ ${doubles > 1 ? `${doubles} em dobro` : 'em dobro'}!`, 'coin', { y: 1.7, delay: 0.25 });
            } };
        }

        // Fora do campo, com comida escolhida: comer (ovo e leite também dão energia).
        const food = invCount(save, save.sel) > 0 ? foodInfo(save.sel) : null;
        if (food?.energy > 0) {
            if (energyNow() >= energyMax(ownResources()) - 0.5) return { kind: 'idle', label: 'Energia cheia', icon: 'ph-lightning', disabled: true };
            return { kind: 'eat', farmOp: { kind: 'eat', item: save.sel }, label: `Comer ${food.emoji} (+${food.energy})`, icon: 'ph-fork-knife', run: () => eatFood(save.sel) };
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
        hintVec.set(at.x, action.tile ? 0.9 : at.y ?? 1.9, at.z).project(camera);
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
        if (action.kind === 'trip') $('tripWith').textContent = `Ir com ${mateName()}`;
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
            soilMesh.setMatrixAt(soil, m4.makeTranslation(x, 0, z));
            const p = tileProgress(t);
            soilMesh.setColorAt(soil, soilColor.copy(t.c && t.w && p < 1 ? SOIL_WET : SOIL_DRY));
            soil++;
            if (!t.c) return;
            const stage = t.w ? recantoCropStage(p) : 1;
            const gkey = `${t.c}_${stage}`;
            if (!groups.has(gkey)) groups.set(gkey, []);
            groups.get(gkey).push({ x, z, y: 0.08, scale: t.w ? 1 : 0.7, rotY: (i * 7 + j * 3) % 6 });
            if (p >= 1) { readyStars.setMatrixAt(stars++, m4.makeTranslation(x, 1.25, z)); }
            if (t.h) careHearts.setMatrixAt(hearts++, m4.makeTranslation(x + 0.3, 0.2, z + 0.32));
        });
        soilMesh.count = soil;
        soilMesh.instanceMatrix.needsUpdate = true;
        soilMesh.boundingSphere = null;
        if (soilMesh.instanceColor) soilMesh.instanceColor.needsUpdate = true;
        readyStars.count = stars;
        readyStars.instanceMatrix.needsUpdate = true;
        readyStars.boundingSphere = null;
        careHearts.count = hearts;
        careHearts.instanceMatrix.needsUpdate = true;
        careHearts.boundingSphere = null;
        cropRender.byKey.forEach((inst, k) => inst.setItems(groups.get(k) || []));
    };

    // ---------- Dia e noite ----------
    // "Avançar 1 semana" (teste) só vale nesta sessão: estação e loja semanal andam juntas.
    const clockNow = () => Date.now() + (save.shift || 0) + testWeekShift;
    const skyColor = new THREE.Color();
    let lastSeason = -1, debugSeason = null;
    const updateDayNight = () => {
        const f = secretScene.dayAt(recantoDayFraction(clockNow())); // nos momentos da história é ela quem diz a hora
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
        const season = debugSeason ?? recantoSeasonIndex(clockNow());
        if (season !== lastSeason) { lastSeason = season; setGroundSeason(season); setSeason(season); }
        setWorldLights(night);
        return night;
    };

    let lastClock = '';
    const updateClock = night => {
        const label = `${night ? '🌙' : '☀️'} ${recantoClockLabel(clockNow())} · ${recantoSeasonName(clockNow())}`;
        if (label !== lastClock) { lastClock = label; $('clock').textContent = label; }
    };

    // ---------- Movimento ----------
    const blockers = () => colliders.concat(estate.colliders, animals.colliders, toolBench.colliders, workshop.colliders, equipment.colliders, mailbox.colliders, vila.farmColliders, farmDecor.colliders);
    const collide = (body = player) => {
        if (inVila) { vila.collide(body, PLAYER_RADIUS); return; }
        body.x = Math.max(-HALF_WORLD, Math.min(HALF_WORLD, body.x));
        body.z = Math.max(-HALF_WORLD, Math.min(HALF_WORLD, body.z));
        blockers().forEach(c => {
            if (c.lake && deck(body)) return;
            if (c.type === 'circle') {
                const dx = body.x - c.x, dz = body.z - c.z, d = Math.hypot(dx, dz), min = c.r + PLAYER_RADIUS;
                if (d < min && d > 0.0001) { body.x = c.x + dx / d * min; body.z = c.z + dz / d * min; }
            } else {
                const minX = c.minX - PLAYER_RADIUS, maxX = c.maxX + PLAYER_RADIUS, minZ = c.minZ - PLAYER_RADIUS, maxZ = c.maxZ + PLAYER_RADIUS;
                if (body.x > minX && body.x < maxX && body.z > minZ && body.z < maxZ) {
                    const pushes = [[body.x - minX, 'x', minX], [maxX - body.x, 'x', maxX], [body.z - minZ, 'z', minZ], [maxZ - body.z, 'z', maxZ]];
                    pushes.sort((a, b) => a[0] - b[0]);
                    body[pushes[0][1]] = pushes[0][2];
                }
            }
        });
        house.collide(body);
    };
    const stepOnGround = (body, dx, dz) => {
        if (deck(body)) {
            const offset = inVila ? VILA_ORIGIN.z : 0;
            const step = pierStep(inVila ? VILLAGE_PIER : FARM_PIER, body.x, body.z - offset, dx, dz);
            body.x = step.x;
            body.z = step.z + offset;
        } else {
            body.x += dx;
            body.z += dz;
        }
        collide(body);
    };

    // ---------- Câmera que não atravessa construções (Bloco E1) ----------
    // Com a câmera livre ela pode ir para trás de uma casa. Se algo grande (parede, telhado, celeiro) fica
    // entre ela e o personagem, ela chega mais perto na hora e volta devagar. Grama, árvores (instanciadas),
    // postes e coisas baixas não contam.
    const camRay = new THREE.Raycaster();
    const camDir = new THREE.Vector3(), camFrom = new THREE.Vector3(), occBox = new THREE.Box3();
    let occluders = [], solids = [], occludersAge = Infinity, camReach = Infinity; // solids: também os telhados e enfeites em que a câmera não para
    const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const refreshOccluders = () => {
        occluders = []; solids = [];
        scene.traverse(o => {
            if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.character || o.userData.crop || o.userData.glass || o.isSprite) return;
            occBox.setFromObject(o);
            const tall = occBox.max.y - occBox.min.y >= 1.1 && occBox.max.y >= 1.5;
            const wide = Math.max(occBox.max.x - occBox.min.x, occBox.max.z - occBox.min.z) >= 0.8;
            if (tall && wide) (o.userData.seeThrough ? solids : occluders).push(o);
        });
    };
    // Dá para ver a pessoa desse lugar? (a pesca escolhe o lado da câmera)
    const seenFrom = eye => {
        if (occludersAge === Infinity) { occludersAge = 0; refreshOccluders(); }
        camFrom.set(player.x, 1.1, player.z); camDir.set(eye.x, eye.y, eye.z).sub(camFrom);
        camRay.far = camDir.length() + 0.4; camRay.set(camFrom, camDir.normalize());
        return !camRay.intersectObjects([...occluders, ...solids], false).some(h => shown(h.object));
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

    // ---------- Câmera das cores da casa e das conversas ----------
    // Enquanto a pessoa escolhe uma cor, a câmera enquadra o que está sendo pintado na parte livre da tela (a janela fica de
    // lado); na conversa com um morador, chega perto dos dois (a caixa fica embaixo). Ao fechar, tudo volta ao que era.
    const mix = (a, b, t) => a + (b - a) * t;
    const stageCam = { on: 0, far: 1, look: null, held: null, side: 0, low: 0 };
    const houseStage = dt => {
        const s = house.stage || vila.stage || kitchen.stage, k = 1 - Math.exp(-dt * 7);
        if (s && !stageCam.held) stageCam.held = { yaw: cam.tYaw, pitch: cam.tPitch };
        if (s) {
            const box = root.querySelector(s.el || '[data-recanto="housePanel"] .balcao')?.getBoundingClientRect(), all = root.getBoundingClientRect(), upright = all.height > all.width, tall = (s.el && !s.beside) || upright; // beside: a janela fica do lado, e embaixo só no celular em pé
            const side = !box || tall ? 0 : Math.min(0.7, (all.right - box.left) / all.width), low = !box || !tall ? 0 : Math.min(0.7, (all.bottom - box.top) / all.height);
            const near = Math.hypot(camBase.y, camBase.z), high = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * near;
            stageCam.look = s.look ?? null;
            stageCam.far = mix(stageCam.far, s.dist ? s.dist * (upright ? 1.3 : 1) / near : Math.max(0.42, s.w / (high * camera.aspect * (1 - side)), s.d / (high * (1 - low))), k);
            stageCam.side = side; stageCam.low = low;
            if (s.yaw !== undefined) { cam.tYaw = s.yaw + Math.round((cam.yaw - s.yaw) / (Math.PI * 2)) * Math.PI * 2; cam.tPitch = (s.pitch ?? 0.42) - Math.atan2(camBase.y, camBase.z); }
            else if (stageCam.held) { cam.tYaw = stageCam.held.yaw; cam.tPitch = 0; }
        } else if (stageCam.held) { cam.tYaw = stageCam.held.yaw; cam.tPitch = stageCam.held.pitch; stageCam.held = null; }
        const was = stageCam.on;
        stageCam.on = mix(stageCam.on, s ? 1 : 0, k);
        if (!s && stageCam.on < 0.004) stageCam.on = 0;
        if (stageCam.on) camera.setViewOffset(camera.aspect, 1, camera.aspect * stageCam.side / 2 * stageCam.on, stageCam.low / 2 * stageCam.on, camera.aspect, 1);
        else if (was) { camera.clearViewOffset(); stageCam.far = cam.zoom; stageCam.look = null; }
        return s;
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
        slideTo(b.x + fx * pose.back, b.z + fz * pose.back, b.seatY - pose.height, b.seatY > 1 ? 0.8 : 0.55);
        player.char.sit(true);
        if (b.bed) player.char.lie?.(true);
        sfx('select');
    };
    const standUp = () => {
        if (!seat) return;
        const b = seat;
        seat = null;
        player.char?.lie?.(false);
        const t = player.char?.sit?.(false) || 0;
        moveLock = Math.min(0.9, t * 0.75);
        // Sai pela frente, já fora do banco. Nos móveis da casa, volta para onde estava (na frente pode ter uma mesa).
        const out = b.back || { x: b.x + Math.sin(b.rot) * b.exit, z: b.z + Math.cos(b.rot) * b.exit };
        slideTo(out.x, out.z, 0, Math.max(0.3, moveLock));
    };
    // Mudou de lugar de uma vez (foi para a vila): levanta sem animação.
    const dropSeat = () => {
        if (!seat) return;
        seat = seatMove = null; seatLift = 0;
        player.char?.lie?.(false); player.char?.sit?.(false);
        rest.end();
    };
    // A energia de quem joga, com o que os móveis e os gestos marcam nela. null na visita sem o dono, que não mostra energia.
    const ownEnergy = () => {
        if (visiting && !liveFarm?.joined) return null;
        const own = ownResources();
        const mark = stats => { Object.assign(own.stats, stats); if (visiting) mySaver?.touch(); else persist(); };
        return { now: energyNow(own), max: energyMax(own), slept: own.stats.slept, stats: own.stats, add: gainEnergy, mark, keep: () => mark({ slept: Date.now() }) };
    };
    // Móveis da casa: sentar, deitar e dormir (house-rest.js).
    const mateAtHome = () => {
        const state = getLive()?.state, p = state?.position, place = getLivePlace();
        return house.inside && state?.online && state.profile?.place === place && p?.place === place && p.area === getLiveArea() ? { ...p, active: state.active } : null;
    };
    const rest = createHouseRest({
        root, house, player, cam, fx, toast, sfx, speed, sitOn, standUp, mate: mateAtHome,
        getSeat: () => seat, side: () => pairSide(), mateName: () => partner?.name || 'Seu amor',
        energy: ownEnergy
    });
    // Gestos do casal: abraço, beijo, dança e mãos dadas (couple.js).
    const couple = createCouple({
        player, cam, fx, toast, sfx, deck, step: stepOnGround, energy: ownEnergy, walkSpeed: WALK_SPEED, leaveFace: () => leaveFaceView(),
        basePitch: () => Math.atan2(camBase.y, camBase.z), minPitch: () => lowestPitch(), side: () => pairSide(), gestures: () => gestures,
        partner: () => liveView?.samplePartner() ?? getLive()?.state.position
    });
    // Cozinhar, e comer junto com o par (kitchen.js). Na visita, só com a fazenda de quem joga já lida.
    const cookReady = () => !visiting || (!!liveFarm?.joined && !!mySaver);
    const kitchen = createKitchen({
        scene, root, house, player, fx, sfx, toast, burst, visiting, farm: ownFarm, keep: keepOwn, ready: cookReady, season: () => recantoSeasonIndex(clockNow()),
        lead: (place, info) => guide.to(place, info),
        coins(got) { lastHotbar = ''; guide.look(); if (!got || visiting) return; updateCoins(); fx.bump($('coins')); },
        energy: () => ({ now: energyNow(), max: energyMax(ownResources()) }), gain(n) { gainEnergy(n, ownFarm()); keepOwn(); }, eat: eatOne,
        has: (key, own) => invCount(own ? ownFarm() : save, key) > 0,
        take(key, own) {
            const from = own ? ownFarm() : save;
            if (invCount(from, key) < 1) return false;
            invAdd(from, key, -1); lastHotbar = ''; keepOwn();
            if (!visiting) progressOrder('eat');
            return true;
        },
        play(name) { if (seat) { player.char.bite(); showAction(ACTION_ANIM[name]); } else playAction(ACTION_ANIM[name]); },
        show: anim => showAction(anim), slide: (x, z) => slideTo(x, z, 0, 0.4), seat: () => seat, use: spot => rest.use(spot), dropSeat: () => dropSeat(), side: () => pairSide(),
        mate: mateAtHome, mateName, spot: () => livePosition
    });
    let carryKey = '';
    const updateCarry = () => {
        const sel = !visiting && !fishing.busy && !rest.pose && save.sel && (save.sel.startsWith('crop:') || save.sel.startsWith('prod:') || dishOf(save.sel)) && invCount(save, save.sel) > 0 ? save.sel : '';
        const plate = kitchen.plate || dishOf(sel)?.id || '', next = plate ? `prato:${plate}` : kitchen.stage ? '' : sel;
        if (next === carryKey || !player.char?.carry) return;
        carryKey = next;
        kitchen.hold(plate || null);
        if (!next || plate) { player.char.carry(plate ? { empty: true } : null); return; }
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
        if (!player.char || menuOpen() || tour || fishing.busy) return;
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

    // ---------- Companhia e aspersores ----------
    // Companhia: o bônus cresce enquanto a pessoa está perto de uma plantação e vale só para ela. A cada poucos segundos
    // a hora da rega é adiantada um pouco; isso vai para a conta junto com a próxima ação, sem gravação própria.
    let company = 0, companyWait = 0, companyText = '', sprinkleWait = 0;
    const fieldNearby = () => (inVila || house.inside ? null : fieldRects
        .map(r => ({ r, d: Math.hypot(Math.max(FIELD.x0 + r.i0 - 0.5 - player.x, 0, player.x - FIELD.x0 - r.i1 - 0.5), Math.max(FIELD.z0 + r.j0 - 0.5 - player.z, 0, player.z - FIELD.z0 - r.j1 - 0.5)) }))
        .filter(f => f.d < COMPANY_RANGE).sort((a, b) => a.d - b.d)[0]?.r || null);
    const tendFields = dt => {
        if (visiting) return;
        if ((sprinkleWait += dt) > 0.6) {
            sprinkleWait = 0;
            const n = equipment.sprinkle();
            if (n) { progressOrder('water', '', n); cropsDirty = true; persist(); }
        }
        const cap = perkValue(save, 'company'), field = cap ? fieldNearby() : null;
        company = companyStep(company, cap, !!field, dt * speed());
        companyWait += dt;
        if (companyWait >= 5) {
            if (field && company > 0) {
                const shift = companyShift(companyWait * 1000, company, save);
                Object.entries(save.tiles).forEach(([key, t]) => { if (t.c && t.w && cellInRects([field], ...key.split(',').map(Number))) t.w -= shift; });
            }
            companyWait = 0;
        }
        const text = cap && company >= 0.1 ? `Companhia +${company.toFixed(1).replace('.', ',')}%` : '';
        if (text === companyText) return;
        companyText = text;
        $('company').innerHTML = `<i class="ph-fill ph-hand-heart"></i> ${text}`;
        $('company').classList.toggle('is-hidden', !text);
    };

    // Pulo "de desenho animado": estica ao subir e achata ao pousar (o pacote não tem animação de pulo).
    let squash = 0, wasAirborne = false, stepDist = 0;
    const focus = new THREE.Vector3(player.x, 0, player.z);
    const camOffset = new THREE.Vector3();
    const camBase = CAMERA_OFFSET.clone();
    let lastNight = false;
    const lookTarget = new THREE.Vector3();
    const lowestPitch = stage => house.inside && !stage?.out ? 0.8 : 0.1; // dentro de casa a câmera não desce até as paredes
    const update = (dt, time) => {
        farmDecor.update();
        let ix = input.x, iz = input.z;
        input.keys.forEach(code => { ix += KEY_DIRS[code][0]; iz += KEY_DIRS[code][1]; });
        const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
        let mx = ix * cy + iz * sy, mz = -ix * sy + iz * cy;
        let len = Math.hypot(mx, mz);
        if (tour) { mx = mz = 0; len = 0; }
        // Pescando: com a linha em jogo, o direcional só mira; parado de vara na mão, andar guarda a vara.
        if (fishing.grab) { fishing.steer = ix; mx = mz = 0; len = 0; } else if (len > 0.3) fishing.walkAway();
        const pair = couple.move(dt, len > 0.15, !!(seat || tour || traveling || photoMode)), placedByPair = !!pair && !pair.leads;
        if (placedByPair) { mx = mz = 0; len = 0; }
        if (seat) {
            // Sentado: mexer o joystick/teclado levanta.
            if (len > 0.15 && !menuOpen()) standUp();
            mx = mz = 0; len = 0;
        }
        if (moveLock > 0) { moveLock -= dt; mx = mz = 0; len = 0; }
        seatStep(dt);
        rest.update(dt);
        kitchen.update(dt);
        if (traveling && !leaving && !traveling.step(dt) && !leaving) traveling = null;
        if (visiting && (helpTimer += dt) > 10) { helpTimer = 0; flushHelp(); }
        const moving = (placedByPair ? pair.walk : len > 0.15) && !!player.char && !menuOpen() && !traveling;
        // Só a direção do joystick importa (um toquinho na borda anda devagar); a velocidade vem do modo.
        const gait = running() && !pair ? 'run' : 'walk';
        const k = len >= 0.35 ? 1 : 0.6;
        const speedNow = placedByPair ? pair.speed
            : (gait === 'run' ? RUN_SPEED : WALK_SPEED) * k * (pair || visiting ? 1 : walkBoost(save));
        if (moving && !placedByPair) {
            if (cam.face) leaveFaceView();
            mx /= len; mz /= len;
            const dx = mx * speedNow * dt, dz = mz * speedNow * dt;
            stepOnGround(player, dx, dz);
            player.dir.set(mx, 0, mz);
            if (player.y === 0) { stepDist += speedNow * dt; if (stepDist > STEP_EVERY[gait]) { stepDist = 0; sfx('step', { ground: groundSound(), run: gait === 'run' }); } }
        }
        updateCarry();
        if (player.char) {
            const g = player.char.group;
            g.visible = !secretHides;
            if (player.y > 0 || player.vy > 0) {
                player.vy -= JUMP_GRAVITY * dt;
                player.y = Math.max(0, player.y + player.vy * dt);
                if (player.y === 0) player.vy = 0;
            }
            const airborne = player.y > 0;
            if (wasAirborne && !airborne) { squash = 1; sfx('land', { ground: groundSound() }); } // pousou
            wasAirborne = airborne;
            squash = Math.max(0, squash - dt * 7);
            // Com as animações de pulo (UAL) o "estica e achata" fica bem mais leve.
            const soft = player.char.has?.('JumpAir') ? 0.4 : 1;
            const stretch = airborne ? 1 + Math.max(0, player.vy) * 0.025 * soft : 1 - Math.sin(squash * Math.PI) * 0.14 * soft;
            const base = g.userData.baseScale || (g.userData.baseScale = g.scale.x);
            g.scale.set(base / Math.sqrt(stretch), base * stretch, base / Math.sqrt(stretch));
            g.position.set(player.x, player.y + seatLift + deck() + (pair?.lift || 0), player.z);
            const targetRot = Math.atan2(player.dir.x, player.dir.z);
            let diff = targetRot - g.rotation.y;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            g.rotation.y += diff * Math.min(1, dt * 14);
            if (pair?.yaw !== undefined) g.rotation.y = Math.atan2(Math.sin(pair.yaw), Math.cos(pair.yaw));
            if (secretStand) { g.position.set(secretStand.x, secretStand.y, secretStand.z); g.rotation.y = secretStand.yaw; } // dentro da árvore
            player.char.update(dt, moving, k, { gait, speed: speedNow, airborne, paired: !!pair });
            couple.pose(dt, moving, speedNow);
            kitchen.frame(dt);
            const beside = LIVE_EMOTES_ENABLED && seat?.id === 'lake-bench' ? getLive()?.state.position : null;
            if (beside?.bench && beside.place === getLivePlace()) poseCouple(player.char, BENCH_HANDS, livePosition, beside, false);
            const live = getLive();
            if (live) {
                const place = getLivePlace(), area = getLiveArea();
                const motion = seat || player.char.sitting ? 'sit' : airborne ? 'jump' : moving ? gait : 'idle';
                const view = player.char.group;
                const quantize = value => Math.round(value * 100) / 100;
                livePosition = { place, area, motion, x: quantize(player.x), y: quantize(view.position.y), z: quantize(player.z),
                    yaw: quantize(view.rotation.y), fishing: fishing.livePose(), bench: seat?.id === 'lake-bench', rest: rest.pose };
                live.publish(visiting ? (visit.visitorLook || fallbackLiveLook) : (save.look || fallbackLiveLook), livePosition);
                if (!live.simulated && !visiting && !inVila && live.state.active && live.state.profile?.place === place && time - lastAnimalsAt >= 0.5) {
                    lastAnimalsAt = time;
                    const samples = animals.positions().map(([n, x, z, yaw, pose]) => [n, quantize(x), quantize(z), quantize(yaw), pose]);
                    live.farm({ t: 'animals', place, animals: samples });
                }
                if (lastLivePlace !== place) { lastLivePlace = place; liveView?.render(); }
            }
            if (photoMode && photoMode.pose !== 'sit') {
                photoMode.poseTimer -= dt;
                if (photoMode.poseTimer <= 0) {
                    player.char.setMood?.(photoMode.pose === 'wave' ? 'wave' : 'happy');
                    photoMode.poseTimer = photoMode.pose === 'wave' ? 1.7 : 1.25;
                }
            }
        }
        blob.position.set(player.x, 0.02 + (photoMode ? PHOTO_STAGE.y : deck()), player.z);
        blob.scale.setScalar(1 - Math.min(0.5, player.y * 0.6));

        const stage = houseStage(dt), ft = stage || tour?.focus || (photoMode ? { x: photoMode.centerX, z: player.z } : couple.center || fishing.center || player);
        focus.lerp(lookTarget.set(ft.x, 0, ft.z), 1 - Math.exp(-dt * (tour ? 2.6 : 6)));
        if (tour) placeTourPin();
        // Dentro de casa a câmera sobe (vista de cima); a troca é suave.
        camBase.lerp(house.inside && !stage?.out ? HOUSE_CAMERA : CAMERA_OFFSET, 1 - Math.exp(-dt * 5));
        // Câmera livre: altura (pitch) e distância em volta do personagem, indo até os alvos com suavidade.
        const basePitch = Math.atan2(camBase.y, camBase.z), baseDist = Math.hypot(camBase.y, camBase.z);
        const minPitch = lowestPitch(stage), maxPitch = 1.38;
        cam.tPitch = Math.max(minPitch - basePitch, Math.min(maxPitch - basePitch, cam.tPitch));
        const ease = 1 - Math.exp(-dt * 10);
        if (photoMode) photoLens(ease, basePitch, baseDist);
        cam.yaw += (cam.tYaw - cam.yaw) * ease;
        cam.pitch += (cam.tPitch - cam.pitch) * ease;
        cam.zoom += (cam.tZoom - cam.zoom) * ease;
        const pitch = Math.max(minPitch, Math.min(maxPitch, basePitch + cam.pitch)), dist = baseDist * mix(cam.zoom, stageCam.far, stageCam.on);
        camOffset.set(Math.sin(cam.yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(cam.yaw) * Math.cos(pitch) * dist);
        // De perto, a câmera olha para o peito/rosto em vez do pé.
        let lookY = photoMode ? photoMode.look : cam.face ? 1.42 : 0.6 + 0.55 * (1 - smooth((cam.zoom - 0.25) / 0.55)) + (seat ? (seat.bed ? seat.seatY - 0.7 : -0.25) : 0);
        if (stageCam.look) lookY = mix(lookY, stageCam.look, stageCam.on);
        house.update(cam.yaw, player, lastNight, !!seat);
        camera.position.copy(focus).add(camOffset);
        camera.position.y += photoMode ? lookY : lookY - 0.6;
        if (stage && !stage.clear) camReach = Infinity; else if (!photoMode) keepCameraClear(dt, lookY);
        camera.lookAt(focus.x, lookY, focus.z);
        if (shake > 0) {
            camera.position.x += (Math.random() - 0.5) * shake;
            camera.position.y += (Math.random() - 0.5) * shake;
            shake = Math.max(0, shake - dt * 0.55);
        }
        secretScene.film(camera, dt);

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
        guide.update(dt);
        fx.update(dt);
        const night = updateDayNight();
        lastNight = night;
        updateClock(night);
        scenery.update(time, night);
        secretScene.update(dt, time, { night, near: !inVila && Math.hypot(player.x - DOOR_AT.x, player.z - DOOR_AT.z) < 26 });
        secret.update(dt);
        surprise.update(dt, time);
        estate.update(dt, wind > 0);
        vila.update(dt, { night, time, active: inVila, player, hour: Number(recantoClockLabel(clockNow()).slice(0, 2)) });
        animals.update(dt, time);
        fishing.update(dt, time);
        equipment.update(dt, time);
        tendFields(dt);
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
    const partnerInOwnFarm = () => !!(partner?.uid && liveSession?.state.online
        && liveSession.state.profile?.place === `f:${partner.uid}`);
    const applyPartnerFarmResult = result => {
        partnerFarmStatus = result.status;
        partnerFarm = result.status === 'ready' ? result.state : null;
        portalFx.setActive(!visiting && result.status === 'ready');
        lastActionKey = '';
    };
    const observePartnerFarm = () => {
        stopPartnerFarm?.();
        partnerFarmStatus = 'loading';
        partnerFarm = null;
        portalFx.setActive(false);
        stopPartnerFarm = watchPartnerFarm(partner?.uid, result => {
            if (root.isConnected) applyPartnerFarmResult(result);
        });
    };
    const partnerFarmMessage = result => result.status === 'missing'
        ? partnerInOwnFarm()
            ? `${partnerName} já está no Recanto, mas a fazenda ainda não foi salva na conta.`
            : `${partnerName} ainda não abriu o Recanto.`
        : result.reason === 'permission-denied'
            ? `Não foi possível ler o Recanto de ${partnerName}. Confira se os logins estão no mesmo Elo.`
            : `Não foi possível carregar o Recanto de ${partnerName}. Tente novamente.`;
    const visitPartnerFarm = async () => {
        if (!partner?.uid || partnerFarmChecking) return;
        if (partnerFarmStatus === 'ready' && partnerFarm) {
            travel({ ownerName: partnerName, state: partnerFarm, refresh: partner.uid });
            return;
        }
        partnerFarmChecking = true;
        lastActionKey = '';
        const result = await loadPartnerFarm(partner.uid);
        partnerFarmChecking = false;
        if (!root.isConnected) return;
        if (result.status === 'ready') {
            applyPartnerFarmResult(result);
            travel({ ownerName: partnerName, state: result.state, refresh: partner.uid });
            return;
        }
        // Um snapshot recebido enquanto a leitura terminava é mais recente que o resultado pontual.
        if (partnerFarmStatus === 'ready' && partnerFarm) {
            travel({ ownerName: partnerName, state: partnerFarm, refresh: partner.uid });
            return;
        }
        applyPartnerFarmResult(result);
        observePartnerFarm();
        toast(partnerFarmMessage(result));
    };
    if (!visiting && partner?.uid) observePartnerFarm();
    const portalAction = () => {
        if (visiting) return { kind: 'portal', label: 'Voltar para casa 💗', icon: 'ph-house-line', visitOk: true, run: () => travel({ home: true }) };
        if (!partner?.uid) return { kind: 'idle', icon: 'ph-heart-break', disabled: true, label: 'Entre num Elo para visitar' };
        if (partnerFarmStatus === 'loading' || partnerFarmChecking) return { kind: 'idle', icon: 'ph-hourglass', disabled: true, label: 'Carregando Recanto…' };
        if (partnerFarmStatus === 'ready' && partnerFarm) return { kind: 'portal', label: `Visitar ${partnerName} 💗`, icon: 'ph-heart', run: visitPartnerFarm };
        if (partnerFarmStatus === 'missing' && partnerInOwnFarm()) return { kind: 'portal', label: 'Par no Recanto · verificar fazenda', icon: 'ph-arrow-clockwise', run: visitPartnerFarm };
        if (partnerFarmStatus === 'missing') return { kind: 'portal', label: `${partnerName} ainda não abriu · verificar`, icon: 'ph-arrow-clockwise', run: visitPartnerFarm };
        return { kind: 'portal', label: 'Falha ao carregar · tentar de novo', icon: 'ph-arrow-clockwise', run: visitPartnerFarm };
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
                // Presentes recusados voltam para quem deu.
                const refused = refusedGifts(batch.gift, res?.gifted);
                if (refused.length) { refundGifts(refused); if (root.isConnected) toast('Alguns presentes voltaram para você'); }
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
    // Fim da visita: manda o que falta, devolve os presentes que não foram e avisa o dono. Devolve como ficou o save da própria pessoa.
    const endVisit = async () => {
        if (!visiting || visitEnded) return;
        visitEnded = true;
        await flushHelp();
        await flushHelp(); // o que voltou para a fila numa falha tenta mais uma vez
        if (helpQueue.gift.length) { refundGifts(helpQueue.gift); helpQueue.gift = []; }
        const saved = await mySaver?.flush();
        mySaver?.stop();
        const text = visitDoneText(done);
        if (text && !visit.test && partner?.uid) {
            const myName = String(window.coupleData?.users?.[uid]?.name || '').trim().split(' ')[0] || 'Seu amor';
            createPartnerNotification({ title: '🌱 Visita no Recanto', body: `${myName} visitou sua fazenda 💗 ${text}`, type: 'recanto_visit' });
        }
        return saved;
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
        if (liveFarm?.joined) {
            if (a.disabled) return a;
            if (a.farmOp) return liveFarm.waiting ? { ...a, label: 'Esperando a fazenda…', disabled: true } : a;
        }
        const help = liveFarm?.joined || liveFarm?.waiting ? null : visitHelp();
        if (help) return help;
        if (!a.label) return a;
        if (a.kind === 'wait') return a; // quanto falta para a planta ficar pronta (só informação)
        if (a.disabled || a.kind === 'idle') return { kind: 'idle', label: '', disabled: true };
        return { kind: 'blocked', label: 'Só o dono pode 💗', icon: 'ph-lock', disabled: true, tile: a.tile };
    };

    // Dono da fazenda (só na visita): fica na porta de casa e acena quando a visita chega perto.
    let ownerNpc = null, ownerSpot = null, ownerCollider = null, ownerWave = 0, hidingOwner = false, previousOwnerVisibility = true;
    if (visiting && save.look) {
        const door = Object.keys(save.plots || {}).map(pid => house.doorOf(pid)).find(Boolean);
        if (door) {
            const side = door.front === 'north' ? -1 : 1;
            ownerSpot = { x: door.x + 1.1 * side, z: door.z + 0.3 * side, rot: door.front === 'north' ? Math.PI : 0 };
            ownerCollider = { type: 'circle', x: ownerSpot.x, z: ownerSpot.z, r: 0.35 };
            colliders.push(ownerCollider);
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
        const joined = getLive()?.state.active && getLive()?.state.profile?.place === getLivePlace();
        if (joined) {
            if (!hidingOwner || ownerNpc.group.visible) previousOwnerVisibility = ownerNpc.group.visible;
            hidingOwner = true;
            ownerNpc.group.visible = false;
            const index = colliders.indexOf(ownerCollider);
            if (index >= 0) colliders.splice(index, 1);
            return;
        }
        if (hidingOwner) {
            hidingOwner = false;
            ownerNpc.group.visible = previousOwnerVisibility;
            colliders.push(ownerCollider);
        }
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
    // together: os dois chegam juntos, um ao lado do outro. back: de qual fazenda a pessoa veio, se não foi da dela.
    const goVila = (on, { together = false, back = null, message = '' } = {}) => {
        if (vilaBusy || (visiting && on) || traveling || on === inVila) return;
        vilaBusy = true;
        vilaBack = on ? back : null;
        gestures?.release();
        if (fishing.busy) fishing.leave();
        const fade = $('fade');
        fade.querySelector('b').textContent = on ? VILA_NAME : 'Sua fazenda';
        fade.classList.add('is-on');
        sfx('open');
        const wait = ms => new Promise(r => setTimeout(r, ms));
        Promise.all([on ? vila.ensure() : null, wait(450)]).then(() => {
            if (!root.isConnected) return;
            if (!on && photoMode) closePhotoMode();
            dropSeat();
            if (house.inside) house.walkOut(player);
            inVila = on;
            liveView?.render();
            vila.setActive(on);
            const spot = on ? VILA_SPAWN : FROM_VILA;
            player.x = spot.x + (on && together ? pairSide() * 0.7 : 0); player.z = spot.z; player.y = 0; player.vy = 0;
            player.dir.set(on ? 0 : -1, 0, on ? -1 : 0);
            focus.set(player.x, 0, player.z);
            if (renderer) applyShadowFlags();
            occludersAge = Infinity;
            guide.look();
            if (message) toast(message);
        }).catch(error => {
            console.warn('Recanto: vila indisponível', error);
            toast('Não deu para abrir a vila agora. Tente de novo.');
        }).finally(() => {
            setTimeout(() => fade.classList.remove('is-on'), 160);
            vilaBusy = false;
        });
    };
    // Quem está na fazenda do par troca de mundo: a vila abre no próprio jogo (a bolsa, as moedas e os corações são de cada um),
    // e a volta é para a fazenda do par.
    const goTrip = (world, together) => {
        const message = world === uid ? `${VILA_NAME}, no seu mundo` : `${VILA_NAME}, no mundo de ${mateName()}`;
        if (!visiting) { goVila(true, { together, message }); return; }
        const back = { refresh: visit.ownerUid || '', ownerName: visit.ownerName, state: JSON.parse(JSON.stringify(save)), test: visit.test };
        travel({ home: true, vila: { together, back }, message });
    };
    const goAlone = () => {
        trip?.refuse();
        if (visiting) goTrip(visit.ownerUid, false); else goVila(true);
    };
    const leaveVila = () => {
        if (vilaBack) travel({ ...vilaBack, gate: true, message: `De volta à fazenda de ${vilaBack.ownerName || 'seu amor'}` });
        else goVila(false);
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
        const together = getLive()?.state.active && getLive()?.state.profile?.place === 'v' && getLive()?.state.position?.area === 'photo';
        const width = together ? Math.max(2, shot.w + 0.85) : shot.w;
        const span = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        cam.tZoom = Math.max(shot.h / p.freeH, width / (camera.aspect * p.freeW)) / span / baseDist;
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
        const live = getLive();
        const slot = live?.state.active && live.state.profile?.place === 'v' ? pairSide() * 0.43 : 0;
        player.x = VILA_ORIGIN.x + spot.x + slot; player.z = VILA_ORIGIN.z + spot.z + PHOTO_STAGE.z; player.y = 0; player.vy = 0; seatMove = null; seatLift = PHOTO_STAGE.y;
        player.dir.set(0, 0, 1); input.x = input.z = 0; input.keys.clear();
        if (player.char.sitting) player.char.sit(false);
        cam.face = null; cam.yaw = cam.tYaw = 0;
        focus.set(VILA_ORIGIN.x + spot.x, 0, player.z); photoMode = { centerX: VILA_ORIGIN.x + spot.x, pose: 'smile', frame: 'full', poseTimer: 1.5, freeW: 1, freeH: 1, look: 0, ready: false };
        syncFaceBtn(); vila.openPhoto(); applyPhotoPose('smile'); applyPhotoFrame('full'); sfx('open');
    };
    const fallbackLiveLook = defaultRecantoLook();
    const getLive = () => liveMock || liveSession;
    const getLivePlace = () => inVila ? 'v' : 'f:' + (visiting ? (visit.ownerUid || 'teste') : (uid || 'sandbox'));
    const getLiveArea = () => photoMode ? 'photo' : (house.plotId || 'outside');
    const pairSide = () => uid && partner?.uid && uid > partner.uid ? 1 : -1;
    const pairSeat = bench => {
        const live = getLive();
        if (!live?.state.active || live.state.profile?.place !== getLivePlace()) return bench;
        const offset = pairSide() * 0.43;
        return { ...bench, x: bench.x + Math.cos(bench.rot) * offset, z: bench.z - Math.sin(bench.rot) * offset };
    };
    const liveGo = async destination => {
        if (!root.isConnected || traveling || !player.char || destination === getLivePlace()) return;
        if (destination === 'v') {
            if (visiting) goTrip(visit.ownerUid, true); else goVila(true, { together: true });
            return;
        }
        if (destination === 'f:' + uid) { travel({ home: true }); return; }
        if (destination !== 'f:' + partner?.uid) return;
        const result = await loadPartnerFarm(partner.uid);
        if (!root.isConnected || traveling) return;
        if (result.status === 'ready') {
            applyPartnerFarmResult(result);
            travel({ refresh: partner.uid, ownerName: partner.name, state: result.state });
        } else if (partnerFarmStatus === 'ready' && partnerFarm) {
            travel({ refresh: partner.uid, ownerName: partner.name, state: partnerFarm });
        } else {
            applyPartnerFarmResult(result);
            observePartnerFarm();
            toast(partnerFarmMessage(result));
        }
    };
    const bindLive = () => {
        gestures?.dispose();
        gestures = null;
        fishGifts?.dispose();
        fishGifts = null;
        trip?.dispose();
        trip = null;
        kitchen.freeMeal();
        let meal = null;
        liveAnimalsStop?.();
        liveAnimalsStop = null;
        animals.applyPositions(null);
        liveView?.dispose();
        liveFarm?.dispose();
        liveFarm = null;
        const live = getLive();
        if (live && !live.simulated) {
            gestures = createPairGestures({
                live, position: () => livePosition, onChange: () => liveView?.render(), notice: toast, busy: menuOpen,
                name: mateName, fits: couple.fits, onEnd: couple.ended
            });
            fishGifts = createFishGifts({ live, position: () => livePosition, receive: fishFromMate });
            trip = createVillageTrip({
                live, place: getLivePlace, name: mateName, notice: toast, onChange: () => liveView?.render(), go: world => goTrip(world, true),
                busy: () => menuOpen() || !!tour || !!traveling || vilaBusy || house.decorating || farmDecor.decorating
            });
            meal = kitchen.bindMeal(live, !visiting, { onChange: () => liveView?.render(), busy: () => menuOpen() || kitchen.dining });
            liveAnimalsStop = live.listen((state, message) => {
                if (visiting && message.t === 'animals' && message.place === getLivePlace()) animals.applyPositions(message.animals);
                else if (!state.active || !state.online || state.profile?.place !== getLivePlace()) animals.applyPositions(null);
            });
        }
        liveView = live ? attachRecantoLive({
            live, scene, host, camera, root, partner, toast, sfx, shadows: applyShadowFlags,
            getPlace: getLivePlace, getArea: getLiveArea, getLocal: () => livePosition, go: liveGo, gestures, trip, meal,
            aside: () => secretHides, // na porta da árvore ninguém fica na frente da câmera
            notify: async () => {
                await createPartnerNotification({
                    title: '🌱 Vamos jogar no Recanto?', body: 'Seu par está no Recanto e chamou você para jogar.', type: 'recanto'
                });
                toast('Convite enviado.');
            }
        }) : null;
        if (live && !live.simulated && (!visiting || (mySaver && myFarm.pick !== 'ask'))) {
            liveFarm = attachLiveFarm({
                live, owner: visiting ? visit.ownerUid : uid, visiting, farm: save, place: getLivePlace, speed, clockNow, progress: progressOrder,
                validateDecor: (plot, item, index) => plot ? house.validateLive(plot, item, index) : farmDecor.validateLive(item, index),
                validatePlan: house.validateLivePlan, toast, persist,
                changed(fields, previousGear) {
                    if (!visiting && fields.includes('gear')) {
                        if (!previousGear?.gh && save.gear?.gh) farmDecor.clearArea(GREENHOUSE_BOX);
                        for (const id of Object.keys(save.gear?.tr || {})) {
                            if (!previousGear?.tr?.[id]) farmDecor.clearArea(treeBox(id));
                        }
                    }
                    if (fields.includes('field') || fields.includes('plots') || fields.includes('builds') || fields.includes('gear')) {
                        fieldRects = unlockedFieldRects(save);
                        estate.rebuild(); house.sync(); equipment.sync(); toolBench.sync();
                    }
                    if (fields.includes('plots') || fields.includes('furn')) house.syncLive();
                    if (fields.includes('garden')) farmDecor.syncLive();
                    if (fields.includes('tiles')) { cropsDirty = true; equipment.syncSprinklers(); }
                    if (fields.includes('animals')) { animals.sync(); animals.render(); }
                    if (fields.includes('machines')) workshop.sync();
                    if (fields.includes('coins') || fields.includes('gear') || fields.includes('perks') || fields.includes('inv')) shop.render();
                    if (!fields.length || fields.includes('coins') || fields.includes('inv')) saleBox.sync();
                    if (fields.includes('inv')) { fridge.render(); kitchen.stove.sync(); }
                    if (fields.includes('coins')) updateCoins();
                    lastHotbar = '';
                    lastActionKey = '';
                    renderHotbar();
                },
                personal: {
                    read: () => ({ energy: energyNow(mine), water: mine.water }),
                    receipt(energy, water, command) {
                        mine.energy = Math.max(0, Math.min(energyMax(mine), energyNow(mine) + energy));
                        mine.energyAt = Date.now();
                        mine.water = Math.max(0, Math.min(waterMax(mine), mine.water + water));
                        if (command.kind === 'till' || command.kind === 'harvest') digWorms(command.kind, command.before.length, { x: player.x, z: player.z });
                        mySaver.touch();
                        lastEnergyPct = -1;
                    }
                }
            });
        }
    };
    const toggleLiveMock = () => {
        if (!recantoTestTools()) return;
        if (liveMock) { liveMock.close(); liveMock = null; }
        else liveMock = simulatedRecantoLive(getLivePlace());
        bindLive();
        renderSettings();
    };
    const choosePhotoPose = id => applyPhotoPose(id);
    const choosePhotoFrame = id => applyPhotoFrame(id);
    const togglePhotoClean = () => vila.togglePhotoClean();
    const travel = target => {
        if (traveling || !player.char) return;
        settingsOpen = false; renderSettings();
        sfx('portal');
        const words = target.vila ? { fromName: 'Você', toName: VILA_NAME, text: `Indo para ${VILA_NAME}…` } : {
            fromName: target.home ? partnerName : 'Você',
            toName: target.home ? 'Sua casa' : (target.ownerName || 'Seu amor'),
            text: target.home ? 'Voltando para casa…' : `${target.gate ? 'Voltando para a fazenda de' : 'Indo até'} ${target.ownerName || 'seu amor'}…`
        };
        const depart = () => {
            const overlay = startTravel(words);
            leaving = true;
            setTimeout(() => switchWorld(target, overlay), 380); // a tela do fio cobre tudo antes da troca
        };
        if (target.vila || inVila) { traveling = { step: () => true }; depart(); return; } // longe do portal, o fio não puxa ninguém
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
            onDone: depart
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
    let audioAsleep = false, debugBenchActive = false;
    const loop = now => {
        raf = requestAnimationFrame(loop);
        const asleep = document.hidden || rotateBlocked;
        if (asleep !== audioAsleep) { audioAsleep = asleep; audio.setPaused(asleep); }
        if (asleep || contextLost || debugBenchActive) { last = now; ultraFrameAt = 0; return; }
        if (!benchmarking && now - last < 1000 / preset.fps - 2) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        if (benchmarking && now - bench.start > 800 && now - last < 200) bench.samples.push(now - last);
        last = now;
        syncFreeLook();
        if (gestures?.current && menuOpen()) gestures.release(); // quem abre uma janela sai do gesto: o par não fica dançando sozinho
        if (wardrobe.isOpen) { ultraFrameAt = 0; wardrobe.render(renderer, dt); return; } // a fazenda para e o palco das skins usa a tela
        // Construção bloqueia as ações do personagem, mas precisa desenhar a grade,
        // a prévia e os objetos enquanto a pessoa coloca, move ou gira as peças. O modo foto também precisa do quadro vivo.
        if (menuOpen() && !farmDecor.active && !photoMode && !benchmarking && !house.stage && !vila.stage && !kitchen.stage && !secret.stage) { ultraFrameAt = 0; return; } // nas cores da casa e nas conversas da vila, a cena continua
        liveFarm?.refresh();
        syncPairEnergy();
        update(dt, now / 1000);
        liveView?.frame(dt, couple.view);
        setWind(now / 1000, wind);
        setFocus(player.x, (player.y || 0) + 0.95, player.z);
        draw();

        if (ultra && post) {
            const previous = ultra.step;
            if (ultraFrameAt && ultra.frame(now - ultraFrameAt) !== previous) applyUltraStep();
            ultraFrameAt = now;
            if (ultra?.stable && quality.trying) {
                quality.trying = null;
                saveQualitySetting(quality);
            }
        }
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

    const showAction = anim => getLive()?.action({ ...anim, place: getLivePlace(), area: getLiveArea() }); // o que o par vê
    const playAction = anim => {
        if (player.char?.act) player.char.act(anim.name, anim);
        else player.char?.swing();
        showAction(anim);
    };

    // ---------- Início ----------
    G = {
        saleBox, fishing,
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
            const shared = visiting && liveFarm?.joined && a.farmOp;
            if (shared) {
                if (!liveFarm.submit(a.farmOp)) return;
            } else a.run();
            syncFreeLook(); // janela aberta: o mouse volta para clicar nela
            const anim = a.anim === undefined ? ACTION_ANIM[a.kind] : a.anim;
            if (anim) playAction(anim);
            if (!shared) persist();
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
        shop,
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
        buyFeed(n) { animals.buyFeed(n); },
        animalsClose() { animals.close(); },
        animalRename(i) { animals.rename(i); },
        animalNameDice() { animals.dice(); },
        animalNameSave() { animals.saveName(); },
        animalNameBack() { animals.back(); },
        chickenChaseStart() { animals.startChickenChase(); },
        chickenChaseFinish() { animals.finishChickenChase(); },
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
        closeWardrobe() { wardrobe.close(); },
        wardrobe,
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
                saver.know(res.updatedAt);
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
        openEarn() { if (visiting || !player.char || tour || menuOpen() || fishing.busy || traveling) return; earn.show(); },
        toggleOrders() {
            if (!ordersOpen && (settingsOpen || shop.isOpen)) return;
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
            guide.mark('order');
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
            if (!player.char || player.y > 0 || menuOpen() || traveling || gestures?.current) return;
            if (seat) { standUp(); return; }
            player.vy = JUMP_SPEED;
            player.y = 0.0001;
            player.char.jumped?.();
            burst({ x: player.x, z: player.z }, 'dust', 0.05);
            sfx('jump');
        },
        toggleLiveMock,
        toggleSettings() { settingsOpen = !settingsOpen; confirmUltra = false; renderSettings(); sfx(settingsOpen ? 'open' : 'close'); },
        toggleMute() { audio.unlock(); audio.toggleMute(); renderMute(); if (!audio.settings.muted) sfx('select'); },
        setVolume(kind, value) { audio.unlock(); audio.setVolume(kind, Number(value) / 100); renderMute(); if (kind === 'sfx') sfx('select'); },
        confirmUltra(allow) {
            confirmUltra = false;
            if (allow) this.setQuality('ultra', true);
            else {
                if (preset.id !== 'high') this.setQuality('high');
                renderSettings();
            }
        },
        setQuality(id, confirmed = false) {
            if (id === 'ultra') {
                if (ultra) return;
                const gl = renderer.getContext();
                const gpu = gl.getExtension('WEBGL_debug_renderer_info');
                if (!confirmed && gpu && integratedGraphics(gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL))) {
                    confirmUltra = true;
                    renderSettings();
                    return;
                }
                quality = { ...quality, pref: 'ultra', resolved: 'ultra', ultraOk: true };
                ultra = createUltraTuner();
                benchmarking = false;
                settingsOpen = false;
                markUltraAttempt();
                setPreset('ultra');
                return;
            }
            ultra = null;
            confirmUltra = false;
            quality.trying = null;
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
        toggleFps() {
            quality.showFps = !quality.showFps;
            saveQualitySetting(quality);
            syncFpsChip(); renderSettings();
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
            house.rebuildAll(); estate.rebuild(); animals.sync(); toolBench.sync(); workshop.sync(); equipment.sync(); farmDecor.sync();
            updateCoins(); persist();
            settingsOpen = false; renderSettings();
            if (save.look) setCharacter(save.look);
            toast('Fazenda recomeçada');
        },
        chooseBody(body) {
            save.look = cleanLook(lookFromAvatar(avatarCharacter, body));
            persist();
            setCharacter(save.look);
            $('chooser').classList.add('is-hidden');
            lastActionKey = '';
            setTimeout(giftNews, 900);
        },
        guide, gifts, earn, fridge, stove: kitchen.stove, openStored,
        startTour,
        tourStep,
        endTour,
        async notice(kind, on) {
            sfx('select');
            const saved = await saveNotificationPref(noticePref(kind), on === true || on === 'true');
            if (!saved && root.isConnected) { toast('Não foi possível salvar. Confira a internet.'); renderSettings(); }
        },
        toggleFreeLook() { setFreeLook(!freeLook); },
        feira: vila.feira,
        talkNext: () => (secret.talk.on ? secret.talk : vila.talk).next(),
        talkPick: i => (secret.talk.on ? secret.talk : vila.talk).pick(i),
        talkClose() { if (secret.talk.on) secret.act('fechar'); else G.vilaClose(); },
        secret, surprise,
        leave() { if (!secret.askLeave()) G.close(); },
        vilaGames: vila.games,
        vilaClose: () => vila.close(),
        photoClose() { closePhotoMode(); },
        photoPose(id) { choosePhotoPose(id); },
        photoFrame(id) { choosePhotoFrame(id); },
        photoClean() { togglePhotoClean(); },
        goVila: (on, arrival) => goVila(on !== false, arrival),
        trip(together) { if (menuOpen() || traveling || G.action?.kind !== 'trip') return; if (together) trip?.ask(); else goAlone(); },
        faceView() { faceView(); },
        toggleRun() {
            input.runToggle = !input.runToggle;
            try { localStorage.setItem(RUN_PREF_KEY, input.runToggle ? '1' : '0'); } catch (_) { /* sem armazenamento */ }
            syncRunBtn();
            sfx('select');
        },
        close({ travel = false } = {}) {
            carryFreeLook = travel && (freeLook || freeLookBack); // atravessar o portal não sai da câmera livre
            cancelAnimationFrame(raf);
            gestures?.dispose();
            fishGifts?.dispose();
            trip?.dispose();
            kitchen.dispose();
            liveAnimalsStop?.();
            liveFarm?.dispose();
            liveFarm = null;
            syncPairEnergy();
            ownerNpc?.dispose();
            fishing.dispose();
            vila.dispose();
            farmDecor.dispose();
            scenery.dispose();
            ground.dispose();
            const visitSaved = visiting && !visitEnded ? endVisit() : null; // termina em segundo plano (o jogo já fechou)
            stopPartnerFarm?.();
            stopPartnerFarm = null;
            stopVisits?.();
            closeRecantoShowcase();
            audio.dispose();
            fx.dispose();
            root.removeEventListener('pointerdown', unlockAudio, true);
            clearTimeout(toastTimer);
            const saved = visiting ? visitSaved : saver.flush();
            if (!travel) harvest.leave(saved);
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
            window.removeEventListener('mouseup', onRightUp);
            document.removeEventListener('pointerlockchange', onLockChange);
            releaseLock();
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('elo:android-update-required', saveBeforeUpdate);
            secret.dispose();
            surprise.dispose();
            player.char?.dispose();
            // Geometrias e materiais do cenário ficam em cache para reabrir rápido; o renderer libera a GPU.
            post?.dispose();
            post = null;
            charEnv?.dispose();
            charEnv = null;
            liveView?.dispose();
            if (!travel) closeLiveSessions();
            clearTimeout(recoverTimer);
            if (quality.trying && !contextLost) {
                quality.trying = null;
                saveQualitySetting(quality);
            }
            releaseRenderer();
            root.remove();
            document.body.classList.remove('recanto-open');
            G = null;
            if (!travel) onClose?.();
        }
    };

    // Só no `npm run dev`: atalhos para testes automáticos (somem do build de produção).
    if (import.meta.env.DEV) {
        G.debugGuide = () => guide.target;
        G.debugPlace = (x, z, dx = 0, dz = -1) => { player.x = x; player.z = z; player.dir.set(dx, 0, dz).normalize(); };
        G.debugState = () => ({ x: player.x, z: player.z, energy: Math.round(energyNow()), water: save.water, coins: save.coins, inv: { ...save.inv }, action: G.action && { kind: G.action.kind, label: G.action.label, tile: G.action.tile } });
        G.debugSave = () => save;
        G.debugChar = () => player.char;
        G.debugCam = () => cam;
        G.debugSeat = () => seat;
        G.debugVila = () => vila;
        G.debugSecret = () => ({ secret, set: secretScene, surprise });
        G.debugHouse = () => house;
        G.debugAnimals = () => animals;
        G.debugFishing = () => fishing;
        G.debugInput = (x, z) => { const l = Math.hypot(x, z) || 1; input.x = x / l; input.z = z / l; }; // como se fosse o joystick
        G.debugRebuild = () => { fieldRects = unlockedFieldRects(save); cropsDirty = true; house.rebuildAll(); estate.rebuild(); animals.sync(); toolBench.sync(); workshop.sync(); equipment.sync(); };
        G.debugSeason = s => { debugSeason = s; };
        G.debugVisits = onVisits; // simula o documento recanto/visits chegando (bloco D2)
        // Avança o jogo n quadros sem esperar a tela (o navegador quase não desenha com a aba escondida).
        G.debugTick = (n = 1, dt = 1 / 30) => { const me = G; for (let i = 0; i < n && G === me; i++) update(dt, performance.now() / 1000 + i * dt); return G?.action && { kind: G.action.kind, label: G.action.label }; };
        G.debugAudio = () => ({ ready: audio.ready, sounds: audio.hasSounds, ...audio.settings });
        // Avança n quadros e desenha (para capturas com o painel escondido).
        G.debugFrame = (n = 1, dt = 1 / 30) => { const t0 = performance.now() / 1000; for (let i = 0; i < n; i++) update(dt, t0 + i * dt); setWind(t0 + n * dt, wind); if (renderer) draw(); };
        G.debugPost = () => post;
        G.debugBench = async ({ width = 1280, height = 720, night = false, frames = 120 } = {}) => {
            if (debugBenchActive || wardrobe.isOpen) throw new Error('Feche o guarda-roupa e aguarde a medição atual.');
            await worldReady;
            const [{ benchmarkRecanto }, { createPost }] = await Promise.all([import('./debug-bench.js'), import('./post.js')]);
            if (debugBenchActive || G?.debugPost?.() !== post) throw new Error('O Recanto mudou durante a preparação.');
            debugBenchActive = true;
            const original = post, current = renderer;
            const shift = save.shift;
            let measured;
            try {
                post = null;
                // Um dia no jogo dura 20 minutos. Escolhe meio-dia ou meia-noite.
                save.shift = (night ? 17.5 : 7.5) * 60000 - (Date.now() + testWeekShift) % (20 * 60000);
                updateDayNight();
                measured = createPost(current, scene, camera);
                measured.setNight(night);
                const result = await benchmarkRecanto({ renderer: current, scene, camera, post: measured, sun, width, height, frames });
                return { ...result, night };
            } finally {
                save.shift = shift;
                measured?.dispose();
                if (renderer === current && root.isConnected) {
                    post = original;
                    updateDayNight();
                } else original?.dispose();
                debugBenchActive = false;
            }
        };
        G.debugRenderer = () => ({ renderer, scene, camera });
        G.debugSetLook = patch => { save.look = { ...(save.look || defaultRecantoLook()), ...patch }; setCharacter(save.look); };
        window.__recanto = G;
    }

    if (!visiting && giveKit(save).length) persist();
    if (visiting && !visit.test) guide.mark('visit');
    updateCoins();
    ensureDaily();
    const myLook = visiting ? (visit.visitorLook || defaultRecantoLook()) : save.look;
    if (myLook) setCharacter(myLook); else showChooser();
    if (myLook && !visiting) worldReady.finally(() => setTimeout(giftNews, 700));
    G.lookNow = () => (visiting ? myLook : save.look);
    bindLive();
    camera.position.set(player.x, 0, player.z).add(CAMERA_OFFSET);
    if (benchmarking) toast('Medindo o desempenho…');
    worldReady.finally(() => $('loading')?.remove());
    raf = requestAnimationFrame(loop);
    return G;
}

// Funções chamadas pelo HUD (data-click).
window.recantoClose = () => G?.leave();
window.recantoToggleLiveMock = () => G?.toggleLiveMock();
window.recantoAction = () => G?.doAction();
window.recantoJump = () => G?.jump();
window.recantoToggleRun = () => G?.toggleRun();
window.recantoFaceView = () => G?.faceView();
window.recantoSelect = key => G?.select(key);
window.recantoBuy = (id, n) => G?.shop.buySeed(id, n);
window.recantoBuySurprise = () => G?.shop.buySurprise();
window.recantoBuyItem = (id, n) => G?.shop.buyItem(id, n);
window.recantoBuyGreenhouse = () => G?.shop.buyGreenhouse();
window.recantoBuyTree = id => G?.shop.buyTree(id);
window.recantoBuyPerk = id => G?.shop.buyPerk(id);
window.recantoShopAnimal = id => G?.shop.animal(id);
window.recantoShopTab = id => G?.shop.setTab(id);
window.recantoCloseShop = () => G?.shop.close();
window.recantoToggleSettings = () => G?.toggleSettings();
window.recantoSetQuality = id => G?.setQuality(id);
window.recantoConfirmUltra = allow => G?.confirmUltra(allow);
window.recantoToggleFps = () => G?.toggleFps();
window.recantoNotice = (kind, on) => G?.notice(kind, on);
window.recantoToggleClothMotion = () => G?.toggleClothMotion();
window.recantoToggleFast = () => recantoTestTools() && G?.toggleFast();
window.recantoShiftClock = () => recantoTestTools() && G?.shiftClock();
window.recantoTestCoins = () => recantoTestTools() && G?.testCoins();
window.recantoNextWeek = () => recantoTestTools() && G?.nextWeek();
window.recantoOpenShowcase = () => { if (!G) return; G.toggleSettings(); openRecantoShowcase(); };
window.recantoToggleFullscreen = () => toggleRecantoFullscreen();
window.recantoToggleMute = () => G?.toggleMute();
window.recantoToggleOrders = () => G?.toggleOrders();
window.recantoFishBox = tab => G?.fishing.box.show(tab);
window.recantoFishClose = () => G?.fishing.box.close();
window.recantoFishBait = id => G?.fishing.box.bait(id);
window.recantoFishRod = level => G?.fishing.box.rod(level);
window.recantoTrip = together => G?.trip(together);
window.recantoFishLeave = () => G?.fishing.leave();
window.recantoFishGive = () => G?.fishing.give();
window.recantoSaleClose = () => G?.saleBox.close();
window.recantoSaleToggle = key => G?.saleBox.toggle(key);
window.recantoSaleStep = (key, by) => G?.saleBox.step(key, by);
window.recantoSaleSell = all => G?.saleBox.sell(all);
window.recantoCloseExchange = () => G?.closeExchange();
window.recantoExchangeStep = d => G?.exchangeStep(d);
window.recantoExchangeSet = n => G?.exchangeSet(n);
window.recantoExchangeConfirm = () => G?.exchangeConfirm();
window.recantoExchangeRetry = () => G?.exchangeRetry();
window.recantoRetrySave = () => G?.retrySave();
window.recantoClaimOrder = i => G?.claimOrder(i);
window.recantoFeiraTab = tab => G?.feira.show(tab);
window.recantoFeiraStep = (key, by) => G?.feira.step(key, by);
window.recantoFeiraSell = key => G?.feira.sell(key);
window.recantoMuralGive = i => G?.feira.give(i);
window.recantoMuralClaim = i => G?.feira.claim(i);
window.recantoTalkNext = () => G?.talkNext();
window.recantoTalkPick = i => G?.talkPick(i);
window.recantoTalkClose = () => G?.talkClose();
window.recantoSecret = (what, value) => G?.secret.act(what, value);
window.recantoSurprise = what => G?.surprise.act(what);
window.recantoTrioStart = () => G?.vilaGames.trioStart();
window.recantoTrioTap = index => G?.vilaGames.trioTap(index);
window.recantoTrioFinish = () => G?.vilaGames.trioFinish();
window.recantoMemoryStart = () => G?.vilaGames.memoryStart();
window.recantoMemoryTap = index => G?.vilaGames.memoryTap(index);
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
window.recantoGuideHide = on => G?.guide.hide(on);
window.recantoGuideDrop = () => G?.guide.drop();
window.recantoGuideTo = () => G?.guide.to();
window.recantoGuideCrop = () => G?.guide.to('field', { e: '🌾', title: 'Sua plantação', text: 'Siga a seta.', cell: 'ripe' });
window.recantoGuideStored = () => G?.openStored();
window.recantoGiftClose = () => G?.gifts.close();
window.recantoGiftPlace = () => G?.gifts.place();
window.recantoGiftOutfit = id => G?.gifts.pick(id);
window.recantoEarn = () => G?.openEarn();
window.recantoEarnClose = () => G?.earn.close();
window.recantoEarnGo = i => G?.earn.go(i);
window.recantoFridgeClose = () => G?.fridge.close();
window.recantoFridgeEat = (key, own) => G?.fridge.eat(key, own);
window.recantoFridgeInvite = (key, own) => G?.fridge.invite(key, own);
window.recantoStove = (what, value) => G?.stove.act(what, value);
window.recantoStartTour = () => G?.startTour();
window.recantoTourNext = () => G?.tourStep(1);
window.recantoTourBack = () => G?.tourStep(-1);
window.recantoTourSkip = () => G?.endTour();
window.recantoToggleFreeLook = () => G?.toggleFreeLook();
window.recantoOpenWardrobe = () => G?.openWardrobe();
window.recantoCloseWardrobe = () => G?.closeWardrobe();
window.recantoWardrobeTab = id => G?.wardrobe.setTab(id);
window.recantoLook = (key, value) => G?.wardrobe.change(key, value);
window.recantoLookSection = id => G?.wardrobe.setSection(id);
window.recantoLookMix = key => G?.wardrobe.mix(key);
window.recantoLookShuffle = () => G?.wardrobe.shuffle();
window.recantoLookAvatar = () => G?.wardrobe.fromAvatar();
window.recantoLookBack = () => G?.wardrobe.back();
window.recantoSkinGroup = id => G?.wardrobe.setGroup(id);
window.recantoWearSlot = part => G?.wardrobe.setPart(part);
window.recantoSkinTry = id => G?.wardrobe.tryOn(id);
window.recantoSkinUndo = () => G?.wardrobe.undo();
window.recantoSkinConfirm = () => G?.wardrobe.confirm();
window.recantoSkinZoom = () => G?.wardrobe.zoom();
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
window.recantoAnimalRename = i => G?.animalRename(i);
window.recantoAnimalNameDice = () => G?.animalNameDice();
window.recantoAnimalNameSave = () => G?.animalNameSave();
window.recantoAnimalNameBack = () => G?.animalNameBack();
window.recantoChickenChaseStart = () => G?.chickenChaseStart();
window.recantoChickenChaseFinish = () => G?.chickenChaseFinish();
window.recantoEstateBuild = what => G?.estateBuild(what);
window.recantoEstateClose = () => G?.estateClose();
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
window.recantoHouseWall = (what, value) => G?.house.wallAction(what, value);
window.recantoHouseDye = (hex, live) => G?.house.setDye(hex, live);
window.recantoHousePart = i => G?.house.setPart(i);
window.recantoHouseFinish = (what, value) => G?.house.setFinish(what, value);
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
    let next, arrival = target.message;
    try {
        if (target.home) {
            next = await createGame({ ...base, viaPortal: true });
            if (target.vila) next?.goVila(true, target.vila);
        }
        else {
            // Lê de novo na hora (a fazenda pode ter mudado desde que o portal acendeu).
            const result = target.refresh ? await loadPartnerFarm(target.refresh) : null;
            const fresh = result?.status === 'ready' ? result.state : target.state;
            if (!fresh) {
                const error = new Error('Não foi possível carregar o Recanto do parceiro');
                error.partnerFarmStatus = result?.status || 'unavailable';
                throw error;
            }
            next = await createGame({ ...base, visit: { ownerUid: target.refresh || '', ownerName: target.ownerName, state: fresh, visitorLook: myLook, test: !!target.test, gate: !!target.gate } });
        }
    } catch (error) {
        arrival = '';
        console.error('Recanto: não deu para atravessar o portal', error);
        next = await createGame(base).catch(() => null);
        const message = error?.partnerFarmStatus === 'missing'
            ? `${target.ownerName || 'Seu amor'} ainda não abriu o Recanto.`
            : error?.partnerFarmStatus === 'unavailable'
                ? 'Não foi possível carregar o Recanto do parceiro. Tente novamente.'
                : 'O portal falhou, você voltou para casa';
        next?.toast(message);
    }
    await overlay.finish();
    if (arrival) next?.toast(arrival);
    if (!next) { closeLiveSessions(); base.onClose?.(); }
}

// Fecha e abre a própria fazenda de novo: a tela de abertura (farm-gate.js) resolve qual vale.
async function reopenFarm(message = '') {
    const base = baseOptions;
    if (!G || !base) return;
    G.close({ travel: true });
    await startRecanto(base).catch(error => { console.error('Recanto: não deu para reabrir', error); base.onClose?.(); });
    if (message) G?.toast(message);
}

let starting = null;
function closeLiveSessions() {
    liveSession?.close();
    liveMock?.close();
    liveSession = liveMock = null;
}

export function startRecanto(options) {
    if (G) return Promise.resolve(G);
    if (starting) return starting;
    baseOptions = { ...options, toDoor: false }; // só a primeira fazenda abre na porta da árvore
    if (!liveSession && options.uid && options.partner?.uid && !options.visit?.test) {
        liveSession = createRecantoLive({ uid: options.uid, partner: options.partner });
    }
    starting = createGame(options).then(game => {
        if (!game) {
            closeLiveSessions();
            options.onClose?.();
        }
        return game;
    }).catch(error => {
        closeLiveSessions();
        throw error;
    }).finally(() => { starting = null; });
    return starting;
}
