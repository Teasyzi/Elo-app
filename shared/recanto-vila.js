// Recanto do Elo · Akai Ville (bloco E3): regras da feira e do mural.
// Tudo sai do dia/semana (mesmo resultado em qualquer aparelho, igual para todo mundo, como os pedidos do dia).
// Prêmios em moedas da fazenda; nada aqui passa pelo Worker.

import { RECANTO_CROPS, recantoOrderDay, recantoSeedsForSeason, recantoWeekIndex } from './recanto.js';
import { RECANTO_PRODUCTS } from './recanto-animals.js';
import { cleanMission } from './recanto-vila-missoes.js';

export const VILA_NAME = 'Akai Ville';

// Moradores da Vila (E4). look: o rosto, o cabelo e as cores; a roupa de cada um vem do Blender (npc → models/elo/npc-<id>.glb).
// size: porte. tall: quanto o chapéu ou o coque passa da cabeça (o nome sobe junto). O dia deles está em recanto-vila-rotina.js.
export const RECANTO_VILLAGERS = [
    { id: 'lina', name: 'Lina', role: 'florista', emoji: '🌼', color: '#a855f7', size: 0.97, tall: 0.05, walkSpeed: 1.12, likes: ['crop:berries', 'crop:carrot'],
        look: { npc: 'lina', body: 'f', skin: '#c9875b', hair: 'braids', hairColor: '#38221d', topColor: '#a855f7', eyeColor: '#5b7a2e', lashes: 'on', freckles: 'many', blush: 'strong', mouth: 'open' } },
    { id: 'teo', name: 'Téo', role: 'padeiro', emoji: '🥖', color: '#eab308', size: 0.95, tall: 0.2, walkSpeed: 1.18, likes: ['crop:wheat', 'crop:rice'],
        look: { npc: 'teo', body: 'm', skin: '#edb98a', hair: 'short', hairColor: '#5b372a', topColor: '#eab308', facialHair: 'handlebar', facialHairColor: '#5b372a', eyeColor: '#98733c', blush: 'strong' } },
    { id: 'nami', name: 'Nami', role: 'pescadora', emoji: '🐟', color: '#0ea5e9', size: 0.95, tall: 0.1, walkSpeed: 1.02, likes: ['crop:rice', 'crop:berries'],
        look: { npc: 'nami', body: 'f', skin: '#edb98a', hair: 'bob', hairColor: '#26344a', topColor: '#0ea5e9', eyeColor: '#3979ad', mouth: 'serious', lashes: 'off' } },
    { id: 'ivo', name: 'Ivo', role: 'ferreiro', emoji: '🔨', color: '#64748b', size: 1.08, tall: 0, walkSpeed: 0.98, likes: ['crop:corn', 'crop:beet'],
        look: { npc: 'ivo', body: 'm', skin: '#9b5e3c', hair: 'mullet', hairColor: '#2e221d', topColor: '#64748b', facialHair: 'beardLong', facialHairColor: '#2e221d', browStyle: 'defined', eyeColor: '#2c1f1a', mouth: 'serious' } },
    { id: 'cora', name: 'Cora', role: 'estalajadeira', emoji: '🫖', color: '#c2416c', size: 1, tall: 0.1, walkSpeed: 1.08, likes: ['crop:lettuce', 'crop:mushroom'],
        look: { npc: 'cora', body: 'f', skin: '#f7d8c0', hair: 'bun', hairColor: '#a0523c', topColor: '#c2416c', glasses: 'glasses', glassesColor: '#b8863b', eyeColor: '#27715d', lips: '#b5485f', blush: 'soft' } }
];
export const RECANTO_VILLAGER_IDS = RECANTO_VILLAGERS.map(person => person.id);

export const seeded = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const shuffle = (list, rand) => {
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
// { w/p/c: mural, f/t/g/r: moradores (corações, dia da conversa, dia do presente, pedido), td/tc: dia e moedas ganhas nos minigames }
const emptyPeopleMap = value => Object.fromEntries(RECANTO_VILLAGER_IDS.map(id => [id, value]));
const missionMap = raw => Object.fromEntries(RECANTO_VILLAGER_IDS.map(id => [id, cleanMission(raw?.[id])]));
const safePeopleMap = (raw, fallback, min, max, parts = 1) => Object.fromEntries(RECANTO_VILLAGER_IDS.map(id => {
    const value = Number(raw?.[id]);
    return [id, Number.isFinite(value) ? Math.max(min, Math.min(max, Math.floor(value * parts) / parts)) : fallback];
}));
export const emptyVila = week => ({
    w: week, p: Array(RECANTO_MURAL_COUNT).fill(0), c: Array(RECANTO_MURAL_COUNT).fill(0),
    f: emptyPeopleMap(0), t: emptyPeopleMap(-1), g: emptyPeopleMap(-1), r: missionMap(null), td: -1, tc: 0
});
export const cleanVila = raw => {
    if (!raw || typeof raw !== 'object') return emptyVila(0);
    const list = (arr, max) => Array.from({ length: RECANTO_MURAL_COUNT }, (_, i) => Math.max(0, Math.min(max, Math.floor(Number(arr?.[i]) || 0))));
    return {
        w: Math.max(0, Math.floor(Number(raw.w) || 0)), p: list(raw.p, 999), c: list(raw.c, 1),
        f: safePeopleMap(raw.f, 0, 0, 5, 4), t: safePeopleMap(raw.t, -1, -1, 100000),
        g: safePeopleMap(raw.g, -1, -1, 100000), r: missionMap(raw.r),
        td: Number.isFinite(Number(raw.td)) ? Math.max(-1, Math.floor(Number(raw.td))) : -1,
        tc: Number.isFinite(Number(raw.tc)) ? Math.max(0, Math.min(200, Math.floor(Number(raw.tc)))) : 0
    };
};
