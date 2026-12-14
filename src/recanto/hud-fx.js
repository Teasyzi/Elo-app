// Recanto do Elo: retorno visual das ações no HUD.
// - float(): números/rótulos que sobem do ponto do mundo onde a ação aconteceu (+25 🪙, −3 ⚡…).
// - fly(): um emoji sai do mundo e voa até um elemento do HUD (colheita → barra de itens, moedas → contador).
// - bump(): o elemento do HUD dá um "pulinho" quando recebe algo.
// Tudo em HTML por cima do canvas (texto nítido em qualquer resolução e nenhum custo na GPU).

import { Vector3 } from 'three';

const FLOAT_LIFE = 1.15;
const FLOAT_MAX = 14;

export function createHudFx({ root, camera, host }) {
    const layer = document.createElement('div');
    layer.className = 'recanto-fx-layer';
    root.appendChild(layer);
    const v = new Vector3();
    const floats = [];

    const toScreen = (x, y, z) => {
        v.set(x, y, z).project(camera);
        const w = host.clientWidth || 1, h = host.clientHeight || 1;
        return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, behind: v.z > 1 };
    };

    const bump = el => {
        if (!el) return;
        el.classList.remove('is-bump');
        void el.offsetWidth; // reinicia a animação
        el.classList.add('is-bump');
    };

    return {
        bump, toScreen,
        // kind: coin | energy | cost | water | crop | info (cores no CSS).
        float(pos, text, kind = 'info', { y = 1.4, delay = 0 } = {}) {
            const el = document.createElement('span');
            el.className = `recanto-float is-${kind}`;
            el.textContent = text;
            el.style.opacity = '0';
            layer.appendChild(el);
            floats.push({ el, x: pos.x + (Math.random() - 0.5) * 0.2, y, z: pos.z, t: -delay });
            while (floats.length > FLOAT_MAX) floats.shift().el.remove();
        },
        // Emoji voando do mundo até `getTarget()` (um elemento do HUD); `onArrive` quando chega.
        fly(pos, emoji, getTarget, { y = 0.8, delay = 0, onArrive } = {}) {
            setTimeout(() => {
                const target = getTarget?.();
                if (!target || !root.isConnected) { onArrive?.(); return; }
                const from = toScreen(pos.x, y, pos.z);
                const rect = target.getBoundingClientRect();
                const base = root.getBoundingClientRect();
                const to = { x: rect.left + rect.width / 2 - base.left, y: rect.top + rect.height / 2 - base.top };
                const el = document.createElement('span');
                el.className = 'recanto-fly';
                el.textContent = emoji;
                el.style.transform = `translate(${from.x}px, ${from.y}px) scale(1.3)`;
                layer.appendChild(el);
                // Arco: sobe um pouco antes de ir ao destino (duas etapas com transição).
                const midX = from.x + (to.x - from.x) * 0.35, midY = Math.min(from.y, to.y) - 50;
                requestAnimationFrame(() => {
                    el.style.transform = `translate(${midX}px, ${midY}px) scale(1.5)`;
                    setTimeout(() => {
                        el.classList.add('is-going');
                        el.style.transform = `translate(${to.x}px, ${to.y}px) scale(.7)`;
                    }, 180);
                });
                setTimeout(() => { el.remove(); bump(target); onArrive?.(); }, 180 + 430);
            }, delay * 1000);
        },
        update(dt) {
            for (let i = floats.length - 1; i >= 0; i--) {
                const f = floats[i];
                f.t += dt;
                if (f.t < 0) continue;
                if (f.t > FLOAT_LIFE) { f.el.remove(); floats.splice(i, 1); continue; }
                const k = f.t / FLOAT_LIFE;
                const p = toScreen(f.x, f.y + k * 0.9, f.z);
                const pop = k < 0.12 ? 0.6 + k / 0.12 * 0.55 : k < 0.22 ? 1.15 - (k - 0.12) / 0.1 * 0.15 : 1;
                f.el.style.opacity = String(p.behind ? 0 : k > 0.7 ? (1 - k) / 0.3 : 1);
                f.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${pop})`;
            }
        },
        dispose() { layer.remove(); floats.length = 0; }
    };
}
