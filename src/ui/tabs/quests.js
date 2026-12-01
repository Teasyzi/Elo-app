// Aba Missões: monta o HTML da aba. Extraído de src/ui/render.js na Etapa 5 (um arquivo por aba).
// Devolve a string de HTML.

import { getMissionXP, getUserCoins, getUserLevelInfo } from '../../core/progress.js';
import { getDailyQuestsForUser, refreshDailyQuests } from '../../quests/daily-quests.js';
import { escapeHTML } from '../html.js';

export function renderQuestsTab({ partnerUid, partnerData }) {
    let html = '';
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
                        let btnHTML = `<button data-click="requestQuestApproval('${q.instanceId}')" class="bg-slate-800 hover:bg-slate-700 text-slate-300 p-2.5 rounded-xl border border-slate-700 transition-colors shadow-md active:scale-95" aria-label="Marcar missão como concluída"><i class="ph-bold ph-check"></i></button>`;
                        if (myState === 'pending_approval') btnHTML = `<button data-click="openCancelQuestApprovalModal('${q.instanceId}')" class="px-3 py-2 bg-orange-500/15 text-orange-300 border border-orange-500/25 rounded-xl text-[10px] font-black text-center active:scale-95"><span class="block">Aguardando</span><span class="block text-[8px] text-orange-200/70 mt-0.5">Desfazer</span></button>`;
                        if (myState === 'rejected') btnHTML = `<button data-click="requestQuestApproval('${q.instanceId}')" class="px-3 py-2 bg-red-500/10 text-red-300 border border-red-500/20 rounded-xl text-[10px] font-black text-center active:scale-95"><span class="block">Recusada</span><span class="block text-[8px] text-red-200/70 mt-0.5">Tentar de novo</span></button>`;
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
                    return `<div class="space-y-2"><p class="text-[10px] uppercase tracking-widest font-black text-green-400">Para você aprovar</p>${pending.map(q => `<div class="bg-green-500/10 border border-green-500/20 rounded-2xl p-4"><p class="text-[10px] text-green-400 font-black mb-1">${escapeHTML(partnerData.name)} concluiu:</p><p class="text-sm font-bold text-white">${escapeHTML(q.title)}</p><p class="text-[10px] text-slate-400 mt-1">Agora você pode ver o conteúdo porque ${escapeHTML(partnerData.name)} marcou esta missão como concluída.</p><div class="mt-3"><div class="flex flex-wrap gap-2 mb-3"><span class="text-xs text-yellow-400 font-black">+${q.reward} Coins</span><span class="text-xs text-cyan-400 font-black">+${q.xp} XP</span><span class="text-[10px] text-slate-400 font-bold">${q.difficultyLabel}</span></div><div class="grid grid-cols-2 gap-2"><button data-click="openRejectQuestModal('${q.instanceId}', '${partnerUid}')" class="bg-red-500/10 border border-red-500/25 text-red-300 px-4 py-2.5 rounded-xl text-xs font-black active:scale-95 transition-all">Recusar</button><button data-click="approveQuest('${q.instanceId}', '${partnerUid}', ${q.reward}, ${q.xp})" class="bg-green-600 hover:bg-green-500 text-white px-4 py-2.5 rounded-xl shadow-md text-xs font-black active:scale-95 transition-all">Aprovar</button></div></div></div>`).join('')}</div>`;
                })()}
            </div>`;
    return html;
}
