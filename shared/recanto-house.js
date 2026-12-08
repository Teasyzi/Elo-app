// Recanto do Elo · casa por dentro (Fase 2, bloco C2).
// Modelos de casa (compráveis, cada um maior), móveis (compráveis, colocados num piso quadriculado)
// e o guarda-roupa, que é um móvel: as skins só abrem perto dele, dentro de casa.
// Pagos com as moedas da fazenda (save.coins), como sementes e skins: nada passa pelo Worker.

export const HOUSE_CELL = 0.5;           // lado de um quadradinho do piso
export const HOUSE_MODEL_SCALE = 0.45;   // escala padrão dos modelos do pacote (porta 4,2 → 1,9)
export const HOUSE_WALL_HEIGHT = 2.4;
export const HOUSE_MAX_ITEMS = 80;
export const HOUSE_DOOR_WIDTH = 1.3;

// Cômodos: retângulos com o tipo de piso. Paredes internas: segmentos retos com vãos [posição, largura].
// Coordenadas da casa por dentro, com o centro em (0, 0); a porta de entrada fica na parede da frente (z = +d/2).
export const RECANTO_HOUSES = {
    casinha: {
        name: 'Casinha', emoji: '🏡', price: 0, w: 6, d: 5, doorX: 0,
        desc: '1 cômodo para começar.',
        rooms: [{ name: 'Casa', x0: -3, z0: -2.5, x1: 3, z1: 2.5, floor: 'wood' }],
        walls: [],
        windows: [[-1.5, 'back'], [1.5, 'back']],
        ext: { w: 3.4, d: 2.8, h: 2.2, wall: '#f6e7d4', roof: '#e0705e' }
    },
    chale: {
        name: 'Chalé', emoji: '🛖', price: 5000, w: 9, d: 6, doorX: -1.8,
        desc: 'Sala e quarto.',
        rooms: [
            { name: 'Sala', x0: -4.5, z0: -3, x1: 1, z1: 3, floor: 'wood' },
            { name: 'Quarto', x0: 1, z0: -3, x1: 4.5, z1: 3, floor: 'rose' }
        ],
        walls: [{ x0: 1, z0: -3, x1: 1, z1: 3, gaps: [[0.9, 1.2]] }],
        windows: [[-3, 'back'], [2.8, 'back'], [-1, 'left']],
        ext: { w: 4.4, d: 3.2, h: 2.3, wall: '#fde8c8', roof: '#b45309' }
    },
    campo: {
        name: 'Casa de campo', emoji: '🏠', price: 15000, w: 12, d: 9, doorX: -2.5,
        desc: 'Sala, cozinha, quarto e banheiro.',
        rooms: [
            { name: 'Sala', x0: -6, z0: 0.5, x1: 1, z1: 4.5, floor: 'wood' },
            { name: 'Cozinha', x0: 1, z0: 0.5, x1: 6, z1: 4.5, floor: 'tile' },
            { name: 'Quarto', x0: -6, z0: -4.5, x1: 1, z1: 0.5, floor: 'rose' },
            { name: 'Banheiro', x0: 1, z0: -4.5, x1: 6, z1: 0.5, floor: 'aqua' }
        ],
        walls: [
            { x0: -6, z0: 0.5, x1: 6, z1: 0.5, gaps: [[-2.5, 1.2], [3.5, 1.2]] },
            { x0: 1, z0: -4.5, x1: 1, z1: 4.5, gaps: [[2.5, 1.2]] }
        ],
        windows: [[-4, 'back'], [3.5, 'back'], [-2, 'left'], [2.5, 'right']],
        ext: { w: 5.2, d: 3.8, h: 2.4, wall: '#e0f2fe', roof: '#475569' }
    },
    casarao: {
        name: 'Casarão', emoji: '🏰', price: 40000, w: 15, d: 11, doorX: -2.5,
        desc: 'Sala grande, cozinha, 2 quartos e banheiro.',
        rooms: [
            { name: 'Sala', x0: -7.5, z0: 0, x1: 2.5, z1: 5.5, floor: 'wood' },
            { name: 'Cozinha', x0: 2.5, z0: 0, x1: 7.5, z1: 5.5, floor: 'tile' },
            { name: 'Quarto', x0: -7.5, z0: -5.5, x1: -2.5, z1: 0, floor: 'rose' },
            { name: 'Banheiro', x0: -2.5, z0: -5.5, x1: 2.5, z1: 0, floor: 'aqua' },
            { name: 'Quarto 2', x0: 2.5, z0: -5.5, x1: 7.5, z1: 0, floor: 'lilac' }
        ],
        walls: [
            { x0: -7.5, z0: 0, x1: 7.5, z1: 0, gaps: [[-5, 1.2], [0, 1.2], [5, 1.2]] },
            { x0: -2.5, z0: -5.5, x1: -2.5, z1: 0, gaps: [] },
            { x0: 2.5, z0: -5.5, x1: 2.5, z1: 5.5, gaps: [[2.75, 1.2]] }
        ],
        windows: [[-5, 'back'], [0, 'back'], [5, 'back'], [-2.5, 'left'], [3, 'left'], [-2.5, 'right'], [3, 'right']],
        ext: { w: 6, d: 4.4, h: 2.8, wall: '#fef3c7', roof: '#7c2d12' }
    }
};
export const RECANTO_HOUSE_IDS = Object.keys(RECANTO_HOUSES);

export const HOUSE_FURNITURE_CATEGORIES = [
    ['quarto', 'Quarto', '🛏️'], ['sala', 'Sala', '🛋️'], ['cozinha', 'Cozinha', '🍳'],
    ['banheiro', 'Banheiro', '🛁'], ['deco', 'Decoração', '🪴'], ['luz', 'Luz', '💡']
];

// [id, modelo, nome, emoji, categoria, preço, opções]
// opções: scale (troca a escala padrão), floor (tapete: não bloqueia e pode ficar por baixo), wardrobe.
const FURNITURE = [
    ['wardrobe', 'Closet', 'Guarda-roupa', '👕', 'quarto', 1500, { scale: 0.62, wardrobe: true }],
    ['bed_single', 'Bed_Single', 'Cama de solteiro', '🛏️', 'quarto', 400],
    ['bed_double', 'BedDouble', 'Cama de casal', '🛏️', 'quarto', 900],
    ['bed_king', 'Bed_King', 'Cama king', '👑', 'quarto', 1500],
    ['bed_bunk', 'Bed_Bunk', 'Beliche', '🪜', 'quarto', 1000],
    ['nightstand', 'NightStand_1', 'Criado-mudo', '🗄️', 'quarto', 180],
    ['nightstand2', 'NightStand_3', 'Criado-mudo com gaveta', '🗄️', 'quarto', 220],
    ['drawer', 'Drawer_1', 'Cômoda', '🧺', 'quarto', 450],
    ['drawer_tall', 'Drawer_4', 'Cômoda alta', '🧺', 'quarto', 600],
    ['desk', 'Desk', 'Escrivaninha', '✏️', 'quarto', 500, { scale: 0.8 }],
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
    ['lamp_stand', 'Light_Stand1', 'Luminária alta', '🏮', 'luz', 350]
];

export const RECANTO_FURNITURE = Object.fromEntries(FURNITURE.map(([id, model, name, emoji, cat, price, opts = {}]) => [id, {
    id, model, name, emoji, cat, price,
    scale: opts.scale || HOUSE_MODEL_SCALE,
    floor: !!opts.floor,
    wardrobe: !!opts.wardrobe
}]));
export const RECANTO_FURNITURE_IDS = Object.keys(RECANTO_FURNITURE);

// Casa nova: a Casinha, vazia.
export const newHouseState = () => ({ m: 'casinha', hs: ['casinha'], it: [], st: {} });

const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);

// Limpa o que veio do save: só casas e móveis que existem, dentro do piso da casa atual.
// (Sobreposição é conferida no jogo, que conhece o tamanho de cada modelo.)
export const cleanHouse = raw => {
    const h = raw && typeof raw === 'object' ? raw : {};
    const hs = Array.isArray(h.hs) ? [...new Set(h.hs.filter(id => RECANTO_HOUSES[id]))] : [];
    if (!hs.includes('casinha')) hs.unshift('casinha');
    const m = RECANTO_HOUSES[h.m] && hs.includes(h.m) ? h.m : 'casinha';
    const house = RECANTO_HOUSES[m];
    const st = {};
    if (h.st && typeof h.st === 'object') {
        Object.entries(h.st).forEach(([id, n]) => { if (RECANTO_FURNITURE[id] && Number.isInteger(n) && n > 0) st[id] = Math.min(99, n); });
    }
    const it = [];
    (Array.isArray(h.it) ? h.it : []).forEach(item => {
        if (!item || !RECANTO_FURNITURE[item.i]) return;
        const x = int(item.x, 0, house.w / HOUSE_CELL - 1), z = int(item.z, 0, house.d / HOUSE_CELL - 1), r = int(item.r, 0, 3);
        if (x === null || z === null || r === null || it.length >= HOUSE_MAX_ITEMS) { st[item.i] = Math.min(99, (st[item.i] || 0) + 1); return; }
        it.push({ i: item.i, x, z, r });
    });
    return { m, hs, it, st };
};

export const houseHasWardrobe = house => !!house?.it?.some(item => RECANTO_FURNITURE[item.i]?.wardrobe);
export const houseOwnsFurniture = (house, id) => (house?.st?.[id] || 0) > 0 || !!house?.it?.some(item => item.i === id);
