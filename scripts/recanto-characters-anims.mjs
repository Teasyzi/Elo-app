// Recanto do Elo: esqueleto e animações do boneco próprio do jogo.
//
// Uso: node scripts/recanto-characters-anims.mjs
//
// Lê os modelos do Ultimate Modular que já estão em public/recanto/models (<m|f>-anims.glb e
// <m|f>-anims-ual.glb, CC0) e grava elo/<m|f>-anims.glb: os ossos na proporção nova (scripts/characters/rig.mjs)
// e as mesmas animações, quadro a quadro:
//   - cada osso fica com a mesma direção (no espaço do corpo) que tinha no esqueleto original;
//   - a altura do corpo é corrigida para a sola encostar no chão como no original, com as pernas novas;
//   - o giro entre o quadril e o peito é repartido pela coluna (no original ele fica todo numa junta só e
//     repuxa botões, gravatas e estampas);
//   - os braços abrem um pouco, porque o tronco é mais largo em relação a eles (ARMS);
//   - a enxada é calculada de novo com as medidas deste corpo (src/recanto/hoe-anim.js), e com a mesma conta saem o
//     martelo e a vassoura dos moradores da vila (scripts/characters/work-moves.mjs).

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BONES, JOINTS, PARENT } from './characters/rig.mjs';
import { bakeHoe } from '../src/recanto/hoe-anim.js';
import { HAMMER, SWEEP } from './characters/work-moves.mjs';

const MODELS = resolve('public/recanto/models'), OUT = process.env.ELO_OUT ? resolve(process.env.ELO_OUT) : join(MODELS, 'elo');
const FPS = 30;
const BASE = { m: 'm-casual-2', f: 'f-casual' };
// Abertura dos braços (radianos) por animação; as que juntam as mãos na frente abrem menos.
const ARMS = { default: 0.16, Carry: 0.02, FoldArms: 0.04, Eat: 0.06, Open: 0.06, Water: 0.06, Plant: 0.06, Harvest: 0.06, Chop: 0.05, Talk: 0.1, Wave: 0.1, JumpAir: 0.1, JumpStart: 0.1, JumpLand: 0.1, SitTalk: 0.1 };
// Pontos da sola do boneco novo, em relação ao pé esquerdo (m, pose de ligação).
const SOLE = [[0.084, 0, -0.065], [0.084, 0, 0.135], [0.04, 0, 0.05], [0.128, 0, 0.05]];

globalThis.self ??= globalThis;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = async file => { const b = await readFile(join(MODELS, `${file}.glb`)); return loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const V = THREE.Vector3, Q = THREE.Quaternion;
const worldQ = b => b.getWorldQuaternion(new Q());
const bonesOf = root => { const map = new Map(); root.traverse(o => { if (o.isBone) map.set(o.name, o); }); return map; };

for (const body of ['m', 'f']) {
    const base = await load(BASE[body]), src = base.scene, from = bonesOf(src);
    src.updateMatrixWorld(true);
    // Pose de ligação (T) de cada osso, em relação à raiz. Sai das matrizes de ligação das malhas: a posição
    // guardada nos nós do arquivo é a do "Idle". `local` é essa posição guardada, para os ossos sem trilha.
    const rest = new Map(), sole = { L: [], R: [] }, floor = [], root = from.get('Root').matrixWorld;
    src.traverse(o => {
        if (!o.isSkinnedMesh) return;
        const { bones, boneInverses } = o.skeleton, inverse = n => boneInverses[bones.findIndex(b => b.name === n)], toRoot = root.clone().multiply(inverse('Root'));
        bones.forEach((b, n) => {
            if (rest.has(b.name)) return;
            const r = { p: new V(), q: new Q(), local: b.position.clone() };
            toRoot.clone().multiply(boneInverses[n].clone().invert()).decompose(r.p, r.q, new V());
            rest.set(b.name, r);
        });
        const pos = o.geometry.attributes.position;
        for (let v = 0; v < pos.count; v++) { const raw = new V().fromBufferAttribute(pos, v); floor.push({ p: raw.clone().applyMatrix4(toRoot), raw, inverse }); }
    });
    // Sola do modelo original: os pontos mais baixos da malha de cada pé, no espaço do osso.
    const ground = floor.reduce((m, { p }) => Math.min(m, p.y), Infinity);
    floor.filter(({ p }) => p.y < ground + 0.02).forEach(({ p, raw, inverse }) => { const s = p.x > 0 ? 'L' : 'R'; sole[s].push(raw.clone().applyMatrix4(inverse(`Foot${s}`))); });

    // Esqueleto novo: mesma orientação de cada osso, juntas na proporção do boneco.
    const to = new Map(BONES.map(n => { const b = new THREE.Bone(); b.name = n; return [n, b]; })), model = new THREE.Group();
    const at = n => new V(...JOINTS[n]);
    for (const n of BONES) {
        const b = to.get(n), up = PARENT[n], q = rest.get(n).q;
        if (!up) { model.add(b); b.position.copy(at(n)); b.quaternion.copy(q); continue; }
        const inv = rest.get(up).q.clone().invert();
        to.get(up).add(b); b.position.copy(at(n).sub(at(up)).applyQuaternion(inv)); b.quaternion.copy(inv.multiply(q));
    }
    model.updateMatrixWorld(true);
    model.userData.restPose = new Map([...to].map(([n, b]) => [n, { p: b.position.clone(), q: b.quaternion.clone() }]));
    const newSole = Object.fromEntries(['L', 'R'].map(s => [s, SOLE.map(([x, y, z]) => to.get(`Foot${s}`).worldToLocal(new V(s === 'L' ? x : -x, y, z)))]));
    const lowest = (map, points) => Math.min(...['L', 'R'].flatMap(s => points[s].map(p => map.get(`Foot${s}`).localToWorld(p.clone()).y)));
    const k = JOINTS.UpperLegL[1] / (rest.get('UpperLegL').p.y - ground); // comprimento das pernas: original → novo

    const convert = (clip, ual, skirt = false) => {
        const mixer = new THREE.AnimationMixer(src);
        from.forEach((b, n) => { if (rest.has(n)) b.position.copy(rest.get(n).local); });
        const action = mixer.clipAction(clip); action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();
        const frames = Math.max(2, Math.round(clip.duration * FPS) + 1), times = [], tracks = new Map(BONES.map(n => [n, []])), height = [];
        const span = [9, -9];
        const open = ARMS[clip.name] ?? ARMS.default, last = new Map();
        for (let f = 0; f < frames; f++) {
            const time = clip.duration * f / (frames - 1); times.push(time);
            mixer.setTime(Math.min(time, clip.duration - 1e-5));
            // Nas da UAL só o quadril desce; as pernas e os pés são presos em outros ossos e descem junto aqui.
            const hips = from.get('Hips'), drop = ual ? hips.position.clone().sub(rest.get('Hips').local) : new V();
            // (o mixer só reescreve o que mudou: no fim do quadro cada osso volta para onde ele deixou.)
            const moved = ['Body', 'FootL', 'FootR', 'Hips'].map(n => [from.get(n), from.get(n).position.clone()]);
            moved.forEach(([b]) => { if (b !== hips) b.position.add(drop); });
            hips.position.copy(rest.get('Hips').local);
            src.updateMatrixWorld(true);

            const pose = new Map(BONES.map(n => [n, worldQ(from.get(n))]));
            // Giro em volta do eixo do corpo: um terço em cada junta, sem mexer na posição de quadril e peito.
            const delta = n => pose.get(n).clone().multiply(rest.get(n).q.clone().invert()), turnOf = n => { const r = delta('Hips').invert().multiply(delta(n)); return 2 * Math.atan2(r.y * Math.sign(r.w || 1), Math.abs(r.w)); };
            const full = turnOf('Chest'), hipsTurn = delta('Hips'), axis = new V(0, 1, 0).applyQuaternion(hipsTurn);
            for (const [n, part] of [['Abdomen', 1 / 3], ['Torso', 2 / 3]]) pose.get(n).premultiply(new Q().setFromAxisAngle(axis, full * part - turnOf(n)));
            const forward = new V(0, 0, 1).applyQuaternion(pose.get('Chest').clone().multiply(rest.get('Chest').q.clone().invert()));
            for (const s of ['L', 'R']) { const turn = new Q().setFromAxisAngle(forward, (s === 'L' ? 1 : -1) * open); for (const part of ['UpperArm', 'LowerArm', 'Wrist']) pose.get(part + s).premultiply(turn); }

            if (skirt) {
                // Apoiar as mãos acima das pregas, sem mudar quadril, joelhos ou altura no banco.
                const lift = new Q().setFromAxisAngle(new V(1, 0, 0), -0.31);
                for (const n of ['LowerArmL', 'LowerArmR', 'WristL', 'WristR']) pose.get(n).premultiply(lift);
            }
            const move = from.get('Body').getWorldPosition(new V()).sub(rest.get('Body').p).multiplyScalar(k);
            for (const n of BONES) { const up = PARENT[n]; to.get(n).quaternion.copy(up ? pose.get(up).clone().invert().multiply(pose.get(n)) : pose.get(n)); }
            const bodyBone = to.get('Body');
            bodyBone.position.copy(bodyBone.parent.worldToLocal(at('Body').add(move))); model.updateMatrixWorld(true);
            const fix = (lowest(from, sole) - ground) * k - lowest(to, newSole);
            bodyBone.position.copy(bodyBone.parent.worldToLocal(at('Body').add(move).add(new V(0, fix, 0)))); model.updateMatrixWorld(true);
            if (process.env.SOLAS) { const a = lowest(from, sole) - ground; span[0] = Math.min(span[0], a * k); span[1] = Math.max(span[1], a * k); }
            height.push(...bodyBone.position.toArray());
            for (const n of BONES) {
                const q = to.get(n).quaternion, before = last.get(n);
                if (before && before.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
                last.set(n, q.clone()); tracks.get(n).push(q.x, q.y, q.z, q.w);
            }
            moved.forEach(([b, p]) => b.position.copy(p));
        }
        if (process.env.SOLAS) console.log(body, clip.name.padEnd(13), span.map(v => v.toFixed(3)).join(' a '));
        mixer.stopAllAction(); mixer.uncacheRoot(src);
        return new THREE.AnimationClip(skirt ? 'SitSkirt' : clip.name, clip.duration, [...[...tracks].map(([n, v]) => new THREE.QuaternionKeyframeTrack(`${n}.quaternion`, times, v)), new THREE.VectorKeyframeTrack('Body.position', times, height)]);
    };
    console.log(body, 'pernas', k.toFixed(3), 'ombro antigo', ((rest.get('UpperArmL').p.y - ground)).toFixed(3), 'novo', JOINTS.UpperArmL[1].toFixed(3));
    const clips = [];
    for (const ual of [false, true]) {
        const source = await load(`${body}-anims${ual ? '-ual' : ''}`);
        for (const clip of source.animations) {
            clips.push(convert(clip, ual));
            if (clip.name === 'Sit') clips.push(convert(clip, ual, true));
        }
    }

    // Enxada: pernas da "Chop", mãos na altura deste corpo.
    const bake = ({ legs, ...how }) => {
        to.forEach((b, n) => { const r = model.userData.restPose.get(n); b.position.copy(r.p); b.quaternion.copy(r.q); });
        const made = bakeHoe(model, to, clips.find(c => c.name === legs), 0, { at: 0.065, palm: 0.004, ...how });
        clips.push(made.clip);
        return made;
    };
    const hoe = bake({ legs: 'Chop', scale: 0.76, spread: 0.2 }), hammer = bake(HAMMER), sweep = bake(SWEEP);

    // Pose sentada: onde fica a coxa, para o jogo encaixar o quadril no assento.
    for (const t of clips.find(c => c.name === 'Sit').tracks) {
        const dot = t.name.lastIndexOf('.'), b = to.get(t.name.slice(0, dot));
        if (t.name.endsWith('.quaternion')) b.quaternion.fromArray(t.values); else b.position.fromArray(t.values);
    }
    model.updateMatrixWorld(true);
    const thigh = to.get('UpperLegL').getWorldPosition(new V()).lerp(to.get('LowerLegL').getWorldPosition(new V()), 0.3);

    // Grava: um nó por osso e as animações.
    const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buffer = doc.createBuffer(), nodes = new Map(), scene = doc.createScene(`elo-${body}`);
    const accessor = (type, array) => doc.createAccessor().setType(type).setArray(new Float32Array(array)).setBuffer(buffer);
    for (const n of BONES) {
        const r = model.userData.restPose.get(n), node = doc.createNode(n).setTranslation(r.p.toArray()).setRotation(r.q.toArray());
        nodes.set(n, node); if (PARENT[n]) nodes.get(PARENT[n]).addChild(node); else scene.addChild(node);
    }
    scene.setExtras({ bones: BONES, sit: { y: thigh.y, z: to.get('UpperLegL').getWorldPosition(new V()).z }, grips: Object.fromEntries(Object.entries({ hoe: hoe.grip, hammer: hammer.grip, tongs: hammer.left, broom: sweep.grip }).map(([id, g]) => [id, { q: g.q.toArray(), p: g.p.toArray() }])) });
    for (const clip of clips) {
        const anim = doc.createAnimation(clip.name);
        for (const t of clip.tracks) {
            const dot = t.name.lastIndexOf('.'), node = nodes.get(t.name.slice(0, dot)), quat = t.name.endsWith('.quaternion');
            if (!node) continue;
            const sampler = doc.createAnimationSampler().setInput(accessor('SCALAR', t.times)).setOutput(accessor(quat ? 'VEC4' : 'VEC3', t.values)).setInterpolation('LINEAR');
            anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(quat ? 'rotation' : 'translation').setSampler(sampler));
        }
    }
    await doc.transform(resample({ tolerance: 1e-4 }));
    // Rotações em 16 bits.
    doc.getRoot().listAnimations().forEach(a => a.listChannels().forEach(c => {
        if (c.getTargetPath() !== 'rotation') return;
        const out = c.getSampler().getOutput(); if (out.getArray() instanceof Int16Array) return;
        out.setArray(Int16Array.from(out.getArray(), v => Math.round(THREE.MathUtils.clamp(v, -1, 1) * 32767))).setNormalized(true);
    }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    await mkdir(OUT, { recursive: true });
    const bytes = await io.writeBinary(doc);
    await writeFile(join(OUT, `${body}-anims.glb`), bytes);
    console.log(`${body}-anims.glb ${Math.round(bytes.byteLength / 1024)} KB · ${clips.length} animações`);
}
