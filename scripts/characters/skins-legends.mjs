// Skins do Recanto: história e lendas.

import { box, cone, ellipsoid, mirror, smax, smoothstep, strand, union } from './sdf.mjs';
import { band, heart, near } from './outfits.mjs';
import { GOLD, METAL, any, bar, blossom, disc, lines, marks, onSleeves, rect, sprinkled, star } from './skin-kit.mjs';

const STEEL = '#b4bfce', CREAM = '#fff3df', DARK = '#2b2733', BROWN = '#7a4e2c';
// Tiras de armadura penduradas na cintura.
const tassets = (k, color, { top = 0.53, hem = 0.36, r1 = 0.178, gaps = 5, extra, part = 'body' } = {}) => k.add(part, (x, y, z) => {
    const t = Math.max(0, Math.min(1, (top - y) / (top - hem))), a = Math.atan2(x, z), q = Math.hypot(x, z / 0.9), R = 0.132 + (r1 - 0.132) * t;
    return smax(smax(Math.abs(q - R) * 0.85 - 0.0115, Math.max(hem - y, y - top), 0.008), 0.012 - Math.abs(Math.sin(a * gaps / 2 + 0.6)) * q, 0.01);
}, band(r1 + 0.05, hem - 0.04, top + 0.04, r1 + 0.04), color, 'skirt', 0.0115, extra);
// Cadarço em X no peito.
const lacing = (k, ys, g, color, w = 0.024) => { for (const y of ys) k.front(any(bar(-w, y - 0.013, w, y + 0.013, 0.005), bar(-w, y + 0.013, w, y - 0.013, 0.005)), g, color, [0, y], w + 0.014); };

export const LEGENDS = {
    knight: { make: k => {
        const red = '#c7374a', blue = '#33508f';
        k.gear.hood(STEEL, { size: 1.05, open: [0.205, 0.14], y: 1.1, drape: false, extra: METAL, hides: ['glasses'] });
        k.gear.hoodPrint(rect(0, 1.36, 0.016, 0.12), GOLD, { size: 1.05, g: 0.012, c: [0, 1.36], r: 0.15, extra: METAL });
        const rim = ellipsoid([0, 1.15, -0.018], [0.326, 0.323, 0.315]), hole = ellipsoid([0, 1.1, 0.27], [0.205, 0.14, 0.26]), edge = ellipsoid([0, 1.1, 0.27], [0.235, 0.168, 0.29]);
        k.gear.over((x, y, z) => smax(smax(rim(x, y, z), edge(x, y, z), 0.006), -hole(x, y, z), 0.01), { min: [-0.3, 0.88, 0.1], max: [0.3, 1.32, 0.36] }, GOLD, 0.0115, METAL);
        k.gear.over(strand([[0, 1.44, 0.06], [0, 1.6, 0.0], [0, 1.64, -0.14], [0, 1.5, -0.33], [0, 1.32, -0.42]], 0.05, 0.03, 12), { min: [-0.09, 1.22, -0.5], max: [0.09, 1.72, 0.14] }, red, 0.0125);
        k.long(STEEL, { g: 0.018, r0: 0.068, r1: 0.056, hand: '#8c97a8', extra: METAL }); k.plate(STEEL, { y0: 0.56, y1: 0.81, g: 0.036, extra: METAL }); k.front(heart(0, 0.7, 0.07), 0.042, red, [0, 0.69], 0.07);
        k.shoulders(STEEL, { r: [0.068, 0.052, 0.076], x: 0.158, extra: METAL }); k.shoulders(GOLD, { r: [0.05, 0.02, 0.079], x: 0.158, y: 0.772, extra: METAL }); k.bracers(STEEL, { x: 0.3, w: 0.045, r: 0.062, extra: METAL }); k.bracers(GOLD, { x: 0.342, w: 0.008, r: 0.066, extra: METAL });
        tassets(k, STEEL, { extra: METAL }); k.belt(BROWN, GOLD, { y: 0.54, g: 0.044 }); k.cape(blue); k.pants('#5d6a80', { hem: 0.12, r1: 0.06 }); k.tallBoots(STEEL, '#7a8699', { top: 0.24, cuff: GOLD, extra: METAL });
    } },
    viking: { make: k => {
        const fur = '#b08a62', leather = '#8a5a34';
        k.gear.crownCap(STEEL, { r: 0.284, h: 0.2, extra: METAL }); k.gear.ribbon(GOLD, { r: 0.292, h: 0.21, y: 1.295, half: 0.02, extra: METAL });
        k.gear.hat((x, y, z) => smax(ellipsoid([0, 1.33, -0.01], [0.293, 0.21, 0.289])(x, y, z), Math.max(Math.abs(x) - 0.018, 1.29 - y), 0.01), { min: [-0.05, 1.2, -0.33], max: [0.05, 1.58, 0.33] }, GOLD, 0.011, METAL);
        k.gear.horns([[0.24, 1.37, 0], [0.36, 1.39, 0], [0.43, 1.5, 0.01], [0.41, 1.62, 0.02]], 0.05, 0.009, '#fff1d4'); k.gear.pair([0.265, 1.372, 0], [0.026, 0.062, 0.062], GOLD, METAL);
        k.long('#5f7d8c', { hem: 0.5 }); k.plate(leather, { y0: 0.46, y1: 0.78, g: 0.03 }); for (const y of [0.6, 0.66]) for (const x of [-0.06, 0, 0.06]) k.ball([x, y, 0.158 - Math.abs(x) * 0.35], 0.011, GOLD, 'torso', 'body', METAL);
        k.mantle(fur, { r: [0.19, 0.072, 0.15], bumps: 11 }); k.cape('#6d4527', { top: 0.76, hem: 0.28, r1: 0.21 }); k.belt('#4b2e18', GOLD, { y: 0.52, g: 0.04, half: 0.022 });
        k.skirt(leather, { top: 0.5, hem: 0.37, r0: 0.135, r1: 0.172, pleats: 8, part: 'body' }); k.pants('#4c4a52', { hem: 0.12, r1: 0.06 }); k.bracers('#6d4527', { x: 0.31, r: 0.064 }); k.tallBoots('#6d4527', '#3f2818', { top: 0.23, cuff: fur });
    } },
    samurai: { make: k => {
        const red = '#b92c3f', dark = '#2d2a3a', lace = '#f3d9a4';
        k.gear.crownCap(dark, { r: 0.284, h: 0.2, ribs: 6 }); k.gear.brim(dark, { r: 0.385, curl: (x, z, q) => -smoothstep(0.24, 0.385, q) * 0.085 * (z < 0.1 ? 1 : 1 - smoothstep(0.1, 0.24, z)) }); k.gear.ribbon(GOLD, { r: 0.296, h: 0.215, y: 1.296, half: 0.012, extra: METAL });
        k.gear.horns([[0.02, 1.34, 0.285], [0.11, 1.44, 0.3], [0.17, 1.6, 0.27]], 0.02, 0.006, GOLD, METAL); k.gear.ball([0, 1.36, 0.285], [0.042, 0.042, 0.018], GOLD, METAL); k.gear.ball([0, 1.36, 0.3], [0.02, 0.02, 0.012], red);
        k.long(dark, { hand: dark }); k.plate(red, { y0: 0.53, y1: 0.8, g: 0.032 }); for (const y of [0.585, 0.645, 0.705]) k.stripe(y, 0.0075, 0.04, lace);
        for (const s of [-1, 1]) for (const [x, i] of [[0.175, 0], [0.225, 1], [0.275, 2]]) k.add('body', (a, y, z) => smax(Math.hypot(y - 0.765, z) - 0.088 - i * 0.004, Math.max(Math.abs(Math.abs(a) - x) - 0.0235, 0.735 - y), 0.01), { min: [s * x - 0.05, 0.69, -0.12], max: [s * x + 0.05, 0.89, 0.12] }, i % 2 ? '#d1495b' : red, 'arm', 0.0115);
        tassets(k, red, { gaps: 6, hem: 0.35 }); k.belt('#f6f0e2', null, { y: 0.54, g: 0.044, half: 0.02 }); k.strand([[0.03, 0.54, 0.165], [0.05, 0.48, 0.175]], 0.016, 0.012, '#f6f0e2', 'spine');
        k.bracers(dark, { x: 0.335, w: 0.02, r: 0.062 }); k.bracers(GOLD, { x: 0.312, w: 0.006, r: 0.065, extra: METAL });
        k.pants('#45405a', { hem: 0.14, r1: 0.075 }); k.tallBoots(dark, '#1d1a26', { top: 0.22, cuff: red }); // espada na cintura
        k.strand([[0.16, 0.5, 0.06], [0.2, 0.44, -0.2]], 0.014, 0.014, '#1d1a26', 'hips'); k.strand([[0.15, 0.515, 0.1], [0.16, 0.5, 0.06]], 0.018, 0.018, lace, 'hips');
    } },
    ninja: { make: k => {
        const c = '#3f4866', d = '#2c3249', red = '#d9384f';
        k.gear.hood(c, { open: [0.222, 0.12], y: 1.13, hides: ['beard'] }); k.gear.mask((x, y) => y - 1.03, d, { up: 0.011, y: [0.84, 1.1], z0: -0.02 });
        const shell = ellipsoid([0, 1.15, -0.018], [0.308, 0.305, 0.298]);
        k.gear.over((x, y, z) => smax(Math.abs(shell(x, y, z)) - 0.008, Math.abs(y - z * 0.1 - 1.262) - 0.026, 0.006), { min: [-0.34, 1.17, -0.34], max: [0.34, 1.36, 0.34] }, red, 0.011); k.gear.over(box([0, 1.292, 0.29], [0.07, 0.024, 0.01], 0.008), near([0, 1.292, 0.29], 0.09), STEEL, 0.0085, METAL);
        for (const s of [-1, 1]) k.gear.over(strand([[s * 0.02, 1.22, -0.31], [s * 0.06, 1.14, -0.4], [s * 0.1, 1.02, -0.43]], 0.026, 0.02, 6), { min: [Math.min(-0.03, s * 0.14), 0.97, -0.48], max: [Math.max(0.03, s * 0.14), 1.27, -0.26] }, red, 0.0105);
        k.long(c, { hand: d, hem: 0.45, r1: 0.054 }); k.strand([[0.085, 0.82, 0.05], [0.055, 0.75, 0.13], [-0.045, 0.59, 0.15]], 0.016, 0.016, d); k.strand([[-0.085, 0.82, 0.05], [-0.05, 0.74, 0.128], [0.005, 0.67, 0.14]], 0.016, 0.016, d);
        k.belt(red, null, { y: 0.53, g: 0.03, half: 0.022 }); k.strand([[-0.1, 0.53, 0.12], [-0.125, 0.42, 0.14], [-0.12, 0.34, 0.15]], 0.02, 0.017, red, 'hips'); k.bracers(d, { x: 0.315, w: 0.035, r: 0.06 });
        k.strand([[0.13, 0.86, -0.13], [-0.13, 0.5, -0.17]], 0.015, 0.015, '#1b1d2a', 'chest'); k.strand([[0.185, 0.935, -0.125], [0.135, 0.866, -0.13]], 0.018, 0.018, red, 'chest');
        k.pants(c, { hem: 0.13, r1: 0.064 }); k.tallBoots(d, '#1b1d2a', { top: 0.2, cuff: '#5a6488' });
    } },
    pirate: { both: true, make: k => {
        const red = '#b3343f', navy = '#2f3d63', hat = '#3a3040';
        if (k.f) {
            const cloth = ellipsoid([0, 1.18, -0.01], [0.292, 0.262, 0.282]), dots = [[-0.1, 1.33], [0.08, 1.36], [0, 1.4], [-0.17, 1.3], [0.18, 1.3]];
            k.gear.hat((x, y, z) => smax(cloth(x, y, z), 1.245 - y, 0.02), { min: [-0.34, 1.18, -0.34], max: [0.34, 1.5, 0.34] }, red, 0.0125);
            k.gear.hat((x, y, z) => smax(smax(cloth(x, y, z) - 0.007, 1.24 - y, 0.02), Math.min(...dots.map(([a, b]) => Math.hypot(x - a, y - b) - 0.014)), 0.003), { min: [-0.24, 1.26, 0], max: [0.24, 1.46, 0.34] }, CREAM, 0.009);
            k.gear.over(union(0.01, strand([[-0.27, 1.24, -0.1], [-0.36, 1.15, -0.14], [-0.37, 1.03, -0.13]], 0.032, 0.018, 6), strand([[-0.27, 1.24, -0.12], [-0.32, 1.12, -0.2]], 0.03, 0.016, 5)), { min: [-0.43, 0.98, -0.26], max: [-0.22, 1.3, -0.04] }, red, 0.0105);
        } else {
            // Tricórnio: a aba levantada faz três bicos.
            const wall = (x, z) => { const a = Math.atan2(x, z); return { q: Math.hypot(x, z + 0.01), up: 0.1 + 0.055 * Math.cos(a * 3), R: 0.29 + 0.05 * Math.cos(a * 3 + Math.PI) }; };
            k.gear.crownCap(hat, { h: 0.17 });
            k.gear.hat((x, y, z) => { const { q, up, R } = wall(x, z); return smax(Math.abs(q - R - (y - 1.28) * 0.12) * 0.8 - 0.0135, Math.max(1.262 - y, y - 1.28 - up), 0.012); }, { min: [-0.42, 1.18, -0.42], max: [0.42, 1.52, 0.42] }, hat, 0.0125);
            k.gear.hat((x, y, z) => { const { q, up, R } = wall(x, z); return Math.hypot(q - R - (y - 1.28) * 0.12, y - 1.28 - up) * 0.75 - 0.013; }, { min: [-0.42, 1.24, -0.42], max: [0.42, 1.5, 0.42] }, GOLD, 0.0105);
            k.gear.hat((x, y, z) => smax(any(disc(0, 1.365, 0.036), rect(0, 1.328, 0.02, 0.016))(x, y), Math.abs(z - 0.278) - 0.04, 0.004), { min: [-0.06, 1.24, 0.2], max: [0.06, 1.44, 0.36] }, CREAM, 0.0085);
            for (const s of [-1, 1]) k.gear.hat(ellipsoid([s * 0.014, 1.366, 0.317], [0.0105, 0.012, 0.008]), near([s * 0.014, 1.35, 0.317], 0.05), hat, 0.005);
        }
        k.gear.mask(any((x, y) => Math.hypot((x - 0.108) / 1.05, (y - 1.105) / 1.1) - 0.062, (x, y) => Math.abs(y - 1.16 - (0.1 - x) * 0.42) - 0.0095), DARK, { up: 0.007, y: [1.0, 1.36], z0: 0.0 }); k.gear.glasses();
        if (k.f) {
            k.long(CREAM, { r1: 0.076, end: 0.33, hem: 0.5 }); k.plate(BROWN, { y0: 0.5, y1: 0.67, g: 0.026 }); lacing(k, [0.56, 0.61], 0.032, GOLD);
            k.skirt(red, { hem: 0.3, r1: 0.2, pleats: 7, wave: 0.02 }); k.skirt('#7d2230', { hem: 0.3, r1: 0.2, pleats: 7, wave: 0.02, g: 0.008, from: 0.312 }); k.under('#7d2230'); k.tights('#4a3f52'); k.belt('#4b2e18', GOLD, { y: 0.515, g: 0.034 });
        } else {
            k.neck(); k.hands('skin', { from: 0.3 }); k.plate(CREAM, { y0: 0.49, y1: 0.82, g: 0.014, w: 0.1, side: 1 }); k.shirt(navy, { end: 0.33, r0: 0.073, r1: 0.076, hem: 0.46, g: 0.026, open: (x, y, z) => (z > 0 ? 0.05 + 0.02 * smoothstep(0.6, 0.83, y) - Math.abs(x) : -0.05) }); k.tails(navy, { hem: 0.24, gap: 0.07, r1: 0.2 }); k.cuffs(0.325, GOLD, 0.084);
            for (const s of [-1, 1]) for (const y of [0.56, 0.63, 0.7]) k.ball([s * 0.083, y, 0.137], [0.012, 0.012, 0.008], GOLD, 'torso', 'body', METAL);
            k.stripe(0.52, 0.026, 0.031, red); k.belt('#4b2e18', GOLD, { y: 0.52, g: 0.037, half: 0.013 }); k.pants('#6b5a4a', { hem: 0.2, r1: 0.06 });
        }
        k.tallBoots('#4b2e18', '#2c1a0d', { top: 0.24, cuff: '#6d4527' });
    } },
    cowboy: { both: true, make: k => {
        const hat = k.f ? '#f0e2cb' : '#8a5a34', plaid = k.f ? '#e0708c' : '#c44536', cloth = k.f ? '#fff3df' : '#e6b84c', lea = '#8a5a34';
        k.gear.brim(hat, { r: 0.43, curl: (x, z, q) => smoothstep(0.24, 0.43, q) * 0.12 * Math.pow(Math.min(1, Math.abs(x) / 0.4), 1.6) });
        k.gear.hat((x, y, z) => smax(ellipsoid([0, 1.34, -0.01], [0.258, 0.225, 0.262])(x, y, z) + Math.exp(-((x / 0.05) ** 2)) * smoothstep(1.45, 1.56, y) * 0.05, 1.262 - y, 0.02), { min: [-0.31, 1.18, -0.32], max: [0.31, 1.62, 0.31] }, hat, 0.013);
        k.gear.ribbon(k.f ? '#e0708c' : '#4b2e18', { r: 0.266, h: 0.235, y: 1.315, half: 0.02 }); k.gear.hat((x, y, z) => smax(star(0, 1.315, 0.034)(x, y), Math.abs(z - 0.268) - 0.014, 0.004), near([0, 1.3, 0.268], 0.07), GOLD, 0.0075, METAL);
        k.long(plaid, { hem: 0.5 }); k.wrap((u, y) => Math.max(Math.min(Math.abs(Math.abs(u) % 0.07 - 0.035) - 0.006, Math.abs((y + 1) % 0.06 - 0.03) - 0.006), y - 0.78), 0.018, '#f6d9a8', [0.52, 0.81]);
        k.vest(lea, { hem: 0.5, gap: 0.05, g: 0.032 }); k.scarf(cloth, { tail: false }); k.ball([0, 0.785, 0.125], [0.052, 0.04, 0.02], cloth, 'chest'); k.front(star(0.085, 0.69, 0.03), 0.038, GOLD, [0.085, 0.69], 0.045, METAL); k.belt('#4b2e18', GOLD, { g: 0.04, y: 0.51 });
        if (k.f) { k.skirt('#4f6fa0', { hem: 0.33, r1: 0.185, pleats: 6 }); k.skirt('#f0e2cb', { hem: 0.33, r1: 0.185, pleats: 6, wave: 0.02, g: 0.006, from: 0.342 }); k.under('#4f6fa0'); k.legs('skin', { low: 0.2 }); }
        else { k.pants('#4f6487', { hem: 0.16, r1: 0.062 }); for (const s of [-1, 1]) k.add('legs', (x, y, z) => smax(Math.hypot(x - s * 0.082, z) - 0.084, Math.max(0.2 - y, y - 0.41, 0.05 - x * s), 0.012), { min: [s * 0.1 - 0.1, 0.16, -0.12], max: [s * 0.1 + 0.1, 0.46, 0.12] }, lea, 'leg', 0.0125); }
        k.tallBoots(k.f ? '#b8663c' : '#6d4527', '#3f2818', { top: 0.23, cuff: k.f ? '#e0a06c' : '#8a5a34' }); for (const s of [-1, 1]) k.add('feet', ellipsoid([s * 0.087, 0.07, -0.085], [0.016, 0.016, 0.024]), near([s * 0.087, 0.07, -0.085], 0.045), GOLD, 'foot', 0.0075, METAL);
    } },
    pharaoh: { both: true, make: k => {
        const blue = '#2c5fae', teal = '#26a79a', linen = '#fdf6e6';
        // Pano listrado na cabeça, com as abas na frente dos ombros e a serpente na testa.
        k.gear.hood(GOLD, { size: 1.015, open: [0.228, 0.2], y: 1.075, drape: false });
        const cloth = ellipsoid([0, 1.15, -0.018], [0.311, 0.308, 0.301]), hole = ellipsoid([0, 1.075, 0.27], [0.236, 0.208, 0.26]);
        k.gear.over((x, y, z) => smax(smax(cloth(x, y, z), Math.abs(((y - Math.abs(x) * 0.35 + z * 0.15 + 2) * 11) % 1 - 0.5) / 11 - 0.0165, 0.004), -hole(x, y, z), 0.01), { min: [-0.35, 0.86, -0.35], max: [0.35, 1.5, 0.33] }, blue, 0.0115, { error: 0.004 });
        for (const s of [-1, 1]) {
            k.gear.over(box([s * 0.235, 0.9, 0.075], [0.062, 0.17, 0.032], 0.028), { min: [s * 0.235 - 0.1, 0.7, 0.02], max: [s * 0.235 + 0.1, 1.1, 0.14] }, GOLD, 0.0125);
            for (const y of [0.78, 0.84, 0.9, 0.96]) k.gear.over(box([s * 0.235, y, 0.075], [0.066, 0.014, 0.036], 0.01), { min: [s * 0.235 - 0.09, y - 0.035, 0.02], max: [s * 0.235 + 0.09, y + 0.035, 0.13] }, blue, 0.0105);
        }
        k.gear.over(strand([[0, 1.28, 0.285], [0, 1.36, 0.325], [0, 1.44, 0.31], [0, 1.45, 0.35]], 0.022, 0.016, 8), { min: [-0.05, 1.23, 0.24], max: [0.05, 1.5, 0.4] }, teal, 0.0095, METAL); k.gear.ball([0, 1.395, 0.325], [0.034, 0.036, 0.014], GOLD, METAL);
        k.neck(); k.arms(); k.shirt(linen, { end: 0.16, r0: 0.067, r1: 0.075, hem: 0.5 });
        for (const [r, c, y] of [[0.185, GOLD, 0.772], [0.16, blue, 0.79], [0.137, teal, 0.806], [0.114, GOLD, 0.82]]) k.add('body', (x, yy, z) => smax(ellipsoid([0, y, 0], [r, 0.036, r * 0.86])(x, yy, z), y - 0.02 - yy, 0.012), band(r + 0.04, y - 0.05, y + 0.07, r + 0.02), c, 'chest', 0.0115, c === GOLD ? METAL : {});
        for (const x of [0.2, 0.335]) k.cuffs(x, GOLD, 0.056); k.belt(GOLD, teal, { y: 0.535, g: 0.034, half: 0.022 });
        if (k.f) k.gown(linen, { trim: GOLD, top: 0.57, hem: 0.1, r0: 0.122, r1: 0.18, pleats: 10, wave: 0.007 });
        else { k.skirt(linen, { top: 0.53, hem: 0.3, r0: 0.134, r1: 0.178, pleats: 12, wave: 0.007 }); k.skirt(GOLD, { top: 0.53, hem: 0.3, r0: 0.134, r1: 0.178, pleats: 12, wave: 0.007, g: 0.006, from: 0.31 }); k.under(linen); k.legs('skin'); }
        const front = y => 0.142 + (0.53 - y) * 0.17; // faixa da frente, por cima da saia
        k.add('body', (x, y, z) => smax(Math.abs(z - front(y)) - 0.014, Math.max(Math.abs(x) - 0.034 - (0.53 - y) * 0.08, 0.31 - y, y - 0.53), 0.008), { min: [-0.08, 0.27, 0.1], max: [0.08, 0.56, 0.22] }, blue, 'skirt', 0.0105);
        for (const y of [0.35, 0.41, 0.47]) k.add('body', box([0, y, front(y) + 0.016], [0.036 + (0.53 - y) * 0.08, 0.0075, 0.006], 0.005), { min: [-0.08, y - 0.03, 0.12], max: [0.08, y + 0.03, 0.24] }, GOLD, 'skirt', 0.0085);
        k.sandals(BROWN, GOLD);
    } },
    greek: { both: true, make: k => {
        const w = '#fdfaf2', c = k.f ? '#7fa8e0' : '#c7374a';
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const p = k.gear.on(s * (10 + i * 19), 47 - i * 2.5, 1.17); k.gear.ball([p[0], p[1] + (i % 2 ? 0.018 : -0.006), p[2]], [0.026, 0.03, 0.022], GOLD, METAL); }
        k.gear.headband(GOLD, { y: 1.315, half: 0.008, slope: 0.05, size: 1.155, extra: METAL });
        k.neck(); k.arms(); k.shirt(w, { end: 0.14, r0: 0.067, r1: 0.076, hem: 0.5 });
        for (const z of [1, -1]) k.strand([[-0.125, 0.835, 0.0], [-0.07, 0.76, z * 0.125], [0.03, 0.66, z * 0.15], [0.125, 0.56, z * 0.1]], 0.026, 0.03, c);
        k.ball([-0.118, 0.832, 0.045], [0.024, 0.024, 0.015], GOLD, 'chest', 'body', METAL); k.belt(GOLD, null, { y: 0.56, g: 0.026, half: 0.012 });
        if (k.f) k.gown(w, { trim: GOLD, top: 0.57, hem: 0.1, r0: 0.115, r1: 0.215, pleats: 9, wave: 0.014 });
        else { const o = { top: 0.55, hem: 0.31, r0: 0.132, r1: 0.182, pleats: 9, wave: 0.014, part: 'body' }; k.skirt(w, o); k.skirt(GOLD, { ...o, g: 0.007, from: 0.322 }); k.under(w); k.legs('skin'); k.cape(c, { hem: 0.24, r1: 0.215 }); }
        k.cuffs(0.335, GOLD, 0.052); k.sandals('#b07a45', GOLD);
        for (const y of [0.13, 0.185]) k.add('feet', (x, yy, z) => smax(Math.hypot(Math.abs(x) - 0.0835, z + 0.003) - 0.057, Math.abs(yy - y - z * 0.3) - 0.008, 0.004), { min: [-0.16, y - 0.05, -0.08], max: [0.16, y + 0.05, 0.08] }, '#b07a45', 'leg', 0.0085);
    } },
    yukata: { both: true, make: k => {
        const c = k.f ? '#fbe4ec' : '#34507f', p = k.f ? '#ff6f9c' : '#e8f0fb';
        if (k.f) { k.gear.flower(-52, 34, '#ff8fb0', GOLD, { size: 0.048, k: 1.2 }); k.gear.flower(-70, 18, '#fff7ea', GOLD, { size: 0.034, k: 1.22 }); } else k.gear.headband('#f6f0e2', { half: 0.018, y: 1.28, slope: -0.1 });
        k.kimono(c, { trim: k.f ? '#d1495b' : '#f6f0e2', obi: k.f ? '#d1495b' : '#e6b84c', cord: k.f ? GOLD : '#8a5a34', hem: 0.12 });
        // Flores (ou folhas) espalhadas na barra.
        const list = [...sprinkled(13, 0.17, 0.5, 0.042, 6)], petal = k.f ? blossom : (a, b, r) => (x, y) => Math.max(Math.abs(Math.hypot(x - a, y - b) - r * 0.8) - r * 0.16, b - y - r * 0.1);
        k.over('around', marks(list, petal, 0.155), p, [0.12, 0.55]); k.over('around', marks(list.map(([a, y, r]) => [a, y, r * 0.3]), disc, 0.155), k.f ? GOLD : '#7fa8e0', [0.12, 0.55]);
        if (k.f) k.over('around', marks(sprinkled(20, 0.15, 0.52, 0.011, 44), blossom, 0.155), '#ffb3c9', [0.12, 0.55]);
        k.wrap(marks(sprinkled(6, 0.63, 0.76, 0.034, 12), petal, 0.14), 0.016, p, [0.6, 0.79]); k.sleeves(onSleeves(6, 0.036, petal, 18, [0.17, 0.29]), p);
        k.under(c); k.legs('skin', { low: 0.05 }); k.sandals('#9a6640', k.f ? '#d1495b' : '#34507f');
    } },
    akai: { both: true, make: k => {
        // Quimono vermelho e preto, com a máscara de raposa do lado da cabeça e o portal nas costas.
        const red = '#c8263c', black = '#2a2330', ivory = '#fffaf2', C0 = k.gear.on(47, 47, 1.27), far = k.gear.on(47, 47, 1.4), N = far.map((v, i) => v - C0[i]), l = Math.hypot(...N), n = N.map(v => v / l), ul = Math.hypot(n[2], n[0]), U = [n[2] / ul, 0, -n[0] / ul], V = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]];
        // A máscara é montada de frente (u = lado, v = alto, w = para fora) e encostada no cabelo.
        const put = shape => (x, y, z) => { const d = [x - C0[0], y - C0[1], z - C0[2]]; return shape(d[0] * U[0] + d[1] * U[1] + d[2] * U[2], d[0] * V[0] + d[1] * V[1] + d[2] * V[2], d[0] * n[0] + d[1] * n[1] + d[2] * n[2]); }, mask = (shape, color, cell = 0.007, extra = {}) => k.gear.over(put(shape), near(C0, 0.16), color, cell, { error: 0.0012, ...extra });
        const face = union(0.03, ellipsoid([0, 0.005, 0], [0.084, 0.074, 0.034]), ellipsoid([0, -0.045, 0.018], [0.036, 0.034, 0.036])), ears = mirror(cone([0.05, 0.05, 0], [0.072, 0.125, -0.004], 0.03, 0.005)), skin = union(0.012, face, ears), ink = (flat, up) => (u, v, w) => smax(smax(skin(u, v, w) - up, flat(Math.abs(u), v), 0.002), -w, 0.004);
        mask(skin, ivory, 0.0085); mask(ink(any(bar(0.05, 0.078, 0.064, 0.104, 0.009), bar(0.05, -0.012, 0.072, -0.004, 0.0035), bar(0.046, -0.026, 0.066, -0.024, 0.0035), disc(0, 0.045, 0.0105)), 0.0035), red, 0.0055); mask(ink(any(bar(0.022, 0.006, 0.054, 0.024, 0.0058), disc(0, -0.03, 0.0095)), 0.0038), black, 0.005);
        k.gear.headband(red, { y: 1.3, half: 0.01, slope: 0.05 });
        const hem = k.f ? 0.1 : 0.14; k.kimono(red, { trim: black, obi: black, cord: GOLD, hem, inner: CREAM });
        for (const s of [-1, 1]) k.add('body', box([s * 0.235, 0.628, 0], [0.068, 0.013, 0.053], 0.011), { min: [s * 0.235 - 0.1, 0.59, -0.09], max: [s * 0.235 + 0.1, 0.67, 0.09] }, GOLD, 'arm', 0.0105);
        for (const [color, g, y] of [[black, 0.007, 0.025], [GOLD, 0.011, 0.052]]) k.skirt(color, { top: 0.55, hem, r0: 0.128, r1: 0.166, pleats: 1, wave: 0.003, g, from: hem + y });
        // Nuvens e ondas douradas pintadas na seda.
        const wave = (a, b, r) => (x, y) => Math.max(Math.min(...[1, 0.66, 0.32].map(q => Math.abs(Math.hypot(x - a, y - b) - r * q) - r * 0.085)), b - y); k.over('around', marks(sprinkled(9, 0.24, 0.48, 0.046, 11), wave, 0.155), GOLD, [hem + 0.06, 0.54]); k.sleeves(onSleeves(4, 0.036, wave, 7, [0.17, 0.27]), GOLD);
        k.back(disc(0, 0.7, 0.055), 0.02, CREAM, [0, 0.7], 0.075); k.back(any(rect(0, 0.722, 0.04, 0.006), rect(0, 0.705, 0.032, 0.0045), rect(-0.022, 0.693, 0.0055, 0.033), rect(0.022, 0.693, 0.0055, 0.033)), 0.026, red, [0, 0.7], 0.06);
        k.under(black); k.legs('skin', { low: 0.05 }); k.sandals(black, red);
    } },
    prince: { both: true, make: k => {
        if (k.f) {
            const p = '#f58fb4', l = '#ffd3e2', deep = '#ff5f8d', big = { top: 0.6, hem: 0.11, r0: 0.1, r1: 0.285, pleats: 8, wave: 0.024 };
            k.gear.tiara(GOLD, { gem: deep }); k.neck(); k.arms(); k.hands('#fff7ea', { from: 0.25, g: 0.006 }); k.shirt(p, { end: 0.14, r0: 0.07, r1: 0.08, hem: 0.55 });
            for (const s of [-1, 1]) k.ball([s * 0.142, 0.79, 0], [0.058, 0.05, 0.062], l); k.plate(l, { y0: 0.56, y1: 0.75, g: 0.019, w: 0.05, side: 1 }); for (const y of [0.63, 0.69]) k.front(any(disc(-0.016, y, 0.013), disc(0.016, y, 0.013), disc(0, y, 0.008)), 0.024, deep, [0, y], 0.04);
            k.gown(p, big); k.skirt(l, { ...big, part: 'body', g: 0.009, from: 0.135 }); const swag = (u, y) => { const a = u / 0.14 * 4; return y - 0.235 - Math.abs(Math.sin(a)) * 0.05; }; k.over('around', (u, y) => Math.abs(swag(u, y)) - 0.0035, '#fff0f5', [0.2, 0.32]); k.over('around', marks(Array.from({ length: 8 }, (_, i) => [i * 45, 0.235, 0.027]), blossom, 0.24), deep, [0.19, 0.28]); k.over('around', marks(Array.from({ length: 8 }, (_, i) => [i * 45, 0.235, 0.009]), disc, 0.24), GOLD, [0.19, 0.28]); k.over('around', marks(sprinkled(22, 0.31, 0.54, 0.008, 14), (a, b, r) => star(a, b, r * 1.8, 4), 0.19), '#ffd3e2', [0.29, 0.56]);
            k.belt(GOLD, deep, { y: 0.585, g: 0.018, half: 0.011 }); k.ball([0, 0.8, 0.107], [0.016, 0.018, 0.012], deep, 'chest', 'body', METAL); k.sneakers(GOLD, '#c9a94f', deep);
        } else {
            const w = '#fbfaf6', b = '#4a78c8'; k.gear.crown(GOLD, { r: 0.165, h: 0.085, points: 5, gem: b });
            k.long(w, { g: 0.02, hem: 0.45 }); k.collar(b, 0.074, 0.02, 0.828); k.cuffs(0.345, b, 0.062); for (const y of [0.56, 0.63, 0.7]) k.front(rect(0, y, 0.052, 0.0065), 0.026, GOLD, [0, y], 0.065);
            for (const s of [-1, 1]) k.ball([s * 0.15, 0.815, 0], [0.052, 0.022, 0.056], GOLD, 'torso', 'body', METAL); k.strand([[-0.1, 0.83, 0.03], [-0.06, 0.74, 0.142], [0.06, 0.6, 0.162], [0.135, 0.51, 0.09]], 0.018, 0.02, b);
            k.belt(b, GOLD, { y: 0.51, g: 0.034 }); k.cape(b, { hem: 0.2 }); k.pants('#34507f', { hem: 0.12, r1: 0.06 }); k.tallBoots('#3d3448', '#26202e', { top: 0.23, cuff: GOLD });
        }
    } }
};
