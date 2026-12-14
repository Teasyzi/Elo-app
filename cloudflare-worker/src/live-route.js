import { LIVE_PROTOCOL, LIVE_VERSION, liveId } from '../../shared/recanto-live.js';
import { EconomyError } from './economy.js';
import { signActionToken, verifyActionToken } from './action-token.js';
import { liveEnabled } from './live-core.js';

const KIND = 'recanto-live';

export async function createLiveTicket(env, uid, body, loadMembership, now = Date.now()) {
    const coupleId = body?.coupleId;
    if (!liveId(coupleId)) throw new EconomyError('Entre no seu Elo para jogar a dois.', 400, 'invalid_couple');
    if (!env.RECANTO_ROOM || !liveEnabled(env.RECANTO_LIVE, coupleId)) {
        throw new EconomyError('O Recanto ao vivo ainda está em teste.', 404, 'recanto_live_off');
    }
    if (body.protocol !== LIVE_VERSION) throw new EconomyError('Atualizem o Elo para jogar juntos.', 409, 'recanto_live_version');
    const users = await loadMembership(coupleId);
    const ids = Object.keys(users ?? {});
    if (ids.length !== 2 || !ids.includes(uid) || !ids.every(liveId)) {
        throw new EconomyError('O Recanto ao vivo é só para as duas pessoas do Elo.', 403, 'forbidden');
    }
    const partnerUid = ids.find(member => member !== uid);
    const name = String(users[uid]?.name || 'Seu amor').trim().split(/\s+/)[0].slice(0, 40) || 'Seu amor';
    const payload = { kind: KIND, coupleId, uid, partnerUid, name, nonce: crypto.randomUUID(), exp: now + 60000 };
    return { ok: true, ticket: await signActionToken(env, payload) };
}

export async function connectLiveRoom(request, env) {
    if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Use uma conexão WebSocket.', { status: 426 });
    }
    const [protocol, ticket, ...rest] = (request.headers.get('Sec-WebSocket-Protocol') || '').split(',').map(s => s.trim());
    if (protocol !== LIVE_PROTOCOL || !ticket || rest.length) return new Response(null, { status: 403 });
    let identity;
    try { identity = await verifyActionToken(env, ticket, KIND); }
    catch (_) { return new Response(null, { status: 403 }); }
    const { uid, partnerUid, name, nonce, coupleId } = identity;
    if (![uid, partnerUid, nonce, coupleId].every(liveId) || uid === partnerUid || typeof name !== 'string' || name.length > 40) {
        return new Response(null, { status: 403 });
    }
    if (!env.RECANTO_ROOM || !liveEnabled(env.RECANTO_LIVE, coupleId)) return new Response(null, { status: 404 });
    const headers = {
        Upgrade: 'websocket',
        'Sec-WebSocket-Protocol': LIVE_PROTOCOL,
        'X-Elo-Live-Identity': encodeURIComponent(JSON.stringify({ uid, partnerUid, name, nonce }))
    };
    const stub = env.RECANTO_ROOM.get(env.RECANTO_ROOM.idFromName(coupleId));
    return stub.fetch(new Request('https://room.internal/connect', { headers }));
}
