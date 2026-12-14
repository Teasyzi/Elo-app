# Viking: capacete de chifres, gola de pele, túnica bordada, braçadeiras de couro e botas de pele.
import math

import numpy as np

from elo_kit import along, blend, mirrored, noise, rgb, smooth, stud, trim, tube
from paints import gold, steel
from plush_kit import around_neck, fluffs, horny, roll, shaded, tail, turn, unit
from wear_kit import Figure, angle, apart, back, boots, cape, cord, couro, cuffs, hands, hoop, lathe, pano, trousers

HIDE, GOLD = '#7a4a2b', '#dda53a'


def pelt(base='#8a705a', light='#d8c3a5'):
    """Pele de lobo: mechas compridas, claras na ponta."""
    b, l = rgb(base), rgb(light)

    def paint(s):
        t = noise(s.p, (75, 24, 75), 2) * .6 + noise(s.p, (190, 60, 190), 5) * .4
        col = blend(np.repeat(b[None], len(s.x), 0), l, .85 * smooth(-.1, .55, t + .35 * (s.v - .5)))
        return shaded(s, blend(col, b * .38, .7 * smooth(-.1, -.6, t)), .9), np.zeros(len(col))
    return paint


def knots(color, y0, high, n):
    """Trança nórdica: duas ondas que se cruzam, uma passando por cima da outra."""
    def marks(s, col):
        a, b = angle(s) / 360 * n * math.tau, ((s.y - y0) / high - .5) * 2
        for k in (0, 1):
            w = .55 * np.sin(a + k * math.pi)
            over = np.cos(a + k * math.pi) > 0
            col = blend(col, rgb('#3d1d16'), .8 * smooth(.40, .30, np.abs(b - w)) * np.where(over, 1, .4) * (np.abs(b) < 1.1))
            col = blend(col, rgb(color), smooth(.26, .19, np.abs(b - w)) * (np.abs(b) < 1.1))
        return blend(col, rgb(color), smooth(.10, .05, np.abs(np.abs(b) - 1.22)))
    return marks


def build():
    f, G, S = Figure('m'), gold(), steel()
    hide, dark = couro(HIDE, lambda s: [s.y - .790, s.y - .756]), couro('#4a2a1a')
    apart('body')
    f.neck()
    tunic = f.wrap('tunica', pano('#9a5a34', knots(GOLD, .585, .042, 9), folds=(10, 3, 10), depth=.45), .555, 1.055, lambda y: .010 + .022 * smooth(.74, .58, y), rows=11, solid=.005, folds=lambda th, y: .005 * np.cos(th * 11) * smooth(.74, .56, y))
    hoop('tunica-barra', tunic, .012, .014, .006, couro('#4a2a1a'), 60)
    # Colete de couro com tachas.
    f.wrap('colete', couro('#5d3722', lambda s: [np.abs(angle(s)) - 400]), .785, lambda a: 1.030 - .050 * np.exp(-((np.abs(a) - 80) / 22) ** 2), .018, rows=7, gap=lambda y: 9 + 5 * smooth(.8, 1.0, y), solid=.006)
    for y in (.83, .875, .92, .965):
        for k in (1, -1): f.buttons([(17 * k, y), (34 * k, y), (51 * k, y)], .0072, G, .0185)
    for k, y in enumerate((.825, .870, .915)):
        for e in (1, -1): f.strap('colete-cadarco', [(-13 * e, y), (0, y + .018), (13 * e, y + .036)], .0070, .005, cord('#d9b98a', '#fff1d0', 5), .020, 8)
    f.belt(.773, .025, hide, .024)
    stud('fivela-redonda', *f.spot(0, .773, .030), .036, 'body', G, 'spine', h=.28, sides=26)
    stud('fivela-miolo', *f.spot(0, .773, .039), .020, 'body', S, 'spine', h=.5, sides=18)
    for a in range(45, 316, 30): f.buttons([(a, .773)], .0082, S, .030)
    blue = pano('#3d638f', folds=(6, 30, 30), depth=.45)
    f.sleeves(blue, [(.10, .062), (.18, .060), (.26, .057), (.31, .052)], .315, root=.066)
    cuffs('bracadeira', [(.295, .0535), (.34, .0520), (.405, .0475)], .297, .408, couro(HIDE, lambda s: [np.abs(s.x) - .308, np.abs(s.x) - .397]), rows=4, weight=[['LowerArmL', 1]])
    for x in (.325, .352, .379): cuffs('bracadeira-tira', [(.29, .0585), (.41, .0515)], x - .006, x + .006, dark, rows=1, weight=[['LowerArmL', 1]], lip=(.003, .003))
    hands(.385)

    # Gola de pele em dois andares de mechas e capa presa nos ombros.
    cape('capa', pano('#6b4634', folds=(7, 1.6, 7), depth=.5), .30, 1.03, 72, .98)
    fur = pelt()
    roll('gola-pele', *around_neck(.146, .128, 1.028, .014, 34, .8), .036, 'body', fur, 'chest', sides=9)
    locks = []
    for k in range(26):
        a = math.radians(k * 360 / 26 + (k % 2) * 4)
        low = k % 2
        p = np.array([(.166 + .006 * low) * math.sin(a), 1.022 - .012 * math.cos(a) - .010 * low, (.146 + .006 * low) * math.cos(a) + .006])
        locks.append((p, unit((math.sin(a) * .8, -.75, math.cos(a) * .8)), .046 + .008 * low, .019))
    fluffs('mecha', locks, fur, 'body', 'chest')
    for k in (1, -1):
        stud('broche', (.066 * k, 1.016, .160), (.25 * k, .25, 1), .023, 'body', G, 'chest', h=.4, sides=20)
        stud('broche-miolo', (.067 * k, 1.018, .168), (.25 * k, .25, 1), .011, 'body', S, 'chest', h=.7, sides=12)
    tube('corrente', [(.066 * t, 1.004 - .022 * (1 - t * t), .170 + .006 * (1 - t * t)) for t in np.linspace(-1, 1, 12)], .0052, 'body', cord('#d9a53a', '#ffe9a0', 6), 'chest', sides=7)

    apart('legs')
    trousers(pano('#453a3a', folds=(12, 5, 12), depth=.45), [(.09, .0465), (.16, .054), (.24, .063), (.35, .070), (.5, .073), (.60, .071), (.66, .064)])
    apart('feet')

    def wraps(fn):
        t = np.linspace(0, 1, 40)
        for k in (1, -1): trim('bota-tira', *along(fn, (k * t * 1.5) % 1 if k > 0 else (-t * 1.5) % 1, .10 + t * .62), .011, .006, 'feet', dark, 'boot', closed=False)
        P, N = along(fn, turn(26), np.full(26, .86))
        P = np.column_stack([np.maximum(P[:, 0], .026), P[:, 1:]])  # cada pele fica do lado da sua perna
        roll('bota-pele', P, N, .021, 'feet', fur, 'boot', sides=8)
        fluffs('bota-mecha', [(p + n * .010 * (p[0] > .04), unit(n * (.5 if p[0] > .04 else 0) + (0, -1, 0)), .036, .014) for p, n in zip(P[::2], N[::2])], fur, 'feet', 'boot')
    boots(couro('#6b4530'), dark, .290, extra=wraps)

    apart('over')
    dome = lathe('capacete', [(.214, 1.372), (.234, 1.380), (.239, 1.415), (.234, 1.470), (.209, 1.535), (.160, 1.586), (.085, 1.618), (.0005, 1.628)], S, back(), .98, 40)
    hoop('capacete-aro', dome, .125, .054, .010, G, 60, part='over', weight='head')
    for k in range(18):
        p, n = along(dome, [(k + .5) / 18], [.125])
        stud('capacete-rebite', p[0] + n[0] * .009, n[0], .0085, 'over', S, 'head', sides=8)
    for u in (0, .5): trim('capacete-crista', *along(dome, np.full(18, u), np.linspace(.16, .995, 18)), .036, .011, 'over', G, 'head', closed=False)
    for u in (.25, .75): trim('capacete-crista', *along(dome, np.full(16, u), np.linspace(.16, .96, 16)), .022, .008, 'over', G, 'head', closed=False)

    def horn():
        path = [(.205, 1.462, .008), (.262, 1.478, .012), (.322, 1.520, .018), (.352, 1.590, .020), (.345, 1.668, .012), (.318, 1.725, 0)]
        tail(path, lambda t: .046 * (1 - t) ** .72 + .0035, horny('#f3e3c2', '#8f6a42', '#fffaf0', 8), 'chifre', 14, 15, 'over', 'head', 0, up=(0, 0, 1))
        for t, r in ((.02, .052), (.14, .047)):
            at = np.array([.205, 1.462, .008]) + np.array([.065, .016, .004]) * t * 2.4
            d = unit((.95, .30 + t, .05))
            X, Y = unit(np.cross(d, (0, 0, 1))), np.array([0, 0, 1.])
            a = turn(22) * math.tau
            out = np.cos(a)[:, None] * X + np.sin(a)[:, None] * Y
            trim('chifre-aro', at + out * r, out, .016, .009, 'over', G, 'head')
    mirrored(horn)
