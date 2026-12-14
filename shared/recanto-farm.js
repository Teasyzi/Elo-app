// Recanto do Elo · progressão da fazenda (bloco C3).
// Começa pequeno: plantação 3×3 e a Casinha no terreno de casa. Com as moedas da colheita:
// expandir a plantação, adubo, terrenos novos (casa ou plantação em cada um) e construções.
// Tudo com moedas da fazenda (save.coins).

import { RECANTO_GREENHOUSE, hasGreenhouse } from './recanto-perks.js';

// ---------- Plantação principal ----------
// Quadrados no grade global da fazenda (tile i,j → mundo x = RECANTO_FIELD.x0 + i, z = RECANTO_FIELD.z0 + j).
// O portão fica embaixo (j = 7), por isso a área cresce a partir dele.
export const FIELD_LEVELS = [
    { i0: 4, j0: 5, i1: 6, j1: 7 },   // 3×3
    { i0: 3, j0: 4, i1: 6, j1: 7 },   // 4×4
    { i0: 3, j0: 3, i1: 7, j1: 7 },   // 5×5
    { i0: 2, j0: 2, i1: 7, j1: 7 },   // 6×6
    { i0: 1, j0: 2, i1: 8, j1: 7 },   // 8×6
    { i0: 0, j0: 0, i1: 9, j1: 7 },   // 10×8
    { i0: 0, j0: 0, i1: 11, j1: 7 }   // 12×8
];
export const FIELD_LEVEL_PRICES = [150, 400, 800, 1500, 2500, 4000]; // preço para ir ao nível seguinte
export const FIELD_MAX_LEVEL = FIELD_LEVELS.length - 1;
export const fieldLevelSize = level => { const r = FIELD_LEVELS[level] || FIELD_LEVELS[0]; return `${r.i1 - r.i0 + 1}×${r.j1 - r.j0 + 1}`; };

// ---------- Adubo ----------
export const RECANTO_ADUBO = { key: 'item:adubo', name: 'Adubo', emoji: '🧪', price: 12, boost: 2 };

// ---------- Terrenos ----------
// Retângulos no mundo. front: lado da porta/portão ('south' = +z, 'north' = −z).
// Em cada terreno comprado: uma casa (modelos que couberem) ou uma plantação (field: quadrados).
export const RECANTO_PLOTS = {
    p1: { name: 'Terreno de casa', x0: -13, x1: -1, z0: -13.6, z1: -3.6, front: 'south', price: 0, home: true },
    p2: { name: 'Terreno do sul', x0: -1, x1: 11, z0: 11, z1: 21, front: 'north', price: 6000, field: { i0: 2, j0: 12, i1: 11, j1: 19 }, fieldPrice: 2500 },
    p3: { name: 'Terreno do leste', x0: 12.5, x1: 22.5, z0: 11, z1: 21, front: 'north', price: 9000, field: { i0: 16, j0: 12, i1: 23, j1: 19 }, fieldPrice: 2000 }
};
export const RECANTO_PLOT_IDS = Object.keys(RECANTO_PLOTS);
export const plotSize = id => { const p = RECANTO_PLOTS[id]; return { w: p.x1 - p.x0, d: p.z1 - p.z0 }; };

// ---------- Construções ----------
// Começam como canteiro de obra (placa com o preço). A função de cada uma chega nos próximos blocos.
export const RECANTO_BUILDINGS = {
    galinheiro: { name: 'Galinheiro', emoji: '🐔', price: 5000, x: -18.2, z: 3.2, r: 3.4, soon: 'galinhas que botam ovos', live: true },
    celeiro: { name: 'Celeiro', emoji: '🐄', price: 8000, x: 4, z: -9.6, r: 3, soon: 'vacas (leite) e alpacas (lã), com pasto', live: true },
    silo: { name: 'Silo', emoji: '🌾', price: 3000, x: 20.5, z: 7, r: 1.8, soon: 'guardar a colheita' },
    moinho: { name: 'Moinho', emoji: '🌬️', price: 6000, x: -16, z: -15.5, r: 2, soon: 'moer a colheita em ração para os bichos', live: true },
    caixa: { name: "Caixa d'água", emoji: '💧', price: 2500, x: -18.5, z: -9, r: 1.8, soon: 'regador maior e irrigação' },
    galpao: { name: 'Celeiro aberto', emoji: '🚜', price: 4000, x: 19, z: -7, r: 2.6, soon: 'bancada de ferramentas (enxada, regador, semeadeira e foice melhores)', live: true }
};
export const RECANTO_BUILDING_IDS = Object.keys(RECANTO_BUILDINGS);

// Todos os quadrados de plantação liberados (principal + terrenos com plantação + estufa, que tem vidro no lugar da cerca).
export const unlockedFieldRects = state => {
    const rects = [{ ...FIELD_LEVELS[Math.max(0, Math.min(FIELD_MAX_LEVEL, state.field | 0))], gate: 'south', main: true }];
    Object.entries(state.plots || {}).forEach(([id, p]) => {
        const def = RECANTO_PLOTS[id];
        if (p?.k === 'field' && def?.field) rects.push({ ...def.field, gate: def.front, plot: id });
    });
    if (hasGreenhouse(state)) rects.push({ ...RECANTO_GREENHOUSE.field, glass: true });
    return rects;
};
export const cellInRects = (rects, i, j) => rects.some(r => i >= r.i0 && i <= r.i1 && j >= r.j0 && j <= r.j1);
