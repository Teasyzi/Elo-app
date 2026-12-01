// Áudio do chat: player e gravação (web e nativa).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { doc, increment, setDoc, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { backgroundChatTask } from './actions.js';
import { scrollChatToBottom } from './interactions.js';
import { cacheChatMediaObjectUrl, dataUrlToBlob, fetchPrivateChatMedia, formatAudioDuration, uploadChatMedia } from './media.js';
import { mergeChatMessages, messageDoc } from './messages.js';
import { renderChatOnly } from './render.js';
import { isNativeApp } from '../core/platform.js';
import { createPartnerNotification } from '../notifications/center.js';
import { isIOSWebRuntime } from '../notifications/onboarding.js';

const markChatAudioHeard = async player => {
    const id=player?.dataset?.messageId; if(!id||!currentUser)return;
    const m=S.chatMessages.find(x=>x.id===id); if(!m||m.senderId===currentUser.uid||m.heardBy?.[currentUser.uid])return;
    m.heardBy={...(m.heardBy||{}),[currentUser.uid]:true};
    try{await updateDoc(messageDoc(id),{[`heardBy.${currentUser.uid}`]:true});}catch(_){}
};
const seekChatAudioToPointer = (event, track) => {
    const player=track.closest('.elo-audio-player'); const audio=player?.querySelector('audio');
    if(!audio||!Number.isFinite(audio.duration)||!audio.duration)return;
    const r=track.getBoundingClientRect(); const x=event.clientX ?? event.touches?.[0]?.clientX ?? r.left;
    audio.currentTime=Math.max(0,Math.min(audio.duration,((x-r.left)/r.width)*audio.duration));
};
window.toggleChatAudio = async (button, key) => {
    const player=button.closest('.elo-audio-player'); const audio=player?.querySelector('audio'); if(!audio)return;
    if(!audio.src){
        if(!key) return;
        try{audio.src=await fetchPrivateChatMedia(key);audio.load();}
        catch(e){return showToast('Não foi possível carregar o áudio.','error');}
    }
    document.querySelectorAll('.elo-audio-player audio').forEach(other=>{if(other!==audio&&!other.paused)other.pause();});
    if(audio.paused){
        audio.play().then(()=>markChatAudioHeard(player)).catch(()=>showToast('Toque novamente para reproduzir.','info'));
    }else audio.pause();
};
window.seekChatAudio = (event, track) => { event.stopPropagation(); seekChatAudioToPointer(event,track); };
window.cycleChatAudioSpeed = button => {
    const audio=button.closest('.elo-audio-player')?.querySelector('audio'); if(!audio)return;
    const speeds=[1,1.5,2]; const current=speeds.findIndex(x=>Math.abs(x-audio.playbackRate)<.05); const next=speeds[(current+1)%speeds.length]; audio.playbackRate=next; button.textContent=`${next}x`;
};
export const bindAudioPlayers = () => {
    document.querySelectorAll('.elo-audio-player').forEach(player=>{
        if(player.dataset.bound==='1')return; player.dataset.bound='1';
        const audio=player.querySelector('audio'),play=player.querySelector('.elo-audio-play'),progress=player.querySelector('.elo-audio-progress'),thumb=player.querySelector('.elo-audio-thumb'),time=player.querySelector('[data-audio-time]'),track=player.querySelector('.elo-audio-track'),wave=player.querySelector('.elo-audio-wave');
        if(!audio)return;
        const sync=()=>{
            const dur=Number.isFinite(audio.duration)&&audio.duration?audio.duration:Number(player.dataset.duration||0);
            const pct=dur?Math.min(100,(audio.currentTime/dur)*100):0;
            if(progress)progress.style.width=`${pct}%`; if(thumb)thumb.style.left=`${pct}%`;
            if(time)time.textContent=`${formatAudioDuration(audio.currentTime||0)} / ${formatAudioDuration(dur||0)}`;
            if(wave){const bars=[...wave.querySelectorAll('i')]; const played=Math.round((pct/100)*bars.length);bars.forEach((bar,i)=>bar.classList.toggle('played',i<played));}
        };
        audio.addEventListener('play',()=>{if(play)play.innerHTML='<i class="ph-fill ph-pause"></i>';markChatAudioHeard(player);});
        audio.addEventListener('pause',()=>{if(play)play.innerHTML='<i class="ph-fill ph-play"></i>';});
        audio.addEventListener('ended',()=>{if(play)play.innerHTML='<i class="ph-fill ph-play"></i>';audio.currentTime=0;sync();});
        audio.addEventListener('timeupdate',sync); audio.addEventListener('loadedmetadata',sync); audio.addEventListener('durationchange',sync);
        if(track){let dragging=false,pid=null;track.addEventListener('pointerdown',e=>{e.stopPropagation();dragging=true;pid=e.pointerId;try{track.setPointerCapture(pid)}catch(_){};seekChatAudioToPointer(e,track)},{passive:false});track.addEventListener('pointermove',e=>{if(dragging&&e.pointerId===pid){e.preventDefault();seekChatAudioToPointer(e,track)}},{passive:false});const end=()=>{dragging=false;pid=null};track.addEventListener('pointerup',end);track.addEventListener('pointercancel',end);}
        sync();
    });
};

const preferredAudioMimeType = () => {
    if(!window.MediaRecorder)return '';
    // Android/Chrome/WebView são mais estáveis com Opus/WebM. Safari/iPhone prefere MP4.
    const candidates=isIOSWebRuntime()
        ? ['audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm;codecs=opus','audio/webm']
        : ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/ogg','audio/mp4;codecs=mp4a.40.2','audio/mp4'];
    return candidates.find(type=>MediaRecorder.isTypeSupported?.(type)) || '';
};
const normalizeRecordedAudioBlob = (chunks, mime='') => {
    let type=String(mime||chunks?.[0]?.type||'audio/webm').toLowerCase();
    // Alguns Android WebViews devolvem video/webm mesmo com stream somente de áudio.
    // O conteúdo continua sendo Opus/WebM; normalizamos o MIME antes do upload.
    if(type.startsWith('video/webm')) type='audio/webm';
    else if(type.startsWith('video/mp4')) type='audio/mp4';
    else if(!type.startsWith('audio/')) type='audio/webm';
    type=type.split(';')[0];
    return new Blob(chunks,{type});
};
export const requestNativeMicrophoneAccess = async () => {
    if(!isNativeApp)return true;
    try{
        const plugin=window.Capacitor?.Plugins?.EloDevicePermissions;
        if(!plugin?.requestMicrophone)return true;
        const result=await plugin.requestMicrophone();
        return result?.granted===true;
    }catch(e){console.warn('Permissão nativa de microfone:',e);return false;}
};
export const updateRecordingUI = () => {
    const normal=document.getElementById('chat-compose-normal'), rec=document.getElementById('chat-recording-panel');
    const recording=S.nativeChatAudioRecording || (!!S.chatAudioRecorder && S.chatAudioRecorder.state==='recording');
    if(normal) normal.style.display=recording?'none':'flex';
    if(rec) rec.style.display=recording?'flex':'none';
};
const stopRecordingTracks = () => { S.chatAudioStream?.getTracks?.().forEach(track=>track.stop()); S.chatAudioStream=null; };
const clearAudioTimer = () => { if(S.chatAudioTimer){clearInterval(S.chatAudioTimer);S.chatAudioTimer=null;} };
const startAudioRecordingTimer=()=>{
    const timeEl=document.getElementById('chat-record-time');
    const tick=()=>{const seconds=Math.floor((Date.now()-S.chatAudioStartedAt)/1000);if(timeEl)timeEl.textContent=formatAudioDuration(seconds);document.querySelectorAll('.elo-rec-wave i').forEach((bar,i)=>{bar.style.height=`${8+Math.round(Math.abs(Math.sin((seconds*1.7+i)*.9))*18)}px`;});if(seconds>=300)window.finishChatAudioRecording();};
    tick();S.chatAudioTimer=setInterval(tick,500);
};
const nativeAudioRecorderPlugin=()=>window.Capacitor?.Plugins?.EloAudioRecorder;
window.cancelChatAudioRecording = async () => {
    if(S.nativeChatAudioRecording){
        S.nativeChatAudioRecording=false;clearAudioTimer();updateRecordingUI();
        try{await nativeAudioRecorderPlugin()?.cancelRecording?.();}catch(e){console.warn('Cancelar áudio nativo:',e)}
        return;
    }
    if(!S.chatAudioRecorder)return;
    S.chatAudioRecorder._eloSend=false;
    if(S.chatAudioRecorder.state!=='inactive') S.chatAudioRecorder.stop();
    else {stopRecordingTracks();clearAudioTimer();S.chatAudioRecorder=null;updateRecordingUI();}
};
window.startChatAudioRecording = async () => {
    if(S.nativeChatAudioRecording || S.chatAudioRecorder?.state==='recording')return;
    try{
        if(isNativeApp && nativeAudioRecorderPlugin()?.startRecording){
            const nativeAllowed=await requestNativeMicrophoneAccess();
            if(!nativeAllowed)return showToast('Permita o microfone nas configurações do Elo para gravar áudio.','error');
            await nativeAudioRecorderPlugin().startRecording();
            S.nativeChatAudioRecording=true;S.chatAudioStartedAt=Date.now();updateRecordingUI();startAudioRecordingTimer();
            return;
        }
        if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return showToast('Gravação de áudio não é suportada neste aparelho.','error');
        S.chatAudioStream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
        S.chatAudioMimeType=preferredAudioMimeType(); S.chatAudioChunks=[]; S.chatAudioStartedAt=Date.now();
        const options={audioBitsPerSecond:32000}; if(S.chatAudioMimeType)options.mimeType=S.chatAudioMimeType;
        try { S.chatAudioRecorder=new MediaRecorder(S.chatAudioStream,options); }
        catch(_) { S.chatAudioRecorder=new MediaRecorder(S.chatAudioStream,S.chatAudioMimeType?{mimeType:S.chatAudioMimeType}:undefined); }
        S.chatAudioRecorder._eloSend=true;
        S.chatAudioRecorder.ondataavailable=e=>{if(e.data?.size)S.chatAudioChunks.push(e.data);};
        S.chatAudioRecorder.onerror=e=>{console.warn('Gravação:',e);showToast('Erro durante a gravação.','error');};
        S.chatAudioRecorder.onstop=async()=>{
            const shouldSend=S.chatAudioRecorder?._eloSend!==false; const duration=Math.max(1,(Date.now()-S.chatAudioStartedAt)/1000); const mime=S.chatAudioRecorder?.mimeType||S.chatAudioMimeType||S.chatAudioChunks[0]?.type||'audio/webm';
            const chunks=S.chatAudioChunks.slice(); stopRecordingTracks();clearAudioTimer();S.chatAudioRecorder=null;S.chatAudioChunks=[];updateRecordingUI();
            if(!shouldSend||!chunks.length)return;
            const blob=normalizeRecordedAudioBlob(chunks,mime);
            if(blob.size>8*1024*1024)return showToast('O áudio ficou grande demais. Grave uma mensagem menor.','error');
            await sendRecordedChatAudio(blob,duration);
        };
        S.chatAudioRecorder.start(500); updateRecordingUI();startAudioRecordingTimer();
    }catch(e){ stopRecordingTracks();S.nativeChatAudioRecording=false;S.chatAudioRecorder=null;clearAudioTimer();updateRecordingUI();console.warn(e);showToast(e?.message?`Não foi possível iniciar o microfone: ${e.message}`:(e?.name==='NotAllowedError'?'Permita o acesso ao microfone para enviar áudio.':'Não foi possível iniciar o microfone.'),'error'); }
};
window.finishChatAudioRecording = async () => {
    if(S.nativeChatAudioRecording){
        const duration=Math.max(1,(Date.now()-S.chatAudioStartedAt)/1000);
        S.nativeChatAudioRecording=false;clearAudioTimer();updateRecordingUI();
        try{
            const result=await nativeAudioRecorderPlugin()?.stopRecording?.();
            if(!result?.base64)throw new Error('O Android não retornou o áudio gravado.');
            const mime=String(result.mimeType||'audio/mp4');
            const blob=dataUrlToBlob(`data:${mime};base64,${result.base64}`);
            if(!blob.size)throw new Error('O áudio gravado ficou vazio.');
            if(blob.size>8*1024*1024)return showToast('O áudio ficou grande demais. Grave uma mensagem menor.','error');
            await sendRecordedChatAudio(blob,Number(result.duration||duration));
        }catch(e){console.error('Áudio nativo:',e);showToast(`Não foi possível finalizar o áudio${e?.message?`: ${e.message}`:''}.`,'error');}
        return;
    }
    if(!S.chatAudioRecorder||S.chatAudioRecorder.state==='inactive')return; S.chatAudioRecorder._eloSend=true; S.chatAudioRecorder.stop();
};
const sendRecordedChatAudio = async (blob,duration) => {
    if (!currentUser || !coupleId) return;
    const id=`${Date.now()}_${currentUser.uid}_${Math.random().toString(36).slice(2,7)}`;
    const localUrl=URL.createObjectURL(blob);
    const replySnapshot=S.chatReplyTo?{id:S.chatReplyTo.id,text:S.chatReplyTo.text||(S.chatReplyTo.type==='audio'?'Áudio':'Imagem'),senderId:S.chatReplyTo.senderId}:null;
    const optimistic={
        id,
        senderId:currentUser.uid,
        type:'audio',
        text:'',
        mediaKey:'',
        localMediaUrl:localUrl,
        mimeType:blob.type||'audio/webm',
        mediaSize:blob.size,
        duration:Math.round(duration*10)/10,
        timestamp:Date.now(),
        replyTo:replySnapshot,
        reactions:{},
        readBy:{[currentUser.uid]:true},
        sendState:'uploading',
        _optimistic:true,
        _uploading:true
    };

    S.chatMessages=mergeChatMessages(S.chatMessages,optimistic);
    S.chatReplyTo=null;
    S.chatUserAwayFromBottom=false;
    S.chatNewMessagesWhileAway=0;
    renderChatOnly();
    scrollChatToBottom(false);

    // Upload + Firestore acontecem fora do caminho crítico da interface.
    backgroundChatTask((async()=>{
        try{
            const audioExt=blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm';
            const uploaded=await uploadChatMedia(blob,'audio',`audio.${audioExt}`);
            // Reaproveita o blob local: se o usuário apertar Play, não baixa o mesmo áudio do R2 de novo.
            cacheChatMediaObjectUrl(uploaded.key,localUrl);

            const finalMsg={
                id,
                senderId:currentUser.uid,
                type:'audio',
                text:'',
                mediaKey:uploaded.key,
                mimeType:uploaded.contentType,
                mediaSize:uploaded.size,
                duration:Math.round(duration*10)/10,
                timestamp:optimistic.timestamp,
                replyTo:replySnapshot,
                reactions:{},
                readBy:{[currentUser.uid]:true},
                sendState:'sent'
            };

            S.chatMessages=S.chatMessages.map(m=>m.id===id?{...finalMsg,localMediaUrl:localUrl}:m);
            renderChatOnly();
            await setDoc(messageDoc(id),finalMsg);

            backgroundChatTask(createPartnerNotification({
                title:`${coupleData?.users?.[currentUser.uid]?.name||'Seu amor'} enviou um áudio`,
                body:`🎤 Mensagem de voz · ${formatAudioDuration(duration)}`,
                type:'chat_audio'
            }),'Push de áudio');
            backgroundChatTask(updateDoc(doc(db,'relationships',coupleId),{'stats.synergy':increment(0.35)}),'Sinergia');
        }catch(e){
            console.error('Envio de áudio:',e);
            S.chatMessages=S.chatMessages.map(m=>m.id===id?{...m,_uploading:false,_failed:true,sendState:'failed'}:m);
            renderChatOnly();
            // Só avisamos se realmente falhar; não mostramos mais "Enviando áudio".
            showToast(`Não foi possível sincronizar o áudio${e?.message?`: ${e.message}`:''}.`,'error');
        }
    })(),'Envio de áudio');
};
