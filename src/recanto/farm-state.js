// Recanto do Elo: estado da fazenda (Fase 1) e como ele é salvo.
// Fica na conta da pessoa (userProfiles/{uid}/recanto/state) e também no aparelho (localStorage),
// para abrir rápido e continuar funcionando sem internet ou se o Firestore recusar a gravação.
// O formato da fazenda fica em farm-model.js; as novas tentativas de gravação, em cloud-save.js.

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { createCloudSaver } from './cloud-save.js';
import { migrateFarmState } from './farm-model.js';

export * from './farm-model.js';

// Controle do câmbio por Elo Coins (gravado só pelo Worker; o dono lê).
export async function loadExchangeLedger(uid) {
    if (!uid) return null;
    try {
        const snap = await withTimeout(getDoc(doc(db, 'userProfiles', uid, 'recanto', 'exchange')), 3500);
        return snap.exists() ? snap.data() : {};
    } catch (_) {
        return null;
    }
}

// ---------- Salvar ----------
const localKey = uid => `elo_recanto_v2_${uid || 'anon'}`;
const legacyKey = uid => `elo_recanto_proto_v1_${uid || 'anon'}`;
const remoteRef = uid => doc(db, 'userProfiles', uid, 'recanto', 'state');

const readLocal = uid => {
    try {
        const v2 = JSON.parse(localStorage.getItem(localKey(uid)) || 'null');
        if (v2) return v2;
        const proto = JSON.parse(localStorage.getItem(legacyKey(uid)) || 'null'); // protótipo da Fase 0
        if (proto?.look) return { look: proto.look };
    } catch (_) {}
    return null;
};

const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

// Carrega o mais recente entre o aparelho e a nuvem.
export async function loadFarm(uid) {
    const local = readLocal(uid);
    let remote = null;
    let cloud = 'off';
    if (uid) {
        try {
            const snap = await withTimeout(getDoc(remoteRef(uid)), 3500);
            remote = snap.exists() ? snap.data() : null;
            cloud = 'on';
        } catch (error) {
            cloud = error?.code === 'permission-denied' ? 'denied' : 'off';
        }
    }
    const pick = remote && (!local?.updatedAt || Number(remote.updatedAt) >= Number(local.updatedAt)) ? remote : local;
    return { state: migrateFarmState(pick), cloud };
}

// Salva no aparelho logo depois de cada mudança e na nuvem a cada poucos segundos.
export function createFarmSaver(uid, getState, onCloudStatus = () => {}) {
    let localTimer = 0, lastStatus = '';
    const writeLocal = () => { try { localStorage.setItem(localKey(uid), JSON.stringify(getState())); } catch (_) {} };
    const cloud = createCloudSaver({
        write: () => setDoc(remoteRef(uid), JSON.parse(JSON.stringify(getState()))),
        onStatus(status, error) {
            if (status !== 'on' && status !== lastStatus) console.warn('[Recanto] A fazenda não salvou na conta:', error?.code || 'sem resposta do servidor', error?.message || '');
            lastStatus = status;
            onCloudStatus(status);
        }
    });
    const onOnline = () => cloud.wake();
    window.addEventListener('online', onOnline);
    return {
        touch() {
            getState().updatedAt = Date.now();
            clearTimeout(localTimer);
            localTimer = setTimeout(writeLocal, 300);
            if (uid) cloud.touch();
        },
        // Grava agora. Devolve 'on', 'denied' ou 'off' ('local' = sem conta).
        flush() {
            clearTimeout(localTimer);
            writeLocal();
            return uid ? cloud.save() : Promise.resolve('local');
        },
        // Fim do jogo: não avisa nem tenta mais (a gravação que já saiu continua).
        stop() { cloud.stop(); window.removeEventListener('online', onOnline); },
        clearLocal() { try { localStorage.removeItem(localKey(uid)); } catch (_) {} }
    };
}
