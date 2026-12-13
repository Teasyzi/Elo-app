// Skins do Recanto: macacões de bichinho. APOSENTADO: hoje são modelados no Blender (painted.mjs e scripts/blender/skins/)
// e nada importa este arquivo; ficou só como consulta.

import { cone, ellipsoid, mirror, smax, strand, union } from './sdf.mjs';
import { near } from './outfits.mjs';
import { GLOW, GOLD, METAL, any, bar, disc, star } from './skin-kit.mjs';

const DARK = '#2b2733', PINK = '#ffb3c4';
// Espinhos ou crina no meio da cabeça e das costas: [ângulo, altura].
const crest = (k, color, spikes, { r0 = 0.04, r1 = 0.008, size = 1.06, extra } = {}) => {
    for (const [el, len] of spikes) { const a = k.gear.at(0, el, 0.95, size), b = k.gear.at(0, el, 1, size), n = a.map((v, i) => b[i] - v), l = Math.hypot(...n), t = a.map((v, i) => v + n[i] / l * len); k.gear.over(strand([a, t], r0, r1, 4), { min: a.map((v, i) => Math.min(v, t[i]) - r0 - 0.015), max: a.map((v, i) => Math.max(v, t[i]) + r0 + 0.015) }, Array.isArray(color) ? color[spikes.findIndex(s => s[0] === el) % color.length] : color, 0.0115, extra); }
};
const backSpikes = (k, color, { r = 0.032, ys = [0.74, 0.65, 0.56], z = -0.145 } = {}) => ys.forEach((y, i) => k.strand([[0, y, z - i * 0.008], [0, y - 0.015, z - 0.075 - i * 0.008]], r, 0.006, color, 'spine'));

export const ANIMALS = {
    cat: { make: k => {
        const c = '#f7a54a', d = '#d97a26'; k.suit(c, { belly: '#fff1da', pad: PINK, hand: '#fff1da', foot: '#fff1da' });
        k.gear.ears(c, PINK, { az: 40, el: 50, len: 0.15, r0: 0.085 }); k.gear.eyes(); k.gear.hoodPrint(any(bar(0, 1.42, 0, 1.5, 0.011), bar(-0.045, 1.43, -0.05, 1.48, 0.01), bar(0.045, 1.43, 0.05, 1.48, 0.01)), d, { size: 1.06, c: [0, 1.44], r: 0.09 });
        k.tail([[0, 0.5, -0.11], [0, 0.43, -0.24], [0.02, 0.52, -0.33], [0.05, 0.66, -0.31]], 0.036, 0.03, c); k.ball([0.05, 0.67, -0.31], 0.038, '#fff1da', 'hips', 'legs');
        k.collar('#d1495b', 0.105, 0.017, 0.815); k.ball([0, 0.79, 0.118], 0.026, GOLD, 'chest', 'body', METAL);
    } },
    bear: { make: k => {
        const c = '#a8714a', l = '#f0d2a4'; k.suit(c, { belly: l, pad: l, bw: 0.098 }); k.gear.pair(k.gear.at(42, 46, 1.1), [0.078, 0.078, 0.05], c); const i = k.gear.at(42, 46, 1.12); k.gear.pair([i[0], i[1], i[2] + 0.034], [0.045, 0.045, 0.03], l);
        k.gear.eyes({ el: 44 }); k.gear.ball(k.gear.at(0, 38, 1.03, 1.06), [0.062, 0.042, 0.035], l); k.gear.ball(k.gear.at(0, 41, 1.14, 1.06), [0.024, 0.017, 0.015], DARK);
        k.ball([0, 0.5, -0.155], 0.048, c, 'hips', 'legs'); k.bowtie('#d1495b', '#a8324a', 0.8, 1.6);
    } },
    bunny: { make: k => {
        const c = '#fff5f2'; k.suit(c, { belly: '#ffd3dd', pad: PINK }); const a = k.gear.at(20, 68, 0.94), t = [0.15, 1.72, -0.04];
        k.gear.horns([a, [0.12, 1.58, -0.02], t], 0.052, 0.042, c); k.gear.horns([[0.115, 1.52, 0.03], [0.128, 1.6, 0.03], [0.148, 1.7, 0.006]], 0.024, 0.02, PINK); k.gear.eyes({ r: 0.023 }); k.gear.ball(k.gear.at(0, 41, 1.02, 1.06), [0.018, 0.013, 0.012], '#ff8fa8');
        k.ball([0, 0.5, -0.165], 0.06, '#ffffff', 'hips', 'legs'); k.bowtie('#ff8fa8', '#ffd3dd', 0.8, 1.7);
    } },
    panda: { make: k => {
        const w = '#fbfaf6', b = '#34303f'; k.suit(w, { limb: b, hand: b, foot: b, pad: '#b9b3c4' }); k.gear.pair(k.gear.at(52, 52, 1.12), [0.074, 0.074, 0.05], b);
        for (const s of [-1, 1]) k.gear.ball(k.gear.at(s * 20, 43, 0.985, 1.06), [0.04, 0.05, 0.028], b); k.gear.pair(k.gear.at(19, 44, 1.06, 1.06), 0.018, '#ffffff'); k.gear.pair(k.gear.at(18, 44, 1.11, 1.06), 0.011, b); k.gear.ball(k.gear.at(0, 37, 1.03, 1.06), [0.025, 0.018, 0.016], b);
        k.ball([0, 0.5, -0.155], 0.048, w, 'hips', 'legs'); k.strand([[0.06, 0.62, 0.15], [-0.06, 0.74, 0.16]], 0.013, 0.013, '#7dbb4e'); k.ball([-0.07, 0.76, 0.162], [0.03, 0.015, 0.012], '#5f9c3a'); k.ball([-0.045, 0.775, 0.162], [0.015, 0.028, 0.011], '#8fd14f');
    } },
    frog: { make: k => {
        const c = '#6cc04a', l = '#dff5b1'; k.suit(c, { belly: l, pad: l, bw: 0.1 }); const p = k.gear.at(36, 56, 1.02, 1.06); k.gear.pair(p, 0.082, c); k.gear.pair([p[0], p[1] + 0.012, p[2] + 0.045], 0.056, '#ffffff'); k.gear.pair([p[0] - 0.003, p[1] + 0.016, p[2] + 0.082], [0.03, 0.034, 0.022], DARK); k.gear.pair([p[0] + 0.012, p[1] + 0.032, p[2] + 0.1], 0.01, '#ffffff');
        k.gear.hoodPrint((x, y) => Math.abs(y - 1.37 - x * x * 3.4) - 0.0075 + Math.max(0, Math.abs(x) - 0.1), '#3f8a2c', { size: 1.06, c: [0, 1.4], r: 0.14 }); k.gear.pair(k.gear.at(62, 27, 1.0, 1.06), [0.034, 0.024, 0.024], '#ff9fb5');
        k.strand([[0.1, 0.72, -0.15], [0, 0.69, -0.17], [-0.1, 0.72, -0.15]], 0.02, 0.02, '#4f9e35');
    } },
    dino: { make: k => {
        const c = '#4fa97c', o = '#ff9f45'; k.suit(c, { belly: '#f7ecb0', pad: '#f7ecb0' }); crest(k, o, [[62, 0.13], [90, 0.15], [118, 0.15], [146, 0.13], [172, 0.12]], { r0: 0.048 }); backSpikes(k, o);
        k.gear.eyes({ az: 28, el: 46, r: 0.028, white: '#ffffff' }); k.gear.pair(k.gear.at(9, 37, 1.0, 1.06), 0.009, '#2c6b4c');
        // Dentinhos em volta da abertura.
        for (const x of [-0.13, -0.08, -0.028, 0.028, 0.08, 0.13]) { const y = 1.085 + 0.188 * Math.sqrt(1 - (x / 0.212) ** 2), z = 0.262 - x * x * 2.4; k.gear.over(cone([x, y + 0.012, z], [x, y - 0.032, z + 0.004], 0.0175, 0.004), near([x, y, z], 0.06), '#ffffff', 0.0075); }
        k.tail([[0, 0.5, -0.1], [0, 0.4, -0.24], [0, 0.32, -0.38], [0, 0.33, -0.48]], 0.085, 0.016, c); for (const [y, z] of [[0.5, -0.22], [0.42, -0.33], [0.38, -0.43]]) k.tail([[0, y - 0.04, z], [0, y + 0.035, z - 0.015]], 0.024, 0.005, o);
        for (const [x, y] of [[0.1, 0.71], [-0.12, 0.66], [0.125, 0.55]]) k.ball([x, y, -0.115], [0.026, 0.026, 0.03], '#3b8a62');
    } },
    fox: { make: k => {
        const c = '#ef7d35', w = '#fff3e3'; k.suit(c, { belly: w, hand: DARK, foot: DARK, pad: null }); k.gear.ears(DARK, PINK, { az: 40, el: 50, len: 0.185, r0: 0.08 }); k.gear.ears(c, null, { az: 40, el: 50, len: 0.11, r0: 0.087, r1: 0.05 }); k.gear.eyes({ el: 46 });
        for (const s of [-1, 1]) k.gear.ball(k.gear.at(s * 60, 22, 0.975, 1.06), [0.06, 0.08, 0.06], w); k.gear.ball(k.gear.at(0, 40, 1.03, 1.06), [0.024, 0.018, 0.018], DARK);
        k.tail([[0, 0.48, -0.1], [0.03, 0.4, -0.24], [0.06, 0.48, -0.36]], 0.04, 0.088, c); k.tail([[0.06, 0.49, -0.37], [0.08, 0.6, -0.41]], 0.078, 0.014, w);
    } },
    penguin: { make: k => {
        const c = '#3a4668', w = '#fbfaf6', o = '#ffa43a'; k.suit(c, { belly: w, bw: 0.11, bh: 0.15, foot: o, hand: c }); k.gear.eyes({ az: 24, el: 46, r: 0.026, white: w }); k.gear.over(cone(k.gear.at(0, 39, 0.96, 1.06), k.gear.at(0, 30, 1.35, 1.06), 0.044, 0.01), near(k.gear.at(0, 35, 1.12, 1.06), 0.12), o, 0.01);
        k.gear.horns([k.gear.at(6, 88, 0.97, 1.06), [0.02, 1.54, 0.0], [0.05, 1.56, 0.03]], 0.02, 0.007, c); k.scarf('#e0485a', { R: 0.1 }); k.tail([[0, 0.48, -0.11], [0, 0.4, -0.2]], 0.05, 0.012, c); for (const s of [-1, 1]) k.ball([s * 0.39, 0.765, 0], [0.075, 0.05, 0.024], c, 'arm');
    } },
    shark: { make: k => {
        const c = '#6f93b8', w = '#f6fafd'; k.suit(c, { belly: w, bw: 0.1, bh: 0.14 }); k.gear.eyes({ az: 38, el: 40, r: 0.025 });
        k.gear.over((x, y, z) => smax(strand([[0, 1.42, -0.02], [0, 1.56, -0.06], [0, 1.66, -0.15]], 0.095, 0.02, 6)(x, y, z), Math.abs(x) - 0.021, 0.02), { min: [-0.05, 1.36, -0.22], max: [0.05, 1.72, 0.12] }, c, 0.0115);
        for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * Math.PI, x = Math.sin(a) * 0.205, y = 1.085 + Math.cos(a) * 0.18, z = 0.262 - x * x * 2.2 - (y - 1.085) ** 2 * 1.3; k.gear.over(cone([x, y, z], [x * 0.82, 1.085 + (y - 1.085) * 0.82, z + 0.01], 0.021, 0.004), near([x, y, z], 0.06), '#ffffff', 0.0085); }
        for (const x of [0.1, 0.12, 0.14]) k.strand([[x, 0.68, 0.11 - (x - 0.1) * 1.6], [x, 0.62, 0.118 - (x - 0.1) * 1.6]], 0.006, 0.006, '#4d6f93');
        k.tail([[0, 0.5, -0.1], [0, 0.42, -0.24], [0, 0.42, -0.36]], 0.075, 0.03, c); k.add('legs', (x, y, z) => smax(union(0.01, strand([[0, 0.42, -0.34], [0, 0.56, -0.46]], 0.05, 0.014, 4), strand([[0, 0.42, -0.34], [0, 0.31, -0.43]], 0.045, 0.012, 4))(x, y, z), Math.abs(x) - 0.018, 0.015), { min: [-0.05, 0.26, -0.5], max: [0.05, 0.6, -0.26] }, c, 'hips', 0.0115);
    } },
    cow: { make: k => {
        const w = '#fffaf2', b = '#4a3a3a'; k.suit(w, { belly: '#ffd3dd', bw: 0.07, bh: 0.09, hand: b, foot: b }); k.gear.horns([k.gear.at(34, 58, 0.94), [0.2, 1.48, 0.02], [0.2, 1.54, 0.03]], 0.034, 0.012, '#f0d9a8'); k.gear.horns([k.gear.at(66, 38, 0.95), [0.34, 1.33, 0.01], [0.4, 1.29, 0.03]], 0.04, 0.026, w); k.gear.eyes({ el: 45 });
        k.gear.ball(k.gear.at(0, 37, 1.0, 1.06), [0.08, 0.045, 0.035], '#ffc1cf'); for (const s of [-1, 1]) k.gear.ball(k.gear.at(s * 6, 38, 1.12, 1.06), [0.011, 0.014, 0.01], '#c76d85');
        k.gear.over((x, y, z) => smax(ellipsoid(k.gear.at(-30, 60, 1, 1.06), [0.1, 0.07, 0.09])(x, y, z), ellipsoid([0, 1.15, -0.018], [0.325, 0.322, 0.314])(x, y, z), 0.006), near(k.gear.at(-30, 60, 1, 1.06), 0.13), b, 0.0115); k.gear.over((x, y, z) => smax(ellipsoid(k.gear.at(140, 40, 1, 1.06), [0.12, 0.1, 0.1])(x, y, z), ellipsoid([0, 1.15, -0.018], [0.325, 0.322, 0.314])(x, y, z), 0.006), near(k.gear.at(140, 40, 1, 1.06), 0.15), b, 0.0115);
        k.wrap((u, y) => Math.min(Math.hypot((u - 0.19) / 1.2, y - 0.68) - 0.045, Math.hypot((u + 0.25) / 1.3, y - 0.57) - 0.05, Math.hypot((u + 0.17) / 1, y - 0.75) - 0.03, Math.hypot((u - 0.38) / 1.2, y - 0.6) - 0.05), 0.034, b, [0.48, 0.82]); const patch = (cx, cy, r) => (x, y) => { const a = Math.atan2(x - cx, y - cy); return Math.hypot((x - cx) * 1.1, (y - cy) * 0.85) - r * (0.86 + 0.14 * Math.sin(a * 3 + cy * 40)); }; k.over('front', any(patch(-0.1, 0.28, 0.037), patch(0.115, 0.37, 0.034), patch(0.06, 0.18, 0.026)), b, [0.1, 0.43]); k.over('back', any(patch(0.09, 0.33, 0.042), patch(-0.1, 0.22, 0.038)), b, [0.1, 0.43]); k.sleeves(any(patch(0.03, 0.2, 0.03), patch(-0.12, 0.28, 0.032), patch(0.14, 0.26, 0.026)), b);
        k.collar('#b5502a', 0.105, 0.015, 0.815); k.ball([0, 0.775, 0.13], [0.034, 0.034, 0.028], GOLD, 'chest', 'body', METAL); k.tail([[0, 0.5, -0.12], [0, 0.4, -0.19], [0.02, 0.27, -0.19]], 0.014, 0.012, w); k.tail([[0.02, 0.28, -0.19], [0.025, 0.21, -0.19]], 0.03, 0.012, b);
    } },
    pig: { make: k => {
        const c = '#ffb0be', d = '#f58aa0'; k.suit(c, { belly: '#ffd3da', hand: d, foot: d }); k.gear.ears(c, d, { az: 40, el: 48, len: 0.12, r0: 0.07, lean: 0.03 }); k.gear.eyes({ el: 47, r: 0.023 }); const p = k.gear.at(0, 37, 1.04, 1.06); k.gear.ball(p, [0.068, 0.05, 0.045], d); for (const s of [-1, 1]) k.gear.ball([s * 0.023, p[1] + 0.004, p[2] + 0.042], [0.011, 0.018, 0.01], '#c9566f');
        k.tail([[0, 0.5, -0.14], [0.035, 0.52, -0.17], [0.01, 0.56, -0.195], [-0.025, 0.525, -0.21], [0.015, 0.5, -0.235]], 0.016, 0.01, d); k.gear.bow(24, 72, '#7fb4ff', '#e2efff', 1.36);
    } },
    chick: { make: k => {
        const c = '#ffd84a', o = '#ff9838'; k.suit(c, { belly: '#fff0ae', foot: o, bw: 0.1 }); k.gear.eyes({ el: 46, r: 0.027 }); k.gear.over(cone(k.gear.at(0, 39, 0.95, 1.06), k.gear.at(0, 33, 1.28, 1.06), 0.038, 0.008), near(k.gear.at(0, 36, 1.1, 1.06), 0.1), o, 0.0095); k.gear.pair(k.gear.at(48, 33, 0.985, 1.06), [0.036, 0.026, 0.024], '#ff9fa0');
        for (const [x, z, h] of [[0, 0.01, 0.12], [0.035, -0.02, 0.09], [-0.035, -0.02, 0.09]]) k.gear.over(strand([[x * 0.5, 1.45, z], [x * 1.6, 1.45 + h, z - 0.02]], 0.03, 0.01, 5), near([x, 1.5, z], 0.12), c, 0.0095);
        k.wings([[0.07, 0.68, 0.07, 0.055, 5], [0.07, 0.64, 0.06, 0.045, -18]], c, { z: -0.155 }); k.tail([[0, 0.49, -0.12], [0, 0.55, -0.21]], 0.05, 0.016, c); k.bowtie('#5aa9e6', '#3d86c4', 0.8, 1.5);
    } },
    unicorn: { make: k => {
        const w = '#fbf5ff', hues = ['#ff8fb0', '#ffc46b', '#8fe0b0', '#8fc4ff', '#c39bff']; k.suit(w, { belly: '#f1dcff', hand: '#d9b8ff', foot: '#d9b8ff' });
        const a = k.gear.at(0, 62, 0.95, 1.06), t = k.gear.at(0, 64, 1.72, 1.06); k.gear.over((x, y, z) => cone(a, t, 0.04, 0.007)(x, y, z) + Math.abs(Math.sin((y + x * 0.6) * 95)) * 0.004, { min: [-0.08, 1.36, 0.05], max: [0.08, 1.7, 0.3] }, GOLD, 0.009, METAL); k.gear.ears(w, PINK, { az: 44, el: 50, len: 0.12, r0: 0.06 }); k.gear.eyes({ el: 42, az: 26 });
        for (let i = 0; i < 6; i++) { const p = k.gear.at(0, 84 + i * 21, 1.02, 1.06); k.gear.ball([p[0] + (i % 2 ? 0.018 : -0.018), p[1], p[2]], [0.052, 0.062, 0.062], hues[i % 5]); }
        hues.forEach((c, i) => k.tail([[(i - 2) * 0.014, 0.5, -0.12], [(i - 2) * 0.034, 0.44, -0.25], [(i - 2) * 0.045, 0.26, -0.28], [(i - 2) * 0.04, 0.18, -0.34]], 0.024, 0.01, c)); k.front(star(0, 0.6, 0.05), 0.042, '#ffd45e', [0, 0.6], 0.07, GLOW);
    } },
    dragon: { make: k => {
        const c = '#b8324a', d = '#f0a13c', l = '#ffd98a'; k.suit(c, { belly: l, hand: c, foot: c, pad: l }); for (const y of [0.52, 0.565, 0.61, 0.655]) k.front((x, yy) => Math.max(Math.abs(yy - y) - 0.004, Math.abs(x) - 0.07), 0.04, d, [0, y], 0.09);
        k.gear.horns([k.gear.at(30, 62, 0.94), [0.2, 1.53, -0.05], [0.24, 1.62, -0.14]], 0.04, 0.01, l); crest(k, d, [[66, 0.11], [92, 0.13], [120, 0.13], [148, 0.12]], { r0: 0.04 }); backSpikes(k, d); k.gear.eyes({ az: 30, el: 45, r: 0.028, white: '#ffe9a8' }); k.gear.pair(k.gear.at(8, 37, 1.02, 1.06), 0.013, '#7d1f33');
        k.batWings(d, c);
        k.tail([[0, 0.5, -0.1], [0, 0.38, -0.24], [0.02, 0.32, -0.38], [0.06, 0.38, -0.5]], 0.07, 0.016, c); k.tail([[0.06, 0.37, -0.49], [0.09, 0.45, -0.56]], 0.036, 0.004, d);
    } },
    bee: { make: k => {
        const y = '#ffcd38', b = '#3b3038', stripe = (yy, w) => k.wrap((u, v) => Math.abs(v - yy) - w, 0.036, b, [yy - 0.04, yy + 0.04]); k.suit(y, { hand: b, foot: b, legs: b }); stripe(0.72, 0.022); stripe(0.63, 0.022); stripe(0.54, 0.022); k.sleeves((u, x) => Math.min(Math.abs(x - 0.225) - 0.019, Math.abs(x - 0.31) - 0.019), b); k.gear.eyes({ el: 46, r: 0.03 }); k.gear.pair(k.gear.at(48, 32, 0.985, 1.06), [0.034, 0.024, 0.024], '#ff9fa0');
        k.gear.horns([k.gear.at(20, 70, 0.96), [0.13, 1.56, 0.06], [0.17, 1.62, 0.1]], 0.011, 0.009, b); k.gear.pair([0.172, 1.635, 0.105], 0.03, b); k.wings([[0.06, 0.74, 0.15, 0.072, 28], [0.06, 0.67, 0.11, 0.054, -14]], '#e6f5ff', { z: -0.168, thick: 0.02 }); k.tail([[0, 0.5, -0.11], [0, 0.46, -0.2], [0, 0.45, -0.26]], 0.055, 0.006, b);
    } }
};
