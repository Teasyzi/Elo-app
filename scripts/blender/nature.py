# Recanto do Elo: árvores, moitas, flores, pedras e capim (ver scripts/recanto-world.mjs).
#
# blender -b --factory-startup -P scripts/blender/nature.py -- nature <saída sem extensão> [textura] [amostras]
#
# Cada modelo é uma parte, com o pé em (0, 0, 0) e o tamanho de verdade em metros. Os nomes são os do pacote antigo
# (Quaternius), porque o quintal, a fazenda e a Akai Ville procuram por eles. kind 'detail': tronco, pedra, pétala e
# cogumelo, no quadro pintado; kind 'leaf': folhagem (leaves.py), com a cor da estação.
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
import leaves
from elo_kit import PIECES, TAU, blend, curve, grid, mix, noise, rgb, smooth, stage, stud, tube
from leaves import crown, pine, ribbon

NEXT = [0]
MOSS = rgb('#7f9a45')


def model(name):
    """Próximo modelo: cada um fica longe dos outros, para não fazer sombra neles."""
    NEXT[0] += 14
    stage(NEXT[0], 0, 0)
    return name


# ---------- Tintas ----------
def painted(s, col, dark=.34):
    d = col * np.array([dark, dark * .8, dark * 1.05])
    col = blend(blend(col, d, .8 * smooth(.95, .3, s.far)), d * .7, .6 * smooth(.85, .3, s.near))
    return blend(col, np.minimum(col * 1.35 + .05, 1), .6 * s.edge)


def bark(base='#8a5f41', moss=.6, rings=False, groove=26):
    b, light, deep = rgb(base), rgb('#b98a5e'), rgb('#3f2619')

    def paint(s):
        q = s.p * np.array([1, .22, 1]) + .05 * noise(s.p, 3, 4)[:, None]
        g = noise(q, groove) * .65 + noise(q, groove * 2.3, 5) * .35
        col = b * (1 + .1 * noise(s.p, 2.2))[:, None]
        col = blend(blend(col, light, .65 * smooth(.1, .75, g)), deep, .8 * smooth(-.18, -.62, g))
        if rings: col = blend(col, deep, .5 * smooth(.8, 1, np.sin(s.y * 21 + 2 * noise(s.p, 2))))
        m = smooth(.55, 0, s.y + .22 * noise(s.p, 5)) * moss
        col = blend(col, MOSS * (1 + .2 * noise(s.p, 30))[:, None], m * smooth(-.35, .3, noise(s.p, 7, 2)))
        return painted(s, col), np.ones(len(col))
    return paint


def rock(base='#9a97a3', moss=.7):
    b = rgb(base)

    def paint(s):
        col = b * (1 + .09 * noise(s.p, 5) + .06 * noise(s.p, 22, 3) + .2 * s.n[:, 1])[:, None]
        col = col * (1 + np.array([.05, 0, -.06]) * noise(s.p, 2.4, 7)[:, None])
        crack = np.abs(noise(s.p + .06 * noise(s.p, 9)[:, None], 3.1, 11))
        col = blend(col, col * .45, .7 * smooth(.035, .008, crack) * smooth(.0, .4, noise(s.p, 2.1, 13)))
        col = blend(col, MOSS * (1 + .25 * noise(s.p, 40))[:, None], moss * smooth(.35, .8, s.n[:, 1] + .45 * noise(s.p, 6, 9)) * smooth(-.2, .35, noise(s.p, 3.3, 5)))
        return painted(s, col, .4), np.ones(len(col))
    return paint


def petal(base, heart_, tip=None):
    b, h, t = rgb(base), rgb(heart_), rgb(tip or base)

    def paint(s):
        col = blend(np.repeat(b[None], len(s.x), 0), h, smooth(.42, .05, s.v))
        col = blend(col, np.minimum(t * 1.25 + .05, 1), .55 * smooth(.6, 1, s.v))
        return painted(s, col * (1 + .06 * np.sin(s.u * TAU * 15))[:, None], .5), np.ones(len(col))
    return paint


def flat(base, light=.2):
    b = rgb(base)
    return lambda s: (painted(s, b * (1 + light * s.n[:, 1] + .06 * noise(s.p, 14))[:, None], .5), np.ones(len(s.x)))


# ---------- Peças ----------
def trunk(part, path, r0, r1, paint, flare=.55, lobes=5, sides=10, rows=8, seed=0):
    """Tronco com raízes: o pé abre em gomos."""
    P = np.asarray(path, float)
    ts = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    ts = ts / ts[-1]
    cx, cy, cz = [curve(list(zip(ts, P[:, k]))) if np.ptp(P[:, k]) > 1e-6 else (lambda v, q=P[0, k]: np.full_like(np.asarray(v, float), q)) for k in range(3)]

    def fn(u, v):
        a = u * TAU
        foot = np.exp(-v * 8.5)
        r = (r0 + (r1 - r0) * v ** .8) * (1 + flare * foot * (1 + .75 * np.cos(a * lobes + seed)) + .05 * np.sin(a * 3 + v * 7 + seed))
        return cx(v) + np.sin(a) * r, cy(v) - .12 * foot, cz(v) + np.cos(a) * r
    grid('tronco', fn, sides, rows, part, paint, vs=np.concatenate([[0, .05, .12], np.linspace(.22, 1, rows - 2)]), dense=.7, sharp=70)


def limb(part, path, r0, r1, paint):
    tube('galho', path, lambda t: r0 + (r1 - r0) * t, part, paint, sides=6, up=(.3, .1, 1), dense=(.6, .5), sharp=70)


def shade(clumps):
    """Copa só para fazer sombra no tronco."""
    for x, y, z, r, *f in clumps:
        k = (f[0] if f else .86)
        grid('copa', lambda u, v, x=x, y=y, z=z, r=r: (x + np.sin(u * TAU) * np.sin(v * np.pi) * r * .85, y - np.cos(v * np.pi) * r * k * .85, z + np.cos(u * TAU) * np.sin(v * np.pi) * r * .85), 10, 6, 'x', None, vs=np.linspace(.02, .98, 7), kind='ghost')


def tree(name, path, r0, r1, limbs, clumps, slot, seed, size=.95, bark_=None, **more):
    p, paint = model(name), bark_ or bark()
    trunk(p, path, r0, r1, paint, seed=seed)
    for q in limbs: limb(p, q, r1 * .95, r1 * .42, paint)
    shade(clumps)
    crown(p, clumps, slot, seed, size, **more)


def stone(name_, part, at, size, paint, seed, facets=13, flat_=.0, dense=1.0, us=18, rows=11):
    """Pedra lascada: a casca é o lado de dentro de vários planos."""
    r = np.random.default_rng(seed)
    n = leaves.sphere(facets) + r.normal(0, .22, (facets, 3))
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    d = r.uniform(.74, 1.0, facets)
    if flat_: n, d = np.concatenate([n, [[0, 1, 0]]]), np.concatenate([d, [flat_]])

    def fn(u, v):
        a, b = u * TAU, v * np.pi
        q = np.stack(np.broadcast_arrays(np.sin(a) * np.sin(b), -np.cos(b), np.cos(a) * np.sin(b)), -1)
        dots = np.maximum(q @ n.T, 1e-3)
        k = 16.0
        rad = -np.log(np.exp(-k * np.minimum(d / dots, 4)).sum(-1)) / k
        return at[0] + q[..., 0] * rad * size[0], at[1] + np.maximum(q[..., 1] * rad, -.28) * size[1], at[2] + q[..., 2] * rad * size[2]
    grid(name_, fn, us, rows, part, paint, vs=np.linspace(.03, .995, rows + 1), dense=dense, sharp=30)


def stem(part, x, z, high, lean, turn, r=.012, color='#5e8f3c'):
    tip = np.array([x + math.sin(turn) * lean, high, z + math.cos(turn) * lean])
    tube('haste', [(x, -.01, z), (mix(x, tip[0], .35), high * .55, mix(z, tip[2], .35)), tuple(tip)], r, part, flat(color), sides=3, up=(.2, 0, 1), dense=(.5, .4), dup='haste', sharp=90)
    return tip


def tulip(part, at, r, paint, seed):
    """Botão de seis pétalas fechadas."""
    def fn(u, v):
        a = u * TAU
        w = curve([(0, .25), (.3, .95), (.65, 1), (1, .62)])(v) * r * (1 + .07 * np.cos(a * 6))
        return at[0] + np.sin(a) * w, at[1] + v * r * 2.3 + .22 * r * np.cos(a * 3 + seed) * smooth(.5, 1, v), at[2] + np.cos(a) * w
    grid('tulipa', fn, 6, 3, part, paint, dup=f'tulipa{id(paint)}', sharp=80, dense=1.3)


def daisy(part, at, r, petals, paint, seed, turn=0.0, tip=.45, middle=None):
    """Flor aberta: pétalas em volta de um miolo redondo, um pouco inclinada."""
    o = np.array([math.sin(turn) * tip, 1, math.cos(turn) * tip])
    o = o / np.linalg.norm(o)
    a1 = np.cross(o, (0, 0, 1.0))
    a1 /= np.linalg.norm(a1)
    a2 = np.cross(a1, o)

    def fn(u, v):
        a = u * TAU
        w = r * (.18 + v * (.62 + .38 * np.abs(np.cos(a * petals / 2)) ** .5))
        h = r * (.12 + .28 * v - .2 * v * v)
        p = np.asarray(at)[:, None, None] if np.ndim(u) == 2 else np.asarray(at)[:, None]
        q = [p[k] + a2[k] * np.sin(a) * w + a1[k] * np.cos(a) * w + o[k] * h for k in range(3)]
        return q[0], q[1], q[2]
    grid('flor', fn, petals * 2, 1, part, paint, vs=[0, 1], dup=f'flor{petals}{id(paint)}', dense=1.3, sharp=80)
    stud('miolo', np.asarray(at) + o * r * .12, o, r * .34, part, middle or YOLK, h=.7, sides=6, dup='miolo')


YOLK = flat('#f2b32c')


# ---------- Modelos ----------
def trees():
    c = [(0, 3.35, 0, 1.3), (1.05, 2.75, .25, .95), (-1.0, 2.9, .35, 1.0), (.15, 2.8, -1.0, .95), (.2, 2.65, 1.0, .85), (-.15, 4.3, -.1, .95)]
    tree('CommonTree_1', [(0, 0, 0), (.08, .9, .03), (0, 1.8, 0), (.02, 2.7, 0)], .27, .17, [[(0, 1.7, 0), (.45, 2.15, .1), (.85, 2.6, .2)], [(0, 1.85, 0), (-.4, 2.3, .15), (-.8, 2.75, .3)]], c, 0, 1)
    c = [(.75, 3.2, .1, 1.2), (-.85, 2.9, .0, 1.15), (0, 2.85, .9, .95), (.05, 2.9, -.95, 1.0), (-.2, 3.95, .1, 1.05), (1.45, 2.6, -.2, .75)]
    tree('CommonTree_2', [(0, 0, 0), (-.06, .7, .02), (.05, 1.4, 0), (.4, 2.5, 0)], .3, .16, [[(0, 1.3, 0), (-.45, 1.9, 0), (-.8, 2.6, 0)], [(.1, 1.6, 0), (.05, 2.0, .4), (0, 2.6, .8)]], c, 0, 2)
    c = [(0, 2.6, 0, 1.12, 1.0), (.12, 3.75, .05, 1.02, 1.0), (-.08, 4.85, 0, .78, 1.1), (.55, 2.95, .55, .7), (-.6, 3.2, -.3, .72)]
    tree('CommonTree_3', [(0, 0, 0), (.04, 1, 0), (-.03, 2, 0), (0, 3.2, 0)], .22, .12, [], c, 0, 3)
    c = [(0, 3.35, 0, 1.15, .72), (1.25, 3.0, .2, .95, .72), (-1.2, 3.1, .3, 1.0, .72), (.2, 2.95, 1.2, .9, .72), (-.1, 3.05, -1.25, .95, .72), (.15, 3.95, .05, .8, .75)]
    tree('CommonTree_4', [(0, 0, 0), (.16, .6, .02), (-.05, 1.3, .06), (.1, 2.1, 0), (.05, 2.9, 0)], .26, .13, [[(-.02, 1.3, .05), (.5, 1.9, .1), (1.05, 2.65, .2)], [(0, 1.45, 0), (-.5, 2.0, .15), (-1.0, 2.75, .3)], [(.05, 1.8, 0), (0, 2.2, -.5), (-.1, 2.75, -1.0)]], c, 1, 4, bark_=bark('#7d5546', .35, True))
    c = [(0, 2.45, 0, 1.15, .98), (.45, 1.95, .45, .7), (-.5, 2.1, -.2, .72), (.1, 3.25, 0, .7)]
    tree('CommonTree_5', [(0, 0, 0), (.03, .8, 0), (0, 1.9, 0)], .17, .11, [], c, 0, 5, size=.86)
    for name, high, base, wide, tiers, per, seed in (('Pine_1', 5.6, 1.05, 1.75, 6, 11, 1), ('Pine_2', 4.7, .8, 1.85, 5, 12, 2), ('Pine_3', 6.2, 1.0, 1.4, 7, 9, 3)):
        p = model(name)
        trunk(p, [(0, 0, 0), (.02, high * .3, 0), (0, high * .8, 0)], .2, .05, bark('#7a5240', .5, groove=20), .4, sides=8, rows=5, seed=seed)
        grid('saia', lambda u, v: (np.sin(u * TAU) * wide * .7 * (1 - v), base + .1 + v * (high - base), np.cos(u * TAU) * wide * .7 * (1 - v)), 10, 2, 'x', None, kind='ghost')
        pine(p, high, base, wide, tiers, per, seed=seed)
    p = model('Stump')
    trunk(p, [(0, 0, 0), (0, .2, 0), (0, .42, 0)], .24, .21, bark(), .7, rows=4)

    def rings(s):
        r = np.hypot(s.x, s.z) + .006 * noise(s.p, 18)
        col = blend(np.repeat(rgb('#d9ab73')[None], len(r), 0), rgb('#a06a3e'), .55 * smooth(.2, .8, np.sin(r * 190)) + .5 * smooth(.17, .21, r))
        return painted(s, col), np.ones(len(r))
    stud('corte', (0, .4, 0), (0, 1, 0), .225, p, rings, h=.14, sides=14)


def orchard():
    """Pomar: cada árvore tem a copa e, à parte, as frutas (o jogo mostra quando amadurecem). Pé das duas partes em (0, 0, 0)."""
    c = [(0, 1.98, 0, .66, .95), (.5, 1.62, .16, .5), (-.5, 1.56, .18, .52), (.1, 1.5, .52, .48), (-.08, 1.6, -.5, .52)]
    C, R = np.array([q[:3] for q in c]), np.array([q[3] for q in c])

    def skin(base, blush, side=.5):
        b, t = rgb(base), rgb(blush)

        def paint(s):
            col = blend(np.repeat(b[None], len(s.x), 0), t, smooth(1 - side, 1.1, s.v + .25 * noise(s.p, 5)))
            return painted(s, col * (1 + .05 * noise(s.p, 40))[:, None], .5), np.ones(len(col))
        return paint
    GREEN, TWIG = flat('#5f9a3c'), flat('#6b4a2c')

    def fruit(p, at, r, shape, paint, tag, turn):
        prof, high = curve(shape[0]), shape[1]
        grid('fruta', lambda u, v: (at[0] + np.sin(u * TAU) * prof(v) * r, at[1] + (v - 1) * high * r, at[2] + np.cos(u * TAU) * prof(v) * r), 8, 6, p, paint, vs=[.02, .12, .32, .55, .78, .94, .995], dense=1.2, sharp=70, dup='fruta' + tag)
        tube('cabinho', [(at[0], at[1] - .02, at[2]), (at[0], at[1] + .04, at[2]), (at[0] + .01, at[1] + .09, at[2])], .009, p, TWIG, sides=4, up=(0, 0, 1), dense=(.5, .4), dup='cabinho')
        a, q = turn, r * 1.5
        grid('folhinha', lambda u, v: (at[0] + math.sin(a) * v * q + math.cos(a) * (u - .5) * q * .7 * np.sin(np.pi * (.12 + .88 * v)), at[1] + .05 + .03 * np.sin(v * 3), at[2] + math.cos(a) * v * q - math.sin(a) * (u - .5) * q * .7 * np.sin(np.pi * (.12 + .88 * v))), 1, 2, p, GREEN, closed=False, solid=.006, inner=.4, dense=.7, dup='folhinha' + tag)
    ROUND = ([(0, .12), (.12, .62), (.35, .95), (.6, 1), (.82, .78), (.95, .34), (1, .08)], 1.85)
    PEAR = ([(0, .15), (.12, .72), (.32, 1), (.55, .82), (.75, .5), (.92, .36), (1, .08)], 2.5)
    CHERRY = ([(0, .1), (.12, .6), (.35, .95), (.6, 1), (.82, .8), (.95, .4), (1, .1)], 1.8)
    kinds = dict(apple=(0, ROUND, .115, skin('#d8303a', '#f7b04a', .22)), orange=(5, ROUND, .12, skin('#f58a1c', '#ffc05a', .3)), cherry=(1, CHERRY, .062, skin('#a8163a', '#e8506a', .3)), pear=(3, PEAR, .1, skin('#b9c93a', '#f0dc62', .5)))
    for k, (name, (slot, shape, size, paint)) in enumerate(kinds.items()):
        tree('Orchard_' + name, [(0, 0, 0), (.04, .5, .01), (-.02, 1.0, 0), (.02, 1.5, 0)], .17, .1, [[(0, .85, 0), (.22, 1.12, .06), (.42, 1.45, .12)], [(-.01, .95, 0), (-.22, 1.18, .07), (-.42, 1.45, .14)]], c, slot, 30 + k, size=.52)
        p, r = model('Fruits_' + name), np.random.default_rng(40 + k)
        spots = []
        for d in leaves.sphere(34):
            for q, w in zip(C, R):
                at = q + d * np.array([1, .92, 1]) * (w + size * .35)
                if d[1] > .55 or at[1] < 1.2 or any(np.linalg.norm(at - q2) < w2 + size * .3 for q2, w2 in zip(C, R) if q2 is not q): continue
                if all(np.linalg.norm(at - s) > .42 for s in spots): spots.append(at)
        for at in spots[:15]:
            if name != 'cherry': fruit(p, at, size * r.uniform(.92, 1.08), shape, paint, name, r.uniform(0, TAU)); continue
            for s in (-1, 1): fruit(p, at + (s * .055, r.uniform(-.03, .03), s * .02), size, shape, paint, name, r.uniform(0, TAU))


def bushes():
    ball = [(0, .55, 0, .62, .85), (.5, .42, .1, .48), (-.48, .45, .12, .5), (.05, .4, .48, .46), (-.05, .42, -.48, .46)]
    crown(model('Bush_Common'), ball, 3, 11, .62, 'small', 1.25, -.35)
    p = model('Bush_Common_Flowers')
    crown(p, ball, 3, 12, .62, 'small', 1.1, -.35)
    r = np.random.default_rng(4)
    pink, white = petal('#f07fb0', '#c93b78'), petal('#fff3f6', '#f3a9c6')
    for k, d in enumerate(leaves.sphere(40)):
        if d[1] < .05: continue
        c = min(ball, key=lambda b: -np.dot(d, np.array(b[:3]) - (0, .45, 0)))
        at = np.array(c[:3]) + d * np.array([c[3], c[3] * .86, c[3]]) * 1.04
        daisy(p, at, r.uniform(.085, .115), 5, pink if k % 3 else white, k, math.atan2(d[0], d[2]), 1.6 * (1 - d[1]))


def small():
    r = np.random.default_rng(7)
    p = model('Flower_3_Group')  # tulipas
    paints = [petal('#ef4f6d', '#b51f47', '#ff8fa0'), petal('#ffcb45', '#e58a1c', '#ffe68a'), petal('#f59ac4', '#d2558f', '#ffd0e4')]
    for k in range(5):
        a = k * 2.4
        x, z = math.sin(a) * .1 * (k ** .55), math.cos(a) * .1 * (k ** .55)
        tip = stem(p, x, z, r.uniform(.34, .5), r.uniform(.02, .07), a)
        tulip(p, tip, .052, paints[k % 3], k)
        for s in (0, 1): ribbon(p, (x, 0, z), a + s * 2.6 + .6, r.uniform(.1, .16), r.uniform(.2, .3), .05, 'blade', 4, (.4, .95), 3, .5, .6, lambda t: math.sin(math.pi * (.15 + .85 * t)) ** .7)
    p = model('Flower_4_Group')  # margaridas do campo
    paints = [petal('#ffffff', '#f0dfae'), petal('#b98bee', '#7a4bc4', '#dcc2ff'), petal('#ffffff', '#f0dfae'), petal('#ffd85a', '#ee9a26')]
    for k in range(6):
        a = k * 2.4
        x, z = math.sin(a) * .1 * (k ** .6), math.cos(a) * .1 * (k ** .6)
        daisy(p, stem(p, x, z, r.uniform(.24, .46), r.uniform(.02, .08), a, .008), r.uniform(.058, .076), 7, paints[k % 4], k, a, r.uniform(.3, .8))
    for k in range(9): ribbon(p, (0, 0, 0), k * 2.4 + .4, r.uniform(.12, .24), r.uniform(.14, .28), .035, 'blade', 4, (.4, .95), 2, .6, .6, lambda t: 1 - t * .95)
    p = model('Fern_1')
    for k in range(9): ribbon(p, (0, .02, 0), k * 2.39996, r.uniform(.62, .85), r.uniform(.34, .5), .34, 'frond', 4, (.55, 1.02), 4, 1.0, .6, None, .0)
    for k in range(5): ribbon(p, (0, .02, 0), k * 2.39996 + .5, r.uniform(.28, .4), r.uniform(.5, .6), .26, 'frond', 4, (.62, 1.08), 3, .6, .6)
    p = model('Plant_1_Big')  # folhas largas
    broad = lambda t: math.sin(math.pi * (.05 + .95 * t) ** .75) ** .85
    for k in range(13):
        a, q = k * 2.39996, k / 13
        ribbon(p, (0, 0, 0), a, mix(.78, .34, q), mix(.42, 1.0, q), mix(.32, .24, q), 'blade', 3, (.35, 1.05), 5, mix(.85, .3, q), .5, broad, .0)
    p = model('Clover_1')
    for k in range(11):
        a, d = k * 2.39996, .07 * k ** .62
        x, z, s, h = math.sin(a) * d, math.cos(a) * d, r.uniform(.09, .13), r.uniform(.08, .17)
        corner = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], float)
        tilt = r.uniform(-.25, .25, 2)
        leaves.card(p, [(x + cx * s, h + cx * s * tilt[0] + cz * s * tilt[1], z - cz * s) for cx, cz in corner], np.tile([[tilt[0], 1, tilt[1]]], (4, 1)), leaves.place('round', corner[:, 0] * .5 + .5, corner[:, 1] * .5 + .5), r.uniform(.8, 1.05), 4, [(0, 1, 2), (0, 2, 3)], .3)
    for k in range(3): daisy(p, stem(p, .1 * math.sin(k * 2.1 + .5), .1 * math.cos(k * 2.1 + .5), .2, .02, k, .006), .04, 5, paints[0], k, k * 2.0, .4)
    p = model('Mushroom_Common')
    cream = flat('#f6e6cc')

    def cap(at, rad, high):
        dots = leaves.sphere(26)
        red, deep = rgb('#e0453a'), rgb('#9c1f26')

        def paint(s):
            q = np.stack([(s.x - at[0]) / rad, (s.y - at[1]) / high, (s.z - at[2]) / rad], 1)
            q = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6)
            spot = smooth(.955, .972, (q @ dots.T).max(1)) * smooth(.12, .2, q[:, 1])
            col = blend(np.repeat(red[None], len(q), 0), deep, smooth(.5, 0, q[:, 1]))
            col = blend(blend(col, rgb('#ff9a7c'), .4 * smooth(.6, 1, q[:, 1])), rgb('#fff6e6'), spot)
            return painted(s, blend(col, rgb('#ead3b0'), s.v < .1), .5), np.ones(len(q))
        prof = curve([(0, .3), (.1, .9), (.16, 1), (.4, .9), (.7, .58), (1, .02)])
        up = curve([(0, .08), (.1, -.02), (.16, .06), (.4, .5), (.7, .88), (1, 1)])
        return lambda u, v: (at[0] + np.sin(u * TAU) * prof(v) * rad, at[1] + up(v) * high, at[2] + np.cos(u * TAU) * prof(v) * rad), paint
    for x, z, rad, tall in ((0, 0, .13, .2), (.17, .08, .08, .12), (-.13, .12, .065, .085)):
        grid('pe', lambda u, v, x=x, z=z, rad=rad, tall=tall: (x + np.sin(u * TAU) * rad * (.42 - .14 * v), v * tall * 1.08, z + np.cos(u * TAU) * rad * (.42 - .14 * v)), 7, 2, p, cream, dense=.8, sharp=80)
        fn, paint = cap((x, tall, z), rad, rad * .95)
        grid('chapeu', fn, 12, 6, p, paint, vs=[0, .1, .16, .4, .7, 1], dense=1.2, sharp=60)


def rocks():
    for name, seed, size, more in (('Rock_Medium_1', 3, (1.0, .78, .85), [((.95, 0, .35), (.4, .34, .36))]), ('Rock_Medium_2', 8, (1.05, .6, .8), []), ('Rock_Medium_3', 12, (.75, 1.0, .7), [((-.75, 0, .3), (.45, .42, .4)), ((.55, 0, .6), (.3, .25, .3))])):
        p = model(name)
        stone('pedra', p, (0, size[1] * .2, 0), size, rock(), seed)
        for k, (at, s) in enumerate(more): stone('pedrinha', p, (at[0], s[1] * .2, at[2]), s, rock(), seed + k + 20, 11, us=12, rows=7)
    for name, seed, n in (('Pebble_Round_1', 1, 3), ('Pebble_Round_2', 5, 2)):
        p, r = model(name), np.random.default_rng(seed)
        for k in range(n):
            s = r.uniform(.1, .17)
            stone('seixo', p, (math.sin(k * 2.3) * .17, s * .12, math.cos(k * 2.3) * .17), (s, s * .55, s * .85), rock(('#a9a5ad', '#b8ad9f', '#8f93a5')[k], .2), seed + k, 16, us=9, rows=5, dense=1.2)
    path = rock('#b1aab0', .35)
    p = model('RockPath_Round_Wide')
    stone('passo', p, (0, .0, 0), (1.0, .2, .95), path, 4, 12, .55, us=18, rows=9)
    p = model('RockPath_Round_Small_1')
    for k, (x, z, s) in enumerate(((-.05, -.45, .36), (.16, .22, .42), (-.28, .62, .22))): stone('passo', p, (x, 0, z), (s, .16, s * .9), path, 30 + k, 11, .55, us=14, rows=7)


def wild():
    """Capim, taboa e vitória-régia: não existiam no pacote antigo."""
    r = np.random.default_rng(2)
    thin = lambda t: 1 - .92 * t ** 1.4
    for name, n, high in (('Grass_1', 7, .34), ('Grass_2', 5, .22)):
        p = model(name)
        for k in range(n): ribbon(p, (math.sin(k * 2.4) * .04, 0, math.cos(k * 2.4) * .04), k * 2.39996, r.uniform(.05, .22), high * r.uniform(.65, 1.1), .048, 'blade', 4, (.42, 1.05), 2, .12, 1, thin)
    p = model('Reeds')
    for k in range(3): ribbon(p, (math.sin(k * 2.1) * .06, 0, math.cos(k * 2.1) * .06), k * 1.05, .06, 1.15, .42, 'reed', 4, (.55, 1.0), 2, .1, .5)
    for k in range(3):
        tip = stem(p, math.sin(k * 2.2) * .1, math.cos(k * 2.2) * .1, (1.05, .9, .78)[k], .05, k * 2.2, .009, '#8ba34e')
        tube('espiga', [tip - (0, .2, 0), tip, tip + (0, .05, 0)], lambda t: (.03, .036, .012)[round(t * 2)], p, flat('#7a4a26'), sides=6, up=(.2, 0, 1), sharp=80, dup='espiga')
    p = model('Lily')

    def pad(s):
        a, d = np.arctan2(s.x, s.z), np.hypot(s.x, s.z)
        col = blend(np.repeat(rgb('#5fae4a')[None], len(d), 0), rgb('#a9d86a'), .6 * smooth(.9, 1, np.cos(a * 9)) * smooth(.02, .1, d) + .5 * smooth(.25, .29, d))
        return painted(s, col, .6), np.ones(len(d))
    for k, (x, z, s) in enumerate(((0, 0, .3), (.42, .16, .2), (.12, -.42, .17))):
        grid('folha', lambda u, v, x=x, z=z, s=s, k=k: (x + np.sin((u * .9 + .05) * TAU + k) * v * s, .015 + .02 * v ** 6, z + np.cos((u * .9 + .05) * TAU + k) * v * s), 12, 2, p, pad, closed=False, vs=[0.01, .8, 1], solid=.01, inner=.1)
    pink = petal('#f9a6cb', '#ffe9a8', '#ffffff')
    for tier, (q, up, n) in enumerate(((.12, .45, 8), (.085, .9, 7))):
        def bloom(u, v, q=q, up=up, n=n):
            a = u * TAU
            w = q * (.25 + v * (.35 + .65 * np.abs(np.cos(a * n / 2 + tier)) ** .7))
            return np.sin(a) * w, .03 + v * q * up, np.cos(a) * w
        grid('nenufar', bloom, n * 2, 1, p, pink, vs=[0, 1], solid=.004, inner=.5, sharp=90)
    stud('miolo', (0, .05, 0), (0, 1, 0), .035, p, YOLK, h=1, sides=6)


if __name__ == '__main__':
    name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    for make in (trees, orchard, bushes, small, rocks, wild): make()
    # O quadro é um só: o que é miúdo recebe mais textura que tronco e pedra.
    care = dict(CommonTree_1=.5, CommonTree_2=.5, CommonTree_3=.5, CommonTree_4=.5, CommonTree_5=.55, Pine_1=.35, Pine_2=.35, Pine_3=.35, Orchard_apple=.6, Orchard_orange=.6, Orchard_cherry=.6, Orchard_pear=.6, Rock_Medium_1=.6, Rock_Medium_2=.6, Rock_Medium_3=.6, RockPath_Round_Wide=.8, Stump=.8)
    for p in PIECES:
        k = care.get(p['part'], 1.5)
        p['charts'] = [(a * k, b * k) for a, b in p['charts']]
    lum, alpha = leaves.atlas()
    img = np.concatenate([np.repeat(lum[::-1, :, None] ** 2.2, 3, 2), alpha[::-1, :, None]], 2).astype(np.float32)
    elo_kit.save_image(f'{out}-leaf.png', img)
    with open(f'{out}-leaf.json', 'w', encoding='utf-8') as f: json.dump(leaves.CARDS, f)
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest))
