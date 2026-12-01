// Contagem regressiva da Chama na Home.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { formatDailyQuestCountdown, getTimeUntilNextDay } from '../quests/daily-quests.js';
import { getStreakData } from './streak.js';

let streakCountdownInterval = null;
const updateHomeStreakCountdown = () => {
    const el = document.getElementById('home-streak-countdown');
    if (!el) return;
    const remaining = getTimeUntilNextDay();
    const streakNow = getStreakData(coupleData);
    if (streakNow.bothChecked) {
        el.textContent = 'SEGURA 🔥';
    } else {
        el.textContent = formatDailyQuestCountdown(remaining);
    }
    const box = el.closest('.elo-streak-countdown');
    if (box) box.classList.toggle('urgent', !streakNow.bothChecked && remaining <= 3*60*60*1000);
};
export const stopHomeStreakCountdown = () => {
    if (streakCountdownInterval) {
        clearInterval(streakCountdownInterval);
        streakCountdownInterval = null;
    }
};
export const startHomeStreakCountdown = () => {
    if (window.activeTab !== 'home' || document.hidden) return;
    updateHomeStreakCountdown();
    if (!streakCountdownInterval) streakCountdownInterval = setInterval(updateHomeStreakCountdown,1000);
};
