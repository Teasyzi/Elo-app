// Recanto do Elo · Akai Ville (bloco E3): regras da feira e do mural.
// Tudo sai do dia/semana (mesmo resultado em qualquer aparelho, igual para todo mundo, como os pedidos do dia).
// Prêmios em moedas da fazenda; nada aqui passa pelo Worker.

import { RECANTO_CROPS, recantoOrderDay, recantoSeedsForSeason, recantoWeekIndex } from './recanto.js';
import { RECANTO_PRODUCTS } from './recanto-animals.js';

export const VILA_NAME = 'Akai Ville';

// Moradores da Vila (E4). Aparências usam as mesmas cabeças, roupas e paleta do personagem 3D.
// spots: onde cada um fica de manhã, à tarde, no começo da noite e de madrugada (fogueira da praça). Eles andam em
// linha reta de um para o outro, então o caminho não pode cruzar prédio; e longe (1,9 m) da feira, do mural, do píer
// e dos outros pontos de ação, senão "Falar com…" toma o lugar da ação de lá.
export const RECANTO_VILLAGERS = [
    { id: 'lina', name: 'Lina', role: 'florista', emoji: '🌼', body: 'f', skin: '#c9875b', hair: 'long', hairColor: '#38221d', top: 'dress', topColor: '#a855f7', walkSpeed: 1.12, likes: ['crop:berries', 'crop:carrot'], spots: [[5.6, 7.2], [6.4, 4.4], [4.4, 4.6], [1.5, 3.7]], greetings: ['As flores da praça estão mais bonitas hoje.', 'Trouxe umas sementes novas para o jardim.', 'Ainda tem um lugar quentinho perto da fogueira.'] },
    { id: 'teo', name: 'Téo', role: 'padeiro', emoji: '🥖', body: 'm', skin: '#edb98a', hair: 'short', hairColor: '#5b372a', top: 'tshirt', topColor: '#eab308', walkSpeed: 1.18, likes: ['crop:wheat', 'crop:rice'], spots: [[5.2, -1.6], [2.6, -2.4], [3.9, -0.6], [1.75, 0.5]], greetings: ['O forno acordou antes de mim hoje.', 'Um pão quentinho resolve qualquer tarde.', 'A praça fica bonita quando as lanternas acendem.'] },
    { id: 'nami', name: 'Nami', role: 'pescadora', emoji: '🐟', body: 'f', skin: '#edb98a', hair: 'bun', hairColor: '#26344a', top: 'tshirt', topColor: '#0ea5e9', walkSpeed: 1.02, likes: ['crop:rice', 'crop:berries'], spots: [[-5, 12.4], [-5.6, 10], [-3.6, 7.6], [0, 4.3]], greetings: ['A água está calma. Dia bom para pescar.', 'Ouvi um barulho diferente vindo do lago.', 'Amanhã quero chegar ao píer bem cedinho.'] },
    { id: 'ivo', name: 'Ivo', role: 'ferreiro', emoji: '🔨', body: 'm', skin: '#9b5e3c', hair: 'short', hairColor: '#211a18', facialHair: 'beard', facialHairColor: '#211a18', top: 'hoodie', topColor: '#64748b', walkSpeed: 0.98, likes: ['crop:corn', 'crop:beet'], spots: [[-8.6, 6.6], [-9, 3.4], [-5.6, 4], [-1.5, 3.7]], greetings: ['A bigorna está quieta. Hora de uma pausa.', 'Ferramenta bem cuidada dura muitas estações.', 'O trabalho pode esperar até depois do jantar.'] },
    { id: 'cora', name: 'Cora', role: 'estalajadeira', emoji: '🫖', body: 'f', skin: '#f7d8c0', hair: 'bob', hairColor: '#a0523c', top: 'blazer', topColor: '#c2416c', glasses: 'glasses', glassesColor: '#713f2a', walkSpeed: 1.08, likes: ['crop:lettuce', 'crop:mushroom'], spots: [[-2.6, -5], [-3, -2.6], [-3.6, -0.6], [-1.75, 0.5]], greetings: ['Deixei a chaleira pronta para quem chegar.', 'Tenho uma história nova para contar na estalagem.', 'Pode descansar um pouco. A noite está tranquila.'] }
];
// Parte do dia dos moradores (índice em "spots"): manhã 6–12h, tarde 12–18h, começo da noite 18–22h e
// noite 22–6h, quando todos ficam em volta da fogueira da praça. Ninguém some: dá para falar a qualquer hora.
export const RECANTO_VILLAGER_NIGHT = 3;
export const recantoVillagerSlot = hour => (hour >= 22 || hour < 6 ? RECANTO_VILLAGER_NIGHT : hour < 12 ? 0 : hour < 18 ? 1 : 2);
export const RECANTO_VILLAGER_IDS = RECANTO_VILLAGERS.map(person => person.id);

export const recantoVillagerRequest = (id, week) => {
    const personIndex = RECANTO_VILLAGERS.findIndex(person => person.id === id);
    if (personIndex < 0) return null;
    const crops = recantoSeedsForSeason(week % 4);
    const cropId = crops[(week * 2 + personIndex * 3) % crops.length] || 'wheat';
    const crop = RECANTO_CROPS[cropId];
    const goal = crop.sellPrice <= 15 ? 6 : crop.sellPrice <= 45 ? 4 : crop.sellPrice <= 100 ? 3 : 2;
    return {
        key: `crop:${cropId}`, goal, emoji: crop.emoji, name: crop.name,
        reward: Math.max(60, Math.round(goal * crop.sellPrice * 1.25 / 5) * 5)
    };
};

const seeded = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (list, rand) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
};

// ---------- Feira: preço do dia ----------
// Todo dia (meia-noite de Brasília), 2 itens pagam mais (+20% a +40%) e 1 paga menos (−20%). O resto paga
// o mesmo que a caixa de venda da fazenda. Itens: culturas (sem as rápidas do começo) e produtos dos animais.
const FEIRA_ITEMS = () => [
    ...Object.keys(RECANTO_CROPS).filter(id => !RECANTO_CROPS[id].starter).map(id => `crop:${id}`),
    ...Object.keys(RECANTO_PRODUCTS).map(id => `prod:${id}`)
];
export const recantoFeiraDay = (now = Date.now()) => recantoOrderDay(now);
export const recantoFeiraDeals = (day) => {
    const rand = seeded(day * 104729 + 7);
    const [up1, up2, down] = shuffle(FEIRA_ITEMS(), rand);
    const bonus = () => 1.2 + Math.round(rand() * 4) * 0.05; // 1,20 … 1,40
    return { [up1]: bonus(), [up2]: bonus(), [down]: 0.8 };
};
// Preço na feira de um item (chave do inventário, ex.: "crop:corn", "prod:egg_gold"), a partir do preço normal.
export const recantoFeiraPrice = (key, basePrice, day) => {
    const deals = recantoFeiraDeals(day);
    const plain = String(key).replace(/_gold$/, '');
    return Math.max(1, Math.round(basePrice * (deals[plain] || 1)));
};

// ---------- Mural: encomendas da semana ----------
// 3 encomendas por semana (vira na segunda 00:00 de Brasília, com a estação e a loja de skins), maiores
// que os pedidos do dia. Dá para entregar aos poucos; o prêmio vem ao completar.
export const RECANTO_MURAL_COUNT = 3;
export const recantoMuralWeek = (now = Date.now()) => recantoWeekIndex(now);
export const recantoMuralOrders = week => {
    const rand = seeded(week * 7907 + 3);
    const season = week % 4; // a estação muda junto com a semana (recantoSeasonIndex)
    const crops = shuffle(recantoSeedsForSeason(season).filter(id => !RECANTO_CROPS[id].starter), rand);
    const products = shuffle(['egg', 'milk', 'mayo', 'cheese'].filter(id => RECANTO_PRODUCTS[id]), rand);
    const pick = [crops[0], crops[1] || crops[0], null];
    return pick.map(cropId => {
        if (cropId) {
            const c = RECANTO_CROPS[cropId];
            const goal = c.growMs <= 2 * 3600e3 ? 12 + Math.floor(rand() * 5) : c.growMs <= 6 * 3600e3 ? 8 + Math.floor(rand() * 5) : 4 + Math.floor(rand() * 3);
            return { key: `crop:${cropId}`, goal, emoji: c.emoji, name: c.name, reward: Math.round(goal * c.sellPrice * 1.6 / 10) * 10 };
        }
        // A terceira pede algo dos animais (se a pessoa ainda não tem, as outras duas continuam valendo).
        const p = RECANTO_PRODUCTS[products[0]];
        const goal = p.sellPrice >= 300 ? 2 : p.sellPrice >= 120 ? 3 : 6;
        return { key: `prod:${p.id}`, goal, emoji: p.emoji, name: p.name, reward: Math.round(goal * p.sellPrice * 1.6 / 10) * 10 };
    });
};

// ---------- Estado salvo (campo `vila` da fazenda) ----------
// { w/p/c: mural, f/t/g/r: moradores, td/tc: dia e moedas ganhas nos minigames }
const emptyPeopleMap = value => Object.fromEntries(RECANTO_VILLAGER_IDS.map(id => [id, value]));
const safePeopleMap = (raw, fallback, min, max) => Object.fromEntries(RECANTO_VILLAGER_IDS.map(id => {
    const value = Number(raw?.[id]);
    return [id, Number.isFinite(value) ? Math.max(min, Math.min(max, Math.floor(value))) : fallback];
}));
export const emptyVila = week => ({
    w: week, p: Array(RECANTO_MURAL_COUNT).fill(0), c: Array(RECANTO_MURAL_COUNT).fill(0),
    f: emptyPeopleMap(0), t: emptyPeopleMap(-1), g: emptyPeopleMap(-1), r: emptyPeopleMap(-1), td: -1, tc: 0
});
export const cleanVila = raw => {
    if (!raw || typeof raw !== 'object') return emptyVila(0);
    const list = (arr, max) => Array.from({ length: RECANTO_MURAL_COUNT }, (_, i) => Math.max(0, Math.min(max, Math.floor(Number(arr?.[i]) || 0))));
    return {
        w: Math.max(0, Math.floor(Number(raw.w) || 0)), p: list(raw.p, 999), c: list(raw.c, 1),
        f: safePeopleMap(raw.f, 0, 0, 5), t: safePeopleMap(raw.t, -1, -1, 100000),
        g: safePeopleMap(raw.g, -1, -1, 100000), r: safePeopleMap(raw.r, -1, -1, 100000),
        td: Number.isFinite(Number(raw.td)) ? Math.max(-1, Math.floor(Number(raw.td))) : -1,
        tc: Number.isFinite(Number(raw.tc)) ? Math.max(0, Math.min(200, Math.floor(Number(raw.tc)))) : 0
    };
};
