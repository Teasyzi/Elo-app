// Humor, cápsulas do tempo e retrospectiva semanal.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { addDoc, collection, doc, getDoc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { S } from '../core/state.js';
import { countCompletedQuests } from './achievements.js';
import { getGameDateKey } from '../quests/daily-quests.js';
import { escapeHTML } from '../ui/html.js';

export const MOODS=[['amazing','🥰','Apaixonado(a)'],['happy','😊','Bem'],['calm','😌','Tranquilo(a)'],['low','😔','Pra baixo'],['angry','😤','Estressado(a)'],['talk','💬','Quero conversar']];
window.openMoodCheckin=()=>{
    const today=getGameDateKey(); const mine=coupleData?.moodCheckins?.[currentUser.uid];
    openGenericModal(`<div class="space-y-4"><div class="flex justify-between"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">😊 Check-in</p><h3 class="text-xl font-black text-white">Como você está hoje?</h3></div><button data-click="closeGenericModal()">✕</button></div><div class="grid grid-cols-2 gap-2">${MOODS.map(m=>`<button data-click="saveMood('${m[0]}')" class="p-4 rounded-2xl border ${mine?.date===today&&mine?.mood===m[0]?'border-pink-500 bg-pink-500/15':'border-slate-800 bg-slate-900'} text-left"><div class="text-2xl">${m[1]}</div><p class="text-xs font-black text-white mt-1">${m[2]}</p></button>`).join('')}</div><p class="text-[10px] text-slate-500">Seu par poderá ver apenas o humor escolhido para hoje.</p></div>`);
};
window.saveMood=async mood=>{const item=MOODS.find(m=>m[0]===mood);if(!item)return;try{await updateDoc(doc(db,'relationships',coupleId),{[`moodCheckins.${currentUser.uid}`]:{mood,date:getGameDateKey(),updatedAt:Date.now()}});closeGenericModal();showToast('Humor compartilhado ❤️','success');}catch(e){showToast('Não foi possível salvar.','error')}};

window.openCapsulesModal=async()=>{try{const snap=await getDocs(query(collection(db,'relationships',coupleId,'capsules'),orderBy('openAt','asc')));const now=Date.now();const caps=snap.docs.map(d=>({id:d.id,...d.data()}));openGenericModal(`<div class="space-y-4"><div class="flex justify-between"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">💌 Surpresas</p><h3 class="text-xl font-black text-white">Cápsula do Tempo</h3></div><button data-click="closeGenericModal()">✕</button></div><button data-click="openCreateCapsule()" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Criar cápsula</button><div class="space-y-2">${caps.map(c=>{const locked=now<Number(c.openAt||0);return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-4"><div class="flex justify-between gap-3"><div><p class="text-sm font-black text-white">${locked?'🔒 Cápsula fechada':'💌 '+escapeHTML(c.title||'Para nós')}</p><p class="text-[10px] text-slate-500 mt-1">${locked?'Abre em '+new Date(c.openAt).toLocaleDateString('pt-BR'):new Date(c.openAt).toLocaleDateString('pt-BR')}</p></div>${locked?'':`<button data-click="openCapsule('${c.id}')" class="text-pink-400 font-black text-xs">Abrir</button>`}</div></div>`}).join('')||'<p class="text-sm text-slate-500 text-center py-6">Nenhuma cápsula ainda.</p>'}</div></div>`)}catch(e){console.error(e);showToast('Não foi possível carregar as cápsulas.','error')}};
window.openCreateCapsule=()=>openGenericModal(`<div class="space-y-4"><div class="flex justify-between"><h3 class="text-xl font-black text-white">Nova cápsula 💌</h3><button data-click="closeGenericModal()">✕</button></div><input id="caps-title" maxlength="50" placeholder="Título" class="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white"><textarea id="caps-message" maxlength="1500" placeholder="Escreva algo para o futuro..." class="w-full h-32 bg-slate-900 border border-slate-800 rounded-xl p-3 text-white"></textarea><input id="caps-date" type="date" min="${getGameDateKey(new Date(Date.now()+86400000))}" class="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white"><button data-click="createCapsule()" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Selar cápsula</button></div>`);
window.createCapsule=async()=>{const title=document.getElementById('caps-title')?.value.trim()||'Para nós';const message=document.getElementById('caps-message')?.value.trim();const date=document.getElementById('caps-date')?.value;if(!message||!date)return showToast('Escreva a mensagem e escolha a data.','error');const openAt=new Date(`${date}T00:00:00`).getTime();if(openAt<=Date.now())return showToast('Escolha uma data futura.','error');try{await addDoc(collection(db,'relationships',coupleId,'capsules'),{title,message,openAt,createdAt:Date.now(),createdBy:currentUser.uid});showToast('Cápsula selada! 🔒','success');openCapsulesModal()}catch(e){showToast('Não foi possível criar a cápsula.','error')}};
window.openCapsule=async id=>{try{const snap=await getDoc(doc(db,'relationships',coupleId,'capsules',id));if(!snap.exists())return;const c=snap.data();if(Date.now()<Number(c.openAt||0))return showToast('Essa cápsula ainda está fechada.','info');openGenericModal(`<div class="space-y-4 text-center"><div class="text-5xl">💌</div><h3 class="text-2xl font-black text-white">${escapeHTML(c.title||'Para nós')}</h3><div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-left text-sm text-slate-200 whitespace-pre-wrap">${escapeHTML(c.message||'')}</div><p class="text-[10px] text-slate-500">Selada em ${new Date(c.createdAt).toLocaleDateString('pt-BR')}</p><button data-click="closeGenericModal()" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Fechar</button></div>`)}catch(e){showToast('Não foi possível abrir.','error')}};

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
