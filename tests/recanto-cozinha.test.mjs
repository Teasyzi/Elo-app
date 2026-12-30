// Cozinhar no fogão: as receitas, as contas de cada prato, o caderno e a venda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RECANTO_CROPS } from '../shared/recanto.js';
import { productInfo } from '../shared/recanto-animals.js';
import { addCatch, readCatch } from '../shared/recanto-fishing.js';
import { saleInfo, saleList, sellItems, cleanSalePicks } from '../shared/recanto-sale.js';
import { RECANTO_RECIPES, canCook, cook, dishKey, dishList, dishOf, ingredientCount, ingredientInfo, recipesDone, recipeMade, stovePlaced } from '../shared/recanto-cozinha.js';
import { resolveLiveFarmCommand } from '../shared/recanto-live-farm.js';
import { liveMessage } from '../shared/recanto-live.js';
import { migrateFarmState, newFarmState } from '../src/recanto/farm-model.js';
import { PAN_MS, newPan, panHeat, stepPan, tapPan } from '../src/recanto/cook-pan.js';
import { recipePage } from '../src/recanto/cook-book.js';
import { stoveShot } from '../src/recanto/stove-shot.js';

const now = 1798484000000;
const reload = farm => migrateFarmState(JSON.parse(JSON.stringify(farm)), now);
const kitchen = inv => ({ ...newFarmState(now, { body: 'f' }), inv: { ...inv } });
const fish = (inv, id, grow = 0.5) => addCatch(inv, { id, cm: 20, grow });

// ---------- Receitas ----------
test('as doze receitas do desenho, com a energia e o preço combinados', () => {
    const table = Object.fromEntries(RECANTO_RECIPES.map(({ id }) => [id, [dishOf(dishKey(id)).energy, dishOf(dishKey(id, true)).energy, dishOf(dishKey(id)).sellPrice]]));
    assert.deepEqual(table, {
        pao: [12, 15, 17], geleia: [18, 23, 26], bolinho: [20, 25, 29], peixe: [23, 29, 33], salada: [40, 50, 72], macarrao: [38, 48, 88],
        sopa: [84, 105, 286], risoto: [60, 75, 150], omelete: [48, 60, 99], bolomilho: [64, 80, 160], torta: [44, 55, 94], pizza: [88, 110, 506]
    });
    RECANTO_RECIPES.forEach(({ id, need }) => {
        const { sellPrice } = dishOf(dishKey(id));
        assert.equal(dishOf(dishKey(id, true)).sellPrice, sellPrice, `${id}: o caprichado vende pelo mesmo preço`);
        assert.ok(sellPrice <= Math.ceil(need.reduce((sum, [key, n]) => sum + ingredientInfo(key).sellPrice * n, 0) * 1.1), `${id}: cozinhar não vira dinheiro fácil`);
        need.forEach(([key]) => assert.ok(ingredientInfo(key)?.name, `${id}: ${key}`));
    });
});

test('cada receita de estação só usa o que cresce nela ou no ano todo', () => {
    RECANTO_RECIPES.filter(r => r.season !== undefined).forEach(({ id, season, need }) => {
        const crops = need.map(([key]) => RECANTO_CROPS[key.slice(5)]);
        assert.ok(crops.some(c => c.seasons.includes(season) && c.seasons.length < 4), id);
    });
    assert.equal(new Set(RECANTO_RECIPES.filter(r => r.page === 'estacao').map(r => r.season)).size, 4);
});

test('o nome do prato caprichado combina com a palavra', () => {
    assert.equal(dishOf('item:prato_pao_bom').name, 'Pão caseiro caprichado');
    assert.equal(dishOf('item:prato_sopa_bom').name, 'Sopa de abóbora caprichada');
    assert.equal(dishOf('item:prato_sopa').name, 'Sopa de abóbora');
    for (const wrong of ['item:prato_nada', 'item:peixe_tilapia', 'crop:wheat', 'item:prato_', 'item:prato_constructor', '', null]) assert.equal(dishOf(wrong), null, String(wrong));
});

// ---------- Cozinhar ----------
test('dá para fazer até cinco de uma vez, conforme os ingredientes', () => {
    assert.equal(canCook({}, 'pao'), 0);
    assert.equal(canCook({ 'crop:wheat': 2 }, 'pao'), 0);
    assert.equal(canCook({ 'crop:wheat': 9 }, 'pao'), 3);
    assert.equal(canCook({ 'crop:wheat': 90 }, 'pao'), 5);
    assert.equal(canCook({ 'crop:corn': 4, 'prod:egg': 1, 'crop:wheat': 9 }, 'bolomilho'), 1);
    assert.equal(canCook({ 'crop:wheat': 9 }, 'nada'), 0);
});

test('cozinhar gasta os ingredientes, guarda os pratos e sobra o resto', () => {
    const farm = kitchen({ 'crop:wheat': 9, 'crop:berries': 1 });
    assert.deepEqual(cook(farm, 'pao', 2, false), { key: 'item:prato_pao', n: 2, first: true, coins: 10 });
    assert.deepEqual([farm.inv['crop:wheat'], farm.inv['crop:berries'], farm.inv['item:prato_pao']], [3, 1, 2]);
    cook(farm, 'pao', 1, true);
    assert.equal(farm.inv['crop:wheat'], undefined);
    assert.deepEqual([farm.inv['item:prato_pao'], farm.inv['item:prato_pao_bom']], [2, 1]);
});

test('sem tudo o que a receita pede, nada é gasto', () => {
    for (const [inv, id, n] of [[{ 'crop:wheat': 5 }, 'pao', 2], [{ 'crop:wheat': 5 }, 'peixe', 1], [{ 'crop:wheat': 99 }, 'pao', 6], [{ 'crop:wheat': 9 }, 'pao', 0], [{ 'crop:wheat': 9 }, 'pao', 1.5], [{ 'crop:wheat': 9 }, 'nada', 1]]) {
        const farm = kitchen(inv), coins = farm.coins;
        assert.equal(cook(farm, id, n, true), null, `${id} ×${n}`);
        assert.deepEqual(farm.inv, inv); assert.equal(farm.coins, coins);
    }
});

test('o fogão usa o peixe que vale menos e nunca a bota nem a concha', () => {
    const farm = kitchen({ 'crop:wheat': 9 });
    fish(farm.inv, 'bota'); fish(farm.inv, 'concha');
    assert.equal(ingredientCount(farm.inv, 'peixe'), 0);
    assert.equal(cook(farm, 'peixe', 1, false), null);
    fish(farm.inv, 'dourado'); fish(farm.inv, 'lambari'); fish(farm.inv, 'lambari'); fish(farm.inv, 'carpa');
    assert.equal(canCook(farm.inv, 'peixe'), 4);
    cook(farm, 'peixe', 3, false);
    assert.deepEqual(['lambari', 'carpa', 'dourado', 'bota', 'concha'].map(id => readCatch(farm.inv, id).n), [0, 0, 1, 1, 1]);
    assert.equal(readCatch(farm.inv, 'lambari').best, 20, 'o recorde do álbum fica');
});

test('produto dourado não vai para a panela', () => {
    assert.equal(canCook({ 'prod:egg_gold': 5 }, 'omelete'), 0);
    const farm = kitchen({ 'prod:egg_gold': 5, 'prod:egg': 2 });
    cook(farm, 'omelete', 1, false);
    assert.deepEqual([farm.inv['prod:egg_gold'], farm.inv['prod:egg']], [5, undefined]);
});

// ---------- Caderno ----------
test('cada receita nova dá dez moedas uma vez, e elas não viram Elo Coins', () => {
    const farm = kitchen({ 'crop:wheat': 9, 'crop:rice': 4 }), coins = farm.coins;
    assert.equal(recipesDone(farm.inv), 0); assert.equal(recipeMade(farm.inv, 'pao'), 0);
    cook(farm, 'pao', 1, false);
    assert.equal(farm.coins, coins + 10); assert.equal(farm.stats.earned, 0);
    assert.deepEqual(cook(farm, 'pao', 1, false), { key: 'item:prato_pao', n: 1, first: false, coins: 0 });
    assert.equal(farm.coins, coins + 10);
    cook(farm, 'bolinho', 1, true);
    assert.equal(farm.coins, coins + 20); assert.equal(recipesDone(farm.inv), 2);
});

test('a estrela do caprichado fica no caderno, mesmo depois de um prato normal', () => {
    const farm = kitchen({ 'crop:wheat': 9 });
    cook(farm, 'pao', 1, false); assert.equal(recipeMade(farm.inv, 'pao'), 1);
    cook(farm, 'pao', 1, true); assert.equal(recipeMade(farm.inv, 'pao'), 2);
    cook(farm, 'pao', 1, false); assert.equal(recipeMade(farm.inv, 'pao'), 2);
    assert.equal(recipeMade(farm.inv, 'pizza'), 0);
});

test('caderno e pratos continuam na fazenda depois de salvar e abrir', () => {
    const farm = kitchen({ 'crop:wheat': 99, 'crop:tomato': 9, 'crop:berries': 9, 'crop:rice': 9, 'crop:mushroom': 9, 'crop:lettuce': 9, 'crop:carrot': 9, 'crop:pumpkin': 9, 'crop:corn': 9, 'prod:egg': 9, 'prod:apple': 9, 'prod:cheese': 9 });
    fish(farm.inv, 'tilapia');
    RECANTO_RECIPES.forEach(({ id }, i) => assert.ok(cook(farm, id, 1, i % 2 === 0), id));
    const saved = reload(farm);
    assert.deepEqual(saved.inv, farm.inv);
    assert.equal(recipesDone(saved.inv), 12);
    assert.deepEqual(RECANTO_RECIPES.map(({ id }) => recipeMade(saved.inv, id)), RECANTO_RECIPES.map((_, i) => (i % 2 ? 1 : 2)));
    assert.equal(dishList(saved.inv).length, 12);
});

test('a lista de pratos vem do que dá mais energia para o que dá menos', () => {
    const list = dishList({ 'item:prato_pao': 2, 'item:prato_pizza': 1, 'item:prato_pao_bom': 1, 'item:prato_sopa': 0, 'crop:wheat': 4 });
    assert.deepEqual(list.map(d => [d.key, d.n]), [['item:prato_pizza', 1], ['item:prato_pao_bom', 1], ['item:prato_pao', 2]]);
});

// ---------- Fogão ----------
test('o fogão conta quando está colocado em alguma casa', () => {
    const farm = newFarmState(now);
    assert.equal(stovePlaced(farm.plots), true, 'a casa do começo já vem com um');
    farm.plots.p1.it = farm.plots.p1.it.filter(item => item.i !== 'oven');
    assert.equal(stovePlaced(farm.plots), false);
    farm.plots.p2 = { k: 'house', it: [{ i: 'oven', x: 0, z: 0, r: 0 }] };
    assert.equal(stovePlaced(farm.plots), true);
    assert.equal(stovePlaced(undefined), false);
});

// ---------- Caixa de venda ----------
test('prato também se vende na caixa, escolhendo quantos', () => {
    const farm = kitchen({ 'item:prato_pao': 3, 'item:prato_pao_bom': 1, 'item:receitas': 2, 'crop:wheat': 1 });
    assert.deepEqual(saleList(farm.inv).map(i => [i.key, i.n, i.price]), [['item:prato_pao', 3, 17], ['item:prato_pao_bom', 1, 17], ['crop:wheat', 1, RECANTO_CROPS.wheat.sellPrice]]);
    assert.equal(saleInfo('item:prato_nada'), null); assert.equal(saleInfo('item:receitas'), null);
    assert.deepEqual(cleanSalePicks([['item:prato_pao', 2], ['item:prato_pao_bom', 1]]), [['item:prato_pao', 2], ['item:prato_pao_bom', 1]]);
    assert.equal(cleanSalePicks([['item:receitas', 1]]), null, 'o caderno não se vende');
    assert.deepEqual(sellItems(farm, [['item:prato_pao', 2]]), { coins: 34, n: 2 });
    assert.equal(farm.inv['item:prato_pao'], 1);
    assert.equal(productInfo('item:prato_pao'), null);
});

// ---------- Na fazenda do par, ao vivo ----------
const atStove = { place: 'f:ana', area: 'p1', x: 0, z: 0, yaw: 0 };
const order = (farm, command, position = atStove) => resolveLiveFarmCommand(farm, command, position, { now });

test('comer um prato na fazenda do par dá a energia dele e conta para o pedido do dia', () => {
    const farm = kitchen({ 'item:prato_pizza_bom': 1 });
    const done = order(farm, { kind: 'eat', item: 'item:prato_pizza_bom' });
    assert.deepEqual([done.energy, done.patch.inv, done.progress], [110, { 'item:prato_pizza_bom': null }, [['eat', '', 1]]]);
    assert.equal(order(farm, { kind: 'eat', item: 'item:prato_pao' }), null);
    assert.equal(order({ ...farm, inv: { 'item:racao': 3 } }, { kind: 'eat', item: 'item:racao' }), null);
    const reply = { t: 'ok', id: 'a', place: 'f:ana', epoch: 'e', rev: 1, energy: done.energy, water: 0 };
    assert.deepEqual(liveMessage(reply, ['ana', 'beto']), reply, 'a resposta com 110 de energia passa pela sala');
});

test('a venda de pratos também vale na fazenda do par', () => {
    const farm = kitchen({ 'item:prato_pao': 3 });
    const done = order(farm, { kind: 'sell-some', items: [['item:prato_pao', 2]] }, { place: 'f:ana', area: 'outside', x: 10.8, z: 2, yaw: 0 });
    assert.deepEqual([done.patch.coins, done.patch.inv], [farm.coins + 34, { 'item:prato_pao': 1 }]);
});

// ---------- A panela ----------
const at = percent => Math.round(percent / 100 * PAN_MS);
const play = (...taps) => {
    const pan = newPan(), said = [];
    for (let ms = 0; ms < PAN_MS * 2 && !pan.done; ms += 20) {
        const slip = stepPan(pan, 20);
        if (slip) said.push(slip);
        if (taps.length && pan.ms >= at(taps[0])) { taps.shift(); said.push(tapPan(pan)); }
    }
    return { pan, said };
};

test('os dois toques nas marcas deixam o prato caprichado', () => {
    const { pan, said } = play(43, 76);
    assert.deepEqual([said, pan.good, pan.marks], [['hit', 'hit'], true, ['hit', 'hit']]);
    assert.ok(pan.ms < PAN_MS * 0.8, 'acaba no segundo toque, sem esperar o fim');
});

test('errar um toque segue para o próximo e sai um prato normal', () => {
    assert.deepEqual([play(20, 76).said, play(20, 76).pan.good], [['early', 'hit'], false]);
    assert.deepEqual([play(43, 60).said, play(43, 60).pan.good], [['hit', 'early'], false]);
    assert.deepEqual([play(76).said, play(76).pan.good], [['late', 'hit'], false]);
    const idle = play();
    assert.deepEqual([idle.said, idle.pan.good, idle.pan.done], [['late', 'late'], false, true]);
});

test('a marca perdoa um tiquinho, e tocar depois do fim não muda nada', () => {
    assert.deepEqual(play(35.3, 82.7).said, ['hit', 'hit']);
    const { pan } = play(43, 76);
    assert.equal(tapPan(pan), ''); assert.equal(stepPan(pan, 500), ''); assert.equal(pan.good, true);
});

test('a comida doura com o tempo e só escurece se passar da última marca', () => {
    assert.deepEqual([panHeat(0), panHeat(at(12))], [{ golden: 0, dark: 0 }, { golden: 0, dark: 0 }]);
    assert.ok(panHeat(at(43)).golden > 0.4 && panHeat(at(43)).golden < 0.8);
    assert.deepEqual(panHeat(at(76)), { golden: 1, dark: 0 });
    assert.ok(panHeat(PAN_MS).dark > 0 && panHeat(PAN_MS).dark < 1);
});

// ---------- A ficha do caderno ----------
const AUTUMN = 2, WINTER = 3;
test('a ficha mostra quanto leva, quanto a pessoa tem e o prêmio da primeira vez', () => {
    const inv = { 'crop:wheat': 9 };
    fish(inv, 'carpa'); fish(inv, 'bota');
    const page = recipePage(inv, 'peixe', 1, AUTUMN);
    assert.deepEqual(page.need.map(i => [i.name, i.n, i.have, i.ok]), [['Peixe', 1, 1, true], ['Trigo', 2, 9, true]]);
    assert.deepEqual([page.max, page.n, page.go, page.note], [1, 1, null, 'Primeira vez: ganha 10 🪙.']);
    const farm = kitchen(inv);
    cook(farm, 'peixe', 1, false); fish(farm.inv, 'carpa');
    assert.equal(recipePage(farm.inv, 'peixe', 1, AUTUMN).note, 'Você já fez esta receita.');
});

test('a quantidade escolhida cabe no que a pessoa tem e multiplica os ingredientes', () => {
    const inv = { 'crop:wheat': 7 };
    assert.deepEqual([9, 2, 0].map(n => { const page = recipePage(inv, 'pao', n, AUTUMN); return [page.n, page.need[0].n]; }), [[2, 6], [2, 6], [1, 3]]);
    assert.deepEqual([recipePage({}, 'pao', 4, AUTUMN).n, recipePage({}, 'pao', 4, AUTUMN).need[0].n], [1, 3], 'sem nada, mostra a receita de um');
});

test('o que falta diz de onde vem e leva até o lugar', () => {
    const lead = (id, inv = {}, season = AUTUMN) => { const page = recipePage(inv, id, 1, season); return [page.need.find(i => !i.ok).from, page.go && [page.go.place, page.go.label]]; };
    assert.deepEqual(lead('pao'), ['Cresce em 5 min.', ['field', 'à plantação']]);
    assert.deepEqual(lead('peixe', { 'crop:wheat': 9 }), ['Pesque no lago.', ['lake', 'ao lago']]);
    assert.deepEqual(lead('omelete'), ['Suas galinhas botam.', ['coop', 'ao galinheiro']]);
    assert.deepEqual(lead('torta'), ['Da macieira do pomar.', ['orchard', 'ao pomar']]);
    assert.deepEqual(lead('pizza', { 'crop:wheat': 9, 'crop:tomato': 1 }), ['Feito na queijeira, com leite.', ['cheese', 'à queijeira']]);
    assert.deepEqual(lead('sopa', {}, AUTUMN), ['Cresce em 12 h.', ['field', 'à plantação']]);
});

test('fora da estação não há para onde ir: diz quando a semente volta', () => {
    const page = recipePage({ 'crop:wheat': 9 }, 'macarrao', 1, AUTUMN);
    assert.deepEqual([page.need[1].from, page.go], ['Cresce em 4 h. A semente volta no verão.', null]);
    assert.equal(page.note, 'Dá para guardar a colheita na estação certa e cozinhar depois.');
    assert.match(recipePage({}, 'bolomilho', 1, WINTER).need[0].from, /volta no verão/, 'milho cresce no verão e no outono: do inverno, o verão vem antes');
    assert.equal(recipePage({}, 'macarrao', 1, AUTUMN).go.place, 'field', 'o trigo, que também falta, dá para plantar já');
});

// ---------- A pessoa e a câmera no fogão ----------
// A câmera do jogo (update em game.js) conta a altura a partir de 0,6 m abaixo do ponto para onde olha.
const round = v => Math.round(v * 100) / 100, turned = a => round(Math.atan2(Math.sin(a), Math.cos(a)));
const eye = ({ x, look, z, yaw, pitch, dist }) => ({ x: x + Math.sin(yaw) * Math.cos(pitch) * dist, y: look - 0.6 + Math.sin(pitch) * dist, z: z + Math.cos(yaw) * Math.cos(pitch) * dist });
const open = { clear: () => true, free: () => true, me: { x: 9, z: 9 } };
test('na panela e no prato pronto a pessoa fica na frente do fogão e a câmera olha de lado', () => {
    for (const what of ['pan', 'plate']) {
        const shot = stoveShot({ x: 0, z: 0, rot: 0 }, what, open), from = eye(shot.stage);
        assert.ok(shot.at.z > 0.5 && Math.abs(shot.at.x) < 0.3, what);
        assert.ok(from.x > 0.8 && from.z > shot.at.z - 0.1, what);
        assert.ok(from.y > 1.25 && from.y < 1.5, `${what}: olha um pouco de cima, ${from.y}`);
        assert.equal(shot.stage.clear, false);
    }
});

test('com o fogão virado, tudo gira junto com ele', () => {
    const base = stoveShot({ x: 0, z: 0, rot: 0 }, 'pan', open), back = stoveShot({ x: 5, z: -2, rot: Math.PI }, 'pan', open);
    assert.deepEqual([round(back.at.x), round(back.at.z)], [round(5 - base.at.x), round(-2 - base.at.z)]);
    assert.equal(Math.abs(turned(back.rot - base.rot - Math.PI)), 0);
    assert.equal(Math.abs(turned(back.stage.yaw - base.stage.yaw - Math.PI)), 0);
    assert.deepEqual([round(back.stage.pitch), round(back.stage.dist)], [round(base.stage.pitch), round(base.stage.dist)]);
});

test('um móvel no caminho da câmera: ela vai para o outro lado; sem nenhum lado livre, chega perto', () => {
    const left = stoveShot({ x: 0, z: 0, rot: 0 }, 'pan', { ...open, clear: from => from.x < 0 });
    assert.ok(eye(left.stage).x < -0.8);
    assert.equal(left.stage.clear, false);
    assert.equal(stoveShot({ x: 0, z: 0, rot: 0 }, 'pan', { ...open, clear: () => false }).stage.clear, true);
});

test('sem espaço na frente do fogão, a pessoa cozinha de onde está, virada para a panela', () => {
    const shot = stoveShot({ x: 0, z: 0, rot: 0 }, 'pan', { ...open, free: () => false, me: { x: 0.9, z: 0.2 } });
    assert.deepEqual(shot.at, { x: 0.9, z: 0.2 });
    assert.ok(Math.sin(shot.rot) < -0.9);
});
