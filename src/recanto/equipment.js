// Recanto do Elo · equipamentos da loja no mundo: aspersores na plantação, estufa de vidro e pomar.
// Regras e preços em shared/recanto-perks.js; a compra é na loja (shop.js).

import * as THREE from 'three';
import {
    RECANTO_GREENHOUSE, RECANTO_ORCHARD_SIGN, RECANTO_TREE, RECANTO_TREES, RECANTO_TREE_IDS,
    hasGreenhouse, runSprinklers, treeOf, treeProgress, treeSize
} from '../../shared/recanto-perks.js';
import { RECANTO_FIELD } from '../../shared/recanto.js';
import { productInfo } from '../../shared/recanto-animals.js';
import { bubbleTexture } from './animals.js';
import { addSign } from './estate.js';

const left = ms => { const m = Math.ceil(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
const F = RECANTO_GREENHOUSE.field;
// Paredes da estufa no mundo, alturas e meia largura da porta (no lado da câmera).
const GLASS = { x0: RECANTO_FIELD.x0 + F.i0 - 0.68, x1: RECANTO_FIELD.x0 + F.i1 + 0.68, z0: RECANTO_FIELD.z0 + F.j0 - 0.68, z1: RECANTO_FIELD.z0 + F.j1 + 0.68, wall: 1.55, top: 2.25, door: 0.6 };
const ORCHARD = { minX: -10.4, maxX: -3.2, minZ: 9.1, maxZ: 17 };
export const GREENHOUSE_BOX = { minX: GLASS.x0 - 0.15, maxX: GLASS.x1 + 0.15, minZ: GLASS.z0 - 0.15, maxZ: GLASS.z1 + 0.15 };
export const treeBox = id => { const t = RECANTO_TREES[id]; return { minX: t.x - 0.9, maxX: t.x + 0.9, minZ: t.z - 0.9, maxZ: t.z + 0.9 }; };
// Nada de árvore, flor ou grama aleatória em cima do pomar e da estufa.
export const inEquipmentArea = (x, z, pad = 0.4) => [ORCHARD, GREENHOUSE_BOX].some(b => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad);

// Copa: bolas cobertas de folhas, com a luz já pintada (mais clara em cima e na ponta da folha), uma cor por fruta.
const CROWNS = {
    apple: { low: '#2c6f2f', high: '#8fd45a', fruit: '#e02f36' },
    orange: { low: '#17582f', high: '#5fb548', fruit: '#ff9417' },
    cherry: { low: '#c9548b', high: '#ffe0ec', fruit: '#b80f3a' },
    pear: { low: '#4c8427', high: '#c3e36c', fruit: '#e8d83a' }
};
const PUFFS = [[0, 1.86, 0, 0.6], [0.5, 1.56, 0.14, 0.46], [-0.5, 1.5, 0.16, 0.48], [0.1, 1.44, 0.5, 0.44], [-0.08, 1.56, -0.48, 0.48], [0.3, 1.98, -0.26, 0.38], [-0.32, 1.96, 0.2, 0.36]];
// Fruta: bola em que fica pendurada, direção e quanto sai das folhas.
const FRUITS = [[0, 0.5, 0.15, 1], [1, 0.6, -0.1, 0.7], [1, 0.1, -0.5, 1], [2, -0.6, 0.05, 0.75], [2, -0.1, -0.45, 1], [3, 0.45, -0.1, 0.9], [3, -0.35, -0.4, 0.8], [4, 0.3, 0.1, -1], [6, -0.3, 0.3, 1]].map(([k, x, y, z]) => {
    const [px, py, pz, r] = PUFFS[k], n = (r + 0.07) / Math.hypot(x, y, z);
    return [px + x * n, py + y * n, pz + z * n];
});
const crownGeometry = ({ low, high }) => {
    const a = new THREE.Color(low), b = new THREE.Color(high), c = new THREE.Color(), pos = [], norm = [], col = [];
    const normal = new THREE.Vector3(), side = new THREE.Vector3(), tip = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const add = (x, y, z, light) => {
        pos.push(x, y, z);
        norm.push(normal.x, normal.y, normal.z);
        c.copy(a).lerp(b, Math.max(0, Math.min(1, (y - 1.05) / 1.4 + normal.y * 0.2 + light)));
        col.push(c.r, c.g, c.b);
    };
    PUFFS.forEach(([x, y, z, r]) => {
        // Miolo fechado, mais escuro, para não dar para ver através da copa.
        const g = new THREE.IcosahedronGeometry(r * 0.93, 2), P = g.attributes.position;
        for (let i = 0; i < P.count; i++) {
            normal.fromBufferAttribute(P, i).normalize();
            add(x + P.getX(i), y + P.getY(i), z + P.getZ(i), -0.28);
        }
        g.dispose();
        // Folhas: losangos dobrados no meio, espalhados por igual e caindo um pouco para baixo.
        const count = Math.round(r * 190);
        for (let k = 0; k < count; k++) {
            const h = 1 - 2 * (k + 0.5) / count, around = k * 2.39996 + rnd() * 0.5, flat = Math.sqrt(1 - h * h);
            normal.set(Math.cos(around) * flat, h, Math.sin(around) * flat);
            side.crossVectors(up, normal).normalize().applyAxisAngle(normal, (rnd() - 0.5) * 1.9);
            tip.crossVectors(normal, side).multiplyScalar(-1);
            const long = 0.2 + rnd() * 0.09, wide = long * 0.36, light = (rnd() - 0.5) * 0.24, out = r * (0.9 + rnd() * 0.08);
            const at = (s, t, lift) => [0, 1, 2].map(i => [x, y, z][i] + normal.getComponent(i) * (out + lift) + side.getComponent(i) * s + tip.getComponent(i) * t);
            const root = at(0, -long * 0.4, 0), end = at(0, long * 0.6, 0.1), mid = at(0, long * 0.06, 0.035), l = at(-wide, long * 0.04, 0.075), q = at(wide, long * 0.04, 0.075);
            [[root, l, mid], [mid, l, end], [root, mid, q], [mid, end, q]].forEach(tri => tri.forEach(v => add(...v, light + (v === end ? 0.16 : v === mid ? -0.1 : 0.04))));
        }
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
};

// ctx: { scene, lambert, sfx, fx, burst, invAdd, slotFor, getSave, speed, today, onBuilt, openShop }
export function createEquipment(ctx) {
    const { scene, lambert, sfx, fx, burst, getSave, speed } = ctx;
    const colliders = [], glassGroup = new THREE.Group(), orchard = new THREE.Group(), sprinklers = new THREE.Group();
    scene.add(glassGroup, orchard, sprinklers);
    const box = (group, w, h, d, material, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); group.add(m); return m; };
    const clear = group => { group.traverse(o => { if (o.isSprite) o.material.dispose(); else if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); } }); group.clear(); };

    // ---------- Estufa ----------
    const pane = opacity => new THREE.MeshLambertMaterial({ color: '#d5f3f4', transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    const wallPane = pane(0.2), roofPane = pane(0.11);
    const buildGreenhouse = () => {
        const { x0, x1, z0, z1, wall, top, door } = GLASS, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0;
        const frame = lambert('#f4f7f2'), stone = lambert('#b7a58e');
        const glass = (material, points) => {
            const fan = points.slice(2).flatMap((p, i) => [points[0], points[i + 1], p]).map(p => new THREE.Vector3(...p));
            const g = new THREE.BufferGeometry().setFromPoints(fan);
            g.computeVertexNormals();
            const m = new THREE.Mesh(g, material);
            m.userData.glass = true; // não projeta sombra nem empurra a câmera
            m.renderOrder = 2;
            glassGroup.add(m);
        };
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), lambert('#c4925f'));
        ground.position.set(cx, 0.012, cz);
        glassGroup.add(ground);
        // Base de pedra, vidro e montantes de cada parede. A da porta tem o vão no meio.
        [[x0, z0, x1, z0], [x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, cx - door, z1], [cx + door, z1, x1, z1]].forEach(([ax, az, bx, bz]) => {
            const horiz = az === bz, len = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, n = Math.max(1, Math.round(len / 0.85));
            box(glassGroup, horiz ? len + 0.1 : 0.14, 0.26, horiz ? 0.14 : len + 0.1, stone, mx, 0.13, mz);
            glass(wallPane, [[ax, 0.26, az], [bx, 0.26, bz], [bx, wall, bz], [ax, wall, az]]);
            box(glassGroup, horiz ? len : 0.06, 0.05, horiz ? 0.06 : len, frame, mx, 0.95, mz);
            for (let i = 0; i <= n; i++) box(glassGroup, 0.07, wall - 0.2, 0.07, frame, ax + (bx - ax) * i / n, (wall + 0.2) / 2, az + (bz - az) * i / n);
            colliders.push({ type: 'box', minX: Math.min(ax, bx) - 0.08, maxX: Math.max(ax, bx) + 0.08, minZ: Math.min(az, bz) - 0.08, maxZ: Math.max(az, bz) + 0.08 });
        });
        [z0, z1].forEach(z => box(glassGroup, W + 0.16, 0.08, 0.1, frame, cx, wall, z));
        [x0, x1].forEach(x => { box(glassGroup, 0.1, 0.08, D + 0.1, frame, x, wall, cz); glass(wallPane, [[x, wall, z0], [x, wall, z1], [x, top, cz]]); });
        // Telhado de duas águas, quase invisível para dar para ver a plantação de cima.
        box(glassGroup, W + 0.24, 0.1, 0.1, frame, cx, top, cz);
        const slope = Math.atan2(top - wall, D / 2), run = Math.hypot(top - wall, D / 2);
        [[z0, -1], [z1, 1]].forEach(([z, side]) => {
            glass(roofPane, [[x0, wall, z], [x1, wall, z], [x1, top, cz], [x0, top, cz]]);
            for (let i = 0; i <= 4; i++) box(glassGroup, 0.06, 0.06, run, frame, x0 + W * i / 4, (wall + top) / 2, (z + cz) / 2).rotation.x = side * slope;
        });
        // Porta aberta e degrau.
        const leaf = new THREE.Group();
        [0, 0.55].forEach(z => box(leaf, 0.06, 1.3, 0.06, frame, 0, 0.75, z));
        [0.14, 0.75, 1.38].forEach(y => box(leaf, 0.06, 0.06, 0.6, frame, 0, y, 0.28));
        leaf.position.set(cx + door + 0.03, 0, z1 + 0.04);
        leaf.rotation.y = 0.5;
        glassGroup.add(leaf);
        box(glassGroup, door * 2, 0.04, 0.5, stone, cx, 0.02, z1 + 0.2);
    };

    // ---------- Pomar ----------
    const trunkMat = lambert('#8a5a3a'), leafMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const ents = {};
    let treeTimer = 0;
    const buildOrchard = () => {
        Object.keys(ents).forEach(id => delete ents[id]);
        addSign(orchard, lambert, RECANTO_ORCHARD_SIGN.x, RECANTO_ORCHARD_SIGN.z, ['POMAR', 'Mudas na loja'], '#166534');
        RECANTO_TREE_IDS.forEach(id => {
            const spot = RECANTO_TREES[id], dirt = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24).rotateX(-Math.PI / 2), lambert('#a9784c'));
            dirt.position.set(spot.x, 0.014, spot.z);
            orchard.add(dirt);
            if (!treeOf(getSave(), id)) return;
            const look = CROWNS[id], tree = new THREE.Group();
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.21, 1.2, 9), trunkMat);
            trunk.position.y = 0.6;
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.6, 7), trunkMat);
            branch.position.set(0.2, 1.05, 0.08);
            branch.rotation.z = -0.7;
            const crown = new THREE.Mesh(crownGeometry(look), leafMat);
            crown.userData.ownLight = true; // a luz da copa já vem pintada: sem a sombra de uma folha na outra
            const fruits = new THREE.Group(), fruitMat = new THREE.MeshLambertMaterial({ color: look.fruit, emissive: look.fruit, emissiveIntensity: 0.18 });
            const fruitGeo = new THREE.SphereGeometry(id === 'cherry' ? 0.085 : 0.125, 12, 9);
            const hang = (x, y, z) => { const f = new THREE.Mesh(fruitGeo, fruitMat); f.position.set(x, y, z); if (id === 'pear') f.scale.set(0.9, 1.25, 0.9); fruits.add(f); };
            FRUITS.forEach(([x, y, z]) => { hang(x, y, z); if (id === 'cherry') hang(x + 0.13, y - 0.04, z); });
            const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(spot.emoji), transparent: true, depthWrite: false }));
            bubble.scale.setScalar(0.6);
            bubble.position.set(spot.x, 2.9, spot.z);
            bubble.visible = fruits.visible = false;
            tree.add(trunk, branch, crown, fruits);
            tree.position.set(spot.x, 0, spot.z);
            orchard.add(tree, bubble);
            ents[id] = { tree, crown, fruits, bubble };
            colliders.push({ type: 'circle', x: spot.x, z: spot.z, r: 0.34 });
        });
    };

    // ---------- Aspersores ----------
    const parts = {
        base: new THREE.CylinderGeometry(0.26, 0.32, 0.1, 14), post: new THREE.CylinderGeometry(0.06, 0.08, 0.42, 10), head: new THREE.SphereGeometry(0.1, 12, 8),
        arm: new THREE.CylinderGeometry(0.026, 0.026, 0.56, 8).rotateZ(Math.PI / 2), tip: new THREE.SphereGeometry(0.045, 8, 6),
        stone: lambert('#9aa6b2'), metal: lambert('#2f9fd8'), gold: lambert('#f2c230')
    };
    const heads = new Map(); // "i,j" → { head, wet: segundos girando }
    let sprinklerSig = null;
    const syncSprinklers = () => {
        const keys = Object.entries(getSave().tiles).filter(([, t]) => t.s).map(([k]) => k), sig = keys.join('|');
        if (sig === sprinklerSig) return;
        sprinklerSig = sig;
        sprinklers.clear();
        heads.clear();
        keys.forEach(key => {
            const [i, j] = key.split(',').map(Number), g = new THREE.Group(), head = new THREE.Group();
            const put = (parent, geo, mat, x, y) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); parent.add(m); };
            put(g, parts.base, parts.stone, 0, 0.13);
            put(g, parts.post, parts.metal, 0, 0.36);
            put(head, parts.head, parts.metal, 0, 0);
            put(head, parts.arm, parts.metal, 0, 0.03);
            [0.28, -0.28].forEach(x => put(head, parts.tip, parts.gold, x, 0.03));
            head.position.y = 0.6;
            g.add(head);
            g.position.set(RECANTO_FIELD.x0 + i, 0, RECANTO_FIELD.z0 + j);
            sprinklers.add(g);
            heads.set(key, { head, wet: 0 });
        });
        ctx.onBuilt?.();
    };
    // Rega o que estiver seco em volta. Devolve quantos quadrados foram regados.
    const sprinkle = () => {
        const runs = runSprinklers(getSave().tiles, Date.now(), ctx.today());
        runs.forEach(({ i, j, cells }) => {
            const h = heads.get(`${i},${j}`);
            if (h) h.wet = 1.6;
            cells.forEach(c => burst({ x: RECANTO_FIELD.x0 + c.i, z: RECANTO_FIELD.z0 + c.j }, 'water'));
        });
        if (runs.length) sfx('water');
        return runs.reduce((n, r) => n + r.cells.length, 0);
    };

    const sync = () => {
        colliders.length = 0;
        clear(glassGroup);
        clear(orchard);
        if (hasGreenhouse(getSave())) buildGreenhouse();
        buildOrchard();
        treeTimer = 0;
        syncSprinklers();
        ctx.onBuilt?.();
    };
    const update = (dt, time) => {
        heads.forEach(h => { h.wet = Math.max(0, h.wet - dt); h.head.rotation.y += dt * (h.wet ? 14 : 0.5); });
        if ((treeTimer -= dt) <= 0) {
            treeTimer = 1;
            const now = Date.now();
            Object.entries(ents).forEach(([id, e]) => {
                const t = treeOf(getSave(), id);
                e.tree.scale.setScalar(treeSize(t, now, speed()));
                e.fruits.visible = e.bubble.visible = treeProgress(t, now, speed()) >= 1;
            });
        }
        Object.values(ents).forEach((e, k) => {
            e.crown.rotation.z = Math.sin(time * 0.9 + k * 1.7) * 0.018;
            if (e.bubble.visible) e.bubble.position.y = 2.85 + Math.abs(Math.sin(time * 3 + k)) * 0.1;
        });
    };
    const actionAt = player => {
        const near = (at, d) => Math.hypot(player.x - at.x, player.z - at.z) < d;
        for (const id of RECANTO_TREE_IDS) {
            const spot = RECANTO_TREES[id], tree = treeOf(getSave(), id), fruit = productInfo(id);
            if (!near(spot, 1.35)) continue;
            if (!tree) return { kind: 'shop', label: 'Plantar uma muda (loja)', icon: 'ph-storefront', at: spot, run: () => ctx.openShop('gear') };
            const p = treeProgress(tree, Date.now(), speed());
            if (p < 1) return { kind: 'wait', label: `${fruit.emoji} em ${left((1 - p) * RECANTO_TREE.fruitMs / speed())}`, icon: 'ph-tree', at: spot, disabled: true };
            return { kind: 'harvest', label: `Colher ${fruit.emoji} ×${RECANTO_TREE.fruits}`, icon: 'ph-basket', at: spot, anim: { name: 'Interact', speed: 1.2 }, run: () => {
                ctx.invAdd(getSave(), fruit.key, RECANTO_TREE.fruits);
                tree.h = Date.now();
                treeTimer = 0;
                burst(spot, 'harvest', 1.4);
                sfx('harvest');
                fx.float(spot, `+${RECANTO_TREE.fruits} ${fruit.emoji}`, 'crop', { y: 2 });
                for (let k = 0; k < RECANTO_TREE.fruits; k++) fx.fly(spot, fruit.emoji, () => ctx.slotFor(fruit.key), { y: 1.6, delay: k * 0.08 });
            } };
        }
        if (near(RECANTO_ORCHARD_SIGN, 1.2)) return { kind: 'shop', label: 'Mudas de árvore', icon: 'ph-storefront', at: RECANTO_ORCHARD_SIGN, run: () => ctx.openShop('gear') };
        return null;
    };

    return { colliders, sync, syncSprinklers, sprinkle, update, actionAt, groups: [glassGroup, orchard, sprinklers] };
}
