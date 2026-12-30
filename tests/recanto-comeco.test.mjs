// O começo do Recanto: a casa já mobiliada, a primeira roupa de presente e os objetivos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { migrateFarmState, newFarmState } from '../src/recanto/farm-model.js';
import { HOUSE_CELL, RECANTO_FURNITURE, RECANTO_HOUSES } from '../shared/recanto-house.js';
import { RECANTO_SKINS, recantoSkinRarity } from '../shared/recanto-skins.js';
import { foodList } from '../src/recanto/fridge.js';
import { STARTER_KIT, firstOutfits, giveKit, giveOutfit, kitCell, kitToPlace, outfitWaiting } from '../src/recanto/starter-kit.js';

const now = 1798484000000;
const IDS = ['fridge', 'oven', 'bed_double', 'wardrobe'];
const reload = farm => migrateFarmState(JSON.parse(JSON.stringify(farm)), now);
const veteran = extra => reload({ ...newFarmState(now), stats: { harvested: 40, earned: 900 }, plots: { p1: { k: 'house', m: 'casinha', hs: ['casinha'], it: [] } }, ...extra });

// ---------- Casa mobiliada ----------
test('a fazenda nova já tem cama, guarda-roupa, geladeira e fogão dentro da casa', () => {
    const farm = reload(newFarmState(now)), { it } = farm.plots.p1;
    assert.deepEqual(it.map(p => p.i).sort(), [...IDS].sort());
    assert.deepEqual(farm.furn, {});
    assert.deepEqual(giveKit(farm), [], 'quem começa agora não recebe os móveis de novo');
});

test('os quatro móveis cabem na primeira casa e nenhum fica na frente da porta', () => {
    const { w, d, doorX } = RECANTO_HOUSES.casinha;
    STARTER_KIT.forEach(({ i, x, z }) => {
        assert.ok(RECANTO_FURNITURE[i], i);
        assert.ok(x >= 0 && z >= 0 && x < w / HOUSE_CELL && z < d / HOUSE_CELL, i);
        assert.equal(z, 0, 'todos encostados na parede do fundo, longe da porta da frente');
    });
    assert.equal(doorX, 0);
});

test('a fazenda de uma pessoa não divide os móveis com a de outra', () => {
    const a = newFarmState(now), b = newFarmState(now);
    a.plots.p1.it.pop(); a.plots.p1.it[0].x = 5;
    assert.equal(b.plots.p1.it.length, 4);
    assert.equal(b.plots.p1.it[0].x, STARTER_KIT[0].x);
});

test('quem já joga recebe em Guardados só o que falta, uma vez só', () => {
    const farm = veteran({ plots: { p1: { k: 'house', m: 'casinha', hs: ['casinha'], it: [{ i: 'bed_king', x: 0, z: 0, r: 0 }] } }, furn: { oven: 1, plant: 2 } });
    assert.deepEqual(giveKit(farm).sort(), ['fridge', 'wardrobe'], 'a cama de casal grande já vale como cama; o fogão guardado também');
    assert.equal(farm.furn.fridge, 1); assert.equal(farm.furn.wardrobe, 1); assert.equal(farm.furn.oven, 1); assert.equal(farm.furn.plant, 2);
    assert.equal(farm.plots.p1.it.length, 1, 'a casa que a pessoa arrumou fica como está');
    const again = reload(farm);
    assert.deepEqual(giveKit(again), []);
    assert.equal(again.furn.fridge, 1);
});

test('os móveis valem em qualquer casa da pessoa', () => {
    const farm = veteran({ plots: { p1: { k: 'house', m: 'casinha', hs: ['casinha'], it: [] }, p2: { k: 'house', m: 'casinha', hs: ['casinha'], it: IDS.map((i, x) => ({ i, x: x * 3, z: 0, r: 0 })) } } });
    assert.deepEqual(giveKit(farm), []);
    assert.deepEqual(kitToPlace(farm), [], 'sem nada para receber, não há aviso');
});

test('o aviso dos móveis fica até a pessoa colocar todos ou dispensar', () => {
    const farm = veteran();
    assert.deepEqual(kitToPlace(farm), [], 'antes de ganhar, nada para avisar');
    assert.equal(giveKit(farm).length, 4);
    assert.deepEqual(kitToPlace(reload(farm)).sort(), [...IDS].sort(), 'o aviso continua depois de fechar o jogo');
    farm.furn = { oven: 1 };
    assert.deepEqual(kitToPlace(farm), ['oven']);
    farm.furn = {};
    assert.deepEqual(kitToPlace(farm), []);
    farm.furn = { oven: 1 };
    assert.deepEqual(kitToPlace(farm), [], 'depois de tudo colocado, guardar um móvel não traz o aviso de volta');
});

// ---------- Primeira roupa ----------
test('a primeira roupa é escolhida entre três comuns, com foto, do corpo da pessoa', () => {
    for (const body of ['f', 'm']) {
        const list = firstOutfits(body, []);
        assert.equal(list.length, 3);
        list.forEach(id => {
            assert.equal(RECANTO_SKINS[id].body, body);
            assert.equal(recantoSkinRarity(id), 'comum');
            assert.ok(existsSync(new URL(`../public/recanto/skins/${id}.webp`, import.meta.url)), id);
        });
    }
});

test('quem já tem uma das três vê outra no lugar', () => {
    const [first, second] = firstOutfits('f', []), list = firstOutfits('f', [first, second]);
    assert.equal(list.length, 3);
    assert.ok(!list.includes(first) && !list.includes(second));
});

test('a roupa de presente vale uma vez e fica vestida', () => {
    const farm = veteran({ look: { body: 'f' } });
    assert.ok(outfitWaiting(farm));
    const id = firstOutfits('f', farm.skins)[1], coins = farm.coins;
    assert.equal(giveOutfit(farm, 'f-galaxy'), false, 'só as que foram oferecidas');
    assert.equal(giveOutfit(farm, id), true);
    const saved = reload(farm);
    assert.deepEqual(saved.skins, [id]);
    assert.ok(Object.values(saved.look.wear).every(part => part === id));
    assert.equal(saved.coins, coins);
    assert.ok(!outfitWaiting(saved));
    assert.equal(giveOutfit(saved, firstOutfits('f', saved.skins)[0]), false);
});

test('sem personagem ainda não há presente', () => {
    assert.ok(!outfitWaiting(newFarmState(now)));
});

test('o móvel de presente já aparece encostado na parede; se não couber, no lugar livre mais perto', () => {
    const size = { nx: 12, nz: 9 }, free = () => true;
    assert.deepEqual(kitCell(STARTER_KIT, 'oven', { x: 5, z: 6 }, size, free), { x: 2, z: 0 });
    const busy = (x, z) => !(z === 0 && x < 6);
    assert.deepEqual(kitCell(STARTER_KIT, 'oven', { x: 5, z: 6 }, size, busy), { x: 5, z: 6 }, 'o canto está ocupado e na frente da pessoa cabe');
    assert.deepEqual(kitCell([], 'chair', { x: 5, z: 6 }, size, (x, z) => x === 7 && z === 6), { x: 7, z: 6 });
    assert.deepEqual(kitCell([], 'chair', { x: 5, z: 6 }, size, () => false), { x: 5, z: 6 }, 'casa cheia: fica onde está e a tela avisa');
});

test('a geladeira só mostra o que dá para comer, do mais barato ao mais caro', () => {
    const list = foodList({ 'crop:carrot': 2, 'crop:wheat': 3, 'seed:wheat': 9, 'fish:dourado': 1, 'prod:wool': 4, 'prod:egg': 1, 'crop:corn': 0, 'item:adubo': 2 });
    assert.deepEqual(list.map(food => food.key).sort(), ['crop:carrot', 'crop:wheat', 'prod:egg']);
    assert.deepEqual(list.map(food => food.sellPrice), list.map(food => food.sellPrice).sort((a, b) => a - b));
    assert.ok(list.every(food => food.n > 0 && food.energy > 0 && food.name));
});

test('na geladeira os pratos vêm antes da comida crua, e o que mais enche fica no alto', () => {
    const list = foodList({ 'crop:wheat': 3, 'item:prato_pao': 1, 'item:receitas': 7, 'item:prato_pizza_bom': 2, 'item:prato_pao_bom': 1 });
    assert.deepEqual(list.map(food => [food.key, food.n, !!food.dish]), [['item:prato_pizza_bom', 2, true], ['item:prato_pao_bom', 1, true], ['item:prato_pao', 1, true], ['crop:wheat', 3, false]]);
});
