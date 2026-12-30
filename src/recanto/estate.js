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
import { balcao, esconder, foto, mostrar, pagar, planta, price } from './balcao.js';
import { houseFitsPlot } from './house.js';
import { RECANTO_ANIMAL_AREAS } from '../../shared/recanto-animals.js';
import { addSign, clearGroup, fenceLine, ropeOff, thing, things } from './things.js';

const FIELD = RECANTO_FIELD;
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GATE_W = 1.6;
const WINDMILL_HUB = [0, 4.72, 1.42]; // eixo das pás (HUB, em scripts/blender/farm.py)

// Cantos de um retângulo de quadrados no mundo (com a folga da cerca).
export const rectBounds = r => ({ x0: FIELD.x0 + r.i0 - 0.7, x1: FIELD.x0 + r.i1 + 0.7, z0: FIELD.z0 + r.j0 - 0.7, z1: FIELD.z0 + r.j1 + 0.7 });
const gateX = r => (r.main ? 3 : FIELD.x0 + (r.i0 + r.i1) / 2);
// A plantação principal tem outra entrada, do lado da casa, no caminho de quem vem de lá.
const sideGate = r => ({ x: rectBounds(r).x0, z: rectBounds(r).z0 + 1.2 });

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

export function createEstate(ctx) {
    const { scene, ground, getSave, persist, toast, sfx, root, onCoins, onChange } = ctx;
    const save = () => getSave();
    const colliders = [];
    const fences = new THREE.Group();
    const markers = new THREE.Group();
    const built = new THREE.Group();
    scene.add(fences, markers, built);
    let sails = null; // pás do moinho, que giram com o vento

    // ---------- Cercas das plantações ----------
    const buildFences = () => {
        clearGroup(fences);
        colliders.length = 0;
        const posts = [], rails = [];
        unlockedFieldRects(save()).filter(r => !r.glass).forEach(r => { // a estufa tem paredes de vidro (equipment.js)
            const b = rectBounds(r);
            const gx = gateX(r);
            const side = (x0, z0, x1, z1, gate, at = gx) => {
                const horiz = z0 === z1;
                const a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1;
                const parts = gate ? [[a0, at - GATE_W / 2], [at + GATE_W / 2, a1]] : [[a0, a1]];
                parts.forEach(([p0, p1]) => {
                    if (p1 - p0 < 0.05) return;
                    if (horiz) fenceLine(posts, rails, p0, z0, p1, z0); else fenceLine(posts, rails, x0, p0, x0, p1);
                    colliders.push(horiz ? { type: 'box', minX: p0, maxX: p1, minZ: z0 - 0.1, maxZ: z0 + 0.1 } : { type: 'box', minX: x0 - 0.1, maxX: x0 + 0.1, minZ: p0, maxZ: p1 });
                });
            };
            side(b.x0, b.z0, b.x1, b.z0, r.gate === 'north');
            side(b.x0, b.z1, b.x1, b.z1, r.gate !== 'north');
            side(b.x0, b.z0, b.x0, b.z1, r.main, sideGate(r).z);
            if (r.main) ground?.set('entrada', [{ kind: 'earth', w: 1, line: [[Math.min(-2.4, b.x0 - 1.4), -1.3], [b.x0 + 0.1, sideGate(r).z]] }]);
            side(b.x1, b.z0, b.x1, b.z1, false);
        });
        things('FencePost', posts, fences); things('FenceRail', rails, fences);
    };

    // ---------- Placas e canteiros ----------
    const fieldSignSpot = () => ({ x: 0.9, z: FIELD.z0 + 7 + 1.4 });
    const plotSignSpot = id => { const p = RECANTO_PLOTS[id]; return { x: (p.x0 + p.x1) / 2 + 2.2, z: p.front === 'north' ? p.z0 - 0.6 : p.z1 + 0.6 }; };
    const buildMarkers = () => {
        clearGroup(markers);
        const s = save(), sites = [], posts = [], ropes = [];
        if ((s.field | 0) < FIELD_MAX_LEVEL) { const at = fieldSignSpot(); addSign(markers, at.x, at.z, ['PLANTAÇÃO', `Expandir 🪙 ${price(FIELD_LEVEL_PRICES[s.field | 0])}`], '#166534'); }
        RECANTO_PLOT_IDS.forEach(id => {
            const p = RECANTO_PLOTS[id], owned = s.plots?.[id];
            if (owned?.k) return;
            const at = plotSignSpot(id);
            ropeOff(posts, ropes, p.x0, p.x1, p.z0, p.z1);
            addSign(markers, at.x, at.z, owned ? ['TERRENO', 'Construir aqui'] : ['À VENDA', `🪙 ${price(p.price)}`]);
        });
        RECANTO_BUILDING_IDS.forEach(id => {
            if ((s.builds || []).includes(id)) return;
            const b = RECANTO_BUILDINGS[id];
            sites.push({ kind: 'earth', x: b.x, z: b.z, rx: b.r * 0.92 });
            ropeOff(posts, ropes, b.x - b.r * 0.7, b.x + b.r * 0.7, b.z - b.r * 0.7, b.z + b.r * 0.7);
            addSign(markers, b.x, b.z + b.r * 0.7 + 0.5, [b.name.toUpperCase(), `🪙 ${price(b.price)}`], '#1e3a8a');
        });
        things('Stake', posts, markers); things('StakeRope', ropes, markers);
        ground?.set('sites', sites);
    };

    // ---------- Construções prontas ----------
    const buildBuildings = () => {
        clearGroup(built);
        sails = null;
        const s = save();
        const has = id => (s.builds || []).includes(id);
        const coll = [], posts = [], rails = [];
        const fence = (a0, a1, fixed, horiz) => {
            if (horiz) fenceLine(posts, rails, a0, fixed, a1, fixed); else fenceLine(posts, rails, fixed, a0, fixed, a1);
            coll.push(horiz ? { type: 'box', minX: a0, maxX: a1, minZ: fixed - 0.08, maxZ: fixed + 0.08 } : { type: 'box', minX: fixed - 0.08, maxX: fixed + 0.08, minZ: a0, maxZ: a1 });
        };
        if (has('galinheiro')) {
            // Cercado com porteira virada para o caminho do lago.
            const x0 = -21, x1 = -15.4, z0 = 0.4, z1 = 6;
            fence(x0, x1, z0, true); fence(x0, x1, z1, true); fence(z0, z1, x0, false); fence(z0, 2.6, x1, false); fence(3.8, z1, x1, false);
            const at = RECANTO_ANIMAL_AREAS.galinheiro.sign;
            addSign(built, at.x, at.z, ['GALINHEIRO', 'Galinhas e ração'], '#9a3412');
            thing('HayBale', { x: -20.2, z: 5.2, rotY: 0.3, group: built }); thing('HayBlock', { x: -19.4, z: 5.3, rotY: -0.2, group: built });
        }
        if (has('celeiro')) {
            // Pasto ao lado do celeiro (nordeste), porteira virada para a estrada.
            const x0 = PASTURE.x0 - 0.6, x1 = PASTURE.x1 + 0.6, z0 = PASTURE.z0 - 0.5, z1 = PASTURE.z1 + 0.6;
            fence(x0, x1, z0, true); fence(z0, z1, x0, false); fence(z0, z1, x1, false);
            fence(x0, 9, z1, true); fence(10.6, x1, z1, true);
            [[8.2, -17, 0.4], [9.2, -17.2, -0.5]].forEach(([x, z, rotY]) => { thing('HayBale', { x, z, rotY, group: built }); coll.push({ type: 'circle', x, z, r: 0.4 }); });
            thing('Trough', { x: 15.4, z: -17.3, group: built });
            coll.push({ type: 'box', minX: 14.6, maxX: 16.2, minZ: -17.55, maxZ: -17.05 });
            const at = RECANTO_ANIMAL_AREAS.celeiro.sign;
            addSign(built, at.x, at.z, ['CELEIRO', 'Vacas, alpacas e ração'], '#9a3412');
        }
        colliders.push(...coll);
        things('FencePost', posts, built); things('FenceRail', rails, built);
        const P = (id, name, at, collider) => { if (!has(id)) return null; colliders.push(collider); return thing(name, { ...at, group: built }); };
        P('galinheiro', 'ChickenCoop', { x: -19.6, z: 2, rotY: Math.PI / 2 }, { type: 'box', minX: -20.6, maxX: -18.4, minZ: 0.9, maxZ: 3.1 });
        P('celeiro', 'Barn', { x: 4, z: -9.6 }, { type: 'box', minX: 1.5, maxX: 6.5, minZ: -11.6, maxZ: -7.4 });
        P('silo', 'Silo', { x: 20.5, z: 7 }, { type: 'circle', x: 20.5, z: 7, r: 1.3 });
        const mill = P('moinho', 'Windmill', { x: -16, z: -15.5, rotY: 0.5 }, { type: 'circle', x: -16, z: -15.5, r: 1.5 });
        if (mill) sails = thing('WindmillSails', { y: WINDMILL_HUB[1], z: WINDMILL_HUB[2], group: mill });
        P('caixa', 'WaterTower', { x: -18.5, z: -9 }, { type: 'circle', x: -18.5, z: -9, r: 1.4 });
        P('galpao', 'OpenBarn', { x: 19, z: -7, rotY: -Math.PI / 2 }, { type: 'box', minX: 17.1, maxX: 20.9, minZ: -9.3, maxZ: -4.7 });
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
    const buyBtn = (cost, click, label) => pagar(cost, click, { label, off: save().coins < cost });
    const render = () => {
        if (!target) { esconder(el); return; }
        const s = save(), sheet = more => mostrar(el, balcao({ place: 'planta', coins: s.coins, close: 'recantoEstateClose()', ...more }));
        const single = (drawing, text, button) => `<div class="projeto-unico">${drawing}<div><p>${text}</p>${button}</div></div>`;
        if (target.type === 'field') {
            const lv = s.field | 0, size = n => fieldLevelSize(n).split('×').map(Number), [w, d] = size(lv), [w2, d2] = size(lv + 1);
            sheet({ title: 'Aumentar a plantação', body: single(planta(w2, d2, { cells: w2, rows: d2, old: [w, d], label: `${w}×${d} para ${w2}×${d2}` }),
                `Ganha ${w2 * d2 - w * d} quadrados novos. A cerca anda junto.`, buyBtn(FIELD_LEVEL_PRICES[lv], 'recantoEstateBuy()', 'Aumentar')) });
        } else if (target.type === 'plot') {
            const p = RECANTO_PLOTS[target.id], lot = plotSize(target.id), homes = RECANTO_HOUSE_IDS.filter(id => houseFitsPlot(RECANTO_HOUSES[id], target.id)), f = p.field;
            const draw = h => planta(h.w, h.d, { lot, walls: h.walls, door: h.doorX });
            if (!s.plots?.[target.id]) {
                const big = RECANTO_HOUSES[homes.at(-1)];
                sheet({ title: p.name, sub: 'Terreno à venda', tela: 'comprar', body: single(planta(big.w, big.d, { lot, walls: big.walls, door: big.doorX, label: `${lot.w}×${lot.d} m de terreno` }),
                    `Cabe uma casa (até ${esc(big.name)}, que é a do desenho) ou uma plantação. Você escolhe depois de comprar.`, buyBtn(p.price, 'recantoEstateBuy()', 'Comprar')) });
            } else {
                const card = (drawing, name, text, cost, id) => `<article class="projeto">${drawing}<b>${esc(name)}</b><p>${esc(text)}</p>${buyBtn(cost, `recantoEstateBuild('${id}')`, '')}</article>`;
                const cols = f.i1 - f.i0 + 1, rows = f.j1 - f.j0 + 1;
                sheet({ title: p.name, sub: 'O que construir aqui?', tela: 'construir', foot: `Terreno de ${lot.w}×${lot.d} m (linha tracejada). As plantas estão na mesma escala.`,
                    body: `<div class="projetos">${homes.map(id => card(draw(RECANTO_HOUSES[id]), RECANTO_HOUSES[id].name, RECANTO_HOUSES[id].desc, RECANTO_HOUSES[id].price, id)).join('')}${card(planta(cols, rows, { lot, cells: cols, rows }), 'Plantação', `${cols}×${rows} quadrados, com cerca.`, p.fieldPrice, 'field')}</div>` });
            }
        } else {
            const b = RECANTO_BUILDINGS[target.id];
            sheet({ title: b.name, sub: 'Construção', tela: 'obra', body: single(`<span class="obra">${foto('obra', target.id)}</span>`, `${b.live ? `Libera: ${esc(b.soon)}.` : `Por enquanto só enfeita a fazenda. Em breve: ${esc(b.soon)}.`} Fica pronta na hora.`, buyBtn(b.price, 'recantoEstateBuy()', 'Construir')) });
        }
    };
    const pay = cost => {
        const s = save();
        if (s.coins < cost) { sfx('error'); toast(`Faltam 🪙 ${price(cost - s.coins)}`); return false; }
        s.coins -= cost; onCoins(); sfx('buy'); return true;
    };
    const buy = () => {
        if (!target) return;
        const s = save();
        if (ctx.sharedEdit) {
            const action = target.type === 'build' ? 'building' : target.type;
            if (ctx.sharedEdit({ kind: 'estate', action, target: target.id, level: s.field })) close();
            return;
        }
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
        if (ctx.sharedEdit) {
            if (ctx.sharedEdit({ kind: 'estate', action: 'build', target: target.id, model: what })) close();
            return;
        }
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
        colliders, rebuild, actionAt, buy, build, close, fieldSignSpot,
        // Bordas e entradas da plantação principal (a seta do objetivo leva até a mais perto).
        fieldDoors() { const r = unlockedFieldRects(save())[0], b = rectBounds(r); return { ...b, doors: [{ ...sideGate(r), side: true }, { x: gateX(r), z: b.z1 }] }; },
        get open() { return !!target; },
        update: (dt, windy) => { if (sails) sails.rotation.z -= dt * (windy ? 0.75 : 0.45); },
        groups: [fences, markers, built]
    };
}
