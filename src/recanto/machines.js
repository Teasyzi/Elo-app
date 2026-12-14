// Recanto do Elo · oficina de máquinas (bloco C6).
// - Placa "OFICINA" (perto da caixa de venda) abre a janela de comprar máquinas.
// - Cada máquina comprada aparece no seu lugar. Perto dela: Colocar (produto cru) → espera → Retirar.
// - O Moinho (construção) mói colheita em ração do mesmo jeito.
// Modelos em scripts/blender/farm_things.py: o corpo e a parte que se mexe.

import * as THREE from 'three';
import { RECANTO_CROPS } from '../../shared/recanto.js';
import { RECANTO_FEED, productInfo } from '../../shared/recanto-animals.js';
import { RECANTO_MACHINES, RECANTO_WORKSHOP, RECANTO_WORKSHOP_IDS, machinePlan, machineProgress } from '../../shared/recanto-machines.js';
import { bubbleTexture } from './animals.js';
import { balcao, esconder, foto, mostrar, pagar, price, pronto } from './balcao.js';
import { addSign, clearGroup, thing } from './things.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const left = ms => { const m = Math.ceil(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
const itemEmoji = key => (key.startsWith('item:') ? RECANTO_FEED.emoji : key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)]?.emoji : productInfo(key)?.emoji) || '❔';
const itemName = key => (key.startsWith('item:') ? RECANTO_FEED.name : key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)]?.name : productInfo(key)?.name) || key;

export const WORKSHOP_RESERVED = [
    ...Object.values(RECANTO_WORKSHOP.slots).map(s => ({ x: s.x, z: s.z, r: 1 })),
    { x: RECANTO_WORKSHOP.sign.x, z: RECANTO_WORKSHOP.sign.z, r: 1 }
];

export function createMachines(ctx) {
    const { scene, getSave, persist, toast, sfx, root, onCoins, speed, fx, burst, invAdd, invCount, slotFor } = ctx;
    const save = () => getSave();
    const machines = () => save().machines || (save().machines = {});
    const hasMoinho = () => (save().builds || []).includes('moinho');
    const group = new THREE.Group();
    scene.add(group);
    const colliders = [];
    const ents = {}; // id → { group, bubble, emoji, parts }
    let sig = '';

    const build = {
        batedeira: g => { thing('Batedeira', { group: g }); return { spin: thing('BatedeiraSpin', { y: 1, z: 0.1, group: g }) }; },
        queijeira: g => { thing('Queijeira', { group: g }); return { spin: thing('QueijeiraSpin', { y: 0.95, group: g }) }; },
        tear: g => { thing('Tear', { group: g }); return { slide: thing('TearSlide', { y: 0.82, z: 0.14, group: g }) }; }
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
        clearGroup(group);
        colliders.length = 0;
        Object.keys(ents).forEach(k => delete ents[k]);
        // Oficina: piso de tábuas nos 3 lugares e a placa.
        Object.entries(RECANTO_WORKSHOP.slots).forEach(([id, at]) => {
            thing('WorkPad', { x: at.x, z: at.z, group });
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
        addSign(group, sg.x, sg.z, ['OFICINA', 'Máquinas'], '#7c2d12');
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
            if (e.parts.slide) e.parts.slide.position.z = 0.14 + (working ? Math.sin(time * 5) * 0.08 : 0);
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
            return { kind: 'harvest', farmOp: { kind: 'collect-machine', target: id, before: m.s }, label: `Retirar ${itemEmoji(def.out)} ×${total}`, icon: 'ph-hand-grabbing', anim: { name: 'PickUp', speed: 1 }, run: () => {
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
        return { kind: 'plant', farmOp: { kind: 'start-machine', target: id, before: m.s, item: input }, label: `Colocar ${itemEmoji(input)} ×${plan.total * def.per}`, icon: 'ph-arrow-fat-down', anim: { name: 'PickUp', speed: 1 }, run: () => {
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
    const render = () => {
        if (!isOpen) { esconder(el); return; }
        const s = save(), moinho = RECANTO_MACHINES.moinho, side = (n, key) => `<span><span class="e">${itemEmoji(key).repeat(Math.min(n, 3))}</span>${n}× ${esc(itemName(key).toLowerCase())}</span>`;
        const rows = RECANTO_WORKSHOP_IDS.map(id => {
            const def = RECANTO_MACHINES[id], out = productInfo(def.out), inp = productInfo(def.input);
            return `<article class="maquina"><span class="balcao-pic">${foto('maquina', id)}</span><div class="nome"><b>${esc(def.name)}</b></div>
                <div class="esteira">${side(def.per, def.input)}<span class="tempo"><i class="ph-fill ph-gear"></i>${left(def.ms)}</span>${side(def.outN, def.out)}</div>
                <span class="conta">O que valia 🪙 ${price(inp.sellPrice * def.per)} passa a valer 🪙 ${price(out.sellPrice * def.outN)}. Até ${def.cap} de uma vez.</span>
                ${machines()[id] ? pronto('Comprada') : pagar(def.price, `recantoMachineBuy('${id}')`, { off: s.coins < def.price })}</article>`;
        }).join('');
        mostrar(el, balcao({
            place: 'oficina', title: 'Oficina', sub: 'Máquinas que transformam o que os bichos dão', coins: s.coins, close: 'recantoMachinesClose()', body: `<div class="maquinas">${rows}</div>`,
            foot: `Produto dourado vira produto dourado, que vale o dobro. ${moinho.emoji} O Moinho, que é uma construção, mói ${moinho.per} colheita em ${moinho.outN} rações, até ${moinho.cap} de uma vez.`
        }));
    };
    const buy = id => {
        const s = save(), def = RECANTO_MACHINES[id];
        if (!def || def.building || machines()[id]) return;
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'machine', target: id }); return; }
        if (s.coins < def.price) { sfx('error'); toast(`Faltam 🪙 ${price(def.price - s.coins)}`); return; }
        s.coins -= def.price;
        machines()[id] = { n: 0, g: 0, s: 0 };
        onCoins(); sfx('buy'); persist(); sync(); render();
        toast(`${def.emoji} ${def.name} na oficina!`);
    };

    sync();
    return { colliders, sync, update, actionAt, buy, close, get open() { return isOpen; } };
}
