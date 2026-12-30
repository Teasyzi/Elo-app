// O segredo do Recanto, capítulo 1: a porta na árvore, o bilhete rasgado em dois, os pedidos do Nó, a surpresa do dia e os avisos.
// O jogo e o Worker usam estas mesmas regras. O avanço é do casal e só o Worker grava (recanto/segredo, ver secretId):
//   { half: { uid: hora }, first: uid, cora, open, asked: { uid: 0 ou 1 }, gifts: { pao, peixe, fio: { uid: hora } }, awake, end, day, called }
// O que cada pessoa já viu na tela fica na fazenda dela (stats.seg, src/recanto/segredo.js).

import { DAY_MS, RECANTO_CROPS, RECANTO_ORDER_TZ_MS, recantoOrderDay } from './recanto.js';
import { RECANTO_ADUBO } from './recanto-farm.js';
import { soilBoost } from './recanto-perks.js';
import { seeded, shuffle } from './recanto-vila.js';
import { RECANTO_CARE_BOOST } from './recanto-visits.js';

export const SECRET_SIGNS = ['🐟', '🌙', '🌾'];
export const SECRET_GIFTS = ['pao', 'peixe', 'fio'];
export const SURPRISES = ['garrafa', 'galinha', 'estrela'];
export const SURPRISE_SPOTS = 3;      // cada surpresa tem três lugares na fazenda
export const NOTICES_A_DAY = 2;
const QUIET_FROM = 22, QUIET_TO = 8;  // nenhum aviso nestas horas, em Brasília
const HOUR = DAY_MS / 24;

export class SecretError extends Error {
    constructor(message, code) { super(message); this.code = code; }
}
const refuse = (message, code) => { throw new SecretError(message, code); };

// Onde o avanço fica. Sem par, a pessoa joga com o documento dela.
export const secretId = ({ uid, coupleId, partner }) => (coupleId && partner
    ? { id: coupleId, path: ['relationships', coupleId, 'recanto', 'segredo'] }
    : { id: uid, path: ['userProfiles', uid, 'recanto', 'segredo'] });

// ---------- Senha e bilhete ----------
const hash = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
export const codeOf = id => {
    const rand = seeded(hash(`segredo:${id}`)), numbers = shuffle([1, 2, 3, 4], rand);
    return shuffle(SECRET_SIGNS, rand).map((sign, i) => ({ sign, n: numbers[i] }));
};
// Quem achou primeiro tem a ordem dos desenhos; o outro tem os números.
export const knownHalf = (state, uid) => (!state?.half[uid] ? '' : state.first === uid ? 'ordem' : 'numeros');
export const wholeNote = state => !!state && (state.cora > 0 || Object.keys(state.half).length > 1);
const partnerOf = (users, uid) => Object.keys(users).find(id => id !== uid) || '';
// A Cora, da vila, acha a outra metade: na hora para quem está sem par, e depois de um dia para quem espera.
export const coraHasHalf = (state, uid, users, now) => !!state?.half[uid] && !wholeNote(state)
    && (!partnerOf(users, uid) || now - state.half[uid] >= DAY_MS);

// ---------- Bater na porta ----------
// n batidas seguidas, uma pausa. progress: { step: quantos já acertou, miss: erros }.
const TIMES = ['', 'uma batida', 'duas batidas', 'três batidas', 'quatro batidas'];
export function knock(code, { step = 0, miss = 0 } = {}, n) {
    if (n === code[step].n) return { step: step + 1, miss, hint: '', result: step + 1 === code.length ? 'aberta' : 'certo' };
    return { step: 0, miss: miss + 1, result: 'errado', hint: miss ? `Comece pelo ${code[0].sign}: ${TIMES[code[0].n]} e espere.` : '' };
}

// ---------- Estado do casal ----------
const when = value => (Number.isFinite(value) && value > 0 ? value : 0);
const plain = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const times = value => Object.fromEntries(Object.entries(plain(value)).filter(([, at]) => when(at)));
const made = value => (typeof value?.by === 'string' && when(value.at) ? { by: value.by, at: value.at } : null);
export const cleanSecret = raw => {
    const s = plain(raw), gifts = plain(s.gifts), half = times(s.half);
    return {
        half, first: half[s.first] ? s.first : Object.keys(half).sort((a, b) => half[a] - half[b])[0] || '',
        cora: when(s.cora), open: made(s.open),
        asked: Object.fromEntries(Object.entries(plain(s.asked)).filter(([, pick]) => pick === 0 || pick === 1)),
        gifts: { pao: made(gifts.pao), peixe: made(gifts.peixe), fio: times(gifts.fio) },
        awake: when(s.awake), end: made(s.end),
        day: Number.isInteger(s.day?.d) ? { d: s.day.d, by: String(s.day.by || ''), left: String(s.day.left || '') } : null,
        called: times(s.called), at: when(s.at)
    };
};

// Se o par puxou o fio há mais de um dia e ninguém respondeu, a mesma pessoa pode puxar pelos dois.
export const canPullForPartner = (state, uid, users, now) => {
    const partner = partnerOf(users, uid), mine = state?.gifts.fio[uid];
    return !!partner && !!mine && !state.gifts.fio[partner] && now - mine >= DAY_MS;
};
export const threadDone = (state, users) => Object.keys(state.gifts.fio).length >= Math.min(2, Object.keys(users).length);

const firstName = person => String(person?.name || '').trim().split(/\s+/)[0].slice(0, 20) || 'Seu amor';

// Um passo do segredo. Devolve o estado novo e o aviso para o par (ou null). O que já foi feito não muda nem avisa de novo.
export function secretStep(raw, { step, uid, users, id, now, code, pick, gift, did }) {
    if (!users[uid]) refuse('Você não faz parte deste Elo.', 'forbidden');
    const state = cleanSecret(raw), partner = partnerOf(users, uid), me = firstName(users[uid]);
    const tell = (title, body) => (partner ? { to: partner, kind: 'segredo', title, body } : null);
    const day = recantoOrderDay(now);
    let notice = null;

    if (step === 'achar') {
        if (!state.half[uid]) {
            state.half[uid] = now;
            state.first ||= uid;
            state.at ||= now;
            if (state.first !== uid && !state.open) notice = tell(`${me} achou a outra metade`, 'Agora vocês podem abrir a porta da árvore.');
        }
    } else if (step === 'chamar') {
        if (!partner) refuse('Você ainda não tem par neste Elo.', 'no_partner');
        if (!state.half[uid]) refuse('Ache a sua metade do bilhete primeiro.', 'no_half');
        if (state.half[partner]) refuse('A outra metade já foi achada.', 'already');
        if (recantoOrderDay(state.called[uid] || 0) !== day) {
            state.called[uid] = now;
            notice = tell(`${me} achou um bilhete rasgado`, 'A outra metade está na sua fazenda.');
        }
    } else if (step === 'cora') {
        if (!wholeNote(state)) {
            if (!coraHasHalf(state, uid, users, now)) refuse('A Cora ainda não achou nada.', 'too_soon');
            state.cora = now;
        }
    } else if (step === 'abrir') {
        if (!state.open) {
            if (!wholeNote(state)) refuse('Falta metade do bilhete.', 'half_note');
            if (!Array.isArray(code) || codeOf(id).some((c, i) => c.n !== code[i])) refuse('A porta não abriu com essas batidas.', 'wrong_code');
            state.open = { by: uid, at: now };
            notice = tell(`${me} abriu a porta da árvore`, 'Tem alguém lá dentro esperando vocês dois.');
        }
    } else if (step === 'perguntar') {
        if (!state.open) refuse('A porta ainda está fechada.', 'closed');
        if (pick !== 0 && pick !== 1) refuse('Pergunta inválida.', 'invalid');
        // Cada um faz uma das duas perguntas: a segunda pessoa fica com a que sobrou.
        state.asked[uid] ??= partner && state.asked[partner] !== undefined ? 1 - state.asked[partner] : pick;
    } else if (step === 'pedido') {
        if (!state.open) refuse('A porta ainda está fechada.', 'closed');
        if (!SECRET_GIFTS.includes(gift)) refuse('Pedido inválido.', 'invalid');
        if (gift !== 'fio') state.gifts[gift] ||= { by: uid, at: now };
        else if (canPullForPartner(state, uid, users, now)) state.gifts.fio[partner] = now;
        else state.gifts.fio[uid] ||= now;
        if (!state.awake && state.gifts.pao && state.gifts.peixe && threadDone(state, users)) {
            state.awake = now;
            notice = tell('A árvore acordou', 'Venha ver o que tem lá dentro.');
        }
    } else if (step === 'fim') {
        if (!state.awake) refuse('A árvore ainda está dormindo.', 'asleep');
        state.end ||= { by: uid, at: now };
    } else if (step === 'surpresa') {
        if (did !== 'pegar' && did !== 'deixar') refuse('Escolha inválida.', 'invalid');
        if (!surpriseFor(state, id, day)) refuse('Hoje ainda não tem surpresa.', 'no_surprise');
        if (did === 'deixar' && !partner) refuse('Você ainda não tem par neste Elo.', 'no_partner');
        const today = state.day?.d === day ? state.day : { d: day, by: '', left: '' };
        if (today.by) refuse('A surpresa de hoje já foi pega.', 'taken');
        if (did === 'pegar') today.by = uid;
        else if (!today.left) {
            today.left = uid;
            notice = tell(`${me} deixou uma surpresa para você`, 'Ela está na fazenda só até o fim do dia.');
        }
        state.day = today;
    } else refuse('Passo desconhecido.', 'invalid');
    return { state, notice };
}

// "Beto assou hoje cedo", "Ana pescou às 14:20", "Beto assou ontem".
export const doneWhen = (name, verb, at, now) => {
    const days = recantoOrderDay(now) - recantoOrderDay(at), clock = new Date(at + RECANTO_ORDER_TZ_MS), two = n => String(n).padStart(2, '0');
    const time = days > 1 ? `há ${days} dias` : days === 1 ? 'ontem' : now - at < 5 * 60000 ? 'agora há pouco'
        : clock.getUTCHours() < 9 ? 'hoje cedo' : `às ${two(clock.getUTCHours())}:${two(clock.getUTCMinutes())}`;
    return `${name} ${verb} ${time}`;
};

// ---------- Surpresa do dia ----------
// Uma por dia, a mesma para os dois, a partir do dia seguinte ao do primeiro bilhete. Dois dias seguidos nunca repetem.
export const surpriseFor = (state, id, day) => {
    if (!state?.at || day <= recantoOrderDay(state.at)) return null;
    const turn = day + hash(`surpresa:${id}`) % 1000;
    return { kind: SURPRISES[turn % SURPRISES.length], spot: Math.floor(turn / SURPRISES.length) % SURPRISE_SPOTS, seed: turn };
};

// ---------- Avisos ----------
// Quando mandar um aviso que nasceu agora: na hora, ou às 8h se for de noite.
export const noticeTime = now => {
    const local = now + RECANTO_ORDER_TZ_MS, start = Math.floor(local / DAY_MS) * DAY_MS, hour = (local - start) / HOUR;
    if (hour >= QUIET_TO && hour < QUIET_FROM) return now;
    return start + (hour < QUIET_TO ? 0 : DAY_MS) + QUIET_TO * HOUR - RECANTO_ORDER_TZ_MS;
};
// Conta mais um aviso no dia da pessoa. null: já chegaram os do dia.
export const takeNotice = (log, now) => {
    const d = recantoOrderDay(now), n = log?.d === d ? log.n : 0;
    return n >= NOTICES_A_DAY ? null : { d, n: n + 1 };
};

// Quando a plantação inteira fica pronta. Planta sem água não cresce: enquanto houver uma, não há o que avisar.
export function harvestReady(farm, now) {
    const planted = Object.values(farm?.tiles || {}).filter(tile => RECANTO_CROPS[tile?.c]);
    if (!planted.length || planted.some(tile => !(tile.w > 0))) return null;
    const crops = {}, soil = soilBoost(farm);
    let at = now;
    for (const tile of planted) {
        const speed = (tile.f === 1 ? RECANTO_ADUBO.boost : 1) * (tile.h ? RECANTO_CARE_BOOST : 1) * soil;
        at = Math.max(at, Math.ceil(tile.w + RECANTO_CROPS[tile.c].growMs / speed));
        crops[tile.c] = (crops[tile.c] || 0) + 1;
    }
    return { at, crops, n: planted.length };
}
export const cropCount = (id, n) => { const name = RECANTO_CROPS[id].name.toLowerCase(); return `${n} ${n > 1 ? name + (/z$/.test(name) ? 'es' : 's') : name}`; };
export const harvestNotice = ({ crops, n }) => {
    const ids = Object.keys(crops);
    return { kind: 'colheita', title: 'Sua colheita está pronta', body: `${ids.length === 1 ? cropCount(ids[0], n) : `${n} plantas`} esperando por você.` };
};
