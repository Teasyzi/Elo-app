// Fluidez da interface (V36.11.7 / V36.11.14): estado "ocupado" durante transições, ajustes de
// imagens, atalhos do perfil e diagnóstico em window.ELO_FLUIDITY. Antes vivia em v36-11.js e
// app-fluidity-core-v36-11-14.js, envolvendo funções de window.* por monkey-patch.

import { ELO_WEB_VERSION } from '../core/version.js';

export const isLowEndDevice = (() => {
    const cores = Number(navigator.hardwareConcurrency || 4), memory = Number(navigator.deviceMemory || 4);
    return cores <= 4 || memory <= 4;
})();
export const fluidityStats = { chatPatches: 0, chatFallbacks: 0 };

window.ELO_FLUIDITY = { version: ELO_WEB_VERSION, lowEnd: isLowEndDevice, stats: fluidityStats };
window.ELO_V36_11 = { version: ELO_WEB_VERSION, isAdmin: false };
if (isLowEndDevice) document.documentElement.classList.add('elo-lite-device');

let busyTimer = 0;
// Pausa animações decorativas (partículas do tema) enquanto a navegação/modal troca de estado.
export function markInteractionBusy(ms = 180) {
    if (!document.body) return;
    document.body.classList.add('elo-ui-busy');
    clearTimeout(busyTimer);
    busyTimer = setTimeout(() => document.body?.classList.remove('elo-ui-busy'), ms);
}

function tuneImages(root = document) {
    const imgs = root instanceof HTMLImageElement ? [root] : root.querySelectorAll?.('img') || [];
    let eager = 0;
    for (const img of imgs) {
        if (img.dataset.eloFluidImage === '1') continue;
        img.dataset.eloFluidImage = '1';
        img.decoding = 'async';
        const critical = !!img.closest('#main-header,.elo-chat-header,#profile-modal .sticky') || eager < 2;
        if (!critical && !img.hasAttribute('loading')) img.loading = 'lazy';
        if (critical) eager++;
    }
}
// A Loja já mostra o saldo no topo: esconde o "Seu saldo" duplicado do cabeçalho da aba.
function tuneStoreHeader() {
    if (window.activeTab !== 'store') return;
    const main = document.getElementById('main-content');
    if (!main) return;
    for (const p of main.querySelectorAll('p')) {
        if ((p.textContent || '').trim().toLowerCase() !== 'seu saldo') continue;
        p.closest('.text-right')?.classList.add('elo-store-duplicate-balance');
    }
}
function tuneMainContent() {
    const main = document.getElementById('main-content');
    if (!main) return;
    main.dataset.eloFluidTab = window.activeTab || 'home';
    tuneImages(main);
    tuneStoreHeader();
}

// Perfil: barra de atalhos (Perfil · Avatar · Temas) e foto empilhada com o botão do Google.
export function ensureProfileLayout() {
    const modal = document.getElementById('profile-modal'), scroll = modal?.querySelector('.overflow-y-auto');
    if (!modal || !scroll) return;
    let quick = modal.querySelector('.elo-profile-quickbar');
    if (!quick) {
        quick = document.createElement('div');
        quick.className = 'elo-profile-quickbar';
        quick.innerHTML = '<button type="button" data-click="eloProfileGo(\'profile\')"><i class="ph-bold ph-user"></i> Perfil</button><button type="button" data-click="eloProfileGo(\'avatar\')"><i class="ph-bold ph-smiley"></i> Avatar</button><button type="button" data-click="eloProfileGo(\'themes\')"><i class="ph-bold ph-palette"></i> Temas</button>';
        scroll.prepend(quick);
    } else if (scroll.firstElementChild !== quick) scroll.prepend(quick);
    const photo = document.getElementById('profile-photo-img')?.parentElement, googleBtn = modal.querySelector('button[data-click="useGoogleProfilePhoto()"]');
    if (photo && googleBtn && !photo.parentElement?.classList.contains('elo-profile-photo-stack')) {
        const stack = document.createElement('div');
        stack.className = 'elo-profile-photo-stack';
        photo.parentElement?.insertBefore(stack, photo);
        stack.appendChild(photo);
        stack.appendChild(googleBtn);
    }
    const avatar = modal.querySelector('.character-glow');
    if (avatar) avatar.dataset.eloProfileSection = 'avatar';
    const themeBtn = document.getElementById('profile-theme-button');
    if (themeBtn) { themeBtn.style.display = ''; themeBtn.dataset.eloProfileSection = 'themes'; }
    tuneImages(modal);
}

// "Temas" abre o Studio por cima do perfil; os outros atalhos rolam até a seção.
window.eloProfileGo = target => {
    if (target === 'themes') { window.openThemeStudioV2?.(); return; }
    const modal = document.getElementById('profile-modal');
    const scroll = modal?.querySelector('.overflow-y-auto');
    const el = target === 'avatar' ? modal?.querySelector('.character-glow') : scroll?.querySelector('.elo-profile-quickbar')?.nextElementSibling;
    if (!scroll || !el) return;
    // Posição dentro da área que rola (offsetTop mede a partir do overlay e passava ~110px do ponto).
    const top = el.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop;
    scroll.scrollTo({ top: Math.max(0, top - 66), behavior: 'smooth' });
};

let domTuneQueued = false;
export function queueDomTune() {
    if (domTuneQueued) return;
    domTuneQueued = true;
    requestAnimationFrame(() => { domTuneQueued = false; tuneMainContent(); ensureProfileLayout(); });
}

const isTextInput = el => el?.matches?.('input,textarea,[contenteditable="true"]');
let uiStarted = false;
export function startFluidityUi() {
    if (uiStarted || !document.body) return;
    uiStarted = true;
    document.body.classList.remove('elo-scroll-busy');
    document.addEventListener('pointerdown', e => {
        const nav = e.target.closest?.('#main-nav .nav-btn');
        if (nav) {
            nav.classList.add('elo-nav-pressed');
            markInteractionBusy(190);
            setTimeout(() => nav.classList.remove('elo-nav-pressed'), 130);
            return;
        }
        if (e.target.closest?.('[data-click*="openProfileModal"]')) markInteractionBusy(220);
    }, { passive: true });
    document.addEventListener('focusin', e => { if (isTextInput(e.target)) document.body.classList.add('elo-input-active'); });
    document.addEventListener('focusout', e => {
        if (isTextInput(e.target)) setTimeout(() => { if (!isTextInput(document.activeElement)) document.body.classList.remove('elo-input-active'); }, 60);
    });
    const main = document.getElementById('main-content');
    if (main) new MutationObserver(queueDomTune).observe(main, { childList: true, subtree: true });
    const profile = document.getElementById('profile-modal');
    if (profile) new MutationObserver(queueDomTune).observe(profile, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    queueDomTune();
}
