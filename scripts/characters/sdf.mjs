// Formas macias por campo de distância (SDF) e a malha tirada delas ("surface nets").
// Cada forma é uma função (x, y, z) → distância até a superfície (negativa por dentro), em metros.

import { CatmullRomCurve3, Vector3 } from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// União e corte com a emenda arredondada (k = raio da emenda).
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const union = (k, ...shapes) => (x, y, z) => {
    let d = shapes[0](x, y, z);
    for (let i = 1; i < shapes.length; i++) d = k ? smin(d, shapes[i](x, y, z), k) : Math.min(d, shapes[i](x, y, z));
    return d;
};
export const mirror = shape => (x, y, z) => shape(Math.abs(x), y, z);
export const flatten = (shape, k) => (x, y, z) => shape(x, y, z / k) * Math.min(1, k);

export const ellipsoid = (c, r) => (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
    const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
    return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
};
export const box = (c, half, r) => (x, y, z) => {
    const qx = Math.abs(x - c[0]) - half[0] + r, qy = Math.abs(y - c[1]) - half[1] + r, qz = Math.abs(z - c[2]) - half[2] + r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
// Anel deitado (eixo Y) ou em pé, de frente (eixo Z).
export const ringY = (c, R, r, kz = 1) => (x, y, z) => Math.hypot(Math.hypot(x - c[0], (z - c[2]) / kz) - R, y - c[1]) - r;
export const ringZ = (c, R, r) => (x, y, z) => Math.hypot(Math.hypot(x - c[0], y - c[1]) - R, z - c[2]) - r;
// Cone arredondado entre a (raio ra) e b (raio rb).
export const cone = (a, b, ra, rb) => {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
    return (x, y, z) => {
        const p0 = x - a[0], p1 = y - a[1], p2 = z - a[2];
        const t = p0 * bx + p1 * by + p2 * bz, u = t - l2;
        const q0 = p0 * l2 - bx * t, q1 = p1 * l2 - by * t, q2 = p2 * l2 - bz * t;
        const x2 = q0 * q0 + q1 * q1 + q2 * q2, y2 = t * t * l2, z2 = u * u * l2, k = Math.sign(rr) * rr * rr * x2;
        if (Math.sign(u) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
        if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
        return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - ra;
    };
};
// Mecha: tubo que segue uma curva e vai afinando de r0 a r1.
export const strand = (points, r0, r1, steps = 7, profile = t => t) => {
    const line = new CatmullRomCurve3(points.map(p => new Vector3(...p))).getPoints(steps);
    const radius = line.map((_, i) => mix(r0, r1, profile(i / steps)));
    const parts = line.slice(1).map((p, i) => cone(line[i].toArray(), p.toArray(), radius[i], radius[i + 1]));
    const c = line.reduce((s, p) => s.add(p), new Vector3()).multiplyScalar(1 / line.length);
    const reach = Math.max(...line.map(p => p.distanceTo(c))) + Math.max(r0, r1);
    return (x, y, z) => {
        const far = Math.hypot(x - c.x, y - c.y, z - c.z) - reach;
        if (far > 0.06) return far; // longe da mecha: a distância até a esfera que a envolve basta
        let d = parts[0](x, y, z);
        for (let i = 1; i < parts.length; i++) d = smin(d, parts[i](x, y, z), 0.008);
        return d;
    };
};

// Malha da superfície dentro da caixa min–max, com células de lado h. As normais saem da própria forma,
// por isso a sombra continua lisa mesmo depois de reduzir os triângulos.
const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
export const polygonize = (shape, min, max, h) => {
    const [nx, ny, nz] = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / h) + 2);
    const at = (i, j, k) => i + nx * (j + ny * k);
    const field = new Float32Array(nx * ny * nz);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[at(i, j, k)] = shape(min[0] + i * h, min[1] + j * h, min[2] + k * h);

    const gradient = (x, y, z, e) => {
        const gx = shape(x + e, y, z) - shape(x - e, y, z), gy = shape(x, y + e, z) - shape(x, y - e, z), gz = shape(x, y, z + e) - shape(x, y, z - e);
        const l = Math.hypot(gx, gy, gz) || 1;
        return [gx / l, gy / l, gz / l, l / (2 * e)];
    };
    const vertexOf = new Int32Array(nx * ny * nz).fill(-1), position = [], index = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const d = CORNERS.map(c => field[at(i + c[0], j + c[1], k + c[2])]);
        const inside = d.filter(v => v < 0).length;
        if (!inside || inside === 8) continue;
        const sum = [0, 0, 0]; let crossings = 0;
        for (const [a, b] of EDGES) {
            if ((d[a] < 0) === (d[b] < 0)) continue;
            const t = d[a] / (d[a] - d[b]);
            for (let q = 0; q < 3; q++) sum[q] += mix(CORNERS[a][q], CORNERS[b][q], t);
            crossings++;
        }
        const p = [i, j, k].map((v, q) => min[q] + (v + sum[q] / crossings) * h);
        for (let step = 0; step < 2; step++) { // puxa o vértice para cima da superfície
            const g = gradient(...p, 0.0025), move = clamp(shape(...p) / Math.max(0.5, g[3]), -h / 2, h / 2);
            for (let q = 0; q < 3; q++) p[q] -= g[q] * move;
        }
        vertexOf[at(i, j, k)] = position.length / 3;
        position.push(...p);
    }
    const quad = (a, b, c, d, flip) => {
        if (a < 0 || b < 0 || c < 0 || d < 0) return;
        if (flip) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const a = field[at(i, j, k)] < 0, v = (x, y, z) => vertexOf[at(x, y, z)];
        if (a !== field[at(i + 1, j, k)] < 0) quad(v(i, j - 1, k - 1), v(i, j, k - 1), v(i, j - 1, k), v(i, j, k), !a);
        if (a !== field[at(i, j + 1, k)] < 0) quad(v(i - 1, j, k - 1), v(i, j, k - 1), v(i - 1, j, k), v(i, j, k), a);
        if (a !== field[at(i, j, k + 1)] < 0) quad(v(i - 1, j - 1, k), v(i, j - 1, k), v(i - 1, j, k), v(i, j, k), !a);
    }
    const normal = new Float32Array(position.length);
    for (let i = 0; i < position.length; i += 3) normal.set(gradient(position[i], position[i + 1], position[i + 2], 0.004).slice(0, 3), i);
    return { position: new Float32Array(position), normal, index: new Uint32Array(index) };
};
