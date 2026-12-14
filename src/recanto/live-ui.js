import { createLivePlayer } from './live-player.js';
import './live.css';

export function attachRecantoLive({ live, scene, host, camera, shadows, root, partner, getPlace, getArea, getLocal, go, toast, notify, gestures }) {
    const button = root.querySelector('[data-live="toggle"]');
    const label = root.querySelector('[data-live="name"]');
    const status = root.querySelector('[data-live="status"]');
    const face = root.querySelector('[data-live="face"]');
    const hud = root.querySelector('[data-live="hud"]');
    const card = root.querySelector('[data-live="card"]');
    const note = root.querySelector('[data-live="note"]');
    const pairPanel = root.querySelector('[data-live="gestures"]');
    const join = root.querySelector('[data-live="join"]');
    const invite = root.querySelector('[data-live="invite"]');
    let buddy, request, pending = false, opened = false, showedPair = false;
    const profileName = () => live.state.profile?.name || partner?.name || 'Seu amor';
    const localName = live.simulated ? 'Parceira de teste' : profileName();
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
    const render = () => {
        const { available, connected, online, active, profile } = live.state;
        hud.hidden = !available;
        label.textContent = profileName();
        if (!face.firstElementChild) face.textContent = localName.slice(0, 1).toUpperCase();
        status.textContent = location();
        if (gestures?.offer?.incoming) opened = true;
        button.setAttribute('aria-expanded', String(opened));
        card.hidden = !opened || !available;
        note.textContent = request ? profileName() + ' chamou você para jogar 🌱' : location();
        showedPair = !!(gestures?.nearby || gestures?.offer || gestures?.current);
        pairPanel.hidden = !showedPair;
        pairPanel.querySelector('[data-gesture="yes"]').hidden = !gestures?.offer?.incoming;
        pairPanel.querySelector('[data-gesture="end"]').hidden = !(gestures?.offer || gestures?.current);
        pairPanel.querySelectorAll('[data-gesture-kind]').forEach(action => { action.hidden = !!(gestures?.offer || gestures?.current); });
        if (gestures?.offer?.incoming) note.textContent = profileName() + ' convidou você para ' + ({ hands: 'andar de mãos dadas', dance: 'dançar', hug: 'um abraço' })[gestures.offer.kind] + '.';
        const destination = request?.place ?? profile?.place;
        join.hidden = !destination || destination === getPlace();
        join.disabled = !connected || !active || pending;
        join.textContent = request ? 'Aceitar convite' : 'Ir até lá';
        invite.textContent = online ? 'Chamar para cá' : 'Enviar convite por notificação';
        invite.disabled = !connected || pending || (online && !active) || live.simulated;
        const banner = root.querySelector('.recanto-visit-banner small');
        if (banner) banner.textContent = connected && active && profile?.place === getPlace()
            ? 'Jogando com ' + profileName() : 'Só para olhar · volte pelo portal';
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
        if (message.t === 'p' && state.position) buddy?.position(state.position);
        if (message.t === 'a') buddy?.action(message, getPlace(), getArea());
        if (message.t === 'vem' && message.place !== getPlace()) {
            request = { id: message.id, place: message.place };
            opened = true;
        }
        if (message.t === 'incompatible') toast('Atualizem o Elo para jogar juntos.');
        if (message.t === 'elsewhere') toast('O Recanto ao vivo abriu em outro aparelho.');
        if ((message.t !== 'p' && message.t !== 'a' && message.t !== 'animals') || !!(gestures?.nearby || gestures?.offer || gestures?.current) !== showedPair) render();
    };
    const stop = live.listen(seen);
    if (live.state.profile) seen(live.state, { t: 'oi' });
    if (live.state.position) buddy?.position(live.state.position);

    if (!live.simulated && /^https:\/\//i.test(partner?.photoUrl || '')) {
        const img = document.createElement('img');
        img.className = face.className;
        img.alt = '';
        img.src = partner.photoUrl;
        img.referrerPolicy = 'no-referrer';
        face.replaceChildren(img);
    }
    const toggle = () => {
        opened = !opened;
        if (!opened) request = null;
        render();
    };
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
            opened = false;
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
    pairPanel.addEventListener('click', gestureClick);
    button.addEventListener('click', toggle);
    join.addEventListener('click', accept);
    invite.addEventListener('click', call);
    render();
    return {
        frame(dt) { buddy?.frame(getPlace(), getArea(), live.state.online && live.state.active, dt, getLocal(), gestures?.current); },
        render,
        dispose() {
            hud.hidden = true;
            face.replaceChildren();
            stop();
            buddy?.dispose();
            pairPanel.removeEventListener('click', gestureClick);
            button.removeEventListener('click', toggle);
            join.removeEventListener('click', accept);
            invite.removeEventListener('click', call);
        }
    };
}
