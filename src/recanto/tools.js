// Recanto do Elo · bancada de ferramentas (bloco C4), na frente do Celeiro aberto (galpão).
// Compra o próximo nível de cada ferramenta; o efeito (área, energia, água) fica no game.js com shared/recanto-tools.js.

import * as THREE from 'three';
import { AREA_TEXT, RECANTO_TOOLS, RECANTO_TOOL_IDS, toolLevel } from '../../shared/recanto-tools.js';
import { addSign } from './estate.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const price = n => Number(n).toLocaleString('pt-BR');
export const TOOL_BENCH = { x: 15.9, z: -7 };

export function createToolBench(ctx) {
    const { scene, lambert, getSave, persist, toast, sfx, root, onCoins, onChange } = ctx;
    const save = () => getSave();
    const has = () => (save().builds || []).includes('galpao');
    const group = new THREE.Group();
    scene.add(group);
    const colliders = [];
    let built = null;

    const box = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color)); m.position.set(x, y, z); m.castShadow = true; group.add(m); return m; };
    const sync = () => {
        const want = has();
        if (want === built) return;
        built = want;
        group.traverse(o => { if (o.isMesh) { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); } });
        group.clear();
        colliders.length = 0;
        if (!want) return;
        const { x, z } = TOOL_BENCH;
        // Bancada com tampo, pés e ferramentas em cima.
        box(1.6, 0.1, 0.7, '#a0703f', x, 0.78, z);
        [[-0.7, -0.28], [0.7, -0.28], [-0.7, 0.28], [0.7, 0.28]].forEach(([dx, dz]) => box(0.1, 0.78, 0.1, '#7c4f2c', x + dx, 0.39, z + dz));
        box(0.08, 0.04, 0.9, '#c89a6a', x - 0.35, 0.86, z).rotation.y = 0.4;
        box(0.26, 0.05, 0.18, '#94a3b8', x - 0.18, 0.86, z - 0.32).rotation.y = 0.4;
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 10), lambert('#38bdf8'));
        can.position.set(x + 0.4, 0.96, z); group.add(can);
        addSign(group, lambert, x, z - 0.9, ['FERRAMENTAS', 'Melhorar aqui'], '#1e3a8a');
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
    const describe = (tool, lv) => {
        const L = tool.levels[lv];
        const bits = [AREA_TEXT[L.area]];
        if (L.cost) bits.push(`${L.cost} ⚡ por quadrado`);
        if (L.water) bits.push(`${L.water} 💧`);
        return bits.join(' · ');
    };
    const render = () => {
        if (!isOpen) { el.classList.add('is-hidden'); return; }
        const s = save();
        const rows = RECANTO_TOOL_IDS.map(id => {
            const tool = RECANTO_TOOLS[id], lv = toolLevel(s, id), next = tool.levels[lv + 1];
            const now = `<small>Agora: <b>${esc(tool.name)} ${esc(tool.levels[lv].name)}</b> · ${esc(describe(tool, lv))}</small>`;
            const up = next
                ? `<small>Próximo: <b>${esc(next.name)}</b> · ${esc(describe(tool, lv + 1))}</small>`
                : '<small>Já está no máximo ✨</small>';
            const btn = next
                ? `<button class="recanto-pill is-active" ${s.coins >= next.price ? '' : 'disabled'} data-click="recantoToolBuy('${id}')">🪙 ${price(next.price)}</button>`
                : '<span class="recanto-skin-owned">Máximo</span>';
            return `<div class="recanto-skin"><span class="recanto-skin-emoji">${tool.emoji}</span><div><b>${esc(tool.name)}</b>${now}${up}</div>${btn}</div>`;
        }).join('');
        el.innerHTML = `
            <div class="recanto-modal-card recanto-estate">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">Você tem 🪙 ${price(s.coins)}</p><b>🛠️ Bancada de ferramentas</b></div>
                <button class="recanto-btn is-small" data-click="recantoToolsClose()"><i class="ph-bold ph-x"></i></button></div>
                ${rows}
                <p class="recanto-settings-note">A ferramenta melhor trabalha numa área maior em volta do quadrado escolhido (ou 3 em linha, para onde você olha).</p>
            </div>`;
        el.classList.remove('is-hidden');
    };
    const buy = id => {
        const s = save(), tool = RECANTO_TOOLS[id];
        if (!tool || !has()) return;
        const lv = toolLevel(s, id), next = tool.levels[lv + 1];
        if (!next) return;
        if (s.coins < next.price) { sfx('error'); toast(`Faltam 🪙 ${price(next.price - s.coins)}`); return; }
        s.coins -= next.price;
        s.tools = { ...(s.tools || {}), [id]: lv + 1 };
        onCoins(); sfx('claim'); persist(); render(); onChange?.(id);
        toast(`${tool.emoji} ${tool.name} ${next.name}: ${AREA_TEXT[next.area]}!`);
    };

    sync();
    return { colliders, sync, actionAt, buy, close, get open() { return isOpen; } };
}
