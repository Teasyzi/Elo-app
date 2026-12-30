// Recanto do Elo: formato da fazenda salva (fazenda nova, limpeza e migração), sem Firebase.
// Fica separado de farm-state.js para os testes das Rules usarem a mesma fazenda que o app grava
// (database/tests/rules.test.mjs). Campo novo aqui precisa entrar em `recantoStateIsHonest` nas Rules.

import {
    RECANTO_CROPS, RECANTO_ENERGY_MAX, RECANTO_ORDER_COUNT, RECANTO_STARTING_COINS, RECANTO_WATER_MAX, recantoStartingInventory
} from '../../shared/recanto.js';
import { RECANTO_SKINS, RECANTO_WEAR_PARTS } from '../../shared/recanto-skins.js';
import { cleanFurn, cleanHouseOnPlot, newHouseOnPlot } from '../../shared/recanto-house.js';
import { FIELD_LEVELS, FIELD_MAX_LEVEL, RECANTO_BUILDINGS, RECANTO_PLOTS } from '../../shared/recanto-farm.js';
import { cleanAnimals } from '../../shared/recanto-animals.js';
import { cleanTools, waterMax } from '../../shared/recanto-tools.js';
import { cleanMachines } from '../../shared/recanto-machines.js';
import { cleanMail, cleanNotes } from '../../shared/recanto-visits.js';
import { cleanVila, emptyVila } from '../../shared/recanto-vila.js';
import { cleanGarden, emptyGarden } from '../../shared/recanto-garden.js';
import { cleanGear, cleanPerks, energyMax } from '../../shared/recanto-perks.js';
import { cleanLook } from './look.js';
import { STARTER_KIT, cleanStart } from './starter-kit.js';

export const FARM_VERSION = 2;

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
    look: cleanLook(look),
    fast: true,          // só no Sandbox de ADM: crescimento e energia ×60
    shift: 0,            // só no Sandbox de ADM: relógio do jogo adiantado
    stats: { harvested: 0, earned: 0, kit: 1, goal: 0 }, // kit: os móveis do começo já vieram na casa (starter-kit.js). goal: objetivo de agora (goals.js)
    daily: emptyDaily(0),  // pedidos do dia: d = dia (recantoOrderDay), p = progresso, c = entregue (0/1)
    skins: [],           // skins temáticas compradas (ids de RECANTO_SKINS)
    field: 0,            // nível da plantação principal (0 = 3×3, FIELD_LEVELS em shared/recanto-farm.js)
    plots: { p1: { ...newHouseOnPlot('casinha'), it: STARTER_KIT.map(item => ({ ...item })) } }, // terrenos: k = 'house' (m, hs, it) | 'field' | '' (vazio)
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
    // perks (melhorias) e gear (estufa e pomar) só existem depois da primeira compra na loja: shared/recanto-perks.js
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
// Id desconhecido fica guardado: pode ser uma skin comprada numa versão mais nova do app, em outro aparelho.
export const SKINS_MAX = 300; // o mesmo limite das Rules
const cleanSkins = raw => Array.isArray(raw) ? [...new Set(raw.filter(id => typeof id === 'string' && /^[mf]-[a-z0-9-]{2,32}$/.test(id)))].slice(0, SKINS_MAX) : [];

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

// Quadrado da plantação. f = adubo (1 comum, 2 da sorte) e h = regada com carinho numa visita (bloco D2): valem até a
// colheita. s = aspersor (no lugar da planta), com o dia e as regas já usadas nele.
const cleanTile = t => {
    if (t.s) return { c: '', w: 0, s: 1, d: Math.max(0, Math.floor(Number(t.d) || 0)), n: Math.max(0, Math.floor(Number(t.n) || 0)) };
    const c = RECANTO_CROPS[t.c] ? t.c : '', w = Number(t.w) || 0;
    return { c, w, ...(t.f && t.c ? { f: t.f === 2 ? 2 : 1 } : {}), ...(t.h && t.c && t.w ? { h: 1 } : {}) };
};
const ifAny = (key, value) => (Object.keys(value).length ? { [key]: value } : {});

// Aceita qualquer coisa salva antes e devolve um estado válido.
export const migrateFarmState = (raw, now = Date.now()) => {
    if (!raw || typeof raw !== 'object') return newFarmState(now);
    if (raw.v !== FARM_VERSION) return newFarmState(now, raw.look || null); // protótipo: só o personagem passa adiante
    const base = newFarmState(now, raw.look || null);
    const skins = cleanSkins(raw.skins);
    if (base.look) base.look = { ...base.look, wear: cleanWear(base.look.wear, skins, base.look.body === 'f' ? 'f' : 'm') };
    const tiles = {};
    Object.entries(raw.tiles || {}).forEach(([k, t]) => {
        if (/^\d+,\d+$/.test(k) && t && typeof t === 'object') tiles[k] = cleanTile(t);
    });
    const inv = {};
    Object.entries(raw.inv || {}).forEach(([k, n]) => { if (/^(seed|crop|item|prod):[a-z_]+$/.test(k) && Number(n) > 0) inv[k] = Math.floor(Number(n)); });
    const perks = cleanPerks(raw.perks);
    return {
        ...base,
        ...ifAny('perks', perks),
        ...ifAny('gear', cleanGear(raw.gear)),
        coins: Math.max(0, Math.floor(Number(raw.coins) || 0)),
        energy: Math.max(0, Math.min(energyMax({ perks }), Number(raw.energy) || 0)),
        energyAt: Number(raw.energyAt) || now,
        water: Math.max(0, Math.min(waterMax({ tools: cleanTools(raw.tools) }), Math.floor(Number(raw.water) || 0))),
        tools: cleanTools(raw.tools),
        inv,
        tiles,
        sel: typeof raw.sel === 'string' ? raw.sel : '',
        fast: raw.fast !== false,
        shift: Number(raw.shift) || 0,
        // slept: hora do último sono na cama (house-seats.js); só existe em quem já dormiu. paired: dia do último gesto do casal que deu energia.
        stats: { harvested: Number(raw.stats?.harvested) || 0, earned: Number(raw.stats?.earned) || 0, ...(Number(raw.stats?.slept) > 0 ? { slept: Number(raw.stats.slept) } : {}), ...(Number(raw.stats?.paired) > 0 ? { paired: Number(raw.stats.paired) } : {}), ...cleanStart(raw.stats) },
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

// O primeiro gesto do casal no dia dá energia. Com a energia cheia, o bônus fica para o próximo gesto do dia.
export const PAIR_ENERGY = 20;
export const pairGain = (stats, day, now, max) => (stats.paired >= day || max - now < 0.5 ? 0 : Math.min(PAIR_ENERGY, max - now));

export const invCount = (state, key) => state.inv[key] || 0;
export const invAdd = (state, key, n) => {
    const next = (state.inv[key] || 0) + n;
    if (next > 0) state.inv[key] = next; else delete state.inv[key];
};
