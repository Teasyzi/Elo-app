// Recanto do Elo · Akai Ville: os moradores vivendo o dia deles. Cada um anda de um lugar para o outro, trabalha com a ferramenta
// na mão, encontra os outros e passa a noite na fogueira. Os horários e os lugares estão em shared/recanto-vila-rotina.js, as
// falas curtas em shared/recanto-vila-papos.js e o caminho sai de vila-caminhos.js. Quem entra na vila encontra cada um onde o
// relógio manda: ninguém sai andando de onde parou da última vez.

import * as THREE from 'three';
import { RECANTO_DAY_MS } from '../../shared/recanto.js';
import { RECANTO_VILLAGERS } from '../../shared/recanto-vila.js';
import { VILA_BEDS, VILA_PLACES, villagerStep } from '../../shared/recanto-vila-rotina.js';
import { VILLAGER_FIRE_TALKS, VILLAGER_MEETINGS, VILLAGER_THOUGHTS } from '../../shared/recanto-vila-papos.js';
import { buildCharacter } from './character.js';
import { loadCharacter } from './character-gltf.js';
import { defaultRecantoLook } from './appearance.js';
import { createSpray } from './fire.js';
import { fishThing } from './fishing-water.js';
import { thing } from './things.js';
import { createPaths, gapTo } from './vila-caminhos.js';

const RUN = 2.7, SIT_TIME = 1.2, STAND_TIME = 0.8;  // m/s e segundos
const LINE_TIME = 3.5, FIRE_TURN = 25;              // segundos de cada fala; de quanto em quanto tempo começa um papo na fogueira
const THOUGHT_TURN = 14, HEAR = 7.5, READ = 13;     // pensamentos; até que distância aparecem; até onde os balões são lidos
const FISHING = { swing: 0, pitch: 52, seated: true }; // a Nami com a vara
const NEAR = 9.5, FAR = 10.5;                       // distância da câmera (m) em que troca entre o modelo inteiro e o leve
const { sin, cos, min, max, hypot, atan2, floor } = Math;
const smooth = k => { const x = min(1, max(0, k)); return x * x * (3 - 2 * x); };
const turnTo = (from, to, k) => from + atan2(sin(to - from), cos(to - from)) * min(1, k);

// ---------- Nome e balão ----------
const FONT = 'system-ui, "Segoe UI", sans-serif';
const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const sprite = (w, h, order, seeThrough) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: !seeThrough }));
    s.scale.set(w, h, 1); s.renderOrder = order;
    return s;
};
const makePlate = person => {
    const s = sprite(1.28, 0.32, 5), map = new THREE.CanvasTexture(paint(384, 96, g => {
        g.fillStyle = 'rgba(15,23,42,.78)'; g.beginPath(); g.roundRect(8, 8, 368, 80, 34); g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold 44px ${FONT}`;
        g.fillText(`${person.emoji} ${person.name}`, 192, 48);
    }));
    map.colorSpace = THREE.SRGBColorSpace; s.material.map = map;
    return s;
};
// Balão de fala: uma ou duas linhas, do tamanho do texto, com o bico para baixo.
const BUBBLE = { w: 640, h: 190, size: 40, line: 48, metres: 2.36 };
const drawBubble = (s, text) => {
    const { w, h, size, line } = BUBBLE;
    s.material.map?.dispose();
    const map = new THREE.CanvasTexture(paint(w, h, g => {
        g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const words = text.split(' '), wide = t => g.measureText(t).width;
        let lines = [text];
        if (wide(text) > 400) { // quebra onde as duas linhas ficam mais parecidas
            const cut = words.slice(1).map((_, i) => i + 1).sort((a, b) => max(wide(words.slice(0, a).join(' ')), wide(words.slice(a).join(' '))) - max(wide(words.slice(0, b).join(' ')), wide(words.slice(b).join(' '))))[0];
            lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
        }
        const bw = min(w - 12, max(...lines.map(wide)) + 56), bh = lines.length * line + 30, x = (w - bw) / 2, y = h - 26 - bh;
        g.fillStyle = '#fffdf8'; g.strokeStyle = 'rgba(58,36,28,.28)'; g.lineWidth = 4; g.lineJoin = 'round';
        g.beginPath(); g.roundRect(x, y, bw, bh, 32); g.stroke();
        g.beginPath(); g.moveTo(w / 2 - 17, y + bh - 3); g.lineTo(w / 2, h - 5); g.lineTo(w / 2 + 17, y + bh - 3); g.stroke(); g.fill();
        g.beginPath(); g.roundRect(x, y, bw, bh, 32); g.fill();
        g.fillStyle = '#3a241c'; lines.forEach((t, i) => g.fillText(t, w / 2, y + bh / 2 + (i - (lines.length - 1) / 2) * line + 2, w - 40));
    }));
    map.colorSpace = THREE.SRGBColorSpace; s.material.map = map; s.material.needsUpdate = true;
};

// ---------- O que cada tarefa faz ----------
// Uma sequência que se repete: [segundos, o que começa a fazer]. Sem ação, só fica parado.
const can = n => n.act('Water', { speed: 1.5, from: 0.3, upTo: 3.4, prop: 'can' });
const still = n => n.character.rest?.(true); // para, com a ferramenta na mão
const TASKS = {
    water: [[2.5, can], [1.1], [2.5, can], [2.6]],
    pick: [[1.9, n => n.act('Harvest', { speed: 1.5, prop: 'sickle' })], [1.7], [1.9, n => n.act('Harvest', { speed: 1.5, prop: 'sickle' })], [3]],
    sell: [[4], [2.9, n => n.act('Talk')], [5], [1.6, n => n.act('Interact')], [6]],
    visit: [[14], [60]],
    bake: [[1.6, n => n.act('Interact')], [2.4], [1.4, n => n.act('Open')], [3.2], [1.6, n => n.act('Interact')], [5]],
    wait: [[60]],
    fish: [[60]],
    watch: [[60]],
    hammer: [[6.8, n => n.act('Hammer', { prop: 'hammer', left: 'tongs', loop: true })], [2.6, still]],
    sweep: [[6, n => n.act('Sweep', { prop: 'broom', loop: true })], [2, still]],
    fold: [[60, n => n.act('FoldArms', { loop: true })]],
    stoke: [[0.9, n => n.act('PickUp')], [1.6, n => n.act('Interact')], [9, n => n.act('FoldArms', { loop: true })]],
    sit: [[60]]
};
// Efeito da tarefa: [animação, em que momento dela, o que acontece].
const HITS = { hammer: ['Hammer', [0.5], 'spark'], sweep: ['Sweep', [0.35, 1.1], 'dust'], stoke: ['Interact', [0.7], 'ember'] };

// ctx: o da vila · origin: centro da vila no mapa · talks(): a conversa aberta com quem joga
export function createVillagers({ ctx, group, origin, talks }) {
    const list = RECANTO_VILLAGERS.map(person => ({ person, id: person.id, character: null, x: 0, y: 0, z: 0, yaw: 0, sit: 0, side: 0, wait: 0, beat: 0, left: 0, hit: 0, phase: '' }));
    const of = id => list.find(n => n.id === id);
    const V = new THREE.Vector3();
    let paths = null, walls = [], spray = null, loading = false, disposed = false, placed = false, eye = null;

    // ---------- Vara da Nami: boia e linha ----------
    const LINE = 12, cord = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE * 3), 3));
    const line = new THREE.Line(cord, new THREE.LineBasicMaterial({ color: '#f7f3e8', transparent: true, opacity: 0.85 }));
    line.frustumCulled = false; line.visible = false; line.userData.seeThrough = true;
    let float = null;
    const fishLine = (n, time) => {
        const on = n.phase === 'do' && n.task === 'fish' && !n.fish && n.character?.rodTip?.(V);
        line.visible = !!on; if (float) float.visible = !!on;
        if (!on) return;
        const [bx, bz] = n.place.face, tug = max(0, sin(time * 0.42) - 0.93) * 9, by = sin(time * 2.1) * 0.02 - tug * 0.1, at = cord.attributes.position;
        float.position.set(bx, by, bz);
        group.worldToLocal(V);
        for (let i = 0; i < LINE; i++) { const t = i / (LINE - 1); at.setXYZ(i, V.x + (bx - V.x) * t, V.y + (by + 0.2 - V.y) * t - 0.34 * t * (1 - t) * (1 - tug * 0.6), V.z + (bz - V.z) * t); }
        at.needsUpdate = true;
        n.character.rod({ swing: tug * 8, pitch: 27 + sin(time * 1.5) * 1.4 + tug * 12, seated: !!n.place.seat });
    };

    // ---------- Andar, chegar e trabalhar ----------
    const speedOf = n => (n.step[3]?.run ? RUN : n.person.walkSpeed);
    const faceOf = p => atan2(p.face[0] - p.at[0], p.face[1] - p.at[1]);
    const go = (n, step, from) => {
        Object.assign(n, { step, place: VILA_PLACES[step[1]], task: step[2], phase: 'walk', s: 0, side: 0, beat: 0, left: 0, wait: 0 });
        n.route = paths.route(from, n.place.at);
        const { carry = null } = step[3] || {};
        n.character?.rest?.(); n.character?.carry?.(carry);
        n.character?.rod?.(n.task === 'fish' ? FISHING : null);
        n.load = carry;
    };
    const drop = n => { if (n.load) { n.load = null; n.character?.carry?.(null); } };
    const arrive = (n, now) => {
        n.phase = n.place.seat ? 'sit' : 'do'; n.since = now; n.beat = 0; n.left = 0;
        if (n.task !== 'visit') drop(n); // quem visita só entrega na conversa
        if (n.place.seat) n.character?.sit?.(true);
    };
    const put = (n, now) => {
        const { index, step, before, ago } = villagerStep(n.id, now);
        if (n.character?.sitting) { n.character.sit(false); n.character.rest?.(); }
        n.index = index; n.sit = 0; n.side = 0;
        go(n, step, VILA_PLACES[before[1]].at);
        n.s = speedOf(n) * ago;
        if (n.s < n.route.length) { const [x, z] = n.route.at(n.s), [ax, az] = n.route.at(n.s + 0.3); n.yaw = atan2(ax - x, az - z); return; }
        n.s = n.route.length; arrive(n, 0); n.yaw = faceOf(n.place); n.left = 0.4 + list.indexOf(n) * 0.7;
        if (n.task === 'visit') { drop(n); n.beat = 2; n.left = 60; } // já entregou: não começa de novo a visita que passou
        if (n.place.seat) { n.phase = 'do'; n.sit = 1; n.character?.rest?.(); }
    };

    const spout = (n, dt) => { // água saindo do regador, no meio do gesto
        const t = n.character.shotTime?.('Water') ?? -1;
        if (t < 1 || t > 2.9 || (n.drip = (n.drip || 0) - dt) > 0) return;
        n.drip = 0.035;
        // O bico do regador fica um tico à direita da mão.
        for (let i = 0; i < 3; i++) spray.emit('water', n.x + sin(n.yaw) * 0.5 - cos(n.yaw) * 0.06, 0.47, n.z + cos(n.yaw) * 0.5 + sin(n.yaw) * 0.06, sin(n.yaw), cos(n.yaw));
    };
    const work = (n, dt, far) => {
        const c = n.character, beats = TASKS[n.task];
        if ((n.left -= dt) <= 0) { const [time, start] = beats[n.beat % beats.length]; n.beat++; n.left = time; start?.(n); n.hit = 0; }
        if (n.task === 'water') spout(n, dt);
        if (n.task === 'visit' && n.beat > 1) drop(n); // não deu para conversar hoje: deixa o que trouxe
        const [clip, times, effect] = HITS[n.task] || [];
        if (!clip) return;
        const t = c.shotTime?.(clip) ?? -1;
        if (t < 0) { n.hit = 0; return; }
        if (t < n.hit - 0.3) n.hit = 0; // a animação recomeçou
        const next = times.find(at => at > n.hit && t >= at);
        if (!next) return;
        n.hit = next;
        const ahead = (d, side = 0) => [n.x + sin(n.yaw) * d + cos(n.yaw) * side, n.z + cos(n.yaw) * d - sin(n.yaw) * side];
        if (effect === 'spark') { const [x, z] = ahead(0.62, -0.04); for (let i = 0; i < 14; i++) spray.emit('spark', x, 0.87, z); ctx.sfx('clang', { volume: max(0, 1 - far / 13) ** 1.6 }); }
        if (effect === 'dust') { const [x, z] = ahead(0.6, next < 1 ? 0.25 : -0.25); for (let i = 0; i < 5; i++) spray.emit('dust', x, 0.05, z); ctx.sfx('sweep', { volume: max(0, 1 - far / 8) ** 1.5 }); }
        if (effect === 'ember') for (let i = 0; i < 16; i++) spray.emit('spark', 0, 0.55, 2);
    };

    // ---------- Balões ----------
    const say = (n, text, seconds) => {
        if (!n.tag) return;
        if (!n.bubble) { n.bubble = sprite(BUBBLE.metres, BUBBLE.metres * BUBBLE.h / BUBBLE.w, 7, true); n.bubble.center.set(0.5, 0); n.bubble.position.y = 0.2; n.tag.add(n.bubble); }
        drawBubble(n.bubble, text); Object.assign(n, { said: text, talk: seconds, pop: 0 });
    };
    const hush = n => { n.talk = 0; if (n.bubble) n.bubble.visible = false; };
    // Gesto de quem fala, sem largar o que tem na mão nem levantar do banco.
    const busyHands = n => !!n.load || !!n.fish || n.task === 'fish' && n.phase === 'do';
    const gesture = (n, kind) => {
        const c = n.character; if (!c) return;
        if (busyHands(n) || c.sitting) { if (kind === 'happy' || kind === 'yes' || kind === 'wave') c.face?.express?.('happy', 1.6); if (!kind && c.sitting && !busyHands(n) && c.has?.('SitTalk')) c.act('SitTalk', { upTo: 2.2 }); return; }
        if (kind) c.setMood?.(kind); else if (c.has?.('Talk')) c.act('Talk', { upTo: 1.6 + Math.random() });
    };

    // Mostra nas mãos o peixe que ganhou: { model, cm }. null: guarda e volta ao que estava segurando.
    const hold = (n, fish) => {
        const c = n.character; if (!c) return;
        if (n.fish) { group.remove(n.fish); n.fish = null; c.carry?.(n.load || null); if (n.task === 'fish') c.rod?.(FISHING); }
        if (!fish) return;
        c.rest?.(); c.rod?.(null); c.carry?.({ empty: true });
        n.fish = fishThing(fish.model, fish.cm, group); n.fish.visible = false;
    };
    const holdFish = n => {
        if (!n.character.hands?.(V)) V.set(n.x + origin.x + sin(n.yaw) * 0.3, n.y + 0.9, n.z + origin.z + cos(n.yaw) * 0.3);
        group.worldToLocal(V);
        n.fish.position.set(V.x + sin(n.yaw) * 0.11, V.y + 0.04, V.z + cos(n.yaw) * 0.11);
        n.fish.rotation.y = n.yaw + n.fish.userData.face; n.fish.visible = true;
    };

    // ---------- Encontros, fogueira e pensamentos ----------
    const met = new Map();
    let scene = null, fireSaid = '', thought = -1;
    const at = (n, name) => n.phase === 'do' && n.step[1] === name && n.sit === (n.place.seat ? 1 : 0);
    const endScene = () => {
        if (!scene) return;
        const { pair, gift } = scene; scene = null;
        pair.forEach(n => { hush(n); n.left = 0; n.beat = n.task === 'visit' ? 2 : 0; if (n.load && n.task !== 'visit' && n.load === gift) drop(n); });
        pair.forEach(n => { if (n.task === 'visit') drop(n); });
    };
    const runScene = dt => {
        const { lines, pair, gives } = scene;
        if (pair.some(n => n === talks()?.npc || n.phase !== 'do')) { endScene(); return; }
        if ((scene.t -= dt) > 0) return;
        if (++scene.k >= lines.length) { endScene(); return; }
        const [who, text] = lines[scene.k], n = of(who), other = pair.find(p => p !== n);
        if (gives && scene.k === 1 && pair[0].load) { scene.gift = pair[0].load; drop(pair[0]); pair[1].load = scene.gift; pair[1].character.carry?.(scene.gift); ctx.sfx('select'); }
        scene.t = LINE_TIME; hush(other); say(n, text, LINE_TIME - 0.15); gesture(n);
    };
    const meetings = now => {
        const day = floor(now / RECANTO_DAY_MS);
        for (const m of VILLAGER_MEETINGS) {
            const pair = m.who.map(of);
            if (met.get(m.id) === day || !pair.every((n, i) => n.character && at(n, m.at[i]) && n !== talks()?.npc)) continue;
            met.set(m.id, day);
            pair.forEach(n => n.character.rest?.());
            scene = { pair, lines: m.talks[day % m.talks.length], gives: m.gives, k: -1, t: 0.7 };
            return;
        }
    };
    const fireside = now => {
        const T = now / 1000, turn = floor(T / FIRE_TURN), t = T - turn * FIRE_TURN, k = floor(t / LINE_TIME), talk = VILLAGER_FIRE_TALKS[turn % VILLAGER_FIRE_TALKS.length];
        if (k >= talk.length || fireSaid === `${turn}:${k}` || t - k * LINE_TIME > 0.6) return false;
        const cast = [...new Set(talk.map(([who]) => who))].map(of);
        if (!cast.every(n => n.character && n.step[1].startsWith('fire') && n.sit === 1 && n !== talks()?.npc)) return false;
        fireSaid = `${turn}:${k}`;
        const n = of(talk[k][0]); cast.forEach(hush); say(n, talk[k][1], LINE_TIME - 0.15); gesture(n);
        return true;
    };
    const ponder = (now, far) => {
        const turn = floor(now / 1000 / THOUGHT_TURN);
        if (turn === thought || talks()?.npc) return;
        thought = turn;
        const near = list.filter(n => n.character && n.phase === 'do' && !(n.talk > 0) && !n.step[1].startsWith('fire') && VILLAGER_THOUGHTS[n.id][n.task] && far(n) < HEAR && !scene?.pair.includes(n)).sort((a, b) => far(a) - far(b))[0];
        if (near) { const lines = VILLAGER_THOUGHTS[near.id][near.task]; say(near, lines[turn % lines.length], 3.6); }
    };

    // ---------- Um quadro de cada morador ----------
    const step = (n, dt, now, player, far) => {
        const c = n.character, eye = ctx.eye(), away = hypot(eye.x - origin.x - n.x, eye.y, eye.z - origin.z - n.z);
        if (n.far ? away < NEAR : away > FAR) c.setFar?.(n.far = !n.far);
        const p = n === talks()?.npc ? talks().player : null, seat = c.sit && n.place.seat, inScene = scene?.pair.includes(n);
        let moving = false, speed = 0, want = null;
        if (p) {
            // Na conversa com quem joga: para, larga a ferramenta e vira. Sentada ou pescando, fica como está.
            if (!n.heard) { n.heard = true; hush(n); if (!busyHands(n) && !c.sitting) c.rest?.(); }
            const you = atan2(p.x - origin.x - n.x, p.z - origin.z - n.z), lens = atan2(eye.x - origin.x - n.x, eye.z - origin.z - n.z);
            if (!c.sitting && n.fish) want = turnTo(you, lens, 0.6); // mostra o peixe para quem está vendo
            else if (!c.sitting) want = n.task !== 'fish' ? you : n.phase === 'do' ? faceOf(n.place) : null;
            n.left = 0.5; n.beat = 0;
        } else {
            n.heard = false;
            const due = villagerStep(n.id, now);
            if (due.index !== n.index && !inScene) {
                // Mudou a hora: levanta, guarda a ferramenta e vai.
                if (n.phase === 'do' || n.phase === 'sit') { n.phase = seat ? 'stand' : 'go'; c.rest?.(); if (seat) c.sit?.(false); }
                if (n.phase === 'go' || n.phase === 'walk' || (n.phase === 'stand' && n.sit <= 0)) { n.index = due.index; go(n, due.step, [n.x, n.z]); }
            }
            if (n.phase === 'walk') {
                // Gente no caminho: espera um pouco e depois passa pelo lado.
                const dx = player.x - origin.x - n.x, dz = player.z - origin.z - n.z, d = hypot(dx, dz), ahead = (dx * sin(n.yaw) + dz * cos(n.yaw)) / (d || 1);
                n.wait = d < 0.95 && ahead > 0.4 ? n.wait + dt : max(0, n.wait - dt * 0.5);
                const stop = n.wait > 0.01 && n.wait < 3 && d < 0.95 && ahead > 0.4;
                speed = stop ? 0 : speedOf(n) * min(1, max(0.45, (n.route.length - n.s) / 0.7)); moving = speed > 0;
                n.s = min(n.route.length, n.s + speed * dt);
                const [ax, az] = n.route.at(min(n.route.length, n.s + 0.35)), [x, z] = n.route.at(n.s);
                want = hypot(ax - x, az - z) > 0.03 ? atan2(ax - x, az - z) : faceOf(n.place);
                const crowd = n.wait >= 3 || list.some(o => o !== n && o.character && hypot(o.x - n.x, o.z - n.z) < 1.3);
                n.side += ((crowd && n.route.length - n.s > 1 && n.s > 1 ? 0.34 : 0) - n.side) * min(1, dt * 3);
                if (n.s >= n.route.length - 0.01) arrive(n, now);
            } else if (n.phase === 'do') {
                const other = inScene && scene.pair.find(o => o !== n);
                want = other && !seat ? atan2(other.x - n.x, other.z - n.z) : faceOf(n.place);
                if (!inScene) work(n, dt, far);
                // Cumprimenta quem chega perto, uma vez por passagem.
                if (far > 5) n.greeted = false;
                else if (far < 3 && !n.greeted && !inScene && (n.task === 'sell' || n.task === 'wait' || n.task === 'sweep')) { n.greeted = true; n.left = 2.4; n.beat = 0; gesture(n, 'wave'); }
            }
        }
        // Sentar e levantar: o corpo vai da frente do banco até o assento junto com a animação.
        if (n.phase === 'sit' || n.phase === 'stand') {
            n.sit = min(1, max(0, n.sit + dt / (n.phase === 'sit' ? SIT_TIME : -STAND_TIME)));
            want = faceOf({ at: seat, face: n.place.face });
            if (n.phase === 'sit' && n.sit >= 1) n.phase = 'do';
        }
        const [rx, rz] = n.phase === 'walk' ? n.route.at(n.s) : n.place.at, k = smooth(n.sit), pose = seat && c.sitPose, size = n.person.size;
        if (seat && n.sit > 0) want = faceOf({ at: seat, face: n.place.face });
        if (want !== null) n.yaw = turnTo(n.yaw, want, dt * (p ? 8 : n.sit > 0 ? 7 : 5.5));
        const back = pose ? pose.back * size : 0, sx = seat ? seat[0] + sin(n.yaw) * back : rx, sz = seat ? seat[1] + cos(n.yaw) * back : rz;
        n.x = rx + (sx - rx) * k + cos(n.yaw) * -n.side; n.z = rz + (sz - rz) * k + sin(n.yaw) * n.side;
        if (n.phase !== 'walk') n.side *= max(0, 1 - dt * 4);
        n.y = seat && pose ? (seat[2] - pose.height * size) * k : 0;
        c.group.rotation.y = n.yaw; c.group.position.set(n.x, n.y, n.z);
        const run = speed > 2;
        c.update(dt, moving, moving ? (run ? 1 : min(1, speed / 1.5)) : 0, { gait: run ? 'run' : 'walk', speed, airborne: false });
        if (n.fish) holdFish(n);
        // Nome, sinal e balão acompanham a cabeça de quem senta.
        n.tag.position.y = 2.03 + n.person.tall - 0.44 * k;
        if (n.talk > 0) { n.talk -= dt; n.pop = min(1, (n.pop || 0) + dt * 7); const s = 0.6 + 0.4 * smooth(n.pop); n.bubble.scale.set(BUBBLE.metres * s, BUBBLE.metres * BUBBLE.h / BUBBLE.w * s, 1); n.bubble.visible = n.talk > 0 && far < READ; } else if (n.bubble) n.bubble.visible = false;
    };

    const update = (dt, { active, time, player }) => {
        if (!paths) return;
        list.forEach(n => { if (n.character) n.character.group.visible = active; });
        if (!active) { placed = false; line.visible = false; if (float) float.visible = false; return; }
        const now = ctx.clockNow(), far = n => hypot(player.x - origin.x - n.x, player.z - origin.z - n.z);
        if (!placed) { placed = true; scene = null; list.forEach(n => { n.ready = false; hush(n); }); }
        list.forEach(n => { if (n.character && !n.ready) { n.ready = true; put(n, now); } });
        if (scene) runScene(dt); else meetings(now);
        if (!fireside(now)) ponder(now, far);
        list.forEach(n => { if (n.character) step(n, dt, now, player, far(n)); });
        const nami = of('nami'); if (nami.character) fishLine(nami, time);
        spray.update(dt);
    };

    // ---------- Carregar ----------
    const load = () => {
        if (loading) return;
        loading = true;
        const queue = [...list];
        const one = async n => {
            const look = { ...defaultRecantoLook(), ...n.person.look };
            let character;
            try { character = await loadCharacter(look); } catch (error) { console.warn(`Recanto: modelo de ${n.person.name} indisponível`, error); character = buildCharacter(look); }
            if (!character) return;
            if (disposed) { character.dispose(); return; }
            n.act = character.act || (() => 0);
            character.group.scale.setScalar(n.person.size); character.group.visible = false;
            n.tag = new THREE.Group(); n.tag.add(n.plate = makePlate(n.person)); character.group.add(n.tag); group.add(character.group);
            n.character = character;
            character.lighten?.().then(() => { n.far = false; }).catch(error => console.warn('Recanto: morador sem versão leve', error));
        };
        const worker = async () => { while (queue.length && !disposed) await one(queue.shift()); };
        // Dois por vez: cinco pessoas chegando juntas causavam um engasgo no notebook.
        Promise.all([worker(), worker()]).finally(() => { loading = false; });
    };

    return {
        list, load, update, gesture, hold,
        // Depois que a praça está pronta: canteiros, toco da pescaria e a grade dos caminhos.
        build({ colliders, half, road }) {
            VILA_BEDS.forEach(([x, z], k) => {
                [[-0.3, 0.14], [0.32, 0.1], [0.02, -0.3]].forEach(([dx, dz], i) => thing('FlowerTub', { x: x + dx, z: z + dz, rotY: i * 1.9 + k, group }));
                colliders.push({ type: 'circle', x: origin.x + x, z: origin.z + z, r: 0.58 });
            });
            const [sx, sz, sy] = VILA_PLACES.lake.seat;
            thing('Stump', { x: sx, z: sz, scale: sy / 0.43, group });
            float = thing('FishFloat', { group, seeThrough: true }); float.visible = false;
            spray = createSpray(group); group.add(line);
            const here = colliders.map(c => ('minX' in c ? { ...c, minX: c.minX - origin.x, maxX: c.maxX - origin.x, minZ: c.minZ - origin.z, maxZ: c.maxZ - origin.z } : { ...c, x: c.x - origin.x, z: c.z - origin.z }));
            walls = here.filter(c => c.tall);
            paths = createPaths({ colliders: here, half, road });
            load();
        },
        replace() { placed = false; }, // entrou na vila: cada um volta para onde a hora manda
        // Quem está perto o bastante para falar. passing: inclui quem só está andando.
        near(player, passing) {
            const far = n => hypot(player.x - origin.x - n.x, player.z - origin.z - n.z);
            return list.filter(n => n.character?.group.visible && (passing || n.phase !== 'walk') && far(n) < (n.phase !== 'walk' && n.place.reach || 1.5)).sort((a, b) => far(a) - far(b))[0];
        },
        // Quantos metros a vista vai livre de a até b: parede, árvore ou outro morador no meio encurtam. O balcão da feira não
        // conta para quem fala por cima dele, só os postes dele.
        sight(a, b, npc) {
            const far = hypot(b.x - a.x, b.z - a.z), counter = npc.place.reach, stall = counter && npc.route.at(npc.route.length), yaw = faceOf(npc.place);
            const posts = counter ? [[0.79, -1.25], [0.79, 1.25], [1.91, -1.25], [1.91, 1.25]].map(([d, s]) => [stall[0] + sin(yaw) * d + cos(yaw) * s, stall[1] + cos(yaw) * d - sin(yaw) * s]) : [];
            for (let d = 0.2; d < far; d += 0.12) {
                const px = a.x + (b.x - a.x) * d / far, pz = a.z + (b.z - a.z) * d / far;
                if (posts.some(([x, z]) => hypot(x - px, z - pz) < 0.2) || (!counter && walls.some(c => gapTo(c, px, pz) < 0.12)) || list.some(n => n !== npc && n.character && hypot(n.x - px, n.z - pz) < 0.45)) return d;
            }
            return far;
        },
        circles: () => list.filter(n => n.character?.group.visible).map(n => ({ type: 'circle', x: origin.x + n.x, z: origin.z + n.z, r: 0.34 })),
        get scene() { return scene; },
        dispose() {
            disposed = true; spray?.dispose(); cord.dispose(); line.material.dispose();
            list.forEach(n => {
                if (!n.character) return;
                n.character.group.traverse(o => { if (o.isSprite) { o.material?.map?.dispose(); o.material?.dispose(); } });
                n.character.dispose(); group.remove(n.character.group);
            });
        }
    };
}
