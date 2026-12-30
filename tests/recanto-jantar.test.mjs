// Comer junto: o convite, quem tira o prato da geladeira, e a mesa em que os dois sentam.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_VERSION, liveMessage } from '../shared/recanto-live.js';
import { parseLiveMessage } from '../cloudflare-worker/src/live-core.js';
import { platePlace, tableShot } from '../src/recanto/stove-shot.js';
import { foodLine, foodList } from '../src/recanto/fridge.js';
import { createMealInvite } from '../src/recanto/live-meal.js';
import { dinnerSeat, doorOpens, fits, pickDinner, seatSpots, standBy } from '../src/recanto/house-seats.js';

const members = ['ana', 'beto'], PAO = 'item:prato_pao', PIZZA = 'item:prato_pizza_bom';
const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

// ---------- Mensagens ----------
test('o protocolo conhece o convite para comer e limpa o que não é dele', () => {
    const base = { t: 'meal', id: 'm1', place: 'f:ana', area: 'p1' };
    for (const step of ['ask', 'eat']) assert.deepEqual(liveMessage({ ...base, step, dish: PIZZA, extra: 1 }, members), { ...base, step, dish: PIZZA });
    for (const step of ['yes', 'no']) assert.deepEqual(liveMessage({ ...base, step, dish: PIZZA, fresh: true }, members), { ...base, step });
    assert.deepEqual(liveMessage({ ...base, step: 'ask', dish: PIZZA, fresh: true }, members), { ...base, step: 'ask', dish: PIZZA, fresh: true }, 'saiu do fogão agora');
    assert.equal('fresh' in liveMessage({ ...base, step: 'ask', dish: PIZZA, fresh: 'sim' }, members), false);
    assert.deepEqual(liveMessage({ ...base, step: 'ask', dish: PIZZA, own: true }, members), { ...base, step: 'ask', dish: PIZZA, own: true }, 'o prato é de quem convida');
    assert.equal('own' in liveMessage({ ...base, step: 'eat', dish: PIZZA, own: true }, members), false);
    for (const wrong of [{ step: 'talvez' }, { step: 'ask' }, { step: 'ask', dish: 'crop:wheat' }, { step: 'ask', dish: 'item:prato_nada' }, { step: 'eat', dish: 7 }, { step: 'yes', id: '' }, { step: 'yes', place: 'f:intruso' }, { step: 'yes', place: 'v' }, { step: 'yes', area: 'uma casa' }]) {
        assert.equal(liveMessage({ ...base, ...wrong }, members), null, JSON.stringify(wrong));
    }
});

test('cada aparelho avisa se já conhece a cozinha', () => {
    const hello = { t: 'oi', place: 'f:ana', v: LIVE_VERSION, look: {} };
    assert.equal(liveMessage({ ...hello, meals: true }, members).meals, true);
    assert.equal('meals' in liveMessage({ ...hello, meals: 'sim' }, members), false);
});

test('a sala só passa o convite de quem está na tela e na casa que diz', () => {
    const sender = { uid: 'beto', partnerUid: 'ana', tokens: 20, at: 0, hello: { place: 'f:ana' }, position: { area: 'p1' }, active: true };
    const send = (message, more = {}) => parseLiveMessage(JSON.stringify(message), { ...sender, ...more }, 0).message;
    const ask = { t: 'meal', id: 'm1', step: 'ask', place: 'f:ana', area: 'p1', dish: PAO };
    assert.deepEqual(send(ask), { ...ask, uid: 'beto' });
    assert.equal(send({ ...ask, place: 'f:beto' }), undefined);
    assert.equal(send({ ...ask, area: 'p2' }), undefined);
    assert.equal(send(ask, { active: false }), undefined);
});

// ---------- Convite ----------
// Ana está em casa e Beto a visita. fridge: os pratos da casa, que só o aparelho dela tira. bag: os que Beto trouxe ou cozinhou.
function dinner({ updated = true, fridge = { [PAO]: 2 }, bag = {} } = {}) {
    const from = (uid, own) => (uid === 'beto' && own ? bag : fridge);
    const device = (uid, mate) => {
        const listeners = new Set(), notices = [], ate = [];
        const state = { connected: true, online: true, active: true, profile: { place: 'f:ana', meals: updated }, position: { place: 'f:ana', area: 'p1', x: 1, z: 0 } };
        const live = { state, listen(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
        const one = { uid, live, notices, ate, busy: false, position: { place: 'f:ana', area: 'p1', x: 0, z: 0 }, receive(message) { for (const fn of [...listeners]) fn(state, message); } };
        one.meal = createMealInvite({
            live, host: uid === 'ana', position: () => one.position, notice: text => notices.push(text), name: () => mate, busy: () => one.busy, onChange() {},
            has: (key, own) => from(uid, own)[key] > 0, take(key, own) { const bin = from(uid, own); if (!(bin[key] > 0)) return false; bin[key]--; return true; }, eat: key => ate.push(key)
        });
        return one;
    };
    const ana = device('ana', 'Beto'), beto = device('beto', 'Ana');
    for (const [local, other] of [[ana, beto], [beto, ana]]) {
        local.live.meal = message => {
            const wire = liveMessage(JSON.parse(JSON.stringify(message)), members);
            assert.ok(wire, 'a sala deve aceitar: ' + JSON.stringify(message));
            queueMicrotask(() => other.receive(wire));
            return true;
        };
    }
    return { ana, beto, fridge, bag, dispose() { ana.meal.dispose(); beto.meal.dispose(); } };
}

test('a dona da casa convida, o par aceita: um prato só, e os dois comem', async () => {
    const { ana, beto, fridge, dispose } = dinner();
    try {
        assert.equal(ana.meal.mate, 'near');
        ana.meal.ask(PAO);
        await settle();
        assert.deepEqual([beto.meal.offer.incoming, beto.meal.offer.dish, ana.meal.offer.incoming], [true, PAO, false]);
        assert.deepEqual([fridge[PAO], ana.ate, beto.ate], [2, [], []], 'nada sai da geladeira antes da resposta');
        beto.meal.accept();
        await settle();
        assert.deepEqual([fridge[PAO], ana.ate, beto.ate], [1, [PAO], [PAO]]);
        assert.deepEqual([ana.meal.offer, beto.meal.offer, ana.notices, beto.notices], [null, null, [], []]);
    } finally { dispose(); }
});

test('o convite diz se o prato acabou de sair do fogão', async () => {
    const { ana, beto, dispose } = dinner();
    try {
        for (const fresh of [true, false]) {
            ana.meal.ask(PAO, { fresh });
            await settle();
            assert.equal(beto.meal.offer.fresh, fresh);
            beto.meal.refuse();
            await settle();
        }
    } finally { dispose(); }
});

test('quem visita também convida, e o prato sai da geladeira da casa uma vez', async () => {
    const { ana, beto, fridge, dispose } = dinner();
    try {
        beto.meal.ask(PAO);
        await settle();
        ana.meal.accept();
        await settle();
        assert.deepEqual([fridge[PAO], ana.ate, beto.ate], [1, [PAO], [PAO]]);
    } finally { dispose(); }
});

test('a visita serve o prato dela: sai da mochila de quem cozinhou, não da geladeira da casa', async () => {
    const { ana, beto, fridge, bag, dispose } = dinner({ fridge: { [PIZZA]: 1 }, bag: { [PIZZA]: 2 } });
    try {
        assert.equal(beto.meal.ask(PIZZA, { fresh: true, own: true }), true);
        await settle();
        assert.deepEqual([ana.meal.offer.fresh, bag[PIZZA]], [true, 2]);
        ana.meal.accept();
        await settle();
        assert.deepEqual([fridge[PIZZA], bag[PIZZA], ana.ate, beto.ate], [1, 1, [PIZZA], [PIZZA]]);
        assert.deepEqual([ana.meal.offer, beto.meal.offer], [null, null]);
        // Desistiu antes de o sim chegar: o prato fica com ela, e Ana não come.
        beto.meal.ask(PIZZA, { own: true });
        await settle();
        ana.meal.accept(); beto.meal.refuse();
        await settle();
        assert.deepEqual([bag[PIZZA], ana.ate.length, beto.ate.length, ana.meal.offer], [1, 1, 1, null]);
        assert.equal(beto.meal.ask(PAO, { own: true }), false, 'prato que ela não tem');
    } finally { dispose(); }
});

test('recusar deixa o prato guardado e avisa quem convidou', async () => {
    const { ana, beto, fridge, dispose } = dinner();
    try {
        ana.meal.ask(PAO);
        await settle();
        beto.meal.refuse();
        await settle();
        assert.deepEqual([fridge[PAO], ana.ate, beto.ate, ana.meal.offer], [2, [], [], null]);
        assert.deepEqual([ana.notices, beto.notices], [['Beto não quis agora. O prato continua guardado.'], []]);
    } finally { dispose(); }
});

test('sem resposta, o convite acaba sozinho e o prato fica', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const { ana, beto, fridge, dispose } = dinner();
    try {
        ana.meal.ask(PAO);
        await settle();
        mock.timers.tick(30000);
        await settle();
        assert.deepEqual([ana.meal.offer, beto.meal.offer, fridge[PAO]], [null, null, 2]);
        assert.deepEqual(ana.notices, ['Beto não respondeu ao convite.']);
    } finally { dispose(); mock.timers.reset(); }
});

test('se o prato acabou antes do sim, ninguém come e os dois ficam sabendo', async () => {
    const { ana, beto, fridge, dispose } = dinner();
    try {
        ana.meal.ask(PAO);
        await settle();
        fridge[PAO] = 0;
        beto.meal.accept();
        await settle();
        assert.deepEqual([ana.ate, beto.ate, ana.meal.offer, beto.meal.offer], [[], [], null, null]);
        assert.deepEqual([ana.notices, beto.notices], [['Esse prato não está mais guardado.'], ['Esse prato não está mais guardado.']]);
    } finally { dispose(); }
});

test('um sim que chega depois da desistência não gasta o prato', async () => {
    const { ana, beto, fridge, dispose } = dinner();
    try {
        ana.meal.ask(PAO);
        await settle();
        beto.meal.accept();
        ana.meal.refuse(); // no mesmo instante: o sim ainda não chegou
        await settle();
        assert.deepEqual([fridge[PAO], ana.ate, beto.ate, beto.meal.offer], [2, [], [], null]);
    } finally { dispose(); }
});

test('os dois convidam ao mesmo tempo: já é um sim, com um prato só', async () => {
    for (let i = 0; i < 12; i++) { // o código do convite é sorteado: vale para qualquer um dos dois
        const own = i % 2 === 0, { ana, beto, fridge, bag, dispose } = dinner({ fridge: { [PAO]: 1, [PIZZA]: own ? 0 : 1 }, bag: { [PIZZA]: own ? 1 : 0 } });
        try {
            ana.meal.ask(PAO);
            beto.meal.ask(PIZZA, { own });
            await settle();
            assert.equal(ana.ate.length, 1); assert.deepEqual(ana.ate, beto.ate);
            assert.equal(fridge[PAO] + fridge[PIZZA] + bag[PIZZA], 1);
            assert.deepEqual([ana.meal.offer, beto.meal.offer], [null, null]);
        } finally { dispose(); }
    }
});

test('só dá para convidar com o par na mesma casa, perto e com o Elo atualizado', () => {
    const { ana, dispose } = dinner(), { state } = ana.live;
    try {
        assert.equal(ana.meal.ask('item:prato_torta'), false, 'prato que não existe na geladeira');
        const cases = [
            [() => { state.position.x = 9; }, 'far'], [() => { state.position.area = 'outside'; }, 'far'],
            [() => { state.profile.place = 'v'; }, ''], [() => { state.profile.meals = false; }, ''], [() => { state.active = false; }, ''], [() => { state.profile = null; }, '']
        ];
        for (const [change, mate] of cases) {
            state.active = true; state.profile = { place: 'f:ana', meals: true }; state.position = { place: 'f:ana', area: 'p1', x: 1, z: 0 };
            assert.equal(ana.meal.mate, 'near');
            change();
            assert.equal(ana.meal.mate, mate); assert.equal(ana.meal.ask(PAO), false); assert.equal(ana.meal.offer, null);
        }
    } finally { dispose(); }
});

test('se o par saiu do jogo ou da casa, o convite some', async () => {
    const { ana, beto, dispose } = dinner();
    try {
        ana.meal.ask(PAO);
        await settle();
        beto.live.state.online = beto.live.state.active = false;
        beto.receive({ t: 'peer', online: false });
        assert.equal(beto.meal.offer, null);
        ana.live.state.profile = { place: 'v', meals: true };
        ana.receive({ t: 'oi' });
        assert.equal(ana.meal.offer, null);
    } finally { dispose(); }
});

// ---------- A mesa ----------
const box = (x, z, w, d) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
const seat = (id, x, z, r) => ({ id, key: `${id}@${x},${z}`, ...box(x, z, 0.5, 0.5), spots: seatSpots(id, { x, z, r }) });
const table = (x, z, size = 1) => ({ id: 'table_small', ...box(x, z, size, size) });
// r: 0 olha para z+; 1 para x−; 2 para z−; 3 para x+.
const LEFT = seat('chair', -0.8, 0, 3), RIGHT = seat('chair', 0.8, 0, 1), BACK = seat('chair', 0, -0.8, 0), AWAY = seat('chair', 0.8, 0, 3);

test('jantam na mesa com duas cadeiras viradas para ela, um de cada lado', () => {
    const found = pickDinner([table(0, 0)], [RIGHT, BACK, LEFT], { x: 1, z: 1 });
    assert.deepEqual([found.table.minX, found.seats.map(s => s.item.key)], [-0.5, [LEFT.key, RIGHT.key]]);
    assert.deepEqual(pickDinner([table(0, 0)], [LEFT, BACK, RIGHT], { x: 1, z: 1 }).seats.map(s => s.item.key), [LEFT.key, RIGHT.key], 'a mesma ordem nos dois aparelhos');
    assert.deepEqual(pickDinner([table(0, 0)], [LEFT, BACK], { x: 1, z: 1 }).seats.length, 2, 'em quina também serve');
});

test('sem mesa, com uma cadeira só ou com ela de costas, comem em pé', () => {
    assert.equal(pickDinner([], [LEFT, RIGHT], { x: 0, z: 0 }), null);
    assert.equal(pickDinner([table(0, 0)], [LEFT], { x: 0, z: 0 }), null);
    assert.equal(pickDinner([table(0, 0)], [LEFT, AWAY], { x: 0, z: 0 }), null);
    assert.equal(pickDinner([table(5, 5)], [LEFT, RIGHT], { x: 0, z: 0 }), null);
    assert.equal(pickDinner([table(0, 0)], [seat('bed_double', -0.8, 0, 3), RIGHT], { x: 0, z: 0 }), null);
});

test('com duas mesas, vale a mais perto dos dois; longe demais, comem em pé', () => {
    const far = [seat('chair', 5.2, 0, 3), seat('chair', 6.8, 0, 1)], tables = [table(6, 0), table(0, 0)];
    assert.equal(pickDinner(tables, [...far, LEFT, RIGHT], { x: 1, z: 1 }).table.minX, -0.5);
    assert.equal(pickDinner(tables, [...far, LEFT, RIGHT], { x: 5, z: 1 }).table.minX, 5.5);
    assert.equal(pickDinner([table(0, 0)], [LEFT, RIGHT], { x: 9, z: 0 }), null);
});

test('um sofá de dois lugares na frente da mesinha também serve', () => {
    const sofa = seat('sofa_classic', 0, -0.95, 0);
    const found = pickDinner([table(0, 0)], [sofa], { x: 0, z: 1 });
    assert.deepEqual(found.seats.map(s => sofa.spots.indexOf(s.spot)), [0, 1]);
});

test('cada um no seu lugar: quem já está sentado fica, o outro pega o que sobrou', () => {
    const seats = [{ x: -1, z: 0 }, { x: 1, z: 0 }];
    assert.deepEqual([dinnerSeat(seats, null, null, -1), dinnerSeat(seats, null, null, 1)], [0, 1]);
    assert.deepEqual([dinnerSeat(seats, { x: 1, z: 0 }, null, -1), dinnerSeat(seats, null, { x: 1, z: 0 }, 1)], [1, 0]);
    assert.deepEqual([dinnerSeat(seats, { x: 1, z: 0 }, { x: -1, z: 0 }, -1), dinnerSeat(seats, { x: -1, z: 0 }, { x: 1, z: 0 }, 1)], [1, 0]);
});

test('a geladeira diz quanto o prato enche, e só fala em dois quando dá para comer junto', () => {
    const [prato] = foodList({ [PAO]: 2 }), [trigo] = foodList({ 'crop:wheat': 3 });
    assert.equal(foodLine(prato, ''), 'Tem 2, +12 ⚡');
    assert.equal(foodLine(prato, 'Beto'), 'Tem 2, +12 ⚡ para cada um');
    assert.equal(foodLine({ ...prato, own: true }, 'Ana'), 'Tem 2, +12 ⚡ para cada um, na sua mochila');
    assert.equal(foodLine(trigo, 'Beto'), 'Tem 3, +2 ⚡');
});

test('a cadeira encostada na parede: a pessoa fica dentro de casa, nunca do outro lado da parede', () => {
    const size = { w: 6, d: 5 }, wall = { minX: -3, maxX: 3, minZ: 2.4, maxZ: 2.5 }, table = { minX: -0.5, maxX: 0.5, minZ: 0.8, maxZ: 1.5 }, chair = { minX: -0.2, maxX: 0.2, minZ: 1.8, maxZ: 2.3 };
    const free = p => fits(p, size, [wall, table, chair], 0.3), seat = { x: 0, z: 2.05, rot: Math.PI };
    assert.equal(free({ x: 2, z: 0 }), true);
    assert.equal(free({ x: 2, z: 2.2 }), false, 'perto demais da parede');
    assert.equal(free({ x: 0, z: 3.4 }), false, 'do lado de fora');
    const at = standBy(seat, free);
    assert.ok(free(at), JSON.stringify(at));
    assert.ok(Math.hypot(at.x - seat.x, at.z - seat.z) < 1.1);
    // Com espaço, é ao lado da cadeira. Sem nenhum canto livre, fica no próprio lugar.
    const beside = standBy({ x: 0, z: 0, rot: 0 }, () => true);
    assert.deepEqual([Math.abs(beside.x) > 0.5, Math.abs(beside.z) < 0.01], [true, true]);
    assert.deepEqual(standBy(seat, () => false), { x: 0, z: 2.05 });
});

// Onde a câmera do jogo fica para um stage (a altura conta a partir de 0,6 m abaixo do ponto para onde olha).
const eyeOf = ({ x, z, look, yaw, pitch, dist }) => ({ x: x + Math.sin(yaw) * Math.cos(pitch) * dist, y: look - 0.6 + Math.sin(pitch) * dist, z: z + Math.cos(yaw) * Math.cos(pitch) * dist });
test('jantando à mesa, a câmera chega perto e mostra os dois de lado, com o prato no meio', () => {
    const table = { x: 0, z: 0, y: 0.76, seats: [{ x: -0.8, z: 0 }, { x: 0.8, z: 0 }] }, stage = tableShot(table, () => true), eye = eyeOf(stage);
    assert.ok(Math.abs(eye.x) < 0.01 && eye.z > 2, 'de frente para o meio da mesa, do lado da câmera de sempre');
    assert.ok(eye.y > 1.4 && eye.y < 2, `um pouco de cima, ${eye.y}`);
    assert.deepEqual([stage.x, stage.z, stage.clear], [0, 0, false]);
    // Com as cadeiras no outro sentido, a câmera gira junto.
    const turned = eyeOf(tableShot({ ...table, seats: [{ x: 0, z: -0.8 }, { x: 0, z: 0.8 }] }, () => true));
    assert.ok(Math.abs(turned.z) < 0.01 && Math.abs(turned.x) > 2);
});

test('a câmera do jantar não atravessa parede: troca de lado ou chega mais perto', () => {
    const table = { x: 0, z: 0, y: 0.76, seats: [{ x: -0.8, z: 0 }, { x: 0.8, z: 0 }] };
    assert.ok(eyeOf(tableShot(table, from => from.z < 1)).z < -2, 'do outro lado');
    const near = tableShot(table, from => Math.abs(from.z) < 2);
    assert.ok(Math.abs(eyeOf(near).z) < 2 && !near.clear, 'mais perto');
    assert.equal(tableShot(table, () => false).clear, true);
});

test('com as duas cadeiras em canto, a câmera olha pelo lado da mesa, não pelas costas de alguém', () => {
    const eye = eyeOf(tableShot({ x: 0, z: 0, y: 0.76, seats: [{ x: -0.8, z: 0 }, { x: 0, z: 0.8 }] }, () => true));
    assert.ok(eye.x > 1 && eye.z < -1, JSON.stringify(eye));
});

test('o prato fica em cima do tampo e do lado da câmera, para nada do enfeite ficar na frente', () => {
    const round = o => [o.x, o.y, o.z].map(v => Math.round(v * 100) / 100 + 0), seats = [{ x: -0.8, z: 0 }, { x: 0.8, z: 0 }];
    const small = { id: 'table_small', x: 0, z: 0, seats }, large = { ...small, id: 'table_large' };
    assert.deepEqual(round(platePlace(small, tableShot(small, () => true))), [0, 0.5, 0.28]);
    assert.deepEqual(round(platePlace(small, tableShot(small, from => from.z < 1))), [0, 0.5, -0.28], 'a câmera do outro lado leva o prato junto');
    assert.equal(platePlace(large, tableShot(large, () => true)).y, 0.58);
});

test('na mesa grande, a câmera fica do lado em que os dois sentaram', () => {
    const at = x => eyeOf(tableShot({ id: 'table_large', x: 0, z: 0, seats: [{ x, z: -0.72 }, { x, z: 0.72 }] }, () => true)).x;
    assert.ok(at(0.25) > 1 && at(-0.25) < -1, JSON.stringify([at(0.25), at(-0.25)]));
});

test('a porta de casa abre para quem anda perto dela, e fica fechada para quem está sentado', () => {
    const home = { doorX: 0, d: 5 };
    assert.equal(doorOpens({ x: 0.5, z: 1.5 }, home, false), true);
    assert.equal(doorOpens({ x: 0.5, z: 1.5 }, home, true), false);
    assert.equal(doorOpens({ x: 0, z: 0 }, home, false), false);
});

test('mesa de canto perto da parede: a câmera gira um pouco antes de chegar perto demais e cortar as cabeças', () => {
    const eye = eyeOf(tableShot({ x: 0, z: 0, seats: [{ x: -0.8, z: 0 }, { x: 0, z: -0.8 }] }, from => from.z < 1.2));
    assert.ok(Math.hypot(eye.x, eye.z) > 2, JSON.stringify(eye));
    assert.ok(eye.x > 1 && eye.z > 0, 'continua de frente para os dois');
});
