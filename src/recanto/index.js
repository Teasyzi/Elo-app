// Recanto do Elo: entrada leve do jogo. O motor 3D (three.js) e o jogo ficam em ./game.js,
// carregado só quando a pessoa abre o Recanto. Liberado para todos como BETA (V37); as ferramentas
// de teste continuam só no Sandbox de ADM (ver recantoTestTools em game.js).

import { enterRecantoImmersive, exitRecantoImmersive } from './immersive.js';

let opening = false;

export const recantoEntryHTML = () => {
    return `
                        <button data-click="openRecanto()" class="elo-home-panel recanto-entry">
                            <span class="recanto-entry-icon">🌱</span>
                            <div><p class="elo-home-eyebrow">Recanto do Elo · <span class="recanto-beta-tag">BETA</span></p><b>Sua fazenda em 3D</b><small>Está em teste: pode ter falhas, mas seu progresso fica salvo.</small></div>
                            <i class="ph-bold ph-arrow-up-right"></i>
                        </button>`;
};

window.openRecanto = async () => {
    if (opening) return;
    opening = true;
    // Ainda dentro do clique: tela cheia e paisagem precisam do gesto do usuário.
    enterRecantoImmersive();
    try {
        const { startRecanto } = await import('./game.js');
        const uid = window.currentUser?.uid || '';
        const users = window.coupleData?.users || {};
        // Parceiro do Elo: o portal leva até a fazenda dele (bloco D1, só leitura).
        const partnerUid = Object.keys(users).find(id => id !== uid) || '';
        const partnerName = String(users[partnerUid]?.name || '').trim().split(/\s+/)[0] || 'seu amor';
        await startRecanto({
            uid,
            avatarCharacter: users[uid]?.character || null,
            partner: partnerUid ? { uid: partnerUid, name: partnerName, photoUrl: users[partnerUid]?.photoUrl } : null,
            onClose: exitRecantoImmersive
        });
    } catch (error) {
        exitRecantoImmersive();
        console.error('Recanto do Elo: não foi possível abrir', error);
        window.showToast?.('Não foi possível abrir o Recanto neste aparelho.', 'error');
    } finally {
        opening = false;
    }
};
