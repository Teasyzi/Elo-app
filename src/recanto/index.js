// Recanto do Elo: entrada leve do jogo. O motor 3D (three.js) e o jogo ficam em ./game.js,
// carregado só quando a pessoa abre o Recanto. Por enquanto aparece apenas no Sandbox de ADM.

import { isAdminSandboxActive } from '../admin/admin.js';
import { enterRecantoImmersive, exitRecantoImmersive } from './immersive.js';

let opening = false;

export const recantoEntryHTML = () => {
    if (!isAdminSandboxActive()) return '';
    return `
                        <button data-click="openRecanto()" class="elo-home-panel recanto-entry">
                            <span class="recanto-entry-icon">🌱</span>
                            <div><p class="elo-home-eyebrow">Recanto do Elo · em construção</p><b>Sua fazenda em 3D</b><small>Plante, colha e venda. Só no Sandbox de ADM.</small></div>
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
            partner: partnerUid ? { uid: partnerUid, name: partnerName } : null,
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
