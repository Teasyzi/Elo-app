// Recanto do Elo · personalização externa do quintal (bloco E7).
// Decoração livre por toda a área andável da fazenda, respeitando obstáculos.

import * as THREE from 'three';
import { furnitureProof } from '../../shared/recanto-live-edit.js';
import {
    GARDEN_CELL, GARDEN_MAX_ITEMS, RECANTO_GARDEN_CATEGORIES,
    RECANTO_GARDEN_DECOR, RECANTO_GARDEN_DECOR_IDS
} from '../../shared/recanto-garden.js';
import { RECANTO_PLOTS } from '../../shared/recanto-farm.js';
import { RECANTO_HOUSES } from '../../shared/recanto-house.js';
import { RECANTO_FIELD } from '../../shared/recanto.js';
import { abas, balcao, botao, esconder, foto, mostrar, nota, pagar, price } from './balcao.js';
import { FARM_CORE } from './outskirts.js';

// O save do quintal usa células de meio metro no terreno original.
const BUILD_LIMIT = FARM_CORE - 0.5;

const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emptyState = () => ({ items: [], stock: {} });

export function createFarmDecor(ctx) {
    const {
        scene, root, getSave, persist, toast, sfx, makeProp, worldGet,
        staticMeshes, getColliders, getFieldRects, canEdit, onCoins, onBuilt
    } = ctx;
    const save = () => getSave();
    const state = () => { if (!save().garden) save().garden = emptyState(); return save().garden; };
    const decor = { active: false, mode: 'idle', selected: -1, ghost: null, moving: -1 };
    const panel = { open: false, tab: 'shop', cat: 'flores' };
    const props = [];
    const colliders = [];
    let ghostObj = null;
    let marks = new THREE.Group();
    const buildGrid = new THREE.Group();
    let lastPlacementIssue = null;
    let assetsReady = false;
    let lastButtonVisible = false;

    root.insertAdjacentHTML('beforeend', `
        <button class="recanto-btn recanto-garden-btn is-hidden" data-click="recantoGardenOpen()" data-recanto="gardenBtn" aria-label="Personalizar quintal"><i class="ph-bold ph-flower-lotus"></i><span>Meu quintal</span></button>
        <div class="recanto-decor-bar recanto-garden-bar is-hidden" data-recanto="gardenBar"></div>
        <div class="recanto-modal is-hidden" data-recanto="gardenPanel"></div>`);
    const $ = name => root.querySelector(`[data-recanto="${name}"]`);

    const houseBounds = (id, plotData) => {
        const plot = RECANTO_PLOTS[id], model = RECANTO_HOUSES[plotData?.m] || RECANTO_HOUSES.casinha;
        if (!plot || !model) return null;
        const cx = (plot.x0 + plot.x1) / 2;
        const cz = plot.front === 'north' ? plot.z0 + model.d / 2 : plot.z1 - model.d / 2;
        return {
            minX: cx - model.w / 2 - 0.28, maxX: cx + model.w / 2 + 0.28,
            minZ: cz - model.d / 2 - 0.35, maxZ: cz + model.d / 2 + 0.35
        };
    };
    const itemModel = id => worldGet('nature', RECANTO_GARDEN_DECOR[id]?.model);
    const measure = id => {
        const def = RECANTO_GARDEN_DECOR[id], model = itemModel(id);
        if (!def || !model) return { w: 0.5, d: 0.5 };
        const h = model.box.max.y - model.box.min.y || 1;
        const s = def.height / h;
        return { w: Math.max(0.18, (model.box.max.x - model.box.min.x) * s), d: Math.max(0.18, (model.box.max.z - model.box.min.z) * s) };
    };
    const boxOf = (item, padding = 0.06) => {
        const size = measure(item.i), swap = (item.r || 0) % 2 === 1;
        const hw = (swap ? size.d : size.w) / 2 + padding;
        const hd = (swap ? size.w : size.d) / 2 + padding;
        const x = item.x * GARDEN_CELL, z = item.z * GARDEN_CELL;
        return { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, x, z, hw, hd };
    };
    // A seleção usa células visíveis mesmo para flores e peças pequenas; a colisão continua
    // usando a dimensão real do modelo para não tornar o posicionamento mais restritivo.
    const selectionBoxOf = item => {
        const size = measure(item.i), swap = (item.r || 0) % 2 === 1;
        const w = Math.max(GARDEN_CELL, Math.ceil((swap ? size.d : size.w) / GARDEN_CELL) * GARDEN_CELL);
        const d = Math.max(GARDEN_CELL, Math.ceil((swap ? size.w : size.d) / GARDEN_CELL) * GARDEN_CELL);
        const x = item.x * GARDEN_CELL, z = item.z * GARDEN_CELL;
        return { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, x, z, w, d };
    };
    const placeProp = (obj, id, x, z, r) => {
        const def = RECANTO_GARDEN_DECOR[id], model = itemModel(id);
        if (!obj || !def || !model) return;
        const bounds = model.box, scale = def.height / (bounds.max.y - bounds.min.y || 1);
        const cx = (bounds.min.x + bounds.max.x) / 2 * scale;
        const cz = (bounds.min.z + bounds.max.z) / 2 * scale;
        const a = r * Math.PI / 2;
        const ox = Math.cos(a) * cx + Math.sin(a) * cz;
        const oz = -Math.sin(a) * cx + Math.cos(a) * cz;
        obj.position.x = x - ox;
        obj.position.z = z - oz;
        obj.rotation.y = a;
    };
    const propAt = (id, x, z, r) => {
        const def = RECANTO_GARDEN_DECOR[id], model = itemModel(id);
        if (!def || !model) return null;
        const obj = makeProp(model, { height: def.height });
        placeProp(obj, id, x, z, r);
        return obj;
    };
    const disposeGroup = group => {
        group.traverse(o => {
            o.geometry?.dispose();
            if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
        });
        group.clear();
    };
    const disposeGhost = () => {
        if (!ghostObj) return;
        scene.remove(ghostObj);
        ghostObj.traverse(o => {
            if (o.isMesh && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
        });
        ghostObj.clear();
        ghostObj = null;
    };
    const disposeMarks = () => {
        disposeGroup(marks);
    };
    const refreshColliders = () => {
        colliders.length = 0;
        state().items.forEach(item => {
            const def = RECANTO_GARDEN_DECOR[item.i];
            if (!def?.solid) return;
            const b = boxOf(item, 0.12);
            colliders.push({ type: 'box', minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ });
        });
    };
    const clearProps = () => {
        props.forEach(obj => { scene.remove(obj); const i = staticMeshes.indexOf(obj); if (i >= 0) staticMeshes.splice(i, 1); });
        props.length = 0;
        disposeGhost();
    };
    const showGhost = () => {
        if (!decor.ghost || !assetsReady) {
            disposeGhost();
            return;
        }
        const g = decor.ghost;
        if (ghostObj?.userData.gardenItem !== g.i) {
            disposeGhost();
            ghostObj = propAt(g.i, g.x * GARDEN_CELL, g.z * GARDEN_CELL, g.r);
            if (!ghostObj) return;
            ghostObj.userData.gardenItem = g.i;
            ghostObj.traverse(o => {
                if (!o.isMesh) return;
                const array = Array.isArray(o.material);
                const materials = (array ? o.material : [o.material]).map(m => {
                    const clone = m.clone();
                    clone.transparent = true;
                    clone.opacity = 0.82;
                    clone.depthWrite = false;
                    clone.depthTest = false;
                    clone.color?.set('#a7f3d0');
                    if (clone.emissive) { clone.emissive.set('#34d399'); clone.emissiveIntensity = 0.45; }
                    clone.needsUpdate = true;
                    return clone;
                });
                o.material = array ? materials : materials[0];
                o.renderOrder = 50;
                o.userData.gardenGhostMaterials = materials;
            });
            scene.add(ghostObj);
        } else placeProp(ghostObj, g.i, g.x * GARDEN_CELL, g.z * GARDEN_CELL, g.r);
    };
    const tintGhost = valid => {
        const tint = valid ? '#a7f3d0' : '#fca5a5';
        const glow = valid ? '#34d399' : '#ef4444';
        ghostObj?.traverse(o => (o.userData.gardenGhostMaterials || []).forEach(m => {
            m.color?.set(tint);
            if (m.emissive) m.emissive.set(glow);
        }));
    };
    const refreshMarks = () => {
        disposeMarks();
        const addMark = (item, color) => {
            const b = selectionBoxOf(item), w = b.w, d = b.d;
            const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.58, depthWrite: false, depthTest: false }));
            plane.position.set(b.x, 0.055, b.z);
            plane.renderOrder = 60;
            const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.025, d)), new THREE.LineBasicMaterial({ color, depthTest: false }));
            edge.position.set(b.x, 0.08, b.z);
            edge.renderOrder = 61;
            const corners = new THREE.Group();
            const cornerGeo = new THREE.RingGeometry(0.045, 0.105, 4).rotateX(-Math.PI / 2).rotateY(Math.PI / 4);
            const cornerMat = new THREE.MeshBasicMaterial({ color, depthTest: false, side: THREE.DoubleSide });
            [[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]].forEach(([x, z]) => {
                const handle = new THREE.Mesh(cornerGeo, cornerMat);
                handle.position.set(x, 0.085, z);
                handle.renderOrder = 62;
                corners.add(handle);
            });
            marks.add(plane, edge, corners);
        };
        if (decor.mode === 'place' && decor.ghost) {
            const valid = canPlace(decor.ghost, decor.moving);
            addMark(decor.ghost, valid ? '#22c55e' : '#ef4444');
            tintGhost(valid);
        } else if (decor.selected >= 0 && state().items[decor.selected]) addMark(state().items[decor.selected], '#facc15');
    };
    const updatePlacementMark = () => {
        if (decor.mode !== 'place' || !decor.ghost) { refreshMarks(); return; }
        const item = decor.ghost, b = selectionBoxOf(item), w = b.w, d = b.d;
        const valid = !placementIssue(item, decor.moving);
        const color = valid ? '#22c55e' : '#ef4444';
        const [plane, edge, corners] = marks.children;
        const old = plane?.geometry?.parameters;
        if (!plane || !edge || !corners || Math.abs((old?.width || 0) - w) > 0.001 || Math.abs((old?.height || 0) - d) > 0.001) {
            refreshMarks();
            return;
        }
        plane.position.set(b.x, 0.055, b.z);
        plane.material.color.set(color);
        edge.position.set(b.x, 0.08, b.z);
        edge.material.color.set(color);
        const points = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]];
        corners.children.forEach((handle, i) => {
            handle.position.set(points[i][0], 0.085, points[i][1]);
            handle.material.color.set(color);
        });
        tintGhost(valid);
    };
    const refreshBuildGrid = visible => {
        disposeGroup(buildGrid);
        if (!visible) return;
        const vertices = [];
        const addLine = (x0, z0, x1, z1) => vertices.push(x0, 0.04, z0, x1, 0.04, z1);
        // Células de 0,5 m centradas nos pontos de encaixe usados pelo save.
        for (let x = -BUILD_LIMIT + GARDEN_CELL / 2; x < BUILD_LIMIT; x += GARDEN_CELL) addLine(x, -BUILD_LIMIT, x, BUILD_LIMIT);
        for (let z = -BUILD_LIMIT + GARDEN_CELL / 2; z < BUILD_LIMIT; z += GARDEN_CELL) addLine(-BUILD_LIMIT, z, BUILD_LIMIT, z);
        addLine(-BUILD_LIMIT, -BUILD_LIMIT, BUILD_LIMIT, -BUILD_LIMIT);
        addLine(BUILD_LIMIT, -BUILD_LIMIT, BUILD_LIMIT, BUILD_LIMIT);
        addLine(BUILD_LIMIT, BUILD_LIMIT, -BUILD_LIMIT, BUILD_LIMIT);
        addLine(-BUILD_LIMIT, BUILD_LIMIT, -BUILD_LIMIT, -BUILD_LIMIT);
        if (vertices.length) {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
            const grid = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#f0fdf4', transparent: true, opacity: 0.44, depthWrite: false, depthTest: false }));
            grid.renderOrder = 70;
            buildGrid.add(grid);
        }
    };
    const rebuild = () => {
        clearProps();
        if (assetsReady) state().items.forEach((item, i) => {
            const obj = propAt(item.i, item.x * GARDEN_CELL, item.z * GARDEN_CELL, item.r);
            if (!obj) return;
            obj.visible = !(decor.mode === 'place' && decor.moving === i);
            scene.add(obj); props.push(obj); staticMeshes.push(obj);
        });
        showGhost();
        refreshColliders();
        refreshMarks();
        onBuilt?.();
    };
    const intersects = (a, b, gap = 0) => a.minX < b.maxX + gap && a.maxX > b.minX - gap && a.minZ < b.maxZ + gap && a.maxZ > b.minZ - gap;
    const placementIssue = (item, ignore = -1) => {
        if (!item || !RECANTO_GARDEN_DECOR[item.i]) return 'Esse objeto não está disponível.';
        if (!assetsReady || !itemModel(item.i)) return 'Carregando o modelo. Tente de novo em instantes.';
        const b = boxOf(item, 0.12);
        if (b.minX < -BUILD_LIMIT || b.maxX > BUILD_LIMIT || b.minZ < -BUILD_LIMIT || b.maxZ > BUILD_LIMIT) return 'Decore dentro do quintal, antes das trilhas.';
        const fieldBlocked = (getFieldRects?.() || []).some(r => {
            const field = { minX: RECANTO_FIELD.x0 + r.i0 - 0.58, maxX: RECANTO_FIELD.x0 + r.i1 + 0.58, minZ: RECANTO_FIELD.z0 + r.j0 - 0.58, maxZ: RECANTO_FIELD.z0 + r.j1 + 0.58 };
            return intersects(b, field);
        });
        if (fieldBlocked) return 'Não coloque sobre a plantação.';
        for (const [id, p] of Object.entries(save().plots || {})) {
            if (p?.k !== 'house') continue;
            const house = houseBounds(id, p);
            if (house && intersects(b, house)) return 'A casa ocupa esse espaço.';
        }
        const collides = (getColliders?.() || []).some(c => {
            if (c.type === 'circle') {
                const x = Math.max(b.minX, Math.min(c.x, b.maxX));
                const z = Math.max(b.minZ, Math.min(c.z, b.maxZ));
                return Math.hypot(c.x - x, c.z - z) < c.r + 0.12;
            }
            return intersects(b, c, 0.08);
        });
        if (collides) return 'Há um obstáculo nesse espaço.';
        if ((ctx.keepClear || []).some(area => intersects(b, area))) return 'Deixe livre a frente da árvore.';
        const others = state().items;
        const def = RECANTO_GARDEN_DECOR[item.i];
        const overlaps = others.some((other, i) => {
            if (i === ignore) return false;
            const otherDef = RECANTO_GARDEN_DECOR[other.i];
            if (def.cat === 'caminhos' && otherDef?.cat === 'caminhos') return false;
            return intersects(b, boxOf(other, 0.06));
        });
        if (overlaps) return 'Outro objeto ocupa esse espaço.';
        const player = ctx.getPlayer?.();
        if (player && Math.hypot(Math.max(0, Math.abs(b.x - player.x) - b.hw), Math.max(0, Math.abs(b.z - player.z) - b.hd)) < 0.45) return 'Afaste o personagem um pouco.';
        return '';
    };
    const canPlace = (item, ignore = -1) => !placementIssue(item, ignore);
    const nearestPlaceable = (item, radius = 3, ignore = -1) => {
        if (!item) return null;
        if (canPlace(item, ignore)) return item;
        let best = null, bestDistance = Infinity;
        for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
            if (!dx && !dz) continue;
            const candidate = { ...item, x: Math.max(-46, Math.min(46, item.x + dx)), z: Math.max(-46, Math.min(46, item.z + dz)) };
            const distance = dx * dx + dz * dz;
            if (distance >= bestDistance || !canPlace(candidate, ignore)) continue;
            best = candidate; bestDistance = distance;
        }
        return best;
    };
    const storedCount = () => Object.values(state().stock).reduce((sum, n) => sum + n, 0);
    const finish = () => {
        decor.active = false; decor.mode = 'idle'; decor.selected = -1; decor.ghost = null; decor.moving = -1;
        panel.open = false;
        root.classList.remove('is-garden-decorating');
        refreshBuildGrid(false); renderPanel(); renderHud(); rebuild(); update();
    };
    const renderHud = () => {
        const bar = $('gardenBar');
        root.classList.toggle('is-garden-placing', decor.active && decor.mode === 'place');
        if (!decor.active || panel.open) { bar.classList.add('is-hidden'); return; }
        let html;
        if (decor.mode === 'place' && decor.ghost) {
            const def = RECANTO_GARDEN_DECOR[decor.ghost.i], issue = placementIssue(decor.ghost, decor.moving), ok = !issue;
            lastPlacementIssue = issue;
            html = `<span class="recanto-decor-info"><b>${def.emoji} ${esc(def.name)}</b><small>${esc(issue || 'Arraste e solte para colocar · R gira')}</small></span>
                <button class="recanto-pill" data-click="recantoGardenRotate()"><i class="ph-bold ph-arrow-clockwise"></i> Girar</button>
                <button class="recanto-pill is-active" ${ok ? '' : 'disabled'} data-click="recantoGardenConfirm()"><i class="ph-bold ph-check"></i> Colocar</button>
                <button class="recanto-pill" data-click="recantoGardenCancel()"><i class="ph-bold ph-x"></i></button>`;
        } else if (decor.selected >= 0 && state().items[decor.selected]) {
            const def = RECANTO_GARDEN_DECOR[state().items[decor.selected].i];
            html = `<span class="recanto-decor-info"><b>${def.emoji} ${esc(def.name)}</b><small>Selecionado · arraste para mover · R gira</small></span>
                <button class="recanto-pill" data-click="recantoGardenMove()"><i class="ph-bold ph-arrows-out-cardinal"></i> Mover</button>
                <button class="recanto-pill" data-click="recantoGardenRotate()"><i class="ph-bold ph-arrow-clockwise"></i> Girar</button>
                <button class="recanto-pill" data-click="recantoGardenStore()"><i class="ph-bold ph-archive-box"></i> Guardar</button>
                <button class="recanto-pill" data-click="recantoGardenCancel()"><i class="ph-bold ph-x"></i></button>`;
        } else {
            html = `<span class="recanto-decor-info"><b>🌱 Construir na fazenda</b><small>Arraste objetos para mover · toque para selecionar</small></span>
                <button class="recanto-pill is-active" data-click="recantoGardenPanel('shop')"><i class="ph-bold ph-storefront"></i> Catálogo</button>
                <button class="recanto-pill" data-click="recantoGardenPanel('stock')"><i class="ph-bold ph-archive-box"></i> Guardados${storedCount() ? ` (${storedCount()})` : ''}</button>
                <button class="recanto-pill" data-click="recantoGardenDone()"><i class="ph-bold ph-check"></i> Pronto</button>`;
        }
        bar.innerHTML = html; bar.classList.remove('is-hidden');
    };
    const renderPanel = () => {
        const el = $('gardenPanel');
        if (!panel.open || !decor.active) { esconder(el); return; }
        const pots = (ids, under) => `<div class="vasos">${ids.map(id => `<article class="vaso"><span class="e">${foto('quintal', id)}</span><div class="barro"><b>${esc(RECANTO_GARDEN_DECOR[id].name)}</b>${under(id)}</div></article>`).join('')}</div>`;
        const kept = n => (n ? `${n} guardado${n === 1 ? '' : 's'}` : 'nenhum guardado');
        let body;
        if (panel.tab === 'shop') {
            body = `<div class="comodos">${RECANTO_GARDEN_CATEGORIES.map(([id, label, emoji]) => `<button class="${panel.cat === id ? 'is-active' : ''}" aria-pressed="${panel.cat === id}" data-click="recantoGardenCat('${id}')">${emoji} ${label}</button>`).join('')}</div>
                ${pots(RECANTO_GARDEN_DECOR_IDS.filter(id => RECANTO_GARDEN_DECOR[id].cat === panel.cat), id => {
                    const ready = !!itemModel(id), cost = RECANTO_GARDEN_DECOR[id].price;
                    return `<small>${ready ? kept(stockFor(id)) : 'Carregando modelo…'}</small>${pagar(cost, `recantoGardenBuy('${id}')`, { off: save().coins < cost || !ready })}`;
                })}`;
        } else {
            const stock = Object.entries(state().stock).filter(([id, count]) => count > 0 && RECANTO_GARDEN_DECOR[id]).map(([id]) => id);
            body = stock.length ? pots(stock, id => `<small>${kept(stockFor(id))}</small>${botao('Colocar', `recantoGardenPlace('${id}')`)}`)
                : nota('Nada guardado. Escolha itens na aba Comprar. Ao guardar um objeto já colocado, ele volta para cá.');
        }
        mostrar(el, balcao({
            place: 'quintal', title: 'Meu quintal', sub: 'Escolha e depois toque no chão para colocar', coins: save().coins, close: 'recantoGardenPanelClose()', tela: `${panel.tab}-${panel.cat}`,
            nav: abas([['shop', 'Comprar', 'ph-plant'], ['stock', 'Guardados', 'ph-package']], panel.tab, 'recantoGardenPanel'), body,
            foot: `Cabem ${GARDEN_MAX_ITEMS} objetos no quintal. Você já colocou ${state().items.length}.`
        }));
    };
    const stockFor = id => Number(state().stock[id] || 0);
    const setPanel = tab => { panel.tab = tab === 'stock' ? 'stock' : 'shop'; panel.open = true; renderPanel(); renderHud(); };
    const startPlace = (id, player) => {
        if (!decor.active || !player || !RECANTO_GARDEN_DECOR[id] || stockFor(id) <= 0) return;
        if (state().items.length >= GARDEN_MAX_ITEMS) { toast(`O quintal já tem ${GARDEN_MAX_ITEMS} objetos`); return; }
        decor.mode = 'place'; decor.selected = -1; decor.moving = -1;
        decor.ghost = { i: id, r: 0, x: Math.round((player.x + player.dir.x * 1.2) / GARDEN_CELL), z: Math.round((player.z + player.dir.z * 1.2) / GARDEN_CELL) };
        decor.ghost = nearestPlaceable(decor.ghost, 8) || decor.ghost;
        panel.open = false; lastPlacementIssue = null; showGhost(); refreshMarks(); renderHud(); renderPanel();
    };
    const floorRay = new THREE.Raycaster();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const floorHit = new THREE.Vector3();
    const floorPoint = (ndc, camera) => { floorRay.setFromCamera(ndc, camera); return floorRay.ray.intersectPlane(floorPlane, floorHit) ? floorHit.clone() : null; };
    const moveTo = point => {
        if (!point || decor.mode !== 'place' || !decor.ghost) return false;
        const x = Math.max(-46, Math.min(46, Math.round(point.x / GARDEN_CELL)));
        const z = Math.max(-46, Math.min(46, Math.round(point.z / GARDEN_CELL)));
        if (decor.ghost.x === x && decor.ghost.z === z) return canPlace(decor.ghost, decor.moving);
        decor.ghost = { ...decor.ghost, x, z };
        showGhost();
        updatePlacementMark();
        const issue = placementIssue(decor.ghost, decor.moving);
        tintGhost(!issue);
        if (issue !== lastPlacementIssue) renderHud();
        lastPlacementIssue = issue;
        return !issue;
    };
    const tap = point => {
        if (!decor.active) return;
        if (!point) { if (decor.mode === 'place') toast('Toque numa parte visível do chão para escolher o lugar.'); return; }
        if (decor.mode === 'place' && decor.ghost) {
            moveTo(point); return;
        }
        const hits = state().items.map((item, i) => ({ item, i, b: selectionBoxOf(item) })).filter(({ b }) => point.x >= b.minX && point.x <= b.maxX && point.z >= b.minZ && point.z <= b.maxZ);
        hits.sort((a, b) => (a.b.maxX - a.b.minX) * (a.b.maxZ - a.b.minZ) - (b.b.maxX - b.b.minX) * (b.b.maxZ - b.b.minZ));
        decor.selected = hits[0]?.i ?? -1;
        if (decor.selected >= 0) sfx('select');
        refreshMarks(); renderHud();
    };
    const rotate = () => {
        if (decor.mode === 'place' && decor.ghost) {
            decor.ghost.r = (decor.ghost.r + 1) % 4; showGhost(); refreshMarks(); renderHud(); return;
        }
        const item = state().items[decor.selected];
        if (!item) return;
        const next = { ...item, r: (item.r + 1) % 4 };
        const issue = placementIssue(next, decor.selected);
        if (issue) { sfx('error'); toast(issue); return; }
        if (ctx.sharedEdit) {
            ctx.sharedEdit({ kind: 'decorate', action: 'place', index: decor.selected, before: furnitureProof(item), furniture: next });
            return;
        }
        Object.assign(item, next); persist(); rebuild(); sfx('select');
    };
    const confirm = () => {
        if (decor.mode !== 'place' || !decor.ghost) return;
        const g = decor.ghost;
        const issue = placementIssue(g, decor.moving);
        if (issue) { sfx('error'); toast(issue); return; }
        if (ctx.sharedEdit) {
            const old = state().items[decor.moving];
            if (ctx.sharedEdit({ kind: 'decorate', action: 'place', index: decor.moving, before: furnitureProof(old), furniture: g })) cancel();
            return;
        }
        let placedIndex = decor.moving;
        if (decor.moving >= 0) Object.assign(state().items[decor.moving], { x: g.x, z: g.z, r: g.r });
        else {
            if (state().items.length >= GARDEN_MAX_ITEMS || stockFor(g.i) <= 0) return;
            state().stock[g.i] -= 1; if (state().stock[g.i] <= 0) delete state().stock[g.i];
            placedIndex = state().items.length;
            state().items.push({ i: g.i, x: g.x, z: g.z, r: g.r });
        }
        decor.mode = 'idle'; decor.ghost = null; decor.moving = -1; decor.selected = placedIndex;
        persist(); rebuild(); renderHud(); renderPanel(); sfx('plant');
    };
    const cancel = () => {
        if (decor.mode === 'place') { decor.mode = 'idle'; decor.ghost = null; decor.moving = -1; }
        else decor.selected = -1;
        rebuild(); renderHud();
    };
    const beginMove = index => {
        const item = state().items[index];
        if (!item) return false;
        decor.mode = 'place'; decor.moving = index; decor.ghost = { ...item }; decor.selected = -1;
        showGhost(); refreshMarks(); renderHud(); rebuild();
        return true;
    };
    const moveSel = () => beginMove(decor.selected);
    const beginDrag = point => {
        if (!decor.active || panel.open || decor.mode !== 'idle' || !point) return false;
        const index = state().items.findIndex(item => {
            const b = selectionBoxOf(item);
            return point.x >= b.minX && point.x <= b.maxX && point.z >= b.minZ && point.z <= b.maxZ;
        });
        return index >= 0 ? beginMove(index) : false;
    };
    const storeSel = () => {
        const item = state().items[decor.selected];
        if (!item) return;
        if (ctx.sharedEdit) {
            if (ctx.sharedEdit({ kind: 'decorate', action: 'store', index: decor.selected, before: furnitureProof(item) })) cancel();
            return;
        }
        state().items.splice(decor.selected, 1);
        state().stock[item.i] = Math.min(99, stockFor(item.i) + 1);
        decor.selected = -1;
        persist(); rebuild(); renderHud(); renderPanel(); sfx('select'); toast(`${RECANTO_GARDEN_DECOR[item.i].emoji} Guardado`);
    };
    // Algo novo vai ocupar esse pedaço do quintal (estufa, árvore): o que estava lá volta para os guardados. Devolve quantos.
    const clearArea = area => {
        const kept = state().items.filter(it => !intersects(boxOf(it, 0), area)), out = state().items.filter(it => !kept.includes(it));
        if (!out.length) return 0;
        state().items = kept;
        out.forEach(it => { state().stock[it.i] = Math.min(99, stockFor(it.i) + 1); });
        rebuild();
        return out.length;
    };
    const buy = id => {
        const def = RECANTO_GARDEN_DECOR[id];
        if (!decor.active || !def || !itemModel(id)) return;
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'decorate', action: 'buy', target: id }); return; }
        if (save().coins < def.price) { sfx('error'); toast('Moedas insuficientes'); return; }
        save().coins -= def.price;
        state().stock[id] = Math.min(99, stockFor(id) + 1);
        persist(); onCoins?.(); sfx('buy');
        startPlace(id, ctx.getPlayer());
    };
    const enter = player => {
        if (!canEdit?.() || !player) return;
        decor.active = true; decor.mode = 'idle'; decor.selected = -1; decor.ghost = null; decor.moving = -1;
        panel.open = true; panel.tab = 'shop'; panel.cat = 'flores';
        root.classList.add('is-garden-decorating');
        refreshBuildGrid(true); renderPanel(); renderHud(); refreshMarks(); update(); sfx('open');
    };
    const update = () => {
        const allowed = !!canEdit?.();
        const visible = allowed && !decor.active;
        if (visible !== lastButtonVisible) { $('gardenBtn').classList.toggle('is-hidden', !visible); lastButtonVisible = visible; }
        if (decor.active && !allowed) finish();
    };
    const sync = () => { rebuild(); renderPanel(); renderHud(); };
    const setWorld = () => { assetsReady = true; rebuild(); renderPanel(); };
    const dispose = () => { clearProps(); disposeMarks(); disposeGroup(buildGrid); scene.remove(marks, buildGrid); colliders.length = 0; };

    scene.add(marks, buildGrid);
    update();
    return {
        get active() { return decor.active; },
        get decorating() { return decor.active; },
        get placing() { return decor.active && decor.mode === 'place' && !!decor.ghost; },
        get panelOpen() { return panel.open; },
        get colliders() { return colliders; },
        open: enter, done: finish, closePanel: () => { panel.open = false; renderPanel(); renderHud(); },
        // Esc: volta um passo, como na casa (house.js).
        back: () => {
            if (!decor.active) return false;
            if (panel.open) { panel.open = false; renderPanel(); renderHud(); }
            else if (decor.mode === 'place' || decor.selected >= 0) cancel();
            else finish();
            return true;
        },
        setPanel, setCategory: id => { if (RECANTO_GARDEN_CATEGORIES.some(([key]) => key === id)) { panel.cat = id; renderPanel(); } },
        buy, place: id => startPlace(id, ctx.getPlayer()), rotate, confirm, cancel, moveSel, storeSel,
        moveTo, beginDrag, clearArea,
        tap, floorPoint, update, sync, setWorld, dispose, validateLive: canPlace,
        syncLive() {
            decor.selected = -1; decor.moving = -1; decor.ghost = null; decor.mode = 'idle';
            sync();
        }
    };
}
