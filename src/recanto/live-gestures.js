// Gestos do casal: convite, resposta e fim. As duas pontas trocam ask → yes → end.
import { liveGesture } from '../../shared/recanto-live.js';
import { PAIR_SECONDS } from './pair-motion.js';

export const REPLY_MS = 12000;
const REPLY_GRACE_MS = 1500; // quem convidou espera um pouco mais, para uma resposta em cima da hora
const NEAR = 2.2, LOST = 5;

// fits(kind, start): o gesto cabe aqui? busy(): há uma janela aberta? onEnd(kind, segundos): um gesto terminou.
export function createPairGestures({ live, position, onChange, notice, name = () => 'Seu amor', busy = () => false, fits = () => true, onEnd = () => {} }) {
    let current = null, offer = null, timer;
    const canPair = (distance = NEAR) => {
        const local = position(), other = live.state.position;
        return !!(live.state.connected && live.state.active && local && other && local.place === other.place
            && local.area === other.area && Math.abs(local.y - other.y) < 0.55
            && Math.hypot(local.x - other.x, local.z - other.z) <= distance);
    };
    const standing = () => canPair() && !busy() && ![position(), live.state.position].some(p => p.motion === 'sit' || p.motion === 'jump' || p.fishing);
    const updated = () => !!live.state.profile?.gestures;
    const spot = ({ x, z, yaw }) => ({ x, z, yaw });
    const setOffer = value => {
        clearTimeout(timer);
        offer = value;
        if (offer) {
            timer = setTimeout(() => {
                const mine = !offer.incoming;
                setOffer(null);
                if (mine) notice(`${name()} não respondeu ao convite.`);
            }, offer.incoming ? REPLY_MS : REPLY_MS + REPLY_GRACE_MS);
        }
        onChange();
    };
    function sendStep({ id, kind }, step, at) {
        const local = position();
        if (!local) return false;
        const message = liveGesture({ id, kind, step, at, place: local.place, area: local.area });
        return !!message && live.gesture(message);
    }
    const play = data => {
        clearTimeout(timer);
        offer = null;
        current = { ...data, since: performance.now() };
        const seconds = PAIR_SECONDS[data.kind];
        if (seconds) timer = setTimeout(() => release(false), seconds * 1000);
        onChange();
    };
    function release(send = true) {
        const done = current;
        if (send && (current || offer)) sendStep(current || offer, 'end');
        clearTimeout(timer);
        current = offer = null;
        onChange();
        if (done) onEnd(done.kind, (performance.now() - done.since) / 1000);
    }
    const stop = live.listen((_state, message) => {
        if (!canPair(LOST)) { if (current || offer) release(false); return; }
        if (message.t !== 'g') return;
        const local = position();
        if (message.place !== local.place || message.area !== local.area) return;
        if (message.step === 'end') {
            const refused = message.id === offer?.id && !offer.incoming;
            if (message.id === current?.id || message.id === offer?.id) release(false);
            if (refused) notice(`${name()} não pôde aceitar agora.`);
        } else if (message.step === 'ask' && !current) {
            if (offer && offer.id < message.id) return;
            setOffer({ id: message.id, kind: message.kind, incoming: true });
        } else if (message.step === 'yes' && message.id !== current?.id) {
            const [ax, az, bx, bz] = message.at;
            const mine = message.id === offer?.id && !offer.incoming && message.kind === offer.kind;
            // O convite já não existe, ou quem convidou saiu do lugar: o par não pode ficar no gesto sozinho.
            if (!mine || !standing() || Math.hypot(ax - local.x, az - local.z) > NEAR) {
                if (mine) release(); else sendStep(message, 'end');
                return;
            }
            play({ id: offer.id, kind: offer.kind, leader: true, start: [{ x: ax, z: az, yaw: local.yaw }, { x: bx, z: bz, yaw: live.state.position.yaw }] });
        }
    });
    return {
        get current() { return current; },
        get offer() { return offer; },
        get nearby() { return standing(); },
        get together() { return canPair(LOST); }, // ainda no mesmo lugar, a poucos passos
        get updated() { return updated(); },
        get busy() { return busy(); },
        ask(kind) {
            if (current || offer) return;
            if (!standing()) { notice('Fiquem de pé e perto um do outro.'); return; }
            if (!updated()) { notice(`${name()} precisa atualizar o Elo para os gestos a dois.`); return; }
            if (!fits(kind, [spot(position()), spot(live.state.position)])) { notice('Aqui não cabe. Procurem um lugar mais aberto.'); return; }
            const id = crypto.randomUUID();
            if (sendStep({ id, kind }, 'ask')) setOffer({ id, kind, incoming: false });
        },
        accept() {
            if (!offer?.incoming) return;
            const { id, kind } = offer;
            if (!standing()) { release(); notice('Fiquem de pé e perto um do outro.'); return; }
            const start = [spot(live.state.position), spot(position())];
            if (!fits(kind, start)) { release(); notice('Aqui não cabe. Procurem um lugar mais aberto.'); return; }
            if (sendStep(offer, 'yes', [start[0].x, start[0].z, start[1].x, start[1].z])) play({ id, kind, leader: false, start });
        },
        release,
        dispose() { if (current || offer) release(); stop(); clearTimeout(timer); }
    };
}
