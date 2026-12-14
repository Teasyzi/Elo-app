// Recanto do Elo: animação de capinar com a enxada, feita pelo jogo (nenhuma biblioteca tinha uma).
//
// O movimento é descrito pelo cabo da enxada: onde fica a mão de trás (direita) e para onde o cabo aponta
// em cada momento (pronto → levanta → crava na terra → puxa → pronto). A mão da frente (esquerda) fica no
// mesmo cabo, mais perto da lâmina. Os braços alcançam as duas mãos por IK de dois ossos (cotovelos para
// fora e para baixo), o tronco e a cabeça inclinam para a frente no golpe e os dedos fecham no cabo.
// As pernas vêm paradas de outra animação (`legsFrom`), na postura de trabalho.
//
// Tudo é calculado uma vez por corpo, na pose de repouso (T-pose: o personagem olha para +Z, a direita
// dele é −X), e vira um AnimationClip comum. Também devolve a pegada da enxada na mão direita (rotação e
// posição no espaço do punho), para o cabo passar pelas duas mãos.

import * as THREE from 'three';

const FPS = 30;
const SPREAD = 0.36; // distância entre as mãos no cabo (m)
// Momentos do golpe: R = mão direita (m), h = direção do cabo (da mão para a lâmina), pitch/head em graus.
const KEYS = [
    { t: 0, R: [-0.06, 0.92, 0.3], h: [0.05, -0.8, 0.6], pitch: 14, head: 8 },
    { t: 0.42, R: [-0.06, 1.32, 0.14], h: [0.02, 0.8, 0.6], pitch: -4, head: -8 },
    { t: 0.6, R: [-0.06, 0.84, 0.36], h: [0.05, -0.72, 0.69], pitch: 38, head: 10 },
    { t: 0.9, R: [-0.06, 0.86, 0.22], h: [0.05, -0.8, 0.6], pitch: 30, head: 10 },
    { t: 1.25, R: [-0.06, 0.92, 0.3], h: [0.05, -0.8, 0.6], pitch: 14, head: 8 }
];
const SPINE = [['Abdomen', 0.3], ['Torso', 0.35], ['Chest', 0.35]];
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const CURL = [0, 0.95, 1.2, 0.8]; // dobra por falange (1 = metacarpo, sem dobra)
const AT = 0.075, PALM = 0.02; // ponto da pegada a partir do punho: ao longo da mão e para a palma

const smooth = k => k * k * (3 - 2 * k);
const sample = (KEYS, t) => {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const k = smooth(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
    const lerp = (x, y) => x + (y - x) * k;
    const at = k => a[k] && new THREE.Vector3(...a[k].map((v, j) => lerp(v, b[k][j])));
    return {
        R: at('R'), h: at('h').normalize(), L: at('L'), l: at('l')?.normalize(),
        pitch: THREE.MathUtils.degToRad(lerp(a.pitch, b.pitch)),
        head: THREE.MathUtils.degToRad(lerp(a.head, b.head))
    };
};

const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const basisQ = (x, y) => {
    const z = new THREE.Vector3().crossVectors(x, y).normalize();
    const yy = new THREE.Vector3().crossVectors(z, x).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x.clone().normalize(), yy, z));
};
// Orientação da enxada no mundo: +Z ao longo do cabo (para a lâmina), −Y para onde a lâmina aponta.
const hoeQ = h => {
    const blade = new THREE.Vector3().crossVectors(X, h).normalize(); // perpendicular ao cabo, do lado de quem capina
    const y = blade.clone().negate();
    const x = new THREE.Vector3().crossVectors(y, h).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, h));
};

// bones: Map nome → osso; model: o personagem (sem pai durante o cálculo); legs: clip de onde vêm as pernas.
// fit: medidas de outro corpo (o boneco do Elo é mais baixo e tem braços mais curtos): `scale` multiplica as
// posições das mãos, `spread` é a distância entre elas e `at`/`palm` o ponto da pegada a partir do punho.
// keys e name: outro trabalho feito com as mãos num cabo. Se os momentos tiverem L e l, a mão esquerda segura a própria ferramenta.
export function bakeHoe(model, bones, legs, legsAt = 0, { scale: size = 1, spread = SPREAD, at = AT, palm = PALM, keys = KEYS, name: title = 'Hoe' } = {}) {
    const need = ['Hips', 'Chest', 'Neck', 'Head', 'UpperArmR', 'LowerArmR', 'WristR', 'UpperArmL', 'LowerArmL', 'WristL'];
    if (need.some(n => !bones.has(n))) return null;
    const parent = model.parent;
    parent?.remove(model);
    const saved = new Map([...bones].map(([n, b]) => [n, { p: b.position.clone(), q: b.quaternion.clone() }]));
    const rest = model.userData.restPose;
    bones.forEach((b, n) => { const r = rest?.get(n); if (r) { b.position.copy(r.p); b.quaternion.copy(r.q); } });
    model.updateMatrixWorld(true);

    const wq = b => b.getWorldQuaternion(new THREE.Quaternion());
    const wp = b => b.getWorldPosition(new THREE.Vector3());
    const restQ = new Map([...bones].map(([n, b]) => [n, wq(b)]));
    const restLocal = new Map([...bones].map(([n, b]) => [n, b.quaternion.clone()]));
    const arm = side => {
        const up = bones.get(`UpperArm${side}`), low = bones.get(`LowerArm${side}`), wr = bones.get(`Wrist${side}`);
        const l1 = wp(up).distanceTo(wp(low)), l2 = wp(low).distanceTo(wp(wr));
        const u0 = wp(low).sub(wp(up)).normalize();
        const v0 = wp(wr).sub(wp(low)).normalize();
        const k0 = new THREE.Vector3().crossVectors(u0, Z).normalize(); // dobra natural: antebraço para a frente
        return { up, low, wr, l1, l2, u0, v0, k0, sign: side === 'R' ? -1 : 1 };
    };
    const arms = { R: arm('R'), L: arm('L') };
    // Pegada: com a mão em repouso (palma para baixo, polegar para +Z), o cabo passa pelo punho fechado ao
    // longo do polegar. O giro do cabo em volta desse eixo (roll) é escolhido abaixo.
    const turnFor = (side, roll) => new THREE.Quaternion().setFromAxisAngle(Z, roll);
    const atOf = side => new THREE.Vector3(arms[side].sign * at, -palm, 0);

    const setWorld = (bone, q) => {
        const pq = wq(bone.parent);
        bone.quaternion.copy(pq.invert().multiply(q));
        bone.updateMatrixWorld(true);
    };
    const solveArm = (a, target, pole) => {
        const S = wp(a.up);
        const toT = target.clone().sub(S);
        const d = THREE.MathUtils.clamp(toT.length(), Math.abs(a.l1 - a.l2) + 1e-3, a.l1 + a.l2 - 1e-3);
        const dir = toT.normalize();
        const along = (a.l1 * a.l1 - a.l2 * a.l2 + d * d) / (2 * d);
        const hgt = Math.sqrt(Math.max(0, a.l1 * a.l1 - along * along));
        const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
        const E = S.clone().addScaledVector(dir, along).addScaledVector(p, hgt);
        const T = S.clone().addScaledVector(dir, d);
        const u1 = E.clone().sub(S).normalize();
        const v1 = T.clone().sub(E).normalize();
        let k1 = new THREE.Vector3().crossVectors(u1, v1);
        if (k1.lengthSq() < 1e-6) k1 = new THREE.Vector3().crossVectors(u1, p.clone().negate());
        k1.normalize();
        const qUp = basisQ(u1, k1).multiply(basisQ(a.u0, a.k0).invert()).multiply(restQ.get(a.up.name));
        setWorld(a.up, qUp);
        const qLow = basisQ(v1, k1).multiply(basisQ(a.v0, a.k0).invert()).multiply(restQ.get(a.low.name));
        setWorld(a.low, qLow);
    };

    const frames = Math.round(keys[keys.length - 1].t * FPS) + 1;
    const times = new Float32Array(frames);
    const upperNames = ['Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'UpperArmR', 'LowerArmR', 'WristR', 'UpperArmL', 'LowerArmL', 'WristL'].filter(n => bones.has(n));
    const pose = (t, rolls) => {
        // Pernas e quadril da animação de origem (parados).
        legs.tracks.forEach(track => {
            const dot = track.name.lastIndexOf('.');
            const bone = bones.get(track.name.slice(0, dot));
            if (!bone || upperNames.includes(bone.name)) return;
            const v = track.createInterpolant().evaluate(legsAt);
            if (track.name.endsWith('.quaternion')) bone.quaternion.fromArray(v);
            else if (track.name.endsWith('.position')) bone.position.fromArray(v);
        });
        model.updateMatrixWorld(true);
        const s = sample(keys, t);
        SPINE.forEach(([n, part]) => { const b = bones.get(n); if (b) setWorld(b, new THREE.Quaternion().setFromAxisAngle(X, s.pitch * part).multiply(restQ.get(n))); });
        setWorld(bones.get('Neck'), new THREE.Quaternion().setFromAxisAngle(X, s.pitch + s.head * 0.4).multiply(restQ.get('Neck')));
        setWorld(bones.get('Head'), new THREE.Quaternion().setFromAxisAngle(X, s.pitch + s.head).multiply(restQ.get('Head')));
        s.R.multiplyScalar(size);
        const P = hoeQ(s.h);
        const L = s.L?.multiplyScalar(size) || s.R.clone().addScaledVector(s.h, spread), PL = s.l ? hoeQ(s.l) : P;
        const bend = { R: 0, L: 0 };
        for (const [side, target, pole] of [['R', s.R, new THREE.Vector3(-0.8, -1, -0.5)], ['L', L, new THREE.Vector3(0.9, -1, -0.3)]]) {
            const a = arms[side];
            const turn = turnFor(side, rolls[side]);
            const wristQ = (side === 'L' ? PL : P).clone().multiply(turn.clone().invert()).multiply(restQ.get(a.wr.name));
            const offset = atOf(side).applyQuaternion(wristQ.clone().multiply(restQ.get(a.wr.name).clone().invert()));
            solveArm(a, target.clone().sub(offset), pole);
            setWorld(a.wr, wristQ);
            bend[side] = a.wr.quaternion.angleTo(restLocal.get(a.wr.name));
        }
        return bend;
    };

    // Escolhe o giro da pegada de cada mão (de 15 em 15 graus) com o punho menos dobrado no golpe todo.
    const rolls = { R: 0, L: 0 };
    for (const side of ['R', 'L']) {
        let best = Infinity;
        for (let i = 0; i < 24; i++) {
            const r = (i / 24) * Math.PI * 2;
            const trial = { ...rolls, [side]: r };
            let sum = 0;
            for (const k of keys) sum += pose(k.t, trial)[side] ** 2;
            if (sum < best) { best = sum; rolls[side] = r; }
        }
    }

    // Grava os quadros.
    const values = new Map(upperNames.map(n => [n, new Float32Array(frames * 4)]));
    for (let f = 0; f < frames; f++) {
        const t = f / FPS;
        times[f] = t;
        pose(t, rolls);
        upperNames.forEach(n => {
            const q = bones.get(n).quaternion;
            const arr = values.get(n);
            if (f > 0 && arr[(f - 1) * 4] * q.x + arr[(f - 1) * 4 + 1] * q.y + arr[(f - 1) * 4 + 2] * q.z + arr[(f - 1) * 4 + 3] * q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
            arr.set([q.x, q.y, q.z, q.w], f * 4);
        });
    }
    const duration = times[frames - 1];
    const tracks = upperNames.map(n => new THREE.QuaternionKeyframeTrack(`${n}.quaternion`, times, values.get(n)));
    // Pernas e quadril: constantes.
    legs.tracks.forEach(track => {
        const dot = track.name.lastIndexOf('.');
        const name = track.name.slice(0, dot);
        if (upperNames.includes(name) || !bones.has(name) || /^(Index|Middle|Ring|Pinky|Thumb)/.test(name)) return;
        const v = Array.from(track.createInterpolant().evaluate(legsAt));
        const Track = track.name.endsWith('.quaternion') ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
        tracks.push(new Track(track.name, [0, duration], [...v, ...v]));
    });
    // Dedos fechados no cabo (cada falange dobra para a palma).
    for (const side of ['R', 'L']) {
        const s = arms[side].sign;
        for (const finger of FINGERS) {
            for (let j = 2; j <= 4; j++) {
                const name = `${finger}${j}${side}`;
                const b = bones.get(name);
                if (!b) continue;
                const angle = CURL[j - 1] * (finger === 'Index' ? 0.85 : 1) * -s;
                const rq = restQ.get(name);
                const delta = rq.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(Z, angle)).multiply(rq);
                const q = restLocal.get(name).clone().multiply(delta);
                tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, [0, duration], [q.x, q.y, q.z, q.w, q.x, q.y, q.z, q.w]));
            }
        }
    }
    const clip = new THREE.AnimationClip(title, duration, tracks);

    // Pegada da ferramenta na mão direita e, se houver outra, na esquerda (espaço do punho).
    const gripOf = side => {
        const back = restQ.get(`Wrist${side}`).clone().invert(), scale = bones.get(`Wrist${side}`).getWorldScale(new THREE.Vector3()).x;
        return { q: back.clone().multiply(turnFor(side, rolls[side])), p: atOf(side).applyQuaternion(back).multiplyScalar(1 / scale) };
    };
    const grip = gripOf('R'), left = gripOf('L');

    // Volta tudo como estava.
    saved.forEach((v, n) => { const b = bones.get(n); b.position.copy(v.p); b.quaternion.copy(v.q); });
    parent?.add(model);
    model.updateMatrixWorld(true);
    return { clip, grip, left };
}
