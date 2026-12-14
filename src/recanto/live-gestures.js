import { liveGesture } from '../../shared/recanto-live.js';
import { HUG_DURATION } from './pair-motion.js';

const REPLY_MS = 12000;

export function createPairGestures({ live, position, onChange, notice }) {
    let current = null, offer = null, timer;
    const canPair = (distance = 2.2) => {
        const local = position(), other = live.state.position;
        return !!(live.state.connected && live.state.active && local && other && local.place === other.place
            && local.area === other.area && Math.abs(local.y - other.y) < 0.55
            && Math.hypot(local.x - other.x, local.z - other.z) <= distance);
    };
    const standing = () => canPair() && ![position(), live.state.position].some(p => p.motion === 'sit' || p.motion === 'jump' || p.fishing);
    const setOffer = value => {
        clearTimeout(timer);
        offer = value;
        if (offer) timer = setTimeout(() => setOffer(null), REPLY_MS);
        onChange();
    };
    function sendStep({ id, kind }, step) {
        const local = position();
        if (!local) return false;
        const message = liveGesture({ id, kind, step, place: local.place, area: local.area });
        return !!message && live.gesture(message);
    }
    const play = data => {
        clearTimeout(timer);
        offer = null;
        current = { ...data, since: performance.now() };
        if (data.kind === 'hug') {
            current.start = { local: position(), other: live.state.position };
            timer = setTimeout(() => release(false), HUG_DURATION);
        }
        onChange();
    };
    function release(send = true) {
        if (send && (current || offer)) sendStep(current || offer, 'end');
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
            if (standing()) play({ id: offer.id, kind: offer.kind, leader: true });
            else release();
        }
    });
    return {
        get current() { return current; },
        get offer() { return offer; },
        get nearby() { return standing(); },
        ask(kind) {
            if (!standing()) { notice('Fiquem de pé e perto um do outro.'); return; }
            const id = crypto.randomUUID();
            if (sendStep({ id, kind }, 'ask')) setOffer({ id, kind, incoming: false });
        },
        accept() {
            if (!offer?.incoming || !standing()) { release(); return; }
            const { id, kind } = offer;
            if (sendStep(offer, 'yes')) play({ id, kind, leader: false });
        },
        release,
        dispose() { if (current || offer) release(); stop(); clearTimeout(timer); }
    };
}
