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
// [id, nome, descrição, emoji, categoria, nível, meta, unidade]
// Os 7 ids antigos continuam iguais (já estão gravados em relationships/{id}.achievements).
// Nível: bronze, prata ou ouro. Meta e unidade aparecem como progresso ("6/10 missões").
export const ACHIEVEMENT_CATEGORIES = [
    ['chama', 'Chama e Sinergia', '🔥'],
    ['missoes', 'Missões', '🎯'],
    ['conversa', 'Conversa', '💬'],
    ['momentos', 'Momentos e Cápsulas', '📸'],
    ['loja', 'Loja e Elo Coins', '🛍️'],
    ['amigos', 'Elos amigos', '🤝'],
    ['recanto', 'Recanto', '🌾']
];
export const ACHIEVEMENTS = [
    ['streak_7', 'Chama acesa', 'Mantenham a chama por 7 dias seguidos.', '🔥', 'chama', 'bronze', 7, 'dias'],
    ['streak_30', 'Um mês de chama', 'Mantenham a chama por 30 dias seguidos.', '🔥', 'chama', 'prata', 30, 'dias'],
    ['streak_100', 'Cem dias acesos', 'Mantenham a chama por 100 dias seguidos.', '☄️', 'chama', 'ouro', 100, 'dias'],
    ['streak_365', 'Um ano sem apagar', 'Mantenham a chama por 365 dias seguidos.', '🌋', 'chama', 'ouro', 365, 'dias'],
    ['synergy_80', 'Conexão', 'Alcancem 80 de Sinergia.', '💞', 'chama', 'prata', 80, 'de sinergia'],
    ['synergy_100', 'Sintonia total', 'Alcancem 100 de Sinergia.', '💖', 'chama', 'ouro', 100, 'de sinergia'],
    ['quests_1', 'Primeira missão', 'Concluam a primeira missão juntos.', '🎯', 'missoes', 'bronze', 1, 'missão'],
    ['quests_10', 'Românticos', 'Concluam 10 missões.', '💌', 'missoes', 'bronze', 10, 'missões'],
    ['quests_50', 'Dupla dinâmica', 'Concluam 50 missões.', '🏹', 'missoes', 'prata', 50, 'missões'],
    ['quests_200', 'Lenda das missões', 'Concluam 200 missões.', '👑', 'missoes', 'ouro', 200, 'missões'],
    ['first_message', 'Primeira conversa', 'Mandem a primeira mensagem.', '💬', 'conversa', 'bronze', 1, 'mensagem'],
    ['audio_10', 'Ouvi sua voz', 'Mandem 10 áudios.', '🎙️', 'conversa', 'bronze', 10, 'áudios'],
    ['msgs_1000', 'Mil mensagens', 'Troquem 1.000 mensagens.', '📨', 'conversa', 'prata', 1000, 'mensagens'],
    ['msgs_10000', 'Papo infinito', 'Troquem 10.000 mensagens.', '♾️', 'conversa', 'ouro', 10000, 'mensagens'],
    ['first_moment', 'Primeira memória', 'Guardem o primeiro momento.', '📸', 'momentos', 'bronze', 1, 'momento'],
    ['moments_25', 'Álbum de nós', 'Guardem 25 momentos.', '🖼️', 'momentos', 'prata', 25, 'momentos'],
    ['moments_100', 'Cem lembranças', 'Guardem 100 momentos.', '🎞️', 'momentos', 'ouro', 100, 'momentos'],
    ['capsule_1', 'Carta para o futuro', 'Selem a primeira cápsula do tempo.', '💌', 'momentos', 'bronze', 1, 'cápsula'],
    ['capsule_open', 'O futuro chegou', 'Abram uma cápsula do tempo.', '📬', 'momentos', 'prata', 1, 'cápsula aberta'],
    ['coins_1000', 'Primeiros 1.000', 'Tenha 1.000 Elo Coins de uma vez.', '🪙', 'loja', 'bronze', 1000, 'Coins'],
    ['coins_5000', 'Cofrinho cheio', 'Tenha 5.000 Elo Coins de uma vez.', '💰', 'loja', 'prata', 5000, 'Coins'],
    ['gift_1', 'Presente surpresa', 'Mandem um presente pelo Chat.', '🎁', 'loja', 'bronze', 1, 'presente'],
    ['bag_10', 'Colecionadores', 'Comprem 10 itens na Loja.', '🛍️', 'loja', 'prata', 10, 'itens'],
    ['friends_1', 'Primeiro Elo amigo', 'Façam amizade com outro Elo.', '🤝', 'amigos', 'bronze', 1, 'Elo amigo'],
    ['friends_5', 'Turma do Elo', 'Tenham 5 Elos amigos.', '🎉', 'amigos', 'prata', 5, 'Elos amigos'],
    ['recanto_1', 'Primeira colheita', 'Colha algo no Recanto.', '🌱', 'recanto', 'bronze', 1, 'colheita'],
    ['recanto_100', 'Mãos na terra', 'Colha 100 vezes no Recanto.', '🥕', 'recanto', 'prata', 100, 'colheitas'],
    ['recanto_1000', 'Celeiro cheio', 'Colha 1.000 vezes no Recanto.', '🌾', 'recanto', 'ouro', 1000, 'colheitas']
];
export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map(a => a[0]);
export const achievementName = id => (ACHIEVEMENTS.find(a => a[0] === id) || [])[1] || 'Conquista';
export const achievementEmoji = id => (ACHIEVEMENTS.find(a => a[0] === id) || [])[3] || '🏆';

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
