// Jogo rápido do casal.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { adminAnswerGamePartner, isAdminSandboxActive } from '../admin/admin.js';
import { QUICK_GAME_BANKS } from '../content/elo-content-v37.js';
import { db } from '../core/firebase.js';
import { doc, getDoc, increment, runTransaction, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { backgroundChatTask } from '../chat/actions.js';
import { getProfileName } from '../core/people.js';
import { createPartnerNotification } from '../notifications/center.js';
import { seededShuffle } from '../quests/daily-quests.js';
import { escapeHTML } from '../ui/html.js';

const QUICK_GAME_MODES={
    either:{title:'Isso ou Aquilo',subtitle:'Escolham uma opção',rounds:QUICK_GAME_BANKS.either},
    likely:{title:'Quem é mais provável?',subtitle:'Quem combina mais com a frase?',rounds:QUICK_GAME_BANKS.likely},
    know:{title:'Você me conhece?',subtitle:'Tentem combinar a resposta',rounds:QUICK_GAME_BANKS.know}
};
const quickGameRef=()=>doc(db,'relationships',coupleId);
const quickGameNames = () => { const ids=Object.keys(coupleData?.users||{}); const partnerUid=ids.find(id=>id!==currentUser?.uid); return {myUid:currentUser?.uid,myName:getProfileName(currentUser?.uid),partnerUid,partnerName:partnerUid?getProfileName(partnerUid):'Seu amor'}; };
const quickGameResolvedOptions = game => {
    const mode=QUICK_GAME_MODES[game?.mode]||QUICK_GAME_MODES.either;
    const raw=game?.options||mode.rounds[0].slice(0,2);
    if(game?.mode!=='likely')return raw;
    if(Array.isArray(game.optionUserIds)&&game.optionUserIds.length===2)return game.optionUserIds.map(uid=>getProfileName(uid));
    const creator=game?.createdBy||currentUser?.uid; const ids=Object.keys(coupleData?.users||{}); const other=ids.find(id=>id!==creator);
    return [getProfileName(creator),other?getProfileName(other):'Seu amor'];
};
const quickGamePendingResult=()=>{
    const result=coupleData?.quickGameLastResult;
    if(!result?.id||result.status!=='done')return null;
    return result?.seenBy?.[currentUser?.uid] ? null : result;
};
const quickGameResultCardHtml=game=>{
    const choices=game?.choices||{};const names=quickGameNames();const opts=quickGameResolvedOptions(game);
    const myChoice=choices[currentUser?.uid],partnerChoice=names.partnerUid?choices[names.partnerUid]:undefined;
    const both=myChoice!==undefined&&partnerChoice!==undefined,same=both&&myChoice===partnerChoice;
    if(!both)return '';
    return `<div class="rounded-2xl p-4 ${same?'bg-pink-500/10 border-pink-500/30':'bg-slate-900 border-slate-800'} border"><div class="text-3xl mb-2">${same?'💖':'😄'}</div><p class="font-black text-white">${same?'Vocês combinaram!':'Respostas diferentes desta vez.'}</p><p class="text-xs text-slate-400 mt-1">${escapeHTML(names.myName)}: ${escapeHTML(opts[myChoice])} · ${escapeHTML(names.partnerName)}: ${escapeHTML(opts[partnerChoice])}</p></div>`;
};
const quickGamePastResultHtml=result=>{
    const mode=QUICK_GAME_MODES[result?.mode]||QUICK_GAME_MODES.either;
    return `<div id="quick-game-content" class="text-center space-y-4" data-result-id="${escapeHTML(result?.id||'')}"><div class="flex items-center justify-between gap-2"><div class="text-left"><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">⏮ Resultado que você não viu</p><h3 class="text-2xl font-black text-white">${mode.title}</h3></div><button data-click="closeGenericModal()" class="w-9 h-9 rounded-xl bg-slate-900 text-slate-500">✕</button></div>${result?.prompt?`<p class="text-sm font-black text-white">${escapeHTML(result.prompt)}</p>`:''}${quickGameResultCardHtml(result)}<p class="text-xs text-slate-500">Esse resultado ficou salvo para ninguém perder a rodada quando estiver fora do jogo.</p><button data-click="ackQuickGameResult('${escapeHTML(result?.id||'')}')" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Ver rodada atual</button></div>`;
};
const quickGameHtml=game=>{
    const choices=game?.choices||{}; const myChoice=choices[currentUser?.uid]; const names=quickGameNames();
    const partnerChoice=names.partnerUid?choices[names.partnerUid]:undefined; const both=myChoice!==undefined&&partnerChoice!==undefined;
    const mode=QUICK_GAME_MODES[game?.mode]||QUICK_GAME_MODES.either; const opts=quickGameResolvedOptions(game);
    return `<div id="quick-game-content" class="text-center space-y-4" data-game-id="${escapeHTML(game?.id||'')}"><div class="flex items-center justify-between gap-2"><div class="text-left"><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">🎲 Jogo rápido</p><h3 class="text-2xl font-black text-white">${mode.title}</h3></div><div class="flex items-center gap-2"><button data-click="openQuickGameModePicker()" class="elo-qg-button px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-black text-slate-300"><i class="ph-bold ph-squares-four mr-1"></i>Modos</button><button data-click="closeGenericModal()" class="elo-qg-button w-9 h-9 rounded-xl bg-slate-900 text-slate-500">✕</button></div></div>${game?.prompt?`<p class="text-sm font-black text-white">${escapeHTML(game.prompt)}</p>`:`<p class="text-sm text-slate-300">${mode.subtitle}</p>`}<div class="grid grid-cols-2 gap-3">${opts.map((o,i)=>`<button ${myChoice!==undefined?'disabled':''} data-click="chooseCoupleGame(${i},'${escapeHTML(game.id||'')}')" class="elo-qg-button p-4 rounded-2xl border ${myChoice===i?'border-pink-500 bg-pink-500/20':'border-slate-800 bg-slate-900'} text-white font-black text-sm disabled:opacity-100 transition active:scale-[.98]">${escapeHTML(o)}</button>`).join('')}</div>${myChoice!==undefined?`<p class="text-xs text-slate-400">Resposta de ${escapeHTML(names.myName)} registrada. ${partnerChoice!==undefined?`${escapeHTML(names.partnerName)} já respondeu!`:`Aguardando ${escapeHTML(names.partnerName)}…`}</p>`:'<p class="text-xs text-slate-500">Cada um responde no próprio celular.</p>'}${both?`${quickGameResultCardHtml(game)}<button data-click="newCoupleGame('${game.mode||'either'}',true)" class="elo-qg-button w-full bg-pink-600 text-white font-black py-3 rounded-xl">Outra rodada</button>`:''}</div>`;
};
const quickGameLoadingHtml=(modeId='either')=>{const mode=QUICK_GAME_MODES[modeId]||QUICK_GAME_MODES.either;return `<div id="quick-game-content" class="text-center space-y-5 py-3"><div class="w-12 h-12 mx-auto rounded-2xl bg-pink-500/10 text-pink-400 grid place-items-center"><i class="ph-bold ph-spinner-gap elo-spin text-2xl"></i></div><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">🎲 Jogo rápido</p><h3 class="text-xl font-black text-white mt-1">${mode.title}</h3><p class="text-xs text-slate-500 mt-2">Sincronizando a mesma rodada para vocês dois…</p></div></div>`};
const markQuickGameResultSeen=async resultId=>{
    if(!resultId||!coupleId||!currentUser?.uid)return;
    const result=coupleData?.quickGameLastResult;
    if(result?.id!==resultId||result?.seenBy?.[currentUser.uid])return;
    coupleData={...coupleData,quickGameLastResult:{...result,seenBy:{...(result.seenBy||{}),[currentUser.uid]:true}}};
    try{await updateDoc(quickGameRef(),{[`quickGameLastResult.seenBy.${currentUser.uid}`]:true});}catch(e){console.warn('Resultado visto:',e)}
};
export const renderCoupleGameModal=()=>{
    const el=document.getElementById('quick-game-content');if(!el)return;
    const pending=quickGamePendingResult();
    if(pending){el.outerHTML=quickGamePastResultHtml(pending);return;}
    if(coupleData?.quickGame){
        const game=coupleData.quickGame;el.outerHTML=quickGameHtml(game);
        if(game.status==='done'&&game.choices?.[currentUser?.uid]!==undefined) markQuickGameResultSeen(game.id);
    }
};
const quickGameModePickerHtml=()=>`<div class="space-y-3"><div class="flex items-center justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">🎮 Jogo Rápido</p><h3 class="text-xl font-black text-white">Escolha um modo</h3><p class="text-xs text-slate-500 mt-1">A nova rodada será a mesma nos dois aparelhos.</p></div><button data-click="closeGenericModal()" class="elo-qg-button w-9 h-9 rounded-xl bg-slate-900 text-slate-400">✕</button></div>${Object.entries(QUICK_GAME_MODES).map(([id,m])=>`<button data-click="newCoupleGame('${id}',true)" class="elo-qg-button w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 text-left transition active:scale-[.99]"><div class="flex items-center justify-between gap-3"><div><p class="font-black text-white">${m.title}</p><p class="text-xs text-slate-500 mt-1">${m.subtitle}</p></div><i class="ph-bold ph-caret-right text-slate-600"></i></div></button>`).join('')}</div>`;
window.openQuickGameModePicker=()=>openGenericModal(quickGameModePickerHtml());
window.ackQuickGameResult=async resultId=>{
    await markQuickGameResultSeen(resultId);
    const game=coupleData?.quickGame;
    if(game)openGenericModal(quickGameHtml(game));else window.openQuickGameModePicker();
};
window.openCoupleGame=async()=>{
    const pending=quickGamePendingResult();
    if(pending)openGenericModal(quickGamePastResultHtml(pending));
    else if(coupleData?.quickGame)openGenericModal(quickGameHtml(coupleData.quickGame));
    else openGenericModal('<div id="quick-game-content" class="py-10 text-center"><i class="ph-bold ph-spinner-gap elo-spin text-3xl text-pink-400"></i><p class="text-xs text-slate-500 mt-3">Abrindo a rodada do casal…</p></div>');
    try{
        const snap=await getDoc(quickGameRef());
        if(!snap.exists())return;
        const data=snap.data();coupleData={...coupleData,quickGame:data.quickGame||null,quickGameLastResult:data.quickGameLastResult||null};
        if(document.getElementById('quick-game-content')){
            if(quickGamePendingResult())renderCoupleGameModal();
            else if(coupleData?.quickGame)renderCoupleGameModal();
            else window.openQuickGameModePicker();
        }
    }catch(e){
        if(!coupleData?.quickGame&&!quickGamePendingResult())window.openQuickGameModePicker();
    }
};
// V37 · Implementação única do jogo rápido (antes o v36-11.js substituía esta).
// Cada modo percorre uma ordem embaralhada por casal: nenhuma rodada se repete
// até o banco inteiro ter sido jogado.
const quickModeSequence=(modeId,data=coupleData)=>Math.max(0,Number(data?.quickGameModeSeq?.[modeId]||0))+1;
const quickRoundIndex=(modeId,modeSequence)=>{
    const rounds=(QUICK_GAME_MODES[modeId]||QUICK_GAME_MODES.either).rounds;
    const order=seededShuffle(rounds.map((_,i)=>i),`${coupleId||'elo'}|${modeId}|quick-game`);
    return order[(Math.max(1,modeSequence)-1)%order.length];
};
const buildQuickGameCandidate=(modeId,sequence,data=coupleData)=>{
    const mode=QUICK_GAME_MODES[modeId]||QUICK_GAME_MODES.either;
    const modeSequence=quickModeSequence(modeId,data);
    const roundIndex=quickRoundIndex(modeId,modeSequence),round=mode.rounds[roundIndex];
    const ids=Object.keys(data?.users||{}),partnerUid=ids.find(id=>id!==currentUser.uid);
    const optionUserIds=modeId==='likely'?[currentUser.uid,partnerUid].filter(Boolean):null;
    return {id:`qg_${sequence}_${modeId}`,sequence,modeSequence,roundIndex,mode:modeId,options:round.slice(0,2),...(optionUserIds?.length===2?{optionUserIds}:{}),prompt:round[2]||'',choices:{},status:'open',createdAt:Date.now(),createdBy:currentUser.uid};
};
const yieldQuickGamePaint=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
window.newCoupleGame=async(modeId='either',forceMode=false)=>{
    if(S.quickGameCreating)return;
    S.quickGameCreating=true;
    const known=coupleData?.quickGame||null;
    if(known?.status==='done')markQuickGameResultSeen(known.id);
    const optimisticSequence=Math.max(0,Number(known?.sequence||0),Number(coupleData?.quickGameSequence||0))+1;
    const optimistic=buildQuickGameCandidate(modeId,optimisticSequence,coupleData);
    coupleData={...coupleData,quickGame:optimistic};openGenericModal(quickGameHtml(optimistic));
    await yieldQuickGamePaint();
    try{
        let selected=null,created=false;
        await runTransaction(db,async tx=>{
            const ref=quickGameRef();const snap=await tx.get(ref);
            if(!snap.exists())throw new Error('Elo não encontrado.');
            const data=snap.data(); const existing=data?.quickGame||null;
            created=false;
            if(existing&&existing.status==='open'&&!forceMode){selected=existing;return;}
            const sequence=Math.max(0,Number(existing?.sequence||0),Number(data?.quickGameSequence||0))+1;
            selected=buildQuickGameCandidate(modeId,sequence,data);
            created=true;
            tx.update(ref,{quickGame:selected,quickGameSequence:sequence,[`quickGameModeSeq.${modeId}`]:selected.modeSequence});
        });
        coupleData={...coupleData,quickGame:selected};renderCoupleGameModal();
        // V37 · Avisa o parceiro, no máximo uma vez a cada 10 min (várias rodadas seguidas não viram spam).
        if(created&&Date.now()-S.quickGameLastNotifyAt>10*60*1000){
            S.quickGameLastNotifyAt=Date.now();
            const mode=QUICK_GAME_MODES[modeId]||QUICK_GAME_MODES.either;
            backgroundChatTask(createPartnerNotification({title:'🎲 Nova rodada no Elo',body:`${getProfileName(currentUser.uid)} começou "${mode.title}". Sua vez de responder!`,type:'quick_game',data:{quickGameId:selected.id}}),'Push do jogo rápido');
        }
    }catch(e){
        console.error(e);showToast('Não foi possível sincronizar a rodada.','error');
        try{const snap=await getDoc(quickGameRef());if(snap.exists()){const data=snap.data();coupleData={...coupleData,quickGame:data.quickGame||null,quickGameLastResult:data.quickGameLastResult||coupleData?.quickGameLastResult};}}
        catch(_){}
        const fresh=coupleData?.quickGame;if(fresh)openGenericModal(quickGameHtml(fresh));else window.openQuickGameModePicker();
    }finally{S.quickGameCreating=false}
};
const chooseCoupleGameNow=async(index,expectedGameId='')=>{
    const localGame=coupleData?.quickGame;
    if(!localGame||localGame.status==='done'||localGame.choices?.[currentUser.uid]!==undefined)return;
    if(expectedGameId&&String(localGame.id)!==String(expectedGameId)){showToast('A rodada mudou. Abrindo a pergunta atual…','info');return window.openCoupleGame();}
    const previous={...localGame,choices:{...(localGame.choices||{})}};
    const optimistic={...localGame,choices:{...(localGame.choices||{}),[currentUser.uid]:index}};
    coupleData={...coupleData,quickGame:optimistic};renderCoupleGameModal();
    await yieldQuickGamePaint();
    try{
        let next=null,lastResult=null;
        await runTransaction(db,async tx=>{
            const ref=quickGameRef();const snap=await tx.get(ref);
            if(!snap.exists())throw new Error('Elo não encontrado.');
            const data=snap.data();const game=data.quickGame;
            if(!game||game.id!==localGame.id||game.status==='done')throw new Error('A rodada mudou. Abra o jogo novamente.');
            if(game.choices?.[currentUser.uid]!==undefined){next=game;return;}
            const ids=Object.keys(data.users||{});const partnerUid=ids.find(id=>id!==currentUser.uid);
            const partnerAnswered=!!partnerUid&&game.choices?.[partnerUid]!==undefined;
            const same=partnerAnswered&&game.choices?.[partnerUid]===index;
            const choices={...(game.choices||{}),[currentUser.uid]:index};
            next={...game,choices,status:partnerAnswered?'done':'open',...(partnerAnswered?{finishedAt:Date.now()}:{})};
            const updates={[`quickGame.choices.${currentUser.uid}`]:index};
            if(partnerAnswered){
                updates['quickGame.status']='done';updates['quickGame.finishedAt']=next.finishedAt;updates['quickStats.rounds']=increment(1);if(same)updates['quickStats.matches']=increment(1);
                lastResult={...next,seenBy:{[currentUser.uid]:true}};
                updates['quickGameLastResult']=lastResult;
            }
            tx.update(ref,updates);
        });
        coupleData={...coupleData,quickGame:next,...(lastResult?{quickGameLastResult:lastResult}:{})};renderCoupleGameModal();
    }catch(e){
        console.error(e);coupleData={...coupleData,quickGame:previous};renderCoupleGameModal();showToast(e.message||'Não foi possível registrar sua escolha.','error');
    }
};
// Sandbox ADM: depois da minha escolha, o parceiro técnico responde a rodada.
window.chooseCoupleGame=async(index,expectedGameId='')=>{
    const result=await chooseCoupleGameNow(index,expectedGameId);
    if(isAdminSandboxActive())setTimeout(()=>adminAnswerGamePartner(expectedGameId||window.coupleData?.quickGame?.id),120);
    return result;
};
