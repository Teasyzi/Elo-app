// Mais cabelos do avatar: cortes com degradê, repartidos, presos, crespos e trançados (mesmas ferramentas de head.mjs).

import { ellipsoid, ringY, smax, strand, union } from './sdf.mjs';
import { C, R, cap, curls, hairPiece, lock, near, on, random, shaved, shortSides, sides, taper, tiedFront } from './head.mjs';

// Só a parte de cima do cabelo: acima de `low`, com a linha da testa em `hairline`.
const above = (shape, low, slope = 0.1, soft = 0.014) => (x, y, z) => smax(shape(x, y, z), low - z * slope - y, soft);
const below = (shape, high, slope = 0.1, soft = 0.014) => (x, y, z) => smax(shape(x, y, z), y - high - z * slope, soft);
const crown = (k, low = 1.25, hairline = 1.238) => above(cap(hairline, 1.04, k), low);
// Degradê: a pele aparece cada vez mais perto da orelha.
const fadeSides = (hairline = 1.23) => [
    hairPiece(shaved(0.004, hairline, 1.07), { cell: 0.0115, error: 0.002, color: ['stubble', 0, 0.3] }),
    hairPiece(above(shaved(0.0075, hairline, 1.07), 1.155), { cell: 0.0115, error: 0.002, color: ['stubble', 0, 0.55] }),
    hairPiece(above(shaved(0.011, hairline, 1.07), 1.205), { cell: 0.0115, error: 0.002, color: ['stubble', 0, 0.8] })
];
// Linha da testa até a nuca, por cima da cabeça: lat = quanto vai para o lado, phi = 0 na frente e 180 atrás.
const over = (lat, phi, k) => { const a = lat * Math.PI / 180, p = phi * Math.PI / 180; return [C[0] + Math.sin(a) * R[0] * k, C[1] + Math.cos(a) * Math.sin(p) * R[1] * k, C[2] + Math.cos(a) * Math.cos(p) * R[2] * k]; };
const alongside = (deg, r, y, turn = 0) => { const a = (deg + turn) * Math.PI / 180; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
// Trança: gomos alternados de um lado e do outro da linha.
const plait = (points, r0, r1, count, wobble = 0.35) => Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1) * (points.length - 1), k = Math.min(points.length - 2, Math.floor(t)), f = t - k, a = points[k], b = points[k + 1], r = r0 + (r1 - r0) * (i / (count - 1));
    const p = a.map((v, c) => v + (b[c] - v) * f), l = Math.hypot(p[0], p[2]) || 1, s = (i % 2 ? 1 : -1) * r * wobble;
    return ellipsoid([p[0] + p[2] / l * s, p[1], p[2] - p[0] / l * s], [r, r * 0.95, r]);
});
const line = (from, to, steps, fn) => Array.from({ length: steps }, (_, i) => fn(from + (to - from) * i / (steps - 1), i));
const tie = (c, r = 0.05, color = '#3a3440') => ({ shape: ringY(c, r, 0.015), ...near(c, r + 0.035), color, cell: 0.009 });
// Cortina: mechas que saem da risca no meio e caem para os lados do rosto.
const curtain = (low, r = 0.052) => sides(s => [
    lock([s * 9, 64, s * 20, 38, s * 44, 13], r * 0.92, 0.007, [1.07, 1.17, 1.12]),
    lock([s * 9, 72, s * 32, 44, s * 54, 6], r, 0.008, [1.06, 1.17, 1.13]),
    lock([s * 10, 80, s * 46, 48, s * 66, low], r * 1.05, 0.01, [1.06, 1.15, 1.12]),
    lock([s * 14, 84, s * 66, 48, s * 80, low - 10], r * 1.1, 0.012, [1.06, 1.14, 1.12])
]);
// Risca no meio: um sulco fino da testa até o alto da cabeça.
const parted = shape => (x, y, z) => smax(shape(x, y, z), -Math.max(Math.abs(x) - 0.004, -ellipsoid([C[0], C[1] + 0.012, C[2] - 0.012], R.map(r => r * 1.05))(x, y, z), -0.08 - z), 0.022);
// Fios compridos em volta da cabeça, da têmpora até as costas.
const falls = (count, low, r0, r1, { from = 56, radius = 0.262, end = 0.215, top = 40 } = {}) => line(from, 360 - from, count, az => {
    const back = Math.abs(az - 180) / (180 - from);
    return strand([on(az, top, 1.07), on(az, 4, 1.14), alongside(az, radius, 0.95), alongside(az, end, low + back * 0.05)], r0, r1, 9, taper);
});

export const MORE = {
    // ---------- Curtos ----------
    fade: () => [...fadeSides(), hairPiece(union(0.014, crown(1.085, 1.262, 1.232),
        ...[-38, -24, -10, 4, 18, 32].map((az, i) => lock([az * 0.5, 78, az * 0.9, 56, az, 38], 0.04 + (i % 2) * 0.006, 0.012, [1.05, 1.12, 1.1])),
        ...[-70, -40, 40, 70, 110, -110, 150, -150, 180].map(az => lock([az, 82, az, 64, az, 44], 0.044, 0.014, [1.05, 1.1, 1.06]))))],
    fadeCurls: () => [...fadeSides(), hairPiece(union(0.01, crown(1.06, 1.268, 1.236), ...curls(105, 1.14, 0.034, (az, el) => el < 36 || (az < 40 && el < 38), 3)))],
    flattop: () => [...fadeSides(), hairPiece((x, y, z) => {
        const block = smax(smax(ellipsoid([0, 1.34, -0.012], [0.226, 0.3, 0.216])(x, y, z), y - 1.5 - z * 0.1, 0.035), 1.262 - y - z * 0.08, 0.014);
        return block + (Math.sin(x * 150 + Math.sin(y * 90)) * Math.sin(y * 140) * Math.sin(z * 150 + Math.sin(x * 80))) * 0.005; // crespo miúdo
    }, { error: 0.002 })],
    combed: () => [hairPiece(union(0.009, cap(1.226, 1.05, 1.04), ...sides(s => [lock([s * 70, 34, s * 78, 10, s * 78, -14], 0.036, 0.008, [1.03, 1.07, 1.06]), lock([s * 110, 34, s * 116, 4, s * 114, -24], 0.044, 0.01, [1.03, 1.08, 1.07]), lock([s * 148, 30, s * 152, -4, s * 150, -32], 0.046, 0.01, [1.03, 1.08, 1.08])]),
        ...[[-40, 44, 0, 46, 46, 24], [-40, 52, 8, 58, 62, 32], [-40, 60, 24, 68, 82, 36], [-44, 68, 70, 78, 110, 42], [-70, 72, 170, 78, 140, 42]].map(v => lock(v, 0.05, 0.014, [1.02, 1.12, 1.08])),
        lock([-47, 46, -58, 32, -66, 12], 0.032, 0.008, [1.02, 1.07, 1.05]), lock([-54, 58, -76, 44, -86, 20], 0.038, 0.01, [1.02, 1.07, 1.06])))],
    slick: () => [...fadeSides(1.236), hairPiece(union(0.012, crown(1.05, 1.262, 1.25),
        ...[-0.17, -0.115, -0.06, 0, 0.06, 0.115, 0.17].map((x, i) => { const low = x * x * 2; return strand([[x * 0.86, 1.328 - low, 0.196 - low * 0.6], [x * 0.98, 1.412 - low, 0.14 - low], [x, 1.432 - low * 1.3, 0.0], [x * 0.96, 1.39 - low, -0.15], [x * 0.8, 1.3 - low, -0.245]], 0.04 + (i % 2) * 0.007, 0.014, 11, taper); })))],
    messy: () => [hairPiece(union(0.009, cap(1.214, 1.04, 1.06), ...shortSides(),
        // Mechas cruzadas, cada uma para um lado.
        ...[[30, 70, -20, 82, -70, 58, 1.24], [-60, 66, 10, 80, 64, 54, 1.28], [120, 66, 40, 78, -30, 64, 1.26], [-150, 60, -80, 76, -20, 62, 1.3], [170, 56, 110, 70, 60, 46, 1.27], [-110, 50, -150, 64, 160, 46, 1.26], [80, 46, 110, 52, 150, 30, 1.25], [-80, 46, -106, 50, -146, 26, 1.24]]
            .map(([a, b, c, d, e, f, k]) => lock([a, b, c, d, e, f], 0.06, 0.006, [1.03, 1.2, k])),
        ...[[-16, 66, -30, 42, -42, 17], [-6, 68, -20, 42, -18, 11], [6, 68, -4, 42, -14, 18], [10, 68, 18, 42, 8, 12], [20, 66, 26, 40, 32, 17], [26, 62, 46, 36, 40, 5]].map(v => lock(v, 0.05, 0.005, [1.06, 1.17, 1.12]))))],
    pixie: () => [hairPiece(union(0.01, cap(1.212, 1.055, 1.055),
        ...[[34, 66, 6, 44, -26, 17], [36, 60, 18, 38, -8, 16], [34, 56, 28, 34, 12, 15], [30, 72, -18, 52, -50, 14], [40, 58, 46, 32, 40, 10], [20, 80, -50, 58, -70, 16]].map(v => lock(v, 0.052, 0.006, [1.05, 1.14, 1.08])),
        ...sides(s => [lock([s * 66, 38, s * 76, 8, s * 66, -20], 0.044, 0.005, [1.05, 1.1, 1.08]), lock([s * 104, 36, s * 112, 4, s * 106, -24], 0.052, 0.006, [1.05, 1.11, 1.08]), lock([s * 142, 32, s * 150, -4, s * 146, -36], 0.054, 0.006, [1.05, 1.11, 1.1])]),
        lock([180, 32, 180, -6, 180, -40], 0.054, 0.006, [1.05, 1.11, 1.1])))],
    afroShort: () => [hairPiece(union(0.008, cap(1.226, 1.045, 1.085), ...curls(300, 1.1, 0.0155, (az, el) => (az < 52 && el < 36) || (az < 78 && el < 14) || el < -32, 21)), { cell: 0.0115 })],
    balding: () => [hairPiece(union(0.01, below(shaved(0.016, 1.24, 1.05), 1.222, -0.12), ...sides(s => [lock([s * 88, 14, s * 96, 2, s * 92, -20], 0.034, 0.008, [1.03, 1.07, 1.05]), lock([s * 122, 14, s * 128, -2, s * 124, -28], 0.038, 0.01, [1.03, 1.07, 1.06]), lock([s * 156, 12, s * 160, -8, s * 158, -34], 0.038, 0.01, [1.03, 1.07, 1.07])])), { cell: 0.0115, error: 0.002 }), hairPiece(shaved(0.004, 1.275, 1.06), { cell: 0.0115, error: 0.002, color: ['stubble', 0, 0.12] })],
    // ---------- Médios ----------
    middle: () => [hairPiece(parted(union(0.011, cap(1.226, 1.04, 1.055), ...curtain(2), ...shortSides())))],
    mullet: () => [hairPiece(union(0.011, cap(1.22, 1.0, 1.06),
        ...[[-14, 68, -30, 44, -40, 20], [-4, 70, -10, 44, -20, 18], [6, 70, 10, 44, 2, 20], [16, 68, 30, 44, 24, 17], [26, 64, 48, 38, 44, 10]].map(v => lock(v, 0.052, 0.006, [1.06, 1.17, 1.12])),
        ...[[60, 64, 20, 80, -40, 70], [-70, 60, -20, 76, 40, 68], [130, 58, 170, 76, -120, 60], [-130, 52, -170, 66, 130, 46]].map(v => lock(v, 0.06, 0.01, [1.03, 1.16, 1.2])),
        ...sides(s => lock([s * 62, 40, s * 74, 12, s * 74, -12], 0.05, 0.006)),
        ...line(104, 256, 8, (az, i) => strand([on(az, 34, 1.06), on(az, -4, 1.14), alongside(az, 0.235, 0.94), alongside(az, 0.2 + (i % 2) * 0.03, 0.79 + Math.abs(az - 180) * 0.0011)], 0.058, 0.007, 9, taper))))],
    shag: () => [hairPiece(parted(union(0.012, cap(1.232, 0.96, 1.07), ...curtain(2, 0.056),
        ...line(62, 298, 10, (az, i) => { const turn = i % 2 ? 11 : -11; return strand([on(az, 42, 1.07), on(az + turn * 0.4, 6, 1.17), alongside(az, 0.272, 0.97, -turn), alongside(az, 0.232, 0.87, turn), alongside(az, 0.258, 0.79, -turn * 0.6)], 0.07, 0.012, 11, t => t * t * 0.95); }))))],
    // ---------- Compridos ----------
    straight: () => [hairPiece(parted(union(0.01, cap(1.232, 0.9, 1.06), ...curtain(-6, 0.05), ...falls(13, 0.58, 0.066, 0.016, { from: 60 }))))],
    bangs: () => [hairPiece(union(0.009, cap(1.222, 0.9, 1.07),
        above(union(0.008, ...line(-46, 46, 9, az => lock([az * 0.55, 66, az * 0.95, 38, az, 10], 0.046, 0.032, [1.05, 1.13, 1.09]))), 1.163, 0, 0.008),
        ...falls(13, 0.62, 0.068, 0.02, { from: 58 })))],
    longCurls: () => {
        const next = random(29);
        return [hairPiece(union(0.012, cap(1.232, 0.98, 1.07), ...curls(88, 1.12, 0.044, (az, el) => (az < 58 && el < 30) || (az < 86 && el < 4), 5),
            ...line(62, 298, 13, (az, i) => {
                const low = 0.66 + Math.abs(az - 180) / 118 * 0.06 + (i % 2) * 0.04, n = 9;
                return union(0.01, ...Array.from({ length: n }, (_, k) => { const t = k / (n - 1), y = 1.1 + (low - 1.1) * t, r = 0.046 - t * 0.016 + next() * 0.005; return ellipsoid(alongside(az, 0.268 - t * 0.02 + Math.cos(k * 2.1 + i) * 0.012, y, Math.sin(k * 2.1 + i) * 5), [r, r * 0.92, r]); }));
            })), { error: 0.005 })];
    },
    // ---------- Presos ----------
    samurai: () => [...fadeSides(1.236), hairPiece(union(0.011, crown(1.04, 1.255, 1.245),
        ...[-0.16, -0.1, -0.035, 0.035, 0.1, 0.16].map(x => { const low = x * x * 2; return strand([[x * 0.9, 1.32 - low, 0.19 - low], [x, 1.385 - low, 0.07], [x * 0.7, 1.41 - low * 0.6, -0.07], [x * 0.25, 1.41, -0.16]], 0.036, 0.022, 9, taper); }),
        ellipsoid([0, 1.462, -0.18], [0.082, 0.074, 0.08]), strand([[0.066, 1.45, -0.13], [0.0, 1.535, -0.15], [-0.07, 1.47, -0.2]], 0.026, 0.016), strand([[-0.066, 1.45, -0.15], [0, 1.52, -0.215], [0.07, 1.46, -0.21]], 0.026, 0.016))), tie([0, 1.405, -0.16], 0.056)],
    halfUp: body => [hairPiece(union(0.011, cap(1.222, 0.92, 1.06), ...tiedFront(), ...falls(12, 0.64, 0.066, 0.016, { from: 66, top: 26 }),
        ellipsoid([0, 1.43, -0.13], [0.088, 0.078, 0.084]), strand([[0.07, 1.41, -0.08], [0, 1.5, -0.1], [-0.075, 1.44, -0.14]], 0.028, 0.016), strand([[-0.07, 1.41, -0.1], [0, 1.49, -0.17], [0.075, 1.43, -0.16]], 0.028, 0.016))),
    tie([0, 1.376, -0.12], 0.06, body === 'f' ? '#e0567a' : '#3a3440')],
    // ---------- Trançados ----------
    cornrows: () => [hairPiece(shaved(0.005, 1.236, 1.07), { cell: 0.0115, error: 0.002, color: ['stubble', 0, 0.42] }),
        hairPiece(union(0.004, ...[-62, -44, -27, -9, 9, 27, 44, 62].flatMap(lat => {
            const row = line(48 - Math.abs(lat) * 0.28, 196, 9, phi => over(lat, phi, 1.035)), end = row[row.length - 1];
            return [...plait(row, 0.021, 0.02, 24), ...plait([end, [end[0] * 1.02, 0.95, end[2] - 0.012], [end[0] * 0.98, 0.8, end[2] - 0.004]], 0.019, 0.0135, 15)];
        })), { cell: 0.0105, error: 0.0035 })],
    boxBraids: () => [hairPiece(union(0.004, cap(1.228, 0.955, 1.045), ...line(52, 308, 19, (az, i) => {
        const low = 0.6 + (i % 2) * 0.05, side = i % 2 ? 1 : 0.94;
        return union(0.002, ...plait([on(az * 0.9 + 18, 66, 1.05), on(az, 34, 1.08), on(az, 4, 1.09), alongside(az, 0.258 * side, 0.94), alongside(az, 0.236 * side, 0.76), alongside(az, 0.222 * side, low)], 0.0235, 0.0175, 36));
    }), ...[-34, -20, -6, 8, 22, 36].map(a => union(0.002, ...plait([on(a * 0.5, 72, 1.05), on(a, 52, 1.09), on(a * 1.6, 34, 1.09), on(a < 0 ? a * 1.6 - 22 : a * 1.6 + 22, 16, 1.1)], 0.022, 0.018, 10)))), { cell: 0.0105, error: 0.006 })]
};
