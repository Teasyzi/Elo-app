// Recanto: um objetivo por vez no começo do jogo, e a conta de "Como ganhar moedas".
import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateFarmState, newFarmState } from '../src/recanto/farm-model.js';
import { BREAD_GOAL, GOALS, advanceGoals, cookNews, fieldNow, goalView, moneyGoal, seedsMissing, startGoals, trackGoal } from '../src/recanto/goals.js';
import { cook } from '../shared/recanto-cozinha.js';
import { waysToEarn } from '../src/recanto/earnings.js';
import { addCatch, takeCatch, fishKey } from '../shared/recanto-fishing.js';
import { sellItems } from '../shared/recanto-sale.js';
import { RECANTO_CROPS, recantoDailyOrders } from '../shared/recanto.js';
import { giveOutfit, firstOutfits } from '../src/recanto/starter-kit.js';

const now = 1798484000000, MIN = 60000;
const reload = farm => migrateFarmState(JSON.parse(JSON.stringify(farm)), now);
const left = tile => (tile.w ? Math.max(0, tile.w + RECANTO_CROPS[tile.c].growMs - now) : Infinity);
const at = (farm, extra = {}) => ({ field: fieldNow(farm, left), place: 'farm', near: '', partner: true, water: 20, wardrobe: true, ...extra });
const id = farm => GOALS[farm.stats.goal]?.id;
const names = list => list.map(g => g.id);
const step = (farm, extra) => names(advanceGoals(farm, at(farm, extra)));
const view = (farm, extra) => goalView(farm, at(farm, extra));
const cells = farm => Object.keys(farm.tiles);
const plant = (farm, n, w = now) => cells(farm).slice(0, n).forEach(k => { farm.tiles[k] = { c: 'wheat', w }; });
const start = () => reload(newFarmState(now, { body: 'f' }));

test('a plantação do começo está pronta e o relógio mostra a próxima colheita', () => {
    const farm = start();
    assert.deepEqual({ ...fieldNow(farm, left) }, { cells: 9, planted: 9, thirsty: 0, ripe: 9, growing: 0, next: { crop: 'wheat', ms: 0 }, wheat: { n: 6, thirsty: 0, ripe: 6 } });
    plant(farm, 9); farm.tiles[cells(farm)[0]] = { c: 'wheat', w: now - 4 * MIN }; farm.tiles[cells(farm)[1]] = { c: 'wheat', w: 0 };
    const field = fieldNow(farm, left);
    assert.equal(field.thirsty, 1); assert.equal(field.growing, 8); assert.equal(field.ripe, 0);
    assert.deepEqual(field.next, { crop: 'wheat', ms: MIN });
});

test('o caminho do começo vai da colheita até a plantação 4×4 e a vila, com as contas do desenho', () => {
    const farm = start(), coins = [farm.coins];
    assert.equal(id(farm), 'colher');
    assert.match(view(farm).text, /já está pronta/);
    assert.equal(view(farm).at, 'field');
    assert.match(view(farm, { keys: true }).text, /W, A, S e D/, 'no computador, sem o tutorial, é aqui que se aprende a andar');

    // Colher os nove pés.
    cells(farm).slice(0, 6).forEach(k => { farm.inv[`crop:${farm.tiles[k].c}`] = (farm.inv[`crop:${farm.tiles[k].c}`] || 0) + 1; farm.tiles[k] = { c: '', w: 0 }; farm.stats.harvested++; });
    assert.deepEqual(step(farm), []);
    assert.match(view(farm).text, /6 de 9/); assert.equal(Math.round(view(farm).bar * 100), 67);
    cells(farm).slice(6).forEach(k => { farm.inv[`crop:${farm.tiles[k].c}`] = (farm.inv[`crop:${farm.tiles[k].c}`] || 0) + 1; farm.tiles[k] = { c: '', w: 0 }; farm.stats.harvested++; });
    assert.deepEqual(step(farm), ['colher']); coins.push(farm.coins);

    // Vender.
    assert.equal(view(farm).at, 'crate'); assert.match(view(farm).text, /vale 54 moedas/);
    sellItems(farm); assert.deepEqual(step(farm), ['vender']); coins.push(farm.coins);

    // Comprar, plantar e regar nove trigos.
    assert.equal(view(farm).at, 'shop'); assert.match(view(farm).text, /Custam 27\. Ficam prontos em 5 minutos/);
    farm.coins -= 27; farm.inv['seed:wheat'] = 9;
    assert.equal(view(farm).at, 'field'); assert.match(view(farm).text, /Plante/);
    plant(farm, 9, 0); delete farm.inv['seed:wheat'];
    assert.match(view(farm).text, /regue/i); assert.equal(view(farm).at, 'field');
    assert.equal(view(farm, { water: 0 }).at, 'well');
    assert.deepEqual(step(farm), []);
    plant(farm, 9, now); assert.deepEqual(step(farm), ['plantar']); coins.push(farm.coins);

    // Pescar dois e vender.
    assert.match(view(farm).title, /^Enquanto cresce/); assert.equal(view(farm).at, 'lake');
    trackGoal(farm, 'fish'); addCatch(farm.inv, { id: 'lambari', cm: 12, grow: 0.5 });
    assert.match(view(farm).text, /Falta 1/);
    trackGoal(farm, 'fish'); addCatch(farm.inv, { id: 'lambari', cm: 13, grow: 0.5 });
    assert.deepEqual(step(farm), []);
    assert.equal(view(farm).at, 'crate'); assert.match(view(farm).title, /Venda/);
    takeCatch(farm.inv, 'lambari', 2); farm.coins += 47;
    assert.deepEqual(step(farm), ['pescar']); coins.push(farm.coins);

    // Primeira roupa.
    assert.equal(view(farm).at, 'house'); assert.equal(view(farm, { place: 'house' }).at, 'wardrobe');
    giveOutfit(farm, firstOutfits('f', [])[0]); assert.deepEqual(step(farm), ['roupa']);

    // 4×4.
    assert.equal(view(farm).at, 'lake', 'nada pronto: pescar enquanto cresce');
    cells(farm).forEach(k => { farm.tiles[k].w = now - 6 * MIN; });
    assert.equal(view(farm).at, 'field');
    cells(farm).forEach(k => { farm.tiles[k] = { c: '', w: 0 }; }); farm.inv['crop:wheat'] = 9;
    assert.equal(view(farm).at, 'crate');
    sellItems(farm); coins.push(farm.coins);
    assert.equal(view(farm).at, 'sign'); assert.equal(view(farm).bar, 1);
    farm.coins -= 150; farm.field = 1; coins.push(farm.coins);
    assert.deepEqual(step(farm), ['ampliar']); assert.equal(farm.inv['seed:wheat'], 4);
    assert.deepEqual(coins, [20, 30, 94, 77, 134, 179, 29]);

    // Akai Ville.
    assert.equal(view(farm).at, 'gate'); assert.equal(view(farm, { place: 'vila' }).at, 'nami');
    farm.vila.t.nami = 3; assert.deepEqual(step(farm), ['vila']); assert.equal(farm.inv['item:minhoca'], 5);

    // O primeiro pão, no fogão que já vem na casa.
    assert.equal(view(farm).id, 'pao'); assert.equal(view(farm).at, 'field', 'as 4 sementes da plantação maior já servem');
    farm.inv['crop:wheat'] = 3;
    assert.deepEqual([view(farm).at, view(farm).text], ['oven', 'Você tem 3 trigos. Use o fogão da sua casa.']);
    assert.ok(cook(farm, 'pao', 1, false)); coins.push(farm.coins);
    assert.deepEqual(step(farm), ['pao']); assert.deepEqual([coins.at(-1), farm.coins], [39, 49], 'a receita nova dá 10, e o objetivo mais 10');

    // E sempre existe um próximo.
    assert.equal(id(farm), 'visita'); trackGoal(farm, 'visit'); step(farm);
    assert.equal(id(farm), 'pedido'); trackGoal(farm, 'order'); step(farm);
    assert.equal(id(farm), 'ampliar5'); farm.field = 2; step(farm);
    assert.equal(id(farm), 'coracao'); farm.vila.f.ivo = 1; step(farm);
    assert.equal(id(farm), 'galinheiro'); farm.builds = ['galinheiro']; step(farm);
    assert.equal(view(farm), null);
});

test('a loja marca só as sementes que faltam e que dá para pagar', () => {
    const farm = start();
    assert.equal(seedsMissing(farm), null, 'plantação cheia');
    farm.tiles = {}; farm.coins = 94;
    assert.deepEqual(seedsMissing(farm), { id: 'wheat', n: 9 });
    farm.inv['seed:rice'] = 2; assert.equal(seedsMissing(farm).n, 7);
    farm.coins = 10; assert.equal(seedsMissing(farm).n, 3);
    farm.coins = 2; assert.equal(seedsMissing(farm), null);
});

test('os prêmios em moedas do começo somam 50 e não viram Elo Coins', () => {
    assert.equal([...GOALS, BREAD_GOAL].reduce((sum, g) => sum + (g.prize?.coins || 0), 0), 50);
    const farm = start(); farm.stats.harvested = 9;
    step(farm);
    assert.equal(farm.coins, 30); assert.equal(farm.stats.earned, 0);
});

test('o objetivo continua de onde parou depois de fechar o jogo, e o prêmio sai uma vez', () => {
    const farm = start(); farm.stats.harvested = 9; step(farm);
    farm.stats.goal = GOALS.findIndex(g => g.id === 'pescar'); trackGoal(farm, 'fish');
    const saved = reload(farm);
    assert.equal(id(saved), 'pescar'); assert.equal(saved.stats.did, 1); assert.equal(saved.coins, 30);
    startGoals(saved, at(saved));
    assert.equal(id(saved), 'pescar');
});

test('quem já joga não volta para o começo nem ganha prêmio pelo que já fez', () => {
    const old = extra => { const farm = reload({ ...newFarmState(now, { body: 'm' }), ...extra }); delete farm.stats.goal; startGoals(farm, at(farm)); return farm; };
    const farm = old({ stats: { harvested: 300, earned: 5000 }, field: 3, skins: ['m-galaxy'] });
    assert.equal(id(farm), 'pescar', 'o primeiro que essa pessoa ainda não fez');
    assert.equal(farm.coins, 20); assert.ok(!farm.inv['seed:wheat']);
    const inv = {}; addCatch(inv, { id: 'tilapia', cm: 30, grow: 0.5 }); takeCatch(inv, 'tilapia', 1);
    assert.ok(inv[fishKey('tilapia')] > 0);
    assert.equal(id(old({ stats: { harvested: 300, earned: 5000 }, field: 3, skins: ['m-galaxy'], inv })), 'vila');
    assert.equal(id(old({ stats: { harvested: 300, earned: 5000 }, field: 3, inv })), 'roupa', 'quem nunca teve roupa descobre que elas existem');
    // Parou no meio do primeiro ciclo: segue dali.
    assert.equal(id(old({ stats: { harvested: 4, earned: 0 } })), 'colher');
    assert.equal(id(old({ stats: { harvested: 9, earned: 54 }, tiles: {} })), 'plantar');
});

test('ninguém fica preso num objetivo', () => {
    const farm = start();
    // O par colheu tudo: não sobra pé nenhum para esta pessoa.
    cells(farm).forEach(k => { farm.tiles[k] = { c: '', w: 0 }; });
    assert.deepEqual(step(farm), ['colher']);
    assert.equal(view(farm).at, 'field', 'sem nada para vender, a dica volta para a plantação');
    farm.stats.goal = GOALS.findIndex(g => g.id === 'plantar'); farm.coins = 0;
    plant(farm, 4);
    assert.deepEqual(step(farm), ['plantar'], 'sem moedas e sem sementes, o que foi plantado basta');
    farm.stats.goal = GOALS.findIndex(g => g.id === 'visita'); farm.stats.pao = 1;
    assert.deepEqual(step(farm, { partner: false }), [], 'quem joga sem par pula a visita');
    assert.equal(id(farm), 'pedido');
    farm.stats.goal = GOALS.findIndex(g => g.id === 'roupa');
    assert.match(view(farm, { wardrobe: false }).text, /Guardados/);
});

test('a barra das moedas mostra o próximo objetivo que se compra', () => {
    const farm = start(); farm.coins = 77;
    assert.deepEqual(moneyGoal(farm), { name: 'plantação 4×4', have: 77, cost: 150 });
    farm.field = 1; assert.equal(moneyGoal(farm).name, 'plantação 5×5');
    farm.field = 2; assert.deepEqual(moneyGoal(farm), { name: 'galinheiro', have: 77, cost: 5000 });
    farm.builds = ['galinheiro']; assert.equal(moneyGoal(farm).name, 'plantação 6×6');
    farm.field = 6; assert.equal(moneyGoal(farm), null);
});

// ---------- Como ganhar moedas ----------
test('o painel usa os números da pessoa', () => {
    const farm = start(), orders = recantoDailyOrders(20000);
    const by = Object.fromEntries(waysToEarn(farm, { season: 2, orders }).map(w => [w.id, w]));
    assert.deepEqual(Object.keys(by), ['fish', 'plant', 'orders', 'fair', 'hens', 'mail']);
    assert.match(by.fish.text, /Cerca de 30 por peixe/); assert.equal(by.fish.at, 'lake');
    assert.match(by.plant.text, /9 trigos: lucro de 18 em 5 min\. 9 cenouras: 225 em 2 h\./);
    assert.match(by.orders.text, new RegExp(`pagam ${orders.reduce((s, o) => s + o.reward, 0)}`));
    assert.match(by.hens.text, /45 a cada 2 h/); assert.equal(by.hens.at, null); assert.equal(by.hens.note, 'Galinheiro: 5.000');
    farm.field = 1; farm.builds = ['galinheiro']; farm.daily = { d: 1, p: [9, 9, 9], c: [1, 1, 1] };
    const later = Object.fromEntries(waysToEarn(farm, { season: 2, orders }).map(w => [w.id, w]));
    assert.match(later.plant.text, /^16 trigos/); assert.equal(later.hens.at, 'coop'); assert.match(later.orders.text, /Amanhã/); assert.equal(later.orders.at, null);
});

test('com a plantação 3×3, o pedido de colheita é de uma cultura rápida e os outros não mudam', () => {
    for (let day = 20800; day < 20860; day++) {
        const usual = recantoDailyOrders(day), small = recantoDailyOrders(day, true);
        assert.equal(RECANTO_CROPS[small[0].crop].starter, true);
        assert.ok(!RECANTO_CROPS[usual[0].crop].starter);
        assert.deepEqual(small.slice(1), usual.slice(1));
        assert.ok(small[0].goal <= 9); assert.doesNotMatch(small[0].label, /arrozs/);
        assert.equal(small[0].reward % 5, 0);
    }
});

// ---------- O primeiro pão ----------
const goalAt = name => GOALS.findIndex(g => g.id === name);
const baker = (inv = {}, tiles = {}) => { const farm = start(); farm.stats.goal = goalAt('visita'); farm.inv = inv; farm.tiles = tiles; return farm; };
test('o objetivo do pão entra antes da visita sem mudar o número dos outros', () => {
    assert.equal(goalAt('visita'), 7, 'quem já joga tem esse número guardado');
    const farm = baker({ 'crop:wheat': 3 });
    assert.equal(view(farm).id, 'pao');
    assert.equal(view(reload(farm)).id, 'pao');
    cook(farm, 'pao', 1, true); step(farm);
    assert.equal(view(farm).id, 'visita'); assert.equal(farm.stats.goal, 7);
    assert.equal(view(reload(farm)).id, 'visita', 'depois de fechar o jogo o pão não volta');
    const later = start(); later.stats.goal = goalAt('coracao');
    assert.equal(view(later).id, 'coracao', 'quem já passou daqui segue de onde estava');
});

test('sem trigo, o objetivo do pão diz o próximo passo', () => {
    const wheat = (n, w) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + ',0', { c: 'wheat', w }]));
    const at3 = (inv, tiles, extra) => { const v = view(baker(inv, tiles), extra); return [v.at, v.cell]; };
    assert.deepEqual(at3({ 'crop:wheat': 1 }, {}), ['shop', undefined]);
    assert.deepEqual(at3({ 'seed:wheat': 3 }, {}), ['field', 'empty']);
    assert.deepEqual(at3({}, wheat(3, 0)), ['field', 'dry']);
    assert.deepEqual(at3({}, wheat(3, 0), { water: 0 }), ['well', undefined]);
    assert.deepEqual(at3({}, wheat(3, now)), ['lake', undefined]);
    assert.deepEqual(at3({}, wheat(3, now - 6 * MIN)), ['field', 'ripe']);
    assert.deepEqual(at3({ 'crop:wheat': 2 }, { ...wheat(1, now), '1,1': { c: 'rice', w: now - 999 * MIN } }), ['lake', undefined], 'o que está pronto não é trigo');
    assert.equal(view(baker({ 'crop:wheat': 2 }, wheat(1, now - 6 * MIN))).bar, 2 / 3);
});

test('fogão em Guardados: primeiro colocar na casa; sem fogão nenhum, o objetivo passa', () => {
    const farm = baker({ 'crop:wheat': 3 });
    farm.plots.p1.it = []; farm.furn = { oven: 1 };
    assert.equal(view(farm).at, 'house'); assert.match(view(farm).text, /Guardados/);
    assert.deepEqual(view(farm, { place: 'house' }).go, ['Abrir Guardados', 'recantoGuideStored()']);
    farm.furn = {};
    assert.deepEqual(step(farm), []);
    assert.equal(view(farm).id, 'visita');
});

test('o aviso de que o fogão cozinha é para quem já passou do objetivo e nunca cozinhou', () => {
    const farm = start();
    assert.equal(cookNews(farm), '', 'no começo, quem conta é o objetivo');
    farm.stats.goal = goalAt('visita'); assert.equal(cookNews(farm), '');
    farm.stats.goal = goalAt('coracao'); assert.equal(cookNews(farm), 'placed');
    farm.stats.goal = GOALS.length; assert.equal(cookNews(farm), 'placed');
    const it = farm.plots.p1.it;
    farm.plots.p1.it = []; farm.furn = { oven: 1 }; assert.equal(cookNews(farm), 'stored');
    farm.furn = {}; assert.equal(cookNews(farm), '');
    farm.plots.p1.it = it; farm.inv['crop:wheat'] = 3; cook(farm, 'pao', 1, false);
    assert.equal(cookNews(farm), '', 'já cozinhou');
});
