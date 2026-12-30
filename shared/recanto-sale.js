// Recanto do Elo · caixa de venda da fazenda: o que dá para vender, por quanto, e a venda em si.
// O jogo e a fazenda ao vivo (recanto-live-farm.js) usam as mesmas regras.

import { RECANTO_CROPS } from './recanto.js';
import { productInfo } from './recanto-animals.js';
import { catchTotal, fishOfKey, readCatch, takeCatch } from './recanto-fishing.js';
import { dishOf } from './recanto-cozinha.js';

const SALE_KEY = /^((crop|prod):[a-z_]{1,40}|item:peixe_[a-z]{1,20}|item:prato_[a-z]{1,20}(_bom)?)$/;
const SALE_LINES = 60; // bem mais do que o catálogo tem

const stock = (inv, key) => {
    const fish = fishOfKey(key);
    return fish ? readCatch(inv, fish.id).n : Math.max(0, Math.floor(Number(inv?.[key]) || 0));
};

// Colheita, produto, peixe ou prato com preço; null para o resto (sementes, ração, chave desconhecida).
// Peixe vale pelo tamanho: o preço é a média dos que estão no cesto (inv), e saleTotal dá a soma certa.
export const saleInfo = (key, inv = null) => {
    if (!SALE_KEY.test(key)) return null;
    const id = key.slice(5), fish = fishOfKey(key);
    if (fish) { const { n, sum } = readCatch(inv, fish.id); return { fish: true, name: fish.name, emoji: fish.emoji, price: n ? Math.round(sum / n) : fish.prize }; }
    const info = key.startsWith('prod:') ? productInfo(key) : key.startsWith('crop:') && Object.hasOwn(RECANTO_CROPS, id) ? RECANTO_CROPS[id] : dishOf(key);
    return info?.sellPrice > 0 ? { name: info.name, emoji: info.emoji, price: info.sellPrice } : null;
};
export const saleTotal = (inv, key, n) => { const fish = fishOfKey(key); return fish ? catchTotal(inv, fish.id, n) : (saleInfo(key)?.price || 0) * n; };

export const saleList = inv => Object.keys(inv || {}).flatMap(key => {
    const info = saleInfo(key, inv), n = stock(inv, key);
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
        const fish = fishOfKey(key);
        if (fish) coins += takeCatch(farm.inv, fish.id, n);
        else {
            coins += saleInfo(key).price * n;
            const rest = stock(farm.inv, key) - n;
            if (rest > 0) farm.inv[key] = rest;
            else delete farm.inv[key];
        }
        total += n;
    }
    farm.coins += coins;
    farm.stats.earned += coins;
    return { coins, n: total };
}
