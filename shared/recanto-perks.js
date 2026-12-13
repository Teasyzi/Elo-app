// Recanto do Elo · melhorias permanentes e equipamentos da loja (bloco 1 de docs/PLANO-RECANTO-VIVO.md).
// Regras puras: o jogo, a limpeza do save e os testes usam as mesmas. Tudo com moedas da fazenda; nada passa pelo Worker.
// No save: `perks` (nível de cada melhoria) e `gear` (estufa e pomar), gravados só depois da primeira compra.
// O aspersor e o adubo da sorte ficam no próprio quadrado da plantação (tiles: s e f).

import { RECANTO_CROPS, RECANTO_CROP_IDS, RECANTO_ENERGY_MAX } from './recanto.js';

const HOUR = 60 * 60 * 1000;

// ---------- Melhorias: 5 níveis cada, para sempre ----------
export const PERK_PRICES = [500, 1200, 2500, 5000, 9000];
export const PERK_MAX = PERK_PRICES.length;
// per: quanto cada nível soma (em %, menos no Fôlego, que é em pontos de energia).
// Companhia e Terra boa somam entre si, sem multiplicar: no máximo +35% de crescimento.
export const RECANTO_PERKS = {
    company: { id: 'company', name: 'Companhia', icon: 'ph-hand-heart', per: 3, text: 'Perto da plantação ela cresce mais rápido: +1% por minuto que você fica.', effect: n => `até +${n}%` },
    soil: { id: 'soil', name: 'Terra boa', icon: 'ph-plant', per: 4, text: 'Tudo o que você planta cresce mais rápido, sempre.', effect: n => `+${n}%` },
    legs: { id: 'legs', name: 'Pernas ligeiras', icon: 'ph-person-simple-run', per: 4, text: 'Você anda e corre mais rápido.', effect: n => `+${n}%` },
    breath: { id: 'breath', name: 'Fôlego', icon: 'ph-lightning', per: 10, text: 'Cabe mais energia na barra, que continua enchendo em 2 horas.', effect: n => `+${n}` },
    hands: { id: 'hands', name: 'Mão boa', icon: 'ph-basket', per: 2, text: 'Chance de cada pé render em dobro na colheita.', effect: n => `${n}% de chance` },
    talk: { id: 'talk', name: 'Boa de conversa', icon: 'ph-chat-circle-dots', per: 2, text: 'A feira de Akai Ville paga mais pelo que você leva.', effect: n => `+${n}%` }
};
export const RECANTO_PERK_IDS = Object.keys(RECANTO_PERKS);
export const perkLevel = (state, id) => Math.max(0, Math.min(PERK_MAX, Math.floor(Number(state?.perks?.[id]) || 0)));
export const perkValue = (state, id) => perkLevel(state, id) * RECANTO_PERKS[id].per;
export const perkNextPrice = (state, id) => PERK_PRICES[perkLevel(state, id)] ?? null; // null = já no máximo

export const energyMax = state => RECANTO_ENERGY_MAX + perkValue(state, 'breath');
export const soilBoost = state => 1 + perkValue(state, 'soil') / 100;
export const walkBoost = state => 1 + perkValue(state, 'legs') / 100;
export const feiraBoost = state => 1 + perkValue(state, 'talk') / 100;

// Companhia: sobe 1% por minuto perto da plantação, até o teto do nível, e desce 3× mais rápido longe dela.
export const COMPANY_RANGE = 3.5; // metros até a borda da plantação
export const companyStep = (value, cap, near, seconds) => Math.max(0, Math.min(cap, value + (near ? seconds : -3 * seconds) / 60));
// Quanto adiantar a rega (ms) para o pé ganhar `percent`% de crescimento durante `ms`. Divide pela Terra boa
// porque ela já acelera o tempo todo: assim as duas somam.
export const companyShift = (ms, percent, state) => ms * percent / 100 / soilBoost(state);

// ---------- Adubo da sorte (marca f: 2 no quadrado; f: 1 é o adubo comum) ----------
export const RECANTO_LUCKY = { key: 'item:adubo_sorte', name: 'Adubo da sorte', emoji: '🍀', price: 25, chance: 0.25 };
// Chance de um pé render em dobro.
export const doubleChance = (state, tile) => perkValue(state, 'hands') / 100 + (tile?.f === 2 ? RECANTO_LUCKY.chance : 0);

// ---------- Semente surpresa: sorteada entre as de outras estações ----------
export const RECANTO_SURPRISE = { name: 'Semente surpresa', emoji: '🎁', price: 40 };
export const otherSeasonSeeds = season => RECANTO_CROP_IDS.filter(id => !RECANTO_CROPS[id].seasons.includes(season));
export const surpriseSeed = (season, random = Math.random) => {
    const list = otherSeasonSeeds(season);
    return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
};

// ---------- Aspersor (marca s: 1 no quadrado; d = dia, n = regas usadas) ----------
// Rega sozinho os 8 quadrados em volta, sem energia nem água do regador.
export const RECANTO_SPRINKLER = { key: 'item:aspersor', name: 'Aspersor', emoji: '💦', price: 1800, perDay: 24 };
export const sprinklerLeft = (tile, day) => (tile?.s ? RECANTO_SPRINKLER.perDay - (tile.d === day ? tile.n || 0 : 0) : 0);
// Rega o que está plantado e seco em volta de cada aspersor. Muda os quadrados e devolve o que foi regado.
export const runSprinklers = (tiles, now, day) => {
    const done = [];
    Object.entries(tiles).forEach(([key, t]) => {
        let left = sprinklerLeft(t, day);
        if (left <= 0) return;
        const [i, j] = key.split(',').map(Number);
        const cells = [];
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const near = (di || dj) && tiles[`${i + di},${j + dj}`];
            if (!near || !near.c || near.w || left <= 0) continue;
            near.w = now;
            left--;
            cells.push({ i: i + di, j: j + dj });
        }
        if (!cells.length) return;
        t.n = RECANTO_SPRINKLER.perDay - left;
        t.d = day;
        done.push({ i, j, cells });
    });
    return done;
};

// ---------- Estufa: 6 quadrados cobertos, a leste da plantação ----------
export const RECANTO_GREENHOUSE = { name: 'Estufa', emoji: '🏡', price: 9000, field: { i0: 15, j0: 8, i1: 17, j1: 9 }, seedsPerDay: 12 };
export const hasGreenhouse = state => state?.gear?.gh === 1;
// Sementes de outras estações que a estufa ainda vende hoje.
export const greenhouseSeedsLeft = (state, day) => (hasGreenhouse(state) ? Math.max(0, RECANTO_GREENHOUSE.seedsPerDay - (state.gear.gd === day ? state.gear.gn || 0 : 0)) : 0);

// ---------- Pomar: quatro lugares fixos ao sul da loja, um pé de cada fruta ----------
export const RECANTO_TREE = { price: 1200, fruitMs: 12 * HOUR, fruits: 3 };
export const RECANTO_TREES = {
    apple: { id: 'apple', name: 'Macieira', emoji: '🍎', x: -8.6, z: 11.6 },
    orange: { id: 'orange', name: 'Laranjeira', emoji: '🍊', x: -5, z: 11.6 },
    cherry: { id: 'cherry', name: 'Cerejeira', emoji: '🍒', x: -8.6, z: 15.4 },
    pear: { id: 'pear', name: 'Pereira', emoji: '🍐', x: -5, z: 15.4 }
};
export const RECANTO_TREE_IDS = Object.keys(RECANTO_TREES);
export const RECANTO_ORCHARD_SIGN = { x: -6.8, z: 9.6 };
// Cada pé guarda t = plantado em, h = última colheita. A fruta começa a contar do mais novo dos dois.
export const treeOf = (state, id) => state?.gear?.tr?.[id] || null;
export const treeProgress = (tree, now, speed = 1) => (tree ? Math.max(0, Math.min(1, (now - Math.max(tree.t || 0, tree.h || 0)) * speed / RECANTO_TREE.fruitMs)) : 0);
// Tamanho da árvore: muda pequena que termina de crescer junto com a primeira fruta.
export const treeSize = (tree, now, speed = 1) => (!tree ? 0 : tree.h ? 1 : 0.42 + 0.58 * Math.max(0, Math.min(1, (now - tree.t) * speed / RECANTO_TREE.fruitMs)));

// ---------- Limpeza do save ----------
export const cleanPerks = raw => {
    const out = {};
    RECANTO_PERK_IDS.forEach(id => { const n = perkLevel({ perks: raw }, id); if (n) out[id] = n; });
    return out;
};
export const cleanGear = raw => {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    if (raw.gh === 1) {
        out.gh = 1;
        if (Number.isInteger(raw.gd) && raw.gd > 0) { out.gd = raw.gd; out.gn = Math.max(0, Math.min(RECANTO_GREENHOUSE.seedsPerDay, Math.floor(Number(raw.gn) || 0))); }
    }
    const trees = {};
    RECANTO_TREE_IDS.forEach(id => {
        const t = raw.tr?.[id];
        if (t && Number(t.t) > 0) trees[id] = { t: Number(t.t), h: Math.max(0, Number(t.h) || 0) };
    });
    if (Object.keys(trees).length) out.tr = trees;
    return out;
};
