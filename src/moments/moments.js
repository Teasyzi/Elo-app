// Momentos (fotos do casal): sincronização, paginação e envio.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { db } from '../core/firebase.js';
import { addDoc, collection, doc, getDocs, limit, onSnapshot, orderBy, query, startAfter, updateDoc } from 'firebase/firestore';
import { S } from '../core/state.js';
import { cleanReactions, deletedFrom, docsWithId } from '../core/live-list.js';
import { compressChatImage, dataUrlBytes, dataUrlToBlob, fetchPrivateChatMedia, uploadChatMedia } from '../chat/media.js';
import { callEloLifecycle } from '../core/worker-client.js';
import { MOMENTS_PAGE_SIZE } from '../core/state.js';
import { runEloIdle } from '../home/extras.js';
import { escapeHTML } from '../ui/html.js';
import { getProfileName } from '../core/people.js';

const momentsFromDocs = docs => docsWithId(docs).map(m => ({ ...m, reactions: cleanReactions(m.reactions) }));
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

// Etapa 5 (design): álbum. Grade de 3 colunas, separada por mês; tocar abre em tela cheia.
const MOMENT_REACTIONS = ['❤️','🥰','😂'];
const sortedMoments = () => S.momentsCache.slice().sort((a,b)=>Number(b.timestamp||0)-Number(a.timestamp||0));
const monthLabel = ts => new Date(ts).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
const momentImgHTML = (m, cls='') => m.mediaKey
    ? `<img data-moment-key="${escapeHTML(m.mediaKey)}" decoding="async" class="${cls}" alt="${escapeHTML(m.caption||'Momento do casal')}">`
    : `<img src="${escapeHTML(m.url||'')}" loading="lazy" decoding="async" class="${cls}" alt="${escapeHTML(m.caption||'Momento do casal')}">`;

// "Neste dia": fotos de 1+ ano atrás no mesmo dia e mês, ou de 1 mês atrás no mesmo dia.
export const momentsOnThisDay = (now = new Date()) => {
    const d = now.getDate(), mo = now.getMonth(), y = now.getFullYear();
    return sortedMoments().map(m => {
        const t = new Date(Number(m.timestamp||0));
        if (t.getDate() !== d) return null;
        const years = y - t.getFullYear();
        if (t.getMonth() === mo && years >= 1) return { m, label: years === 1 ? 'há 1 ano' : `há ${years} anos` };
        const months = (y - t.getFullYear()) * 12 + (mo - t.getMonth());
        if (months === 1) return { m, label: 'há 1 mês' };
        return null;
    }).filter(Boolean).sort((a, b) => Number(a.m.timestamp||0) - Number(b.m.timestamp||0));
};

const momentCardsHTML = () => {
    const loaded = S.momentsLoadedCoupleId === coupleId;
    const moments = sortedMoments();
    if (!moments.length) {
        return loaded
            ? '<div class="elo-album-empty"><span>📸</span><p>Guardem aqui as fotos de vocês.</p><small>Toque no + para adicionar a primeira.</small></div>'
            : '<div class="elo-album-empty"><i class="ph-bold ph-spinner-gap animate-spin text-2xl"></i><small>Carregando seus momentos…</small></div>';
    }
    const groups = [];
    moments.forEach(m => { const k = monthLabel(m.timestamp); const g = groups[groups.length-1]; if (g && g.k === k) g.items.push(m); else groups.push({ k, items: [m] }); });
    const otd = momentsOnThisDay();
    const otdHTML = otd.length ? `<section class="elo-album-otd"><p>🗓️ Neste dia</p><div class="elo-album-otd-row">${otd.map(({m,label})=>`<button data-click="openMomentViewer('${m.id}')" class="elo-album-otd-card">${momentImgHTML(m)}<span>${label}</span></button>`).join('')}</div></section>` : '';
    return otdHTML + groups.map(g => `
        <section class="elo-album-month"><h4>${escapeHTML(g.k)}</h4><div class="elo-album-grid">${g.items.map(m => {
            const reacts = Object.values(m.reactions||{}).filter(Boolean);
            return `<button data-click="openMomentViewer('${m.id}')" class="elo-album-tile" aria-label="${escapeHTML(m.caption||'Momento')}">${momentImgHTML(m)}${reacts.length?`<span class="elo-album-react">${[...new Set(reacts)].slice(0,2).join('')}</span>`:''}</button>`;
        }).join('')}</div></section>`).join('');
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
    const count = document.getElementById('moments-count');
    if (count) count.textContent = momentsCountText();
    renderMomentViewer(false);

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

            const recent = momentsFromDocs(snap.docs);
            const deleted = deletedFrom(snap, MOMENTS_PAGE_SIZE);
            S.momentsLoadedCoupleId = listenerCoupleId;
            S.momentsCache = S.momentsHistoryLoaded
                ? mergeMoments(S.momentsCache,recent).filter(m => !deleted.has(m.id))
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

        const older = momentsFromDocs(snap.docs);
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

const momentsCountText = () => {
    const n = S.momentsCache.length;
    if (!n) return 'O álbum de vocês';
    return `${n}${S.momentsHasMore ? '+' : ''} momento${n === 1 ? '' : 's'} juntos`;
};
window.openMomentsModal = () => {
    openGenericModal(`
                <div class="elo-album">
                    <div class="flex items-start justify-between gap-3">
                        <div>
                            <p class="elo-album-kicker">📸 Só de vocês dois</p>
                            <h3 class="elo-album-title">Nossos Momentos</h3>
                            <p id="moments-count" class="elo-album-sub">${momentsCountText()}</p>
                        </div>
                        <button data-click="closeGenericModal()" class="elo-album-close" aria-label="Fechar"><i class="ph-bold ph-x"></i></button>
                    </div>
                    <div id="moments-grid">${momentCardsHTML()}</div>
                    <button id="moments-load-more" data-click="loadOlderMoments()" class="${S.momentsHasMore&&S.momentsCache.length?'':'hidden'} elo-album-more">
                        <i class="ph-bold ph-images mr-1"></i>Carregar momentos antigos
                    </button>
                    <label class="elo-album-fab" aria-label="Adicionar fotos">
                        <i class="ph-bold ph-plus"></i>
                        <input type="file" accept="image/*" multiple class="hidden" data-change="addMoment(event)">
                    </label>
                </div>
            `);

    const modal = document.getElementById('generic-modal');
    if (modal) modal.dataset.eloModal = 'moments';
    hydrateMomentImages(document.getElementById('moments-grid'));
    runEloIdle(migrateLegacyMoments);
};

// Foto em tela cheia: legenda, data, quem postou, reações e deslizar para a próxima.
let viewerIndex = -1;
const renderMomentViewer = (resetImage = true) => {
    const overlay = document.getElementById('elo-moment-viewer'); if (!overlay) return;
    const list = sortedMoments(); const m = list[viewerIndex];
    if (!m) { window.closeMomentViewer(); return; }
    const mine = m.reactions?.[currentUser?.uid];
    const counts = Object.values(m.reactions||{}).filter(Boolean).reduce((a,e)=>(a[e]=(a[e]||0)+1,a),{});
    overlay.querySelector('[data-mv-label]').textContent = `${getProfileName(m.senderId)} · ${new Date(m.timestamp).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'})}`;
    overlay.querySelector('[data-mv-count]').textContent = `${viewerIndex+1} de ${list.length}${S.momentsHasMore?'+':''}`;
    overlay.querySelector('[data-mv-caption]').textContent = m.caption || '';
    overlay.querySelector('[data-mv-reacts]').innerHTML = MOMENT_REACTIONS.map(r => `<button data-click="reactMoment('${m.id}','${r}')" class="${mine===r?'is-mine':''}">${r}${counts[r]?`<small>${counts[r]}</small>`:''}</button>`).join('');
    overlay.querySelector('[data-mv-prev]')?.toggleAttribute('disabled', viewerIndex <= 0);
    overlay.querySelector('[data-mv-next]')?.toggleAttribute('disabled', viewerIndex >= list.length-1);
    if (!resetImage) return;
    const holder = overlay.querySelector('[data-mv-img]');
    holder.innerHTML = momentImgHTML(m);
    hydrateMomentImages(holder);
    // Chegando perto do fim, busca as mais antigas.
    if (viewerIndex >= list.length - 3 && S.momentsHasMore) window.loadOlderMoments();
};
window.openMomentViewer = id => {
    viewerIndex = sortedMoments().findIndex(m => m.id === id);
    if (viewerIndex < 0) return;
    document.getElementById('elo-moment-viewer')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'elo-moment-viewer';
    overlay.className = 'elo-media-viewer elo-moment-viewer';
    overlay.innerHTML = `<div class="elo-media-viewer-top"><button data-click="closeMomentViewer()" aria-label="Fechar"><i class="ph-bold ph-arrow-left"></i></button><div class="min-w-0 flex-1"><b data-mv-label>Momento</b><small data-mv-count></small></div><button data-click="downloadMomentPhoto()" aria-label="Salvar foto"><i class="ph-bold ph-download-simple"></i></button></div><div class="elo-media-viewer-stage"><button data-mv-prev data-click="stepMomentViewer(-1)" class="elo-media-nav prev" aria-label="Anterior"><i class="ph-bold ph-caret-left"></i></button><div data-mv-img class="elo-moment-viewer-img"></div><button data-mv-next data-click="stepMomentViewer(1)" class="elo-media-nav next" aria-label="Próxima"><i class="ph-bold ph-caret-right"></i></button></div><div class="elo-moment-viewer-bottom"><p data-mv-caption></p><div data-mv-reacts class="elo-moment-viewer-reacts"></div></div>`;
    document.body.appendChild(overlay); document.body.classList.add('elo-media-open');
    let sx = 0, sy = 0; const stage = overlay.querySelector('.elo-media-viewer-stage');
    stage.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; }, { passive: true });
    stage.addEventListener('pointerup', e => { const dx = e.clientX-sx, dy = e.clientY-sy; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)*1.2) window.stepMomentViewer(dx < 0 ? 1 : -1); }, { passive: true });
    renderMomentViewer();
};
window.closeMomentViewer = () => { document.getElementById('elo-moment-viewer')?.remove(); if (!document.getElementById('elo-chat-media-viewer')) document.body.classList.remove('elo-media-open'); viewerIndex = -1; };
window.stepMomentViewer = d => { const n = viewerIndex + Number(d||0); if (n < 0 || n >= sortedMoments().length) return; viewerIndex = n; renderMomentViewer(); };
window.downloadMomentPhoto = () => {
    const img = document.querySelector('#elo-moment-viewer [data-mv-img] img'); if (!img?.src) return;
    const m = sortedMoments()[viewerIndex];
    const a = document.createElement('a'); a.href = img.src; a.download = `elo-momento-${new Date(m?.timestamp||Date.now()).toISOString().slice(0,10)}.jpg`; document.body.appendChild(a); a.click(); a.remove();
};
// Tocar na mesma reação de novo tira (como no Chat).
window.reactMoment=async(id,reaction)=>{const m=S.momentsCache.find(x=>x.id===id);const next=m?.reactions?.[currentUser.uid]===reaction?null:reaction;try{await updateDoc(doc(db,'relationships',coupleId,'moments',id),{[`reactions.${currentUser.uid}`]:next});try{navigator.vibrate?.(10)}catch(_){}}catch(e){showToast('Não foi possível reagir.','error')}};
// Etapa 5: até 10 fotos de uma vez, com uma legenda para todas.
let pendingMomentUploads = [];
window.addMoment = async e => {
    const files = [...(e.target.files||[])].filter(f => f.type?.startsWith('image/')); e.target.value = '';
    if (!files.length || !coupleData) return;
    if (files.length > 10) showToast('Até 10 fotos por vez: vamos usar as 10 primeiras.', 'info');
    const chosen = files.slice(0, 10);
    if (chosen.some(f => f.size > 12*1024*1024)) return showToast('Cada foto deve ter até 12 MB.', 'error');
    try {
        showToast(chosen.length > 1 ? `Preparando ${chosen.length} fotos...` : 'Preparando momento...', 'info');
        pendingMomentUploads = [];
        for (const file of chosen) { const dataUrl = await compressChatImage(file); pendingMomentUploads.push({ dataUrl, bytes: dataUrlBytes(dataUrl) }); }
        const many = pendingMomentUploads.length > 1;
        const preview = many
            ? `<div class="elo-album-preview">${pendingMomentUploads.map(u => `<img src="${u.dataUrl}" alt="Prévia">`).join('')}</div>`
            : `<img src="${pendingMomentUploads[0].dataUrl}" class="w-full max-h-64 object-cover rounded-2xl" alt="Prévia do momento">`;
        openGenericModal(`<div class="space-y-4"><div class="flex items-start justify-between gap-3"><div><p class="elo-album-kicker">📸 ${many ? `${pendingMomentUploads.length} fotos` : 'Novo momento'}</p><h3 class="elo-album-title">Como vocês vão lembrar disso?</h3></div><button data-click="openMomentsModal()" class="elo-album-close" aria-label="Voltar"><i class="ph-bold ph-x"></i></button></div>${preview}<div><label class="text-xs font-black text-slate-400">Legenda${many ? ' (vale para todas)' : ''}</label><input id="moment-caption-input" maxlength="160" placeholder="Momento de vocês ❤️" class="mt-2 w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-pink-500"></div><button id="moment-save-btn" data-click="confirmAddMoment()" class="w-full bg-pink-600 text-white font-black py-3 rounded-xl">Guardar ${many ? 'fotos' : 'momento'} ❤️</button></div>`);
    } catch (err) { console.error(err); showToast('Não foi possível preparar as fotos.', 'error'); }
};

window.confirmAddMoment = async () => {
    if (!pendingMomentUploads.length) return showToast('Selecione as fotos novamente.', 'error');
    const uploads = pendingMomentUploads; pendingMomentUploads = [];
    const caption = ((document.getElementById('moment-caption-input')?.value || '').trim() || 'Momento de vocês ❤️').slice(0, 160);
    const btn = document.getElementById('moment-save-btn'); if (btn) btn.disabled = true;
    let saved = 0;
    const base = Date.now();
    for (const [i, upload] of uploads.entries()) {
        if (btn) btn.textContent = uploads.length > 1 ? `Guardando ${i+1} de ${uploads.length}…` : 'Guardando…';
        try {
            let media = { url: upload.dataUrl };
            try { const r = await uploadChatMedia(dataUrlToBlob(upload.dataUrl), 'image', 'momento.jpg'); media = { url: '', mediaKey: r.key }; }
            catch (e) { console.warn('Momento no R2 (usando o modo antigo):', e?.message || e); }
            // Mesma ordem em que foram escolhidas (1 ms de diferença entre elas).
            await addDoc(collection(db,'relationships',coupleId,'moments'), { ...media, caption, timestamp: base + i, senderId: currentUser.uid, bytes: upload.bytes });
            saved++;
        } catch (err) { console.error(err); }
    }
    if (!saved) { if (btn) btn.disabled = false; return showToast('Não foi possível salvar.', 'error'); }
    showToast(saved === uploads.length ? (saved > 1 ? `${saved} momentos salvos! ❤️` : 'Momento salvo! ❤️') : `${saved} de ${uploads.length} fotos salvas.`, saved === uploads.length ? 'success' : 'error');
    if (!coupleData?.achievements?.first_moment) runEloIdle(() => unlockAchievement('first_moment'));
    window.openMomentsModal();
};
