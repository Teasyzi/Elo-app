"""Moradores da Akai Ville: o que a roupa de trabalho deles tem em comum. Cada morador é um arquivo de villagers/."""
import math

import numpy as np

from elo_kit import TAU, blend, block, curve, grid, mix, noise, rgb, ring, smooth, stud, tube
from plush_kit import AY, shaded, unit, way
from wear_kit import angle, lathe, tones


def build_of(f, side=None, front=None):
    """Muda o porte do boneco: side(y) alarga dos lados, front(y) põe barriga. A roupa toda acompanha."""
    X, Z = f.X, f.Z
    side, front = side or (lambda y: 0 * y), front or (lambda y: 0 * y)
    f.X, f.Z = (lambda y: X(y) + side(y)), (lambda y: Z(y) + side(y) * .5)
    base = ring(f.X, f.Z)

    def at(th, y, g=0):
        x, h, z = base(th, y, g)
        return x, h, z + front(y) * smooth(-.15, .95, np.cos(th))
    f.at, flat_z = at, f.Z
    f.Z = lambda y: flat_z(y) + front(y)
    return f


def unrolled(s):
    """Medidas do pano aberto, em metros: em volta e para cima no tronco; em volta e ao longo do braço nas mangas."""
    arm = np.abs(s.x) > .165
    return np.where(arm, np.arctan2(s.z, s.y - AY) * .056, np.arctan2(s.x, s.z) * .135), np.where(arm, np.abs(s.x), s.y)


def gingham(color, step=.030, k=.5):
    """Xadrez de toalha: dois riscos que se cruzam."""
    c = rgb(color)

    def marks(s, col):
        a, b = unrolled(s)
        for q in (a, b): col = blend(col, c, k * smooth(.20, .24, np.abs((q / step) % 1 - .5)))
        return col
    return marks


def banded(color, step=.034, wide=.42, first=0.):
    """Listras deitadas no tronco e em volta da manga."""
    c = rgb(color)

    def marks(s, col):
        _, b = unrolled(s)
        return blend(col, c, smooth(wide * .5 + .05, wide * .5 - .05, np.abs(((b - first) / step) % 1 - .5)))
    return marks


def posy(x, y, r, petal, heart='#f7c948', petals=5, spin=0):
    """Máscara de uma florzinha bordada: devolve cor -> cor, com x e y medidos em metros a partir do meio dela."""
    q, a = np.hypot(x, y) / r, np.arctan2(x, y) + spin
    edge = .62 + .38 * np.abs(np.cos(a * petals / 2))
    inside, middle = smooth(edge + .07, edge - .07, q), smooth(.34, .24, q)
    return lambda col: blend(blend(col, rgb(petal), .96 * inside), rgb(heart), middle)


def wicker(base='#c98f4e', strands=26, rows=9, along=lambda s: s.v, across=lambda s: s.u):
    """Vime trançado."""
    b, d, l = tones(base)

    def paint(s):
        v = along(s) * rows
        row = np.floor(v)
        w = np.abs(np.sin(math.pi * (across(s) * strands + .5 * (row % 2)))) ** .7 * np.abs(np.sin(math.pi * v)) ** .6
        col = blend(np.repeat(d[None] * .8, len(w), 0), b * 1.0, smooth(.05, .55, w))
        return shaded(s, blend(col, l, .6 * smooth(.7, 1, w))), np.zeros(len(w))
    return paint


def dusted(color, amount=.5, size=24, seed=0):
    """Pó em cima do pano: farinha clara ou fuligem escura, em manchas."""
    c = rgb(color)
    return lambda s, col: blend(col, c, amount * smooth(.15, .75, noise(s.p + seed, size) * .7 + noise(s.p + seed, size * 3, 4) * .5))


def pin(name, a, b, profile, paint, part, weight, sides=14, **more):
    """Peça torneada entre dois pontos. profile: (distância de 0 a 1, raio)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    P = np.asarray(profile, float)
    r = lambda t: float(np.interp(t, P[:, 0], P[:, 1]))
    up = (0, 0, 1) if abs(unit(b - a)[2]) < .8 else (1, 0, 0)
    ts = np.unique(np.concatenate([P[:, 0], np.linspace(0, 1, 9)]))
    line = np.array([a + (b - a) * t for t in ts])
    tube(name, line, lambda t: r(float(np.interp(t, np.linspace(0, 1, len(ts)), ts))), part, paint, weight, sides=sides, up=up, **{'sharp': 50, **more})


def basket(name, at, rx, rz, y0, y1, part, weight, base='#c98f4e', flare=.82, rim=True, **more):
    """Cesto de vime oval, aberto em cima."""
    R = lambda v: mix(flare, 1, np.asarray(v) ** .8)

    def fn(u, v):
        a = np.asarray(u, float) * TAU
        n = (np.abs(np.cos(a)) ** 2.6 + np.abs(np.sin(a)) ** 2.6) ** (-1 / 2.6)
        return at[0] + rx * R(v) * np.sin(a) * n, mix(y0, y1, v), at[2] + rz * R(v) * np.cos(a) * n
    grid(name, fn, 26, 6, part, wicker(base, 22, 8), weight, solid=.008, **more)
    grid(name + '-fundo', lambda u, v: tuple(mix(p, q, v) for p, q in zip(fn(u, .02 * 0), (at[0], y0, at[2]))), 26, 1, part, wicker(base, 20, 3), weight)
    if rim:
        a = np.linspace(0, 1, 33)
        tube(name + '-borda', np.stack(fn(a, np.ones(33)), 1), .0095, part, wicker(base, 2, 40, lambda s: s.v, lambda s: s.u), weight, sides=8)
    return fn
