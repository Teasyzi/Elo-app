// Skins do Recanto: fantasia e roupas de colheita.

import { cone, ellipsoid, mirror, smax, smoothstep, strand, union } from './sdf.mjs';
import { heart, near } from './outfits.mjs';
import { GLOW, GOLD, METAL, any, bar, disc, scatter, star, tube } from './skin-kit.mjs';

const lacing = (k, ys, g, color, w = 0.024) => { for (const y of ys) k.front(any(bar(-w, y - 0.013, w, y + 0.013, 0.005), bar(-w, y + 0.013, w, y - 0.013, 0.005)), g, color, [0, y], w + 0.014); };
// Caixa em volta de uma mecha de p a t.
const around = (p, t, r) => ({ min: p.map((v, i) => Math.min(v, t[i]) - r), max: p.map((v, i) => Math.max(v, t[i]) + r) });
// Pétalas ou folhas penduradas na cintura.
const petals = (k, n, off, low, r1, colors, w0 = 0.06, w1 = 0.026, back = true) => {
    for (let i = 0; i < n; i++) { const a = (i + off) * 2 * Math.PI / n; if (!back && Math.cos(a) < -0.4) continue; const q = [Math.sin(a) * 0.132, 0.5, Math.cos(a) * 0.117], t = [Math.sin(a) * r1, low, Math.cos(a) * r1 * 0.93]; k.add('body', strand([q, [(q[0] + t[0]) * 0.54, 0.43, (q[2] + t[2]) * 0.54], t], w0, w1, 5), around(q, t, w0 + 0.02), colors[i % colors.length], 'skirt', 0.0135); }
};

export const FANTASY = {
    wizard: { make: k => {
        const c = '#2f3f86', d = '#232c5e', lit = '#ffe07a', hat = union(0.03, tube(1.262, 1.4, 0.262, 0.2), cone([0, 1.38, -0.01], [0, 1.66, -0.05], 0.175, 0.06), strand([[0, 1.64, -0.05], [-0.03, 1.76, -0.1], [-0.1, 1.79, -0.14]], 0.062, 0.02));
        k.gear.brim(d, { r: 0.4, curl: (x, z, q) => -smoothstep(0.28, 0.4, q) * 0.02 }); k.gear.hat(hat, { min: [-0.32, 1.18, -0.32], max: [0.32, 1.87, 0.32] }, c, 0.0135);
        const stars = [[0, 1.48, 0.05], [0.13, 1.36, 0.034], [-0.13, 1.4, 0.038], [0.05, 1.62, 0.026]].map(([a, b, r]) => star(a, b, r));
        k.gear.hat((x, y, z) => smax(hat(x, y, z) - 0.008, Math.min(...stars.map(s => s(x, y))), 0.004), { min: [-0.2, 1.28, 0], max: [0.2, 1.7, 0.32] }, lit, 0.0085, GLOW); k.gear.hat(tube(1.285, 1.33, 0.268, 0.25), { min: [-0.31, 1.2, -0.31], max: [0.31, 1.42, 0.31] }, GOLD, 0.0115, METAL);
        k.long(c, { end: 0.34, r0: 0.07, r1: 0.094, g: 0.014, hem: 0.5 }); k.cuffs(0.333, GOLD, 0.107);
        const r = { top: 0.6, hem: 0.09, r0: 0.136, r1: 0.215, pleats: 5, wave: 0.012, part: 'body' }; k.skirt(c, r); k.skirt(GOLD, { ...r, g: 0.008, from: 0.105 }); k.wrap(scatter(9, 0.6, 0.78, 0.026, star, 7), 0.016, lit, [0.55, 0.82], GLOW);
        for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 0.17 + (i % 4) * 0.095, R = 0.145 + 0.083 * Math.pow((0.6 - y) / 0.51, 0.8), p = [Math.sin(a) * R, y, Math.cos(a) * R * 0.9]; k.add('body', ellipsoid(p, [0.015, 0.018, 0.015]), near(p, 0.035), lit, 'skirt', 0.0075, GLOW); }
        k.mantle(d, { r: [0.17, 0.062, 0.135] }); k.ball([0, 0.79, 0.142], [0.026, 0.026, 0.014], '#8fe3ff', 'chest', 'body', GLOW); k.belt('#6d4527', GOLD, { y: 0.55, g: 0.03 }); k.pants(d, { hem: 0.12, r1: 0.056 }); k.boots('#6d4527', '#3f2818', 0.16);
    } },
    vampire: { both: true, make: k => {
        const b = '#2a2533', red = '#b3203c';
        // Morceguinho de asas abertas preso no cabelo.
        const bat = (x, y) => { const a = Math.abs(x), wing = Math.max(y - 0.052 + Math.abs(a - 0.085) * 0.55, -0.02 - y + Math.abs(Math.sin(a * 46)) * 0.022 - (0.1 - a) * 0.12, a - 0.135); return Math.min(wing, Math.hypot(x / 0.9, y - 0.008) - 0.033, Math.max(Math.abs(a - 0.018) - 0.011 + Math.max(0, y - 0.035) * 0.45, y - 0.062, 0.02 - y)); };
        const c = k.gear.on(30, 44, 1.2); k.gear.over((x, y, z) => smax(bat(x - c[0], y - c[1]) * 0.8, Math.abs(z - c[2] + (x - c[0]) * 0.55 - Math.abs(x - c[0]) * 0.1) - 0.0125, 0.008), { min: [c[0] - 0.16, c[1] - 0.07, c[2] - 0.14], max: [c[0] + 0.16, c[1] + 0.09, c[2] + 0.14] }, red, 0.0085, { error: 0.002 }); for (const s of [-1, 1]) k.gear.ball([c[0] + s * 0.012, c[1] + 0.014, c[2] + 0.014 - s * 0.006], [0.0065, 0.008, 0.005], '#ffe07a', GLOW);
        if (k.f) { k.long(b, { end: 0.33, r0: 0.07, r1: 0.084, hem: 0.52 }); k.cuffs(0.33, red, 0.097); k.plate(red, { y0: 0.5, y1: 0.8, g: 0.022, w: 0.042, side: 1 }); lacing(k, [0.61, 0.66, 0.71], 0.03, b, 0.03); k.gown(b, { trim: red, top: 0.58, hem: 0.16, r0: 0.112, r1: 0.245, pleats: 7, wave: 0.02, legs: '#3b3448' }); }
        else {
            k.neck(); k.hands('#f6f1ea', { from: 0.33, g: 0.006 }); k.plate('#fbf8f2', { y0: 0.5, y1: 0.84, g: 0.014, w: 0.1, side: 1 }); k.plate(red, { y0: 0.48, y1: 0.72, g: 0.02, w: 0.085, side: 1 }); for (const y of [0.55, 0.61, 0.67]) k.button(0, y, 0.147 - (y - 0.55) * 0.08, GOLD, 0.011);
            k.shirt(b, { end: 0.34, r0: 0.072, r1: 0.06, hem: 0.46, g: 0.028, open: (x, y, z) => (z > 0 ? 0.052 + 0.02 * smoothstep(0.6, 0.83, y) - Math.abs(x) : -0.05) }); k.bowtie(red, red, 0.8, 1.25); k.pants(b, { hem: 0.1, r1: 0.063 });
        }
        // Capa com a gola alta aberta.
        k.cape(b, { hem: 0.14, r1: 0.26 }); k.cape(red, { r0: 0.114, r1: 0.245, hem: 0.155, half: 0.0085 });
        for (const [col, g] of [[b, 0], [red, -0.016]]) k.add('body', (x, y, z) => { const q = Math.hypot(x, z * 1.05), R = 0.115 + (y - 0.79) * 0.75 + g; return smax(Math.abs(q - R) * 0.75 - 0.0095, Math.max(0.775 - y, y - 0.92 - Math.abs(x) * 0.22 + g, z * 0.9 - 0.05), 0.01); }, { min: [-0.27, 0.74, -0.27], max: [0.27, 1.02, 0.1] }, col, 'chest', 0.0115);
        k.ball([0, 0.775, 0.135], [0.024, 0.024, 0.014], red, 'chest', 'body', METAL); if (k.f) k.tallBoots(b, red, { top: 0.22 }); else k.sneakers('#1d1924', red, '#1d1924');
    } },
    angel: { both: true, make: k => {
        const w = '#fffdf8', gold = '#ffd98a'; k.gear.halo('#ffe9a0'); const r1 = k.f ? 0.09 : 0.08;
        k.long(w, { end: 0.33, r0: 0.07, r1, hem: 0.5 }); k.cuffs(0.325, gold, r1 + 0.013); k.belt(gold, '#bfe3ff', { y: 0.56, g: 0.024, half: 0.013 }); k.front(heart(0, 0.69, 0.055), 0.019, gold, [0, 0.685], 0.06);
        if (k.f) k.gown(w, { trim: gold, hem: 0.11, r0: 0.11, r1: 0.25, pleats: 8, wave: 0.018 });
        else { const o = { top: 0.56, hem: 0.28, r0: 0.134, r1: 0.184, pleats: 5, wave: 0.01, part: 'body' }; k.skirt(w, o); k.skirt(gold, { ...o, g: 0.008, from: 0.292 }); k.pants('#f1ece0', { hem: 0.12, r1: 0.06 }); }
        k.wings([[0.06, 0.74, 0.18, 0.05, 52], [0.07, 0.74, 0.2, 0.052, 34], [0.08, 0.73, 0.19, 0.052, 16], [0.08, 0.71, 0.165, 0.05, -2], [0.07, 0.69, 0.135, 0.045, -20], [0.06, 0.67, 0.1, 0.038, -40]], w, { join: 0.006, thick: 0.016 });
        k.wings([[0.06, 0.755, 0.1, 0.04, 44], [0.07, 0.74, 0.1, 0.04, 18], [0.065, 0.715, 0.085, 0.036, -10]], '#dfeaff', { z: -0.152, thick: 0.026 }); k.sandals(gold, gold);
    } },
    devil: { both: true, make: k => {
        const red = '#d1324a', b = '#3b2f42'; k.gear.horns([[0.12, 1.36, 0.06], [0.17, 1.46, 0.05], [0.145, 1.55, 0.06]], 0.04, 0.007, red);
        if (k.f) { const o = { hem: 0.34, r1: 0.2, pleats: 7, wave: 0.022 }; k.neck(); k.arms(); k.hands(b, { from: 0.25, g: 0.006 }); k.shirt(red, { end: 0.14, r0: 0.07, r1: 0.076, hem: 0.5 }); k.skirt(red, o); k.skirt(b, { ...o, g: 0.008, from: 0.352 }); k.under(b); k.tights(b); }
        else { k.long(red, { g: 0.02, hem: 0.46, hand: b }); k.vest(b, { gap: 0.06, g: 0.032 }); k.pants(b, { hem: 0.12, r1: 0.062 }); }
        k.front(heart(0, 0.69, 0.058), 0.022, k.f ? b : '#ffd45e', [0, 0.685], 0.06); k.belt(b, GOLD, { y: 0.505, g: 0.036 }); k.collar(b, 0.074, 0.019, 0.825);
        k.wings([[0.06, 0.75, 0.15, 0.017, 44], [0.07, 0.74, 0.15, 0.05, 24], [0.07, 0.72, 0.135, 0.05, 2], [0.06, 0.7, 0.1, 0.045, -22]], b, { join: 0.02, thick: 0.013 });
        k.tail([[0, 0.49, -0.11], [0.02, 0.4, -0.22], [0.06, 0.44, -0.34], [0.08, 0.56, -0.36]], 0.017, 0.013, red); k.add('legs', cone([0.08, 0.55, -0.36], [0.09, 0.66, -0.37], 0.042, 0.005), near([0.085, 0.6, -0.365], 0.11), red, 'hips', 0.0105); k.tallBoots(b, red, { top: 0.22, cuff: red });
    } },
    elf: { both: true, make: k => {
        const g = '#4f8f4f', l = '#8cc56b', b = '#8a5a34'; k.gear.headband(b, { y: 1.31, half: 0.009, slope: 0.1, size: 1.155 });
        for (const [az, c] of [[-62, l], [-48, g], [48, g], [62, l], [0, l]]) { const p = k.gear.on(az, 40, 1.18), t = k.gear.on(az * 1.18, 56, 1.36); k.gear.over(strand([p, p.map((v, i) => (v + t[i]) / 2 + (i === 1 ? 0.01 : 0)), t], 0.022, 0.006, 5), around(p, t, 0.045), c, 0.0095); }
        k.gear.over(mirror(cone([0.2, 1.08, 0.0], [0.47, 1.18, -0.07], 0.05, 0.008)), { min: [-0.52, 1.0, -0.14], max: [0.52, 1.25, 0.07] }, 'skin', 0.0115); k.gear.flower(26, 44, '#fff7ea', GOLD, { size: 0.03 }); // orelhas pontudas
        k.long('#f3ead0', { end: 0.34, r1: k.f ? 0.074 : 0.062, hem: 0.5 }); k.plate(g, { y0: 0.5, y1: 0.8, g: 0.024, w: 0.125 }); lacing(k, [0.6, 0.65, 0.7], 0.03, GOLD); k.belt(b, GOLD, { y: 0.53, g: 0.032 }); k.cape('#3b6e48', { hem: 0.26, r1: 0.215 }); k.ball([0, 0.8, 0.12], [0.028, 0.018, 0.014], l, 'chest');
        petals(k, 9, 0, 0.33, 0.2, [g, l], 0.056, 0.008, false); // atrás fica a capa
        if (k.f) { k.skirt(g, { hem: 0.35, r1: 0.172, pleats: 4 }); k.under(g); k.legs('#f3ead0'); } else k.pants('#8b7350', { hem: 0.12, r1: 0.06 });
        k.bracers(b, { x: 0.31, w: 0.03, r: k.f ? 0.08 : 0.07 }); k.tallBoots(b, '#573619', { top: 0.22, cuff: g });
    } },
    fairy: { both: true, make: k => {
        const p = k.f ? '#ffb0d0' : '#9fd8a8', d = k.f ? '#ff7fae' : '#5fae74';
        for (const [a, c] of [[-60, '#fff7ea'], [-36, p], [-12, '#ffe07a'], [12, '#fff7ea'], [36, p], [60, '#ffe07a']]) k.gear.flower(a, 46 - Math.abs(a) * 0.1, c, '#ffcf4a', { size: 0.034, k: 1.17 });
        k.gear.horns([[0.07, 1.4, 0.05], [0.11, 1.52, 0.08], [0.16, 1.57, 0.13]], 0.0105, 0.009, d); k.gear.pair([0.162, 1.58, 0.135], 0.021, '#ffe07a', GLOW);
        k.neck(); k.arms(); k.shirt(p, { end: 0.14, r0: 0.07, r1: 0.076, hem: 0.5 }); k.belt(d, '#ffe07a', { y: 0.54, g: 0.024, half: 0.013 }); for (const s of [-1, 1]) k.ball([s * 0.14, 0.8, 0], [0.052, 0.034, 0.058], d);
        petals(k, 8, 0, 0.35, 0.215, [d]); petals(k, 8, 0.5, 0.31, 0.2, [p]); if (k.f) { k.under(d); k.legs('skin'); } else k.pants('#6f9a5a', { hem: 0.14, r1: 0.06 });
        k.wings([[0.05, 0.76, 0.2, 0.092, 42], [0.05, 0.66, 0.14, 0.068, -22]], '#d6f3ff', { z: -0.168, thick: 0.018 }); k.wings([[0.1, 0.805, 0.125, 0.052, 42], [0.085, 0.645, 0.085, 0.038, -22]], k.f ? '#ffc4ea' : '#c9f5c0', { z: -0.17, thick: 0.027, extra: GLOW }); k.tallBoots(d, '#fff7ea', { top: 0.15, cuff: '#ffe07a' });
    } },
    ocean: { both: true, make: k => {
        const t = '#2fa9b5', l = '#8ff0de', p = '#b48ce8', c = '#ff8f7a';
        // Coroa de conchas.
        for (const [az, col, h] of [[-44, p, 0.06], [-22, c, 0.075], [0, GOLD, 0.095], [22, c, 0.075], [44, p, 0.06]]) { const a = k.gear.on(az, 48, 1.15), b = [a[0] * 1.1, a[1] + h, a[2]], s = strand([a, b], 0.016, 0.036, 4); k.gear.over((x, y, z) => s(x, y, z) + Math.abs(Math.sin((x - a[0]) * 190)) * 0.0035, around(a, b, 0.055), col, 0.0095, col === GOLD ? METAL : {}); }
        k.gear.headband(GOLD, { y: 1.305, half: 0.009, slope: 0.06, size: 1.15, extra: METAL });
        k.neck(); k.arms(); k.hands(t, { from: 0.26, g: 0.006 }); k.shirt(t, { end: 0.15, r0: 0.068, r1: 0.073, hem: 0.46, g: 0.014 });
        k.wrap((u, y) => { const r = Math.round(y / 0.044), w = ((u + (r % 2 ? 0.034 : 0)) % 0.068 + 0.068) % 0.068 - 0.034; return Math.max(Math.abs(Math.hypot(w, y - r * 0.044 - 0.014) - 0.031) - 0.0055, y - r * 0.044 - 0.012) + Math.max(0, y - 0.66) * 2; }, 0.018, l, [0.48, 0.68], { cell: 0.009, error: 0.003 });
        if (k.f) { for (const s of [-1, 1]) k.ball([s * 0.053, 0.71, 0.105], [0.05, 0.042, 0.03], p); k.ball([0, 0.705, 0.13], [0.014, 0.014, 0.012], '#fff7ea', 'torso', 'body', METAL); }
        else { k.strand([[-0.125, 0.83, 0.02], [-0.06, 0.74, 0.128], [0.04, 0.63, 0.148], [0.125, 0.55, 0.1]], 0.02, 0.024, p); k.ball([0.0, 0.69, 0.15], [0.032, 0.032, 0.014], GOLD, 'torso', 'body', METAL); }
        for (let i = -4; i <= 4; i++) k.ball([Math.sin(i * 0.5) * 0.088, 0.815 - Math.cos(i * 0.5) * 0.022, Math.cos(i * 0.5) * 0.094], 0.0125, '#fff7ea', 'chest');
        // Saia em duas camadas de barbatana sobre a calça de escamas.
        k.skirt(p, { top: 0.52, hem: 0.36, r0: 0.138, r1: 0.205, pleats: 6, wave: 0.03, part: 'body' }); k.skirt(l, { top: 0.52, hem: 0.41, r0: 0.146, r1: 0.198, pleats: 7, wave: 0.024, part: 'body' }); k.belt(GOLD, c, { y: 0.515, g: 0.032, half: 0.014 }); k.pants(t, { hem: 0.12, r1: 0.062 });
        for (const y of [0.18, 0.25, 0.32]) for (const s of [-1, 1]) k.add('legs', (x, yy, z) => smax(Math.hypot(x - s * 0.084, z) - 0.073, Math.abs(yy - y + Math.abs(Math.sin(Math.atan2(x - s * 0.084, z) * 2.5)) * 0.014) - 0.0075, 0.004), { min: [s * 0.084 - 0.1, y - 0.04, -0.1], max: [s * 0.084 + 0.1, y + 0.03, 0.1] }, l, 'leg', 0.0115, { error: 0.005 });
        for (const s of [-1, 1]) k.add('feet', strand([[s * 0.13, 0.12, -0.02], [s * 0.18, 0.18, -0.07]], 0.035, 0.008, 4), near([s * 0.155, 0.15, -0.045], 0.08), p, 'boot', 0.0105); k.tallBoots(t, l, { top: 0.14, cuff: l });
    } },

    // ---------- Colheita ----------
    mushroom: { both: true, make: k => {
        const red = '#d9403f', w = '#fff5e2', cap = (x, y, z) => smax(ellipsoid([0, 1.3, -0.01], [0.43, 0.27, 0.42])(x, y, z), 1.255 - y, 0.04);
        k.gear.hat(cap, { min: [-0.48, 1.17, -0.48], max: [0.48, 1.63, 0.46] }, red, 0.0155); k.gear.hat((x, y, z) => smax(ellipsoid([0, 1.262, -0.01], [0.4, 0.03, 0.39])(x, y, z), 1.246 - y, 0.01), { min: [-0.45, 1.16, -0.45], max: [0.45, 1.34, 0.45] }, '#f3dcb8', 0.0145);
        const spots = [[0, 48, 0.075], [52, 30, 0.07], [-50, 34, 0.062], [110, 45, 0.075], [-115, 35, 0.07], [180, 40, 0.08], [0, 88, 0.08], [26, 14, 0.04], [-22, 16, 0.045]].map(([a, e, r]) => { const q = a * Math.PI / 180, b = e * Math.PI / 180; return [Math.sin(q) * Math.cos(b) * 0.43, 1.3 + Math.sin(b) * 0.27, Math.cos(q) * Math.cos(b) * 0.42 - 0.01, r]; });
        k.gear.hat((x, y, z) => smax(cap(x, y, z) - 0.011, Math.min(...spots.map(([a, b, c, r]) => Math.hypot(x - a, y - b, z - c) - r)), 0.012), { min: [-0.49, 1.17, -0.49], max: [0.49, 1.65, 0.47] }, w, 0.0135);
        k.long(w, { r1: 0.074, end: 0.33, hem: 0.5 }); k.ball([0, 0.805, 0], [0.135, 0.032, 0.12], red, 'chest');
        if (k.f) {
            k.skirt(red, { hem: 0.33, r1: 0.215, pleats: 2, wave: 0.004 }); k.under(w); k.legs(w);
            for (let i = 0; i < 7; i++) { const a = i * 0.9, y = i % 2 ? 0.385 : 0.43, R = 0.125 + 0.09 * Math.pow((0.53 - y) / 0.2, 0.8), p = [Math.sin(a) * R, y, Math.cos(a) * R * 0.9]; k.add('legs', ellipsoid(p, [0.026, 0.026, 0.026]), near(p, 0.045), w, 'skirt', 0.0105); }
        } else { k.vest(red, { gap: 0.05, g: 0.03 }); k.wrap((u, y) => Math.min(...[[0.2, 0.7], [-0.2, 0.62], [0.28, 0.56], [-0.3, 0.73], [0.42, 0.68]].map(([a, b]) => Math.hypot(u - a, y - b) - 0.02)), 0.032, w, [0.52, 0.78]); k.pants('#b98a5a', { hem: 0.12, r1: 0.062 }); }
        k.belt('#8a5a34', GOLD, { y: 0.515, g: 0.036 }); k.boots('#8a5a34', '#573619', 0.16);
    } },
    strawberry: { both: true, make: k => {
        const red = '#ef4a5d', g = '#5bab4a', seed = '#ffe28a', at = (az, el, f) => k.gear.at(az, el, f, 1.04); k.gear.hood(red, { size: 1.04 });
        k.gear.over(union(0.012, ...Array.from({ length: 7 }, (_, i) => { const a = i * 360 / 7; return strand([at(0, 90, 1.0), at(a, 64, 1.03), at(a, 42, 1.1)], 0.045, 0.01, 5); }), strand([[0, 1.44, -0.02], [0.02, 1.53, -0.03]], 0.02, 0.016, 3)), { min: [-0.3, 1.28, -0.32], max: [0.3, 1.58, 0.3] }, g, 0.0125);
        for (const [az, el] of [[-34, 33], [34, 33], [0, 31], [66, 18], [-66, 18], [100, 35], [-100, 35], [140, 20], [-140, 20], [180, 32], [120, 0], [-120, 0], [160, -8], [-160, -8]]) k.gear.ball(at(az, el, 1.005), [0.011, 0.016, 0.011], seed);
        k.long(red, { g: 0.022, hem: 0.46, hand: '#fff3df' }); k.wrap(scatter(22, 0.5, 0.75, 0.011, disc, 17), 0.024, seed, [0.48, 0.78]);
        for (let i = 0; i < 9; i++) { const a = i * 2 * Math.PI / 9, s = Math.sin(a), q = Math.cos(a); k.add('body', strand([[s * 0.08, 0.83, q * 0.075], [s * 0.135, 0.805, q * 0.12], [s * 0.17, 0.755, q * 0.148]], 0.034, 0.008, 5), near([s * 0.125, 0.79, q * 0.11], 0.105), g, 'chest', 0.0115); }
        if (k.f) { const o = { hem: 0.33, r1: 0.215, pleats: 6, wave: 0.016 }; k.skirt(red, o); k.skirt('#fff3df', { ...o, g: 0.007, from: 0.342 }); k.under(red); k.tights('#fff3df'); } else k.pants(g, { hem: 0.12, r1: 0.064 });
        k.belt(g, seed, { y: 0.505, g: 0.034, half: 0.014 }); k.boots(g, '#3f7d32', 0.16);
    } },
    sunflower: { make: k => {
        const y = '#ffc832', b = '#7a4a24', g = '#5f9e45', d = '#4a7f36'; k.gear.hood(b, { size: 0.99 });
        // Duas camadas de pétalas em volta do rosto.
        for (const [n, off, R, len, c, z] of [[15, 0, 0.27, 0.15, y, 0.06], [15, 0.5, 0.26, 0.12, '#f5a524', 0.02]]) for (let i = 0; i < n; i++) {
            const a = (i + off) * 2 * Math.PI / n, s = Math.sin(a), q = Math.cos(a), p = [s * R, 1.12 + q * R * 0.98, z], t = [s * (R + len), 1.12 + q * (R + len) * 0.98, z - 0.05]; if (t[1] < 0.8) continue;
            const leaf = strand([p, [(p[0] + t[0]) / 2, (p[1] + t[1]) / 2, z + 0.004], t], 0.045, 0.012, 5); k.gear.over((x, yy, zz) => leaf(x, yy, zz) + Math.max(0, Math.abs(zz - z) - 0.02) * 0.6, around(p, t, 0.06), c, 0.0125);
        }
        k.long(g, { hem: 0.46, g: 0.018 }); k.plate(d, { y0: 0.46, y1: 0.73, g: 0.028, w: 0.085, side: 1 }); for (const s of [-1, 1]) k.strand([[s * 0.06, 0.72, 0.12], [s * 0.068, 0.8, 0.085], [s * 0.06, 0.83, 0]], 0.014, 0.014, d);
        k.front(any(...Array.from({ length: 9 }, (_, i) => disc(Math.sin(i * 0.698) * 0.034, 0.62 + Math.cos(i * 0.698) * 0.034, 0.0155))), 0.034, y, [0, 0.62], 0.075); k.front(disc(0, 0.62, 0.025), 0.041, b, [0, 0.62], 0.05);
        for (const s of [-1, 1]) k.add('body', strand([[s * 0.11, 0.82, 0], [s * 0.19, 0.83, 0.01], [s * 0.26, 0.8, 0.01]], 0.052, 0.01, 5), { min: [Math.min(s * 0.05, s * 0.32), 0.74, -0.08], max: [Math.max(s * 0.05, s * 0.32), 0.9, 0.09] }, '#7dbb4e', 'arm', 0.012); // folhas nos ombros
        k.pants(g, { hem: 0.12, r1: 0.064 }); k.belt(b, y, { g: 0.034 }); k.boots(b, '#4b2e18', 0.17);
    } }
};
