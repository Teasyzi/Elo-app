// Aba Início (nova Início da Etapa 5: chama viva no coração, "Hoje" em quadradinhos): monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML.

import { S } from '../../core/state.js';
import { getUserLevelInfo } from '../../core/progress.js';
import { getRelationshipDays } from '../../elo/couple.js';
import { MOODS } from '../../home/extras.js';
import { formatDailyQuestCountdown, getDailyQuestsForUser, getGameDateKey, getTimeUntilNextDay } from '../../quests/daily-quests.js';
import { escapeHTML } from '../html.js';
import { countdownCardHTML } from '../../home/countdown.js';
import { thinkingCardHTML } from '../../home/thinking.js';
import { recantoEntryHTML } from '../../recanto/index.js';
import { flameGrowingNow, flameHTML, flameTier, nextFlameTier } from '../../streak/flame.js';
import { feedText, loadSocialFeed } from '../../social/social-cards.js';
import { updateUI } from '../render.js';

const homeTogetherStat = days => days === null
    ? `<button data-click="openRelationshipDateModal()" class="elo-home-stat"><i class="ph-fill ph-calendar-heart"></i><span><small>Juntos</small><b class="is-cta">Definir</b></span></button>`
    : `<button data-click="openRelationshipDateModal()" class="elo-home-stat"><i class="ph-fill ph-calendar-heart"></i><span><small>Juntos há</small><b>${days.toLocaleString('pt-BR')}<em> ${days === 1 ? 'dia' : 'dias'}</em></b></span></button>`;

// Próximo marco do namoro (100 dias, 1 ano, 500 dias…).
const nextLoveMilestone = days => {
    const marks = [30, 50, 100, 150, 200, 300, 365, 500];
    for (let y = 2; y <= 30; y++) marks.push(y * 365);
    for (let k = 1000; k <= 10000; k += 500) marks.push(k);
    const next = marks.sort((a, b) => a - b).find(m => m > days);
    if (!next) return null;
    const label = next % 365 === 0 ? `${next / 365} ${next === 365 ? 'ano' : 'anos'}` : `${next.toLocaleString('pt-BR')} dias`;
    return { days: next, left: next - days, label };
};

// Novidade mais recente de um Elo amigo (o mural carrega em segundo plano).
let feedAsked = false;
const friendNewsHTML = () => {
    const hasFriends = Object.keys(coupleData?.social?.friends || {}).length > 0;
    if (!hasFriends) return '';
    if (!feedAsked) {
        feedAsked = true;
        setTimeout(() => loadSocialFeed().then(loaded => { feedAsked = false; if (loaded && window.activeTab === 'home') updateUI(); }), 0);
    }
    const post = (S.socialFeed || []).find(p => p.ownerId !== coupleId);
    if (!post) return '';
    const { emoji, text } = feedText(post);
    return `
                    <button class="elo-home-news" data-click="switchTab('friends')">
                        <span class="elo-home-news-emoji">${emoji}</span>
                        <span class="min-w-0 flex-1"><small>Novidade dos amigos</small><b>${escapeHTML(post.displayName || 'Elo amigo')}</b><em>${escapeHTML(text)}</em></span>
                        <i class="ph-bold ph-caret-right"></i>
                    </button>`;
};

const tile = ({ click, emoji, label, value, done = false, accent }) => `
                            <button data-click="${click}" class="elo-home-tile${done ? ' is-done' : ''}" style="--tile:${accent}">
                                <span class="elo-home-tile-emoji">${emoji}</span>
                                ${done ? '<span class="elo-home-tile-check"><i class="ph-bold ph-check"></i></span>' : ''}
                                <small>${label}</small><b>${value}</b>
                            </button>`;

export function renderHomeTab({ stats, myData, streak, today, myCheckedToday, partnerUid, partnerData }) {
    const synergy = Math.min(100, Math.max(0, Number(stats.synergy ?? 50)));
    const levelInfo = getUserLevelInfo(coupleData, currentUser.uid);
    const todaysQuests = getDailyQuestsForUser(currentUser.uid);
    const completedTodayCount = todaysQuests.filter(q => coupleData.quests?.[`${q.instanceId}_${currentUser.uid}`] === 'completed').length;
    const questTotal = todaysQuests.length || 4;
    const streakRemainingMs = getTimeUntilNextDay();
    const streakUrgent = streakRemainingMs <= 3 * 60 * 60 * 1000;
    const partnerCheckedToday = partnerData?.lastCheckInDate === today;
    const relationshipDays = getRelationshipDays(coupleData);
    const dateKey = getGameDateKey();
    const todayMood = coupleData?.moodCheckins?.[currentUser.uid]?.date === dateKey ? coupleData.moodCheckins[currentUser.uid] : null;
    const partnerMood = partnerUid && coupleData?.moodCheckins?.[partnerUid]?.date === dateKey ? coupleData.moodCheckins[partnerUid] : null;
    const dq = coupleData?.dailyQuestion?.date === dateKey ? coupleData.dailyQuestion : null;
    const dqMine = !!dq?.answers?.[currentUser.uid];
    const dqBoth = dqMine && !!(partnerUid && dq?.answers?.[partnerUid]);
    const days = Number(streak.current || 0);
    const tier = flameTier(days);
    const nextTier = nextFlameTier(days);
    const growing = partnerData ? flameGrowingNow(days) : false;
    window.__eloStreak = streak;
    const statusText = !partnerData
        ? 'Conecte seu amor para começar a jornada.'
        : streak.bothChecked
            ? 'Vocês cuidaram do Elo hoje. ❤️'
            : myCheckedToday
                ? `${escapeHTML(partnerData.name)} ainda precisa fazer a parte de hoje.`
                : 'Tem coisa boa esperando vocês hoje.';
    const milestone = relationshipDays === null ? null : nextLoveMilestone(relationshipDays);

    return `
                <div class="elo-home-v2 elo-home-v3">
                    <!-- CASAL + CHAMA VIVA -->
                    <section class="elo-home-cover">
                        <div class="elo-home-cover-top">
                            <div class="min-w-0">
                                <p class="elo-home-eyebrow">Nosso Elo</p>
                                <h2>${escapeHTML(myData.name || 'Você')} <span>&</span> ${partnerData ? escapeHTML(partnerData.name) : 'seu amor'}</h2>
                                <p class="elo-home-status">${statusText}</p>
                            </div>
                            <button data-click="openCoupleModal()" class="elo-home-round-action" aria-label="Abrir dados do casal"><i class="ph-fill ph-heart"></i></button>
                        </div>

                        <div class="elo-home-couple-scene">
                            <svg class="elo-akai" viewBox="0 0 330 190" preserveAspectRatio="none" role="button" tabindex="0" aria-label="O fio vermelho do destino (akai ito)" data-click="pulseEloThread(event)" data-enter="pulseEloThread(event)" data-enter-space>
                                <g class="elo-akai-sway">
                                    <path class="elo-akai-glow" d="M124 141 C138 176 191 176 205 141"/>
                                    <path class="elo-akai-line" d="M124 141 C138 176 191 176 205 141"/>
                                    <path class="elo-akai-spark" d="M124 141 C138 176 191 176 205 141"/>
                                </g>
                                <g class="elo-akai-knot"><circle cx="121" cy="137" r="4.5"/><path d="M118 133 C111 128 108 135 113 136 M118 133 C114 125 121 124 120 131"/></g>
                                <g class="elo-akai-knot"><circle cx="208" cy="137" r="4.5"/><path d="M211 133 C218 128 221 135 216 136 M211 133 C215 125 208 124 209 131"/></g>
                            </svg>
                            <div class="elo-home-person is-me">
                                <div class="elo-home-avatar">${renderAvatar(myData.character, currentUser?.uid)}</div>
                                <span>${escapeHTML(myData.name || 'Você')}</span>
                            </div>
                            ${partnerData ? `
                            <button class="elo-home-heart-flame t-${tier.id}${growing ? ' is-growing' : ''}" data-click="openFlameSheet()" aria-label="Chama do casal: ${days} dias seguidos">
                                ${flameHTML(days, { size: 'md', growing })}
                                <span class="elo-home-flame-count"><b>${days}</b><small>${days === 1 ? 'dia' : 'dias'}</small></span>
                            </button>` : '<span></span>'}
                            <div class="elo-home-person is-partner">
                                <div class="elo-home-avatar">${partnerData ? renderAvatar(partnerData.character, partnerUid) : '<i class="ph-fill ph-user-plus elo-home-empty-avatar"></i>'}</div>
                                <span>${partnerData ? escapeHTML(partnerData.name) : 'Aguardando'}</span>
                            </div>
                        </div>

                        ${partnerData ? `
                        <p class="elo-akai-caption"><span lang="ja">赤い糸</span> unidos pelo fio vermelho do destino</p>
                        <div id="elo-streak-card" class="elo-home-flame-bar${streakUrgent && !streak.bothChecked ? ' is-urgent' : ''}">
                            <span class="elo-home-check ${myCheckedToday ? 'is-done' : ''}"><i class="ph-bold ${myCheckedToday ? 'ph-check' : 'ph-circle-dashed'}"></i> Você</span>
                            <span class="elo-home-flame-timer"><small>${streak.bothChecked ? 'Hoje' : 'Vira em'}</small><strong id="home-streak-countdown">${streak.bothChecked ? 'GARANTIDA' : formatDailyQuestCountdown(streakRemainingMs)}</strong></span>
                            <span class="elo-home-check ${partnerCheckedToday ? 'is-done' : ''}"><i class="ph-bold ${partnerCheckedToday ? 'ph-check' : 'ph-circle-dashed'}"></i> ${escapeHTML(partnerData.name)}</span>
                        </div>
                        ${!myCheckedToday ? `<button data-click="checkInToday(this)" class="elo-home-fire-action t-${tier.id}"><i class="ph-fill ph-fire"></i> Manter a chama hoje</button>` : ''}
                        ${nextTier && days > 0 ? `<p class="elo-home-next-tier">Faltam ${nextTier.min - days} ${nextTier.min - days === 1 ? 'dia' : 'dias'} para a <b style="color:${nextTier.color}">${escapeHTML(nextTier.name)}</b></p>` : ''}
                        ` : `
                        <div class="elo-home-connect-inline">
                            <span>🧵</span><p>O fio ainda está solto. Compartilhe o código e comecem juntos.</p>
                            <button data-click="openCoupleModal()">Ver convite</button>
                        </div>`}

                        <div class="elo-home-stats">
                            <button data-click="openSynergyInfo()" class="elo-home-stat"><i class="ph-fill ph-link"></i><span><small>Sinergia</small><b>${synergy}<em>/100</em></b></span></button>
                            ${homeTogetherStat(relationshipDays)}
                            <button data-click="openProfileModal()" class="elo-home-stat"><i class="ph-fill ph-sparkle"></i><span><small>Nível</small><b>${levelInfo.level}</b></span></button>
                        </div>
                    </section>

                    <!-- HOJE -->
                    <section class="elo-home-panel elo-home-today">
                        <div class="elo-home-panel-heading">
                            <div><p class="elo-home-eyebrow">Hoje no Elo</p><h3>O que fazer hoje</h3></div>
                            <button class="elo-home-level-pill" data-click="openProfileModal()">Nível ${levelInfo.level} · ${levelInfo.xp.toLocaleString('pt-BR')} XP</button>
                        </div>
                        <div class="elo-home-xp"><div style="width:${levelInfo.progress}%"></div></div>
                        <p class="elo-home-xp-caption">${levelInfo.next ? `${levelInfo.remaining} XP para o próximo nível` : 'Você chegou ao nível máximo ✨'}</p>
                        <div class="elo-home-tiles">
                            ${tile({ click: "switchTab('quests')", emoji: '🎯', label: 'Missões', value: `${completedTodayCount}/${questTotal}`, done: completedTodayCount >= questTotal, accent: '244,114,182' })}
                            ${tile({ click: 'openDailyQuestion()', emoji: '💭', label: 'Pergunta do dia', value: dqBoth ? 'Ver respostas' : dqMine ? 'Esperando' : 'Responder', done: dqMine, accent: '167,139,250' })}
                            ${tile({ click: 'openCoupleGame()', emoji: '⚡', label: 'Jogo rápido', value: 'Jogar', accent: '251,191,36' })}
                            ${tile({ click: 'openMoodCheckin()', emoji: todayMood ? (MOODS.find(m => m[0] === todayMood.mood)?.[1] || '😊') : '😊', label: 'Como estou', value: todayMood ? (partnerMood ? 'Os dois responderam' : 'Respondido') : 'Contar', done: !!todayMood, accent: '52,211,153' })}
                        </div>
                    </section>

                    <!-- PENSANDO EM VOCÊ -->
${thinkingCardHTML({ partnerUid, partnerData })}

${friendNewsHTML()}

${recantoEntryHTML()}

                    <!-- LEMBRANÇAS -->
                    <section class="elo-home-shortcuts">
                        <button data-click="openMomentsModal()"><span>📸</span><b>Momentos</b></button>
                        <button data-click="openCapsulesModal()"><span>💌</span><b>Cápsula</b></button>
                        <button data-click="openWeeklyRecap()"><span>📊</span><b>Resumo</b></button>
                        <button data-click="openActivityModal()"><span>🏆</span><b>Conquistas</b></button>
                    </section>

                    <!-- CONTAGEM REGRESSIVA -->
${partnerData ? countdownCardHTML() : ''}

                    <!-- HISTÓRIA -->
                    <button data-click="openRelationshipDateModal()" class="elo-home-story-strip">
                        <span class="elo-home-story-emoji">💗</span>
                        <span class="min-w-0 flex-1">
                            <small>Nossa história</small>
                            <b>${relationshipDays === null ? 'Quando tudo começou?' : `${relationshipDays.toLocaleString('pt-BR')} ${relationshipDays === 1 ? 'dia' : 'dias'} juntos`}</b>
                            <em>${relationshipDays === null ? 'Toque para definir a data' : milestone ? `Faltam ${milestone.left.toLocaleString('pt-BR')} ${milestone.left === 1 ? 'dia' : 'dias'} para ${milestone.label} 🎉` : new Date(`${coupleData.relationshipStartDate}T12:00:00`).toLocaleDateString('pt-BR')}</em>
                        </span>
                        <i class="ph-bold ph-calendar-heart"></i>
                    </button>
                </div>`;
}
