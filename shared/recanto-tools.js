// Recanto do Elo, bloco C4: ferramentas que melhoram (compradas na bancada do Celeiro aberto).
// Cada nível muda a área da ação: 'one' (1 quadrado), 'line' (3 em linha, para onde a pessoa olha), 'square' (3×3).

export const RECANTO_TOOLS = {
    hoe: {
        id: 'hoe', name: 'Enxada', emoji: '⛏️', action: 'till',
        levels: [
            { name: 'de madeira', area: 'one', cost: 3 },
            { name: 'de ferro', area: 'line', cost: 2, price: 1500 },
            { name: 'de ouro', area: 'square', cost: 1.5, price: 6000 }
        ]
    },
    can: {
        id: 'can', name: 'Regador', emoji: '🚿', action: 'water',
        levels: [
            { name: 'pequeno', area: 'one', water: 20 },
            { name: 'médio', area: 'line', water: 40, price: 1200 },
            { name: 'grande', area: 'square', water: 80, price: 5000 }
        ]
    },
    seeder: {
        id: 'seeder', name: 'Semeadeira', emoji: '🌱', action: 'plant',
        levels: [
            { name: 'na mão', area: 'one' },
            { name: 'de empurrar', area: 'square', price: 2500 }
        ]
    },
    sickle: {
        id: 'sickle', name: 'Foice', emoji: '🌾', action: 'harvest',
        levels: [
            { name: 'na mão', area: 'one' },
            { name: 'afiada', area: 'square', price: 2000 }
        ]
    }
};
export const RECANTO_TOOL_IDS = Object.keys(RECANTO_TOOLS);
export const RECANTO_WATER_ABS_MAX = 80;

export const AREA_TEXT = { one: '1 quadrado', line: '3 em linha', square: '3×3' };

export const toolLevel = (state, id) => {
    const max = RECANTO_TOOLS[id].levels.length - 1;
    return Math.max(0, Math.min(max, state?.tools?.[id] | 0));
};
export const toolNow = (state, id) => RECANTO_TOOLS[id].levels[toolLevel(state, id)];
export const waterMax = state => toolNow(state, 'can').water;

// Quadrados que a ferramenta alcança a partir do quadrado mirado (i, j) e da direção (dx, dz) da pessoa.
export const toolCells = (area, i, j, dx = 0, dz = 1) => {
    if (area === 'square') {
        const out = [{ i, j }];
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) out.push({ i: i + di, j: j + dj });
        return out;
    }
    if (area === 'line') {
        const [si, sj] = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz) || 1];
        return [0, 1, 2].map(k => ({ i: i + si * k, j: j + sj * k }));
    }
    return [{ i, j }];
};

export const cleanTools = raw => {
    const out = {};
    RECANTO_TOOL_IDS.forEach(id => {
        const lv = raw && typeof raw === 'object' ? raw[id] | 0 : 0;
        if (lv > 0) out[id] = Math.min(RECANTO_TOOLS[id].levels.length - 1, lv);
    });
    return out;
};
