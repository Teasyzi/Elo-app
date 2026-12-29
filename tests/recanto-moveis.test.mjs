import test from 'node:test';
import assert from 'node:assert/strict';
import { newFarmState, migrateFarmState } from '../src/recanto/farm-model.js';
import { RECANTO_FURNITURE } from '../shared/recanto-house.js';
import { liveMessage } from '../shared/recanto-live.js';
import { HOUSE_SEATS, SLEEP_ENERGY, SLEEP_EVERY, SLEEP_SECONDS, newRest, pickSeat, restStep, seatSpots, sleepText, sleepWait } from '../src/recanto/house-seats.js';

const HOUR = 3600000, now = 1798484000000;
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-9, `${text || ''} ${a} ≠ ${b}`);
const box = (x, z, w = 1, d = 1) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
const piece = (id, x, z, w, d, r = 0) => ({ id, ...box(x, z, w, d), spots: seatSpots(id, { x, z, r }) });
const free = () => false;
const sleepFor = (rest, seconds, together = false) => { const got = []; for (let t = 0; t < seconds; t += 0.1) { const g = restStep(rest, 0.1, together); if (g) got.push(g); } return got; };

test('os móveis de sentar e deitar existem no catálogo e são os do desenho', () => {
    const ids = Object.keys(HOUSE_SEATS);
    assert.ok(ids.every(id => RECANTO_FURNITURE[id]));
    const people = bed => Object.fromEntries(ids.filter(id => !!HOUSE_SEATS[id].bed === bed).map(id => [id, HOUSE_SEATS[id].at.length]));
    assert.deepEqual(people(false), { couch_small: 1, sofa_classic: 2, couch_medium: 2, couch_large: 2, couch_l: 2, chair: 1, chair2: 1, stool: 1, toilet: 1 });
    assert.deepEqual(people(true), { bed_single: 1, bed_bunk: 1, bed_double: 2, bed_king: 2 });
});

test('o lugar gira junto com o móvel', () => {
    const { at: [x], z } = HOUSE_SEATS.sofa_classic;
    const [frente] = seatSpots('sofa_classic', { x: 2, z: 3, r: 0 });
    near(frente.x, 2 + x); near(frente.z, 3 + z); near(frente.rot, 0);
    // r = 2: de costas; o lugar troca de lado e a pessoa olha para trás.
    const [costas] = seatSpots('sofa_classic', { x: 2, z: 3, r: 2 });
    near(costas.x, 2 - x); near(costas.z, 3 - z); near(Math.cos(costas.rot), -1);
    // r = 1: a frente do móvel (z+) vira para x−.
    const [lado] = seatSpots('sofa_classic', { x: 0, z: 0, r: 1 });
    near(lado.x, -z); near(lado.z, x); near(Math.sin(lado.rot), -1);
    assert.deepEqual(seatSpots('fridge', { x: 0, z: 0, r: 0 }), []);
});

test('perto de dois móveis, vale o que a pessoa está olhando', () => {
    const items = [piece('chair', 0, 0, 0.5, 0.5), piece('couch_small', 1.6, 0, 1, 1)];
    const at = { x: 0.7, z: 0 };
    assert.equal(pickSeat(items, at, { x: -1, z: 0 }, free).item.id, 'chair');
    assert.equal(pickSeat(items, at, { x: 1, z: 0 }, free).item.id, 'couch_small');
    assert.equal(pickSeat(items, { x: 0, z: 3 }, { x: 0, z: -1 }, free), null);
});

test('o guarda-roupa ganha quando está mais perto', () => {
    const items = [piece('bed_double', 0, 0, 1.5, 2)], closet = [box(2, 0)];
    assert.equal(pickSeat(items, { x: 1.2, z: 0 }, { x: 1, z: 0 }, free, { rivals: closet }), null);
    assert.equal(pickSeat(items, { x: 1.2, z: 0 }, { x: -1, z: 0 }, free, { rivals: closet }).item.id, 'bed_double');
});

test('no sofá, quem chega vai para o lado livre', () => {
    const sofa = piece('sofa_classic', 0, 0, 2, 1), [left, right] = sofa.spots;
    assert.equal(pickSeat([sofa], { x: -0.6, z: 0.8 }, { x: 0, z: -1 }, free).spot, left);
    assert.equal(pickSeat([sofa], { x: 0.6, z: 0.8 }, { x: 0, z: -1 }, free).spot, right);
    assert.equal(pickSeat([sofa], { x: -0.6, z: 0.8 }, { x: 0, z: -1 }, s => s === left).spot, right);
    // Os dois em casa: cada um tem o seu lado, para não sentarem juntos no mesmo lugar.
    assert.equal(pickSeat([sofa], { x: -0.6, z: 0.8 }, { x: 0, z: -1 }, free, { side: 1 }).spot, right);
    assert.equal(pickSeat([sofa], { x: 0.6, z: 0.8 }, { x: 0, z: -1 }, free, { side: -1 }).spot, left);
});

test('cadeira ocupada avisa, e a cadeira livre ao lado é oferecida', () => {
    const a = piece('chair', 0, 0, 0.5, 0.5), b = piece('chair', 0.8, 0, 0.5, 0.5);
    const busy = s => s === a.spots[0];
    assert.deepEqual(pickSeat([a], { x: 0, z: 0.6 }, { x: 0, z: -1 }, busy), { item: a, spot: null });
    assert.equal(pickSeat([a, b], { x: 0.2, z: 0.6 }, { x: 0, z: -1 }, busy).item, b);
});

test('um sono a cada 4 horas', () => {
    assert.equal(SLEEP_EVERY, 4 * HOUR);
    assert.equal(sleepWait(0, now), 0);
    assert.equal(sleepWait(undefined, now), 0);
    assert.equal(sleepWait(now - 20 * 60000, now), 4 * HOUR - 20 * 60000);
    assert.equal(sleepWait(now - 4 * HOUR, now), 0);
    // Relógio do celular que estava adiantado: nunca espera mais que um sono inteiro.
    assert.equal(sleepWait(now + 90 * HOUR, now), 4 * HOUR);
    assert.equal(sleepWait(now, now, 60), 4 * HOUR / 60);
    assert.equal(sleepText(4 * HOUR - 20 * 60000), '3 h 40 min');
    assert.equal(sleepText(2 * HOUR), '2 h');
    assert.equal(sleepText(1), '1 min');
});

test('uma pessoa dormindo ganha uma vez, só depois de 6 segundos', () => {
    assert.equal(SLEEP_SECONDS, 6);
    assert.equal(SLEEP_ENERGY, 50);
    const rest = newRest(true);
    assert.equal(rest.asleep, true);
    assert.deepEqual(sleepFor(rest, 5.8), []);
    assert.deepEqual(sleepFor(rest, 20), ['half']);
    assert.equal(rest.asleep, false);
});

test('os dois na mesma cama enchem a energia, mesmo se um chegar depois', () => {
    assert.deepEqual(sleepFor(newRest(true), 20, true), ['full']);
    const first = newRest(true);
    assert.deepEqual(sleepFor(first, 8), ['half']);
    assert.deepEqual(sleepFor(first, 3, true), []);
    assert.equal(first.asleep, true);
    assert.deepEqual(sleepFor(first, 1), []); // o par levantou antes
    assert.equal(first.asleep, false);
    assert.deepEqual(sleepFor(first, 20, true), ['full']);
    assert.equal(first.asleep, false);
});

test('sem sono para gastar, deitar não dá nada', () => {
    const rest = newRest(false);
    assert.equal(rest.asleep, false);
    assert.deepEqual(sleepFor(rest, 20, true), []);
});

test('a hora do último sono fica no save e não aparece em quem nunca dormiu', () => {
    const farm = newFarmState(now);
    assert.equal('slept' in migrateFarmState(farm).stats, false);
    farm.stats.slept = now;
    assert.equal(migrateFarmState(JSON.parse(JSON.stringify(farm))).stats.slept, now);
    farm.stats.slept = 'ontem';
    assert.equal('slept' in migrateFarmState(farm).stats, false);
});

test('ao vivo, a pose deitada passa junto com a sentada e o resto é descartado', () => {
    const pose = { t: 'p', place: 'f:ana', area: 'p1', x: 1, y: 0, z: 2, yaw: 0, motion: 'sit' };
    const send = extra => liveMessage({ ...pose, ...extra }, ['ana', 'beto']);
    assert.equal(send({ rest: 'lie' }).rest, 'lie');
    assert.equal(send({ rest: 'sleep' }).rest, 'sleep');
    for (const rest of ['', 'x', 1, {}, undefined]) assert.equal('rest' in send({ rest }), false);
    assert.equal('rest' in send({ rest: 'lie', motion: 'idle' }), false);
    assert.equal(send({ rest: 'lie' }).motion, 'sit'); // quem tem a versão antiga vê a pessoa sentada
});
