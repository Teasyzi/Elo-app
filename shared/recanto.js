// Recanto do Elo: regras e números do jogo (usados pelo app e, na Fase 2, pelo Worker).
// Desenho completo em docs/RECANTO-DO-ELO.md.

// ---------- Tempo ----------
// Um dia no jogo dura 20 minutos reais: ~15 de dia e ~5 de noite. O relógio é global
// (mesma hora para todo mundo) e corre mesmo com o app fechado.
export const RECANTO_DAY_MS = 20 * 60 * 1000;
export const RECANTO_DAYLIGHT_FRACTION = 0.75;

// Estação = 1 semana real (segunda a domingo), em ciclo de 4.
export const RECANTO_SEASONS = ['Primavera', 'Verão', 'Outono', 'Inverno'];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
// A semana (estação e loja de skins) vira na segunda 00:00 de Brasília: 1/1/1970 foi quinta,
// então +3 dias cai no domingo/segunda UTC, e -3 h acerta o fuso. (Antes: +4 dias, que virava sábado 21h.)
const MONDAY_OFFSET_MS = 3 * 24 * 60 * 60 * 1000 - 3 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// ---------- Economia (Fase 2) ----------
// 10 moedas da fazenda = 1 Elo Coin, até 50 Elo Coins por dia por pessoa (pelo Worker).
export const RECANTO_FARM_COINS_PER_ELO_COIN = 10;
export const RECANTO_DAILY_ELO_COIN_CAP = 50;
// O dia do câmbio vira à meia-noite de Brasília, como os pedidos do dia.
export const recantoExchangeDay = now => recantoOrderDay(now);
// Moeda da fazenda que pode virar Elo Coins: só a GANHA no jogo (vendas e pedidos, em stats.earned),
// menos a que já foi trocada. As moedas do começo e os testes do Sandbox não contam.
export const recantoExchangeableCoins = (state, exchangedFarmCoins = 0) =>
    Math.max(0, Math.min(Math.floor(Number(state?.coins) || 0), Math.floor(Number(state?.stats?.earned) || 0) - Math.floor(Number(exchangedFarmCoins) || 0)));

// ---------- Culturas ----------
// Crescem em tempo real, contado a partir da rega. `seasons`: em que estações a loja vende a semente
// (o que já está plantado continua crescendo quando a estação muda). `model`: prefixo no crops.glb.
// `energy`: quanto recupera ao comer.
// `starter`: culturas rápidas do começo (5 a 20 min, todas as estações), que rendem pouco por colheita,
// para quem está começando ver a fazenda andar logo. Não entram nos pedidos do dia.
// Modelos: a touceira com espigas do pacote ("Rice") parece trigo; o talo fino ("Wheat") vira arroz,
// com várias mudas por quadrado (`cluster`).
const MIN = 60 * 1000;
export const RECANTO_CROPS = {
    wheat: { id: 'wheat', name: 'Trigo', emoji: '🌾', model: 'Rice', seasons: [0, 1, 2, 3], growMs: 5 * MIN, seedPrice: 3, sellPrice: 5, energy: 2, starter: true },
    berries: { id: 'berries', name: 'Amora', emoji: '🫐', model: 'BushBerries', seasons: [0, 1, 2, 3], growMs: 10 * MIN, seedPrice: 4, sellPrice: 8, energy: 3, starter: true },
    rice: { id: 'rice', name: 'Arroz', emoji: '🍚', model: 'Wheat', cluster: 5, seasons: [0, 1, 2, 3], growMs: 20 * MIN, seedPrice: 6, sellPrice: 13, energy: 5, starter: true },
    lettuce: { id: 'lettuce', name: 'Alface', emoji: '🥬', model: 'Lettuce', seasons: [0, 3], growMs: 1 * HOUR, seedPrice: 10, sellPrice: 25, energy: 8 },
    carrot: { id: 'carrot', name: 'Cenoura', emoji: '🥕', model: 'Carrot', seasons: [0, 2], growMs: 2 * HOUR, seedPrice: 15, sellPrice: 40, energy: 12 },
    tomato: { id: 'tomato', name: 'Tomate', emoji: '🍅', model: 'Tomato', seasons: [1], growMs: 4 * HOUR, seedPrice: 25, sellPrice: 70, energy: 15 },
    corn: { id: 'corn', name: 'Milho', emoji: '🌽', model: 'Corn', seasons: [1, 2], growMs: 6 * HOUR, seedPrice: 30, sellPrice: 95, energy: 18 },
    watermelon: { id: 'watermelon', name: 'Melancia', emoji: '🍉', model: 'Watermelon', seasons: [1], growMs: 10 * HOUR, seedPrice: 50, sellPrice: 180, energy: 30 },
    beet: { id: 'beet', name: 'Beterraba', emoji: '🟣', model: 'Beet', seasons: [2, 3], growMs: 3 * HOUR, seedPrice: 20, sellPrice: 55, energy: 12 },
    pumpkin: { id: 'pumpkin', name: 'Abóbora', emoji: '🎃', model: 'Pumpkin', seasons: [2], growMs: 12 * HOUR, seedPrice: 60, sellPrice: 220, energy: 30 },
    mushroom: { id: 'mushroom', name: 'Cogumelo', emoji: '🍄', model: 'Mushroom', seasons: [3], growMs: 5 * HOUR, seedPrice: 35, sellPrice: 110, energy: 20 }
};
export const RECANTO_CROP_IDS = Object.keys(RECANTO_CROPS);

// ---------- Energia e regador ----------
export const RECANTO_ENERGY_MAX = 100;
export const RECANTO_ENERGY_FULL_MS = 2 * HOUR; // de 0 a cheia, sem comer
export const RECANTO_ENERGY_COST = { till: 3, water: 1, plant: 0, harvest: 0 };
export const RECANTO_WATER_MAX = 20;

// ---------- Campo ----------
// Área plantável da fazenda (centros dos quadrados, em unidades do mundo).
export const RECANTO_FIELD = { x0: -2, z0: 0, cols: 12, rows: 8 };

// ---------- Estado inicial ----------
// Desde a V37 a fazenda nova não traz sementes: a plantação já vem pronta para colher (farm-state.js,
// starterTiles), e o que a colheita rende compra as primeiras sementes. As moedas do começo são poucas.
export const recantoStartingInventory = () => ({});
export const RECANTO_STARTING_COINS = 20;

// ---------- Pedidos do dia (Fase 2, A3) ----------
// 3 pedidos por dia real, iguais para todo mundo (o casal recebe os mesmos), virando à meia-noite de Brasília.
// O primeiro é sempre colher uma cultura rápida da estação; os outros dois saem de arar, regar, vender e comer.
// Pagam moeda da fazenda ao serem entregues.
const DAY = 24 * HOUR;
export const RECANTO_ORDER_TZ_MS = -3 * HOUR;
export const RECANTO_ORDER_COUNT = 3;
export const recantoOrderDay = (now = Date.now()) => Math.floor((now + RECANTO_ORDER_TZ_MS) / DAY);

const ORDER_TYPES = {
    till: { emoji: '⛏️', label: n => `Are ${n} quadrados`, goal: r => 5 + Math.floor(r * 5), reward: n => 25 + n * 3 },
    water: { emoji: '💧', label: n => `Regue ${n} plantas`, goal: r => 8 + Math.floor(r * 7), reward: n => 30 + n * 2 },
    sell: { emoji: '📦', label: n => `Venda ${n} colheitas na caixa`, goal: r => 6 + Math.floor(r * 5), reward: n => 40 + n * 4 },
    eat: { emoji: '🍽️', label: n => `Coma ${n} colheitas`, goal: r => 2 + Math.floor(r * 2), reward: n => 25 + n * 10 }
};
// Gerador pseudoaleatório com semente (mulberry32): mesmo dia → mesmos pedidos em qualquer aparelho.
const seeded = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const recantoDailyOrders = day => {
    const rand = seeded(day * 7919 + 17);
    const season = recantoSeasonIndex(day * DAY - RECANTO_ORDER_TZ_MS + 12 * HOUR);
    const quick = recantoSeedsForSeason(season).filter(id => !RECANTO_CROPS[id].starter && RECANTO_CROPS[id].growMs <= 5 * HOUR);
    const cropId = quick[Math.floor(rand() * quick.length)] || 'lettuce';
    const crop = RECANTO_CROPS[cropId];
    const goal = crop.growMs <= 1 * HOUR ? 6 : crop.growMs <= 2 * HOUR ? 5 : crop.growMs <= 3 * HOUR ? 4 : 3;
    const orders = [{
        type: 'harvest', crop: cropId, goal, emoji: crop.emoji,
        label: `Colha ${goal} ${crop.name.toLowerCase()}${goal > 1 ? 's' : ''}`,
        reward: Math.round(goal * crop.sellPrice * 0.5 / 5) * 5 + 30
    }];
    const pool = Object.keys(ORDER_TYPES);
    while (orders.length < RECANTO_ORDER_COUNT) {
        const type = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        const t = ORDER_TYPES[type];
        const n = t.goal(rand());
        orders.push({ type, goal: n, emoji: t.emoji, label: t.label(n), reward: Math.round(t.reward(n) / 5) * 5 });
    }
    return orders;
};
// Quanto um evento do jogo avança cada pedido (ex.: colher 1 cenoura avança "Colha 5 cenouras").
export const recantoOrderMatches = (order, type, cropId = '') => order.type === type && (!order.crop || order.crop === cropId);

// ---------- Funções ----------
// Fração do dia (0 = amanhecer, 0.75 = anoitecer).
export const recantoDayFraction = (now = Date.now()) => (((now % RECANTO_DAY_MS) + RECANTO_DAY_MS) % RECANTO_DAY_MS) / RECANTO_DAY_MS;
export const recantoIsNight = (now = Date.now()) => recantoDayFraction(now) >= RECANTO_DAYLIGHT_FRACTION;

// Hora "de relógio" mostrada no jogo: o dia vai das 06:00 às 18:00 e a noite das 18:00 às 06:00.
export const recantoClockLabel = (now = Date.now()) => {
    const f = recantoDayFraction(now);
    const hours = f < RECANTO_DAYLIGHT_FRACTION
        ? 6 + (f / RECANTO_DAYLIGHT_FRACTION) * 12
        : 18 + ((f - RECANTO_DAYLIGHT_FRACTION) / (1 - RECANTO_DAYLIGHT_FRACTION)) * 12;
    const total = Math.floor((hours % 24) * 60);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(Math.floor(total % 60 / 10) * 10).padStart(2, '0')}`;
};

export const recantoSeasonIndex = (now = Date.now()) => Math.floor((now + MONDAY_OFFSET_MS) / WEEK_MS) % 4;
export const recantoSeasonName = (now = Date.now()) => RECANTO_SEASONS[recantoSeasonIndex(now)];
export const recantoSeedsForSeason = (season) => RECANTO_CROP_IDS.filter(id => RECANTO_CROPS[id].seasons.includes(season));

// Progresso (0..1) de uma planta regada em `wateredAt`. `speed` acelera só no Sandbox de ADM.
export const recantoCropProgress = (crop, wateredAt, now = Date.now(), speed = 1) => {
    if (!crop || !wateredAt) return 0;
    return Math.max(0, Math.min(1, ((now - wateredAt) * speed) / crop.growMs));
};
// Estágio do modelo 3D (1..4) a partir do progresso.
export const recantoCropStage = progress => (progress >= 1 ? 4 : progress >= 0.6 ? 3 : progress >= 0.25 ? 2 : 1);

// Energia atual a partir do último valor gravado (recarrega com o tempo).
export const recantoEnergyNow = (energy, energyAt, now = Date.now(), speed = 1) => {
    const regen = Math.max(0, now - (energyAt || now)) * speed * (RECANTO_ENERGY_MAX / RECANTO_ENERGY_FULL_MS);
    return Math.min(RECANTO_ENERGY_MAX, Math.max(0, (Number(energy) || 0) + regen));
};

// ---------- Skins temáticas (Fase 2, bloco C) ----------
// Compradas com moedas da fazenda numa loja semanal: toda semana (segunda, horário de Brasília)
// entra 1 skin para cada corpo, igual para todo mundo. Quem compra usa a skin inteira ou só
// algumas partes (cabeça, corpo, pernas, pés) no guarda-roupa da casa.
export const RECANTO_SKINS = {
    'm-king': { body: 'm', file: 'king', name: 'Rei', emoji: '👑', price: 3000 },
    'm-spacesuit': { body: 'm', file: 'spacesuit', name: 'Astronauta', emoji: '🚀', price: 2500 },
    'm-swat': { body: 'm', file: 'swat', name: 'Tático', emoji: '🛡️', price: 2000 },
    'm-farmer': { body: 'm', file: 'farmer', name: 'Fazendeiro', emoji: '🌾', price: 1800 },
    'm-casual-hoodie': { body: 'm', file: 'casual-hoodie', name: 'Moletom', emoji: '🧥', price: 1700 },
    'm-suit': { body: 'm', file: 'suit', name: 'Elegante', emoji: '🤵', price: 2600 },
    'm-worker': { body: 'm', file: 'worker', name: 'Construtor', emoji: '🧰', price: 2000 },
    'm-beach': { body: 'm', file: 'beach', name: 'Praiano', emoji: '🏖️', price: 1600 },
    'm-adventurer': { body: 'm', file: 'adventurer', name: 'Aventureiro', emoji: '🧭', price: 2400 },
    'm-punk': { body: 'm', file: 'punk', name: 'Roqueiro', emoji: '🎸', price: 2100 },
    'f-formal': { body: 'f', file: 'formal', name: 'Festa', emoji: '👗', price: 2200 },
    'f-suit': { body: 'f', file: 'suit', name: 'Elegante', emoji: '👔', price: 2600 },
    'f-worker': { body: 'f', file: 'worker', name: 'Construtora', emoji: '🧰', price: 2000 },
    'f-adventurer': { body: 'f', file: 'adventurer', name: 'Aventureira', emoji: '🧭', price: 2400 },
    'f-punk': { body: 'f', file: 'punk', name: 'Roqueira', emoji: '🎸', price: 2100 },
    'f-medieval': { body: 'f', file: 'medieval', name: 'Medieval', emoji: '🏰', price: 2500 },
    'f-witch': { body: 'f', file: 'witch', name: 'Bruxa', emoji: '🧙‍♀️', price: 2300 },
    'f-scifi': { body: 'f', file: 'scifi', name: 'Galáctica', emoji: '🛸', price: 2500 },
    'f-soldier': { body: 'f', file: 'soldier', name: 'Soldado', emoji: '🎖️', price: 2000 }
};
export const RECANTO_SKIN_IDS = Object.keys(RECANTO_SKINS);
export const RECANTO_WEAR_PARTS = ['head', 'body', 'legs', 'feet'];
export const recantoSkinsFor = body => RECANTO_SKIN_IDS.filter(id => RECANTO_SKINS[id].body === body);
// Semana da loja: a mesma das estações (segunda 00:00 de Brasília).
const SHOP_WEEK_OFFSET_MS = MONDAY_OFFSET_MS;
export const recantoWeekIndex = (now = Date.now()) => Math.floor((now + SHOP_WEEK_OFFSET_MS) / WEEK_MS);
// Skin à venda nesta semana para um corpo.
export const recantoSkinOffer = (body, now = Date.now()) => {
    const list = recantoSkinsFor(body);
    return list.length ? list[recantoWeekIndex(now) % list.length] : null;
};
// Em quantos dias a semana atual acaba (a loja troca).
export const recantoShopDaysLeft = (now = Date.now()) => {
    const week = recantoWeekIndex(now);
    const end = (week + 1) * WEEK_MS - SHOP_WEEK_OFFSET_MS;
    return Math.max(1, Math.ceil((end - now) / DAY));
};
// Em quantos dias uma skin volta à loja (0 = está à venda agora).
export const recantoSkinBackInDays = (id, now = Date.now()) => {
    const skin = RECANTO_SKINS[id]; if (!skin) return null;
    const list = recantoSkinsFor(skin.body);
    const week = recantoWeekIndex(now);
    const idx = list.indexOf(id);
    const ahead = (idx - (week % list.length) + list.length) % list.length;
    return ahead === 0 ? 0 : recantoShopDaysLeft(now) + (ahead - 1) * 7;
};
