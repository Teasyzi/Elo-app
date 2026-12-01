// Visualizador de fotos do chat.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { S } from '../core/state.js';
import { fetchPrivateChatMedia } from './media.js';
import { ensureCompleteChatArchive } from './search.js';
import { fetchMediaBatch, fetchMessagesByType } from './history.js';
import { getProfileName } from '../core/people.js';
import { getGameDateKey } from '../quests/daily-quests.js';

// C2 · A galeria do visualizador vem de uma consulta só de fotos (ou só do lote), não da conversa inteira.
let viewerImages = [];
const findViewerMessage = id => viewerImages.find(x=>x.id===id) || S.chatMessages.find(x=>x.id===id) || S.chatArchiveMessages.find(x=>x.id===id);
const resolveChatImageSrc = async m => {
    if(!m)return '';
    if(m.localMediaUrl)return m.localMediaUrl;
    if(m.mediaKey)return fetchPrivateChatMedia(m.mediaKey);
    return m.mediaUrl||m.text||'';
};
const renderChatMediaViewer = async () => {
    const overlay=document.getElementById('elo-chat-media-viewer'); if(!overlay)return;
    const ids=S.chatMediaViewerIds; const id=ids[S.chatMediaViewerIndex];
    const m=findViewerMessage(id);
    if(!m){window.closeChatMediaViewer();return;}
    const label=overlay.querySelector('[data-media-label]'); if(label)label.textContent=`${getProfileName(m.senderId)} · ${new Date(m.timestamp).toLocaleString('pt-BR')}`;
    const img=overlay.querySelector('img'); if(img){img.classList.add('is-loading');img.removeAttribute('src');try{img.src=await resolveChatImageSrc(m);img.classList.remove('is-loading')}catch(_){showToast('Não foi possível carregar a foto.','error')}}
    const count=overlay.querySelector('[data-media-count]'); if(count)count.textContent=`${S.chatMediaViewerIndex+1} de ${ids.length}`;
    overlay.querySelector('[data-media-prev]')?.toggleAttribute('disabled',S.chatMediaViewerIndex<=0);
    overlay.querySelector('[data-media-next]')?.toggleAttribute('disabled',S.chatMediaViewerIndex>=ids.length-1);
};
window.openChatMediaViewer = async (id, batchId='') => {
    const fallback=()=>ensureCompleteChatArchive({});
    let images=[];
    try{ images=batchId ? await fetchMediaBatch(batchId,{fallback}) : await fetchMessagesByType(['image'],{fallback}); }catch(_){}
    // A foto tocada sempre entra, mesmo que a consulta ainda não a tenha (acabou de chegar).
    const tapped=S.chatMessages.find(x=>x.id===id);
    if(tapped&&tapped.type==='image'&&!images.some(m=>m.id===id)) images=[...images,tapped].sort((a,b)=>a.timestamp-b.timestamp);
    viewerImages=images;
    S.chatMediaViewerIds=images.map(m=>m.id); S.chatMediaViewerIndex=Math.max(0,S.chatMediaViewerIds.indexOf(id));
    document.getElementById('elo-chat-media-viewer')?.remove();
    const overlay=document.createElement('div');overlay.id='elo-chat-media-viewer';overlay.className='elo-media-viewer';
    overlay.innerHTML=`<div class="elo-media-viewer-top"><button data-click="closeChatMediaViewer()"><i class="ph-bold ph-x"></i></button><div class="min-w-0 flex-1"><b data-media-label>Foto</b><small data-media-count></small></div><button data-click="downloadCurrentChatMedia()" title="Salvar foto"><i class="ph-bold ph-download-simple"></i></button></div><div class="elo-media-viewer-stage"><button data-media-prev data-click="stepChatMediaViewer(-1)" class="elo-media-nav prev"><i class="ph-bold ph-caret-left"></i></button><img alt="Foto da conversa"><button data-media-next data-click="stepChatMediaViewer(1)" class="elo-media-nav next"><i class="ph-bold ph-caret-right"></i></button></div>`;
    document.body.appendChild(overlay); document.body.classList.add('elo-media-open');
    let sx=0,sy=0; const stage=overlay.querySelector('.elo-media-viewer-stage');
    stage?.addEventListener('pointerdown',e=>{sx=e.clientX;sy=e.clientY;},{passive:true});
    stage?.addEventListener('pointerup',e=>{const dx=e.clientX-sx,dy=e.clientY-sy;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.2)window.stepChatMediaViewer(dx<0?1:-1);},{passive:true});
    await renderChatMediaViewer();
};
window.closeChatMediaViewer = () => {document.getElementById('elo-chat-media-viewer')?.remove();document.body.classList.remove('elo-media-open');};
window.stepChatMediaViewer = delta => {const next=S.chatMediaViewerIndex+Number(delta||0);if(next<0||next>=S.chatMediaViewerIds.length)return;S.chatMediaViewerIndex=next;renderChatMediaViewer();};
window.downloadCurrentChatMedia = async () => {
    const id=S.chatMediaViewerIds[S.chatMediaViewerIndex];const m=findViewerMessage(id);if(!m)return;
    try{const src=await resolveChatImageSrc(m);const a=document.createElement('a');a.href=src;a.download=`elo-foto-${getGameDateKey(new Date(m.timestamp))}.jpg`;document.body.appendChild(a);a.click();a.remove()}catch(_){showToast('Não foi possível salvar a foto.','error')}
};
