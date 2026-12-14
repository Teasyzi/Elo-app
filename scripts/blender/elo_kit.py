# Recanto do Elo: oficina de modelagem no Blender (roda sem janela; ver scripts/recanto-painted.mjs).
#
# Tudo em metros e nos eixos do jogo: +Y para cima, +Z para a frente, esquerda do boneco = +X, braços abertos.
# Uma peça é uma superfície feita de uma função (u, v) -> ponto, com borda dobrada ou espessura. No fim, todas as
# peças ganham um quadro de textura só. A luz de contato e as quinas são calculadas pelo Cycles, e a cor de cada
# ponto é pintada por uma função em Python (paints.py), que recebe posição, normal, (u, v), luz e quina.

import json
import math
import re
from contextlib import contextmanager

import bpy
import numpy as np

PIECES = []  # ver add()
TAU = math.pi * 2
ORIGIN, STAGE = np.zeros(3), np.zeros(3)  # onde a peça está sendo modelada (ver stage e shift)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PIECES.clear()


def smooth(a, b, x):
    t = np.clip((np.asarray(x, dtype=float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def curve(points):
    """Curva suave que passa pelos pontos [(x, valor)...], sem passar do ponto."""
    xs, ys = np.array([p[0] for p in points], float), np.array([p[1] for p in points], float)
    d = np.diff(ys) / np.diff(xs)
    same = d[:-1] * d[1:] > 0
    m = np.concatenate([[d[0]], np.where(same, 2 * d[:-1] * d[1:] / np.where(same, d[:-1] + d[1:], 1), 0), [d[-1]]])

    def at(x):
        x = np.clip(x, xs[0], xs[-1])
        i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        return (1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * h * m[i] + t * t * (3 - 2 * t) * ys[i + 1] + t * t * (t - 1) * h * m[i + 1]
    return at


# ---------- Malhas ----------
def add(name, verts, faces, par, corner, charts, part, paint, weight=None, sway=0, sharp=38, kind='detail', tile=None, tint=None, dup=None):
    """verts nos eixos do jogo, faces viradas para fora; par: (u, v) de cada ponto, para a pintura.
    corner: por face, (retalho, [(a, b) de cada canto, em metros]); charts: capricho de cada retalho na textura.
    kind: 'detail' e 'glass' vão para o quadro de textura; 'tile' usa um azulejo que se repete (tile: tamanho dele em
    metros); 'ghost' só faz sombra. dup: peças iguais com o mesmo apelido dividem um pedaço só da textura."""
    key = dup and (dup, part, len(faces))
    twin = next((i for i, p in enumerate(PIECES) if p['dup'] == key), None) if dup else None
    if twin is not None: corner, charts = PIECES[twin]['corner'], PIECES[twin]['charts']  # iguais na forma, mas não no tamanho
    PIECES.append(dict(name=name, verts=np.asarray(verts, float) + STAGE, faces=faces, par=np.asarray(par, float), corner=corner, charts=charts, part=part, paint=paint, weight=weight, sway=sway, sharp=sharp, kind=kind, tile=tile, tint=tint, at=ORIGIN.copy(), dup=key, twin=twin))


def stage(*at):
    """Onde fica o zero da próxima parte. Partes soltas são modeladas longe umas das outras, para não fazerem sombra."""
    ORIGIN[:] = STAGE[:] = at


@contextmanager
def shift(x, y, z):
    """Modela com o zero deslocado, dentro da mesma parte."""
    old = STAGE.copy()
    STAGE[:] = old + (x, y, z)
    yield
    STAGE[:] = old


def sheet(P, closed):
    """Medidas da folha aberta: largura acumulada das colunas e altura acumulada das linhas."""
    Q = np.concatenate([P, P[:, :1]], 1) if closed else P
    wide, high = np.linalg.norm(np.diff(Q, axis=1), axis=2), np.linalg.norm(np.diff(P, axis=0), axis=2)
    return np.concatenate([[0], np.cumsum(wide.mean(0) * .5 + wide.max(0) * .5)]), np.concatenate([[0], np.cumsum(high.mean(1) * .5 + high.max(1) * .5)])


def quads(P, closed, chart, start=0, flip=False):
    """Faces de uma folha de pontos (linhas, colunas), com o lugar de cada canto no retalho."""
    rows, cols = P.shape[:2]
    U, H = sheet(P, closed)
    faces, corner = [], []
    for j in range(rows - 1):
        for i in range(cols if closed else cols - 1):
            pts, at = [], []
            for c, r in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                p = P[r, c % cols]
                if any(np.linalg.norm(p - P[q]) < 1e-6 for q in pts): continue
                pts.append((r, c % cols))
                at.append((U[c], H[r]))
            if len(pts) < 3: continue
            ids = [start + r * cols + c for r, c in pts]
            faces.append(tuple(reversed(ids)) if flip else tuple(ids))
            corner.append((chart, list(reversed(at)) if flip else at))
    return faces, corner


def grid(name, fn, nu, nv, part, paint, weight=None, closed=True, lip=(0, 0), lip_depth=0.012, us=None, vs=None, solid=0, dense=1, inner=.3, **more):
    """Superfície fn(u, v), com u e v de 0 a 1 (v sobe quando u vai para a esquerda do boneco). closed: u dá a volta.
    lip: dobra a borda de v = 0 e de v = 1 para dentro. solid: espessura, com o avesso (inner: capricho dele)."""
    us = np.asarray(us, float) if us is not None else np.linspace(0, 1, nu + (0 if closed else 1), endpoint=not closed)
    vs = np.asarray(vs, float) if vs is not None else np.linspace(0, 1, nv + 1)
    nu, e = len(us), 1e-3

    def at(u, w):
        return np.stack(np.broadcast_arrays(*fn(u, w)), -1)
    U, W = np.meshgrid(us, vs)
    P = at(U, W)
    rows, uvr = list(P), [np.stack([us, np.full(nu, w)], 1) for w in vs]

    def border(w):
        wv, d = np.full(nu, w), e if w < 0.5 else -e
        a = at(us + e, wv) - at(us - e, wv)
        b = (at(us, wv + d) - at(us, wv)) * np.sign(d)
        n = np.cross(a, b)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9), b / np.maximum(np.linalg.norm(b, axis=1, keepdims=True), 1e-9)
    if lip[0]:
        n, t = border(0.0)
        rows = [rows[0] - n * (lip[0] + lip_depth), rows[0] - n * lip[0] * 0.6 - t * lip[0] * 0.4] + rows
        uvr = [uvr[0], uvr[0]] + uvr
    if lip[1]:
        n, t = border(1.0)
        last = rows[-1]
        rows += [last - n * lip[1] * 0.6 + t * lip[1] * 0.4, last - n * (lip[1] + lip_depth)]
        uvr += [uvr[-1], uvr[-1]]
    P, par = np.stack(rows), np.concatenate(uvr)
    faces, corner = quads(P, closed, 0)
    V, charts = P.reshape(-1, 3), [(dense, dense)]
    if solid:
        c = np.clip(W, e, 1 - e)
        n = np.cross(at(U + e, c) - at(U - e, c), at(U, c + e) - at(U, c - e))
        I = P - n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9) * solid
        f, k = quads(I, closed, 1, start=len(V), flip=True)
        faces, corner, charts = faces + f, corner + k, charts + [(dense * inner, dense * inner)]
        V, par, m, r = np.concatenate([V, I.reshape(-1, 3)]), np.concatenate([par, par]), len(V), len(P)
        edges = [[(0, i) for i in range(nu + closed)], [(r - 1, i) for i in range(nu + closed)][::-1]]
        if not closed: edges += [[(j, nu - 1) for j in range(r)], [(j, 0) for j in range(r)][::-1]]
        for line in edges:
            ids, run = [j * nu + i % nu for j, i in line], 0
            for a, b in zip(ids, ids[1:]):
                d = np.linalg.norm(V[a] - V[b])
                faces.append((a, a + m, b + m, b))
                corner.append((len(charts), [(run, 0), (run, solid), (run + d, solid), (run + d, 0)]))
                run += d
            charts.append((dense * .4, dense))
    add(name, V, faces, par, corner, charts, part, paint, weight, **more)


def ring(X, Z, n=2.2):
    """Seção do corpo: elipse um pouco quadrada. (theta, y, folga) -> ponto, com theta 0 na frente."""
    def at(th, y, g=0):
        c, s = np.cos(th), np.sin(th)
        k = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n)
        return (X(y) + g) * s * k, y, (Z(y) + g) * c * k
    return at


def tube(name, path, radius, part, paint, weight=None, sides=10, up=(0, 1, 0), dense=(.7, 1), **more):
    """Tubo fechado ao longo de um caminho. radius(t) -> raio ou (largura, altura)."""
    P = np.asarray(path, float)
    n = len(P)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    S = np.cross(T, np.broadcast_to(np.asarray(up, float), (n, 3)))
    S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9)
    N = np.cross(S, T)
    ts, w = np.linspace(0, 1, n), -TAU * np.arange(sides) / sides
    r = [radius(t) if callable(radius) else radius for t in ts]
    R = np.array([q if isinstance(q, tuple) else (q, q) for q in r])
    V = P[:, None] + S[:, None] * (np.cos(w)[None, :, None] * R[:, None, :1]) + N[:, None] * (np.sin(w)[None, :, None] * R[:, None, 1:])
    faces, corner = quads(V, True, 0)
    par = np.stack(np.meshgrid(np.arange(sides) / sides, ts), -1).reshape(-1, 2)
    for k, ids in enumerate((range(sides - 1, -1, -1), range((n - 1) * sides, n * sides))):
        ids, q = list(ids), 0 if k == 0 else -1
        faces.append(tuple(ids))
        corner.append((k + 1, [(math.cos(w[i % sides]) * R[q, 0] + R[q, 0], math.sin(w[i % sides]) * R[q, 1] + R[q, 1]) for i in ids]))
    add(name, V.reshape(-1, 3), faces, par, corner, [dense, (.5, .5), (.5, .5)], part, paint, weight, **more)


def sweep(name, path, up, w, h, part, paint, weight=None, ch=None, dense=(.8, 1), **more):
    """Madeira, viga ou pedra: retângulo de cantos chanfrados que corre por um caminho. h no sentido de `up`, w de lado."""
    P, ch = np.asarray(path, float), ch if ch is not None else min(w, h) * .16
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    S = np.cross(T, np.broadcast_to(np.asarray(up, float), P.shape))
    S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9)
    N = np.cross(T, S)  # para baixo: o sentido da volta deixa as faces para fora
    w, h = [np.broadcast_to(np.asarray(k, float), len(P)) for k in (w, h)]

    def section(i, inset, shift):
        a, b = w[i] / 2 - inset, h[i] / 2 - inset
        q = [(a, -(b - ch)), (a, b - ch), (a - ch, b), (ch - a, b), (-a, b - ch), (-a, ch - b), (ch - a, -b), (a - ch, -b)] if not inset else [(a, -b), (a, b), (a, b), (-a, b), (-a, b), (-a, -b), (-a, -b), (a, -b)]
        return np.stack([P[i] + T[i] * shift + S[i] * x + N[i] * y for x, y in q])
    last = len(P) - 1
    rows = np.stack([section(0, ch, 0), section(0, 0, ch), *(section(i, 0, 0) for i in range(1, last)), section(last, 0, -ch), section(last, ch, 0)])
    rows[0], rows[-1] = rows[0][[0, 0, 2, 2, 4, 4, 6, 6]], rows[-1][[0, 0, 2, 2, 4, 4, 6, 6]]
    faces, corner = quads(rows, True, 0)
    n = len(rows)
    par = np.stack(np.meshgrid(np.arange(8) / 8, np.linspace(0, 1, n)), -1).reshape(-1, 2)
    for k, ids in enumerate(([6, 4, 2, 0], [0, 2, 4, 6])):
        i = k * last
        faces.append(tuple(q + (n - 1) * 8 * k for q in ids))
        corner.append((k + 1, [((w[i]) * (q in (0, 2)), h[i] * (q in (2, 4))) for q in ids]))
    add(name, rows.reshape(-1, 3), faces, par, corner, [dense if isinstance(dense, tuple) else (dense, dense), (.6, .6), (.6, .6)], part, paint, weight, **{'sharp': 30, **more})


def block(name, centre, size, part, paint, weight=None, spin=0, axis=0, **more):
    """Bloco de cantos chanfrados. axis: o lado comprido (0 = x, 1 = y, 2 = z); spin: giro em volta do eixo y."""
    c, size = np.asarray(centre, float), np.asarray(size, float)
    d, u = np.eye(3)[axis], np.eye(3)[1 if axis != 1 else 2]
    r = np.array([[math.cos(spin), 0, math.sin(spin)], [0, 1, 0], [-math.sin(spin), 0, math.cos(spin)]])
    side = 3 - axis - (1 if axis != 1 else 2)
    sweep(name, [c - r @ d * size[axis] / 2, c + r @ d * size[axis] / 2], r @ u, size[side], size[1 if axis != 1 else 2], part, paint, weight, **more)


PROFILE = [(1, -0.6), (0.68, 0.9), (-0.68, 0.9), (-1, -0.6)]


def trim(name, line, normals, width, height, part, paint, weight=None, closed=True, dense=.4, **more):
    """Friso: meia-cana que acompanha uma linha em cima de uma superfície."""
    P, N = np.asarray(line, float), np.asarray(normals, float)
    n, m = len(P), len(PROFILE)
    T = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = N - T * (N * T).sum(1, keepdims=True)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    B = np.cross(T, N)
    V = np.stack([P + B * a * width / 2 + N * b * height for a, b in PROFILE])  # linhas: perfil; colunas: caminho
    faces, corner = quads(V, closed, 0)
    charts = [(dense, 1)]
    par = np.stack(np.meshgrid(np.arange(n) / n, np.linspace(0, 1, m)), -1).reshape(-1, 2)
    if not closed:
        for k, i in enumerate((0, n - 1)):
            ids = [j * n + i for j in (range(m) if k else range(m - 1, -1, -1))]
            faces.append(tuple(ids))
            corner.append((k + 1, [((PROFILE[q // n][0] + 1) * width / 2, (PROFILE[q // n][1] + .6) * height) for q in ids]))
            charts.append((.5, .5))
    add(name, V.reshape(-1, 3), faces, par, corner, charts, part, paint, weight, **{'sharp': 95, **more})


def along(fn, us, vs, e=1e-3):
    """Pontos e normais de uma linha em cima da superfície fn(u, v)."""
    us, vs = np.asarray(us, float), np.asarray(vs, float)

    def at(u, v):
        return np.stack(np.broadcast_arrays(*fn(u, v)), -1)
    n = np.cross(at(us + e, vs) - at(us - e, vs), at(us, vs + e) - at(us, vs - e))
    return at(us, vs), n / np.linalg.norm(n, axis=1, keepdims=True)


def disc(name, rows, centre, flat, par, part, paint, weight, dense=1, **more):
    """Anéis concêntricos que fecham num ponto. flat: lugar de cada ponto no retalho (m)."""
    n, k = rows.shape[:2]
    faces = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(n - 1) for i in range(k)]
    faces += [((n - 1) * k + i, (n - 1) * k + (i + 1) % k, n * k) for i in range(k)]
    add(name, np.concatenate([rows.reshape(-1, 3), centre[None]]), faces, par, [(0, [tuple(flat[q]) for q in f]) for f in faces], [(dense, dense)], part, paint, weight, **more)


def stud(name, at, normal, r, part, paint, weight=None, h=0.6, sides=10, **more):
    """Rebite, botão ou disco abaulado."""
    n, at = np.asarray(normal, float), np.asarray(at, float)
    n = n / np.linalg.norm(n)
    a = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))
    a /= np.linalg.norm(a)
    w = TAU * np.arange(sides) / sides
    ring_ = np.cos(w)[:, None] * a + np.sin(w)[:, None] * np.cross(n, a)
    levels = [(1.0, -0.2, 1.16), (0.97, 0.2, 1), (0.66, 0.75, .66)]
    rows = np.stack([at + ring_ * r * q + n * r * h * z for q, z, _ in levels])
    flat = np.concatenate([np.stack([np.cos(w), np.sin(w)], 1) * r * f + r * 1.2 for *_, f in levels] + [np.full((1, 2), r * 1.2)])
    par = np.concatenate([np.stack([np.arange(sides) / sides, np.full(sides, q)], 1) for q, *_ in levels] + [np.zeros((1, 2))])
    disc(name, rows, at + n * r * h, flat, par, part, paint, weight, **{'sharp': 65, **more})


def heart(a):
    """Contorno de coração em volta da origem, com tamanho perto de 1 e a ponta para baixo."""
    a = np.asarray(a, float)
    x = 16 * np.sin(a) ** 3
    y = 13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)
    return x / 16.5, (y + 2.5) / 16.5


_A = np.linspace(0, TAU, 720, endpoint=False)
_H = np.stack(heart(_A), 1)


def heart_at(x, y, size):
    """Distância relativa ao contorno do coração: < 1 dentro, > 1 fora."""
    ang, r = np.arctan2(_H[:, 0], _H[:, 1]), np.hypot(_H[:, 0], _H[:, 1])
    order = np.argsort(ang)
    return np.hypot(x, y) / size / np.interp(np.arctan2(x, y), ang[order], r[order], period=TAU)


def badge(name, outline, surface, size, height, part, paint, weight=None, seg=40, rings=4, **more):
    """Placa em relevo com a forma de `outline`, deitada na superfície: surface(dx, dy) -> (pontos, normais)."""
    a = np.linspace(0, TAU, seg, endpoint=False)
    rows = [(1.0, -0.3, 1.12), (1.0, 0.35, 1.03), (0.93, 0.72, .95)] + [(0.93 * (1 - i / rings), 0.72 + 0.28 * math.sin(i / rings * math.pi / 2), 0.93 * (1 - i / rings)) for i in range(1, rings)]

    def lay(a):
        ox, oy = outline(a)
        V = []
        for q, h, _ in rows:
            P, N = surface(ox * size * q, oy * size * q)
            V.append(P + N * h * height)
        return np.stack(V), np.stack([ox, oy], 1) * size, N
    V, o, N = lay(a)
    if (np.cross(V[1, 1] - V[1, 0], V[2, 0] - V[1, 0]) * N[0]).sum() < 0: V, o, N = lay(-a)  # para a face ficar virada para fora
    P, N = surface(np.zeros(1), np.zeros(1))
    flat = np.concatenate([o * f + size * 1.2 for *_, f in rows] + [np.full((1, 2), size * 1.2)])
    par = np.concatenate([np.stack([a / TAU, np.full(seg, q)], 1) for q, *_ in rows] + [np.zeros((1, 2))])
    disc(name, V, (P + N * height)[0], flat, par, part, paint, weight, **{'sharp': 55, **more})


def mirrored(make):
    """Modela o lado esquerdo (+X) e espelha: o outro lado usa o mesmo pedaço da textura."""
    start = len(PIECES)
    make()
    for i in range(start, len(PIECES)):
        p = PIECES[i]
        w = p['weight'] if isinstance(p['weight'], str) else [[re.sub('L$', 'R', bone), k] for bone, k in p['weight']]
        PIECES.append({**p, 'dup': None, 'verts': p['verts'] * (-1, 1, 1), 'faces': [tuple(reversed(f)) for f in p['faces']], 'corner': [(c, uv[::-1]) for c, uv in p['corner']], 'weight': w, 'twin': i if p['twin'] is None else p['twin']})


# ---------- Textura ----------
def pack(size, gap=4):
    """Arruma os retalhos no quadro (sem os espelhados) e devolve, por (peça, retalho), escala, canto e se deitou."""
    boxes = []
    for i, p in enumerate(PIECES):
        if p['twin'] is not None or p['kind'] in ('tile', 'ghost'): continue
        for c, (dx, dy) in enumerate(p['charts']):
            pts = np.array([q for k, uv in p['corner'] if k == c for q in uv])
            if len(pts): boxes.append(((i, c), pts.min(0), np.ptp(pts[:, 0]) * dx, np.ptp(pts[:, 1]) * dy))

    def fit(scale):
        """Linha do horizonte: cada retalho vai para o lugar mais baixo em que cabe."""
        out, sky = {}, [(0, 0, size)]  # (x, y, largura)
        lie = [(k, o, max(w, h) * scale + gap, min(w, h) * scale + gap, h > w) for k, o, w, h in boxes]
        for key, o, w, h, turned in sorted(lie, key=lambda b: (-b[3], -b[2])):
            best = None
            for a, b, t in ((w, h, turned), (h, w, not turned)):
                for i, (x, _, _) in enumerate(sky):
                    if x + a > size: break
                    y, j, left = 0, i, a
                    while left > 1e-6: y, left, j = max(y, sky[j][1]), left - sky[j][2], j + 1
                    if y + b <= size and (best is None or (y + b, x) < best[:2]): best = (y + b, x, y, a, b, t)
            if best is None: return None
            _, x, y, a, b, t = best
            out[key] = (o, x + gap / 2, y + gap / 2, t)
            new = []
            for sx, sy, sw in sky:  # corta o horizonte embaixo do retalho
                if sx < x: new.append((sx, sy, min(sw, x - sx)))
                if sx + sw > x + a: new.append((max(sx, x + a), sy, sx + sw - max(sx, x + a)))
            sky = sorted(new + [(x, y + b, a)])
        return out
    low, high, place = 10, 4000, None
    for _ in range(14):
        mid = (low + high) / 2
        got = fit(mid)
        if got: low, place, scale = mid, got, mid
        else: high = mid
    print('textura:', round(scale), 'pontos por metro,', len(boxes), 'retalhos')
    return scale, place


def unwrap(size):
    scale, place = pack(size)
    for i, p in enumerate(PIECES):
        if p['kind'] in ('tile', 'ghost'):
            p['uv'] = np.array([q for _, uv in p['corner'] for q in uv]) / (p['tile'] or (1, 1))
            continue
        src, uvs = p['twin'] if p['twin'] is not None else i, []
        for c, uv in p['corner']:
            (ox, oy), x, y, turned = place[src, c]
            dx, dy = p['charts'][c]
            for a, b in uv:
                a, b = (a - ox) * dx * scale, (b - oy) * dy * scale
                uvs.append(((x + (b if turned else a)) / size, (y + (a if turned else b)) / size))
        p['uv'] = np.array(uvs)


def build_objects():
    """Uma malha com o que vai para a textura e outra, só para fazer sombra, com os lados espelhados."""
    def make(p, i):
        me = bpy.data.meshes.new(p['name'])
        v = p['verts']
        me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], p['faces'])
        par = np.concatenate([p['par'][list(f)] for f in p['faces']])
        first = np.concatenate([[0], np.cumsum([len(f) for f in p['faces']])])
        for a, b in zip(first, first[1:]):  # peça que dá a volta: a última coluna vai até 1, em vez de voltar para 0
            if b - a < 5 and .5 < np.ptp(par[a:b, 0]) < .9999: par[a:b, 0] += par[a:b, 0] < .5
        me.attributes.new('uvp', 'FLOAT_VECTOR', 'CORNER').data.foreach_set('vector', np.concatenate([par, np.full((len(par), 1), i + 1.0)], 1).ravel())
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', p['uv'].ravel())
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(p['sharp']))
        ob = bpy.data.objects.new(p['name'], me)
        bpy.context.collection.objects.link(ob)
        return ob
    main, twins, tiles = [], [], []
    for i, p in enumerate(PIECES):
        ob = make(p, i)
        if p['kind'] == 'tile': tiles.append((ob, p))
        elif p['kind'] != 'ghost': p['mesh'] = export(ob.data, p['at'])
        if p['kind'] != 'tile': (main if p['twin'] is None and p['kind'] != 'ghost' else twins).append(ob)
    for group in (main, twins):
        if len(group) < 2: continue
        bpy.ops.object.select_all(action='DESELECT')
        for ob in group: ob.select_set(True)
        bpy.context.view_layer.objects.active = group[0]
        bpy.ops.object.join()
    return main[0], tiles


def export(me, at, light=None):
    """Malha pronta para o jogo: pontos separados onde a normal ou a textura muda."""
    def read(items, prop, n, kind=np.float32):
        a = np.empty(len(items) * n, kind)
        items.foreach_get(prop, a)
        return a.reshape(-1, n) if n > 1 else a
    me.calc_loop_triangles()
    co, lv = read(me.vertices, 'co', 3), read(me.loops, 'vertex_index', 1, np.int32)
    ln, uv, tl = read(me.corner_normals, 'vector', 3), read(me.uv_layers[0].data, 'uv', 2), read(me.loop_triangles, 'loops', 3, np.int32).ravel()
    co = co - (at[0], -at[2], at[1])
    key = np.round(np.concatenate([co[lv] * 1e5, ln * 200, uv * 8192], 1)).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    P, N, T = co[lv][first].astype(float), ln[first].astype(float), uv[first].astype(float)
    return dict(position=np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1).round(5).ravel().tolist(), normal=np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1).round(4).ravel().tolist(),
                uv=np.stack([T[:, 0], 1 - T[:, 1]], 1).round(5).ravel().tolist(), index=inv.ravel()[tl].tolist(), **({} if light is None else dict(light=light[lv][first].round(3).tolist())))


def bake_tiles(tiles):
    """Peças de azulejo: a luz de contato vai nos pontos da malha."""
    if not tiles: return
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.device, sc.cycles.samples, sc.render.bake.target = 'CYCLES', 'CPU', 48, 'VERTEX_COLORS'
    m = bpy.data.materials.new('luz')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    o, e, ao = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples, ao.inputs['Distance'].default_value = 8, 0.7
    t.links.new(ao.outputs['AO'], e.inputs[0])
    t.links.new(e.outputs[0], o.inputs[0])
    for ob, p in tiles:
        ob.data.color_attributes.new('luz', 'FLOAT_COLOR', 'POINT')
        ob.data.color_attributes.active_color_index = 0
        ob.data.materials.append(m)
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='EMIT')
        a = np.empty(len(ob.data.vertices) * 4, np.float32)
        ob.data.color_attributes['luz'].data.foreach_get('color', a)
        p['mesh'] = export(ob.data, p['at'], a.reshape(-1, 4)[:, 0].astype(float))
    sc.render.bake.target = 'IMAGE_TEXTURES'


def bake(ob, size, passes, samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.render.bake.margin, sc.render.bake.use_clear = 0, False  # a borda é esticada depois de pintar (ver spread)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    out = {}
    for name, build in passes.items():
        img = bpy.data.images.new(name, size, size, alpha=True, float_buffer=True, is_data=True)
        img.generated_color = (0, 0, 0, 0)
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        o, e, n = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeTexImage')
        t.links.new(e.outputs[0], o.inputs[0])
        build(t, e.inputs[0])
        n.image, n.select, t.nodes.active = img, True, n
        ob.data.materials.clear()
        ob.data.materials.append(m)
        sc.cycles.samples = samples.get(name, 1)
        bpy.ops.object.bake(type='EMIT')
        a = np.empty(size * size * 4, np.float32)
        img.pixels.foreach_get(a)
        out[name] = a.reshape(size, size, 4)
    return out


def light_pass(t, sock):
    """Quanto o ponto está aberto (longe e perto) e se é quina."""
    c = t.nodes.new('ShaderNodeCombineXYZ')
    for k, dist in enumerate((0.16, 0.022)):
        ao = t.nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples, ao.inputs['Distance'].default_value = 8, dist
        t.links.new(ao.outputs['AO'], c.inputs[k])
    bev, geo, dot = t.nodes.new('ShaderNodeBevel'), t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeVectorMath')
    bev.samples, bev.inputs['Radius'].default_value, dot.operation = 8, 0.0045, 'DOT_PRODUCT'
    t.links.new(bev.outputs[0], dot.inputs[0])
    t.links.new(geo.outputs['Normal'], dot.inputs[1])
    t.links.new(dot.outputs['Value'], c.inputs[2])
    t.links.new(c.outputs[0], sock)


def place_pass(t, sock):
    t.links.new(t.nodes.new('ShaderNodeNewGeometry').outputs['Position'], sock)


def param_pass(t, sock):
    a = t.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'uvp'
    t.links.new(a.outputs['Vector'], sock)


def normal_pass(t, sock):
    g, m = t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeVectorMath')
    m.operation = 'MULTIPLY_ADD'
    m.inputs[1].default_value = m.inputs[2].default_value = (0.5, 0.5, 0.5)
    t.links.new(g.outputs['Normal'], m.inputs[0])
    t.links.new(m.outputs[0], sock)


# ---------- Pintura ----------
def rgb(h):
    """'#rrggbb' -> cor linear."""
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def noise(p, scale, seed=0):
    """Ruído suave em três eixos, de -1 a 1."""
    q = p * np.asarray(scale, float) + seed * 17.3
    i = np.floor(q)
    f = q - i
    f, r = f * f * (3 - 2 * f), 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = np.sin((i + (dx, dy, dz)) @ np.array([127.1, 311.7, 74.7])) * 43758.5453
                r = r + (h - np.floor(h)) * np.abs(1 - dx - f[..., 0]) * np.abs(1 - dy - f[..., 1]) * np.abs(1 - dz - f[..., 2])
    return r * 2 - 1


def blend(col, other, k):
    return col + (np.asarray(other) - col) * np.clip(np.asarray(k, float), 0, 1)[..., None]


class Spot:
    """O que a pintura recebe de cada ponto da textura."""
    def __init__(s, pos, nor, par, light, at=(0, 0, 0)):
        n = nor[:, :3] * 2 - 1
        s.p, s.n = np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], 1).astype(float) - at, np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1)
        s.x, s.y, s.z = s.p.T
        s.u, s.v = par[:, 0], par[:, 1]
        s.far, s.near = np.clip(light[:, 0], 0, 1), np.clip(light[:, 1], 0, 1)
        s.edge = np.clip((1 - light[:, 2]) * 5, 0, 1) * smooth(0.45, 0.85, s.near)


def save_image(path, img):
    """Grava cor linear + alfa em PNG (linha 0 = embaixo)."""
    c, out = np.clip(img[..., :3], 0, 1), np.ones((*img.shape[:2], 4), np.float32)
    out[..., :3] = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
    out[..., 3] = img[..., 3]
    pic = bpy.data.images.new('final', img.shape[1], img.shape[0], alpha=True)
    pic.colorspace_settings.name, pic.alpha_mode = 'Non-Color', 'CHANNEL_PACKED'
    pic.pixels.foreach_set(out.ravel())
    pic.filepath_raw, pic.file_format = path, 'PNG'
    pic.save()


def spread(img, on, steps=8):
    """Estica a cor para fora de cada retalho, para a borda não escurecer quando a textura é vista de longe."""
    for _ in range(steps):
        total, n = np.zeros_like(img), np.zeros(on.shape)
        for d, axis in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            near = np.roll(on, d, axis)
            total += np.roll(img, d, axis) * near[..., None]
            n += near
        new = ~on & (n > 0)
        img[new] = total[new] / n[new][:, None]
        on = on | new


def matter(metal):
    """Alfa da textura das skins: 1 fosco, 0,5 metal e daí até 0,12 aceso (tinta que devolve de 1 a 2)."""
    return np.where(metal <= 1, 1 - .5 * metal, .5 - .38 * (metal - 1))


def finish(out, size=1024, samples=40, alpha=matter, extras=None, filter_light=False):
    """Arruma a textura, calcula a luz, pinta e grava <out>.json e <out>.png. alpha: o que o segundo valor da tinta vira."""
    unwrap(size)
    ob, tiles = build_objects()
    bake_tiles(tiles)
    maps = bake(ob, size, dict(place=place_pass, param=param_pass, nor=normal_pass, light=light_pass), dict(light=samples))
    ids, img = np.round(maps['param'][..., 2]).astype(int), np.zeros((size, size, 4))
    img[..., 3] = 1
    if filter_light:
        # Suaviza apenas o ruído da iluminação, sem borrar a estampa nem cruzar a costura.
        light = maps['light']
        total, count = light * 4, np.full(ids.shape, 4, np.float32)
        for offset in ((1,0), (-1,0), (0,1), (0,-1)):
            mask = (ids == np.roll(ids, offset, (0,1))) & (ids != 0)
            total += np.roll(light, offset, (0,1)) * mask[..., None]
            count += mask
        maps['light'] = total / count[..., None]
    for i, p in enumerate(PIECES):
        m = ids == i + 1
        if not m.any(): continue
        col, metal = p['paint'](Spot(maps['place'][m], maps['nor'][m], maps['param'][m], maps['light'][m], p['at']))
        img[m, :3], img[m, 3] = col, alpha(np.clip(metal, 0, 2))
    spread(img, ids > 0)
    save_image(out + '.png', img)
    made = [p for p in PIECES if 'mesh' in p]
    pieces = [dict(name=p['name'], part=p['part'], kind=p['kind'], tint=p['tint'], weight=p['weight'], sway=p['sway'], color=p.get('color'), **p['mesh']) for p in made]
    json.dump(dict(pieces=pieces, extras=extras or {}), open(out + '.json', 'w'))
    print('PRONTO', len(made), 'peças', sum(len(p['mesh']['index']) // 3 for p in made), 'triângulos')
