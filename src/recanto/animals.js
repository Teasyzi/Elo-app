// Recanto do Elo · animais da fazenda (bloco C5).
// - Galinhas no cercado do galinheiro; vacas e alpacas no pasto atrás do celeiro.
// - Perto de um animal: Coletar (produto pronto) → Dar ração (com fome) → Carinho (1 por dia).
// - Placa de cada construção abre a janela de comprar animais e ração.
// Aqui fica o que cada um decide fazer; o corpo e os movimentos estão em critters.js.

import * as THREE from 'three';
import {
    RECANTO_ANIMALS, RECANTO_ANIMAL_AREAS, RECANTO_ANIMAL_HEARTS_MAX, RECANTO_ANIMAL_IDS, RECANTO_FEED, RECANTO_GOLD_CHANCE_PER_HEART,
    RECANTO_ANIMAL_NAME_MAX, RECANTO_ANIMAL_TRAITS, RECANTO_CHASE, animalHearts, animalNameTaken, animalProgress, cleanAnimalName, productInfo, suggestAnimalName
} from '../../shared/recanto-animals.js';
import { RECANTO_BUILDINGS } from '../../shared/recanto-farm.js';
import { cleanVila } from '../../shared/recanto-vila.js';
import { RECANTO_TRIO_DAILY_CAP } from '../../shared/recanto-trio.js';
import { balcao, esconder, foto, mostrar, pagar, price, pronto, receber } from './balcao.js';
import { createChickenChase } from './chicken-chase.js';
import { createCritter } from './critters.js';
import { loadAnimalAssets } from './world-assets.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
    const { scene, getSave, persist, toast, sfx, root, onCoins, speed, today, fx, burst, invAdd, invCount, slotFor, voice = () => {}, isNight = () => false, away = () => false, blob = null, obstacles = () => [], housed = () => false, paused = () => false } = ctx;
    const save = () => getSave();
    const list = () => save().animals || (save().animals = []);
    const has = id => (save().builds || []).includes(id);
    const group = new THREE.Group();
    scene.add(group);
    const colliders = [];
    let ents = [];
    let sig = '';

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
    let lastPlayer = null, remoteAnimals = null;
    const positions = () => ents.map(e => [e.a.n, e.group.position.x, e.group.position.z, e.group.rotation.y, e.state === 'walk' ? (e.fast ? 'run' : 'walk') : 'idle']);
    const applyPositions = list => { remoteAnimals = list ? new Map(list.map(entry => [entry[0], entry.slice(1)])) : null; };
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
        chase.tick(dt);
        colliders.length = 0;
        hush -= dt;
        ents.forEach(e => {
            if (chase.owns(e)) { // pega-pega: quem manda nela é a brincadeira
                const { moved, pose } = chase.move(e, dt, time, lastPlayer);
                play(e, pose); e.critter?.update(dt, time, { moved });
                if (e.bubbleEmoji !== '🐔') { e.bubbleEmoji = '🐔'; e.bubble.material.map = bubbleTexture('🐔'); e.bubble.material.depthTest = false; e.bubble.material.opacity = 1; e.bubble.material.needsUpdate = true; }
                e.bubble.visible = true; if (e.shade) e.shade.visible = blob.visible;
                return;
            }
            const def = RECANTO_ANIMALS[e.a.s];
            const area = areaOf(e.a);
            const g = e.group;
            const pd = lastPlayer ? Math.hypot(lastPlayer.x - g.position.x, lastPlayer.z - g.position.z) : 99;
            const fromX = g.position.x, fromZ = g.position.z;
            e.t -= dt;
            if (e.react > 0) e.react -= dt;
            const greetingDistance = e.trait === 'curious' || e.trait === 'affectionate' ? 2.1 : 1.5;
            const remote = remoteAnimals?.get(e.a.n);
            if (remote) {
                const [x, z, yaw, pose] = remote;
                const ease = Math.hypot(x - fromX, z - fromZ) > 4 ? 1 : 1 - Math.exp(-dt * 10);
                g.position.set(fromX + (x - fromX) * ease, 0, fromZ + (z - fromZ) * ease);
                g.rotation.y += Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)) * ease;
                play(e, pose);
            } else if (pd < greetingDistance && e.react <= 0) {
                // Perto da pessoa: para e olha para ela.
                if (e.state === 'walk') { e.state = 'idle'; e.t = idleDuration(e); }
                const want = Math.atan2(lastPlayer.x - g.position.x, lastPlayer.z - g.position.z);
                let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
                g.rotation.y += d * Math.min(1, dt * 5);
                play(e, 'idle');
            } else if (e.state === 'walk') {
                const dx = e.tx - g.position.x, dz = e.tz - g.position.z, d = Math.hypot(dx, dz);
                const v = (e.a.s === 'chicken' ? 0.75 : e.fast ? 1.9 : 0.55) * dt;
                if (d < 0.08) {
                    e.state = 'idle'; e.t = idleDuration(e); e.fast = false;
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
            if (emoji !== e.bubbleEmoji) { e.bubbleEmoji = emoji; e.bubble.material.depthTest = true; if (emoji) e.bubble.material.map = bubbleTexture(emoji); e.bubble.material.needsUpdate = true; }
            e.bubble.visible = !!emoji;
            if (e.shade) e.shade.visible = blob.visible;
            e.talk = (e.talk ?? 2 + Math.random() * 12) - dt;
            if (e.talk <= 0 && hush <= 0 && !chase.running) say(e, p >= 1 ? 'ready' : p < 0 ? 'hungry' : 'idle');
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
        ents.forEach(e => { const d = Math.hypot(player.x - e.group.position.x, player.z - e.group.position.z); if (d < bestD) { bestD = d; best = e; } });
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
        const best = nearest(player);
        if (!best) return null;
        const a = best.a, def = RECANTO_ANIMALS[a.s], now = Date.now(), day = today();
        const at = { x: best.group.position.x, z: best.group.position.z };
        actionSpot = at;
        const h = animalHearts(a, day);
        const p = animalProgress(a, now, speed());
        const face = () => { const dx = at.x - player.x, dz = at.z - player.z, l = Math.hypot(dx, dz); if (l > 0.05) player.dir.set(dx / l, 0, dz / l); };
        if (p >= 1) {
            const prod = productInfo(def.product);
            return { kind: 'harvest', farmOp: { kind: 'collect', target: a.n, before: a.f }, label: `Coletar ${prod.emoji}`, icon: 'ph-hand-grabbing', anim: { name: 'Harvest', speed: 1.7 }, run: () => {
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
            return { kind: 'plant', farmOp: { kind: 'feed', target: a.n, before: a.f }, label: `Dar ração ${RECANTO_FEED.emoji}${def.feed > 1 ? ` ×${def.feed}` : ''} (${have})`, icon: 'ph-bowl-food', run: () => {
                face();
                invAdd(s, RECANTO_FEED.key, -def.feed);
                a.f = Date.now();
                best.state = 'idle'; best.t = 3; play(best, 'eat');
                burst(at, 'plant', 0.3); sfx('plant'); say(best, 'happy', 0.7);
                fx.float(at, `${RECANTO_FEED.emoji} ${def.name} comendo`, 'crop', { y: 1.4 });
            } };
        }
        if (a.p !== day) {
            return { kind: 'house', farmOp: { kind: 'pet', target: a.n, before: a.f }, label: `Carinho em ${a.n} 💗`, icon: 'ph-heart', anim: { name: 'Interact', speed: 1.2 }, run: () => { face(); petLocal(best, at, h, day); } };
        }
        return { kind: 'idle', label: `${def.emoji} ${a.n} ${hearts(h)} · ${statusText(a, now)}`, icon: 'ph-heart', disabled: true };
    };

    // ---------- Janela: comprar animais e ração ----------
    root.insertAdjacentHTML('beforeend', '<div class="recanto-modal is-hidden" data-recanto="animals"></div>');
    const el = root.querySelector('[data-recanto="animals"]');
    // Pega-pega (chicken-chase.js): as moedas usam o limite diário dos jogos da vila.
    const chase = createChickenChase({
        root, sfx, burst, fx, screen: fx.toScreen, obstacles, housed, paused, away, say,
        home: e => { const spot = randomSpot(areaOf(e.a)); e.group.position.set(spot.x, 0, spot.z); e.state = 'idle'; e.t = 1 + Math.random() * 2; e.bubbleEmoji = null; burst(spot, 'plant', 0.3); },
        pay: caught => {
            const s = save(), day = today();
            s.vila = cleanVila(s.vila);
            if (s.vila.td !== day) { s.vila.td = day; s.vila.tc = 0; }
            const reward = Math.min(caught * RECANTO_CHASE.prize, Math.max(0, RECANTO_TRIO_DAILY_CAP - s.vila.tc));
            s.vila.tc += reward;
            if (reward) { s.coins += reward; s.stats.earned += reward; onCoins(); }
            persist(); sfx(reward ? 'orderDone' : 'select');
            return reward;
        }
    });
    const startChickenChase = () => {
        const hens = ents.filter(e => e.a.s === 'chicken');
        if (!hens.length) { sfx('error'); toast('Compre uma galinha para começar a brincadeira.'); return; }
        openHome = ''; naming = null; render();
        if (lastPlayer) chase.start(hens, lastPlayer);
    };
    let openHome = '';
    const open = home => { openHome = home; naming = null; render(); sfx('open'); };
    const close = () => { openHome = ''; naming = null; render(); };
    // Escolher o nome: { s: espécie } ao comprar ou { a: animal } para trocar o nome de quem já mora aqui.
    let naming = null;
    const nameProblem = name => !name ? 'Escreva um nome' : animalNameTaken(name, list(), naming?.a) ? `Você já tem ${name}. Escolha outro nome.` : '';
    const renderNaming = () => {
        const a = naming.a, id = a ? a.s : naming.s, d = RECANTO_ANIMALS[id];
        mostrar(el, balcao({
            place: openHome, kind: 'is-batismo', back: true, close: 'recantoAnimalNameBack()', tela: 'nome', title: a ? `Trocar o nome de ${esc(a.n)}` : `Como vai se chamar a sua ${esc(d.name.toLowerCase())}?`,
            body: `<div class="batismo"><span class="balcao-pic">${foto('bicho', id)}</span><div>
                <div class="batismo-nome"><input data-recanto="animalName" type="text" maxlength="${RECANTO_ANIMAL_NAME_MAX}" value="${esc(a ? a.n : suggestAnimalName(id, list()))}" aria-label="Nome" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" data-enter="recantoAnimalNameSave()">
                    <button class="balcao-botao" data-click="recantoAnimalNameDice()" aria-label="Sortear um nome" title="Sortear um nome"><i class="ph-bold ph-dice-five"></i></button></div>
                <small class="balcao-erro" data-recanto="animalNameNote" aria-live="polite"></small>
                ${a ? receber('Salvar nome', 'recantoAnimalNameSave()') : pagar(d.price, 'recantoAnimalNameSave()', { label: 'Comprar por' })}</div></div>`
        }));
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
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'rename', before, name }); render(); return; }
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
        if (!openHome) { esconder(el); return; }
        if (naming) { renderNaming(); return; }
        const s = save(), now = Date.now(), day = today(), species = RECANTO_ANIMAL_IDS.filter(id => RECANTO_ANIMALS[id].home === openHome), count = id => list().filter(a => a.s === id).length;
        const status = a => {
            const p = animalProgress(a, now, speed()), prod = productInfo(RECANTO_ANIMALS[a.s].product);
            return p < 0 ? 'Com fome' : p >= 1 ? `${prod.name} para colher` : `${prod.name} em ${left((1 - p) * RECANTO_ANIMALS[a.s].prodMs / speed())}`;
        };
        const stalls = list().map((a, i) => {
            if (RECANTO_ANIMALS[a.s].home !== openHome) return '';
            const petted = a.p === day, h = animalHearts(a, day);
            return `<article class="baia ${animalProgress(a, now, speed()) >= 1 ? 'is-pronta' : ''}"><span class="e">${foto('bicho', a.s)}</span><button class="lapis" data-click="recantoAnimalRename(${i})" aria-label="Trocar o nome de ${esc(a.n)}" title="Trocar o nome"><i class="ph-bold ph-pencil-simple"></i></button>
                <div class="porta"><b>${esc(a.n)}</b><em aria-label="${h} de ${RECANTO_ANIMAL_HEARTS_MAX} corações${petted ? ', já ganhou carinho hoje' : ''}">${hearts(h)}${petted ? ' 💗' : ''}</em><small>${animalPersonality(a).label}</small><small>${esc(status(a))}</small></div></article>`;
        }).join('') + '<div class="baia is-vaga">Vaga livre</div>'.repeat(species.reduce((n, id) => n + Math.max(0, RECANTO_ANIMALS[id].max - count(id)), 0));
        const buyRows = species.map(id => {
            const d = RECANTO_ANIMALS[id], prod = productInfo(d.product);
            return `<article class="compra-bicho"><span class="balcao-pic">${foto('bicho', id)}</span><div><b>${esc(d.name)}</b><p>${prod.emoji} ${esc(prod.name)} a cada ${left(d.prodMs)}, vende por 🪙 ${price(prod.sellPrice)}. Come ${d.feed} ${RECANTO_FEED.emoji}.</p></div>
                ${count(id) >= d.max ? pronto('Sem vaga') : pagar(d.price, `recantoAnimalBuy('${id}')`, { off: s.coins < d.price })}</article>`;
        }).join('');
        const hens = count('chicken'), feed = (n, label) => pagar(RECANTO_FEED.price * n, `recantoBuyFeed(${n})`, { label, off: s.coins < RECANTO_FEED.price * n });
        const chaseRow = openHome !== 'galinheiro' ? '' : `<div class="brincar"><p><b>Pega-pega</b>${hens ? `Elas fogem pela fazenda toda. ${RECANTO_CHASE.seconds} segundos, 🪙 ${RECANTO_CHASE.prize} por galinha.` : 'Compre uma galinha para brincar.'}</p>${receber('Brincar', 'recantoChickenChaseStart()', !hens)}</div>`;
        const plural = id => `${count(id)} de ${RECANTO_ANIMALS[id].max} ${RECANTO_ANIMALS[id].name.toLowerCase()}s`;
        mostrar(el, balcao({
            place: openHome, title: esc(RECANTO_BUILDINGS[openHome].name), sub: species.map(plural).join(', '), coins: s.coins, close: 'recantoAnimalsClose()',
            body: `<div class="baias">${stalls}</div><div>${chaseRow}${buyRows}<div class="saco"><span class="pano">${invCount(s, RECANTO_FEED.key)}<small>${RECANTO_FEED.emoji}</small></span><div><p>Ração no saco</p><div class="dois">${feed(1, '1 por')}${feed(10, '10 por')}</div></div></div></div>`,
            foot: 'Dê ração e espere o produto. Um carinho por dia sobe 1 ♥. Mais ♥, mais chance de produto dourado, que vale o dobro.'
        }));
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
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'animal', target: id, name }); render(); return; }
        const s = save(), d = RECANTO_ANIMALS[id];
        s.coins -= d.price; onCoins(); sfx('buy');
        list().push({ s: id, n: name, h: 0, f: 0, p: 0, t: RECANTO_ANIMAL_TRAITS[Math.floor(Math.random() * RECANTO_ANIMAL_TRAITS.length)] });
        persist(); sync(); render();
        toast(`${d.emoji} ${name} chegou! Dê ração ${RECANTO_FEED.emoji} para ela produzir.`);
    };
    const buyFeed = n => {
        if (ctx.sharedEdit) { ctx.sharedEdit({ kind: 'purchase', action: 'feed', amount: n }); return; }
        const s = save(), cost = RECANTO_FEED.price * n;
        if (s.coins < cost) { sfx('error'); toast('Moedas insuficientes'); return; }
        s.coins -= cost; invAdd(s, RECANTO_FEED.key, n); onCoins(); sfx('buy'); persist(); render();
    };

    sync();
    return {
        colliders, sync, update, positions, applyPositions, actionAt, visitActionAt, buy, offer, buyFeed, rename, dice, saveName, back, close, render, startChickenChase, finishChickenChase: chase.finish, chaseAction: chase.action,
        get chasing() { return chase.running; },
        get chaseState() { return chase.state; },
        get open() { return !!openHome; },
        get count() { return ents.length; },
        preload: () => loadAnimalAssets().catch(() => {})
    };
}
