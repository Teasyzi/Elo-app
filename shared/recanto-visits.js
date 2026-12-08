// Recanto do Elo · ajuda nas visitas (bloco D2). Usado pelo jogo (visitante e dono) e pelo Worker.
// O visitante nunca grava no save do dono: o Worker confere e guarda a ajuda em
// userProfiles/{dono}/recanto/visits; o jogo do dono aplica ao abrir e enquanto joga.

import { recantoOrderDay } from './recanto.js';
import { RECANTO_ANIMAL_HEARTS_MAX, animalHearts } from './recanto-animals.js';

export const RECANTO_VISIT_LIMITS = { water: 30, pet: 20 }; // por visitante, por dia (dia dos pedidos)
export const RECANTO_CARE_BOOST = 1.25; // planta regada com carinho cresce 25% mais rápido
export const RECANTO_VISIT_KEEP = 50;    // lotes guardados no documento de visitas
export const recantoVisitDay = now => recantoOrderDay(now);

const TILE_KEY = /^\d{1,2},\d{1,2}$/;
const cleanName = v => (typeof v === 'string' ? v.slice(0, 20) : '');

// Limpa o lote que o app manda (quadrados "i,j" e nomes de animais), sem repetir.
export const cleanVisitBatch = body => ({
    water: [...new Set((Array.isArray(body?.water) ? body.water : []).filter(k => typeof k === 'string' && TILE_KEY.test(k)))].slice(0, RECANTO_VISIT_LIMITS.water),
    pet: [...new Set((Array.isArray(body?.pet) ? body.pet : []).map(cleanName).filter(Boolean))].slice(0, RECANTO_VISIT_LIMITS.pet)
});

// Quadrado que dá para regar com carinho: plantado e sem água.
export const canCareWater = t => !!(t && t.c && !t.w);
// Animal que ainda não ganhou carinho hoje.
export const canCarePet = (a, day) => !!(a && a.p !== day);

// Aplica no save do dono os lotes com seq maior que o último aplicado. Devolve o resumo.
// Cada lote: { seq, at, from, name, w: [{ k, c }], p: [{ n, s }] }.
export const applyVisits = (save, doc) => {
    const items = Array.isArray(doc?.items) ? doc.items : [];
    const last = Number.isInteger(save.visitSeq) ? save.visitSeq : 0;
    const out = { water: 0, pet: 0, names: [] };
    let top = last;
    items.filter(b => Number.isInteger(b?.seq) && b.seq > last).sort((a, b) => a.seq - b.seq).forEach(b => {
        top = Math.max(top, b.seq);
        let did = false;
        (Array.isArray(b.w) ? b.w : []).forEach(({ k, c } = {}) => {
            const t = save.tiles?.[k];
            // Só se o quadrado ainda tem a mesma planta e continua sem água.
            if (!canCareWater(t) || t.c !== c) return;
            t.w = Number(b.at) || Date.now();
            t.h = 1;
            out.water++; did = true;
        });
        const day = recantoVisitDay(Number(b.at) || Date.now());
        (Array.isArray(b.p) ? b.p : []).forEach(({ n, s } = {}) => {
            const a = (save.animals || []).find(x => x.n === n && x.s === s);
            if (!canCarePet(a, day)) return;
            a.h = Math.min(RECANTO_ANIMAL_HEARTS_MAX, animalHearts(a, day) + 1);
            a.p = day;
            out.pet++; did = true;
        });
        const name = cleanName(b.name) || 'Seu amor';
        if (did && !out.names.includes(name)) out.names.push(name);
    });
    save.visitSeq = top;
    return out;
};

export const visitSummaryText = r => {
    const parts = [];
    if (r.water) parts.push(`regou ${r.water} planta${r.water > 1 ? 's' : ''} com carinho`);
    if (r.pet) parts.push(`fez carinho em ${r.pet} anima${r.pet > 1 ? 'is' : 'l'}`);
    return parts.length ? `💗 ${r.names.join(' e ') || 'Seu amor'} ${parts.join(' e ')}` : '';
};
