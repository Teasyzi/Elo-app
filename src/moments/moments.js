// Momentos (fotos do casal): sincronização, paginação e envio.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { addDoc, collection, doc, getDocs, limit, onSnapshot, orderBy, query, startAfter, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { compressChatImage, dataUrlBytes, dataUrlToBlob, fetchPrivateChatMedia, uploadChatMedia } from '../chat/media.js';
import { callEloLifecycle } from '../core/worker-client.js';
import { MOMENTS_PAGE_SIZE } from '../core/state.js';
import { runEloIdle } from '../home/extras.js';
import { escapeHTML } from '../ui/html.js';

const mergeMoments = (...groups) => {
    const byId = new Map();
    groups.flat().filter(Boolean).forEach(moment => byId.set(moment.id,{...byId.get(moment.id),...moment}));
    return [...byId.values()].sort((a,b)=>Number(b.timestamp||0)-Number(a.timestamp||0));
};

export const resetMomentsPagination = () => {
    S.momentsCache = [];
    S.momentsLoadedCoupleId = '';
    S.momentsOldestCursor = null;
    S.momentsHasMore = true;
    S.momentsHistoryLoaded = false;
    S.momentsLoadingOlder = false;
};

const momentCardsHTML = () => {
    const loaded = S.momentsLoadedCoupleId === coupleId;
    const moments = S.momentsCache.slice().sort((a,b)=>Number(b.timestamp||0)-Number(a.timestamp||0));

    if (!moments.length) {
        return loaded
            ? '<div class="col-span-2 text-center text-sm text-slate-500 py-8">Adicionem a primeira memória de vocês ❤️</div>'
            : '<div class="col-span-2 flex flex-col items-center justify-center py-10 text-slate-500"><i class="ph-bold ph-spinner-gap animate-spin text-2xl text-pink-400"></i><p class="text-xs font-bold mt-3">Carregando seus momentos…</p></div>';
    }

    return moments.map(m=>`
                <div class="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                    ${m.mediaKey
                        ? `<img data-moment-key="${escapeHTML(m.mediaKey)}" decoding="async" class="w-full aspect-square object-cover bg-slate-800" alt="Momento do casal">`
                        : `<img src="${escapeHTML(m.url)}" loading="lazy" decoding="async" class="w-full aspect-square object-cover" alt="Momento do casal">`}
                    <div class="p-2">
                        <p class="text-xs text-white font-bold">${escapeHTML(m.caption||'Momento de vocês ❤️')}</p>
                        <p class="text-[9px] text-slate-500 mt-1">${new Date(m.timestamp).toLocaleDateString('pt-BR')} · ${Math.round((m.bytes||0)/1024)} KB</p>
                        <div class="flex gap-1 mt-2">${['❤️','🥰','😂'].map(r=>`<button data-click="reactMoment('${m.id}','${r}')" class="text-xs px-2 py-1 rounded-lg bg-slate-800 border ${m.reactions?.[currentUser.uid]===r?'border-pink-500':'border-slate-700'}">${r}</button>`).join('')}</div>
                    </div>
                </div>
            `).join('');
};

// P2 · Fotos no R2: o documento guarda só mediaKey; a imagem vem do Worker (com cache em memória).
const hydrateMomentImages = root => {
    root?.querySelectorAll('img[data-moment-key]:not([src])').forEach(img => {
        fetchPrivateChatMedia(img.dataset.momentKey).then(src => { img.src = src; }).catch(() => img.classList.add('opacity-40'));
    });
};
// Momentos antigos (base64 no Firestore) migram para o R2 aos poucos, pelo Worker.
let momentsMigrationFor = '';
const migrateLegacyMoments = async () => {
    if (momentsMigrationFor === coupleId || !S.momentsCache.some(m => String(m.url || '').startsWith('data:'))) return;
    momentsMigrationFor = coupleId;
    try {
        for (let i = 0; i < 20; i++) {
            const r = await callEloLifecycle('moments.migrate', {});
            if (!r?.more) break;
        }
    } catch (e) { console.warn('Migração dos Momentos:', e?.message || e); }
};

const renderMomentsGridOnly = () => {
    const modal = document.getElementById('generic-modal');
    if (modal?.dataset?.eloModal !== 'moments') return;

    const grid = document.getElementById('moments-grid');
    if (grid) { grid.innerHTML = momentCardsHTML(); hydrateMomentImages(grid); }

    const more = document.getElementById('moments-load-more');
    if (more) {
        more.classList.toggle('hidden', !S.momentsHasMore || !S.momentsCache.length);
        more.disabled = S.momentsLoadingOlder;
        more.innerHTML = S.momentsLoadingOlder
            ? '<i class="ph-bold ph-spinner-gap animate-spin mr-1"></i>Carregando…'
            : '<i class="ph-bold ph-images mr-1"></i>Carregar momentos antigos';
    }
};

export const startMomentsSync = () => {
    if (!coupleId || S.unsubscribeMoments) return;

    const listenerCoupleId = coupleId;
    resetMomentsPagination();

    S.unsubscribeMoments = onSnapshot(
        query(
            collection(db,'relationships',listenerCoupleId,'moments'),
            orderBy('timestamp','desc'),
            limit(MOMENTS_PAGE_SIZE)
        ),
        snap => {
            if (listenerCoupleId !== coupleId) return;

            const recent = snap.docs.map(d=>({id:d.id,...d.data()}));
            S.momentsLoadedCoupleId = listenerCoupleId;
            S.momentsCache = S.momentsHistoryLoaded
                ? mergeMoments(S.momentsCache,recent)
                : recent;

            if (!S.momentsHistoryLoaded) {
                S.momentsOldestCursor = snap.docs.length
                    ? snap.docs[snap.docs.length-1]
                    : null;
                S.momentsHasMore = snap.docs.length === MOMENTS_PAGE_SIZE;
            }

            if (coupleData) coupleData = {...coupleData,moments:S.momentsCache};
            renderMomentsGridOnly();
        },
        err => console.warn('Sincronização dos momentos:',err)
    );
};

window.loadOlderMoments = async () => {
    if (S.momentsLoadingOlder || !S.momentsHasMore || !S.momentsOldestCursor || !coupleId) return;

    S.momentsLoadingOlder = true;
    renderMomentsGridOnly();

    try {
        const snap = await getDocs(
            query(
                collection(db,'relationships',coupleId,'moments'),
                orderBy('timestamp','desc'),
                startAfter(S.momentsOldestCursor),
                limit(MOMENTS_PAGE_SIZE)
            )
        );

        const older = snap.docs.map(d=>({id:d.id,...d.data()}));
        S.momentsCache = mergeMoments(S.momentsCache,older);
        S.momentsHistoryLoaded = true;

        if (snap.docs.length) S.momentsOldestCursor = snap.docs[snap.docs.length-1];
        if (snap.docs.length < MOMENTS_PAGE_SIZE) S.momentsHasMore = false;

        if (coupleData) coupleData = {...coupleData,moments:S.momentsCache};
    } catch (e) {
        console.warn('Carregar momentos antigos:',e);
        showToast('Não foi possível carregar momentos antigos.','error');
    } finally {
        S.momentsLoadingOlder = false;
        renderMomentsGridOnly();
    }
};

window.openMomentsModal = () => {
    openGenericModal(`
                <div class="space-y-4">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-[10px] uppercase tracking-widest font-black text-pink-400">📸 Privado do casal</p>
                            <h3 class="text-xl font-black text-white">Nossos Momentos</h3>
                            <p class="text-[9px] text-slate-500 mt-1">A galeria agora carrega aos poucos para deixar o Elo mais leve.</p>
                        </div>
                        <button data-click="closeGenericModal()" class="text-slate-500">✕</button>
                    </div>

                    <label class="w-full flex items-center justify-center gap-2 bg-pink-600 text-white font-black py-3 rounded-xl cursor-pointer">
                        <i class="ph-bold ph-camera"></i> Adicionar momento
                        <input type="file" accept="image/*" class="hidden" data-change="addMoment(event)">
                    </label>

                    <div id="moments-grid" class="grid grid-cols-2 gap-2">${momentCardsHTML()}</div>
                    <button id="moments-load-more" data-click="loadOlderMoments()" class="${S.momentsHasMore&&S.momentsCache.length?'':'hidden'} w-full bg-slate-900 border border-slate-800 text-slate-300 text-xs font-black py-3 rounded-xl">
                        <i class="ph-bold ph-images mr-1"></i>Carregar momentos antigos
                    </button>
                </div>
            `);

    const modal = document.getElementById('generic-modal');
    if (modal) modal.dataset.eloModal = 'moments';
    hydrateMomentImages(document.getElementById('moments-grid'));
    runEloIdle(migrateLegacyMoments);
};
window.reactMoment=async(id,reaction)=>{try{await updateDoc(doc(db,'relationships',coupleId,'moments',id),{[`reactions.${currentUser.uid}`]:reaction});showToast('Reação salva ❤️','success')}catch(e){showToast('Não foi possível reagir.','error')}};
let pendingMomentUpload = null;
window.addMoment = async e => {
    const file=e.target.files?.[0]; e.target.value='';
    if(!file||!coupleData)return;
    if(!file.type.startsWith('image/')) return showToast('Selecione uma imagem.','error');
    if(file.size>12*1024*1024)return showToast('A imagem original deve ter até 12 MB.','error');
    try{
        showToast('Preparando momento...','info');
        const dataUrl=await compressChatImage(file);
        pendingMomentUpload={dataUrl,bytes:dataUrlBytes(dataUrl)};
        openGenericModal(`<div class="space-y-4"><div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">📸 Novo momento</p><h3 class="text-xl font-black text-white">Como vocês vão lembrar disso?</h3></div><button data-click="closeGenericModal()" class="text-slate-500">✕</button></div><img src="${dataUrl}" class="w-full max-h-64 object-cover rounded-2xl border border-slate-800" alt="Prévia do momento"><div><label class="text-[10px] uppercase tracking-widest font-black text-slate-500">Legenda opcional</label><input id="moment-caption-input" maxlength="160" value="Momento de vocês ❤️" class="mt-2 w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-pink-500"></div><button data-click="confirmAddMoment()" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Guardar momento ❤️</button></div>`);
    }catch(err){console.error(err);showToast('Não foi possível preparar o momento.','error');}
};
window.confirmAddMoment = async () => {
    if(!pendingMomentUpload)return showToast('Selecione a foto novamente.','error');
    const upload=pendingMomentUpload; const caption=(document.getElementById('moment-caption-input')?.value||'').trim()||'Momento de vocês ❤️';
    try{
        let media={url:upload.dataUrl};
        try{const r=await uploadChatMedia(dataUrlToBlob(upload.dataUrl),'image','momento.jpg');media={url:'',mediaKey:r.key};}
        catch(e){console.warn('Momento no R2 (usando o modo antigo):',e?.message||e);}
        await addDoc(collection(db,'relationships',coupleId,'moments'),{...media,caption:caption.slice(0,160),timestamp:Date.now(),senderId:currentUser.uid,bytes:upload.bytes});pendingMomentUpload=null;closeGenericModal();showToast(`Momento salvo! ❤️ (${Math.round(upload.bytes/1024)} KB)`,'success');if(!coupleData?.achievements?.first_moment)runEloIdle(()=>unlockAchievement('first_moment'));}catch(err){console.error(err);showToast('Não foi possível salvar o momento.','error');}
};
