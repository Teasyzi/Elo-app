import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { LIVE_PROTOCOL, LIVE_VERSION } from '../../shared/recanto-live.js';
import { createLiveTicket } from '../src/live-route.js';
import { parseLiveMessage } from '../src/live-core.js';
import { ROOM_NOTICE } from '../src/live-room.js';
import { signActionToken, verifyActionToken } from '../src/action-token.js';

const key = { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'local@example.test', private_key: 'chave-sintetica-de-teste' }) };
const env = { ...key, RECANTO_LIVE: 'casa-teste', RECANTO_ROOM: {} };
const couple = { ana: { name: 'Ana' }, beto: { name: 'Beto' } };
const body = { coupleId: 'casa-teste', protocol: LIVE_VERSION };
const makeTicket = uid => createLiveTicket(env, uid, body, async () => couple).then(result => result.ticket);

test('a sala exige o Elo liberado, a versão correta e dois integrantes autenticados', async () => {
    await assert.rejects(createLiveTicket(env, 'intruso', body, async () => couple), { code: 'forbidden' });
    await assert.rejects(createLiveTicket(env, 'ana', { ...body, coupleId: 'outro' }, async () => couple), { code: 'recanto_live_off' });
    await assert.rejects(createLiveTicket(env, 'ana', { ...body, protocol: 99 }, async () => couple), { code: 'recanto_live_version' });
    await assert.rejects(createLiveTicket(env, 'ana', body, async () => ({ ana: {} })), { code: 'forbidden' });
});

test('o bilhete expira e os tokens da sala e das notificações são separados', async () => {
    const now = Date.now();
    const room = await makeTicket('ana');
    const notification = await signActionToken(env, { action: 'reply', exp: now + 60_000 });
    await assert.rejects(verifyActionToken(env, room), /outra ação/);
    await assert.rejects(verifyActionToken(env, notification, 'recanto-live'), /outra ação/);
    await assert.rejects(verifyActionToken(env, room, 'recanto-live', now + 61_000), /expirada/);
    assert.equal((await verifyActionToken(env, room, 'recanto-live')).uid, 'ana');
    assert.equal((await verifyActionToken(env, notification)).action, 'reply');
});

test('o servidor rejeita protocolo divergente, excesso de mensagens e texto grande', () => {
    const sender = { uid: 'ana', partnerUid: 'beto', name: 'Ana', at: 0, tokens: 20 };
    assert.equal(parseLiveMessage('{"t":"oi","v":9}', sender, 0).close, 4002);
    for (let i = 0; i < 19; i++) assert.equal(parseLiveMessage('{"t":"vis","active":true}', sender, 0).close, undefined);
    assert.equal(parseLiveMessage('{"t":"vis","active":true}', sender, 0).close, 1008);
    assert.equal(parseLiveMessage('é'.repeat(140_000), sender, 0).close, 1009);
});

test('a sala guarda os avisos do Recanto: marca a colheita e desmarca', async () => {
    const sent = [], room = new Map(), storage = {
        get: async key => room.get(key), put: async (key, value) => { room.set(key, value); }, delete: async key => room.delete(key),
        alarm: null, setAlarm: async at => { storage.alarm = at; }, deleteAlarm: async () => { storage.alarm = null; }
    };
    const sockets = { ana: [{ readyState: 1, deserializeAttachment: () => ({ uid: 'ana', active: true }) }], beto: [{ readyState: 1, deserializeAttachment: () => ({ uid: 'beto', active: false }) }] };
    const { RecantoRoom } = await import('../src/live-room.js');
    const object = new RecantoRoom({ storage, getWebSockets: uid => sockets[uid] || [] }, { quadro: { send: async notice => { sent.push(notice.to); return true; }, farm: async () => null, now: () => Date.UTC(2026, 11, 30, 15) } });
    const post = body => object.fetch(new Request(ROOM_NOTICE, { method: 'POST', body: JSON.stringify(body) }));
    for (const to of ['ana', 'beto', 'carla']) assert.equal((await post({ notice: { to, kind: 'segredo', title: 't', body: 'b' } })).status, 204);
    assert.deepEqual(sent, ['beto', 'carla'], 'a Ana está com o jogo na tela; o Beto deixou aberto em segundo plano');
    const at = Date.UTC(2026, 11, 30, 18);
    await post({ harvest: { uid: 'beto', at } }); assert.equal(storage.alarm, at);
    await post({ harvest: { uid: 'beto', at: 0 } }); assert.equal(storage.alarm, null);
    assert.equal((await object.fetch(new Request('https://room.internal/connect'))).status, 426);
});

test('Durable Object real recebe presença, carimba o remetente e substitui a sessão duplicada', async () => {
    const bundle = await build({
        stdin: {
            contents: "import {connectLiveRoom} from './cloudflare-worker/src/live-route.js';" +
                "export {RecantoRoom} from './cloudflare-worker/src/live-room.js';" +
                "import {roomBoard} from './cloudflare-worker/src/live-room.js';" +
                "export default {async fetch(request, env) { const [, what, at] = new URL(request.url).pathname.split('/');" +
                "if (what !== 'colheita') return connectLiveRoom(request, env); await roomBoard(env).schedule('casa-teste', 'ana', Number(at)); return new Response('ok'); }};",
            resolveDir: new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
        },
        bundle: true, write: false, format: 'esm'
    });
    const mf = new Miniflare({
        telemetry: { enabled: false },
        workers: [{
            config: {
                name: 'live-room-test', type: 'worker', compatibilityDate: '2026-08-01',
                manifest: { mainModule: 'main.mjs', modules: { 'main.mjs': { type: 'esm', contents: bundle.outputFiles[0].text } } },
                env: {
                    FIREBASE_SERVICE_ACCOUNT_JSON: { type: 'json', value: key.FIREBASE_SERVICE_ACCOUNT_JSON },
                    RECANTO_LIVE: { type: 'json', value: 'casa-teste' },
                    RECANTO_ROOM: { type: 'durable-object', worker: 'live-room-test', exportName: 'RecantoRoom' }
                },
                exports: { RecantoRoom: { type: 'durable-object', storage: 'sqlite' } }
            }
        }]
    });
    const sockets = new Set();
    async function connect(uid, ticket) {
        const response = await mf.dispatchFetch('http://worker/recanto/live', {
            headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': LIVE_PROTOCOL + ', ' + (ticket ?? await makeTicket(uid)) }
        });
        if (response.status !== 101) return response;
        const socket = response.webSocket;
        sockets.add(socket);
        const queue = [];
        socket.addEventListener('message', event => queue.push(JSON.parse(event.data)));
        socket.accept();
        return { socket, send: value => socket.send(JSON.stringify(value)), queue };
    }
    const next = async (device, kind) => {
        for (let i = 0; i < 80; i++) {
            const index = device.queue.findIndex(message => message.t === kind);
            if (index >= 0) return device.queue.splice(index, 1)[0];
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        throw new Error('Mensagem não recebida: ' + kind);
    };
    try {
        const token = await makeTicket('ana');
        const first = await connect('ana', token);
        assert.deepEqual(await next(first, 'ready'), { t: 'ready', peer: false });
        // O Worker marca a colheita na mesma sala: o relógio dela aceita e desmarca.
        for (const at of [Date.now() + 9999999, 0]) assert.equal(await (await mf.dispatchFetch('http://worker/colheita/' + at)).text(), 'ok');
        assert.equal((await connect('ana', token)).status, 409);
        const second = await connect('beto');
        assert.equal((await next(second, 'ready')).peer, true);
        assert.equal((await next(first, 'peer')).online, true);
        first.send({ t: 'oi', v: LIVE_VERSION, place: 'f:ana', look: { body: 'f' }, uid: 'beto', gestures: true, gifts: true, trips: true, meals: true });
        const hello = await next(second, 'oi');
        assert.equal(hello.uid, 'ana');
        assert.equal(hello.gestures, true, 'o par sabe que este aparelho conhece os gestos');
        assert.equal(hello.gifts, true, 'e que sabe receber peixe');
        assert.equal(hello.trips, true, 'e que sabe ir junto para a vila');
        assert.equal(hello.meals, true, 'e que sabe comer junto');
        first.send({ t: 'a', place: 'f:ana', area: 'outside', name: 'Wave' });
        first.send({ t: 'a', place: 'f:ana', area: 'outside', name: 'Hoe' });
        assert.equal((await next(second, 'a')).name, 'Hoe');
        second.send({ t: 'oi', v: LIVE_VERSION, place: 'f:ana', look: { body: 'm' } });
        assert.equal((await next(first, 'oi')).gestures, undefined);
        for (const [device, other] of [[first, second], [second, first]]) {
            device.send({ t: 'p', place: 'f:ana', area: 'outside', x: 0, y: 0, z: 0, yaw: 0, motion: 'sit', bench: true });
            assert.equal((await next(other, 'p')).bench, undefined);
            device.send({ t: 'p', place: 'f:ana', area: 'p1', x: 0, y: 0, z: 0, yaw: 0, motion: 'sit', rest: 'sleep' });
            assert.equal((await next(other, 'p')).rest, 'sleep');
        }
        for (const kind of ['hug', 'kiss', 'dance', 'hands']) {
            const gesture = { t: 'g', id: kind + '-teste', place: 'f:ana', area: 'p1', kind }, at = [0, 0, 1, 0.5];
            for (const step of ['ask', 'yes', 'end']) {
                first.send({ ...gesture, step, at });
                assert.deepEqual(await next(second, 'g'), { ...gesture, step, uid: 'ana', ...(step === 'yes' ? { at } : {}) });
            }
        }
        // Fora do cômodo em que a pessoa está, com gesto desconhecido ou sem o lugar combinado, nada chega ao par.
        const gesture = { t: 'g', id: 'errado', place: 'f:ana', area: 'p1', kind: 'hug', step: 'ask' };
        for (const wrong of [{ area: 'outside' }, { kind: 'tapa' }, { step: 'yes' }, { place: 'f:beto' }]) first.send({ ...gesture, ...wrong });
        // O peixe de presente vai e a resposta volta, só entre os dois no mesmo lugar.
        const gift = { t: 'gift', id: 'peixe-1', place: 'f:ana', area: 'p1', step: 'give', fish: { id: 'dourado', cm: 53, grow: 0.5 } };
        for (const wrong of [{ area: 'outside' }, { place: 'f:beto' }, { fish: { id: 'dourado', cm: 53, grow: 9 } }]) first.send({ ...gift, ...wrong });
        first.send(gift);
        assert.deepEqual(await next(second, 'gift'), { ...gift, uid: 'ana' });
        second.send({ ...gift, step: 'got' });
        assert.deepEqual(await next(first, 'gift'), { t: 'gift', id: 'peixe-1', place: 'f:ana', area: 'p1', step: 'got', uid: 'beto' });
        assert.equal(second.queue.some(message => message.t === 'gift'), false);
        // O convite para comer: só de quem está na mesma casa, com um prato que existe.
        const meal = { t: 'meal', id: 'jantar-1', place: 'f:ana', area: 'p1', step: 'ask', dish: 'item:prato_pao_bom' };
        for (const wrong of [{ area: 'outside' }, { place: 'f:beto' }, { dish: 'crop:wheat' }]) first.send({ ...meal, ...wrong });
        first.send(meal);
        assert.deepEqual(await next(second, 'meal'), { ...meal, uid: 'ana' });
        second.send({ ...meal, step: 'yes' });
        assert.deepEqual(await next(first, 'meal'), { t: 'meal', id: 'jantar-1', place: 'f:ana', area: 'p1', step: 'yes', uid: 'beto' });
        // O convite para a vila: só de quem está na fazenda que diz.
        first.send({ t: 'trip', id: 'errado', step: 'ask', place: 'f:beto' });
        first.send({ t: 'trip', id: 'viagem-1', step: 'ask', place: 'f:ana' });
        assert.deepEqual(await next(second, 'trip'), { t: 'trip', id: 'viagem-1', step: 'ask', place: 'f:ana', uid: 'ana' });
        second.send({ t: 'trip', id: 'viagem-1', step: 'yes', place: 'f:ana' });
        assert.equal((await next(first, 'trip')).step, 'yes');
        await new Promise(resolve => setTimeout(resolve, 600)); // a sala aceita 20 mensagens seguidas: num computador rápido o teste passava disso
        for (const name of ['Yes', 'No', 'Dance']) first.send({ t: 'a', place: 'f:ana', area: 'outside', name });
        first.send({ t: 'vem', id: 'convite-teste', place: 'f:ana' });
        assert.equal((await next(second, 'vem')).id, 'convite-teste');
        assert.equal(second.queue.some(message => message.t === 'g' || message.t === 'a'), false);
        second.send({ t: 'move', id: 'visita', place: 'f:ana' });
        assert.equal((await next(second, 'move')).allowed, true);
        const replaced = new Promise(resolve => first.socket.addEventListener('close', event => resolve(event.code), { once: true }));
        const third = await connect('ana');
        assert.equal((await next(third, 'ready')).peer, true);
        assert.equal(await replaced, 4001);
        third.socket.close(1000);
        assert.equal((await next(second, 'peer')).online, true);
        const goodbye = await next(second, 'peer');
        assert.equal(goodbye.online, false);
    } finally {
        for (const socket of sockets) if (socket.readyState === 1) socket.close(1000);
        await mf.dispose();
    }
});
