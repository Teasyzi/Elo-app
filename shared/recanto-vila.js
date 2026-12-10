// Recanto do Elo · Akai Ville (bloco E3): regras da feira e do mural.
// Tudo sai do dia/semana (mesmo resultado em qualquer aparelho, igual para todo mundo, como os pedidos do dia).
// Prêmios em moedas da fazenda; nada aqui passa pelo Worker.

import { RECANTO_CROPS, recantoOrderDay, recantoSeedsForSeason, recantoWeekIndex } from './recanto.js';
import { RECANTO_PRODUCTS } from './recanto-animals.js';

export const VILA_NAME = 'Akai Ville';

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
// { w: semana do mural, p: entregues de cada encomenda, c: prêmio recebido (0/1) }
export const emptyVila = week => ({ w: week, p: Array(RECANTO_MURAL_COUNT).fill(0), c: Array(RECANTO_MURAL_COUNT).fill(0) });
export const cleanVila = raw => {
    if (!raw || typeof raw !== 'object') return emptyVila(0);
    const list = (arr, max) => Array.from({ length: RECANTO_MURAL_COUNT }, (_, i) => Math.max(0, Math.min(max, Math.floor(Number(arr?.[i]) || 0))));
    return { w: Math.max(0, Math.floor(Number(raw.w) || 0)), p: list(raw.p, 999), c: list(raw.c, 1) };
};
