// Casa editável (shared/recanto-house-plan.js) e presentes recusados na visita.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RECANTO_HOUSES, cleanHouseOnPlot } from '../shared/recanto-house.js';
import { HOUSE_DOOR_COLORS, defaultPlan, fitsWall, lockedRooms, moveDoor, packPlan, planOf, readPlan, wallSlots } from '../shared/recanto-house-plan.js';
import { refusedGifts, visitPayload } from '../shared/recanto-visits.js';

const campo = RECANTO_HOUSES.campo;

test('a planta padrão de cada casa é igual à casa de antes e ninguém fica preso', () => {
    for (const model of Object.values(RECANTO_HOUSES)) {
        const plan = defaultPlan(model), same = planOf(model, readPlan(model, packPlan(plan)));
        assert.deepEqual(lockedRooms(model, plan), []);
        assert.equal(same.doorX, model.doorX);
        assert.deepEqual(same.windows, model.windows);
        assert.deepEqual(same.walls.map(w => w.gaps.map(g => g[0])), model.walls.map(w => w.gaps.map(g => g[0])));
        assert.ok(wallSlots(model, plan, 'door', { index: 0 }).length > 3);
    }
});

test('tirar a única passagem de um cômodo prende alguém, e o save volta ao padrão', () => {
    const plan = defaultPlan(campo);
    plan.gaps = plan.gaps.slice(1);
    assert.deepEqual(lockedRooms(campo, plan).map(i => campo.rooms[i].name), ['Quarto']);
    assert.equal(readPlan(campo, packPlan(plan)).gaps.length, defaultPlan(campo).gaps.length);
});

test('peças não saem da parede, não se encostam e respeitam a parede que cruza', () => {
    const plan = defaultPlan(campo);
    assert.equal(fitsWall(campo, plan, 'door', 'f', 9, { index: 0 }), false);
    assert.equal(fitsWall(campo, plan, 'window', 'f', plan.door), false);
    assert.equal(fitsWall(campo, plan, 'window', '0', 0), false);
    assert.equal(fitsWall(campo, plan, 'gap', 'b', 0), false);
    for (const kind of ['window', 'gap']) for (const s of wallSlots(campo, plan, kind)) {
        const next = { ...plan, gaps: [...plan.gaps], windows: [...plan.windows] };
        next[kind === 'gap' ? 'gaps' : 'windows'].push(kind === 'gap' ? { ...s, t: 0 } : s);
        assert.equal(wallSlots(campo, next, kind).some(o => o.wall === s.wall && o.pos === s.pos), false);
        assert.deepEqual(readPlan(campo, packPlan(next)), next);
    }
});

test('a porta empurra a janela que está no caminho para o lugar livre mais perto', () => {
    const plan = defaultPlan(campo), front = p => p.windows.filter(w => w.wall === 'f').map(w => w.pos).sort((a, b) => a - b);
    for (const { pos } of wallSlots(campo, plan, 'door', { index: 0 })) {
        const next = moveDoor(campo, plan, pos);
        assert.equal(next.door, pos);
        assert.ok(front(next).length >= front(plan).length - 1);
        assert.deepEqual(readPlan(campo, packPlan(next)), next); // tudo cabe: o save não perde nada
    }
    assert.deepEqual(front(moveDoor(campo, plan, -3)), front(plan));
    assert.deepEqual(plan, defaultPlan(campo));
});

test('a cor da porta é do casal; cor fora da lista não entra', () => {
    const plan = { ...defaultPlan(campo), entry: HOUSE_DOOR_COLORS[1][0] };
    assert.equal(planOf(campo, readPlan(campo, packPlan(plan))).door, HOUSE_DOOR_COLORS[1][0]);
    assert.equal(readPlan(campo, { c: 'url(x)' }).entry, campo.door);
    for (const model of Object.values(RECANTO_HOUSES)) assert.ok(HOUSE_DOOR_COLORS.some(([c]) => c === model.door));
});

test('save estragado não derruba a casa', () => {
    for (const bad of [null, 7, 'x', [], { d: 'a', g: 5, w: [null, 'z:9', 'b:99999', 'b'], f: ['lava'], p: 3, o: 'url(x)', t: 1 }, { g: ['0:NaN:9', '7:0:0'] }]) {
        const plan = readPlan(campo, bad);
        assert.deepEqual(lockedRooms(campo, plan), []);
        assert.equal(plan.out, campo.wall);
        assert.deepEqual(plan.floors, campo.rooms.map(r => r.floor));
    }
    const clean = cleanHouseOnPlot({ k: 'house', m: 'campo', hs: ['campo'], it: [], pl: { campo: { d: 400 }, castelo: { d: 1 } } }, {});
    assert.deepEqual(Object.keys(clean.pl), ['campo']);
    assert.equal(clean.pl.campo.d, 400);
    assert.equal('pl' in cleanHouseOnPlot({ k: 'house', m: 'casinha', hs: ['casinha'], it: [] }, {}), false);
});

test('presente recusado volta: só o que o servidor não confirmou', () => {
    const body = visitPayload('dono', { water: [], pet: [], gift: [{ k: 'carrot', n: 2, at: 5 }, { k: 'rice', n: 1 }], note: '' });
    assert.ok(body.ownerUid === 'dono' || body.owner === 'dono');
    assert.deepEqual(refusedGifts([{ k: 'carrot', n: 2 }, { k: 'rice', n: 1 }], [{ k: 'carrot', n: 2 }]).map(g => g.k), ['rice']);
    assert.deepEqual(refusedGifts([{ k: 'carrot', n: 2 }], [{ k: 'carrot', n: 2 }]), []);
});
