// Recanto do Elo: animações dos personagens (Bloco E1).
//
// Uso: node scripts/recanto-anims.mjs <pasta com men/, women/ e ual/>
//   men/Farmer.gltf e women/Casual.gltf: Ultimate Modular (esqueleto do jogo e as animações originais);
//   ual/UAL1_Standard.glb e ual/UAL2_Standard.glb: Universal Animation Library 1 e 2 (Quaternius, CC0),
//   pasta "Unreal-Godot" de cada zip.
//
// Gera public/recanto/models/<m|f>-anims-ual.glb: as animações da UAL convertidas ("retarget") para o
// esqueleto do Ultimate Modular. As originais continuam em <m|f>-anims.glb (scripts/recanto-assets.mjs);
// este arquivo chega depois, em segundo plano, sem atrasar a entrada no jogo.
//
// Como a conversão funciona: os dois esqueletos têm a pose de ligação em T e olham para +Z. Para cada
// quadro, a rotação de cada osso da UAL em relação à T-pose (no espaço do mundo) é aplicada ao osso
// equivalente do personagem, também a partir da T-pose dele. Os pés do Ultimate Modular ficam presos
// na raiz (rig de IK), então a posição deles é calculada pela ponta da perna. A altura do quadril segue
// a da UAL, na escala do personagem (sentar, agachar e pular descem/sobem o corpo de verdade).

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';

const SRC = resolve(process.argv[2] || '../assets-work');
const OUT = resolve('public/recanto/models');

// Esqueleto (pose de ligação) de cada corpo.
const BASE_FROM = { m: 'men/Farmer.gltf', f: 'women/Casual.gltf' };

// Animações da UAL: nome no jogo ← [arquivo, nome original].
const UAL_ANIMS = {
    // Fazenda
    Water: ['UAL2', 'Farm_Watering'],
    Plant: ['UAL2', 'Farm_PlantSeed'],
    Harvest: ['UAL2', 'Farm_Harvest'],
    Chop: ['UAL2', 'TreeChopping_Loop'],
    Carry: ['UAL2', 'Walk_Carry_Loop'],
    Eat: ['UAL2', 'Consume'],
    Open: ['UAL2', 'Chest_Open'],
    PickUp: ['UAL1', 'PickUp_Table'],
    Throw: ['UAL2', 'OverhandThrow'],
    // Reações e parado
    Yes: ['UAL2', 'Yes'],
    No: ['UAL2', 'Idle_No_Loop'],
    FoldArms: ['UAL2', 'Idle_FoldArms_Loop'],
    Lantern: ['UAL2', 'Idle_Lantern_Loop'],
    Rail: ['UAL2', 'Idle_Rail_Loop'],
    Talk: ['UAL1', 'Idle_Talking_Loop'],
    Dance: ['UAL1', 'Dance_Loop'],
    // Sentar
    SitDown: ['UAL1', 'Sitting_Enter'],
    Sit: ['UAL1', 'Sitting_Idle_Loop'],
    SitTalk: ['UAL1', 'Sitting_Talking_Loop'],
    StandUp: ['UAL1', 'Sitting_Exit'],
    // Pulo (andar e correr continuam os do Ultimate Modular, que combinam melhor com o passo do jogo)
    JumpStart: ['UAL1', 'Jump_Start'],
    JumpAir: ['UAL1', 'Jump_Loop'],
    JumpLand: ['UAL1', 'Jump_Land']
};

// Osso da UAL → osso do Ultimate Modular. No Modular, Index1/Middle1/… são o metacarpo (sem par na UAL).
const BONE_MAP = {
    pelvis: 'Hips', spine_01: 'Abdomen', spine_02: 'Torso', spine_03: 'Chest', neck_01: 'Neck', Head: 'Head'
};
for (const [s, t] of [['l', 'L'], ['r', 'R']]) {
    Object.assign(BONE_MAP, {
        [`clavicle_${s}`]: `Shoulder.${t}`, [`upperarm_${s}`]: `UpperArm.${t}`, [`lowerarm_${s}`]: `LowerArm.${t}`,
        [`hand_${s}`]: `Wrist.${t}`, [`thigh_${s}`]: `UpperLeg.${t}`, [`calf_${s}`]: `LowerLeg.${t}`, [`foot_${s}`]: `Foot.${t}`,
        [`thumb_01_${s}`]: `Thumb1.${t}`, [`thumb_02_${s}`]: `Thumb2.${t}`, [`thumb_03_${s}`]: `Thumb3.${t}`
    });
    for (const [u, m] of [['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Pinky']]) {
        BONE_MAP[`${u}_01_${s}`] = `${m}2.${t}`;
        BONE_MAP[`${u}_02_${s}`] = `${m}3.${t}`;
        BONE_MAP[`${u}_03_${s}`] = `${m}4.${t}`;
    }
}
// Ossos do Modular presos na raiz que devem seguir outro osso (rig de IK dos pés).
const FOLLOW = { 'Foot.L': 'LowerLeg.L', 'Foot.R': 'LowerLeg.R' };
const FPS = 30;
// Só estes ossos mudam de posição (o resto mantém o comprimento do osso): os outros levam só rotação.
const FREE_POSITION = new Set(['Root', 'Body', 'Hips', 'Foot.L', 'Foot.R', 'PT.L', 'PT.R']);

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const dropAnimation = a => { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose(); };

// ---------- Fonte (UAL) ----------
const loadSource = async file => {
    const doc = await io.read(join(SRC, 'ual', `${file}_Standard.glb`));
    const objects = new Map();
    const build = node => {
        const o = new THREE.Object3D();
        o.name = node.getName();
        o.position.fromArray(node.getTranslation());
        o.quaternion.fromArray(node.getRotation());
        o.scale.fromArray(node.getScale());
        o.userData.rest = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() };
        objects.set(node, o);
        node.listChildren().forEach(c => o.add(build(c)));
        return o;
    };
    const scene = new THREE.Object3D();
    doc.getRoot().listScenes()[0].listChildren().forEach(n => scene.add(build(n)));
    scene.updateMatrixWorld(true);
    const byName = new Map([...objects.values()].map(o => [o.name, o]));
    const restWorldQ = new Map(), restWorldP = new Map();
    byName.forEach((o, name) => {
        restWorldQ.set(name, o.getWorldQuaternion(new THREE.Quaternion()));
        restWorldP.set(name, o.getWorldPosition(new THREE.Vector3()));
    });
    return { doc, scene, objects, byName, restWorldQ, restWorldP };
};

const sampleChannel = (channel, t, target) => {
    const sampler = channel.getSampler();
    const times = sampler.getInput().getArray();
    const values = sampler.getOutput().getArray();
    const path = channel.getTargetPath();
    const n = path === 'rotation' ? 4 : 3;
    let i = 0;
    while (i < times.length - 2 && times[i + 1] <= t) i++;
    const t0 = times[i], t1 = times[Math.min(i + 1, times.length - 1)];
    const k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0;
    const j = Math.min(i + 1, times.length - 1);
    if (path === 'rotation') {
        const a = new THREE.Quaternion().fromArray(values, i * n), b = new THREE.Quaternion().fromArray(values, j * n);
        target.quaternion.copy(a.slerp(b, k));
    } else {
        const a = new THREE.Vector3().fromArray(values, i * n), b = new THREE.Vector3().fromArray(values, j * n);
        (path === 'translation' ? target.position : target.scale).copy(a.lerp(b, k));
    }
};

const poseSource = (src, anim, t) => {
    src.objects.forEach(o => { const r = o.userData.rest; o.position.copy(r.p); o.quaternion.copy(r.q); o.scale.copy(r.s); });
    anim.listChannels().forEach(ch => {
        const o = src.objects.get(ch.getTargetNode());
        if (o) sampleChannel(ch, t, o);
    });
    src.scene.updateMatrixWorld(true);
};

// ---------- Alvo (Ultimate Modular) ----------
// Pose de ligação (T-pose) pelas matrizes inversas do skin; hierarquia pelos nós.
const loadTarget = doc => {
    const root = doc.getRoot();
    const skin = root.listSkins()[0];
    const joints = skin.listJoints();
    const ibm = skin.getInverseBindMatrices().getArray();
    const bindWorld = new Map();
    joints.forEach((j, i) => bindWorld.set(j.getName(), new THREE.Matrix4().fromArray(ibm, i * 16).invert()));
    const parentOf = new Map();
    root.listNodes().forEach(n => n.listChildren().forEach(c => parentOf.set(c, n)));
    const jointSet = new Set(joints);
    // Ordem de cima para baixo (pai antes do filho).
    const order = [];
    const visit = j => { if (order.includes(j)) return; const p = parentOf.get(j); if (p && jointSet.has(p)) visit(p); order.push(j); };
    joints.forEach(visit);
    const info = new Map();
    order.forEach(j => {
        const name = j.getName();
        const p = parentOf.get(j);
        const parentName = p && jointSet.has(p) ? p.getName() : null;
        const parentBind = parentName ? bindWorld.get(parentName) : new THREE.Matrix4();
        const local = parentBind.clone().invert().multiply(bindWorld.get(name));
        const lp = new THREE.Vector3(), lq = new THREE.Quaternion(), ls = new THREE.Vector3();
        local.decompose(lp, lq, ls);
        const wq = new THREE.Quaternion().setFromRotationMatrix(bindWorld.get(name));
        const wp = new THREE.Vector3().setFromMatrixPosition(bindWorld.get(name));
        info.set(name, { node: j, parentName, localP: lp, localQ: lq, worldQ: wq, worldP: wp, bind: bindWorld.get(name) });
    });
    // Para os ossos que seguem outro (pés): posição no espaço do osso seguido, na pose de ligação.
    Object.entries(FOLLOW).forEach(([name, follow]) => {
        const a = info.get(name), b = info.get(follow);
        if (a && b) a.followOffset = a.worldP.clone().applyMatrix4(b.bind.clone().invert());
    });
    return { order: order.map(j => j.getName()), info };
};

const retarget = (target, src, anim, outDoc, outName, nodeByName) => {
    const duration = Math.max(...anim.listChannels().map(c => { const a = c.getSampler().getInput().getArray(); return a[a.length - 1]; }));
    const frames = Math.max(2, Math.round(duration * FPS) + 1);
    const times = new Float32Array(frames);
    const rot = new Map(target.order.map(n => [n, new Float32Array(frames * 4)]));
    const pos = new Map(target.order.map(n => [n, new Float32Array(frames * 3)]));
    const inverse = new Map([...Object.entries(BONE_MAP)].map(([s, t]) => [t, s]));
    const hipsSrc = 'pelvis';
    const hipsScale = target.info.get('Hips').worldP.y / src.restWorldP.get(hipsSrc).y;

    const world = new Map(); // matriz de cada osso do alvo neste quadro
    const q = new THREE.Quaternion(), d = new THREE.Quaternion(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    for (let f = 0; f < frames; f++) {
        const t = Math.min(duration, f / FPS);
        times[f] = t;
        poseSource(src, anim, t);
        world.clear();
        for (const name of target.order) {
            const ti = target.info.get(name);
            const parentWorld = ti.parentName ? world.get(ti.parentName) : new THREE.Matrix4();
            const parentQ = new THREE.Quaternion().setFromRotationMatrix(parentWorld);
            const sName = inverse.get(name);
            const so = sName && src.byName.get(sName);
            let worldQ;
            if (so) {
                // Rotação da UAL em relação à T-pose, aplicada à T-pose do alvo.
                so.getWorldQuaternion(q);
                d.copy(q).multiply(src.restWorldQ.get(sName).clone().invert());
                worldQ = d.clone().multiply(ti.worldQ);
            } else {
                worldQ = parentQ.clone().multiply(ti.localQ);
            }
            const localQ = parentQ.clone().invert().multiply(worldQ).normalize();
            let localP = ti.localP.clone();
            if (name === 'Hips') {
                // Altura/deslocamento do quadril, na escala do personagem.
                const delta = src.byName.get(hipsSrc).getWorldPosition(new THREE.Vector3()).sub(src.restWorldP.get(hipsSrc)).multiplyScalar(hipsScale);
                const wanted = ti.worldP.clone().add(delta);
                localP = wanted.applyMatrix4(parentWorld.clone().invert());
            } else if (ti.followOffset) {
                const followWorld = world.get(FOLLOW[name]);
                localP = ti.followOffset.clone().applyMatrix4(followWorld).applyMatrix4(parentWorld.clone().invert());
            }
            m.compose(localP, localQ, one);
            world.set(name, parentWorld.clone().multiply(m));
            // Mantém o sinal do quaternion contínuo (q e -q são a mesma rotação): menos quadros depois do resample.
            if (f > 0) {
                const r = rot.get(name), o = (f - 1) * 4;
                if (r[o] * localQ.x + r[o + 1] * localQ.y + r[o + 2] * localQ.z + r[o + 3] * localQ.w < 0) localQ.set(-localQ.x, -localQ.y, -localQ.z, -localQ.w);
            }
            rot.get(name).set(localQ.toArray(), f * 4);
            pos.get(name).set(localP.toArray(), f * 3);
        }
    }

    const buffer = outDoc.getRoot().listBuffers()[0] || outDoc.createBuffer();
    const input = outDoc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
    const animation = outDoc.createAnimation(outName);
    for (const name of target.order) {
        const node = nodeByName.get(name);
        if (!node) continue;
        const add = (path, type, array) => {
            const sampler = outDoc.createAnimationSampler().setInput(input).setInterpolation('LINEAR')
                .setOutput(outDoc.createAccessor().setType(type).setArray(array).setBuffer(buffer));
            animation.addSampler(sampler).addChannel(outDoc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
        };
        add('rotation', 'VEC4', rot.get(name));
        if (FREE_POSITION.has(name)) add('translation', 'VEC3', pos.get(name));
    }
    return duration;
};

// ---------- Geração ----------
await mkdir(OUT, { recursive: true });
const sources = { UAL1: await loadSource('UAL1'), UAL2: await loadSource('UAL2') };
let total = 0;
for (const body of ['m', 'f']) {
    const doc = await io.read(join(SRC, BASE_FROM[body]));
    const root = doc.getRoot();
    const target = loadTarget(doc);
    root.listAnimations().forEach(dropAnimation);
    root.listNodes().forEach(n => { if (n.getMesh()) { n.setMesh(null); n.setSkin(null); } });
    root.listNodes().filter(n => /^(Pistol|Sword|Backpack)$/.test(n.getName())).forEach(n => n.dispose());
    const nodeByName = new Map(root.listNodes().map(n => [n.getName(), n]));
    const lines = [];
    for (const [name, [file, clip]] of Object.entries(UAL_ANIMS)) {
        const anim = sources[file].doc.getRoot().listAnimations().find(a => a.getName() === clip);
        if (!anim) { console.warn(`  (sem ${file}/${clip})`); continue; }
        const dur = retarget(target, sources[file], anim, doc, name, nodeByName);
        lines.push(`${name} ${dur.toFixed(2)}s`);
    }
    await doc.transform(resample({ tolerance: 1e-3 }), prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const bytes = await io.writeBinary(doc);
    await writeFile(join(OUT, `${body}-anims-ual.glb`), bytes);
    total += bytes.byteLength;
    console.log(`${body}-anims-ual.glb ${(bytes.byteLength / 1024).toFixed(0)} KB · ${root.listAnimations().length} animações`);
    console.log(`  ${lines.join(', ')}`);
}
console.log(`total ${(total / 1024).toFixed(0)} KB`);
