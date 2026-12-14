// Recanto do Elo · Akai Ville: andamento dos pedidos dos moradores (as falas estão em recanto-vila-falas.js).
// Cada morador faz um pedido por vez, na ordem da história dele, e no máximo um por dia (meia-noite de Brasília).
// No save, dentro do campo que já existia: vila.r[id] = { n: capítulo, s: 0 livre · 1 aceito · 2 falta contar, p: feito, k: item, g: quantos, d: dia do último }.
// A amizade (vila.f[id]) vai de 0 a 5 corações, em quartos: conversar dá 1/4 por dia, presente 1/4 ou 1/2, cada capítulo 1 inteiro.

import { RECANTO_CROPS, recantoSeedsForSeason } from './recanto.js';
import { RECANTO_PRODUCTS } from './recanto-animals.js';
import { ACT_LABELS, VILLAGER_LINES } from './recanto-vila-falas.js';

export const VILA_HEARTS = { talk: 0.25, like: 0.25, love: 0.5, story: 1, again: 0.5 };

const NAMES = {
    wheat: ['maço de trigo', 'maços de trigo'], berries: ['amora', 'amoras'], rice: ['punhado de arroz', 'punhados de arroz'], lettuce: ['pé de alface', 'pés de alface'],
    carrot: ['cenoura', 'cenouras'], tomato: ['tomate', 'tomates'], corn: ['espiga de milho', 'espigas de milho'], watermelon: ['melancia', 'melancias'],
    beet: ['beterraba', 'beterrabas'], pumpkin: ['abóbora', 'abóboras'], mushroom: ['cogumelo', 'cogumelos'], egg: ['ovo', 'ovos']
};
export const vilaItem = key => { const [kind, id] = String(key).split(':'); return (kind === 'crop' ? RECANTO_CROPS : kind === 'prod' ? RECANTO_PRODUCTS : {})[id] || null; };
export const vilaAmount = (key, n) => `${n} ${NAMES[key.split(':')[1]]?.[n === 1 ? 0 : 1] || vilaItem(key)?.name.toLowerCase() || ''}`;

const whole = (v, max) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Math.floor(Number(v)))) : 0);
export const cleanMission = raw => {
    const r = raw && typeof raw === 'object' ? raw : {}; // antes era um número (a semana do último pedido)
    const s = whole(r.s, 2), k = s && vilaItem(r.k) ? r.k : '';
    return { n: whole(r.n, 9999), s, p: whole(r.p, 999), k, g: whole(r.g, 99), d: Number.isFinite(Number(r.d)) && r.d !== null && r.d !== undefined ? Math.max(-1, Math.floor(Number(r.d))) : -1 };
};

const IDS = Object.keys(VILLAGER_LINES);
const seasonCrop = (season, turn, slow = true) => {
    const all = recantoSeedsForSeason(season), list = all.filter(id => RECANTO_CROPS[id].starter !== slow);
    return (list.length ? list : all)[turn % (list.length || all.length)];
};
const capitulo = (id, n) => { const { missions, again } = VILLAGER_LINES[id]; return n < missions.length ? { ...missions[n], story: n + 1 } : { type: 'bring', key: 'season', title: 'Uma mãozinha', ...again[(n - missions.length) % again.length], story: 0, easy: (n - missions.length) % 2 === 0 }; };

// O pedido do momento de um morador. now = { season, day, animals: tem galinha?, have(key) }.
// state: rest (já ajudou hoje), new, active, ready (dá para concluir agora).
export const villagerMission = (id, state, { season, day, animals = false, have = () => 0 }) => {
    const st = cleanMission(state), def = capitulo(id, st.n), who = IDS.indexOf(id);
    let key = '', goal = def.n || 1;
    if (def.type === 'bring') {
        if (st.s && st.k) { key = st.k; goal = st.g || 1; }
        else if (def.key === 'season') {
            const crop = RECANTO_CROPS[seasonCrop(season, st.n + who, !def.easy)];
            key = `crop:${crop.id}`; goal = crop.sellPrice <= 15 ? 8 : crop.sellPrice <= 45 ? 4 : crop.sellPrice <= 100 ? 3 : 2;
        } else if (def.other && !animals) { key = def.other; goal = def.otherN; } else key = def.key;
    }
    const item = key && vilaItem(key), done = def.type === 'bring' ? Math.min(goal, have(key)) : def.type === 'do' ? Math.min(goal, st.p) : st.s === 2 ? 1 : 0;
    const what = item ? vilaAmount(key, goal) : '';
    const seed = def.seeds ? seasonCrop(season, st.n + who) : '';
    return {
        id, chapter: def.story, title: def.title, type: def.type, act: def.act || '', to: def.to || '', thing: def.thing || '', key, goal, done, lines: def,
        icon: item?.emoji || def.icon || { water: '💧', till: '⛏️', harvest: '🧺', eat: '😋', fish: '🎣', play: '🎲' }[def.act],
        label: item ? what[0].toUpperCase() + what.slice(1) : def.type === 'do' ? ACT_LABELS[def.act](goal) : '', // na entrega, quem desenha sabe o nome de quem recebe
        fill: text => text.replaceAll('{n}', goal === 1 ? 'uma' : goal).replaceAll('{item}', what),
        reward: { coins: def.coins || Math.max(60, Math.round(goal * (item?.sellPrice || 0) * 1.5 / 5) * 5), hearts: def.story ? VILA_HEARTS.story : VILA_HEARTS.again, seed, seeds: def.seeds || 0 },
        state: !st.s ? (st.d === day ? 'rest' : 'new') : done >= goal ? 'ready' : 'active'
    };
};

// ---------- O que muda no save (v = campo vila já limpo) ----------
export const acceptMission = (v, mission) => { const st = v.r[mission.id]; v.r[mission.id] = { ...st, s: 1, p: 0, k: mission.key, g: mission.goal }; };
export const finishMission = (v, mission, day) => {
    const st = v.r[mission.id];
    v.r[mission.id] = { n: st.n + 1, s: 0, p: 0, k: '', g: 0, d: day };
    addHearts(v, mission.id, mission.reward.hearts);
};
// Quem mandou algo para esta pessoa e ainda não foi entregue.
export const parcelsFor = (v, id) => IDS.filter(from => from !== id && v.r[from].s === 1 && capitulo(from, v.r[from].n).to === id);
export const deliverParcel = (v, from) => { v.r[from] = { ...v.r[from], s: 2 }; };
// Algo aconteceu na fazenda ou na vila (regar, pescar…). Devolve quem teve o pedido concluído agora.
export const trackMissions = (v, act, n = 1) => IDS.filter(id => {
    const st = v.r[id], def = capitulo(id, st.n);
    if (st.s !== 1 || def.type !== 'do' || def.act !== act || st.p >= def.n) return false;
    v.r[id] = { ...st, p: Math.min(def.n, st.p + n) };
    return v.r[id].p >= def.n;
});
export const addHearts = (v, id, amount) => { v.f[id] = Math.min(5, Math.round(((v.f[id] || 0) + amount) * 4) / 4); };
