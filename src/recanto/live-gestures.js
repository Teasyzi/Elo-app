import { liveGesture } from '../../shared/recanto-live.js';

const REPLY_MS = 12000;

export function createPairGestures({ live, position, onChange, notice }) {
    let current = null, offer = null, timer;
    const canPair = (distance = 2.2) => {
        const local = position(), other = live.state.position;
        return !!(live.state.connected && live.state.active && local && other && local.place === other.place
            && local.area === other.area && Math.hypot(local.x - other.x, local.z - other.z) <= distance);
    };
    const setOffer = value => {
        clearTimeout(timer);
        offer = value;
        if (offer) timer = setTimeout(() => setOffer(null), REPLY_MS);
        onChange();
    };
    const play = data => {
        clearTimeout(timer);
        offer = null;
        current = { ...data, since: performance.now() };
        if (data.kind === 'hug') timer = setTimeout(() => release(), 3200);
        onChange();
    };
    function release(send = true) {
        if (send && (current || offer)) {
            const { id, kind } = current || offer;
            live.gesture({ id, kind, step: 'end', place: position().place, area: position().area });
        }
        clearTimeout(timer);
        current = offer = null;
        onChange();
    }
    const stop = live.listen((_state, message) => {
        if (!canPair(5)) { if (current || offer) release(false); return; }
        if (message.t !== 'g') return;
        const local = position();
        if (message.place !== local.place || message.area !== local.area) return;
        if (message.step === 'end') {
            if (message.id === current?.id || message.id === offer?.id) release(false);
        } else if (message.step === 'ask' && !current) {
            if (offer && offer.id < message.id) return;
            setOffer({ id: message.id, kind: message.kind, incoming: true });
        } else if (message.step === 'yes' && message.id === offer?.id && !offer.incoming && message.kind === offer.kind) {
            if (canPair()) play({ id: offer.id, kind: offer.kind, leader: true });
            else release();
        }
    });
    return {
        get current() { return current; },
        get offer() { return offer; },
        get nearby() { return canPair(); },
        ask(kind) {
            const local = position();
            if (!canPair()) { notice('Chegue mais perto do seu par.'); return; }
            const id = crypto.randomUUID();
            const message = liveGesture({ id, kind, step: 'ask', place: local.place, area: local.area });
            if (message && live.gesture(message)) setOffer({ id, kind, incoming: false });
        },
        accept() {
            if (!offer?.incoming || !canPair()) { release(); return; }
            const { id, kind } = offer;
            const local = position();
            if (live.gesture({ id, kind, step: 'yes', place: local.place, area: local.area })) play({ id, kind, leader: false });
        },
        release,
        dispose() { if (current || offer) release(); stop(); clearTimeout(timer); }
    };
}
