// Recanto do Elo · ajuda nas visitas (blocos D2 e D3). Usado pelo jogo (visitante e dono) e pelo Worker.
// O visitante nunca grava no save do dono: o Worker confere e guarda a ajuda em
// userProfiles/{dono}/recanto/visits; o jogo do dono aplica ao abrir e enquanto joga.

import { RECANTO_CROPS, recantoOrderDay } from './recanto.js';
import { RECANTO_ANIMAL_HEARTS_MAX, RECANTO_FEED, animalHearts, productInfo } from './recanto-animals.js';
import { RECANTO_ADUBO } from './recanto-farm.js';

// Por visitante, por dia (dia dos pedidos, 00:00 de Brasília).
export const RECANTO_VISIT_LIMITS = { water: 30, pet: 20, gift: 5, note: 3 };
export const RECANTO_GIFT_MAX = 10;      // unidades em cada presente
export const RECANTO_NOTE_MAX = 120;     // letras do bilhete
export const RECANTO_MAIL_MAX = 30;      // presentes esperando na caixa de correio do dono
export const RECANTO_NOTES_KEEP = 10;    // bilhetes guardados na placa de recados
export const RECANTO_CARE_BOOST = 1.25;  // planta regada com carinho cresce 25% mais rápido
export const RECANTO_VISIT_KEEP = 50;    // lotes guardados no documento de visitas
export const recantoVisitDay = now => recantoOrderDay(now);

const TILE_KEY = /^\d{1,2},\d{1,2}$/;
const cleanName = v => (typeof v === 'string' ? v.slice(0, 20) : '');

// O que dá para dar de presente: colheita, produto (dourado também), ração e adubo.
export const isGiftKey = k => typeof k === 'string' && (
    (k.startsWith('crop:') && !!RECANTO_CROPS[k.slice(5)])
    || (k.startsWith('prod:') && !!productInfo(k))
    || k === RECANTO_FEED.key || k === RECANTO_ADUBO.key);
export const giftInfo = k => {
    if (k.startsWith('crop:')) { const c = RECANTO_CROPS[k.slice(5)]; return c ? { emoji: c.emoji, name: c.name } : null; }
    if (k.startsWith('prod:')) { const p = productInfo(k); return p ? { emoji: p.emoji, name: p.name } : null; }
    if (k === RECANTO_FEED.key) return { emoji: RECANTO_FEED.emoji, name: RECANTO_FEED.name };
    if (k === RECANTO_ADUBO.key) return { emoji: RECANTO_ADUBO.emoji, name: RECANTO_ADUBO.name };
    return null;
};
// Bilhete: sem quebras de linha nem espaços repetidos, até 120 letras.
// Conta por caractere (um emoji vale uma letra), para nunca cortar um emoji ao meio.
export const cleanNote = v => (typeof v === 'string' ? [...v.replace(/\s+/g, ' ').trim()].slice(0, RECANTO_NOTE_MAX).join('').trim() : '');

// Limpa o lote que o app manda, sem repetir.
export const cleanVisitBatch = body => ({
    water: [...new Set((Array.isArray(body?.water) ? body.water : []).filter(k => typeof k === 'string' && TILE_KEY.test(k)))].slice(0, RECANTO_VISIT_LIMITS.water),
    pet: [...new Set((Array.isArray(body?.pet) ? body.pet : []).map(cleanName).filter(Boolean))].slice(0, RECANTO_VISIT_LIMITS.pet),
    gift: (Array.isArray(body?.gift) ? body.gift : [])
        .filter(g => g && isGiftKey(g.k) && Number.isInteger(g.n) && g.n >= 1 && g.n <= RECANTO_GIFT_MAX)
        .map(g => ({ k: g.k, n: g.n }))
        .slice(0, RECANTO_VISIT_LIMITS.gift),
    note: (Array.isArray(body?.note) ? body.note : []).map(cleanNote).filter(Boolean).slice(0, RECANTO_VISIT_LIMITS.note)
});

// O que o app manda: o lote inteiro. (Até 13/12/2026 presentes e bilhetes ficavam de fora e se perdiam.)
export const visitPayload = (ownerUid, { water = [], pet = [], gift = [], note = [] } = {}) => ({ ownerUid, water, pet, gift, note });
// Presentes que o Worker não aceitou (limite do dia ou item que ele não conhece): voltam para quem deu.
export const refusedGifts = (sent, accepted) => {
    const left = (Array.isArray(accepted) ? accepted : []).map(g => `${g.k}|${g.n}`);
    return sent.filter(g => { const i = left.indexOf(`${g.k}|${g.n}`); if (i < 0) return true; left.splice(i, 1); return false; });
};

// Quadrado que dá para regar com carinho: plantado e sem água.
export const canCareWater = t => !!(t && t.c && !t.w);
// Animal que ainda não ganhou carinho hoje.
export const canCarePet = (a, day) => !!(a && a.p !== day);

// Caixa de correio e placa de recados no save do dono.
export const cleanMail = raw => (Array.isArray(raw) ? raw : [])
    .filter(m => m && isGiftKey(m.k) && Number.isInteger(m.n) && m.n > 0)
    .map(m => ({ f: cleanName(m.f) || 'Seu amor', k: m.k, n: Math.min(RECANTO_GIFT_MAX, m.n), at: Number(m.at) || 0 }))
    .slice(0, RECANTO_MAIL_MAX);
export const cleanNotes = raw => (Array.isArray(raw) ? raw : [])
    .map(m => ({ f: cleanName(m?.f) || 'Seu amor', t: cleanNote(m?.t), at: Number(m?.at) || 0 }))
    .filter(m => m.t)
    .slice(0, RECANTO_NOTES_KEEP);

// Aplica no save do dono os lotes com seq maior que o último aplicado. Devolve o resumo.
// Cada lote: { seq, at, from, name, w: [{ k, c }], p: [{ n, s }], g: [{ k, n }], m: ['bilhete'] }.
export const applyVisits = (save, doc) => {
    const items = Array.isArray(doc?.items) ? doc.items : [];
    const last = Number.isInteger(save.visitSeq) ? save.visitSeq : 0;
    const out = { water: 0, pet: 0, gift: 0, note: 0, names: [] };
    let top = last;
    if (!Array.isArray(save.mail)) save.mail = [];
    if (!Array.isArray(save.notes)) save.notes = [];
    items.filter(b => Number.isInteger(b?.seq) && b.seq > last).sort((a, b) => a.seq - b.seq).forEach(b => {
        top = Math.max(top, b.seq);
        let did = false;
        const at = Number(b.at) || Date.now();
        const name = cleanName(b.name) || 'Seu amor';
        (Array.isArray(b.w) ? b.w : []).forEach(({ k, c } = {}) => {
            const t = save.tiles?.[k];
            // Só se o quadrado ainda tem a mesma planta e continua sem água.
            if (!canCareWater(t) || t.c !== c) return;
            t.w = at;
            t.h = 1;
            out.water++; did = true;
        });
        const day = recantoVisitDay(at);
        (Array.isArray(b.p) ? b.p : []).forEach(({ n, s } = {}) => {
            const a = (save.animals || []).find(x => x.n === n && x.s === s);
            if (!canCarePet(a, day)) return;
            a.h = Math.min(RECANTO_ANIMAL_HEARTS_MAX, animalHearts(a, day) + 1);
            a.p = day;
            out.pet++; did = true;
        });
        (Array.isArray(b.g) ? b.g : []).forEach(({ k, n } = {}) => {
            if (!isGiftKey(k) || !Number.isInteger(n) || n < 1) return;
            const q = Math.min(RECANTO_GIFT_MAX, n);
            // Caixa cheia: o presente vai direto para o inventário.
            if (save.mail.length >= RECANTO_MAIL_MAX) save.inv[k] = (save.inv[k] || 0) + q;
            else save.mail.push({ f: name, k, n: q, at });
            out.gift++; did = true;
        });
        (Array.isArray(b.m) ? b.m : []).forEach(text => {
            const t = cleanNote(text);
            if (!t) return;
            save.notes.unshift({ f: name, t, at });
            out.note++; did = true;
        });
        if (did && !out.names.includes(name)) out.names.push(name);
    });
    save.notes = save.notes.slice(0, RECANTO_NOTES_KEEP);
    save.visitSeq = top;
    return out;
};

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
// "regou 3 plantas com carinho, fez carinho em 2 animais e deixou 1 presente"
export const visitDoneText = r => {
    const parts = [];
    if (r.water) parts.push(`regou ${plural(r.water, 'planta', 'plantas')} com carinho`);
    if (r.pet) parts.push(`fez carinho em ${plural(r.pet, 'animal', 'animais')}`);
    if (r.gift) parts.push(`deixou ${plural(r.gift, 'presente', 'presentes')}`);
    if (r.note) parts.push(`escreveu ${plural(r.note, 'bilhete', 'bilhetes')}`);
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : (parts[0] || '');
};
export const visitSummaryText = r => {
    const done = visitDoneText(r);
    return done ? `💗 ${r.names.join(' e ') || 'Seu amor'} ${done}` : '';
};
