// Recanto do Elo · o que se vê na água da pesca: ondas, gotas, a sombra do peixe, a mira, o buraco no gelo e o peixe fora d'água.
// Usado por quem joga (fishing.js) e para desenhar a pesca do par (live-fishing.js).

import * as THREE from 'three';
import { fishLength } from './fishing-shoal.js';
import { thing } from './things.js';

export const SURFACE = 0.045; // altura da água (um pouco acima, para as marcas não piscarem)
const { PI, cos, sin } = Math;

const DRAW = {
    ring: [64, 64, (g, s) => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.beginPath(); g.arc(s / 2, s / 2, s * 0.38, 0, PI * 2); g.stroke(); }],
    drop: [32, 32, (g, s) => { const l = g.createRadialGradient(s * 0.42, s * 0.4, 1, s / 2, s / 2, s * 0.46); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(0.7, 'rgba(235,250,255,.85)'); l.addColorStop(1, 'rgba(120,190,215,0)'); g.fillStyle = l; g.fillRect(0, 0, s, s); }],
    fish: [128, 256, (g, w, h) => {
        g.filter = 'blur(4px)'; g.fillStyle = 'rgba(6,34,56,.82)';
        g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.17, h * 0.31, 0, 0, PI * 2); g.fill();
        g.beginPath(); g.moveTo(w / 2, h * 0.36); g.quadraticCurveTo(w * 0.3, h * 0.2, w * 0.22, h * 0.06); g.lineTo(w / 2, h * 0.15); g.lineTo(w * 0.78, h * 0.06); g.quadraticCurveTo(w * 0.7, h * 0.2, w / 2, h * 0.36); g.fill();
        g.beginPath(); g.moveTo(w * 0.36, h * 0.62); g.lineTo(w * 0.14, h * 0.52); g.lineTo(w * 0.38, h * 0.5); g.moveTo(w * 0.64, h * 0.62); g.lineTo(w * 0.86, h * 0.52); g.lineTo(w * 0.62, h * 0.5); g.fill();
    }],
    aim: [128, 128, (g, s) => { g.lineWidth = 9; g.strokeStyle = '#ffd93b'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.4, 0, PI * 2); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(60,30,0,.5)'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.45, 0, PI * 2); g.stroke(); g.fillStyle = '#ffd93b'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.09, 0, PI * 2); g.fill(); }],
    hole: [256, 256, (g, s) => {
        const blob = (r, wob, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2, k = s * r * (1 + wob * (sin(a * 3 + 1) + 0.6 * sin(a * 7))); g[i ? 'lineTo' : 'moveTo'](s / 2 + cos(a) * k, s / 2 + sin(a) * k); } g.fill(); };
        g.filter = 'blur(5px)'; blob(0.43, 0.04, 'rgba(255,255,255,.9)'); g.filter = 'none'; blob(0.36, 0.045, '#e9f6fc'); blob(0.33, 0.045, '#1d5f80'); g.filter = 'blur(7px)'; blob(0.24, 0.04, '#0c3550');
    }]
};
const pictures = new Map(); // divididas por todos; ficam prontas para a próxima vez
const picture = name => {
    if (!pictures.has(name)) {
        const [w, h, draw] = DRAW[name], canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h; draw(canvas.getContext('2d'), w, h);
        const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
        pictures.set(name, texture);
    }
    return pictures.get(name);
};
// Um desenho deitado na água.
export const onWater = (name, { size = 1, long = 1, order = 1, lift = 0, group }) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size * long).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: picture(name), transparent: true, depthWrite: false }));
    mesh.visible = false; mesh.renderOrder = order; mesh.position.y = SURFACE + lift; mesh.userData.glass = true;
    group.add(mesh);
    return mesh;
};
export const fishShadow = group => onWater('fish', { long: 2, lift: -0.002, group });
export const sizeShadow = (mesh, length) => mesh.scale.set(length * 0.62, 1, length * 0.62);

// Ondas e gotas que aparecem e somem.
export function createWaterMarks(group, burst, { rings = 16, drops = 38 } = {}) {
    const make = (name, n) => Array.from({ length: n }, () => ({ mesh: onWater(name, { order: 2, lift: 0.006, group }), t: 0, life: 1, grow: 1, size: 1 }));
    const sets = { ring: make('ring', rings), drop: make('drop', drops) }, next = { ring: 0, drop: 0 };
    const mark = (x, z, { ring = false, size = 0.2, life = 0.7, grow = 1.6 } = {}) => {
        const kind = ring ? 'ring' : 'drop', one = sets[kind][next[kind] = (next[kind] + 1) % sets[kind].length];
        Object.assign(one, { t: 0, life, grow, size });
        one.mesh.position.x = x; one.mesh.position.z = z; one.mesh.visible = true;
    };
    return {
        mark,
        splash({ x, z }, big = false) {
            mark(x, z, { ring: true, size: 0.35, life: 0.9, grow: big ? 4 : 2.6 });
            if (big) mark(x, z, { ring: true, size: 0.2, life: 0.6, grow: 4 });
            burst?.({ x, y: 0, z }, 'splash', 0.06);
        },
        update(dt) {
            for (const kind of ['ring', 'drop']) for (const one of sets[kind]) {
                if (!one.mesh.visible) continue;
                one.t += dt / one.life;
                if (one.t >= 1) { one.mesh.visible = false; continue; }
                one.mesh.scale.setScalar(one.size * (1 + (one.grow - 1) * one.t));
                one.mesh.material.opacity = kind === 'ring' ? 0.85 * (1 - one.t) : 0.95 * (1 - one.t) ** 0.6;
            }
        }
    };
}

// O peixe fora d'água, do tamanho que a ficha diz (um pouco aumentado, para ser visto). face: quanto girar para ele ficar de lado.
const box = new THREE.Box3(), size = new THREE.Vector3();
export const fishThing = (model, cm, group) => {
    const object = thing(model, { group, seeThrough: true });
    object.updateMatrixWorld(true);
    box.setFromObject(object, true).getSize(size);
    const lying = size.x > size.z; // a bota e a concha são mais compridas de lado
    object.userData.size = fishLength(cm) / (Math.max(size.x, size.z) || 1);
    object.userData.face = lying ? 0 : PI / 2;
    object.scale.setScalar(object.userData.size);
    return object;
};

export const clearWater = group => { group.traverse(o => { if (o.isMesh && !o.userData.shared) { o.geometry.dispose(); o.material.dispose(); } }); group.clear(); group.removeFromParent(); };
