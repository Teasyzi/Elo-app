// Renderização das abas (updateUI).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { STORE_ITEMS, STORE_LIVE_CATEGORIES, isStoreItemLive } from '../../shared/elo-economy-v37.js';
import { S } from '../core/state.js';
import { renderChatOnly } from '../chat/render.js';
import { updateChatBadge } from '../chat/sync.js';
import { getMissionXP, getSpendableCoins, getUserCoins, getUserLevelInfo } from '../core/progress.js';
import { getNextMilestone, getRelationshipDays } from '../elo/couple.js';
import { defaultCharacter } from '../elo/membership.js';
import { MOODS } from '../home/extras.js';
import { updateNotificationDot } from '../notifications/center.js';
import { formatDailyQuestCountdown, getDailyQuestsForUser, getGameDateKey, getTimeUntilNextDay, refreshDailyQuests, startDailyQuestTimer, stopDailyQuestTimer } from '../quests/daily-quests.js';
import { getIncomingFriendRequests, getOutgoingFriendRequests, getSocialFriends, normalizeSocialCode, renderSocialChatOnly } from '../social/social.js';
import { STORE_CATEGORY_INFO, STORE_RECOMMENDED_ORDER } from '../store/catalog.js';
import { centerActiveStoreCategory } from '../store/store-ui.js';
import { startHomeStreakCountdown, stopHomeStreakCountdown } from '../streak/countdown.js';
import { getNextStreakReward, getStreakData } from '../streak/streak.js';
import { escapeHTML } from './html.js';

export const updateUI = () => {
    document.body.dataset.eloTab = S.activeTab;
    if (!coupleData) return;
    const { stats = {}, users = {} } = coupleData;
    const myData = users[currentUser.uid] || { name: 'Eu', character: defaultCharacter(), checkedInToday: false };
    const streak = getStreakData(coupleData);
    const today = getGameDateKey();
    const myCheckedToday = myData.lastCheckInDate === today;
    const uids = Object.keys(users);
    const partnerUid = uids.find(id => id !== currentUser.uid);
    const partnerData = partnerUid ? users[partnerUid] : null;

    // Header Setup
    const hAvatar = document.getElementById('header-avatar');
    const hInitial = document.getElementById('header-initial');
    if (myData.photoUrl) {
        if (hAvatar.getAttribute('src') !== myData.photoUrl) hAvatar.src = myData.photoUrl;
        hAvatar.classList.remove('hidden');
        hInitial.classList.add('hidden');
    } else {
        hAvatar.classList.add('hidden');
        hInitial.classList.remove('hidden');
        const initial = myData.name.charAt(0).toUpperCase();
        if (hInitial.textContent !== initial) hInitial.textContent = initial;
    }

    const headerName=document.getElementById('header-name');
    const headerCoins=document.getElementById('header-coins');
    const headerStreak=document.getElementById('header-streak');
    const nextCoins=String(getSpendableCoins(coupleData,currentUser.uid));
    const nextStreak=String(streak.current||0);
    if(headerName?.textContent!==myData.name) headerName.textContent=myData.name;
    if(headerCoins?.textContent!==nextCoins) headerCoins.textContent=nextCoins;
    if(headerStreak?.textContent!==nextStreak) headerStreak.textContent=nextStreak;

    document.querySelectorAll('.nav-btn').forEach(b => {
        const active = b.id === `nav-${S.activeTab}`;
        b.classList.toggle('text-pink-400',active);
        b.classList.toggle('elo-nav-active',active);
        b.classList.toggle('text-slate-500',!active);
    });

    const main = document.getElementById('main-content');
    let html = '';

    if (S.activeTab === 'home') {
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
                                <button onclick="openCoupleModal()" class="elo-home-round-action" aria-label="Abrir dados do casal"><i class="ph-fill ph-heart"></i></button>
                            </div>

                            <div class="elo-home-couple-scene">
                                <svg class="elo-home-akai-thread" viewBox="0 0 340 150" preserveAspectRatio="none" role="button" tabindex="0" aria-label="Tocar o fio Akai Ito" onclick="pulseEloThread(event)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pulseEloThread(event)}"><path class="elo-home-akai-thread-shadow" d="M4 112 C54 102 79 82 115 94 C140 103 146 79 160 69 C166 64 169 60 170 55 C171 60 174 64 180 69 C194 79 200 103 225 94 C261 82 286 102 336 112"/><path class="elo-home-akai-thread-main" d="M4 112 C54 102 79 82 115 94 C140 103 146 79 160 69 C166 64 169 60 170 55 C171 60 174 64 180 69 C194 79 200 103 225 94 C261 82 286 102 336 112"/><path class="elo-home-akai-thread-heart" d="M170 55 C153 35 132 51 138 70 C144 89 170 101 170 101 C170 101 196 89 202 70 C208 51 187 35 170 55"/></svg>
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
                                <button onclick="openSynergyInfo()" class="elo-home-stat"><i class="ph-fill ph-link"></i><span><small>Sinergia</small><b>${synergy}<em>/100</em></b></span></button>
                                <div class="elo-home-stat"><i class="ph-fill ph-coin"></i><span><small>Suas coins</small><b>${Number(getSpendableCoins(coupleData, currentUser.uid)).toLocaleString('pt-BR')}</b></span></div>
                                <button onclick="openProfileModal()" class="elo-home-stat"><i class="ph-fill ph-sparkle"></i><span><small>Nível</small><b>${levelInfo.level}</b></span></button>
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
                                <button onclick="switchTab('quests')" class="elo-home-feature-card">
                                    <span class="elo-home-feature-icon">🎯</span><div><small>Missões</small><b>${completedTodayCount}/4 concluídas</b><p>${nextQuest ? escapeHTML(nextQuest.title) : 'Tudo feito por hoje ✨'}</p></div><i class="ph-bold ph-caret-right"></i>
                                </button>
                                <button onclick="switchTab('chat')" class="elo-home-feature-card">
                                    <span class="elo-home-feature-icon">💌</span><div><small>Chat</small><b>${S.chatUnreadCount ? `${S.chatUnreadCount} ${S.chatUnreadCount===1?'nova mensagem':'novas mensagens'}` : 'Seu amor está a um toque'}</b><p>${partnerData ? `Conversar com ${escapeHTML(partnerData.name)}` : 'Seu espaço de conversa'}</p></div><i class="ph-bold ph-caret-right"></i>
                                </button>
                            </div>
                        </section>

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
                            ${!myCheckedToday ? `<button onclick="checkInToday(this)" class="elo-home-fire-action"><i class="ph-fill ph-fire"></i> Manter a Chama Hoje</button>` : `<div class="elo-home-fire-done">${streak.bothChecked ? '🔥 Chama mantida!' : '❤️ Sua parte está feita. Aguardando seu amor.'}</div>`}
                            <p class="elo-home-fire-reward">${nextStreakReward ? `Próximo prêmio: ${nextStreakReward.days} dias · +${nextStreakReward.reward} Coins` : 'Todos os grandes marcos alcançados 🏆'}</p>
                        </section>
                        ` : `
                        <section class="elo-home-panel elo-home-connect">
                            <span>🧵</span><div><p class="elo-home-eyebrow">O fio ainda está solto</p><h3>Conecte seu amor</h3><p>Compartilhe o código e comecem a construir esse Elo juntos.</p></div>
                            <button onclick="openCoupleModal()">Ver código do Elo</button>
                        </section>`}

                        <!-- JUNTOS -->
                        <section class="elo-home-section">
                            <div class="elo-home-panel-heading">
                                <div><p class="elo-home-eyebrow">Juntos</p><h3>Momentos que aproximam</h3></div>
                                <span class="elo-home-soft-label">Escolham algo</span>
                            </div>
                            <div class="elo-home-activities">
                                <button onclick="openCoupleGame()" class="elo-home-activity is-featured"><span>⚡</span><div><b>Jogo rápido</b><p>Isso ou aquilo, sintonia e muito mais</p></div><i class="ph-bold ph-arrow-up-right"></i></button>
                                <button onclick="openDailyQuestion()" class="elo-home-activity"><span>💭</span><div><b>Pergunta do dia</b><p>Descubram novas respostas juntos</p></div></button>
                                <button onclick="openMoodCheckin()" class="elo-home-activity"><span>${todayMood?MOODS.find(m=>m[0]===todayMood.mood)?.[1]||'😊':'😊'}</span><div><b>Como estou</b><p>${partnerMood?'Seu amor também respondeu':'Um check-in só de vocês'}</p></div></button>
                                <button onclick="openMomentsModal()" class="elo-home-activity"><span>📸</span><div><b>Nossos momentos</b><p>Fotos e lembranças do casal</p></div></button>
                            </div>
                            <div class="elo-home-mini-actions">
                                <button onclick="openCapsulesModal()"><span>💌</span><div><b>Cápsula do tempo</b><small>Para o futuro</small></div></button>
                                <button onclick="openWeeklyRecap()"><span>📊</span><div><b>Resumo do Elo</b><small>Como vocês estão</small></div></button>
                            </div>
                        </section>

                        <!-- HISTÓRIA -->
                        <section class="elo-home-story">
                            <button onclick="openRelationshipDateModal()" class="elo-home-story-main">
                                <div><p class="elo-home-eyebrow">Nossa história</p><h3>${relationshipDays===null?'Quando tudo começou ❤️':`${relationshipDays.toLocaleString('pt-BR')} dias juntos`}</h3><p>${coupleData.relationshipStartDate?new Date(`${coupleData.relationshipStartDate}T12:00:00`).toLocaleDateString('pt-BR'):'Toque para definir a data do relacionamento'}</p></div>
                                <i class="ph-bold ph-calendar-heart"></i>
                            </button>
                            <button onclick="openActivityModal()" class="elo-home-achievements"><span>🏆</span><div><b>Conquistas</b><small>Marcos de vocês</small></div><i class="ph-bold ph-caret-right"></i></button>
                        </section>
                    </div>`;
    }
    else if (S.activeTab === 'store') {
        const cats = [
            {id:'todos', icon:'squares-four', name:'Tudo'}, {id:'presentes', icon:'heart', name:'Presentes'},
            {id:'tarefas', icon:'broom', name:'Tarefas'}, {id:'mimos', icon:'gift', name:'Mimos'},
            {id:'experiencias', icon:'ticket', name:'Rolês'}, {id:'controle', icon:'game-controller', name:'Escolhas'},
            {id:'lembrancas', icon:'camera', name:'Recordar'}, {id:'epicos', icon:'crown', name:'Épicos'}
        ];
        const q = String(storeSearchQuery || '').toLowerCase();
        if(storeCategoryFilter!=='todos' && !STORE_LIVE_CATEGORIES.has(storeCategoryFilter)) storeCategoryFilter='todos';
        const categoryStoreItems = STORE_ITEMS
            .filter(isStoreItemLive)
            .filter(item => storeCategoryFilter === 'todos' || item.category === storeCategoryFilter)
            .sort((a,b) => {
                if (S.storeSortMode === 'price_asc') return a.price-b.price;
                if (S.storeSortMode === 'price_desc') return b.price-a.price;
                if (S.storeSortMode === 'alpha') return a.title.localeCompare(b.title,'pt-BR');
                const categoryDiff=(STORE_RECOMMENDED_ORDER[a.category]??99)-(STORE_RECOMMENDED_ORDER[b.category]??99);
                if(categoryDiff)return categoryDiff;
                return a.price-b.price || Number(a.id)-Number(b.id);
            });
        const storePendingCount=(coupleData.inventory||[]).filter(i=>i.status==='pending'&&(i.beneficiaryUid===currentUser.uid||i.debtorUid===currentUser.uid)).length;
        const initialVisibleCount = categoryStoreItems.filter(item => {
            const categoryName = STORE_CATEGORY_INFO[item.category]?.name || item.category;
            return !q || `${item.title} ${item.desc} ${categoryName}`.toLowerCase().includes(q);
        }).length;

        html = `
                    <div class="space-y-3 flex flex-col h-[calc(100dvh-172px)]">
                        <div class="shrink-0 space-y-3">
                            <div class="flex items-center justify-between gap-3 px-1">
                                <div><p class="text-[10px] uppercase tracking-widest font-black text-purple-400">Loja do Elo</p><h2 class="text-xl font-black text-white">Escolha seu próximo mimo</h2></div>
                                <div class="flex items-center gap-2"><div class="text-right"><p class="text-[9px] uppercase font-black text-slate-500">Seu saldo</p><p class="text-sm font-black text-yellow-400"><i class="ph-fill ph-coin"></i> ${getUserCoins(coupleData,currentUser.uid).toLocaleString('pt-BR')}</p></div><button onclick="switchTab('inventory')" class="relative w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-pink-400 grid place-items-center" aria-label="Abrir minha Bolsa"><i class="ph-fill ph-backpack text-lg"></i>${storePendingCount?`<span class="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-amber-500 text-slate-950 text-[8px] font-black grid place-items-center">${storePendingCount>9?'9+':storePendingCount}</span>`:''}</button></div>
                            </div>
                            <div class="elo-store-toolbar">
                                <div class="relative flex-1 min-w-0">
                                    <i class="ph-bold ph-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"></i>
                                    <input id="store-search-input" value="${escapeHTML(storeSearchQuery)}" oninput="setStoreSearch(this.value)" placeholder="Pesquisar por nome, efeito ou categoria..." class="w-full bg-slate-900 border border-slate-800 focus:border-purple-500/70 outline-none rounded-2xl py-3 pl-10 pr-10 text-sm text-white placeholder:text-slate-600">
                                    <button id="store-search-clear" onclick="clearStoreSearch()" class="${storeSearchQuery ? '' : 'hidden '}absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-800 text-slate-400 grid place-items-center"><i class="ph-bold ph-x"></i></button>
                                </div>
                                <select class="elo-store-sort" onchange="setStoreSort(this.value)" aria-label="Ordenar itens da loja">
                                    <option value="recommended" ${S.storeSortMode==='recommended'?'selected':''}>Recomendados</option>
                                    <option value="price_asc" ${S.storeSortMode==='price_asc'?'selected':''}>Menor preço</option>
                                    <option value="price_desc" ${S.storeSortMode==='price_desc'?'selected':''}>Maior preço</option>
                                    <option value="alpha" ${S.storeSortMode==='alpha'?'selected':''}>A–Z</option>
                                </select>
                            </div>
                            <div id="store-category-rail" class="flex gap-2 overflow-x-auto pb-1 px-1 hide-scrollbar scroll-smooth">
                                ${cats.map(c => `
                                    <button data-store-category="${c.id}" onclick="setStoreFilter('${c.id}')" class="shrink-0 px-3.5 py-2 rounded-full flex items-center gap-2 text-xs font-bold transition-all ${storeCategoryFilter === c.id ? 'is-active-store-category bg-purple-600 text-white shadow-lg shadow-purple-950/20' : 'bg-slate-900 text-slate-400 border border-slate-800'}">
                                        <i class="ph-fill ph-${c.icon}"></i> ${c.name}
                                    </button>
                                `).join('')}
                            </div>
                            <div class="flex items-center justify-between px-1">
                                <p class="text-[10px] text-slate-500"><span id="store-result-count" class="font-black text-slate-300">${initialVisibleCount}</span> itens encontrados</p>
                                <p class="text-[9px] text-slate-600">Só aparecem itens com uso implementado</p>
                            </div>
                        </div>
                        <div class="elo-store-results flex-1 overflow-y-auto space-y-2.5 hide-scrollbar pb-5 pr-0.5">
                            ${categoryStoreItems.map(item => {
                                const categoryName = STORE_CATEGORY_INFO[item.category]?.name || item.category;
                                const searchText = `${item.title} ${item.desc} ${categoryName}`.toLowerCase();
                                const hiddenBySearch = q && !searchText.includes(q);
                                return `
                                <div data-store-card data-store-search="${escapeHTML(searchText)}" role="button" onclick="openStoreItemDetails('${item.id}')" class="${hiddenBySearch ? 'hidden ' : ''}elo-store-card bg-slate-900 rounded-2xl p-3.5 border border-slate-800 flex gap-3 items-center cursor-pointer active:scale-[.992] transition-transform">
                                    <div class="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                                        <i class="ph-fill ph-${STORE_CATEGORY_INFO[item.category]?.icon || 'bag'} text-xl"></i>
                                    </div>
                                    <div class="flex-1 min-w-0">
                                        <div class="flex items-start gap-2"><h4 class="font-bold text-slate-100 text-sm leading-tight flex-1">${escapeHTML(item.title)}</h4><span class="text-[8px] uppercase font-black text-slate-500 bg-slate-950/70 rounded-full px-2 py-0.5">${STORE_CATEGORY_INFO[item.category]?.name || item.category}</span></div>
                                        <p class="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">${escapeHTML(item.desc)}</p>
                                        <div class="flex items-center justify-between mt-2"><span class="text-xs font-black text-yellow-400"><i class="ph-fill ph-coin"></i> ${item.price.toLocaleString('pt-BR')}</span><span class="text-[10px] font-black text-purple-400">Ver detalhes <i class="ph-bold ph-caret-right"></i></span></div>
                                    </div>
                                </div>
                            `}).join('')}
                            <div id="store-empty-search" class="${initialVisibleCount ? 'hidden ' : ''}h-full min-h-52 grid place-items-center text-center px-6"><div><div class="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 grid place-items-center mx-auto text-slate-600"><i class="ph-bold ph-magnifying-glass text-2xl"></i></div><p class="font-black text-slate-300 mt-3">Nenhum item encontrado</p><p class="text-xs text-slate-600 mt-1">Tente outro nome ou selecione “Tudo”.</p><button onclick="clearStoreSearch()" class="text-xs font-black text-purple-400 mt-3">Limpar pesquisa</button></div></div>
                        </div>
                    </div>`;
    }
    else if (S.activeTab === 'chat') {
        // O chat tem renderização própria e persistente. Não montamos uma tela temporária
        // antes dele, evitando flicker, salto de scroll e trabalho duplicado no iPhone.
        renderChatOnly();
        updateChatBadge();
        updateNotificationDot();
        return;
    }
    else if (S.activeTab === 'quests') {
        html = `
                <div class="space-y-4 pb-4">
                    <div class="bg-gradient-to-r from-yellow-600 to-orange-600 rounded-2xl p-4 text-white shadow-lg mb-4">
                        <div class="flex items-start justify-between gap-3">
                            <div>
                                <h2 class="font-black text-lg flex items-center gap-2"><i class="ph-fill ph-target"></i> Missões Diárias</h2>
                                <p class="text-xs text-white/80 mt-1">Suas missões são secretas e diferentes das do seu amor. Todas as missões de hoje podem ser concluídas antes do reset e várias podem ser adaptadas à distância.</p><div class="flex flex-wrap gap-2 mt-2"><span class="text-[10px] font-black bg-black/20 border border-white/15 rounded-lg px-2 py-1">Nível ${getUserLevelInfo(coupleData,currentUser.uid).level} · ${getUserLevelInfo(coupleData,currentUser.uid).title}</span><span class="text-[10px] font-black bg-black/20 border border-white/15 rounded-lg px-2 py-1">${getMissionXP(coupleData, currentUser.uid)} XP</span><span class="text-[10px] font-black bg-black/20 border border-white/15 rounded-lg px-2 py-1">${getUserCoins(coupleData, currentUser.uid)} Coins</span></div>
                            </div>
                            <div class="shrink-0 bg-black/20 border border-white/20 rounded-xl px-3 py-2 text-center">
                                <p class="text-[8px] uppercase tracking-widest font-black text-white/70">Novas em</p>
                                <p id="daily-quest-timer" class="font-black text-sm tabular-nums text-white">--:--:--</p>
                            </div>
                        </div>
                    </div>
                    <div class="space-y-3">
                        ${refreshDailyQuests().map(q => {
                            const myState = coupleData.quests?.[`${q.instanceId}_${currentUser.uid}`];
                            let btnHTML = `<button onclick="requestQuestApproval('${q.instanceId}')" class="bg-slate-800 hover:bg-slate-700 text-slate-300 p-2.5 rounded-xl border border-slate-700 transition-colors shadow-md active:scale-95" aria-label="Marcar missão como concluída"><i class="ph-bold ph-check"></i></button>`;
                            if (myState === 'pending_approval') btnHTML = `<button onclick="openCancelQuestApprovalModal('${q.instanceId}')" class="px-3 py-2 bg-orange-500/15 text-orange-300 border border-orange-500/25 rounded-xl text-[10px] font-black text-center active:scale-95"><span class="block">Aguardando</span><span class="block text-[8px] text-orange-200/70 mt-0.5">Desfazer</span></button>`;
                            if (myState === 'rejected') btnHTML = `<button onclick="requestQuestApproval('${q.instanceId}')" class="px-3 py-2 bg-red-500/10 text-red-300 border border-red-500/20 rounded-xl text-[10px] font-black text-center active:scale-95"><span class="block">Recusada</span><span class="block text-[8px] text-red-200/70 mt-0.5">Tentar de novo</span></button>`;
                            if (myState === 'completed') btnHTML = `<div class="p-2 text-green-500"><i class="ph-fill ph-check-circle text-3xl"></i></div>`;
                            return `
                            <div class="bg-slate-900 rounded-2xl p-4 border border-slate-800 flex flex-col gap-2">
                                <div class="flex justify-between items-center gap-4">
                                    <div class="flex-1">
                                        <h4 class="font-bold text-sm ${myState === 'completed' ? 'line-through text-slate-600' : myState === 'rejected' ? 'text-red-200' : 'text-slate-200'}">${q.title}</h4>${myState === 'rejected' ? '<p class="text-[9px] text-red-400 mt-1">Seu amor não aprovou desta vez. Você pode concluir e enviar novamente.</p>' : ''}
                                        <div class="flex flex-wrap items-center gap-2 mt-2">
                                            <span class="text-[10px] font-black px-2 py-1 rounded-lg ${q.difficulty === 'hard' ? 'bg-red-500/15 text-red-400 border border-red-500/20' : q.difficulty === 'medium' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/20' : 'bg-green-500/15 text-green-400 border border-green-500/20'}">${q.difficultyLabel}</span>
                                            <span class="text-xs text-yellow-400 font-black"><i class="ph-fill ph-coin"></i> +${q.reward}</span>
                                            <span class="text-xs text-cyan-400 font-black"><i class="ph-fill ph-lightning"></i> +${q.xp} XP</span>
                                        </div>
                                    </div>
                                    <div class="shrink-0">${btnHTML}</div>
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                    ${(() => {
                        if (!partnerUid || !partnerData) return '';
                        const partnerQuests = getDailyQuestsForUser(partnerUid);
                        const pending = partnerQuests.filter(q => coupleData.quests?.[`${q.instanceId}_${partnerUid}`] === 'pending_approval');
                        if (!pending.length) return `<div class="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 text-center"><i class="ph-fill ph-lock-key text-slate-600 text-xl"></i><p class="text-xs text-slate-500 mt-1">As missões de ${escapeHTML(partnerData.name)} são secretas. Você só verá uma quando ela pedir aprovação.</p></div>`;
                        return `<div class="space-y-2"><p class="text-[10px] uppercase tracking-widest font-black text-green-400">Para você aprovar</p>${pending.map(q => `<div class="bg-green-500/10 border border-green-500/20 rounded-2xl p-4"><p class="text-[10px] text-green-400 font-black mb-1">${escapeHTML(partnerData.name)} concluiu:</p><p class="text-sm font-bold text-white">${escapeHTML(q.title)}</p><p class="text-[10px] text-slate-400 mt-1">Agora você pode ver o conteúdo porque ${escapeHTML(partnerData.name)} marcou esta missão como concluída.</p><div class="mt-3"><div class="flex flex-wrap gap-2 mb-3"><span class="text-xs text-yellow-400 font-black">+${q.reward} Coins</span><span class="text-xs text-cyan-400 font-black">+${q.xp} XP</span><span class="text-[10px] text-slate-400 font-bold">${q.difficultyLabel}</span></div><div class="grid grid-cols-2 gap-2"><button onclick="openRejectQuestModal('${q.instanceId}', '${partnerUid}')" class="bg-red-500/10 border border-red-500/25 text-red-300 px-4 py-2.5 rounded-xl text-xs font-black active:scale-95 transition-all">Recusar</button><button onclick="approveQuest('${q.instanceId}', '${partnerUid}', ${q.reward}, ${q.xp})" class="bg-green-600 hover:bg-green-500 text-white px-4 py-2.5 rounded-xl shadow-md text-xs font-black active:scale-95 transition-all">Aprovar</button></div></div></div>`).join('')}</div>`;
                    })()}
                </div>`;
    }
    else if (S.activeTab === 'friends') {
        if (S.socialView === 'chat' && S.socialChatFriendId) {
            // O chat social preserva o textarea e só atualiza a lista de mensagens.
            renderSocialChatOnly();
            return;
        }

        const socialCode = normalizeSocialCode(coupleData?.social?.code || '');
        const friends = getSocialFriends();
        const incoming = getIncomingFriendRequests();
        const outgoing = getOutgoingFriendRequests();
        const hasPartner = Object.keys(users).length >= 2;

        html = `
                <div class="space-y-4 pb-4">
                    <section class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-900/80 via-slate-900 to-pink-950 border border-purple-500/20 p-5 shadow-xl">
                        <div class="absolute -right-12 -top-12 w-36 h-36 rounded-full bg-pink-500/10 blur-2xl"></div>
                        <div class="relative z-10">
                            <div class="flex items-start justify-between gap-4">
                                <div>
                                    <p class="text-[10px] uppercase tracking-[.22em] font-black text-purple-300">Amizades entre Elos</p>
                                    <h2 class="text-xl font-black text-white mt-1">O social de vocês 🤝</h2>
                                    <p class="text-xs text-slate-400 mt-1">Adicionem outros casais e conversem em um espaço separado do chat particular do casal.</p>
                                </div>
                                <div class="w-11 h-11 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-300 grid place-items-center shrink-0"><i class="ph-fill ph-users-three text-2xl"></i></div>
                            </div>

                            ${hasPartner ? `
                            <div class="mt-4 rounded-2xl bg-slate-950/55 border border-white/5 p-3">
                                <p class="text-[9px] uppercase tracking-widest font-black text-slate-500">Código de amizade do Elo</p>
                                ${socialCode ? `
                                <div class="flex items-center gap-2 mt-2">
                                    <button onclick="copySocialCode()" class="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-3 text-center font-mono text-xl font-black tracking-widest text-purple-300 active:scale-[.99]">${escapeHTML(socialCode)}</button>
                                    <button onclick="copySocialCode()" class="w-11 h-11 rounded-xl bg-purple-600 text-white grid place-items-center"><i class="ph-bold ph-copy"></i></button>
                                </div>` : `
                                <div class="mt-2 flex items-center gap-2 text-xs text-slate-400"><i class="ph-bold ph-spinner-gap animate-spin text-purple-400"></i> Preparando código social…</div>`}
                            </div>` : `
                            <div class="mt-4 rounded-2xl bg-amber-500/5 border border-amber-500/15 p-3 text-xs text-amber-200/80">
                                O sistema de amizades será liberado quando este Elo tiver as duas pessoas conectadas.
                            </div>`}
                        </div>
                    </section>

                    ${hasPartner ? `
                    <section class="bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-lg">
                        <div class="flex items-center justify-between gap-3 mb-3">
                            <div><p class="text-[9px] uppercase tracking-widest font-black text-purple-400">Adicionar amizade</p><p class="text-sm font-black text-white">Código de outro Elo</p></div>
                            <i class="ph-bold ph-user-plus text-xl text-purple-400"></i>
                        </div>
                        <div class="flex gap-2">
                            <input id="elo-friend-code" maxlength="6" placeholder="ABC234" oninput="normalizeSocialCodeInput(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();sendEloFriendRequest();}" class="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-xl px-3 py-3 text-center uppercase tracking-[.15em] font-black text-white focus:outline-none focus:border-purple-500">
                            <button onclick="sendEloFriendRequest()" class="px-4 rounded-xl bg-purple-600 text-white font-black text-xs">Adicionar</button>
                        </div>
                        <p class="text-[9px] text-slate-500 mt-2">Use o código de 6 caracteres da aba Amigos — não o código de 4 dígitos do casal.</p>
                    </section>` : ''}

                    ${incoming.length ? `
                    <section class="space-y-2">
                        <div class="flex items-center justify-between px-1"><div><p class="text-[9px] uppercase tracking-widest font-black text-pink-400">Pedidos</p><h3 class="font-black text-white">Querem ser amigos</h3></div><span class="min-w-6 h-6 px-2 rounded-full bg-pink-600 text-white text-[10px] font-black grid place-items-center">${incoming.length}</span></div>
                        ${incoming.map(request=>`
                        <div class="bg-pink-500/5 border border-pink-500/15 rounded-2xl p-4">
                            <div class="flex items-center gap-3">
                                <div class="w-11 h-11 rounded-xl bg-pink-500/10 border border-pink-500/20 text-pink-300 grid place-items-center"><i class="ph-fill ph-heart text-xl"></i></div>
                                <div class="min-w-0 flex-1"><p class="font-black text-white truncate">${escapeHTML(request.displayName||'Outro Elo')}</p><p class="text-[9px] text-slate-500">Código ${escapeHTML(request.code||'')}</p></div>
                            </div>
                            <div class="grid grid-cols-2 gap-2 mt-3">
                                <button onclick="declineEloFriendRequest('${request.coupleId}')" class="py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-black">Recusar</button>
                                <button onclick="acceptEloFriendRequest('${request.coupleId}')" class="py-2.5 rounded-xl bg-pink-600 text-white text-xs font-black">Aceitar</button>
                            </div>
                        </div>`).join('')}
                    </section>` : ''}

                    <section class="space-y-2">
                        <div class="flex items-center justify-between px-1">
                            <div><p class="text-[9px] uppercase tracking-widest font-black text-purple-400">Elos amigos</p><h3 class="font-black text-white">${friends.length ? `${friends.length} ${friends.length===1?'amizade':'amizades'}` : 'Sua lista'}</h3></div>
                        </div>

                        ${friends.length ? friends.map(friend=>`
                        <button onclick="openSocialChat('${friend.coupleId}')" class="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3 text-left active:scale-[.99] shadow-md">
                            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500/15 to-pink-500/10 border border-purple-500/20 text-purple-300 grid place-items-center shrink-0"><i class="ph-fill ph-users-three text-2xl"></i></div>
                            <div class="min-w-0 flex-1">
                                <p class="font-black text-white truncate">${escapeHTML(friend.displayName||'Elo amigo')}</p>
                                <p class="text-[9px] text-slate-500 mt-0.5">Código ${escapeHTML(friend.code||'')} · toque para conversar</p>
                            </div>
                            <i class="ph-bold ph-chat-circle-text text-xl text-purple-400"></i>
                        </button>`).join('') : `
                        <div class="rounded-3xl bg-slate-900/60 border border-slate-800 p-8 text-center">
                            <div class="w-14 h-14 mx-auto rounded-2xl bg-purple-500/10 text-purple-400 grid place-items-center"><i class="ph-fill ph-users-three text-3xl"></i></div>
                            <p class="text-sm font-black text-slate-300 mt-3">Ainda sem Elos amigos</p>
                            <p class="text-xs text-slate-500 mt-1">Troquem os códigos sociais com outro casal para começar.</p>
                        </div>`}
                    </section>

                    ${outgoing.length ? `
                    <section class="rounded-2xl bg-slate-900/50 border border-slate-800 p-3">
                        <p class="text-[9px] uppercase tracking-widest font-black text-slate-500 mb-2">Pedidos enviados</p>
                        <div class="space-y-2">${outgoing.map(request=>`<div class="flex items-center justify-between gap-3"><div class="min-w-0"><p class="text-xs font-bold text-slate-300 truncate">${escapeHTML(request.displayName||'Outro Elo')}</p><p class="text-[8px] text-slate-600">${escapeHTML(request.code||'')}</p></div><span class="text-[9px] text-amber-400 font-black">Aguardando</span></div>`).join('')}</div>
                    </section>` : ''}
                </div>`;
    }
    else if (S.activeTab === 'inventory') {
        const inventory = coupleData.inventory || [];
        const myItems = inventory.filter(i => i.owner === currentUser.uid && i.status === 'available');
        const requestedByMe = inventory.filter(i => i.beneficiaryUid === currentUser.uid && i.status === 'pending');
        const iOwe = inventory.filter(i => i.debtorUid === currentUser.uid && i.status === 'pending');
        const pendingCount=requestedByMe.length+iOwe.length;
        const pendingCard=(item,label,accent='pink')=>`<button onclick="switchTab('chat')" class="w-full text-left bg-slate-900 border border-${accent}-500/20 rounded-2xl p-4 flex items-center gap-3"><div class="w-10 h-10 rounded-xl bg-${accent}-500/10 text-${accent}-300 grid place-items-center">🎟️</div><div class="min-w-0 flex-1"><p class="text-[9px] uppercase tracking-widest font-black text-${accent}-400">${label}</p><p class="text-sm font-black text-white truncate">${escapeHTML(item.title)}</p><p class="text-[9px] text-slate-500 mt-1">Acompanhe e conclua pelo Chat</p></div><i class="ph-bold ph-chat-circle-text text-slate-500"></i></button>`;
        html = `
                <div class="space-y-5 pb-4">
                    <div class="flex items-center justify-between"><div><p class="text-[9px] uppercase tracking-widest font-black text-pink-400">Vouchers do casal</p><h2 class="font-black text-xl text-white flex items-center gap-2"><i class="ph-fill ph-backpack text-pink-500"></i> Minha Bolsa</h2></div>${pendingCount?`<span class="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[10px] font-black">${pendingCount} pendente${pendingCount>1?'s':''}</span>`:''}</div>
                    ${(requestedByMe.length||iOwe.length)?`<section class="space-y-2"><p class="text-[10px] uppercase tracking-widest font-black text-slate-500 px-1">Pendências</p>${iOwe.map(i=>pendingCard(i,'Você está devendo','amber')).join('')}${requestedByMe.map(i=>pendingCard(i,'Seu parceiro está devendo','pink')).join('')}</section>`:''}
                    <section class="space-y-2"><p class="text-[10px] uppercase tracking-widest font-black text-slate-500 px-1">Disponíveis para usar</p>
                    ${myItems.length === 0 ? `<div class="bg-slate-900 border border-slate-800 rounded-3xl p-7 text-center text-slate-500"><i class="ph-fill ph-ghost text-4xl mb-3 mx-auto"></i><p class="text-sm font-bold">Nenhum voucher disponível.</p><p class="text-xs mt-1">Compre um voucher na Loja para guardar aqui.</p></div>` : `<div class="space-y-3">${myItems.map(item => `<div class="bg-gradient-to-r from-slate-900 to-slate-800 rounded-2xl p-4 border border-pink-500/20 shadow-lg flex items-center gap-4"><div class="w-12 h-12 bg-pink-500/10 rounded-xl border border-pink-500/30 flex items-center justify-center text-pink-400 shrink-0"><i class="ph-fill ph-gift text-2xl"></i></div><div class="flex-1 min-w-0"><h4 class="font-bold text-slate-100 text-sm leading-tight truncate">${escapeHTML(item.title)}</h4><p class="text-[10px] text-slate-400 mt-0.5">Ao usar, vira uma pendência no Chat</p></div><button onclick="useInventoryItem('${item.id}')" class="bg-pink-600 hover:bg-pink-500 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow-lg active:scale-95 transition-all">Usar</button></div>`).join('')}</div>`}
                    </section>
                </div>`;
    }

    // Enquanto o usuário está no chat, preserve o DOM do composer. Alterações do
    // documento do relacionamento (sinergia, typing, chama etc.) não devem recriar
    // o textarea e interromper a digitação.
    if (window.activeTab === 'chat' && main.querySelector('.elo-chat-shell') && document.getElementById('chat-input')) {
        updateChatBadge();
        updateNotificationDot();
        setTimeout(renderChatOnly, 0);
        return;
    }
    main.innerHTML = html;
    if (window.activeTab === 'quests') startDailyQuestTimer(); else stopDailyQuestTimer();
    if (window.activeTab === 'home') startHomeStreakCountdown(); else stopHomeStreakCountdown();
    if (window.activeTab === 'store') centerActiveStoreCategory(false);
    updateChatBadge();
    updateNotificationDot();
    if (window.activeTab === 'chat') setTimeout(renderChatOnly, 0);
};
