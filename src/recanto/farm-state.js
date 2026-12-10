// Recanto do Elo: estado da fazenda (Fase 1) e como ele é salvo.
// Fica na conta da pessoa (userProfiles/{uid}/recanto/state) e também no aparelho (localStorage),
// para abrir rápido e continuar funcionando se o Firestore recusar (ex.: Rules V37 ainda não publicadas).

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import {
    RECANTO_CROPS, RECANTO_ENERGY_MAX, RECANTO_ORDER_COUNT, RECANTO_SKINS, RECANTO_STARTING_COINS, RECANTO_WATER_MAX, RECANTO_WEAR_PARTS, recantoStartingInventory
} from '../../shared/recanto.js';
import { cleanFurn, cleanHouseOnPlot, newHouseOnPlot } from '../../shared/recanto-house.js';
import { FIELD_LEVELS, FIELD_MAX_LEVEL, RECANTO_BUILDINGS, RECANTO_PLOTS } from '../../shared/recanto-farm.js';
import { cleanAnimals } from '../../shared/recanto-animals.js';
import { cleanTools, waterMax } from '../../shared/recanto-tools.js';
import { cleanMachines } from '../../shared/recanto-machines.js';
import { cleanMail, cleanNotes } from '../../shared/recanto-visits.js';
import { cleanVila, emptyVila } from '../../shared/recanto-vila.js';
import { cleanGarden, emptyGarden } from '../../shared/recanto-garden.js';

export const FARM_VERSION = 2;

const cleanFaceLook = look => {
    if (!look || typeof look !== 'object' || Array.isArray(look)) return null;
    const color = typeof look.eyeColor === 'string' && /^#?[0-9a-f]{6}$/i.test(look.eyeColor.trim())
        ? `#${look.eyeColor.trim().replace(/^#/, '').toLowerCase()}` : '#59402f';
    return {
        ...look,
        eyeColor: color,
        browStyle: ['soft', 'natural', 'defined'].includes(look.browStyle) ? look.browStyle : 'natural',
        freckles: ['none', 'few', 'many'].includes(look.freckles) ? look.freckles : 'none',
        blush: ['none', 'soft', 'strong'].includes(look.blush) ? look.blush : 'soft'
    };
};

// Fazenda nova (V37): a plantação 3×3 já vem pronta para colher (6 trigos e 3 amoras) e não há sementes.
// O primeiro ciclo é colher → vender na caixa → comprar sementes → arar, plantar e regar ("Primeiros passos").
export const starterTiles = (now = Date.now()) => {
    const r = FIELD_LEVELS[0];
    const tiles = {};
    for (let j = r.j0; j <= r.j1; j++) {
        for (let i = r.i0; i <= r.i1; i++) {
            const c = j === r.j1 ? 'berries' : 'wheat';
            tiles[`${i},${j}`] = { c, w: now - RECANTO_CROPS[c].growMs - 60 * 1000 };
        }
    }
    return tiles;
};

export const newFarmState = (now = Date.now(), look = null) => ({
    v: FARM_VERSION,
    coins: RECANTO_STARTING_COINS,
    energy: RECANTO_ENERGY_MAX,
    energyAt: now,
    water: RECANTO_WATER_MAX,
    inv: recantoStartingInventory(now),
    tiles: starterTiles(now), // "i,j" → { c: id da cultura ou '', w: hora da rega (0 = não regada) }
    sel: '',             // item escolhido na barra (ex.: "seed:carrot")
    look: cleanFaceLook(look),
    fast: true,          // só no Sandbox de ADM: crescimento e energia ×60
    shift: 0,            // só no Sandbox de ADM: relógio do jogo adiantado
    stats: { harvested: 0, earned: 0 },
    daily: emptyDaily(0),  // pedidos do dia: d = dia (recantoOrderDay), p = progresso, c = entregue (0/1)
    skins: [],           // skins temáticas compradas (ids de RECANTO_SKINS)
    field: 0,            // nível da plantação principal (0 = 3×3, FIELD_LEVELS em shared/recanto-farm.js)
    plots: { p1: newHouseOnPlot('casinha') }, // terrenos: k = 'house' (m, hs, it) | 'field' | '' (vazio)
    furn: {},            // móveis guardados (valem para todas as casas)
    builds: [],          // construções compradas (ids de RECANTO_BUILDINGS)
    tools: {},           // nível das ferramentas (bloco C4): { hoe, can, seeder, sickle } — sem a chave = nível 0
    machines: {},        // máquinas (bloco C6): id → { n: lotes, g: dourados, s: hora de início (0 = parada), k: colheita no moinho }
    animals: [],         // animais (bloco C5): { s: espécie, n: nome, h: ♥ 0–5, f: hora da ração (0 = com fome), p: dia do último carinho }
    visitSeq: 0,         // último lote de ajuda de visita já aplicado (bloco D2, recanto/visits)
    mail: [],            // presentes de visitas esperando na caixa de correio (bloco D3): { f: de quem, k, n, at }
    notes: [],           // bilhetes da placa de recados, o mais novo primeiro (bloco D3): { f, t, at }
    vila: emptyVila(0),  // Akai Ville (bloco E3): encomendas do mural da semana { w: semana, p: entregues, c: recebido }
    garden: emptyGarden(), // quintal externo (bloco E7): itens colocados e itens guardados
    updatedAt: now
});

// look.wear: de onde vem cada parte do personagem ('' = a roupa normal do avatar; ou o id de uma skin comprada).
export const cleanWear = (wear, skins, body) => {
    const out = {};
    RECANTO_WEAR_PARTS.forEach(part => {
        const id = wear && typeof wear === 'object' ? wear[part] : '';
        out[part] = id && skins.includes(id) && RECANTO_SKINS[id]?.body === body ? id : '';
    });
    return out;
};
const cleanSkins = raw => Array.isArray(raw) ? [...new Set(raw.filter(id => RECANTO_SKINS[id]))] : [];

export const emptyDaily = day => ({ d: day, p: Array(RECANTO_ORDER_COUNT).fill(0), c: Array(RECANTO_ORDER_COUNT).fill(0) });
const migrateDaily = raw => {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.p) || !Array.isArray(raw.c)) return emptyDaily(0);
    const list = (arr, max) => Array.from({ length: RECANTO_ORDER_COUNT }, (_, i) => Math.max(0, Math.min(max, Math.floor(Number(arr[i]) || 0))));
    return { d: Math.floor(Number(raw.d) || 0), p: list(raw.p, 999), c: list(raw.c, 1) };
};

// Terrenos, plantação, móveis guardados e construções. Saves de antes do bloco C3:
// a casa única (house) vira a casa do terreno de casa; quem já plantava ganha a plantação inteira.
const cleanEstate = raw => {
    const furn = cleanFurn(raw.furn || raw.house?.st);
    const plots = {};
    const rawPlots = raw.plots && typeof raw.plots === 'object' ? raw.plots : { p1: raw.house ? { k: 'house', ...raw.house } : newHouseOnPlot('casinha') };
    Object.entries(rawPlots).forEach(([id, p]) => {
        if (!RECANTO_PLOTS[id] || !p || typeof p !== 'object') return;
        if (p.k === 'house') plots[id] = cleanHouseOnPlot(p, furn);
        else if (p.k === 'field' && RECANTO_PLOTS[id].field) plots[id] = { k: 'field' };
        else plots[id] = { k: '' };
    });
    if (!plots.p1) plots.p1 = newHouseOnPlot('casinha');
    const legacyField = raw.field === undefined && Object.keys(raw.tiles || {}).length > 9 ? FIELD_MAX_LEVEL : 0;
    const field = Number.isInteger(raw.field) ? Math.max(0, Math.min(FIELD_MAX_LEVEL, raw.field)) : legacyField;
    const builds = Array.isArray(raw.builds) ? [...new Set(raw.builds.filter(id => RECANTO_BUILDINGS[id]))] : [];
    return { field, plots, furn, builds, animals: cleanAnimals(raw.animals), machines: cleanMachines(raw.machines, builds), garden: cleanGarden(raw.garden) };
};

// Aceita qualquer coisa salva antes e devolve um estado válido.
export const migrateFarmState = (raw, now = Date.now()) => {
    if (!raw || typeof raw !== 'object') return newFarmState(now);
    if (raw.v !== FARM_VERSION) return newFarmState(now, raw.look || null); // protótipo: só o personagem passa adiante
    const base = newFarmState(now, raw.look || null);
    const skins = cleanSkins(raw.skins);
    if (base.look) base.look = { ...base.look, wear: cleanWear(base.look.wear, skins, base.look.body === 'f' ? 'f' : 'm') };
    const tiles = {};
    Object.entries(raw.tiles || {}).forEach(([k, t]) => {
        // f = adubo; h = regada com carinho numa visita (bloco D2): as duas valem até a colheita.
        if (/^\d+,\d+$/.test(k) && t && typeof t === 'object') tiles[k] = { c: RECANTO_CROPS[t.c] ? t.c : '', w: Number(t.w) || 0, ...(t.f && t.c ? { f: 1 } : {}), ...(t.h && t.c && t.w ? { h: 1 } : {}) };
    });
    const inv = {};
    Object.entries(raw.inv || {}).forEach(([k, n]) => { if (/^(seed|crop|item|prod):[a-z_]+$/.test(k) && Number(n) > 0) inv[k] = Math.floor(Number(n)); });
    return {
        ...base,
        coins: Math.max(0, Math.floor(Number(raw.coins) || 0)),
        energy: Math.max(0, Math.min(RECANTO_ENERGY_MAX, Number(raw.energy) || 0)),
        energyAt: Number(raw.energyAt) || now,
        water: Math.max(0, Math.min(waterMax({ tools: cleanTools(raw.tools) }), Math.floor(Number(raw.water) || 0))),
        tools: cleanTools(raw.tools),
        inv,
        tiles,
        sel: typeof raw.sel === 'string' ? raw.sel : '',
        fast: raw.fast !== false,
        shift: Number(raw.shift) || 0,
        stats: { harvested: Number(raw.stats?.harvested) || 0, earned: Number(raw.stats?.earned) || 0 },
        daily: migrateDaily(raw.daily),
        skins,
        ...cleanEstate(raw),
        visitSeq: Number.isInteger(raw.visitSeq) && raw.visitSeq > 0 ? raw.visitSeq : 0,
        mail: cleanMail(raw.mail),
        notes: cleanNotes(raw.notes),
        vila: cleanVila(raw.vila),
        updatedAt: Number(raw.updatedAt) || now
    };
};

export const invCount = (state, key) => state.inv[key] || 0;
export const invAdd = (state, key, n) => {
    const next = (state.inv[key] || 0) + n;
    if (next > 0) state.inv[key] = next; else delete state.inv[key];
};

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
    let localTimer = 0, remoteTimer = 0;
    let cloudBlocked = false;
    const writeLocal = () => { try { localStorage.setItem(localKey(uid), JSON.stringify(getState())); } catch (_) {} };
    const writeRemote = async () => {
        if (!uid || cloudBlocked) return;
        try {
            await setDoc(remoteRef(uid), JSON.parse(JSON.stringify(getState())));
            onCloudStatus('on');
        } catch (error) {
            if (error?.code === 'permission-denied') { cloudBlocked = true; onCloudStatus('denied'); }
            else onCloudStatus('off');
        }
    };
    return {
        touch() {
            getState().updatedAt = Date.now();
            clearTimeout(localTimer);
            localTimer = setTimeout(writeLocal, 300);
            clearTimeout(remoteTimer);
            remoteTimer = setTimeout(writeRemote, 4000);
        },
        flush() {
            clearTimeout(localTimer);
            clearTimeout(remoteTimer);
            writeLocal();
            return writeRemote();
        },
        clearLocal() { try { localStorage.removeItem(localKey(uid)); } catch (_) {} }
    };
}
