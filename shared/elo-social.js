// Elo V37 · Amizades entre Elos: regras usadas pelo app e pelo Worker.
// - Níveis por XP e conquistas (antes só no app; o Worker precisa deles para montar o
//   cartão público e conferir os acontecimentos do mural).
// - O que cada casal mostra aos Elos amigos (privacidade) e os tipos de acontecimento.

// ---------- Níveis ----------
export const XP_LEVELS = [
    { level: 1, title: 'Faísca', min: 0 },
    { level: 2, title: 'Sintonia', min: 150 },
    { level: 3, title: 'Conexão', min: 400 },
    { level: 4, title: 'Cumplicidade', min: 800 },
    { level: 5, title: 'Parceria', min: 1400 },
    { level: 6, title: 'Elo Forte', min: 2200 },
    { level: 7, title: 'Inseparáveis', min: 3200 },
    { level: 8, title: 'Alma Gêmea', min: 4500 },
    { level: 9, title: 'Elo Épico', min: 6200 },
    { level: 10, title: 'Elo Lendário', min: 8500 }
];
export const levelFromXp = xp => {
    let current = XP_LEVELS[0];
    for (const entry of XP_LEVELS) if (Number(xp || 0) >= entry.min) current = entry;
    return current;
};

// ---------- Conquistas ----------
// [id, nome, descrição, ícone]
export const ACHIEVEMENTS = [
    ['first_message', 'Primeira Conversa', 'Envie sua primeira mensagem.', 'chat'],
    ['first_moment', 'Primeira Memória', 'Registre seu primeiro momento.', 'camera'],
    ['streak_7', '7 Dias de Chama', 'Mantenha a chama por 7 dias.', 'fire'],
    ['streak_30', '30 Dias de Chama', 'Mantenha a chama por 30 dias.', 'fire'],
    ['quests_10', 'Românticos', 'Concluam 10 missões.', 'target'],
    ['synergy_80', 'Conexão', 'Alcancem 80 de Sinergia.', 'heart'],
    ['coins_1000', 'Primeiros 1.000', 'Acumule 1.000 Elo Coins.', 'coin']
];
export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map(a => a[0]);
export const achievementName = id => (ACHIEVEMENTS.find(a => a[0] === id) || [])[1] || 'Conquista';

// ---------- Privacidade ----------
// O que o cartão e o mural mostram aos Elos amigos. Começa tudo ligado; qualquer um dos dois muda.
export const SOCIAL_SHARE_KEYS = ['level', 'streak', 'achievements', 'dates'];
export const SOCIAL_SHARE_LABELS = {
    level: 'Nível de cada um',
    streak: 'Chama (dias seguidos)',
    achievements: 'Conquistas',
    dates: 'Desde quando estão juntos'
};
export const socialShare = rel => {
    const raw = rel?.social?.share || {};
    return Object.fromEntries(SOCIAL_SHARE_KEYS.map(k => [k, raw[k] !== false]));
};

// ---------- Datas ----------
// "Dia do jogo" no fuso de Brasília (o check-in usa a data local do aparelho; Brasília cobre o caso comum).
const DAY = 24 * 60 * 60 * 1000;
export const brDateKey = (now = Date.now()) => new Date(now - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
export const brDateKeyOffset = (key, delta) => {
    const [y, m, d] = String(key).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
};
// Chama "viva": concluída hoje ou ontem (senão já apagou, mesmo que o número antigo continue gravado).
export const liveStreak = (streak, now = Date.now()) => {
    const today = brDateKey(now);
    const last = String(streak?.lastCompletedDate || '');
    const alive = last && last >= brDateKeyOffset(today, -2); // margem de 1 dia para outros fusos
    return { current: alive ? Number(streak?.current || 0) : 0, longest: Number(streak?.longest || 0), lastCompletedDate: last };
};
// Meses completos entre a data do relacionamento (YYYY-MM-DD) e hoje.
export const monthsTogether = (startKey, now = Date.now()) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(startKey || ''))) return null;
    const [y, m, d] = startKey.split('-').map(Number);
    const [ty, tm, td] = brDateKey(now).split('-').map(Number);
    let months = (ty - y) * 12 + (tm - m);
    if (td < d) months -= 1;
    return months >= 0 ? months : null;
};

// ---------- Mural ----------
export const STREAK_MILESTONES = [7, 14, 30, 50, 100, 150, 200, 365, 500, 730, 1000];
export const SOCIAL_REACTIONS = ['❤️', '🔥', '👏', '😂', '🥹'];
export const SOCIAL_FEED_KINDS = ['level', 'streak', 'achievement', 'anniversary'];
// Qual opção de privacidade controla cada tipo de acontecimento.
export const FEED_KIND_SHARE = { level: 'level', streak: 'streak', achievement: 'achievements', anniversary: 'dates' };
export const SOCIAL_FEED_MAX_PER_CALL = 6;
export const SOCIAL_CARD_REFRESH_MS = 6 * 60 * 60 * 1000;
export const SOCIAL_DAY_MS = DAY;
