// Recanto do Elo · Akai Ville: o que fazer com os peixes. Oferta do dia na feira, o peixe que a Nami quer ver, a encomenda de
// peixe do mural e o preferido de cada morador. Tudo sai do dia ou da semana, igual para todo mundo, como o resto da vila.
// O andamento fica em chaves "item:" do inventário, um número cada: as Rules não mudam e as versões antigas guardam sem conhecer.

import { RECANTO_CROPS } from './recanto.js';
import { productInfo } from './recanto-animals.js';
import { RECANTO_CATCH, RECANTO_FISH, catchList, catchTotal, fishKey, fishLives, readCatch, takeCatch } from './recanto-fishing.js';
import { seeded, shuffle } from './recanto-vila.js';

const byId = id => RECANTO_CATCH.find(fish => fish.id === id);
const weekOf = day => Math.floor((day + 3) / 7), weekday = day => (day + 3) % 7; // a semana vira na segunda, com o mural e a estação
// O que dá para pescar na estação, de dia ou de noite. O lendário fica de fora.
const ofSeason = season => RECANTO_FISH.filter(fish => fish.id !== 'pirarucu' && [true, false].some(night => fishLives(fish, { night, season, place: 'vila' })));

// ---------- Feira ----------
// Uma lista embaralhada por semana, um passo por dia: o peixe do dia não repete na mesma semana.
const weekList = week => shuffle(ofSeason(week % 4), seeded(week * 48271 + 11));
export const fishDeals = day => {
    const week = weekOf(day), list = weekList(week), i = weekday(day), n = list.length;
    if (list[0].id === weekList(week - 1)[6].id) [list[0], list[1]] = [list[1], list[0]]; // nem de domingo para segunda
    return { [list[i % n].id]: 1.5, [list[(i + 3) % n].id]: 1.25, [list[(i + 5) % n].id]: 0.8 };
};
export const dayFish = day => byId(Object.keys(fishDeals(day))[0]);
// O que a barraca mostra no gelo: os peixes da lousa, de um tamanho que cabe na caixa. n: quantos cabem.
export const stallFish = day => Object.keys(fishDeals(day)).map(id => {
    const { model, size: [low, high] } = byId(id), cm = Math.min(Math.round((low + high) / 2), Math.max(52, low + 1));
    return { id, model, cm, n: cm < 28 ? 4 : cm < 48 ? 3 : 2 };
});
// Quanto a feira paga por n peixes. Cada um vale pelo tamanho; boost: a melhoria Boa de conversa.
export const feiraFishTotal = (inv, id, n, day, boost = 1) => Math.round(catchTotal(inv, id, n) * (fishDeals(day)[id] || 1) * boost);

// ---------- Pedido da Nami ----------
// Um por dia, pelo tamanho. Ela só quer ver: o peixe continua no cesto. Vale o que for pescado depois de aceitar.
const NAMI_FISH = ['lambari', 'acara', 'tilapia', 'traira', 'carpa', 'piau', 'bagre'];
export const NAMI_HEARTS = 0.25;
export const namiFish = day => {
    const week = weekOf(day), list = shuffle(ofSeason(week % 4).filter(fish => NAMI_FISH.includes(fish.id)), seeded(week * 69621 + 43));
    const { id, name, size: [low, high], prize } = list[weekday(day) % list.length];
    return { id, name, cm: Math.round((low + (high - low) * 0.4) / 5) * 5, coins: 40 + 2 * prize, worms: 3 };
};
// passo + 4 × (tamanho pescado + 256 × dia do pedido)
export const NAMI_KEY = 'item:pedido_nami';
const STEPS = ['new', 'active', 'caught', 'done'];
const loadNami = inv => { const all = Math.max(0, Math.floor(Number(inv?.[NAMI_KEY]) || 0)), rest = Math.floor(all / 4); return { step: all % 4, cm: rest % 256, day: Math.floor(rest / 256) }; };
const saveNami = (inv, { step, cm, day }) => { inv[NAMI_KEY] = step + 4 * (cm + 256 * day); };
// O pedido de hoje. Quem já pescou o de ontem ainda pode mostrar; quem só aceitou recebe outro.
export const readNami = (inv, today) => {
    const { step, cm, day } = loadNami(inv), now = STEPS[step];
    if (now === 'caught' || (step && day === today)) return { step: now, cm, order: namiFish(day) };
    return { step: 'new', cm: 0, order: namiFish(today) };
};
export const acceptNami = (inv, today) => saveNami(inv, { step: 1, cm: 0, day: today });
export const finishNami = inv => {
    const now = loadNami(inv);
    if (STEPS[now.step] !== 'caught') return null;
    saveNami(inv, { ...now, step: 3 });
    return namiFish(now.day);
};
// Um peixe acabou de sair da água (done: o que addCatch devolveu). O que a ficha dele conta:
// nami: 'yes' serve para o pedido, 'small' é o peixe certo no tamanho errado (want: o tamanho). feira: quanto ela paga hoje, se for mais.
export const fishNews = (inv, got, done, today, boost = 1) => {
    if (!done.worth) return { nami: '', want: 0, feira: 0 }; // voltou para o lago
    const { step, order } = readNami(inv, today), asked = step === 'active' && order.id === got.id, deal = fishDeals(today)[got.id] || 1;
    if (asked && got.cm >= order.cm) saveNami(inv, { step: 2, cm: got.cm, day: today });
    return { nami: !asked ? '' : got.cm >= order.cm ? 'yes' : 'small', want: asked ? order.cm : 0, feira: deal > 1 ? Math.round(done.worth * deal * boost) : 0 };
};

// ---------- Encomenda do mural ----------
// O quarto papel da semana: paga o triplo do que a caixa pagaria pelos mesmos peixes.
const GOALS = { lambari: 8, acara: 6, tilapia: 5, traira: 4, carpa: 4, dourado: 3, piau: 4 };
export const muralFish = week => {
    const { id, name, prize } = shuffle(ofSeason(week % 4).filter(fish => GOALS[fish.id]), seeded(week * 7907 + 91))[0], goal = GOALS[id];
    return { id, key: fishKey(id), name, goal, reward: Math.round(goal * prize * 3 / 10) * 10 };
};
// pago (0 ou 1) + 2 × (entregues + 64 × semana)
export const MURAL_FISH_KEY = 'item:mural_peixe';
export const readMuralFish = (inv, week) => {
    const all = Math.max(0, Math.floor(Number(inv?.[MURAL_FISH_KEY]) || 0)), rest = Math.floor(all / 2);
    return Math.floor(rest / 64) === week ? { given: rest % 64, paid: all % 2 === 1 } : { given: 0, paid: false };
};
const saveMuralFish = (inv, week, { given, paid }) => { inv[MURAL_FISH_KEY] = Number(paid) + 2 * (given + 64 * week); };
// Entrega o que tem e ainda falta. Devolve quantos foram.
export const giveMuralFish = (inv, week) => {
    const { id, goal } = muralFish(week), now = readMuralFish(inv, week), n = now.paid ? 0 : Math.min(readCatch(inv, id).n, goal - now.given);
    if (n <= 0) return 0;
    takeCatch(inv, id, n); saveMuralFish(inv, week, { ...now, given: now.given + n });
    return n;
};
export const claimMuralFish = (inv, week) => {
    const { goal, reward } = muralFish(week), now = readMuralFish(inv, week);
    if (now.paid || now.given < goal) return 0;
    saveMuralFish(inv, week, { ...now, paid: true });
    return reward;
};

// ---------- Presentes para os moradores ----------
export const FISH_LIKES = { lina: ['acara', 'concha'], teo: ['tilapia'], nami: ['carpa'], ivo: ['lambari', 'bota'], cora: ['traira', 'concha'] };
// O que dá para oferecer: primeiro os preferidos, depois os peixes mais baratos, para ninguém dar um pintado sem querer.
// A bota velha fica no fim, recusada: só o Ivo aceita. likes: as colheitas de que a pessoa gosta.
export const giftList = (inv, who, likes) => {
    const fish = catchList(inv).map(({ id, name, n, sum }) => ({ key: fishKey(id), fish: id, name, n, worth: sum / n, love: FISH_LIKES[who].includes(id), refused: id === 'bota' && who !== 'ivo' }));
    const farm = Object.keys(inv || {}).filter(key => /^(crop|prod):/.test(key) && inv[key] > 0).flatMap(key => {
        const info = key.startsWith('prod:') ? productInfo(key) : RECANTO_CROPS[key.slice(5)];
        return info ? [{ key, fish: '', name: info.name, emoji: info.emoji, n: inv[key], worth: info.sellPrice, love: likes.includes(key), refused: false }] : [];
    });
    const all = [...fish, ...farm].sort((a, b) => b.love - a.love || !!b.fish - !!a.fish || a.worth - b.worth);
    return [...all.filter(gift => !gift.refused).slice(0, 4), ...all.filter(gift => gift.refused)];
};
