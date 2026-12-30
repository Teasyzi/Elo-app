// Recanto do Elo · visitas (bloco D1): ler a fazenda do parceiro e a fazenda de teste do Sandbox.
// Ler: Rules deixam quem é do mesmo Elo ler userProfiles/{uid}/recanto/state (só leitura).
// Na visita nada é gravado: o jogo abre com uma cópia do estado e sem salvar.

import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { callRecanto } from '../core/worker-client.js';
import { db } from '../core/firebase.js';
import { newHouseOnPlot } from '../../shared/recanto-house.js';
import { FIELD_MAX_LEVEL } from '../../shared/recanto-farm.js';
import { RECANTO_CROP_IDS } from '../../shared/recanto.js';
import { visitPayload } from '../../shared/recanto-visits.js';
import { defaultRecantoLook } from './appearance.js';

const timeoutError = () => Object.assign(new Error('timeout'), { code: 'timeout' });
const withTimeout = (promise, ms) => {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(timeoutError()), ms); })])
        .finally(() => clearTimeout(timer));
};
const farmReadReason = error => error?.code === 'permission-denied' ? 'permission-denied'
    : error?.code === 'timeout' ? 'timeout' : 'unavailable';

// A existência da fazenda e uma falha de leitura são estados diferentes.
export async function loadPartnerFarm(partnerUid) {
    if (!partnerUid) return { status: 'unavailable', reason: 'missing-partner' };
    try {
        const snap = await withTimeout(getDoc(doc(db, 'userProfiles', partnerUid, 'recanto', 'state')), 4000);
        return snap.exists() ? { status: 'ready', state: snap.data() } : { status: 'missing' };
    } catch (error) {
        const reason = farmReadReason(error);
        console.warn('Recanto: não foi possível ler a fazenda do parceiro', { reason, code: error?.code || '' });
        return { status: 'unavailable', reason };
    }
}

// Enquanto a fazenda ainda não existe, observa só até o documento ser criado.
// Depois disso, o ao vivo já mantém as mudanças sincronizadas e não precisamos de outra leitura contínua.
export function watchPartnerFarm(partnerUid, onState) {
    if (!partnerUid) { onState({ status: 'unavailable', reason: 'missing-partner' }); return () => {}; }
    let active = true, unsubscribe = null, timer = null;
    const stop = () => {
        if (!active) return;
        active = false;
        clearTimeout(timer);
        unsubscribe?.();
    };
    const fail = error => {
        if (!active) return;
        const reason = farmReadReason(error);
        console.warn('Recanto: não foi possível acompanhar a fazenda do parceiro', { reason, code: error?.code || '' });
        onState({ status: 'unavailable', reason });
        stop();
    };
    timer = setTimeout(() => fail(timeoutError()), 4000);
    try {
        unsubscribe = onSnapshot(doc(db, 'userProfiles', partnerUid, 'recanto', 'state'), { includeMetadataChanges: true }, snap => {
            if (!active) return;
            // Uma ausência só do cache não prova que a fazenda ainda não existe no servidor.
            if (snap.metadata?.fromCache && !snap.exists()) return;
            clearTimeout(timer);
            timer = null;
            if (snap.exists()) {
                onState({ status: 'ready', state: snap.data() });
                stop();
            } else onState({ status: 'missing' });
        }, fail);
        if (!active) unsubscribe();
    } catch (error) { fail(error); }
    return stop;
}

// Dono (bloco D2): escuta a ajuda que as visitas deixaram (recanto/visits, gravado só pelo Worker).
// Sem as Rules novas publicadas, ou sem conexão, simplesmente não chega nada.
export function watchVisits(uid, onDoc) {
    if (!uid) return () => {};
    try {
        return onSnapshot(doc(db, 'userProfiles', uid, 'recanto', 'visits'),
            snap => { if (snap.exists()) onDoc(snap.data()); },
            error => { if (error?.code !== 'permission-denied') console.warn('Recanto: visitas indisponíveis', error); });
    } catch (error) {
        console.warn('Recanto: visitas indisponíveis', error);
        return () => {};
    }
}

// O segredo do Recanto: o que o casal já fez (só o Worker grava). onDoc recebe null quando ainda não há nada,
// e não é chamado enquanto o servidor não responde.
export function watchSecret(path, onDoc) {
    if (!path) return () => {};
    let last;
    try {
        return onSnapshot(doc(db, ...path), { includeMetadataChanges: true }, snap => {
            if (!snap.exists() && snap.metadata.fromCache) return;
            const data = snap.exists() ? snap.data() : null, key = JSON.stringify(data);
            if (key !== last) { last = key; onDoc(data); }
        }, error => { if (error?.code !== 'permission-denied') console.warn('Recanto: segredo indisponível', error); });
    } catch (error) {
        console.warn('Recanto: segredo indisponível', error);
        return () => {};
    }
}

// Visitante (blocos D2 e D3): manda o lote (regas, carinhos, presentes e bilhetes) para o Worker conferir e guardar.
export const sendVisitHelp = (ownerUid, batch, call = callRecanto) => call('recanto.visit', visitPayload(ownerUid, batch));

// Fazenda cheia de coisas, só para testar a visita no Sandbox (não existe em lugar nenhum).
export const testFarmState = (now = Date.now()) => {
    const tiles = {};
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
        if ((i + j) % 5 === 0) continue;
        const crop = RECANTO_CROP_IDS[(i * 3 + j) % RECANTO_CROP_IDS.length];
        // Algumas plantadas e sem água, para testar o "regar com carinho" (bloco D2).
        tiles[`${i},${j}`] = (i + j) % 4 === 0 ? { c: '', w: 0 } : j >= 6 ? { c: crop, w: 0 } : { c: crop, w: now - ((i * 7 + j * 13) % 10) * 60 * 60 * 1000 };
    }
    const chale = newHouseOnPlot('chale');
    chale.it = [{ i: 'wardrobe', x: 0, z: 1, r: 0 }];
    return {
        v: 2, coins: 4200, energy: 80, energyAt: now, water: 12, inv: {}, tiles, sel: '',
        look: { ...defaultRecantoLook(), body: 'f', hair: 'long', topColor: '#f472b6', wear: {} },
        fast: false, shift: 0, stats: { harvested: 120, earned: 3400 }, skins: [],
        field: FIELD_MAX_LEVEL,
        plots: { p1: chale, p2: { k: 'field' } },
        furn: {}, builds: ['galinheiro', 'celeiro', 'moinho', 'galpao'],
        animals: [
            { s: 'chicken', n: 'Pipoca', h: 4, f: now - 3 * 60 * 60 * 1000, p: 0 },
            { s: 'chicken', n: 'Cocada', h: 2, f: 0, p: 0 },
            { s: 'cow', n: 'Mimosa', h: 5, f: now - 60 * 60 * 1000, p: 0 },
            { s: 'alpaca', n: 'Nuvem', h: 3, f: 0, p: 0 }
        ],
        machines: { queijeira: { n: 2, g: 0, s: now - 60 * 60 * 1000 }, tear: { n: 0, g: 0, s: 0 } },
        tools: { hoe: 1, can: 1 },
        updatedAt: now
    };
};
