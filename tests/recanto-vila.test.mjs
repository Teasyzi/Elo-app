// Akai Ville: o dia dos moradores, os lugares, os caminhos e as falas curtas.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { RECANTO_DAY_MS, recantoClockLabel } from '../shared/recanto.js';
import { RECANTO_VILLAGERS, RECANTO_VILLAGER_IDS } from '../shared/recanto-vila.js';
import { VILA_BEDS, VILA_PLACES, VILLAGER_ROUTINE, secondsOfHour, villagerPlace, villagerStep } from '../shared/recanto-vila-rotina.js';
import { VILLAGER_FIRE_TALKS, VILLAGER_MEETINGS, VILLAGER_THOUGHTS } from '../shared/recanto-vila-papos.js';
import { createSmoke, createSpray } from '../src/recanto/fire.js';
import { BODY, createPaths, gapTo } from '../src/recanto/vila-caminhos.js';

const at = hour => secondsOfHour(hour) * 1000 + RECANTO_DAY_MS * 500; // um dia qualquer, nesta hora do jogo
const whole = [...Array(240)].map((_, i) => at(i / 10));

test('o relógio da rotina é o mesmo do jogo', () => {
    for (const hour of [0, 3, 6, 9, 12, 15, 18, 21]) assert.equal(recantoClockLabel(at(hour)), `${String(hour).padStart(2, '0')}:00`);
});

test('todo morador tem o que fazer a qualquer hora, sempre igual', () => {
    for (const id of RECANTO_VILLAGER_IDS) {
        const hours = VILLAGER_ROUTINE[id].map(([hour]) => hour);
        assert.deepEqual(hours, [...hours].sort((a, b) => a - b), `${id}: horas fora de ordem`);
        for (const now of whole) {
            const a = villagerStep(id, now), b = villagerStep(id, now + RECANTO_DAY_MS);
            assert.deepEqual(a, b, `${id} muda de um dia para o outro`);
            assert.ok(a.ago >= 0 && a.ago < RECANTO_DAY_MS / 1000, `${id}: ${a.ago}`);
            assert.ok(VILA_PLACES[a.step[1]], `${id}: lugar ${a.step[1]}`);
            assert.ok(villagerPlace(id, now).startsWith('n') || villagerPlace(id, now).startsWith('perto'));
        }
        // Começa cada parte na hora marcada.
        VILLAGER_ROUTINE[id].forEach(([hour], index) => assert.equal(villagerStep(id, at(hour) + 50).index, index, `${id} às ${hour}h`));
    }
});

test('ninguém para em cima do outro', () => {
    for (const now of whole) {
        const spots = RECANTO_VILLAGER_IDS.map(id => { const { step } = villagerStep(id, now), p = VILA_PLACES[step[1]]; return [id, step[1], p.seat || p.at]; });
        spots.forEach(([a, pa, [ax, az]], i) => spots.slice(i + 1).forEach(([b, pb, [bx, bz]]) => {
            assert.notEqual(pa, pb);
            assert.ok(Math.hypot(ax - bx, az - bz) >= 0.8, `${a} (${pa}) e ${b} (${pb}) às ${recantoClockLabel(now)}`);
        }));
    }
});

test('à noite todos se sentam na fogueira, cada um no seu banco', () => {
    for (const hour of [21, 23, 1, 2.5]) for (const id of RECANTO_VILLAGER_IDS) {
        const { step } = villagerStep(id, at(hour)), { seat } = VILA_PLACES[step[1]];
        assert.ok(step[2] === 'sit' && seat && Math.hypot(seat[0], seat[1] - 2) < 3.2, `${id} às ${hour}h está em ${step[1]}`);
    }
});

test('os encontros cabem na rotina: os dois estão lá ao mesmo tempo', () => {
    for (const { id, who, at: places } of VILLAGER_MEETINGS) {
        const together = whole.filter(now => who.every((person, i) => villagerStep(person, now).step[1] === places[i]));
        assert.ok(together.length >= 3, `${id}: os dois nunca se encontram`);
    }
});

test('falas curtas cabem no balão e têm dono', () => {
    const lines = [...VILLAGER_MEETINGS.flatMap(m => m.talks.flat()), ...VILLAGER_FIRE_TALKS.flat(), ...Object.entries(VILLAGER_THOUGHTS).flatMap(([id, tasks]) => Object.values(tasks).flat().map(text => [id, text]))];
    for (const [who, text] of lines) { assert.ok(RECANTO_VILLAGER_IDS.includes(who), who); assert.ok(text.length <= 46, `${text.length} letras: ${text}`); }
    for (const { who, talks } of VILLAGER_MEETINGS) for (const talk of talks) talk.forEach(([id]) => assert.ok(who.includes(id)));
    // Só pensa em voz alta no que faz de verdade.
    for (const [id, tasks] of Object.entries(VILLAGER_THOUGHTS)) for (const task of Object.keys(tasks)) assert.ok(VILLAGER_ROUTINE[id].some(step => step[2] === task), `${id}: ${task}`);
});

test('quem está parado não toma o lugar da feira, do mural e dos jogos', () => {
    const spots = { feira: [6.1, 1], mural: [2.4, 10.6], estalagem: [0, -5], pier: [-7.9, 13.3], memoria: [-9.6, -0.9], fotos: [7, 10.2], portao: [0, 17.6] };
    for (const [name, { at: [x, z] }] of Object.entries(VILA_PLACES)) for (const [spot, [sx, sz]] of Object.entries(spots)) assert.ok(Math.hypot(x - sx, z - sz) >= 1.9, `${name} em cima de ${spot}`);
    for (const [x, z] of VILA_BEDS) for (const [spot, [sx, sz]] of Object.entries(spots)) assert.ok(Math.hypot(x - sx, z - sz) >= 2, `canteiro em cima de ${spot}`);
});

test('o caminho contorna parede, prefere a estrada e nunca prende ninguém', () => {
    const wall = { type: 'turned', x: 0, z: 0, hx: 3, hz: 0.3, rot: 0.4 }, tree = { type: 'circle', x: 4.2, z: 1, r: 0.4 }, box = { minX: -6, maxX: -5, minZ: -2, maxZ: 2 };
    const paths = createPaths({ colliders: [wall, tree, box], half: 10 });
    const walk = (from, to, p = paths) => { const r = p.route(from, to); return [...Array(120)].map((_, i) => r.at(r.length * i / 119)); };
    for (const [from, to] of [[[0, -3], [0, 3]], [[4.2, -2], [4.2, 4]], [[-8, 0], [-3, 0]]]) {
        const points = walk(from, to);
        for (const [p, q] of [[points[0], from], [points.at(-1), to]]) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6);
        for (const [x, z] of points) for (const c of [wall, tree, box]) assert.ok(gapTo(c, x, z) > BODY * 0.6, `bateu em ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
    // Com uma estrada ao lado, vale a pena dar uma voltinha por ela.
    const town = createPaths({ colliders: [], half: 10, road: (x, z) => Math.abs(z - 1) < 0.8 });
    assert.ok(walk([-8, 0], [8, 0], town).filter(([, z]) => z > 0.2).length > 80);
    // Destino fechado por todos os lados: vai reto em vez de ficar parado.
    const closed = createPaths({ colliders: [[-1.5, 0, 0.2, 2], [1.5, 0, 0.2, 2], [0, -1.5, 2, 0.2], [0, 1.5, 2, 0.2]].map(([x, z, hx, hz]) => ({ type: 'turned', x, z, hx, hz, rot: 0 })), half: 10 });
    assert.equal(closed.route([0, 0], [6, 0]).length, 6);
});

test('nenhum desenho do Recanto tem #include no meio da linha', async () => {
    // O three só troca #include no começo da linha; no meio, o desenho não compila e nada aparece, sem avisar.
    const dir = new URL('../src/recanto/', import.meta.url);
    for (const file of (await readdir(dir)).filter(name => name.endsWith('.js'))) {
        (await readFile(new URL(file, dir), 'utf8')).split('\n').forEach((line, i) => {
            // Vale também o #include logo depois da crase ou de um \n escrito no texto.
            for (const { index } of line.matchAll(/#include </g)) assert.match(line.slice(0, index), /(^|`|\\n|['"])\s*$/, `${file}:${i + 1}`);
        });
    }
});

test('a fumaça das chaminés sobe de todos os pontos', () => {
    let cloud; const smoke = createSmoke({ add: o => { cloud = o; } }, [[0, 6, 0], [4, 5, 1]], 10);
    assert.equal(cloud.geometry.attributes.position.count, 20);
    smoke.update(1234.5, true);
    assert.deepEqual([cloud.material.uniforms.uTime.value, cloud.material.uniforms.uNight.value], [234.5, 1]);
    smoke.dispose();
});

test('faísca, água e poeira: os respingos aparecem e somem sozinhos', () => {
    let points; const spray = createSpray({ add: o => { points = o; } });
    assert.equal(points.visible, false);
    for (const kind of ['spark', 'water', 'dust']) spray.emit(kind, 0, 1, 0, 1, 0);
    spray.update(0.05); assert.equal(points.visible, true);
    for (let i = 0; i < 30; i++) spray.update(0.05);
    assert.equal(points.visible, false);
    spray.dispose();
});

test('cada morador tem o modelo dele, feito no Blender', async () => {
    for (const { id, look, size, walkSpeed } of RECANTO_VILLAGERS) {
        assert.equal(look.npc, id);
        assert.ok(size > 0.85 && size < 1.15 && walkSpeed > 0.8 && walkSpeed < 1.4);
        const file = await readFile(new URL(`../public/recanto/models/elo/npc-${id}.glb`, import.meta.url));
        assert.equal(file.toString('latin1', 0, 4), 'glTF');
        assert.ok(file.length < 450_000, `npc-${id}.glb com ${file.length} bytes`);
    }
});
