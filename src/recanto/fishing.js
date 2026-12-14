// Recanto do Elo · pesca no lago da fazenda e no da vila, sem janela: do píer ou da margem, virado para a água.
// Uma vez no botão lança a boia. Ela espera na água; um rastro de bolhas vem chegando; a boia afunda: é a hora de apertar
// de novo e puxar. Puxar antes recolhe a linha vazia. Quem deixa passar continua com a boia na água, esperando outro.
// No inverno o lago congela: a boia abre um buraco no gelo.
// Os modelos (vara, boia, peixes) vêm de scripts/blender/tools.py. O que se pesca está em shared/recanto-fishing.js.

import * as THREE from 'three';
import { RECANTO_FISHING, castSpot, inWater as inside, pickCatch } from '../../shared/recanto-fishing.js';
import { snowLevel } from './painted.js';
import { thing } from './things.js';

const SURFACE = 0.045;                 // altura da água (um pouco acima, para bolhas e sombra não piscarem)
const SHORE = 1.35, SNAP = 6.5;        // distância da margem para pescar; distância em que a linha se recolhe sozinha
const REST = 28, FLOAT_TOP = 0.2;
const sizeOf = got => 1.5 + got.grow * 0.5; // o prêmio aparece maior do que é, para ser visto de longe
const { PI, sin, cos, min, max, hypot, random } = Math;
const smooth = k => { const x = min(1, max(0, k)); return x * x * (3 - 2 * x); };
const between = ([a, b]) => a + random() * (b - a);

const picture = (size, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
};
const flat = (map, size, order) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    m.visible = false; m.renderOrder = order; m.userData.glass = true;
    return m;
};

// ctx: { scene, player, waters: [{ x, z, rx, rz, deck(p), here() }], sfx, fx, burst, toast, night(), paused(), allowed(), pay(base), left(), coins() }
export function createFishing(ctx) {
    const { scene, player, sfx, fx, burst, toast } = ctx;
    const group = new THREE.Group(); scene.add(group);
    const tip = new THREE.Vector3(), from = new THREE.Vector3(), hand = new THREE.Vector3();
    let run = null, hinted = false;

    // ---------- Boia, linha, bolhas e buraco no gelo ----------
    const float = thing('FishFloat', { group, seeThrough: true }); float.visible = false;
    const LINE = 16, cord = new Float32Array(LINE * 3), geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(cord, 3));
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: '#f7f3e8', transparent: true, opacity: 0.9 })); line.frustumCulled = false; line.visible = false; line.userData.seeThrough = true; group.add(line);
    const ringMap = picture(64, (g, s) => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.beginPath(); g.arc(s / 2, s / 2, s * 0.38, 0, PI * 2); g.stroke(); g.strokeStyle = 'rgba(40,110,140,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(s / 2, s / 2, s * 0.43, 0, PI * 2); g.stroke(); });
    const dropMap = picture(32, (g, s) => { const l = g.createRadialGradient(s * 0.42, s * 0.4, 1, s / 2, s / 2, s * 0.46); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(0.7, 'rgba(235,250,255,.85)'); l.addColorStop(1, 'rgba(120,190,215,0)'); g.fillStyle = l; g.fillRect(0, 0, s, s); });
    const shadowMap = picture(128, (g, s) => { g.filter = 'blur(3px)'; g.fillStyle = 'rgba(8,40,62,.75)'; g.beginPath(); g.ellipse(s * 0.5, s * 0.56, s * 0.11, s * 0.27, 0, 0, PI * 2); g.fill(); g.beginPath(); g.moveTo(s * 0.5, s * 0.34); g.lineTo(s * 0.36, s * 0.12); g.lineTo(s * 0.5, s * 0.19); g.lineTo(s * 0.64, s * 0.12); g.closePath(); g.fill(); });
    const holeMap = picture(256, (g, s) => {
        const blob = (r, wob, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2, q = s * r * (1 + wob * (sin(a * 3 + 1) + 0.6 * sin(a * 7))); g[i ? 'lineTo' : 'moveTo'](s / 2 + cos(a) * q, s / 2 + sin(a) * q); } g.fill(); };
        g.filter = 'blur(5px)'; blob(0.43, 0.04, 'rgba(255,255,255,.9)'); g.filter = 'none'; blob(0.36, 0.045, '#e9f6fc'); blob(0.33, 0.045, '#1d5f80'); g.filter = 'blur(7px)'; blob(0.24, 0.04, '#0c3550'); g.filter = 'none';
    });
    const hole = flat(holeMap, 1.5, 0); hole.position.y = SURFACE - 0.006; group.add(hole);
    const shadow = flat(shadowMap, 1.1, 1); shadow.position.y = SURFACE; group.add(shadow);
    const marks = Array.from({ length: 26 }, (_, i) => { const m = flat(i < 8 ? ringMap : dropMap, 1, 2); m.position.y = SURFACE + 0.004; group.add(m); return { m, t: 0, life: 0, grow: 1, size: 1, ring: i < 8 }; });
    let nextRing = 0, nextDrop = 8;
    const mark = (x, z, { ring = false, size = 0.2, life = 0.7, grow = 1.6 } = {}) => {
        const i = ring ? (nextRing = (nextRing + 1) % 8) : (nextDrop = 8 + (nextDrop - 7) % 18), q = marks[i];
        Object.assign(q, { t: 0, life, grow, size }); q.m.position.x = x; q.m.position.z = z; q.m.visible = true;
    };
    const splash = (at, big) => { mark(at.x, at.z, { ring: true, size: 0.35, life: 0.9, grow: big ? 4 : 2.8 }); if (big) mark(at.x, at.z, { ring: true, size: 0.2, life: 0.6, grow: 4 }); burst(at, 'splash', 0.06); };
    const clear = () => { float.visible = line.visible = hole.visible = shadow.visible = false; if (run?.object) group.remove(run.object); };

    // ---------- Lugar ----------
    const near = () => {
        if (!ctx.allowed() || !player.char?.rod) return null;
        return ctx.waters.find(w => {
            if (!w.here()) return false;
            if (w.deck?.(player)) return true;
            const dx = w.x - player.x, dz = w.z - player.z, d = hypot(dx, dz) || 1;
            return (inside(w, player.x, player.z) - 1) * min(w.rx, w.rz) < SHORE && (dx * player.dir.x + dz * player.dir.z) / d > 0.2;
        }) || null;
    };

    // ---------- Passos ----------
    const go = (phase, more) => { Object.assign(run, { phase, t: 0 }, more); };
    const cast = () => {
        const water = near(); if (!water) return;
        const spot = castSpot(water, player.x, player.z, Math.atan2(player.dir.x, player.dir.z));
        if (!spot) { sfx('error'); toast('Vire para a água'); return; }
        clear();
        const dx = spot.x - player.x, dz = spot.z - player.z, d = hypot(dx, dz); player.dir.set(dx / d, 0, dz / d);
        run = { water, bob: new THREE.Vector3(spot.x, 0, spot.z), spot, air: 0.45 + d * 0.07, thrown: false };
        line.material.color.set(snowLevel.value > 0.5 ? '#5a6b7c' : '#f7f3e8'); // no gelo claro, linha escura
        go('cast'); sfx('whoosh');
        if (!hinted) { hinted = true; toast(ctx.left() ? 'Espere a boia afundar e puxe na hora' : 'Você já ganhou as moedas de hoje. Agora é por diversão!'); }
    };
    const settle = range => go('wait', { at: between(range), blip: 0.6 + random() });
    const pull = () => {
        if (!run || ['pull', 'show', 'ready'].includes(run.phase)) return;
        if (run.phase === 'cast' && !run.thrown) return;
        const got = run.phase === 'bite' ? pickCatch(ctx.night(), random, ctx.together?.()) : null;
        shadow.visible = false;
        if (got) { run.object = thing(got.model, { group, seeThrough: true, scale: sizeOf(got) }); splash(run.bob, true); sfx('splash'); } else if (run.bob.y < 0.3) { splash(run.bob, false); sfx('plop'); }
        from.copy(run.bob); from.y = max(0, from.y);
        go('pull', { got });
    };
    const land = () => {
        const { got } = run, paid = ctx.pay(got.prize);
        const what = got.cm ? `${got.name}, ${got.cm} cm` : got.name, at = { x: player.x, z: player.z };
        fx.float(at, what, 'crop', { y: 2.75 });
        if (paid) { fx.float(at, `+${paid} 🪙`, 'coin', { y: 2.4, delay: 0.25 }); fx.fly(at, '🪙', ctx.coins, { y: 1.5, delay: 0.5 }); }
        burst(at, 'harvest', 1.2); player.char?.setMood?.('happy');
        go('show');
    };
    const stow = () => { clear(); run = null; player.char?.rod?.(null); };

    const aim = { swing: 0, pitch: REST };
    const update = (dt, time) => {
        marks.forEach(q => { if (!q.m.visible) return; q.t += dt / q.life; if (q.t >= 1) { q.m.visible = false; return; } q.m.scale.setScalar(q.size * (1 + (q.grow - 1) * q.t)); q.m.material.opacity = (q.ring ? 0.85 : 0.95) * (1 - q.t) ** (q.ring ? 1 : 0.6); });
        if (!run) return;
        if (!ctx.allowed() || !run.water.here() || !player.char?.rod) { stow(); return; }
        if (ctx.paused()) return;
        run.t += dt;
        const { phase, t, bob } = run, out = ['wait', 'trail', 'bite'].includes(phase);
        let swing = 0, pitch = REST + sin(time * 1.7) * 1.2;

        if (phase === 'cast') {
            // Leva a vara para trás e chicoteia: a boia sai da ponta no meio do golpe.
            if (t < 0.32) { const k = smooth(t / 0.32); swing = -62 * k; pitch = REST + 92 * k; } else { const k = smooth((t - 0.32) / 0.16), back = smooth((t - 0.48) / 0.35); swing = -62 + 74 * k - 12 * back; pitch = REST + 92 - 106 * k + 14 * back; }
            if (t > 0.42 && !run.thrown) { run.thrown = true; player.char.rodTip(from); float.visible = line.visible = true; }
            if (run.thrown) {
                const k = min(1, (t - 0.42) / run.air);
                bob.set(from.x + (run.spot.x - from.x) * k, from.y * (1 - k) + 1.1 * 4 * k * (1 - k) * 0.55, from.z + (run.spot.z - from.z) * k);
                if (k >= 1) { bob.y = 0; const ice = snowLevel.value > 0.5; hole.visible = ice; hole.position.x = bob.x; hole.position.z = bob.z; if (ice) { burst(bob, 'snow', 0.08); sfx('ice'); } splash(bob, false); sfx('plop'); settle(RECANTO_FISHING.wait); }
            }
        } else if (phase === 'wait') {
            bob.y = sin(time * 2.3) * 0.02;
            if ((run.blip -= dt) < 0) { // de vez em quando algo se mexe por perto
                run.blip = 0.9 + random() * 1.8; const a = random() * PI * 2, r = hole.visible ? 0.25 : 0.6 + random() * 1.4, x = bob.x + cos(a) * r, z = bob.z + sin(a) * r;
                if (inside(run.water, x, z) < 0.9) mark(x, z, { ring: !hole.visible, size: hole.visible ? 0.09 : 0.14, life: 1.1, grow: 2.4 });
            }
            if (t > run.at) {
                let a = random() * PI * 2; for (let k = 0; k < 12 && inside(run.water, bob.x + cos(a) * 2.3, bob.z + sin(a) * 2.3) > 0.88; k++) a += 0.55;
                go('trail', { time: between(RECANTO_FISHING.trail), sx: bob.x + cos(a) * 2.3, sz: bob.z + sin(a) * 2.3, wave: random() * 6, drip: 0 }); shadow.visible = true;
            }
        } else if (phase === 'trail') {
            // O rastro serpenteia até a boia, com a sombra do peixe na frente.
            bob.y = sin(time * 2.3) * 0.02;
            const at = k => { const dx = bob.x - run.sx, dz = bob.z - run.sz, l = hypot(dx, dz) || 1, w = sin(k * 9 + run.wave) * 0.34 * (1 - k); return [run.sx + dx * k - dz / l * w, run.sz + dz * k + dx / l * w]; };
            const k = min(1, t / run.time), e = k * k * (1.6 - 0.6 * k), [x, z] = at(e), [nx, nz] = at(min(1, e + 0.03));
            shadow.position.x = x; shadow.position.z = z; shadow.rotation.y = Math.atan2(nx - x, nz - z); shadow.material.opacity = min(1, k * 4);
            if ((run.drip -= dt) < 0) { run.drip = 0.055; mark(x + (random() - 0.5) * 0.14, z + (random() - 0.5) * 0.14, { size: 0.1 + random() * 0.12, life: 0.75, grow: 1.5 }); if (random() < 0.2) mark(x, z, { ring: true, size: 0.18, life: 0.6, grow: 2 }); }
            if (k >= 1) { splash(bob, true); sfx('splash'); fx.float(bob, '!', 'bite', { y: 0.55 }); navigator.vibrate?.(70); go('bite'); }
        } else if (phase === 'bite') {
            bob.y = -0.17 + sin(time * 34) * 0.035; pitch -= 9 + sin(time * 40) * 1.5;
            shadow.position.x = bob.x + sin(time * 20) * 0.06; shadow.position.z = bob.z;
            if ((run.drip -= dt) < 0) { run.drip = 0.07; const a = random() * PI * 2; mark(bob.x + cos(a) * 0.22, bob.z + sin(a) * 0.22, { size: 0.14, life: 0.45, grow: 1.7 }); }
            if (t > RECANTO_FISHING.bite) { shadow.visible = false; fx.float(bob, 'Escapou!', 'info', { y: 0.6 }); settle(RECANTO_FISHING.again); }
        } else if (phase === 'pull') {
            const k = min(1, t / 0.5), e = smooth(k), deck = run.water.deck?.(player) || 0;
            swing = -40 * sin(min(1, k * 1.15) * PI * 0.5); pitch = REST + 48 * smooth(k * 2);
            hand.set(player.x + player.dir.x * 0.85, deck + 1.25, player.z + player.dir.z * 0.85);
            if (run.got) bob.lerpVectors(from, hand, e); else { player.char.rodTip(tip); tip.y -= 0.3; bob.lerpVectors(from, tip, e); }
            bob.y += 1.1 * 4 * k * (1 - k) * 0.6;
            if (run.object) { run.object.position.copy(bob); run.object.rotation.set(sin(time * 30) * 0.4, time * 6, 0); float.visible = false; }
            if (k >= 1) { hole.visible = false; if (run.got) land(); else { float.visible = line.visible = false; go('ready'); } }
        } else if (phase === 'show') {
            // Segura o peixe no ar, girando, como um prêmio.
            const deck = run.water.deck?.(player) || 0, k = smooth(1 - (t - 1.5) / 0.22); pitch = REST + 34 - 34 * smooth((t - 1.2) / 0.4); swing = -16 * smooth(1 - (t - 1.2) / 0.4);
            line.visible = false;
            run.object.position.set(player.x + player.dir.x * 0.85, deck + 1.25 + sin(t * 5) * 0.04, player.z + player.dir.z * 0.85); run.object.rotation.set(0, Math.atan2(player.dir.x, player.dir.z) + PI / 2 + t * 2.6, t < 0.8 ? sin(t * 26) * 0.16 * (1 - t / 0.8) : 0);
            run.object.scale.setScalar(sizeOf(run.got) * (1 + 0.35 * smooth(t * 6)) * k);
            if (t > 1.72) { group.remove(run.object); run.object = null; go('ready'); }
        } else if (phase === 'ready' && (t > 6 || !near())) { stow(); return; }

        aim.swing = swing; aim.pitch = pitch; player.char.rod(aim);
        if (out && (hypot(player.x - bob.x, player.z - bob.z) > SNAP || !ctx.waters.some(w => w === run.water && (w.deck?.(player) || (inside(w, player.x, player.z) - 1) * min(w.rx, w.rz) < SHORE + 0.8)))) { pull(); return; }
        float.position.copy(bob); float.rotation.set(phase === 'bite' ? 0.35 : sin(time * 1.9) * 0.08, 0, phase === 'bite' ? sin(time * 30) * 0.2 : cos(time * 1.6) * 0.1);
        if (line.visible && player.char.rodTip(tip)) {
            const slack = phase === 'bite' || phase === 'pull' ? 0.02 : phase === 'cast' ? 0.12 : 0.34, top = run.object ? 0 : FLOAT_TOP;
            for (let i = 0; i < LINE; i++) { const k = i / (LINE - 1); cord[i * 3] = tip.x + (bob.x - tip.x) * k; cord[i * 3 + 1] = tip.y + (bob.y + top - tip.y) * k - slack * 4 * k * (1 - k); cord[i * 3 + 2] = tip.z + (bob.z - tip.z) * k; }
            geometry.attributes.position.needsUpdate = true;
        }
    };

    return {
        update, stow,
        livePose() {
            if (!run) return null;
            const pivot = run.object?.position || run.bob;
            const bob = [pivot.x, pivot.y, pivot.z].map(value => Math.round(value * 100) / 100);
            return { bob, swing: Math.round(aim.swing), pitch: Math.round(aim.pitch), shown: line.visible, got: run.object ? run.got?.id : '' };
        },
        // Com a linha na água, o botão é dela; perto da água, oferece pescar. null: nada a ver com pesca aqui.
        action: () => {
            if (run?.phase === 'show' && run.t < 1.1) return { kind: 'idle', label: '', disabled: true }; // deixa ver o peixe
            const idle = !run || run.phase === 'ready' || run.phase === 'show';
            if (idle) return near() ? { kind: 'water', label: 'Pescar', icon: 'ph-fish', visitOk: true, anim: null, run: cast } : null;
            const at = { x: run.bob.x, z: run.bob.z };
            if (run.phase === 'bite') return { kind: 'bite', label: 'Puxar!', icon: 'ph-fish', at, visitOk: true, anim: null, run: pull };
            return { kind: 'line', label: run.phase === 'pull' || run.phase === 'cast' ? '' : 'Recolher a linha', icon: 'ph-fish', at, visitOk: true, anim: null, disabled: run.phase === 'pull', run: pull };
        },
        get busy() { return !!run && !['ready', 'show'].includes(run.phase); },
        get state() { return run && { phase: run.phase, t: run.t, bob: run.bob.toArray(), got: run.got?.id, ice: hole.visible }; },
        dispose: () => { stow(); scene.remove(group); [ringMap, dropMap, shadowMap, holeMap].forEach(t => t.dispose()); geometry.dispose(); line.material.dispose(); [hole, shadow, ...marks.map(q => q.m)].forEach(m => { m.geometry.dispose(); m.material.dispose(); }); }
    };
}
