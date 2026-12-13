// Recanto do Elo · animais da fazenda (bloco C5).
// - Galinhas no cercado do galinheiro; vacas e alpacas no pasto atrás do celeiro.
// - Perto de um animal: Coletar (produto pronto) → Dar ração (com fome) → Carinho (1 por dia).
// - Placa de cada construção abre a janela de comprar animais e ração.
// Aqui fica o que cada um decide fazer; o corpo e os movimentos estão em critters.js.

import * as THREE from 'three';
import {
    RECANTO_ANIMALS, RECANTO_ANIMAL_AREAS, RECANTO_ANIMAL_HEARTS_MAX, RECANTO_ANIMAL_IDS, RECANTO_FEED, RECANTO_GOLD_CHANCE_PER_HEART,
    RECANTO_ANIMAL_NAME_MAX, RECANTO_ANIMAL_TRAITS, animalHearts, animalNameTaken, animalProgress, cleanAnimalName, productInfo, suggestAnimalName
} from '../../shared/recanto-animals.js';
import { RECANTO_BUILDINGS } from '../../shared/recanto-farm.js';
import { cleanVila } from '../../shared/recanto-vila.js';
import { RECANTO_TRIO_DAILY_CAP } from '../../shared/recanto-trio.js';
import { createCritter } from './critters.js';
import { loadAnimalAssets } from './world-assets.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const price = n => Number(n).toLocaleString('pt-BR');
const hearts = h => '♥'.repeat(h) + '♡'.repeat(RECANTO_ANIMAL_HEARTS_MAX - h);
const left = ms => { const m = Math.ceil(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
const PERSONALITIES = [
    { id: 'curious', label: 'Curiosa', emoji: '🔎' },
    { id: 'playful', label: 'Brincalhona', emoji: '🎈' },
    { id: 'affectionate', label: 'Carinhosa', emoji: '💛' },
    { id: 'calm', label: 'Tranquila', emoji: '🌙' }
];
const animalPersonality = animal => {
    if (animal?.t) return PERSONALITIES.find(p => p.id === animal.t) || PERSONALITIES[0];
    const key = `${animal?.s || ''}:${animal?.n || ''}`;
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
    return PERSONALITIES[(hash >>> 0) % PERSONALITIES.length];
};

// Balão com emoji em cima do animal.
const bubbleTex = new Map();
export const bubbleTexture = emoji => {
    if (!bubbleTex.has(emoji)) {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = 'rgba(255,255,255,0.92)';
        g.beginPath(); g.arc(64, 58, 50, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(52, 100); g.lineTo(76, 100); g.lineTo(64, 122); g.fill();
        g.font = '60px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(emoji, 64, 62);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        bubbleTex.set(emoji, tex);
    }
    return bubbleTex.get(emoji);
};

export function createAnimals(ctx) {
    const { scene, getSave, persist, toast, sfx, root, onCoins, speed, today, fx, burst, invAdd, invCount, slotFor, voice = () => {}, isNight = () => false, away = () => false, blob = null } = ctx;
    const save = () => getSave();
    const list = () => save().animals || (save().animals = []);
    const has = id => (save().builds || []).includes(id);
    const group = new THREE.Group();
    scene.add(group);
    const colliders = [];
    let ents = [];
    let sig = '';
    let chickenChase = null;

    // ---------- Corpo (critters.js) ----------
    const attachBody = async (e, nth) => {
        try {
            const critter = await createCritter(e.a.s, nth);
            if (!ents.includes(e)) { critter.dispose(); return; }
            e.critter = critter;
            e.group.add(critter.object);
            play(e, e.state === 'walk' ? (e.fast ? 'run' : 'walk') : 'idle');
        } catch (err) {
            console.warn('Recanto: animal sem modelo', err);
        }
    };
    const play = (e, name) => e.critter?.set(name);

    // Parado (Bloco E1): pasta, olha em volta ou só respira, cada um no seu ritmo.
    const IDLE_MOODS = [['eat', 0.35], ['low', 0.2], ['look', 0.2], ['idle', 0.25]];
    const pickIdle = e => {
        const moods = e.trait === 'curious'
            ? [['look', 0.38], ['low', 0.28], ['eat', 0.14], ['idle', 0.2]]
            : e.trait === 'calm'
                ? [['rest', 0.45], ['idle', 0.3], ['eat', 0.15], ['look', 0.1]]
                : IDLE_MOODS;
        if (isNight()) return 'rest';
        let r = Math.random();
        for (const [name, w] of moods) { if ((r -= w) <= 0) return name; }
        return 'idle';
    };
    const idleDuration = e => isNight() ? 20 + Math.random() * 40
        : e.trait === 'calm' ? 5 + Math.random() * 7
        : e.trait === 'playful' ? 1.2 + Math.random() * 3
            : 2 + Math.random() * 5;

    // ---------- Lugar de cada um ----------
    const areaOf = a => RECANTO_ANIMAL_AREAS[RECANTO_ANIMALS[a.s].home];
    const inAvoid = (area, x, z) => area.avoid && x > area.avoid.x0 - 0.2 && x < area.avoid.x1 + 0.2 && z > area.avoid.z0 - 0.2 && z < area.avoid.z1 + 0.2;
    const randomSpot = area => {
        for (let k = 0; k < 20; k++) {
            const x = area.x0 + Math.random() * (area.x1 - area.x0), z = area.z0 + Math.random() * (area.z1 - area.z0);
            if (!inAvoid(area, x, z)) return { x, z };
        }
        return { x: (area.x0 + area.x1) / 2, z: area.z1 - 0.5 };
    };

    const disposeEnt = e => {
        e.critter?.dispose();
        group.remove(e.group);
    };
    const sync = () => {
        const animals = has('galinheiro') || has('celeiro') ? list() : [];
        const next = animals.map(a => `${a.s}:${a.n}`).join('|') + `#${has('galinheiro')}${has('celeiro')}`;
        if (next === sig) { ents.forEach((e, i) => { e.a = animals[i]; }); return; }
        sig = next;
        const old = ents;
        ents = [];
        animals.forEach((a, i) => {
            const def = RECANTO_ANIMALS[a.s];
            if (!has(def.home)) return;
            const prev = old.find(e => e.key === `${a.s}:${a.n}`);
            if (prev) { prev.a = a; prev.idx = i; ents.push(prev); old.splice(old.indexOf(prev), 1); return; }
            const spot = randomSpot(areaOf(a));
            const g = new THREE.Group();
            g.position.set(spot.x, 0, spot.z);
            g.rotation.y = Math.random() * Math.PI * 2;
            const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('🌾'), transparent: true, depthWrite: false }));
            bubble.scale.setScalar(a.s === 'chicken' ? 0.42 : 0.6);
            bubble.position.y = def.height + 0.45;
            bubble.visible = false;
            const e = { key: `${a.s}:${a.n}`, a, idx: i, trait: animalPersonality(a).id, group: g, bubble, bubbleEmoji: '', state: 'idle', t: Math.random() * 3, tx: spot.x, tz: spot.z, react: 0, phase: Math.random() * 10 };
            g.add(bubble);
            if (blob) { // sombra "mancha" do nível Baixo, a mesma da pessoa
                e.shade = new THREE.Mesh(blob.geometry, blob.material);
                e.shade.scale.set(a.s === 'chicken' ? 0.45 : 1, 1, a.s === 'chicken' ? 0.55 : 1.35);
                e.shade.position.y = 0.02;
                g.add(e.shade);
            }
            group.add(g);
            ents.push(e);
            attachBody(e, animals.slice(0, i).filter(o => o.s === a.s).length);
        });
        old.forEach(disposeEnt);
    };

    // ---------- A cada quadro ----------
    let lastPlayer = null;
    // Vozes: cada bicho tem o seu tom (sai do nome), fala de vez em quando e mais alto de perto. Nunca dois ao mesmo tempo.
    const EARSHOT = 13;
    let hush = 2;
    const pitchOf = e => { let n = 0; for (const c of e.key) n = (n * 31 + c.charCodeAt(0)) % 997; return 0.92 + n / 997 * 0.16; };
    const say = (e, mood, least = 0) => {
        if (away() || !lastPlayer) return;
        const d = Math.hypot(lastPlayer.x - e.group.position.x, lastPlayer.z - e.group.position.z), near = Math.max(least, Math.pow(Math.max(0, 1 - d / EARSHOT), 1.6));
        if (near <= 0.02) return;
        voice(e.a.s, mood, { pitch: e.pitch ||= pitchOf(e), volume: near * (isNight() && !least ? 0.5 : 1) });
        e.talk = (e.trait === 'calm' ? 22 : e.trait === 'playful' ? 9 : 14) * (0.6 + Math.random() * 0.9) * (isNight() ? 2.5 : 1) * (mood === 'hungry' ? 0.8 : 1);
        hush = 1.6 + Math.random() * 2;
    };
    const update = (dt, time) => {
        const now = Date.now(), sp = speed();
        colliders.length = 0;
        hush -= dt;
        if (chickenChase) {
            chickenChase.remaining = Math.max(0, chickenChase.remaining - dt);
            const second = Math.ceil(chickenChase.remaining), timer = chaseEl?.querySelector('[data-chase-time]');
            if (timer && timer.textContent !== String(second)) timer.textContent = second;
            if (!chickenChase.remaining) finishChickenChase();
        }
        ents.forEach(e => {
            if (chickenChase?.caught.has(e.key)) { e.group.visible = false; return; }
            e.group.visible = true;
            const def = RECANTO_ANIMALS[e.a.s];
            const area = areaOf(e.a);
            const g = e.group;
            const pd = lastPlayer ? Math.hypot(lastPlayer.x - g.position.x, lastPlayer.z - g.position.z) : 99;
            const fromX = g.position.x, fromZ = g.position.z;
            e.t -= dt;
            if (e.react > 0) e.react -= dt;
            const fleeing = !!chickenChase && e.a.s === 'chicken' && pd < 3.5;
            if (fleeing && !e.chasing) {
                let dx = g.position.x - lastPlayer.x, dz = g.position.z - lastPlayer.z, length = Math.hypot(dx, dz);
                if (length < 0.05) { const angle = Math.random() * Math.PI * 2; dx = Math.cos(angle); dz = Math.sin(angle); length = 1; }
                let tx = Math.max(area.x0 + 0.35, Math.min(area.x1 - 0.35, g.position.x + dx / length * 2.8));
                let tz = Math.max(area.z0 + 0.35, Math.min(area.z1 - 0.35, g.position.z + dz / length * 2.8));
                if (inAvoid(area, tx, tz)) ({ x: tx, z: tz } = randomSpot(area));
                e.tx = tx; e.tz = tz; e.t = 1; e.fast = true; e.state = 'walk'; e.chasing = true;
                if (hush <= 1.4) say(e, 'flee', 0.5);
            }
            if (!fleeing) e.chasing = false;
            const greetingDistance = e.trait === 'curious' || e.trait === 'affectionate' ? 2.1 : 1.5;
            if (pd < greetingDistance && e.react <= 0 && !fleeing) {
                // Perto da pessoa: para e olha para ela.
                if (e.state === 'walk') { e.state = 'idle'; e.t = idleDuration(e); }
                const want = Math.atan2(lastPlayer.x - g.position.x, lastPlayer.z - g.position.z);
                let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
                g.rotation.y += d * Math.min(1, dt * 5);
                play(e, 'idle');
            } else if (e.state === 'walk') {
                const dx = e.tx - g.position.x, dz = e.tz - g.position.z, d = Math.hypot(dx, dz);
                const v = (e.a.s === 'chicken' ? (fleeing ? 2.15 : 0.75) : e.fast ? 1.9 : 0.55) * dt;
                if (d < 0.08) {
                    e.state = 'idle'; e.t = fleeing ? 0 : idleDuration(e); e.fast = false; e.chasing = false;
                    play(e, pickIdle(e));
                } else {
                    const nx = g.position.x + dx / d * Math.min(v, d), nz = g.position.z + dz / d * Math.min(v, d);
                    if (inAvoid(area, nx, nz)) { e.t = 0; e.state = 'idle'; } else g.position.set(nx, 0, nz);
                    const want = Math.atan2(dx, dz);
                    let a = want - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
                    g.rotation.y += a * Math.min(1, dt * 6);
                }
            } else if (e.t <= 0 && e.react <= 0) {
                const s = randomSpot(area);
                const far = Math.hypot(s.x - g.position.x, s.z - g.position.z);
                // De vez em quando uma corridinha de alegria até mais longe (vaca e alpaca).
                const gallopChance = e.trait === 'playful' ? 0.2 : e.trait === 'curious' ? 0.11 : e.trait === 'calm' ? 0.025 : 0.07;
                e.fast = e.a.s !== 'chicken' && Math.random() < gallopChance && far > 3;
                const k = e.fast ? 1 : Math.min(1, (e.trait === 'calm' ? 1.6 : 2.5) / Math.max(0.1, far)); // passeios curtos
                e.tx = g.position.x + (s.x - g.position.x) * k; e.tz = g.position.z + (s.z - g.position.z) * k;
                e.state = 'walk';
                play(e, e.fast ? 'run' : 'walk');
            }
            let look = lastPlayer && pd < 4.5 ? Math.atan2(lastPlayer.x - g.position.x, lastPlayer.z - g.position.z) - g.rotation.y : 0;
            look = Math.atan2(Math.sin(look), Math.cos(look));
            e.critter?.update(dt, time, { moved: Math.hypot(g.position.x - fromX, g.position.z - fromZ), look: Math.abs(look) < 1.6 ? Math.max(-0.9, Math.min(0.9, look)) : 0, joy: e.react > 0, asleep: isNight() });
            // Balão: produto pronto (pulando) ou com fome.
            const p = animalProgress(e.a, now, sp);
            const emoji = p >= 1 ? productInfo(def.product).emoji : p < 0 ? RECANTO_FEED.emoji : '';
            if (emoji !== e.bubbleEmoji) { e.bubbleEmoji = emoji; if (emoji) e.bubble.material.map = bubbleTexture(emoji); e.bubble.material.needsUpdate = true; }
            e.bubble.visible = !!emoji;
            if (e.shade) e.shade.visible = blob.visible;
            e.talk = (e.talk ?? 2 + Math.random() * 12) - dt;
            if (e.talk <= 0 && hush <= 0 && !chickenChase) say(e, p >= 1 ? 'ready' : p < 0 ? 'hungry' : 'idle');
            e.bubble.material.opacity = p >= 1 ? 1 : 0.7;
            if (p >= 1) e.bubble.position.y = def.height + 0.45 + Math.abs(Math.sin(time * 4)) * 0.12;
            if (e.a.s !== 'chicken') colliders.push({ type: 'circle', x: g.position.x, z: g.position.z, r: 0.5 });
        });
    };

    // ---------- Ações ----------
    const statusText = (a, now) => {
        const def = RECANTO_ANIMALS[a.s], p = animalProgress(a, now, speed());
        if (p < 0) return 'com fome';
        if (p >= 1) return `${productInfo(def.product).emoji} pronto`;
        return `${productInfo(def.product).emoji} em ${left((1 - p) * def.prodMs / speed())}`;
    };
    // Carinho: +1 ♥ no dia, o bicho reage e sobe o coração.
    const petLocal = (ent, at, h, day) => {
        const a = ent.a;
        a.h = Math.min(RECANTO_ANIMAL_HEARTS_MAX, h + 1); a.p = day;
        ent.react = 1.2; ent.state = 'idle'; ent.t = 2;
        ent.critter?.again(ent.trait === 'playful' ? 'jump' : ent.trait === 'curious' ? 'look' : ent.trait === 'affectionate' ? 'nuzzle' : 'low');
        burst(at, 'eat', 0.9);
        sfx('claim'); say(ent, 'happy', 0.8);
        fx.float(at, `💗 ${hearts(a.h)}`, 'energy', { y: 1.5 });
    };
    const nearest = player => {
        let best = null, bestD = 1.5;
        const candidates = chickenChase ? ents.filter(e => e.a.s === 'chicken' && !chickenChase.caught.has(e.key)) : ents;
        candidates.forEach(e => { const d = Math.hypot(player.x - e.group.position.x, player.z - e.group.position.z); if (d < bestD) { bestD = d; best = e; } });
        return best;
    };
    // Visita (bloco D2): só o carinho, que vai para o dono pelo Worker (onPet manda para a fila).
    const visitActionAt = (player, onPet, canMore) => {
        lastPlayer = player;
        const best = nearest(player);
        if (!best) return null;
        const a = best.a, def = RECANTO_ANIMALS[a.s], day = today();
        const at = { x: best.group.position.x, z: best.group.position.z };
        const h = animalHearts(a, day);
        if (a.p === day) return { kind: 'idle', label: `${def.emoji} ${a.n} ${hearts(h)} · já ganhou carinho hoje`, icon: 'ph-heart', disabled: true, visitOk: true };
        if (!canMore()) return { kind: 'idle', label: 'Limite de carinho de hoje', icon: 'ph-heart', disabled: true, visitOk: true };
        return { kind: 'house', label: `Carinho em ${a.n} 💗`, icon: 'ph-heart', visitOk: true, anim: { name: 'Interact', speed: 1.2 }, run: () => {
            const dx = at.x - player.x, dz = at.z - player.z, l = Math.hypot(dx, dz); if (l > 0.05) player.dir.set(dx / l, 0, dz / l);
            petLocal(best, at, h, day);
            onPet(a);
        } };
    };
    // Cada ação leva o ponto do objeto (at): rótulo flutuante e clique do mouse.
    let actionSpot = null;
    const actionAt = player => {
        actionSpot = null;
        const r = actionAtRaw(player);
        if (r && !r.at && actionSpot) r.at = actionSpot;
        return r;
    };
    const actionAtRaw = player => {
        lastPlayer = player;
        const s = save();
        for (const home of ['galinheiro', 'celeiro']) {
            const at = RECANTO_ANIMAL_AREAS[home].sign;
            if (has(home) && Math.hypot(player.x - at.x, player.z - at.z) < 1.5) {
                actionSpot = at;
                return { kind: 'house', label: RECANTO_BUILDINGS[home].name, icon: home === 'celeiro' ? 'ph-cow' : 'ph-bird', run: () => open(home) };
            }
        }
        let best = null, bestD = 1.5;
        const candidates = chickenChase ? ents.filter(e => e.a.s === 'chicken' && !chickenChase.caught.has(e.key)) : ents;
        candidates.forEach(e => { const d = Math.hypot(player.x - e.group.position.x, player.z - e.group.position.z); if (d < bestD) { bestD = d; best = e; } });
        if (!best) return null;
        const a = best.a, def = RECANTO_ANIMALS[a.s], now = Date.now(), day = today();
        const at = { x: best.group.position.x, z: best.group.position.z };
        actionSpot = at;
        const h = animalHearts(a, day);
        const p = animalProgress(a, now, speed());
        const face = () => { const dx = at.x - player.x, dz = at.z - player.z, l = Math.hypot(dx, dz); if (l > 0.05) player.dir.set(dx / l, 0, dz / l); };
        if (chickenChase && a.s === 'chicken') return { kind: 'house', label: `Pegar ${a.n} 🐔`, icon: 'ph-hand-grabbing', anim: { name: 'PickUp', speed: 1.15 }, run: () => { face(); catchChicken(best); } };
        if (p >= 1) {
            const prod = productInfo(def.product);
            return { kind: 'harvest', label: `Coletar ${prod.emoji}`, icon: 'ph-hand-grabbing', anim: { name: 'Harvest', speed: 1.7 }, run: () => {
                face();
                const gold = Math.random() < h * RECANTO_GOLD_CHANCE_PER_HEART;
                const item = productInfo(gold ? `${def.product}_gold` : def.product);
                invAdd(s, item.key, 1);
                a.f = 0;
                burst(at, 'harvest', 0.6); sfx(gold ? 'claim' : 'harvest');
                fx.float(at, gold ? `✨ ${item.name}!` : `+1 ${item.emoji}`, 'crop', { y: 1.4 });
                fx.fly(at, item.emoji, () => slotFor(item.key), { y: 1 });
            } };
        }
        if (p < 0) {
            const have = invCount(s, RECANTO_FEED.key);
            if (have < def.feed) return { kind: 'blocked', label: `${def.emoji} com fome · sem ração`, icon: 'ph-bowl-food', disabled: true };
            return { kind: 'plant', label: `Dar ração ${RECANTO_FEED.emoji}${def.feed > 1 ? ` ×${def.feed}` : ''} (${have})`, icon: 'ph-bowl-food', run: () => {
                face();
                invAdd(s, RECANTO_FEED.key, -def.feed);
                a.f = Date.now();
                best.state = 'idle'; best.t = 3; play(best, 'eat');
                burst(at, 'plant', 0.3); sfx('plant'); say(best, 'happy', 0.7);
                fx.float(at, `${RECANTO_FEED.emoji} ${def.name} comendo`, 'crop', { y: 1.4 });
            } };
        }
        if (a.p !== day) {
            return { kind: 'house', label: `Carinho em ${a.n} 💗`, icon: 'ph-heart', anim: { name: 'Interact', speed: 1.2 }, run: () => { face(); petLocal(best, at, h, day); } };
        }
        return { kind: 'idle', label: `${def.emoji} ${a.n} ${hearts(h)} · ${statusText(a, now)}`, icon: 'ph-heart', disabled: true };
    };

    // ---------- Janela: comprar animais e ração ----------
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="animals"></div>');
    const el = root.querySelector('[data-recanto="animals"]');
    root.insertAdjacentHTML('beforeend', '<div class="recanto-chicken-chase is-hidden" data-recanto="chickenChase"></div>');
    const chaseEl = root.querySelector('[data-recanto="chickenChase"]');
    let openHome = '';
    const open = home => { openHome = home; naming = null; render(); sfx('open'); };
    const renderChickenChase = () => {
        if (!chickenChase) { chaseEl.classList.add('is-hidden'); chaseEl.innerHTML = ''; return; }
        chaseEl.innerHTML = `<div class="recanto-chicken-chase-card"><div><b>🐔 Galinhas pegas: ${chickenChase.caught.size}/${chickenChase.target}</b><span>⏱ <i data-chase-time>${Math.ceil(chickenChase.remaining)}</i>s</span></div>
            <small>Corra atrás delas e use o botão de ação quando chegar perto.</small>
            <button class="recanto-pill" data-click="recantoChickenChaseFinish()">Encerrar</button></div>`;
        chaseEl.classList.remove('is-hidden');
    };
    const cancelChickenChase = () => { chickenChase = null; renderChickenChase(); };
    const close = () => { openHome = ''; naming = null; render(); cancelChickenChase(); };
    const startChickenChase = () => {
        const chickens = ents.filter(e => e.a.s === 'chicken');
        if (!chickens.length) { sfx('error'); toast('Compre uma galinha para começar a brincadeira.'); return; }
        chickenChase = { remaining: 25, target: Math.min(3, chickens.length), caught: new Set() };
        openHome = ''; naming = null; render(); renderChickenChase(); sfx('select');
    };
    const finishChickenChase = () => {
        if (!chickenChase) return;
        const caught = chickenChase.caught.size, s = save(), day = today();
        s.vila = cleanVila(s.vila);
        if (s.vila.td !== day) { s.vila.td = day; s.vila.tc = 0; }
        const reward = Math.min(caught * 20, Math.max(0, RECANTO_TRIO_DAILY_CAP - s.vila.tc));
        s.vila.tc += reward;
        if (reward) { s.coins += reward; s.stats.earned += reward; onCoins(); }
        chickenChase = null; renderChickenChase();
        persist(); sfx(reward ? 'claim' : 'select');
        toast(reward ? `Brincadeira encerrada · ${caught} galinha${caught === 1 ? '' : 's'} pega${caught === 1 ? '' : 's'} · +${reward} 🪙` : caught ? 'Você pegou galinhas, mas o limite diário de moedas já foi alcançado.' : 'As galinhas escaparam desta vez!');
    };
    const catchChicken = ent => {
        if (!chickenChase || ent.a.s !== 'chicken' || chickenChase.caught.has(ent.key)) return;
        if (!lastPlayer || Math.hypot(lastPlayer.x - ent.group.position.x, lastPlayer.z - ent.group.position.z) > 1.65) return;
        const at = { x: ent.group.position.x, z: ent.group.position.z };
        chickenChase.caught.add(ent.key); ent.group.visible = false; ent.chasing = false;
        burst(at, 'eat', 0.7); sfx('claim'); renderChickenChase();
        if (chickenChase.caught.size >= chickenChase.target) finishChickenChase();
    };
    // Escolher o nome: { s: espécie } ao comprar ou { a: animal } para trocar o nome de quem já mora aqui.
    let naming = null;
    const nameProblem = name => !name ? 'Escreva um nome' : animalNameTaken(name, list(), naming?.a) ? `Você já tem ${name}. Escolha outro nome.` : '';
    const renderNaming = () => {
        const a = naming.a, id = a ? a.s : naming.s, d = RECANTO_ANIMALS[id];
        el.innerHTML = `
            <div class="recanto-modal-card recanto-estate recanto-animal-naming">
                <div class="recanto-settings-head"><button class="recanto-btn is-small" data-click="recantoAnimalNameBack()" aria-label="Voltar"><i class="ph-bold ph-arrow-left"></i></button>
                <b>${a ? `Trocar o nome de ${esc(a.n)}` : `Como vai se chamar a sua ${esc(d.name.toLowerCase())}?`}</b></div>
                <div class="recanto-animal-name-row"><span>${d.emoji}</span>
                    <input data-recanto="animalName" type="text" maxlength="${RECANTO_ANIMAL_NAME_MAX}" value="${esc(a ? a.n : suggestAnimalName(id, list()))}" aria-label="Nome" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" data-enter="recantoAnimalNameSave()">
                    <button class="recanto-btn is-small" data-click="recantoAnimalNameDice()" aria-label="Sortear um nome" title="Sortear um nome"><i class="ph-bold ph-dice-five"></i></button></div>
                <small class="recanto-animal-name-note" data-recanto="animalNameNote" aria-live="polite"></small>
                <button class="recanto-pill is-active recanto-animal-name-ok" data-click="recantoAnimalNameSave()">${a ? 'Salvar nome' : `Comprar por 🪙 ${price(d.price)}`}</button>
            </div>`;
        el.classList.remove('is-hidden');
        const input = nameInput();
        input.addEventListener('input', () => note(''));
        input.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); } });
        // No computador já dá para digitar; no celular o teclado só abre quando tocar no nome (a sugestão já serve).
        if (window.matchMedia?.('(pointer: fine)').matches) setTimeout(() => { nameInput()?.focus(); nameInput()?.select(); }, 60);
    };
    const nameInput = () => el.querySelector('[data-recanto="animalName"]');
    const note = text => { const n = el.querySelector('[data-recanto="animalNameNote"]'); if (n) n.textContent = text; };
    const dice = () => {
        const input = nameInput(); if (!input) return;
        input.value = suggestAnimalName(naming.a ? naming.a.s : naming.s, list(), input.value);
        note(''); sfx('select');
    };
    const rename = i => { const a = list()[i]; if (!a) return; naming = { a }; render(); sfx('select'); };
    const back = () => { if (!naming) { close(); return; } naming = null; render(); sfx('select'); };
    const saveName = () => {
        const input = nameInput(); if (!naming || !input) return;
        const name = cleanAnimalName(input.value), problem = nameProblem(name);
        if (problem) { sfx('error'); note(problem); input.focus(); return; }
        if (!naming.a) { const id = naming.s; naming = null; buyNamed(id, name); return; }
        const a = naming.a, before = a.n;
        naming = null;
        if (name !== before) {
            a.t = animalPersonality(a).id; // a personalidade saía do nome: guarda a de hoje para não mudar junto
            const ent = ents.find(e => e.a === a);
            a.n = name;
            if (ent) ent.key = `${a.s}:${name}`;
            persist(); sync();
            toast(`${RECANTO_ANIMALS[a.s].emoji} ${before} agora se chama ${name}`);
        }
        sfx('claim'); render();
    };
    const render = () => {
        if (!openHome) { el.classList.add('is-hidden'); return; }
        if (naming) { renderNaming(); return; }
        const s = save(), b = RECANTO_BUILDINGS[openHome], now = Date.now(), day = today();
        const species = RECANTO_ANIMAL_IDS.filter(id => RECANTO_ANIMALS[id].home === openHome);
        const buyRows = species.map(id => {
            const d = RECANTO_ANIMALS[id], n = list().filter(a => a.s === id).length, prod = productInfo(d.product);
            const can = s.coins >= d.price && n < d.max;
            return `<div class="recanto-skin"><span class="recanto-skin-emoji">${d.emoji}</span><div><b>${esc(d.name)} <small class="recanto-animal-count">${n}/${d.max}</small></b>
                <small>${prod.emoji} ${esc(prod.name)} a cada ${left(d.prodMs)} · come ${d.feed} ${RECANTO_FEED.emoji} · vende por 🪙 ${prod.sellPrice}</small></div>
                ${n >= d.max ? '<span class="recanto-skin-owned">Cheio</span>' : `<button class="recanto-pill is-active" ${can ? '' : 'disabled'} data-click="recantoAnimalBuy('${id}')">🪙 ${price(d.price)}</button>`}</div>`;
        }).join('');
        const mine = list().map((a, i) => {
            if (RECANTO_ANIMALS[a.s].home !== openHome) return '';
            const d = RECANTO_ANIMALS[a.s], h = animalHearts(a, day);
            const trait = animalPersonality(a);
            return `<div class="recanto-animal-row"><span>${d.emoji}</span><b>${esc(a.n)}</b><em>${hearts(h)}</em><small>${trait.emoji} ${trait.label} · ${esc(statusText(a, now))}${a.p === day ? ' · 💗 hoje' : ''}</small>
                <button class="recanto-btn is-small" data-click="recantoAnimalRename(${i})" aria-label="Trocar o nome de ${esc(a.n)}" title="Trocar o nome"><i class="ph-bold ph-pencil-simple"></i></button></div>`;
        }).join('') || '<p class="recanto-estate-text">Nenhum ainda. Compre o primeiro aqui em cima.</p>';
        const feed = invCount(s, RECANTO_FEED.key);
        const chickenCount = list().filter(a => a.s === 'chicken').length;
        const chickenGame = openHome === 'galinheiro' ? `<section class="recanto-chicken-game"><b>🐔 Pega-pega no galinheiro</b><small>Você tem ${chickenCount} galinha${chickenCount === 1 ? '' : 's'} · 25 segundos para alcançar até 3. Cada uma vale 20 moedas, dentro do limite diário dos minigames.</small>
            <button class="recanto-pill is-active" ${chickenCount ? '' : 'disabled'} data-click="recantoChickenChaseStart()">Começar a brincadeira</button></section>` : '';
        el.innerHTML = `
            <div class="recanto-modal-card recanto-estate recanto-animals">
                <div class="recanto-settings-head"><div><p class="recanto-eyebrow">Você tem 🪙 ${price(s.coins)}</p><b>${b.emoji} ${esc(b.name)}</b></div>
                <button class="recanto-btn is-small" data-click="recantoAnimalsClose()"><i class="ph-bold ph-x"></i></button></div>
                <p class="recanto-settings-label">Comprar</p>${buyRows}${chickenGame}
                <p class="recanto-settings-label">Seus animais</p>${mine}
                <p class="recanto-settings-label">Ração · você tem ${feed} ${RECANTO_FEED.emoji}</p>
                <div class="recanto-pills is-center">
                    <button class="recanto-pill" ${s.coins >= RECANTO_FEED.price ? '' : 'disabled'} data-click="recantoBuyFeed(1)">1 ${RECANTO_FEED.emoji} · 🪙 ${RECANTO_FEED.price}</button>
                    <button class="recanto-pill" ${s.coins >= RECANTO_FEED.price * 10 ? '' : 'disabled'} data-click="recantoBuyFeed(10)">10 ${RECANTO_FEED.emoji} · 🪙 ${RECANTO_FEED.price * 10}</button>
                </div>
                <p class="recanto-settings-note">Dê ração e espere o produto. Um carinho por dia sobe 1 ♥; mais ♥, mais chance de produto dourado (vale o dobro).</p>
            </div>`;
        el.classList.remove('is-hidden');
    };
    const canBuy = id => {
        const s = save(), d = RECANTO_ANIMALS[id];
        if (!d || !has(d.home) || list().filter(a => a.s === id).length >= d.max) return false;
        if (s.coins < d.price) { sfx('error'); toast(`Faltam 🪙 ${price(d.price - s.coins)}`); return false; }
        return true;
    };
    const buy = id => { if (!canBuy(id)) return; naming = { s: id }; render(); sfx('select'); }; // primeiro o nome
    // Compra vinda da loja: abre a janela da casa do animal já na escolha do nome.
    const offer = id => { if (!canBuy(id)) return; openHome = RECANTO_ANIMALS[id].home; buy(id); };
    const buyNamed = (id, name) => {
        if (!canBuy(id)) { render(); return; }
        const s = save(), d = RECANTO_ANIMALS[id];
        s.coins -= d.price; onCoins(); sfx('buy');
        list().push({ s: id, n: name, h: 0, f: 0, p: 0, t: RECANTO_ANIMAL_TRAITS[Math.floor(Math.random() * RECANTO_ANIMAL_TRAITS.length)] });
        persist(); sync(); render();
        toast(`${d.emoji} ${name} chegou! Dê ração ${RECANTO_FEED.emoji} para ela produzir.`);
    };
    const buyFeed = n => {
        const s = save(), cost = RECANTO_FEED.price * n;
        if (s.coins < cost) { sfx('error'); toast('Moedas insuficientes'); return; }
        s.coins -= cost; invAdd(s, RECANTO_FEED.key, n); onCoins(); sfx('buy'); persist(); render();
    };

    sync();
    return {
        colliders, sync, update, actionAt, visitActionAt, buy, offer, buyFeed, rename, dice, saveName, back, close, render, startChickenChase, finishChickenChase,
        get open() { return !!openHome; },
        get count() { return ents.length; },
        preload: () => loadAnimalAssets().catch(() => {})
    };
}
