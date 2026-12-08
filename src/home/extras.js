// Humor e retrospectiva semanal (a Cápsula do Tempo fica em ./capsules.js).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { addDoc, collection, doc, getDoc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { S } from '../core/state.js';
import { countCompletedQuests } from './achievements.js';
import { getGameDateKey } from '../quests/daily-quests.js';
import { escapeHTML } from '../ui/html.js';
import './capsules.js';

export const MOODS=[['amazing','🥰','Apaixonado(a)'],['happy','😊','Bem'],['calm','😌','Tranquilo(a)'],['low','😔','Pra baixo'],['angry','😤','Estressado(a)'],['talk','💬','Quero conversar']];
window.openMoodCheckin=()=>{
    const today=getGameDateKey(); const mine=coupleData?.moodCheckins?.[currentUser.uid];
    openGenericModal(`<div class="space-y-4"><div class="flex justify-between"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">😊 Check-in</p><h3 class="text-xl font-black text-white">Como você está hoje?</h3></div><button data-click="closeGenericModal()">✕</button></div><div class="grid grid-cols-2 gap-2">${MOODS.map(m=>`<button data-click="saveMood('${m[0]}')" class="p-4 rounded-2xl border ${mine?.date===today&&mine?.mood===m[0]?'border-pink-500 bg-pink-500/15':'border-slate-800 bg-slate-900'} text-left"><div class="text-2xl">${m[1]}</div><p class="text-xs font-black text-white mt-1">${m[2]}</p></button>`).join('')}</div><p class="text-[10px] text-slate-500">Seu par poderá ver apenas o humor escolhido para hoje.</p></div>`);
};
window.saveMood=async mood=>{const item=MOODS.find(m=>m[0]===mood);if(!item)return;try{await updateDoc(doc(db,'relationships',coupleId),{[`moodCheckins.${currentUser.uid}`]:{mood,date:getGameDateKey(),updatedAt:Date.now()}});closeGenericModal();showToast('Humor compartilhado ❤️','success');}catch(e){showToast('Não foi possível salvar.','error')}};


window.openWeeklyRecap=async()=>{
    const since=Date.now()-7*86400000;
    const msgs=S.chatMessages.filter(m=>(m.timestamp||0)>=since).length;
    const completedTotal=countCompletedQuests(coupleData);
    const qAnswers=coupleData?.dailyQuestion?.answers?Object.keys(coupleData.dailyQuestion.answers).length:0;

    let moments=0;
    try{
        const snap=await getDocs(query(
            collection(db,'relationships',coupleId,'moments'),
            where('timestamp','>=',since)
        ));
        moments=snap.size;
    }catch(_){
        moments=(coupleData?.moments||[]).filter(m=>(m.timestamp||0)>=since).length;
    }

    openGenericModal(`<div class="space-y-4"><div class="flex justify-between"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">📊 Resumo</p><h3 class="text-xl font-black text-white">Nosso Elo agora</h3></div><button data-click="closeGenericModal()">✕</button></div><p class="text-xs text-slate-400">Sem histórico permanente: mostramos somente dados atuais e conteúdo recente que já existe nas próprias funcionalidades.</p><div class="grid grid-cols-2 gap-2"><div class="bg-slate-900 border border-slate-800 rounded-2xl p-4"><p class="text-2xl font-black text-white">${msgs}</p><p class="text-[10px] text-slate-500">mensagens recentes carregadas</p></div><div class="bg-slate-900 border border-slate-800 rounded-2xl p-4"><p class="text-2xl font-black text-white">${moments}</p><p class="text-[10px] text-slate-500">momentos nos últimos 7 dias</p></div><div class="bg-slate-900 border border-slate-800 rounded-2xl p-4"><p class="text-2xl font-black text-white">${completedTotal}</p><p class="text-[10px] text-slate-500">missões aprovadas no total</p></div><div class="bg-slate-900 border border-slate-800 rounded-2xl p-4"><p class="text-2xl font-black text-white">${coupleData?.quickStats?.matches||0}</p><p class="text-[10px] text-slate-500">combinações no jogo</p></div></div>${qAnswers?`<p class="text-xs text-slate-400">Pergunta atual: ${qAnswers}/2 respostas registradas.</p>`:''}</div>`);
};

export const runEloIdle = (fn, timeout = 900) => {
    if ('requestIdleCallback' in window) {
        window.requestIdleCallback(()=>fn(),{timeout});
    } else {
        setTimeout(fn,0);
    }
};

// Tocar no fio vermelho (Akai Ito) da Home: a cena pulsa e solta corações no ponto tocado.
// Vivia junto do código dos Pets (V36.12) e saiu com ele na fase 25; o fio ficou sem reação.
window.pulseEloThread = event => {
    const scene = document.querySelector('.elo-home-couple-scene');
    if (!scene) return;
    scene.classList.remove('elo-thread-reacting');
    void scene.offsetWidth;
    scene.classList.add('elo-thread-reacting');
    const rect = scene.getBoundingClientRect();
    const x = Math.max(18, Math.min(rect.width - 18, (event?.clientX || rect.left + rect.width / 2) - rect.left));
    const y = Math.max(18, Math.min(rect.height - 18, (event?.clientY || rect.top + rect.height / 2) - rect.top));
    const burst = document.createElement('span');
    burst.className = 'elo-thread-burst';
    burst.style.left = `${x}px`;
    burst.style.top = `${y}px`;
    burst.innerHTML = '<i>♥</i><i>♥</i><i>♥</i><i>♥</i>';
    scene.appendChild(burst);
    setTimeout(() => burst.remove(), 950);
};
