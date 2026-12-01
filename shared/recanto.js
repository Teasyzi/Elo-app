// Recanto do Elo: regras e números usados pelo app (e, nas próximas fases, pelo Worker).
// Desenho completo em docs/RECANTO-DO-ELO.md. Fase 0 (protótipo): só o relógio e uma cultura.

// Um dia no jogo dura 20 minutos reais: ~15 de dia e ~5 de noite. O relógio é global
// (mesma hora para todo mundo) e corre mesmo com o app fechado.
export const RECANTO_DAY_MS = 20 * 60 * 1000;
export const RECANTO_DAYLIGHT_FRACTION = 0.75;

// Estação = 1 semana real (segunda a domingo), em ciclo de 4.
export const RECANTO_SEASONS = ['Primavera', 'Verão', 'Outono', 'Inverno'];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MONDAY_OFFSET_MS = 4 * 24 * 60 * 60 * 1000; // 1/1/1970 foi quinta-feira

// Economia (Fase 2): 10 moedas da fazenda = 1 Elo Coin, até 50 Elo Coins por dia por pessoa.
export const RECANTO_FARM_COINS_PER_ELO_COIN = 10;
export const RECANTO_DAILY_ELO_COIN_CAP = 50;

// Culturas. As plantas crescem em horas reais, contadas a partir da primeira rega.
export const RECANTO_CROPS = {
    rosebulb: { id: 'rosebulb', name: 'Rabanete-rosa', growMs: 60 * 60 * 1000, sellPrice: 45, color: '#f472b6', leaf: '#4ade80' }
};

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

// Progresso (0..1) de uma planta regada em `wateredAt`. `speed` acelera só no Sandbox de ADM.
export const recantoCropProgress = (crop, wateredAt, now = Date.now(), speed = 1) => {
    if (!crop || !wateredAt) return 0;
    return Math.max(0, Math.min(1, ((now - wateredAt) * speed) / crop.growMs));
};
