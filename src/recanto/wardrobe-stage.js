// Recanto do Elo: palco da tela de skins. O personagem fica de frente num pedestal, gira ao arrastar e mostra a
// prévia do que foi escolhido. Cena própria, desenhada no mesmo renderer do jogo (a fazenda fica parada enquanto
// a tela está aberta), então não abre um segundo contexto WebGL no celular.
//   createWardrobeStage({ host, slot }) → { show(look, rarity), portrait(look), view('body' | 'face'), mood(nome), render(renderer, dt, keys), dispose() }
// `slot` é o pedaço da tela onde o personagem aparece; o fundo ocupa a tela inteira, na cor da raridade.

import * as THREE from 'three';
import { loadCharacter, setCharacterLight } from './character-gltf.js';

const FOV = 24;
// Meio e altura (metros) do que precisa caber no slot: corpo inteiro com chapéu alto e pedestal, ou só o rosto.
const VIEWS = { body: { y: 0.82, h: 2.56, w: 1.95 }, face: { y: 1.36, h: 1.02, w: 1 } };
// [centro, bordas] do fundo por raridade; '' = roupa do avatar ou mistura.
const BACKDROPS = {
    '': ['#ff9fca', '#a51d74'], comum: ['#8be59a', '#13734f'], rara: ['#6cc8ff', '#1c48bd'], epica: ['#d69bff', '#561aa8'], lendaria: ['#ffd766', '#d1481a']
};
const raw = hex => new THREE.Color(hex).convertLinearToSRGB(); // o fundo é pintado direto na tela, sem conversão
const bounce = t => (t < 0.62 ? (t / 0.62) ** 2 : 1 - 0.09 * Math.sin(((t - 0.62) / 0.38) * Math.PI));

export function createWardrobeStage({ host, slot }) {
    const calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
    const key = new THREE.DirectionalLight('#fff4e0', 2.4), rim = new THREE.DirectionalLight('#ffe3f2', 2.2);
    key.position.set(-2.4, 4.6, 4.5); rim.position.set(3.2, 2.2, -2.6);
    scene.add(new THREE.HemisphereLight('#ffffff', '#cdbfe0', 1.35), key, rim);

    // ---------- Fundo com raios ----------
    const uniforms = { inner: { value: raw(BACKDROPS[''][0]) }, outer: { value: raw(BACKDROPS[''][1]) }, center: { value: new THREE.Vector2(0.5, 0.5) }, aspect: { value: 1 }, time: { value: 0 } };
    const target = { inner: uniforms.inner.value.clone(), outer: uniforms.outer.value.clone() };
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: `
            uniform vec3 inner, outer; uniform vec2 center; uniform float aspect, time; varying vec2 vUv;
            void main() {
                vec2 p = (vUv - center) * vec2(aspect, 1.0);
                float r = length(p);
                vec3 c = mix(inner, outer, smoothstep(0.08, 1.15, r));
                float ray = smoothstep(-0.1, 0.1, sin(atan(p.y, p.x) * 10.0 + time * 0.16));
                c = mix(c, min(c * 1.14 + 0.03, vec3(1.0)), ray * smoothstep(0.16, 0.6, r));
                gl_FragColor = vec4(c, 1.0);
            }`
    }));
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -10;
    scene.add(backdrop);

    // ---------- Pedestal ----------
    const stand = new THREE.Group();
    const part = (geometry, color, y) => { const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color })); m.position.y = y; stand.add(m); return m; };
    part(new THREE.CylinderGeometry(0.74, 0.8, 0.12, 56), '#ffffff', -0.06);
    part(new THREE.CylinderGeometry(0.66, 0.66, 0.02, 56), '#ff6fae', 0.001);
    part(new THREE.CylinderGeometry(0.84, 0.9, 0.12, 56), '#ffd93b', -0.18);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshBasicMaterial({ color: '#7a1b4d', transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.016;
    stand.add(shadow);
    scene.add(stand);

    // ---------- Personagem ----------
    let char = null, base = 1, token = 0, gone = false, drop = calm ? 1 : 0, pop = 1, slow = 0;
    const state = { yaw: calm ? 0 : -0.5, spin: 0, view: 'body', k: 0 };
    // quiet: troca sem o pulinho (cor livre, que muda várias vezes por segundo).
    const show = (look, rarity = '', quiet = false) => {
        const [inner, outer] = BACKDROPS[rarity] || BACKDROPS[''];
        target.inner.copy(raw(inner)); target.outer.copy(raw(outer));
        const mine = ++token;
        clearTimeout(slow);
        slow = setTimeout(() => slot.classList.add('is-loading'), 250);
        return loadCharacter(look, { strict: true }).then(next => {
            if (gone || mine !== token) { next.dispose(); return; }
            if (char) { scene.remove(char.group); char.dispose(); if (!quiet) pop = 0; }
            char = next; base = char.group.scale.x;
            scene.add(char.group);
            return true;
        }).catch(error => {
            console.warn('Recanto: prévia indisponível', error);
            return false;
        }).finally(() => {
            if (mine !== token) return;
            clearTimeout(slow);
            slot.classList.remove('is-loading');
        });
    };

    // ---------- Retrato ----------
    // Foto do visual do avatar para o cartão "Meu visual", no mesmo enquadramento das skins (scripts/characters/photos.js).
    const SHOT = { w: 384, h: 512 };
    let waiting = null; // o renderer só chega no próximo quadro
    const portrait = look => loadCharacter(look).then(model => new Promise(resolve => {
        if (gone) { model.dispose(); resolve(''); return; }
        waiting = { model, resolve };
    })).catch(() => '');
    const shoot = renderer => {
        const { model, resolve } = waiting, { w, h } = SHOT;
        waiting = null;
        const studio = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4e0', 2.4);
        sun.position.set(-2.4, 5, 4.5);
        model.group.rotation.y = 0.32;
        studio.add(new THREE.HemisphereLight('#ffffff', '#b9c6a8', 1.5), sun, model.group);
        for (let i = 0; i < 6; i++) model.update(1 / 30, false);
        const cam = new THREE.PerspectiveCamera(18, w / h, 0.1, 40);
        cam.position.set(0, 1.32, 1.8 / 2 / Math.tan(THREE.MathUtils.degToRad(9)));
        cam.lookAt(0, 0.81, 0);
        const shot = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType }), pixels = new Uint16Array(w * h * 4);
        const alpha = renderer.getClearAlpha();
        renderer.setClearAlpha(0); // fundo transparente: a cor vem do cartão
        renderer.setRenderTarget(shot);
        renderer.render(studio, cam);
        renderer.setClearAlpha(alpha);
        renderer.readRenderTargetPixels(shot, 0, 0, w, h, pixels);
        renderer.setRenderTarget(null);
        const canvas = document.createElement('canvas'), image = new ImageData(w, h), from = THREE.DataUtils.fromHalfFloat;
        canvas.width = w; canvas.height = h;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, a = Math.min(1, from(pixels[i + 3]));
            if (a < 0.004) continue;
            for (let c = 0; c < 3; c++) { const v = Math.min(1, from(pixels[i + c]) / a); image.data[o + c] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); }
            image.data[o + 3] = 255 * a;
        }
        canvas.getContext('2d').putImageData(image, 0, 0);
        model.dispose(); shot.dispose();
        resolve(canvas.toDataURL());
    };

    // ---------- Girar ----------
    let drag = null;
    const onDown = e => {
        if (e.target.closest?.('button') || (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2)) return;
        drag = { id: e.pointerId, x: e.clientX, far: 0 };
        state.spin = 0;
        try { slot.setPointerCapture(e.pointerId); } catch (_) { /* ponteiro já solto */ }
    };
    const onMove = e => {
        if (!drag || drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.x;
        drag.x = e.clientX; drag.far += Math.abs(dx);
        state.yaw += dx * 0.012;
        state.spin = Math.max(-6, Math.min(6, dx * 0.35));
        if (drag.far > 12) slot.classList.add('is-turned'); // já sabe girar: a dica some
    };
    const onUp = e => {
        if (!drag || drag.id !== e.pointerId) return;
        if (drag.far < 6 && e.type === 'pointerup') { state.spin = 0; char?.setMood('wave'); } // um toque: ele acena
        drag = null;
    };
    const onMenu = e => e.preventDefault();
    slot.addEventListener('pointerdown', onDown);
    slot.addEventListener('pointermove', onMove);
    slot.addEventListener('pointerup', onUp);
    slot.addEventListener('pointercancel', onUp);
    slot.addEventListener('contextmenu', onMenu);

    const frame = dt => {
        const W = host.clientWidth || 1, H = host.clientHeight || 1, box = slot.getBoundingClientRect(), out = host.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) return;
        state.k += ((state.view === 'face' ? 1 : 0) - state.k) * (calm ? 1 : 1 - Math.exp(-dt * 8));
        const mix = name => THREE.MathUtils.lerp(VIEWS.body[name], VIEWS.face[name], state.k);
        const span = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)), y = mix('y');
        const dist = Math.max(mix('h') / (box.height / H), mix('w') / (box.width / H)) / span;
        camera.aspect = W / H;
        camera.position.set(0, y + dist * 0.05, dist);
        camera.lookAt(0, y, 0);
        const cx = box.left - out.left + box.width / 2, cy = box.top - out.top + box.height / 2;
        camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); // o centro da câmera vai para o meio do slot
        uniforms.center.value.set(cx / W, 1 - cy / H);
        uniforms.aspect.value = W / H;
    };
    const render = (renderer, dt, keys) => {
        const turn = (keys?.has('ArrowRight') || keys?.has('KeyD') ? 1 : 0) - (keys?.has('ArrowLeft') || keys?.has('KeyA') ? 1 : 0);
        if (turn) { state.yaw += turn * dt * 2.6; state.spin = 0; slot.classList.add('is-turned'); }
        if (!drag) { state.yaw += state.spin * dt; state.spin *= Math.exp(-dt * 4); }
        else state.spin *= Math.exp(-dt * 10);
        if (drop < 1 && char) drop = Math.min(1, drop + dt / 0.6);
        pop = Math.min(1, pop + dt / 0.35);
        if (drop > 0 && drop < 1) state.yaw *= Math.exp(-dt * 5); // chega de frente
        if (char) {
            const g = char.group, squash = (calm ? 0 : Math.sin(pop * Math.PI) * 0.07) + (drop > 0.62 && drop < 1 ? Math.sin(((drop - 0.62) / 0.38) * Math.PI) * 0.06 : 0);
            g.position.y = 0.012 + (1 - bounce(drop)) * 2.6;
            g.rotation.y = state.yaw;
            g.scale.set(base * (1 + squash), base * (1 - squash), base * (1 + squash));
            char.update(dt, false);
        }
        stand.rotation.y = state.yaw;
        shadow.scale.setScalar(char ? 0.4 + 0.6 * bounce(drop) : 0.001);
        if (!calm) uniforms.time.value += dt;
        const ease = calm ? 1 : 1 - Math.exp(-dt * 6);
        uniforms.inner.value.lerp(target.inner, ease); uniforms.outer.value.lerp(target.outer, ease);
        setCharacterLight({ intensity: 0.2 }); // sempre de dia aqui; a fazenda acerta a luz dela ao voltar
        frame(dt);
        if (waiting) shoot(renderer);
        // As mesmas cores das fotos dos cartões, em qualquer nível de qualidade.
        const { toneMapping, toneMappingExposure } = renderer;
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 1.16;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        Object.assign(renderer, { toneMapping, toneMappingExposure });
    };

    return {
        show, portrait, render,
        view: name => { state.view = name === 'face' ? 'face' : 'body'; if (name === 'face') state.yaw = Math.atan2(Math.sin(state.yaw), Math.cos(state.yaw)) * 0.2; },
        get viewing() { return state.view; },
        get yaw() { return state.yaw; },
        mood: name => char?.setMood(name),
        dispose: () => {
            gone = true; token++;
            clearTimeout(slow);
            [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['contextmenu', onMenu]].forEach(([name, fn]) => slot.removeEventListener(name, fn));
            if (char) { scene.remove(char.group); char.dispose(); char = null; }
            if (waiting) { waiting.model.dispose(); waiting.resolve(''); waiting = null; }
            [backdrop, ...stand.children].forEach(m => { m.geometry.dispose(); m.material.dispose(); });
        }
    };
}
