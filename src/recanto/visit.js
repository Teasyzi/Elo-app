// Recanto do Elo · visitas (bloco D1): ler a fazenda do parceiro e a fazenda de teste do Sandbox.
// Ler: Rules deixam quem é do mesmo Elo ler userProfiles/{uid}/recanto/state (só leitura).
// Na visita nada é gravado: o jogo abre com uma cópia do estado e sem salvar.

import { doc, getDoc } from 'firebase/firestore';
import { db } from '../core/firebase.js';
import { newHouseOnPlot } from '../../shared/recanto-house.js';
import { FIELD_MAX_LEVEL } from '../../shared/recanto-farm.js';
import { RECANTO_CROP_IDS } from '../../shared/recanto.js';
import { defaultRecantoLook } from './appearance.js';

const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

// null = o parceiro nunca abriu o Recanto (ou não deu para ler).
export async function loadPartnerFarm(partnerUid) {
    if (!partnerUid) return null;
    try {
        const snap = await withTimeout(getDoc(doc(db, 'userProfiles', partnerUid, 'recanto', 'state')), 4000);
        return snap.exists() ? snap.data() : null;
    } catch (error) {
        if (error?.code !== 'permission-denied') console.warn('Recanto: fazenda do parceiro indisponível', error);
        return null;
    }
}

// Fazenda cheia de coisas, só para testar a visita no Sandbox (não existe em lugar nenhum).
export const testFarmState = (now = Date.now()) => {
    const tiles = {};
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
        if ((i + j) % 5 === 0) continue;
        const crop = RECANTO_CROP_IDS[(i * 3 + j) % RECANTO_CROP_IDS.length];
        tiles[`${i},${j}`] = (i + j) % 4 === 0 ? { c: '', w: 0 } : { c: crop, w: now - ((i * 7 + j * 13) % 10) * 60 * 60 * 1000 };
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
