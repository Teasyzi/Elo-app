// O segredo do Recanto dentro da fazenda: a árvore, o fio no chão, a faísca, as pétalas, o Nó, a sala e a câmera dos momentos
// da história. Aqui só tem o que se vê. Quem decide o que acontece é o segredo.js.
import * as THREE from 'three';
import { TREE_RADIUS, createTree } from './segredo-arvore.js';
import { createNo } from './segredo-no.js';
import { createRoom } from './segredo-sala.js';
import { CLIPS, POSES, ROOM, THREAD, TREE, poseFor, shake } from './segredo-momentos.js';
import { V, clamp, glow, mix, smooth } from './segredo-pecas.js';

// Bosque atrás da árvore, com as árvores do próprio jogo: [modelo, x, z, altura].
const GROVE = [['Pine_2', 7.4, -17.5, 5.4], ['CommonTree_3', 9.6, -19.8, 5.2], ['CommonTree_1', 11.7, -22, 5.8], ['Pine_1', 14.2, -21, 6.4], ['CommonTree_4', 17, -21.6, 5.4], ['Pine_3', 19.6, -19.6, 5.8],
    ['CommonTree_2', 21.8, -17.4, 5], ['Bush_Common', 10.2, -13.6, 1], ['Bush_Common_Flowers', 18.4, -12.4, 1], ['Rock_Medium_1', 17.7, -10.9, 0.55], ['Rock_Medium_3', 10.9, -11.6, 0.45], ['CommonTree_5', 24, -14.5, 5.2], ['Pine_2', 4.8, -20.5, 5.6]];
// O que é sorteado no resto da fazenda não cai em cima da árvore, do fio nem na frente da câmera dos momentos.
export const nearTree = (x, z, pad = 0) => Math.hypot(x - TREE.x, z - TREE.z) < 5.2 + pad || (Math.abs(x - TREE.x) < 2.6 + pad && z > TREE.z && z < 3.4 + pad)
    || TRAIL.some(p => Math.hypot(x - p.x, z - p.z) < 0.7 + pad);
const TRAIL = THREAD.getPoints(40);
// Os enfeites da pessoa só não podem ficar no tronco e na frente da porta.
export const TREE_AREA = { minX: TREE.x - 2.2, maxX: TREE.x + 2.2, minZ: TREE.z - 2.2, maxZ: -3.2 };

// Onde o Nó fica: na porta quando ela abre, mais perto quando conversa, do lado de fora com a árvore acordada, e na sala.
const PLACES = {
    porta: { at: [14.2, 0.08, -7.55], turn: -0.12, size: 1.25 },
    perto: { at: [14.2, 0.08, -7.4], turn: -0.15, size: 1.25 },
    fora: { at: [13.3, 0, -3.75], turn: 0.05, size: 1.15 },
    sala: { at: [ROOM.x - 0.35, 0.03, ROOM.z - 1.35], turn: 0.5, size: 1.2 }
};
// A árvore parada em cada momento da história (ver tree.state em segredo-arvore.js).
const RESTS = {
    dorme: { light: 0.06, thread: 0.35 },
    bate: { light: 1, thread: 0.8, magic: 0.12 },
    aberta: { light: 1, thread: 0.9, magic: 0.12 },
    acordada: { crown: 1, light: 1, thread: 0.8, lanterns: 1.2, magic: 0.5 }
};
const GLIDE = 0.7; // segundos para a câmera ir de um lugar ao outro

export function createSecretScene({ scene, colliders = [] }) {
    const set = {}, no = createNo(), noWall = { type: 'circle', x: 0, z: 0, r: -9 };
    const sparks = [0, 1, 2, 3].map(i => { const s = glow(1.5 - i * 0.3, i ? '#ff8f6b' : '#ffe08a', 1 - i * 0.2); s.visible = false; return s; });
    let tree = null, room = null, petals = null, thread = null, stage = 'dorme', grown = 0, night = false, painted = '';
    let clip = null, still = null, day = null, dayWas = 0, dayOn = 0, camera0 = null, glide = 1, over = false, baseFov = 0, spare = [];
    let knocks = [], runs = [], doorAt = 0, doorWant = 0, bowAt = 0, bowWant = 0, place = null, noSize = 0, joy = 0;
    no.group.visible = false;
    scene.add(no.group, ...sparks);
    colliders.push(noWall);

    // ---------- Montar ----------
    // leaves: as copas das árvores do jogo; plant(nome, lista): planta um lote de modelos do jogo.
    set.build = ({ leaves, plant }) => {
        if (tree) return;
        tree = set.tree = createTree({ leaves });
        tree.group.position.set(TREE.x, 0, TREE.z);
        thread = new THREE.Mesh(new THREE.TubeGeometry(THREAD, 220, 0.04, 6, false), tree.red);
        thread.receiveShadow = true;
        // A câmera do jogo desvia do tronco por este cilindro, que não aparece: conferir a árvore inteira a cada quadro pesaria.
        const core = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.6, 4.4, 14).translate(0, 2.2, 0), new THREE.MeshBasicMaterial({ visible: false }));
        core.position.set(TREE.x, 0, TREE.z); core.userData.unseen = true;
        [...tree.meshes, thread].forEach(m => { m.userData.glass = true; m.userData.castsShadow = m.castShadow; });
        petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 7).scale(1, 0.6, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 90);
        const tint = new THREE.Color();
        for (let i = 0; i < 90; i++) petals.setColorAt(i, tint.set(['#ffc1d3', '#ff9dba', '#ffe0ea'][i % 3]));
        petals.frustumCulled = false; petals.visible = false;
        scene.add(tree.group, thread, core, petals);
        colliders.push({ type: 'circle', x: TREE.x, z: TREE.z, r: TREE_RADIUS });
        const lots = new Map();
        GROVE.forEach(([name, x, z, height], i) => { if (!lots.has(name)) lots.set(name, []); lots.get(name).push({ x, z, height, rotY: i * 1.7 }); });
        lots.forEach((items, name) => plant(name, items));
        painted = '';
    };
    // Sombra da árvore: só no nível em que o cenário também faz sombra.
    set.shadows = on => tree && [...tree.meshes, thread].forEach(m => { m.castShadow = on && m.userData.castsShadow; });

    // ---------- Como a árvore fica entre um momento e outro ----------
    // grown (0 a 1): quanto da primeira colheita já foi, o que acende o fio aos poucos.
    set.rest = (name, k = 0) => {
        stage = name; grown = k;
        doorAt = doorWant = name === 'aberta' || name === 'acordada' ? 1 : 0;
        bowAt = bowWant = 0; painted = '';
    };
    const paintRest = () => {
        const rest = RESTS[stage], shine = stage === 'dorme' ? mix(rest.thread, 0.8, grown) : rest.thread, magic = stage === 'acordada' ? (night ? 0.8 : 0.22) : rest.magic ?? 0.12;
        const key = `${stage}|${shine}|${magic}`;
        if (key === painted) return;
        painted = key;
        tree.state({ ...rest, thread: shine, magic });
        tree.eyes(false);
    };

    // ---------- Câmera ----------
    const aim = new THREE.PerspectiveCamera(), wantAt = new THREE.Vector3(), wantTurn = new THREE.Quaternion();
    const hold = cut => { glide = cut ? 1 : 0; camera0 = null; over = true; };
    // pose(nome): a câmera vai até lá e fica. pose(null): volta para quem joga. day: hora do dia enquanto isso (0 a 1).
    set.pose = (name, { day: hour = null, cut = false } = {}) => {
        clip = null; day = hour;
        if (!name && !over) return;
        still = name ? POSES[name] : null;
        hold(cut);
        if (!name) { sparks.forEach(s => { s.visible = false; }); painted = ''; }
    };
    // Um momento em movimento. No fim (ou ao pular) a câmera fica na última posição e onEnd é chamado.
    set.play = (name, { onKnock, onEnd, cut = false } = {}) => {
        const c = CLIPS[name];
        clip = { ...c, name, t: 0, frame: c.at(0), heard: 0, onKnock, onEnd };
        still = null; hold(cut);
        if (name === 'wake') tree.crown.visible = true;
        if (clip.frame.day !== undefined) day = clip.frame.day;
    };
    const finish = () => {
        const done = clip, last = done.at(done.seconds);
        clip = null; still = { from: last.from, to: last.to, fov: last.fov }; painted = '';
        if (last.day !== undefined) day = last.day;
        if (done.name === 'spark') { stage = 'bate'; sparks.forEach(s => { s.visible = false; }); }
        if (done.name === 'wake') stage = 'acordada';
        done.onEnd?.();
    };
    set.skip = () => { if (clip) { glide = 1; finish(); } };
    // Depois da câmera do jogo, a cada quadro: leva a lente até onde a história pede e traz de volta.
    set.film = (camera, dt) => {
        if (!over) return;
        const want = clip ? clip.frame : still;
        if (!camera0) {
            if (!baseFov) baseFov = camera.fov;
            camera0 = { at: (set.lens?.at || camera.position).clone(), turn: (set.lens?.turn || camera.quaternion).clone(), fov: set.lens?.fov || camera.fov };
        }
        if (want) {
            const p = poseFor(want, camera.aspect);
            aim.position.set(...p.from); aim.lookAt(...p.to);
            wantAt.copy(aim.position); wantTurn.copy(aim.quaternion).normalize(); aim.fov = p.fov;
        } else { wantAt.copy(camera.position); wantTurn.copy(camera.quaternion); aim.fov = baseFov = camera.aspect < 1 ? 46 : 38; }
        glide = Math.min(1, glide + dt / GLIDE);
        const k = smooth(0, 1, glide);
        camera.position.lerpVectors(camera0.at, wantAt, k);
        camera.quaternion.slerpQuaternions(camera0.turn, wantTurn, k);
        camera.fov = mix(camera0.fov, aim.fov, k);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(); // a tela pergunta neste mesmo quadro onde a porta está
        set.lens = { at: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov };
        if (!want && glide >= 1) { over = false; camera0 = set.lens = null; baseFov = 0; }
    };
    // A hora do dia que a história pede, misturada com a do jogo para não mudar de uma vez.
    set.dayAt = real => (dayOn > 0 ? mix(real, dayWas, smooth(0, 1, dayOn)) : real);

    // ---------- Porta, Nó e sala ----------
    set.knock = () => { knocks.push(0); };
    set.eyes = on => tree?.eyes(on);
    set.loosen = k => { bowWant = k; };
    set.openDoor = () => { doorWant = 1; };
    set.spark = () => { if (tree && !clip) runs.push(0); };
    // showNo(lugar): o Nó aparece ali. Da porta para perto ele só dá um passo; nos outros lugares ele cresce de novo. mood: 0 a 1, alegria.
    set.showNo = (name, mood = 0) => {
        joy = mood;
        if (name && name !== place) {
            const p = PLACES[name], stays = [name, place].every(at => at === 'porta' || at === 'perto');
            if (!stays) noSize = 0;
            no.group.position.set(...p.at); no.group.rotation.y = p.turn; no.group.userData.size = p.size;
        }
        place = name;
    };
    set.enter = on => {
        if (on && !room) { room = set.room = createRoom(); room.group.position.set(ROOM.x, 0, ROOM.z); scene.add(room.group); }
        if (!room || room.group.visible === on && spare.length) return;
        // Com outro número de luzes, a placa de vídeo refaz todas as pinturas e o jogo trava: a sala usa a vez de luzes da fazenda.
        spare.forEach(l => { l.visible = true; }); spare = [];
        room.group.visible = false;
        if (on) scene.traverseVisible(o => { if (o.isPointLight && spare.length < room.lights.length) spare.push(o); });
        spare.forEach(l => { l.visible = false; });
        room.group.visible = on;
    };
    set.point = name => { const [x, y, z] = room.points[name]; return V(ROOM.x + x, y, ROOM.z + z); };

    const fall = (time, k) => {
        petals.visible = k > 0.01;
        if (!petals.visible) return;
        const m = new THREE.Matrix4(), at = V(0, 0, 0), turn = new THREE.Quaternion(), e = new THREE.Euler(), size = V(1, 1, 1);
        for (let i = 0; i < 90; i++) {
            const a = i * 2.399, r = 1.2 + (i * 37 % 100) / 100 * 5.2, h = (i * 61 % 100) / 100, v = 0.5 + (i * 23 % 100) / 200;
            at.set(TREE.x + Math.sin(a + time * 0.3) * r, Math.max(0.04, 8.4 - ((h * 9 + time * v * 1.5) % 8.6)), -8.6 + Math.cos(a + time * 0.25) * r);
            m.compose(at, turn.setFromEuler(e.set(time * 2 + i, time * 1.4 + i * 2, i)), size.setScalar(k > h ? 1 : 0.0001));
            petals.setMatrixAt(i, m);
        }
        petals.instanceMatrix.needsUpdate = true;
    };
    const runTo = (list, k) => list.forEach((s, i) => { s.visible = k > 0 && k < 1.05; if (s.visible) { THREAD.getPointAt(clamp(k - i * 0.02), s.position); s.position.y += 0.22; } });

    // near: a pessoa está perto da árvore (as pétalas só caem para quem vê).
    set.update = (dt, time, { night: dark = night, near = true } = {}) => {
        if (!tree) return;
        night = dark;
        if (clip) {
            clip.t = Math.min(clip.seconds, clip.t + dt);
            clip.frame = clip.at(clip.t);
            tree.state(clip.frame.tree);
            if (clip.frame.day !== undefined) day = clip.frame.day;
            if (clip.frame.run !== undefined) runTo(sparks, clip.frame.run);
            const heard = (clip.knocks || []).filter(at => at <= clip.t).length;
            while (clip.heard < heard) { clip.heard++; knocks.push(0); clip.onKnock?.(); }
        } else {
            paintRest();
            if (stage === 'bate' || stage === 'aberta') tree.lights.door.intensity = 5 + 0.45 * Math.sin(time * 7) + 0.3 * Math.sin(time * 11.3);
            runs = runs.map(k => k + dt / 1.1).filter(k => k < 1.05);
            runTo(sparks, runs.length ? runs[0] ** 1.5 : 0);
        }
        knocks = knocks.map(t => t + dt).filter(t => t < 0.24);
        tree.open.value = clamp(tree.open.value + (over ? -dt : dt) / GLIDE); // na câmera da história a copa fica inteira
        tree.shake(knocks.length ? shake(knocks.at(-1), [0]) : 0);
        doorAt += Math.sign(doorWant - doorAt) * Math.min(Math.abs(doorWant - doorAt), dt / 1.3);
        bowAt = mix(bowAt, bowWant, 1 - Math.exp(-dt * 6));
        tree.door(smooth(0, 1, doorAt)); tree.bow(bowAt);
        dayOn = clamp(dayOn + (day === null ? -dt : dt) / GLIDE);
        if (day !== null) dayWas = day;
        fall(time, clip?.name === 'wake' ? clip.frame.petals : stage === 'acordada' && near && !set.inside ? 0.7 : 0);
        // O Nó cresce ao aparecer e encolhe ao sumir.
        noSize = clamp(noSize + (place ? dt : -dt) / 0.35);
        no.group.visible = noSize > 0.01;
        if (no.group.visible) { no.group.scale.setScalar((no.group.userData.size || 1.2) * (smooth(0, 1, noSize) * (1 + 0.25 * Math.sin(noSize * Math.PI)))); no.update(dt, time, joy); }
        noWall.r = place === 'fora' ? 0.3 : -9; noWall.x = PLACES.fora.at[0]; noWall.z = PLACES.fora.at[2];
        if (room?.group.visible) room.update(time);
        if (clip && clip.t >= clip.seconds) finish();
    };
    Object.defineProperties(set, {
        busy: { get: () => !!clip }, filming: { get: () => over }, held: { get: () => !!(clip || still) }, clip: { get: () => clip?.name || '' },
        stage: { get: () => stage }, ready: { get: () => !!tree }, inside: { get: () => !!room?.group.visible }, place: { get: () => place }
    });
    return Object.assign(set, { no, sparks });
}
