// Aba Missões (renovada na Etapa 5: anel do dia, emoji por missão, comemorações): monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML.

import { getMissionXP, getUserCoins, getUserLevelInfo } from '../../core/progress.js';
import { getDailyQuestsForUser, getGameDateKey, refreshDailyQuests } from '../../quests/daily-quests.js';
import { escapeHTML } from '../html.js';
import { noticeQuestProgress, questEmoji } from '../../quests/quest-visuals.js';

const ring = (done, total) => {
    const r = 26, c = 2 * Math.PI * r, p = total ? done / total : 0;
    return `<svg class="elo-quests-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" class="bg"/><circle cx="32" cy="32" r="${r}" class="fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg>`;
};

export function renderQuestsTab({ partnerUid, partnerData }) {
    const quests = refreshDailyQuests();
    const stateOf = q => coupleData.quests?.[`${q.instanceId}_${currentUser.uid}`];
    const done = quests.filter(q => stateOf(q) === 'completed');
    const waiting = quests.filter(q => stateOf(q) === 'pending_approval').length;
    const left = quests.filter(q => stateOf(q) !== 'completed');
    const coinsLeft = left.reduce((s, q) => s + (Number(q.reward) || 0), 0);
    const xpLeft = left.reduce((s, q) => s + (Number(q.xp) || 0), 0);
    noticeQuestProgress(getGameDateKey(), quests, stateOf);
    const allDone = quests.length > 0 && done.length >= quests.length;

    return `
            <div class="elo-quests space-y-3 pb-4">
                <section class="elo-quests-hero${allDone ? ' is-done' : ''}">
                    <div class="elo-quests-ring-wrap">${ring(done.length, quests.length)}<span><b>${done.length}</b>/${quests.length}</span></div>
                    <div class="min-w-0 flex-1">
                        <p class="elo-quests-kicker">Missões do dia</p>
                        <h2>${allDone ? 'Tudo feito hoje! 🏆' : done.length ? 'Continue assim ✨' : 'Bora começar? 💪'}</h2>
                        <p class="elo-quests-sub">${allDone ? 'Amanhã chegam missões novas.' : `Ainda dá para ganhar <b>+${coinsLeft}</b> Coins e <b>+${xpLeft}</b> XP`}${waiting ? ` · ${waiting} esperando aprovação` : ''}</p>
                    </div>
                    <div class="elo-quests-timer"><small>Novas em</small><b id="daily-quest-timer">--:--:--</b></div>
                </section>
                <p class="elo-quests-note"><i class="ph-fill ph-lock-key"></i> Suas missões são secretas e diferentes das do seu amor. Ao concluir, seu amor aprova e você ganha a recompensa.</p>
                <div class="space-y-2.5">
                    ${quests.map((q, i) => {
                        const st = stateOf(q);
                        const diff = q.difficulty === 'hard' ? 'hard' : q.difficulty === 'medium' ? 'medium' : 'easy';
                        let action = `<button data-click="requestQuestApproval('${q.instanceId}')" class="elo-quest-btn" aria-label="Marcar missão como concluída"><i class="ph-bold ph-check"></i> Fiz</button>`;
                        if (st === 'pending_approval') action = `<button data-click="openCancelQuestApprovalModal('${q.instanceId}')" class="elo-quest-btn is-waiting"><i class="ph-bold ph-hourglass-medium"></i> Esperando<small>desfazer</small></button>`;
                        if (st === 'rejected') action = `<button data-click="requestQuestApproval('${q.instanceId}')" class="elo-quest-btn is-rejected"><i class="ph-bold ph-arrow-clockwise"></i> De novo</button>`;
                        if (st === 'completed') action = `<span class="elo-quest-done"><i class="ph-bold ph-check"></i></span>`;
                        return `
                    <article class="elo-quest is-${diff}${st === 'completed' ? ' is-completed' : ''}${st === 'rejected' ? ' is-rejected' : ''}" style="animation-delay:${i * 0.05}s">
                        <span class="elo-quest-emoji">${questEmoji(q)}</span>
                        <div class="min-w-0 flex-1">
                            <h4>${escapeHTML(q.title)}</h4>
                            ${st === 'rejected' ? '<p class="elo-quest-warn">Seu amor não aprovou desta vez. Dá para fazer e mandar de novo.</p>' : ''}
                            <div class="elo-quest-chips"><span class="elo-quest-diff">${escapeHTML(q.difficultyLabel || '')}</span><span class="is-coin"><i class="ph-fill ph-coin"></i> +${q.reward}</span><span class="is-xp"><i class="ph-fill ph-lightning"></i> +${q.xp} XP</span></div>
                        </div>
                        <div class="shrink-0">${action}</div>
                    </article>`;
                    }).join('')}
                </div>
                ${(() => {
                    if (!partnerUid || !partnerData) return '';
                    const pending = getDailyQuestsForUser(partnerUid).filter(q => coupleData.quests?.[`${q.instanceId}_${partnerUid}`] === 'pending_approval');
                    if (!pending.length) return `<div class="elo-quests-partner"><i class="ph-fill ph-lock-key"></i><p>As missões de ${escapeHTML(partnerData.name)} são secretas. Você vê uma quando ${escapeHTML(partnerData.name)} pedir aprovação.</p></div>`;
                    return `<section class="space-y-2"><p class="elo-quests-kicker is-green">Para você aprovar</p>${pending.map(q => `
                    <article class="elo-quest-approve">
                        <div class="flex items-start gap-3"><span class="elo-quest-emoji">${questEmoji(q)}</span><div class="min-w-0 flex-1"><small>${escapeHTML(partnerData.name)} concluiu:</small><h4>${escapeHTML(q.title)}</h4><div class="elo-quest-chips"><span class="is-coin"><i class="ph-fill ph-coin"></i> +${q.reward}</span><span class="is-xp"><i class="ph-fill ph-lightning"></i> +${q.xp} XP</span></div></div></div>
                        <div class="grid grid-cols-2 gap-2 mt-3"><button data-click="openRejectQuestModal('${q.instanceId}', '${partnerUid}')" class="elo-quest-approve-no">Recusar</button><button data-click="approveQuest('${q.instanceId}', '${partnerUid}', ${q.reward}, ${q.xp})" class="elo-quest-approve-yes">Aprovar 💚</button></div>
                    </article>`).join('')}</section>`;
                })()}
            </div>`;
}
