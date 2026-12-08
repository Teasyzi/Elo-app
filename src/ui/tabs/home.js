// Aba Início: monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML.

import { S } from '../../core/state.js';
import { getUserLevelInfo } from '../../core/progress.js';
import { getNextMilestone, getRelationshipDays } from '../../elo/couple.js';
import { MOODS } from '../../home/extras.js';
import { formatDailyQuestCountdown, getDailyQuestsForUser, getGameDateKey, getTimeUntilNextDay } from '../../quests/daily-quests.js';
import { getNextStreakReward } from '../../streak/streak.js';
import { escapeHTML } from '../html.js';
import { countdownCardHTML } from '../../home/countdown.js';
import { thinkingCardHTML } from '../../home/thinking.js';
import { recantoEntryHTML } from '../../recanto/index.js';

// V37 · Etapa 5: no lugar de "Suas coins" (já estão no cabeçalho), os dias juntos.
const homeTogetherStat = () => {
    const days = getRelationshipDays(coupleData);
    if (days === null) return `<button data-click="openRelationshipDateModal()" class="elo-home-stat"><i class="ph-fill ph-calendar-heart"></i><span><small>Juntos</small><b class="is-cta">Definir</b></span></button>`;
    return `<button data-click="openRelationshipDateModal()" class="elo-home-stat"><i class="ph-fill ph-calendar-heart"></i><span><small>Juntos há</small><b>${days.toLocaleString('pt-BR')}<em> ${days === 1 ? 'dia' : 'dias'}</em></b></span></button>`;
};

export function renderHomeTab({ stats, myData, streak, today, myCheckedToday, partnerUid, partnerData }) {
    let html = '';
    const synergy = Math.min(100, Math.max(0, Number(stats.synergy ?? 50)));
    const levelInfo = getUserLevelInfo(coupleData, currentUser.uid);
    const todaysQuests = getDailyQuestsForUser(currentUser.uid);
    const completedTodayCount = todaysQuests.filter(q => coupleData.quests?.[`${q.instanceId}_${currentUser.uid}`] === 'completed').length;
    const nextQuest = todaysQuests.find(q => !coupleData.quests?.[`${q.instanceId}_${currentUser.uid}`]) || null;
    const nextMilestone = getNextMilestone(streak.current || 0);
    const streakProgress = Math.min(100, Math.max(0, ((streak.current || 0) / nextMilestone) * 100));
    const nextStreakReward = getNextStreakReward(streak.current || 0);
    const streakRemainingMs = getTimeUntilNextDay();
    const streakUrgent = streakRemainingMs <= 3*60*60*1000;
    const partnerCheckedToday = partnerData?.lastCheckInDate === today;
    const relationshipDays = getRelationshipDays(coupleData);
    const todayMood = coupleData?.moodCheckins?.[currentUser.uid]?.date===getGameDateKey()?coupleData.moodCheckins[currentUser.uid]:null;
    const partnerMood = partnerUid&&coupleData?.moodCheckins?.[partnerUid]?.date===getGameDateKey()?coupleData.moodCheckins[partnerUid]:null;
    const statusText = !partnerData
        ? 'Conecte seu amor para começar a jornada.'
        : streak.bothChecked
            ? 'Vocês cuidaram do Elo hoje. ❤️'
            : myCheckedToday
                ? `${escapeHTML(partnerData.name)} ainda precisa fazer a parte de hoje.`
                : 'Tem coisa boa esperando vocês hoje.';

    html = `
                <div class="elo-home-v2">
                    <!-- HERO / FIO VERMELHO -->
                    <section class="elo-home-cover">
                        <div class="elo-home-thread elo-home-thread-a"></div>
                        <div class="elo-home-thread elo-home-thread-b"></div>
                        <div class="elo-home-cover-top">
                            <div>
                                <p class="elo-home-eyebrow">Nosso Elo</p>
                                <h2>${escapeHTML(myData.name || 'Você')} <span>&</span> ${partnerData ? escapeHTML(partnerData.name) : 'seu amor'}</h2>
                                <p class="elo-home-status">${statusText}</p>
                            </div>
                            <button data-click="openCoupleModal()" class="elo-home-round-action" aria-label="Abrir dados do casal"><i class="ph-fill ph-heart"></i></button>
                        </div>

                        <div class="elo-home-couple-scene">
                            <svg class="elo-home-akai-thread" viewBox="0 0 340 150" preserveAspectRatio="none" role="button" tabindex="0" aria-label="Tocar o fio Akai Ito" data-click="pulseEloThread(event)" data-enter="pulseEloThread(event)" data-enter-space><path class="elo-home-akai-thread-shadow" d="M4 112 C54 102 79 82 115 94 C140 103 146 79 160 69 C166 64 169 60 170 55 C171 60 174 64 180 69 C194 79 200 103 225 94 C261 82 286 102 336 112"/><path class="elo-home-akai-thread-main" d="M4 112 C54 102 79 82 115 94 C140 103 146 79 160 69 C166 64 169 60 170 55 C171 60 174 64 180 69 C194 79 200 103 225 94 C261 82 286 102 336 112"/><path class="elo-home-akai-thread-heart" d="M170 55 C153 35 132 51 138 70 C144 89 170 101 170 101 C170 101 196 89 202 70 C208 51 187 35 170 55"/></svg>
                            <div class="elo-home-person is-me">
                                <div class="elo-home-avatar">${renderAvatar(myData.character, currentUser?.uid)}</div>
                                <span>${escapeHTML(myData.name || 'Você')}</span>
                            </div>
                            <div class="elo-home-person is-partner">
                                <div class="elo-home-avatar">${partnerData ? renderAvatar(partnerData.character, partnerUid) : '<i class="ph-fill ph-user-plus elo-home-empty-avatar"></i>'}</div>
                                <span>${partnerData ? escapeHTML(partnerData.name) : 'Aguardando'}</span>
                            </div>
                        </div>

                        <div class="elo-home-stats">
                            <button data-click="openSynergyInfo()" class="elo-home-stat"><i class="ph-fill ph-link"></i><span><small>Sinergia</small><b>${synergy}<em>/100</em></b></span></button>
                            ${homeTogetherStat()}
                            <button data-click="openProfileModal()" class="elo-home-stat"><i class="ph-fill ph-sparkle"></i><span><small>Nível</small><b>${levelInfo.level}</b></span></button>
                        </div>
                    </section>

                    <!-- O QUE IMPORTA HOJE -->
                    <section class="elo-home-panel elo-home-today">
                        <div class="elo-home-panel-heading">
                            <div><p class="elo-home-eyebrow">Hoje no Elo</p><h3>O que espera por você</h3></div>
                            <span class="elo-home-level-pill">${levelInfo.xp.toLocaleString('pt-BR')} XP</span>
                        </div>
                        <div class="elo-home-xp"><div style="width:${levelInfo.progress}%"></div></div>
                        <p class="elo-home-xp-caption">${levelInfo.next ? `${levelInfo.remaining} XP para o próximo nível` : 'Você chegou ao nível máximo ✨'}</p>
                        <div class="elo-home-today-grid">
                            <button data-click="switchTab('quests')" class="elo-home-feature-card">
                                <span class="elo-home-feature-icon">🎯</span><div><small>Missões</small><b>${completedTodayCount}/4 concluídas</b><p>${nextQuest ? escapeHTML(nextQuest.title) : 'Tudo feito por hoje ✨'}</p></div><i class="ph-bold ph-caret-right"></i>
                            </button>
                            <button data-click="switchTab('chat')" class="elo-home-feature-card">
                                <span class="elo-home-feature-icon">💌</span><div><small>Chat</small><b>${S.chatUnreadCount ? `${S.chatUnreadCount} ${S.chatUnreadCount===1?'nova mensagem':'novas mensagens'}` : 'Seu amor está a um toque'}</b><p>${partnerData ? `Conversar com ${escapeHTML(partnerData.name)}` : 'Seu espaço de conversa'}</p></div><i class="ph-bold ph-caret-right"></i>
                            </button>
                        </div>
                    </section>

                    <!-- PENSANDO EM VOCÊ -->
${thinkingCardHTML({ partnerUid, partnerData })}

                    <!-- CHAMA -->
                    ${partnerData ? `
                    <section id="elo-streak-card" class="elo-home-panel elo-home-fire">
                        <div class="elo-home-fire-head">
                            <div class="elo-home-fire-title"><span class="elo-home-fire-icon"><i class="ph-fill ph-fire"></i></span><div><small>Chama do casal</small><b>${streak.current || 0} <em>dias</em></b></div></div>
                            <div class="elo-home-record"><small>Recorde</small><b>${streak.longest || 0}</b></div>
                        </div>
                        <div class="elo-streak-countdown ${streakUrgent && !streak.bothChecked ? 'urgent' : ''}">
                            <div><p>${streak.bothChecked ? 'Status de hoje' : 'Tempo para manter a chama'}</p><span>${streak.bothChecked ? 'Os dois cuidaram do Elo hoje ❤️' : 'Os dois precisam concluir antes da virada.'}</span></div>
                            <strong id="home-streak-countdown">${streak.bothChecked ? 'SEGURA 🔥' : formatDailyQuestCountdown(streakRemainingMs)}</strong>
                        </div>
                        <div class="elo-home-fire-progress"><div style="width:${streakProgress}%"></div></div>
                        <div class="elo-home-fire-people">
                            <div><span>${escapeHTML(myData.name || 'Você')}</span><b class="${myCheckedToday ? 'is-done' : 'is-pending'}">${myCheckedToday ? '✓ Fez hoje' : '○ Falta fazer'}</b></div>
                            <div><span>${escapeHTML(partnerData.name)}</span><b class="${partnerCheckedToday ? 'is-done' : 'is-waiting'}">${partnerCheckedToday ? '✓ Fez hoje' : '○ Ainda não'}</b></div>
                        </div>
                        ${!myCheckedToday ? `<button data-click="checkInToday(this)" class="elo-home-fire-action"><i class="ph-fill ph-fire"></i> Manter a Chama Hoje</button>` : `<div class="elo-home-fire-done">${streak.bothChecked ? '🔥 Chama mantida!' : '❤️ Sua parte está feita. Aguardando seu amor.'}</div>`}
                        <p class="elo-home-fire-reward">${nextStreakReward ? `Próximo prêmio: ${nextStreakReward.days} dias · +${nextStreakReward.reward} Coins` : 'Todos os grandes marcos alcançados 🏆'}</p>
                    </section>
                    ` : `
                    <section class="elo-home-panel elo-home-connect">
                        <span>🧵</span><div><p class="elo-home-eyebrow">O fio ainda está solto</p><h3>Conecte seu amor</h3><p>Compartilhe o código e comecem a construir esse Elo juntos.</p></div>
                        <button data-click="openCoupleModal()">Ver código do convite</button>
                    </section>`}

                    <!-- JUNTOS -->
                    <section class="elo-home-section">
                        <div class="elo-home-panel-heading">
                            <div><p class="elo-home-eyebrow">Juntos</p><h3>Momentos que aproximam</h3></div>
                            <span class="elo-home-soft-label">Escolham algo</span>
                        </div>
                        <div class="elo-home-activities">
                            <button data-click="openCoupleGame()" class="elo-home-activity is-featured"><span>⚡</span><div><b>Jogo rápido</b><p>Isso ou aquilo, sintonia e muito mais</p></div><i class="ph-bold ph-arrow-up-right"></i></button>
                            <button data-click="openDailyQuestion()" class="elo-home-activity"><span>💭</span><div><b>Pergunta do dia</b><p>Descubram novas respostas juntos</p></div></button>
                            <button data-click="openMoodCheckin()" class="elo-home-activity"><span>${todayMood?MOODS.find(m=>m[0]===todayMood.mood)?.[1]||'😊':'😊'}</span><div><b>Como estou</b><p>${partnerMood?'Seu amor também respondeu':'Um check-in só de vocês'}</p></div></button>
                            <button data-click="openMomentsModal()" class="elo-home-activity"><span>📸</span><div><b>Nossos momentos</b><p>Fotos e lembranças do casal</p></div></button>
                        </div>
${recantoEntryHTML()}
                        <div class="elo-home-mini-actions">
                            <button data-click="openCapsulesModal()"><span>💌</span><div><b>Cápsula do tempo</b><small>Para o futuro</small></div></button>
                            <button data-click="openWeeklyRecap()"><span>📊</span><div><b>Resumo do Elo</b><small>Como vocês estão</small></div></button>
                        </div>
                    </section>

                    <!-- CONTAGEM REGRESSIVA -->
${partnerData ? countdownCardHTML() : ''}

                    <!-- HISTÓRIA -->
                    <section class="elo-home-story">
                        <button data-click="openRelationshipDateModal()" class="elo-home-story-main">
                            <div><p class="elo-home-eyebrow">Nossa história</p><h3>${relationshipDays===null?'Quando tudo começou ❤️':`${relationshipDays.toLocaleString('pt-BR')} dias juntos`}</h3><p>${coupleData.relationshipStartDate?new Date(`${coupleData.relationshipStartDate}T12:00:00`).toLocaleDateString('pt-BR'):'Toque para definir a data do relacionamento'}</p></div>
                            <i class="ph-bold ph-calendar-heart"></i>
                        </button>
                        <button data-click="openActivityModal()" class="elo-home-achievements"><span>🏆</span><div><b>Conquistas</b><small>Marcos de vocês</small></div><i class="ph-bold ph-caret-right"></i></button>
                    </section>
                </div>`;
    return html;
}
