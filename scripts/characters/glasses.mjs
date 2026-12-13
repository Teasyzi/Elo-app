// Óculos do boneco do Elo (espaço de desenho de rig.mjs). Aro, ponte e hastes são curvas varridas por um perfil
// arredondado, e a lente é uma calota fina: malha limpa, sem passar pelo gerador de volumes (sdf.mjs).
// Cada peça traz { mesh(), part: 'frame' | 'lens' }: o jogo desenha as duas partes com materiais próprios
// (character-elo.js), sem o contorno de desenho, que deixava a armação com cara de rabisco.

import { ellipsoid, smax } from './sdf.mjs';
import { C, R, frontAt } from './head.mjs';

const EYE = [0.108, 1.1], WRAP = 0.36; // centro da lente e quanto ela acompanha a curva do rosto (rad)
const { sin, cos, abs, max, min, PI, hypot, sign } = Math;
const pow = (v, e) => sign(v) * abs(v) ** e;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = v => { const l = hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------- Malhas ----------
const finish = (points, index, uv) => {
    // De fora para fora: se o volume sair negativo, inverte os triângulos.
    let volume = 0;
    for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => points[index[i + k]]); const n = cross(b, c); volume += a[0] * n[0] + a[1] * n[1] + a[2] * n[2]; }
    if (!uv && volume < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    const normal = points.map(() => [0, 0, 0]);
    for (let i = 0; i < index.length; i += 3) {
        const t = [index[i], index[i + 1], index[i + 2]], n = cross(sub(points[t[1]], points[t[0]]), sub(points[t[2]], points[t[0]]));
        t.forEach(v => n.forEach((x, k) => { normal[v][k] += x; }));
    }
    return { position: Float32Array.from(points.flat()), normal: Float32Array.from(normal.flatMap(unit)), index: Uint32Array.from(index), ...(uv ? { uv: Float32Array.from(uv.flat()) } : {}) };
};
const join = list => {
    const out = { position: [], normal: [], index: [], uv: [] };
    list.forEach(m => { const at = out.position.length / 3; for (const v of m.position) out.position.push(v); for (const v of m.normal) out.normal.push(v); for (const v of m.index) out.index.push(v + at); for (const v of m.uv || []) out.uv.push(v); });
    return { position: Float32Array.from(out.position), normal: Float32Array.from(out.normal), index: Uint32Array.from(out.index), uv: out.uv.length ? Float32Array.from(out.uv) : null };
};
// O outro olho: mesmo desenho, espelhado.
const both = m => {
    const flip = a => a.map((v, i) => (i % 3 ? v : -v)), index = m.index.slice();
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    return join([m, { ...m, position: flip(m.position), normal: flip(m.normal), index }]);
};
// Perfil arredondado (a × b) levado por uma linha. Cada ponto da linha: { p, a (direção da largura), b (da espessura), w, d }.
const SECTION = Array.from({ length: 10 }, (_, i) => { const t = (i + 0.5) / 10 * 2 * PI; return [pow(cos(t), 0.72), pow(sin(t), 0.72)]; });
const sweep = (line, closed) => {
    const n = SECTION.length, points = line.flatMap(({ p, a, b, w, d }) => SECTION.map(([x, y]) => add(add(p, a, x * w), b, y * d))), index = [];
    const rows = closed ? line.length : line.length - 1;
    for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) {
        const a = i * n + k, b = i * n + (k + 1) % n, c = ((i + 1) % line.length) * n + k, d = ((i + 1) % line.length) * n + (k + 1) % n;
        index.push(a, c, b, b, c, d);
    }
    if (!closed) [[0, 1], [line.length - 1, -1]].forEach(([row, way]) => {
        const at = points.push(line[row].p) - 1;
        for (let k = 0; k < n; k++) index.push(...(way > 0 ? [at, row * n + k, row * n + (k + 1) % n] : [at, row * n + (k + 1) % n, row * n + k]));
    });
    return finish(points, index);
};
// Curva suave pelos pontos dados (Catmull-Rom).
const curve = (pts, steps) => Array.from({ length: steps + 1 }, (_, s) => {
    const t = s / steps * (pts.length - 1), i = min(pts.length - 2, Math.floor(t)), k = t - i, at = j => pts[max(0, min(pts.length - 1, j))];
    return [0, 1, 2].map(c => { const [p0, p1, p2, p3] = [at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c]]; return 0.5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k ** 3); });
});

// ---------- Desenho das lentes: contorno (u para fora do rosto, v para cima), t de 0 a 2π ----------
const SHAPES = {
    round: t => [0.077 * cos(t), 0.077 * sin(t)],
    // Quadrado clássico: mais largo em cima, cantos macios.
    square: t => { const v = 0.064 * pow(sin(t), 0.66), u = 0.08 * pow(cos(t), 0.6); return [u * (1 + v * 1.5), v + 0.07 * max(0, u) * max(0, v) / 0.064]; },
    cat: t => { const v = 0.06 * pow(sin(t), 0.8), u = 0.08 * pow(cos(t), 0.78), up = max(0, v / 0.06), out = max(0, u / 0.08); return [u + 0.014 * up * out ** 2, v + 0.04 * up * out ** 2 - 0.004 * up]; },
    // Gota: reta em cima, desce e afina para o lado de fora.
    aviator: t => { const s = sin(t), v = s > 0 ? 0.052 * pow(s, 0.7) : 0.086 * pow(s, 0.95), down = max(0, -s); return [0.083 * pow(cos(t), 0.82) * (1 - 0.2 * down ** 2) + 0.01 * down ** 2, v + 0.006]; },
    heart: t => { const a = PI / 2 - t; return [0.0054 * 16 * (0.78 * sin(a) ** 3 + 0.22 * sin(a)), 0.0053 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) + 0.012]; },
    patch: t => [0.074 * pow(cos(t), 0.92), (sin(t) > 0 ? 0.056 * pow(sin(t), 0.6) : 0.08 * sin(t)) + 0.006], // reto em cima, redondo embaixo
    star: t => { const r = 0.056 + 0.044 * ((1 + cos(5 * (t - PI / 2))) / 2) ** 1.5; return [r * cos(t), r * sin(t)]; }
};
const centre = [EYE[0], EYE[1], frontAt(...EYE) + 0.03];
const U = [cos(WRAP), 0, -sin(WRAP)], OUT = [sin(WRAP), 0, cos(WRAP)]; // eixos do plano da lente
const place = (u, v, lift = 0) => add(add(add(centre, U, u), [0, 1, 0], v), OUT, lift - u * u * 0.9);

// style: largura e espessura do aro; `brow` engrossa a parte de cima.
const makeRim = (shape, { w, d, brow = 0 }, n = 72) => {
    const line = Array.from({ length: n }, (_, i) => {
        const t = i / n * 2 * PI, [u, v] = shape(t), [u1, v1] = shape(t - 0.02), [u2, v2] = shape(t + 0.02);
        const side = unit([v2 - v1, u1 - u2, 0]), width = w * (1 + brow * max(0, side[1]) ** 2); // para fora do contorno
        return { p: add(place(u + side[0] * width * 0.85, v + side[1] * width * 0.85), OUT, 0), a: unit(add(U.map(x => x * side[0]), [0, side[1], 0])), b: OUT, w: width, d };
    });
    return sweep(line, true);
};
const makeLens = shape => {
    const rings = 5, n = 48, points = [place(0, 0, 0.007)], uv = [[0.5, 0.5]], index = [];
    for (let r = 1; r <= rings; r++) for (let i = 0; i < n; i++) {
        const [u, v] = shape(i / n * 2 * PI), k = r / rings;
        points.push(place(u * k, v * k, 0.007 * (1 - k * k))); uv.push([0.5 + u * k / 0.2, 0.5 + v * k / 0.2]);
        const a = 1 + (r - 1) * n + i, b = 1 + (r - 1) * n + (i + 1) % n;
        if (r === 1) index.push(0, a, b);
        else index.push(a - n, a, b - n, b - n, a, b);
    }
    return finish(points, index, uv);
};
// Haste: sai do canto de fora do aro, passa por cima da orelha e desce atrás dela.
const makeTemple = (shape, { h, t: thick, y = 0.03 }) => {
    const n = 64, edge = Array.from({ length: n }, (_, i) => shape(i / n * 2 * PI)).filter(p => p[0] > 0).sort((a, b) => abs(a[1] - y) - abs(b[1] - y))[0];
    const start = place(edge[0] + 0.006, edge[1]), line = curve([start, add(start, [0.018, 0.002, -0.022]), [0.25, 1.134, 0.1], [0.279, 1.142, 0.0], [0.277, 1.118, -0.06], [0.262, 1.07, -0.088]], 26);
    return sweep(line.map((p, i) => {
        const along = unit(sub(line[min(line.length - 1, i + 1)], line[max(0, i - 1)])), side = unit(cross([0, 1, 0], along)), k = i / (line.length - 1);
        return { p, a: unit(cross(along, side)), b: side, w: h * (1 - 0.35 * Math.sin(min(1, k * 1.6) * PI / 2)), d: thick };
    }), false);
};
const makeBridge = (shape, { h, t: thick, y = 0.012, arch = 0.012 }) => {
    const n = 64, edge = Array.from({ length: n }, (_, i) => shape(i / n * 2 * PI)).filter(p => p[0] < 0).sort((a, b) => abs(a[1] - y) - abs(b[1] - y))[0];
    const p = place(edge[0] - 0.002, edge[1]), mid = [0, p[1] + arch, p[2] + 0.006], line = curve([p, [p[0] * 0.5, p[1] + arch * 0.8, (p[2] + mid[2]) / 2 + 0.002], mid, [-p[0] * 0.5, p[1] + arch * 0.8, (p[2] + mid[2]) / 2 + 0.002], [-p[0], p[1], p[2]]], 12);
    return sweep(line.map((q, i) => { const along = unit(sub(line[min(12, i + 1)], line[max(0, i - 1)])); return { p: q, a: unit(cross([0, 0, 1], along)), b: [0, 0, 1], w: h, d: thick }; }), false);
};

const ACETATE = { rim: { w: 0.0085, d: 0.0085 }, temple: { h: 0.0105, t: 0.005 }, bridge: { h: 0.0085, t: 0.0075 } };
const METAL = { rim: { w: 0.0042, d: 0.0048 }, temple: { h: 0.0052, t: 0.0038, y: 0.02 }, bridge: { h: 0.0042, t: 0.0042, arch: 0.014 } };
// lens: [cor, quanto cobre embaixo, quanto cobre em cima].
const build = (shape, kit, { lens = ['#dff1ff', 0.02, 0.08], metal = false, extra = () => [], color = 'glasses' } = {}) => () => [
    { part: 'frame', color, ...(metal ? { fx: 'metal' } : {}), mesh: () => join([both(join([makeRim(shape, kit.rim), makeTemple(shape, kit.temple), ...extra(shape)])), makeBridge(shape, kit.bridge)]) },
    { part: 'lens', color: lens[0], lens: lens.slice(1), mesh: () => both(makeLens(shape)) }
];
const thick = (brow, more = {}) => ({ ...ACETATE, rim: { ...ACETATE.rim, brow }, ...more });

export const GLASSES = {
    glasses: build(SHAPES.round, ACETATE),
    wire: build(SHAPES.round, METAL, { metal: true }),
    square: build(SHAPES.square, thick(0.55, { temple: { h: 0.012, t: 0.0052, y: 0.045 }, bridge: { h: 0.009, t: 0.0075, y: 0.026, arch: 0.004 } })),
    cat: build(SHAPES.cat, thick(0.8, { temple: { h: 0.0105, t: 0.005, y: 0.075 }, bridge: { h: 0.0085, t: 0.0075, y: 0.018, arch: 0.006 } })),
    aviator: build(SHAPES.aviator, METAL, {
        metal: true, lens: ['#4a3420', 0.42, 0.82],
        extra: shape => [sweep(curve([place(shape(2.2)[0], shape(2.2)[1] + 0.004), [0.02, EYE[1] + 0.06, centre[2] + 0.022], [0, EYE[1] + 0.061, centre[2] + 0.024]], 8).map(p => ({ p, a: [0, 1, 0], b: [0, 0, 1], w: 0.0038, d: 0.004 })), false)]
    }),
    sunglasses: build(SHAPES.square, thick(0.6, { temple: { h: 0.0135, t: 0.0055, y: 0.045 }, bridge: { h: 0.0095, t: 0.008, y: 0.026, arch: 0.004 } }), { lens: ['#10151f', 0.8, 0.95] }),
    heart: build(SHAPES.heart, { ...ACETATE, temple: { h: 0.0105, t: 0.005, y: 0.05 }, bridge: { h: 0.0085, t: 0.0075, y: 0.03, arch: 0.004 } }, { lens: ['#ff3f7f', 0.55, 0.74] }),
    star: build(SHAPES.star, { ...ACETATE, temple: { h: 0.0105, t: 0.005, y: 0.03 }, bridge: { h: 0.0085, t: 0.0075, y: 0.032, arch: 0.002 } }, { lens: ['#ffb31f', 0.5, 0.72] }),
    // Tapa-olho de couro: calota fechada com a borda costurada e a tira dando a volta na cabeça.
    eyepatch: () => {
        const band = ellipsoid(C, R.map(r => r * 1.03)), strap = (x, y, z) => smax(band(x, y, z), abs(y - 1.135 - (x - EYE[0]) * -0.42) - 0.012, 0.006);
        return [
            { shape: strap, min: [-0.31, 0.95, -0.28], max: [0.31, 1.33, 0.34], cell: 0.0085, color: '#33241d', error: 0.002 },
            { part: 'frame', color: '#4a352b', mesh: () => makeLens(SHAPES.patch) },
            { part: 'frame', color: '#2b1e18', mesh: () => makeRim(SHAPES.patch, { w: 0.006, d: 0.011 }) }
        ];
    }
};
