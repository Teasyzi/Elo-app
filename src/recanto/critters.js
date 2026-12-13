// Recanto do Elo · corpo e movimentos da galinha, da vaca e da alpaca (modelos: scripts/blender/animals.py).
// O arquivo traz a malha de cada bicho e onde fica cada junta; aqui nascem os ossos, e cada pose é uma conta, sem
// animação gravada: o passo acompanha o chão andado, e as poses se misturam aos poucos. Quem decide a pose é animals.js.

import * as THREE from 'three';
import { paintedMaterial } from './painted.js';
import { bakeGeometry, loadAnimalAssets } from './world-assets.js';

// Pelagens, na ordem em que os bichos chegam: cada um de uma cor.
const COATS = {
    chicken: ['#ffffff', '#dba06a', '#8d7f86', '#f2cf86', '#b5694a', '#e9d8d2'],
    cow: ['#4b4048', '#96592f', '#d79a56', '#8b8790'],
    alpaca: ['#fff4e4', '#cf9f70', '#b3a8a6', '#8a6650']
};
// legs: ossos das pernas e a hora de cada uma no passo; stride: chão de um passo (m); eat e low: pescoço e cabeça para
// baixo (radianos), quanto o pescoço estica e quanto o corpo se abaixa na frente; sit: quanto o corpo desce ao deitar;
// tuck: tamanho da perna dobrada.
const BUILD = {
    chicken: { legs: [['LegL', 0], ['LegR', Math.PI]], stride: 0.15, swing: 0.75, eat: [1.0, 0, 0.5, 0.75], low: [0.35, 0.2], sit: 0.13, tuck: 0.3, peck: true, hop: 0.16 },
    cow: { legs: [['LegFL', 0], ['LegBR', 0.35], ['LegFR', Math.PI], ['LegBL', Math.PI + 0.35]], stride: 0.42, swing: 0.5, eat: [1.3, -0.2, 0.4, 0.2], low: [0.5, 0.2], sit: 0.26, tuck: 0.65, hop: 0.16 },
    alpaca: { legs: [['LegFL', 0], ['LegBR', 0.35], ['LegFR', Math.PI], ['LegBL', Math.PI + 0.35]], stride: 0.46, swing: 0.48, eat: [2.05, -0.7, 0.45, 0.22], low: [0.45, 0.3], sit: 0.38, tuck: 0.65, hop: 0.2 }
};

const bodies = new Map(); // espécie → { geometry, map, rig }
const coats = new Map();
const bodyOf = (assets, species) => {
    if (!bodies.has(species)) {
        const part = assets.get(species).parts[0], geometry = bakeGeometry(part), pair = geometry.attributes._bones, n = pair.count;
        const index = new Uint8Array(n * 4), weight = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
            const w = pair.getZ(i) / 255;
            index.set([pair.getX(i), pair.getY(i)], i * 4);
            weight.set([1 - w, w], i * 4);
        }
        geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
        geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
        geometry.deleteAttribute('_bones');
        geometry.computeBoundingSphere();
        bodies.set(species, { geometry, map: part.material.map, rig: assets.rigs[species] });
    }
    return bodies.get(species);
};
const coatOf = (species, map, nth) => {
    const color = COATS[species][nth % COATS[species].length], key = `${species}${color}`;
    if (!coats.has(key)) coats.set(key, paintedMaterial(map, { name: 'pelagem', snow: 0, coat: color }));
    return coats.get(key);
};

const { sin, cos, abs, max, min, PI } = Math;
const pulse = (t, every, length) => { const k = t % every; return k < length ? sin(k / length * PI) : 0; };

// nth: é o quantos dessa espécie (escolhe a pelagem).
export async function createCritter(species, nth = 0) {
    const { geometry, map, rig } = bodyOf(await loadAnimalAssets(), species), build = BUILD[species];
    const root = new THREE.Group(), bone = {}, rest = {};
    const bones = rig.map(([name, parent, x, y, z], i, all) => {
        const b = bone[name] = new THREE.Bone(), from = parent < 0 ? [0, 0, 0] : all[parent].slice(2);
        b.position.set(x - from[0], y - from[1], z - from[2]);
        rest[name] = b.position.clone();
        return b;
    });
    rig.forEach(([, parent], i) => (parent < 0 ? root : bones[parent]).add(bones[i]));
    root.updateMatrixWorld(true);
    const tall = rest[build.legs[0][0]].y + rest.Body.y; // altura da perna
    const mesh = new THREE.SkinnedMesh(geometry, coatOf(species, map, nth)), skeleton = new THREE.Skeleton(bones);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.boundingSphere = geometry.boundingSphere.clone();
    mesh.boundingSphere.radius *= 1.35; // o pescoço sai da forma parada quando o bicho pasta
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);

    // Valores que correm atrás da pose pedida, um pouco a cada quadro.
    const now = { neck: 0, head: 0, reach: 0, bow: 0, yaw: 0, roll: 0, walk: 0, run: 0, sit: 0, eyes: 1, wag: 1, flap: 0 };
    const seed = Math.random() * 100;
    let pose = 'idle', since = 0, step = seed, blinkAt = 1 + Math.random() * 4, earAt = 2 + Math.random() * 5, side = 1;
    const set = name => { if (name !== pose) { pose = name; since = 0; } };
    const again = name => { pose = name; since = 0; }; // repete a pose mesmo se já estiver nela

    // moved: chão andado neste quadro (m); look: para que lado está a pessoa que chegou perto (radianos); joy: ganhou carinho; asleep: noite.
    const update = (dt, time, { moved = 0, look = 0, joy = false, asleep = false } = {}) => {
        since += dt;
        const t = time + seed, moving = moved > 0.0001, fast = pose === 'run';
        const want = { neck: 0, head: 0, reach: 0, bow: 0, yaw: look, roll: 0, walk: moving ? 1 : 0, run: moving && fast ? 1 : 0, sit: 0, eyes: 1, wag: joy ? 3 : 1, flap: 0 };
        if (pose === 'eat') {
            [want.neck, want.head, want.reach, want.bow] = build.eat;
            want.yaw = 0.25 * sin(t * 0.7);
            // Galinha: três bicadas e olha em volta. Os outros mastigam de cabeça baixa.
            if (build.peck) { const k = t % 2.6; if (k > 1.7) { want.neck = 0.1; want.head = want.reach = want.bow = 0; } else { const dip = 0.8 + 0.2 * sin(t * 13); want.neck *= dip; want.bow *= dip; } } else want.head += 0.07 * sin(t * 7);
        } else if (pose === 'low') {
            [want.neck, want.head] = build.low;
            want.yaw += 0.2 * sin(t * 0.5);
        } else if (pose === 'look') {
            // A galinha vira a cabeça aos trancos; os outros, devagar.
            want.yaw = look + (build.peck ? Math.round(sin(t * 1.9) * 2 + sin(t * 3.1)) * 0.28 : 0.55 * sin(t * 1.1));
            want.roll = build.peck ? 0.12 * Math.round(sin(t * 2.3)) : 0.08 * sin(t * 0.9);
            want.neck = -0.06;
        } else if (pose === 'rest') {
            want.sit = 1;
            want.neck = asleep ? 0.55 : 0.12; want.head = asleep ? 0.35 : 0.05;
            want.yaw = asleep ? 0.35 * side : want.yaw * 0.6;
            want.eyes = asleep ? 0 : 1; want.wag = asleep ? 0.15 : 0.6;
        } else if (pose === 'nuzzle') {
            want.roll = 0.3 * sin(since * 7) * max(0, 1 - since / 1.4); want.neck = 0.22; want.yaw = look; // esfrega a cabeça
        } else if (pose === 'idle') {
            want.neck = 0.03 * sin(t * 0.8); want.yaw += 0.1 * sin(t * 0.43);
        }
        if (joy && build.peck) want.flap = 1;
        if (moving && fast && build.peck) want.flap = 0.8;
        if (joy && pose !== 'jump') want.eyes = 0; // olhinho fechado de gosto
        for (const key in now) now[key] += (want[key] - now[key]) * min(1, dt * (key === 'walk' || key === 'run' ? 10 : key === 'eyes' ? 18 : key === 'sit' ? 3 : build.peck ? 11 : 5));

        // Passo: anda junto com o chão. No galope, as pernas da frente vão juntas, depois as de trás.
        step += moved / (build.stride * (1 + now.run * 0.9)) * PI;
        for (const [name, off] of build.legs) {
            const gallop = name[3] === 'F' ? 0 : name[3] === 'B' ? 2.3 : off, at = step + off + (gallop - off) * now.run;
            bone[name].rotation.x = sin(at) * build.swing * now.walk * (1 + now.run * 0.35) - now.sit * 1.45 - now.bow;
        }
        // Pulinho de alegria: dois saltos que vão diminuindo.
        const jump = pose === 'jump' && since < 1.1 ? abs(sin(since / 1.1 * PI * 2)) * build.hop * (1 - since / 1.5) : 0;
        const hop = now.run * max(0, sin(step + 0.6)) * 0.12 * (build.peck ? 0.3 : 1), breath = sin(t * (asleep ? 1.2 : 2)) * 0.5;
        const body = bone.Body;
        // Perna aberta alcança menos: o corpo desce com ela, e o pé não sai do chão.
        const open = tall * (1 - cos(build.swing * now.walk * sin(step))) * (1 - 0.5 * now.run);
        body.position.y = rest.Body.y - now.sit * build.sit - open - now.bow * tall * 0.2 + hop + jump;
        body.rotation.x = now.run * 0.09 * cos(step) - (jump ? 0.18 * cos(since / 1.1 * PI * 4) : 0) + now.bow;
        // Corpo inclinado: cada perna encolhe ou estica até o chão.
        for (const [name] of build.legs) {
            const at = rest[name], high = body.position.y - hop - jump + open + at.y * cos(now.bow) - at.z * sin(now.bow);
            bone[name].scale.y = now.sit > 0.01 ? 1 - (1 - build.tuck) * now.sit : max(0.6, min(1.15, high / tall));
        }
        body.rotation.z = sin(step) * now.walk * (build.peck ? 0.07 : 0.025);
        body.scale.set(1 + breath * 0.012, 1 + breath * 0.018, 1 + breath * 0.006);

        const { Neck: neck, Neck2: neck2, Head: head, Eyes: eyes } = bone, part = neck2 ? 0.55 : 1, nod = now.walk * sin(step * 2) * (build.peck ? 0 : 0.05);
        neck.rotation.x = now.neck * part + nod;
        neck.rotation.y = now.yaw * 0.35;
        if (build.peck) neck.position.z = rest.Neck.z + now.walk * 0.022 * sin(step * 2); // a cabeça vai e volta no passo
        if (neck2) { neck2.rotation.x = now.neck * 0.45; neck2.rotation.y = now.yaw * 0.2; }
        for (const b of neck2 ? ['Neck2', 'Head'] : ['Head']) bone[b].position.copy(rest[b]).multiplyScalar(1 + now.reach); // estica até o chão
        head.rotation.set(now.head - nod * 0.6, now.yaw * (neck2 ? 0.45 : 0.65), now.roll);

        if ((blinkAt -= dt) < -0.13) blinkAt = 1.5 + Math.random() * 4.5;
        // Olho fechado: encolhe e entra no rosto, e aparece o risquinho pintado embaixo.
        const lid = blinkAt < 0 ? 0 : min(1, now.eyes * 1.05);
        eyes.scale.set(0.8 + 0.2 * lid, max(0.05, lid), 1);
        eyes.position.z = rest.Eyes.z - (1 - lid) * tall * 0.11;
        const wag = now.wag;
        if (bone.Tail2) {
            bone.Tail.rotation.z = sin(t * (1.2 + wag)) * 0.16 * min(1.6, wag) + pulse(t, 5.3, 0.9) * 0.5 * side;
            bone.Tail2.rotation.z = sin(t * (1.2 + wag) - 0.9) * 0.3 * min(1.6, wag);
            bone.Tail.rotation.x = -now.run * 0.9;
        } else bone.Tail.rotation.set(build.peck ? 0.05 * sin(t * 1.4) + now.sit * 0.2 : 0, 0, sin(t * (2 + wag * 4)) * (build.peck ? 0.06 : 0.22) * min(1.5, wag));
        if (bone.EarL) {
            if ((earAt -= dt) < -0.35) { earAt = 2.5 + Math.random() * 6; side = -side; }
            const flick = earAt < 0 ? sin(-earAt / 0.35 * PI * 2) * 0.35 : 0, droop = now.sit * 0.1 + now.run * 0.35;
            bone.EarL.rotation.z = -droop + (side > 0 ? flick : 0); bone.EarR.rotation.z = droop + (side < 0 ? flick : 0);
        }
        if (bone.WingL) {
            const beat = now.flap * (0.55 + 0.45 * sin(t * 34));
            bone.WingL.rotation.z = beat * 1.3 + breath * 0.02; bone.WingR.rotation.z = -beat * 1.3 - breath * 0.02;
        }
    };
    return { object: root, set, again, update, dispose: () => skeleton.dispose(), get pose() { return pose; } };
}
