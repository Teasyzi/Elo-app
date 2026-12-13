import test from 'node:test';
import assert from 'node:assert/strict';
import { RECANTO_CROPS, RECANTO_CROP_IDS, recantoCropProgress, recantoEnergyNow } from '../shared/recanto.js';
import { cellInRects, unlockedFieldRects } from '../shared/recanto-farm.js';
import { RECANTO_PRODUCTS, productInfo } from '../shared/recanto-animals.js';
import { migrateFarmState, newFarmState } from '../src/recanto/farm-model.js';
import {
    PERK_MAX, RECANTO_GREENHOUSE, RECANTO_LUCKY, RECANTO_PERK_IDS, RECANTO_SPRINKLER, RECANTO_SURPRISE, RECANTO_TREE, RECANTO_TREE_IDS,
    companyShift, companyStep, doubleChance, energyMax, greenhouseSeedsLeft, otherSeasonSeeds, perkNextPrice, perkValue, runSprinklers, soilBoost, surpriseSeed, treeProgress, treeSize, walkBoost
} from '../shared/recanto-perks.js';

const HOUR = 60 * 60 * 1000;
const maxed = { perks: Object.fromEntries(RECANTO_PERK_IDS.map(id => [id, PERK_MAX])) };

test('fazenda nova e fazenda de antes da loja não ganham campos novos', () => {
    const s = migrateFarmState(newFarmState());
    assert.ok(!('perks' in s) && !('gear' in s));
    assert.equal(energyMax(s), 100);
    assert.equal(soilBoost(s) * walkBoost(s), 1);
    assert.equal(doubleChance(s, { f: 1 }), 0);
});

test('melhorias: níveis param no 5 e o preço acaba no último', () => {
    const s = migrateFarmState({ ...newFarmState(), energy: 148, perks: { soil: 99, breath: 5, legs: 'x', hands: -2, inventada: 3 } });
    assert.deepEqual(s.perks, { soil: 5, breath: 5 });
    assert.equal(s.energy, 148); // cabe, por causa do Fôlego
    assert.equal(perkNextPrice(s, 'soil'), null);
    assert.equal(perkNextPrice(s, 'hands'), 500);
});

test('Companhia e Terra boa somam no máximo +35% de crescimento', () => {
    const now = 100 * HOUR, crop = RECANTO_CROPS.corn, hour = HOUR;
    const base = recantoCropProgress(crop, now - hour, now, 1);
    // Uma hora inteira perto da plantação, com as duas no máximo.
    const watered = now - hour - companyShift(hour, perkValue(maxed, 'company'), maxed);
    const best = recantoCropProgress(crop, watered, now, soilBoost(maxed));
    assert.ok(Math.abs(best / base - 1.35) < 1e-9);
});

test('Companhia sobe 1% por minuto, para no teto e cai 3 vezes mais rápido longe', () => {
    let v = 0;
    for (let s = 0; s < 120; s++) v = companyStep(v, 15, true, 1);
    assert.ok(Math.abs(v - 2) < 1e-9);
    for (let s = 0; s < 3600; s++) v = companyStep(v, 15, true, 1);
    assert.equal(v, 15);
    for (let s = 0; s < 60; s++) v = companyStep(v, 15, false, 1);
    assert.ok(Math.abs(v - 12) < 1e-9);
    assert.equal(companyStep(5, 0, true, 1), 0); // sem a melhoria não há bônus
});

test('Fôlego: a barra maior enche nas mesmas 2 horas', () => {
    assert.equal(recantoEnergyNow(0, 1, 1 + 2 * HOUR, 1, energyMax(maxed)), 150);
    assert.equal(recantoEnergyNow(0, 1, 1 + HOUR, 1, energyMax(maxed)), 75);
    assert.equal(recantoEnergyNow(0, 1, 1 + 9 * HOUR), 100);
});

test('aspersor: rega só o que está plantado e seco em volta, até o limite do dia', () => {
    const tiles = { '5,5': { c: '', w: 0, s: 1, d: 0, n: 0 } };
    for (let i = 4; i <= 6; i++) for (let j = 4; j <= 6; j++) if (i !== 5 || j !== 5) tiles[`${i},${j}`] = { c: 'carrot', w: 0 };
    tiles['4,4'].w = 7; tiles['6,6'].c = ''; tiles['8,5'] = { c: 'carrot', w: 0 };
    assert.equal(runSprinklers(tiles, 99, 1)[0].cells.length, 6);
    assert.equal(tiles['4,4'].w, 7);
    assert.equal(tiles['8,5'].w, 0);
    assert.equal(tiles['5,5'].n, 6);
    assert.equal(runSprinklers(tiles, 100, 1).length, 0); // nada seco: não gasta
    for (let k = 0; k < 10; k++) { Object.values(tiles).forEach(t => { if (t.c) t.w = 0; }); runSprinklers(tiles, 200, 1); }
    assert.equal(tiles['5,5'].n, RECANTO_SPRINKLER.perDay);
    Object.values(tiles).forEach(t => { if (t.c) t.w = 0; });
    assert.ok(runSprinklers(tiles, 300, 2)[0].cells.length > 0); // dia novo
});

test('o save guarda aspersor, adubo da sorte, estufa e pomar, e descarta o que não existe', () => {
    const s = migrateFarmState({
        ...newFarmState(), inv: { 'item:aspersor': 2, 'prod:apple': 3 },
        tiles: { '4,5': { c: 'corn', w: 3, s: 1, d: 9, n: 4 }, '5,5': { c: 'corn', w: 1, f: 2 }, '6,5': { c: 'corn', w: 1, f: 'sim' }, '7,5': { c: '', w: 0, f: 1 } },
        gear: { gh: 1, gd: 9, gn: 50, tr: { pear: { t: 5, h: 8 }, baoba: { t: 5 }, apple: {} } }
    });
    assert.deepEqual(s.tiles['4,5'], { c: '', w: 0, s: 1, d: 9, n: 4 });
    assert.deepEqual([s.tiles['5,5'].f, s.tiles['6,5'].f, s.tiles['7,5'].f], [2, 1, undefined]);
    assert.deepEqual(s.gear, { gh: 1, gd: 9, gn: 12, tr: { pear: { t: 5, h: 8 } } });
    assert.deepEqual(migrateFarmState(JSON.parse(JSON.stringify(s))), s);
    assert.equal(s.inv['item:aspersor'], 2);
});

test('estufa: abre 6 quadrados que não encostam na plantação e vende 12 sementes por dia', () => {
    const s = { ...newFarmState(), gear: { gh: 1 } }, before = unlockedFieldRects(newFarmState()), after = unlockedFieldRects(s);
    const { i0, i1, j0, j1 } = RECANTO_GREENHOUSE.field;
    assert.equal((i1 - i0 + 1) * (j1 - j0 + 1), 6);
    assert.equal(after.length, before.length + 1);
    [1, 2, 3].forEach(field => { for (let i = i0 - 1; i <= i1 + 1; i++) for (let j = j0 - 1; j <= j1 + 1; j++) assert.ok(!cellInRects(unlockedFieldRects({ ...newFarmState(), field }), i, j)); });
    assert.equal(greenhouseSeedsLeft(newFarmState(), 5), 0);
    assert.equal(greenhouseSeedsLeft({ gear: { gh: 1, gd: 5, gn: 10 } }, 5), 2);
    assert.equal(greenhouseSeedsLeft({ gear: { gh: 1, gd: 4, gn: 10 } }, 5), 12);
});

test('semente surpresa: sempre de outra estação e sem lucro por hora acima da melhor da época', () => {
    for (let season = 0; season < 4; season++) {
        const list = otherSeasonSeeds(season);
        assert.ok(list.length && list.every(id => !RECANTO_CROPS[id].seasons.includes(season)));
        assert.ok(list.includes(surpriseSeed(season, () => 0.9999)) && list.includes(surpriseSeed(season, () => 0)));
        const perHour = (c, seed) => (c.sellPrice - seed) / (c.growMs / HOUR);
        const average = list.reduce((n, id) => n + perHour(RECANTO_CROPS[id], RECANTO_SURPRISE.price), 0) / list.length;
        const best = Math.max(...RECANTO_CROP_IDS.filter(id => RECANTO_CROPS[id].seasons.includes(season)).map(id => perHour(RECANTO_CROPS[id], RECANTO_CROPS[id].seedPrice)));
        assert.ok(average <= best * 1.05, `estação ${season}: ${average} contra ${best}`);
    }
});

test('pomar: muda cresce com a primeira fruta, e cada colheita espera 12 horas', () => {
    const t = { t: 1000, h: 0 };
    assert.ok(treeSize(t, 1000) < 0.5);
    assert.equal(treeProgress(t, 1000 + 6 * HOUR), 0.5);
    assert.equal(treeSize(t, 1000 + 12 * HOUR), 1);
    assert.equal(treeProgress({ t: 1000, h: 1000 + 12 * HOUR }, 1000 + 12 * HOUR), 0);
    assert.equal(treeSize({ t: 1000, h: 2000 }, 2001), 1); // depois da primeira colheita já é árvore grande
    RECANTO_TREE_IDS.forEach(id => assert.equal(productInfo(`prod:${id}`)?.name, RECANTO_PRODUCTS[id].name)); // cada árvore dá uma fruta que existe
    // Uma árvore se paga em 5 dias colhendo duas vezes por dia.
    assert.equal(RECANTO_TREE.price / (RECANTO_TREE.fruits * RECANTO_PRODUCTS.apple.sellPrice * 2), 5);
});

test('colheita em dobro: no máximo 35% de chance', () => {
    assert.ok(Math.abs(doubleChance(maxed, { f: 2 }) - 0.35) < 1e-9);
    assert.equal(doubleChance({}, { f: 2 }), RECANTO_LUCKY.chance);
});
