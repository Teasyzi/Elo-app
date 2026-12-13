// Peças das skins do Recanto: o que outfits.mjs (roupas do avatar) não tem. Chapéus, capuzes, capas, asas,
// armaduras, quimonos, caudas e desenhos. Tudo no espaço de desenho de rig.mjs.
//
// skinKit(corpo) → { k, list, extras }. As peças de cabeça vão na parte `over`, que o jogo põe sobre a cabeça do
// avatar. extras.base diz qual cabelo vai por baixo: '' (o do próprio avatar), 'hat' (cortado na altura da aba)
// ou 'hood' (só a franja, por dentro do capuz). extras.hides: o que a peça esconde ('beard', 'glasses').

import { C, HAIR, R, bow, frontAt, hairPiece, headPiece, on, skull, under } from './head.mjs';
import { band, kit, near } from './outfits.mjs';
import { box, clamp, cone, ellipsoid, mirror, mix, ringY, smax, smin, smoothstep, strand, union } from './sdf.mjs';

export const GOLD = '#f2c14e', METAL = { fx: 'metal' }, GLOW = { fx: 'glow' };
const ARM_Y = 0.765;
const ballCell = r => Math.max(0.0032, Math.min(0.012, r * 0.3)), ballError = r => Math.max(0.0005, Math.min(0.0028, r * 0.035));

// ---------- Formas ----------
// Tronco de cone em pé, de y0 a y1.
export const tube = (y0, y1, r0, r1, { round = 0.012, kz = 1, x0 = 0, z0 = 0 } = {}) => (x, y, z) =>
    smax((Math.hypot(x - x0, (z - z0) / kz) - mix(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1))) * 0.94, Math.max(y0 - y, y - y1), round);
// Casca em volta do eixo Y: raio R(t, ângulo) entre `top` e `hem`; `cut(x, y, z)` < 0 é o pedaço que sai.
const sheet = (top, hem, radius, half, kz, cut) => (x, y, z) => {
    const t = clamp((top - y) / (top - hem), 0, 1), d = smax(Math.abs(Math.hypot(x, z / kz) - radius(t, Math.atan2(x, z))) * 0.85 - half, Math.max(y - top, hem - y), 0.008);
    return cut ? smax(d, -cut(x, y, z), 0.008) : d;
};
// Desenhos planos (x, y) → distância.
export const disc = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
export const rect = (cx, cy, w, h) => (x, y) => Math.max(Math.abs(x - cx) - w, Math.abs(y - cy) - h);
export const star = (cx, cy, r, n = 5) => (x, y) => { const a = Math.atan2(x - cx, y - cy); return (Math.hypot(x - cx, y - cy) - r * (0.69 + 0.31 * Math.cos(a * n))) * 0.8; };
export const bar = (ax, ay, bx, by, w) => (x, y) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t) - w; };
export const any = (...flats) => (x, y) => Math.min(...flats.map(f => f(x, y)));
// Polígono (lista de pontos no sentido do relógio ou não) → distância.
export const poly = pts => (x, y) => {
    let d = 1e9, sign = 1;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
        d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
        if ((y >= ay) !== (y >= by) && (ex * wy > ey * wx) === (by > ay)) sign = -sign;
    }
    return sign * Math.sqrt(d);
};
// Flor de cinco pétalas, lua, linhas finas e xadrez: estampas para roupa lisa.
export const blossom = (cx, cy, r, n = 5) => (x, y) => { const a = Math.atan2(x - cx, y - cy); return (Math.hypot(x - cx, y - cy) - r * (0.72 + 0.28 * Math.abs(Math.cos(a * n / 2)))) * 0.85; };
export const moon = (cx, cy, r) => (x, y) => Math.max(Math.hypot(x - cx, y - cy) - r, r * 0.86 - Math.hypot(x - cx - r * 0.5, y - cy - r * 0.22));
export const lines = (step, w, at = 0) => v => Math.abs((((v - at) % step) + step) % step - step / 2) - w;
// Marcas espalhadas na saia: [graus, altura, tamanho]; `R` é a distância do centro, para o desenho não esticar.
export const marks = (list, make, R = 0.19) => (u, y) => { const a = u / 0.14; return Math.min(...list.map(([deg, h, r]) => { let d = a - deg * Math.PI / 180; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return make(0, 0, r)(d * R, y - h); })); };
export const sprinkled = (count, y0, y1, size, seed = 5) => { let s = seed; const next = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: count }, (_, i) => [i * 137.5 + next() * 14, mix(y0, y1, (i + 0.2 + next() * 0.6) / count), size * (0.7 + next() * 0.6)]); };
// Espalhadas nas mangas.
export const onSleeves = (count, size, make, seed = 9, [a, b] = [0.14, 0.32]) => { const list = sprinkled(count, a, b, size, seed).map(([deg, x, r]) => [((deg % 360) / 360 - 0.5) * 0.4, x, r]); return (u, x) => Math.min(...list.map(([c, h, r]) => make(c, h, r)(u, x))); };
// Estrelinhas espalhadas em volta do tronco.
export const scatter = (count, y0, y1, size, make = star, seed = 3) => {
    let s = seed; const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return any(...Array.from({ length: count }, (_, i) => make(((i * 0.618) % 1 - 0.5) * 0.8, mix(y0, y1, next()), size * (0.7 + next() * 0.6))));
};

// ---------- Cabeça ----------
// Cabelo que fica por baixo das skins: cortado na altura da aba ou só a franja dentro do capuz.
export const BASES = {
    'hat-m': () => [headPiece(), hairPiece(under(HAIR.short(), 1.268, 0.12))],
    'hat-f': () => [headPiece(), hairPiece(under(HAIR.bob(), 1.268, 0.12))],
    hood: () => { const inside = ellipsoid([0, 1.14, -0.012], [0.283, 0.283, 0.272]), hair = HAIR.short(); return [headPiece(), hairPiece((x, y, z) => smax(smax(hair(x, y, z), inside(x, y, z), 0.01), 0.02 - z, 0.02))]; }
};
const tilt = shape => (x, y, z) => shape(x, y + z * 0.12, z); // o chapéu sobe um pouco na testa
const HAT = { min: [-0.5, 1.1, -0.5], max: [0.5, 1.95, 0.5] };
const box3 = (x, y0, y1, z0, z1 = z0) => ({ min: [-x, y0, -z0], max: [x, y1, z1] });

const gear = (k, extras) => {
    const over = (shape, bounds, color, cell = 0.012, extra = {}) => k.add('over', shape, bounds, color, undefined, cell, extra);
    const hat = (shape, bounds, color, cell, extra) => { extras.base = 'hat'; over(tilt(shape), bounds, color, cell, extra); };
    const g = {
        over, hat,
        // Copa básica: cobre a cabeça da linha da aba para cima.
        crownCap: (color, { r = 0.272, h = 0.19, extra, cell = 0.0135, ribs = 0 } = {}) => hat((x, y, z) => smax(ellipsoid([0, 1.33, -0.01], [r, h, r * 0.985])(x, y, z) - (ribs ? Math.abs(Math.sin(Math.atan2(x, z) * ribs)) * 0.012 : 0), 1.262 - y, 0.02), box3(r + 0.05, 1.18, 1.36 + h, r + 0.05), color, cell, extra),
        brim: (color, { r = 0.4, y = 1.272, curl = () => 0, half = 0.0115, extra, kz = 1 } = {}) => hat((x, yy, z) => { const q = Math.hypot(x, (z + 0.01) / kz); return smax(Math.abs(yy - y - curl(x, z, q)) * 0.85 - half, Math.max(q - r, 0.2 - q), 0.012); }, box3(r + 0.05, 1.1, 1.6, r * kz + 0.07), color, 0.0125, { error: 0.002, seam: (x, yy, z) => r - 0.016 - Math.hypot(x, (z + 0.01) / kz), ...extra }),
        ribbon: (color, { r = 0.28, h = 0.2, y = 1.318, half = 0.021, extra } = {}) => hat((x, yy, z) => smax(ellipsoid([0, 1.33, -0.01], [r, h, r * 0.985])(x, yy, z), Math.abs(yy - y) - half, 0.008), box3(r + 0.05, y - 0.12, y + 0.12, r + 0.05), color, 0.012, extra),
        visor: (color, { z = 0.27, w = 0.165, l = 0.135, y = 1.285, extra } = {}) => hat((x, yy, zz) => smax(ellipsoid([0, y, z], [w, 0.6, l])(x, yy, zz), Math.abs(yy - y + x * x * 1.6 + Math.max(0, zz - z) * 0.18) - 0.0095, 0.008), box3(w + 0.03, y - 0.14, y + 0.06, -0.1, z + l + 0.04), color, 0.011, { error: 0.002, ...extra }),
        // Faixa colada por cima do cabelo, em volta da cabeça.
        headband: (color, { y = 1.27, half = 0.02, size = 1.16, slope = -0.25, extra } = {}) => over((x, yy, z) => { const s = ellipsoid([C[0], C[1] + 0.006, C[2] - 0.008], R.map(r => r * size)); return smax(Math.abs(s(x, yy, z)) - 0.0095, Math.abs(yy + z * slope - y) - half, 0.006); }, box3(0.34, y - 0.15, y + 0.15, 0.34), color, 0.011, extra),
        // Arco de orelha a orelha.
        arch: (color, { size = 1.135, r = 0.012, z = 0, extra } = {}) => over(strand(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.06 + 0.88 * i / 8); return [Math.cos(a) * R[0] * size, C[1] + 0.012 + Math.sin(a) * R[1] * size, C[2] + z]; }), r, r, 16), box3(0.35, 1.1, 1.5, 0.07), color, 0.0085, extra),
        ball: (p, r, color, extra) => over(ellipsoid(p, Array.isArray(r) ? r : [r, r, r]), near(p, (Array.isArray(r) ? Math.max(...r) : r) + 0.025), color, ballCell(Array.isArray(r) ? Math.min(...r) : r), { error: ballError(Array.isArray(r) ? Math.max(...r) : r), ...extra }),
        pair: (p, r, color, extra) => [-1, 1].forEach(s => g.ball([p[0] * s, p[1], p[2]], r, color, extra)),
        // Chifres, orelhas compridas, antenas: uma mecha de cada lado.
        horns: (points, r0, r1, color, extra) => {
            const all = points.flat(), far = Math.max(...all.map(Math.abs)) + r0, ys = points.map(p => p[1]), zs = points.map(p => p[2]);
            over(mirror(strand(points, r0, r1, 8)), { min: [-far, Math.min(...ys) - r0 - 0.02, Math.min(...zs) - r0 - 0.02], max: [Math.min(far, 0.55), Math.max(...ys) + r0 + 0.02, Math.max(...zs) + r0 + 0.02] }, color, Math.max(0.0085, Math.min(0.0125, r0 * 0.4)), extra);
        },
        crown: (color = GOLD, { r = 0.185, y = 1.345, h = 0.105, points = 7, gem = '#d9425e', extra = METAL } = {}) => {
            over((x, yy, z) => { const q = Math.hypot(x, z + 0.01), top = y + h * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos(Math.atan2(x, z) * points / 2)), 1.4)); return smax(Math.abs(q - r - (yy - y) * 0.16) - 0.0125, Math.max(y - yy, yy - top) * 0.8, 0.006); }, box3(r + 0.06, y - 0.03, y + h + 0.03, r + 0.07), color, 0.0105, { error: 0.002, ...extra });
            if (gem) g.ball([0, y + h * 0.42, r + 0.008], [0.02, 0.024, 0.014], gem, METAL);
        },
        tiara: (color = GOLD, { gem = '#ff8fb0', extra = METAL } = {}) => {
            const arc = Array.from({ length: 9 }, (_, i) => on(-84 + i * 21, 50 - Math.abs(i - 4) * 3.2, 1.16));
            over(strand(arc, 0.011, 0.011, 14), box3(0.34, 1.18, 1.45, 0.1, 0.32), color, 0.0085, extra);
            for (const [az, l] of [[0, 0.085], [-19, 0.058], [19, 0.058], [-36, 0.04], [36, 0.04]]) { const a = on(az, 49 - Math.abs(az) * 0.1, 1.16), b = [a[0] * 1.04, a[1] + l, a[2] - 0.012]; over(strand([a, b], 0.0135, 0.006, 3), { min: a.map((v, i) => Math.min(v, b[i]) - 0.03), max: a.map((v, i) => Math.max(v, b[i]) + 0.03) }, color, 0.0075, extra); }
            const p = on(0, 49, 1.185); g.ball([p[0], p[1] + 0.012, p[2]], [0.017, 0.02, 0.012], gem, METAL);
        },
        flower: (az, el, petal, centre = '#ffd45e', { size = 0.034, k: far = 1.16, n = 5 } = {}) => {
            const c = on(az, el, far), m = on(az, el, far + 0.1), N = m.map((v, i) => v - c[i]), l = Math.hypot(...N), nrm = N.map(v => v / l);
            const u = [nrm[2], 0, -nrm[0]], ul = Math.hypot(...u) || 1, U = u.map(v => v / ul), W = [nrm[1] * U[2] - nrm[2] * U[1], nrm[2] * U[0] - nrm[0] * U[2], nrm[0] * U[1] - nrm[1] * U[0]];
            const petals = Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return ellipsoid(c.map((v, q) => v + (U[q] * Math.cos(a) + W[q] * Math.sin(a)) * size * 0.95), [size * 0.72, size * 0.72, size * 0.6]); });
            over(union(0.004, ...petals), near(c, size * 2.1), petal, size * 0.27);
            g.ball(c.map((v, q) => v + nrm[q] * size * 0.42), size * 0.46, centre);
        },
        bow: (az, el, color, knot, far = 1.2) => bow(on(az, el, far), color, knot).forEach(p => over(p.shape, p, p.color, p.cell)),
        headphones: (color, pad, extra) => { g.arch(color, { size: 1.2, r: 0.015 }); for (const s of [-1, 1]) { g.ball([s * 0.295, 1.12, 0], [0.034, 0.074, 0.07], color); g.ball([s * 0.322, 1.12, 0], [0.016, 0.045, 0.043], pad, extra); } },
        // Óculos de aviador/mergulho na testa.
        goggles: (strap, frame, lens, { y = 1.3, far = 1.17, extra = METAL } = {}) => {
            g.headband(strap, { y, half: 0.017, slope: 0, size: far });
            for (const s of [-1, 1]) { const p = on(s * 21, 36, far); g.ball(p, [0.066, 0.056, 0.036], frame); g.ball([p[0], p[1] + 0.006, p[2] + 0.018], [0.05, 0.042, 0.028], lens, extra); }
        },
        // Capuz fechado em volta do rosto (bichinhos, capacetes, capuz de couro).
        hood: (color, { size = 1, open = [0.212, 0.188], y = 1.085, drape = true, extra, shape = null, cell = 0.0135, hides } = {}) => {
            extras.base = 'hood'; if (hides) extras.hides = hides;
            const outer = shape || ellipsoid([0, 1.15, -0.018], [0.298 * size, 0.295 * size, 0.288 * size]), neck = ellipsoid([0, 0.885, -0.005], [0.15, 0.07, 0.14]), hole = ellipsoid([0, y, 0.27], [...open, 0.25]);
            const full = (x, yy, z) => smin(outer(x, yy, z), skull(x, yy, z) - 0.02, 0.03); // cobre as bochechas
            over((x, yy, z) => smax(drape ? smin(full(x, yy, z), neck(x, yy, z), 0.06) : full(x, yy, z), -hole(x, yy, z), 0.024), box3(0.36 * size, 0.79, 1.5 * Math.max(1, size), 0.36 * size), color, cell, { error: 0.004, printable: () => 1, seam: (x, yy, z) => hole(x, yy, z) - 0.016, ...extra });
        },
        // Desenho colado no capuz: `flat(x, y)` visto de frente, `side` = 1 na frente e -1 atrás.
        hoodPrint: (flat, color, { side = 1, c = [0, 1.36], r = 0.12, extra } = {}) => k.paint({ mode: 'hood', side, flat, color, glow: extra?.fx === 'glow', y: [c[1] - r, c[1] + r] }),
        // Casca fina colada no rosto: máscaras.
        mask: (flat, color, { up = 0.0075, y = [0.85, 1.3], z0 = 0.03, extra } = {}) => over((x, yy, z) => smax(smax(skull(x, yy, z) - up, flat(x, yy), 0.006), z0 - z, 0.01), { min: [-0.32, y[0], z0 - 0.04], max: [0.32, y[1], 0.32] }, color, 0.0105, { error: 0.0022, ...extra }),
        // Ponto na superfície do capuz (graus) e peças que saem dele.
        at: (az, el, far = 1, size = 1) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e) * 0.298 * size * far, 1.15 + Math.sin(e) * 0.295 * size * far, -0.018 + Math.cos(a) * Math.cos(e) * 0.288 * size * far]; },
        ears: (color, inner, { az = 36, el = 54, len = 0.13, r0 = 0.075, r1 = 0.014, lean = 0, extra } = {}) => {
            const a = g.at(az, el, 0.92), b = g.at(az, el, 1.1), d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), tip = a.map((v, i) => v + d[i] / l * (len + 0.05) + (i ? 0 : lean));
            g.horns([a, tip], r0, r1, color, extra);
            if (inner) { const p = k => a.map((v, i) => mix(v, tip[i], k) + (i === 2 ? mix(r0, r1, k) * 0.5 : 0)); g.horns([p(0.3), p(0.84)], r0 * 0.5, r1 * 0.7, inner); }
        },
        eyes: ({ az = 22, el = 47, r = 0.026, white = null, color = '#2b2733', size = 1.06 } = {}) => {
            if (white) g.pair(g.at(az, el, 0.99, size), [r * 1.7, r * 1.7, r * 1.2], white);
            const p = g.at(az, el, white ? 1.07 : 1, size), s = g.at(az + 3, el + 3, white ? 1.14 : 1.075, size); g.pair(p, r, color); g.pair([s[0], s[1], s[2]], r * 0.34, '#ffffff');
        },
        halo: color => over(ringY([0, 1.575, -0.02], 0.145, 0.0155), box3(0.19, 1.54, 1.61, 0.21, 0.17), color, 0.011, GLOW),
        beard: () => { extras.hides = [...new Set([...(extras.hides || []), 'beard'])]; }, glasses: () => { extras.hides = [...new Set([...(extras.hides || []), 'glasses'])]; },
        frontAt, on
    };
    return g;
};

// ---------- Corpo ----------
export const skinKit = body => {
    const { k, list } = kit(body), extras = {}, f = k.f, plainBoots = k.boots; let skirted = false;
    Object.assign(k, {
        // Mãos (pele ou luva); `from` é onde a peça começa, para não gerar o braço escondido na manga.
        hands: (color = 'skin', { from = 0.32, g = 0, extra } = {}) => {
            const a = mirror(union(0.02, cone([0.13, ARM_Y, 0], [0.365, ARM_Y, 0], 0.043 + g, 0.037 + g), ellipsoid([0.415, 0.763, 0.002], [0.058 + g, 0.036 + g, 0.047 + g]), cone([0.385, 0.76, 0.03], [0.42, 0.755, 0.068], 0.02 + g * 0.7, 0.0165 + g * 0.7)));
            for (const s of [-1, 1]) k.add('body', (x, y, z) => smax(a(x, y, z), from - Math.abs(x), 0.008), { min: [s > 0 ? from - 0.04 : -0.5, 0.67, -0.08], max: [s > 0 ? 0.5 : 0.04 - from, 0.85, 0.11] }, color, 'arm', 0.0115, extra);
        },
        // Blusa de manga comprida com pescoço e mãos.
        long: (color, { end = 0.35, hand = 'skin', glove = 0.007, r0 = 0.067, r1 = 0.057, g = 0.016, extra, ...rest } = {}) => {
            k.neck(); k.hands(hand, { from: end - 0.03, g: hand === 'skin' ? 0 : glove });
            k.shirt(color, { end, r0, r1, g, ...rest }); if (extra) Object.assign(list[list.length - 1], extra);
        },
        short: (color, o = {}) => { k.neck(); k.arms(); k.shirt(color, f ? { end: 0.19, r1: 0.064, ...o } : o); },
        // Placa colada no tronco entre y0 e y1 (peitoral, colete, avental); `w` limita a largura na frente.
        plate: (color, { y0 = 0.56, y1 = 0.8, g = 0.034, w = 9, side = 0, part = 'body', weight = 'torso', cell = 0.012, extra } = {}) => { const t = k.torso(g); k.add(part, (x, y, z) => smax(smax(t(x, y, z), Math.max(y0 - y, y - y1), 0.014), Math.max(Math.abs(x) - w, side ? 0.005 - z * side : -1), 0.012), band(0.24, y0 - 0.04, y1 + 0.09, 0.22), color, weight, cell, { printable: () => 1, seam: (x, y) => Math.min(y - y0 - 0.013, y1 - 0.013 - y, w < 1 ? w - 0.013 - Math.abs(x) : 1), ...extra }); },
        // Colete aberto na frente.
        vest: (color, { hem = 0.48, g = 0.026, gap = 0.04, extra } = {}) => { const t = k.torso(g); k.add('body', (x, y, z) => smax(smax(t(x, y, z), hem - y, 0.012), Math.max(z > 0 ? gap + smoothstep(0.62, 0.82, y) * 0.04 - Math.abs(x) : -0.05, Math.abs(x) - 0.135, y - 0.83), 0.01), band(0.22, hem - 0.04, 0.88, 0.2), color, 'torso', 0.012, { printable: () => 1, seam: (x, y, z) => Math.min(y - hem - 0.013, z > 0 ? Math.abs(x) - gap - smoothstep(0.62, 0.82, y) * 0.04 - 0.013 : 1), ...extra }); },
        // Estampas (tinta projetada na roupa, sem relevo). `flat` recebe metros: em volta do corpo, o primeiro é o ângulo × 0,14.
        // onto: pinta qualquer peça estampável, como a saia, e não só a camisa. sleeves: `flat(volta, distância do centro)`.
        wrap: (flat, g, color, y, { fx, onto } = {}) => k.paint({ mode: 'around', flat, g: g + 0.004, color, y, glow: fx === 'glow', onto }),
        sleeves: (flat, color, { fx, x = [0.1, 0.36] } = {}) => k.paint({ mode: 'sleeves', flat, color, y: x, glow: fx === 'glow' }),
        back: (flat, g, color, c, r, { fx } = {}) => k.paint({ mode: 'back', flat, g: g + 0.002, color, y: [c[1] - r, c[1] + r], glow: fx === 'glow' }),
        front: (flat, g, color, c, r, { fx } = {}) => k.paint({ mode: 'front', flat, g: g + 0.003, color, y: [c[1] - r, c[1] + r], glow: fx === 'glow' }),
        belt: (color, buckle = GOLD, { y = 0.5, g = 0.028, half = 0.017, part = 'body' } = {}) => { k.stripe(y, half, g, color, part); if (buckle) k.add(part, box([0, y, (f ? 0.122 : 0.132) * 0.86 + g + 0.002], [0.024, 0.02, 0.011], 0.006), near([0, y, 0.15], 0.055), buckle, 'spine', 0.0075, METAL); },
        shoulders: (color, { r = [0.058, 0.044, 0.07], x = 0.15, y = 0.806, extra } = {}) => k.add('body', mirror(ellipsoid([x, y, 0], r)), band(x + r[0] + 0.03, y - r[1] - 0.02, y + r[1] + 0.03, r[2] + 0.03), color, 'torso', 0.0115, extra),
        bracers: (color, { x = 0.3, w = 0.04, r = 0.054, extra } = {}) => { for (const s of [-1, 1]) k.add('body', (a, y, z) => smax(Math.hypot(y - ARM_Y, z) - r, Math.abs(Math.abs(a) - x) - w, 0.01), { min: [s * x - w - 0.03, ARM_Y - r - 0.025, -r - 0.025], max: [s * x + w + 0.03, ARM_Y + r + 0.025, r + 0.025] }, color, 'arm', 0.011, extra); },
        // Abas do casaco: casca aberta na frente, do quadril à barra.
        tails: (color, { top = 0.54, hem = 0.25, r0 = 0.15, r1 = 0.19, gap = 0.045, half = 0.011, extra } = {}) => k.add('body', sheet(top, hem, t => mix(r0, r1, t), half, 0.9, (x, y, z) => Math.max(Math.abs(x) - gap - (top - y) * 0.14, -z)), band(r1 + 0.06, hem - 0.04, top + 0.04, r1 + 0.05), color, 'skirt', 0.0125, { printable: () => 1, seam: (x, y) => y - hem - 0.014, ...extra }),
        cape: (color, { top = 0.79, hem = 0.17, r0 = 0.125, r1 = 0.235, folds = 5, half = 0.0105, part = 'body', extra } = {}) => k.add(part, sheet(top, hem, (t, a) => mix(r0, r1, Math.pow(t, 0.8)) + Math.cos(a * folds * 2) * 0.009 * t, half, 0.92, (x, y, z) => -0.035 - z - Math.abs(x) * 0.1), { min: [-r1 - 0.05, hem - 0.04, -r1 - 0.05], max: [r1 + 0.05, top + 0.04, 0.02] }, color, 'cape', 0.0125, { printable: () => 1, seam: (x, y) => y - hem - 0.014, ...extra }),
        mantle: (color, { r = [0.165, 0.052, 0.13], y = 0.79, bumps = 0, extra } = {}) => { const e = ellipsoid([0, y, 0], r); k.add('body', (x, yy, z) => smax(e(x, yy, z) - (bumps ? Math.abs(Math.sin(Math.atan2(x, z) * bumps)) * 0.012 : 0), y - 0.035 - yy, 0.02), band(r[0] + 0.04, y - 0.08, y + 0.1, r[2] + 0.04), color, 'chest', 0.0125, { printable: () => 1, ...extra }); },
        scarf: (color, { tail = true, side = 1, R = 0.076, extra } = {}) => {
            const a = ringY([0, 0, 0], R, 0.026, 0.98), b = ringY([0, 0, 0], R - 0.006, 0.022, 0.98);
            k.add('body', union(0.01, (x, y, z) => a(x, y - 0.815 + z * 0.1, z), (x, y, z) => b(x, y - 0.846 - x * 0.08, z)), band(R + 0.05, 0.75, 0.9, R + 0.05), color, 'chest', 0.011, extra);
            if (tail) k.add('body', strand([[side * 0.05, 0.81, 0.09], [side * 0.062, 0.74, 0.135], [side * 0.066, 0.63, 0.15]], 0.024, 0.03, 6), { min: [side * 0.06 - 0.06, 0.57, 0.05], max: [side * 0.06 + 0.06, 0.86, 0.2] }, color, 'torso', 0.0105, extra);
        },
        tie: color => k.add('body', union(0.003, strand([[0, 0.79, 0.112], [0, 0.72, 0.134], [0, 0.63, 0.152]], 0.013, 0.023, 6), ellipsoid([0, 0.796, 0.112], [0.019, 0.016, 0.014])), { min: [-0.05, 0.58, 0.06], max: [0.05, 0.84, 0.2] }, color, 'torso', 0.008),
        bowtie: (color, knot = color, y = 0.79, size = 1) => { for (const s of [-1, 1]) k.add('body', ellipsoid([s * 0.028 * size, y, 0.114], [0.027 * size, 0.02 * size, 0.013]), near([s * 0.028 * size, y, 0.114], 0.045 * size), color, 'chest', 0.007); k.add('body', ellipsoid([0, y, 0.122], [0.011 * size, 0.013 * size, 0.011]), near([0, y, 0.122], 0.03), knot, 'chest', 0.004, { error: 0.001 }); },
        ball: (p, r, color, weight = 'torso', part = 'body', extra) => { const m = Array.isArray(r) ? r : [r, r, r]; k.add(part, ellipsoid(p, m), near(p, Math.max(...m) + 0.025), color, weight, ballCell(Math.min(...m)), { error: ballError(Math.max(...m)), ...extra }); },
        tail: (points, r0, r1, color, extra) => { const b = [0, 1, 2].map(i => points.map(p => p[i])); k.add('legs', strand(points, r0, r1, 8), { min: b.map(v => Math.min(...v) - Math.max(r0, r1) - 0.02), max: b.map(v => Math.max(...v) + Math.max(r0, r1) + 0.02) }, color, 'hips', 0.012, extra); },
        strand: (points, r0, r1, color, weight = 'torso', part = 'body', extra) => { const b = [0, 1, 2].map(i => points.map(p => p[i])), r = Math.max(r0, r1) + 0.02; k.add(part, strand(points, r0, r1, 8), { min: b.map(v => Math.min(...v) - r), max: b.map(v => Math.max(...v) + r) }, color, weight, Math.max(0.006, Math.min(0.0115, Math.min(Math.max(r0, r1), 0.03) * 0.45)), extra); },
        // Lapela pintada no casaco, com o recorte e o vinco; `gap` e `low` são a abertura e a altura do botão.
        lapels: (color, line, { g = 0.026, gap = 0.04, low = 0.61, notch = 0.765 } = {}) => {
            const half = poly([[0, 0.9], [0.1, 0.9], [0.104, 0.8], [0.082, notch + 0.006], [0.118, notch], [gap + 0.006, low], [0, low - 0.01]]), flat = (x, y) => half(Math.abs(x), y);
            k.front(flat, g, color, [0, (low + 0.9) / 2], (0.9 - low) / 2 + 0.02); k.front((x, y) => Math.abs(flat(x, y)) - 0.0022, g, line, [0, (low + 0.9) / 2], (0.9 - low) / 2 + 0.02);
        },
        // Tinta em qualquer peça estampável (saia, calça, capa): de frente, de costas ou em volta.
        over: (mode, flat, color, y, { fx } = {}) => k.paint({ mode, flat, color, y, glow: fx === 'glow', onto: true }),
        // Asa de morcego ou dragão: membrana recortada entre os dedos.
        batWings: (skin, bone, { z = -0.15, size = 1 } = {}) => {
            const P = ([x, y]) => [0.045 + (x - 0.045) * size, 0.74 + (y - 0.74) * size], root = P([0.045, 0.775]), wrist = P([0.17, 0.93]), tips = [[0.46, 0.93], [0.43, 0.73], [0.31, 0.59], [0.06, 0.6]].map(P), depth = x => z - x * 0.24 - Math.sin(x * 9) * 0.012;
            const web = poly([root, wrist, ...tips]), bites = tips.slice(0, 3).map((a, i) => { const b = tips[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], R = l * 0.62, h = Math.sqrt(R * R - l * l / 4); const out = Math.sign(n[0] * (m[0] - 0.2) + n[1] * (m[1] - 0.8)) || 1; return disc(m[0] + n[0] * h * out, m[1] + n[1] * h * out, R); });
            const cut = (x, y) => Math.max(web(x, y), ...bites.map(b => -b(x, y)));
            k.add('body', mirror((x, y, zz) => smax(cut(x, y), Math.abs(zz - depth(x)) * 0.9 - 0.0062, 0.004)), { min: [-0.5, 0.5, -0.32], max: [0.5, 1.02, -0.1] }, skin, 'chest', 0.0095, { error: 0.0015 });
            const at = p => [p[0], p[1], depth(p[0])], rib = (a, b, bend) => { const m = [(a[0] + b[0]) / 2 + bend[0], (a[1] + b[1]) / 2 + bend[1]]; return strand([at(a), at(m), at(b)], 0.0135, 0.006, 8); };
            k.add('body', mirror(union(0.006, strand([at(root), at(wrist)], 0.019, 0.015, 5), ...tips.slice(0, 3).map((t, i) => rib(wrist, t, [[0.02, 0.03], [0.03, 0.02], [0.015, 0.0]][i])), strand([at(wrist), [wrist[0] - 0.01, wrist[1] + 0.055, depth(wrist[0])]], 0.013, 0.003, 4))), { min: [-0.52, 0.5, -0.33], max: [0.52, 1.04, -0.1] }, bone, 'chest', 0.0085, { error: 0.0014 });
        },
        // Asas: uma lista de penas ou membranas [x, y, comprimento, largura, ângulo°] de um lado, espelhada.
        wings: (feathers, color, { z = -0.165, thick = 0.013, join = 0.008, extra } = {}) => {
            const parts = feathers.map(([x, y, l, w, a]) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), e = ellipsoid([0, 0, 0], [l, w, thick]); return (px, py, pz) => { const dx = px - x - c * l, dy = py - y - s * l; return e(dx * c + dy * s, dy * c - dx * s, pz - z + (px - 0.04) * 0.22); }; });
            k.add('body', mirror(union(join, ...parts)), { min: [-0.5, 0.35, -0.32], max: [0.5, 1.12, -0.09] }, color, 'chest', 0.0115, { error: 0.0025, ...extra });
        },
        backpack: (color, flap, { extra } = {}) => { k.add('body', box([0, 0.68, -0.175], [0.088, 0.1, 0.052], 0.035), { min: [-0.13, 0.54, -0.27], max: [0.13, 0.82, -0.08] }, color, 'chest', 0.0125, extra); k.add('body', box([0, 0.735, -0.18], [0.092, 0.045, 0.056], 0.03), { min: [-0.13, 0.66, -0.27], max: [0.13, 0.81, -0.08] }, flap, 'chest', 0.0125, extra); const s = k.torso(0.03); for (const q of [-1, 1]) k.add('body', (x, y, z) => smax(s(x, y, z), Math.max(Math.abs(x - q * 0.07) - 0.014, 0.6 - y), 0.005), { min: [q * 0.07 - 0.04, 0.56, -0.18], max: [q * 0.07 + 0.04, 0.88, 0.18] }, flap, 'torso', 0.0095, extra); },
        // Pernas e pés.
        tights: (color, o = {}) => { k.legs(color, { r0: 0.066, r1: 0.047, ...o }); if (o.extra) Object.assign(list[list.length - 1], o.extra); },
        // Calção justo por baixo da saia.
        under: color => { skirted = true; k.pants(color, { hem: 0.365 }); const p = k.last(), { shape } = p; p.shape = (x, y, z) => shape(x, y, z) + 0.016; },
        // A calça afina dentro do cano da bota (chamar as botas depois dela).
        tuck: top => { for (const p of list) if (p.part === 'legs' && p.weight === 'leg') { const { shape } = p; p.shape = (x, y, z) => shape(x, y, z) + smoothstep(top + 0.012, top - 0.03, y) * 0.022; } },
        boots: (color, dark, shaft = 0.175) => { k.tuck(shaft); plainBoots(color, dark, shaft); },
        // Faixa em volta de cada perna, sem encostar na outra.
        legBand: (color, y, half, r, { part = 'legs', x = 0.083, extra } = {}) => k.add(part, mirror((a, yy, z) => smax(smax(Math.hypot(a - x, z) - r, Math.abs(yy - y) - half, 0.008), 0.0075 - a, 0.006)), { min: [-x - r - 0.03, y - half - 0.03, -r - 0.03], max: [x + r + 0.03, y + half + 0.03, r + 0.03] }, color, 'leg', 0.011, extra),
        tallBoots: (color, dark, { top = 0.25, cuff = null, extra } = {}) => {
            k.tuck(top); const s = union(0.03, ellipsoid([0.087, 0.052, 0.036], [0.064, 0.052, 0.1]), cone([0.085, 0.06, -0.012], [0.083, 0.26, 0], 0.058, 0.071));
            k.add('feet', mirror((x, y, z) => smax(s(x, y, z), Math.max(0.018 - y, y - top), 0.01)), { min: [-0.19, 0, -0.1], max: [0.19, top + 0.03, 0.16] }, color, 'boot', 0.012, { seam: (x, y) => top - (cuff ? 0.045 : 0.013) - y, ...extra }); k.sole(dark, 0.002);
            if (cuff) k.legBand(cuff, top - 0.012, 0.02, 0.079, { part: 'feet', extra });
        },
        barefoot: () => k.add('feet', mirror(union(0.03, ellipsoid([0.087, 0.042, 0.036], [0.05, 0.036, 0.086]), ellipsoid([0.085, 0.075, -0.016], [0.044, 0.05, 0.046]))), { min: [-0.17, -0.01, -0.1], max: [0.17, 0.15, 0.15] }, 'skin', 'foot', 0.011),
        sandals: (color, strap = color) => { k.barefoot(); k.sole(color); k.add('feet', mirror(union(0, cone([0.048, 0.062, 0.05], [0.126, 0.062, 0.05], 0.013, 0.013), cone([0.087, 0.073, 0.03], [0.087, 0.056, 0.105], 0.011, 0.009))), { min: [-0.16, 0.03, 0.01], max: [0.16, 0.1, 0.14] }, strap, 'foot', 0.008); },
        paws: (color, pad, { extra } = {}) => { k.add('feet', mirror(union(0.03, ellipsoid([0.088, 0.052, 0.035], [0.072, 0.052, 0.1]), ellipsoid([0.085, 0.085, -0.015], [0.062, 0.06, 0.06]))), { min: [-0.19, -0.02, -0.11], max: [0.19, 0.17, 0.17] }, color, 'boot', 0.0125, extra); if (pad) k.add('feet', mirror(union(0, ...[-0.03, 0, 0.03].map(d => ellipsoid([0.088 + d, 0.056, 0.129], [0.0125, 0.013, 0.012])))), { min: [-0.15, 0.03, 0.1], max: [0.15, 0.09, 0.16] }, pad, 'foot', 0.007); },
        // Quimono: gola cruzada, mangas largas, faixa e saia reta.
        kimono: (color, { trim = '#fff3df', obi = '#d1495b', cord = GOLD, hem = 0.11, inner = null, sleeve = true } = {}) => {
            k.neck(); k.hands('skin', { from: 0.24 }); k.shirt(color, { end: 0.3, r0: 0.07, r1: 0.082, hem: 0.5, g: 0.016 });
            if (sleeve) for (const s of [-1, 1]) k.add('body', box([s * 0.235, 0.69, 0], [0.066, 0.075, 0.05], 0.03), { min: [s * 0.235 - 0.1, 0.58, -0.08], max: [s * 0.235 + 0.1, 0.8, 0.08] }, color, 'arm', 0.0125, { printable: () => -1, seam: (x, y) => y - 0.628 });
            k.strand([[0.075, 0.835, 0.055], [0.052, 0.765, 0.124], [-0.035, 0.635, 0.138]], 0.0165, 0.0165, trim); k.strand([[-0.075, 0.835, 0.055], [-0.05, 0.765, 0.12], [0, 0.695, 0.128]], 0.0165, 0.0165, inner || trim);
            k.strand([[-0.075, 0.838, 0.05], [0, 0.852, -0.075], [0.075, 0.838, 0.05]], 0.0165, 0.0165, trim, 'chest');
            k.stripe(0.565, 0.048, 0.031, obi); if (cord) k.stripe(0.565, 0.009, 0.038, cord);
            k.add('body', box([0, 0.585, -0.165], [0.062, 0.05, 0.03], 0.02), { min: [-0.1, 0.5, -0.23], max: [0.1, 0.67, -0.1] }, obi, 'spine', 0.012); // laço nas costas
            k.skirt(color, { top: 0.55, hem, r0: 0.128, r1: 0.166, pleats: 1, wave: 0.003 });
        },
        // Vestido comprido: a saia vai com o corpo; embaixo, calção e pernas (para combinar com outras partes).
        gown: (color, { trim = null, top = 0.6, hem = 0.12, r0 = 0.1, r1 = 0.25, pleats = 7, wave = 0.016, shorts = color, legs = 'skin', low = 0.06, half = 0, extra } = {}) => {
            const o = { top, hem, r0, r1, pleats, wave, part: 'body' }; k.skirt(color, o); if (extra) Object.assign(list[list.length - 1], extra);
            if (trim) k.skirt(trim, { ...o, g: 0.009, from: hem + 0.012 + half }); k.under(shorts); k.legs(legs, { low });
        },
        // Macacão de bichinho: capuz, corpo, barriga, mãos, pernas e patas.
        suit: (color, { belly = null, size = 1.06, hand = color, foot = color, pad = null, limb = color, legs = limb, open, bw = 0.092, bh = 0.125, extra } = {}) => {
            k.gear.hood(color, { size, ...(open ? { open } : {}), extra }); k.long(color, { g: 0.03, r0: 0.079, r1: 0.07, hem: 0.43, hand, glove: 0.013, extra });
            if (limb !== color) for (const s of [-1, 1]) k.add('body', mirror(cone([0.15, ARM_Y, 0], [0.35, ARM_Y, 0], 0.083, 0.075)), { min: [s > 0 ? 0.11 : -0.44, 0.66, -0.11], max: [s > 0 ? 0.44 : -0.11, 0.87, 0.11] }, limb, 'arm', 0.0125);
            if (belly) k.front((x, y) => (Math.hypot(x / bw, (y - 0.595) / bh) - 1) * bw, 0.034, belly, [0, 0.595], bh + 0.03, { cell: 0.011 });
            k.pants(legs, { hem: 0.1, r1: 0.076 }); if (extra) Object.assign(list[list.length - 1], extra); k.paws(foot, pad, { extra });
            for (const p of list) if (!p.decal && p.color !== 'skin') p.fur = 1; // pelúcia
        },
        last: () => list[list.length - 1],
        gear: null
    });
    k.gear = gear(k, extras);
    // Vestido: a saia vai com as pernas, para quem mistura partes não ficar só de calção (nem perder a saia).
    const finish = () => { if (skirted) for (const p of list) if (p.part === 'body' && p.weight === 'skirt') p.part = 'legs'; return list; };
    return { k, list, extras, finish };
};
