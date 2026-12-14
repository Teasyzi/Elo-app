# Piratas: capitão de casaca azul e tricórnio com caveira; corsária de lenço, corpete de couro e saia de retalhos.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from paints import gold
from plush_kit import leaf, oval, puff, shaded, turn, unit, way
from wear_kit import (Figure, angle, apart, around, back, bare_legs, boots, border, cord, couro, creases, cuffs, eyepatch, hands, hoop, lathe, layers, pano, pleats,
                      skirt, stripes, trousers, tuck, under)

BLUE, DARK, RED, CREAM = '#2c4a80', '#223a68', '#c5303f', '#f6ead2'
PATCH = couro('#2f2a35', worn=.35)


def skull_mark(at, normal, size, part='over', weight='head'):
    """Caveira de pano com ossos cruzados."""
    at, n = np.asarray(at, float), unit(normal)
    X = unit(np.cross((0, 1, 0), n))
    Y = np.cross(n, X)
    bone = pano('#fbf4e4', weave=0, depth=.15)
    for k in (1, -1):
        a, b = at - X * size * 1.15 * k - Y * size * .95, at + X * size * 1.15 * k + Y * size * .35
        tube('osso', np.linspace(a, b, 5), lambda t: (size * .13, size * .10), part, bone, weight, sides=8, up=tuple(n))
        side = unit(np.cross(b - a, n))
        for end in (a, b):
            for e in (1, -1): stud('osso-ponta', end + side * e * size * .13 + n * size * .02, n, size * .17, part, bone, weight, h=.7, sides=10)

    def face(s):
        q = s.p - at
        x, y = np.abs(q @ X) / size, q @ Y / size
        col = np.repeat(rgb('#fbf4e4')[None], len(x), 0)
        ink = np.maximum(smooth(.27, .21, np.hypot(x - .36, (y - .10) * .9)), smooth(.10, .06, np.hypot(x, (y + .22) * .75)))
        ink = np.maximum(ink, smooth(.045, .025, np.abs(x - .16)) * smooth(-.40, -.46, y))
        return shaded(s, blend(col, rgb('#2a2230'), ink)), np.zeros(len(x))

    def outline(a):
        x, y = np.sin(a), np.cos(a)
        return x * np.where(y > -.25, 1, mix(1, .62, smooth(-.25, -.45, y))) * size * .86, y * size * .80
    puff('caveira', outline, lambda x, y: (at + X * x[:, None] + Y * y[:, None], np.repeat(n[None], len(x), 0)), size * .42, part, face, weight, seg=34, rings=5)


def tricorn():
    black, G = couro('#37323f', worn=.25, shine=.08), gold()
    lathe('chapeu-copa', [(.205, 1.392), (.222, 1.398), (.226, 1.430), (.214, 1.490), (.180, 1.545), (.110, 1.572), (.0005, 1.580)], black, back(), .98, 36)

    def brim(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a = u * TAU
        t = np.abs(np.sin(1.5 * (a - math.pi))) ** .75  # 0 nos bicos, 1 no meio das abas viradas
        out, up = mix(.385, .268, t), mix(.052, .178, t)
        r = .212 + (out - .212) * np.sin(v * math.pi / 2) ** mix(1, .55, t)
        z = r * .98 * np.cos(a)
        return r * np.sin(a), 1.404 + up * v ** mix(1.3, 1.15, t) - .020 * np.sin(v * math.pi) * t - .020 * smooth(.02, .16, z) * (1 - .7 * v), .008 + np.where(z < 0, z * 1.10, z)
    grid('chapeu-aba', brim, 72, 7, 'over', black, 'head', solid=.010)
    hoop('chapeu-galao', brim, .975, .020, .008, G, 96, part='over', weight='head')
    hoop('chapeu-galao', lambda u, v: brim(-np.asarray(u, float), v), .975, .020, .008, G, 96, part='over', weight='head', lift=.010)
    p, n = along(brim, [0.], [.60])
    skull_mark(p[0] + n[0] * .010 + (0, .006, 0), n[0], .050)

    def barbs(s, col):
        col = blend(col, rgb('#ff9d8a'), .5 * smooth(.2, .9, np.sin(s.v * 60 + np.abs(np.sin(s.u * TAU)) * 5)))
        return blend(col, rgb('#ffd0b8'), .6 * smooth(.10, .04, np.abs(np.sin(s.u * TAU))))
    for dx, dz, up, w in ((0, 0, .17, .042), (.02, -.05, .13, .034)):
        pts = [(.214, 1.470, -.02), (.262, 1.560, -.06 + dz * .4), (.262 + dx, 1.480 + up, -.15 + dz), (.215 + dx, 1.455 + up, -.26 + dz), (.185 + dx, 1.400 + up, -.31 + dz)]
        leaf('pluma', pts, (1, .15, .1), lambda t, w=w: w * np.sin(np.clip(t * .93 + .07, 0, 1) * math.pi) ** .6, pano(RED, barbs, weave=0, depth=.3), .012, seg=12, rows=12)


def bucket_boots(color, cuff):
    """Botas de cano virado."""
    G = gold()

    def extra(fn):
        def fold(u, v):
            x, y, z = fn(u, .95)
            return np.maximum(x + (x - .080) * (.10 + .16 * v), .006), mix(.232, .318, v) + .006 * np.sin(u * TAU * 2) + 0 * y, z * (1.10 + .16 * v)
        grid('bota-virada', fold, 22, 3, 'feet', couro(cuff, lambda s: [s.y - .244]), 'boot', solid=.006)
        hoop('bota-tira', fn, .22, .018, .007, couro(cuff), 24, part='feet', weight='boot')
        stud('bota-fivela', *(q[0] for q in along(fn, [.06], [.22])), .015, 'feet', G, 'boot', h=.4, sides=12)
    boots(couro(color), couro('#1d1518'), .300, extra=extra)


def captain(f):
    G = gold()
    coat, cream, facing = pano(BLUE, folds=(9, 3, 9), depth=.45), pano(CREAM, folds=(12, 12, 12), depth=.4), pano(DARK, depth=.35)
    apart('body')
    f.skin(.98)
    f.wrap('camisa', cream, .70, lambda a: 1.074 - .070 * np.exp(-(a / 15) ** 2), .004, rows=8, folds=lambda th, y: .003 * np.cos(th * 18))
    for k in range(5):  # babado da camisa
        at, _ = f.spot(0, .985 - k * .034, .010)

        def frill(u, v, at=at, k=k):
            u, v = np.broadcast_arrays(np.asarray(u, float) - .5, 1 - np.asarray(v, float))
            return at[0] + u * (.062 - .006 * k), at[1] - .040 * v, at[2] + .012 * v + .006 * np.cos(u * 22) * (.1 + v)
        grid('babado', frill, 14, 2, 'body', cream, 'chest', closed=False, solid=.004)
    for k in (1, -1): f.strap('camisa-gola', [(174 * k, 1.085), (90 * k, 1.078), (44 * k, 1.060), (12 * k, 1.005)], .026, .007, cream, .008, 18)

    gap = lambda y: mix(30, 17, smooth(.60, .80, y)) + 10 * smooth(.95, 1.06, y)
    loose = lambda y: .024 + .030 * smooth(.76, .46, y)
    top = f.wrap('casaca', coat, .455, 1.066, loose, gap=gap, rows=13, cols=44, solid=.007, folds=lambda th, y: .007 * np.cos(th * 9) * smooth(.74, .50, y))
    border('casaca-galao', top, .018, .006, G, .016, 18, 40)
    for y in (.985, .930, .875, .690, .635, .580):
        for k in (1, -1): f.buttons([(k * (gap(y) + 9), y)], .0115, G, .003 + float(loose(y)))
    for k in (1, -1): f.strap('casaca-lapela', [(181 * k, 1.078), (95 * k, 1.074), (58 * k, 1.050), (41 * k, .985)], .036, .008, facing, .027, 18)
    f.belt(.790, .027, pano(RED, creases(3, .5, 'v'), folds=(8, 40, 8), depth=.35), .009)
    f.belt(.752, .017, couro('#4b2c1c', lambda s: [s.y - .764, s.y - .740]), .011)
    f.buckle(.752, .032, .026, G, .020)
    f.sleeves(coat, [(.10, .066), (.18, .062), (.26, .058), (.33, .060)], .335)
    cuffs('canhao', [(.315, .062), (.345, .070), (.385, .072)], .318, .385, facing, trims=(G, .013, .006), lip=(.008, .012), weight=[['LowerArmL', 1]])
    fn = around(lambda x: .0715, .318, .385)
    mirrored(lambda: [stud('canhao-botao', *(q[0] for q in along(fn, [a], [.5])), .010, 'body', G, [['LowerArmL', 1]], sides=10) for a in (.16, .25, .34)])
    cuffs('punho-babado', [(.38, .046), (.415, .056)], .378, .418, cream, rows=3, lip=(0, .008), weight=[['LowerArmL', .6], ['WristL', .4]])
    hands(.38)

    apart('legs')
    trousers(pano('#6b4a33', folds=(12, 5, 12), depth=.45), [(.09, .0465), (.16, .054), (.24, .064), (.30, .076), (.40, .080), (.5, .078), (.60, .072), (.66, .064)])
    apart('feet')
    bucket_boots('#3a2b2b', '#5b3f35')
    apart('over')
    tricorn()
    eyepatch(PATCH)


def bandana():
    """Lenço de bolinhas amarrado atrás."""
    def dots(s, col):
        a, b = np.arctan2(s.x, s.z) * .24 / .052, s.v * .42 / .046
        row = np.floor(b)
        return blend(col, rgb('#fff6e6'), .95 * smooth(.0095, .0080, np.hypot(((a + .5 * (row % 2)) % 1 - .5) * .052 * np.hypot(s.x, s.z) / .24, (b % 1 - .5) * .046)) * (s.v < .86))
    cloth = pano(RED, dots, folds=(10, 10, 10), depth=.4)
    lower = lambda x, y, z: (x, y - .055 * smooth(.10, -.22, z) * smooth(1.56, 1.40, y) + .012 * smooth(0, .2, z) * smooth(1.5, 1.4, y), np.where(z < 0, z * 1.17, z))
    fn = lathe('lenco', [(.240, 1.372), (.2525, 1.374), (.258, 1.400), (.257, 1.450), (.236, 1.510), (.186, 1.560), (.105, 1.588), (.0005, 1.597)], cloth, lower, .98, 44)
    hoop('lenco-barra', fn, .145, .026, .008, pano('#a3202f', creases(2, .4, 'v'), depth=.3), 60, part='over', weight='head')
    knot, out = np.array([-.212, 1.372, -.160]), unit((-.8, 0, -.6))
    stud('lenco-no', knot, out, .032, 'over', cloth, 'head', h=.9, sides=14)
    for drop, aside in ((.150, .5), (.190, -.35), (.085, 1.5)):
        side = unit(out * .7 + np.array([-.6, 0, .8]) * aside * .5)
        path = way([knot, knot + side * .045 + (0, -.012, 0), knot + side * .070 + (0, -drop * .55, 0), knot + side * .080 + (0, -drop, 0)])
        tube('lenco-ponta', path(np.linspace(0, 1, 9)), lambda t: (.011 + .026 * t, .005), 'over', cloth, 'head', sides=10, up=tuple(np.cross(side, (0, 1, 0)) + side * .4))


def corsair(f):
    G, cream = gold(), pano(CREAM, folds=(14, 10, 14), depth=.4)
    hide = couro('#6d4228', lambda s: [np.abs(angle(s)) - 62, np.abs(angle(s)) - 118])
    apart('body')
    f.skin(.92)
    f.bare_arms()
    blouse = f.wrap('blusa', cream, .90, lambda a: 1.000 - .010 * np.cos(np.radians(a * 2)), .010, rows=5, folds=lambda th, y: .0035 * np.cos(th * 22))

    def frill(u, v):
        x, y, z = blouse(u, .99)
        k = 1 + (.17 + .035 * np.cos(np.asarray(u) * TAU * 20)) * (1 - v)
        return x * k, y - .052 * (1 - v), z * k
    grid('blusa-babado', frill, 100, 3, 'body', cream, 'plush', solid=.005)
    hoop('blusa-fita', blouse, .975, .014, .007, pano(RED, depth=.2), 60)
    f.wrap('corpete', hide, .735, lambda a: .930 + .030 * np.exp(-((np.abs(a) - 34) / 18) ** 2) - .020 * np.exp(-(a / 14) ** 2), tuck(.016), rows=8, gap=lambda y: 6 + 4 * smooth(.78, .93, y), solid=.005)
    f.strap('corpete-fundo', [(0, .78), (0, .92)], .050, .003, cream, .008, 8)
    lace = cord('#e0b878', '#fff1d0', 6)
    for y in (.800, .834, .868):
        for e in (1, -1):
            f.strap('corpete-cadarco', [(-13 * e, y), (0, y + .016), (13 * e, y + .032)], .0072, .006, lace, .020, 8)
            f.buttons([(14.5 * e, y)], .0060, G, .0175)
    sash = pano('#2f6d73', creases(3, .5, 'v'), folds=(8, 40, 8), depth=.35)
    f.belt(.768, .024, sash, .022)
    for th, low in ((-52, .600), (-66, .640)): f.strap('faixa-ponta', [(-56, .760), (th - 2, .70), (th - 4, low)], .042, .008, sash, .034, 10)
    stud('faixa-no', *f.spot(-56, .768, .026), .026, 'body', sash, 'spine', h=.8, sides=14)
    for a in range(-30, 61, 15): stud('moeda', *f.spot(a, .752, .028), .0120, 'body', G, 'spine', h=.3, sides=14)
    cuffs('manga', [(.17, .052), (.20, .074), (.26, .084), (.31, .074), (.345, .050)], .170, .345, cream, rows=9, lip=(.010, .006), weight='arm')
    cuffs('manga-fita', [(.33, .056), (.36, .056)], .334, .350, pano(RED, depth=.2), weight=[['LowerArmL', 1]])
    cuffs('manga-babado', [(.35, .050), (.385, .062)], .348, .386, cream, rows=3, lip=(0, .010), weight=[['LowerArmL', 1]])
    a = np.linspace(-95, 95, 26)
    trim('colar', *f.on(a, 1.052 - .075 * np.cos(np.radians(a)) ** 2, .004), .006, .006, 'body', cord('#d9a53a', '#ffe9a0', 14), 'chest', closed=False)

    apart('legs')
    bare_legs(hips=False)
    wide = [(.24, .228), (.40, .208), (.56, .182), (.68, .156), (.775, .130)]
    hem = lambda d: .030 * np.abs((d / 18) % 2 - 1) + .012 * np.sin(np.radians(d * 5))
    tint, lit = under((RED, lambda s: smooth(.352, .360, s.y - hem(angle(s)))))  # o que a saia cobre já é vermelho
    skirt('anagua', pano(CREAM, layers(tint, pleats(22, .6), stripes((.290, .006, RED), (.312, .003, RED))), depth=.25, lit=lit), wide, .250, .72, waves=(22, .010), cols=88, rows=5)

    def patches(s, col):
        for th, y, c in ((28, .47, '#8e2130'), (-70, .55, '#dd7a3c'), (120, .50, '#8e2130'), (-150, .46, '#dd7a3c')):
            a, b = np.radians(np.abs((angle(s) - th + 180) % 360 - 180)) * .20, np.abs(s.y - y)
            d = np.maximum(a, b)
            col = blend(blend(col, rgb(c), .9 * smooth(.036, .034, d)), rgb(CREAM), .95 * smooth(.0030, .0018, np.abs(d - .030)) * (np.sin((a + b) * 900) > -.2))
        return col
    over = skirt('saia', pano(RED, layers(pleats(22, .55), patches), depth=.3), [(y, r + .014 * float(smooth(.78, .62, y))) for y, r in wide], .345, .778, waves=(22, .011),
                 cols=88, rows=7, hem=hem)
    hoop('saia-barra', over, .012, .010, .005, pano('#8e2130', depth=.2), 110, part='legs', weight='skirt', sway=1)
    apart('feet')
    bucket_boots('#5a3825', '#7d5236')

    apart('over')
    bandana()
    eyepatch(PATCH)
    a = turn(20) * TAU
    out = np.stack([0 * a, np.cos(a), np.sin(a)], 1)
    mirrored(lambda: trim('brinco', np.array([.236, 1.172, .030]) + out * .026, out, .0085, .0055, 'over', G, 'head'))


def build(who):
    (captain if who == 'm' else corsair)(Figure(who))
