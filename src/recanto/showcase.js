// Recanto do Elo: vitrine do ADM com todas as roupas lado a lado (homens em cima, mulheres embaixo),
// para escolher de qual modelo vem cada cabelo do avatar. "Cabeças" aproxima a câmera dos rostos.

import * as THREE from 'three';
import { RECANTO_OUTFITS, RECANTO_THEMED_SKINS, loadOutfitModel } from './character-gltf.js';

let S = null;

const SPACING = 1.1;
const ROW_GAP = 2.4;

function open() {
    if (S) return;
    const root = document.createElement('div');
    root.className = 'recanto-showcase';
    root.innerHTML = `
        <div class="recanto-showcase-bar">
            <b>Vitrine de personagens</b>
            <button class="recanto-pill" data-click="recantoShowcaseZoom()" data-showcase="zoom">Cabeças (homens)</button>
            <button class="recanto-btn is-small" data-click="recantoShowcaseClose()" aria-label="Fechar"><i class="ph-bold ph-x"></i></button>
        </div>
        <div class="recanto-showcase-stage"><div class="recanto-showcase-labels"></div></div>
        <p class="recanto-showcase-hint">Arraste para os lados · ★ = skin temática</p>`;
    document.querySelector('.recanto-root')?.appendChild(root);
    const stage = root.querySelector('.recanto-showcase-stage');
    const labels = root.querySelector('.recanto-showcase-labels');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e9eef5');
    scene.add(new THREE.HemisphereLight('#ffffff', '#9aa5b4', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 1.8);
    sun.position.set(2, 5, 6);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    stage.appendChild(renderer.domElement);

    const items = [];
    const rows = [['m', 0], ['f', -ROW_GAP]];
    const maxCount = Math.max(RECANTO_OUTFITS.m.length, RECANTO_OUTFITS.f.length);
    // mode: 0 = corpo inteiro, 1 = cabeças dos homens, 2 = cabeças das mulheres
    const state = { mode: 0, panX: 0, raf: 0 };
    const HEAD_Y = 1.42;

    rows.forEach(([body, y]) => RECANTO_OUTFITS[body].forEach((name, i) => {
        const file = `${body}-${name}`;
        const x = (i - (maxCount - 1) / 2) * SPACING;
        const label = document.createElement('span');
        label.textContent = `${RECANTO_THEMED_SKINS.has(file) ? '★ ' : ''}${file}`;
        labels.appendChild(label);
        const item = { file, x, y, label, model: null };
        items.push(item);
        loadOutfitModel(file).then(model => {
            if (!S) return;
            model.position.set(x, y, 0);
            scene.add(model);
            item.model = model;
        }).catch(() => { label.textContent += ' (erro)'; });
    }));

    const frame = () => {
        const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    };
    const place = () => {
        const focusY = state.mode === 1 ? HEAD_Y : state.mode === 2 ? HEAD_Y - ROW_GAP : -0.4;
        camera.position.set(state.panX, focusY, state.mode ? 4.2 : 13);
        camera.lookAt(state.panX, focusY, 0);
        camera.updateMatrixWorld();
        const v = new THREE.Vector3();
        const w = stage.clientWidth, h = stage.clientHeight;
        items.forEach(item => {
            v.set(item.x, item.y + 1.68, 0).project(camera);
            const visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
            item.label.style.display = visible ? '' : 'none';
            item.label.style.transform = `translate(${(v.x + 1) / 2 * w}px, ${(1 - v.y) / 2 * h}px) translate(-50%, -100%)`;
        });
    };
    const loop = () => {
        state.raf = requestAnimationFrame(loop);
        place();
        renderer.render(scene, camera);
    };

    let drag = null;
    const onDown = e => { drag = { x: e.clientX, pan: state.panX }; stage.setPointerCapture(e.pointerId); };
    const onMove = e => {
        if (!drag) return;
        const limit = (maxCount - 1) / 2 * SPACING;
        state.panX = Math.max(-limit, Math.min(limit, drag.pan - (e.clientX - drag.x) * (state.mode ? 0.01 : 0.03)));
    };
    const onUp = () => { drag = null; };
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    const observer = new ResizeObserver(frame);
    observer.observe(stage);
    frame();
    loop();

    S = {
        zoom() {
            state.mode = (state.mode + 1) % 3;
            root.querySelector('[data-showcase="zoom"]').textContent = ['Cabeças (homens)', 'Cabeças (mulheres)', 'Corpo inteiro'][state.mode];
        },
        close() {
            cancelAnimationFrame(state.raf);
            observer.disconnect();
            scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
            renderer.dispose();
            root.remove();
            S = null;
        }
    };
}

window.recantoShowcaseZoom = () => S?.zoom();
window.recantoShowcaseClose = () => S?.close();

export const openRecantoShowcase = open;
export const closeRecantoShowcase = () => S?.close();
