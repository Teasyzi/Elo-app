// Estado da Chama a partir do documento do Elo. Sem DOM nem Firebase, para os testes.

const createEmptyStreak = () => ({
    current: 0, longest: 0, lastCompletedDate: '', status: 'waiting', today: {}
});

// `today` é o mapa de quem já fez check-in hoje: { uid: 'AAAA-MM-DD' }.
export const streakStateFor = (data, todayKey) => {
    const users = data?.users || {};
    const streak = { ...createEmptyStreak(), ...(data?.streak || {}) };
    const today = Object.fromEntries(Object.entries(streak.today || {}).filter(([, day]) => day === todayKey));
    const ids = Object.keys(users);
    const checkedUsers = ids.filter(uid => today[uid]);
    const hasPartner = ids.length >= 2;
    const bothChecked = hasPartner && checkedUsers.length === ids.length;
    let status = 'waiting';
    if (!hasPartner) status = 'waiting_partner';
    else if (bothChecked) status = 'completed';
    else if (checkedUsers.length) status = 'at_risk';
    return { ...streak, today, status, checkedUsers, bothChecked, hasPartner };
};
