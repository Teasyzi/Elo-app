// Pesca do Recanto (src/recanto/fishing.js): quem mora em cada lago, iscas, varas e o que vai para o cesto.
// size: tamanho em cm. prize: moedas de um peixe médio. weight: chance. night: quantas vezes mais comum fica de noite.
// fem: "uma tilápia", "um lambari".
// when: { night, season (0 primavera a 3 inverno), place ('farm' ou 'vila') }: só aparece assim. deep: só no meio do lago.
export const RECANTO_CATCH = [
    { id: 'lambari', name: 'Lambari', emoji: '🐟', model: 'FishLambari', size: [8, 15], prize: 15, weight: 24 },
    { id: 'acara', name: 'Acará', emoji: '🐠', model: 'FishAcara', size: [12, 22], prize: 20, weight: 20 },
    { id: 'tilapia', name: 'Tilápia', fem: true, emoji: '🐟', model: 'FishTilapia', size: [18, 34], prize: 25, weight: 18 },
    { id: 'traira', name: 'Traíra', fem: true, emoji: '🐟', model: 'FishTraira', size: [25, 45], prize: 30, weight: 14, night: 3 },
    { id: 'carpa', name: 'Carpa', fem: true, emoji: '🐠', model: 'FishCarpa', size: [30, 60], prize: 40, weight: 14 },
    { id: 'dourado', name: 'Dourado', emoji: '🐠', model: 'FishDourado', size: [35, 70], prize: 60, weight: 10 },
    { id: 'piau', name: 'Piau', emoji: '🐟', model: 'FishPiau', size: [20, 38], prize: 35, weight: 18, when: { season: 2 } },
    { id: 'truta', name: 'Truta', fem: true, emoji: '🐟', model: 'FishTruta', size: [25, 50], prize: 45, weight: 18, when: { season: 3 } },
    { id: 'bagre', name: 'Bagre', emoji: '🐟', model: 'FishBagre', size: [30, 65], prize: 45, weight: 16, when: { night: true } },
    { id: 'tucunare', name: 'Tucunaré', emoji: '🐠', model: 'FishTucunare', size: [35, 70], prize: 65, weight: 12, when: { season: 1, night: false } },
    { id: 'pintado', name: 'Pintado', emoji: '🐟', model: 'FishPintado', size: [60, 110], prize: 110, weight: 8, when: { night: true }, deep: true },
    { id: 'pirarucu', name: 'Pirarucu', emoji: '🐉', model: 'FishPirarucu', size: [90, 160], prize: 250, weight: 2.5, when: { place: 'vila' } },
    { id: 'bota', name: 'Bota velha', fem: true, emoji: '🥾', model: 'FishBoot', prize: 5, weight: 0 },
    { id: 'concha', name: 'Concha dourada', fem: true, emoji: '🐚', model: 'FishShell', prize: 80, weight: 0 }
];
export const RECANTO_FISH = RECANTO_CATCH.filter(fish => fish.size);
const catchOf = id => RECANTO_CATCH.find(fish => fish.id === id);

export const FISH_ENERGY = 4; // cada peixe fisgado

export const fishLives = (fish, { night = false, season = 0, place = 'farm' } = {}) => {
    const now = { night: !!night, season, place };
    return !!fish.size && Object.entries(fish.when || {}).every(([key, value]) => now[key] === value);
};
// Onde procurar os especiais: a dica do álbum. '' para os que estão sempre no lago.
const SEASON = ['Na primavera', 'No verão', 'No outono', 'No inverno'];
export const fishHint = fish => {
    const { season, night, place } = fish.when || {};
    const text = [season === undefined ? '' : SEASON[season], night === undefined ? '' : night ? 'de noite' : 'de dia', fish.deep ? 'no fundo' : '',
        place === 'vila' ? 'lendário: só na Akai Ville' : ''].filter(Boolean).join(', ');
    return text && text[0].toUpperCase() + text.slice(1);
};

// Um peixe que mora no lago agora. together: pescar com o par por perto aumenta um pouco a chance dos raros.
export const pickFish = (world = {}, random = Math.random) => {
    const chance = fish => fish.weight * (world.night ? fish.night || 1 : 1) * (world.together && fish.weight <= 12 ? 1.2 : 1);
    const here = RECANTO_FISH.filter(fish => fishLives(fish, world));
    let left = random() * here.reduce((sum, fish) => sum + chance(fish), 0);
    const fish = here.find(one => (left -= chance(one)) < 0) || here[0], grow = random() ** 1.6; // os grandes são mais raros
    return { id: fish.id, name: fish.name, model: fish.model, deep: !!fish.deep, grow, cm: Math.round(fish.size[0] + (fish.size[1] - fish.size[0]) * grow) };
};
export const pickJunk = (random = Math.random) => {
    const { id, name, model } = catchOf(random() < 0.7 ? 'bota' : 'concha');
    return { id, name, model, cm: 0, grow: 0.5 };
};

// call: a pressa com que o peixe vem. likes: quantas vezes mais cada um gosta desta isca; other: os demais.
export const WORM_KEY = 'item:minhoca';
export const RECANTO_BAITS = {
    nada: { name: 'Sem isca', emoji: '🪝', key: '', call: 0.55, likes: { lambari: 3, acara: 2 }, other: 0.35, text: 'Demora mais e atrai os pequenos.' },
    minhoca: { name: 'Minhoca', emoji: '🪱', key: WORM_KEY, call: 1, likes: { traira: 2, bagre: 2.5, pintado: 2, piau: 1.6, dourado: 1.6, acara: 1.4 }, other: 1, text: 'Boa para todos. Aparece quando você ara ou colhe.' },
    milho: { name: 'Milho', emoji: '🌽', key: 'crop:corn', call: 1, likes: { carpa: 6, tilapia: 5, piau: 4 }, other: 0.8, text: 'Da sua roça. Carpa, tilápia e piau adoram.' }
};
export const baitAppeal = (fish, bait, deep = true) => {
    if (fish.deep && !deep) return 0;
    const { likes, other } = RECANTO_BAITS[Object.hasOwn(RECANTO_BAITS, bait) ? bait : 'nada'];
    return likes[fish.id] || other;
};
const count = (inv, key) => Math.max(0, Math.floor(Number(inv?.[key]) || 0));
export const baitCount = (inv, bait) => (RECANTO_BAITS[bait]?.key ? count(inv, RECANTO_BAITS[bait].key) : Infinity);
export const useBait = (inv, bait) => {
    const { key } = RECANTO_BAITS[bait], left = count(inv, key) - 1;
    if (!key) return true;
    if (left < 0) return false;
    if (left) inv[key] = left; else delete inv[key];
    return true;
};
// Minhocas que aparecem ao mexer na terra (n quadrados).
const WORMS = { till: 0.55, harvest: 0.2 };
export const wormsFound = (what, n, random = Math.random) => Array.from({ length: n }, () => random() < (WORMS[what] || 0)).filter(Boolean).length;

// reach: até onde a boia vai. line: quanto a linha aguenta. O nível comprado fica em ROD_KEY.
export const ROD_KEY = 'item:vara';
export const RECANTO_RODS = [
    { name: 'Vara de bambu', short: 'Bambu', model: 'HandRod', reach: 3.7, line: 1, price: 0, text: 'Alcança o meio do lago.' },
    { name: 'Vara de fibra', short: 'Fibra', model: 'HandRodFibra', reach: 4.8, line: 1.2, price: 1800, text: 'Lança mais longe e a linha aguenta mais.' },
    { name: 'Vara de carbono', short: 'Carbono', model: 'HandRodCarbono', reach: 6, line: 1.45, price: 6000, text: 'Alcança o lago todo. Para os gigantes.' }
];
export const rodLevel = inv => Math.min(RECANTO_RODS.length - 1, count(inv, ROD_KEY));

export const fishValue = ({ id, grow = 0 }) => Math.round((catchOf(id)?.prize || 0) * (0.8 + 0.6 * grow));
// Peso aproximado, só para a ficha.
export const fishWeight = cm => {
    const grams = 0.014 * cm ** 3;
    return grams < 1000 ? `${Math.max(5, Math.round(grams / 5) * 5)} g` : `${(grams / 1000).toFixed(1).replace('.', ',')} kg`;
};

// ---------- Cesto e álbum ----------
// Uma chave por espécie no inventário, com três números juntos: quanto valem os que estão no cesto, quantos são e o maior
// já pescado (cm). Fica em "item:" porque as versões antigas do jogo guardam esses itens mesmo sem conhecer: abrir a
// fazenda num aparelho desatualizado não apaga o cesto, o álbum nem a vara.
const PREFIX = 'item:peixe_', BEST = 256, FULL = 1000;
export const fishKey = id => PREFIX + id;
export const fishOfKey = key => (typeof key === 'string' && key.startsWith(PREFIX) ? catchOf(key.slice(PREFIX.length)) || null : null);
export const readCatch = (inv, id) => {
    const all = count(inv, fishKey(id)), rest = Math.floor(all / BEST);
    return { n: rest % FULL, sum: Math.floor(rest / FULL), best: all % BEST };
};
const writeCatch = (inv, id, { n, sum, best }) => {
    const value = best + BEST * (n + FULL * sum);
    if (value > 0) inv[fishKey(id)] = value; else delete inv[fishKey(id)];
};
// free: voltou para o lago. Conta no álbum, mas não vai para o cesto. gift: ganhou de presente. Vai para o cesto, mas o recorde
// é de quem pescou.
export const addCatch = (inv, got, { free = false, gift = false } = {}) => {
    const had = readCatch(inv, got.id), cm = gift ? 0 : Math.min(BEST - 1, got.cm || 0), full = had.n >= FULL - 1, worth = free || full ? 0 : fishValue(got);
    writeCatch(inv, got.id, { n: had.n + (free || full ? 0 : 1), sum: had.sum + worth, best: Math.max(had.best, cm) });
    return { worth, full, fresh: cm > 0 && !had.best, record: had.best > 0 && cm > had.best };
};
export const catchTotal = (inv, id, n) => { const has = readCatch(inv, id); return n >= has.n ? has.sum : Math.floor(has.sum * n / has.n); };
// Tira n do cesto e devolve quanto valem; null se não tem tantos.
export const takeCatch = (inv, id, n) => {
    const has = readCatch(inv, id);
    if (!(n > 0) || n > has.n) return null;
    const coins = catchTotal(inv, id, n);
    writeCatch(inv, id, { n: has.n - n, sum: has.sum - coins, best: has.best });
    return coins;
};
// Tira do cesto este peixe, pelo valor dele (o que foi dado para o par). O recorde fica.
export const giveCatch = (inv, got) => {
    const has = readCatch(inv, got.id);
    if (!has.n) return false;
    writeCatch(inv, got.id, { n: has.n - 1, sum: has.n === 1 ? 0 : Math.max(0, has.sum - fishValue(got)), best: has.best });
    return true;
};
// Um peixe que chegou pela sala ao vivo: só vale se existe e se o tamanho combina com ele. Devolve o peixe limpo, ou null.
export const cleanCatch = raw => {
    const fish = catchOf(raw?.id), { cm, grow } = raw || {};
    if (!fish || !Number.isFinite(grow) || grow < 0 || grow > 1) return null;
    const right = fish.size ? Math.round(fish.size[0] + (fish.size[1] - fish.size[0]) * grow) === cm : cm === 0 && grow === 0.5;
    return right ? { id: fish.id, name: fish.name, model: fish.model, cm, grow } : null;
};
export const catchList = inv => RECANTO_CATCH.map(fish => ({ id: fish.id, name: fish.name, ...readCatch(inv, fish.id) })).filter(item => item.n > 0);

// ---------- Lago ----------
// Elipse { x, z, rx, rz }. 0 no meio, 1 na beira.
export const inWater = (w, x, z) => Math.hypot((x - w.x) / w.rx, (z - w.z) / w.rz);
// Água livre: longe da beira, fora do píer (deck) e do barco (boat: { x, z, r }).
export const openWater = (w, x, z, edge = 0.8) => inWater(w, x, z) < edge && !w.deck?.({ x, z }) && !(w.boat && Math.hypot(x - w.boat.x, z - w.boat.z) < w.boat.r);
// Onde a boia cai na frente da pessoa, até `far` metros. null se não há água ali.
export const castSpot = (w, x, z, yaw, far) => {
    for (let d = far; d > 1.1; d -= 0.1) {
        const px = x + Math.sin(yaw) * d, pz = z + Math.cos(yaw) * d;
        if (openWater(w, px, pz, 0.84)) return { x: px, z: pz, d };
    }
    return null;
};
