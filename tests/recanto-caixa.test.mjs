import test from 'node:test';
import assert from 'node:assert/strict';
import { newFarmState } from '../src/recanto/farm-model.js';
import { saleInfo, saleList, sellItems } from '../shared/recanto-sale.js';
import { cleanFarmCommand, mergeLiveFarm, resolveLiveFarmCommand } from '../shared/recanto-live-farm.js';
import { liveMessage } from '../shared/recanto-live.js';
import { recantoFeiraDay, recantoFeiraDeals, recantoFeiraPrice, recantoMuralOrders, recantoMuralWeek } from '../shared/recanto-vila.js';
import { saleHints } from '../src/recanto/sale-box.js';

const now = 1798484000000;
const crate = { x: 10.8, z: 3, yaw: 0, area: 'outside' };
const farmWith = inv => { const farm = newFarmState(now); farm.coins = 100; farm.stats.earned = 0; farm.inv = { 'seed:carrot': 3, 'item:racao': 2, ...inv }; return farm; };

test('a caixa lista só o que tem preço, com nome, quantidade e valor', () => {
    const list = saleList({ 'seed:carrot': 3, 'item:racao': 2, 'crop:carrot': 4, 'prod:egg_gold': 1, 'crop:nada': 5, 'crop:corn': 0, 'crop:constructor': 9 });
    assert.deepEqual(list.map(i => [i.key, i.n, i.price]), [['crop:carrot', 4, 40], ['prod:egg_gold', 1, 90]]);
    assert.equal(list[0].name, 'Cenoura');
    assert.equal(saleInfo('seed:carrot'), null);
    assert.equal(saleInfo(undefined), null);
});

test('vender o que foi escolhido deixa o resto guardado', () => {
    const farm = farmWith({ 'crop:carrot': 12, 'crop:pumpkin': 6 });
    assert.deepEqual(sellItems(farm, [['crop:carrot', 5]]), { coins: 200, n: 5 });
    assert.equal(farm.inv['crop:carrot'], 7);
    assert.equal(farm.inv['crop:pumpkin'], 6);
    assert.equal(farm.coins, 300);
    assert.equal(farm.stats.earned, 200);
    assert.deepEqual(sellItems(farm, [['crop:carrot', 7]]), { coins: 280, n: 7 });
    assert.equal('crop:carrot' in farm.inv, false);
});

test('vender tudo não mexe em sementes nem em ração', () => {
    const farm = farmWith({ 'crop:carrot': 2, 'prod:egg': 3 });
    assert.deepEqual(sellItems(farm), { coins: 215, n: 5 });
    assert.deepEqual(farm.inv, { 'seed:carrot': 3, 'item:racao': 2 });
    assert.equal(sellItems(farm), null);
});

test('um pedido errado não vende nada', () => {
    for (const picks of [[], [['crop:carrot', 3]], [['crop:carrot', 0]], [['crop:carrot', -1]], [['crop:carrot', 1.5]], [['seed:carrot', 1]],
        [['crop:carrot', 1], ['crop:carrot', 1]], [['crop:carrot', 1], ['crop:corn', 1]]]) {
        const farm = farmWith({ 'crop:carrot': 2 }), before = structuredClone(farm);
        assert.equal(sellItems(farm, picks), null, JSON.stringify(picks));
        assert.deepEqual(farm, before);
    }
});

test('na fazenda do par, o dono confere e vende só o escolhido', () => {
    const farm = farmWith({ 'crop:carrot': 12, 'crop:pumpkin': 6 });
    const command = { kind: 'sell-some', items: [['crop:carrot', 5]] };
    const result = resolveLiveFarmCommand(farm, command, crate, { now });
    assert.deepEqual(result.progress, [['sell', '', 5]]);
    const next = mergeLiveFarm(farm, result.patch, false);
    assert.equal(next.coins, 300);
    assert.equal(next.inv['crop:carrot'], 7);
    assert.equal(next.inv['crop:pumpkin'], 6);
    assert.equal(farm.inv['crop:carrot'], 12);
    assert.equal(resolveLiveFarmCommand(farm, { kind: 'sell-some', items: [['crop:carrot', 13]] }, crate, { now }), null);
    assert.equal(resolveLiveFarmCommand(farm, command, { ...crate, x: 0 }, { now }), null);
});

test('o "vender tudo" das versões antigas continua valendo', () => {
    const farm = farmWith({ 'crop:carrot': 2, 'prod:egg': 3 });
    const result = resolveLiveFarmCommand(farm, { kind: 'sell' }, crate, { now });
    assert.deepEqual(result.progress, [['sell', '', 5]]);
    assert.equal(mergeLiveFarm(farm, result.patch, false).coins, 315);
});

test('o servidor deixa passar só listas de venda bem formadas', () => {
    const ok = { kind: 'sell-some', items: [['crop:carrot', 5], ['prod:egg_gold', 1]] };
    assert.deepEqual(cleanFarmCommand({ ...ok, extra: 1 }), ok);
    for (const items of [undefined, [], 'crop:carrot', [['crop:carrot']], [['seed:carrot', 1]], [['crop:carrot', 0]], [['crop:carrot', 1.2]], [['crop:carrot', 1e9]],
        [['crop:carrot', 1], ['crop:carrot', 2]], [["crop:x')", 1]], Array.from({ length: 61 }, (_, i) => ['crop:' + 'a'.repeat(i + 1), 1])]) {
        assert.equal(cleanFarmCommand({ kind: 'sell-some', items }), null, JSON.stringify(items)?.slice(0, 60));
    }
    const op = { t: 'op', id: 'abc', client: 'c1', seq: 1, place: 'f:ana', epoch: 'e1', command: ok, energy: 10, water: 2 };
    assert.deepEqual(liveMessage(op, ['ana', 'beto'])?.command, ok);
});

test('os avisos falam do que falta no mural e do que a feira paga melhor hoje', () => {
    const farm = farmWith({});
    const orders = recantoMuralOrders(recantoMuralWeek(now)), [first] = orders;
    farm.vila = { w: recantoMuralWeek(now), p: [1, 0, 0], c: [0, 0, 0] };
    assert.deepEqual(saleHints(farm, now)(first.key), { kind: 'mural', text: `Mural da vila pede ${first.goal - 1}` });
    farm.vila.p = orders.map(o => o.goal);
    const hint = saleHints(farm, now), day = recantoFeiraDay(now), deals = recantoFeiraDeals(day);
    const [up] = Object.entries(deals).find(([, m]) => m > 1), [down] = Object.entries(deals).find(([, m]) => m < 1);
    assert.deepEqual(hint(up), { kind: 'feira', text: `Feira paga 🪙 ${recantoFeiraPrice(up, saleInfo(up).price, day).toLocaleString('pt-BR')} hoje` });
    assert.equal(hint(down), null);
    farm.vila = { w: recantoMuralWeek(now) - 1, p: orders.map(o => o.goal), c: [1, 1, 1] };
    assert.deepEqual(saleHints(farm, now)(first.key), { kind: 'mural', text: `Mural da vila pede ${first.goal}` });
});
