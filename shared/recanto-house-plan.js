// Recanto do Elo · planta da casa que o casal muda: porta, passagens, janelas, pisos, papéis e cores de fora.
//
// No save, cada terreno com casa guarda `pl`: { modelo: planta }. Planta (tudo opcional; o que falta é o padrão do
// modelo), com as posições em centímetros a partir do centro da casa:
//   d: porta · g: ['0:-200:0', …] passagens (parede interna:posição:tipo) · w: ['b:150', …] janelas (parede:posição)
//   f e p: piso e papel de parede de cada cômodo, na ordem de `rooms` · o e t: cor da parede de fora e do telhado
// A colisão, os móveis e a visita usam a casa já com a planta aplicada (planOf).

import { HOUSE_DOOR_WIDTH } from './recanto-house.js';

export const PLAN_STEP = 0.5;
export const GAP_TYPES = [{ id: 0, name: 'Porta', w: 1.2 }, { id: 1, name: 'Arco aberto', w: 2 }];
const WINDOW_W = 1.3, EDGE = 0.2, APART = 0.12;
const SIDES = { b: 'back', f: 'front', l: 'left', r: 'right' };

export const HOUSE_FLOORS = [
    ['wood', 'Madeira clara'], ['oak', 'Madeira escura'], ['rose', 'Tábua rosa'], ['lilac', 'Tábua lilás'], ['mint', 'Tábua menta'],
    ['tile', 'Ladrilho'], ['aqua', 'Ladrilho azul'], ['check', 'Xadrez'], ['brick', 'Cerâmica'], ['stone', 'Pedra']
];
export const HOUSE_PAPERS = [
    ['plain', 'Lisa'], ['sky', 'Azul liso'], ['blush', 'Rosa liso'], ['stripes', 'Listras'], ['flowers', 'Florzinhas'], ['dots', 'Bolinhas'],
    ['hearts', 'Corações'], ['stars', 'Estrelas'], ['panel', 'Lambri'], ['azulejo', 'Azulejo'], ['bricks', 'Tijolinho'], ['leaves', 'Folhagem']
];
export const HOUSE_WALL_COLORS = [['#f6e7d4', 'Creme'], ['#ffffff', 'Branca'], ['#fbd5dc', 'Rosa'], ['#cfe6f7', 'Azul'], ['#d5ecd0', 'Verde'], ['#fde9a9', 'Amarela'], ['#dfd3f3', 'Lilás'], ['#d9a27c', 'Barro']];
export const HOUSE_ROOF_COLORS = [['#e0705e', 'Telha'], ['#b45309', 'Madeira'], ['#475569', 'Ardósia'], ['#7c2d12', 'Vinho'], ['#3f7d57', 'Verde'], ['#3f6fb0', 'Azul'], ['#8b5fbf', 'Roxo'], ['#d9659a', 'Rosa']];
const has = (list, id) => list.some(([v]) => v === id);

// Paredes do modelo: { id, axis, at, a0, a1, inner }. `at` é onde ela fica; a0–a1, de onde a onde ela vai.
export const wallsOf = model => {
    const W = model.w / 2, D = model.d / 2;
    return [
        { id: 'b', side: 'back', axis: 'x', at: -D, a0: -W, a1: W }, { id: 'l', side: 'left', axis: 'z', at: -W, a0: -D, a1: D },
        { id: 'r', side: 'right', axis: 'z', at: W, a0: -D, a1: D }, { id: 'f', side: 'front', axis: 'x', at: D, a0: -W, a1: W },
        ...model.walls.map((w, i) => (w.z0 === w.z1
            ? { id: String(i), side: 'inner', inner: true, axis: 'x', at: w.z0, a0: Math.min(w.x0, w.x1), a1: Math.max(w.x0, w.x1) }
            : { id: String(i), side: 'inner', inner: true, axis: 'z', at: w.x0, a0: Math.min(w.z0, w.z1), a1: Math.max(w.z0, w.z1) }))
    ];
};
// Onde outras paredes encostam nesta.
const joints = (model, wall) => wallsOf(model).filter(o => o.inner && o.axis !== wall.axis && wall.at >= o.a0 - 0.01 && wall.at <= o.a1 + 0.01 && o.at > wall.a0 + 0.01 && o.at < wall.a1 - 0.01).map(o => o.at);

// Planta completa em metros: { door, gaps: [{ wall, pos, t }], windows: [{ wall, pos }], floors, papers, out, roof }.
export const defaultPlan = model => ({
    door: model.doorX,
    gaps: model.walls.flatMap((w, i) => w.gaps.map(([pos]) => ({ wall: String(i), pos, t: 0 }))),
    windows: model.windows.map(([pos, side]) => ({ wall: side[0], pos })),
    floors: model.rooms.map(r => r.floor), papers: model.rooms.map(() => 'plain'), out: model.wall, roof: model.roof
});

// O que já está numa parede: [posição, largura, tipo, índice].
const onWall = (plan, id) => [
    ...(id === 'f' ? [[plan.door, HOUSE_DOOR_WIDTH, 'door', 0]] : []),
    ...plan.gaps.map((g, i) => [g.pos, GAP_TYPES[g.t].w, 'gap', i, g.wall]).filter(g => g[4] === id),
    ...plan.windows.map((w, i) => [w.pos, WINDOW_W, 'window', i, w.wall]).filter(w => w[4] === id)
];
const widthOf = (kind, t = 0) => (kind === 'door' ? HOUSE_DOOR_WIDTH : kind === 'gap' ? GAP_TYPES[t].w : WINDOW_W);
// Cabe ali? `kind`: door, gap ou window; `index`: a peça que está sendo mudada (não briga consigo mesma).
export const fitsWall = (model, plan, kind, wallId, pos, { index = -1, t = 0 } = {}) => {
    const wall = wallsOf(model).find(w => w.id === wallId), w = widthOf(kind, t);
    if (!wall || (kind === 'gap') !== !!wall.inner || (kind === 'door' && wallId !== 'f')) return false;
    if (pos - w / 2 < wall.a0 + EDGE || pos + w / 2 > wall.a1 - EDGE) return false;
    if (joints(model, wall).some(j => Math.abs(j - pos) < w / 2 + APART)) return false;
    return !onWall(plan, wallId).some(([p, ow, k, i]) => !(k === kind && i === index) && Math.abs(p - pos) < (w + ow) / 2 + APART);
};
// Todos os lugares, de meio em meio metro, onde a peça cabe.
export const wallSlots = (model, plan, kind, { index = -1, t = 0 } = {}) => wallsOf(model).flatMap(wall => {
    const out = [], n = Math.round((wall.a1 - wall.a0) / PLAN_STEP);
    for (let i = 1; i < n; i++) { const pos = Math.round((wall.a0 + i * PLAN_STEP) * 100) / 100; if (fitsWall(model, plan, kind, wall.id, pos, { index, t })) out.push({ wall: wall.id, pos }); }
    return out;
});

const roomAt = (model, x, z) => model.rooms.findIndex(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
// Cômodos sem caminho até a porta de entrada (índices). Vazio = ninguém fica preso.
export const lockedRooms = (model, plan) => {
    const links = plan.gaps.map(g => { const w = wallsOf(model).find(o => o.id === g.wall); return w ? [-0.3, 0.3].map(d => (w.axis === 'x' ? roomAt(model, g.pos, w.at + d) : roomAt(model, w.at + d, g.pos))) : []; });
    const seen = new Set([roomAt(model, plan.door, model.d / 2 - 0.3)]);
    for (let grew = true; grew;) { grew = false; for (const [a, b] of links) if (seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grew = true; } }
    return model.rooms.map((_, i) => i).filter(i => !seen.has(i));
};

// ---------- Save ----------
const cm = v => Math.round(v * 100);
export const packPlan = plan => ({
    d: cm(plan.door), g: plan.gaps.map(g => `${g.wall}:${cm(g.pos)}:${g.t}`), w: plan.windows.map(w => `${w.wall}:${cm(w.pos)}`),
    f: [...plan.floors], p: [...plan.papers], o: plan.out, t: plan.roof
});
// Lê a planta do save. Peça inválida sai; sem caminho para algum cômodo, as passagens voltam ao padrão.
export const readPlan = (model, raw) => {
    const base = defaultPlan(model);
    if (!raw || typeof raw !== 'object') return base;
    const plan = { ...base, gaps: [], windows: [] }, text = v => (Array.isArray(v) ? v.filter(s => typeof s === 'string').slice(0, 40).map(s => s.split(':')) : null);
    const same = (list, wall, pos) => list.some(i => i.wall === wall && cm(i.pos) === cm(pos)); // a posição original do modelo sempre vale
    if (Number.isInteger(raw.d) && (raw.d === cm(base.door) || fitsWall(model, plan, 'door', 'f', raw.d / 100, { index: 0 }))) plan.door = raw.d / 100;
    (text(raw.g) || base.gaps.map(g => [g.wall, cm(g.pos), g.t])).forEach(([wall, c, t]) => { const pos = Number(c) / 100, type = GAP_TYPES[Number(t)] ? Number(t) : 0; if (fitsWall(model, plan, 'gap', wall, pos, { t: type }) || (!type && same(base.gaps, wall, pos) && !same(plan.gaps, wall, pos))) plan.gaps.push({ wall, pos, t: type }); });
    (text(raw.w) || base.windows.map(w => [w.wall, cm(w.pos)])).forEach(([wall, c]) => { const pos = Number(c) / 100; if (SIDES[wall] && fitsWall(model, plan, 'window', wall, pos)) plan.windows.push({ wall, pos }); });
    if (lockedRooms(model, plan).length) plan.gaps = base.gaps;
    const pick = (v, list, fallback) => fallback.map((d, i) => (Array.isArray(v) && has(list, v[i]) ? v[i] : d));
    plan.floors = pick(raw.f, HOUSE_FLOORS, base.floors); plan.papers = pick(raw.p, HOUSE_PAPERS, base.papers);
    if (has(HOUSE_WALL_COLORS, raw.o)) plan.out = raw.o;
    if (has(HOUSE_ROOF_COLORS, raw.t)) plan.roof = raw.t;
    return plan;
};
// Modelo com a planta aplicada: o mesmo formato de RECANTO_HOUSES, então o resto do jogo nem percebe.
export const planOf = (model, plan) => ({
    ...model, doorX: plan.door, wall: plan.out, roof: plan.roof,
    rooms: model.rooms.map((r, i) => ({ ...r, floor: plan.floors[i], paper: plan.papers[i] })),
    walls: model.walls.map((w, i) => ({ ...w, gaps: plan.gaps.filter(g => g.wall === String(i)).map(g => [g.pos, GAP_TYPES[g.t].w]) })),
    windows: plan.windows.map(w => [w.pos, SIDES[w.wall]])
});
