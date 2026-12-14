// Minigames do Recanto: pega-pega das galinhas, pesca e Trio da Colheita.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { openWay, walkable } from '../src/recanto/chicken-chase.js';
import { RECANTO_CATCH, castSpot, pickCatch } from '../shared/recanto-fishing.js';
import { RECANTO_TRIO_SIZE, createRecantoTrio, playRecantoTrio, recantoTrioMove } from '../shared/recanto-trio.js';
import { RECANTO_ANIMAL_IDS } from '../shared/recanto-animals.js';
import { RECANTO_BUILDING_IDS } from '../shared/recanto-farm.js';
import { RECANTO_FURNITURE_IDS } from '../shared/recanto-house.js';
import { RECANTO_GARDEN_DECOR_IDS } from '../shared/recanto-garden.js';
import { RECANTO_TOOL_IDS } from '../shared/recanto-tools.js';
import { RECANTO_VILLAGERS } from '../shared/recanto-vila.js';
import { RECANTO_WORKSHOP_IDS } from '../shared/recanto-machines.js';

test('a galinha acha saída: foge para longe quando dá e nunca escolhe um lado fechado', () => {
    const open = () => true;
    assert.equal(openWay(0, 0, 1, open), 1);
    // Parede à direita (x > 1): quem quer ir para lá vira.
    const wall = x => x < 1, a = openWay(0.8, 0, Math.PI / 2, wall);
    assert.ok(a !== null && Math.sin(a) <= 0.45, `foi para a parede (${a})`);
    // Canto: sobra voltar. Cercada dos quatro lados: fica parada.
    const corner = (x, z) => x < 1 && z < 1, back = openWay(0.9, 0.9, Math.PI / 4, corner);
    assert.ok(back !== null && corner(0.9 + Math.sin(back) * 1.5, 0.9 + Math.cos(back) * 1.5));
    assert.equal(openWay(0, 0, 0, () => false), null);
});

test('as galinhas só aparecem aonde dá para chegar a pé', () => {
    // Um cercado sem porta em volta de (6, 6): nenhum ponto de dentro serve.
    const fence = (x, z) => { const d = Math.max(Math.abs(x - 6), Math.abs(z - 6)); return d < 2.6 && d > 1.8; };
    const map = walkable(-5, -5, (x, z) => !fence(x, z), 10);
    assert.ok(map.spots.length > 1000);
    assert.ok(map.spots.every(s => Math.max(Math.abs(s.x - 6), Math.abs(s.z - 6)) >= 2.6));
    assert.equal(map.has(6, 6), false);
    assert.equal(map.has(-9, 9), true);
});

test('pesca: a boia sempre cai na água, na frente ou no pedaço livre mais perto', () => {
    const lake = { x: 0, z: 0, rx: 4.2, rz: 4.2, deck: p => (p.x > 1.5 && Math.abs(p.z) < 0.5 ? 0.2 : 0) };
    for (let yaw = -3; yaw < 3; yaw += 0.25) { // da ponta do píer, para qualquer lado
        const at = castSpot(lake, 2, 0, yaw);
        if (!at) continue;
        assert.ok(Math.hypot(at.x / 4.2, at.z / 4.2) < 0.8 && !lake.deck(at), `caiu fora da água (${yaw})`);
        assert.ok(Math.hypot(at.x - 2, at.z) > 1.6, 'caiu no pé');
    }
    assert.ok(castSpot(lake, 2, 0, -Math.PI / 2).x < -1); // virado para o lago: lá no meio
    assert.equal(castSpot(lake, 30, 0, 0), null);
});

test('pesca: todo peixe tem modelo, a chance fecha e a traíra aparece mais de noite', async () => {
    const bytes = await readFile(new URL('../public/recanto/models/tools.glb', import.meta.url)), { nodes } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
    const names = new Set(nodes.map(n => n.name));
    [...RECANTO_CATCH.map(c => c.model), 'HandRod', 'FishFloat', 'HandCan', 'HandHoe', 'HandSickle', 'HandSeeds', 'HandCrate'].forEach(name => assert.ok(names.has(name), `falta ${name}`));
    let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const count = night => { const n = {}; for (let k = 0; k < 20000; k++) { const c = pickCatch(night, random); n[c.id] = (n[c.id] || 0) + 1; if (c.size) assert.ok(c.cm >= c.size[0] && c.cm <= c.size[1]); } return n; };
    const day = count(false), night = count(true);
    RECANTO_CATCH.forEach(c => assert.ok(Math.abs(day[c.id] / 200 - c.weight) < 1.5, `${c.id}: ${day[c.id] / 200}%`));
    assert.ok(night.traira > day.traira * 1.8);
});

test('Trio: a dica sempre forma um trio, e os passos da animação terminam no tabuleiro final', () => {
    let run = createRecantoTrio();
    for (let k = 0; k < 12; k++) {
        const [a, b] = recantoTrioMove(run.board), before = run.score;
        run = playRecantoTrio(playRecantoTrio(run, a), b);
        assert.ok(run.score > before && run.steps.length >= 1);
        run.steps.forEach(step => {
            assert.equal(step.board.flat().length, RECANTO_TRIO_SIZE ** 2);
            assert.ok(step.gone.length >= 3 && step.board.flat().every(id => id >= 0));
        });
        assert.equal(run.score - before, run.steps.reduce((n, step) => n + step.gone.length * 10, 0));
    }
    assert.equal(run.done, true);
    const wrong = playRecantoTrio({ ...createRecantoTrio(), board: Array.from({ length: 7 }, (_, y) => Array.from({ length: 7 }, (_, x) => (x + y * 2) % 5)), selected: 0 }, 1);
    assert.equal(wrong.steps, null);
    assert.equal(wrong.moves, 12);
});

test('cada item das janelas tem a sua foto, e nenhuma foto sobra', async () => {
    const want = { movel: RECANTO_FURNITURE_IDS, quintal: RECANTO_GARDEN_DECOR_IDS, bicho: RECANTO_ANIMAL_IDS, maquina: RECANTO_WORKSHOP_IDS, ferramenta: RECANTO_TOOL_IDS, obra: RECANTO_BUILDING_IDS, morador: RECANTO_VILLAGERS.map(p => p.id) };
    const dir = new URL('../public/recanto/fotos/', import.meta.url), files = await readdir(dir);
    assert.deepEqual(files.sort(), Object.entries(want).flatMap(([group, ids]) => ids.map(id => `${group}-${id}.webp`)).sort());
    for (const file of files) assert.equal((await readFile(new URL(file, dir))).subarray(8, 12).toString(), 'WEBP', file);
});
