// Chama do casal: dados, recompensas e check-in diário.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { STREAK_REWARDS } from '../../shared/elo-economy-v37.js';
import { backgroundChatTask } from '../chat/actions.js';
import { callEconomy } from '../core/worker-client.js';
import { createPartnerNotification } from '../notifications/center.js';
import { getGameDateKey } from '../quests/daily-quests.js';
import { updateUI } from '../ui/render.js';
import { streakStateFor } from './streak-state.js';

export const getStreakData = data => streakStateFor(data, getGameDateKey());
export const getNextStreakReward = current => {
    const next = Object.keys(STREAK_REWARDS).map(Number).sort((a,b)=>a-b).find(v=>v>Number(current||0));
    return next ? {days:next,reward:STREAK_REWARDS[next]} : null;
};

window.checkInToday = async (buttonEl = null) => {
    if (!coupleData || !currentUser) return;
    const today = getGameDateKey();
    const beforeCheckInData = coupleData;
    const localStreak = getStreakData(coupleData);
    if (localStreak.today?.[currentUser.uid] === today) return showToast('Você já fez seu check-in de hoje! 🔥', 'info');

    // Feedback otimista: a chama responde no toque, sem esperar a transação remota.
    if (buttonEl) {
        if (buttonEl.dataset.busy === '1') return;
        buttonEl.dataset.busy = '1';
        buttonEl.disabled = true;
        buttonEl.classList.remove('opacity-70');
        buttonEl.classList.add('bg-emerald-600');
        buttonEl.innerHTML = '<i class="ph-fill ph-check-circle text-xl"></i> Sua parte está feita!';
    }
    coupleData = {
        ...coupleData,
        streak: {...localStreak, today:{...(localStreak.today||{}), [currentUser.uid]:today}, status:'at_risk'},
        users:{...(coupleData.users||{}), [currentUser.uid]:{...(coupleData.users?.[currentUser.uid]||{}), checkedInToday:true, lastCheckInDate:today}}
    };
    updateUI();
    showToast('Check-in registrado no seu aparelho ❤️', 'success');

    let result = null;
    try {
        // V37 · Check-in, Chama e marcos são calculados e pagos pelo servidor.
        result = await callEconomy('streak.checkin', { today });
        if (!result.already) backgroundChatTask(createPartnerNotification({ title: '🔥 Check-in do casal', body: `${coupleData?.users?.[currentUser.uid]?.name || 'Seu amor'} fez o check-in de hoje.`, type: 'checkin' }), 'Push da chama');
        if (result.completed) {
            showToast(`🔥 Chama ${result.streak}! +${result.reward} Elo Coins`, 'success');
            if (result.milestone) setTimeout(() => showToast(`🔥 ${result.streak} dias! +${result.milestone} Coins para cada um`, 'reward'), 1800);
        }
    } catch (err) {
        console.error(err);
        showToast(err.message || 'Erro ao registrar check-in.', 'error');
        coupleData = beforeCheckInData;
        updateUI();
        if (buttonEl) { buttonEl.dataset.busy='0'; buttonEl.disabled=false; }
    }
};
