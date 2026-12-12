// Recanto do Elo: telas antes do jogo abrir. Espera a fazenda da conta, avisa se não deu para ler
// e deixa escolher quando a conta e o aparelho têm fazendas diferentes. Fica por cima da transição do portal.
// Sem isso, um aparelho novo com internet ruim começava uma fazenda do zero e gravava por cima da que estava na conta.

import { loadFarm, settleFarm } from './farm-state.js';

let answer = null; // responde à tela aberta
window.recantoGate = choice => { const reply = answer; answer = null; reply?.(choice); };

const when = farm => {
    const at = Number(farm?.updatedAt) || 0;
    return at ? new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'sem data';
};
const farmCard = (choice, icon, title, farm) => `
    <button class="recanto-gate-farm" data-click="recantoGate('${choice}')">
        <span>${icon}</span>
        <div><b>${title}</b><small>🪙 ${Math.floor(Number(farm?.coins) || 0).toLocaleString('pt-BR')} · 🌾 ${Math.floor(Number(farm?.stats?.harvested) || 0).toLocaleString('pt-BR')} colheitas</small><small>Última mudança: ${when(farm)}</small></div>
    </button>`;

const unreadHTML = denied => `
    <p class="recanto-eyebrow">Recanto do Elo</p>
    <h3>Não deu para abrir sua fazenda</h3>
    <p class="recanto-gate-text">${denied ? 'Sua conta recusou a leitura. Saia do Elo, entre de novo com o Google e tente outra vez.' : 'Preciso ler a fazenda da sua conta antes de começar, e ela não respondeu. Confira a internet e tente de novo.'} Nada foi perdido.</p>
    <button class="recanto-exchange-go" data-click="recantoGate('retry')">Tentar de novo</button>
    <button class="recanto-pill" data-click="recantoGate('exit')">Sair</button>`;

const askHTML = ({ local, remote }) => `
    <p class="recanto-eyebrow">Duas fazendas</p>
    <h3>Com qual você quer continuar?</h3>
    <p class="recanto-gate-text">A fazenda da sua conta mudou sem este aparelho ver (por exemplo, você jogou em outro), e a daqui também mudou. A que você não escolher será apagada.</p>
    <div class="recanto-gate-farms">
        ${farmCard('remote', '☁️', 'A da sua conta', remote)}
        ${farmCard('local', '📱', 'A deste aparelho', local)}
    </div>
    <button class="recanto-pill" data-click="recantoGate('exit')">Decidir depois</button>`;

// Devolve o resultado de loadFarm pronto para jogar, ou null se a pessoa preferiu sair.
export async function openFarm(uid) {
    const el = document.createElement('div');
    el.className = 'recanto-gate';
    const show = html => { el.innerHTML = `<div class="recanto-modal-card">${html}</div>`; if (!el.isConnected) document.body.appendChild(el); };
    const ask = html => new Promise(resolve => { answer = resolve; show(html); });
    const loading = () => { el.innerHTML = '<div class="recanto-loading"><i class="ph-bold ph-spinner"></i> Abrindo sua fazenda…</div>'; document.body.appendChild(el); };
    try {
        for (;;) {
            const slow = setTimeout(loading, 400); // a conta costuma responder antes disso
            const loaded = await loadFarm(uid);
            clearTimeout(slow);
            if (loaded.pick === 'unread') {
                if (await ask(unreadHTML(loaded.cloud === 'denied')) !== 'retry') return null;
                el.remove();
            } else if (loaded.pick === 'ask') {
                const choice = await ask(askHTML(loaded));
                return choice === 'remote' || choice === 'local' ? settleFarm(uid, loaded, choice) : null;
            } else return loaded;
        }
    } finally { el.remove(); }
}
