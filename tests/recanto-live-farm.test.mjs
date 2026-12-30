import test from 'node:test';
import assert from 'node:assert/strict';
import { newFarmState } from '../src/recanto/farm-model.js';
import { cleanFarmCommand, diffLiveFarm, liveTileProof, mergeLiveFarm, resolveLiveFarmCommand, takeLiveFarm } from '../shared/recanto-live-farm.js';

const now = 1700000000000;
const pos = (x, z) => ({ x, z, yaw: 0, area: 'outside' });
const tileOp = (farm, kind, keys, item) => ({ kind, target: keys[0], item, before: keys.map(key => [key, liveTileProof(farm.tiles[key])]) });
const apply = (farm, result) => mergeLiveFarm(farm, result.patch, false);

test('colheita entra na cesta do dono e uma segunda colheita no mesmo quadrado perde', () => {
    const state = newFarmState(now);
    const request = tileOp(state, 'harvest', ['4,5']);
    const result = resolveLiveFarmCommand(state, request, pos(2, 5), { now, random: () => 0.9 });
    assert.equal(state.stats.harvested, 0);
    assert.deepEqual(result.progress, [['harvest', 'wheat', 1]]);
    const next = apply(state, result);
    assert.equal(next.inv['crop:wheat'], 1);
    assert.equal(next.stats.harvested, 1);
    assert.equal(resolveLiveFarmCommand(next, request, pos(2, 5), { now }), null);
});

test('rejeição de um quadrado da ação em área conserva toda a plantação', () => {
    const farm = newFarmState(now);
    farm.tools.sickle = 1;
    const request = tileOp(farm, 'harvest', ['4,5', '5,5']);
    farm.tiles['5,5'] = { c: 'beet', w: 0 };
    assert.equal(resolveLiveFarmCommand(farm, request, pos(2, 5), { now }), null);
    assert.equal(farm.tiles['4,5'].c, 'wheat');
    assert.equal(farm.stats.harvested, 0);
});

test('a prova de rega tolera Companhia e o visitante acrescenta carinho à planta', () => {
    const farm = newFarmState(now);
    const previous = tileOp(farm, 'harvest', ['4,5']);
    farm.tiles['4,5'].w -= 15_000;
    assert.ok(resolveLiveFarmCommand(farm, previous, pos(2, 5), { now }));
    farm.tiles['4,5'].w = 0;
    const result = resolveLiveFarmCommand(farm, tileOp(farm, 'water', ['4,5']), pos(2, 5), { now });
    assert.deepEqual(result.patch.tiles['4,5'], { c: 'wheat', w: now, h: 1 });
    assert.equal(result.energy, -1);
    assert.equal(result.water, -1);
    assert.equal(farm.water, 20);
});

test('arar, plantar e adubar só usam quadrados liberados e insumos reais', () => {
    const farm = newFarmState(now);
    delete farm.tiles['4,5'];
    farm.inv['seed:carrot'] = 1;
    farm.inv['item:adubo'] = 1;
    const tilled = apply(farm, resolveLiveFarmCommand(farm, tileOp(farm, 'till', ['4,5']), pos(2, 5), { now }));
    const planted = apply(tilled, resolveLiveFarmCommand(tilled, tileOp(tilled, 'plant', ['4,5'], 'seed:carrot'), pos(2, 5), { now }));
    assert.equal(planted.inv['seed:carrot'], undefined);
    planted.tiles['4,5'].w = now;
    const fertilized = apply(planted, resolveLiveFarmCommand(planted, tileOp(planted, 'fertilize', ['4,5'], 'item:adubo'), pos(2, 5), { now }));
    assert.equal(fertilized.tiles['4,5'].f, 1);
    assert.equal(fertilized.inv['item:adubo'], undefined);
    assert.equal(resolveLiveFarmCommand(farm, tileOp(farm, 'till', ['1,1']), pos(-1, 1), { now }), null);
    assert.equal(cleanFarmCommand({ kind: 'till', target: ['4,5'], before: [['4,5', '-']] }), null);
});

test('ração, produto dourado e fabricação passam pelas regras do dono', () => {
    const farm = newFarmState(now);
    farm.builds.push('galinheiro');
    farm.animals.push({ s: 'chicken', n: 'Pipoca', h: 5, f: 0, p: 0 });
    farm.inv['item:racao'] = 1;
    const feed = { kind: 'feed', target: 'Pipoca', before: 0 };
    const fed = apply(farm, resolveLiveFarmCommand(farm, feed, pos(-19, 4), { now }));
    assert.equal(fed.inv['item:racao'], undefined);
    const collect = { kind: 'collect', target: 'Pipoca', before: now };
    const harvested = apply(fed, resolveLiveFarmCommand(fed, collect, pos(-19, 4), { now: now + 8_000_000, random: () => 0 }));
    assert.equal(harvested.inv['prod:egg_gold'], 1);
    harvested.inv['prod:egg'] = 2;
    harvested.machines.batedeira = { n: 0, g: 0, s: 0 };
    const started = apply(harvested, resolveLiveFarmCommand(harvested, { kind: 'start-machine', target: 'batedeira', before: 0 }, pos(13, 4.6), { now }));
    assert.equal(started.machines.batedeira.n, 1);
    const final = apply(started, resolveLiveFarmCommand(started, { kind: 'collect-machine', target: 'batedeira', before: now }, pos(13, 4.6), { now: now + 4_000_000 }));
    assert.equal(final.inv['prod:mayo'], 1);
});

test('o retrato completo mantém campos pessoais fora do protocolo e remove itens zerados', () => {
    const farm = newFarmState(now);
    farm.inv['seed:carrot'] = 2;
    farm.water = 1;
    const snapshot = takeLiveFarm(farm);
    for (const field of ['energy', 'energyAt', 'water', 'daily', 'vila', 'visitSeq', 'updatedAt']) assert.equal(snapshot[field], undefined);
    const guest = mergeLiveFarm(newFarmState(now), snapshot, true);
    assert.equal(guest.water, 20);
    assert.equal(guest.inv['seed:carrot'], 2);
    assert.equal(mergeLiveFarm(guest, diffLiveFarm(snapshot, { ...snapshot, inv: {} }), false).inv['seed:carrot'], undefined);
});

test('dois clientes convergem após colher e uma repetição não dá outra colheita', async () => {
    const { attachLiveFarm } = await import('../src/recanto/live-farm.js');
    const win = new EventTarget(), doc = new EventTarget();
    doc.hidden = false;
    globalThis.window = win;
    globalThis.document = doc;
    const place = 'f:ana';
    const state = () => ({ connected: true, active: true, profile: { place }, position: { ...pos(2, 5), place } });
    const peers = [new Set(), new Set()];
    const socket = index => ({
        state: state(),
        listen(callback) { peers[index].add(callback); return () => peers[index].delete(callback); },
        farm(message) {
            queueMicrotask(() => peers[1 - index].forEach(callback => callback({}, structuredClone(message))));
            return true;
        }
    });
    const farm = newFarmState(), visitor = newFarmState();
    let pings = 0, debits = 0;
    const attach = (visiting, farm, index) => attachLiveFarm({
        live: socket(index), owner: 'ana', visiting, farm, place: () => place, speed: () => 1,
        changed() {}, progress() {}, persist: () => { pings++; }, toast() {},
        personal: { read: () => ({ energy: 60, water: 15 }), receipt: () => { debits++; } }
    });
    const ana = attach(false, farm, 0), beto = attach(true, visitor, 1);
    const wait = async predicate => {
        for (let i = 0; i < 40; i++) {
            if (predicate()) return;
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        assert.fail('A sincronização da fazenda não terminou.');
    };
    try {
        await wait(() => beto.joined);
        const command = tileOp(visitor, 'harvest', ['4,5']);
        assert.ok(beto.submit(command));
        await wait(() => !beto.waiting);
        assert.equal(farm.inv['crop:wheat'], 1);
        assert.equal(visitor.inv['crop:wheat'], 1);
        assert.equal(pings, 1);
        assert.equal(debits, 1);
        assert.ok(beto.submit(command));
        await wait(() => !beto.waiting);
        assert.deepEqual(takeLiveFarm(farm), takeLiveFarm(visitor));
        assert.equal(pings, 1);
        assert.equal(debits, 1);
    } finally {
        ana.dispose();
        beto.dispose();
        delete globalThis.window;
        delete globalThis.document;
    }
});

test('compras e construção debitam o preço da fazenda e respeitam a posição e a revisão', () => {
    const farm = newFarmState(now);
    farm.coins = 10_000;
    const seed = { kind: 'purchase', action: 'seed', target: 'wheat', amount: 3 };
    assert.equal(resolveLiveFarmCommand(farm, seed, pos(40, 40), { now }), null);
    const bought = apply(farm, resolveLiveFarmCommand(farm, seed, pos(-7.6, 6.4), { now }));
    assert.equal(bought.coins, 9_991);
    assert.equal(bought.inv['seed:wheat'], 3);
    const expand = { kind: 'estate', action: 'field', level: 0 };
    const grown = apply(bought, resolveLiveFarmCommand(bought, expand, pos(0.9, 8.4), { now }));
    assert.equal(grown.field, 1);
    assert.equal(grown.coins, 9_841);
    assert.equal(resolveLiveFarmCommand(grown, expand, pos(0.9, 8.4), { now }), null);
});

test('decoração conserva estoque e usa a validação de colisão da fazenda', async () => {
    const { furnitureProof } = await import('../shared/recanto-live-edit.js');
    const farm = newFarmState(now);
    farm.coins = 5_000;
    const bought = apply(farm, resolveLiveFarmCommand(farm, { kind: 'decorate', action: 'buy', target: 'wildflowers' }, pos(1, 2), { now }));
    const furniture = { i: 'wildflowers', x: 12, z: 18, r: 0 };
    // O móvel que só se ganha (a luminária da surpresa do dia) não sai da loja.
    assert.ok(!resolveLiveFarmCommand(farm, { kind: 'decorate', action: 'buy', plot: 'p1', target: 'lamp_star' }, pos(1, 2), { now })?.farm?.furn?.lamp_star);
    const place = { kind: 'decorate', action: 'place', furniture };
    assert.equal(resolveLiveFarmCommand(bought, place, pos(1, 2), { now, validateDecor: () => false }), null);
    const decorated = apply(bought, resolveLiveFarmCommand(bought, place, pos(1, 2), { now, validateDecor: () => true }));
    assert.deepEqual(decorated.garden.items, [furniture]);
    assert.equal(decorated.garden.stock.wildflowers, undefined);
    const store = { kind: 'decorate', action: 'store', index: 0, before: furnitureProof(furniture) };
    const kept = apply(decorated, resolveLiveFarmCommand(decorated, store, pos(1, 2), { now }));
    assert.equal(kept.garden.items.length, 0);
    assert.equal(kept.garden.stock.wildflowers, 1);
});

test('móveis internos e paredes exigem a área da casa e o estado anterior correto', () => {
    const farm = newFarmState(now);
    farm.coins = 1000;
    const buy = { kind: 'decorate', action: 'buy', target: 'chair', plot: 'p1' };
    assert.equal(resolveLiveFarmCommand(farm, buy, pos(-4, -9), { now }), null);
    const inside = { ...pos(-4, -9), area: 'p1' };
    const bought = apply(farm, resolveLiveFarmCommand(farm, buy, inside, { now }));
    assert.equal(bought.furn.chair, 1);
    const edit = { kind: 'decorate', action: 'plan', plot: 'p1', before: 'null', plan: { door: 3 } };
    assert.equal(resolveLiveFarmCommand(bought, edit, inside, { now, validatePlan: () => null }), null);
    const planned = apply(bought, resolveLiveFarmCommand(bought, edit, inside, { now, validatePlan: () => ({ door: 3 }) }));
    assert.deepEqual(planned.plots.p1.pl.casinha, { door: 3 });
    assert.equal(resolveLiveFarmCommand(planned, edit, inside, { now, validatePlan: () => ({ door: 4 }) }), null);
});
