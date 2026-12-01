// Conquistas e atividade.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { doc, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { getUserCoins } from '../core/progress.js';
import { getStreakData } from '../streak/streak.js';

const ACHIEVEMENTS = [
    ['first_message','Primeira Conversa','Envie sua primeira mensagem.','chat'],
    ['first_moment','Primeira Memória','Registre seu primeiro momento.','camera'],
    ['streak_7','7 Dias de Chama','Mantenha a chama por 7 dias.','fire'],
    ['streak_30','30 Dias de Chama','Mantenha a chama por 30 dias.','fire'],
    ['quests_10','Românticos','Concluam 10 missões.','target'],
    ['synergy_80','Conexão','Alcancem 80 de Sinergia.','heart'],
    ['coins_1000','Primeiros 1.000','Acumule 1.000 Elo Coins.','coin']
];
const getAchievements = data => data?.achievements || {};
export const countCompletedQuests = data => Object.values(data?.quests||{}).filter(v=>v==='completed').length;
window.unlockAchievement = async id => { if(!coupleData || coupleData.achievements?.[id]) return; try { await updateDoc(doc(db,'relationships',coupleId),{[`achievements.${id}`]:Date.now()}); showToast('🏆 Conquista desbloqueada!','reward'); }catch(e){} };
export const evaluateAchievements = async data => {
    const a=getAchievements(data); const streak=getStreakData(data).current||0; const synergy=Number(data?.stats?.synergy||0); const coins=getUserCoins(data,currentUser?.uid); const quests=countCompletedQuests(data); const msgs=S.chatMessages.length;
    const checks={first_message:msgs>0,first_moment:(data?.moments||[]).length>0,streak_7:streak>=7,streak_30:streak>=30,quests_10:quests>=10,synergy_80:synergy>=80,coins_1000:coins>=1000};
    for(const [id,ok] of Object.entries(checks)) if(ok&&!a[id]) await unlockAchievement(id);
};
window.openActivityModal = () => {
    const achievements=getAchievements(coupleData);
    const unlocked=ACHIEVEMENTS.filter(a=>achievements[a[0]]).length;
    const html=`<div class="space-y-4"><div class="flex items-center justify-between"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">🏆 Progresso</p><h3 class="text-xl font-black text-white">Conquistas</h3><p class="text-[10px] text-slate-500 mt-1">${unlocked} de ${ACHIEVEMENTS.length} desbloqueadas</p></div><button data-click="closeGenericModal()" class="w-9 h-9 rounded-full bg-slate-800 text-slate-400"><i class="ph-bold ph-x"></i></button></div><button data-click="openNotificationSettings()" class="w-full bg-slate-900 border border-slate-800 rounded-2xl p-3 text-left flex items-center justify-between"><div><p class="text-xs font-black text-white">🔔 Notificações do aparelho</p><p class="text-[9px] text-slate-500 mt-1">Escolha o que o Elo pode avisar</p></div><i class="ph-bold ph-caret-right text-slate-500"></i></button><div class="grid grid-cols-2 gap-2">${ACHIEVEMENTS.map(a=>`<div class="rounded-2xl p-3 border ${achievements[a[0]]?'border-yellow-500/30 bg-yellow-500/10':'border-slate-800 bg-slate-900'}"><div class="text-xl">${achievements[a[0]]?'🏆':'🔒'}</div><p class="text-xs font-black text-white mt-1">${a[1]}</p><p class="text-[9px] text-slate-500 mt-1">${a[2]}</p></div>`).join('')}</div></div>`;
    openGenericModal(html);
};
