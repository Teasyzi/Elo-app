// Pesca do Recanto: quem mora no lago, iscas, varas, o cesto e a luta.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
    FISH_ENERGY, RECANTO_BAITS, RECANTO_CATCH, RECANTO_FISH, RECANTO_RODS, ROD_KEY, WORM_KEY, addCatch, baitAppeal, baitCount, catchList,
    fishHint, fishKey, fishLives, fishValue, fishWeight, inWater, openWater, pickFish, pickJunk, readCatch, rodLevel, takeCatch, useBait, wormsFound
} from '../shared/recanto-fishing.js';
import { MURAL_FISH_KEY, NAMI_KEY } from '../shared/recanto-peixaria.js';
import { fightAngle, fightStep, newFight, openSide } from '../src/recanto/fishing-fight.js';
import { DEEP, createShoal } from '../src/recanto/fishing-shoal.js';
import { tacklePages } from '../src/recanto/fishing-ui.js';
import { migrateFarmState, newFarmState } from '../src/recanto/farm-model.js';
import { RECANTO_CROP_IDS } from '../shared/recanto.js';
import { RECANTO_PRODUCTS } from '../shared/recanto-animals.js';
import { saleInfo, saleList, saleTotal, sellItems } from '../shared/recanto-sale.js';
import { cleanFarmCommand, mergeLiveFarm, resolveLiveFarmCommand } from '../shared/recanto-live-farm.js';

const seeded = (seed = 7) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const byId = id => RECANTO_CATCH.find(fish => fish.id === id);
const day = { night: false, season: 0, place: 'farm' };
const caught = (world, n = 4000, random = seeded()) => { const count = {}; for (let k = 0; k < n; k++) { const f = pickFish(world, random); count[f.id] = (count[f.id] || 0) + 1; } return count; };

test('o álbum tem 12 peixes, todos com modelo no jogo', async () => {
    const bytes = await readFile(new URL('../public/recanto/models/tools.glb', import.meta.url)), { nodes } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
    const names = new Set(nodes.map(n => n.name));
    assert.equal(RECANTO_FISH.length, 12);
    [...RECANTO_CATCH, ...RECANTO_RODS].forEach(item => assert.ok(names.has(item.model), `falta ${item.model}`));
});

test('cada peixe especial só aparece na hora, na estação e no lago dele', () => {
    const seen = world => new Set(Object.keys(caught(world, 20000)));
    const spring = seen(day), common = ['lambari', 'acara', 'tilapia', 'traira', 'carpa', 'dourado'];
    assert.deepEqual([...spring].sort(), [...common].sort());
    assert.ok(seen({ ...day, season: 1 }).has('tucunare') && !seen({ ...day, season: 1, night: true }).has('tucunare'));
    assert.ok(seen({ ...day, season: 2 }).has('piau') && !seen({ ...day, season: 3 }).has('piau'));
    assert.ok(seen({ ...day, season: 3 }).has('truta'));
    const night = seen({ ...day, night: true });
    assert.ok(night.has('bagre') && night.has('pintado') && !spring.has('bagre'));
    assert.ok(seen({ ...day, place: 'vila' }).has('pirarucu') && !spring.has('pirarucu'));
    RECANTO_FISH.forEach(fish => assert.equal(!!fishHint(fish), !common.includes(fish.id), fish.id)); // a dica do álbum
});

test('o tamanho fica na faixa do peixe e a traíra prefere a noite', () => {
    const random = seeded(11);
    for (let k = 0; k < 3000; k++) { const f = pickFish(day, random), [a, b] = byId(f.id).size; assert.ok(Number.isInteger(f.cm) && f.cm >= a && f.cm <= b && f.grow >= 0 && f.grow <= 1); }
    assert.ok(caught({ ...day, night: true }).traira > caught(day).traira * 1.5);
});

test('pescar junto aumenta um pouco a chance dos raros', () => {
    const rare = together => { const n = caught({ ...day, together }, 30000); return (n.dourado || 0) / 30000; };
    assert.ok(rare(true) > rare(false) * 1.08 && rare(true) < rare(false) * 1.35, `${rare(false)} → ${rare(true)}`);
});

test('a isca certa chama o peixe certo e o do fundo só vem no fundo', () => {
    assert.ok(baitAppeal(byId('carpa'), 'milho') > baitAppeal(byId('carpa'), 'minhoca') * 2);
    assert.ok(baitAppeal(byId('traira'), 'minhoca') > baitAppeal(byId('traira'), 'milho'));
    assert.ok(baitAppeal(byId('dourado'), 'nada') < 1 && baitAppeal(byId('lambari'), 'nada') > 1);
    assert.equal(baitAppeal(byId('pintado'), 'minhoca', false), 0);
    assert.ok(baitAppeal(byId('pintado'), 'minhoca', true) > 0);
    assert.equal(baitAppeal(byId('carpa'), 'inventada'), baitAppeal(byId('carpa'), 'nada'));
});

test('minhoca e milho gastam do estoque; sem isca nunca acaba', () => {
    const inv = { [WORM_KEY]: 1, 'crop:corn': 2 };
    assert.deepEqual(Object.keys(RECANTO_BAITS), ['nada', 'minhoca', 'milho']);
    assert.equal(baitCount(inv, 'nada'), Infinity);
    assert.equal(useBait(inv, 'minhoca'), true);
    assert.equal(WORM_KEY in inv, false);
    assert.equal(useBait(inv, 'minhoca'), false);
    assert.equal(useBait(inv, 'milho'), true);
    assert.equal(inv['crop:corn'], 1);
    assert.equal(useBait(inv, 'nada'), true);
});

test('mexer na terra acha minhocas, mais ao arar do que ao colher', () => {
    const total = (what, random = seeded(3)) => { let n = 0; for (let k = 0; k < 2000; k++) n += wormsFound(what, 1, random); return n / 2000; };
    assert.ok(total('till') > 0.4 && total('till') < 0.7);
    assert.ok(total('harvest') > 0.1 && total('harvest') < total('till') / 2);
    assert.equal(wormsFound('till', 0), 0);
    assert.ok(wormsFound('till', 9, () => 0) === 9 && wormsFound('water', 9, () => 0) === 0);
});

test('a vara vale pelo nível guardado, com limite', () => {
    assert.equal(rodLevel({}), 0);
    assert.equal(rodLevel({ [ROD_KEY]: 2 }), 2);
    assert.equal(rodLevel({ [ROD_KEY]: 9 }), 2);
    assert.equal(rodLevel({ [ROD_KEY]: -3 }), 0);
    assert.deepEqual(RECANTO_RODS.map(rod => rod.price), [0, 1800, 6000]);
    RECANTO_RODS.slice(1).forEach((rod, i) => assert.ok(rod.reach > RECANTO_RODS[i].reach && rod.line > RECANTO_RODS[i].line));
});

test('o peixe grande vale mais que o pequeno da mesma espécie', () => {
    const { prize } = byId('dourado');
    assert.equal(fishValue({ id: 'dourado', grow: 0 }), Math.round(prize * 0.8));
    assert.equal(fishValue({ id: 'dourado', grow: 1 }), Math.round(prize * 1.4));
    assert.equal(fishValue({ id: 'nada', grow: 1 }), 0);
    assert.equal(fishWeight(10), '15 g');
    assert.match(fishWeight(62), /^3,3 kg$/);
});

test('o cesto guarda quantos, quanto valem e o recorde, numa chave por espécie', () => {
    const inv = {};
    const first = addCatch(inv, { id: 'carpa', cm: 40, grow: 0.33 });
    assert.deepEqual([first.fresh, first.record, first.worth], [true, false, fishValue({ id: 'carpa', grow: 0.33 })]);
    const small = addCatch(inv, { id: 'carpa', cm: 33, grow: 0.1 }), big = addCatch(inv, { id: 'carpa', cm: 58, grow: 0.93 });
    assert.deepEqual([small.fresh, small.record, big.fresh, big.record], [false, false, false, true]);
    assert.deepEqual(readCatch(inv, 'carpa'), { n: 3, sum: first.worth + small.worth + big.worth, best: 58 });
    assert.deepEqual(Object.keys(inv), [fishKey('carpa')]);
    assert.ok(Number.isSafeInteger(inv[fishKey('carpa')]));
    addCatch(inv, { id: 'bota', cm: 0, grow: 0.5 });
    assert.deepEqual(catchList(inv).map(c => [c.id, c.n]), [['carpa', 3], ['bota', 1]]);
});

test('devolver ao lago conta no álbum e não entra no cesto', () => {
    const inv = {}, back = addCatch(inv, { id: 'acara', cm: 20, grow: 0.8 }, { free: true });
    assert.deepEqual([back.fresh, back.worth], [true, 0]);
    assert.deepEqual(readCatch(inv, 'acara'), { n: 0, sum: 0, best: 20 });
    assert.deepEqual(catchList(inv), []);
});

test('vender tira do cesto sem perder moeda nem o recorde', () => {
    const inv = {};
    for (const [cm, grow] of [[31, 0.02], [44, 0.47], [59, 0.97]]) addCatch(inv, { id: 'carpa', cm, grow });
    const { sum } = readCatch(inv, 'carpa');
    const a = takeCatch(inv, 'carpa', 1), b = takeCatch(inv, 'carpa', 2);
    assert.equal(a + b, sum);
    assert.deepEqual(readCatch(inv, 'carpa'), { n: 0, sum: 0, best: 59 });
    assert.equal(takeCatch(inv, 'carpa', 1), null);
    addCatch(inv, { id: 'bota', cm: 0, grow: 0.5 });
    takeCatch(inv, 'bota', 1);
    assert.equal(fishKey('bota') in inv, false); // sem recorde, a chave some
});

test('o cesto cheio aguenta: a conta continua inteira', () => {
    const inv = {};
    for (let k = 0; k < 1500; k++) addCatch(inv, { id: 'pirarucu', cm: 160, grow: 1 });
    const { n, sum, best } = readCatch(inv, 'pirarucu');
    assert.ok(n === 999 && sum === 999 * fishValue({ id: 'pirarucu', grow: 1 }) && best === 160);
    assert.ok(Number.isSafeInteger(inv[fishKey('pirarucu')]));
});

test('a caixa de venda aceita peixe pelo valor de cada um, e o álbum fica', () => {
    const farm = { ...newFarmState(0), coins: 0 };
    farm.inv = { 'crop:carrot': 2, [WORM_KEY]: 4, [ROD_KEY]: 1 };
    addCatch(farm.inv, { id: 'carpa', cm: 31, grow: 0 }); addCatch(farm.inv, { id: 'carpa', cm: 60, grow: 1 });
    addCatch(farm.inv, { id: 'acara', cm: 20, grow: 0.8 }, { free: true }); // só no álbum: não aparece à venda
    const { sum } = readCatch(farm.inv, 'carpa'), key = fishKey('carpa');
    assert.deepEqual(saleList(farm.inv).map(i => [i.key, i.n]), [['crop:carrot', 2], [key, 2]]);
    assert.equal(saleInfo(key, farm.inv).price, Math.round(sum / 2));
    assert.equal(saleTotal(farm.inv, key, 2), sum);
    assert.equal(saleTotal(farm.inv, 'crop:carrot', 2), 80);
    const half = saleTotal(farm.inv, key, 1);
    assert.deepEqual(sellItems(farm, [[key, 1]]), { coins: half, n: 1 });
    assert.deepEqual(sellItems(farm), { coins: 80 + sum - half, n: 3 });
    assert.equal(readCatch(farm.inv, 'carpa').best, 60);
    assert.deepEqual([farm.inv[WORM_KEY], farm.inv[ROD_KEY]], [4, 1]);
    assert.equal(sellItems(farm), null);
});

test('na fazenda do par, o dono confere e vende o peixe pedido', () => {
    const farm = newFarmState(0), crate = { x: 10.8, z: 3, yaw: 0, area: 'outside' }, key = fishKey('traira');
    addCatch(farm.inv, { id: 'traira', cm: 40, grow: 0.75 });
    const command = cleanFarmCommand({ kind: 'sell-some', items: [[key, 1]] });
    assert.ok(command);
    const before = farm.coins, result = resolveLiveFarmCommand(farm, command, crate, { now: 0 }), next = mergeLiveFarm(farm, result.patch, false);
    assert.equal(next.coins - before, fishValue({ id: 'traira', grow: 0.75 }));
    assert.equal(resolveLiveFarmCommand(next, command, crate, { now: 0 }), null);
    assert.equal(cleanFarmCommand({ kind: 'sell-some', items: [[ROD_KEY, 1]] }), null);
});

test('a fazenda salva guarda peixes, iscas e vara, dentro do limite das Rules', () => {
    const farm = newFarmState(0);
    farm.inv = { [ROD_KEY]: 2, [WORM_KEY]: 12 };
    RECANTO_CATCH.forEach(fish => addCatch(farm.inv, { id: fish.id, cm: fish.size?.[1] || 0, grow: 1 }));
    RECANTO_CROP_IDS.forEach(id => { farm.inv['seed:' + id] = 5; farm.inv['crop:' + id] = 5; });
    Object.keys(RECANTO_PRODUCTS).forEach(id => { farm.inv['prod:' + id] = 2; });
    ['egg', 'milk', 'wool', 'mayo', 'cheese', 'cloth'].forEach(id => { farm.inv[`prod:${id}_gold`] = 1; });
    ['racao', 'adubo', 'adubo_sorte', 'aspersor'].forEach(id => { farm.inv['item:' + id] = 3; });
    farm.inv[NAMI_KEY] = farm.inv[MURAL_FISH_KEY] = 1; // o pedido da Nami e o papel de peixe do mural
    assert.deepEqual(migrateFarmState(JSON.parse(JSON.stringify(farm))).inv, farm.inv);
    assert.ok(Object.keys(farm.inv).length <= 64, `${Object.keys(farm.inv).length} itens: passou do limite das Rules`);
});

test('do fundo do lago vem bota ou, mais raro, a concha', () => {
    const n = { bota: 0, concha: 0 }, random = seeded(5);
    for (let k = 0; k < 1000; k++) n[pickJunk(random).id]++;
    assert.ok(n.bota > n.concha * 1.5 && n.concha > 150);
    assert.equal(fishLives(byId('bota'), day), false);
});

// ---------- A luta ----------
// Uma pessoa jogando: demora 0,28 s para soltar quando o peixe corre, e solta também se a linha fica muito vermelha.
const play = (options, { style = 'gente', react = 0.28, max = 90, seed = 7 } = {}) => {
    const random = seeded(seed), fight = newFight({ dist: 3.2, ...options, random }), dt = 1 / 60;
    let held = true, since = 0, t = 0, peak = 0;
    for (; t < max && !fight.end; t += dt) {
        since = fight.dash > 0 ? since + dt : 0; peak = Math.max(peak, fight.tension);
        if (style === 'gente') { const stop = since > react || fight.tension > 0.88; if (stop) held = false; else if (fight.tension < 0.6) held = true; } else held = style === 'segura';
        fightStep(fight, dt, held, random);
    }
    return { end: fight.end, t, peak };
};
const many = (options, how, n = 60) => Array.from({ length: n }, (_, i) => play(options, { ...how, seed: 101 + i * 97 }));
const mean = list => list.reduce((sum, r) => sum + r.t, 0) / list.length;

test('a luta: o pequeno sai logo, o grande cansa a pessoa', () => {
    const small = many({ cm: 11, line: 1 }), mid = many({ cm: 30, line: 1 }), big = many({ cm: 64, line: 1 });
    [small, mid, big].forEach((runs, i) => assert.ok(runs.filter(r => r.end === 'landed').length >= runs.length * 0.9, `${i}: ${runs.map(r => r.end)}`));
    assert.ok(mean(small) < 4 && mean(mid) > mean(small) * 1.7 && mean(big) > 10 && mean(big) < 28, `${mean(small)} ${mean(mid)} ${mean(big)}`);
});

test('a luta: segurar sem parar arrebenta a linha no peixe grande, não no pequeno', () => {
    assert.ok(many({ cm: 60, line: 1 }, { style: 'segura' }).every(r => r.end === 'snapped'));
    assert.ok(many({ cm: 11, line: 1 }, { style: 'segura' }).every(r => r.end === 'landed'));
});

test('a luta: quem larga a linha perde o peixe', () => {
    assert.ok(many({ cm: 30, line: 1 }, { style: 'solta' }).every(r => r.end === 'loose'));
});

test('a luta: a vara melhor cansa o peixe mais depressa e aguenta mais', () => {
    const [bamboo, , carbon] = RECANTO_RODS, runs = line => many({ cm: 64, line });
    assert.ok(mean(runs(carbon.line)) < mean(runs(bamboo.line)) * 0.85, `${mean(runs(bamboo.line))} → ${mean(runs(carbon.line))}`);
    const careless = line => many({ cm: 45, line }, { react: 1.6 }).filter(r => r.end === 'landed').length;
    assert.ok(careless(carbon.line) >= careless(bamboo.line));
});

test('a luta: o gigante no bambu não deixa segurar nem descansado; no carbono deixa', () => {
    const steady = line => { const fight = newFight({ cm: 150, line, dist: 3.2, random: () => 0.5 }); fight.rest = 99; for (let k = 0; k < 140 && !fight.end; k++) fightStep(fight, 1 / 60, true, () => 0.5); return fight.end; };
    assert.equal(steady(RECANTO_RODS[0].line), 'snapped');
    assert.notEqual(steady(RECANTO_RODS[2].line), 'snapped');
    RECANTO_RODS.forEach(({ line }, i) => { const giant = many({ cm: 160, line }); assert.ok(giant.filter(r => r.end === 'landed').length >= giant.length * 0.85 && mean(giant) < 45, `${i}: ${mean(giant)}`); });
});

test('a luta: bota velha vem sem brigar', () => {
    assert.ok(many({ heavy: true, line: 1 }).every(r => r.end === 'landed' && r.t < 8));
    assert.equal(FISH_ENERGY, 4);
});

test('a luta: da margem, o peixe sai da água onde a água acaba', () => {
    const fight = newFight({ cm: 11, line: 1, dist: 3.2, random: () => 0.5 }); fight.land = 2;
    while (!fight.end) fightStep(fight, 1 / 60, fight.dash <= 0, () => 0.5);
    assert.equal(fight.end, 'landed');
    assert.ok(fight.dist < 2 && fight.dist > 1.9, String(fight.dist));
    // O grande ainda forte não sai de primeira: chega perto da beira e corre de novo.
    const big = newFight({ cm: 64, line: 1, dist: 2.45, random: () => 0.5 }); big.land = 2; big.rest = 9;
    let ran = false; for (let k = 0; k < 60 && !big.end; k++) ran = fightStep(big, 1 / 60, true, () => 0.5) || ran;
    assert.ok(ran && big.end !== 'landed');
});

// ---------- As sombras no lago ----------
const lake = { x: 40, z: -8, rx: 3.6, rz: 2.8, place: 'farm', deck: p => (p.x > 42 && Math.abs(p.z + 8) < 0.4 ? 0.15 : 0), boat: { x: 39, z: -9.4, r: 0.6 } };
const swimFor = (shoal, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { shoal.update(1 / 30); each(); } };

test('as sombras nadam sempre dentro do lago, e o peixe do fundo só no meio', () => {
    const shoal = createShoal({ water: lake, world: () => ({ night: true, season: 0, place: 'farm' }), random: seeded(11) });
    assert.equal(shoal.list.length, 6);
    let deep = 0;
    swimFor(shoal, 240, () => shoal.list.forEach(f => {
        assert.ok(inWater(lake, f.x, f.z) < 0.9, `saiu do lago: ${inWater(lake, f.x, f.z)}`);
        if (f.deep) { deep++; assert.ok(inWater(lake, f.x, f.z) < DEEP, 'o do fundo foi para o raso'); }
    }));
    assert.ok(deep > 0, 'nenhum peixe do fundo apareceu no teste');
});

test('a boia chama um peixe, que chega nela; assustado, foge', () => {
    const shoal = createShoal({ water: lake, world: () => day, random: seeded(5) }), bob = { x: 40.4, z: -7.6 };
    const fish = shoal.call(bob, 'minhoca');
    assert.equal(fish.state, 'come');
    let left = 12; while (fish.state === 'come' && left > 0) { shoal.update(1 / 30, bob); left -= 1 / 30; }
    assert.equal(fish.state, 'near', 'não chegou na boia');
    assert.ok(Math.hypot(fish.x - bob.x, fish.z - bob.z) < 1.2);
    shoal.scare(fish);
    const was = { x: fish.x, z: fish.z }; swimFor(shoal, 0.6);
    assert.ok(fish.state !== 'near' && Math.hypot(fish.x - was.x, fish.z - was.z) > 0.3, 'não fugiu');
});

test('a isca escolhe quem vem, e a boia no raso não chama o peixe do fundo', () => {
    const calls = bait => { const n = {}; for (let k = 0; k < 400; k++) { const shoal = createShoal({ water: lake, world: () => day, random: seeded(k + 1) }), fish = shoal.call({ x: 40, z: -8 }, bait); n[fish.id] = (n[fish.id] || 0) + 1; } return n; };
    assert.ok(calls('milho').carpa > calls('minhoca').carpa * 2);
    const shoal = createShoal({ water: lake, world: () => day, random: seeded(3) });
    shoal.list.forEach(f => { f.id = 'pintado'; f.deep = true; });
    assert.equal(shoal.call({ x: 40 + 3.6 * 0.8, z: -8 }, 'minhoca'), null);
    assert.ok(shoal.call({ x: 40, z: -8 }, 'minhoca'));
});

test('o peixe que saiu da água não volta: outro entra no lugar', () => {
    const shoal = createShoal({ water: lake, world: () => day, random: seeded(9) }), fish = shoal.call({ x: 40, z: -8 }, 'minhoca');
    shoal.hook(fish); shoal.take(fish);
    assert.equal(fish.state, 'gone');
    const before = `${fish.id} ${fish.cm} ${fish.grow}`;
    shoal.calm();
    assert.equal(fish.state, 'swim');
    assert.notEqual(`${fish.id} ${fish.cm} ${fish.grow}`, before);
    assert.equal(fish.alpha, 0, 'o novo aparece aos poucos');
});

test('amanheceu: os peixes da noite vão embora', () => {
    let night = true;
    const shoal = createShoal({ water: lake, world: () => ({ night, season: 0, place: 'farm' }), random: seeded(21) });
    shoal.list.slice(0, 3).forEach(f => { f.id = 'bagre'; });
    night = false; swimFor(shoal, 90);
    assert.ok(shoal.list.every(f => fishLives(byId(f.id), day)), shoal.list.map(f => f.id).join());
});

// ---------- Caixa de pesca ----------
test('o álbum mostra os 12: o pescado com o recorde, os outros só com a dica', () => {
    const inv = {}; addCatch(inv, { id: 'carpa', cm: 44, grow: 0.4 });
    const html = tacklePages.album(inv);
    assert.equal(html.match(/pesca-item/g).length, 12);
    assert.ok(html.includes('Carpa') && html.includes('44 cm'));
    assert.ok(!html.includes('Pirarucu') && html.includes('Lendário'), 'não conta o nome de quem falta, só a dica');
});

test('o cesto mostra quantos, o maior e quanto valem; vazio, diz o que fazer', () => {
    const inv = {}; addCatch(inv, { id: 'carpa', cm: 44, grow: 0.4 }); addCatch(inv, { id: 'carpa', cm: 31, grow: 0.1 }); addCatch(inv, { id: 'bota', cm: 0, grow: 0.5 });
    const html = tacklePages.cesto(inv), worth = fishValue({ id: 'carpa', grow: 0.4 }) + fishValue({ id: 'carpa', grow: 0.1 });
    assert.ok(html.includes(`🪙 ${worth}`) && html.includes('44 cm') && html.includes('Bota velha'));
    assert.ok(!html.includes('0 cm'));
    assert.match(tacklePages.cesto({}), /vazio/);
});

test('as iscas mostram quantas há e não deixam escolher a que acabou', () => {
    const html = tacklePages.iscas({ [WORM_KEY]: 3 }, 'minhoca');
    assert.match(html, /recantoFishBait\('minhoca'\)" aria-pressed="true"/);
    assert.match(html, /aria-pressed="false" disabled[^>]*>(?:(?!<\/button>).)*Milho/s);
});

test('as varas: a sua, as melhores à venda e a mais simples já superada', () => {
    const shop = (level, coins) => tacklePages.varas({ [ROD_KEY]: level }, coins);
    assert.match(shop(0, 2000), /recantoFishRod\(1\)/);
    assert.match(shop(0, 2000), /disabled data-click="recantoFishRod\(2\)"/, 'sem moedas para a de carbono');
    assert.ok(!shop(2, 99999).includes('recantoFishRod'), 'quem tem a melhor não compra mais nada');
});

test('na luta, o peixe dá a volta no barco em vez de passar por dentro dele', () => {
    const boat = { x: 0, z: 4, r: 1.2 }, blocked = (angle, dist) => Math.hypot(Math.sin(angle) * dist - boat.x, Math.cos(angle) * dist - boat.z) < boat.r;
    for (const [start, from] of [[-0.3, 6], [0.3, 6], [0.02, 5.4], [0, 2.6]]) {
        const fight = { dist: from, swing: start > 0 ? -1 : 1, dash: 1, p: 1 };
        let angle = start, inside = 0;
        for (let i = 0; i < 600; i++) {
            fight.dist += (from > 4 ? -1 : 1) * 0.6 / 60;
            angle = fightAngle(fight, angle, 0, 1 / 60, blocked);
            if (blocked(angle, fight.dist)) inside++;
        }
        assert.ok(inside < 30, `entrou no barco por ${inside} quadros saindo de ${start}`);
        assert.ok(Math.abs(angle) < 1.2, 'não dá a volta no lago inteiro');
    }
});

test('a câmera da pesca fica do lado que não tem telhado nem parede na frente', () => {
    const shot = { x: 2, z: 3, back: 0.4, side: 0.52, pitch: 0.46, dist: 3.5 }, seen = [];
    assert.equal(openSide(shot, eye => { seen.push(eye); return true; }), 1, 'livre: o lado de sempre');
    const [eye] = seen, angle = shot.back + Math.PI + shot.side;
    assert.ok(Math.abs(Math.hypot(eye.x - shot.x, eye.z - shot.z) - 3.5 * Math.cos(0.46)) < 1e-9);
    assert.ok(Math.abs(Math.sin(angle) * (eye.x - shot.x) + Math.cos(angle) * (eye.z - shot.z) - 3.5 * Math.cos(0.46)) < 1e-9, 'atrás da pessoa, para o lado');
    assert.equal(openSide(shot, at => at.x !== eye.x), -1, 'telhado de um lado: vai para o outro');
    assert.equal(openSide(shot, () => false), 1, 'fechado dos dois lados: fica no de sempre');
});

test('sem nada na frente, o peixe vai e volta na frente da pessoa', () => {
    const fight = { dist: 4, swing: 1, dash: 1, p: 1 }, seen = [];
    let angle = 2;
    for (let i = 0; i < 900; i++) { angle = fightAngle(fight, angle, 2, 1 / 60, () => false); seen.push(angle - 2); }
    assert.ok(Math.max(...seen) > 0.35 && Math.max(...seen) < 0.5);
    assert.ok(Math.min(...seen) < -0.35 && Math.min(...seen) > -0.5);
});
