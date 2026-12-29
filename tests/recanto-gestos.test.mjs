// Gestos do casal: abraço, beijo, dança e mãos dadas.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { liveGesture, liveMessage, isLiveEmote, LIVE_VERSION } from '../shared/recanto-live.js';
import { createPairGestures } from '../src/recanto/live-gestures.js';
import { DANCE_LOOP, DANCE_START, HAND_SPACING, PAIR_SECONDS, danceAt, handSlot, pairPath, pairSlots } from '../src/recanto/pair-motion.js';
import { createCouple } from '../src/recanto/couple.js';
import { PAIR_ENERGY, migrateFarmState, newFarmState, pairGain } from '../src/recanto/farm-model.js';

const members = ['ana', 'beto'];
const point = { t: 'p', place: 'f:ana', area: 'outside', x: 0, y: 0, z: 0, yaw: 3.1, motion: 'idle' };
const start = [{ x: 0, z: 0, yaw: 0 }, { x: -1.6, z: 0.7, yaw: 1 }];
const apart = ([a, b]) => Math.hypot(a.x - b.x, a.z - b.z);
const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const facing = (a, b) => turned(a.yaw, Math.atan2(b.x - a.x, b.z - a.z));

// ---------- Movimento ----------
test('todo gesto parte de onde cada um está, sem pulo', () => {
    for (const kind of ['hug', 'kiss', 'dance']) {
        const slots = pairSlots(kind, start, 0);
        slots.forEach((slot, i) => {
            assert.ok(Math.hypot(slot.x - start[i].x, slot.z - start[i].z) < 1e-9, kind);
            assert.ok(turned(slot.yaw, start[i].yaw) < 1e-9, kind);
            assert.equal(slot.lift, 0);
        });
    }
});

test('nenhum gesto dá saltos entre dois quadros', () => {
    for (const kind of ['hug', 'kiss', 'dance']) {
        let last = pairSlots(kind, start, 0);
        for (let t = 1 / 60; t < (PAIR_SECONDS[kind] ?? 0.8 + DANCE_LOOP * 2.2); t += 1 / 60) {
            const now = pairSlots(kind, start, t);
            now.forEach((slot, i) => {
                assert.ok(Math.hypot(slot.x - last[i].x, slot.z - last[i].z) < 0.06, `${kind} ${i} em ${t.toFixed(2)}`);
                assert.ok(turned(slot.yaw, last[i].yaw) < 0.3, `${kind} ${i} girou em ${t.toFixed(2)}`);
            });
            last = now;
        }
    }
});

test('no abraço e no beijo os dois ficam de frente, encostam e depois abrem espaço', () => {
    for (const [kind, touch, middle] of [['hug', 0.31, 2], ['kiss', 0.665, 2.2]]) {
        const close = pairSlots(kind, start, middle);
        assert.ok(Math.abs((close[1].x - close[0].x) * Math.sin(close[0].yaw) + (close[1].z - close[0].z) * Math.cos(close[0].yaw) - touch) < 0.02, kind);
        assert.ok(turned(close[0].yaw, close[1].yaw + Math.PI) < 1e-6);
        const end = pairSlots(kind, start, PAIR_SECONDS[kind]);
        assert.ok(apart(end) > 0.75, kind);
        assert.ok(!end[0].walk && !end[1].walk);
    }
});

test('dois bonecos no mesmo ponto ainda acham um lado para o abraço', () => {
    const same = [{ x: 3, z: 3, yaw: 2 }, { x: 3, z: 3, yaw: 0 }];
    const slots = pairSlots('hug', same, 2);
    assert.ok(apart(slots) > 0.3);
    assert.ok(slots.every(slot => [slot.x, slot.z, slot.yaw].every(Number.isFinite)));
});

test('na dança cada volta tem um dos dois girando, e quem convidou gira primeiro', () => {
    const middle = DANCE_START + 5;
    assert.equal(danceAt(middle).spinner, 0);
    assert.equal(danceAt(middle + DANCE_LOOP).spinner, 1);
    assert.equal(danceAt(middle + DANCE_LOOP * 2).spinner, 0);
    const [first, second] = pairSlots('dance', start, middle), [a, b] = pairSlots('dance', start, middle + DANCE_LOOP);
    assert.ok(facing(first, second) > 0.5 && facing(second, first) < 1e-6);
    assert.ok(facing(a, b) < 1e-6 && facing(b, a) > 0.5);
    // Quem segura quem só troca com as mãos soltas, e quem gira só troca com as mãos dadas.
    for (let t = DANCE_START, last = danceAt(t); t < DANCE_START + DANCE_LOOP * 3; t += 0.01) {
        const now = danceAt(t);
        if (now.holder !== last.holder) assert.ok(now.loose > 0.999);
        if (now.spinner !== last.spinner) assert.ok(now.loose < 0.001);
        last = now;
    }
});

test('na dança os dois giram juntos, sempre com espaço entre eles', () => {
    const quarter = pairSlots('dance', start, DANCE_START + 1), later = pairSlots('dance', start, DANCE_START + 2);
    assert.ok(turned(quarter[0].yaw, later[0].yaw) > 1);
    for (let t = 1; t < 20; t += 0.1) assert.ok(apart(pairSlots('dance', start, t)) > 0.49);
});

test('o caminho do gesto serve para conferir se cabe no lugar', () => {
    for (const kind of ['hug', 'kiss', 'dance']) {
        const paths = pairPath(kind, start);
        assert.equal(paths.length, 2);
        paths.forEach((path, i) => {
            assert.ok(Math.hypot(path[0].x - start[i].x, path[0].z - start[i].z) < 1e-9);
            for (let n = 1; n < path.length; n++) assert.ok(Math.hypot(path[n].x - path[n - 1].x, path[n].z - path[n - 1].z) < 0.3);
        });
    }
    assert.deepEqual(pairPath('hands', start), [[], []]);
});

test('a posição de mãos dadas gira com quem guia sem ficar para trás', () => {
    for (const side of [-1, 1]) {
        for (const yaw of [0, Math.PI / 2, Math.PI, -2.4]) {
            const leader = { x: -4.4, z: 6, yaw };
            const follower = handSlot(leader, side);
            const dx = follower.x - leader.x, dz = follower.z - leader.z;
            assert.ok(Math.abs(Math.hypot(dx, dz) - HAND_SPACING) < 1e-9);
            assert.ok(Math.abs(Math.sin(yaw) * dx + Math.cos(yaw) * dz) < 1e-9);
            assert.equal(follower.yaw, yaw);
        }
    }
});

// ---------- Mensagens ----------
test('o protocolo conhece os quatro gestos e só leva o lugar combinado na aceitação', () => {
    const base = { id: 'g1', place: 'f:ana', area: 'outside' }, at = [0, 0, 1, 0.5];
    for (const kind of ['hug', 'kiss', 'dance', 'hands']) {
        assert.deepEqual(liveMessage({ t: 'g', ...base, kind, step: 'ask', at, extra: 1 }, members), { t: 'g', ...base, kind, step: 'ask' });
        assert.deepEqual(liveMessage({ t: 'g', ...base, kind, step: 'yes', at }, members), { t: 'g', ...base, kind, step: 'yes', at });
    }
    for (const wrong of [undefined, [0, 0, 1], [0, 0, 1, Infinity], [0, 0, 1, '2'], [0, 0, 1, 9999], [0, 0, 1, 2, 3]]) {
        assert.equal(liveGesture({ ...base, kind: 'hug', step: 'yes', at: wrong }), null);
    }
    assert.equal(liveMessage({ t: 'g', ...base, kind: 'tapa', step: 'ask' }, members), null);
    assert.equal(liveMessage({ t: 'g', ...base, place: 'f:intruso', kind: 'hug', step: 'ask' }, members), null);
});

test('cada aparelho avisa se já conhece os gestos, e os emotes de uma pessoa só seguem desligados', () => {
    const hello = { t: 'oi', place: 'v', v: LIVE_VERSION, look: {} };
    assert.equal(liveMessage({ ...hello, gestures: true }, members).gestures, true);
    assert.equal('gestures' in liveMessage(hello, members), false);
    assert.equal('gestures' in liveMessage({ ...hello, gestures: 'sim' }, members), false);
    assert.equal(isLiveEmote({ t: 'g', kind: 'hug' }), false);
    assert.equal(isLiveEmote({ t: 'a', name: 'Dance' }), true);
});

// ---------- Convite ----------
const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
function couple({ first = {}, second = {}, updated = true, fits = () => true } = {}) {
    const player = (name, position) => {
        const listeners = new Set(), notices = [], ended = [];
        const state = { connected: true, active: true, position: null, profile: { gestures: updated } };
        const live = { state, listen(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
        const one = { position, live, notices, ended, busy: false, receive(message) { for (const fn of listeners) fn(state, message); } };
        one.gestures = createPairGestures({
            live, position: () => one.position, onChange() {}, notice: text => notices.push(text), name: () => name,
            busy: () => one.busy, fits, onEnd: (kind, seconds) => ended.push([kind, seconds])
        });
        return one;
    };
    // Cada um vê o nome do outro.
    const ana = player('Beto', { ...point, ...first }), beto = player('Ana', { ...point, x: 1, ...second });
    for (const [local, other] of [[ana, beto], [beto, ana]]) {
        local.live.state.position = other.position;
        local.live.gesture = message => {
            const wire = liveMessage(JSON.parse(JSON.stringify(message)), members);
            assert.ok(wire, 'o servidor deve aceitar a mensagem enviada: ' + JSON.stringify(message));
            queueMicrotask(() => other.receive(wire));
            return true;
        };
    }
    return { ana, beto, dispose() { ana.gestures.dispose(); beto.gestures.dispose(); } };
}

test('dois clientes pedem, aceitam e encerram os quatro gestos', async () => {
    const { ana, beto, dispose } = couple();
    try {
        for (const kind of ['hug', 'kiss', 'hands', 'dance']) {
            ana.gestures.ask(kind);
            await settle();
            assert.equal(beto.gestures.offer?.incoming, true);
            assert.equal(beto.gestures.offer.kind, kind);
            beto.gestures.accept();
            await settle();
            for (const [one, leader] of [[ana, true], [beto, false]]) {
                assert.equal(one.gestures.current?.kind, kind);
                assert.equal(one.gestures.current.leader, leader);
            }
            assert.deepEqual(ana.gestures.current.start.map(({ x, z }) => [x, z]), [[0, 0], [1, 0]], 'quem convidou vem primeiro');
            assert.deepEqual(ana.gestures.current.start, beto.gestures.current.start);
            beto.gestures.release();
            await settle();
            assert.equal(ana.gestures.current, null);
            assert.equal(beto.gestures.current, null);
        }
        assert.deepEqual([ana.notices, beto.notices], [[], []]);
    } finally { dispose(); }
});

test('se quem convidou andou antes da resposta, os dois usam o lugar combinado por quem aceitou', async () => {
    const { ana, beto, dispose } = couple();
    try {
        ana.gestures.ask('hug');
        await settle();
        ana.position = { ...ana.position, x: -0.4 };
        beto.gestures.accept();
        await settle();
        assert.deepEqual(ana.gestures.current.start, beto.gestures.current.start);
        assert.equal(ana.gestures.current.start[0].x, 0);
    } finally { dispose(); }
});

test('abraço e beijo terminam sozinhos nos dois aparelhos; dança e mãos dadas esperam alguém parar', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const { ana, beto, dispose } = couple();
    try {
        for (const kind of ['hug', 'kiss', 'dance', 'hands']) {
            ana.gestures.ask(kind);
            await settle();
            beto.gestures.accept();
            await settle();
            mock.timers.tick(5000);
            await settle();
            const over = kind in PAIR_SECONDS;
            assert.equal(ana.gestures.current === null, over, kind);
            assert.equal(beto.gestures.current === null, over, kind);
            ana.gestures.release();
            await settle();
        }
        assert.deepEqual(ana.ended.map(([kind]) => kind), ['hug', 'kiss', 'dance', 'hands']);
        assert.deepEqual(beto.ended.map(([kind]) => kind), ['hug', 'kiss', 'dance', 'hands']);
    } finally { dispose(); mock.timers.reset(); }
});

test('recusar avisa quem convidou, e desistir não avisa ninguém', async () => {
    const { ana, beto, dispose } = couple();
    try {
        ana.gestures.ask('kiss');
        await settle();
        beto.gestures.release();
        await settle();
        assert.equal(ana.gestures.offer, null);
        assert.deepEqual(ana.notices, ['Beto não pôde aceitar agora.']);
        ana.gestures.ask('kiss');
        await settle();
        ana.gestures.release();
        await settle();
        assert.equal(beto.gestures.offer, null);
        assert.deepEqual(beto.notices, []);
        assert.deepEqual([ana.ended, beto.ended], [[], []], 'convite não é gesto');
    } finally { dispose(); }
});

test('o convite some em 12 segundos, e uma resposta atrasada não deixa ninguém abraçando sozinho', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const { ana, beto, dispose } = couple();
    try {
        ana.gestures.ask('hug');
        await settle();
        mock.timers.tick(11900);
        assert.ok(ana.gestures.offer && beto.gestures.offer);
        mock.timers.tick(200);
        assert.equal(beto.gestures.offer, null);
        mock.timers.tick(3000);
        assert.equal(ana.gestures.offer, null);
        assert.deepEqual(ana.notices, ['Beto não respondeu ao convite.']);
        // A resposta de um convite que já não existe aqui.
        beto.gestures.release();
        let answer = null;
        const send = ana.live.gesture;
        ana.live.gesture = message => { answer = message; return send(message); };
        ana.receive(liveMessage({ t: 'g', id: 'velho', kind: 'hug', step: 'yes', place: 'f:ana', area: 'outside', at: [0, 0, 1, 0] }, members));
        assert.equal(ana.gestures.current, null);
        assert.deepEqual([answer?.id, answer?.step], ['velho', 'end']);
    } finally { dispose(); mock.timers.reset(); }
});

test('o gesto pede os dois de pé, perto, com o Elo atualizado e com espaço', async () => {
    const cases = [
        [{ second: { x: 4 } }, 'Fiquem de pé e perto um do outro.'],
        [{ second: { motion: 'sit' } }, 'Fiquem de pé e perto um do outro.'],
        [{ updated: false }, 'Beto precisa atualizar o Elo para os gestos a dois.'],
        [{ fits: () => false }, 'Aqui não cabe. Procurem um lugar mais aberto.']
    ];
    for (const [setup, text] of cases) {
        const { ana, beto, dispose } = couple(setup);
        ana.gestures.ask('hug');
        await settle();
        assert.deepEqual(ana.notices, [text]);
        assert.equal(ana.gestures.offer, null);
        assert.equal(beto.gestures.offer, null);
        dispose();
    }
});

test('com uma janela aberta o convite espera, e aceitar só vale com a tela livre', async () => {
    const { ana, beto, dispose } = couple();
    try {
        beto.busy = true;
        ana.gestures.ask('hug');
        await settle();
        assert.equal(beto.gestures.offer?.incoming, true);
        assert.equal(beto.gestures.nearby, false);
        beto.busy = false;
        beto.gestures.accept();
        await settle();
        assert.equal(ana.gestures.current?.kind, 'hug');
    } finally { dispose(); }
});

// ---------- Energia ----------
test('o primeiro gesto do dia rende energia uma vez, e a energia cheia guarda o bônus', () => {
    assert.equal(PAIR_ENERGY, 20);
    assert.equal(pairGain({}, 100, 55, 100), 20);
    assert.equal(pairGain({}, 100, 92, 100), 8);
    assert.equal(pairGain({}, 100, 100, 100), 0);
    assert.equal(pairGain({ paired: 100 }, 100, 10, 100), 0);
    assert.equal(pairGain({ paired: 100 }, 101, 10, 100), 20);
});

test('o dia do último gesto fica gravado na fazenda e valor estranho é descartado', () => {
    const farm = newFarmState();
    assert.equal('paired' in migrateFarmState(farm).stats, false);
    farm.stats.paired = 20816;
    assert.equal(migrateFarmState(JSON.parse(JSON.stringify(farm))).stats.paired, 20816);
    farm.stats.paired = 'ontem';
    assert.equal('paired' in migrateFarmState(farm).stats, false);
});

// ---------- Poses ----------
const { Bone, Group, Vector3 } = await import('three');
const { createPartnerArms, poseCouple } = await import('../src/recanto/partner-pose.js');

// Um boneco simples com os ossos que as poses usam, nas medidas aproximadas do boneco do Elo.
function doll({ x, z, yaw, lift = 0 }) {
    const bones = new Map(), group = new Group();
    const add = (name, parent, px, py) => {
        const bone = new Bone();
        bone.name = name;
        bone.position.set(px, py, 0);
        (parent ? bones.get(parent) : group).add(bone);
        bones.set(name, bone);
    };
    add('Hips', null, 0, 0.5); add('Abdomen', 'Hips', 0, 0.1); add('Chest', 'Abdomen', 0, 0.16); add('Head', 'Chest', 0, 0.2);
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
        add('UpperArm' + side, 'Chest', 0.13 * sign, 0.12); add('LowerArm' + side, 'UpperArm' + side, 0, -0.17); add('Wrist' + side, 'LowerArm' + side, 0, -0.17);
        add('UpperLeg' + side, 'Hips', 0.08 * sign, 0); add('LowerLeg' + side, 'UpperLeg' + side, 0, -0.24);
    }
    group.position.set(x, lift, z);
    group.rotation.y = yaw;
    group.updateMatrixWorld(true);
    const arms = createPartnerArms(bones), faces = [];
    return {
        group, bones, arms, faces, reachPartner: arms.reach, turnPartner: arms.turn, face: { express: mode => faces.push(mode) },
        at: name => bones.get(name).getWorldPosition(new Vector3()),
        rest: () => [...bones.values()].every(bone => Math.abs(Math.abs(bone.quaternion.w) - 1) < 1e-6)
    };
}
const scene = (kind, t, extra = {}) => {
    const slots = pairSlots(kind, start, t), dolls = slots.map(doll);
    dolls.forEach((one, i) => poseCouple(one, { kind, t, ...extra }, { ...slots[i], y: slots[i].lift }, { ...slots[1 - i], y: slots[1 - i].lift }, !i));
    return { slots, dolls };
};

test('os braços só saem do lugar durante o gesto e voltam ao normal no fim', () => {
    for (const kind of ['hug', 'kiss']) {
        assert.ok(scene(kind, 0).dolls.every(one => one.rest()), kind + ' no começo');
        assert.ok(scene(kind, 2).dolls.every(one => !one.rest()), kind + ' no meio');
        assert.ok(scene(kind, PAIR_SECONDS[kind]).dolls.every(one => one.rest()), kind + ' no fim');
    }
    assert.ok(scene('dance', 3, { weight: 0 }).dolls.every(one => one.rest()), 'gesto interrompido solta os braços');
    const { dolls: [one] } = scene('hug', 2);
    one.arms.reset();
    assert.ok(one.rest(), 'reset devolve a pose da animação');
});

test('no abraço as mãos chegam às costas do par, e os dois fecham os olhos', () => {
    const { slots, dolls } = scene('hug', 2);
    dolls.forEach((one, i) => {
        const other = slots[1 - i];
        for (const side of ['L', 'R']) {
            const hand = one.at('Wrist' + side), behind = (hand.x - other.x) * Math.sin(other.yaw) + (hand.z - other.z) * Math.cos(other.yaw);
            assert.ok(behind < 0.02, `mão ${side} de ${i} parou na frente do par (${behind.toFixed(2)})`);
        }
        assert.equal(one.faces.at(-1), 'blink');
    });
});

test('no beijo e na dança as mãos dos dois se encontram', () => {
    const kiss = scene('kiss', 2.2).dolls;
    assert.ok(kiss[0].at('WristL').distanceTo(kiss[1].at('WristR')) < 0.12);
    assert.ok(kiss[0].at('WristR').distanceTo(kiss[1].at('WristL')) < 0.12);
    const dance = scene('dance', DANCE_START + 2).dolls;
    assert.ok(dance[0].at('WristR').distanceTo(dance[1].at('WristL')) < 0.12);
    const swapped = scene('dance', DANCE_START + 2 + DANCE_LOOP).dolls;
    assert.ok(swapped[0].at('WristL').distanceTo(swapped[1].at('WristR')) < 0.12, 'na outra volta trocam de lado');
});

test('de mãos dadas as duas mãos vão para o mesmo ponto, dos dois lados, e soltam se o par ficar longe', () => {
    for (const side of [-1, 1]) {
        const leader = { x: 1, y: 0, z: 2, yaw: 0.7 }, slot = { ...handSlot(leader, side), y: 0 };
        const a = doll(leader), b = doll(slot), view = { kind: 'hands', t: 3, swing: 0.05 };
        poseCouple(a, view, leader, slot, true);
        poseCouple(b, view, slot, leader, false);
        const [mine, theirs] = side > 0 ? ['WristL', 'WristR'] : ['WristR', 'WristL'];
        assert.ok(a.at(mine).distanceTo(b.at(theirs)) < 0.08, 'lado ' + side);
        const far = doll(leader);
        poseCouple(far, { ...view, t: 7 }, leader, { ...slot, x: slot.x + 3 }, true);
        assert.ok(Math.abs(far.bones.get('UpperArmL').quaternion.w) > 0.999 && Math.abs(far.bones.get('UpperArmR').quaternion.w) > 0.999);
    }
});

test('a pose não falha com um boneco que não tem os ossos nem com o provisório', () => {
    const empty = { group: new Group(), reachPartner: createPartnerArms(new Map()).reach, turnPartner: createPartnerArms(new Map()).turn };
    for (const kind of ['hug', 'kiss', 'dance', 'hands']) {
        poseCouple(empty, { kind, t: 2 }, { x: 0, y: 0, z: 0, yaw: 0 }, { x: 1, y: 0, z: 0, yaw: 0 }, true);
        poseCouple({ group: new Group() }, { kind, t: 2 }, { x: 0, y: 0, z: 0, yaw: 0 }, { x: 1, y: 0, z: 0, yaw: 0 }, true);
    }
});

// ---------- Na tela (couple.js) ----------
// Uma pessoa em (0,0) e o par em (1.4,0), com a câmera de verdade do jogo: limites de altura e alvos.
function stage({ lowest = 0.1, base = 1, step = (body, dx, dz) => { body.x += dx; body.z += dz; }, own = null } = {}) {
    const cam = { yaw: 0, tYaw: 0, pitch: 0, tPitch: 0, zoom: 1, tZoom: 1 }, player = { x: 0, z: 0, dir: { set() {} }, char: null }, said = [];
    const gestures = { current: null, together: true, release() { this.current = null; } };
    const couple = createCouple({
        player, cam, step, gestures: () => gestures, basePitch: () => base, minPitch: () => lowest, fx: { float() {} }, toast: text => said.push(text), sfx() {},
        deck: () => 0, partner: () => ({ x: 1.4, y: 0, z: 0, yaw: -Math.PI / 2, motion: 'idle' }), side: () => 1, energy: () => own, walkSpeed: 2, leaveFace() {}
    });
    const play = kind => { gestures.current = { id: 'x', kind, leader: true, since: performance.now(), start: [{ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 1.4, z: 0, yaw: -Math.PI / 2 }] }; };
    // Um segundo de jogo: o gesto anda e o jogo segura a altura da câmera no limite.
    const run = (steering = false) => { for (let i = 0; i < 30; i++) { couple.move(1 / 30, steering, false); cam.tPitch = Math.max(lowest - base, cam.tPitch); } };
    return { cam, player, said, gestures, couple, play, run };
}

test('a câmera chega perto no gesto e volta como estava, na rua e dentro de casa', () => {
    for (const lowest of [0.1, 0.8]) {
        const { cam, gestures, play, run } = stage({ lowest });
        play('dance'); run();
        assert.ok(cam.tZoom < 0.5 && cam.tPitch < -0.1, 'chegou perto e desceu');
        gestures.release(); run();
        assert.deepEqual([cam.tZoom, cam.tPitch, cam.tYaw], [1, 0, 0], `limite ${lowest}`);
    }
});

test('se a pessoa mexeu na câmera durante o gesto, ela fica como a pessoa deixou', () => {
    const { cam, gestures, play, run } = stage();
    play('dance'); run();
    cam.tYaw += 0.8; cam.tZoom = 0.6;
    const yaw = cam.tYaw;
    gestures.release(); run();
    assert.deepEqual([cam.tZoom, cam.tPitch, cam.tYaw], [0.6, 0, yaw]);
});

test('andar para a dança, mas não as mãos dadas', () => {
    const { gestures, play, run } = stage();
    play('dance'); run(true);
    assert.equal(gestures.current, null);
    play('hands'); run(true);
    assert.equal(gestures.current?.kind, 'hands');
});

test('quem viaja para outro lugar sai do gesto na hora, sem esperar uma mensagem do par', () => {
    const { ana, beto, dispose } = couple();
    assert.equal(ana.gestures.together, true);
    ana.position = { ...ana.position, place: 'v' };
    assert.equal(ana.gestures.together, false);
    assert.equal(beto.gestures.together, true, 'o par só sabe quando a posição nova chega');
    dispose();
    const { gestures, play, run } = stage();
    play('hands'); run();
    assert.equal(gestures.current?.kind, 'hands');
    gestures.together = false; run();
    assert.equal(gestures.current, null);
});

test('o gesto só cabe quando os dois conseguem andar até o lugar', () => {
    const spots = [{ x: 0, z: 0, yaw: 0 }, { x: 1.4, z: 0, yaw: 0 }], wall = (body, dx, dz) => { body.x = Math.max(1.2, body.x + dx); body.z += dz; };
    assert.equal(stage().couple.fits('hug', spots), true);
    assert.equal(stage({ step: wall }).couple.fits('hug', spots), false);
});

test('a energia do dia chega uma vez, e um toque sem querer não gasta', () => {
    const own = { stats: {}, now: 40, max: 100, add(n) { this.now += n; }, mark(patch) { Object.assign(this.stats, patch); } };
    const { couple, said } = stage({ own });
    couple.ended('hands', 1.2);
    assert.equal(own.now, 40);
    couple.ended('hug', 4.6); couple.ended('kiss', 4.2);
    assert.equal(own.now, 40 + PAIR_ENERGY);
    assert.deepEqual(said, ['Primeiro gesto do dia: +20 ⚡ 💗']);
    const visiting = stage();
    visiting.couple.ended('hug', 4.6);
    assert.deepEqual(visiting.said, []);
});
