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
const MONDAY_OFFSET_MS = 4 * 24 * 60 * 60 * 1000; // 1/1/1970 foi quinta-feira
const HOUR = 60 * 60 * 1000;

// ---------- Economia (Fase 2) ----------
// 10 moedas da fazenda = 1 Elo Coin, até 50 Elo Coins por dia por pessoa (pelo Worker).
export const RECANTO_FARM_COINS_PER_ELO_COIN = 10;
export const RECANTO_DAILY_ELO_COIN_CAP = 50;

// ---------- Culturas ----------
// Crescem em horas reais, contadas a partir da rega. `seasons`: em que estações a loja vende a semente
// (o que já está plantado continua crescendo quando a estação muda). `model`: prefixo no crops.glb.
// `energy`: quanto recupera ao comer.
export const RECANTO_CROPS = {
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
export const recantoStartingInventory = (now = Date.now()) => {
    const season = recantoSeasonIndex(now);
    const cheapest = RECANTO_CROP_IDS.filter(id => RECANTO_CROPS[id].seasons.includes(season))
        .sort((a, b) => RECANTO_CROPS[a].seedPrice - RECANTO_CROPS[b].seedPrice)[0];
    return { [`seed:${cheapest}`]: 6 };
};
export const RECANTO_STARTING_COINS = 150;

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
