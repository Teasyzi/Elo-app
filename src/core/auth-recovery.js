// Login Google no APK e recuperação do vínculo depois da autenticação (V36.12 RC6).
// Antes eram os hotfixes app-fluidity-hotfix-v36-12-login-stability.js (que trocava
// window.signInWithGoogle no Android) e -session-restore.js.
import { GoogleAuthProvider, signInWithCredential, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, limit, getDocs, FieldPath } from 'firebase/firestore';
import { auth, db, firebaseConfig } from './firebase.js';

const isNative = !!window.Capacitor?.isNativePlatform?.();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const withTimeout = (promise, ms, label) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} excedeu ${ms}ms`)), ms))
]);
const appVisible = () => {
    const main = document.getElementById('main-content');
    return !!main && !main.classList.contains('hidden');
};
const hideLoading = () => document.getElementById('loading-screen')?.classList.add('hidden');

// Mensagens de etapa do login, embaixo do botão do Google. Só existem no APK
// (na web, window.eloSetAuthStage fica indefinido e as chamadas viram no-op).
const ensureStageNode = () => {
    let node = document.getElementById('elo-auth-stage');
    if (node) return node;
    const button = document.getElementById('google-login-btn');
    if (!button?.parentElement) return null;
    node = document.createElement('div');
    node.id = 'elo-auth-stage';
    node.style.cssText = 'margin-top:10px;padding:10px 12px;border-radius:14px;background:rgba(15,23,42,.72);border:1px solid rgba(148,163,184,.18);font-size:11px;line-height:1.4;color:#cbd5e1;text-align:center;';
    button.parentElement.appendChild(node);
    return node;
};
if (isNative) {
    window.eloSetAuthStage = (text, tone = 'info') => {
        const node = ensureStageNode();
        if (!node) return;
        node.textContent = text || '';
        node.style.display = text ? 'block' : 'none';
        node.style.borderColor = tone === 'error' ? 'rgba(248,113,113,.45)' : tone === 'ok' ? 'rgba(52,211,153,.38)' : 'rgba(148,163,184,.18)';
        node.style.color = tone === 'error' ? '#fecaca' : tone === 'ok' ? '#a7f3d0' : '#cbd5e1';
    };
}
const stage = (text, tone = 'info') => { try { window.eloSetAuthStage?.(text, tone); } catch (_) {} };

// ── Login Google nativo (APK) ────────────────────────────────────────────────
const friendlyError = error => {
    const text = `${String(error?.code || '')} ${String(error?.message || '')}`.toLowerCase();
    if (/cancel|canceled|cancelled|12501/.test(text)) return 'Login cancelado.';
    if (/credential firebase excedeu|firebase auth excedeu/.test(text)) return 'A conta Google foi escolhida, mas o Firebase não concluiu a autenticação.';
    if (/network|timeout|timed out|unavailable|excedeu/.test(text)) return 'A conexão demorou demais nesta etapa. Tente novamente.';
    if (/10|developer_error|configuration|oauth/.test(text)) return 'O login Google precisa ser revalidado nesta versão do Elo.';
    return 'Não foi possível entrar com Google. Tente novamente.';
};
const setButtonBusy = active => {
    const button = document.getElementById('google-login-btn');
    if (button) button.disabled = !!active;
};
let nativeLoginBusy = false;

export async function nativeGoogleLogin() {
    if (nativeLoginBusy) return;
    nativeLoginBusy = true;
    setButtonBusy(true);
    hideLoading();
    stage('Abrindo o seletor de contas do Google…');
    try {
        const nativeAuth = window.Capacitor?.Plugins?.FirebaseAuthentication;
        if (!nativeAuth?.signInWithGoogle) throw Object.assign(new Error('Plugin de autenticação Android indisponível.'), { code: 'elo/native-auth-plugin-missing' });
        const result = await withTimeout(nativeAuth.signInWithGoogle({ skipNativeAuth: true, useCredentialManager: false }), 15000, 'Google Sign-In');
        const idToken = result?.credential?.idToken || '';
        const accessToken = result?.credential?.accessToken || '';
        if (!idToken && !accessToken) throw new Error('O Google não devolveu uma credencial utilizável.');

        stage('Conta escolhida. Conectando ao Firebase…');
        const credential = GoogleAuthProvider.credential(idToken || null, accessToken || null);
        const authResult = await withTimeout(signInWithCredential(auth, credential), 10000, 'Firebase Auth');
        const user = authResult?.user || auth.currentUser;
        if (!user?.uid) throw new Error('Firebase autenticou sem usuário válido.');

        // O app.js é o dono do fluxo normal de restauração (onAuthStateChanged). Não disparamos
        // uma segunda leitura do Firestore agora: ela concorria e aumentava a espera visual.
        stage('Google autenticado. Abrindo seu Elo…', 'ok');
        setTimeout(() => {
            if (appVisible()) return;
            hideLoading();
            stage('Conta Google autenticada. Ainda estamos confirmando seu Elo…');
            recoverAuthenticatedSession(auth.currentUser, { immediate: true, force: true }).catch?.(() => {});
        }, 6500);
    } catch (error) {
        console.error('[Elo] Login Google Android:', error);
        hideLoading();
        const message = friendlyError(error);
        stage(message, 'error');
        try { window.showToast?.(message, /cancel/.test(message.toLowerCase()) ? 'info' : 'error'); } catch (_) {}
    } finally {
        nativeLoginBusy = false;
        setButtonBusy(false);
    }
}

// ── Recuperação do vínculo (rede lenta / WebView) ───────────────────────────
// Não cria Elo novo: tenta o perfil, um candidato local validado e o relacionamento legado.
let recovering = false;

async function firestoreRestGet(user, collectionName, docId) {
    const token = await withTimeout(user.getIdToken(), 5000, 'Token Firebase');
    const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
    const response = await withTimeout(fetch(url, { method: 'GET', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }), 5000, 'Firestore REST');
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Firestore REST ${response.status}`);
    return response.json();
}
const restString = (docData, field) => String(docData?.fields?.[field]?.stringValue || '').trim();
const restRelationshipHasUid = (docData, uid) => !!docData?.fields?.users?.mapValue?.fields?.[uid];

export async function recoverAuthenticatedSession(user, options = {}) {
    const uid = String(user?.uid || window.currentUser?.uid || '');
    if (!uid || user?.isAnonymous) return false;
    if (recovering && !options.force) return false;
    if (appVisible() && !options.force) return true;

    recovering = true;
    try {
        if (!options.immediate) await sleep(500);
        if (appVisible() && !options.force) return true;
        stage('Conta autenticada. Verificando seu vínculo…');

        let coupleId = '';
        let profileData = null;
        let sdkProfileFailed = false;

        // 1) Perfil oficial via SDK.
        try {
            const profile = await withTimeout(getDoc(doc(db, 'userProfiles', uid)), 2800, 'Leitura do perfil');
            if (profile.exists()) {
                profileData = profile.data() || {};
                coupleId = String(profileData.coupleId || '').trim();
            }
        } catch (error) {
            sdkProfileFailed = true;
            console.warn('[Elo] Perfil via SDK demorou/falhou:', error);
        }

        // 1b) Se o SDK travou, usa a API REST do Firestore com o mesmo usuário autenticado.
        if (!coupleId && sdkProfileFailed) {
            try {
                stage('Firebase lento no app. Tentando uma rota alternativa…');
                coupleId = restString(await firestoreRestGet(user, 'userProfiles', uid), 'coupleId');
            } catch (error) { console.warn('[Elo] Perfil via REST:', error); }
        }

        // 2) Candidato local, sempre validado antes de usar.
        const localCandidate = String(localStorage.getItem('elo_coupleId') || window.coupleId || '').trim();
        if (!coupleId && localCandidate) {
            let valid = false;
            try {
                const relSnap = await withTimeout(getDoc(doc(db, 'relationships', localCandidate)), 2800, 'Validação do Elo local');
                const relData = relSnap.exists() ? (relSnap.data() || {}) : null;
                valid = !!relData?.users && Object.prototype.hasOwnProperty.call(relData.users, uid);
            } catch (error) {
                console.warn('[Elo] Elo local via SDK:', error);
                try { valid = restRelationshipHasUid(await firestoreRestGet(user, 'relationships', localCandidate), uid); }
                catch (restError) { console.warn('[Elo] Elo local via REST:', restError); }
            }
            if (valid) coupleId = localCandidate;
            else if (!sdkProfileFailed) {
                localStorage.removeItem('elo_coupleId');
                if (String(window.coupleId || '') === localCandidate) window.coupleId = '';
            }
        }

        // 3) Fallback legado pela coleção de relacionamentos.
        if (!coupleId) {
            try {
                stage('Procurando seu Elo antigo…');
                const membershipQuery = query(collection(db, 'relationships'), where(new FieldPath('users', uid, 'name'), '!=', null), limit(2));
                const matches = await withTimeout(getDocs(membershipQuery), 4500, 'Busca do relacionamento');
                if (!matches.empty) coupleId = String(matches.docs[0].id || '').trim();
            } catch (error) { console.warn('[Elo] Busca do relacionamento:', error); }
        }

        if (!coupleId) {
            stage('Google autenticado, mas não consegui confirmar seu Elo ainda. Tente novamente em alguns segundos.', 'error');
            return false;
        }

        stage('Vínculo encontrado. Finalizando entrada…', 'ok');
        try {
            await withTimeout(setDoc(doc(db, 'userProfiles', uid), {
                uid,
                coupleId,
                name: profileData?.name || user?.displayName || window.currentUser?.displayName || 'Eu',
                displayName: profileData?.displayName || user?.displayName || window.currentUser?.displayName || '',
                email: profileData?.email || user?.email || window.currentUser?.email || '',
                photoUrl: profileData?.photoUrl || user?.photoURL || window.currentUser?.photoURL || '',
                updatedAt: Date.now(),
                relationshipRecoveredAt: Date.now()
            }, { merge: true }), 3500, 'Reparo do perfil');
        } catch (error) { console.warn('[Elo] Backfill do perfil:', error); }

        localStorage.setItem('elo_coupleId', coupleId);
        window.coupleId = coupleId;

        if (!appVisible()) {
            const count = Number(sessionStorage.getItem('elo_relationship_repair_reload_count') || 0);
            if (count < 2) {
                sessionStorage.setItem('elo_relationship_repair_reload_count', String(count + 1));
                setTimeout(() => location.reload(), 120);
            } else {
                stage('Seu vínculo foi recuperado. Feche e abra o Elo uma vez para concluir.', 'ok');
            }
        }
        return true;
    } catch (error) {
        console.warn('[Elo] Recuperação de sessão:', error);
        stage('A conta Google entrou, mas a restauração do Elo demorou demais.', 'error');
        return false;
    } finally {
        recovering = false;
    }
}
window.eloRecoverAuthenticatedSession = recoverAuthenticatedSession;

let restoreStarted = false;
export function startSessionRestore() {
    if (restoreStarted) return;
    restoreStarted = true;
    // Quando o app abre, some a mensagem de etapa e zera o contador de recargas de reparo.
    new MutationObserver(() => {
        if (!appVisible()) return;
        sessionStorage.removeItem('elo_relationship_repair_reload');
        sessionStorage.removeItem('elo_relationship_repair_reload_count');
        stage('');
    }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });

    // Fallback atrasado: o fluxo normal do app.js tem a primeira chance de abrir a sessão.
    onAuthStateChanged(auth, user => {
        if (user && !user.isAnonymous) setTimeout(() => recoverAuthenticatedSession(user), 3500);
    });
    // Rede de segurança para WebView/rede lenta.
    [3500, 6500, 10000].forEach(delay => setTimeout(() => recoverAuthenticatedSession(window.currentUser), delay));
}
