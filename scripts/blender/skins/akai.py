# Akai Ville: quimono vermelho com arcos de ouro, obi preto e máscara de raposa presa de lado por um cordão.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from paints import gold
from plush_kit import bell, bow, leaf, oval, puff, shaded, unit
from wear_kit import Figure, angle, apart, cord, couro, flower, geta, hoop, pano, skull, tabi
from yukata import kimono, waves

RED, INK, GOLD, CREAM = '#c4283d', '#26222e', '#dda63b', '#fff5e6'


def fox_mask():
    """Máscara de raposa: porcelana branca, orelhas, bigodes vermelhos e guizo."""
    at, n = skull(58, 38, .040)
    n = unit(n + np.array([0, .10, .18]))
    X = unit(np.cross((0, 1, 0), n))
    Y = np.cross(n, X)
    X, Y = X * math.cos(.22) + Y * math.sin(.22), Y * math.cos(.22) - X * math.sin(.22)
    S = .098

    def face(s):
        q = s.p - at
        x, y, side = np.abs(q @ X) / S, q @ Y / S, np.sign(q @ X)
        col = np.repeat(rgb('#fffaf2')[None], len(x), 0)
        ink = lambda color, k: blend(col, rgb(color), k)
        eye = np.hypot((x - .42) * 1.0 + (y - .10) * .55, (y - .10) * 2.6 - (x - .42) * 1.15)
        col = ink('#d23a4c', .95 * smooth(.335, .300, eye))
        col = ink('#241d28', smooth(.215, .185, eye))
        for k, (y0, up) in enumerate(((-.30, .10), (-.44, .0), (-.57, -.10))): col = ink('#d23a4c', smooth(.034, .020, np.abs(y - y0 - up * (x - .3))) * smooth(.26, .32, x) * smooth(.74 - .10 * k, .68 - .10 * k, x))
        col = ink('#d23a4c', smooth(.10, .07, np.hypot(x * 1.25, (y - .56) * .52)) + smooth(.040, .025, np.abs(x - .20 - .10 * (y - .56))) * smooth(.22, .16, np.abs(y - .58)))
        col = ink('#d9a53a', smooth(.055, .035, np.hypot(x, (y - .34) * .7)))
        col = ink('#241d28', smooth(.105, .080, np.hypot(x * .9, (y + .70) * 1.3)))
        return shaded(s, col, .8), np.full(len(x), .18)

    def outline(a):
        x, y = np.sin(a), np.cos(a)
        w = np.where(y > 0, .86 - .10 * y ** 3, .86 - .52 * np.maximum(-y, 0) ** 1.15)
        return x * w * S, y * S * np.where(y > 0, .78, 1.02)
    # A superfície tem focinho: mais alta perto da ponta de baixo.
    def surface(x, y):
        nose = np.exp(-((x / (S * .36)) ** 2 + ((y + S * .58) / (S * .42)) ** 2))
        P = at + X * np.asarray(x)[:, None] + Y * np.asarray(y)[:, None] + n * (nose * S * .34 - .9 * (x * x + y * y) / .30)[:, None]
        return P, np.repeat(n[None], len(x), 0)
    puff('mascara', outline, surface, .020, 'over', face, 'head', seg=44, rings=9)

    def both(s, col):
        return blend(col, rgb('#d23a4c'), smooth(.62, .52, np.abs(np.sin(s.u * TAU))) * (np.cos(s.u * TAU) > 0) * smooth(.80, .70, s.v))
    for k in (1, -1):
        base = at + X * S * .52 * k + Y * S * .60 - n * .006
        leaf('mascara-orelha', [base, base + Y * .030 + X * .006 * k + n * .004, base + Y * .064 + X * .014 * k], n, lambda t: .043 * np.maximum(1 - t ** 1.3, 0) ** .85, pano('#fffaf2', both, weave=0, depth=.1, shine=.15), .011, seg=12, rows=8)
    # Cordão que dá a volta na cabeça e laço com pontas.
    a = np.arange(60) * 6.
    P, N = skull(a, 33 + 6 * np.cos(np.radians(a - 58)), .020)
    trim('cordao', P, N, .015, .011, 'over', cord(RED, '#ff8f8a', 40), 'head')
    end = at - Y * S * .10 + X * S * .88 - n * .010
    for k, drop in ((1, .150), (-1, .118)):
        side = X * .5 + np.array([0, 0, -.35 * k])
        path = np.stack([end + side * .06 * t + np.array([0, -drop * t ** 1.1, 0]) for t in np.linspace(0, 1, 8)])
        tube('cordao-ponta', path, .0062, 'over', cord(RED, '#ff8f8a', 8), 'head', sides=8, up=(1, 0, .3))
        tube('borla', [path[-1] + (0, .004, 0), path[-1] + (0, -.016, 0), path[-1] + (0, -.044, 0)], lambda t: .0075 + .0055 * t, 'over', cord(GOLD, '#fff0b8', 1.2), 'head', sides=10, up=(1, 0, .3))


def build(who):
    f, lady = Figure(who), who == 'f'
    G, black = gold(), pano(INK, depth=.25)
    yarn = pano(GOLD, weave=0, shine=.55, depth=.1)

    def bands(name, fn, v, part, weight):
        n = 76 if part == 'legs' else 30
        us = np.linspace(.006, .994, n) if part == 'legs' else np.linspace(0, 1, n, endpoint=False)
        trim(name + '-ouro', *along(fn, us, np.full(n, v)), .008, .005, part, yarn, weight, closed=part != 'legs', sway=int(part == 'legs'))
    size = .062 if lady else .070

    # Ondas cor de vinho no pano todo; perto das barras elas viram ouro.
    def cloth(arm):
        near = (lambda s: smooth(.200, .300, np.abs(s.x))) if arm else (lambda s: smooth(.430, .250, s.y))
        plain, golden = waves('#8f1830', size, arm), waves('#e8b04a', size, arm, (.92, .52), .060, near)
        return pano(RED, lambda s, col: golden(s, plain(s, col)), folds=(9, 3, 9), depth=.4)
    kimono(f, cloth, black, pano(CREAM, depth=.15), black, hem=.140, trims=bands, sleeve=(.350, .096))
    apart('body')

    def crest(s, col):
        t = angle(s) / 360 * 18 % 1 - .5
        h = (s.y - .770) / .020
        return blend(col, rgb(GOLD), .9 * np.maximum(smooth(.10, .06, np.abs(np.abs(t) * 1.9 + np.abs(h) * .75 - .72)), smooth(.20, .14, np.hypot(t * 1.9, h * .75))) * (np.abs(h) < 1.1))
    obi = pano(INK, crest, folds=(8, 40, 8), depth=.3)
    high = .040 if lady else .030
    f.belt(.770, high, obi, .020)
    for y in (.770 - high + .004, .770 + high - .004): trim('obi-friso', *f.on(np.arange(44) * 360 / 44, np.full(44, y), .022), .009, .006, 'body', yarn, 'spine')
    trim('obi-cordao', *f.on(np.arange(44) * 360 / 44, np.full(44, .770), .0235), .012, .009, 'body', cord(RED, '#ff9a90', 30), 'spine')
    p, n = f.spot(0, .770, .030)
    bell(p + n * .012 + (0, -.006, 0), .017, 'body', 'spine')
    if lady:
        q, m = f.spot(180, .800, .030)
        bow(q + m * .012, .115, INK, 'body', 'spine', tails=True, normal=tuple(m), dots=GOLD)
    else:
        stud('obi-no', *f.spot(180, .774, .026), .034, 'body', obi, 'spine', h=.7, sides=14)
        for th, low in ((171, .630), (192, .660)): f.strap('obi-ponta', [(180, .766), (th, .71), (th, low)], .042, .009, black, .032, 9)
    apart('feet')
    geta(couro('#2c2630', worn=.5), pano(RED, depth=.2))
    tabi(CREAM)
    apart('over')
    fox_mask()
    if lady:
        for az, el, r, c in ((-58, 34, .038, '#d8344c'), (-74, 24, .030, '#fff5e6')): flower(*skull(az, el, .012), r, c, '#f2c76a', spin=az)
