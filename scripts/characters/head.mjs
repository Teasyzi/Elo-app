// Cabeça, cabelos, barba e óculos do boneco do Elo (espaço de desenho de rig.mjs).
// Cada função devolve peças { shape, min, max, color, ... } para o gerador (scripts/recanto-characters.mjs).

import { ellipsoid, mirror, mix, ringY, ringZ, smax, smin, smoothstep, strand, union } from './sdf.mjs';

export const C = [0, 1.145, 0.005], R = [0.262, 0.25, 0.245]; // centro e raios da cabeça
export const skull = union(0.06, ellipsoid(C, R), ellipsoid([0, 1.075, 0.02], [0.222, 0.185, 0.212]), mirror(ellipsoid([0.135, 1.045, 0.085], [0.1, 0.085, 0.11])));
const headShape = union(0.018, skull, ellipsoid([0, 1.056, 0.247], [0.014, 0.011, 0.016]), mirror(ellipsoid([0.262, 1.105, -0.005], [0.026, 0.044, 0.03])));

// Ponto sobre a cabeça: az em graus (0 = frente, + = esquerda dele), el = altura em graus, k = quanto afasta.
export const on = (az, el, k = 1.08) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    return [C[0] + Math.sin(a) * Math.cos(e) * R[0] * k, C[1] + Math.sin(e) * R[1] * k, C[2] + Math.cos(a) * Math.cos(e) * R[2] * k];
};
// Profundidade (z) da pele em (x, y), para colar barba e óculos no rosto.
export const frontAt = (x, y) => { let a = 0, b = 0.4; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (skull(x, y, m) < 0) a = m; else b = m; } return a; };
export const near = (c, r) => ({ min: c.map(v => v - r), max: c.map(v => v + r) });
const FULL = { min: [-0.46, 0.5, -0.46], max: [0.46, 1.68, 0.44] };

export const headPiece = () => ({ shape: headShape, min: [-0.31, 0.84, -0.27], max: [0.31, 1.42, 0.29], color: 'skin', cell: 0.0135, face: true });

// ---------- Cabelos ----------
// Casca do cabelo: a cabeça um pouco inflada, com a abertura do rosto e o corte na nuca.
const cap = (hairline, nape, k = 1.075) => {
    const outer = ellipsoid([C[0], C[1] + 0.012, C[2] - 0.012], R.map(r => r * k));
    const opening = ellipsoid([0, hairline - 0.165, 0.24], [0.222, 0.19, 0.24]);
    return (x, y, z) => smax(smax(outer(x, y, z), -opening(x, y, z), 0.02), nape + z * 0.55 - y, 0.03);
};
const taper = t => t * t * 0.95 + t * 0.05;
const lock = ([a, b, c, d, e, f], r0, r1, k = [1.06, 1.14, 1.08]) => strand([on(a, b, k[0]), on(c, d, k[1]), on(e, f, k[2])], r0, r1, 7, taper);
const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const curls = (count, k, size, skip, seed = 7) => {
    const next = random(seed), list = [];
    for (let i = 0; i < count; i++) {
        const el = Math.asin(1 - 1.35 * (i + 0.5) / count) * 180 / Math.PI, az = (i * 137.5) % 360 - 180;
        if (skip(Math.abs(az), el)) continue;
        const r = size + next() * size * 0.36; list.push(ellipsoid(on(az, el, k + next() * 0.07), [r, r, r]));
    }
    return list;
};
const sides = fn => [-1, 1].flatMap(fn);
// Cabelo raspado: a própria cabeça um pouco maior, só onde nasce cabelo.
const shaved = (grow = 0.008, hairline = 1.222, nape = 1.04) => {
    const opening = ellipsoid([0, hairline - 0.165, 0.24], [0.222, 0.19, 0.24]);
    return (x, y, z) => smax(smax(skull(x, y, z) - grow, -opening(x, y, z), 0.012), nape + z * 0.55 - y, 0.016);
};
// Lados e nuca curtos, iguais aos do cabelo curto.
const shortSides = () => [
    ...sides(s => [
        lock([s * 62, 40, s * 74, 12, s * 76, -16], 0.056, 0.008),
        lock([s * 100, 36, s * 112, 4, s * 112, -26], 0.062, 0.01, [1.07, 1.13, 1.12]),
        lock([s * 140, 30, s * 148, -6, s * 146, -36], 0.064, 0.01, [1.07, 1.13, 1.14])
    ]),
    lock([180, 30, 180, -8, 180, -40], 0.064, 0.01, [1.07, 1.13, 1.15])
];
// Franja aberta e mechas finas na frente das orelhas (cabelo preso).
const tiedFront = () => [
    ...[[0, 66, -26, 36, -46, 10], [0, 64, -12, 38, -24, 20], [4, 64, 16, 38, 22, 20], [6, 66, 32, 36, 46, 10]].map(v => lock(v, 0.052, 0.008, [1.05, 1.12, 1.08])),
    ...sides(s => lock([s * 60, 40, s * 72, 5, s * 70, -28], 0.034, 0.006, [1.05, 1.1, 1.12]))
];

export const HAIR = {
    short: () => union(0.012, cap(1.215, 1.04),
        ...[[-8, 62, -30, 34, -44, 6], [-2, 60, -14, 34, -27, 12], [4, 60, 3, 36, -9, 15], [10, 60, 20, 36, 10, 14], [16, 62, 36, 34, 30, 10], [24, 62, 52, 30, 50, 2]].map(v => lock(v, 0.062, 0.007)),
        ...sides(s => [
            lock([s * 62, 40, s * 74, 12, s * 76, -16], 0.056, 0.008),
            lock([s * 100, 36, s * 112, 4, s * 112, -26], 0.062, 0.01, [1.07, 1.13, 1.12]),
            lock([s * 140, 30, s * 148, -6, s * 146, -36], 0.064, 0.01, [1.07, 1.13, 1.14])
        ]),
        lock([180, 30, 180, -8, 180, -40], 0.064, 0.01, [1.07, 1.13, 1.15]),
        strand([on(150, 70, 1.05), on(-30, 82, 1.22), on(-20, 58, 1.24)], 0.06, 0.008, 7, taper), // topete
        strand([on(170, 72, 1.05), on(160, 80, 1.26), on(172, 64, 1.34)], 0.03, 0.005, 6, taper)), // pontinha rebelde
    bob: () => union(0.012, cap(1.205, 0.985, 1.085),
        ...[-42, -28, -14, 0, 14, 28, 42].map(a => lock([a * 0.5, 62, a * 0.95, 36, a, 13], 0.056, 0.02, [1.06, 1.13, 1.08])),
        ...sides(s => [
            strand([on(s * 58, 44, 1.07), on(s * 72, 6, 1.16), [s * 0.225, 0.965, 0.12]], 0.06, 0.016, 8, taper),
            strand([on(s * 90, 40, 1.08), on(s * 98, -2, 1.17), [s * 0.25, 0.95, 0]], 0.08, 0.03, 8, taper),
            strand([on(s * 130, 36, 1.08), on(s * 134, -8, 1.17), [s * 0.18, 0.94, -0.15]], 0.086, 0.034, 8, taper)
        ]),
        strand([on(180, 36, 1.08), on(180, -8, 1.17), [0, 0.94, -0.21]], 0.086, 0.034, 8, taper)),
    long: () => union(0.012, cap(1.22, 0.9, 1.08),
        ...[[-6, 64, -24, 34, -33, 10], [-3, 62, -10, 34, -15, 14], [3, 62, 8, 34, 4, 15], [6, 64, 24, 34, 22, 12], [12, 64, 40, 32, 40, 4]].map(v => lock(v, 0.06, 0.008)),
        ...sides(s => [
            strand([on(s * 50, 46, 1.07), on(s * 66, 8, 1.15), [s * 0.245, 0.98, 0.11], [s * 0.205, 0.82, 0.135]], 0.05, 0.008, 9, taper),
            strand([on(s * 84, 40, 1.08), on(s * 92, 0, 1.15), [s * 0.275, 0.92, -0.02], [s * 0.235, 0.74, -0.01]], 0.07, 0.012, 9, taper),
            strand([on(s * 120, 36, 1.08), on(s * 124, -6, 1.15), [s * 0.215, 0.86, -0.15], [s * 0.18, 0.65, -0.13]], 0.082, 0.014, 9, taper),
            strand([on(s * 155, 34, 1.08), on(s * 158, -10, 1.15), [s * 0.1, 0.84, -0.215], [s * 0.085, 0.6, -0.185]], 0.086, 0.014, 9, taper)
        ]),
        strand([on(180, 34, 1.08), on(180, -10, 1.15), [0, 0.84, -0.225], [0, 0.59, -0.195]], 0.08, 0.014, 9, taper)),
    bun: () => union(0.014, cap(1.215, 1, 1.06),
        ...[[0, 66, -26, 36, -46, 10], [0, 64, -12, 38, -24, 20], [4, 64, 16, 38, 22, 20], [6, 66, 32, 36, 46, 10]].map(v => lock(v, 0.052, 0.008, [1.05, 1.12, 1.08])),
        ...sides(s => lock([s * 60, 40, s * 72, 5, s * 70, -28], 0.034, 0.006, [1.05, 1.1, 1.12])),
        ellipsoid([0, 1.42, -0.1], [0.115, 0.1, 0.11]),
        strand([[0.09, 1.38, -0.03], [0.02, 1.5, -0.01], [-0.1, 1.44, -0.06]], 0.032, 0.02),
        strand([[-0.1, 1.4, -0.13], [0, 1.49, -0.17], [0.1, 1.42, -0.15]], 0.034, 0.02)),
    curly: () => union(0.014, cap(1.225, 1.03, 1.06), ...curls(74, 1.1, 0.05, (az, el) => (az < 62 && el < 30) || (az < 92 && el < 8))),
    afro: () => union(0.02, cap(1.23, 1.02, 1.12),
        (x, y, z) => smax(ellipsoid([0, 1.215, -0.045], [0.345, 0.315, 0.32])(x, y, z), -ellipsoid([0, 1.06, 0.3], [0.232, 0.2, 0.32])(x, y, z), 0.04),
        ...curls(120, 1.32, 0.05, (az, el) => (az < 70 && el < 34) || (az < 100 && el < 2), 11)),
    dreads: () => {
        const list = [], next = random(5);
        for (let i = 0; i < 26; i++) {
            const az = 48 + (312 - 48) * (i / 25), inner = i % 2, low = 0.78 + next() * 0.1 + (inner ? 0.08 : 0), a = az * Math.PI / 180;
            list.push(strand([on(az, inner ? 54 : 40, 1.06), on(az, 8, 1.14), [Math.sin(a) * 0.27, 0.98, Math.cos(a) * 0.25], [Math.sin(a) * 0.235, low, Math.cos(a) * 0.215]], 0.032, 0.02, 8));
        }
        for (const a of [-40, -24, -8, 8, 24, 40]) list.push(strand([on(a * 0.6, 66, 1.05), on(a * 1.1, 38, 1.13), on(a * 1.5, 20, 1.1)], 0.032, 0.018, 6));
        return union(0.006, cap(1.22, 1, 1.05), ...list);
    },
    buzz: () => shaved(),
    // Moicano: lados raspados e uma crista de pontas da testa até a nuca.
    mohawk: () => union(0.024,
        ...[[0, 40, 1.56, -2], [0, 54, 1.72, 2], [0, 68, 1.84, 6], [0, 83, 1.88, 9], [180, 82, 1.84, 10], [180, 66, 1.74, 12], [180, 49, 1.62, 12], [180, 31, 1.5, 12], [180, 12, 1.38, 10], [180, -8, 1.24, 8]]
            .map(([az, el, k, lean]) => strand([on(az, el, 0.98), on(az, az ? el - lean * 0.4 : el + lean * 0.4, 1 + (k - 1) * 0.6), on(az, az ? el - lean : el + lean, k)], 0.056, 0.01, 6, taper))),
    // Espetado para todo lado.
    spiky: () => union(0.01, cap(1.215, 1.04, 1.06), ...shortSides(),
        ...[[0, 84, 1.62], [-32, 60, 1.58], [32, 60, 1.58], [-95, 60, 1.56], [95, 60, 1.56], [150, 62, 1.54], [-150, 62, 1.54], [-60, 36, 1.46], [60, 36, 1.46], [-115, 30, 1.46], [115, 30, 1.46], [165, 30, 1.44], [-165, 30, 1.44], [-140, 2, 1.36], [140, 2, 1.36]]
            .map(([az, el, k]) => strand([on(az, el, 0.98), on(az, el + 4, 1.2), on(az, el + 10, k)], 0.078, 0.005, 6, t => t)),
        ...[[-10, 60, -22, 40, -30, 24], [4, 60, 2, 40, -2, 24], [14, 60, 24, 40, 30, 22]].map(v => lock(v, 0.055, 0.006, [1.06, 1.16, 1.2]))),
    // Topete alto para trás, lados baixos.
    quiff: () => union(0.03, cap(1.232, 1.04, 1.045), ...sides(s => lock([s * 66, 34, s * 78, 8, s * 78, -18], 0.036, 0.008, [1.03, 1.07, 1.07])),
        ...[-0.19, -0.13, -0.065, 0, 0.065, 0.13, 0.19].map((x, i) => { const low = x * x * 1.7; return strand([[x * 0.85, 1.335 - low, 0.185 - low], [x, 1.43 - low * 1.2, 0.215 - low * 1.6], [x * 1.04, 1.475 - low * 1.5, 0.07], [x, 1.42 - low, -0.1], [x * 0.85, 1.33 - low, -0.2]], 0.05 + (i % 2) * 0.008, 0.016, 10, taper); })),
    // Franja comprida penteada para o lado.
    side: () => union(0.012, cap(1.22, 1.04), ...shortSides(),
        ...[[-36, 62, 0, 44, 34, 8], [-36, 66, 16, 50, 52, 2], [-38, 58, -10, 40, 14, 13], [-40, 56, -24, 38, -6, 19], [-42, 60, -56, 36, -58, 4], [-30, 74, 44, 60, 72, 6]].map(v => lock(v, 0.064, 0.008, [1.06, 1.17, 1.1]))),
    // Comprido e ondulado.
    wavy: () => union(0.014, cap(1.22, 0.92, 1.085),
        ...[[-5, 64, -24, 38, -44, 8], [-3, 64, -12, 40, -26, 18], [4, 64, 14, 40, 24, 18], [6, 64, 30, 38, 46, 8]].map(v => lock(v, 0.06, 0.012)),
        ...Array.from({ length: 12 }, (_, i) => {
            const az = 54 + i * (252 / 11), turn = i % 2 ? 9 : -9, at = (deg, r, y) => { const a = deg * Math.PI / 180; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
            const low = 0.6 + Math.abs(az - 180) / 126 * 0.1;
            return strand([on(az, 42, 1.07), on(az + turn * 0.6, 6, 1.17), at(az - turn, 0.272, 0.98), at(az + turn, 0.232, 0.86), at(az - turn, 0.262, 0.74), at(az + turn * 0.4, 0.212, low)], 0.076, 0.03, 13, t => t * t * 0.95);
        })),
    // Rabo de cavalo alto.
    ponytail: () => union(0.014, cap(1.215, 1, 1.06), ...tiedFront(),
        strand([[0, 1.36, -0.2], [0, 1.42, -0.31], [0, 1.27, -0.385], [0, 1.06, -0.37], [0.02, 0.86, -0.33]], 0.05, 0.012, 11, t => (t < 0.3 ? -t * 1.1 : -0.33 + ((t - 0.3) / 0.7) ** 1.6 * 1.33)),
        ...sides(s => strand([[s * 0.02, 1.37, -0.22], [s * 0.05, 1.38, -0.32], [s * 0.07, 1.2, -0.36], [s * 0.05, 1.0, -0.34]], 0.044, 0.01, 9, taper))),
    // Maria-chiquinha.
    pigtails: () => union(0.014, cap(1.215, 1, 1.06), ...tiedFront(),
        ...sides(s => [
            strand([[s * 0.25, 1.28, -0.04], [s * 0.34, 1.3, -0.05], [s * 0.385, 1.14, -0.045], [s * 0.365, 0.98, -0.02], [s * 0.33, 0.84, 0.01]], 0.044, 0.01, 11, t => (t < 0.35 ? -t * 1.1 : -0.385 + ((t - 0.35) / 0.65) ** 1.6 * 1.385)),
            strand([[s * 0.25, 1.28, -0.07], [s * 0.33, 1.25, -0.1], [s * 0.36, 1.08, -0.09], [s * 0.34, 0.94, -0.06]], 0.04, 0.01, 8, taper)
        ])),
    // Duas tranças para a frente dos ombros.
    braids: () => union(0.012, cap(1.215, 0.99, 1.06), ...tiedFront(),
        ...sides(s => [
            strand([on(s * 84, 20, 1.04), [s * 0.268, 1.05, 0.03], [s * 0.248, 0.97, 0.07]], 0.05, 0.034, 6),
            ...Array.from({ length: 6 }, (_, i) => { const t = i / 5, r = 0.046 - t * 0.012, x = s * (0.246 - t * 0.05 + (i % 2 ? 0.007 : -0.007)); return ellipsoid([x, 0.965 - t * 0.235, 0.078 + Math.sin(t * 2.2) * 0.052], [r, r * 0.86, r]); }),
            strand([[s * 0.195, 0.7, 0.122], [s * 0.19, 0.66, 0.122], [s * 0.186, 0.625, 0.114]], 0.024, 0.006, 4)
        ]))
};
// Corta o cabelo na altura da aba ou da barra do gorro.
export const under = (hair, y0, tilt = 0) => (x, y, z) => smax(hair(x, y, z), y + z * tilt - y0, 0.02);

export const bow = (c, color = '#ff6f95', knot = '#ffd3de') => [
    ...[-1, 1].map(k => { const p = [c[0] + k * 0.045, c[1] - k * 0.018 + 0.012, c[2] - k * 0.012]; return { shape: ellipsoid(p, [0.046, 0.034, 0.024]), ...near(p, 0.07), color, cell: 0.009 }; }),
    { shape: ellipsoid([c[0], c[1] + 0.01, c[2] + 0.014], [0.018, 0.02, 0.02]), ...near([c[0], c[1] + 0.01, c[2] + 0.014], 0.04), color: knot, cell: 0.007 }
];
export const hairPiece = (shape, extra = {}) => ({ shape, ...FULL, color: 'hair', cell: 0.0125, error: 0.004, ...extra });

// Cabelos do avatar. Alguns têm versão de homem e de mulher (ELO_HEADS_BY_BODY, src/recanto/elo-catalog.js).
export const HEADS = {
    short: () => [hairPiece(HAIR.short())],
    bob: () => [hairPiece(HAIR.bob())],
    curly: () => [hairPiece(HAIR.curly())],
    afro: () => [hairPiece(HAIR.afro())],
    dreads: () => [hairPiece(HAIR.dreads(), { cell: 0.012, error: 0.0055 })],
    bald: () => [],
    buzz: () => [hairPiece(HAIR.buzz(), { cell: 0.0115, error: 0.002, color: ['stubble', 0, 0.78] })],
    mohawk: () => [hairPiece(HAIR.mohawk(), { cell: 0.0115, error: 0.003, max: [0.46, 1.72, 0.44] }), hairPiece(shaved(0.006), { cell: 0.0115, error: 0.002, color: ['stubble', 0, 0.45] })],
    spiky: () => [hairPiece(HAIR.spiky())],
    quiff: () => [hairPiece(HAIR.quiff())],
    side: () => [hairPiece(HAIR.side())],
    wavy: () => [hairPiece(HAIR.wavy())],
    ponytail: () => [hairPiece(HAIR.ponytail()), { shape: union(0, strand([[0, 1.35, -0.21], [0, 1.385, -0.24]], 0.066, 0.066, 2)), min: [-0.09, 1.26, -0.32], max: [0.09, 1.47, -0.12], color: ['top', 0.04], cell: 0.01 }],
    pigtails: () => [hairPiece(HAIR.pigtails()), ...sides(s => [{ shape: strand([[s * 0.28, 1.28, -0.055], [s * 0.302, 1.29, -0.06]], 0.064, 0.064, 2), ...near([s * 0.286, 1.29, -0.046], 0.085), color: ['top', 0.04], cell: 0.0095 }])],
    braids: () => [hairPiece(HAIR.braids(), { cell: 0.0115 }), ...sides(s => [{ shape: ellipsoid([s * 0.195, 0.706, 0.122], [0.031, 0.018, 0.031]), ...near([s * 0.195, 0.706, 0.122], 0.05), color: ['top', 0.04], cell: 0.008 }])],
    // O laço é uma parte separada: some quando uma skin põe outra coisa na cabeça.
    long: body => [hairPiece(HAIR.long()), ...(body === 'f' ? bow(on(34, 50, 1.2)).map(p => ({ ...p, part: 'bow' })) : [])],
    bun: body => [hairPiece(HAIR.bun()), { shape: ringY([0, 1.362, -0.085], 0.072, 0.017), min: [-0.12, 1.32, -0.2], max: [0.12, 1.4, 0.03], color: body === 'f' ? '#e0567a' : '#3a3440', cell: 0.01 }],
    // Chapéu de palha, com a aba mole e a fita.
    hat: body => {
        const tilt = shape => (x, y, z) => shape(x, y + z * 0.12, z);
        const crown = ellipsoid([0, 1.33, -0.01], [0.272, 0.19, 0.268]), ribbon = ellipsoid([0, 1.33, -0.01], [0.28, 0.2, 0.276]);
        const straw = tilt((x, y, z) => {
            const r = Math.hypot(x, z + 0.01), brim = 1.272 + smoothstep(0.26, 0.43, r) * 0.035 * Math.cos(Math.atan2(x, z) * 2 + Math.PI);
            return smin(smax(Math.abs(y - brim) - 0.0115, r - 0.42, 0.014), smax(crown(x, y, z), 1.27 - y, 0.02), 0.03);
        });
        return [
            hairPiece(under(body === 'f' ? HAIR.bob() : HAIR.short(), 1.268, 0.12)),
            { shape: straw, min: [-0.48, 1.16, -0.48], max: [0.48, 1.6, 0.46], color: '#ecc873', cell: 0.0125, error: 0.0018 },
            { shape: tilt((x, y, z) => smax(ribbon(x, y, z), Math.abs(y - 1.318) - 0.021, 0.008)), min: [-0.33, 1.22, -0.33], max: [0.33, 1.42, 0.33], color: body === 'f' ? '#e86a92' : '#d1495b', cell: 0.012 }
        ];
    },
    // Gorro de lã da cor da roupa, com pompom.
    beanie: body => {
        const dome = ellipsoid([0, 1.2, -0.015], [0.292, 0.262, 0.28]), fold = ellipsoid([0, 1.2, -0.015], [0.306, 0.275, 0.294]);
        const slope = (y, z) => y + z * 0.3; // a barra fica mais alta na testa
        const rib = (x, z) => Math.abs(Math.sin(Math.atan2(x, z) * 16)) * 0.007;
        return [
            hairPiece(under(body === 'f' ? HAIR.bob() : HAIR.short(), 1.27, -0.3)),
            { shape: (x, y, z) => smax(dome(x, y, z) + rib(x, z), 1.24 - slope(y, -z), 0.02), min: [-0.34, 1.08, -0.34], max: [0.34, 1.52, 0.32], color: ['top', -0.04], cell: 0.012 },
            { shape: (x, y, z) => smax(fold(x, y, z) + rib(x, z), Math.abs(slope(y, -z) - 1.25) - 0.036, 0.018), min: [-0.34, 1.08, -0.34], max: [0.34, 1.42, 0.32], color: ['top', 0.06], cell: 0.011 },
            { shape: ellipsoid([0, 1.492, -0.02], [0.062, 0.058, 0.062]), ...near([0, 1.492, -0.02], 0.08), color: '#fff3e2', cell: 0.011 }
        ];
    },
    // Véu: cobre cabelo, pescoço e ombros, com uma dobra embaixo do queixo.
    hijab: () => {
        const outer = ellipsoid([0, 1.135, -0.02], [0.288, 0.285, 0.275]), drape = ellipsoid([0, 0.87, 0.0], [0.2, 0.13, 0.175]);
        const opening = ellipsoid([0, 1.075, 0.25], [0.2, 0.178, 0.23]);
        const folds = union(0.012, strand([on(-70, -20, 1.14), [-0.09, 0.9, 0.2], [0.1, 0.83, 0.17], [0.19, 0.84, 0.02]], 0.03, 0.02, 10), strand([on(70, -25, 1.14), [0.1, 0.9, 0.2], [-0.06, 0.84, 0.18], [-0.18, 0.84, 0.04]], 0.026, 0.018, 10));
        return [{ shape: (x, y, z) => smin(smax(smin(outer(x, y, z), drape(x, y, z), 0.07), -opening(x, y, z), 0.022), folds(x, y, z), 0.02), ...FULL, color: ['top', 0.07], cell: 0.0125, error: 0.004, weight: 'veil' }];
    },
    // Turbante: voltas de tecido que se cruzam na testa.
    turban: () => {
        const base = ellipsoid([0, 1.29, -0.02], [0.285, 0.18, 0.275]);
        const wraps = [0, 1, 2, 3].flatMap(i => [-1, 1].map(s => strand([on(s * 150, 10 + i * 13, 1.14), on(s * 80, 22 + i * 12, 1.17), on(s * 24, 36 + i * 11, 1.18), on(-s * 14, 50 + i * 9, 1.14)], 0.05, 0.034, 9)));
        return [
            hairPiece(under(HAIR.short(), 1.2, -0.35)),
            { shape: union(0.012, (x, y, z) => smax(base(x, y, z), 1.21 - y - z * 0.2, 0.03), ...wraps), min: [-0.38, 1.06, -0.38], max: [0.38, 1.6, 0.36], color: ['top', 0.06], cell: 0.0125, error: 0.004 },
            { shape: ellipsoid([0, 1.318, 0.268], [0.022, 0.026, 0.016]), ...near([0, 1.318, 0.268], 0.045), color: '#f2c14e', cell: 0.008 }
        ];
    }
};

// ---------- Barba e bigode ----------
const beard = (k, low, high, chin) => {
    const shell = ellipsoid(C, R.map(r => r * k)), jaw = ellipsoid([0, 1.075, 0.02], [0.222 * k, 0.185 * k, 0.212 * k]), cheek = mirror(ellipsoid([0.135, 1.045, 0.085], [0.1 * k, 0.085 * k, 0.11 * k]));
    const solid = union(0.06, shell, jaw, cheek);
    return (x, y, z) => {
        const a = Math.abs(x), top = mix(low, high, smoothstep(0.06, 0.25, a)) + Math.sin(a * 60) * 0.004;
        const d = smax(smax(solid(x, y, z), y - top, 0.018), 0.0 - z, 0.03);
        return chin ? smin(d, chin(x, y, z), 0.03) : d;
    };
};
const moustache = () => { const z = frontAt(0, 1.032); return mirror(strand([[0.003, 1.033, z + 0.01], [0.034, 1.036, frontAt(0.034, 1.034) + 0.01], [0.07, 1.018, frontAt(0.07, 1.018) + 0.006]], 0.0125, 0.004, 6)); };
const BEARD_BOX = { min: [-0.31, 0.78, -0.06], max: [0.31, 1.16, 0.32], cell: 0.0105, color: 'beard', error: 0.003 };
export const BEARDS = {
    beard: () => {
        const tips = union(0.012, ...[-0.1, -0.05, 0, 0.05, 0.1].map(x => strand([[x, 0.95, 0.17], [x * 0.95, 0.89, 0.18], [x * 0.7, 0.845 + Math.abs(x) * 0.35, 0.165]], 0.05, 0.008, 6, taper)));
        return [{ shape: union(0.01, beard(1.05, 0.982, 1.12, tips), moustache()), ...BEARD_BOX }];
    },
    beardLight: () => [{ shape: union(0.006, beard(1.034, 0.98, 1.1), moustache()), ...BEARD_BOX }],
    moustache: () => [{ shape: moustache(), ...BEARD_BOX, cell: 0.006 }],
    // Cavanhaque: só o queixo, com o bigode fino.
    goatee: () => {
        const chin = beard(1.05, 0.988, 0.988, union(0.012, ...[-0.03, 0, 0.03].map(x => strand([[x, 0.95, 0.185], [x * 0.9, 0.905, 0.195], [x * 0.5, 0.868, 0.185]], 0.036, 0.008, 5, taper))));
        return [{ shape: union(0.006, (x, y, z) => smax(chin(x, y, z), Math.abs(x) - 0.066 - (y - 0.94) * 0.12, 0.02), moustache()), ...BEARD_BOX, cell: 0.009 }];
    },
    // Bigode de pontas viradas.
    handlebar: () => { const at = (x, y, d = 0.01) => [x, y, frontAt(x, y) + d]; return [{ shape: mirror(strand([[0.004, 1.036, frontAt(0, 1.034) + 0.012], at(0.034, 1.034, 0.014), at(0.07, 1.016, 0.014), at(0.104, 1.022, 0.014), at(0.112, 1.05, 0.014)], 0.0165, 0.0045, 10)), ...BEARD_BOX, cell: 0.006 }]; },
    // Barba comprida.
    beardLong: () => {
        const tips = union(0.014, ...[-0.12, -0.075, -0.025, 0.025, 0.075, 0.12].map((x, i) => strand([[x, 0.96, 0.16], [x * 0.95, 0.86, 0.195], [x * 0.62, 0.725 + Math.abs(x) * 0.6 + (i % 2) * 0.012, 0.185]], 0.056, 0.01, 7, taper)));
        return [{ shape: union(0.01, beard(1.06, 0.982, 1.13, tips), moustache()), ...BEARD_BOX, min: [-0.31, 0.64, -0.06], cell: 0.0115 }];
    }
};

// ---------- Óculos ----------
const EYE = [0.108, 1.105];
const turned = (shape, c, angle) => { const s = Math.sin(angle), k = Math.cos(angle); return (x, y, z) => { const px = x - c[0], pz = z - c[2]; return shape(c[0] + px * k - pz * s, y, c[2] + px * s + pz * k); }; };
const lensAt = () => [EYE[0], EYE[1] - 0.004, frontAt(...EYE) + 0.026];
// Aro de qualquer desenho: `flat(x, y)` é a distância até o contorno da lente, no plano dela.
const rimOf = (flat, r = 0.0075) => c => (x, y, z) => Math.hypot(flat(x - c[0], y - c[1]), z - c[2]) - r;
const lensOf = (flat, half = 0.0045) => c => (x, y, z) => smax(flat(x - c[0], y - c[1]), Math.abs(z - c[2]) - half, 0.004);
const squareLens = (x, y) => { const px = Math.abs(x) - 0.046, py = Math.abs(y) - 0.034; return Math.hypot(Math.max(px, 0), Math.max(py, 0)) + Math.min(Math.max(px, py), 0) - 0.02; };
const heartLens = (x, y) => { // coração de pé, com 0,15 m de largura
    const k = 0.128, px = Math.abs(x) / k, py = (y + 0.073) / k;
    return k * (px + py > 1 ? Math.hypot(px - 0.25, py - 0.75) - Math.SQRT2 / 4 : Math.sqrt(Math.min(px * px + (py - 1) ** 2, (px - 0.5 * Math.max(px + py, 0)) ** 2 + (py - 0.5 * Math.max(px + py, 0)) ** 2)) * Math.sign(px - py));
};
const frame = (rimAt = c => ringZ(c, 0.07, 0.0075)) => {
    const c = lensAt(), rim = turned(rimAt(c), c, 0.36);
    const temple = strand([[c[0] + 0.066, c[1] + 0.008, c[2] - 0.026], [0.262, 1.118, 0.08], [0.288, 1.118, -0.02]], 0.0075, 0.0065, 6);
    const bridge = strand([[0.044, c[1] + 0.012, c[2] + 0.02], [0, c[1] + 0.026, c[2] + 0.028], [-0.044, c[1] + 0.012, c[2] + 0.02]], 0.007, 0.007, 6);
    return union(0.004, mirror(rim), mirror(temple), bridge);
};
const GLASSES_BOX = { min: [-0.32, 1.0, -0.05], max: [0.32, 1.21, 0.34], cell: 0.007, color: 'glasses', error: 0.0018 };
export const GLASSES = {
    glasses: () => [{ shape: frame(), ...GLASSES_BOX }],
    sunglasses: () => {
        const c = lensAt();
        return [{ shape: frame(), ...GLASSES_BOX }, { shape: mirror(turned(ellipsoid(c, [0.067, 0.067, 0.009]), c, 0.36)), ...GLASSES_BOX, color: '#1b2230' }];
    },
    square: () => [{ shape: frame(rimOf(squareLens, 0.0085)), ...GLASSES_BOX }],
    heart: () => {
        const c = lensAt();
        return [{ shape: frame(rimOf(heartLens, 0.008)), ...GLASSES_BOX }, { shape: mirror(turned(lensOf(heartLens)(c), c, 0.36)), ...GLASSES_BOX, color: '#ff5f95' }];
    },
    eyepatch: () => {
        const p = [EYE[0], EYE[1], frontAt(...EYE) + 0.002], band = ellipsoid(C, R.map(r => r * 1.018));
        const strap = (x, y, z) => smax(band(x, y, z), Math.abs(y - 1.112 - (x - EYE[0]) * -0.45) - 0.011, 0.005);
        return [{ shape: union(0.004, turned(ellipsoid(p, [0.066, 0.062, 0.02]), p, 0.36), strap), min: [-0.31, 0.95, -0.28], max: [0.31, 1.33, 0.32], cell: 0.0095, color: '#20242f', error: 0.003 }];
    }
};
