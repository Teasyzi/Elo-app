// Recanto do Elo · casa (Fase 2, bloco C2): a fachada na fazenda e a casa por dentro.
// Por dentro, a vista é de cima e sem teto (as paredes do lado da câmera baixam, como no The Sims).
// O interior fica longe da fazenda (HOUSE_ORIGIN); ao entrar, o resto do cenário some.
// Móveis: piso quadriculado (HOUSE_CELL), cada móvel ocupa um retângulo de quadradinhos e gira de 90 em 90°.

import * as THREE from 'three';
import { loadInteriorAssets } from './world-assets.js';
import {
    HOUSE_CELL, HOUSE_DOOR_WIDTH, HOUSE_FURNITURE_CATEGORIES, HOUSE_MAX_ITEMS, HOUSE_WALL_HEIGHT,
    RECANTO_FURNITURE, RECANTO_FURNITURE_IDS, RECANTO_HOUSES, RECANTO_HOUSE_IDS, houseHasWardrobe
} from '../../shared/recanto-house.js';

export const HOUSE_ORIGIN = { x: 0, z: 220 };
export const HOUSE_CAMERA = new THREE.Vector3(0, 10.5, 6.4);
const EXT = { x: -7, front: -3.6 };    // fachada na fazenda: centro em x, frente da casa em z
const WALL_T = 0.16;
const WALL_LOW = 0.3;
const PLAYER_R = 0.25;
const FLOORS = {
    wood: ['#c99b6d', '#a9784f', 'planks'],
    rose: ['#f3d6d8', '#e2b7bb', 'planks'],
    tile: ['#f1ebe0', '#d6cbb8', 'tiles'],
    aqua: ['#d3eef1', '#a6d5dc', 'tiles'],
    lilac: ['#e6def5', '#cbbde6', 'planks']
};
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const price = n => Number(n).toLocaleString('pt-BR');

const floorTexture = (() => {
    const cache = new Map();
    return kind => {
        if (cache.has(kind)) return cache.get(kind);
        const [base, line, style] = FLOORS[kind] || FLOORS.wood;
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = base; g.fillRect(0, 0, 128, 128);
        g.strokeStyle = line; g.lineWidth = 3;
        if (style === 'planks') {
            for (let i = 0; i < 4; i++) {
                const y = i * 32;
                g.beginPath(); g.moveTo(0, y + 1.5); g.lineTo(128, y + 1.5); g.stroke();
                const x = (i % 2 ? 40 : 96);
                g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
                g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, y + 4, 128, 6);
            }
        } else {
            g.strokeRect(1.5, 1.5, 125, 125);
            g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke();
        }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = THREE.SRGBColorSpace;
        cache.set(kind, t);
        return t;
    };
})();

export function createHouse(ctx) {
    const { scene, lambert, colliders, staticMeshes, getSave, persist, toast, sfx, root, onCoins, onBuilt } = ctx;
    const save = () => getSave();
    const house = () => save().house;
    const model = () => RECANTO_HOUSES[house().m] || RECANTO_HOUSES.casinha;
    const disposeGroup = group => {
        group.traverse(o => { if (o.isMesh && !o.userData.shared) o.geometry?.dispose(); });
        group.clear();
    };

    // ---------- Fachada na fazenda ----------
    const ext = new THREE.Group();
    scene.add(ext);
    staticMeshes.push(ext);
    const extCollider = { type: 'box', minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
    colliders.push(extCollider);
    const buildExterior = () => {
        disposeGroup(ext);
        const m = model(), e = m.ext;
        const cz = EXT.front - e.d / 2;
        const box = (w, h, d, color, x, y, z) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color)); mesh.position.set(x, y, z); ext.add(mesh); return mesh; };
        box(e.w, e.h, e.d, e.wall, EXT.x, e.h / 2, cz);
        box(e.w + 0.12, 0.16, e.d + 0.12, '#e7d3bb', EXT.x, 0.08, cz); // rodapé
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1.5, 4), lambert(e.roof));
        roof.rotation.y = Math.PI / 4;
        roof.scale.set((e.w + 0.5) / Math.SQRT2, e.h > 2.5 ? 1.25 : 1, (e.d + 0.5) / Math.SQRT2);
        roof.position.set(EXT.x, e.h + 0.75 * roof.scale.y, cz);
        ext.add(roof);
        if (m.price >= 15000) box(0.45, 1.3, 0.45, '#9a3412', EXT.x + e.w * 0.28, e.h + 0.9, cz - e.d * 0.15); // chaminé
        box(0.8, 1.25, 0.06, '#8b5a2b', EXT.x, 0.62, EXT.front + 0.02);
        box(0.1, 0.1, 0.05, '#facc15', EXT.x + 0.28, 0.62, EXT.front + 0.06);
        const winX = e.w > 4 ? [-e.w * 0.3, e.w * 0.3] : [-1.15];
        winX.forEach(dx => { box(0.66, 0.56, 0.06, '#bfe3ff', EXT.x + dx, 1.35, EXT.front + 0.02); box(0.76, 0.08, 0.12, '#ffffff', EXT.x + dx, 1.03, EXT.front + 0.05); });
        if (e.h > 2.5) [-e.w * 0.3, 0, e.w * 0.3].forEach(dx => box(0.5, 0.42, 0.06, '#bfe3ff', EXT.x + dx, 2.3, EXT.front + 0.02));
        box(1.1, 0.04, 0.6, '#b45309', EXT.x, 0.02, EXT.front + 0.45); // capacho
        Object.assign(extCollider, { minX: EXT.x - e.w / 2, maxX: EXT.x + e.w / 2, minZ: cz - e.d / 2, maxZ: EXT.front });
        onBuilt?.();
    };

    // ---------- Casa por dentro ----------
    const interior = new THREE.Group();
    interior.position.set(HOUSE_ORIGIN.x, 0, HOUSE_ORIGIN.z);
    interior.visible = false;
    scene.add(interior);
    staticMeshes.push(interior);
    const shell = new THREE.Group();
    const furniture = new THREE.Group();
    const marks = new THREE.Group();
    interior.add(shell, furniture, marks);
    let walls = [];          // { group, pieces, side, axis, at, a0, a1, lowNow }
    let shellColliders = [];  // em coordenadas locais
    let itemColliders = [];
    let assets = null, assetsPromise = null;
    const preload = () => {
        if (!assetsPromise) assetsPromise = loadInteriorAssets().then(a => { assets = a; return a; }).catch(e => { assetsPromise = null; throw e; });
        return assetsPromise;
    };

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

    const placeModel = (name, scale, x, z, rotY, y = 0) => {
        const parts = assets?.get(name);
        if (!parts) return null;
        const g = new THREE.Group();
        const box = parts.box;
        const inner = new THREE.Group();
        parts.parts.forEach(p => {
            const mesh = new THREE.Mesh(p.geometry, p.material);
            mesh.userData.shared = true;
            mesh.matrixAutoUpdate = false;
            mesh.matrix.copy(p.matrix);
            inner.add(mesh);
        });
        inner.scale.setScalar(scale);
        inner.position.set(-(box.min.x + box.max.x) / 2 * scale, -box.min.y * scale + y, -(box.min.z + box.max.z) / 2 * scale);
        g.add(inner);
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        return g;
    };

    const buildShell = () => {
        disposeGroup(shell);
        walls = []; shellColliders = [];
        const m = model();
        // Grama em volta (vista pelas paredes baixas) e a base da casa.
        const lawn = new THREE.Mesh(new THREE.PlaneGeometry(m.w + 30, m.d + 30).rotateX(-Math.PI / 2), lambert('#79b765'));
        lawn.position.y = -0.02;
        shell.add(lawn);
        const base = new THREE.Mesh(new THREE.BoxGeometry(m.w + 0.5, 0.1, m.d + 0.5), lambert('#d6c3a5'));
        base.position.y = -0.05;
        shell.add(base);
        m.rooms.forEach(r => {
            const w = r.x1 - r.x0, d = r.z1 - r.z0;
            const tex = floorTexture(r.floor).clone();
            tex.needsUpdate = true;
            tex.repeat.set(w, d);
            const mat = new THREE.MeshLambertMaterial({ map: tex });
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);
            floor.position.set((r.x0 + r.x1) / 2, 0.005, (r.z0 + r.z1) / 2);
            floor.userData.floor = true;
            shell.add(floor);
        });
        const wallMat = lambert('#f7efe4');
        const capMat = lambert('#8d6e5a');
        segmentsOf(m).forEach(seg => {
            const group = new THREE.Group();
            const list = [];
            pieces(seg).forEach(([p0, p1]) => {
                const len = p1 - p0 + (seg.side === 'inner' ? 0 : WALL_T);
                const c = (p0 + p1) / 2;
                const geo = seg.axis === 'x' ? new THREE.BoxGeometry(len, 1, WALL_T) : new THREE.BoxGeometry(WALL_T, 1, len);
                geo.translate(0, 0.5, 0);
                const wall = new THREE.Mesh(geo, wallMat);
                const cap = new THREE.Mesh(seg.axis === 'x' ? new THREE.BoxGeometry(len + 0.02, 0.06, WALL_T + 0.04) : new THREE.BoxGeometry(WALL_T + 0.04, 0.06, len + 0.02), capMat);
                const holder = new THREE.Group();
                holder.add(wall, cap);
                if (seg.axis === 'x') holder.position.set(c, 0, seg.at); else holder.position.set(seg.at, 0, c);
                group.add(holder);
                list.push({ wall, cap });
                const half = len / 2;
                shellColliders.push(seg.axis === 'x'
                    ? { minX: c - half, maxX: c + half, minZ: seg.at - WALL_T / 2, maxZ: seg.at + WALL_T / 2 }
                    : { minX: seg.at - WALL_T / 2, maxX: seg.at + WALL_T / 2, minZ: c - half, maxZ: c + half });
            });
            // Janelas nas paredes de fora.
            const wins = [];
            m.windows.filter(([, side]) => side === seg.side).forEach(([pos]) => {
                const inward = seg.side === 'back' ? 0 : seg.side === 'left' ? Math.PI / 2 : seg.side === 'right' ? -Math.PI / 2 : Math.PI;
                const off = WALL_T / 2 + 0.02;
                const nx = seg.side === 'left' ? off : seg.side === 'right' ? -off : 0;
                const nz = seg.side === 'back' ? off : seg.side === 'front' ? -off : 0;
                const x = seg.axis === 'x' ? pos : seg.at + nx, z = seg.axis === 'x' ? seg.at + nz : pos;
                const win = placeModel('Window_Large1', 0.45, x, z, inward, 0.85);
                if (win) { group.add(win); wins.push(win); }
            });
            shell.add(group);
            walls.push({ ...seg, group, list, wins, h: HOUSE_WALL_HEIGHT });
        });
        // Capacho na porta.
        const mat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.6), lambert('#b45309'));
        mat.position.set(m.doorX, 0.015, m.d / 2 - 0.45);
        mat.userData.shared = false;
        shell.add(mat);
        setWallHeights(true);
    };

    const setWallHeights = (instant, camYaw = 0, px = 0, pz = 0) => {
        const cx = Math.sin(camYaw), cz = Math.cos(camYaw);
        walls.forEach(w => {
            let low;
            if (w.side === 'inner') {
                // Parede de dentro baixa quando fica entre a câmera e o personagem.
                const camSide = w.axis === 'x' ? cz : cx;
                const p = w.axis === 'x' ? pz : px;
                low = Math.abs(camSide) > 0.35 && (camSide > 0 ? w.at > p - 0.2 : w.at < p + 0.2) && Math.abs((camSide > 0 ? w.at - p : p - w.at)) < 4.5;
            } else {
                const n = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] }[w.side];
                low = n[0] * cx + n[1] * cz > 0.3;
            }
            const target = low ? WALL_LOW : HOUSE_WALL_HEIGHT;
            w.h = instant ? target : w.h + (target - w.h) * 0.2;
            w.list.forEach(({ wall, cap }) => { wall.scale.y = w.h; cap.position.y = w.h; });
            w.wins.forEach(win => { win.visible = w.h > 1.6; });
        });
    };

    // ---------- Piso quadriculado e móveis ----------
    const grid = () => { const m = model(); return { nx: Math.round(m.w / HOUSE_CELL), nz: Math.round(m.d / HOUSE_CELL), m }; };
    const sizeOf = id => {
        const def = RECANTO_FURNITURE[id];
        const parts = assets?.get(def?.model);
        if (!parts) return { w: 1, d: 1 };
        const b = parts.box;
        const cells = v => Math.max(1, Math.ceil(v * def.scale / HOUSE_CELL - 0.2));
        return { w: cells(b.max.x - b.min.x), d: cells(b.max.z - b.min.z) };
    };
    const footprint = (id, r) => { const s = sizeOf(id); return r % 2 ? { w: s.d, d: s.w } : s; };
    const cellToLocal = (x, z, fp) => {
        const m = model();
        return { x: -m.w / 2 + (x + fp.w / 2) * HOUSE_CELL, z: -m.d / 2 + (z + fp.d / 2) * HOUSE_CELL };
    };
    // Paredes e vãos: um móvel não atravessa linha de parede, nem fica na frente de porta ou vão.
    const blocked = (x, z, fp, floorItem) => {
        const { nx, nz, m } = grid();
        if (x < 0 || z < 0 || x + fp.w > nx || z + fp.d > nz) return true;
        const x0 = -m.w / 2 + x * HOUSE_CELL, x1 = x0 + fp.w * HOUSE_CELL, z0 = -m.d / 2 + z * HOUSE_CELL, z1 = z0 + fp.d * HOUSE_CELL;
        const eps = 0.01;
        for (const seg of segmentsOf(m)) {
            if (seg.side !== 'inner') {
                if (seg.side === 'front' && !floorItem) {
                    const [c, w] = seg.gaps[0];
                    if (x1 > c - w / 2 + eps && x0 < c + w / 2 - eps && z1 > m.d / 2 - 1.0) return true; // entrada livre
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
    const overlaps = (id, x, z, r, ignore = -1) => {
        const fp = footprint(id, r), floorItem = RECANTO_FURNITURE[id].floor;
        return house().it.some((it, k) => {
            if (k === ignore || RECANTO_FURNITURE[it.i].floor !== floorItem) return false;
            const o = footprint(it.i, it.r);
            return x < it.x + o.w && x + fp.w > it.x && z < it.z + o.d && z + fp.d > it.z;
        });
    };
    const canPlace = (id, x, z, r, ignore = -1) => !blocked(x, z, footprint(id, r), RECANTO_FURNITURE[id].floor) && !overlaps(id, x, z, r, ignore);

    const buildFurniture = () => {
        disposeGroup(furniture);
        itemColliders = [];
        if (!assets) return;
        house().it.forEach((it, k) => {
            if (decor.mode === 'place' && decor.from === k) return; // sendo movido: aparece como fantasma
            const def = RECANTO_FURNITURE[it.i];
            const fp = footprint(it.i, it.r);
            const at = cellToLocal(it.x, it.z, fp);
            const g = placeModel(def.model, def.scale, at.x, at.z, -it.r * Math.PI / 2, def.floor ? 0.012 : 0);
            if (!g) return;
            g.userData.index = k;
            furniture.add(g);
            if (!def.floor) {
                const hw = fp.w * HOUSE_CELL / 2 - 0.06, hd = fp.d * HOUSE_CELL / 2 - 0.06;
                itemColliders.push({ minX: at.x - hw, maxX: at.x + hw, minZ: at.z - hd, maxZ: at.z + hd, wardrobe: def.wardrobe });
            }
        });
    };

    // Marcas: fantasma do móvel sendo colocado e o contorno do selecionado.
    const markMat = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.35, depthWrite: false });
    const markEdgeMat = new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.9, depthWrite: false });
    const gridMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false });
    let gridLines = null, ghost = null, ghostKey = '';
    const buildGridLines = () => {
        if (gridLines) { marks.remove(gridLines); gridLines.geometry.dispose(); }
        const { nx, nz, m } = grid();
        const pts = [];
        for (let i = 0; i <= nx; i++) { const x = -m.w / 2 + i * HOUSE_CELL; pts.push(x, 0.02, -m.d / 2, x, 0.02, m.d / 2); }
        for (let j = 0; j <= nz; j++) { const z = -m.d / 2 + j * HOUSE_CELL; pts.push(-m.w / 2, 0.02, z, m.w / 2, 0.02, z); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        gridLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22 }));
        gridLines.visible = false;
        marks.add(gridLines);
    };
    void gridMat;
    const footMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), markMat);
    const footEdge = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.71, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), markEdgeMat);
    footMesh.visible = footEdge.visible = false;
    marks.add(footMesh, footEdge);
    const showFoot = (x, z, fp, ok) => {
        const at = cellToLocal(x, z, fp);
        const w = fp.w * HOUSE_CELL, d = fp.d * HOUSE_CELL;
        footMesh.position.set(at.x, 0.025, at.z); footMesh.scale.set(w, 1, d);
        footEdge.position.set(at.x, 0.026, at.z); footEdge.scale.set(w, 1, d);
        const color = ok ? '#22c55e' : '#ef4444';
        markMat.color.set(color); markEdgeMat.color.set(color);
        footMesh.visible = footEdge.visible = true;
    };
    const refreshMarks = () => {
        footMesh.visible = footEdge.visible = false;
        if (gridLines) gridLines.visible = decor.on;
        if (ghost && (decor.mode !== 'place' || ghostKey !== `${decor.ghost?.id}|${decor.ghost?.r}`)) { marks.remove(ghost); ghost = null; ghostKey = ''; }
        if (!decor.on) return;
        if (decor.mode === 'place') {
            const gh = decor.ghost, fp = footprint(gh.id, gh.r);
            const ok = canPlace(gh.id, gh.x, gh.z, gh.r, decor.from);
            showFoot(gh.x, gh.z, fp, ok);
            const def = RECANTO_FURNITURE[gh.id];
            const at = cellToLocal(gh.x, gh.z, fp);
            if (!ghost) {
                ghost = placeModel(def.model, def.scale, at.x, at.z, -gh.r * Math.PI / 2, def.floor ? 0.015 : 0.04);
                ghostKey = `${gh.id}|${gh.r}`;
                if (ghost) marks.add(ghost);
            } else ghost.position.set(at.x, 0, at.z);
        } else if (decor.sel >= 0 && house().it[decor.sel]) {
            const it = house().it[decor.sel];
            showFoot(it.x, it.z, footprint(it.i, it.r), true);
            markMat.color.set('#facc15'); markEdgeMat.color.set('#facc15');
        }
    };

    const rebuildInterior = () => {
        if (!assets) return;
        buildShell();
        buildFurniture();
        buildGridLines();
        refreshMarks();
        onBuilt?.();
    };

    // ---------- Entrar e sair ----------
    let inside = false;
    const hidden = [];
    const keepVisible = new Set([interior]);
    const enter = async player => {
        if (inside) return true;
        try { await preload(); } catch (e) { console.warn('Recanto: móveis indisponíveis', e); toast('Não foi possível abrir a casa. Tente de novo.'); return false; }
        rebuildInterior();
        inside = true;
        interior.visible = true;
        keepVisible.add(player.char?.group);
        scene.children.forEach(o => {
            if (keepVisible.has(o) || o.isLight || o === player.char?.group || !o.visible || o.userData.keepInside) return;
            o.visible = false; hidden.push(o);
        });
        const m = model();
        player.x = HOUSE_ORIGIN.x + m.doorX; player.z = HOUSE_ORIGIN.z + m.d / 2 - 0.9;
        player.dir.set(0, 0, -1);
        setWallHeights(true);
        sfx('open');
        renderHud();
        return true;
    };
    const exit = player => {
        if (!inside) return;
        setDecor(false);
        inside = false;
        interior.visible = false;
        hidden.splice(0).forEach(o => { o.visible = true; });
        player.x = EXT.x; player.z = EXT.front + 0.9;
        player.dir.set(0, 0, 1);
        sfx('open');
        renderHud();
    };

    // Movimento dentro: paredes e móveis seguram; passar pela porta sai de casa.
    const collide = (player, onExit) => {
        const m = model();
        let lx = player.x - HOUSE_ORIGIN.x, lz = player.z - HOUSE_ORIGIN.z;
        // Perto da porta, o personagem escorrega para o meio dela (não precisa mirar).
        if (lz > m.d / 2 - 0.75 && Math.abs(lx - m.doorX) < HOUSE_DOOR_WIDTH / 2 + 0.35) lx += (m.doorX - lx) * 0.3;
        const inDoor = Math.abs(lx - m.doorX) < HOUSE_DOOR_WIDTH / 2 - PLAYER_R + 0.05;
        if (inDoor && lz > m.d / 2 + 0.05) { onExit(); return; }
        lx = Math.max(-m.w / 2 + WALL_T / 2 + PLAYER_R, Math.min(m.w / 2 - WALL_T / 2 - PLAYER_R, lx));
        lz = Math.max(-m.d / 2 + WALL_T / 2 + PLAYER_R, Math.min(inDoor ? m.d / 2 + 0.3 : m.d / 2 - WALL_T / 2 - PLAYER_R, lz));
        shellColliders.concat(itemColliders).forEach(c => {
            const minX = c.minX - PLAYER_R, maxX = c.maxX + PLAYER_R, minZ = c.minZ - PLAYER_R, maxZ = c.maxZ + PLAYER_R;
            if (lx > minX && lx < maxX && lz > minZ && lz < maxZ) {
                const pushes = [[lx - minX, 'x', minX], [maxX - lx, 'x', maxX], [lz - minZ, 'z', minZ], [maxZ - lz, 'z', maxZ]].sort((a, b) => a[0] - b[0]);
                if (pushes[0][1] === 'x') lx = pushes[0][2]; else lz = pushes[0][2];
            }
        });
        player.x = lx + HOUSE_ORIGIN.x; player.z = lz + HOUSE_ORIGIN.z;
    };
    const nearWardrobe = player => {
        const lx = player.x - HOUSE_ORIGIN.x, lz = player.z - HOUSE_ORIGIN.z;
        return itemColliders.some(c => c.wardrobe && lx > c.minX - 0.9 && lx < c.maxX + 0.9 && lz > c.minZ - 0.9 && lz < c.maxZ + 0.9);
    };
    const nearDoor = player => {
        const m = model();
        return Math.abs(player.x - HOUSE_ORIGIN.x - m.doorX) < 0.9 && player.z - HOUSE_ORIGIN.z > m.d / 2 - 1.2;
    };

    // ---------- Decorar ----------
    const decor = { on: false, mode: 'idle', sel: -1, ghost: null, from: -1 };
    let panel = { open: false, tab: 'shop', cat: 'quarto' };
    const setDecor = on => {
        decor.on = on; decor.mode = 'idle'; decor.sel = -1; decor.ghost = null; decor.from = -1;
        if (!on) panel.open = false;
        buildFurniture(); refreshMarks(); renderHud(); renderPanel();
    };
    const playerCell = (player, fp) => {
        const m = model();
        const lx = player.x - HOUSE_ORIGIN.x - player.dir.x * -0.9, lz = player.z - HOUSE_ORIGIN.z - player.dir.z * -0.9;
        return { x: Math.round((lx + m.w / 2) / HOUSE_CELL - fp.w / 2), z: Math.round((lz + m.d / 2) / HOUSE_CELL - fp.d / 2) };
    };
    const clampGhost = () => {
        const { nx, nz } = grid(), fp = footprint(decor.ghost.id, decor.ghost.r);
        decor.ghost.x = Math.max(0, Math.min(nx - fp.w, decor.ghost.x));
        decor.ghost.z = Math.max(0, Math.min(nz - fp.d, decor.ghost.z));
    };
    const startPlace = (id, player) => {
        if (!(house().st[id] > 0)) return;
        if (house().it.length >= HOUSE_MAX_ITEMS) { toast(`A casa já tem ${HOUSE_MAX_ITEMS} móveis`); return; }
        const fp = footprint(id, 0);
        decor.on = true; decor.mode = 'place'; decor.from = -1; decor.sel = -1;
        decor.ghost = { id, r: 0, ...playerCell(player, fp) };
        clampGhost();
        panel.open = false;
        refreshMarks(); renderHud(); renderPanel();
    };
    const tap = (point) => {
        if (!inside || !decor.on || !point) return;
        const m = model();
        const lx = point.x - HOUSE_ORIGIN.x, lz = point.z - HOUSE_ORIGIN.z;
        const cx = Math.floor((lx + m.w / 2) / HOUSE_CELL), cz = Math.floor((lz + m.d / 2) / HOUSE_CELL);
        if (decor.mode === 'place') {
            const fp = footprint(decor.ghost.id, decor.ghost.r);
            decor.ghost.x = cx - Math.floor((fp.w - 1) / 2); decor.ghost.z = cz - Math.floor((fp.d - 1) / 2);
            clampGhost(); refreshMarks(); renderHud();
            return;
        }
        // Escolher um móvel: o de cima (não tapete) primeiro.
        const hits = house().it.map((it, k) => ({ it, k })).filter(({ it }) => { const fp = footprint(it.i, it.r); return cx >= it.x && cx < it.x + fp.w && cz >= it.z && cz < it.z + fp.d; });
        hits.sort((a, b) => Number(RECANTO_FURNITURE[a.it.i].floor) - Number(RECANTO_FURNITURE[b.it.i].floor));
        decor.sel = hits.length ? hits[0].k : -1;
        if (hits.length) sfx('select');
        refreshMarks(); renderHud();
    };
    const rotate = () => {
        if (decor.mode === 'place') { decor.ghost.r = (decor.ghost.r + 1) % 4; clampGhost(); refreshMarks(); renderHud(); return; }
        const it = house().it[decor.sel];
        if (!it) return;
        const r = (it.r + 1) % 4;
        if (!canPlace(it.i, it.x, it.z, r, decor.sel)) { sfx('error'); toast('Não cabe girado aqui'); return; }
        it.r = r; persist(); buildFurniture(); refreshMarks(); sfx('select');
    };
    const confirm = () => {
        if (decor.mode !== 'place') return;
        const g = decor.ghost;
        if (!canPlace(g.id, g.x, g.z, g.r, decor.from)) { sfx('error'); toast('Não cabe aqui'); return; }
        const h = house();
        if (decor.from >= 0) Object.assign(h.it[decor.from], { x: g.x, z: g.z, r: g.r });
        else {
            h.st[g.id] = (h.st[g.id] || 0) - 1;
            if (h.st[g.id] <= 0) delete h.st[g.id];
            h.it.push({ i: g.id, x: g.x, z: g.z, r: g.r });
        }
        if (RECANTO_FURNITURE[g.id].wardrobe && decor.from < 0) toast('Guarda-roupa no lugar! Chegue perto dele para trocar de roupa.');
        decor.mode = 'idle'; decor.ghost = null; decor.from = -1; decor.sel = -1;
        persist(); buildFurniture(); refreshMarks(); renderHud(); sfx('plant');
    };
    const cancel = () => {
        if (decor.mode === 'place') { decor.mode = 'idle'; decor.ghost = null; decor.from = -1; buildFurniture(); }
        else decor.sel = -1;
        refreshMarks(); renderHud();
    };
    const moveSel = () => {
        const it = house().it[decor.sel];
        if (!it) return;
        decor.mode = 'place'; decor.from = decor.sel; decor.sel = -1;
        decor.ghost = { id: it.i, x: it.x, z: it.z, r: it.r };
        buildFurniture(); refreshMarks(); renderHud();
    };
    const storeSel = () => {
        const h = house(), it = h.it[decor.sel];
        if (!it) return;
        h.it.splice(decor.sel, 1);
        h.st[it.i] = Math.min(99, (h.st[it.i] || 0) + 1);
        decor.sel = -1;
        persist(); buildFurniture(); refreshMarks(); renderHud(); sfx('select');
        toast(`${RECANTO_FURNITURE[it.i].emoji} Guardado`);
    };

    // ---------- Comprar ----------
    const buyFurniture = (id, player) => {
        const def = RECANTO_FURNITURE[id], s = save();
        if (!def) return;
        if (def.wardrobe && (houseHasWardrobe(house()) || house().st[id] > 0)) { toast('Você já tem um guarda-roupa'); return; }
        if (s.coins < def.price) { sfx('error'); toast(`Faltam 🪙 ${price(def.price - s.coins)}`); return; }
        s.coins -= def.price;
        house().st[id] = Math.min(99, (house().st[id] || 0) + 1);
        persist(); onCoins(); sfx('buy');
        startPlace(id, player);
    };
    // Trocar de casa: os móveis que não couberem na nova voltam para "Guardados".
    const relayout = () => {
        const h = house();
        const kept = [];
        h.it.forEach(it => {
            const tmp = h.it; h.it = kept;
            const ok = canPlace(it.i, it.x, it.z, it.r);
            h.it = tmp;
            if (ok) kept.push(it); else h.st[it.i] = Math.min(99, (h.st[it.i] || 0) + 1);
        });
        const moved = h.it.length - kept.length;
        h.it = kept;
        return moved;
    };
    const switchHouse = (id, player) => {
        const h = house(), s = save(), def = RECANTO_HOUSES[id];
        if (!def || h.m === id) return;
        if (!h.hs.includes(id)) {
            if (s.coins < def.price) { sfx('error'); toast(`Faltam 🪙 ${price(def.price - s.coins)}`); return; }
            s.coins -= def.price; h.hs.push(id); onCoins(); sfx('buy');
        }
        h.m = id;
        decor.sel = -1; decor.mode = 'idle'; decor.ghost = null; decor.from = -1;
        const moved = assets ? relayout() : 0;
        persist();
        buildExterior();
        if (inside) {
            rebuildInterior();
            player.x = HOUSE_ORIGIN.x + def.doorX; player.z = HOUSE_ORIGIN.z + def.d / 2 - 0.9;
        }
        renderPanel(); renderHud();
        toast(`${def.emoji} Casa nova: ${def.name}!${moved ? ` ${moved} móve${moved === 1 ? 'l foi' : 'is foram'} para Guardados.` : ''}`);
    };

    // ---------- Tela: barra de decorar e catálogo ----------
    root.insertAdjacentHTML('beforeend', `
        <button class="recanto-btn recanto-decor-btn is-hidden" data-click="recantoHouseDecor()" data-recanto="decorBtn" aria-label="Decorar"><i class="ph-bold ph-paint-roller"></i><span>Decorar</span></button>
        <div class="recanto-decor-bar is-hidden" data-recanto="decorBar"></div>
        <div class="recanto-modal is-side is-hidden" data-recanto="housePanel"></div>`);
    const $ = name => root.querySelector(`[data-recanto="${name}"]`);
    const renderHud = () => {
        root.classList.toggle('is-inside', inside);
        root.classList.toggle('is-decorating', inside && decor.on);
        $('decorBtn').classList.toggle('is-hidden', !inside || decor.on);
        const bar = $('decorBar');
        if (!inside || !decor.on || panel.open) { bar.classList.add('is-hidden'); return; }
        let html;
        if (decor.mode === 'place') {
            const def = RECANTO_FURNITURE[decor.ghost.id];
            const ok = canPlace(decor.ghost.id, decor.ghost.x, decor.ghost.z, decor.ghost.r, decor.from);
            html = `<span class="recanto-decor-info"><b>${def.emoji} ${esc(def.name)}</b><small>${ok ? 'Toque no piso para escolher o lugar' : 'Não cabe aqui: toque em outro lugar'}</small></span>
                <button class="recanto-pill" data-click="recantoHouseRotate()"><i class="ph-bold ph-arrow-clockwise"></i> Girar</button>
                <button class="recanto-pill is-active" ${ok ? '' : 'disabled'} data-click="recantoHouseConfirm()"><i class="ph-bold ph-check"></i> Colocar</button>
                <button class="recanto-pill" data-click="recantoHouseCancel()"><i class="ph-bold ph-x"></i></button>`;
        } else if (decor.sel >= 0 && house().it[decor.sel]) {
            const def = RECANTO_FURNITURE[house().it[decor.sel].i];
            html = `<span class="recanto-decor-info"><b>${def.emoji} ${esc(def.name)}</b><small>O que fazer com ele?</small></span>
                <button class="recanto-pill" data-click="recantoHouseMove()"><i class="ph-bold ph-arrows-out-cardinal"></i> Mover</button>
                <button class="recanto-pill" data-click="recantoHouseRotate()"><i class="ph-bold ph-arrow-clockwise"></i> Girar</button>
                <button class="recanto-pill" data-click="recantoHouseStore()"><i class="ph-bold ph-archive-box"></i> Guardar</button>
                <button class="recanto-pill" data-click="recantoHouseCancel()"><i class="ph-bold ph-x"></i></button>`;
        } else {
            const stored = Object.values(house().st).reduce((a, b) => a + b, 0);
            html = `<span class="recanto-decor-info"><b>🎨 Decorando</b><small>Toque num móvel para mexer nele</small></span>
                <button class="recanto-pill is-active" data-click="recantoHousePanel('shop')"><i class="ph-bold ph-storefront"></i> Móveis</button>
                <button class="recanto-pill" data-click="recantoHousePanel('stored')"><i class="ph-bold ph-archive-box"></i> Guardados${stored ? ` (${stored})` : ''}</button>
                <button class="recanto-pill" data-click="recantoHousePanel('houses')"><i class="ph-bold ph-house-line"></i> Casas</button>
                <button class="recanto-pill" data-click="recantoHouseDecorDone()"><i class="ph-bold ph-check"></i> Pronto</button>`;
        }
        bar.innerHTML = html;
        bar.classList.remove('is-hidden');
    };
    const renderPanel = () => {
        const el = $('housePanel');
        if (!panel.open) { el.classList.add('is-hidden'); return; }
        const s = save(), h = house();
        const tab = (id, label) => `<button class="recanto-pill ${panel.tab === id ? 'is-active' : ''}" data-click="recantoHousePanel('${id}')">${label}</button>`;
        let content = '';
        if (panel.tab === 'shop') {
            const chips = HOUSE_FURNITURE_CATEGORIES.map(([id, label, emoji]) => `<button class="recanto-pill ${panel.cat === id ? 'is-active' : ''}" data-click="recantoHouseCat('${id}')">${emoji} ${label}</button>`).join('');
            const ownedWardrobe = houseHasWardrobe(h) || h.st.wardrobe > 0;
            const cards = RECANTO_FURNITURE_IDS.filter(id => RECANTO_FURNITURE[id].cat === panel.cat).map(id => {
                const def = RECANTO_FURNITURE[id];
                const fp = sizeOf(id);
                const lock = def.wardrobe && ownedWardrobe;
                const btn = lock ? '<span class="recanto-skin-owned"><i class="ph-bold ph-check"></i> Seu</span>'
                    : `<button class="recanto-pill is-active" ${s.coins >= def.price ? '' : 'disabled'} data-click="recantoHouseBuy('${id}')">🪙 ${price(def.price)}</button>`;
                return `<div class="recanto-skin ${def.wardrobe ? 'is-offer' : ''}"><span class="recanto-skin-emoji">${def.emoji}</span><div><b>${esc(def.name)}</b><small>${def.wardrobe ? 'Abre as skins da loja semanal' : `${fp.w}×${fp.d} quadradinhos`}</small></div>${btn}</div>`;
            }).join('');
            content = `<div class="recanto-pills recanto-house-cats">${chips}</div>${cards}`;
        } else if (panel.tab === 'stored') {
            const list = Object.entries(h.st).filter(([id, n]) => n > 0 && RECANTO_FURNITURE[id]);
            content = list.length ? list.map(([id, n]) => {
                const def = RECANTO_FURNITURE[id];
                return `<div class="recanto-skin"><span class="recanto-skin-emoji">${def.emoji}</span><div><b>${esc(def.name)}</b><small>${n} guardado${n === 1 ? '' : 's'}</small></div><button class="recanto-pill is-active" data-click="recantoHousePlace('${id}')">Colocar</button></div>`;
            }).join('') : '<p class="recanto-settings-note">Nada guardado. Compre móveis na aba Móveis ou guarde um que já está na casa.</p>';
        } else {
            content = RECANTO_HOUSE_IDS.map(id => {
                const def = RECANTO_HOUSES[id];
                const owned = h.hs.includes(id);
                const btn = h.m === id ? '<span class="recanto-skin-owned"><i class="ph-bold ph-check"></i> Atual</span>'
                    : owned ? `<button class="recanto-pill" data-click="recantoHouseSwitch('${id}')">Mudar</button>`
                        : `<button class="recanto-pill is-active" ${s.coins >= def.price ? '' : 'disabled'} data-click="recantoHouseSwitch('${id}')">🪙 ${price(def.price)}</button>`;
                return `<div class="recanto-skin ${h.m === id ? 'is-offer' : ''}"><span class="recanto-skin-emoji">${def.emoji}</span><div><b>${esc(def.name)}</b><small>${esc(def.desc)} ${def.w}×${def.d} m</small></div>${btn}</div>`;
            }).join('') + '<p class="recanto-settings-note">Casa comprada é sua para sempre: dá para voltar para uma menor. Móveis que não couberem vão para Guardados.</p>';
        }
        el.innerHTML = `
            <div class="recanto-modal-card recanto-wardrobe">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">${esc(model().name)}</p><b>Você tem 🪙 ${price(s.coins)}</b></div>
                <button class="recanto-btn is-small" data-click="recantoHousePanelClose()"><i class="ph-bold ph-x"></i></button></div>
                <div class="recanto-pills is-center">${tab('shop', '🛋️ Móveis')}${tab('stored', '📦 Guardados')}${tab('houses', '🏠 Casas')}</div>
                <div class="recanto-wardrobe-body">${content}</div>
            </div>`;
        el.classList.remove('is-hidden');
    };

    let lastYaw = NaN;
    const update = (camYaw, player) => {
        if (!inside) return;
        setWallHeights(false, camYaw, player.x - HOUSE_ORIGIN.x, player.z - HOUSE_ORIGIN.z);
        if (ghost) ghost.position.y = 0.04 + Math.sin(performance.now() / 220) * 0.03;
        lastYaw = camYaw;
    };
    void lastYaw;

    // Ponto do piso tocado (coordenadas do mundo), para o modo decorar.
    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const floorPoint = (ndc, camera) => {
        raycaster.setFromCamera(ndc, camera);
        return raycaster.ray.intersectPlane(plane, hit) ? hit.clone() : null;
    };

    buildExterior();
    return {
        get inside() { return inside; },
        get decorating() { return inside && decor.on; },
        get panelOpen() { return panel.open; },
        preload, enter, exit, collide, update, nearWardrobe, nearDoor, floorPoint, tap,
        hasWardrobe: () => houseHasWardrobe(house()),
        rebuildAll: () => { buildExterior(); if (inside) rebuildInterior(); },
        decor: on => setDecor(on),
        openPanel: tabId => { if (!inside) return; decor.on = true; panel = { ...panel, open: true, tab: tabId || panel.tab }; renderPanel(); renderHud(); refreshMarks(); },
        closePanel: () => { panel.open = false; renderPanel(); renderHud(); },
        setCat: id => { panel.cat = id; renderPanel(); },
        buy: (id, player) => buyFurniture(id, player),
        place: (id, player) => startPlace(id, player),
        switchHouse, rotate, confirm, cancel, moveSel, storeSel,
        renderPanel
    };
}
