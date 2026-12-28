// Cápsula do Tempo: envelopes lacrados com contagem regressiva, criação em etapas,
// abertura animada e card "Uma cápsula abriu" na Home.
// O texto das cápsulas novas fica em capsules/{id}/sealed/content, que as Rules só liberam
// a partir de openAt (ou para quem escreveu). Cápsulas antigas guardavam "message" no envelope.

import { db } from '../core/firebase.js';
import { collection, doc, getDoc, getDocs, orderBy, query, writeBatch } from 'firebase/firestore';
import { S } from '../core/state.js';
import { docsWithId } from '../core/live-list.js';
import { getProfileName } from '../core/people.js';
import { escapeHTML } from '../ui/html.js';
import { updateUI } from '../ui/render.js';

const DAY = 86400000;
let capsCache = [];
let capsLoadedFor = '';
let capsLoading = null;
let draft = null;
let capsTestMode = false; // eloTestCapsules: lista só na tela, sem ler o Firestore

const seenKey = () => `elo_caps_opened_${window.coupleId}_${window.currentUser?.uid}`;
const seenIds = () => { try { return JSON.parse(localStorage.getItem(seenKey()) || '[]'); } catch { return []; } };
const markSeen = id => { const s = seenIds(); if (!s.includes(id)) { s.push(id); localStorage.setItem(seenKey(), JSON.stringify(s.slice(-200))); } };

const fmtDate = ts => new Date(Number(ts || 0)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const startOfDay = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

export const capsuleCountdown = openAt => {
    const days = Math.round((startOfDay(openAt) - startOfDay(Date.now())) / DAY);
    if (days <= 0) return 'abre hoje';
    if (days === 1) return 'abre amanhã';
    if (days < 60) return `abre em ${days} dias`;
    if (days < 365) return `abre em ${Math.round(days / 30)} meses`;
    const y = Math.floor(days / 365);
    return y === 1 ? 'abre em 1 ano' : `abre em ${y} anos`;
};

const loadCapsules = async (force = false) => {
    if (!window.coupleId) return [];
    if ((capsTestMode || !force) && capsLoadedFor === window.coupleId) return capsCache;
    if (capsLoading) return capsLoading;
    capsLoading = (async () => {
        try {
            const snap = await getDocs(query(collection(db, 'relationships', window.coupleId, 'capsules'), orderBy('openAt', 'asc')));
            capsCache = docsWithId(snap.docs);
            capsLoadedFor = window.coupleId;
        } finally { capsLoading = null; }
        return capsCache;
    })();
    return capsLoading;
};

// Card da Home: cápsula aberta nos últimos 14 dias que esta pessoa ainda não leu.
export const capsuleHomeCardHTML = () => {
    if (capsLoadedFor !== window.coupleId) {
        if (window.coupleId && !capsLoading) loadCapsules().then(() => { if (window.activeTab === 'home' && capsuleToAnnounce()) updateUI(); }).catch(() => {});
        return '';
    }
    const c = capsuleToAnnounce();
    if (!c) return '';
    const today = startOfDay(c.openAt) === startOfDay(Date.now());
    return `<button data-click="openCapsule('${c.id}')" class="elo-home-capsule"><span class="elo-home-capsule-seal">💌</span><span class="min-w-0 flex-1"><small>${today ? 'Uma cápsula abriu hoje' : 'Uma cápsula abriu'}</small><b>${escapeHTML(c.title || 'Para nós')}</b></span><i class="ph-bold ph-caret-right"></i></button>`;
};
const capsuleToAnnounce = () => {
    const now = Date.now(); const seen = seenIds();
    return capsCache.filter(c => Number(c.openAt) <= now && now - Number(c.openAt) < 14 * DAY && !seen.includes(c.id))
        .sort((a, b) => Number(b.openAt) - Number(a.openAt))[0] || null;
};

const envelopeHTML = (c, now) => {
    const locked = now < Number(c.openAt || 0);
    const fresh = !locked && now - Number(c.openAt) < 14 * DAY && !seenIds().includes(c.id);
    const who = c.createdBy === window.currentUser?.uid ? 'Você' : getProfileName(c.createdBy);
    return `<button data-click="openCapsule('${c.id}')" class="elo-envelope ${locked ? 'is-locked' : 'is-open'} ${fresh ? 'is-fresh' : ''}" id="elo-env-${c.id}">
        <span class="elo-envelope-flap"></span>
        <span class="elo-envelope-seal">${locked ? '🔒' : '💌'}</span>
        <span class="elo-envelope-body">
            <b>${escapeHTML(c.title || 'Para nós')}</b>
            <small>${locked ? capsuleCountdown(c.openAt) : (fresh ? 'Abriu! Toque para ler' : 'Aberta em ' + fmtDate(c.openAt))}</small>
            <em>de ${escapeHTML(who || 'alguém')}</em>
        </span>
    </button>`;
};

window.openCapsulesModal = async () => {
    const shell = body => openGenericModal(`<div class="elo-caps">
        <div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-pink-400">💌 Surpresas</p><h3 class="text-xl font-black text-white">Cápsula do Tempo</h3><p class="text-xs text-slate-400 mt-1">Cartas que só abrem no dia escolhido.</p></div><button data-click="closeGenericModal()" class="elo-caps-x" aria-label="Fechar">✕</button></div>
        ${body}
        <button data-click="openCreateCapsule()" class="elo-caps-new"><i class="ph-bold ph-plus"></i> Nova cápsula</button>
    </div>`);
    if (capsLoadedFor !== window.coupleId) shell('<div class="elo-caps-empty"><i class="ph-bold ph-spinner-gap animate-spin text-2xl"></i></div>');
    try { await loadCapsules(true); } catch (e) { console.error(e); return showToast('Não foi possível carregar as cápsulas.', 'error'); }
    const now = Date.now();
    const byDate = [...capsCache].sort((a, b) => Number(a.openAt || 0) - Number(b.openAt || 0));
    const locked = byDate.filter(c => now < Number(c.openAt || 0));
    const open = byDate.filter(c => now >= Number(c.openAt || 0)).reverse();
    const section = (t, list) => list.length ? `<section><p class="elo-caps-label">${t}</p><div class="elo-caps-list">${list.map(c => envelopeHTML(c, now)).join('')}</div></section>` : '';
    shell(capsCache.length
        ? section(`🔒 Fechadas · ${locked.length}`, locked) + section(`💌 Abertas · ${open.length}`, open)
        : '<div class="elo-caps-empty"><span>💌</span><p>Escrevam uma carta para o futuro.</p><small>Ela fica lacrada até o dia que vocês escolherem.</small></div>');
};

// ----- Criação em etapas -----
const nextAnniversary = () => {
    const raw = window.coupleData?.relationshipStartDate;
    if (!raw) return null;
    const start = new Date(`${raw}T00:00:00`); if (Number.isNaN(start.getTime())) return null;
    const now = new Date(); const d = new Date(start); d.setFullYear(now.getFullYear());
    if (d.getTime() <= now.getTime()) d.setFullYear(now.getFullYear() + 1);
    return d;
};
const plus = (months) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() + months); return d; };
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const renderCreateStep = () => {
    const d = draft;
    const steps = `<div class="elo-caps-steps">${[1, 2, 3].map(n => `<i class="${n <= d.step ? 'on' : ''}"></i>`).join('')}</div>`;
    const head = t => `<div class="flex items-center justify-between gap-3"><button data-click="${d.step === 1 ? 'openCapsulesModal()' : 'capsuleStep(-1)'}" class="elo-caps-x" aria-label="Voltar">←</button><h3 class="text-lg font-black text-white flex-1">${t}</h3><button data-click="closeGenericModal()" class="elo-caps-x" aria-label="Fechar">✕</button></div>${steps}`;
    if (d.step === 1) {
        openGenericModal(`<div class="elo-caps">${head('Escreva a carta')}
            <input id="caps-title" maxlength="50" placeholder="Título (ex.: Para o nosso aniversário)" class="elo-caps-input" value="${escapeHTML(d.title)}" data-input="capsuleDraftInput()">
            <textarea id="caps-message" maxlength="5000" placeholder="Escreva algo para vocês lerem no futuro…" class="elo-caps-input elo-caps-letter" data-input="capsuleDraftInput()">${escapeHTML(d.message)}</textarea>
            <button data-click="capsuleStep(1)" class="elo-caps-new">Continuar</button></div>`);
        setTimeout(() => document.getElementById('caps-message')?.focus(), 60);
        return;
    }
    if (d.step === 2) {
        const ann = nextAnniversary();
        const opts = [['1 mês', plus(1)], ['6 meses', plus(6)], ['1 ano', plus(12)]];
        if (ann) opts.push(['Próximo aniversário de namoro', ann]);
        openGenericModal(`<div class="elo-caps">${head('Quando ela abre?')}
            <div class="elo-caps-chips">${opts.map(([t, dt]) => `<button data-click="capsulePickDate('${dateKey(dt)}')" class="${d.date === dateKey(dt) ? 'on' : ''}"><b>${t}</b><small>${fmtDate(dt.getTime())}</small></button>`).join('')}</div>
            <label class="elo-caps-custom"><span>Outra data</span><input id="caps-date" type="date" min="${dateKey(new Date(Date.now() + DAY))}" value="${d.date}" data-change="capsulePickDate(this.value)"></label>
            <button data-click="capsuleStep(1)" class="elo-caps-new" ${d.date ? '' : 'disabled'}>Continuar</button></div>`);
        return;
    }
    const openAt = new Date(`${d.date}T00:00:00`).getTime();
    openGenericModal(`<div class="elo-caps">${head('Selar a cápsula')}
        <div class="elo-envelope is-locked is-preview" id="elo-caps-seal-preview"><span class="elo-envelope-flap"></span><span class="elo-envelope-seal">🔒</span><span class="elo-envelope-body"><b>${escapeHTML(d.title || 'Para nós')}</b><small>${capsuleCountdown(openAt)} · ${fmtDate(openAt)}</small><em>de Você</em></span></div>
        <p class="text-xs text-slate-400 text-center">Depois de selada, ninguém lê a carta antes da data. Nem dá para mudar o dia.</p>
        <button data-click="createCapsule()" id="caps-seal-btn" class="elo-caps-new">🔒 Selar cápsula</button></div>`);
};

window.openCreateCapsule = () => { draft = { step: 1, title: '', message: '', date: '' }; renderCreateStep(); };
window.capsuleDraftInput = () => {
    if (!draft) return;
    draft.title = document.getElementById('caps-title')?.value || '';
    draft.message = document.getElementById('caps-message')?.value || '';
};
window.capsulePickDate = value => {
    if (!draft || !value) return;
    if (new Date(`${value}T00:00:00`).getTime() <= Date.now()) return showToast('Escolha uma data futura.', 'error');
    draft.date = value; renderCreateStep();
};
window.capsuleStep = delta => {
    if (!draft) return;
    if (draft.step === 1) window.capsuleDraftInput();
    if (delta > 0 && draft.step === 1 && !draft.message.trim()) return showToast('Escreva a carta primeiro.', 'error');
    if (delta > 0 && draft.step === 2 && !draft.date) return showToast('Escolha quando ela abre.', 'error');
    draft.step = Math.min(3, Math.max(1, draft.step + delta));
    renderCreateStep();
};

window.createCapsule = async () => {
    if (!draft?.message.trim() || !draft.date) return;
    const openAt = new Date(`${draft.date}T00:00:00`).getTime();
    if (openAt <= Date.now()) return showToast('Escolha uma data futura.', 'error');
    const btn = document.getElementById('caps-seal-btn'); if (btn) btn.disabled = true;
    try {
        const ref = doc(collection(db, 'relationships', window.coupleId, 'capsules'));
        const batch = writeBatch(db);
        batch.set(ref, { title: draft.title.trim().slice(0, 50) || 'Para nós', openAt, createdAt: Date.now(), createdBy: window.currentUser.uid, sealed: true });
        batch.set(doc(ref, 'sealed', 'content'), { message: draft.message.trim().slice(0, 5000) });
        await batch.commit();
        document.getElementById('elo-caps-seal-preview')?.classList.add('is-sealing');
        draft = null;
        setTimeout(() => { showToast('Cápsula selada! 🔒', 'success'); window.openCapsulesModal(); }, 900);
    } catch (e) {
        console.error(e); if (btn) btn.disabled = false;
        showToast('Não foi possível selar a cápsula.', 'error');
    }
};

// ----- Abrir -----
window.openCapsule = async id => {
    let c = capsCache.find(x => x.id === id);
    try {
        if (!c) { const snap = await getDoc(doc(db, 'relationships', window.coupleId, 'capsules', id)); if (!snap.exists()) return; c = { ...snap.data(), id }; }
        if (Date.now() < Number(c.openAt || 0)) {
            const el = document.getElementById(`elo-env-${id}`);
            if (el) { el.classList.remove('is-shake'); void el.offsetWidth; el.classList.add('is-shake'); }
            return showToast(`Ainda lacrada: ${capsuleCountdown(c.openAt)} (${fmtDate(c.openAt)}).`, 'info');
        }
        let message = typeof c.message === 'string' ? c.message : '';
        if (c.sealed && capsTestMode) message = c.testMessage || '';
        else if (c.sealed) { const s = await getDoc(doc(db, 'relationships', window.coupleId, 'capsules', id, 'sealed', 'content')); message = s.exists() ? String(s.data().message || '') : ''; }
        const first = !seenIds().includes(id);
        const who = c.createdBy === window.currentUser?.uid ? 'você' : getProfileName(c.createdBy);
        openGenericModal(`<div class="elo-caps-open ${first ? 'is-first' : ''}">
            <div class="elo-caps-open-env"><span class="elo-envelope-flap"></span><span class="elo-envelope-seal">💌</span></div>
            <article class="elo-caps-paper">
                <p class="elo-caps-paper-meta">Escrita por ${escapeHTML(who || 'alguém')} em ${fmtDate(c.createdAt)}</p>
                <h3>${escapeHTML(c.title || 'Para nós')}</h3>
                <div class="elo-caps-paper-text">${escapeHTML(message)}</div>
                <p class="elo-caps-paper-meta">Aberta em ${fmtDate(c.openAt)}</p>
            </article>
            <button data-click="openCapsulesModal()" class="elo-caps-new">Ver todas as cápsulas</button>
        </div>`);
        markSeen(id);
        if (window.activeTab === 'home') updateUI();
    } catch (e) { console.error(e); showToast('Não foi possível abrir.', 'error'); }
};

window.eloTestCapsules = list => { capsTestMode = !!list; capsCache = list || []; capsLoadedFor = window.coupleId; updateUI(); };
