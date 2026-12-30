// Comer um prato junto: um convida (ask), o outro responde (yes ou no). Quem serve tira o prato e avisa quando os dois já podem
// comer (eat): é quem convidou, se o prato é da mochila dele (own); o que está na geladeira da casa, só o aparelho do dono tira.
// Antes disso nada é gasto nem ninguém ganha energia.
export const MEAL_REPLY_MS = 20000;
const REPLY_GRACE_MS = 1500, SERVE_MS = 8000; // folga para uma resposta em cima da hora; espera do prato depois do sim
const RANGE = 6; // os dois na mesma casa, a esta distância (m)
const GONE = 'Esse prato não está mais guardado.';

// host: quem joga é o dono da casa? position(): onde está quem joga. has(prato, own), take(prato, own): tira um, da mochila de quem joga ou da geladeira da casa. eat(prato): os dois comem.
export function createMealInvite({ live, host, position, has, take, eat, notice, name = () => 'Seu amor', busy = () => false, onChange = () => {} }) {
    let offer = null, timer, waiting = ''; // waiting: o convite que já teve sim e só espera o prato
    // '' sem o par nesta fazenda (ou com a versão antiga); 'far' longe ou em outro cômodo; 'near' dá para comer junto.
    const mate = () => {
        const { state } = live, me = position(), at = state.position;
        if (!me || me.place === 'v' || !state.connected || !state.online || !state.active || !state.profile?.meals || state.profile.place !== me.place) return '';
        return at?.place === me.place && at.area === me.area && Math.hypot(at.x - me.x, at.z - me.z) <= RANGE ? 'near' : 'far';
    };
    const send = (id, step, more) => { const { place, area } = position(); return live.meal({ t: 'meal', id, step, place, area, ...more }); };
    const serves = ({ own, incoming }) => (own ? !incoming : host);
    const set = (value, ms = 0) => {
        clearTimeout(timer);
        offer = value;
        if (offer) {
            timer = setTimeout(() => {
                const { incoming, sure } = offer;
                set(null);
                if (!incoming) notice(sure ? GONE : `${name()} não respondeu ao convite.`);
            }, ms);
        }
        onChange();
    };
    // Os dois já disseram sim.
    const agreed = now => {
        const { id, dish, own } = now;
        if (!serves(now)) { waiting = id; set({ id, dish, incoming: false, sure: true }, SERVE_MS); return; }
        const served = mate() && take(dish, own);
        send(id, served ? 'eat' : 'no', { dish });
        set(null);
        if (served) eat(dish); else notice(GONE);
    };
    const accept = () => {
        if (!offer?.incoming) return;
        if (!serves(offer) && !send(offer.id, 'yes')) return;
        agreed(offer);
    };
    const stop = live.listen((_state, message) => {
        if (offer && !mate()) { set(null); return; }
        if (message.t !== 'meal') return;
        const mine = !!offer && !offer.incoming, same = message.id === offer?.id;
        if (message.step === 'ask') {
            // Os dois convidaram ao mesmo tempo: já é um sim. Vale o convite de código menor, igual nos dois aparelhos.
            if (mine && !offer.sure) agreed(offer.id < message.id ? offer : { ...message, incoming: true });
            else if (!mine && mate() === 'near') set({ id: message.id, dish: message.dish, incoming: true, fresh: !!message.fresh, own: !!message.own }, MEAL_REPLY_MS);
        } else if (message.step === 'eat') {
            if (message.id !== waiting && !(same && mine && !serves(offer))) return;
            waiting = ''; set(null); eat(message.dish);
        } else if (message.step === 'yes') {
            if (same && mine) agreed(offer); else send(message.id, 'no'); // desistiu antes de o sim chegar
        } else if (same) {
            const { sure } = offer;
            waiting = ''; set(null);
            if (mine) notice(sure ? GONE : `${name()} não quis agora. O prato continua guardado.`);
        }
    });
    return {
        get offer() { return offer; },
        get mate() { return mate(); },
        get busy() { return busy(); },
        // fresh: o prato acabou de sair do fogão, e o par lê isso no convite.
        ask(dish, { fresh = false, own = false } = {}) {
            if (offer?.incoming) { accept(); return true; } // o par já convidou: é um sim
            if (offer || mate() !== 'near' || !has(dish, own)) return false;
            const id = crypto.randomUUID();
            if (!send(id, 'ask', { dish, ...(fresh ? { fresh } : {}), ...(own ? { own } : {}) })) return false;
            set({ id, dish, incoming: false, own }, MEAL_REPLY_MS + REPLY_GRACE_MS);
            return true;
        },
        accept,
        // Recusa o convite do par, ou desiste do próprio.
        refuse() { if (!offer || offer.sure) return; send(offer.id, 'no'); set(null); },
        dispose() { stop(); if (offer && !offer.sure) send(offer.id, 'no'); clearTimeout(timer); offer = null; }
    };
}
