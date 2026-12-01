// Recanto do Elo: entrada leve do jogo. O motor 3D (three.js) e o jogo ficam em ./game.js,
// carregado só quando a pessoa abre o Recanto. Fase 0: aparece apenas no Sandbox de ADM.

import { isAdminSandboxActive } from '../admin/admin.js';
import { enterRecantoImmersive, exitRecantoImmersive } from './immersive.js';

let opening = false;

export const recantoEntryHTML = () => {
    if (!isAdminSandboxActive()) return '';
    return `
                        <button data-click="openRecanto()" class="elo-home-panel recanto-entry">
                            <span class="recanto-entry-icon">🌱</span>
                            <div><p class="elo-home-eyebrow">Recanto do Elo · protótipo</p><b>Sua fazenda em 3D</b><small>Arar, plantar, regar e colher. Só no Sandbox de ADM.</small></div>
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
        startRecanto({
            uid,
            avatarCharacter: window.coupleData?.users?.[uid]?.character || null,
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
