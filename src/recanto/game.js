// Recanto do Elo — protótipo técnico (Fase 0). Carregado sob demanda por src/recanto/index.js.
// Cena 3D com câmera fixa, personagem provisório pintado pelo avatar, joystick, um canteiro
// (arar → plantar → regar → crescer → colher → vender), ciclo de dia e noite global e níveis de qualidade.
// Sem servidor: o progresso fica só neste aparelho (localStorage). Desenho completo em docs/RECANTO-DO-ELO.md.

import * as THREE from 'three';
import {
    RECANTO_CROPS, RECANTO_DAYLIGHT_FRACTION, recantoClockLabel, recantoCropProgress,
    recantoDayFraction, recantoSeasonIndex, recantoSeasonName
} from '../../shared/recanto.js';
import { buildCharacter } from './character.js';
import { loadCharacter } from './character-gltf.js';
import { closeRecantoShowcase, openRecantoShowcase } from './showcase.js';
import { lookFromAvatar } from './appearance.js';
import { isRecantoFullscreen, toggleRecantoFullscreen } from './immersive.js';
import {
    QUALITY_PRESETS, lowerQuality, pixelRatioFor, qualityFromFrameTime, readQualitySetting, saveQualitySetting
} from './quality.js';

const CROP = RECANTO_CROPS.rosebulb;
const PLOT = { x0: 2, z0: 0, cols: 4, rows: 3 };
const HALF_WORLD = 13;
const PLAYER_RADIUS = 0.25;
const SPEED = 3.2;
const CAMERA_OFFSET = new THREE.Vector3(0, 9.4, 9.6);
const SEASON_GROUND = ['#7cc46a', '#93cf5c', '#a9b45a', '#dce6ec'];
const SKY = { day: new THREE.Color('#a7dcff'), dusk: new THREE.Color('#f5ad86'), night: new THREE.Color('#1c2445') };
const SOIL_DRY = new THREE.Color('#8b5a3c');
const SOIL_WET = new THREE.Color('#5b3a26');
const PROTO_SPEED = 60;
const JUMP_SPEED = 4.6;
const JUMP_GRAVITY = 15;
const CURSOR_COLORS = { till: '#b45309', plant: '#22c55e', water: '#0ea5e9', harvest: '#f59e0b', wait: '#e2e8f0' }; // crescimento acelerado no Sandbox de ADM (1 h → 1 min)

let G = null;

const storageKey = uid => `elo_recanto_proto_v1_${uid || 'anon'}`;
const loadSave = uid => {
    try {
        const s = JSON.parse(localStorage.getItem(storageKey(uid)) || 'null');
        if (s && Array.isArray(s.tiles) && s.tiles.length === PLOT.cols * PLOT.rows) return s;
    } catch (_) {}
    return { look: null, tiles: Array.from({ length: PLOT.cols * PLOT.rows }, () => ({ s: 'grass', w: 0 })), harvest: 0, coins: 0, fast: true };
};

const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const escapeText = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function createGame({ uid, avatarCharacter, onClose }) {
    const save = loadSave(uid);
    const root = document.createElement('div');
    root.className = 'recanto-root';
    root.innerHTML = `
        <div class="recanto-canvas-host"></div>
        <div class="recanto-hud-top">
            <button class="recanto-btn" data-click="recantoClose()" aria-label="Sair do Recanto"><i class="ph-bold ph-arrow-left"></i></button>
            <div class="recanto-chip" data-recanto="clock">☀️ --:--</div>
            <div class="recanto-chip" data-recanto="coins">🪙 0</div>
            <button class="recanto-btn" data-click="recantoToggleFullscreen()" data-recanto="fullscreen" aria-label="Tela cheia"><i class="ph-bold ph-corners-out"></i></button>
            <button class="recanto-btn" data-click="recantoToggleSettings()" aria-label="Configurações"><i class="ph-bold ph-gear-six"></i></button>
        </div>
        <div class="recanto-chip recanto-fps" data-recanto="fps">-- fps</div>
        <div class="recanto-settings is-hidden" data-recanto="settings"></div>
        <div class="recanto-joystick" data-recanto="joystick"><div class="recanto-joystick-knob"></div></div>
        <button class="recanto-jump" data-click="recantoJump()" aria-label="Pular"><i class="ph-bold ph-arrow-fat-up"></i></button>
        <div class="recanto-action-wrap">
            <button class="recanto-action" data-click="recantoAction()" data-recanto="action"><i class="ph-fill ph-hand-pointing"></i></button>
            <span class="recanto-action-label" data-recanto="actionLabel"></span>
        </div>
        <div class="recanto-toast" data-recanto="toast"></div>
        <div class="recanto-modal is-hidden" data-recanto="chooser"></div>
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

    // ---------- Cena ----------
    const scene = new THREE.Scene();
    scene.background = SKY.day.clone();
    scene.fog = new THREE.Fog(SKY.day.clone(), 16, 34);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    const hemi = new THREE.HemisphereLight('#ffffff', '#6b8f4e', 1.4);
    const sun = new THREE.DirectionalLight('#fff4e0', 2.4);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -9;
    sun.shadow.camera.right = sun.shadow.camera.top = 9;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.bias = -0.0015;
    scene.add(hemi, sun, sun.target);

    const lambert = color => new THREE.MeshLambertMaterial({ color });
    const colliders = [];
    const staticMeshes = []; // projetam sombra só no nível Alto

    const groundMat = lambert(SEASON_GROUND[recantoSeasonIndex()]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    const pathMat = lambert('#dcc391');
    [[-2, 0.01, -1.6, 9.5, 1.1], [0.3, 0.011, 1.0, 1.1, 5.0]].forEach(([x, y, z, w, d]) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), pathMat);
        p.position.set(x, y, z);
        p.receiveShadow = true;
        scene.add(p);
    });

    const addStatic = (mesh, x, y, z) => { mesh.position.set(x, y, z); staticMeshes.push(mesh); scene.add(mesh); return mesh; };

    // Casa.
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(3, 2, 2.6), lambert('#f6e7d4')), -5, 1, -4.2);
    const roof = addStatic(new THREE.Mesh(new THREE.ConeGeometry(2.45, 1.4, 4), lambert('#e0705e')), -5, 2.7, -4.2);
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 0.88;
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.06), lambert('#8b5a2b')), -5, 0.55, -2.88);
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.06), lambert('#bfe3ff')), -6.1, 1.25, -2.88);
    colliders.push({ type: 'box', minX: -6.6, maxX: -3.4, minZ: -5.6, maxZ: -2.8 });

    // Caixa de venda.
    const crate = addStatic(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.6, 0.65), lambert('#b7793f')), 7, 0.3, 1);
    addStatic(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.75), lambert('#8f5a2c')), 7, 0.64, 1);
    colliders.push({ type: 'box', minX: 6.5, maxX: 7.5, minZ: 0.6, maxZ: 1.4 });

    // Portal (Fase 2: liga a fazenda à do parceiro).
    const portalMat = new THREE.MeshLambertMaterial({ color: '#f472b6', emissive: '#be185d', emissiveIntensity: 0.6 });
    const portal = addStatic(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.13, 10, 28), portalMat), 7, 1.1, -4.5);
    const portalCore = new THREE.Mesh(new THREE.CircleGeometry(0.85, 28), new THREE.MeshBasicMaterial({ color: '#fbcfe8', transparent: true, opacity: 0.35 }));
    portalCore.position.copy(portal.position);
    scene.add(portalCore);
    colliders.push({ type: 'circle', x: 7, z: -4.5, r: 1.0 });

    // Árvores (instanciadas).
    const treeSpots = [[-11, -9], [-8, -10], [-3, -10.5], [2, -10], [6, -10.5], [10.5, -9], [-11.5, -3], [-11, 3], [-10.5, 8],
        [-6, 10.5], [0, 11], [5, 10.5], [10.5, 9], [11.5, 3], [11, -3.5], [-8, 6]];
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 7), lambert('#7a5232'), treeSpots.length);
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.95, 0), new THREE.MeshLambertMaterial({ color: '#3f9b4f', flatShading: true }), treeSpots.length);
    const m4 = new THREE.Matrix4();
    treeSpots.forEach(([x, z], i) => {
        const s = 0.85 + ((i * 37) % 10) / 25;
        trunks.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0.55 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
        crowns.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 1.55 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i, 0)), new THREE.Vector3(s, s * 1.1, s)));
        colliders.push({ type: 'circle', x, z, r: 0.45 });
    });
    staticMeshes.push(trunks, crowns);
    scene.add(trunks, crowns);

    // Cerca em volta do canteiro (fundo e laterais; frente aberta).
    const fenceMat = lambert('#c89a6a');
    const posts = [];
    const fx0 = PLOT.x0 - 0.9, fx1 = PLOT.x0 + PLOT.cols - 0.1, fz0 = PLOT.z0 - 0.9, fz1 = PLOT.z0 + PLOT.rows - 0.6;
    for (let x = fx0; x <= fx1 + 0.01; x += 0.9) posts.push([x, fz0]);
    for (let z = fz0 + 0.9; z <= fz1 + 0.01; z += 0.9) { posts.push([fx0, z]); posts.push([fx1, z]); }
    const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), fenceMat, posts.length);
    posts.forEach(([x, z], i) => postMesh.setMatrixAt(i, m4.makeTranslation(x, 0.27, z)));
    staticMeshes.push(postMesh);
    scene.add(postMesh);
    const rail = (x, z, w, d) => addStatic(new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), fenceMat), x, 0.38, z);
    rail((fx0 + fx1) / 2, fz0, fx1 - fx0, 0.06);
    rail(fx0, (fz0 + fz1) / 2, 0.06, fz1 - fz0);
    rail(fx1, (fz0 + fz1) / 2, 0.06, fz1 - fz0);
    colliders.push(
        { type: 'box', minX: fx0 - 0.1, maxX: fx1 + 0.1, minZ: fz0 - 0.1, maxZ: fz0 + 0.1 },
        { type: 'box', minX: fx0 - 0.1, maxX: fx0 + 0.1, minZ: fz0, maxZ: fz1 + 0.05 },
        { type: 'box', minX: fx1 - 0.1, maxX: fx1 + 0.1, minZ: fz0, maxZ: fz1 + 0.05 }
    );

    // Tufos de grama (a quantidade depende da qualidade).
    const GRASS_MAX = 320;
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.26, 3), lambert('#5aa64a'), GRASS_MAX);
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < GRASS_MAX; i++) {
        let x, z;
        do { x = (rand() - 0.5) * 2 * HALF_WORLD; z = (rand() - 0.5) * 2 * HALF_WORLD; }
        while ((x > fx0 - 0.5 && x < fx1 + 0.5 && z > fz0 - 0.5 && z < fz1 + 1) || (x > -7 && x < -3 && z > -6 && z < -2) || Math.abs(z + 1.6) < 0.7);
        grass.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0.13, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 3, 0)), new THREE.Vector3(1, 0.7 + rand() * 0.6, 1)));
    }
    scene.add(grass);

    // Canteiro. Uma mancha escura marca a área plantável antes de arar.
    const plotBase = new THREE.Mesh(new THREE.PlaneGeometry(PLOT.cols, PLOT.rows).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.1, depthWrite: false }));
    plotBase.position.set(PLOT.x0 + (PLOT.cols - 1) / 2, 0.012, PLOT.z0 + (PLOT.rows - 1) / 2);
    scene.add(plotBase);
    const tileVisuals = save.tiles.map((_, idx) => {
        const i = idx % PLOT.cols, j = Math.floor(idx / PLOT.cols);
        const g = new THREE.Group();
        g.position.set(PLOT.x0 + i, 0, PLOT.z0 + j);
        const soil = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.92), new THREE.MeshLambertMaterial({ color: SOIL_DRY.clone() }));
        soil.position.y = 0.04;
        soil.receiveShadow = true;
        const seedDot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), lambert('#6b4226'));
        seedDot.position.y = 0.1;
        const sprout = new THREE.Group();
        const leafMat = lambert(CROP.leaf);
        [-1, 1].forEach(side => {
            const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), leafMat);
            leaf.scale.set(1, 0.35, 0.6);
            leaf.position.set(side * 0.1, 0.18, 0);
            leaf.rotation.z = side * 0.5;
            sprout.add(leaf);
        });
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.18, 5), leafMat);
        stem.position.y = 0.12;
        sprout.add(stem);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), lambert(CROP.color));
        bulb.position.y = 0.12;
        bulb.scale.y = 0.85;
        g.add(soil, seedDot, sprout, bulb);
        scene.add(g);
        return { g, soil, seedDot, sprout, bulb };
    });

    // Seleção do canteiro: quadrado na cor da ação (marrom = arar, verde = plantar, azul = regar…), pulsando.
    const cursor = new THREE.Group();
    const cursorFill = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false }));
    const cursorEdge = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.68, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false }));
    cursor.add(cursorFill, cursorEdge);
    cursor.position.y = 0.1;
    cursor.visible = false;
    scene.add(cursor);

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
    const FIREFLY_MAX = 50;
    const fireflyPos = new Float32Array(FIREFLY_MAX * 3);
    for (let i = 0; i < FIREFLY_MAX; i++) {
        fireflyPos[i * 3] = (rand() - 0.5) * 22;
        fireflyPos[i * 3 + 1] = 0.4 + rand() * 1.6;
        fireflyPos[i * 3 + 2] = (rand() - 0.5) * 22;
    }
    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
    const fireflies = new THREE.Points(fireflyGeo, new THREE.PointsMaterial({ color: '#fde68a', size: 0.14, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(fireflies);

    // Partículas das ações: terra ao arar, folhas ao plantar, gotas ao regar, brilho ao colher, moedas ao vender.
    const PARTICLE_KINDS = {
        till: { colors: ['#7c4a2a', '#a0673f', '#5b3a26'], geo: 'box', up: [1.6, 2.4], spread: 1.6, gravity: 9, life: 0.6, size: 1 },
        plant: { colors: ['#4ade80', '#86efac', '#a16207'], geo: 'leaf', up: [1.4, 2.2], spread: 1.2, gravity: 7, life: 0.7, size: 1 },
        water: { colors: ['#38bdf8', '#7dd3fc', '#e0f2fe'], geo: 'drop', rain: true, spread: 0.5, gravity: 10, life: 0.65, size: 0.9 },
        harvest: { colors: ['#f472b6', '#fde047', '#4ade80'], geo: 'star', up: [2.4, 3.4], spread: 2.2, gravity: 6, life: 0.9, size: 1.1 },
        sell: { colors: ['#facc15', '#eab308'], geo: 'coin', up: [2.6, 3.4], spread: 1.4, gravity: 7, life: 0.9, size: 1 },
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
    // O nível Baixo também tem partículas (menos); Médio e Alto, mais.
    const burst = (pos, kind = 'harvest') => {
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
                p.position.set(pos.x + (Math.random() - 0.5) * 0.3, 0.2, pos.z + (Math.random() - 0.5) * 0.3);
                p.userData.v.set((Math.random() - 0.5) * k.spread, k.up[0] + Math.random() * (k.up[1] - k.up[0]), (Math.random() - 0.5) * k.spread);
            }
            p.userData.gravity = k.gravity;
            p.userData.life = k.life * (0.8 + Math.random() * 0.4);
            p.userData.spin = (Math.random() - 0.5) * 12;
        }
    };

    // ---------- Jogador ----------
    const player = { y: 0, vy: 0, x: 0.3, z: 3.9, dir: new THREE.Vector3(0, 0, 1), char: null };
    const placeCharacter = next => {
        const rotation = player.char?.group.rotation.y || 0;
        if (player.char) { scene.remove(player.char.group); player.char.dispose(); }
        player.char = next;
        next.group.position.set(player.x, 0, player.z);
        next.group.rotation.y = rotation;
        scene.add(next.group);
        if (renderer) applyShadowFlags();
    };
    // O provisório aparece na hora; o modelo 3D (Quaternius) entra quando terminar de carregar.
    let characterToken = 0;
    const setCharacter = look => {
        const token = ++characterToken;
        const placeholder = buildCharacter(look);
        placeholder.group.scale.setScalar(1.3);
        placeCharacter(placeholder);
        loadCharacter(look)
            .then(model => { if (token !== characterToken || !root.isConnected) { model.dispose(); return; } placeCharacter(model); })
            .catch(error => console.warn('Recanto: modelo 3D indisponível, seguindo com o provisório', error));
    };

    // ---------- Renderizador e qualidade ----------
    let quality = readQualitySetting();
    let benchmarking = quality.pref === 'auto' && !quality.resolved;
    let preset = QUALITY_PRESETS[quality.pref === 'auto' ? (quality.resolved || 'medium') : quality.pref];
    let renderer = null;

    const applyShadowFlags = () => {
        const mode = preset.shadows;
        scene.traverse(o => {
            if (!o.isMesh && !o.isInstancedMesh) return;
            if (o.userData.character) o.castShadow = mode !== 'blob';
        });
        staticMeshes.forEach(m => { m.castShadow = mode === 'all'; m.receiveShadow = mode !== 'blob'; });
        tileVisuals.forEach(t => { t.sprout.traverse(o => { if (o.isMesh) o.castShadow = mode === 'all'; }); t.bulb.castShadow = mode === 'all'; });
        blob.visible = mode === 'blob';
        scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    };

    const makeRenderer = () => {
        if (renderer) { renderer.dispose(); renderer.domElement.remove(); }
        renderer = new THREE.WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance' });
        renderer.setPixelRatio(pixelRatioFor(preset));
        renderer.setSize(host.clientWidth || 1, host.clientHeight || 1);
        renderer.shadowMap.enabled = preset.shadows !== 'blob';
        renderer.shadowMap.type = preset.shadows === 'all' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
        host.appendChild(renderer.domElement);
        sun.castShadow = preset.shadows !== 'blob';
        if (preset.shadowMapSize) {
            sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
            if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        }
        grass.count = preset.grass;
        fireflyGeo.setDrawRange(0, preset.effects >= 2 ? FIREFLY_MAX : preset.effects >= 1 ? 20 : 0);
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
        throw error;
    }

    // Em celular (toque), o jogo só roda deitado; em pé, mostra "Gire o celular" e pausa.
    const touchDevice = !!window.matchMedia?.('(pointer: coarse)').matches;
    let rotateBlocked = false;
    const resize = () => {
        const w = host.clientWidth || 1, h = host.clientHeight || 1;
        rotateBlocked = touchDevice && h > w;
        $('rotate').classList.toggle('is-hidden', !rotateBlocked);
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.fov = w < h ? 46 : 38;
        camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    // ---------- HUD ----------
    let toastTimer = 0;
    const toast = text => {
        const el = $('toast');
        el.textContent = text;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 1800);
    };

    const updateCoins = () => { $('coins').textContent = `🪙 ${save.coins}${save.harvest ? ` · 🌸 ${save.harvest}` : ''}`; };

    let settingsOpen = false;
    let fps = 0;
    const renderSettings = () => {
        const el = $('settings');
        if (!settingsOpen) { el.classList.add('is-hidden'); return; }
        const autoLabel = quality.pref === 'auto' ? `Automático · ${preset.label}` : 'Automático';
        const opt = (id, label) => `<button class="recanto-pill ${quality.pref === id ? 'is-active' : ''}" data-click="recantoSetQuality('${id}')">${escapeText(label)}</button>`;
        el.innerHTML = `
            <div class="recanto-settings-head"><b>Configurações</b><button class="recanto-btn is-small" data-click="recantoToggleSettings()"><i class="ph-bold ph-x"></i></button></div>
            <p class="recanto-settings-label">Qualidade gráfica (salva neste aparelho)</p>
            <div class="recanto-pills">${opt('auto', autoLabel)}${opt('low', 'Baixo')}${opt('medium', 'Médio')}${opt('high', 'Alto')}</div>
            <p class="recanto-settings-note">${Math.round(fps)} fps · limite ${preset.fps} · resolução ${Math.round(pixelRatioFor(preset) * 100)}% · sombras: ${preset.shadows === 'blob' ? 'simples' : preset.shadows === 'characters' ? 'personagem' : 'tudo'}</p>
            <p class="recanto-settings-label">Protótipo (Sandbox ADM)</p>
            <div class="recanto-pills">
                <button class="recanto-pill ${save.fast ? 'is-active' : ''}" data-click="recantoToggleFast()">Crescimento ×${PROTO_SPEED}</button>
                <button class="recanto-pill" data-click="recantoOpenShowcase()">Vitrine</button>
                <button class="recanto-pill" data-click="recantoShiftClock()">Avançar 5 min</button>
                <button class="recanto-pill" data-click="recantoRemakeCharacter()">Refazer personagem</button>
                <button class="recanto-pill" data-click="recantoResetFarm()">Limpar canteiro</button>
            </div>`;
        el.classList.remove('is-hidden');
    };

    const showChooser = () => {
        const el = $('chooser');
        el.innerHTML = `
            <div class="recanto-modal-card">
                <p class="recanto-eyebrow">Recanto do Elo · protótipo</p>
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
    const input = { x: 0, z: 0, keys: new Set() };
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
        if (e.code === 'Escape') { e.preventDefault(); if (isRecantoFullscreen()) toggleRecantoFullscreen(); else if (settingsOpen) window.recantoToggleSettings(); else window.recantoClose(); return; }
        if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) window.recantoJump(); return; }
        if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) window.recantoAction(); return; }
        if (KEY_DIRS[e.code]) { e.preventDefault(); input.keys.add(e.code); }
    };
    const onKeyUp = e => input.keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);

    const cam = { yaw: 0, zoom: 1, pointers: new Map(), pinch: 0, lastTap: 0 };
    const canvasHost = host;
    const onCamDown = e => {
        cam.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        canvasHost.setPointerCapture?.(e.pointerId);
        if (cam.pointers.size === 1) {
            const now = performance.now();
            if (now - cam.lastTap < 300) { cam.yaw = 0; cam.zoom = 1; }
            cam.lastTap = now;
        }
        if (cam.pointers.size === 2) {
            const [a, b] = [...cam.pointers.values()];
            cam.pinch = Math.hypot(a.x - b.x, a.y - b.y);
        }
    };
    const onCamMove = e => {
        const prev = cam.pointers.get(e.pointerId);
        if (!prev) return;
        const cur = { x: e.clientX, y: e.clientY };
        cam.pointers.set(e.pointerId, cur);
        if (cam.pointers.size === 1) {
            cam.yaw -= (cur.x - prev.x) * 0.008;
        } else if (cam.pointers.size === 2) {
            const [a, b] = [...cam.pointers.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (cam.pinch > 0) cam.zoom = Math.max(0.6, Math.min(1.45, cam.zoom * cam.pinch / d));
            cam.pinch = d;
        }
    };
    const onCamUp = e => { cam.pointers.delete(e.pointerId); if (cam.pointers.size < 2) cam.pinch = 0; };
    const onWheel = e => { e.preventDefault(); cam.zoom = Math.max(0.6, Math.min(1.45, cam.zoom * (e.deltaY > 0 ? 1.08 : 0.92))); };
    canvasHost.addEventListener('pointerdown', onCamDown);
    canvasHost.addEventListener('pointermove', onCamMove);
    canvasHost.addEventListener('pointerup', onCamUp);
    canvasHost.addEventListener('pointercancel', onCamUp);
    canvasHost.addEventListener('wheel', onWheel, { passive: false });
    const fullscreenSupported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    const onFullscreenChange = () => {
        const btn = $('fullscreen');
        btn.style.display = fullscreenSupported ? "" : "none";
        btn.innerHTML = `<i class="ph-bold ${isRecantoFullscreen() ? 'ph-corners-in' : 'ph-corners-out'}"></i>`;
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    onFullscreenChange();
    window.addEventListener('keyup', onKeyUp);

    // ---------- Regras do canteiro ----------
    const speed = () => (save.fast ? PROTO_SPEED : 1);
    const tileProgress = t => (t.s === 'growing' ? recantoCropProgress(CROP, t.w, Date.now(), speed()) : 0);
    let saveTimer = 0;
    const persist = () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => { try { localStorage.setItem(storageKey(uid), JSON.stringify(save)); } catch (_) {} }, 300);
    };

    const nearestTile = (x, z, maxDist) => {
        let best = -1, bestD = maxDist;
        for (let j = 0; j < PLOT.rows; j++) for (let i = 0; i < PLOT.cols; i++) {
            const d = Math.hypot(PLOT.x0 + i - x, PLOT.z0 + j - z);
            if (d < bestD) { bestD = d; best = j * PLOT.cols + i; }
        }
        return best;
    };
    // O canteiro escolhido é o mais perto de um ponto um pouco à frente do personagem.
    // Ele "gruda" no anterior enquanto continuar perto, para a seleção não ficar pulando.
    let stickyTile = -1;
    const targetTileIndex = () => {
        const fx = player.x + player.dir.x * 0.6, fz = player.z + player.dir.z * 0.6;
        if (stickyTile >= 0) {
            const i = stickyTile % PLOT.cols, j = Math.floor(stickyTile / PLOT.cols);
            if (Math.hypot(PLOT.x0 + i - fx, PLOT.z0 + j - fz) < 0.62) return stickyTile;
        }
        stickyTile = nearestTile(fx, fz, 0.8);
        if (stickyTile < 0) stickyTile = nearestTile(player.x, player.z, 0.55);
        return stickyTile;
    };
    const near = (x, z, d) => Math.hypot(player.x - x, player.z - z) < d;

    const currentAction = () => {
        if (!player.char) return { label: '', disabled: true };
        if (near(7, 1, 1.5)) {
            return save.harvest > 0
                ? { kind: 'sell', label: `Vender ${save.harvest}`, icon: 'ph-coins', run: () => {
                    const earned = save.harvest * CROP.sellPrice;
                    save.coins += earned; save.harvest = 0; updateCoins(); persist();
                    burst({ x: 7, z: 1 }, 'sell');
                    player.char.setMood('wave'); toast(`+${earned} moedas da fazenda`);
                } }
                : { kind: 'idle', label: 'Caixa de venda', icon: 'ph-package', disabled: true };
        }
        if (near(7, -4.5, 2)) return { kind: 'portal', label: 'Portal (em breve)', icon: 'ph-sparkle', run: () => toast('O portal liga sua fazenda à do seu amor (Fase 2).') };
        const idx = targetTileIndex();
        if (idx < 0) return { label: '', disabled: true };
        const t = save.tiles[idx];
        const at = tileVisuals[idx].g.position;
        if (t.s === 'grass') return { kind: 'till', label: 'Arar', icon: 'ph-shovel', idx, run: () => { t.s = 'tilled'; burst(at, 'till'); } };
        if (t.s === 'tilled') return { kind: 'plant', label: 'Plantar', icon: 'ph-plant', idx, run: () => { t.s = 'planted'; burst(at, 'plant'); } };
        if (t.s === 'planted') return { kind: 'water', label: 'Regar', icon: 'ph-drop', idx, run: () => { t.s = 'growing'; t.w = Date.now(); burst(at, 'water'); } };
        const p = tileProgress(t);
        if (p < 1) return { kind: 'wait', label: `Crescendo ${Math.floor(p * 100)}%`, icon: 'ph-hourglass-medium', idx, disabled: true };
        return { kind: 'harvest', label: 'Colher', icon: 'ph-basket', idx, run: () => {
            t.s = 'tilled'; t.w = 0; save.harvest += 1; updateCoins();
            burst(at, 'harvest'); player.char.setMood('happy');
        } };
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

    // ---------- Visual do canteiro ----------
    const updateTiles = time => {
        save.tiles.forEach((t, idx) => {
            const v = tileVisuals[idx];
            v.soil.visible = t.s !== 'grass';
            v.soil.material.color.copy(t.s === 'growing' && tileProgress(t) < 1 ? SOIL_WET : SOIL_DRY);
            v.seedDot.visible = t.s === 'planted';
            const p = tileProgress(t);
            v.sprout.visible = t.s === 'growing';
            v.bulb.visible = t.s === 'growing' && p >= 0.66;
            if (t.s === 'growing') {
                const s = 0.45 + Math.min(1, p) * 0.75;
                v.sprout.scale.setScalar(s);
                v.bulb.scale.set(p >= 1 ? 1 : 0.6, p >= 1 ? 0.85 : 0.5, p >= 1 ? 1 : 0.6);
                v.bulb.position.y = p >= 1 ? 0.12 + Math.abs(Math.sin(time * 3 + idx)) * 0.03 : 0.08;
            }
        });
    };

    // ---------- Dia e noite ----------
    // Relógio do jogo. `shift` só existe no protótipo (botão "Avançar 5 min" do ADM).
    const clockNow = () => Date.now() + (save.shift || 0);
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
        portalMat.emissiveIntensity = night ? 1.1 : 0.6;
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
        player.x = Math.max(-HALF_WORLD, Math.min(HALF_WORLD, player.x));
        player.z = Math.max(-HALF_WORLD, Math.min(HALF_WORLD, player.z));
        colliders.forEach(c => {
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
    };

    const focus = new THREE.Vector3(player.x, 0, player.z);
    const camOffset = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const update = (dt, time) => {
        let ix = input.x, iz = input.z;
        input.keys.forEach(code => { ix += KEY_DIRS[code][0]; iz += KEY_DIRS[code][1]; });
        // "Para cima" no joystick é sempre para frente da câmera, mesmo com ela girada.
        const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
        let mx = ix * cy + iz * sy, mz = -ix * sy + iz * cy;
        const len = Math.hypot(mx, mz);
        const moving = len > 0.15 && !!player.char && !settingsOpen;
        if (moving) {
            const k = Math.min(1, len);
            mx /= len; mz /= len;
            player.x += mx * SPEED * k * dt;
            player.z += mz * SPEED * k * dt;
            player.dir.set(mx, 0, mz);
            collide();
        }
        if (player.char) {
            const g = player.char.group;
            // Pulo: altura com gravidade.
            if (player.y > 0 || player.vy > 0) {
                player.vy -= JUMP_GRAVITY * dt;
                player.y = Math.max(0, player.y + player.vy * dt);
                if (player.y === 0) player.vy = 0;
            }
            g.position.set(player.x, player.y, player.z);
            const targetRot = Math.atan2(player.dir.x, player.dir.z);
            let diff = targetRot - g.rotation.y;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            g.rotation.y += diff * Math.min(1, dt * 14);
            player.char.update(dt, moving && player.y === 0, Math.min(1, len));
        }
        blob.position.set(player.x, 0.02, player.z);
        blob.scale.setScalar(1 - Math.min(0.5, player.y * 0.6));

        focus.lerp(lookTarget.set(player.x, 0, player.z), 1 - Math.exp(-dt * 6));
        camOffset.set(Math.sin(cam.yaw) * CAMERA_OFFSET.z, CAMERA_OFFSET.y, Math.cos(cam.yaw) * CAMERA_OFFSET.z).multiplyScalar(cam.zoom);
        camera.position.copy(focus).add(camOffset);
        camera.lookAt(focus.x, 0.6, focus.z);

        const action = currentAction();
        refreshActionButton(action);
        cursor.visible = action.idx !== undefined;
        if (cursor.visible) {
            cursor.position.set(tileVisuals[action.idx].g.position.x, 0.1, tileVisuals[action.idx].g.position.z);
            const color = CURSOR_COLORS[action.kind] || '#ffffff';
            cursorFill.material.color.set(color);
            cursorEdge.material.color.set(color);
            const pulse = 1 + Math.sin(time * 6) * 0.04;
            cursor.scale.set(pulse, 1, pulse);
            cursorFill.material.opacity = 0.22 + Math.sin(time * 6) * 0.08;
        }
        G.action = action;

        updateTiles(time);
        const night = updateDayNight();
        updateClock(night);
        if (fireflies.visible) fireflies.rotation.y += dt * 0.03;
        portal.rotation.z += dt * 0.4;
        sparks.forEach(s => {
            if (s.userData.life <= 0) { s.visible = false; return; }
            s.userData.life -= dt;
            s.userData.v.y -= s.userData.gravity * dt;
            s.position.addScaledVector(s.userData.v, dt);
            if (s.position.y < 0.05) { s.position.y = 0.05; s.userData.v.set(0, 0, 0); }
            s.rotation.y += s.userData.spin * dt;
        });
    };

    // ---------- Laço ----------
    let raf = 0;
    let last = performance.now();
    let frames = 0, fpsStart = last, slowSeconds = 0;
    const bench = { start: last, samples: [] };
    const loop = now => {
        raf = requestAnimationFrame(loop);
        if (document.hidden || rotateBlocked) { last = now; return; }
        if (!benchmarking && now - last < 1000 / preset.fps - 2) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        // Quadros acima de 200 ms indicam página em segundo plano (o navegador freia o desenho): não contam.
        if (benchmarking && now - bench.start > 800 && now - last < 200) bench.samples.push(now - last);
        last = now;
        if (settingsOpen && !benchmarking) return; // menus abertos: o jogo para de desenhar
        update(dt, now / 1000);
        renderer.render(scene, camera);

        frames++;
        if (now - fpsStart >= 1000) {
            fps = frames * 1000 / (now - fpsStart);
            frames = 0; fpsStart = now;
            $('fps').textContent = `${Math.round(fps)} fps · ${preset.label}`;
            if (!benchmarking && quality.pref === 'auto' && preset.id !== 'low') {
                // Abaixo de 5 fps é quase sempre página em segundo plano, não aparelho lento.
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
            const a = G.action;
            if (!a || a.disabled || !a.run) return;
            // Vira para o canteiro antes de agir.
            if (a.idx !== undefined) {
                const tp = tileVisuals[a.idx].g.position;
                const dx = tp.x - player.x, dz = tp.z - player.z, len = Math.hypot(dx, dz);
                if (len > 0.05) player.dir.set(dx / len, 0, dz / len);
            }
            a.run();
            player.char?.swing();
            persist();
            lastActionKey = '';
        },
        jump() {
            if (!player.char || player.y > 0 || settingsOpen) return;
            player.vy = JUMP_SPEED;
            player.y = 0.0001;
            if (preset.effects >= 1) burst({ x: player.x, z: player.z }, 'dust');
        },
        toggleSettings() { settingsOpen = !settingsOpen; renderSettings(); },
        setQuality(id) {
            if (id === 'auto') { quality = { pref: 'auto', resolved: null }; benchmarking = true; bench.start = performance.now(); bench.samples = []; setPreset('medium'); toast('Medindo o desempenho…'); return; }
            if (!QUALITY_PRESETS[id]) return;
            quality = { pref: id, resolved: id };
            benchmarking = false;
            setPreset(id);
        },
        toggleFast() { save.fast = !save.fast; persist(); renderSettings(); },
        shiftClock() {
            save.shift = ((save.shift || 0) + 5 * 60 * 1000) % (20 * 60 * 1000);
            persist();
            updateClock(updateDayNight());
            renderer.render(scene, camera);
            toast(`Relógio do jogo: ${recantoClockLabel(clockNow())}`);
        },
        remakeCharacter() { save.look = null; persist(); settingsOpen = false; renderSettings(); showChooser(); },
        resetFarm() { save.tiles.forEach(t => { t.s = 'grass'; t.w = 0; }); save.harvest = 0; save.coins = 0; updateCoins(); persist(); toast('Canteiro limpo'); },
        chooseBody(body) {
            save.look = lookFromAvatar(avatarCharacter, body);
            persist();
            setCharacter(save.look);
            $('chooser').classList.add('is-hidden');
            lastActionKey = '';
        },
        close() {
            cancelAnimationFrame(raf);
            closeRecantoShowcase();
            clearTimeout(toastTimer);
            clearTimeout(saveTimer);
            try { localStorage.setItem(storageKey(uid), JSON.stringify(save)); } catch (_) {}
            resizeObserver.disconnect();
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            canvasHost.removeEventListener('pointerdown', onCamDown);
            canvasHost.removeEventListener('pointermove', onCamMove);
            canvasHost.removeEventListener('pointerup', onCamUp);
            canvasHost.removeEventListener('pointercancel', onCamUp);
            canvasHost.removeEventListener('wheel', onWheel);
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
            player.char?.dispose();
            scene.traverse(o => {
                o.geometry?.dispose?.();
                if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map?.dispose?.(); m.dispose(); });
            });
            renderer.dispose();
            root.remove();
            document.body.classList.remove('recanto-open');
            G = null;
            onClose?.();
        }
    };

    // Só no `npm run dev`: posiciona o personagem nos testes automáticos (some do build de produção).
    if (import.meta.env.DEV) {
        G.debugPlace = (x, z, dx = 0, dz = -1) => { player.x = x; player.z = z; player.dir.set(dx, 0, dz).normalize(); };
        G.debugState = () => ({ x: player.x, z: player.z, action: G.action && { kind: G.action.kind, label: G.action.label, idx: G.action.idx } });
        window.__recanto = G;
    }

    updateCoins();
    if (save.look) setCharacter(save.look); else showChooser();
    camera.position.set(player.x, 0, player.z).add(CAMERA_OFFSET);
    if (benchmarking) toast('Medindo o desempenho…');
    raf = requestAnimationFrame(loop);
    return G;
}

// Funções chamadas pelo HUD (data-click).
window.recantoClose = () => G?.close();
window.recantoAction = () => G?.doAction();
window.recantoJump = () => G?.jump();
window.recantoToggleSettings = () => G?.toggleSettings();
window.recantoSetQuality = id => G?.setQuality(id);
window.recantoToggleFast = () => G?.toggleFast();
window.recantoShiftClock = () => G?.shiftClock();
window.recantoOpenShowcase = () => { if (!G) return; G.toggleSettings(); openRecantoShowcase(); };
window.recantoToggleFullscreen = () => toggleRecantoFullscreen();
window.recantoRemakeCharacter = () => G?.remakeCharacter();
window.recantoResetFarm = () => G?.resetFarm();
window.recantoChooseBody = body => G?.chooseBody(body);

export function startRecanto(options) {
    if (G) return G;
    return createGame(options);
}
