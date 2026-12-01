// Sincronização de aparência entre aparelhos (V36.11.7): tema escolhido e temas comprados em
// userProfiles/{uid}.appearance. Antes vivia em v36-11.js e envolvia window.selectEloTheme.
// Complementa restoreCloudAppearanceEntitlements (app.js), que recupera compras antigas.
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../core/firebase.js';

const state = { user: null, themeReady: false, themeSignature: '', profileUnsub: null };
const uid = () => state.user?.uid || '';
const ownedKey = () => `elo_theme_owned_${uid() || 'device'}`;
const themeKey = () => `elo_theme_${uid() || 'device'}`;
const safeOwned = () => { try { return [...new Set(['akai', ...JSON.parse(localStorage.getItem(ownedKey()) || '[]')])]; } catch (_) { return ['akai']; } };
// V37 · união nuvem+aparelho: uma compra local que ainda não subiu não é apagada pela nuvem.
// Só o reset do ADM (resetByAdmin) substitui a lista.
const saveLocalAppearance = (appearance = {}) => {
    const cloudOwned = Array.isArray(appearance.ownedThemes) ? appearance.ownedThemes : [];
    const owned = [...new Set(['akai', ...cloudOwned, ...(appearance.resetByAdmin === true ? [] : safeOwned())])];
    localStorage.setItem(ownedKey(), JSON.stringify(owned.filter(x => x !== 'akai')));
    const selected = owned.includes(appearance.themeId) ? appearance.themeId : 'akai';
    localStorage.setItem(themeKey(), selected);
};
const appearanceNow = () => ({ ownedThemes: safeOwned(), themeId: localStorage.getItem(themeKey()) || 'akai' });
const appearanceSig = a => JSON.stringify({ ownedThemes: [...(a.ownedThemes || [])].sort(), themeId: a.themeId || 'akai' });

export async function pushAppearanceIfChanged() {
    if (!state.user || !state.themeReady || document.hidden) return;
    const current = appearanceNow(), sig = appearanceSig(current);
    if (sig === state.themeSignature) return;
    state.themeSignature = sig;
    try { await setDoc(doc(db, 'userProfiles', uid()), { appearance: { ...current, syncedAt: Date.now() } }, { merge: true }); }
    catch (e) { console.warn('Theme sync:', e); }
}

async function initThemeSync(user) {
    const ref = doc(db, 'userProfiles', user.uid), snap = await getDoc(ref), data = snap.exists() ? snap.data() : {}, cloud = data.appearance;
    if (cloud && Array.isArray(cloud.ownedThemes)) saveLocalAppearance(cloud);
    else {
        const local = appearanceNow();
        await setDoc(ref, { appearance: { ...local, syncedAt: Date.now() } }, { merge: true });
    }
    state.themeSignature = cloud && Array.isArray(cloud.ownedThemes) ? appearanceSig(cloud) : appearanceSig(appearanceNow());
    state.themeReady = true;
    setTimeout(pushAppearanceIfChanged, 400);
    state.profileUnsub?.();
    // Outro aparelho mudou a aparência: aplica aqui também.
    state.profileUnsub = onSnapshot(ref, s => {
        const a = s.data()?.appearance;
        if (!a || !Array.isArray(a.ownedThemes)) return;
        if (appearanceSig(a) === state.themeSignature) return;
        saveLocalAppearance(a);
        state.themeSignature = appearanceSig(appearanceNow());
        try { window.applyEloTheme?.(); } catch (_) {}
    }, e => console.warn('Theme profile listener:', e));
}

// Chamado pelo runtime a cada mudança de login.
export async function onAppearanceUser(user) {
    state.user = user;
    state.themeReady = false;
    state.profileUnsub?.();
    state.profileUnsub = null;
    if (!user) return;
    try { await initThemeSync(user); } catch (e) { console.warn('Theme sync init:', e); }
}

// Reset do ADM: remove os temas comprados e volta ao Akai, aqui e na nuvem.
export async function resetAppearanceByAdmin() {
    const appearance = { ownedThemes: ['akai'], themeId: 'akai', syncedAt: Date.now(), resetByAdmin: true };
    saveLocalAppearance(appearance);
    state.themeSignature = appearanceSig(appearance);
    await setDoc(doc(db, 'userProfiles', uid()), { appearance }, { merge: true });
}

export function startAppearanceSync() {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pushAppearanceIfChanged(); });
}
