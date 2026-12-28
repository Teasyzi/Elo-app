// Recanto do Elo: estado da fazenda (Fase 1) e como ele é salvo.
// Fica na conta da pessoa (userProfiles/{uid}/recanto/state) e também no aparelho (localStorage),
// para abrir rápido e continuar funcionando sem internet ou se o Firestore recusar a gravação.
// O formato da fazenda fica em farm-model.js; as novas tentativas de gravação, em cloud-save.js;
// qual fazenda vale (conta ou aparelho), em farm-sync.js; as telas de espera e de escolha, em farm-gate.js.

import { doc, getDoc, getDocFromServer, runTransaction, setDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { createCloudSaver } from './cloud-save.js';
import { migrateFarmState } from './farm-model.js';
import { chooseFarm, cleanSync, createFarmWriter, markSaved, newSync, nextVersion } from './farm-sync.js';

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
const syncKey = uid => `elo_recanto_sync_v1_${uid || 'anon'}`;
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

const writeLocal = (uid, state) => { try { localStorage.setItem(localKey(uid), JSON.stringify(state)); } catch (_) {} };
const readSync = uid => { try { return cleanSync(JSON.parse(localStorage.getItem(syncKey(uid)) || 'null')); } catch (_) { return null; } };
const writeSync = (uid, sync) => { try { localStorage.setItem(syncKey(uid), JSON.stringify(sync)); } catch (_) {} };

const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

// Quanto esperar a conta responder: com cópia no aparelho dá para começar sem ela; sem cópia, não.
const READ_WAIT = { withLocal: 5000, withoutLocal: 12000 };

// Lê a conta e o aparelho e diz qual fazenda vale (`pick`, ver farm-sync.js).
// `read`: a conta foi lida. Sem isso, a primeira gravação confere a conta antes.
export async function loadFarm(uid) {
    const local = readLocal(uid);
    let remote = null, read = !uid, cloud = 'off';
    if (uid && navigator.onLine !== false) {
        try {
            const snap = await withTimeout(getDocFromServer(remoteRef(uid)), local?.updatedAt ? READ_WAIT.withLocal : READ_WAIT.withoutLocal);
            remote = snap.exists() ? snap.data() : null;
            read = true;
            cloud = 'on';
        } catch (error) {
            cloud = error?.code === 'permission-denied' ? 'denied' : 'off';
        }
    }
    const sync = readSync(uid);
    const pick = chooseFarm({ local, remote, read, sync });
    if (uid) {
        if (pick === 'remote') writeSync(uid, newSync(remote));
        else if (pick === 'new') writeSync(uid, newSync(null));
        else if (pick === 'local' && read) writeSync(uid, markSaved(sync, remote));
        else if (pick === 'local' && !sync) writeSync(uid, newSync(local)); // aparelho de antes deste controle
    }
    return { pick, state: migrateFarmState(pick === 'remote' ? remote : local), cloud, read, local, remote };
}

// A pessoa escolheu entre as duas fazendas (pick = 'ask'): a outra deixa de valer.
export function settleFarm(uid, loaded, pick) {
    const farm = pick === 'remote' ? loaded.remote : loaded.local;
    writeSync(uid, newSync(loaded.remote)); // a versão da conta passa a ser conhecida: já dá para gravar por cima
    if (pick === 'remote') writeLocal(uid, farm);
    return { ...loaded, pick, state: migrateFarmState(farm) };
}

// Salva no aparelho logo depois de cada mudança e na nuvem a cada poucos segundos.
// `opened`: o que loadFarm devolveu. Quando relê a conta para não passar por cima de outro aparelho: farm-sync.js.
export function createFarmSaver(uid, getState, onCloudStatus = () => {}, opened = {}) {
    let localTimer = 0, lastStatus = '';
    const keepLocal = () => writeLocal(uid, getState());
    const farmOf = snap => (snap.exists() ? snap.data() : null);
    const writer = createFarmWriter({
        farm: getState,
        loadSync: () => readSync(uid),
        storeSync: sync => writeSync(uid, sync),
        send: farm => setDoc(remoteRef(uid), farm),
        sendChecked: (farm, check) => runTransaction(db, async tx => { check(farmOf(await tx.get(remoteRef(uid)))); tx.set(remoteRef(uid), farm); }),
        readAccount: async () => farmOf(await getDocFromServer(remoteRef(uid))),
        read: !!opened.read && opened.pick !== 'ask',
        saved: opened.pick === 'remote'
    });
    const cloud = createCloudSaver({
        write: async () => {
            // Sem internet o Firestore guardaria a gravação e a enviaria horas depois, por cima do que mudou nesse meio-tempo.
            if (navigator.onLine === false) throw new Error('sem internet');
            await writer.write();
        },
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
            const farm = getState();
            farm.updatedAt = nextVersion(farm);
            clearTimeout(localTimer);
            localTimer = setTimeout(keepLocal, 300);
            if (uid) cloud.touch();
        },
        // Grava agora. Devolve 'on', 'denied', 'off' ou 'conflict' ('local' = sem conta).
        flush() {
            clearTimeout(localTimer);
            keepLocal();
            return uid ? cloud.save() : Promise.resolve('local');
        },
        // De volta ao jogo: a conta mudou em outro aparelho? ('same', 'newer' ou 'conflict', ver farm-sync.js)
        look: () => (uid && navigator.onLine !== false ? withTimeout(writer.look(), READ_WAIT.withLocal).catch(() => 'same') : Promise.resolve('same')),
        know: writer.know,
        // Fim do jogo: não avisa nem tenta mais (a gravação que já saiu continua).
        stop() { cloud.stop(); window.removeEventListener('online', onOnline); },
        clearLocal() { try { localStorage.removeItem(localKey(uid)); } catch (_) {} }
    };
}
