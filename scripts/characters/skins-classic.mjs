// Skins do Recanto: as famílias da primeira loja, refeitas no estilo do boneco novo.
// Cada skin: { make(k), both } — `both`: homem e mulher têm modelos diferentes (k.f diz qual é).

import { cone, ellipsoid, smax, smoothstep, strand, union } from './sdf.mjs';
import { near } from './outfits.mjs';
import { GLOW, GOLD, METAL, any, bar, disc, rect, scatter, lines, marks, moon, onSleeves, sprinkled, star, tube } from './skin-kit.mjs';

const cape = (k, color, lining) => { k.cape(color); if (lining) k.cape(lining, { r0: 0.112, r1: 0.22, hem: 0.185, half: 0.0085 }); };

export const CLASSIC = {
    king: { both: true, make: k => {
        const red = '#b3263c', cream = '#fff1da';
        k.gear.crown(GOLD, { h: 0.12, r: 0.19 });
        if (k.f) {
            k.long('#c93a56', { g: 0.012, hem: 0.52, hand: cream }); k.skirt('#c93a56', { top: 0.6, hem: 0.13, r0: 0.1, r1: 0.245, pleats: 7, wave: 0.016, part: 'body' }); k.skirt(GOLD, { top: 0.6, hem: 0.13, r0: 0.1, r1: 0.245, pleats: 7, wave: 0.016, part: 'body', g: 0.009, from: 0.145 });
            k.plate(cream, { y0: 0.45, y1: 0.8, g: 0.024, w: 0.05, side: 1 }); k.under('#c93a56'); k.legs('#fff1da', { low: 0.03 });
        } else {
            k.long('#7d1f38', { g: 0.018, hem: 0.44, hand: cream }); k.plate(cream, { y0: 0.44, y1: 0.82, g: 0.03, w: 0.036, side: 1 });
            for (const y of [0.6, 0.67, 0.74]) k.button(0, y, 0.135 + (0.74 - y) * 0.11, GOLD, 0.013); k.pants('#4a2036');
        }
        k.belt('#6d4527', GOLD, { y: 0.53, g: 0.034 }); k.cuffs(0.33, GOLD, 0.061); cape(k, red, '#8c1c30');
        k.mantle(cream, { bumps: 8 }); for (const a of [-60, -25, 25, 60, 130, 180, -130]) { const r = a * Math.PI / 180; k.ball([Math.sin(r) * 0.158, 0.797, Math.cos(r) * 0.128], [0.012, 0.017, 0.012], '#2e2430', 'chest'); }
        k.ball([0, 0.8, 0.14], [0.022, 0.025, 0.014], '#4cc3c7', 'chest', 'body', METAL); if (k.f) k.sneakers(GOLD, '#b88a2c', red); else k.tallBoots('#6d4527', '#3f2818', { cuff: cream });
    } },
    spacesuit: { make: k => {
        const white = '#f3f5f8', orange = '#f08a3c', grey = '#aab4c2';
        k.gear.hood(white, { size: 1.14, open: [0.228, 0.205], drape: false, hides: ['glasses'] });
        k.gear.over((x, y, z) => { const q = Math.hypot(x / 1.1, (y - 1.09) / 1.0); return smax(Math.abs(q - 0.2) - 0.02, Math.abs(z - 0.205) - 0.05, 0.012); }, { min: [-0.29, 0.84, 0.12], max: [0.29, 1.34, 0.3] }, grey, 0.012, METAL);
        k.gear.pair([0.335, 1.13, 0], [0.028, 0.06, 0.06], orange); k.gear.ball([0.2, 1.43, 0.08], [0.03, 0.03, 0.03], '#7fe3ff', GLOW);
        k.long(white, { g: 0.034, r0: 0.08, r1: 0.07, hem: 0.46, hand: grey, glove: 0.012 }); k.collar(grey, 0.094, 0.026, 0.83); k.cuffs(0.335, orange, 0.08); k.bracers(grey, { x: 0.2, w: 0.012, r: 0.082 });
        k.plate('#d9dfe8', { y0: 0.6, y1: 0.73, g: 0.05, w: 0.068, side: 1 }); k.front(any(disc(-0.032, 0.685, 0.013)), 0.06, '#ff5d5d', [-0.032, 0.685], 0.035, GLOW); k.front(disc(0.002, 0.685, 0.013), 0.06, '#5dff9b', [0.002, 0.685], 0.035, GLOW); k.front(rect(0, 0.64, 0.044, 0.012), 0.06, '#4b5566', [0, 0.64], 0.06);
        k.backpack('#dfe4ec', grey); k.belt(grey, orange, { y: 0.5, g: 0.046 });
        k.pants(white, { hem: 0.12, r1: 0.076 }); k.stripe(0.49, 0.012, 0.034, grey, 'legs'); k.tallBoots(grey, '#5c6675', { top: 0.2, cuff: orange });
    } },
    swat: { make: k => {
        const navy = '#42506b', black = '#2b3242', grey = '#74819a';
        k.gear.crownCap(black, { r: 0.288, h: 0.185 }); k.gear.ribbon(grey, { r: 0.296, h: 0.195, y: 1.3, half: 0.014 });
        k.gear.horns([[0.24, 1.29, 0.04], [0.268, 1.18, 0.02], [0.262, 1.08, 0.02]], 0.026, 0.016, black); k.gear.goggles(grey, '#1d2230', '#79c7e8', { y: 1.33, far: 1.36 });
        k.long(navy, { hand: black, g: 0.016 }); k.plate(black, { y0: 0.53, y1: 0.79, g: 0.04, w: 0.118 });
        for (const x of [-0.072, 0, 0.072]) k.front(rect(x, 0.585, 0.028, 0.03), 0.053, '#3b4560', [x, 0.585], 0.05);
        k.front(any(rect(0, 0.69, 0.052, 0.019)), 0.047, '#e8edf5', [0, 0.69], 0.075); k.shoulders(black, { r: [0.052, 0.036, 0.06] }); k.bracers(black, { x: 0.245, w: 0.028, r: 0.066 });
        k.belt('#3a4254', grey, { g: 0.034 }); k.pants(navy, { hem: 0.12, r1: 0.07 }); for (const s of [-1, 1]) k.add('legs', ellipsoid([s * 0.086, 0.275, 0.062], [0.045, 0.045, 0.028]), near([s * 0.086, 0.275, 0.062], 0.07), black, 'leg', 0.0115);
        k.tallBoots(black, '#0f1218', { top: 0.17 });
    } },
    farmer: { both: true, make: k => {
        const denim = '#4d78a8', plaid = k.f ? '#d95d6a' : '#c9503f';
        k.gear.brim('#e6bd62', { r: 0.43, curl: (x, z, q) => smoothstep(0.26, 0.43, q) * 0.04 * Math.cos(Math.atan2(x, z) * 2) }); k.gear.crownCap('#e6bd62'); k.gear.ribbon(k.f ? '#d95d6a' : '#5b8f4d'); if (k.f) k.gear.flower(38, 33, '#fff7ea', GOLD, { k: 1.3, size: 0.04 });
        k.short(plaid, { end: 0.22, r1: 0.07, hem: 0.5 }); k.collar('#fff3df', 0.07, 0.018);
        k.wrap((u, y) => Math.max(Math.min(Math.abs(Math.abs(u) % 0.07 - 0.035) - 0.006, Math.abs((y + 1) % 0.06 - 0.03) - 0.006), y - 0.8), 0.017, '#fff3df', [0.6, 0.83]);
        const bib = k.torso(0.028); k.add('body', (x, y, z) => smax(smax(bib(x, y, z), y - 0.59 - smoothstep(0, 0.1, z) * 0.11, 0.012), smax(0.465 - y, Math.abs(x) - 0.088 - smoothstep(0.64, 0.56, y) * 0.2, 0.015), 0.012), { min: [-0.21, 0.43, -0.19], max: [0.21, 0.75, 0.19] }, denim, 'torso', 0.0105);
        for (const s of [-1, 1]) { const strap = k.torso(0.03); k.add('body', (x, y, z) => smax(strap(x, y, z), smax(Math.abs(x - s * 0.06) - 0.0165, 0.585 - y, 0.004), 0.005), { min: [s * 0.06 - 0.04, 0.55, -0.18], max: [s * 0.06 + 0.04, 0.88, 0.18] }, denim, 'torso', 0.009); k.button(s * 0.06, 0.685, 0.13, GOLD, 0.0135); }
        k.plate('#e6bd62', { y0: 0.595, y1: 0.655, g: 0.037, w: 0.042, side: 1 });
        if (k.f) { k.skirt(denim, { top: 0.53, hem: 0.33, r0: 0.13, r1: 0.19, pleats: 6 }); k.under(denim); k.legs('skin', { low: 0.2 }); k.tallBoots('#7fae5a', '#4d7335', { top: 0.22, cuff: '#a7cf7d' }); }
        else { k.pants(denim, { hem: 0.2, r1: 0.07 }); k.tallBoots('#8a5a34', '#573619', { top: 0.23, cuff: '#a87445' }); }
    } },
    'casual-hoodie': { make: k => {
        const c = '#f0764f', dark = '#d45b36', cream = '#fff3df';
        k.gear.crownCap('#3d4660', { h: 0.2 }); k.gear.visor('#f0764f'); k.gear.ball([0, 1.535, -0.02], 0.018, '#f0764f');
        k.long(c, { g: 0.026, r0: 0.074, r1: 0.063, hem: 0.46 }); k.stripe(0.474, 0.013, 0.031, dark); k.cuffs(0.35, dark, 0.062);
        const hood = (x, y, z) => Math.hypot(Math.hypot(x, (z + 0.01) / 1.05) - 0.092, y - 0.815 + z * 0.16) - 0.034;
        k.add('body', union(0.03, hood, ellipsoid([0, 0.79, -0.115], [0.095, 0.065, 0.05])), { min: [-0.18, 0.69, -0.21], max: [0.18, 0.9, 0.16] }, dark, 'chest');
        k.front((x, y) => Math.max(Math.abs(x) - 0.075 - (0.6 - y) * 0.25, Math.abs(y - 0.55) - 0.035), 0.036, dark, [0, 0.55], 0.11); k.front(star(0, 0.69, 0.05), 0.034, cream, [0, 0.69], 0.07);
        for (const s of [-1, 1]) k.strand([[s * 0.035, 0.795, 0.116], [s * 0.038, 0.755, 0.134]], 0.007, 0.0095, cream);
        k.pants('#3d4660', { hem: 0.12, r1: 0.068, cuff: '#2f374d' }); k.sneakers(cream, c, c);
    } },
    suit: { both: true, make: k => {
        const c = k.f ? '#39466b' : '#2c3350', dark = k.f ? '#2c3757' : '#1f2540', white = '#fbf8f2';
        if (k.f) k.gear.bow(150, 30, '#d9a441', '#f6dfa4', 1.22); else { k.gear.brim('#2c3350', { r: 0.365, curl: (x, z, q) => smoothstep(0.26, 0.37, q) * 0.028 * Math.abs(x) / 0.3 }); k.gear.crownCap('#2c3350', { h: 0.185, r: 0.262 }); k.gear.ribbon('#d9a441', { r: 0.27, h: 0.195, half: 0.016 }); }
        k.neck(); k.hands('skin', { from: 0.33 });
        const inner = k.torso(0.012); k.add('body', (x, y, z) => smax(smax(smax(inner(x, y, z), Math.abs(x) - 0.085, 0.01), 0.53 - y, 0.01), 0.01 - z, 0.01), { min: [-0.12, 0.5, -0.02], max: [0.12, 0.86, 0.17] }, white, 'torso', 0.01);
        k.shirt(c, { end: 0.34, r0: 0.072, r1: 0.058, hem: 0.45, g: 0.026, open: (x, y, z) => (z > 0 ? 0.06 * smoothstep(0.6, 0.83, y) - Math.abs(x) : -0.05) });
        const pin = k.f ? '#5a6890' : '#4a5378', v = lines(0.021, 0.0011); k.wrap(u => v(u), 0.026, pin, [0.44, 0.84]); k.sleeves(u => v(u), pin, { x: [0.1, 0.35] }); for (const m of ['front', 'back']) k.over(m, x => v(x), pin, [0.08, 0.45]); k.lapels(dark, '#151a30', { gap: 0.012, low: 0.625 }); k.button(0.018, 0.6, 0.158); k.button(0.018, 0.55, 0.163);
        k.collar(white, 0.06, 0.016, 0.832); k.cuffs(0.345, white, 0.05); k.front(rect(0.072, 0.7, 0.019, 0.006), 0.034, '#d9a441', [0.072, 0.7], 0.035);
        if (k.f) { k.bowtie('#d9a441', '#f6dfa4'); k.pants(c, { hem: 0.1, r1: 0.068 }); k.sneakers('#f6efe2', '#d9a441', '#d9a441'); } else { k.tie('#d9a441'); k.pants(c, { hem: 0.09, r1: 0.064 }); k.sneakers('#3a2a26', '#241917', '#3a2a26'); }
    } },
    worker: { make: k => {
        const org = '#f58b2e', lime = '#f7f06d', jeans = '#46618a';
        k.gear.crownCap('#f7c531', { r: 0.288, h: 0.2 }); k.gear.hat((x, y, z) => smax(ellipsoid([0, 1.33, -0.01], [0.3, 0.215, 0.297])(x, y, z), Math.max(Math.abs(x) - 0.032, 1.3 - y), 0.012), { min: [-0.07, 1.22, -0.34], max: [0.07, 1.6, 0.34] }, '#ffdc62', 0.0125); k.gear.visor('#f7c531', { w: 0.2, l: 0.11, z: 0.255 });
        k.short('#f2f0ea', { hem: 0.48 }); k.vest(org, { gap: 0.02, g: 0.03 }); for (const y of [0.56, 0.66]) k.wrap((u, yy) => Math.max(Math.abs(yy - y) - 0.012, 0.018 - Math.abs(u)), 0.034, lime, [y - 0.04, y + 0.04], GLOW);
        k.belt('#7a4a2a', '#b9c0cc', { g: 0.036 }); for (const s of [-1, 1]) k.ball([s * 0.125, 0.455, 0.05], [0.036, 0.045, 0.042], '#8f5a34', 'hips');
        k.strand([[-0.135, 0.49, 0.06], [-0.142, 0.39, 0.07]], 0.011, 0.011, '#c98a4b', 'hips'); k.ball([-0.142, 0.38, 0.075], [0.016, 0.017, 0.04], '#7d8796', 'hips', 'body', METAL);
        k.hands('#d9a35a', { from: 0.34, g: 0.01 }); k.pants(jeans, { hem: 0.13, r1: 0.069, cuff: '#5d7aa6' }); k.tallBoots('#a8713a', '#5c3c1c', { top: 0.165 });
    } },
    beach: { both: true, make: k => {
        const teal = '#22a6a1', yellow = '#ffd45e', coral = '#ff7f66';
        if (k.f) { k.gear.flower(52, 32, coral, yellow, { size: 0.05, k: 1.18 }); k.gear.flower(72, 14, '#fff3df', yellow, { size: 0.034, k: 1.2 }); } else k.gear.goggles('#20343c', '#ff7f66', '#1f3a4a', { y: 1.31 });
        k.short(k.f ? coral : teal, { end: 0.21, r1: 0.073, hem: 0.465, g: 0.016 });
        k.wrap(scatter(13, 0.5, 0.76, 0.03, (x, y, r) => star(x, y, r, 5), 11), 0.021, yellow, [0.46, 0.8]); k.wrap(scatter(9, 0.5, 0.76, 0.014, disc, 29), 0.0225, '#fff7ea', [0.46, 0.8]);
        for (const s of [-1, 1]) k.strand([[s * 0.06, 0.835, 0.06], [s * 0.056, 0.775, 0.112], [s * 0.008, 0.7, 0.125]], 0.02, 0.009, k.f ? '#ff9c86' : '#33bdb6');
        if (k.f) { k.skirt(yellow, { hem: 0.36, r1: 0.185, pleats: 7 }); k.under('#ffb84a'); k.legs('skin'); k.sandals('#c98a4b', coral); }
        else { k.pants(coral, { hem: 0.29, r1: 0.056 }); k.stripe(0.5, 0.012, 0.02, '#fff7ea', 'legs'); k.legs('skin'); k.sandals('#2b5d6b', yellow); }
        // Colar de flores.
        for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.52; k.ball([Math.sin(a) * 0.092, 0.812 - Math.cos(a) * 0.03, Math.cos(a) * 0.098 + 0.012], 0.0215, [coral, '#fff7ea', yellow][i % 3] === (k.f ? coral : '') ? '#ff5f8d' : [coral, '#fff7ea', yellow][i % 3], 'chest'); }
    } },
    adventurer: { make: k => {
        const khaki = '#c9a566', olive = '#6f7f45', brown = '#7a4e2c';
        k.gear.brim('#8a5c35', { r: 0.39, curl: (x, z, q) => smoothstep(0.25, 0.39, q) * 0.06 * Math.pow(Math.abs(x) / 0.39, 1.5) }); k.gear.crownCap('#8a5c35', { h: 0.2, r: 0.264 }); k.gear.ribbon('#4f331d', { r: 0.271, h: 0.21 });
        k.long(khaki, { end: 0.26, r0: 0.07, r1: 0.068, hem: 0.47 }); k.cuffs(0.265, '#dcbd83', 0.068); k.collar('#dcbd83', 0.07, 0.02); k.vest(olive, { gap: 0.03, g: 0.032 });
        for (const s of [-1, 1]) { k.front(rect(s * 0.078, 0.645, 0.026, 0.024), 0.036, '#84955a', [s * 0.078, 0.645], 0.05); k.front(rect(s * 0.078, 0.56, 0.03, 0.026), 0.036, '#84955a', [s * 0.078, 0.56], 0.05); }
        k.scarf('#c94f3d', { tail: false }); k.backpack(brown, '#95643c'); k.ball([0, 0.825, -0.19], [0.1, 0.034, 0.034], '#c9a566', 'chest'); k.belt(brown, GOLD, { g: 0.036 });
        k.pants('#8b7350', { hem: 0.14, r1: 0.068 }); k.tallBoots(brown, '#402615', { top: 0.2, cuff: '#95643c' });
    } },
    punk: { both: true, make: k => {
        const black = '#23212c', pink = '#ff4d8d', steel = '#b9c2d0';
        // Moicano colorido por cima do cabelo.
        k.gear.over(union(0.012, ...Array.from({ length: 8 }, (_, i) => { const el = 34 + i * 17, p = k.gear.on(0, el, 1.02), q = [0, p[1] + Math.sin(el * Math.PI / 180) * 0.16 + 0.02, p[2] + Math.cos(el * Math.PI / 180) * 0.15 - 0.02]; return strand([p, q], 0.044, 0.01, 4); })), { min: [-0.08, 1.2, -0.46], max: [0.08, 1.68, 0.44] }, pink, 0.0115);
        k.neck(); k.hands('skin', { from: 0.3 }); const inner = k.torso(0.012); k.add('body', (x, y, z) => smax(smax(inner(x, y, z), 0.46 - y, 0.01), Math.abs(x) - 0.12, 0.01), { min: [-0.16, 0.42, -0.17], max: [0.16, 0.86, 0.17] }, '#f4f1ea', 'torso', 0.0115);
        k.front((x, y) => Math.min(star(0, 0.655, 0.045)(x, y)), 0.018, pink, [0, 0.655], 0.06);
        k.shirt(black, { end: 0.335, r0: 0.073, r1: 0.06, hem: 0.49, g: 0.027, open: (x, y, z) => (z > 0 ? 0.052 + 0.03 * smoothstep(0.65, 0.83, y) - Math.abs(x) : -0.05) });
        for (const s of [-1, 1]) { k.strand([[s * 0.085, 0.835, 0.045], [s * 0.085, 0.77, 0.122], [s * 0.066, 0.66, 0.142]], 0.027, 0.012, '#34313f'); for (const i of [0, 1, 2]) k.ball([s * (0.13 + i * 0.026), 0.832 - i * 0.003, 0], [0.011, 0.02, 0.011], steel, 'torso', 'body', METAL); }
        k.belt('#17151d', steel, { g: 0.03 }); for (const s of [-1, 1]) k.bracers('#17151d', { x: 0.352, w: 0.014, r: 0.056 });
        if (k.f) { k.skirt('#b3263c', { hem: 0.35, r1: 0.185, pleats: 8, wave: 0.014 }); k.skirt('#23212c', { hem: 0.35, r1: 0.185, pleats: 8, wave: 0.014, g: 0.006, from: 0.375 }); k.under(black); k.tights('#2f2b3a'); } else { k.pants('#34313f', { hem: 0.12, r1: 0.062 }); }
        k.tallBoots('#17151d', pink, { top: k.f ? 0.24 : 0.19 });
    } },
    formal: { both: true, make: k => {
        if (k.f) {
            const c = '#7b4bd1', light = '#b394f2'; k.gear.tiara('#f3e6c4', { gem: '#b394f2' });
            k.short(c, { end: 0.15, r0: 0.07, r1: 0.076, hem: 0.55, g: 0.01 }); k.hands(light, { from: 0.25, g: 0.005 }); const big = { top: 0.6, hem: 0.12, r0: 0.1, r1: 0.26, pleats: 8, wave: 0.02, part: 'body' };
            k.skirt(c, big); k.skirt(light, { ...big, g: 0.01, from: 0.14 }); k.skirt(light, { ...big, hem: 0.2, g: 0.004, from: 0.3, r1: 0.2 }); k.wrap(scatter(12, 0.6, 0.76, 0.012, disc, 5), 0.014, '#fff3df', [0.57, 0.79], GLOW); k.over('around', marks(sprinkled(34, 0.2, 0.55, 0.009, 6), (a, b, r) => star(a, b, r * 1.7, 4), 0.2), '#e6d8ff', [0.17, 0.57], GLOW); k.belt(light, '#f3e6c4', { y: 0.58, g: 0.02, half: 0.016 });
            k.under(c); k.legs('skin', { low: 0.06 }); k.sneakers('#f3e6c4', '#c9a94f', light);
        } else {
            const c = '#1f2233', satin = '#343a55'; k.gear.hat(tube(1.262, 1.58, 0.246, 0.262), { min: [-0.31, 1.18, -0.31], max: [0.31, 1.66, 0.31] }, c, 0.0135); k.gear.brim(c, { r: 0.355, curl: (x, z, q) => smoothstep(0.26, 0.36, q) * 0.02 }); k.gear.hat(tube(1.285, 1.33, 0.256, 0.259), { min: [-0.3, 1.2, -0.3], max: [0.3, 1.4, 0.3] }, '#8b2f4a', 0.012);
            k.neck(); k.hands('#fbf8f2', { from: 0.33, g: 0.005 }); const inner = k.torso(0.012); k.add('body', (x, y, z) => smax(smax(smax(inner(x, y, z), Math.abs(x) - 0.095, 0.01), 0.5 - y, 0.01), 0.01 - z, 0.01), { min: [-0.12, 0.47, -0.02], max: [0.12, 0.86, 0.17] }, '#fbf8f2', 'torso', 0.01);
            k.shirt(c, { end: 0.34, r0: 0.071, r1: 0.058, hem: 0.49, g: 0.025, open: (x, y, z) => (z > 0 ? 0.03 + 0.05 * smoothstep(0.56, 0.83, y) - Math.abs(x) : -0.05) }); k.lapels(satin, '#12141f', { g: 0.025, gap: 0.036, low: 0.58 });
            for (const y of [0.57, 0.63, 0.69]) k.button(0, y, 0.134, '#2c2c3a', 0.008); k.bowtie('#8b2f4a', '#8b2f4a', 0.8, 1.15); k.stripe(0.515, 0.02, 0.03, '#8b2f4a'); k.tails(c, { hem: 0.24, gap: 0.09, top: 0.52 });
            k.pants(c, { hem: 0.09, r1: 0.063 }); k.sneakers('#15161f', '#0e0f16', '#15161f');
        }
    } },
    medieval: { both: true, make: k => {
        if (k.f) {
            const g = '#3f7d5a', cream = '#f6e7c6'; for (const [a, c] of [[-50, '#fff7ea'], [-25, '#ff9fb5'], [0, '#fff7ea'], [25, '#ffd45e'], [50, '#ff9fb5']]) k.gear.flower(a, 46 - Math.abs(a) * 0.12, c, GOLD, { size: 0.03, k: 1.17 }); k.gear.headband('#5b8f4d', { y: 1.33, half: 0.012, slope: 0.1 });
            k.long(cream, { end: 0.34, r0: 0.07, r1: 0.075, hem: 0.5, g: 0.012 }); k.plate(g, { y0: 0.5, y1: 0.72, g: 0.024 }); for (const s of [-1, 1]) k.strand([[s * 0.07, 0.7, 0.11], [s * 0.078, 0.79, 0.07], [s * 0.07, 0.81, 0]], 0.018, 0.018, g);
            for (const y of [0.6, 0.64, 0.68]) k.front(any(bar(-0.022, y - 0.012, 0.022, y + 0.012, 0.005), bar(-0.022, y + 0.012, 0.022, y - 0.012, 0.005)), 0.03, cream, [0, y], 0.035);
            const big = { top: 0.58, hem: 0.11, r0: 0.11, r1: 0.215, pleats: 6, wave: 0.014, part: 'body' }; k.skirt(g, big); k.skirt(GOLD, { ...big, g: 0.009, from: 0.125 }); k.belt('#7a4e2c', GOLD, { y: 0.53, g: 0.03 }); k.under(g); k.legs(cream, { low: 0.05 }); k.boots('#7a4e2c', '#4b2e18', 0.16);
        } else {
            const blue = '#3c5a94', steel = '#aeb8c6'; k.gear.crownCap(steel, { r: 0.285, h: 0.19, extra: METAL }); k.gear.ribbon('#8c97a8', { r: 0.293, h: 0.2, y: 1.29, half: 0.018, extra: METAL }); k.gear.hat((x, y, z) => smax(ellipsoid([0, 1.19, 0.262], [0.019, 0.12, 0.042])(x, y, z), 1.18 - y, 0.01), { min: [-0.05, 1.06, 0.18], max: [0.05, 1.36, 0.36] }, '#8c97a8', 0.0095, METAL);
            k.long('#8c97a8', { r0: 0.07, r1: 0.06, g: 0.016, extra: METAL, hand: '#7a4e2c' }); k.plate(blue, { y0: 0.4, y1: 0.8, g: 0.032, w: 0.1 }); k.skirt(blue, { top: 0.53, hem: 0.34, r0: 0.13, r1: 0.172, pleats: 4, part: 'body' }); k.skirt(GOLD, { top: 0.53, hem: 0.34, r0: 0.13, r1: 0.172, pleats: 4, part: 'body', g: 0.008, from: 0.35 });
            k.front(any(rect(0, 0.66, 0.012, 0.055), rect(0, 0.675, 0.04, 0.012)), 0.04, GOLD, [0, 0.66], 0.08); k.belt('#7a4e2c', GOLD, { g: 0.044, y: 0.52 }); k.shoulders(steel, { extra: METAL }); k.pants('#8c97a8', { hem: 0.12, r1: 0.062 }); k.tallBoots('#7a4e2c', '#4b2e18', { top: 0.22, cuff: '#95643c' });
        }
    } },
    witch: { both: true, make: k => {
        const p = '#5a3b8c', dark = '#3c2763', green = '#9be15d';
        k.gear.brim(dark, { r: 0.43, curl: (x, z, q) => smoothstep(0.25, 0.43, q) * 0.045 * Math.sin(Math.atan2(x, z) * 3 + 1) }); k.gear.hat(union(0.03, tube(1.262, 1.4, 0.262, 0.2), cone([0, 1.38, -0.01], [0.02, 1.58, -0.03], 0.17, 0.085), strand([[0.02, 1.56, -0.03], [0.045, 1.7, -0.07], [0.14, 1.75, -0.11]], 0.085, 0.02)), { min: [-0.32, 1.18, -0.32], max: [0.32, 1.83, 0.32] }, dark, 0.0135);
        k.gear.hat(tube(1.285, 1.335, 0.268, 0.246), { min: [-0.31, 1.2, -0.31], max: [0.31, 1.42, 0.31] }, green, 0.0115); k.gear.hat((x, y, z) => smax(Math.abs(Math.max(Math.abs(x), Math.abs(y - 1.31)) - 0.033) - 0.0095, Math.abs(z - 0.262) - 0.02, 0.005), { min: [-0.06, 1.2, 0.2], max: [0.06, 1.38, 0.32] }, GOLD, 0.0085, METAL);
        k.long(p, { end: 0.33, r0: 0.07, r1: 0.085, g: 0.014, hem: 0.5 }); k.mantle(dark, { r: [0.16, 0.06, 0.128], bumps: 0 }); k.ball([0, 0.8, 0.135], [0.019, 0.023, 0.012], green, 'chest', 'body', GLOW); k.belt('#2b1c47', GOLD, { y: 0.545, g: 0.028 }); k.sleeves(onSleeves(7, 0.02, star, 12), '#8d6bd0'); k.over('around', marks(sprinkled(k.f ? 13 : 20, k.f ? 0.33 : 0.17, 0.5, 0.026, 3).filter((_, i) => i % 4), star, 0.19), '#8d6bd0', [0.14, 0.53]); k.over('around', marks(sprinkled(k.f ? 13 : 20, k.f ? 0.33 : 0.17, 0.5, 0.026, 3).filter((_, i) => !(i % 4)), moon, 0.19), green, [0.14, 0.53], GLOW);
        if (k.f) { const big = { top: 0.58, hem: 0.28, r0: 0.11, r1: 0.215, pleats: 6, wave: 0.018, part: 'body' }; k.skirt(p, big); k.skirt(green, { ...big, g: 0.009, from: 0.295 }); k.under(dark); k.tights('#2b1c47'); for (const y of [0.13, 0.19, 0.25]) k.add('legs', (x, yy, z) => smax(Math.hypot(Math.abs(x) - 0.083, z) - 0.063, Math.abs(yy - y) - 0.011, 0.005), { min: [-0.17, y - 0.04, -0.09], max: [0.17, y + 0.04, 0.09] }, '#8fd14f', 'leg', 0.009); }
        else { const robe = { top: 0.58, hem: 0.1, r0: 0.135, r1: 0.19, pleats: 4, wave: 0.01, part: 'body' }; k.skirt(p, robe); k.skirt(green, { ...robe, g: 0.008, from: 0.115 }); k.pants(dark, { hem: 0.12, r1: 0.056 }); }
        k.boots('#2b1c47', '#1a102e', 0.17);
    } },
    scifi: { make: k => {
        const white = '#eef1f7', navy = '#2b3558', neon = '#4fe3ff';
        k.gear.headphones(white, neon, GLOW); k.gear.horns([[0.3, 1.18, -0.01], [0.335, 1.3, -0.03], [0.34, 1.4, -0.07]], 0.016, 0.009, navy); k.gear.headband(navy, { y: 1.28, half: 0.018, slope: -0.1 }); k.gear.ball([0, 1.262, 0.28], [0.034, 0.017, 0.014], neon, GLOW);
        k.long(navy, { hand: white, g: 0.016, hem: 0.46 }); k.plate(white, { y0: 0.585, y1: 0.81, g: 0.034, w: 0.12 }); k.front((x, y) => Math.min(bar(-0.06, 0.74, 0, 0.67, 0.0075)(x, y), bar(0.06, 0.74, 0, 0.67, 0.0075)(x, y), bar(0, 0.67, 0, 0.6, 0.0075)(x, y)), 0.042, neon, [0, 0.67], 0.1, GLOW);
        k.shoulders(white, { r: [0.062, 0.042, 0.068] }); k.bracers(white, { x: 0.29, w: 0.04, r: 0.061 }); k.bracers(neon, { x: 0.29, w: 0.007, r: 0.064, extra: GLOW }); k.belt(white, neon, { g: 0.034 }); k.collar(white, 0.074, 0.018, 0.832);
        k.pants(navy, { hem: 0.12, r1: 0.062 }); for (const s of [-1, 1]) k.add('legs', strand([[s * 0.145, 0.45, 0], [s * 0.15, 0.26, 0.005]], 0.011, 0.009, 5), { min: [s * 0.148 - 0.03, 0.22, -0.04], max: [s * 0.148 + 0.03, 0.49, 0.04] }, neon, 'leg', 0.0075, GLOW); k.tallBoots(white, neon, { top: 0.22 });
    } },
    soldier: { make: k => {
        const o = '#6e7a45', dark = '#4d5730', tan = '#a99a67';
        k.gear.crownCap(o, { r: 0.284, h: 0.19 }); k.gear.ribbon(dark, { r: 0.292, h: 0.2, half: 0.015, y: 1.3 }); k.gear.brim(o, { r: 0.325, y: 1.262, curl: (x, z, q) => -smoothstep(0.27, 0.33, q) * 0.03 }); k.gear.hat((x, y, z) => smax(star(0, 1.385, 0.042)(x, y), Math.abs(z - 0.272) - 0.018, 0.004), { min: [-0.07, 1.28, 0.2], max: [0.07, 1.46, 0.33] }, GOLD, 0.0085, METAL);
        k.long(o, { g: 0.02, r0: 0.07, r1: 0.06, hem: 0.44 }); k.wrap((u, y) => Math.min(...[[-0.3, 0.6], [-0.12, 0.72], [0.05, 0.56], [0.14, 0.7], [0.31, 0.62], [0.4, 0.75], [-0.42, 0.75]].map(([a, b], i) => Math.hypot((u - a) / 1.5, y - b) - 0.024 - 0.008 * (i % 3))), 0.025, dark, [0.5, 0.8]); k.wrap((u, y) => Math.min(...[[-0.22, 0.66], [-0.04, 0.66], [0.21, 0.58], [0.35, 0.7], [-0.37, 0.62]].map(([a, b]) => Math.hypot((u - a) / 1.4, y - b) - 0.022)), 0.025, tan, [0.5, 0.8]);
        k.collar(dark, 0.07, 0.02); for (const s of [-1, 1]) k.strand([[s * 0.085, 0.83, 0.02], [s * 0.08, 0.74, 0.135], [s * 0.07, 0.53, 0.152]], 0.0125, 0.0125, '#3a3524'); k.belt('#3a3524', GOLD, { g: 0.036 }); for (const s of [-1, 1]) k.ball([s * 0.085, 0.495, 0.13], [0.026, 0.028, 0.022], tan, 'hips'); k.front(any(rect(0.062, 0.71, 0.021, 0.0065)), 0.032, GOLD, [0.062, 0.71], 0.035);
        k.pants(o, { hem: 0.13, r1: 0.072 }); k.tallBoots('#3d3022', '#211a12', { top: 0.2 });
    } }
};
