// Estampas, sombra de contato e costuras das roupas.
//
// Estampa: cada desenho (função plana de skin-kit.mjs) é pintado num quadro que embrulha o corpo, e o jogo projeta
// esse quadro na roupa (character-elo.js usa as mesmas contas). Nada de relevo: a borda sai lisa em qualquer
// malha. O quadro tem duas partes, de baixo para cima em v:
//   0 a BODY_V: volta em torno do corpo (u = ângulo, v = altura de Y0 a Y1, em metros do jogo);
//   BODY_V a 1: volta em torno dos braços (v = distância do centro, de X0 a X1).
// Alfa: até 0,6 é tinta comum; perto de 1, tinta que brilha no escuro.

import sharp from 'sharp';
import { ellipsoid } from './sdf.mjs';
import { bodyToWorld, headToWorld } from './rig.mjs';

const W = 1024, H = 1024;
export const PRINT = { Y0: 0.08, Y1: 1.62, SPLIT: 1.12, BODY_V: 0.8, X0: 0.1, X1: 0.6, HEAD_Z: -0.0104 };
const GRID = 256, FAR = 0.5, PLAIN = 0.6;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const invert = (f, lo, hi) => v => { let a = lo, b = hi; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (f(m) < v) a = m; else b = m; } return (a + b) / 2; };
const bodyY = invert(y => bodyToWorld([0, y, 0])[1], 0, 1), headY = invert(y => headToWorld([0, y, 0])[1], 0.8, 1.7), armX = invert(x => bodyToWorld([x, 0.765, 0])[0], 0, 0.5);

// decals: { mode: 'front'|'back'|'around'|'hood'|'sleeves', flat, color, g, y: [de, até], glow, onto }
export const bakePrints = async (decals, pieces, torso) => {
    if (!decals.length) return null;
    const data = Buffer.alloc(W * H * 4);
    // Raio da superfície mais de fora em cada direção (grade grossa; a roupa é lisa).
    const surface = (head, y0, y1) => {
        const list = pieces.filter(p => p.printable && (head ? p.part === 'over' : p.part !== 'over')), rows = Math.max(2, Math.ceil((y1 - y0) / 0.006)), grid = new Float32Array((GRID + 1) * (rows + 1));
        const cz = head ? -0.018 : 0;
        for (let j = 0; j <= rows; j++) for (let i = 0; i < GRID; i++) {
            const a = i / GRID * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a), y = y0 + (y1 - y0) * j / rows;
            let r = FAR;
            if (!head && y > 0.66) while (r > 0.02 && torso(sx * r, y, sz * r) > 0.06) r -= 0.004; // pula a manga
            for (let step = 0; step < 60 && r > 0.01; step++) {
                let d = 1; for (const p of list) d = Math.min(d, p.shape(sx * r, y, cz + sz * r));
                if (d < 0.0006) break;
                r -= Math.max(0.0006, d * 0.8);
            }
            grid[j * (GRID + 1) + i] = r;
            if (!i) grid[j * (GRID + 1) + GRID] = r;
        }
        return (a, y) => {
            const fx = ((a / (Math.PI * 2)) % 1 + 1) % 1 * GRID, fy = Math.max(0, Math.min(rows - 1e-4, (y - y0) / (y1 - y0) * rows)), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, at = (q, w) => grid[w * (GRID + 1) + Math.min(GRID, q)];
            return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
        };
    };
    const range = head => { const list = decals.filter(d => d.mode !== 'sleeves' && (d.mode === 'hood') === head); return list.length ? [Math.min(...list.map(d => d.y[0])) - 0.01, Math.max(...list.map(d => d.y[1])) + 0.01] : null; };
    const bodyRange = range(false), hoodRange = range(true), bodyAt = bodyRange && surface(false, ...bodyRange), hoodAt = hoodRange && surface(true, ...hoodRange);
    const painted = new Float32Array(W * H), near = new Float32Array(W * H).fill(9);
    for (const { mode, side = 1, flat, color, g = 0.02, y: [y0, y1], glow, onto } of decals) {
        const rgb = hex(color);
        for (let j = 0; j < H; j++) {
            const v = (j + 0.5) / H, sleeves = v > PRINT.BODY_V;
            if (sleeves !== (mode === 'sleeves')) continue;
            const wy = sleeves ? 0 : PRINT.Y0 + v / PRINT.BODY_V * (PRINT.Y1 - PRINT.Y0), head = wy > PRINT.SPLIT;
            if (!sleeves && head !== (mode === 'hood')) continue;
            const y = sleeves ? armX(PRINT.X0 + (v - PRINT.BODY_V) / (1 - PRINT.BODY_V) * (PRINT.X1 - PRINT.X0)) : head ? headY(wy) : bodyY(wy);
            if (y < y0 - 0.005 || y > y1 + 0.005) continue;
            for (let i = 0; i < W; i++) {
                let a = (i + 0.5) / W * Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2;
                let d, px = 0.0022;
                if (sleeves) d = flat(a * 0.065, y);
                else {
                    const r = (head ? hoodAt : bodyAt)(a, y), x = Math.sin(a) * r, z = Math.cos(a) * r;
                    // A tinta só pega na roupa que está por baixo dela (a mais de fora que não passa da altura g).
                    if (!head && !onto && torso(x, y, z) > g + 0.004) continue;
                    if (mode === 'around') d = flat(a * 0.14, y);
                    else { if ((mode === 'back' ? -z : z * side) < 0.02) continue; d = flat(mode === 'back' ? -x : x, y); }
                }
                const cover = Math.max(0, Math.min(1, 0.5 - d / px)), k = j * W + i, q = k * 4;
                if (cover > 0) {
                    const old = painted[k], mixed = old > 0 ? cover : 1, want = glow ? 1 : PLAIN;
                    for (let c = 0; c < 3; c++) data[q + c] = Math.round(data[q + c] * (1 - mixed) + rgb[c] * mixed);
                    data[q + 3] = Math.round(255 * Math.max(cover * want, old > 0 ? (data[q + 3] / 255) * (1 - cover) + cover * want : 0));
                    painted[k] = Math.max(old, cover); near[k] = -1;
                } else if (d < near[k]) { near[k] = d; for (let c = 0; c < 3; c++) data[q + c] = rgb[c]; } // cor por baixo do transparente: sem halo na borda
            }
        }
    }
    return sharp(data, { raw: { width: W, height: H, channels: 4 } }).webp({ lossless: true, exact: true, effort: 5 }).toBuffer();
};

// Quanto de luz chega num ponto: 1 = aberto, 0 = dentro de uma dobra. Olha em volta seguindo a normal.
const STEPS = [[0.01, 0.9], [0.024, 0.75], [0.05, 0.6], [0.09, 0.42]], REACH = 0.1;
export const openness = (others, self) => {
    const all = [self, ...others].filter(p => p.shape);
    return (x, y, z, nx, ny, nz) => {
        const list = all.filter(p => x > p.min[0] - REACH && x < p.max[0] + REACH && y > p.min[1] - REACH && y < p.max[1] + REACH && z > p.min[2] - REACH && z < p.max[2] + REACH);
        let dark = 0;
        for (const [h, w] of STEPS) {
            let d = h; const a = x + nx * h, b = y + ny * h, c = z + nz * h;
            for (const p of list) d = Math.min(d, p.shape(a, b, c));
            dark += Math.max(0, h - Math.max(d, -h * 0.4)) / h * w * 0.5;
        }
        return Math.max(0, 1 - dark);
    };
};
// A cabeça faz sombra no pescoço e nos ombros mesmo não estando no arquivo da roupa.
export const HEAD_SHADE = { shape: ellipsoid([0, 1.12, 0], [0.26, 0.25, 0.25]), min: [-0.26, 0.87, -0.25], max: [0.26, 1.37, 0.25] };
