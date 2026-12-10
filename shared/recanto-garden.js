// Recanto do Elo · decoração externa do quintal (bloco E7).
// Usa apenas modelos já presentes em nature.glb; não baixa conteúdo adicional.

export const GARDEN_CELL = 0.5;
export const GARDEN_MAX_ITEMS = 100;

const DECOR = [
    ['wildflowers', 'Flower_4_Group', 'Flores silvestres', '🌼', 'flores', 120, 0.5, false],
    ['flower_patch', 'Flower_3_Group', 'Canteiro de flores', '🌷', 'flores', 160, 0.55, false],
    ['flower_bush', 'Bush_Common_Flowers', 'Arbusto florido', '🌺', 'plantas', 240, 0.9, true],
    ['fern', 'Fern_1', 'Samambaia', '🌿', 'plantas', 180, 0.8, false],
    ['big_plant', 'Plant_1_Big', 'Planta alta', '🪴', 'plantas', 260, 1.05, true],
    ['clover', 'Clover_1', 'Trevo', '🍀', 'flores', 80, 0.32, false],
    ['mushrooms', 'Mushroom_Common', 'Cogumelos', '🍄', 'flores', 110, 0.36, false],
    ['rock', 'Rock_Medium_2', 'Pedra decorativa', '🪨', 'pedras', 190, 0.75, true],
    ['pebbles', 'Pebble_Round_1', 'Pedrinhas', '⚪', 'caminhos', 60, 0.2, false],
    ['path_small', 'RockPath_Round_Small_1', 'Passo de pedra', '🪨', 'caminhos', 100, 0.32, false],
    ['path_wide', 'RockPath_Round_Wide', 'Pedra larga de caminho', '🪨', 'caminhos', 150, 0.44, false]
];

export const RECANTO_GARDEN_DECOR = Object.fromEntries(DECOR.map(([id, model, name, emoji, cat, price, height, solid]) => [id, {
    id, model, name, emoji, cat, price, height, solid
}]));
export const RECANTO_GARDEN_DECOR_IDS = Object.keys(RECANTO_GARDEN_DECOR);
export const RECANTO_GARDEN_CATEGORIES = [
    ['flores', 'Flores', '🌼'], ['plantas', 'Plantas', '🌿'], ['pedras', 'Pedras', '🪨'], ['caminhos', 'Caminhos', '🪨']
];

export const emptyGarden = () => ({ items: [], stock: {} });

export const cleanGarden = raw => {
    const source = raw && typeof raw === 'object' ? raw : {};
    const items = [];
    (Array.isArray(source.items) ? source.items : []).forEach(item => {
        if (!item || !RECANTO_GARDEN_DECOR[item.i] || items.length >= GARDEN_MAX_ITEMS) return;
        if (!Number.isInteger(item.x) || item.x < -46 || item.x > 46) return;
        if (!Number.isInteger(item.z) || item.z < -46 || item.z > 46) return;
        if (!Number.isInteger(item.r) || item.r < 0 || item.r > 3) return;
        items.push({ i: item.i, x: item.x, z: item.z, r: item.r });
    });
    const stock = {};
    if (source.stock && typeof source.stock === 'object') Object.entries(source.stock).forEach(([id, count]) => {
        if (!RECANTO_GARDEN_DECOR[id] || !Number.isInteger(count) || count <= 0) return;
        stock[id] = Math.min(99, count);
    });
    return { items, stock };
};
