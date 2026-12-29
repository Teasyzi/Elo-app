// Venda dos peixes: feira do dia, pedido da Nami, presentes, encomenda do mural e o peixe dado para o par.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RECANTO_CATCH, RECANTO_FISH, addCatch, catchTotal, cleanCatch, fishKey, fishLives, fishValue, giveCatch, readCatch } from '../shared/recanto-fishing.js';
import {
    FISH_LIKES, MURAL_FISH_KEY, NAMI_KEY, acceptNami, claimMuralFish, feiraFishTotal, finishNami, dayFish, fishDeals, fishNews, giftList, giveMuralFish, muralFish, namiFish, NAMI_HEARTS, readMuralFish, readNami, stallFish
} from '../shared/recanto-peixaria.js';
import { FISH_GIFT_LINES, NAMI_FISH_LINES } from '../shared/recanto-vila-falas.js';
import { feiraBoost } from '../shared/recanto-perks.js';
import { RECANTO_VILLAGERS, recantoFeiraDay, recantoFeiraPrice, recantoMuralOrders, recantoMuralWeek } from '../shared/recanto-vila.js';
import { migrateFarmState, newFarmState } from '../src/recanto/farm-model.js';
import { catchCard, giftCard, tacklePages } from '../src/recanto/fishing-ui.js';
import { saleHints } from '../src/recanto/sale-box.js';
import { createFeira, feiraRows } from '../src/recanto/vila-feira.js';
import { createFishTalk, giftReply } from '../src/recanto/vila-peixes.js';

const DAY = 20816, WEEK = Math.floor((DAY + 3) / 7), days = n => Array.from({ length: n }, (_, i) => DAY + i);
const byId = id => RECANTO_CATCH.find(f => f.id === id);
const sized = (id, grow) => { const f = byId(id); return { id, name: f.name, model: f.model, grow, cm: f.size ? Math.round(f.size[0] + (f.size[1] - f.size[0]) * grow) : 0 }; };
const basket = list => { const inv = {}; list.forEach(([id, grow = 0.5]) => addCatch(inv, sized(id, grow))); return inv; };
const lives = (id, season) => [true, false].some(night => fishLives(byId(id), { night, season, place: 'vila' }));

// ---------- Feira ----------
test('a semana da peixaria é a mesma do mural e da estação', () => {
    for (let i = 0; i < 40; i++) { const now = 1798484000000 + i * 13 * 3600e3; assert.equal(Math.floor((recantoFeiraDay(now) + 3) / 7), recantoMuralWeek(now)); }
});

test('todo dia: um peixe a +50%, outro a +25% e um a −20%, todos da estação', () => {
    for (const day of days(400)) {
        const deals = Object.entries(fishDeals(day));
        assert.deepEqual(deals.map(([, m]) => m), [1.5, 1.25, 0.8]);
        deals.forEach(([id]) => assert.ok(id !== 'pirarucu' && lives(id, Math.floor((day + 3) / 7) % 4), `${id} no dia ${day}`));
        assert.deepEqual(fishDeals(day), fishDeals(day));
    }
});

test('o peixe do dia não repete na mesma semana nem de um domingo para a segunda', () => {
    const star = day => Object.keys(fishDeals(day))[0], monday = WEEK * 7 - 3;
    for (let w = 0; w < 80; w++) {
        const week = Array.from({ length: 7 }, (_, i) => star(monday + w * 7 + i));
        assert.equal(new Set(week).size, 7, week.join());
        assert.notEqual(star(monday + w * 7 - 1), week[0]);
    }
});

test('a feira paga o valor dos peixes com a oferta do dia e a melhoria', () => {
    const [up, second, down] = Object.keys(fishDeals(DAY)), other = RECANTO_FISH.find(f => ![up, second, down].includes(f.id)).id;
    const inv = basket([[up, 0.1], [up, 0.9], [second], [down], [other]]);
    assert.equal(feiraFishTotal(inv, up, 2, DAY), Math.round(readCatch(inv, up).sum * 1.5));
    assert.equal(feiraFishTotal(inv, up, 1, DAY), Math.round(catchTotal(inv, up, 1) * 1.5));
    assert.equal(feiraFishTotal(inv, down, 1, DAY), Math.round(readCatch(inv, down).sum * 0.8));
    assert.equal(feiraFishTotal(inv, other, 1, DAY), readCatch(inv, other).sum);
    assert.equal(feiraFishTotal(inv, up, 2, DAY, 1.1), Math.round(readCatch(inv, up).sum * 1.5 * 1.1));
    addCatch(inv, { id: 'bota', cm: 0, grow: 0.5 });
    assert.equal(feiraFishTotal(inv, 'bota', 1, DAY), fishValue({ id: 'bota', grow: 0.5 }));
});

// ---------- Pedido da Nami ----------
test('a Nami pede um peixe da estação, num tamanho que dá para pescar, sem repetir no dia seguinte', () => {
    let last = '';
    for (const day of days(400)) {
        const o = namiFish(day), [a, b] = byId(o.id).size;
        assert.ok(lives(o.id, Math.floor((day + 3) / 7) % 4), `${o.id} no dia ${day}`);
        assert.ok(o.cm % 5 === 0 && o.cm > a && o.cm < a + (b - a) * 0.6, `${o.id} ${o.cm}`);
        assert.equal(o.coins, 40 + 2 * byId(o.id).prize); assert.equal(o.worms, 3);
        assert.ok(NAMI_FISH_LINES[o.id], `falta a fala de ${o.id}`);
        if (Math.floor((day + 3) / 7) === Math.floor((day + 2) / 7)) assert.notEqual(o.id, last);
        last = o.id;
    }
});

test('só conta o peixe pescado depois de aceitar, e no tamanho pedido', () => {
    const inv = {}, order = namiFish(DAY), [a, b] = byId(order.id).size, small = sized(order.id, 0), big = sized(order.id, 0.9);
    const caught = got => fishNews(inv, got, addCatch(inv, got), DAY).nami;
    assert.ok(small.cm < order.cm && big.cm >= order.cm, `${a} ${b}`);
    assert.equal(readNami(inv, DAY).step, 'new');
    assert.equal(caught(big), ''); assert.equal(readNami(inv, DAY).step, 'new');
    acceptNami(inv, DAY);
    assert.deepEqual([readNami(inv, DAY).step, readNami(inv, DAY).order], ['active', order]);
    assert.equal(caught(sized(order.id === 'dourado' ? 'truta' : 'dourado', 1)), '');
    assert.equal(caught(small), 'small'); assert.equal(readNami(inv, DAY).step, 'active');
    assert.equal(caught(big), 'yes');
    assert.deepEqual([readNami(inv, DAY).step, readNami(inv, DAY).cm], ['caught', big.cm]);
    assert.equal(caught(big), '', 'já tem o que mostrar');
    const before = readCatch(inv, order.id).n;
    assert.deepEqual(finishNami(inv), order);
    assert.equal(readNami(inv, DAY).step, 'done');
    assert.equal(readCatch(inv, order.id).n, before, 'o peixe continua no cesto');
    assert.equal(finishNami(inv), null, 'não paga duas vezes');
    assert.equal(readNami(inv, DAY + 1).step, 'new');
});

test('o peixe devolvido ao lago não serve para a Nami', () => {
    const inv = {}, order = namiFish(DAY), big = sized(order.id, 1);
    acceptNami(inv, DAY);
    assert.equal(fishNews(inv, big, addCatch(inv, big, { free: true }), DAY).nami, '');
    assert.equal(readNami(inv, DAY).step, 'active');
});

test('virou o dia: quem só aceitou recebe outro pedido; quem já pescou ainda mostra', () => {
    const inv = {}, order = namiFish(DAY), big = sized(order.id, 1);
    acceptNami(inv, DAY);
    assert.equal(readNami(inv, DAY + 1).step, 'new');
    assert.deepEqual(readNami(inv, DAY + 1).order, namiFish(DAY + 1));
    fishNews(inv, big, addCatch(inv, big), DAY);
    assert.deepEqual([readNami(inv, DAY + 1).step, readNami(inv, DAY + 1).order], ['caught', order]);
    assert.deepEqual(finishNami(inv), order);
    assert.equal(readNami(inv, DAY + 1).step, 'new');
});

test('a ficha avisa quando a feira paga mais por aquele peixe', () => {
    const [up, second, down] = Object.keys(fishDeals(DAY)), inv = {};
    const news = (id, options) => { const got = sized(id, 0.5); return fishNews(inv, got, addCatch(inv, got, options), DAY, 1.1).feira; };
    assert.equal(news(up), Math.round(fishValue({ id: up, grow: 0.5 }) * 1.5 * 1.1));
    assert.ok(news(second) > 0);
    assert.equal(news(down), 0);
    assert.equal(news(up, { free: true }), 0);
});

// ---------- Mural ----------
test('a encomenda de peixe da semana dá para pescar e paga o triplo da caixa', () => {
    for (let w = WEEK; w < WEEK + 60; w++) {
        const o = muralFish(w), { prize } = byId(o.id);
        assert.ok(lives(o.id, w % 4) && !byId(o.id).when?.night && o.goal >= 3 && o.goal <= 8);
        assert.ok(Math.abs(o.reward - o.goal * prize * 3) <= 5 && o.reward % 10 === 0, `${o.goal} ${o.id}: ${o.reward}`);
        assert.equal(o.key, fishKey(o.id));
    }
});

test('a encomenda de peixe é entregue aos poucos, paga uma vez e zera na outra semana', () => {
    const o = muralFish(WEEK), inv = basket([[o.id], [o.id]]);
    assert.equal(giveMuralFish({}, WEEK), 0);
    assert.equal(giveMuralFish(inv, WEEK), 2);
    assert.deepEqual(readMuralFish(inv, WEEK), { given: 2, paid: false });
    assert.equal(readCatch(inv, o.id).n, 0);
    assert.equal(claimMuralFish(inv, WEEK), 0);
    for (let k = 0; k < 9; k++) addCatch(inv, sized(o.id, 0.5));
    assert.equal(giveMuralFish(inv, WEEK), o.goal - 2);
    assert.equal(readCatch(inv, o.id).n, 9 - (o.goal - 2), 'não leva peixe a mais');
    assert.equal(claimMuralFish(inv, WEEK), o.reward);
    assert.equal(claimMuralFish(inv, WEEK), 0);
    assert.equal(giveMuralFish(inv, WEEK), 0);
    assert.deepEqual(readMuralFish(inv, WEEK), { given: o.goal, paid: true });
    assert.deepEqual(readMuralFish(inv, WEEK + 1), { given: 0, paid: false });
});

// ---------- Presentes ----------
test('cada morador tem o seu peixe preferido, com fala para tudo o que pode receber', () => {
    const MOODS = ['', 'wave', 'yes', 'no', 'happy'];
    const check = line => { const [mood, text] = Array.isArray(line) ? line : ['', line]; assert.ok(MOODS.includes(mood) && text.trim() && text.length <= 170 && !/[{}]/.test(text.replace(/\{(cm|n|peixe)\}/g, '')), text); };
    for (const { id } of RECANTO_VILLAGERS) {
        const L = FISH_GIFT_LINES[id];
        assert.ok(FISH_LIKES[id].some(f => byId(f).size), id);
        FISH_LIKES[id].forEach(f => check(L.love[f]));
        check(L.like); check(L.love.concha || L.shell);
        if (FISH_LIKES[id].includes('bota')) assert.equal(L.no, undefined); else check(L.no);
    }
    for (const [id, L] of Object.entries(NAMI_FISH_LINES)) { if (typeof L === 'string') { check(L); continue; } assert.ok(byId(id), id); [...L.say, L.ask, ...L.why, L.yes, L.done].forEach(check); assert.match(L.ask, /\{cm\}/); assert.match(L.done[1], /\{n\}/); }
});

test('a lista de presentes: preferidos, depois os peixes mais baratos, e a bota no fim', () => {
    const inv = { ...basket([['pintado'], ['acara'], ['lambari'], ['tilapia'], ['dourado']]), 'crop:carrot': 3, 'crop:corn': 2, 'item:racao': 4, 'seed:corn': 2, [fishKey('truta')]: 40 };
    addCatch(inv, { id: 'bota', cm: 0, grow: 0.5 });
    const list = giftList(inv, 'lina', ['crop:berries', 'crop:carrot']);
    assert.deepEqual(list.map(g => g.key), [fishKey('acara'), 'crop:carrot', fishKey('lambari'), fishKey('tilapia'), fishKey('bota')]);
    assert.deepEqual(list.map(g => [g.love, g.refused]), [[true, false], [true, false], [false, false], [false, false], [false, true]]);
    assert.deepEqual([list[0].name, list[0].fish, list[0].n, list[1].name, list[1].n], ['Acará', 'acara', 1, 'Cenoura', 3]);
    const ivo = giftList(inv, 'ivo', ['crop:corn', 'crop:beet']);
    assert.deepEqual(ivo.slice(0, 3).map(g => g.key).sort(), ['crop:corn', fishKey('bota'), fishKey('lambari')].sort());
    assert.ok(ivo.every(g => !g.refused));
    assert.deepEqual(giftList({ 'item:racao': 3 }, 'teo', []), []);
});

// ---------- Para o par ----------
test('o peixe sai do cesto de quem dá pelo valor dele, e o recorde fica', () => {
    const inv = basket([['dourado', 0.2]]), had = readCatch(inv, 'dourado'), got = sized('dourado', 0.9);
    addCatch(inv, got);
    assert.equal(giveCatch(inv, got), true);
    assert.deepEqual(readCatch(inv, 'dourado'), { ...had, best: got.cm });
    assert.equal(giveCatch({}, got), false);
});

test('quem ganha fica com o peixe e o valor, mas o álbum continua sem ele', () => {
    const inv = {}, got = sized('dourado', 0.9), done = addCatch(inv, got, { gift: true });
    assert.equal(done.worth, fishValue(got));
    assert.deepEqual([done.fresh, done.record], [false, false]);
    assert.deepEqual(readCatch(inv, 'dourado'), { n: 1, sum: fishValue(got), best: 0 });
    addCatch(inv, sized('dourado', 0.1)); addCatch(inv, got, { gift: true });
    assert.equal(readCatch(inv, 'dourado').best, sized('dourado', 0.1).cm);
});

test('o peixe que vem pela sala ao vivo é conferido no catálogo', () => {
    const got = sized('carpa', 0.62);
    assert.deepEqual(cleanCatch(JSON.parse(JSON.stringify(got))), got);
    assert.deepEqual(cleanCatch({ id: 'concha', cm: 0, grow: 0.5 }).name, 'Concha dourada');
    for (const bad of [null, {}, { ...got, id: 'baleia' }, { ...got, cm: 200 }, { ...got, grow: 7 }, { ...got, grow: NaN }, { ...got, cm: got.cm + 5 }, { id: 'concha', cm: 0, grow: 1 }]) assert.equal(cleanCatch(bad), null, JSON.stringify(bad));
});

// ---------- Save ----------
test('o pedido e a encomenda ficam na fazenda salva e cabem nas Rules', () => {
    const farm = newFarmState(0), order = namiFish(DAY), big = sized(order.id, 1);
    acceptNami(farm.inv, DAY); fishNews(farm.inv, big, addCatch(farm.inv, big), DAY);
    const o = muralFish(WEEK); addCatch(farm.inv, sized(o.id, 0.5)); giveMuralFish(farm.inv, WEEK);
    const back = migrateFarmState(JSON.parse(JSON.stringify(farm)));
    assert.deepEqual(back.inv, farm.inv);
    assert.deepEqual([NAMI_KEY, MURAL_FISH_KEY].map(k => Number.isSafeInteger(back.inv[k]) && /^item:[a-z_]+$/.test(k)), [true, true]);
    assert.equal(readNami(back.inv, DAY).step, 'caught');
});

// ---------- Balcão da feira e mural ----------
const NOW = 1798484000000, today = recantoFeiraDay(NOW), week = recantoMuralWeek(NOW);
function town(inv = {}, more = {}) {
    const save = { ...newFarmState(NOW), coins: 0, inv, ...more }, log = [];
    save.stats.earned = 0;
    const state = () => { if (save.vila.w !== week) Object.assign(save.vila, { w: week, p: [0, 0, 0], c: [0, 0, 0] }); return save.vila; };
    const ctx = {
        save, clockNow: () => NOW, invCount: (s, k) => s.inv[k] || 0, invAdd: (s, k, n) => { const v = (s.inv[k] || 0) + n; if (v > 0) s.inv[k] = v; else delete s.inv[k]; },
        escapeText: t => t, sfx() {}, toast: t => log.push(t), persist() {}, updateCoins() {}, progressOrder: (type, _id, n) => log.push([type, n])
    };
    return { save, log, feira: createFeira(ctx, { state, el: () => null }) };
}

test('a feira lista os peixes: ofertas primeiro, depois os mais caros, com a bota e a concha', () => {
    const [up, second, down] = Object.keys(fishDeals(today)), inv = basket([[down], [second], [up], ['pintado'], ['concha'], ['bota']]);
    const rows = feiraRows({ inv }, 'peixes', today).map(r => r.id);
    assert.deepEqual([rows.slice(0, 2), rows.at(-1)], [[up, second], down]);
    assert.ok(rows.indexOf('pintado') < rows.indexOf('concha') && rows.indexOf('concha') < rows.indexOf('bota'));
    assert.deepEqual(feiraRows({ inv }, 'colheitas', today), []);
    assert.deepEqual(feiraRows({ inv: { 'crop:carrot': 2, 'seed:corn': 3, 'item:racao': 1 } }, 'colheitas', today).map(r => [r.key, r.n]), [['crop:carrot', 2]]);
});

test('a feira abre nos peixes; sem peixe e com colheita, abre nas colheitas', () => {
    for (const [inv, tab] of [[basket([['carpa']]), 'peixes'], [{ 'crop:carrot': 2 }, 'colheitas'], [{}, 'peixes']]) { const { feira } = town(inv); feira.open(); assert.equal(feira.tab, tab); }
});

test('dá para escolher quantos vender: de 1 até tudo, e o resto fica guardado', () => {
    const { save, log, feira } = town({ ...basket([['carpa', 0.2], ['carpa', 0.5], ['carpa', 0.9]]), 'crop:carrot': 5 }), key = fishKey('carpa');
    feira.open();
    assert.equal(feira.picked(key), 3);
    assert.equal(feira.step(key, 1), false); assert.equal(feira.step(key, -1), true); assert.equal(feira.picked(key), 2);
    const total = feiraFishTotal(save.inv, 'carpa', 2, today);
    feira.sell(key);
    assert.deepEqual([save.coins, save.stats.earned, readCatch(save.inv, 'carpa').n], [total, total, 1]);
    assert.deepEqual(log, [['sell', 2], `+${total} 🪙 na feira`]);
    assert.equal(feira.picked(key), 1); assert.equal(feira.step(key, -1), false);
    feira.show('colheitas'); feira.step('crop:carrot', -9); assert.equal(feira.picked('crop:carrot'), 1);
    feira.sell('crop:carrot');
    assert.equal(save.inv['crop:carrot'], 4);
    assert.equal(save.coins - total, recantoFeiraPrice('crop:carrot', 40, today));
    feira.sell('crop:nada'); feira.sell(fishKey('truta'));
    assert.equal(log.length, 4, 'o que não existe não vende');
});

test('colheita: preço do dia arredondado, vezes quantas; a melhoria vale para peixe e colheita', () => {
    const plain = town({ 'crop:carrot': 7, ...basket([['carpa'], ['carpa']]) }), better = town({ ...plain.save.inv }, { perks: { talk: 2 } }), boost = feiraBoost(better.save);
    assert.ok(boost > 1);
    for (const [{ feira, save }, by] of [[plain, 1], [better, boost]]) {
        assert.equal(feira.total('crop:carrot', 7), recantoFeiraPrice('crop:carrot', 40 * by, today) * 7);
        assert.equal(feira.total(fishKey('carpa'), 2), feiraFishTotal(save.inv, 'carpa', 2, today, by));
    }
});

test('a janela da feira mostra o peixe do dia, a dica da Nami e o que fazer com o cesto vazio', () => {
    const { feira } = town({ ...basket([['carpa'], ['carpa']]), 'crop:carrot': 2 }), star = byId(Object.keys(fishDeals(today))[0]).name;
    feira.open();
    const html = feira.page();
    assert.ok(html.includes(`Peixe do dia: ${star} <b>+50%</b>`) && html.includes('Pergunte para a Nami'));
    assert.ok(html.includes("recantoFeiraSell('item:peixe_carpa')") && html.includes('Vender 2 por') && html.match(/peixe-carpa\.webp/g).length === 2);
    feira.show('colheitas');
    assert.ok(feira.page().includes('Cenoura') && !feira.page().includes('Nami'));
    const empty = town(); empty.feira.open(); assert.match(empty.feira.page(), /Seu cesto está vazio/);
});

test('o mural tem quatro papéis, e o de peixe se entrega e recebe como os outros', () => {
    const o = muralFish(week), { save, log, feira } = town(basket(Array.from({ length: o.goal + 1 }, () => [o.id])));
    assert.match(feira.mural(), /is-quatro/);
    assert.equal(feira.mural().match(/class="papel"/g).length, 4);
    assert.ok(feira.mural().includes(`peixe-${o.id}.webp`) && feira.mural().includes(`Entregar ${o.goal}`));
    feira.claim(3); assert.equal(save.coins, 0);
    feira.give(3); assert.equal(readCatch(save.inv, o.id).n, 1); assert.equal(feira.ready, 1);
    feira.claim(3); feira.claim(3);
    assert.deepEqual([save.coins, save.stats.earned, feira.ready], [o.reward, o.reward, 0]);
    assert.equal(log.at(-1), `Encomenda entregue! +${o.reward} 🪙`);
    const [first] = recantoMuralOrders(week); save.inv[first.key] = first.goal;
    feira.give(0); assert.equal(feira.ready, 1); feira.claim(0);
    assert.equal(save.coins, o.reward + first.reward);
});

test('a caixa de venda avisa do mural e da feira também para os peixes', () => {
    const [up, , down] = Object.keys(fishDeals(today)), o = muralFish(week), inv = basket([[up, 0.9], [down], [o.id]]), save = { ...newFarmState(NOW), inv }, hint = saleHints(save, NOW);
    assert.deepEqual(hint(fishKey(o.id)), { kind: 'mural', text: `Mural da vila pede ${o.goal}` });
    for (let k = 0; k < 9; k++) addCatch(inv, sized(o.id, 0.5));
    giveMuralFish(inv, week);
    addCatch(inv, sized(up, 0.9));
    const { n, sum } = readCatch(inv, up), paid = Math.round(Math.round(sum / n) * 1.5).toLocaleString('pt-BR');
    assert.deepEqual(saleHints(save, NOW)(fishKey(up)), { kind: 'feira', text: `Feira paga 🪙 ${paid} hoje` });
    if (down !== o.id) assert.equal(saleHints(save, NOW)(fishKey(down)), null);
});

// ---------- Ficha do peixe ----------
test('a ficha conta do pedido da Nami, da feira e do botão para o par', () => {
    const got = sized('carpa', 0.5), done = { worth: 44, fresh: false, record: false, full: false }, none = { nami: '', want: 0, feira: 0 };
    const plain = catchCard(got, done, { news: none });
    assert.ok(plain.includes('Carpa') && plain.includes('No cesto. Vale 🪙 44') && !/Nami|feira|button/.test(plain));
    assert.match(catchCard(got, done, { news: { ...none, nami: 'yes', want: 40 } }), /A Nami vai gostar de ver/);
    assert.match(catchCard(got, done, { news: { ...none, nami: 'small', want: 50 } }), /A Nami quer ver uma de 50 cm ou mais/);
    assert.match(catchCard(sized('lambari', 0.1), done, { news: { ...none, nami: 'small', want: 10 } }), /A Nami quer ver um de 10 cm ou mais/);
    assert.match(catchCard(got, done, { news: { ...none, feira: 66 } }), /A feira paga 🪙 66 hoje/);
    const give = catchCard(got, done, { news: none, mate: 'Bia <3' });
    assert.ok(give.includes('Dar para Bia &lt;3') && give.includes('recantoFishGive()'));
    assert.match(catchCard(got, { ...done, worth: 0 }, { free: true, news: none }), /Sem energia: voltou para o lago/);
});

test('o presente aparece para os dois: quem deu guarda o recorde, quem ganhou vê quanto vale', () => {
    const got = sized('dourado', 0.5);
    assert.match(giftCard(got, { name: 'Bia', given: true }), /Bia adorou!.*Dourado de 53 cm.*O recorde continua seu/s);
    const card = giftCard(got, { name: 'Beto', worth: 66, feira: 99 });
    assert.ok(card.includes('Presente de Beto') && card.includes('No seu cesto. Vale 🪙 66') && card.includes('A feira paga 🪙 99 hoje'));
    const page = tacklePages.cesto((() => { const inv = {}; addCatch(inv, got, { gift: true }); return inv; })());
    assert.ok(page.includes('ganhou de presente') && !page.includes('fundo do lago'));
});

// ---------- Conversas ----------
test('cada um responde pelo peixe que ganhou; a bota só o Ivo aceita', () => {
    const { lina, nami, teo, ivo, cora } = FISH_GIFT_LINES;
    assert.deepEqual(giftReply('lina', 'acara'), { line: lina.love.acara, refused: false });
    assert.deepEqual(giftReply('nami', 'dourado'), { line: nami.like, refused: false });
    assert.deepEqual([giftReply('teo', 'concha').line, giftReply('cora', 'concha').line], [teo.shell, cora.love.concha]);
    assert.deepEqual(giftReply('cora', 'bota'), { line: cora.no, refused: true });
    assert.deepEqual(giftReply('ivo', 'bota'), { line: ivo.love.bota, refused: false });
});

// Conversa com respostas combinadas: cada uma é o começo do texto do botão.
function fishTalk(inv, picks, day = today) {
    const save = { ...newFarmState(NOW), coins: 100, inv }, heard = [], held = [], toasts = [];
    save.stats.earned = 0;
    const talk = createFishTalk({
        ctx: { save, invAdd: (s, k, n) => { s.inv[k] = (s.inv[k] || 0) + n; }, persist() {}, updateCoins() {}, sfx() {}, toast: t => toasts.push(t) }, today: () => day,
        say: async (_id, lines, m) => { for (const line of lines) heard.push(m.fill([].concat(line).at(-1))); }, tell: async (_id, text, { card } = {}) => heard.push(text + (card || '')),
        ask: async (_id, line, list, { card } = {}) => { heard.push([].concat(line).at(-1) + (card || '')); const want = picks.shift(), i = want === undefined ? list.length - 1 : list.findIndex(o => o.label.startsWith(want)); assert.ok(i >= 0, `${want}: ${list.map(o => o.label)}`); return i; },
        befriend: n => heard.push(`+${n}`), hold: got => held.push(got && got.id)
    });
    const open = async label => { const option = talk.options().find(o => o.label.startsWith(label)); assert.ok(option, label); return option.go(1); };
    return { save, talk, heard, held, toasts, open, labels: () => talk.options().map(o => o.label) };
}

test('a Nami conta o que quer ver, explica e, aceito o pedido, a conversa acaba com o lembrete', async () => {
    const order = namiFish(today), one = byId(order.id), t = fishTalk({}, ['Que peixe', 'Para quê', 'Pode deixar']);
    assert.deepEqual([t.talk.sign, t.labels(), t.talk.mission()], ['new', ['Falar de peixe'], null]);
    assert.equal(await t.open('Falar de peixe'), true, 'a conversa fecha');
    const L = NAMI_FISH_LINES[order.id];
    for (const text of [L.say[0], L.ask.replace('{cm}', order.cm), L.why[0], L.yes.at(-1)]) assert.ok(t.heard.some(h => h.startsWith(text)), text);
    assert.ok(t.heard.some(h => h.includes(`${one.name} de ${order.cm} cm ou mais`) && h.includes(`🪙 ${order.coins}`) && h.includes('🪱 3 minhocas')));
    assert.equal(readNami(t.save.inv, today).step, 'active');
    assert.deepEqual(t.toasts, [`Pesque ${one.fem ? 'uma' : 'um'} ${one.name.toLowerCase()} de ${order.cm} cm ou mais`]);
    assert.equal(t.talk.sign, '');
    const m = t.talk.mission();
    assert.deepEqual([m.name, m.label, m.ready, m.coins], ['Nami', `${one.name} de ${order.cm} cm ou mais`, false, order.coins]);
});

test('recusar não aceita o pedido, e a Nami conta o peixe do dia de amanhã', async () => {
    const t = fishTalk({}, ['Que peixe', 'Agora não', 'O que a feira', 'Outro assunto']);
    assert.equal(await t.open('Falar de peixe'), false);
    assert.equal(readNami(t.save.inv, today).step, 'new');
    assert.ok(t.heard.includes(NAMI_FISH_LINES.no));
    assert.ok(t.heard.includes(NAMI_FISH_LINES.tomorrow.replace('{peixe}', dayFish(today + 1).name.toLowerCase())));
});

test('com o pedido aceito ela só lembra o tamanho', async () => {
    const inv = {}, order = namiFish(today); acceptNami(inv, today);
    const t = fishTalk(inv, ['Sobre o peixe', 'Outro']);
    await t.open('Falar de peixe');
    assert.ok(t.heard.some(h => h.startsWith((byId(order.id).fem ? NAMI_FISH_LINES.waitF : NAMI_FISH_LINES.wait).replace('{cm}', order.cm))));
});

test('mostrar o peixe paga uma vez, e ele continua no cesto', async () => {
    const inv = {}, order = namiFish(today), big = sized(order.id, 0.9); acceptNami(inv, today);
    fishNews(inv, big, addCatch(inv, big), today);
    const t = fishTalk(inv, ['Quer ver outro', 'Outro']);
    assert.deepEqual([t.talk.sign, t.labels()], ['ready', ['Olha o que eu pesquei!', 'Falar de peixe']]);
    assert.equal(t.talk.mission().ready, true);
    await t.open('Olha');
    assert.deepEqual([t.save.coins, t.save.stats.earned, inv['item:minhoca'], readCatch(inv, order.id).n], [100 + order.coins, order.coins, 3, 1]);
    assert.deepEqual(t.held, [order.id, null]);
    assert.ok(t.heard.includes(`+${NAMI_HEARTS}`) && t.heard.includes(NAMI_FISH_LINES[order.id].done.at(-1).replace('{n}', big.cm)));
    assert.ok(t.heard.some(h => h.includes('continua no seu cesto')));
    assert.deepEqual([t.labels(), t.talk.sign, t.talk.mission()], [['Falar de peixe'], '', null]);
    await t.open('Falar de peixe');
    assert.ok(t.heard.includes(NAMI_FISH_LINES.done));
});

test('quem já vendeu o peixe pedido ainda recebe, sem a Nami devolver nada', async () => {
    const inv = {}, order = namiFish(today), big = sized(order.id, 0.9); acceptNami(inv, today);
    fishNews(inv, big, addCatch(inv, big), today); giveCatch(inv, big);
    const t = fishTalk(inv, []);
    await t.open('Olha');
    assert.equal(t.save.coins, 100 + order.coins);
    assert.deepEqual(t.held, []);
    assert.ok(!t.heard.some(h => h.includes('continua no seu cesto')));
});

// ---------- Barraca ----------
test('a barraca mostra no gelo os três peixes do preço de hoje, sem estação errada', () => {
    for (let day = today; day < today + 60; day++) {
        const crates = stallFish(day);
        assert.deepEqual(crates.map(c => c.id), Object.keys(fishDeals(day)));
        for (const { id, cm, n } of crates) {
            const { size: [low, high] } = byId(id);
            assert.ok(cm > low && cm < high && n >= 2 && n <= 4, id);
        }
    }
});
