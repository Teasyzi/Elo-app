// Recanto do Elo · oficina de máquinas (bloco C6).
// - Placa "OFICINA" (perto da caixa de venda) abre a janela de comprar máquinas.
// - Cada máquina comprada aparece no seu lugar. Perto dela: Colocar (produto cru) → espera → Retirar.
// - O Moinho (construção) mói colheita em ração do mesmo jeito.
// Máquinas feitas de formas simples, aqui mesmo.

import * as THREE from 'three';
import { RECANTO_CROPS } from '../../shared/recanto.js';
import { RECANTO_FEED, productInfo } from '../../shared/recanto-animals.js';
import { RECANTO_MACHINES, RECANTO_WORKSHOP, RECANTO_WORKSHOP_IDS, machinePlan, machineProgress } from '../../shared/recanto-machines.js';
import { bubbleTexture } from './animals.js';
import { addSign } from './estate.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const price = n => Number(n).toLocaleString('pt-BR');
const left = ms => { const m = Math.ceil(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
const itemEmoji = key => (key.startsWith('item:') ? RECANTO_FEED.emoji : key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)]?.emoji : productInfo(key)?.emoji) || '❔';
const itemName = key => (key.startsWith('item:') ? RECANTO_FEED.name : key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)]?.name : productInfo(key)?.name) || key;

export const WORKSHOP_RESERVED = [
    ...Object.values(RECANTO_WORKSHOP.slots).map(s => ({ x: s.x, z: s.z, r: 1 })),
    { x: RECANTO_WORKSHOP.sign.x, z: RECANTO_WORKSHOP.sign.z, r: 1 }
];

export function createMachines(ctx) {
    const { scene, lambert, getSave, persist, toast, sfx, root, onCoins, speed, fx, burst, invAdd, invCount, slotFor } = ctx;
    const save = () => getSave();
    const machines = () => save().machines || (save().machines = {});
    const hasMoinho = () => (save().builds || []).includes('moinho');
    const group = new THREE.Group();
    scene.add(group);
    const colliders = [];
    const ents = {}; // id → { group, bubble, emoji, parts }
    let sig = '';

    const box = (g, w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const cyl = (g, rt, rb, h, color, x, y, z, seg = 14) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lambert(color)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const build = {
        batedeira: g => {
            box(g, 0.8, 0.55, 0.6, '#f1f5f9', 0, 0.28, 0);
            cyl(g, 0.26, 0.18, 0.26, '#cbd5e1', 0, 0.68, 0.05);
            box(g, 0.12, 0.7, 0.12, '#f472b6', 0, 0.9, -0.24);
            box(g, 0.12, 0.12, 0.42, '#f472b6', 0, 1.2, -0.06);
            const whisk = cyl(g, 0.03, 0.03, 0.34, '#94a3b8', 0, 0.98, 0.1, 6);
            return { spin: whisk };
        },
        queijeira: g => {
            cyl(g, 0.38, 0.42, 0.8, '#a16207', 0, 0.4, 0);
            [0.18, 0.62].forEach(y => cyl(g, 0.43, 0.43, 0.06, '#475569', 0, y, 0));
            cyl(g, 0.4, 0.4, 0.06, '#d6a85c', 0, 0.83, 0);
            const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12, 1, false, 0, Math.PI * 1.5), lambert('#facc15'));
            wedge.position.set(0, 0.95, 0); wedge.castShadow = true; g.add(wedge);
            return { spin: wedge };
        },
        tear: g => {
            [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]].forEach(([x, z]) => box(g, 0.08, 1.1, 0.08, '#7c4f2c', x, 0.55, z));
            box(g, 1, 0.08, 0.08, '#7c4f2c', 0, 1.08, -0.25);
            box(g, 1, 0.08, 0.08, '#7c4f2c', 0, 0.5, 0.25);
            const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55), new THREE.MeshLambertMaterial({ color: '#f472b6', side: THREE.DoubleSide }));
            cloth.position.set(0, 0.8, -0.02); cloth.rotation.x = -0.25; g.add(cloth);
            const beam = box(g, 0.9, 0.06, 0.06, '#c89a6a', 0, 0.78, 0.1);
            return { slide: beam };
        }
    };

    const makeBubble = y => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('⏳'), transparent: true, depthWrite: false }));
        s.scale.setScalar(0.55); s.position.y = y; s.visible = false;
        return s;
    };
    const sync = () => {
        const next = RECANTO_WORKSHOP_IDS.filter(id => machines()[id]).join(',') + `#${hasMoinho()}`;
        if (next === sig) return;
        sig = next;
        group.traverse(o => { if (o.isMesh) { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); } });
        group.clear();
        colliders.length = 0;
        Object.keys(ents).forEach(k => delete ents[k]);
        // Oficina: piso de tábuas nos 3 lugares e a placa.
        Object.entries(RECANTO_WORKSHOP.slots).forEach(([id, at]) => {
            const pad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 1.1), lambert('#c9a77a'));
            pad.position.set(at.x, 0.03, at.z); pad.receiveShadow = true; group.add(pad);
            if (!machines()[id]) return;
            const g = new THREE.Group();
            g.position.set(at.x, 0.06, at.z);
            const parts = build[id](g);
            const bubble = makeBubble(1.7);
            g.add(bubble);
            group.add(g);
            ents[id] = { group: g, bubble, emoji: '', parts };
            colliders.push({ type: 'box', minX: at.x - 0.5, maxX: at.x + 0.5, minZ: at.z - 0.4, maxZ: at.z + 0.4 });
        });
        const sg = RECANTO_WORKSHOP.sign;
        addSign(group, lambert, sg.x, sg.z, ['OFICINA', 'Máquinas'], '#7c2d12');
        if (hasMoinho()) {
            const at = RECANTO_WORKSHOP.moinho;
            const g = new THREE.Group();
            g.position.set(at.x, 0, at.z - 1);
            const bubble = makeBubble(2.6);
            g.add(bubble);
            group.add(g);
            ents.moinho = { group: g, bubble, emoji: '', parts: {} };
        }
    };

    const update = (dt, time) => {
        const now = Date.now(), sp = speed();
        Object.entries(ents).forEach(([id, e]) => {
            const def = RECANTO_MACHINES[id], m = machines()[id];
            const p = machineProgress(m, def, now, sp);
            const emoji = p >= 1 ? itemEmoji(def.out) : p >= 0 ? '⏳' : '';
            if (emoji !== e.emoji) { e.emoji = emoji; if (emoji) { e.bubble.material.map = bubbleTexture(emoji); e.bubble.material.needsUpdate = true; } }
            e.bubble.visible = !!emoji;
            const base = id === 'moinho' ? 2.6 : 1.7;
            e.bubble.position.y = base + (p >= 1 ? Math.abs(Math.sin(time * 4)) * 0.12 : 0);
            const working = p >= 0 && p < 1;
            if (e.parts.spin) e.parts.spin.rotation.y += working ? dt * 6 : 0;
            if (e.parts.slide) e.parts.slide.position.z = 0.1 + (working ? Math.sin(time * 5) * 0.08 : 0);
        });
    };

    // Entrada do moinho: a colheita escolhida na barra, ou a mais barata que a pessoa tem.
    const moinhoInput = () => {
        const s = save();
        if (s.sel?.startsWith('crop:') && invCount(s, s.sel) > 0) return s.sel;
        return Object.keys(s.inv).filter(k => k.startsWith('crop:') && RECANTO_CROPS[k.slice(5)] && s.inv[k] > 0)
            .sort((a, b) => RECANTO_CROPS[a.slice(5)].sellPrice - RECANTO_CROPS[b.slice(5)].sellPrice)[0] || '';
    };
    const machineAction = (id, at) => {
        const s = save(), def = RECANTO_MACHINES[id];
        const m = machines()[id] || (machines()[id] = { n: 0, g: 0, s: 0 });
        const now = Date.now(), p = machineProgress(m, def, now, speed());
        if (p >= 1) {
            const total = m.n * def.outN;
            return { kind: 'harvest', label: `Retirar ${itemEmoji(def.out)} ×${total}`, icon: 'ph-hand-grabbing', anim: { name: 'PickUp', speed: 1 }, run: () => {
                const gold = m.g * def.outN, plain = total - gold;
                if (plain) invAdd(s, def.out, plain);
                if (gold) invAdd(s, `${def.out}_gold`, gold);
                m.n = 0; m.g = 0; m.s = 0; delete m.k;
                burst(at, 'harvest', 0.8); sfx(gold ? 'claim' : 'harvest');
                fx.float(at, gold ? `✨ +${total} ${itemEmoji(def.out)}` : `+${total} ${itemEmoji(def.out)}`, 'crop', { y: 1.6 });
                fx.fly(at, itemEmoji(def.out), () => slotFor(gold && !plain ? `${def.out}_gold` : def.out), { y: 1.2 });
            } };
        }
        if (p >= 0) return { kind: 'wait', label: `${def.emoji} ${def.name} · ${left((1 - p) * def.ms / speed())}`, icon: 'ph-hourglass-medium', disabled: true };
        const input = def.input === 'crop:*' ? moinhoInput() : def.input;
        if (!input) return { kind: 'blocked', label: `${def.emoji} ${def.name} · precisa de colheita`, icon: 'ph-basket', disabled: true };
        const plan = machinePlan(def, invCount(s, input), def.input === 'crop:*' ? 0 : invCount(s, `${input}_gold`));
        if (!plan.total) return { kind: 'blocked', label: `${def.emoji} ${def.name} · precisa de ${def.per} ${itemEmoji(input)}`, icon: 'ph-basket', disabled: true };
        return { kind: 'plant', label: `Colocar ${itemEmoji(input)} ×${plan.total * def.per}`, icon: 'ph-arrow-fat-down', anim: { name: 'PickUp', speed: 1 }, run: () => {
            if (plan.normal) invAdd(s, input, -plan.normal * def.per);
            if (plan.gold) invAdd(s, `${input}_gold`, -plan.gold * def.per);
            m.n = plan.total; m.g = plan.gold; m.s = Date.now();
            if (def.input === 'crop:*') m.k = input;
            burst(at, 'plant', 0.8); sfx('plant');
            fx.float(at, `${def.emoji} ${left(def.ms / speed())} → ${plan.total * def.outN} ${itemEmoji(def.out)}`, 'crop', { y: 1.6 });
        } };
    };
    const actionAt = player => {
        const near = (at, d) => Math.hypot(player.x - at.x, player.z - at.z) < d;
        const sg = RECANTO_WORKSHOP.sign;
        if (near({ x: sg.x, z: sg.z + 0.7 }, 1.2)) return { kind: 'house', label: 'Oficina', icon: 'ph-gear', at: sg, run: () => open() };
        for (const id of RECANTO_WORKSHOP_IDS) {
            const at = RECANTO_WORKSHOP.slots[id];
            if (machines()[id] && near(at, 1.3)) return { ...machineAction(id, at), at };
        }
        if (hasMoinho() && near(RECANTO_WORKSHOP.moinho, 1.6)) return { ...machineAction('moinho', RECANTO_WORKSHOP.moinho), at: RECANTO_WORKSHOP.moinho };
        return null;
    };

    // ---------- Janela: comprar máquinas ----------
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="machines"></div>');
    const el = root.querySelector('[data-recanto="machines"]');
    let isOpen = false;
    const open = () => { isOpen = true; render(); sfx('open'); };
    const close = () => { isOpen = false; render(); };
    const recipe = def => `${def.per} ${itemEmoji(def.input)} → ${def.outN} ${itemEmoji(def.out)} ${esc(itemName(def.out))} em ${left(def.ms)}`;
    const render = () => {
        if (!isOpen) { el.classList.add('is-hidden'); return; }
        const s = save();
        const rows = RECANTO_WORKSHOP_IDS.map(id => {
            const def = RECANTO_MACHINES[id], out = productInfo(def.out), inp = productInfo(def.input);
            const btn = machines()[id]
                ? '<span class="recanto-skin-owned">Comprada</span>'
                : `<button class="recanto-pill is-active" ${s.coins >= def.price ? '' : 'disabled'} data-click="recantoMachineBuy('${id}')">🪙 ${price(def.price)}</button>`;
            return `<div class="recanto-skin"><span class="recanto-skin-emoji">${def.emoji}</span><div><b>${esc(def.name)}</b>
                <small>${recipe(def)} · até ${def.cap} de uma vez</small>
                <small>${out.emoji} vende 🪙 ${out.sellPrice} (${def.per}× ${inp.emoji} = 🪙 ${inp.sellPrice * def.per})</small></div>${btn}</div>`;
        }).join('');
        const moinho = RECANTO_MACHINES.moinho;
        el.innerHTML = `
            <div class="recanto-modal-card recanto-estate">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">Você tem 🪙 ${price(s.coins)}</p><b>⚙️ Oficina</b></div>
                <button class="recanto-btn is-small" data-click="recantoMachinesClose()"><i class="ph-bold ph-x"></i></button></div>
                ${rows}
                <p class="recanto-settings-note">Produto dourado vira produto dourado (vale o dobro). ${moinho.emoji} O <b>Moinho</b> (construção) mói ${moinho.per} colheita em ${moinho.outN} ${RECANTO_FEED.emoji} ração, até ${moinho.cap} de uma vez.</p>
            </div>`;
        el.classList.remove('is-hidden');
    };
    const buy = id => {
        const s = save(), def = RECANTO_MACHINES[id];
        if (!def || def.building || machines()[id]) return;
        if (s.coins < def.price) { sfx('error'); toast(`Faltam 🪙 ${price(def.price - s.coins)}`); return; }
        s.coins -= def.price;
        machines()[id] = { n: 0, g: 0, s: 0 };
        onCoins(); sfx('buy'); persist(); sync(); render();
        toast(`${def.emoji} ${def.name} na oficina!`);
    };

    sync();
    return { colliders, sync, update, actionAt, buy, close, get open() { return isOpen; } };
}
