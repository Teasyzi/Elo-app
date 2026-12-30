import { LIVE_PROTOCOL, LIVE_VERSION } from '../../shared/recanto-live.js';
import { callRecanto } from '../core/worker-client.js';
import { ELO_MEDIA_ENDPOINT } from '../notifications/config.js';

const RETRY = [1000, 2000, 5000, 10000, 20000, 30000];
const CLOSED_ELSEWHERE = 4001;
const INCOMPATIBLE = 4002;

export function createRecantoLive({ uid, partner, request = callRecanto, connect = (...args) => new WebSocket(...args) }) {
    const listeners = new Set(), moves = new Map();
    const state = { available: false, connected: false, online: false, active: false, profile: null, position: null };
    let closed = false, retry = 0, timer = null, socket = null, attempt = 0, controller = null, stopped = false;
    let profile, position, sentProfile, sentPosition, lastPosition = -Infinity, delayed = null;
    const emit = message => listeners.forEach(listener => listener(state, message));
    const send = value => {
        if (socket?.readyState !== 1 || !state.connected) return false;
        socket.send(JSON.stringify(value));
        return true;
    };
    const clearPeer = () => {
        state.online = false;
        state.active = false;
        state.profile = null;
        state.position = null;
    };
    const clearMoves = () => {
        for (const pending of moves.values()) { clearTimeout(pending.timeout); pending.finish(null); }
        moves.clear();
    };
    const flushPosition = (force = false) => {
        clearTimeout(delayed);
        delayed = null;
        if (!position) return;
        const key = JSON.stringify(position);
        if (key === sentPosition && !force) return;
        const now = performance.now();
        if (!force && now - lastPosition < 125) {
            delayed = setTimeout(flushPosition, 125 - (now - lastPosition));
            return;
        }
        if (send(position)) {
            lastPosition = now;
            sentPosition = key;
        }
    };
    const flushProfile = (force = false) => {
        if (!profile) return;
        const key = JSON.stringify(profile);
        if ((key !== sentProfile || force) && send(profile)) sentProfile = key;
    };
    const isForeground = () => !document.hidden
        && (typeof document.hasFocus !== 'function' || document.hasFocus());
    const visibility = () => {
        const active = isForeground();
        send({ t: 'vis', active });
        if (active) {
            flushProfile();
            flushPosition(true);
        }
    };
    const receive = message => {
        if (message.t === 'ready') {
            retry = 0;
            state.available = true;
            state.connected = true;
            state.online = message.peer;
            state.active = message.peer;
            visibility();
        } else if (message.t === 'peer') {
            clearPeer();
            state.online = message.online;
            state.active = message.online;
            if (state.online) visibility();
        } else if (message.t === 'move') {
            const pending = moves.get(message.id);
            if (pending) {
                clearTimeout(pending.timeout);
                moves.delete(message.id);
                pending.finish(message);
            }
        } else if (message.uid === partner.uid) {
            if (message.t === 'oi') { state.profile = message; state.online = true; }
            if (message.t === 'vis') state.active = message.active;
            if (message.t === 'p') state.position = message;
        } else return;
        emit(message);
    };
    const later = () => {
        if (closed || stopped || timer || navigator.onLine === false) return;
        timer = setTimeout(() => { timer = null; void open(); }, RETRY[Math.min(retry++, RETRY.length - 1)]);
    };
    async function open() {
        if (closed || stopped || navigator.onLine === false || !uid || !partner || controller || socket) return;
        const ownAttempt = ++attempt;
        controller = new AbortController();
        const signal = controller.signal;
        const timeout = setTimeout(() => controller?.abort(), 8000);
        try {
            const result = await request('recanto.live', { protocol: LIVE_VERSION }, { signal });
            if (closed || ownAttempt !== attempt) return;
            if (!result.ticket) {
                state.available = false;
                stopped = true;
                return;
            }
            state.available = true;
            const url = new URL(ELO_MEDIA_ENDPOINT + '/recanto/live');
            url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
            const connection = connect(url.href, [LIVE_PROTOCOL, result.ticket]);
            socket = connection;
            const handshake = setTimeout(() => {
                if (socket === connection && !state.connected) connection.close(4000, 'A sala não respondeu');
            }, 8000);
            connection.addEventListener('message', event => {
                if (socket !== connection) return;
                let message;
                try { message = JSON.parse(event.data); } catch (_) { return; }
                if (message.t === 'ready') clearTimeout(handshake);
                receive(message);
            });
            connection.addEventListener('close', event => {
                clearTimeout(handshake);
                if (socket !== connection) return;
                socket = null;
                state.connected = false;
                clearPeer();
                clearMoves();
                sentPosition = sentProfile = null;
                if (event.code === CLOSED_ELSEWHERE || event.code === INCOMPATIBLE) {
                    stopped = true;
                    emit({ t: event.code === INCOMPATIBLE ? 'incompatible' : 'elsewhere' });
                } else {
                    emit({ t: 'disconnect' });
                    later();
                }
            });
            emit({ t: 'available' });
        } catch (error) {
            if (closed || ownAttempt !== attempt) return;
            if (['recanto_live_off', 'worker_outdated', 'unknown_action', 'forbidden', 'android_update_required'].includes(error?.code)) stopped = true;
            if (error?.code === 'recanto_live_version') { stopped = true; emit({ t: 'incompatible' }); }
            later();
        } finally {
            clearTimeout(timeout);
            if (attempt === ownAttempt) controller = null;
        }
    }
    const online = () => {
        clearTimeout(timer);
        timer = null;
        void open();
    };
    function close() {
        closed = true;
        ++attempt;
        controller?.abort();
        clearTimeout(timer);
        clearTimeout(delayed);
        clearMoves();
        socket?.close(1000, 'Saiu do Recanto');
        socket = null;
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('blur', visibility);
        window.removeEventListener('focus', visibility);
        window.removeEventListener('online', online);
        listeners.clear();
    }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', visibility);
    window.addEventListener('focus', visibility);
    window.addEventListener('online', online);
    void open();

    return {
        state,
        close,
        listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        publish(look, next) {
            if (!isForeground()) return;
            if (!profile || profile.look !== look || profile.place !== next.place) {
                profile = { t: 'oi', v: LIVE_VERSION, look, place: next.place, gestures: true, gifts: true, trips: true, meals: true }; // este aparelho já conhece os gestos a dois, sabe receber peixe, ir junto para a vila e comer junto
                flushProfile();
            }
            position = { t: 'p', ...next };
            flushPosition();
        },
        action(data) { return send({ t: 'a', ...data }); },
        farm: send,
        gesture: send,
        gift: send,
        trip: send,
        meal: send,
        invite(place) { return send({ t: 'vem', id: crypto.randomUUID(), place }); },
        move(place) {
            const id = crypto.randomUUID();
            if (!send({ t: 'move', id, place })) return Promise.resolve(null);
            return new Promise(finish => {
                const timeout = setTimeout(() => { moves.delete(id); finish(null); }, 3000);
                moves.set(id, { finish, timeout });
            });
        }
    };
}

export function simulatedRecantoLive(initialPlace) {
    const listeners = new Set();
    const look = { body: 'f', hair: 'long', topColor: '#f472b6' };
    const state = { available: true, connected: true, online: true, active: true, profile: { name: 'Parceira de teste', look, place: initialPlace }, position: null };
    let place = initialPlace, area = 'outside', center = null, step = 0;
    const loop = setInterval(() => {
        if (!center || document.hidden) return;
        const previous = step;
        step += 0.1;
        const x = center.x + Math.sin(step) * 1.8, z = center.z + Math.cos(step) * 1.8;
        state.position = { place, area, x, z, y: center.y, yaw: Math.atan2(Math.cos(step), -Math.sin(step)), motion: 'walk' };
        listeners.forEach(listener => listener(state, { t: 'p' }));
        if (Math.floor(previous / 5) !== Math.floor(step / 5)) listeners.forEach(listener => listener(state, { t: 'a', place, area, name: 'Wave' }));
    }, 125);
    return {
        state, simulated: true,
        listen(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        close() { clearInterval(loop); listeners.clear(); },
        publish(_look, current) {
            if (current.place !== place || current.area !== area) center = null;
            place = current.place;
            area = current.area;
            state.profile.place = place;
            center ??= { x: current.x, y: current.y, z: current.z };
        },
        action() {},
        invite() { return true; },
        move(destination) { return Promise.resolve({ allowed: true, place: destination }); }
    };
}
