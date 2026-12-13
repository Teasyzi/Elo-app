// Recanto do Elo: rosto pintado do boneco próprio do jogo (olhos grandes, sobrancelhas, boca, bochechas e
// sardas). A frente da cabeça usa esta pintura como textura, com a cor da pele no fundo, então não há emenda.
//
// Três pinturas por personagem, feitas só quando aparecem: 'open' (as escolhas do avatar), 'blink' e 'happy'.

import * as THREE from 'three';
import { ELO_FACE } from './elo-catalog.js';

const SIZE = 512;
const P = SIZE / ELO_FACE.size; // pixels por metro
const X = x => (x - ELO_FACE.x) * P;
const Y = y => SIZE - (y - ELO_FACE.y) * P;
const INK = '#2b1a17';
const TAU = Math.PI * 2;
// Medidas do rosto (m): centro dos olhos, meia largura, nariz e boca.
const EYE_X = 0.108, EYE_Y = 1.105, EYE_W = 0.046, NOSE_Y = 1.052, MOUTH_Y = 1.005;

const tint = (color, light, saturation = 0) => `#${new THREE.Color(color).offsetHSL(0, saturation, light).getHexString()}`;
const luma = color => { const c = new THREE.Color(color); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };

// Detalhes do rosto (um por vez), pintados por cima de tudo.
const MARKS = {
    mole: (g, { oval }) => { g.fillStyle = '#3a211b'; oval(X(0.052), Y(1.0), 0.0062 * P, 0.0062 * P); g.fill(); },
    scar: (g, { skin, dark }) => {
        g.strokeStyle = tint(skin, dark ? 0.16 : -0.2, 0.05); g.lineWidth = 0.0075 * P;
        g.beginPath(); g.moveTo(X(-0.118), Y(1.05)); g.lineTo(X(-0.162), Y(0.982)); g.stroke();
        g.lineWidth = 0.0055 * P;
        for (const k of [0.25, 0.5, 0.75]) { const x = -0.118 - 0.044 * k, y = 1.05 - 0.068 * k; g.beginPath(); g.moveTo(X(x - 0.013), Y(y + 0.008)); g.lineTo(X(x + 0.013), Y(y - 0.008)); g.stroke(); }
    },
    bandage: g => {
        g.save(); g.translate(X(0.146), Y(1.018)); g.rotate(-0.42); g.scale(1.25, 1.25);
        g.fillStyle = '#e8a46b'; g.beginPath(); g.roundRect(-0.036 * P, -0.0125 * P, 0.072 * P, 0.025 * P, 0.0125 * P); g.fill();
        g.strokeStyle = 'rgba(120,70,40,.45)'; g.lineWidth = 0.0025 * P; g.stroke();
        g.fillStyle = '#ffe2bd'; g.fillRect(-0.013 * P, -0.0125 * P, 0.026 * P, 0.025 * P); g.restore();
    },
    hearts: g => {
        g.fillStyle = '#ff3f78';
        for (const s of [-1, 1]) { const x = X(s * 0.15), y = Y(1.022), r = 0.02 * P; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.8, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.8, y - r * 0.2, x, y + r); g.fill(); }
    },
    stars: g => {
        g.fillStyle = '#ffd23f'; g.strokeStyle = '#d98b12'; g.lineWidth = 0.0025 * P;
        for (const [px, py, r] of [[-0.156, 1.03, 0.023], [-0.118, 0.998, 0.014], [0.156, 1.03, 0.023], [0.118, 0.998, 0.014]]) {
            g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = (i % 2 ? 0.45 : 1) * r * P; g[i ? 'lineTo' : 'moveTo'](X(px) + Math.cos(a) * k, Y(py) + Math.sin(a) * k); }
            g.closePath(); g.fill(); g.stroke();
        }
    },
    paint: g => { // pintura de guerra: duas listras em cada bochecha
        for (const s of [-1, 1]) for (const [k, color] of [[0, '#e8403c'], [1, '#fff6e6']]) { g.strokeStyle = color; g.lineWidth = 0.0135 * P; g.beginPath(); g.moveTo(X(s * 0.108), Y(1.036 - k * 0.022)); g.lineTo(X(s * 0.188), Y(1.046 - k * 0.022)); g.stroke(); }
    },
    whiskers: (g, { oval }) => { // gatinho
        g.fillStyle = '#e8577f'; oval(X(0), Y(NOSE_Y + 0.001), 0.0135 * P, 0.009 * P); g.fill();
        g.strokeStyle = '#3a2a2a'; g.lineWidth = 0.0055 * P;
        for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(X(s * 0.108), Y(1.02 + k * 0.014)); g.lineTo(X(s * 0.192), Y(1.024 + k * 0.026)); g.stroke(); }
    }
};

const paint = (look, mode) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext('2d');
    g.lineCap = g.lineJoin = 'round';
    const oval = (x, y, rx, ry, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); };
    const female = look.body === 'f', skin = look.skin || '#edb98a', dark = luma(skin) < 0.11;
    const eyes = mode === 'blink' ? 'closed' : mode === 'happy' ? 'happy' : (look.eyes || 'default');
    const mouth = mode === 'happy' ? 'open' : (look.mouth || 'smile');
    const w = EYE_W * P, h = (female ? 0.062 : 0.058) * P;
    const lashed = look.lashes === 'on' || (look.lashes !== 'off' && female); // sem escolha: só a mulher tem cílios

    g.fillStyle = skin;
    g.fillRect(0, 0, SIZE, SIZE);

    if (look.blush !== 'none') {
        const alpha = look.blush === 'strong' ? 0.62 : 0.4;
        for (const s of [-1, 1]) {
            const x = X(s * 0.168), y = Y(1.035), r = 0.052 * P, glow = g.createRadialGradient(x, y, 0, x, y, r);
            glow.addColorStop(0, `rgba(255,90,108,${alpha})`);
            glow.addColorStop(1, 'rgba(255,90,108,0)');
            g.fillStyle = glow; oval(x, y, r, r * 0.64); g.fill();
        }
    }
    if (look.freckles && look.freckles !== 'none') {
        g.fillStyle = dark ? 'rgba(242,177,125,.6)' : 'rgba(150,82,50,.55)';
        [[0.05, 1.052], [0.075, 1.038], [0.1, 1.05], [0.088, 1.022], [0.122, 1.034], [0.062, 1.02]].forEach(([x, y], i) => {
            if (look.freckles === 'few' && i % 2) return;
            for (const s of [-1, 1]) { oval(X(s * x), Y(y), 0.0036 * P, 0.0032 * P); g.fill(); }
        });
    }

    // ---------- Sombra dos olhos ----------
    if (look.shadow) for (const s of [-1, 1]) {
        const x = X(s * EYE_X), y = Y(EYE_Y + 0.03), r = w * 1.45, glow = g.createRadialGradient(x, y, r * 0.35, x, y, r), c = new THREE.Color(look.shadow).getHexString();
        glow.addColorStop(0, `#${c}f2`); glow.addColorStop(0.55, `#${c}b8`); glow.addColorStop(1, `#${c}00`);
        g.fillStyle = glow; oval(x, y, r, r * 0.95); g.fill();
    }

    // ---------- Olhos ----------
    const arc = (x, y, up) => { // olho fechado: sorrindo (up) ou descansando
        const k = up ? -1 : 1;
        g.strokeStyle = INK; g.lineWidth = 0.0125 * P;
        g.beginPath(); g.moveTo(x - w, y - h * 0.15 * k); g.quadraticCurveTo(x, y + h * 0.95 * k, x + w, y - h * 0.15 * k); g.stroke();
    };
    const lashes = (x, y, s, ry) => {
        g.strokeStyle = INK; g.lineWidth = 0.0075 * P;
        for (const [turn, length] of [[1.86, 0.02], [1.77, 0.018]]) {
            const a = (s > 0 ? turn : 3 - turn) * Math.PI, px = x + Math.cos(a) * w * 1.04, py = y + Math.sin(a) * ry * 1.06;
            g.beginPath(); g.moveTo(px, py);
            g.quadraticCurveTo(px + s * length * 0.6 * P, py - length * 0.15 * P, px + s * length * P, py - length * 0.75 * P); g.stroke();
        }
    };
    const eye = (s, kind) => {
        const x = X(s * EYE_X), y = Y(EYE_Y);
        if (kind === 'closed') { arc(x, y, false); if (lashed) lashes(x, y + h * 0.35, s, h * 0.5); return; }
        if (kind === 'happy') { arc(x, y, true); return; }
        if (kind === 'hearts') {
            const r = w * 1.12;
            g.fillStyle = '#ee2a62';
            g.beginPath(); g.moveTo(x, y + r * 1.05);
            g.bezierCurveTo(x - r * 1.75, y - r * 0.15, x - r * 0.7, y - r * 1.4, x, y - r * 0.45);
            g.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.75, y - r * 0.15, x, y + r * 1.05); g.fill();
            g.fillStyle = 'rgba(255,255,255,.75)'; oval(x - r * 0.42, y - r * 0.42, r * 0.18, r * 0.13, -0.5); g.fill();
            return;
        }
        const iris = look.eyeColor || '#59402f', wide = kind === 'surprised' ? 1.08 : 1, open = kind === 'squint' ? 0.56 : wide;
        const rx = w * wide, ry = h * open;
        g.save(); oval(x, y, rx, ry); g.clip();
        g.fillStyle = '#fffaf6'; g.fillRect(x - rx, y - ry, 2 * rx, 2 * ry);
        g.fillStyle = 'rgba(70,40,60,.22)'; g.fillRect(x - rx, y - ry, 2 * rx, ry * 0.5); // sombra da pálpebra
        const small = kind === 'surprised' ? 0.74 : 1, ix = x - s * w * 0.07, iy = y + h * 0.04, iw = w * 0.84 * small, ih = h * 0.93 * small;
        const shade = g.createLinearGradient(0, iy - ih, 0, iy + ih);
        shade.addColorStop(0, tint(iris, -0.14)); shade.addColorStop(0.5, iris); shade.addColorStop(1, tint(iris, 0.16, 0.12));
        g.fillStyle = shade; oval(ix, iy, iw, ih); g.fill();
        g.strokeStyle = tint(iris, -0.2); g.lineWidth = 0.005 * P; g.stroke();
        g.fillStyle = '#1d1216'; oval(ix, iy - ih * 0.04, iw * 0.46, ih * 0.5); g.fill();
        g.restore();
        const gleam = Math.min(1, open + 0.15);
        g.fillStyle = '#fff'; oval(x - w * 0.28, y - ry * 0.4, w * 0.3, h * 0.25 * gleam, -0.3); g.fill(); oval(x + w * 0.34, y + ry * 0.42, w * 0.15, w * 0.15); g.fill();
        g.strokeStyle = INK; g.lineWidth = (lashed ? 0.0125 : 0.0105) * P; // pálpebra de cima
        g.beginPath(); g.ellipse(x, y + ry * 0.05, rx * 1.06, ry * 1.1, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        g.strokeStyle = 'rgba(60,30,25,.5)'; g.lineWidth = 0.004 * P; // linha de baixo
        g.beginPath(); g.ellipse(x, y, rx * 0.98, ry * 1.02, 0, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
        if (lashed) lashes(x, y, s, ry);
    };
    // Piscadela: só o olho esquerdo dele fecha.
    for (const s of [-1, 1]) eye(s, eyes === 'wink' ? (s > 0 ? 'happy' : 'default') : eyes);

    // ---------- Sobrancelhas ----------
    const raise = eyes === 'surprised' || mode === 'happy' ? 0.01 : 0, soft = look.browStyle === 'soft', strong = look.browStyle === 'defined';
    g.strokeStyle = tint(look.hairColor || '#4a312c', luma(look.hairColor || '#4a312c') > 0.4 ? -0.22 : -0.04);
    g.lineWidth = (female ? 0.0085 : 0.0125) * (soft ? 0.75 : strong ? 1.5 : 1) * P;
    for (const s of [-1, 1]) {
        const inner = strong ? 1.187 : 1.192, outer = strong ? 1.196 : soft ? 1.184 : 1.19;
        g.beginPath(); g.moveTo(X(s * (EYE_X - 0.038)), Y(inner + raise));
        g.quadraticCurveTo(X(s * EYE_X), Y((female || soft ? 1.212 : 1.207) + raise), X(s * (EYE_X + 0.044)), Y(outer + raise)); g.stroke();
    }

    // ---------- Nariz e boca ----------
    g.fillStyle = tint(skin, dark ? 0.05 : -0.12, 0.05); oval(X(0), Y(NOSE_Y), 0.0075 * P, 0.0045 * P); g.fill();
    const my = Y(MOUTH_Y), lips = look.lips || (dark ? '#5e2228' : '#8a3a3c'), painted = !!look.lips;
    if (mouth === 'open' || mouth === 'tongue') {
        const mw = 0.034 * P, top = my - 0.008 * P, low = my + 0.034 * P;
        g.fillStyle = '#7d2534';
        g.beginPath(); g.moveTo(X(0) - mw, top); g.quadraticCurveTo(X(0), top + 0.006 * P, X(0) + mw, top);
        g.quadraticCurveTo(X(0) + mw * 0.8, low, X(0), low); g.quadraticCurveTo(X(0) - mw * 0.8, low, X(0) - mw, top); g.fill();
        g.save(); g.clip(); g.fillStyle = '#f0798c';
        if (mouth === 'open') { oval(X(0), my + 0.029 * P, 0.02 * P, 0.012 * P); g.fill(); }
        g.restore();
        if (painted) { g.strokeStyle = lips; g.lineWidth = 0.009 * P; g.beginPath(); g.moveTo(X(0) - mw, top); g.quadraticCurveTo(X(0), top + 0.006 * P, X(0) + mw, top); g.quadraticCurveTo(X(0) + mw * 0.8, low, X(0), low); g.quadraticCurveTo(X(0) - mw * 0.8, low, X(0) - mw, top); g.closePath(); g.stroke(); }
        if (mouth === 'tongue') { g.fillStyle = '#f0798c'; oval(X(0.006), my + 0.03 * P, 0.0165 * P, 0.0175 * P); g.fill(); g.strokeStyle = 'rgba(160,50,70,.55)'; g.lineWidth = 0.0035 * P; g.beginPath(); g.moveTo(X(0.006), my + 0.02 * P); g.lineTo(X(0.006), my + 0.034 * P); g.stroke(); }
    } else {
        g.strokeStyle = lips; g.lineWidth = 0.0075 * P;
        const dip = mouth === 'serious' ? 0.001 : 0.017, flat = mouth === 'serious' ? 0 : 1;
        if (painted) { // batom: lábio de cima em arco e o de baixo cheio
            const y = my + dip * 0.5 * P, half = 0.023 * P;
            g.fillStyle = lips;
            g.beginPath(); g.moveTo(X(0) - half, y - 0.003 * P * flat); g.quadraticCurveTo(X(-0.011), y - 0.015 * P, X(0), y - 0.007 * P); g.quadraticCurveTo(X(0.011), y - 0.015 * P, X(0) + half, y - 0.003 * P * flat);
            g.quadraticCurveTo(X(0), y + 0.026 * P, X(0) - half, y - 0.003 * P * flat); g.fill();
            g.fillStyle = 'rgba(255,255,255,.35)'; oval(X(-0.005), y + 0.005 * P, 0.006 * P, 0.0022 * P); g.fill();
            g.strokeStyle = tint(lips, -0.18); g.lineWidth = 0.0035 * P;
            g.beginPath(); g.moveTo(X(0) - half, y - 0.003 * P * flat); g.quadraticCurveTo(X(0), y + 0.007 * P, X(0) + half, y - 0.003 * P * flat); g.stroke();
        } else {
            g.beginPath(); g.moveTo(X(-0.026), my - 0.004 * P * flat); g.quadraticCurveTo(X(0), my + dip * P, X(0.026), my - 0.004 * P * flat); g.stroke();
        }
    }

    MARKS[look.mark]?.(g, { oval, skin, dark });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
};

// Liga a pintura ao material da frente da cabeça e cuida de piscar e das expressões.
export function createEloFace(look, material) {
    const textures = new Map();
    const tex = mode => {
        if (!textures.has(mode)) textures.set(mode, paint(look, mode));
        return textures.get(mode);
    };
    material.map = tex('open');
    const st = { blink: 1.5 + Math.random() * 3, blinkLeft: 0, mood: '', moodLeft: 0, shown: 'open' };
    const show = mode => { if (st.shown !== mode) { st.shown = mode; material.map = tex(mode); } };
    return {
        express: (mode, seconds = 1.6) => { st.mood = mode; st.moodLeft = seconds; },
        show,
        update: dt => {
            if (st.moodLeft > 0) st.moodLeft -= dt;
            st.blink -= dt;
            if (st.blink <= 0) { st.blinkLeft = 0.13; st.blink = 2 + Math.random() * 4; }
            if (st.blinkLeft > 0) st.blinkLeft -= dt;
            show(st.moodLeft > 0 && st.mood ? st.mood : st.blinkLeft > 0 ? 'blink' : 'open');
        },
        dispose: () => textures.forEach(t => t.dispose())
    };
}
