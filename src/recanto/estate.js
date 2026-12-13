// Recanto do Elo · terrenos, plantações e construções (bloco C3).
// - Plantação principal: começa 3×3 e cresce numa placa ao lado do portão.
// - Terrenos à venda (placa na frente): comprado, vira casa ou plantação.
// - Construções (celeiro, galinheiro, silo…): canteiro de obra com placa até alguém comprar.
// As cercas das plantações são refeitas quando a área muda; as colisões delas ficam em `colliders` (deste módulo).

import * as THREE from 'three';
import {
    FIELD_LEVEL_PRICES, FIELD_LEVELS, FIELD_MAX_LEVEL, RECANTO_BUILDINGS, RECANTO_BUILDING_IDS, RECANTO_PLOTS, RECANTO_PLOT_IDS,
    fieldLevelSize, plotSize, unlockedFieldRects
} from '../../shared/recanto-farm.js';
import { RECANTO_FIELD } from '../../shared/recanto.js';
import { RECANTO_HOUSES, RECANTO_HOUSE_IDS, newHouseOnPlot } from '../../shared/recanto-house.js';
import { houseFitsPlot } from './house.js';
import { RECANTO_ANIMAL_AREAS } from '../../shared/recanto-animals.js';

const FIELD = RECANTO_FIELD;
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const price = n => Number(n).toLocaleString('pt-BR');
const GATE_W = 1.6;

// Cantos de um retângulo de quadrados no mundo (com a folga da cerca).
export const rectBounds = r => ({ x0: FIELD.x0 + r.i0 - 0.7, x1: FIELD.x0 + r.i1 + 0.7, z0: FIELD.z0 + r.j0 - 0.7, z1: FIELD.z0 + r.j1 + 0.7 });
const gateX = r => (r.main ? 3 : FIELD.x0 + (r.i0 + r.i1) / 2);

// Lugares reservados (para não nascer árvore/flor em cima).
const PASTURE = RECANTO_ANIMAL_AREAS.celeiro;
export const ESTATE_RESERVED = [
    ...RECANTO_BUILDING_IDS.map(id => ({ x: RECANTO_BUILDINGS[id].x, z: RECANTO_BUILDINGS[id].z, r: RECANTO_BUILDINGS[id].r + 0.8 })),
    // Pasto do celeiro (atrás dele) e as placas dos animais.
    ...[0.25, 0.5, 0.75].map(t => ({ x: PASTURE.x0 + (PASTURE.x1 - PASTURE.x0) * t, z: (PASTURE.z0 + PASTURE.z1) / 2, r: 3.6 })),
    ...Object.values(RECANTO_ANIMAL_AREAS).map(a => ({ x: a.sign.x, z: a.sign.z, r: 1 })),
    { x: 15.9, z: -7, r: 1.8 } // bancada de ferramentas (tools.js)
];
export const inAnyPlot = (x, z, pad = 0) => RECANTO_PLOT_IDS.some(id => { const p = RECANTO_PLOTS[id]; return x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad; });
const signText = (lines, color = '#7c2d12') => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#fef3c7'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#a16207'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => { g.fillStyle = i ? '#334155' : color; g.font = `${i ? 700 : 900} ${i ? 30 : 34}px system-ui, sans-serif`; g.fillText(t, 128, 40 + i * 46); });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
};

// Placa de madeira com texto (de frente para a câmera padrão, que olha de +z). Usada também pela bancada (tools.js).
export const addSign = (group, lambert, x, z, lines, color) => {
    const post = (px, py, pz, w, h, d, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(c)); m.position.set(px, py, pz); group.add(m); };
    post(x - 0.42, 0.45, z, 0.1, 0.9, 0.1, '#7c4f2c');
    post(x + 0.42, 0.45, z, 0.1, 0.9, 0.1, '#7c4f2c');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshLambertMaterial({ map: signText(lines, color) }));
    board.position.set(x, 1.05, z + 0.06);
    group.add(board);
    post(x, 1.05, z, 1.26, 0.66, 0.06, '#a16207');
};

export function createEstate(ctx) {
    const { scene, lambert, getSave, persist, toast, sfx, root, onCoins, onChange } = ctx;
    const save = () => getSave();
    const colliders = [];
    const fences = new THREE.Group();
    const markers = new THREE.Group();
    const built = new THREE.Group();
    scene.add(fences, markers, built);
    let world = null, prop = null;
    const disposeGroup = g => { g.traverse(o => { if (o.isMesh && !o.userData.shared) { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); } }); g.clear(); };
    const box = (group, w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color)); m.position.set(x, y, z); group.add(m); return m; };

    // Placa de madeira com texto (de frente para a câmera padrão, que olha de +z).
    const sign = (group, x, z, lines, color) => {
        box(group, 0.1, 0.9, 0.1, '#7c4f2c', x - 0.42, 0.45, z);
        box(group, 0.1, 0.9, 0.1, '#7c4f2c', x + 0.42, 0.45, z);
        const board = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshLambertMaterial({ map: signText(lines, color) }));
        board.position.set(x, 1.05, z + 0.06);
        group.add(board);
        box(group, 1.26, 0.66, 0.06, '#a16207', x, 1.05, z);
    };
    // Estacas com fita: marcam o terreno/canteiro ainda vazio.
    const stakes = (group, x0, x1, z0, z1) => {
        [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([x, z]) => box(group, 0.12, 0.7, 0.12, '#b45309', x, 0.35, z));
        const tape = '#f59e0b';
        box(group, x1 - x0, 0.04, 0.03, tape, (x0 + x1) / 2, 0.58, z0); box(group, x1 - x0, 0.04, 0.03, tape, (x0 + x1) / 2, 0.58, z1);
        box(group, 0.03, 0.04, z1 - z0, tape, x0, 0.58, (z0 + z1) / 2); box(group, 0.03, 0.04, z1 - z0, tape, x1, 0.58, (z0 + z1) / 2);
    };

    // ---------- Cercas das plantações ----------
    const buildFences = () => {
        disposeGroup(fences);
        colliders.length = 0;
        const rail = '#c89a6a';
        unlockedFieldRects(save()).filter(r => !r.glass).forEach(r => { // a estufa tem paredes de vidro (equipment.js)
            const b = rectBounds(r);
            const gx = gateX(r), gz = r.gate === 'north' ? b.z0 : b.z1;
            const tint = new THREE.Mesh(new THREE.PlaneGeometry(b.x1 - b.x0 - 0.4, b.z1 - b.z0 - 0.4).rotateX(-Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: '#3f2a12', transparent: true, opacity: 0.12, depthWrite: false }));
            tint.position.set((b.x0 + b.x1) / 2, 0.012, (b.z0 + b.z1) / 2);
            fences.add(tint);
            const side = (x0, z0, x1, z1, gate) => {
                const horiz = z0 === z1;
                const a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1;
                const parts = gate ? [[a0, gx - GATE_W / 2], [gx + GATE_W / 2, a1]] : [[a0, a1]];
                parts.forEach(([p0, p1]) => {
                    if (p1 - p0 < 0.05) return;
                    const len = p1 - p0, c = (p0 + p1) / 2;
                    [0.22, 0.42].forEach(y => box(fences, horiz ? len : 0.06, 0.06, horiz ? 0.06 : len, rail, horiz ? c : x0, y, horiz ? z0 : c));
                    for (let t = 0; t <= len + 0.01; t += 1) box(fences, 0.1, 0.55, 0.1, rail, horiz ? p0 + Math.min(t, len) : x0, 0.27, horiz ? z0 : p0 + Math.min(t, len));
                    colliders.push(horiz ? { type: 'box', minX: p0, maxX: p1, minZ: z0 - 0.1, maxZ: z0 + 0.1 } : { type: 'box', minX: x0 - 0.1, maxX: x0 + 0.1, minZ: p0, maxZ: p1 });
                });
            };
            side(b.x0, b.z0, b.x1, b.z0, r.gate === 'north');
            side(b.x0, b.z1, b.x1, b.z1, r.gate !== 'north');
            side(b.x0, b.z0, b.x0, b.z1, false);
            side(b.x1, b.z0, b.x1, b.z1, false);
            void gz;
        });
    };

    // ---------- Placas e canteiros ----------
    const fieldSignSpot = () => ({ x: 0.9, z: FIELD.z0 + 7 + 1.4 });
    const plotSignSpot = id => { const p = RECANTO_PLOTS[id]; return { x: (p.x0 + p.x1) / 2 + 2.2, z: p.front === 'north' ? p.z0 - 0.6 : p.z1 + 0.6 }; };
    const buildMarkers = () => {
        disposeGroup(markers);
        const s = save();
        if ((s.field | 0) < FIELD_MAX_LEVEL) { const at = fieldSignSpot(); sign(markers, at.x, at.z, ['PLANTAÇÃO', `Expandir 🪙 ${price(FIELD_LEVEL_PRICES[s.field | 0])}`], '#166534'); }
        RECANTO_PLOT_IDS.forEach(id => {
            const p = RECANTO_PLOTS[id], owned = s.plots?.[id];
            if (owned?.k) return;
            const at = plotSignSpot(id);
            stakes(markers, p.x0, p.x1, p.z0, p.z1);
            sign(markers, at.x, at.z, owned ? ['TERRENO', 'Construir aqui'] : ['À VENDA', `🪙 ${price(p.price)}`]);
        });
        RECANTO_BUILDING_IDS.forEach(id => {
            if ((s.builds || []).includes(id)) return;
            const b = RECANTO_BUILDINGS[id];
            const dirt = new THREE.Mesh(new THREE.CircleGeometry(b.r, 20).rotateX(-Math.PI / 2), lambert('#c9a77a'));
            dirt.position.set(b.x, 0.014, b.z);
            markers.add(dirt);
            stakes(markers, b.x - b.r * 0.7, b.x + b.r * 0.7, b.z - b.r * 0.7, b.z + b.r * 0.7);
            sign(markers, b.x, b.z + b.r * 0.7 + 0.5, [b.name.toUpperCase(), `🪙 ${price(b.price)}`], '#1e3a8a');
        });
    };

    // ---------- Construções prontas ----------
    const buildBuildings = () => {
        disposeGroup(built);
        const s = save();
        const has = id => (s.builds || []).includes(id);
        const coll = [];
        const fence = (a0, a1, fixed, horiz) => {
            const len = a1 - a0, c = (a0 + a1) / 2;
            [0.25, 0.48].forEach(y => box(built, horiz ? len : 0.07, 0.07, horiz ? 0.07 : len, '#c89a6a', horiz ? c : fixed, y, horiz ? fixed : c));
            for (let t = 0; t <= len + 0.01; t += 1.2) box(built, 0.1, 0.6, 0.1, '#c89a6a', horiz ? a0 + t : fixed, 0.3, horiz ? fixed : a0 + t);
            coll.push(horiz ? { type: 'box', minX: a0, maxX: a1, minZ: fixed - 0.08, maxZ: fixed + 0.08 } : { type: 'box', minX: fixed - 0.08, maxX: fixed + 0.08, minZ: a0, maxZ: a1 });
        };
        if (has('galinheiro')) {
            // Cercado com porteira virada para o caminho do lago.
            const x0 = -21, x1 = -15.4, z0 = 0.4, z1 = 6;
            fence(x0, x1, z0, true); fence(x0, x1, z1, true); fence(z0, z1, x0, false); fence(z0, 2.6, x1, false); fence(3.8, z1, x1, false);
            const at = RECANTO_ANIMAL_AREAS.galinheiro.sign;
            sign(built, at.x, at.z, ['GALINHEIRO', 'Galinhas e ração'], '#9a3412');
            [[-20.2, 5.2], [-19.4, 5.3]].forEach(([x, z]) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 12).rotateZ(Math.PI / 2), lambert('#e7c45a')); h.position.set(x, 0.32, z); built.add(h); });
        }
        if (has('celeiro')) {
            // Pasto ao lado do celeiro (nordeste), porteira virada para a estrada.
            const x0 = PASTURE.x0 - 0.6, x1 = PASTURE.x1 + 0.6, z0 = PASTURE.z0 - 0.5, z1 = PASTURE.z1 + 0.6;
            fence(x0, x1, z0, true); fence(z0, z1, x0, false); fence(z0, z1, x1, false);
            fence(x0, 9, z1, true); fence(10.6, x1, z1, true);
            const grass = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), lambert('#86b05a'));
            grass.position.set((x0 + x1) / 2, 0.011, (z0 + z1) / 2);
            built.add(grass);
            [[8.2, -17], [9.2, -17.2]].forEach(([x, z]) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 12).rotateZ(Math.PI / 2), lambert('#e7c45a')); h.position.set(x, 0.32, z); built.add(h); coll.push({ type: 'circle', x, z, r: 0.4 }); });
            box(built, 1.6, 0.3, 0.5, '#8b5a2b', 15.4, 0.15, -17.3);
            box(built, 1.4, 0.06, 0.36, '#d9b45a', 15.4, 0.31, -17.3);
            coll.push({ type: 'box', minX: 14.6, maxX: 16.2, minZ: -17.55, maxZ: -17.05 });
            const at = RECANTO_ANIMAL_AREAS.celeiro.sign;
            sign(built, at.x, at.z, ['CELEIRO', 'Vacas, alpacas e ração'], '#9a3412');
        }
        colliders.push(...coll);
        if (!prop) return;
        const P = (id, pack, name, opts, collider) => { if (has(id)) { const o = prop(pack, name, opts); if (o) { o.traverse(m => { m.userData.shared = true; }); built.add(o); } if (collider) colliders.push(collider); } };
        P('galinheiro', 'farm', 'ChickenCoop', { x: -19.6, z: 2, height: 1.9, rotY: Math.PI / 2 }, { type: 'box', minX: -20.8, maxX: -18.4, minZ: 1, maxZ: 3 });
        P('celeiro', 'farm', 'Barn', { x: 4, z: -9.6, height: 4.2 }, { type: 'box', minX: 1.6, maxX: 6.4, minZ: -11.6, maxZ: -7.6 });
        P('silo', 'farm', 'Silo', { x: 20.5, z: 7, height: 4.6 }, { type: 'circle', x: 20.5, z: 7, r: 1.3 });
        P('moinho', 'farm', 'Windmill', { x: -16, z: -15.5, height: 6.5, rotY: 0.5 }, { type: 'circle', x: -16, z: -15.5, r: 1.6 });
        P('caixa', 'farm', 'WaterTower', { x: -18.5, z: -9, height: 5 }, { type: 'circle', x: -18.5, z: -9, r: 1.4 });
        P('galpao', 'farm', 'OpenBarn', { x: 19, z: -7, height: 3.4, rotY: -Math.PI / 2 }, { type: 'box', minX: 17.2, maxX: 20.8, minZ: -9.2, maxZ: -4.8 });
    };
    const rebuild = () => { buildFences(); buildMarkers(); buildBuildings(); ctx.onBuilt?.(); };

    // ---------- Ações perto das placas ----------
    let target = null; // { type: 'field' | 'plot' | 'build', id }
    const near = (p, at, d) => Math.hypot(p.x - at.x, p.z - at.z) < d;
    const actionAt = player => {
        const s = save();
        if ((s.field | 0) < FIELD_MAX_LEVEL && near(player, fieldSignSpot(), 1.4)) {
            return { kind: 'house', label: `Expandir plantação (${fieldLevelSize((s.field | 0) + 1)})`, icon: 'ph-arrows-out', at: fieldSignSpot(), run: () => open({ type: 'field' }) };
        }
        for (const id of RECANTO_PLOT_IDS) {
            const owned = s.plots?.[id];
            if (owned?.k) continue;
            if (near(player, plotSignSpot(id), 1.5)) return { kind: 'house', label: owned ? 'Construir no terreno' : `Terreno à venda`, icon: 'ph-signpost', at: plotSignSpot(id), run: () => open({ type: 'plot', id }) };
        }
        for (const id of RECANTO_BUILDING_IDS) {
            if ((s.builds || []).includes(id)) continue;
            const b = RECANTO_BUILDINGS[id];
            if (near(player, { x: b.x, z: b.z + b.r * 0.7 + 0.5 }, 1.5)) return { kind: 'house', label: `Construir ${b.name}`, icon: 'ph-hammer', at: { x: b.x, z: b.z + b.r * 0.7 }, run: () => open({ type: 'build', id }) };
        }
        return null;
    };

    // ---------- Janela de compra ----------
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="estate"></div>');
    const el = root.querySelector('[data-recanto="estate"]');
    const open = t => { target = t; render(); sfx('open'); };
    const close = () => { target = null; render(); };
    const card = (emoji, title, sub, body) => `
        <div class="recanto-modal-card recanto-estate">
            <div class="recanto-settings-head"><div><p class="recanto-eyebrow">${esc(sub)}</p><b>${emoji} ${esc(title)}</b></div>
            <button class="recanto-btn is-small" data-click="recantoEstateClose()"><i class="ph-bold ph-x"></i></button></div>
            ${body}
            <p class="recanto-settings-note">Você tem 🪙 ${price(save().coins)}</p>
        </div>`;
    const buyBtn = (cost, click, label) => `<button class="recanto-pill is-active" ${save().coins >= cost ? '' : 'disabled'} data-click="${click}">${label} · 🪙 ${price(cost)}</button>`;
    const render = () => {
        if (!target) { el.classList.add('is-hidden'); return; }
        const s = save();
        let html = '';
        if (target.type === 'field') {
            const lv = s.field | 0;
            html = card('🌱', 'Plantação', 'Expandir', `
                <p class="recanto-estate-text">De <b>${fieldLevelSize(lv)}</b> para <b>${fieldLevelSize(lv + 1)}</b> quadrados. A cerca anda junto.</p>
                <div class="recanto-pills is-center">${buyBtn(FIELD_LEVEL_PRICES[lv], 'recantoEstateBuy()', 'Expandir')}</div>`);
        } else if (target.type === 'plot') {
            const p = RECANTO_PLOTS[target.id], sz = plotSize(target.id), owned = s.plots?.[target.id];
            if (!owned) {
                html = card('🪧', p.name, `${sz.w}×${sz.d} m`, `
                    <p class="recanto-estate-text">Depois de comprar, escolha: <b>uma casa</b> (cabe até ${RECANTO_HOUSE_IDS.filter(id => houseFitsPlot(RECANTO_HOUSES[id], target.id)).map(id => RECANTO_HOUSES[id].name).slice(-1)[0]}) ou <b>uma plantação</b>.</p>
                    <div class="recanto-pills is-center">${buyBtn(p.price, 'recantoEstateBuy()', 'Comprar terreno')}</div>`);
            } else {
                const houses = RECANTO_HOUSE_IDS.filter(id => houseFitsPlot(RECANTO_HOUSES[id], target.id)).map(id => {
                    const h = RECANTO_HOUSES[id];
                    return `<div class="recanto-skin"><span class="recanto-skin-emoji">${h.emoji}</span><div><b>${esc(h.name)}</b><small>${esc(h.desc)} ${h.w}×${h.d} m</small></div>${buyBtn(h.price, `recantoEstateBuild('${id}')`, 'Construir')}</div>`;
                }).join('');
                const f = p.field;
                html = card('🏗️', p.name, 'O que construir?', `
                    <p class="recanto-settings-label">Casa</p>${houses}
                    <p class="recanto-settings-label">Plantação</p>
                    <div class="recanto-skin"><span class="recanto-skin-emoji">🌾</span><div><b>Plantação</b><small>${f.i1 - f.i0 + 1}×${f.j1 - f.j0 + 1} quadrados, com cerca</small></div>${buyBtn(p.fieldPrice, "recantoEstateBuild('field')", 'Fazer')}</div>`);
            }
        } else {
            const b = RECANTO_BUILDINGS[target.id];
            html = card(b.emoji, b.name, 'Construção', `
                <p class="recanto-estate-text">${b.live ? "Libera" : "Em breve"}: <b>${esc(b.soon)}</b>. Fica pronta na hora.</p>
                <div class="recanto-pills is-center">${buyBtn(b.price, 'recantoEstateBuy()', 'Construir')}</div>`);
        }
        el.innerHTML = html;
        el.classList.remove('is-hidden');
    };
    const pay = cost => {
        const s = save();
        if (s.coins < cost) { sfx('error'); toast(`Faltam 🪙 ${price(cost - s.coins)}`); return false; }
        s.coins -= cost; onCoins(); sfx('buy'); return true;
    };
    const buy = () => {
        if (!target) return;
        const s = save();
        if (target.type === 'field') {
            const lv = s.field | 0;
            if (lv >= FIELD_MAX_LEVEL || !pay(FIELD_LEVEL_PRICES[lv])) return;
            s.field = lv + 1;
            toast(`🌱 Plantação agora tem ${fieldLevelSize(s.field)}!`);
            close(); persist(); rebuild(); onChange('field');
        } else if (target.type === 'plot') {
            const p = RECANTO_PLOTS[target.id];
            if (s.plots?.[target.id] || !pay(p.price)) return;
            s.plots = { ...(s.plots || {}), [target.id]: { k: '' } };
            toast(`🪧 ${p.name} é seu! Escolha o que construir.`);
            persist(); rebuild(); onChange('plot'); render();
        } else {
            const b = RECANTO_BUILDINGS[target.id];
            if ((s.builds || []).includes(target.id) || !pay(b.price)) return;
            s.builds = [...(s.builds || []), target.id];
            toast(`${b.emoji} ${b.name} construído!`);
            close(); persist(); rebuild(); onChange('build');
        }
    };
    const build = what => {
        if (target?.type !== 'plot') return;
        const s = save(), id = target.id, p = RECANTO_PLOTS[id];
        if (s.plots?.[id]?.k !== '') return;
        if (what === 'field') {
            if (!pay(p.fieldPrice)) return;
            s.plots[id] = { k: 'field' };
            toast('🌾 Plantação nova pronta para arar!');
        } else {
            const h = RECANTO_HOUSES[what];
            if (!h || !houseFitsPlot(h, id) || !pay(h.price)) return;
            s.plots[id] = newHouseOnPlot(what);
            toast(`${h.emoji} ${h.name} construída! Entre pela porta.`);
        }
        close(); persist(); rebuild(); onChange(what === 'field' ? 'field' : 'house');
    };

    return {
        colliders, rebuild, actionAt, buy, build, close,
        get open() { return !!target; },
        setWorld: (w, makeProp) => { world = w; prop = makeProp; rebuild(); void world; },
        groups: [fences, markers, built]
    };
}
