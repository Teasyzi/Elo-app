// Missões: pedir, confirmar, cancelar, aprovar e recusar.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { adminCompleteMission, isAdminSandboxActive } from '../admin/admin.js';
import { db } from '../core/firebase.js';
import { doc } from 'firebase/firestore';
import { backgroundChatTask } from '../chat/actions.js';
import { getQuestByInstanceId } from '../core/progress.js';
import { callEconomy } from '../core/worker-client.js';
import { createPartnerNotification } from '../notifications/center.js';
import { escapeHTML } from '../ui/html.js';
import { updateUI } from '../ui/render.js';

window.requestQuestApproval = (questId) => {
    // Sandbox ADM: concluir já finaliza e recompensa, sem esperar aprovação.
    if (isAdminSandboxActive()) return adminCompleteMission(questId);
    if (!coupleData || !currentUser) return;

    const quest = getQuestByInstanceId(questId, currentUser.uid);
    if (!quest) return showToast('Missão não encontrada.', 'error');

    const stateKey = `${questId}_${currentUser.uid}`;
    const state = coupleData.quests?.[stateKey];

    if (state === 'completed') {
        return showToast('Essa missão já foi concluída e aprovada.', 'info');
    }

    if (state === 'pending_approval') {
        return openCancelQuestApprovalModal(questId);
    }

    openGenericModal(`
                <div class="space-y-4">
                    <div class="flex items-start justify-between gap-3">
                        <div>
                            <p class="text-[10px] uppercase tracking-widest font-black text-orange-400">Confirmar conclusão</p>
                            <h3 class="text-xl font-black text-white mt-1">Você realmente concluiu?</h3>
                        </div>
                        <button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-300 shrink-0">✕</button>
                    </div>

                    <div class="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                        <p class="text-sm font-black text-white">${escapeHTML(quest.title)}</p>
                        <div class="flex flex-wrap gap-2 mt-3">
                            <span class="text-[10px] font-black px-2 py-1 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">+${quest.reward} Coins</span>
                            <span class="text-[10px] font-black px-2 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">+${quest.xp} XP</span>
                            <span class="text-[10px] font-black px-2 py-1 rounded-lg bg-slate-800 text-slate-400">${escapeHTML(quest.difficultyLabel || quest.difficulty || '')}</span>
                        </div>
                    </div>

                    <p class="text-xs text-slate-400 leading-relaxed">
                        Ao confirmar, seu amor poderá ver o conteúdo desta missão e decidir se ela foi realmente concluída.
                    </p>

                    <div class="grid grid-cols-2 gap-2">
                        <button data-click="closeGenericModal()" class="bg-slate-800 border border-slate-700 text-slate-300 font-black py-3 rounded-xl">
                            Ainda não fiz
                        </button>
                        <button data-click="confirmQuestCompletion('${questId}')" class="bg-gradient-to-r from-orange-500 to-pink-600 text-white font-black py-3 rounded-xl">
                            Sim, concluí
                        </button>
                    </div>
                </div>
            `);
};

window.confirmQuestCompletion = async (questId) => {
    if (isAdminSandboxActive()) return adminCompleteMission(questId);
    if (!coupleData || !currentUser) return;

    const quest = getQuestByInstanceId(questId, currentUser.uid);
    if (!quest) return showToast('Missão não encontrada.', 'error');

    const stateKey = `${questId}_${currentUser.uid}`;
    const currentState = coupleData.quests?.[stateKey];

    if (currentState === 'completed') {
        closeGenericModal();
        return showToast('Essa missão já foi aprovada.', 'info');
    }

    if (currentState === 'pending_approval') {
        closeGenericModal();
        return showToast('Essa missão já está aguardando aprovação.', 'info');
    }

    // Feedback local imediato.
    coupleData = {
        ...coupleData,
        quests: {
            ...(coupleData.quests || {}),
            [stateKey]: 'pending_approval'
        }
    };
    closeGenericModal();
    if (window.activeTab === 'quests') updateUI();

    try {
        await callEconomy('quest.request', { questId });

        // A missão só é revelada ao parceiro depois desta confirmação.
        backgroundChatTask(createPartnerNotification({
            title: '🎯 Missão para aprovar',
            body: `${coupleData?.users?.[currentUser.uid]?.name || 'Seu amor'} concluiu: ${quest.title}.`,
            type: 'quest',
            data: {
                questId,
                title: quest.title,
                reward: quest.reward,
                xp: quest.xp,
                difficulty: quest.difficulty
            }
        }), 'Notificação de missão');

        showToast('Missão enviada para aprovação!', 'success');
    } catch (err) {
        console.error('Enviar missão para aprovação:', err);

        // Reverte o estado otimista em caso de falha.
        const nextQuests = {...(coupleData.quests || {})};
        delete nextQuests[stateKey];
        coupleData = {...coupleData, quests: nextQuests};
        if (window.activeTab === 'quests') updateUI();

        showToast('Não foi possível enviar a missão para aprovação.', 'error');
    }
};

window.openCancelQuestApprovalModal = (questId) => {
    if (!coupleData || !currentUser) return;

    const stateKey = `${questId}_${currentUser.uid}`;
    if (coupleData.quests?.[stateKey] !== 'pending_approval') {
        return showToast('Essa missão não está aguardando aprovação.', 'info');
    }

    const quest = getQuestByInstanceId(questId, currentUser.uid);

    openGenericModal(`
                <div class="space-y-4">
                    <div>
                        <p class="text-[10px] uppercase tracking-widest font-black text-orange-400">Aguardando aprovação</p>
                        <h3 class="text-xl font-black text-white mt-1">Desfazer envio?</h3>
                        <p class="text-xs text-slate-400 mt-2">Use isso se você marcou a missão sem querer ou percebeu que ainda não concluiu.</p>
                    </div>

                    <div class="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                        <p class="text-sm font-black text-white">${escapeHTML(quest?.title || 'Missão')}</p>
                    </div>

                    <div class="grid grid-cols-2 gap-2">
                        <button data-click="closeGenericModal()" class="bg-slate-800 border border-slate-700 text-slate-300 font-black py-3 rounded-xl">
                            Manter envio
                        </button>
                        <button data-click="cancelQuestApproval('${questId}')" class="bg-red-500/15 border border-red-500/25 text-red-300 font-black py-3 rounded-xl">
                            Desfazer
                        </button>
                    </div>
                </div>
            `);
};

window.cancelQuestApproval = async (questId) => {
    if (!coupleData || !currentUser) return;

    const stateKey = `${questId}_${currentUser.uid}`;
    if (coupleData.quests?.[stateKey] !== 'pending_approval') {
        closeGenericModal();
        return showToast('Essa missão já mudou de estado.', 'info');
    }

    const quest = getQuestByInstanceId(questId, currentUser.uid);

    try {
        await callEconomy('quest.cancel', { questId });

        const nextQuests = {...(coupleData.quests || {})};
        delete nextQuests[stateKey];
        coupleData = {...coupleData, quests: nextQuests};

        closeGenericModal();
        if (window.activeTab === 'quests') updateUI();

        backgroundChatTask(createPartnerNotification({
            title: '↩️ Pedido de missão cancelado',
            body: `${coupleData?.users?.[currentUser.uid]?.name || 'Seu amor'} retirou uma missão que estava aguardando aprovação.`,
            type: 'quest_cancelled',
            data: {questId}
        }), 'Cancelamento de missão');

        showToast('Envio desfeito. A missão voltou para você.', 'info');
    } catch (err) {
        console.error('Cancelar aprovação de missão:', err);
        showToast('Não foi possível desfazer o envio.', 'error');
    }
};

window.approveQuest = async (questId, partnerId, reward, xp) => {
    if (!coupleData || !partnerId || partnerId === currentUser.uid) return;

    const quest = getQuestByInstanceId(questId, partnerId);
    const safeReward = Number(quest?.reward ?? reward ?? 0);
    const safeXP = Number(quest?.xp ?? xp ?? 0);
    const stateKey = `${questId}_${partnerId}`;
    const ref = doc(db, 'relationships', coupleId);

    try {
        // V37 · Recompensa calculada e creditada pelo servidor a partir do catálogo.
        try { await callEconomy('quest.approve', { questId, partnerId }); }
        catch (serverErr) {
            if (serverErr?.code === 'quest_not_pending') throw new Error('QUEST_NOT_PENDING');
            throw serverErr;
        }

        backgroundChatTask(createPartnerNotification({
            title: '🏆 Missão aprovada!',
            body: `Você ganhou ${safeReward} Elo Coins e ${safeXP} XP.`,
            type: 'quest_approved',
            data: {questId, reward: safeReward, xp: safeXP}
        }), 'Aprovação de missão');

        showToast(`Aprovado! ${coupleData.users?.[partnerId]?.name || 'Seu amor'} recebeu as recompensas.`, 'success');
    } catch (err) {
        console.error('Aprovar missão:', err);

        if (err?.message === 'QUEST_NOT_PENDING' || err?.code === 'quest_not_pending') {
            showToast('Essa missão já foi aprovada, recusada ou cancelada.', 'info');
        } else {
            showToast('Não foi possível aprovar a missão.', 'error');
        }
    }
};

window.openRejectQuestModal = (questId, partnerId) => {
    if (!coupleData || !partnerId || partnerId === currentUser.uid) return;

    const stateKey = `${questId}_${partnerId}`;
    if (coupleData.quests?.[stateKey] !== 'pending_approval') {
        return showToast('Essa missão não está aguardando sua decisão.', 'info');
    }

    const quest = getQuestByInstanceId(questId, partnerId);
    const partnerName = coupleData.users?.[partnerId]?.name || 'Seu amor';

    openGenericModal(`
                <div class="space-y-4">
                    <div class="flex items-start justify-between gap-3">
                        <div>
                            <p class="text-[10px] uppercase tracking-widest font-black text-red-400">Recusar conclusão</p>
                            <h3 class="text-xl font-black text-white mt-1">A missão não foi concluída?</h3>
                        </div>
                        <button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-300 shrink-0">✕</button>
                    </div>

                    <div class="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                        <p class="text-[10px] text-slate-500 font-black uppercase">${escapeHTML(partnerName)} marcou:</p>
                        <p class="text-sm font-black text-white mt-1">${escapeHTML(quest?.title || 'Missão')}</p>
                    </div>

                    <p class="text-xs text-slate-400 leading-relaxed">
                        Ao recusar, nenhuma recompensa será entregue e a missão voltará para ${escapeHTML(partnerName)} tentar novamente.
                    </p>

                    <div class="grid grid-cols-2 gap-2">
                        <button data-click="closeGenericModal()" class="bg-slate-800 border border-slate-700 text-slate-300 font-black py-3 rounded-xl">
                            Voltar
                        </button>
                        <button data-click="rejectQuest('${questId}','${partnerId}')" class="bg-red-600 text-white font-black py-3 rounded-xl">
                            Recusar
                        </button>
                    </div>
                </div>
            `);
};

window.rejectQuest = async (questId, partnerId) => {
    if (!coupleData || !partnerId || partnerId === currentUser.uid) return;

    const stateKey = `${questId}_${partnerId}`;
    const quest = getQuestByInstanceId(questId, partnerId);
    try {
        // V37 · O servidor confere se ainda está pendente e marca como recusada.
        await callEconomy('quest.reject', { questId, partnerId });

        closeGenericModal();

        backgroundChatTask(createPartnerNotification({
            title: '↩️ Missão recusada',
            body: `A missão "${quest?.title || 'Missão'}" não foi aprovada. Você pode tentar novamente.`,
            type: 'quest_rejected',
            data: {questId}
        }), 'Recusa de missão');

        showToast('Missão recusada. Nenhuma recompensa foi entregue.', 'info');
    } catch (err) {
        console.error('Recusar missão:', err);

        if (err?.message === 'QUEST_NOT_PENDING' || err?.code === 'quest_not_pending') {
            closeGenericModal();
            showToast('Essa missão já mudou de estado.', 'info');
        } else {
            showToast('Não foi possível recusar a missão.', 'error');
        }
    }
};
