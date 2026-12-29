import { createLivePlayer } from './live-player.js';
import { attachLiveBubble } from './live-bubble.js';
import './live.css';

// Visita sem o par no Recanto (ou sem o ao vivo): o que dá para fazer.
export const VISIT_ALONE = 'Regue, faça carinho ou deixe um presente';
const INVITE_TEXT = { hug: 'quer te abraçar', kiss: 'quer te dar um beijo', dance: 'quer dançar com você', hands: 'quer andar de mãos dadas' };

export function attachRecantoLive({ live, scene, host, camera, shadows, root, partner, getPlace, getArea, getLocal, go, toast, notify, sfx = () => {}, gestures }) {
    const button = root.querySelector('[data-live="toggle"]');
    const status = root.querySelector('[data-live="status"]');
    const face = root.querySelector('[data-live="face"]');
    const hud = root.querySelector('[data-live="hud"]');
    const card = root.querySelector('[data-live="card"]');
    const note = root.querySelector('[data-live="note"]');
    const pairPanel = root.querySelector('[data-live="gestures"]');
    const join = root.querySelector('[data-live="join"]');
    const invite = root.querySelector('[data-live="invite"]');
    const ask = root.querySelector('[data-live="ask"]'), askText = ask.querySelector('b'), askFace = ask.querySelector('.live-face');
    const wait = root.querySelector('[data-live="wait"]'), waitText = wait.querySelector('b');
    const events = new AbortController();
    const options = { signal: events.signal };
    let buddy, request, pending = false, opened = false, wasNearby = false, shownOffer = '';
    const profileName = () => live.state.profile?.name || partner?.name || 'Seu amor';
    const location = () => {
        const state = live.state;
        if (!state.connected) return 'Reconectando…';
        if (!state.online) return 'Fora do Recanto';
        if (!state.active) return 'Fora da tela';
        const place = state.profile?.place;
        if (place === getPlace()) return 'Aqui com você';
        if (place === 'v') return 'Na Akai Ville';
        if (place?.startsWith('f:')) return 'Na própria fazenda';
        return 'Entrando no Recanto';
    };
    const samePlace = () => live.state.online && live.state.profile?.place === getPlace();
    const render = () => {
        const { available, connected, online, active, profile } = live.state;
        hud.hidden = !available;
        const offer = gestures?.offer, current = gestures?.current;
        if (offer || current) opened = false;
        const together = samePlace();
        wasNearby = !!gestures?.nearby;
        const incoming = !!request;
        const presence = location();
        button.dataset.presence = online && active ? 'active' : online ? 'away' : 'offline';
        button.classList.toggle('has-invite', incoming);
        button.classList.toggle('is-near', wasNearby && !offer && !current);
        button.setAttribute('aria-label', profileName() + ' · ' + (incoming ? 'Convite recebido' : wasNearby ? 'Aqui com você. Escolher um gesto a dois' : presence));
        button.title = profileName() + ' · ' + presence;
        if (!face.lastElementChild) face.textContent = profileName().slice(0, 1).toUpperCase();
        if (status.textContent !== presence) status.textContent = presence;
        status.hidden = (together && active && !!gestures) || incoming;
        button.setAttribute('aria-expanded', String(opened));
        card.hidden = !opened || !available;
        const destination = request?.place ?? profile?.place;
        join.hidden = together || !destination || destination === getPlace();
        join.disabled = !connected || !active || pending;
        join.textContent = request ? 'Aceitar convite' : 'Entrar';
        invite.hidden = together || live.simulated;
        invite.disabled = !connected || pending || (online && !active) || live.simulated;
        const canGesture = !!gestures && together && active;
        pairPanel.hidden = !canGesture || !wasNearby || !gestures.updated;
        card.classList.toggle('is-pair', !pairPanel.hidden);
        ask.hidden = !offer?.incoming || gestures.busy;
        wait.hidden = !offer || offer.incoming;
        if (offer && shownOffer !== offer.id) {
            shownOffer = offer.id;
            askText.textContent = profileName() + ' ' + INVITE_TEXT[offer.kind];
            waitText.textContent = 'Esperando ' + profileName() + '…';
            askFace.replaceChildren(...[...face.childNodes].map(node => node.cloneNode(true)));
            if (offer.incoming) {
                sfx('open');
                if (gestures.busy) toast(askText.textContent + ' 💗');
            }
        }
        const hint = request ? 'Convite para entrar no Recanto.'
            : !canGesture || current ? ''
            : !gestures.updated ? profileName() + ' precisa atualizar o Elo para os gestos a dois.'
            : wasNearby ? '' : 'Chegue mais perto, de pé, para um gesto a dois.';
        note.hidden = !hint;
        if (note.textContent !== hint) note.textContent = hint;
        const banner = root.querySelector('.recanto-visit-banner small');
        if (banner) banner.textContent = connected && active && profile?.place === getPlace()
            ? 'Jogando com ' + profileName() : VISIT_ALONE;
        bubble.layout();
    };
    const seen = (state, message) => {
        if (!state.online) {
            request = null;
            buddy?.hide();
        }
        if (state.profile) {
            buddy ??= createLivePlayer({ scene, host, camera, shadows });
            buddy.appearance(state.profile);
        }
        if (request && message.t === 'oi' && state.profile?.place !== request.place) request = null;
        if (message.t === 'p' && state.position) buddy?.position(state.position);
        if (message.t === 'a') buddy?.action(message, getPlace(), getArea());
        if (message.t === 'vem' && message.place !== getPlace()) {
            request = { id: message.id, place: message.place };
        }
        if (message.t === 'incompatible') toast('Atualizem o Elo para jogar juntos.');
        if (message.t === 'elsewhere') toast('O Recanto ao vivo abriu em outro aparelho.');
        if (message.t !== 'p' && message.t !== 'a' && message.t !== 'animals') render();
    };

    if (!live.simulated && /^https:\/\//i.test(partner?.photoUrl || '')) {
        const img = document.createElement('img');
        img.alt = '';
        img.draggable = false;
        img.src = partner.photoUrl;
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => { img.remove(); render(); }, { ...options, once: true });
        face.replaceChildren(img);
    }
    const dismiss = () => {
        if (!opened) return;
        opened = false;
        render();
    };
    const bubble = attachLiveBubble({
        root, hud, button, card, dismiss,
        toggle() { if (opened) dismiss(); else { opened = true; render(); } }
    });
    const stop = live.listen(seen);
    if (live.state.profile) seen(live.state, { t: 'oi' });
    if (live.state.position) buddy?.position(live.state.position);
    const accept = async () => {
        const destination = request?.place ?? live.state.profile?.place;
        if (!destination || pending) return;
        pending = true;
        render();
        const result = await live.move(destination);
        if (!root.isConnected) return;
        pending = false;
        if (result?.allowed) {
            request = null;
            dismiss();
            go(destination);
        } else if (result?.crossing) toast(profileName() + ' já está vindo para cá.');
        else toast('Seu par mudou de lugar ou perdeu a conexão.');
        render();
    };
    const call = async () => {
        if (pending) return;
        if (live.state.online) {
            if (live.invite(getPlace())) toast('Convite enviado.');
            return;
        }
        pending = true;
        render();
        try { await notify(); }
        finally { pending = false; if (root.isConnected) render(); }
    };

    const gestureClick = event => {
        const button = event.target.closest('button');
        if (button?.dataset.gestureKind) gestures?.ask(button.dataset.gestureKind);
        if (button?.dataset.gesture === 'yes') gestures?.accept();
        if (button?.dataset.gesture === 'end') gestures?.release();
    };
    for (const panel of [pairPanel, ask, wait]) panel.addEventListener('click', gestureClick, options);
    join.addEventListener('click', accept, options);
    invite.addEventListener('click', call, options);
    render();
    return {
        samplePartner() { return buddy?.sample(); },
        frame(dt, couple) {
            if (wasNearby !== !!gestures?.nearby || ask.hidden === !!(gestures?.offer?.incoming && !gestures.busy)) render();
            buddy?.frame(getPlace(), getArea(), live.state.online, live.state.active, dt, getLocal(), couple);
        },
        render,
        dispose() {
            hud.hidden = ask.hidden = wait.hidden = true;
            face.replaceChildren();
            stop();
            buddy?.dispose();
            events.abort();
            bubble.dispose();
        }
    };
}
