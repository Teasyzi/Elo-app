// Recanto do Elo · casas (Fase 2, blocos C2 e C3).
// Cada casa fica no próprio mapa, no seu terreno, em tamanho real: paredes, pisos, janelas, móveis e telhado.
// Ao passar pela porta o telhado some e as paredes do lado da câmera baixam (vista de cima, como no The Sims);
// a fazenda continua em volta (mesma estação, mesmo céu).
// Planta: porta, passagens, janelas, pisos, papéis e cores vêm do save (shared/recanto-house-plan.js) e mudam no botão
// Paredes, dentro de Decorar.
// Móveis: piso quadriculado (HOUSE_CELL), cada móvel ocupa um retângulo de quadradinhos e gira de 90 em 90°.

import * as THREE from 'three';
import { furnitureProof } from '../../shared/recanto-live-edit.js';
import { loadInteriorAssets } from './world-assets.js';
import {
    HOUSE_CELL, HOUSE_DOOR_WIDTH, HOUSE_FURNITURE_CATEGORIES, HOUSE_MAX_ITEMS, HOUSE_WALL_HEIGHT,
    RECANTO_FURNITURE, RECANTO_FURNITURE_IDS, RECANTO_HOUSES, RECANTO_HOUSE_IDS, housesHaveWardrobe
} from '../../shared/recanto-house.js';
import { RECANTO_PLOTS, plotSize } from '../../shared/recanto-farm.js';
import { abas, balcao, botao, esconder, foto, mostrar, nota, pagar, planta, price, pronto } from './balcao.js';
import { GAP_TYPES, HOUSE_DOOR_COLORS, HOUSE_FLOORS, HOUSE_PAPERS, HOUSE_ROOF_COLORS, HOUSE_WALL_COLORS, lockedRooms, moveDoor, packPlan, planOf, readPlan, wallSlots, wallsOf } from '../../shared/recanto-house-plan.js';
import { dressHouse, loadOutside, outsideOf, setHouseLights } from './house-outside.js';
import { FURNITURE_PARTS, HOUSE_DYES, cleanDye } from '../../shared/recanto-house-dyes.js';
import { dyedMaterial } from './painted.js';
import { HOUSE_SEATS, doorOpens, fits, pickDinner, pickSeat, seatSpots, standBy } from './house-seats.js';
import { STARTER_KIT, kitCell, kitToPlace } from './starter-kit.js';
import { badgeMaterial, finishSample, floorTexture, paperTexture } from './house-finishes.js';

export const HOUSE_CAMERA = new THREE.Vector3(0, 10.5, 6.4);
const WALL_T = 0.16;
const WALL_LOW = 0.3;
const PLAYER_R = 0.25;
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });
export const houseFitsPlot = (model, plotId) => { const s = plotSize(plotId); return model.w <= s.w + 0.01 && model.d <= s.d + 0.01; };

const segmentsOf = m => {
    const W = m.w / 2, D = m.d / 2;
    return [
        { side: 'back', axis: 'x', at: -D, a0: -W, a1: W, gaps: [] },
        { side: 'left', axis: 'z', at: -W, a0: -D, a1: D, gaps: [] },
        { side: 'right', axis: 'z', at: W, a0: -D, a1: D, gaps: [] },
        { side: 'front', axis: 'x', at: D, a0: -W, a1: W, gaps: [[m.doorX, HOUSE_DOOR_WIDTH]] },
        ...m.walls.map(w => (w.z0 === w.z1
            ? { side: 'inner', axis: 'x', at: w.z0, a0: Math.min(w.x0, w.x1), a1: Math.max(w.x0, w.x1), gaps: w.gaps }
            : { side: 'inner', axis: 'z', at: w.x0, a0: Math.min(w.z0, w.z1), a1: Math.max(w.z0, w.z1), gaps: w.gaps }))
    ];
};
const pieces = seg => {
    const out = [];
    let start = seg.a0;
    [...seg.gaps].sort((a, b) => a[0] - b[0]).forEach(([c, w]) => { if (c - w / 2 > start) out.push([start, c - w / 2]); start = c + w / 2; });
    if (seg.a1 > start) out.push([start, seg.a1]);
    return out;
};

const paperMaterials = new Map();
const paperMaterial = (id, map) => { if (!paperMaterials.has(id)) paperMaterials.set(id, new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map })); return paperMaterials.get(id); };

export function createHouses(ctx) {
    const { scene, lambert, ground, staticMeshes, getSave, persist, toast, sfx, root, onCoins, onBuilt } = ctx;
    const save = () => getSave();
    const furn = () => { const s = save(); if (!s.furn) s.furn = {}; return s.furn; };
    let assets = null, assetsPromise = null;
    const houses = new Map(); // plotId → casa
    let cur = null;           // casa em que o personagem está dentro

    const placeModel = (name, x, z, rotY, y = 0, id = '', colors = null) => {
        const parts = assets?.get(name);
        if (!parts) return null;
        const g = new THREE.Group();
        const box = parts.box;
        const inner = new THREE.Group();
        parts.parts.forEach(p => {
            const mesh = new THREE.Mesh(p.geometry, colors && p.material.map && (p.material.name !== 'glass' || RECANTO_FURNITURE[id].cat === 'luz') ? dyedMaterial(p.material, FURNITURE_PARTS[id], colors) : p.material);
            mesh.userData.shared = true;
            mesh.matrixAutoUpdate = false;
            mesh.matrix.copy(p.matrix);
            inner.add(mesh);
        });
        inner.position.set(-(box.min.x + box.max.x) / 2, y, -(box.min.z + box.max.z) / 2);
        g.add(inner);
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        return g;
    };
    const disposeGroup = group => {
        group.traverse(o => { if (o.isMesh && !o.userData.shared) o.geometry?.dispose(); });
        group.clear();
    };
    const sizeOf = id => {
        const def = RECANTO_FURNITURE[id];
        const parts = assets?.get(def?.model);
        if (!parts) return { w: 1, d: 1 };
        const b = parts.box;
        const cells = v => Math.max(1, Math.ceil(v / HOUSE_CELL - 0.2));
        return { w: cells(b.max.x - b.min.x), d: cells(b.max.z - b.min.z) };
    };
    const footprint = (id, r) => { const s = sizeOf(id); return r % 2 ? { w: s.d, d: s.w } : s; };

    // ---------- Uma casa ----------
    const makeHouse = plotId => {
        const plot = RECANTO_PLOTS[plotId];
        const data = () => save().plots[plotId];
        // Modelo com a planta do casal aplicada (refeito só quando o save muda).
        let planned = null;
        const current = () => {
            const d = data(), base = RECANTO_HOUSES[d.m] || RECANTO_HOUSES.casinha, raw = d.pl?.[d.m];
            if (planned?.base !== base || planned.raw !== raw) { const plan = readPlan(base, raw); planned = { base, raw, plan, model: planOf(base, plan) }; }
            return planned;
        };
        const model = () => current().model;
        const rot = plot.front === 'north' ? Math.PI : 0;
        const s = rot ? -1 : 1;
        const group = new THREE.Group();
        const shell = new THREE.Group(), furniture = new THREE.Group(), marks = new THREE.Group(), roof = new THREE.Group();
        group.add(shell, furniture, marks, roof);
        group.rotation.y = rot;
        scene.add(group);
        staticMeshes.push(group);
        const H = { plotId, plot, data, model, group, roof, marks, walls: [], shellColliders: [], itemColliders: [], seats: [], cx: 0, cz: 0 };
        H.plan = () => current().plan;
        H.base = () => current().base;
        H.toLocal = (x, z) => ({ x: (x - H.cx) * s, z: (z - H.cz) * s });
        H.toWorld = (x, z) => ({ x: H.cx + x * s, z: H.cz + z * s });
        H.place = () => {
            const m = model();
            H.cx = (plot.x0 + plot.x1) / 2;
            H.cz = plot.front === 'north' ? plot.z0 + m.d / 2 : plot.z1 - m.d / 2;
            group.position.set(H.cx, 0, H.cz);
        };
        H.buildShell = () => {
            disposeGroup(shell); disposeGroup(roof); H.out?.dispose();
            H.walls = []; H.shellColliders = [];
            H.place();
            const m = model(), kit = outsideOf(data().m);
            if (!kit) loadOutside(data().m).then(() => { if (!H.gone) H.rebuild(); }, e => console.warn('Recanto: fachada indisponível', e)); // até chegar, a casa simples
            const out = H.out = kit && dressHouse(kit, m, { wall: m.wall, roof: m.roof, door: m.door }, WALL_T / 2);
            const base = new THREE.Mesh(new THREE.BoxGeometry(m.w + 0.5, 0.12, m.d + 0.5), lambert('#d6c3a5'));
            base.position.y = -0.04;
            shell.add(base);
            m.rooms.forEach(r => {
                const w = r.x1 - r.x0, d = r.z1 - r.z0;
                const tex = floorTexture(r.floor).clone();
                tex.needsUpdate = true;
                tex.repeat.set(w, d);
                const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex }));
                floor.position.set((r.x0 + r.x1) / 2, 0.025, (r.z0 + r.z1) / 2);
                shell.add(floor);
            });
            const wallMat = lambert(m.wall || '#f7efe4');
            const capMat = lambert('#8d6e5a');
            segmentsOf(m).forEach(seg => {
                const wg = new THREE.Group();
                const list = [];
                pieces(seg).forEach(([p0, p1]) => {
                    const len = p1 - p0 + (seg.side === 'inner' ? 0 : WALL_T);
                    const c = (p0 + p1) / 2;
                    const geo = seg.axis === 'x' ? new THREE.BoxGeometry(len, 1, WALL_T) : new THREE.BoxGeometry(WALL_T, 1, len);
                    geo.translate(0, 0.5, 0);
                    const wall = new THREE.Mesh(geo, seg.side === 'inner' ? lambert('#f7efe4') : wallMat);
                    const cap = new THREE.Mesh(seg.axis === 'x' ? new THREE.BoxGeometry(len + 0.02, 0.06, WALL_T + 0.04) : new THREE.BoxGeometry(WALL_T + 0.04, 0.06, len + 0.02), capMat);
                    const holder = new THREE.Group();
                    holder.add(wall, cap);
                    if (seg.axis === 'x') holder.position.set(c, 0, seg.at); else holder.position.set(seg.at, 0, c);
                    wg.add(holder);
                    list.push({ wall, cap });
                    if (out && seg.side !== 'inner') { // a parede de fora: pedra no pé, reboco, toras ou tábuas
                        const sheet = out.wallSheet(seg.side, p0 - WALL_T / 2, p1 + WALL_T / 2), off = (WALL_T / 2 + 0.006) * (seg.at < 0 ? -1 : 1);
                        sheet.position.set(seg.axis === 'x' ? 0 : off, 0, seg.axis === 'x' ? off : 0);
                        holder.add(sheet); list.push({ wall: sheet, cap: new THREE.Object3D() });
                    }
                    // Papel de parede: uma folha por cômodo, do lado de dentro.
                    [1, -1].forEach(face => m.rooms.forEach(r => {
                        const paper = paperTexture(r.paper), x = seg.axis === 'x';
                        if (!paper) return;
                        const near = x ? (face > 0 ? r.z0 : r.z1) : (face > 0 ? r.x0 : r.x1), a = Math.max(p0, x ? r.x0 : r.z0), b = Math.min(p1, x ? r.x1 : r.z1);
                        if (Math.abs(near - seg.at) > 0.01 || b - a < 0.05) return;
                        const sheet = new THREE.PlaneGeometry(b - a, 1).translate(0, 0.5, 0), uv = sheet.attributes.uv;
                        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (b - a));
                        const mesh = new THREE.Mesh(sheet, paperMaterial(r.paper, paper)), off = (WALL_T / 2 + 0.005) * face, mid = (a + b) / 2 - c;
                        mesh.position.set(x ? mid : off, 0, x ? off : mid);
                        mesh.rotation.y = x ? (face > 0 ? 0 : Math.PI) : face * Math.PI / 2;
                        holder.add(mesh);
                        list.push({ wall: mesh, cap: new THREE.Object3D() });
                    }));
                    const half = len / 2;
                    H.shellColliders.push(seg.axis === 'x'
                        ? { minX: c - half, maxX: c + half, minZ: seg.at - WALL_T / 2, maxZ: seg.at + WALL_T / 2 }
                        : { minX: seg.at - WALL_T / 2, maxX: seg.at + WALL_T / 2, minZ: c - half, maxZ: c + half });
                });
                const wins = [];
                // Batentes dos vãos; a travessa de cima some com a parede baixa.
                if (out && seg.side === 'front') { wg.add(out.entrance); wins.push(out.entrance); } else seg.gaps.forEach(([pos, width]) => {
                    const put = (mesh, along, y = 0) => { mesh.position.set(seg.axis === 'x' ? along : seg.at, y, seg.axis === 'x' ? seg.at : along); wg.add(mesh); return mesh; }, box = (l, h) => (seg.axis === 'x' ? new THREE.BoxGeometry(l, h, WALL_T + 0.08) : new THREE.BoxGeometry(WALL_T + 0.08, h, l));
                    for (const e of [-1, 1]) list.push({ wall: put(new THREE.Mesh(box(0.08, 1).translate(0, 0.5, 0), capMat), pos + e * (width / 2 - 0.02)), cap: new THREE.Object3D() });
                    wins.push(put(new THREE.Mesh(box(width + 0.06, 0.16), capMat), pos, HOUSE_WALL_HEIGHT - 0.06));
                });
                // Janelas: uma de cada lado da parede (dentro e fora).
                if (!out) m.windows.filter(([, side]) => side === seg.side).forEach(([pos]) => {
                    const inward = seg.side === 'back' ? 0 : seg.side === 'left' ? Math.PI / 2 : seg.side === 'right' ? -Math.PI / 2 : Math.PI;
                    [1, -1].forEach(face => {
                        const off = (WALL_T / 2 + 0.02) * face;
                        const nx = seg.side === 'left' ? off : seg.side === 'right' ? -off : 0;
                        const nz = seg.side === 'back' ? off : seg.side === 'front' ? -off : 0;
                        const x = seg.axis === 'x' ? pos : seg.at + nx, z = seg.axis === 'x' ? seg.at + nz : pos;
                        const win = placeModel('Window_Large1', x, z, inward + (face < 0 ? Math.PI : 0), 0.85);
                        if (win) { wg.add(win); wins.push(win); }
                    });
                });
                const panes = out?.windows(seg.side);
                if (panes) { wg.add(panes); wins.push(panes); }
                shell.add(wg);
                H.walls.push({ ...seg, list, wins, h: HOUSE_WALL_HEIGHT });
            });
            if (!out) {
                const mat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.6), lambert('#b45309'));
                mat.position.set(m.doorX, 0.03, m.d / 2 + 0.45);
                shell.add(mat);
            }
            // Caminho de terra até a estrada, sempre em frente à porta.
            if (plot.home) { const at = H.toWorld(m.doorX, m.d / 2 + 1.1); ground?.set('door', [{ kind: 'earth', line: [[at.x, at.z - 0.5], [at.x, at.z + 1.1]], w: 1.15 }]); }
            // Telhado simples, enquanto a fachada não chega; com ela, fica invisível e só segura a câmera.
            const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), out ? UNSEEN : lambert(m.roof || '#e0705e'));
            cone.rotation.y = Math.PI / 4;
            const rh = m.tall ? 2.1 : 1.6;
            cone.scale.set((m.w + 0.6) / Math.SQRT2, rh, (m.d + 0.6) / Math.SQRT2);
            cone.position.y = HOUSE_WALL_HEIGHT + rh / 2;
            roof.add(cone);
            if (out) {
                roof.add(out.top);
                out.pillars.forEach(([x, z, r]) => H.shellColliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r }));
            } else if (m.price >= 15000) { const ch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 0.45), lambert('#9a3412')); ch.position.set(m.w * 0.28, HOUSE_WALL_HEIGHT + 0.9, -m.d * 0.15); roof.add(ch); }
            H.setWalls(true, ...(cur === H && H.view ? H.view : [false])); // refeita com alguém dentro: as paredes da frente já nascem baixas
        };
        H.setWalls = (instant, inside, camYaw = 0, px = 0, pz = 0) => {
            const yaw = camYaw - rot;
            const cx = Math.sin(yaw), cz = Math.cos(yaw);
            H.walls.forEach(w => {
                let low = false;
                if (inside) {
                    if (w.side === 'inner') {
                        const camSide = w.axis === 'x' ? cz : cx;
                        const p = w.axis === 'x' ? pz : px;
                        low = Math.abs(camSide) > 0.35 && (camSide > 0 ? w.at > p - 0.2 : w.at < p + 0.2) && Math.abs(w.at - p) < 4.5;
                    } else {
                        const n = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] }[w.side];
                        low = n[0] * cx + n[1] * cz > 0.3;
                    }
                }
                const target = low ? WALL_LOW : HOUSE_WALL_HEIGHT;
                w.h = instant ? target : w.h + (target - w.h) * 0.2;
                w.list.forEach(({ wall, cap }) => { wall.scale.y = w.h; cap.position.y = w.h; });
                w.wins.forEach(win => { win.visible = w.h > 1.6; });
            });
        };
        H.buildFurniture = () => {
            disposeGroup(furniture);
            H.itemColliders = []; H.seats = [];
            if (!assets) return;
            data().it.forEach((it, k) => {
                if (cur === H && decor.mode === 'place' && decor.from === k) return; // sendo movido: aparece como fantasma
                const def = RECANTO_FURNITURE[it.i];
                const fp = footprint(it.i, it.r);
                const at = H.cellToLocal(it.x, it.z, fp);
                const g = placeModel(def.model, at.x, at.z, -it.r * Math.PI / 2, def.floor ? 0.035 : 0.025, it.i, it.c);
                if (!g) return;
                furniture.add(g);
                if (!def.floor) {
                    const hw = fp.w * HOUSE_CELL / 2 - 0.06, hd = fp.d * HOUSE_CELL / 2 - 0.06;
                    const box = { minX: at.x - hw, maxX: at.x + hw, minZ: at.z - hd, maxZ: at.z + hd };
                    H.itemColliders.push({ ...box, id: it.i, r: it.r, top: assets.get(def.model).box.max.y, wardrobe: def.wardrobe });
                    if (HOUSE_SEATS[it.i]) H.seats.push({ ...box, id: it.i, key: [plotId, it.i, it.x, it.z, it.r].join(), spots: seatSpots(it.i, { ...at, r: it.r }) });
                }
            });
        };
        H.grid = () => { const m = model(); return { nx: Math.round(m.w / HOUSE_CELL), nz: Math.round(m.d / HOUSE_CELL), m }; };
        H.cellToLocal = (x, z, fp) => { const m = model(); return { x: -m.w / 2 + (x + fp.w / 2) * HOUSE_CELL, z: -m.d / 2 + (z + fp.d / 2) * HOUSE_CELL }; };
        // Paredes e vãos: um móvel não atravessa linha de parede, nem fica na frente de porta ou vão.
        H.blocked = (x, z, fp, floorItem, m = model()) => {
            const { nx, nz } = H.grid();
            if (x < 0 || z < 0 || x + fp.w > nx || z + fp.d > nz) return true;
            const x0 = -m.w / 2 + x * HOUSE_CELL, x1 = x0 + fp.w * HOUSE_CELL, z0 = -m.d / 2 + z * HOUSE_CELL, z1 = z0 + fp.d * HOUSE_CELL;
            const eps = 0.01;
            for (const seg of segmentsOf(m)) {
                if (seg.side !== 'inner') {
                    if (seg.side === 'front' && !floorItem) {
                        const [c, w] = seg.gaps[0];
                        if (x1 > c - w / 2 + eps && x0 < c + w / 2 - eps && z1 > m.d / 2 - 1.0) return true;
                    }
                    continue;
                }
                if (seg.axis === 'x') {
                    if (z0 < seg.at - eps && z1 > seg.at + eps && x1 > seg.a0 + eps && x0 < seg.a1 - eps) return true;
                    if (!floorItem && seg.gaps.some(([c, w]) => x1 > c - w / 2 + eps && x0 < c + w / 2 - eps && z1 > seg.at - 0.5 - eps && z0 < seg.at + 0.5 + eps)) return true;
                } else {
                    if (x0 < seg.at - eps && x1 > seg.at + eps && z1 > seg.a0 + eps && z0 < seg.a1 - eps) return true;
                    if (!floorItem && seg.gaps.some(([c, w]) => z1 > c - w / 2 + eps && z0 < c + w / 2 - eps && x1 > seg.at - 0.5 - eps && x0 < seg.at + 0.5 + eps)) return true;
                }
            }
            return false;
        };
        H.overlaps = (id, x, z, r, ignore = -1) => {
            const fp = footprint(id, r), floorItem = RECANTO_FURNITURE[id].floor;
            return data().it.some((it, k) => {
                if (k === ignore || RECANTO_FURNITURE[it.i].floor !== floorItem) return false;
                const o = footprint(it.i, it.r);
                return x < it.x + o.w && x + fp.w > it.x && z < it.z + o.d && z + fp.d > it.z;
            });
        };
        H.canPlace = (id, x, z, r, ignore = -1) => !H.blocked(x, z, footprint(id, r), RECANTO_FURNITURE[id].floor) && !H.overlaps(id, x, z, r, ignore);
        // Móveis que ficariam na frente de uma porta ou passagem com outra planta.
        H.inTheWay = plan => { const m = planOf(H.base(), plan), bad = (it, planta) => H.blocked(it.x, it.z, footprint(it.i, it.r), RECANTO_FURNITURE[it.i].floor, planta); return data().it.filter(it => bad(it, m) && !bad(it, model())); };
        H.contains = (x, z, pad = 0) => { const l = H.toLocal(x, z), m = model(); return Math.abs(l.x) < m.w / 2 - WALL_T / 2 - pad && Math.abs(l.z) < m.d / 2 - WALL_T / 2 - pad; };
        H.near = (x, z, pad) => { const l = H.toLocal(x, z), m = model(); return Math.abs(l.x) < m.w / 2 + pad && Math.abs(l.z) < m.d / 2 + pad; };
        H.rebuild = () => { H.buildShell(); H.buildFurniture(); if (cur === H) refreshMarks(); onBuilt?.(); };
        H.dispose = () => { H.gone = true; H.out?.dispose(); disposeGroup(group); scene.remove(group); const i = staticMeshes.indexOf(group); if (i >= 0) staticMeshes.splice(i, 1); };
        H.rebuild();
        return H;
    };

    // Liga as casas do save (terrenos com casa) às casas desenhadas.
    const sync = () => {
        const plots = save().plots || {};
        houses.forEach((H, id) => { if (plots[id]?.k !== 'house') { if (cur === H) cur = null; H.dispose(); houses.delete(id); } });
        Object.entries(plots).forEach(([id, p]) => { if (p?.k === 'house' && RECANTO_PLOTS[id] && !houses.has(id)) houses.set(id, makeHouse(id)); });
    };
    const preload = () => {
        if (!assetsPromise) assetsPromise = loadInteriorAssets().then(a => { assets = a; houses.forEach(H => H.rebuild()); relayoutAll(); return a; }).catch(e => { assetsPromise = null; throw e; });
        return assetsPromise;
    };
    // Espera os móveis para entrar: true (chegaram), 'slow' (vão aparecer depois) ou false (não deu).
    const furnished = () => Promise.race([preload().then(() => true), new Promise(r => setTimeout(r, 6000, 'slow'))]).catch(() => false);

    // Móveis que não cabem mais (casa trocada, save antigo) vão para Guardados.
    const relayout = H => {
        const d = H.data(), kept = [];
        d.it.forEach(it => {
            const all = d.it; d.it = kept;
            const ok = H.canPlace(it.i, it.x, it.z, it.r);
            d.it = all;
            if (ok) kept.push(it); else furn()[it.i] = Math.min(99, (furn()[it.i] || 0) + 1);
        });
        const moved = d.it.length - kept.length;
        d.it = kept;
        return moved;
    };
    const relayoutAll = () => { let n = 0; houses.forEach(H => { n += relayout(H); }); if (n) { persist(); houses.forEach(H => H.buildFurniture()); } };

    // ---------- Colisão e "dentro de casa" ----------
    const collide = player => {
        houses.forEach(H => {
            if (!H.near(player.x, player.z, 2)) return;
            const l = H.toLocal(player.x, player.z);
            let lx = l.x, lz = l.z;
            const m = H.model();
            // Perto da porta (dos dois lados), o personagem escorrega para o meio dela: não precisa mirar.
            if (Math.abs(lz - m.d / 2) < 0.75 && Math.abs(lx - m.doorX) < HOUSE_DOOR_WIDTH / 2 + 0.35) lx += (m.doorX - lx) * 0.3;
            H.shellColliders.concat(H.itemColliders).forEach(c => {
                const minX = c.minX - PLAYER_R, maxX = c.maxX + PLAYER_R, minZ = c.minZ - PLAYER_R, maxZ = c.maxZ + PLAYER_R;
                if (lx > minX && lx < maxX && lz > minZ && lz < maxZ) {
                    const pushes = [[lx - minX, 'x', minX], [maxX - lx, 'x', maxX], [lz - minZ, 'z', minZ], [maxZ - lz, 'z', maxZ]].sort((a, b) => a[0] - b[0]);
                    if (pushes[0][1] === 'x') lx = pushes[0][2]; else lz = pushes[0][2];
                }
            });
            const w = H.toWorld(lx, lz);
            player.x = w.x; player.z = w.z;
        });
    };
    let lastInside = null;
    const insideLight = new THREE.PointLight('#ffe2b0', 0, 14, 1.6);
    insideLight.userData.keep = true;
    scene.add(insideLight);
    let clock = performance.now();
    const update = (camYaw, player, night, seated) => {
        const time = performance.now(), dt = Math.min(0.1, (time - clock) / 1000);
        clock = time;
        setHouseLights(night);
        houses.forEach(H => { if (!H.out) return; H.out.update(time / 1000, dt, doorOpens(H.toLocal(player.x, player.z), H.model(), seated), night); });
        let now = null;
        houses.forEach(H => { if (!now && H.contains(player.x, player.z, -0.05)) now = H; });
        if (now !== lastInside) {
            if (lastInside) { lastInside.roof.visible = true; lastInside.setWalls(true, false); }
            if (cur && cur !== now) setDecor(false);
            cur = now; lastInside = now;
            if (now) { now.roof.visible = false; sfx('open'); }
            refreshMarks(); renderHud();
        }
        if (cur) {
            paperMaterials.forEach(m => { m.emissiveIntensity = night ? 0.1 : 0.34; }); // de dia a luz da janela clareia as paredes
            const l = cur.toLocal(player.x, player.z), on = stage();
            cur.at = l; cur.view = on?.out ? [false] : [true, camYaw, on ? on.lx : l.x, on ? on.lz : l.z];
            cur.roof.visible = !!on?.out;
            cur.setWalls(false, ...cur.view);
            insideLight.position.set(cur.cx, 2.2, cur.cz);
            insideLight.intensity = night ? 2.2 : 0.4;
            if (ghost) ghost.position.y = 0.04 + Math.sin(performance.now() / 220) * 0.03;
        } else insideLight.intensity = 0;
    };
    const doorSpot = (H, inside) => { const m = H.model(); return H.toWorld(m.doorX, m.d / 2 + (inside ? -0.9 : 0.9)); };
    const nearDoorOutside = player => {
        for (const H of houses.values()) { const d = doorSpot(H, false); if (Math.hypot(player.x - d.x, player.z - d.z) < 1.1) return H; }
        return null;
    };
    const nearDoorInside = player => { if (!cur) return false; const d = doorSpot(cur, true); return Math.hypot(player.x - d.x, player.z - d.z) < 1.0; };
    const walkIn = (H, player) => { const d = doorSpot(H, true); player.x = d.x; player.z = d.z; player.dir.set(0, 0, -1 * (H.plot.front === 'north' ? -1 : 1)); };
    const walkOut = player => { if (!cur) return; const d = doorSpot(cur, false); const H = cur; player.x = d.x; player.z = d.z; player.dir.set(0, 0, H.plot.front === 'north' ? -1 : 1); };
    // Móveis com botão próprio. Entre dois lado a lado (a geladeira e o fogão), vale o que está mais na frente da pessoa.
    const toolOf = c => (c.wardrobe ? 'wardrobe' : c.id === 'fridge' || c.id === 'oven' ? c.id : '');
    const away = (c, x, z) => Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ));
    const nearTool = player => {
        if (!cur) return null;
        const l = cur.toLocal(player.x, player.z), turn = cur.plot.front === 'north' ? -1 : 1, x = l.x + player.dir.x * turn * 0.35, z = l.z + player.dir.z * turn * 0.35;
        const [c] = cur.itemColliders.filter(item => toolOf(item) && away(item, l.x, l.z) < 0.9).sort((a, b) => away(a, x, z) - away(b, x, z));
        return c ? { id: toolOf(c), ...worldItem(c) } : null;
    };
    // Um móvel no mundo: o meio dele e para onde a frente olha.
    const worldItem = c => ({ ...cur.toWorld((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2), rot: -c.r * Math.PI / 2 + (cur.plot.front === 'north' ? Math.PI : 0) });
    // Dá para ver do ponto a até o b, sem parede nem móvel alto no meio? Com um ponto só: cabe uma pessoa ali?
    const clearLine = (a, b) => {
        const p = cur.toLocal(a.x, a.z), q = cur.toLocal(b.x, b.z), m = cur.model();
        if (Math.abs(p.x) > m.w / 2 - 0.1 || Math.abs(p.z) > m.d / 2 - 0.1) return false;
        for (let k = 0; k <= 10; k++) {
            const t = k / 12, x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t, y = a.y + (b.y - a.y) * t;
            if (cur.shellColliders.some(c => away(c, x, z) < 0.05) || cur.itemColliders.some(c => c.top > y - 0.05 && away(c, x, z) < 0.08)) return false;
        }
        return true;
    };
    const standable = (at, except) => {
        return fits(cur.toLocal(at.x, at.z), cur.model(), [...cur.shellColliders, ...cur.itemColliders.filter(c => c.id !== except)], PLAYER_R);
    };
    // A mesa para jantar a dois perto de um ponto: onde vai o prato e os dois lugares, no formato de nearSeat. null: não há mesa com duas cadeiras.
    const dinnerTable = at => {
        if (!cur) return null;
        const found = pickDinner(cur.itemColliders.filter(c => c.id.startsWith('table_')), cur.seats, cur.toLocal(at.x, at.z));
        if (!found) return null;
        const { table: t, seats } = found, turn = cur.plot.front === 'north' ? Math.PI : 0;
        return {
            ...cur.toWorld((t.minX + t.maxX) / 2, (t.minZ + t.maxZ) / 2), id: t.id,
            seats: seats.map(({ item, spot }) => {
                const s = { ...cur.toWorld(spot.x, spot.z), rot: spot.rot + turn };
                return { key: item.key, bed: false, label: HOUSE_SEATS[item.id].label, y: HOUSE_SEATS[item.id].y, x: s.x, z: s.z, spots: [s], spot: s, stand: standBy(s, p => standable(p)) };
            })
        };
    };
    // O móvel de sentar ou deitar mais perto, já no mundo (house-seats.js). spot null = ocupado pelo par.
    const nearSeat = (player, taken, side) => {
        if (!cur || nearDoorInside(player)) return null;
        const H = cur, l = H.toLocal(player.x, player.z), turn = H.plot.front === 'north' ? -1 : 1;
        const world = p => p && { ...H.toWorld(p.x, p.z), rot: p.rot + (turn < 0 ? Math.PI : 0) };
        const found = pickSeat(H.seats, l, { x: player.dir.x * turn, z: player.dir.z * turn }, s => taken(world(s)), { rivals: H.itemColliders.filter(toolOf), side: side * turn });
        if (!found) return null;
        const { item } = found, seat = HOUSE_SEATS[item.id];
        return { key: item.key, bed: !!seat.bed, label: seat.label, y: seat.y, ...H.toWorld((item.minX + item.maxX) / 2, (item.minZ + item.maxZ) / 2), spots: item.spots.map(world), spot: world(found.spot) };
    };
    const hasSeat = key => !!cur?.seats.some(s => s.key === key);
    const nearItem = (player, is) => {
        if (!cur) return false;
        const l = cur.toLocal(player.x, player.z);
        return cur.itemColliders.some(c => is(c) && l.x > c.minX - 0.9 && l.x < c.maxX + 0.9 && l.z > c.minZ - 0.9 && l.z < c.maxZ + 0.9);
    };
    const nearWardrobe = player => nearItem(player, c => c.wardrobe);
    // Meio de um móvel da casa em que a pessoa está, no mundo.
    const itemSpot = id => { const c = cur?.itemColliders.find(item => item.id === id); return c ? cur.toWorld((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2) : null; };

    // ---------- Marcas (fantasma, selecionado, grade) ----------
    const markMat = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.35, depthWrite: false });
    const markEdgeMat = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.9, depthWrite: false });
    const footMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), markMat);
    const footEdge = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.71, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), markEdgeMat);
    footMesh.userData.shared = footEdge.userData.shared = true;
    let gridLines = null, ghost = null, ghostKey = '';
    // wall: peça da parede escolhida { kind: 'door' | 'gap' | 'window', index (-1 = nova), t }.
    const decor = { on: false, mode: 'idle', sel: -1, ghost: null, from: -1, wall: null };
    let panel = { open: false, tab: 'shop', cat: 'quarto', room: 0, part: 0 }; // room: cômodo da aba Cores (-1 = a casa por fora); part: parte do móvel
    let pads = [];            // bolinhas do modo Paredes: { x, z, run }
    const keyOf = g => g && `${g.id}|${g.r}|${g.c || ''}`;
    const refreshMarks = () => {
        [footMesh, footEdge, gridLines, ghost].forEach(o => o?.parent?.remove(o));
        if (gridLines) { gridLines.geometry.dispose(); gridLines = null; }
        if (ghost && (decor.mode !== 'place' || ghostKey !== keyOf(decor.ghost))) { ghost = null; ghostKey = ''; }
        pads.forEach(p => p.mesh.parent?.remove(p.mesh)); pads = [];
        if (!cur || !decor.on) { ghost = null; return; }
        if (decor.mode === 'walls') { showPads(); return; }
        const { nx, nz, m } = cur.grid();
        const pts = [];
        for (let i = 0; i <= nx; i++) { const x = -m.w / 2 + i * HOUSE_CELL; pts.push(x, 0.04, -m.d / 2, x, 0.04, m.d / 2); }
        for (let j = 0; j <= nz; j++) { const z = -m.d / 2 + j * HOUSE_CELL; pts.push(-m.w / 2, 0.04, z, m.w / 2, 0.04, z); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        gridLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22 }));
        cur.marks.add(gridLines);
        const showFoot = (x, z, fp, color) => {
            const at = cur.cellToLocal(x, z, fp);
            const w = fp.w * HOUSE_CELL, d = fp.d * HOUSE_CELL;
            footMesh.position.set(at.x, 0.045, at.z); footMesh.scale.set(w, 1, d);
            footEdge.position.set(at.x, 0.046, at.z); footEdge.scale.set(w, 1, d);
            markMat.color.set(color); markEdgeMat.color.set(color);
            cur.marks.add(footMesh, footEdge);
        };
        if (decor.mode === 'place') {
            const gh = decor.ghost, fp = footprint(gh.id, gh.r);
            showFoot(gh.x, gh.z, fp, cur.canPlace(gh.id, gh.x, gh.z, gh.r, decor.from) ? '#22c55e' : '#ef4444');
            const def = RECANTO_FURNITURE[gh.id];
            const at = cur.cellToLocal(gh.x, gh.z, fp);
            if (!ghost) { ghost = placeModel(def.model, at.x, at.z, -gh.r * Math.PI / 2, def.floor ? 0.04 : 0.06, gh.id, gh.c); ghostKey = keyOf(gh); }
            if (ghost) { ghost.position.set(at.x, ghost.position.y, at.z); cur.marks.add(ghost); }
        } else if (decor.sel >= 0 && cur.data().it[decor.sel]) {
            const it = cur.data().it[decor.sel];
            showFoot(it.x, it.z, footprint(it.i, it.r), '#facc15');
        }
    };

    // ---------- Paredes: porta, passagens e janelas ----------
    const PAD = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const showPads = () => {
        const base = cur.base(), plan = cur.plan(), walls = new Map(wallsOf(base).map(w => [w.id, w])), turn = cur.plot.front === 'north' ? Math.PI : 0;
        const pad = (wallId, pos, icon, color, size, run) => {
            const w = walls.get(wallId), inward = { b: 0.42, l: 0.42, r: -0.42, f: -0.42 }[wallId] || 0, x = w.axis === 'x' ? pos : w.at + inward, z = w.axis === 'x' ? w.at + inward : pos;
            const mesh = new THREE.Mesh(PAD, badgeMaterial(icon, color));
            mesh.userData.shared = true; mesh.renderOrder = 9; mesh.scale.setScalar(size); mesh.position.set(x, 0.06, z); mesh.rotation.y = turn;
            cur.marks.add(mesh); pads.push({ mesh, x, z, run });
        };
        const sel = decor.wall, pick = (kind, index, t = 0) => () => { decor.wall = { kind, index, t }; sfx('select'); refreshMarks(); renderHud(); };
        const own = (kind, index, wall, pos, t) => {
            const mine = sel?.kind === kind && sel.index === index;
            if (!sel || mine) pad(wall, pos, kind, mine ? '#f59e0b' : '#3b82f6', mine ? 0.78 : 0.66, mine ? () => cancel() : pick(kind, index, t));
        };
        if (sel) {
            const now = sel.index < 0 ? null : sel.kind === 'door' ? { wall: 'f', pos: plan.door } : (sel.kind === 'gap' ? plan.gaps : plan.windows)[sel.index];
            wallSlots(base, plan, sel.kind, { index: sel.index, t: sel.t }).filter(s => !now || s.wall !== now.wall || Math.abs(s.pos - now.pos) > 0.3).forEach(s => pad(s.wall, s.pos, 'slot', '#22a35a', 0.46, () => moveWall(s)));
        }
        own('door', 0, 'f', plan.door);
        plan.gaps.forEach((g, i) => own('gap', i, g.wall, g.pos, g.t));
        plan.windows.forEach((w, i) => own('window', i, w.wall, w.pos));
    };
    // Troca a planta, se ninguém ficar preso e nenhum móvel ficar na frente.
    const applyPlan = plan => {
        const base = cur.base(), locked = lockedRooms(base, plan);
        if (locked.length) { sfx('error'); toast(`Assim não dá para entrar em: ${locked.map(i => base.rooms[i].name).join(', ')}`); return false; }
        const block = cur.inTheWay(plan);
        if (block.length) { const def = RECANTO_FURNITURE[block[0].i]; sfx('error'); toast(`${def.emoji} ${def.name} está no caminho. Mude esse móvel de lugar primeiro.`); return false; }
        const d = cur.data();
        if (ctx.sharedEdit) return ctx.sharedEdit({ kind: 'decorate', action: 'plan', plot: cur.plotId,
            before: JSON.stringify(d.pl?.[d.m] || null), plan: packPlan(plan) });
        d.pl = { ...(d.pl || {}), [d.m]: packPlan(plan) };
        persist(); cur.rebuild(); return true;
    };
    const copyPlan = () => { const p = cur.plan(); return { ...p, gaps: p.gaps.map(g => ({ ...g })), windows: p.windows.map(w => ({ ...w })), floors: [...p.floors], papers: [...p.papers] }; };
    const moveWall = ({ wall, pos }) => {
        const { kind, index, t } = decor.wall, plan = copyPlan(), list = kind === 'gap' ? plan.gaps : plan.windows, piece = kind === 'gap' ? { wall, pos, t } : { wall, pos };
        if (kind === 'door') Object.assign(plan, moveDoor(cur.base(), plan, pos)); else if (index < 0) list.push(piece); else list[index] = piece;
        if (!applyPlan(plan)) return;
        decor.wall = null; sfx('plant'); refreshMarks(); renderHud();
    };
    const wallAction = (what, value) => {
        if (!cur || !decor.on) return;
        const sel = decor.wall;
        if (what === 'open') { decor.mode = 'walls'; decor.wall = null; decor.sel = -1; panel.open = false; renderPanel(); }
        else if (what === 'close') { decor.mode = 'idle'; decor.wall = null; }
        else if (what === 'add') {
            if (!wallSlots(cur.base(), cur.plan(), value).length) { sfx('error'); toast(value === 'gap' ? 'Não sobrou parede para outra passagem' : 'Não sobrou parede para outra janela'); return; }
            decor.wall = { kind: value, index: -1, t: 0 };
        } else if (what === 'remove' && sel && sel.kind !== 'door') {
            const plan = copyPlan(); (sel.kind === 'gap' ? plan.gaps : plan.windows).splice(sel.index, 1);
            if (!applyPlan(plan)) return;
            decor.wall = null;
        } else if (what === 'type' && sel?.kind === 'gap') {
            const t = sel.t ? 0 : 1;
            if (sel.index >= 0) {
                const plan = copyPlan(), g = plan.gaps[sel.index], slots = wallSlots(cur.base(), plan, 'gap', { index: sel.index, t }).filter(s => s.wall === g.wall).sort((a, b) => Math.abs(a.pos - g.pos) - Math.abs(b.pos - g.pos)); // no lugar mais perto em que o arco cabe
                if (!slots.length || Math.abs(slots[0].pos - g.pos) > 1) { sfx('error'); toast('O arco não cabe nesta parede'); return; }
                plan.gaps[sel.index] = { wall: g.wall, pos: t ? slots[0].pos : g.pos, t };
                if (!applyPlan(plan)) return;
            }
            sel.t = t;
        }
        sfx('select'); refreshMarks(); renderHud();
    };
    let before = null; // a casa como estava quando a aba Cores abriu: "Voltar como estava"
    const setFinish = (what, value) => {
        if (!cur) return;
        if (what === 'room') { panel.room = value; sfx('select'); renderPanel(); return; }
        if (what === 'undo') {
            const d = cur.data(), pl = { ...(d.pl || {}) };
            if (ctx.sharedEdit) {
                applyPlan(readPlan(cur.base(), before));
                return;
            }
            if (before) pl[d.m] = before; else delete pl[d.m];
            if (Object.keys(pl).length) d.pl = pl; else delete d.pl;
            persist(); cur.rebuild(); sfx('select'); renderPanel(); return;
        }
        const plan = copyPlan();
        if (what === 'floor') plan.floors[panel.room] = value; else if (what === 'paper') plan.papers[panel.room] = value; else if (what === 'out') plan.out = value; else if (what === 'roof') plan.roof = value; else if (what === 'door') plan.entry = value;
        if (applyPlan(plan)) { sfx('plant'); renderPanel(); }
    };

    // ---------- Decorar ----------
    const setDecor = on => {
        if (on && ctx.canEdit?.() === false) return;
        // Sem os modelos não dá para saber o tamanho de cada móvel.
        if (on && !assets) { toast('Os móveis ainda estão chegando.'); preload().catch(() => toast('Os móveis não carregaram. Confira a internet.')); return; }
        decor.on = on && !!cur; decor.wall = null; decor.mode = 'idle'; decor.sel = -1; decor.ghost = null; decor.from = -1;
        if (!decor.on) panel.open = false;
        cur?.buildFurniture(); refreshMarks(); renderHud(); renderPanel();
    };
    const playerCell = (player, fp) => {
        const m = cur.model();
        const l = cur.toLocal(player.x + player.dir.x * 0.9, player.z + player.dir.z * 0.9);
        return { x: Math.round((l.x + m.w / 2) / HOUSE_CELL - fp.w / 2), z: Math.round((l.z + m.d / 2) / HOUSE_CELL - fp.d / 2) };
    };
    const clampGhost = () => {
        const { nx, nz } = cur.grid(), fp = footprint(decor.ghost.id, decor.ghost.r);
        decor.ghost.x = Math.max(0, Math.min(nx - fp.w, decor.ghost.x));
        decor.ghost.z = Math.max(0, Math.min(nz - fp.d, decor.ghost.z));
    };
    const startPlace = (id, player) => {
        if (!cur || !(furn()[id] > 0)) return;
        if (cur.data().it.length >= HOUSE_MAX_ITEMS) { toast(`A casa já tem ${HOUSE_MAX_ITEMS} móveis`); return; }
        decor.on = true; decor.mode = 'place'; decor.from = -1; decor.sel = -1;
        decor.ghost = { id, r: 0, ...playerCell(player, footprint(id, 0)) };
        clampGhost();
        const { nx, nz } = cur.grid(), fp = footprint(id, 0), gift = kitToPlace(getSave()).includes(id);
        Object.assign(decor.ghost, kitCell(gift ? STARTER_KIT : [], id, { x: decor.ghost.x, z: decor.ghost.z }, { nx: nx - fp.w, nz: nz - fp.d }, (x, z) => cur.canPlace(id, x, z, 0)));
        panel.open = false;
        refreshMarks(); renderHud(); renderPanel();
    };
    const tap = point => {
        if (!cur || !decor.on || !point) return;
        const m = cur.model();
        const l = cur.toLocal(point.x, point.z);
        if (decor.mode === 'walls') {
            const hit = pads.map(p => ({ p, d: Math.hypot(p.x - l.x, p.z - l.z) })).sort((a, b) => a.d - b.d)[0];
            if (hit?.d < 0.45) hit.p.run();
            return;
        }
        const cx = Math.floor((l.x + m.w / 2) / HOUSE_CELL), cz = Math.floor((l.z + m.d / 2) / HOUSE_CELL);
        if (decor.mode === 'place') {
            const fp = footprint(decor.ghost.id, decor.ghost.r);
            decor.ghost.x = cx - Math.floor((fp.w - 1) / 2); decor.ghost.z = cz - Math.floor((fp.d - 1) / 2);
            clampGhost(); refreshMarks(); renderHud();
            return;
        }
        const hits = cur.data().it.map((it, k) => ({ it, k })).filter(({ it }) => { const fp = footprint(it.i, it.r); return cx >= it.x && cx < it.x + fp.w && cz >= it.z && cz < it.z + fp.d; });
        hits.sort((a, b) => Number(RECANTO_FURNITURE[a.it.i].floor) - Number(RECANTO_FURNITURE[b.it.i].floor));
        decor.sel = hits.length ? hits[0].k : -1;
        if (hits.length) sfx('select');
        refreshMarks(); renderHud();
    };
    const rotate = () => {
        if (!cur) return;
        if (decor.mode === 'place') { decor.ghost.r = (decor.ghost.r + 1) % 4; clampGhost(); refreshMarks(); renderHud(); return; }
        const it = cur.data().it[decor.sel];
        if (!it) return;
        const r = (it.r + 1) % 4;
        if (!cur.canPlace(it.i, it.x, it.z, r, decor.sel)) { sfx('error'); toast('Não cabe girado aqui'); return; }
        if (ctx.sharedEdit) {
            ctx.sharedEdit({ kind: 'decorate', action: 'place', plot: cur.plotId, index: decor.sel, before: furnitureProof(it), furniture: { ...it, r } });
            return;
        }
        it.r = r; persist(); cur.buildFurniture(); refreshMarks(); sfx('select');
    };
    const confirm = () => {
        if (!cur || decor.mode !== 'place') return;
        const g = decor.ghost;
        if (!cur.canPlace(g.id, g.x, g.z, g.r, decor.from)) { sfx('error'); toast('Não cabe aqui'); return; }
        const d = cur.data();
        const c = cleanDye(g.id, g.c);
        if (ctx.sharedEdit) {
            const old = d.it[decor.from];
            const furniture = { i: g.id, x: g.x, z: g.z, r: g.r, c };
            if (ctx.sharedEdit({ kind: 'decorate', action: 'place', plot: cur.plotId, index: decor.from, before: furnitureProof(old), furniture })) cancel();
            return;
        }
        if (decor.from >= 0) { const it = d.it[decor.from]; Object.assign(it, { x: g.x, z: g.z, r: g.r }); if (c) it.c = c; else delete it.c; }
        else {
            furn()[g.id] = (furn()[g.id] || 0) - 1;
            if (furn()[g.id] <= 0) delete furn()[g.id];
            d.it.push({ i: g.id, x: g.x, z: g.z, r: g.r, ...(c ? { c } : {}) });
            if (RECANTO_FURNITURE[g.id].wardrobe) toast('Guarda-roupa no lugar! Chegue perto dele para trocar de roupa.');
        }
        decor.mode = 'idle'; decor.ghost = null; decor.from = -1; decor.sel = -1;
        persist(); cur.buildFurniture(); refreshMarks(); renderHud(); sfx('plant');
    };
    const cancel = () => {
        if (decor.mode === 'place') { decor.mode = 'idle'; decor.ghost = null; decor.from = -1; cur?.buildFurniture(); }
        else if (decor.mode === 'walls') { if (decor.wall) decor.wall = null; else decor.mode = 'idle'; }
        else decor.sel = -1;
        refreshMarks(); renderHud();
    };
    const moveSel = () => {
        const it = cur?.data().it[decor.sel];
        if (!it) return;
        decor.mode = 'place'; decor.from = decor.sel; decor.sel = -1;
        decor.ghost = { id: it.i, x: it.x, z: it.z, r: it.r, c: it.c };
        cur.buildFurniture(); refreshMarks(); renderHud();
    };
    const storeSel = () => {
        const d = cur?.data(), it = d?.it[decor.sel];
        if (!it) return;
        if (ctx.sharedEdit) {
            if (ctx.sharedEdit({ kind: 'decorate', action: 'store', plot: cur.plotId, index: decor.sel, before: furnitureProof(it) })) cancel();
            return;
        }
        d.it.splice(decor.sel, 1);
        furn()[it.i] = Math.min(99, (furn()[it.i] || 0) + 1);
        decor.sel = -1;
        persist(); cur.buildFurniture(); refreshMarks(); renderHud(); sfx('select');
        toast(`${RECANTO_FURNITURE[it.i].emoji} Guardado${it.c ? ' (volta à cor de origem)' : ''}`);
    };
    // Cor do móvel escolhido ou do que está na mão. value null = cor de origem; live: a pessoa ainda está arrastando a cor livre.
    const inHand = () => (decor.mode === 'place' ? decor.ghost : cur?.data().it[decor.sel]) || null;
    const setDye = (value, live = false) => {
        const it = inHand();
        if (!it) return;
        const id = it.id || it.i, colors = cleanDye(id, it.c) || FURNITURE_PARTS[id].map(() => '');
        colors[panel.part] = value || '';
        const c = cleanDye(id, colors);
        if (ctx.sharedEdit && decor.mode !== 'place') {
            if (!live) ctx.sharedEdit({ kind: 'decorate', action: 'place', plot: cur.plotId, index: decor.sel, before: furnitureProof(it), furniture: { ...it, c } });
            return;
        }
        if (c) it.c = c; else delete it.c;
        if (decor.mode === 'place') refreshMarks(); else cur.buildFurniture();
        if (live) return;
        if (decor.mode !== 'place') persist();
        sfx('select'); renderPanel();
    };
    // Enquanto se escolhe uma cor, o jogo continua desenhando e a câmera vai até o cômodo, o móvel ou a frente da casa.
    const stage = () => {
        if (!cur || !panel.open || !['finish', 'dye'].includes(panel.tab)) return null;
        const m = cur.model(), it = panel.tab === 'dye' ? inHand() : null;
        if (it) {
            const fp = footprint(it.id || it.i, it.r), l = cur.cellToLocal(it.x, it.z, fp);
            return { ...cur.toWorld(l.x, l.z), lx: l.x, lz: l.z, w: Math.max(3, fp.w * HOUSE_CELL + 1.6), d: Math.max(2.6, fp.d * HOUSE_CELL + 1.4) };
        }
        if (panel.room < 0) return { ...cur.toWorld(0, m.d / 2 - 1), out: true, yaw: cur.plot.front === 'north' ? Math.PI : 0, w: m.w + 3.4, d: m.tall ? 11.5 : 9 };
        const r = cur.base().rooms[panel.room] || cur.base().rooms[0], lx = (r.x0 + r.x1) / 2, lz = (r.z0 + r.z1) / 2;
        return { ...cur.toWorld(lx, lz), lx, lz, w: r.x1 - r.x0 + 1.2, d: r.z1 - r.z0 + 1.6 };
    };
    const roomOf = (x, z) => Math.max(0, cur.base().rooms.findIndex(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1));

    // ---------- Comprar ----------
    const hasWardrobe = () => housesHaveWardrobe(save().plots) || furn().wardrobe > 0;
    const buyFurniture = (id, player) => {
        const def = RECANTO_FURNITURE[id], s = save();
        if (!def || def.gift || !cur) return;
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'decorate', action: 'buy', plot: cur.plotId, target: id }); return; }
        if (def.wardrobe && hasWardrobe()) { toast('Você já tem um guarda-roupa'); return; }
        if (s.coins < def.price) { sfx('error'); toast(`Faltam 🪙 ${price(def.price - s.coins)}`); return; }
        s.coins -= def.price;
        furn()[id] = Math.min(99, (furn()[id] || 0) + 1);
        persist(); onCoins(); sfx('buy');
        startPlace(id, player);
    };
    // Trocar o modelo da casa deste terreno (comprar um maior, ou voltar a um já comprado).
    const switchHouse = (id, player) => {
        if (!cur) return;
        const H = cur, d = H.data(), s = save(), def = RECANTO_HOUSES[id];
        if (!def || d.m === id || !houseFitsPlot(def, H.plotId)) return;
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'decorate', action: 'model', plot: H.plotId, model: id, target: d.m }); return; }
        if (!d.hs.includes(id)) {
            if (s.coins < def.price) { sfx('error'); toast(`Faltam 🪙 ${price(def.price - s.coins)}`); return; }
            s.coins -= def.price; d.hs.push(id); onCoins(); sfx('buy');
        }
        d.m = id;
        decor.sel = -1; decor.mode = 'idle'; decor.ghost = null; decor.from = -1;
        const moved = assets ? relayout(H) : 0;
        persist();
        H.rebuild();
        walkIn(H, player);
        renderPanel(); renderHud();
        toast(`${def.emoji} Casa nova: ${def.name}!${moved ? ` ${moved} móve${moved === 1 ? 'l foi' : 'is foram'} para Guardados.` : ''}`);
    };

    // ---------- Tela: botão Decorar, barra e catálogo ----------
    root.insertAdjacentHTML('beforeend', `
        <button class="recanto-btn recanto-decor-btn is-hidden" data-click="recantoHouseDecor()" data-recanto="decorBtn" aria-label="Decorar"><i class="ph-bold ph-paint-roller"></i><span>Decorar</span></button>
        <div class="recanto-decor-bar is-hidden" data-recanto="decorBar"></div>
        <div class="recanto-modal is-hidden" data-recanto="housePanel"></div>`);
    const $ = name => root.querySelector(`[data-recanto="${name}"]`);
    const renderHud = () => {
        const inside = !!cur;
        root.classList.toggle('is-inside', inside);
        root.classList.toggle('is-decorating', inside && decor.on);
        $('decorBtn').classList.toggle('is-hidden', !inside || decor.on);
        const bar = $('decorBar');
        if (!inside || !decor.on || panel.open) { bar.classList.add('is-hidden'); return; }
        let html;
        if (decor.mode === 'place') {
            const def = RECANTO_FURNITURE[decor.ghost.id];
            const ok = cur.canPlace(decor.ghost.id, decor.ghost.x, decor.ghost.z, decor.ghost.r, decor.from);
            html = `<span class="recanto-decor-info"><b>${def.emoji} ${esc(def.name)}</b><small>${ok ? 'Toque no piso para escolher o lugar' : 'Não cabe aqui: toque em outro lugar'}</small></span>
                <button class="recanto-pill" data-click="recantoHouseRotate()"><i class="ph-bold ph-arrow-clockwise"></i> Girar</button>
                <button class="recanto-pill" data-click="recantoHousePanel('dye')"><i class="ph-bold ph-palette"></i> Cor</button>
                <button class="recanto-pill is-active" ${ok ? '' : 'disabled'} data-click="recantoHouseConfirm()"><i class="ph-bold ph-check"></i> Colocar</button>
                <button class="recanto-pill" data-click="recantoHouseCancel()"><i class="ph-bold ph-x"></i></button>`;
        } else if (decor.mode === 'walls' && decor.wall) {
            const { kind, index, t } = decor.wall, name = kind === 'door' ? '🚪 Porta de entrada' : kind === 'window' ? '🪟 Janela' : `🚪 ${GAP_TYPES[t].name}`;
            html = `<span class="recanto-decor-info"><b>${name}</b><small>Toque num + verde para pôr ali</small></span>
                ${kind === 'gap' ? `<button class="recanto-pill" data-click="recantoHouseWall('type')"><i class="ph-bold ph-arrows-horizontal"></i> ${t ? 'Virar porta' : 'Virar arco'}</button>` : ''}
                ${kind !== 'door' && index >= 0 ? '<button class="recanto-pill" data-click="recantoHouseWall(\'remove\')"><i class="ph-bold ph-trash"></i> Tirar</button>' : ''}
                <button class="recanto-pill" data-click="recantoHouseCancel()" aria-label="Voltar"><i class="ph-bold ph-x"></i></button>`;
        } else if (decor.mode === 'walls') {
            html = `<span class="recanto-decor-info"><b>🚪 Portas e janelas</b><small>Toque numa bolinha azul para mudar</small></span>
                <button class="recanto-pill is-active" data-click="recantoHouseWall('add','window')"><i class="ph-bold ph-plus"></i> Janela</button>
                ${cur.base().walls.length ? '<button class="recanto-pill is-active" data-click="recantoHouseWall(\'add\',\'gap\')"><i class="ph-bold ph-plus"></i> Passagem</button>' : ''}
                <button class="recanto-pill" data-click="recantoHousePanel('finish')"><i class="ph-bold ph-palette"></i> Cores e pisos</button>
                <button class="recanto-pill" data-click="recantoHouseWall('close')"><i class="ph-bold ph-check"></i> Pronto</button>`;
        } else if (decor.sel >= 0 && cur.data().it[decor.sel]) {
            const def = RECANTO_FURNITURE[cur.data().it[decor.sel].i];
            html = `<span class="recanto-decor-info"><b>${def.emoji} ${esc(def.name)}</b><small>O que fazer com ele?</small></span>
                ${def.gift ? '' : '<button class="recanto-pill is-active" data-click="recantoHousePanel(\'dye\')"><i class="ph-bold ph-palette"></i> Cor</button>'}
                <button class="recanto-pill" data-click="recantoHouseMove()"><i class="ph-bold ph-arrows-out-cardinal"></i> Mover</button>
                <button class="recanto-pill" data-click="recantoHouseRotate()"><i class="ph-bold ph-arrow-clockwise"></i> Girar</button>
                <button class="recanto-pill" data-click="recantoHouseStore()"><i class="ph-bold ph-archive-box"></i> Guardar</button>
                <button class="recanto-pill" data-click="recantoHouseCancel()"><i class="ph-bold ph-x"></i></button>`;
        } else {
            const stored = Object.values(furn()).reduce((a, b) => a + b, 0);
            html = `<span class="recanto-decor-info"><b>🎨 Decorando</b><small>Toque num móvel para mudar a cor ou o lugar</small></span>
                <button class="recanto-pill is-active" data-click="recantoHousePanel('shop')"><i class="ph-bold ph-storefront"></i> Móveis</button>
                <button class="recanto-pill" data-click="recantoHousePanel('stored')"><i class="ph-bold ph-archive-box"></i> Guardados${stored ? ` (${stored})` : ''}</button>
                <button class="recanto-pill" data-click="recantoHouseWall('open')"><i class="ph-bold ph-door"></i> Paredes</button>
                <button class="recanto-pill" data-click="recantoHousePanel('houses')"><i class="ph-bold ph-house-line"></i> Casa</button>
                <button class="recanto-pill" data-click="recantoHouseDecorDone()"><i class="ph-bold ph-check"></i> Pronto</button>`;
        }
        bar.innerHTML = html;
        bar.classList.remove('is-hidden');
    };
    const renderPanel = () => {
        const el = $('housePanel');
        if (panel.tab === 'dye' && !inHand()) panel.open = false;
        if (!panel.open || !cur) { esconder(el); return; }
        const s = save(), d = cur.data(), ps = plotSize(cur.plotId);
        const card = (id, under) => `<article class="movel"><span class="cena">${foto('movel', id)}</span><b>${esc(RECANTO_FURNITURE[id].name)}</b>${under}</article>`;
        const rooms = (list, now, fn) => `<div class="comodos">${list.map(([id, label]) => `<button class="${id === now ? 'is-active' : ''}" aria-pressed="${id === now}" data-click="${fn(id)}">${label}</button>`).join('')}</div>`;
        let body, foot, tela = panel.tab;
        if (panel.tab === 'shop') {
            tela = `shop-${panel.cat}`;
            body = `${rooms(HOUSE_FURNITURE_CATEGORIES.map(([id, label, emoji]) => [id, `${emoji} ${label}`]), panel.cat, id => `recantoHouseCat('${id}')`)}
                <div class="vitrine">${RECANTO_FURNITURE_IDS.filter(id => RECANTO_FURNITURE[id].cat === panel.cat && !RECANTO_FURNITURE[id].gift).map(id => {
                    const def = RECANTO_FURNITURE[id], fp = sizeOf(id);
                    return card(id, `<small>${def.wardrobe ? 'Abre a loja de skins' : `${fp.w}×${fp.d} quadradinhos`}</small>${def.wardrobe && hasWardrobe() ? pronto('Seu') : pagar(def.price, `recantoHouseBuy('${id}')`, { off: s.coins < def.price })}`);
                }).join('')}</div>`;
            foot = 'Comprou, é só escolher o lugar. Os móveis guardados valem para todas as suas casas.';
        } else if (panel.tab === 'stored') {
            const list = Object.entries(furn()).filter(([id, n]) => n > 0 && RECANTO_FURNITURE[id]);
            body = list.length ? `<div class="vitrine">${list.map(([id, n]) => card(id, `<small>${n} guardado${n === 1 ? '' : 's'}</small>${botao('Colocar', `recantoHousePlace('${id}')`)}`)).join('')}</div>`
                : nota('Nada guardado. Compre na aba Móveis ou guarde um móvel que já está na casa.');
            foot = 'Guardados valem para todas as suas casas.';
        } else if (panel.tab === 'finish') {
            const plan = cur.plan(), list = cur.base().rooms, room = panel.room = Math.min(panel.room, list.length - 1), raw = cur.data().pl?.[d.m];
            const look = (type, id) => `background-image:url(${finishSample(type, id)})`;
            const grid = (title, what, items, now, style) => `<h3><b>${title}</b></h3><div class="amostras">${items.map(([id, name]) => `<button class="is-${what} ${now === id ? 'is-active' : ''}" aria-pressed="${now === id}" data-click="recantoHouseFinish('${what}','${id}')"><i style="${style(id)}"></i><span>${name}</span></button>`).join('')}</div>`;
            body = `${rooms([...list.map((r, i) => [i, esc(r.name)]), [-1, '🏡 Por fora']], room, i => `recantoHouseFinish('room',${i})`)}${room < 0
                ? `${grid('Fachada', 'out', HOUSE_WALL_COLORS, plan.out, id => `background:${id}`)}${grid('Telhado', 'roof', HOUSE_ROOF_COLORS, plan.roof, id => `background:${id}`)}${grid('Porta e venezianas', 'door', HOUSE_DOOR_COLORS, plan.entry, id => `background:${id}`)}`
                : `${grid('Piso', 'floor', HOUSE_FLOORS, plan.floors[room], id => look('floor', id))}${grid('Parede', 'paper', HOUSE_PAPERS, plan.papers[room], id => look('paper', id))}`}`;
            foot = JSON.stringify(raw || null) !== JSON.stringify(before) ? `Já está na casa. ${botao('Voltar como estava', `recantoHouseFinish('undo')`)}` : 'Toque numa cor para ver na casa. Mudar é de graça.';
        } else if (panel.tab === 'dye') {
            const it = inHand(), id = it.id || it.i, parts = FURNITURE_PARTS[id], part = panel.part = Math.min(panel.part, parts.length - 1), now = it.c?.[part] || '', free = now && !HOUSE_DYES.some(([hex]) => hex === now);
            const swatch = (hex, name, style) => `<button class="${now === hex ? 'is-active' : ''}" aria-pressed="${now === hex}" data-click="recantoHouseDye('${hex}')"><i style="${style}"></i><span>${name}</span></button>`;
            tela = `dye-${id}`;
            body = `${parts.length > 1 ? rooms(parts.map(([name], i) => [i, name]), part, i => `recantoHousePart(${i})`) : ''}
                <div class="amostras is-tintas">${swatch('', 'De origem', `background:${parts[part][1]}`)}${HOUSE_DYES.map(([hex, name]) => swatch(hex, name, `background:${hex}`)).join('')}
                    <label class="${free ? 'is-active' : ''}"><i class="is-livre" ${free ? `style="background:${now}"` : ''}></i><span>Outra cor</span><input type="color" value="${now || parts[part][1]}" data-input="recantoHouseDye(this.value, true)" data-change="recantoHouseDye(this.value)"></label></div>`;
            foot = 'Trocar a cor é de graça, quantas vezes quiser.';
        } else {
            body = `<div class="casas">${RECANTO_HOUSE_IDS.map(id => {
                const def = RECANTO_HOUSES[id], now = d.m === id, owned = d.hs.includes(id);
                return `<article class="movel ${now ? 'is-atual' : ''}"><span class="quadro">${planta(def.w, def.d, { lot: ps, walls: def.walls, door: def.doorX })}</span><b>${esc(def.name)}</b><small>${esc(def.desc)}</small>${now ? pronto('É a atual')
                    : !houseFitsPlot(def, cur.plotId) ? '<span class="balcao-pronto is-nao">Não cabe aqui</span>' : owned ? botao('Mudar', `recantoHouseSwitch('${id}')`) : pagar(def.price, `recantoHouseSwitch('${id}')`, { off: s.coins < def.price })}</article>`;
            }).join('')}</div>`;
            foot = `Este terreno tem ${ps.w}×${ps.d} m. Casa comprada aqui é para sempre. Móveis que não couberem vão para Guardados.`;
        }
        const side = ['finish', 'dye'].includes(panel.tab), dye = panel.tab === 'dye' && RECANTO_FURNITURE[inHand().id || inHand().i];
        el.classList.toggle('is-side', side); // nas cores, a casa continua à vista
        mostrar(el, balcao({
            place: 'casa', kind: `${side ? 'is-lado' : ''}${dye ? ' is-tinta' : ''}`, title: esc(dye ? dye.name : cur.model().name), sub: dye ? 'Escolha a cor' : esc(cur.plot.name), coins: dye ? null : s.coins, close: 'recantoHousePanelClose()', tela, back: !!dye,
            nav: dye ? '' : abas([['shop', 'Móveis', 'ph-armchair'], ['stored', 'Guardados', 'ph-package'], ['finish', 'Cores', 'ph-paint-roller'], ['houses', 'Trocar de casa', 'ph-house-line']], panel.tab, 'recantoHousePanel'), body, foot
        }));
    };

    // Ponto do piso tocado (mundo), para o modo decorar.
    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const floorPoint = (ndc, camera) => { raycaster.setFromCamera(ndc, camera); return raycaster.ray.intersectPlane(plane, hit) ? hit.clone() : null; };

    sync();
    return {
        get inside() { return !!cur; },
        get plotId() { return cur?.plotId ?? null; },
        validateLive(plot, item, ignore) { return !!assets && !!houses.get(plot)?.canPlace(item.i, item.x, item.z, item.r, ignore); },
        validateLivePlan(plot, raw) {
            const H = houses.get(plot);
            if (!H) return null;
            const plan = readPlan(H.base(), raw);
            return lockedRooms(H.base(), plan).length || H.inTheWay(plan).length ? null : packPlan(plan);
        },
        get decorating() { return !!cur && decor.on; },
        get panelOpen() { return panel.open; },
        get stage() { return stage(); },
        preload, furnished, get ready() { return !!assets; }, sync, collide, update, floorPoint, tap, nearWardrobe, nearTool, clearLine, standable, dinnerTable, itemSpot, nearSeat, hasSeat, nearDoorOutside, nearDoorInside, walkIn, walkOut, hasWardrobe,
        insideDoor: () => (cur ? doorSpot(cur, true) : null),
        enterPlot: (pid, player) => { const H = houses.get(pid); if (H) walkIn(H, player); },
        // Ponto em frente à porta (lado de fora) e para onde a porta olha: o dono fica ali na visita (bloco D1).
        doorOf: pid => { const H = houses.get(pid); return H ? { ...doorSpot(H, false), front: H.plot.front, x0: H.cx - H.model().w / 2, x1: H.cx + H.model().w / 2 } : null; },
        contains: (x, z, pad = 0.3) => [...houses.values()].some(H => H.near(x, z, pad)),
        rebuildAll: () => { sync(); houses.forEach(H => H.rebuild()); },
        syncLive() {
            decor.sel = -1; decor.from = -1; decor.ghost = null; decor.mode = 'idle'; decor.wall = null;
            sync();
            houses.forEach(H => H.rebuild());
            renderPanel(); renderHud();
        },
        decor: on => setDecor(on),
        openPanel: tabId => {
            if (!cur || ctx.canEdit?.() === false) return;
            if (tabId === 'finish' && !(panel.open && panel.tab === 'finish')) { before = cur.data().pl?.[cur.data().m] || null; panel.room = cur.at ? roomOf(cur.at.x, cur.at.z) : 0; }
            if (tabId === 'dye') panel.part = 0;
            decor.on = true; panel = { ...panel, open: true, tab: tabId || panel.tab }; renderPanel(); renderHud(); refreshMarks();
        },
        closePanel: () => { panel.open = false; renderPanel(); renderHud(); },
        // Esc: volta um passo (catálogo → móvel na mão ou escolhido → fim da decoração). false = não havia o que fechar.
        back: () => {
            if (!cur || !decor.on) return false;
            if (panel.open) { panel.open = false; renderPanel(); renderHud(); }
            else if (decor.mode !== 'idle' || decor.sel >= 0) cancel();
            else setDecor(false);
            return true;
        },
        setDye, setPart: i => { panel.part = i; sfx('select'); renderPanel(); },
        setCat: id => { panel.cat = id; renderPanel(); },
        buy: (id, player) => buyFurniture(id, player),
        place: (id, player) => startPlace(id, player),
        switchHouse, rotate, confirm, cancel, moveSel, storeSel, wallAction, setFinish,
        itemAt: k => { const it = cur?.data().it[k], l = it && cur.cellToLocal(it.x, it.z, footprint(it.i, it.r)); return l ? cur.toWorld(l.x, l.z) : null; },
        plan: () => cur?.plan() || null, pads: () => pads.map(p => ({ ...cur.toWorld(p.x, p.z), slot: p.mesh.scale.x < 0.5 }))
    };
}
