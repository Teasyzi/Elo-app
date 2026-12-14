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
import { addSign, clearGroup, thing } from './things.js';

const left = ms => { const m = Math.ceil(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
const F = RECANTO_GREENHOUSE.field;
// Paredes da estufa no mundo, alturas e meia largura da porta (no lado da câmera).
const GLASS = { x0: RECANTO_FIELD.x0 + F.i0 - 0.68, x1: RECANTO_FIELD.x0 + F.i1 + 0.68, z0: RECANTO_FIELD.z0 + F.j0 - 0.68, z1: RECANTO_FIELD.z0 + F.j1 + 0.68, wall: 1.55, top: 2.25, door: 0.6 };
const ORCHARD = { minX: -10.4, maxX: -3.2, minZ: 9.1, maxZ: 17 };
export const GREENHOUSE_BOX = { minX: GLASS.x0 - 0.15, maxX: GLASS.x1 + 0.15, minZ: GLASS.z0 - 0.15, maxZ: GLASS.z1 + 0.15 };
export const treeBox = id => { const t = RECANTO_TREES[id]; return { minX: t.x - 0.9, maxX: t.x + 0.9, minZ: t.z - 0.9, maxZ: t.z + 0.9 }; };
// Nada de árvore, flor ou grama aleatória em cima do pomar e da estufa.
export const inEquipmentArea = (x, z, pad = 0.4) => [ORCHARD, GREENHOUSE_BOX].some(b => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad);

// ctx: { scene, ground, sfx, fx, burst, invAdd, slotFor, getSave, speed, today, onBuilt, openShop }
export function createEquipment(ctx) {
    const { scene, ground, sfx, fx, burst, getSave, speed } = ctx;
    const colliders = [], glassGroup = new THREE.Group(), orchard = new THREE.Group(), sprinklers = new THREE.Group();
    scene.add(glassGroup, orchard, sprinklers);

    // ---------- Estufa ----------
    const pane = opacity => new THREE.MeshLambertMaterial({ color: '#d5f3f4', transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    const wallPane = pane(0.2), roofPane = pane(0.11);
    const buildGreenhouse = () => {
        const { x0, x1, z0, z1, wall, top, door } = GLASS, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0;
        const glass = (material, points) => {
            const fan = points.slice(2).flatMap((p, i) => [points[0], points[i + 1], p]).map(p => new THREE.Vector3(...p));
            const g = new THREE.BufferGeometry().setFromPoints(fan);
            g.computeVertexNormals();
            const m = new THREE.Mesh(g, material);
            m.userData.glass = true; // não projeta sombra nem empurra a câmera
            m.renderOrder = 2;
            glassGroup.add(m);
        };
        ground?.set('greenhouse', [{ kind: 'earth', x: cx, z: cz, w: W + 0.1, d: D + 0.1, r: 0 }]);
        thing('Greenhouse', { x: cx, z: cz, group: glassGroup }); // base de pedra, montantes, telhado e porta
        // Vidros: a parede da porta tem o vão no meio.
        [[x0, z0, x1, z0], [x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, cx - door, z1], [cx + door, z1, x1, z1]].forEach(([ax, az, bx, bz]) => {
            glass(wallPane, [[ax, 0.26, az], [bx, 0.26, bz], [bx, wall, bz], [ax, wall, az]]);
            colliders.push({ type: 'box', minX: Math.min(ax, bx) - 0.08, maxX: Math.max(ax, bx) + 0.08, minZ: Math.min(az, bz) - 0.08, maxZ: Math.max(az, bz) + 0.08 });
        });
        [x0, x1].forEach(x => glass(wallPane, [[x, wall, z0], [x, wall, z1], [x, top, cz]]));
        // Telhado de duas águas, quase invisível para dar para ver a plantação de cima.
        [z0, z1].forEach(z => glass(roofPane, [[x0, wall, z], [x1, wall, z], [x1, top, cz], [x0, top, cz]]));
    };

    // ---------- Pomar ----------
    const ents = {};
    let treeTimer = 0;
    const buildOrchard = () => {
        Object.keys(ents).forEach(id => delete ents[id]);
        ground?.set('orchard', RECANTO_TREE_IDS.map(id => ({ kind: 'earth', x: RECANTO_TREES[id].x, z: RECANTO_TREES[id].z, rx: 0.8 })));
        addSign(orchard, RECANTO_ORCHARD_SIGN.x, RECANTO_ORCHARD_SIGN.z, ['POMAR', 'Mudas na loja'], '#166534');
        RECANTO_TREE_IDS.forEach(id => {
            const spot = RECANTO_TREES[id];
            if (!treeOf(getSave(), id)) return;
            const tree = thing(`Orchard_${id}`, { x: spot.x, z: spot.z, group: orchard }), fruits = thing(`Fruits_${id}`, { group: tree });
            const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(spot.emoji), transparent: true, depthWrite: false }));
            bubble.scale.setScalar(0.6);
            bubble.position.set(spot.x, 2.9, spot.z);
            bubble.visible = fruits.visible = false;
            orchard.add(bubble);
            ents[id] = { tree, fruits, bubble };
            colliders.push({ type: 'circle', x: spot.x, z: spot.z, r: 0.34 });
        });
    };

    // ---------- Aspersores ----------
    const heads = new Map(); // "i,j" → { head, wet: segundos girando }
    let sprinklerSig = null;
    const syncSprinklers = () => {
        const keys = Object.entries(getSave().tiles).filter(([, t]) => t.s).map(([k]) => k), sig = keys.join('|');
        if (sig === sprinklerSig) return;
        sprinklerSig = sig;
        sprinklers.clear();
        heads.clear();
        keys.forEach(key => {
            const [i, j] = key.split(',').map(Number), base = thing('Sprinkler', { x: RECANTO_FIELD.x0 + i, z: RECANTO_FIELD.z0 + j, group: sprinklers });
            heads.set(key, { head: thing('SprinklerHead', { y: 0.6, group: base }), wet: 0 });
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
        clearGroup(glassGroup);
        clearGroup(orchard);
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
            return { kind: 'harvest', farmOp: { kind: 'equipment', action: 'fruit', target: id, before: String(tree.h) }, label: `Colher ${fruit.emoji} ×${RECANTO_TREE.fruits}`, icon: 'ph-basket', at: spot, anim: { name: 'Interact', speed: 1.2 }, run: () => {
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
