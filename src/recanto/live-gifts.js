// O peixe dado para o par, pela sala ao vivo: um manda (give), o outro guarda e responde (got), ou não pode (no).
// Quem dá só perde o peixe se a resposta chegar. O pedido repetido é respondido de novo, sem virar dois peixes.
import { cleanCatch } from '../../shared/recanto-fishing.js';

const NEAR = 4, REPLY_MS = 4000;

// position(): onde está quem joga. receive(peixe): guarda no cesto, e devolve se deu certo.
export function createFishGifts({ live, position, receive }) {
    const waiting = new Map(), answered = new Map(); // meus presentes esperando resposta; os que já respondi
    const near = () => {
        const local = position(), { connected, active, profile, position: other } = live.state;
        return !!(connected && active && profile?.gifts && local && other && local.place === other.place && local.area === other.area
            && Math.hypot(local.x - other.x, local.z - other.z) <= NEAR);
    };
    const send = message => { const at = position(); return !!at && live.gift({ t: 'gift', place: at.place, area: at.area, ...message }); };
    const settle = (id, ok) => { const one = waiting.get(id); if (!one) return; clearTimeout(one.timer); waiting.delete(id); one.done(ok); };
    const stop = live.listen((_state, message) => {
        if (message.t !== 'gift') return;
        if (message.step !== 'give') { settle(message.id, message.step === 'got'); return; }
        if (!answered.has(message.id)) {
            const fish = cleanCatch(message.fish);
            answered.set(message.id, fish && receive(fish) ? 'got' : 'no');
        }
        send({ id: message.id, step: answered.get(message.id) });
    });
    return {
        get near() { return near(); },
        // Devolve uma promessa: true quando o peixe chegou.
        give({ id: fish, cm, grow }) {
            if (!near()) return Promise.resolve(false);
            const id = crypto.randomUUID();
            return new Promise(done => {
                waiting.set(id, { done, timer: setTimeout(() => settle(id, false), REPLY_MS) });
                if (!send({ id, step: 'give', fish: { id: fish, cm, grow } })) settle(id, false);
            });
        },
        dispose() { stop(); [...waiting.keys()].forEach(id => settle(id, false)); }
    };
}
