// Recanto do Elo · caixa de venda da fazenda: o que dá para vender, por quanto, e a venda em si.
// O jogo e a fazenda ao vivo (recanto-live-farm.js) usam as mesmas regras.

import { RECANTO_CROPS } from './recanto.js';
import { productInfo } from './recanto-animals.js';

const SALE_KEY = /^(crop|prod):[a-z_]{1,40}$/;
const SALE_LINES = 60; // bem mais do que o catálogo tem

// Colheita ou produto com preço; null para o resto (sementes, ração, chave desconhecida).
export const saleInfo = key => {
    if (!SALE_KEY.test(key)) return null;
    const id = key.slice(5);
    const info = key.startsWith('prod:') ? productInfo(key) : Object.hasOwn(RECANTO_CROPS, id) ? RECANTO_CROPS[id] : null;
    return info?.sellPrice > 0 ? { name: info.name, emoji: info.emoji, price: info.sellPrice } : null;
};

const stock = (inv, key) => Math.max(0, Math.floor(Number(inv?.[key]) || 0));

export const saleList = inv => Object.keys(inv || {}).flatMap(key => {
    const info = saleInfo(key), n = stock(inv, key);
    return info && n > 0 ? [{ key, n, ...info }] : [];
});

// Lista [[chave, quantidade], ...] vinda da rede: devolve a lista limpa, ou null.
export const cleanSalePicks = picks => {
    if (!Array.isArray(picks) || picks.length < 1 || picks.length > SALE_LINES) return null;
    if (!picks.every(p => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && SALE_KEY.test(p[0])
        && Number.isInteger(p[1]) && p[1] > 0 && p[1] < 1e6)) return null;
    return new Set(picks.map(p => p[0])).size === picks.length ? picks.map(([key, n]) => [key, n]) : null;
};

// Vende na própria fazenda recebida. Sem picks, vende tudo. Se um item da lista não existe mais naquela quantidade,
// não vende nada e devolve null: a pessoa confere de novo.
export function sellItems(farm, picks = null) {
    const list = picks ? cleanSalePicks(picks) : saleList(farm.inv).map(i => [i.key, i.n]);
    if (!list?.length || !list.every(([key, n]) => saleInfo(key) && stock(farm.inv, key) >= n)) return null;
    let coins = 0, total = 0;
    for (const [key, n] of list) {
        const rest = stock(farm.inv, key) - n;
        if (rest > 0) farm.inv[key] = rest;
        else delete farm.inv[key];
        coins += saleInfo(key).price * n;
        total += n;
    }
    farm.coins += coins;
    farm.stats.earned += coins;
    return { coins, n: total };
}
