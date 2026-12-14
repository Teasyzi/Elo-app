// Recanto do Elo · Akai Ville: por onde os moradores andam. A vila vira uma grade; a busca (A*) acha o caminho mais barato entre
// dois pontos, e calçada e estrada saem mais baratas que grama e que passar raspando em parede. Só contas: sem three.js.

const CELL = 0.25;
export const BODY = 0.28; // meia largura de quem anda (m)
const ROOM = 0.6;         // mais perto que isto de uma parede o passo custa mais

// Distância do ponto até a borda do obstáculo (negativa = dentro). Os mesmos formatos da colisão do jogador.
export const gapTo = (c, x, z) => {
    if (c.type === 'circle') return Math.hypot(x - c.x, z - c.z) - c.r;
    let px = x - c.x, pz = z - c.z, hx = c.hx, hz = c.hz;
    if (c.type === 'turned') { const k = Math.cos(c.rot), s = Math.sin(c.rot); [px, pz] = [px * k - pz * s, px * s + pz * k]; }
    else { px = x - (c.minX + c.maxX) / 2; pz = z - (c.minZ + c.maxZ) / 2; hx = (c.maxX - c.minX) / 2; hz = (c.maxZ - c.minZ) / 2; }
    const dx = Math.abs(px) - hx, dz = Math.abs(pz) - hz;
    return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};

// colliders: obstáculos, em coordenadas da vila · half: meia largura da área · road(x, z): está em calçada ou estrada?
export function createPaths({ colliders, half, road = () => false }) {
    const n = Math.ceil(half * 2 / CELL), cost = new Float32Array(n * n); // 0 = fechado
    const mid = i => -half + (i + 0.5) * CELL, cell = v => Math.max(0, Math.min(n - 1, Math.floor((v + half) / CELL)));
    const gap = (x, z) => colliders.reduce((least, c) => Math.min(least, gapTo(c, x, z)), 9);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) cost[j * n + i] = road(mid(i), mid(j)) ? 1 : 1.5;
    colliders.forEach(c => { // só as células em volta de cada obstáculo
        const r = ROOM + (c.type === 'circle' ? c.r : c.type === 'turned' ? Math.hypot(c.hx, c.hz) : Math.hypot(c.maxX - c.minX, c.maxZ - c.minZ) / 2), x = c.x ?? (c.minX + c.maxX) / 2, z = c.z ?? (c.minZ + c.maxZ) / 2;
        for (let j = cell(z - r); j <= cell(z + r); j++) for (let i = cell(x - r); i <= cell(x + r); i++) {
            const k = j * n + i, g = gapTo(c, mid(i), mid(j));
            if (g < BODY) cost[k] = 0; else if (g < ROOM && (cost[k] === 1 || cost[k] === 1.5)) cost[k] *= 1.6;
        }
    });
    const open = (x, z) => cost[cell(z) * n + cell(x)] > 0;
    // Dá para ir reto, sem bater e sem sair mais caro que as voltinhas da grade (trocar a estrada pela grama)?
    const straight = (a, b, most) => {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.ceil(d / 0.12);
        let sum = 0;
        for (let k = 1; k < steps; k++) { const c = cost[cell(a[1] + (b[1] - a[1]) * k / steps) * n + cell(a[0] + (b[0] - a[0]) * k / steps)]; if (!c) return false; sum += c; }
        return sum / Math.max(1, steps - 1) * d / CELL <= most * 1.02 + 0.5;
    };
    const nearest = ([x, z]) => {
        const ci = cell(x), cj = cell(z);
        for (let r = 0; r < 12; r++) {
            let best = -1, least = Infinity;
            for (let j = Math.max(0, cj - r); j <= Math.min(n - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(n - 1, ci + r); i++) {
                const d = Math.hypot(mid(i) - x, mid(j) - z);
                if (cost[j * n + i] && d < least) { least = d; best = j * n + i; }
            }
            if (best >= 0) return best;
        }
        return -1;
    };

    const known = new Map();
    const search = (from, to) => {
        const start = nearest(from), goal = nearest(to);
        if (start < 0 || goal < 0) return null;
        const g = new Float32Array(n * n).fill(Infinity), back = new Int32Array(n * n).fill(-1), heap = [[0, start]];
        const gi = goal % n, gj = (goal - gi) / n, left = k => { const dx = Math.abs(k % n - gi), dz = Math.abs((k - k % n) / n - gj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
        const push = item => { heap.push(item); for (let k = heap.length - 1; k > 0;) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
        const pop = () => {
            const top = heap[0], last = heap.pop();
            if (heap.length) { heap[0] = last; for (let k = 0; ;) { let s = k; const a = k * 2 + 1; if (a < heap.length && heap[a][0] < heap[s][0]) s = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[s][0]) s = a + 1; if (s === k) break; [heap[s], heap[k]] = [heap[k], heap[s]]; k = s; } }
            return top;
        };
        g[start] = 0;
        while (heap.length) {
            const [, k] = pop(), i = k % n, j = (k - i) / n;
            if (k === goal) break;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                const ni = i + di, nj = j + dj, m = nj * n + ni;
                if ((!di && !dj) || ni < 0 || nj < 0 || ni >= n || nj >= n || !cost[m]) continue;
                if (di && dj && (!cost[j * n + ni] || !cost[nj * n + i])) continue; // não corta quina
                const next = g[k] + (di && dj ? 1.414 : 1) * (cost[m] + cost[k]) / 2;
                if (next < g[m] - 1e-5) { g[m] = next; back[m] = k; push([next + left(m), m]); }
            }
        }
        if (g[goal] === Infinity) return null;
        const line = [], paid = [];
        for (let k = goal; k >= 0; k = back[k]) { line.push([mid(k % n), mid((k - k % n) / n)]); paid.push(g[k]); }
        line.reverse(); paid.reverse();
        line[0] = [...from]; line[line.length - 1] = [...to];
        // Tira as voltinhas da grade e arredonda as curvas.
        let out = [line[0]];
        for (let a = 0; a < line.length - 1;) { let b = line.length - 1; while (b > a + 1 && !straight(line[a], line[b], paid[b] - paid[a])) b--; out.push(line[b]); a = b; }
        for (let r = 0; r < 2; r++) {
            const soft = [out[0]];
            for (let k = 0; k < out.length - 1; k++) {
                const [a, b] = [out[k], out[k + 1]], cut = Math.min(0.25, 0.6 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
                if (k) soft.push(at(cut));
                if (k < out.length - 2) soft.push(at(1 - cut));
            }
            out = [...soft, out.at(-1)];
        }
        return out;
    };

    // Caminho de um ponto a outro: { length, at(s) → [x, z] }. Sem passagem, vai reto: ninguém fica preso.
    const route = (from, to) => {
        const key = [...from, ...to].map(v => v.toFixed(2)).join();
        if (!known.has(key)) {
            const points = search(from, to) || [[...from], [...to]], sums = [0];
            for (let k = 1; k < points.length; k++) sums.push(sums[k - 1] + Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]));
            const length = sums.at(-1);
            if (known.size > 160) known.clear();
            known.set(key, { points, length, at(s) {
                if (s >= length) return points.at(-1);
                let k = 1; while (sums[k] < s) k++;
                const t = (s - sums[k - 1]) / (sums[k] - sums[k - 1] || 1), a = points[k - 1], b = points[k];
                return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            } });
        }
        return known.get(key);
    };
    return { route, open, gap };
}
