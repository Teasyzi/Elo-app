// Ir juntos a Akai Ville: um convida (ask), o outro responde (yes ou no). Vale o mundo da fazenda onde o convite foi feito.
// Só a resposta tira alguém do lugar: enquanto ela não vem, ninguém sai. Cada um viaja no próprio aparelho (go).
export const TRIP_REPLY_MS = 20000;
const REPLY_GRACE_MS = 1500; // quem convidou espera um pouco mais, para uma resposta em cima da hora
const worldOf = place => place.slice(2); // 'f:<dono>'

// place(): onde está quem joga. go(dono): os dois vão. busy(): há uma janela aberta?
export function createVillageTrip({ live, place, go, notice, name = () => 'Seu amor', busy = () => false, onChange = () => {} }) {
    let offer = null, timer, dropped = '';
    const online = () => live.state.connected && live.state.online && live.state.active;
    const inFarm = where => typeof where === 'string' && where.startsWith('f:');
    const possible = () => !!(online() && live.state.profile?.trips && inFarm(live.state.profile.place) && inFarm(place()));
    const send = (id, step) => live.trip({ t: 'trip', id, step, place: place() });
    const set = value => {
        clearTimeout(timer);
        offer = value;
        if (offer) {
            timer = setTimeout(() => {
                const mine = !offer.incoming;
                set(null);
                if (mine) notice(`${name()} não respondeu ao convite.`);
            }, TRIP_REPLY_MS + (offer.incoming ? 0 : REPLY_GRACE_MS));
        }
        onChange();
    };
    const leave = world => { set(null); go(world); };
    const accept = () => {
        if (!offer?.incoming) return;
        const { id, world } = offer;
        if (send(id, 'yes')) leave(world);
    };
    const stop = live.listen((_state, message) => {
        if (!online()) { if (offer) set(null); return; }
        if (message.t !== 'trip') return;
        const mine = !!offer && !offer.incoming;
        if (message.step === 'ask') {
            // Os dois convidaram ao mesmo tempo: já é um sim. O convite de código menor decide o mundo, igual nos dois aparelhos.
            if (mine) leave(offer.id < message.id ? offer.world : worldOf(message.place));
            else if (inFarm(place()) && inFarm(message.place)) set({ id: message.id, incoming: true, world: worldOf(message.place) });
        } else if (message.id === offer?.id) {
            if (message.step === 'yes' && mine) { leave(offer.world); return; }
            set(null);
            if (mine) notice(`${name()} não quis ir agora.`);
        } else if (message.step === 'yes' && message.id === dropped) notice(`${name()} já foi para Akai Ville.`);
    });
    return {
        get offer() { return offer; },
        get possible() { return possible(); },
        get busy() { return busy(); },
        ask() {
            if (offer) { accept(); return; } // o par já convidou: é um sim
            if (!possible()) return;
            const id = crypto.randomUUID();
            if (send(id, 'ask')) set({ id, incoming: false, world: worldOf(place()) });
        },
        accept,
        // Recusa o convite do par, ou desiste do próprio.
        refuse() {
            if (!offer) return;
            dropped = offer.id;
            send(offer.id, 'no');
            set(null);
        },
        dispose() { stop(); if (offer) send(offer.id, 'no'); clearTimeout(timer); offer = null; }
    };
}
