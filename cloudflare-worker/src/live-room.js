import { LIVE_PROTOCOL } from '../../shared/recanto-live.js';
import { parseLiveMessage } from './live-core.js';

const send = (socket, message) => {
    if (socket?.readyState === 1) socket.send(JSON.stringify(message));
};

export class RecantoRoom {
    constructor(ctx) {
        this.ctx = ctx;
    }

    fetch(request) {
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
        const raw = request.headers.get('X-Elo-Live-Identity');
        if (!raw) return new Response(null, { status: 403 });
        const identity = JSON.parse(decodeURIComponent(raw));
        if (this.ctx.getWebSockets(identity.uid).some(socket => socket.deserializeAttachment()?.nonce === identity.nonce)) {
            return new Response(null, { status: 409 });
        }
        for (const old of this.ctx.getWebSockets(identity.uid)) {
            if (old.readyState === 1) old.close(4001, 'O Recanto abriu em outro aparelho');
        }
        const [client, server] = Object.values(new WebSocketPair());
        this.ctx.acceptWebSocket(server, [identity.uid]);
        const now = Date.now();
        server.serializeAttachment({ ...identity, at: now, tokens: 20, active: true });
        const peer = this.peer(identity.partnerUid);
        const partner = peer?.deserializeAttachment();
        send(server, { t: 'ready', peer: !!peer });
        if (partner) {
            send(peer, { t: 'peer', online: true });
            if (partner.hello) send(server, { ...partner.hello, uid: partner.uid, name: partner.name });
            if (partner.position && partner.position.place === partner.hello?.place) send(server, { ...partner.position, uid: partner.uid });
            if (!partner.active) send(server, { t: 'vis', active: false, uid: partner.uid });
        }
        return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': LIVE_PROTOCOL } });
    }

    peer(uid, except = null) {
        return this.ctx.getWebSockets(uid).find(socket => socket !== except && socket.readyState === 1);
    }

    webSocketMessage(socket, raw) {
        const sender = socket.deserializeAttachment();
        if (!sender || socket.readyState !== 1) return;
        const now = Date.now();
        const { close, message } = parseLiveMessage(raw, sender, now);
        if (close) { socket.close(close, 'Mensagem incompatível com a sala'); return; }
        const peer = this.peer(sender.partnerUid);
        if (message?.t === 'move') {
            const partner = peer?.deserializeAttachment();
            const exists = !!partner?.active && partner.hello?.place === message.place;
            const crossing = partner?.move?.until > now && partner.move.place === sender.hello?.place;
            if (exists && !crossing) sender.move = { place: message.place, until: now + 12000 };
            send(socket, { t: 'move', id: message.id, place: message.place, allowed: exists && !crossing, crossing: !!crossing });
        } else if (message) {
            const sameFarm = ['f', 'ok', 'no', 'op', 'farm-ready', 'g', 'gift', 'animals'].includes(message.t);
            if (!sameFarm || peer?.deserializeAttachment()?.hello?.place === message.place) send(peer, message);
        }
        socket.serializeAttachment(sender);
    }

    webSocketClose(socket, code) {
        this.depart(socket);
        if (socket.readyState !== 3) {
            if (code === 1005 || code === 1006 || code === 1015) socket.close();
            else socket.close(code);
        }
    }

    webSocketError(socket) {
        this.depart(socket);
        if (socket.readyState === 1) socket.close(1011, 'Conexão interrompida');
    }

    depart(socket) {
        const sender = socket.deserializeAttachment();
        if (sender && !this.peer(sender.uid, socket)) send(this.peer(sender.partnerUid), { t: 'peer', online: false });
    }
}
