// Recanto do Elo · casa por dentro (Fase 2, bloco C2).
// Modelos de casa (compráveis, cada um maior), móveis (compráveis, colocados num piso quadriculado)
// e o guarda-roupa, que é um móvel: as skins só abrem perto dele, dentro de casa.
// Pagos com as moedas da fazenda (save.coins), como sementes e skins: nada passa pelo Worker.

import { packPlan, readPlan } from './recanto-house-plan.js';
import { cleanDye } from './recanto-house-dyes.js';

export const HOUSE_CELL = 0.5;           // lado de um quadradinho do piso
export const HOUSE_WALL_HEIGHT = 2.4;
export const HOUSE_MAX_ITEMS = 80;
export const HOUSE_DOOR_WIDTH = 1.3;

// Cômodos: retângulos com o tipo de piso. Paredes internas: segmentos retos com vãos [posição, largura].
// Coordenadas da casa por dentro, com o centro em (0, 0); a porta de entrada fica na parede da frente (z = +d/2).
export const RECANTO_HOUSES = {
    casinha: {
        name: 'Casinha', emoji: '🏡', price: 1500, w: 6, d: 5, doorX: 0,
        desc: '1 cômodo. A primeira já vem no terreno de casa.',
        rooms: [{ name: 'Casa', x0: -3, z0: -2.5, x1: 3, z1: 2.5, floor: 'wood' }],
        walls: [],
        windows: [[-1.5, 'back'], [1.5, 'back'], [0, 'left'], [0, 'right'], [1.9, 'front']],
        roof: '#e0705e', wall: '#f6e7d4', door: '#3f8f83'
    },
    chale: {
        name: 'Chalé', emoji: '🛖', price: 5000, w: 8, d: 6, doorX: -1.8,
        desc: 'Sala e quarto.',
        rooms: [
            { name: 'Sala', x0: -4, z0: -3, x1: 1, z1: 3, floor: 'wood' },
            { name: 'Quarto', x0: 1, z0: -3, x1: 4, z1: 3, floor: 'rose' }
        ],
        walls: [{ x0: 1, z0: -3, x1: 1, z1: 3, gaps: [[0.9, 1.2]] }],
        windows: [[-2.5, 'back'], [2.5, 'back'], [-1, 'left'], [0, 'right'], [-0.2, 'front'], [2.5, 'front']],
        roof: '#b45309', wall: '#fde8c8', door: '#d8485f'
    },
    campo: {
        name: 'Casa de campo', emoji: '🏠', price: 15000, w: 10, d: 8, doorX: -2,
        desc: 'Sala, cozinha, quarto e banheiro.',
        rooms: [
            { name: 'Sala', x0: -5, z0: 0, x1: 1, z1: 4, floor: 'wood' },
            { name: 'Cozinha', x0: 1, z0: 0, x1: 5, z1: 4, floor: 'tile' },
            { name: 'Quarto', x0: -5, z0: -4, x1: 1, z1: 0, floor: 'rose' },
            { name: 'Banheiro', x0: 1, z0: -4, x1: 5, z1: 0, floor: 'aqua' }
        ],
        walls: [
            { x0: -5, z0: 0, x1: 5, z1: 0, gaps: [[-2, 1.2], [3, 1.2]] },
            { x0: 1, z0: -4, x1: 1, z1: 4, gaps: [[2, 1.2]] }
        ],
        windows: [[-3, 'back'], [3, 'back'], [-2, 'left'], [2, 'right'], [-0.4, 'front'], [2.2, 'front'], [3.9, 'front']],
        roof: '#475569', wall: '#e0f2fe', door: '#3f6fb0'
    },
    casarao: {
        name: 'Casarão', emoji: '🏰', price: 40000, w: 12, d: 9, doorX: -2, tall: true,
        desc: 'Sala grande, cozinha, 2 quartos e banheiro.',
        rooms: [
            { name: 'Sala', x0: -6, z0: 0, x1: 2, z1: 4.5, floor: 'wood' },
            { name: 'Cozinha', x0: 2, z0: 0, x1: 6, z1: 4.5, floor: 'tile' },
            { name: 'Quarto', x0: -6, z0: -4.5, x1: -2, z1: 0, floor: 'rose' },
            { name: 'Banheiro', x0: -2, z0: -4.5, x1: 2, z1: 0, floor: 'aqua' },
            { name: 'Quarto 2', x0: 2, z0: -4.5, x1: 6, z1: 0, floor: 'lilac' }
        ],
        walls: [
            { x0: -6, z0: 0, x1: 6, z1: 0, gaps: [[-4, 1.2], [0, 1.2], [4, 1.2]] },
            { x0: -2, z0: -4.5, x1: -2, z1: 0, gaps: [] },
            { x0: 2, z0: -4.5, x1: 2, z1: 4.5, gaps: [[2.25, 1.2]] }
        ],
        windows: [[-4, 'back'], [0, 'back'], [4, 'back'], [-2.2, 'left'], [2.2, 'left'], [-2.2, 'right'], [2.2, 'right'], [-0.3, 'front'], [1.2, 'front'], [3.1, 'front'], [4.55, 'front']],
        roof: '#7c2d12', wall: '#fef3c7', door: '#5b7f45'
    }
};
export const RECANTO_HOUSE_IDS = Object.keys(RECANTO_HOUSES);

export const HOUSE_FURNITURE_CATEGORIES = [
    ['quarto', 'Quarto', '🛏️'], ['sala', 'Sala', '🛋️'], ['cozinha', 'Cozinha', '🍳'],
    ['banheiro', 'Banheiro', '🛁'], ['deco', 'Decoração', '🪴'], ['luz', 'Luz', '💡']
];

// [id, modelo, nome, emoji, categoria, preço, opções]
// Os modelos (scripts/blender/furniture.py) já vêm em metros. opções: floor (tapete: não bloqueia e pode ficar por baixo), wardrobe,
// gift (só se ganha: não está à venda nem muda de cor; modelo em src/recanto/star-lamp.js).
const FURNITURE = [
    ['wardrobe', 'Closet', 'Guarda-roupa', '👕', 'quarto', 1500, { wardrobe: true }],
    ['bed_single', 'Bed_Single', 'Cama de solteiro', '🛏️', 'quarto', 400],
    ['bed_double', 'BedDouble', 'Cama de casal', '🛏️', 'quarto', 900],
    ['bed_king', 'Bed_King', 'Cama king', '👑', 'quarto', 1500],
    ['bed_bunk', 'Bed_Bunk', 'Beliche', '🪜', 'quarto', 1000],
    ['nightstand', 'NightStand_1', 'Criado-mudo', '🗄️', 'quarto', 180],
    ['nightstand2', 'NightStand_3', 'Criado-mudo com gaveta', '🗄️', 'quarto', 220],
    ['drawer', 'Drawer_1', 'Cômoda', '🧺', 'quarto', 450],
    ['drawer_tall', 'Drawer_4', 'Cômoda alta', '🧺', 'quarto', 600],
    ['desk', 'Desk', 'Escrivaninha', '✏️', 'quarto', 500],
    ['couch_small', 'Couch_Small2', 'Poltrona', '💺', 'sala', 500],
    ['couch_medium', 'Couch_Medium1', 'Sofá', '🛋️', 'sala', 900],
    ['couch_large', 'Couch_Large1', 'Sofá grande', '🛋️', 'sala', 1400],
    ['couch_l', 'Couch_L', 'Sofá em L', '🛋️', 'sala', 2200],
    ['sofa_classic', 'Sofa2', 'Sofá clássico', '🛋️', 'sala', 1200],
    ['table_small', 'Table_RoundSmall', 'Mesinha redonda', '⚪', 'sala', 350],
    ['chair', 'Chair_1', 'Cadeira', '🪑', 'sala', 150],
    ['chair2', 'Chair_3', 'Cadeira estofada', '🪑', 'sala', 180],
    ['bookshelf', 'Bookshelf', 'Estante', '📚', 'sala', 700],
    ['shelf', 'Shelf_Small1', 'Rack baixo', '📺', 'sala', 200],
    ['fireplace', 'Fireplace', 'Lareira', '🔥', 'sala', 2500],
    ['fridge', 'Kitchen_Fridge', 'Geladeira', '🧊', 'cozinha', 1200],
    ['oven', 'Kitchen_Oven', 'Fogão', '🍳', 'cozinha', 900],
    ['sink', 'Kitchen_Sink', 'Pia', '🚰', 'cozinha', 700],
    ['counter', 'Kitchen_2Drawers', 'Balcão', '🧰', 'cozinha', 400],
    ['cabinet', 'Kitchen_Cabinet1', 'Armário de cozinha', '🗃️', 'cozinha', 350],
    ['table_large', 'Table_RoundLarge', 'Mesa de jantar', '🍽️', 'cozinha', 600],
    ['stool', 'Stool', 'Banqueta', '🪑', 'cozinha', 120],
    ['trash', 'Trashcan_Cylindric', 'Lixeira', '🗑️', 'cozinha', 80],
    ['toilet', 'Bathroom_Toilet2', 'Vaso sanitário', '🚽', 'banheiro', 400],
    ['bath_sink', 'Bathroom_Sink', 'Pia do banheiro', '🪥', 'banheiro', 350],
    ['bathtub', 'Bathroom_Bathtub', 'Banheira', '🛁', 'banheiro', 1300],
    ['shower', 'Bathroom_Shower1', 'Box com chuveiro', '🚿', 'banheiro', 1000],
    ['washer', 'Bathroom_WashingMachine', 'Máquina de lavar', '🫧', 'banheiro', 900],
    ['carpet', 'Carpet_1', 'Tapete', '🟫', 'deco', 250, { floor: true }],
    ['carpet_big', 'Carpet_2', 'Tapete grande', '🟫', 'deco', 400, { floor: true }],
    ['carpet_round', 'Carpet_Round', 'Tapete redondo', '🟤', 'deco', 300, { floor: true }],
    ['plant_small', 'Houseplant_3', 'Plantinha', '🌱', 'deco', 100],
    ['plant', 'Houseplant_6', 'Vaso de planta', '🪴', 'deco', 200],
    ['plant_wide', 'Houseplant_7', 'Folhagem', '🌿', 'deco', 260],
    ['plant_big', 'Houseplant_8', 'Planta alta', '🌵', 'deco', 280],
    ['lamp_floor', 'Light_Floor1', 'Abajur de chão', '💡', 'luz', 250],
    ['lamp_small', 'Light_Floor3', 'Luminária pequena', '🕯️', 'luz', 180],
    ['lamp_stand', 'Light_Stand1', 'Luminária alta', '🏮', 'luz', 350],
    ['lamp_star', 'LampStar', 'Luminária de estrela', '🌟', 'luz', 0, { gift: true }]
];

export const RECANTO_FURNITURE = Object.fromEntries(FURNITURE.map(([id, model, name, emoji, cat, price, opts = {}]) => [id, {
    id, model, name, emoji, cat, price,
    floor: !!opts.floor,
    wardrobe: !!opts.wardrobe,
    gift: !!opts.gift
}]));
export const RECANTO_FURNITURE_IDS = Object.keys(RECANTO_FURNITURE);

// Casa num terreno: m = modelo atual, hs = modelos comprados para este terreno, it = móveis colocados (c = cores trocadas, recanto-house-dyes.js).
export const newHouseOnPlot = (m = 'casinha') => ({ k: 'house', m, hs: [m], it: [] });

const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);

// Limpa uma casa do save: só modelos e móveis que existem, dentro do piso do modelo atual.
// O que não couber vai para "Guardados" (furn). Sobreposição é conferida no jogo (conhece o tamanho dos modelos).
export const cleanHouseOnPlot = (raw, furn) => {
    const h = raw && typeof raw === 'object' ? raw : {};
    const hs = Array.isArray(h.hs) ? [...new Set(h.hs.filter(id => RECANTO_HOUSES[id]))] : [];
    const m = RECANTO_HOUSES[h.m] ? h.m : (hs[0] || 'casinha');
    if (!hs.includes(m)) hs.unshift(m);
    const house = RECANTO_HOUSES[m];
    const it = [];
    (Array.isArray(h.it) ? h.it : []).forEach(item => {
        if (!item || !RECANTO_FURNITURE[item.i]) return;
        const x = int(item.x, 0, house.w / HOUSE_CELL - 1), z = int(item.z, 0, house.d / HOUSE_CELL - 1), r = int(item.r, 0, 3);
        if (x === null || z === null || r === null || it.length >= HOUSE_MAX_ITEMS) { furn[item.i] = Math.min(99, (furn[item.i] || 0) + 1); return; }
        const c = cleanDye(item.i, item.c);
        it.push({ i: item.i, x, z, r, ...(c ? { c } : {}) });
    });
    // Planta mudada pelo casal, uma por modelo comprado (recanto-house-plan.js).
    const pl = {};
    if (h.pl && typeof h.pl === 'object') hs.forEach(id => { if (h.pl[id]) pl[id] = packPlan(readPlan(RECANTO_HOUSES[id], h.pl[id])); });
    return { k: 'house', m, hs, it, ...(Object.keys(pl).length ? { pl } : {}) };
};
export const cleanFurn = raw => {
    const out = {};
    if (raw && typeof raw === 'object') Object.entries(raw).forEach(([id, n]) => { if (RECANTO_FURNITURE[id] && Number.isInteger(n) && n > 0) out[id] = Math.min(99, n); });
    return out;
};
export const housesHaveWardrobe = plots => Object.values(plots || {}).some(p => p?.k === 'house' && p.it?.some(item => RECANTO_FURNITURE[item.i]?.wardrobe));
