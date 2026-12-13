// Recanto do Elo · pisos e papéis de parede da casa, desenhados em canvas (nada para baixar).

import * as THREE from 'three';

const FLOORS = {
    wood: ['#c99b6d', '#a9784f', 'planks'], oak: ['#8a5d3b', '#694227', 'planks'], rose: ['#f3d6d8', '#e2b7bb', 'planks'], lilac: ['#e6def5', '#cbbde6', 'planks'], mint: ['#d6eddf', '#b2d6c0', 'planks'],
    tile: ['#f1ebe0', '#d6cbb8', 'tiles'], aqua: ['#d3eef1', '#a6d5dc', 'tiles'], check: ['#f4efe6', '#4b5563', 'check'], brick: ['#c9714f', '#a9563a', 'tiles'], stone: ['#b9bcc2', '#969aa3', 'stone']
};
const heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.3); g.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); g.fill(); };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
// Cada papel: [fundo, tinta, desenho(g, w, h)]; o quadro tem 1 m de largura e a altura toda da parede.
const scattered = (step, draw) => (g, w, h) => { for (let j = 0, y = step / 2; y < h; y += step, j++) for (let x = (j % 2 ? step / 2 : 0); x <= w; x += step) draw(g, x, y, j); };
const PAPERS = {
    plain: ['#f7efe4'],
    sky: ['#cfe3f2'], blush: ['#f7d9dd'],
    stripes: ['#f7ead9', '#eccfae', (g, w, h) => { for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h); }],
    flowers: ['#fdf1ee', '#ee9aa9', scattered(43, (g, x, y) => { g.fillStyle = '#ee9aa9'; for (let i = 0; i < 5; i++) dot(g, x + Math.cos(i * 1.257) * 5, y + Math.sin(i * 1.257) * 5, 4); g.fillStyle = '#f7cf6b'; dot(g, x, y, 3); g.fillStyle = '#a9cba0'; g.fillRect(x + 12, y + 10, 5, 2.5); })],
    dots: ['#eef3e4', '#b9d3a5', scattered(32, (g, x, y) => dot(g, x, y, 5))],
    hearts: ['#fff0f3', '#f3a6b8', scattered(43, (g, x, y) => heart(g, x, y, 7))],
    stars: ['#39466f', '#f6dc8c', scattered(43, (g, x, y, j) => star(g, x, y, j % 2 ? 7 : 4.5))],
    panel: ['#d8b48c', '#bd946a', (g, w, h) => { for (let x = 0; x < w; x += 25.6) g.fillRect(x, 0, 2.5, h); g.fillRect(0, h * 0.46, w, 7); }],
    azulejo: ['#f5f8fa', '#7fa9cf', (g, w, h) => { g.fillStyle = '#d3dee6'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 1.6); for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 1.6, h); g.fillStyle = '#7fa9cf'; for (let y = h * 0.5; y < h * 0.62; y += 32) for (let x = 0; x < w; x += 32) { g.save(); g.translate(x + 16.8, y + 16.8 - (h * 0.5) % 32); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.fillStyle = '#f5f8fa'; g.fillRect(-3, -3, 6, 6); g.fillStyle = '#7fa9cf'; g.restore(); } }],
    bricks: ['#c98a6d', '#e6cdb9', (g, w, h) => { for (let j = 0, y = 0; y < h; y += 16, j++) { g.fillRect(0, y, w, 2); for (let x = j % 2 ? 16 : 0; x < w; x += 32) g.fillRect(x, y, 2, 16); } }],
    leaves: ['#e7f0dd', '#86ad7c', scattered(43, (g, x, y, j) => { for (const s of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(s * 0.8 + (j % 2 ? 0.5 : -0.3)); g.beginPath(); g.ellipse(0, -8, 3.6, 9, 0, 0, Math.PI * 2); g.fill(); g.restore(); } })]
};
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; };
const drawFloor = ([base, line, style]) => canvas(128, 128, g => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = line; g.lineWidth = 3;
    if (style === 'planks') {
        for (let i = 0; i < 4; i++) {
            const y = i * 32, x = i % 2 ? 40 : 96;
            g.beginPath(); g.moveTo(0, y + 1.5); g.lineTo(128, y + 1.5); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
            g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, y + 4, 128, 6);
        }
    } else if (style === 'check') {
        g.fillStyle = line; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
    } else if (style === 'stone') {
        [[2, 2, 58, 38], [64, 2, 62, 56], [2, 44, 58, 50], [64, 62, 30, 64], [98, 62, 28, 64], [2, 98, 58, 28]].forEach(([x, y, w, h], i) => { g.fillStyle = `rgba(255,255,255,${0.06 + (i % 3) * 0.07})`; g.beginPath(); g.roundRect(x, y, w, h, 9); g.fill(); g.stroke(); });
    } else {
        g.strokeRect(1.5, 1.5, 125, 125);
        g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke();
    }
});
const drawPaper = ([base, ink, draw]) => canvas(128, 307, g => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 307);
    g.fillStyle = ink || base; draw?.(g, 128, 307);
    g.fillStyle = '#fffaf2'; g.fillRect(0, 291, 128, 16); g.fillStyle = 'rgba(90,60,40,0.22)'; g.fillRect(0, 289, 128, 2.5); // rodapé
});
const cache = new Map();
const texture = (key, draw) => {
    if (!cache.has(key)) { const t = new THREE.CanvasTexture(draw()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cache.set(key, t); }
    return cache.get(key);
};
export const floorTexture = kind => texture(`piso-${kind}`, () => drawFloor(FLOORS[kind] || FLOORS.wood));
export const paperTexture = kind => (PAPERS[kind] ? texture(`papel-${kind}`, () => drawPaper(PAPERS[kind])) : null);
// Amostra para o catálogo.
const samples = new Map();
export const finishSample = (type, kind) => {
    const key = `${type}-${kind}`;
    if (!samples.has(key)) samples.set(key, (type === 'floor' ? floorTexture(kind) : paperTexture(kind))?.image.toDataURL() || '');
    return samples.get(key);
};

// Ícones do modo Paredes: bolinha no chão com o desenho da peça.
const ICONS = {
    door: g => { g.beginPath(); g.roundRect(22, 13, 20, 38, 3); g.stroke(); dot(g, 37, 33, 2.6); },
    gap: g => { g.beginPath(); g.moveTo(17, 51); g.lineTo(17, 31); g.arc(32, 31, 15, Math.PI, 0); g.lineTo(47, 51); g.stroke(); },
    window: g => { g.beginPath(); g.roundRect(15, 17, 34, 30, 3); g.moveTo(32, 17); g.lineTo(32, 47); g.moveTo(15, 32); g.lineTo(49, 32); g.stroke(); },
    slot: g => { g.beginPath(); g.moveTo(32, 20); g.lineTo(32, 44); g.moveTo(20, 32); g.lineTo(44, 32); g.stroke(); }
};
const badges = new Map();
export const badgeMaterial = (icon, color) => {
    const key = icon + color;
    if (!badges.has(key)) {
        const map = new THREE.CanvasTexture(canvas(64, 64, g => { g.fillStyle = '#ffffff'; dot(g, 32, 32, 31); g.fillStyle = color; dot(g, 32, 32, 27); g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 4.5; g.lineCap = g.lineJoin = 'round'; ICONS[icon](g); }));
        map.colorSpace = THREE.SRGBColorSpace;
        badges.set(key, new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
    }
    return badges.get(key);
};
