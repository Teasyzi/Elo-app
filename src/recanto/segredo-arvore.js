// O segredo do Recanto: a árvore com a porta amarrada por um fio vermelho. Dorme sem folhas, e acorda com a copa cor-de-rosa e as lanternas.
// É montada por código; só as folhas vêm dos modelos do jogo (leaves: [{ geometry, map }], quatro formatos).
//   tree.open: 1 = a copa abre uma janela para quem está atrás dela (painted.js) · tree.state({ crown, light, thread, lanterns, magic }) · tree.door(0 a 1) · tree.bow(0 a 1: quanto o laço soltou) · tree.eyes(bool) · tree.shake(k)
import * as THREE from 'three';
import { focus, focusWindow } from './painted.js';
import { V, clamp, color, dice, melt, mesh, mix, paint, smooth, surface, tube } from './segredo-pecas.js';

const DARK = '#4d2f27', BARK = '#9a6a4d', MOSS = '#7f8a45', RED = '#e11d48', TOP = 5.1;
const DOOR = { w: 1.22, h: 2.05, z: 1.62 };
export const TREE_RADIUS = 1.75; // onde a pessoa não passa
const TONES = [['#d42a63', '#ff9dba'], ['#e8447c', '#ffc0d2'], ['#bf2456', '#ff7da3'], ['#ef5b8d', '#ffd6e2']];

// ---------- Tronco ----------
const middle = y => V(0.22 * Math.sin(y * 0.55) * smooth(1.8, 5, y), 0, -0.12 * smooth(2, 5, y));
const girth = (a, y) => { // a = 0 olha para a frente (+z), onde fica a porta
    const front = Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a)) / 0.62) ** 4)), body = 1.12 + 0.55 * Math.exp(-y * 0.9) + 0.28 * smooth(3.6, 5.2, y);
    const roots = Math.exp(-y * 1.7) * 1.25 * Math.max(0, Math.cos(a * 3.5 + 1.95)) ** 1.6 + Math.exp(-y * 2.6) * 0.5 * Math.max(0, Math.cos(a * 5 - 0.6)) ** 3;
    const bark = 0.055 * Math.sin(a * 13 + 1.7 * Math.sin(y * 1.1 + a * 2)) + 0.03 * Math.sin(a * 29 + y * 2.3);
    return body + roots * (1 - front) + bark * (1 - 0.85 * front * smooth(2.7, 2.2, y));
};
const onTrunk = (a, y, out = 0) => { const c = middle(y), r = girth(a, y) + out; return V(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r); };
const trunk = () => {
    const dark = color(DARK), light = color(BARK), moss = color(MOSS);
    return surface(128, 64, (u, v) => {
        const y = -0.15 + (TOP + 0.15) * v ** 1.25, a = u * Math.PI * 2, p = onTrunk(a, Math.max(0, y)); p.y = y;
        const grain = 0.5 + 0.5 * Math.sin(a * 13 + 1.7 * Math.sin(y * 1.1 + a * 2)), fine = 0.5 + 0.5 * Math.sin(a * 29 + y * 2.3);
        const c = dark.clone().lerp(light, 0.18 + 0.6 * grain + 0.2 * fine).lerp(moss, 0.45 * Math.max(0, Math.sin(a * 2.1 + 0.6)) * Math.exp(-y * 0.9));
        return [p, c.multiplyScalar(0.8 + 0.2 * smooth(0, 0.7, y))];
    });
};
// Galho que afina. add(malha) guarda; devolve a curva para os galhinhos saírem dela.
const branch = (points, thick, thin, add) => {
    const curve = new THREE.CatmullRomCurve3(points), long = 18, sides = 10, frame = curve.computeFrenetFrames(long), dark = color(DARK), light = color(BARK);
    add(surface(sides, long, (u, v) => {
        const i = Math.round(v * long), k = Math.round(u * sides), a = u * Math.PI * 2, r = mix(thick, thin, v ** 0.8) * (1 + 0.1 * Math.sin(k * 2.4 + i));
        const out = frame.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[i], Math.sin(a));
        return [curve.getPointAt(v).addScaledVector(out, r), dark.clone().lerp(light, 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(k * 2.4 + i * 0.6)))];
    }));
    return curve;
};
const branches = add => {
    const rnd = dice(7), tips = [], count = 7;
    for (let i = 0; i < count; i++) {
        const a = i / count * Math.PI * 2 + 0.35, tall = i % 2 ? 1.25 : 0.55, b = middle(4.4), way = V(Math.sin(a), 0, Math.cos(a)), long = 3.1 + rnd() * 0.9;
        const from = V(b.x, 4.25, b.z).addScaledVector(way, 0.75), to = V(b.x, 5.6 + tall * 1.6 + rnd() * 0.5, b.z).addScaledVector(way, long);
        const main = branch([from, from.clone().addScaledVector(way, 0.7).add(V(0, 0.75, 0)), from.clone().lerp(to, 0.62).add(V(0, 0.35, 0)), to], 0.52, 0.12, add);
        tips.push(to);
        for (let k = 0; k < 3; k++) {
            const start = main.getPointAt(0.45 + k * 0.2), side = a + (k % 2 ? 1 : -1) * (0.7 + rnd() * 0.5);
            const end = start.clone().addScaledVector(V(Math.sin(side), 0.45 + rnd() * 0.6, Math.cos(side)), 1.15 + rnd() * 0.7);
            const small = branch([start, start.clone().lerp(end, 0.5).add(V(0, 0.12, 0)), end], 0.17, 0.045, add);
            if (k !== 1) tips.push(end);
            for (let q = 0; q < 2; q++) {
                const twig = small.getPointAt(0.55 + q * 0.35), t = side + (q ? 0.8 : -0.8), leaf = twig.clone().add(V(Math.sin(t) * 0.6, 0.35 + rnd() * 0.3, Math.cos(t) * 0.6));
                branch([twig, twig.clone().lerp(leaf, 0.5).add(V(0, 0.06, 0)), leaf], 0.05, 0.018, add);
            }
        }
    }
    const top = V(middle(5).x, 7.9, middle(5).z);
    branch([V(middle(4.4).x, 4.3, middle(4.4).z), V(middle(5).x + 0.15, 5.9, middle(5).z), top], 0.62, 0.14, add);
    tips.push(top);
    return { tips, top };
};

// ---------- Copa: as folhas das árvores do jogo, na cor do fio ----------
const crownMaterial = (map, [low, high], magic, open) => {
    const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide });
    m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { uMagic: magic, uFocus: focus, uOpen: open, uLow: { value: color(low) }, uHigh: { value: color(high) } });
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uLow, uHigh, uFocus; uniform float uMagic, uOpen; varying vec3 vAt;')
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uMagic;')
            .replace('#include <map_fragment>', `${focusWindow('uOpen')}\nvec4 leafTex = texture2D(map, vMapUv); diffuseColor.a *= leafTex.a; diffuseColor.rgb = mix(uLow, uHigh, smoothstep(0.02, 0.6, dot(leafTex.rgb, vec3(0.333))));`);
    };
    m.customProgramCacheKey = () => 'segredo-copa';
    return m;
};
const makeCrown = (leaves, tips, top, magic, open) => {
    const group = new THREE.Group(), rnd = dice(41);
    const ring = Array.from({ length: 9 }, (_, i) => (i === 8 ? V(top.x, 9.1, top.z) : V(top.x + Math.sin(i / 8 * Math.PI * 2) * 1.9, 8.1 + 0.35 * (i % 2), top.z + Math.cos(i / 8 * Math.PI * 2) * 1.9)));
    const shapes = leaves.map(({ geometry }) => { geometry.computeBoundingBox(); const size = geometry.boundingBox.getSize(V()); return { center: geometry.boundingBox.getCenter(V()), reach: Math.max(size.x, size.y, size.z) }; });
    const lots = leaves.map(() => []);
    [...tips, ...ring].forEach((p, i) => {
        const n = i % leaves.length;
        lots[n].push({ at: p.clone().add(V(0, 0.15, 0)), size: (3.1 + rnd()) / shapes[n].reach, turn: rnd() * 6.28, late: Math.min(1, p.distanceTo(top) / 5) * 0.55, center: shapes[n].center });
    });
    const meshes = leaves.map(({ geometry, map }, n) => {
        const m = new THREE.InstancedMesh(geometry, crownMaterial(map, TONES[n % TONES.length], magic, open), lots[n].length);
        m.castShadow = true; m.frustumCulled = false;
        group.add(m);
        return m;
    });
    const matrix = new THREE.Matrix4(), shift = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = V(0, 1, 0), size = V();
    let last = -1;
    return {
        group,
        grow(k) {
            group.visible = k > 0.001;
            if (!group.visible || k === last) return;
            last = k;
            meshes.forEach((m, n) => {
                lots[n].forEach((leaf, i) => {
                    const grown = smooth(leaf.late, leaf.late + 0.45, k), s = Math.max(0.0001, leaf.size * grown * (1 + 0.12 * Math.sin(grown * Math.PI)));
                    matrix.compose(leaf.at, turn.setFromAxisAngle(up, leaf.turn), size.setScalar(s)).multiply(shift.makeTranslation(-leaf.center.x, -leaf.center.y, -leaf.center.z));
                    m.setMatrixAt(i, matrix);
                });
                m.instanceMatrix.needsUpdate = true;
            });
        }
    };
};

// ---------- Porta ----------
const arch = (w, h, r = w / 2) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath(); return s; };
const plate = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 28 });
const fitted = map => { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / DOOR.w, 1 / DOOR.h); map.offset.set(0.5, 0); return map; };
const planks = () => fitted(paint(512, 896, (g, w, h) => {
    g.fillStyle = '#7b4326'; g.fillRect(0, 0, w, h);
    ['#8a4c2b', '#7a4024', '#955433', '#824627', '#8d5130'].forEach((tint, i) => {
        const x = i * w / 5;
        g.fillStyle = tint; g.fillRect(x + 3, 0, w / 5 - 6, h);
        g.strokeStyle = 'rgba(60,25,12,.35)'; g.lineWidth = 3;
        for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + 14 + k * 17, 0); for (let y = 60; y < h + 60; y += 60) g.lineTo(x + 14 + k * 17 + Math.sin(y * 0.02 + k + i) * 6, y); g.stroke(); }
        g.fillStyle = 'rgba(40,14,8,.8)'; g.fillRect(x - 3, 0, 6, h);
    });
    [h * 0.2, h * 0.8].forEach(y => {
        g.fillStyle = '#4a4650'; g.fillRect(0, y - 26, w, 52); g.fillStyle = '#6b6672'; g.fillRect(0, y - 26, w, 10);
        g.fillStyle = '#2f2c35'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(44 + k * 84, y + 2, 10, 0, 7); g.fill(); }
    });
}));
const inside = () => fitted(paint(256, 430, (g, w, h) => {
    const light = g.createRadialGradient(w / 2, h * 0.62, 10, w / 2, h * 0.6, h * 0.62);
    [[0, '#ffe7ae'], [0.35, '#ffb55c'], [0.7, '#c05a2c'], [1, '#4a1a1c']].forEach(([k, c]) => light.addColorStop(k, c));
    g.fillStyle = light; g.fillRect(0, 0, w, h);
}));

function makeDoor(red) {
    const { w, h, z } = DOOR, group = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: '#d9a441' });
    group.position.set(0, 0.16, z);
    // Parte parada: moldura, pedras do arco e degrau.
    const still = new THREE.Group(), frame = arch(w + 0.5, h + 0.27), stones = ['#b9ab9c', '#a4978b', '#cbbfae'].map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
    frame.holes.push(new THREE.Path(arch(w + 0.02, h + 0.01).getPoints(28)));
    still.add(mesh(plate(frame, 0.24), new THREE.MeshLambertMaterial({ color: '#c08a5b' }), { at: [0, 0, -0.06] }));
    for (let i = 0; i < 11; i++) {
        const a = Math.PI * (i + 0.5) / 11, r = w / 2 + 0.36;
        still.add(mesh(new THREE.DodecahedronGeometry(0.15, 0), stones[i % 3], { at: [Math.cos(a) * r, h - w / 2 + Math.sin(a) * r, 0.02], turn: [i, i * 2, i], size: [1.1, 0.95, 0.9] }));
    }
    still.add(mesh(new THREE.CylinderGeometry(0.98, 1.08, 0.17, 26), stones[2], { at: [0, -0.09, 0.25], size: [1, 1, 0.62] }));
    group.add(melt(still));
    group.add(mesh(new THREE.ShapeGeometry(arch(w, h), 28), new THREE.MeshBasicMaterial({ map: inside() }), { at: [0, 0, -0.03] }));
    // A folha da porta gira na dobradiça da esquerda.
    const hinge = new THREE.Group(), leaf = new THREE.Group(), board = arch(w, h), hole = new THREE.Path();
    hinge.position.x = -w / 2; leaf.position.x = w / 2; hinge.add(leaf); group.add(hinge);
    hole.absarc(0, 1.42, 0.27, 0, Math.PI * 2, true); board.holes.push(hole);
    const wood = mesh(plate(board, 0.09), new THREE.MeshLambertMaterial({ map: planks() })); wood.castShadow = wood.receiveShadow = true;
    const glass = new THREE.MeshBasicMaterial({ color: '#33202c' });
    const metal = new THREE.Group(), cross = new THREE.Group(), eyes = new THREE.Group();
    metal.add(mesh(new THREE.TorusGeometry(0.28, 0.045, 12, 40), gold, { at: [0, 1.42, 0.12] }), mesh(new THREE.SphereGeometry(0.06, 18, 14), gold, { at: [0.42, 0.95, 0.16] }));
    [[0.03, 0.54], [0.54, 0.03]].forEach(([x, y]) => cross.add(mesh(new THREE.BoxGeometry(x, y, 0.03), gold, { at: [0, 1.42, 0.09] })));
    const white = new THREE.MeshBasicMaterial({ color: '#fffbe8' }), black = new THREE.MeshBasicMaterial({ color: '#1c0b10' });
    [-1, 1].forEach(s => eyes.add(mesh(new THREE.SphereGeometry(0.062, 20, 16), white, { at: [s * 0.068, 0, 0], size: [0.85, 1.15, 0.4] }),
        mesh(new THREE.SphereGeometry(0.036, 16, 12), black, { at: [s * 0.068 + 0.006, -0.008, 0.02], size: [0.9, 1.2, 0.4] })));
    melt(eyes, { cast: false, receive: false }); eyes.position.set(0, 1.405, 0.05); eyes.scale.setScalar(1.75); eyes.visible = false;
    leaf.add(wood, mesh(new THREE.CircleGeometry(0.27, 36), glass, { at: [0, 1.42, 0.02] }), melt(metal), melt(cross), eyes);
    const light = new THREE.PointLight('#ffb765', 0, 6, 1.6); light.position.set(0, 1.5, 0.75); group.add(light);
    // O laço, na frente de tudo.
    const bow = new THREE.Group(), knot = new THREE.Group(), front = 0.3, cords = new THREE.Group();
    [1, -1].forEach(s => cords.add(mesh(tube([V(-0.98 * s, 1.72, -0.2), V(-0.72 * s, 1.55, front - 0.02), V(0, 0.86, front), V(0.72 * s, 0.4, front - 0.02), V(0.98 * s, 0.25, -0.2)], 0.05, 60), red)));
    [-1, 1].forEach(s => knot.add(mesh(tube([V(0, 0, 0), V(s * 0.2, 0.17, 0.05), V(s * 0.4, 0.12, 0.04), V(s * 0.38, -0.08, 0.02), V(s * 0.18, -0.07, 0.04)], 0.05, 50, 10, true), red),
        mesh(tube([V(s * 0.03, 0, 0.02), V(s * 0.14, -0.2, 0.06), V(s * 0.2, -0.42, 0.03), V(s * 0.17, -0.58, 0.05)], 0.042, 24), red)));
    knot.add(mesh(new THREE.SphereGeometry(0.095, 20, 16), red));
    melt(cords); melt(knot); knot.position.set(0, 0.86, front + 0.05); bow.add(cords, knot); group.add(bow);
    return { group, hinge, bow, knot, cords, cross, eyes, glass, light };
}

export function createTree({ leaves }) {
    const group = new THREE.Group(), magic = { value: 0.12 }, open = { value: 1 };
    const wood = new THREE.Group(), bark = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), red = new THREE.MeshLambertMaterial({ color: RED, emissive: '#c1123c', emissiveIntensity: 0.35 });
    const add = geometry => wood.add(new THREE.Mesh(geometry, bark));
    add(trunk());
    const { tips, top } = branches(add);
    group.add(melt(wood));
    const crown = makeCrown(leaves, tips, top, magic, open); group.add(crown.group);
    const pink = new THREE.PointLight('#ff7fa6', 0, 13, 1.4); pink.position.set(0, 4.6, 3.4); group.add(pink);
    const door = makeDoor(red); group.add(door.group);

    // Fio vermelho: cinco voltas embaixo dos galhos, uma na altura da porta e os fios das lanternas.
    const thread = new THREE.Group(), wind = [], low = [];
    for (let i = 0; i <= 260; i++) { const k = i / 260, a = Math.PI * 0.85 + k * Math.PI * 10; wind.push(onTrunk(a, mix(2.75, 4.75, k) + 0.12 * Math.sin(a + 1), 0.055)); }
    for (let i = 0; i <= 60; i++) { const k = i / 60; low.push(onTrunk(mix(0.62, Math.PI * 2 - 0.62, k), 1.5 + 0.25 * Math.sin(k * 9) - 0.3 * Math.sin(k * Math.PI), 0.06)); }
    thread.add(mesh(tube(wind, 0.055, 520, 6), red), mesh(tube(low, 0.055, 160, 6), red));
    const hang = [0, 1, 2, 4, 5, 6, 8, 9, 11, 13, 14, 17].map((n, i) => {
        const tip = tips[n % tips.length], from = tip.clone().multiplyScalar(0.86); from.y = tip.y - 0.25;
        const to = from.clone(); to.y -= 0.9 + (i % 3) * 0.45;
        thread.add(mesh(tube([from, from.clone().lerp(to, 0.5).add(V(0.03, 0, 0)), to], 0.014, 10, 5), red));
        return to;
    });
    group.add(melt(thread));
    const caps = new THREE.Group(), lid = new THREE.MeshLambertMaterial({ color: '#3b1a1f' }), paper = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 18, 14).scale(1, 1.15, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), hang.length);
    hang.forEach((p, i) => { paper.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p)); [0.24, -0.24].forEach(y => caps.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14), lid, { at: [p.x, p.y + y, p.z] }))); });
    group.add(melt(caps), paper);

    const off = color('#8b7a72'), lit = color('#ffdf96'), shut = color('#33202c'), warm = color('#ffcf74'), tint = new THREE.Color();
    const tree = {
        group, crown: crown.group, open, red, onTrunk, lights: { pink, door: door.light }, meshes: [], parts: door,
        state({ crown: grown = 0, light = 0, thread: shine = 0.35, lanterns = 0, magic: spell = magic.value } = {}) {
            magic.value = spell;
            crown.grow(clamp(grown));
            pink.intensity = 26 * clamp(grown) * spell;
            door.glass.color.copy(shut).lerp(warm, clamp(light)); door.light.intensity = Math.max(0, light) * 5;
            red.emissiveIntensity = shine;
            hang.forEach((_, i) => paper.setColorAt(i, tint.copy(off).lerp(lit, smooth(i / 14, i / 14 + 0.16, lanterns))));
            paper.instanceColor.needsUpdate = true;
        },
        door(k) { door.hinge.rotation.y = -1.9 * k; door.bow.visible = k === 0; },
        // Cada número certo solta um pouco o laço.
        bow(k) { door.knot.position.y = 0.86 - 0.14 * k; door.knot.rotation.z = 0.3 * k; door.knot.scale.set(1 + 0.3 * k, 1 - 0.25 * k, 1); door.cords.scale.set(1, 1 - 0.1 * k, 1); door.cords.position.z = 0.05 * k; },
        eyes(on) { door.eyes.visible = on; door.cross.visible = !on; },
        shake(k) { door.hinge.position.z = k * 0.05; door.bow.position.z = k * 0.07; }
    };
    group.traverse(o => { if (o.isMesh) tree.meshes.push(o); });
    tree.state({});
    return tree;
}
