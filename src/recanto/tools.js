// Recanto do Elo · bancada de ferramentas (bloco C4), na frente do Celeiro aberto (galpão).
// Compra o próximo nível de cada ferramenta; o efeito (área, energia, água) fica no game.js com shared/recanto-tools.js.

import * as THREE from 'three';
import { AREA_TEXT, RECANTO_TOOLS, RECANTO_TOOL_IDS, toolLevel } from '../../shared/recanto-tools.js';
import { alcance, balcao, esconder, foto, mostrar, pagar, price, pronto } from './balcao.js';
import { addSign, clearGroup, thing } from './things.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const TOOL_BENCH = { x: 15.9, z: -7 };

export function createToolBench(ctx) {
    const { scene, getSave, persist, toast, sfx, root, onCoins, onChange } = ctx;
    const save = () => getSave();
    const has = () => (save().builds || []).includes('galpao');
    const group = new THREE.Group();
    scene.add(group);
    const colliders = [];
    let built = null;

    const sync = () => {
        const want = has();
        if (want === built) return;
        built = want;
        clearGroup(group);
        colliders.length = 0;
        if (!want) return;
        const { x, z } = TOOL_BENCH;
        thing('ToolBench', { x, z, group });
        addSign(group, x, z - 0.9, ['FERRAMENTAS', 'Melhorar aqui'], '#1e3a8a');
        colliders.push({ type: 'box', minX: x - 0.85, maxX: x + 0.85, minZ: z - 1, maxZ: z + 0.4 });
    };

    const actionAt = player => {
        if (!has()) return null;
        if (Math.hypot(player.x - TOOL_BENCH.x, player.z - (TOOL_BENCH.z + 0.9)) > 1.4) return null;
        return { kind: 'house', label: 'Bancada de ferramentas', icon: 'ph-wrench', at: TOOL_BENCH, run: () => open() };
    };

    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="tools"></div>');
    const el = root.querySelector('[data-recanto="tools"]');
    let isOpen = false;
    const open = () => { isOpen = true; render(); sfx('open'); };
    const close = () => { isOpen = false; render(); };
    const CELLS = { one: [12], line: [12, 7, 2], square: [6, 7, 8, 11, 12, 13, 16, 17, 18] }; // os 25 quadrados do desenho, de cima para baixo
    const describe = L => [AREA_TEXT[L.area], L.cost && `${String(L.cost).replace('.', ',')} ⚡ cada`, L.water && `${L.water} 💧`].filter(Boolean).join(', ');
    const render = () => {
        if (!isOpen) { esconder(el); return; }
        const s = save();
        const rows = RECANTO_TOOL_IDS.map(id => {
            const tool = RECANTO_TOOLS[id], lv = toolLevel(s, id), now = tool.levels[lv], next = tool.levels[lv + 1];
            return `<article class="ferramenta"><span class="e">${foto('ferramenta', id)}</span><div class="ficha"><b>${esc(tool.name)} ${esc(now.name)}</b>
                <span class="niveis" role="img" aria-label="Nível ${lv + 1} de ${tool.levels.length}">${tool.levels.map((_, i) => `<i class="${i <= lv ? 'is-on' : ''}"></i>`).join('')}</span>
                <span class="alcances">${alcance(CELLS[now.area])}${next ? `<i class="ph-bold ph-arrow-right"></i>${alcance(CELLS[next.area])}` : ''}</span>
                <p>${next ? `A próxima é <b>${esc(next.name)}</b>: ${esc(describe(next))}` : 'Esta já é a melhor que existe'}</p>
                ${next ? pagar(next.price, `recantoToolBuy('${id}')`, { off: s.coins < next.price }) : pronto('No máximo')}</div></article>`;
        }).join('');
        mostrar(el, balcao({ place: 'bancada', title: 'Bancada de ferramentas', sub: 'Ferramenta melhor pega mais quadrados de uma vez', coins: s.coins, close: 'recantoToolsClose()', body: `<div class="ferramentas">${rows}</div>` }));
    };
    const buy = id => {
        const s = save(), tool = RECANTO_TOOLS[id];
        if (!tool || !has()) return;
        const lv = toolLevel(s, id), next = tool.levels[lv + 1];
        if (!next) return;
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'tool', target: id, level: lv }); return; }
        if (s.coins < next.price) { sfx('error'); toast(`Faltam 🪙 ${price(next.price - s.coins)}`); return; }
        s.coins -= next.price;
        s.tools = { ...(s.tools || {}), [id]: lv + 1 };
        onCoins(); sfx('claim'); persist(); render(); onChange?.(id);
        toast(`${tool.emoji} ${tool.name} ${next.name}: ${AREA_TEXT[next.area]}!`);
    };

    sync();
    return { colliders, sync, actionAt, buy, close, get open() { return isOpen; } };
}
