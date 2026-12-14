import { androidRelease, androidUpdate } from '../../shared/app-version.js';
import { escapeHTML } from '../ui/html.js';
import './update-gate.css';

const REMOTE = 'https://raw.githubusercontent.com/Teasyzi/Elo-app/main/android-version.json';
const CACHE = 'elo_android_min_v1';
const android = window.Capacitor?.isNativePlatform?.() && window.Capacitor.getPlatform?.() === 'android';
const installed = window.__ELO_BUILD_INFO__?.android?.versionCode;
const updater = android ? window.Capacitor.Plugins?.EloAppUpdater : null;
const subscribers = new Set();

let release, mode = 'none', check, dialog, panel, polling, autoKey, currentState, refresh, refreshAgain;
let resolveEntry;
export const androidEntryReady = android && installed ? new Promise(resolve => { resolveEntry = resolve; }) : Promise.resolve();

function unlockEntry() {
    if (mode === 'required') return;
    resolveEntry?.();
    resolveEntry = null;
}

export function onOptionalAndroidUpdate(listener) {
    subscribers.add(listener);
    if (mode === 'optional') listener(release);
}

export const isAndroidUpdateBlocking = () => mode === 'required';

async function fetchManifest() {
    let timeout;
    try {
        const abort = typeof AbortController === 'function' ? new AbortController() : null;
        const url = new URL(REMOTE);
        url.searchParams.set('t', Date.now());
        const request = fetch(url, { cache: 'no-store', ...(abort ? { signal: abort.signal } : {}) })
            .then(response => response.ok ? response.json() : null);
        const deadline = new Promise(resolve => {
            timeout = setTimeout(() => {
                try { abort?.abort(); } catch (_) {}
                resolve(null);
            }, 3500);
        });
        return await Promise.race([request, deadline]);
    } catch (_) {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

function loadRequirement() {
    try { return JSON.parse(localStorage.getItem(CACHE)); } catch (_) { return null; }
}

function saveRequirement(required) {
    try {
        if (required) localStorage.setItem(CACHE, JSON.stringify(required));
        else localStorage.removeItem(CACHE);
    } catch (_) {}
}

const identity = value => value ? [value.versionCode, value.downloadUrl, value.sha256].join('|') : '';
const STATES = {
    ready: ['Seus dados ficam salvos na sua conta.', 'Atualizar agora', 'download'],
    downloading: ['Acompanhe o download aqui.', '', ''],
    permission: ['O Android precisa de permissão para instalar o Elo.', 'Abrir a permissão', 'install'],
    downloaded: ['Tudo pronto para instalar.', 'Instalar', 'install'],
    failed: ['Não foi possível concluir a atualização.', 'Tentar de novo', 'download'],
    browser: ['Abra o arquivo depois de baixar pelo navegador.', '', '']
};

function render() {
    if (!panel) return;
    const { status = 'ready', progress = 0, message } = currentState ?? {};
    const [description, label, action] = STATES[status] ?? STATES.ready;
    const statusNode = panel.querySelector('[role="status"]');
    statusNode.textContent = status === 'downloading' ? 'Baixando, ' + progress + '%' : message || description;
    const bar = panel.querySelector('progress');
    bar.hidden = status !== 'downloading';
    bar.value = progress;
    const button = panel.querySelector('button[data-update-action]');
    button.hidden = !label;
    button.dataset.updateAction = action;
    button.textContent = label;
}

function closePanel() {
    clearInterval(polling);
    dialog?.remove();
    panel = null;
    dialog = null;
}

async function openInstaller() {
    try {
        await updater.openInstaller({ versionCode: release.versionCode, sha256: release.sha256 });
    } catch (error) {
        autoKey = null;
        currentState = { status: 'failed', message: error?.message };
        render();
    }
}

function syncInstaller(auto = false) {
    if (!updater || !panel || document.hidden) return Promise.resolve();
    if (refresh) {
        refreshAgain ||= auto;
        return refresh;
    }
    const target = release;
    refresh = (async () => {
        const state = await updater.getState();
        if (!panel || target !== release) return;
        const matching = state.versionCode === target.versionCode && state.sha256?.toLowerCase() === target.sha256.toLowerCase();
        currentState = matching ? state : { status: 'ready' };
        if (!/^[a-f0-9]{64}$/i.test(target.sha256)) currentState = { status: 'browser' };
        render();
        if (auto && currentState.status === 'downloaded' && autoKey !== identity(target)) {
            autoKey = identity(target);
            await openInstaller();
        }
    })().catch(error => {
        if (target === release && panel) {
            currentState = { status: 'failed', message: error?.message };
            render();
        }
    }).finally(() => {
        refresh = null;
        if (refreshAgain) {
            refreshAgain = false;
            void syncInstaller(true);
        }
    });
    return refresh;
}

async function performAction(button) {
    button.disabled = true;
    try {
        if (button.dataset.updateAction === 'install') {
            if (currentState?.status === 'downloaded') autoKey = identity(release);
            await openInstaller();
            return;
        }
        autoKey = null;
        currentState = { status: 'downloading' };
        render();
        await updater.downloadAndInstall({ url: release.downloadUrl, version: release.versionName,
            versionCode: release.versionCode, sha256: release.sha256 });
        await syncInstaller(true);
    } catch (error) {
        currentState = { status: 'failed', message: error?.message };
        render();
    } finally {
        button.disabled = false;
    }
}

export function openAndroidUpdater(requested = release) {
    if (!requested || identity(requested) !== identity(release)) return;
    closePanel();
    currentState = { status: updater && /^[a-f0-9]{64}$/i.test(release.sha256) ? 'ready' : 'browser' };
    dialog = document.createElement('dialog');
    dialog.id = 'elo-android-update';
    dialog.className = mode === 'required' ? 'elo-update-required' : '';
    dialog.setAttribute('aria-labelledby', 'elo-update-title');
    dialog.innerHTML = '<section class="elo-update-panel">' +
        '<h1 id="elo-update-title">' + (mode === 'required' ? 'Atualize o Elo para continuar' : 'Atualização do Elo') + '</h1>' +
        (release.versionName ? '<p class="elo-update-version">' + escapeHTML(release.versionName) + '</p>' : '') +
        '<p role="status"></p><progress aria-label="Progresso do download" max="100" hidden></progress>' +
        '<button type="button" data-update-action></button>' +
        '<a href="' + escapeHTML(release.downloadUrl) + '" target="_blank" rel="noopener noreferrer">Baixar pelo navegador</a>' +
        (mode === 'required' ? '' : '<button type="button" data-update-close>Fechar</button>') + '</section>';
    panel = dialog.firstElementChild;
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        if (mode !== 'required') closePanel();
    });
    panel.querySelector('[data-update-close]')?.addEventListener('click', closePanel);
    panel.querySelector('a').addEventListener('click', event => {
        if (!updater?.openBrowser) return;
        event.preventDefault();
        const href = event.currentTarget.href;
        updater.openBrowser({ url: href }).catch(() => window.open(href, '_blank', 'noopener'));
    });
    const button = panel.querySelector('button[data-update-action]');
    button.addEventListener('click', () => void performAction(button));
    document.body.appendChild(dialog);
    render();
    dialog.showModal();
    clearInterval(polling);
    polling = setInterval(() => { if (currentState?.status === 'downloading') void syncInstaller(true); }, 750);
    void syncInstaller(true);
}

export function checkAndroidUpdate() {
    if (!android || !installed) return Promise.resolve();
    if (check) return check;
    check = (async () => {
        const previousMode = mode;
        const previous = release;
        const manifest = await fetchManifest();
        if (previousMode === 'optional' && manifest?.available !== false && !androidRelease(manifest)) {
            unlockEntry();
            return;
        }
        const result = androidUpdate({ installed, manifest, cached: loadRequirement() });
        saveRequirement(result.required);
        mode = result.mode;
        const changed = identity(previous) !== identity(result.release);
        if (changed || !previous) release = result.release;
        if (!changed && result.release) release.versionName = result.release.versionName;
        if (mode === 'required') {
            if (!dialog || changed || previousMode !== mode) {
                // A fazenda grava a cópia local de forma síncrona e inicia o envio à conta.
                window.dispatchEvent(new Event('elo:android-update-required'));
                openAndroidUpdater();
            }
            return;
        }
        if (dialog && (changed || previousMode === 'required')) closePanel();
        unlockEntry();
        if (mode === 'optional' && (previousMode !== mode || changed)) {
            subscribers.forEach(listener => listener(release));
        }
    })().catch(error => {
        console.warn('[Elo] Verificação do APK não concluiu:', error);
        unlockEntry();
    }).finally(() => { check = null; });
    return check;
}

function startGate() {
    const cached = androidUpdate({ installed, cached: loadRequirement() });
    if (cached.required) {
        mode = cached.mode;
        release = cached.release;
        openAndroidUpdater();
    }
    const resume = () => {
        if (document.hidden) return;
        void syncInstaller(true);
        void checkAndroidUpdate();
    };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    window.addEventListener('pageshow', resume);
    // A ponte nativa do Capacitor devolve { remove } aqui, não uma Promise: `.catch` derrubava o app inteiro.
    updater?.addListener?.('downloadComplete', () => void syncInstaller(true));
    updater?.addListener?.('resume', resume);
    void checkAndroidUpdate();
}

if (android && installed) {
    // Este módulo carrega antes do login: um erro aqui não pode impedir o Elo de abrir.
    try { startGate(); } catch (error) {
        console.error('[Elo] Verificação do APK não iniciou:', error);
        unlockEntry();
    }
}
