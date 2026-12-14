# Rei e rainha: casaco e vestido de veludo com bordado de ouro, manto com barra de arminho e coroa de pedras.
import math

import numpy as np

from elo_kit import along, blend, grid, rgb, smooth, stud, trim
from paints import gold
from plush_kit import around_neck, roll
from wear_kit import (EMERALD, RUBY, SAPPHIRE, Figure, angle, apart, arminho, bare_legs, boots, border, cape, cord, coronet, couro, cuffs, gem, hands,
                      hoop, layers, lined, over_skirt, pano, pleats, skirt, slippers, trousers, tuck, under)

WINE, RED, GOLD = '#8f1d40', '#c22a3f', '#e0aa3e'


def scrolls(color, y0, high, n, k=.95):
    """Bordado de volutas em fila, numa barra."""
    def marks(s, col):
        a, b = angle(s) / 360 * n % 1 - .5, (s.y - y0) / high - .5
        r, t = np.hypot(a, b * .9), np.arctan2(b, a)
        curl = smooth(.055, .02, np.abs(r - .12 - .045 * (t / math.pi + 1))) * (r < .34) + smooth(.06, .04, r)
        leaf = smooth(.05, .02, np.abs(np.abs(a) - .38 - .10 * np.cos(b * 5))) * (np.abs(b) < .34)
        edge = smooth(.045, .02, np.abs(np.abs(b) - .52))
        return blend(col, rgb(color), k * np.clip(np.maximum(np.maximum(curl, leaf) * (np.abs(b) < .46), edge), 0, 1))
    return marks


def crown(lady=False):
    """Coroa aberta: flores-de-lis, pontas com bolinha e pedras no aro."""
    G = gold()
    n, y, r, tall = 8, 1.452, (.168 if lady else .172), (.098 if lady else .104)
    peak = lambda a: .034 + (tall - .034) * np.maximum(0, np.cos(np.radians(a * n))) ** 1.5 + .022 * np.maximum(0, -np.cos(np.radians(a * n))) ** 6
    rim = coronet('coroa', y, r, peak, G, 1.10, cols=96)
    hoop('coroa-aro', lambda u, v: rim(u, .0 * v + .04 + .02 * v), .5, .016, .008, G, 64, part='over', weight='head')
    hoop('coroa-friso', lambda u, v: (lambda a: (a[0], y + .030 + .01 * (v - .5), a[2]))(rim(u, .30 + 0 * v)), .5, .008, .006, G, 64, part='over', weight='head')
    for k in range(n):
        a = math.radians(k * 360 / n)
        out = np.array([math.sin(a), 0, math.cos(a) * .98])
        stud('coroa-ponta', np.array([0, y + tall + .006, .008]) + out * r * 1.12, (0, 1, 0), .0105, 'over', G, 'head', h=1.5, sides=10)
        gem(np.array([0, y + .058, .008]) + out * r * 1.045, out, .0125 if k else .016, (RUBY, SAPPHIRE, EMERALD, SAPPHIRE)[k % 4], sides=12)
        b = math.radians((k + .5) * 360 / n)
        o2 = np.array([math.sin(b), 0, math.cos(b) * .98])
        stud('coroa-perola', np.array([0, y + .064, .008]) + o2 * r * 1.07, (0, 1, 0), .0085, 'over', pano('#fff7ee', weave=0, shine=.3), 'head', h=1.5, sides=10)
        stud('coroa-conta', np.array([0, y + .017, .008]) + o2 * r * 1.02, o2, .0070, 'over', pano('#fff7ee', weave=0, shine=.3), 'head', h=1, sides=8)


def mantle(y0=.19):
    """Manto real: capa com barra de arminho, gola de arminho e broche."""
    fur = arminho()
    fn = cape('manto', pano(RED, folds=(6, 1.4, 6), depth=.55), y0, 1.04, 76)
    border('manto-arminho', fn, .046, .014, fur, .035, 10, 26, weight='mantle', sway=1)
    roll('gola-arminho', *around_neck(.138, .121, 1.030, .022, 34, .75), lambda u: .031 + .004 * math.cos(u * math.tau), 'body', fur, 'chest', sides=10)


def build(who):
    f = Figure(who)
    G, velvet = gold(), pano(WINE, folds=(9, 3, 9), depth=.4)
    apart('body')
    f.neck()
    if who == 'm':
        coat = f.wrap('casaco', velvet, .535, 1.055, lambda y: .012 + .012 * smooth(.72, .54, y), rows=11, solid=.005, folds=lambda th, y: .005 * np.cos(th * 9 + math.pi) * smooth(.74, .56, y))
        hoop('casaco-barra', coat, .012, .020, .005, G, 56)
        plack = pano('#f6ead2', scrolls(GOLD, .5, .06, 24, .0), folds=(20, 3, 20), depth=.2)
        f.strap('casaco-frente', [(0, .555), (0, 1.02)], .058, .006, plack, .021, 12)
        for k in (1, -1): f.strap('casaco-galao', [(14 * k, .555), (14.5 * k, .74), (14.5 * k, .86), (13.5 * k, 1.02)], .012, .006, G, .0225, 14)
        f.buttons([(0, y) for y in (.965, .915, .865, .70, .65, .60)], .0105, G, .026)
        f.belt(.775, .020, couro('#5d2f1c', lambda s: [s.y - .789, s.y - .761]), .022)
        f.buckle(.775, .030, .025, G, .030)
        f.gem(0, .775, .012, EMERALD, .030)
        f.sleeves(velvet, [(.10, .062), (.18, .060), (.27, .055), (.36, .054), (.405, .056)], .40)
        cuffs('punho-galao', [(.33, .0585), (.35, .0590)], .330, .346, G)
        cuffs('punho', [(.355, .057), (.385, .064), (.412, .062)], .352, .414, arminho(), lip=(.010, .010))
    else:
        f.wrap('corpete', velvet, .735, 1.045, tuck(.009), rows=9)
        f.strap('corpete-frente', [(0, .770), (0, 1.0)], .074, .006, pano('#f6ead2', folds=(20, 3, 20), depth=.2), .0135, 12)
        for k in (1, -1): f.strap('corpete-galao', [(11 * k, .770), (15 * k, .81), (21 * k, .90), (24 * k, 1.0)], .012, .006, G, .0165, 14)
        for k, y in enumerate((.800, .838, .876, .914, .950)):
            w = 12 + 2.2 * k
            for e in (1, -1): f.strap('corpete-laco', [(-w * e, y), (0, y + .014), (w * e, y + .028)], .0065, .004, cord('#c9962f', '#ffe9a0', 7), .018, 10)
        f.belt(.774, .016, G, .019)
        f.gem(0, .774, .014, RUBY, .025)
        f.sleeves(velvet, [(.10, .070), (.16, .073), (.22, .062), (.245, .050)], .25, root=.084)
        cuffs('manga-galao', [(.24, .0525), (.262, .0525)], .240, .262, G)
        sleeve = pano('#fbf1dc', folds=(5, 40, 40), depth=.35)
        cuffs('manga-baixo', [(.25, .047), (.29, .054), (.34, .060), (.385, .050), (.405, .045)], .252, .405, sleeve, rows=6, lip=(0, .004))
        cuffs('punho', [(.398, .050), (.412, .0500)], .398, .414, G, weight=[['LowerArmL', .5], ['WristL', .5]])
    hands(.37)
    mantle(.19 if who == 'm' else .17)
    stud('broche', (0, 1.018, .156), (0, .25, 1), .030, 'body', G, 'chest', h=.45, sides=22)
    gem((0, 1.0205, .166), (0, .25, 1), .0165, SAPPHIRE, 'body', 'chest', sides=16)

    apart('legs')
    if who == 'm':
        trousers(pano('#6d1733', folds=(12, 5, 12), depth=.4))
    else:
        bare_legs(hips=False)
        wide = [(.12, .262), (.30, .238), (.50, .205), (.64, .172), (.73, .145), (.775, .130)]
        half = lambda y: 8 + 20 * np.clip((.778 - y) / .658, 0, 1)
        tint, lit = under(('#f8ecd4', lambda s: smooth(0, -2, np.abs(angle(s)) - half(s.y))))  # embaixo da anágua já é creme
        gown = skirt('vestido', pano(WINE, layers(tint, pleats(18, .6), scrolls(GOLD, .150, .050, 22)), depth=.25, lit=lit), wide, .120, .778, waves=(18, .011), cols=80, rows=9)
        hoop('vestido-barra', gown, .010, .016, .006, G, 80, part='legs', weight='skirt', sway=1)
        # Saia de baixo: aparece na frente, entre dois galões.
        front = over_skirt(gown, lambda v: 8 + 20 * (1 - v), g=.015)
        grid('anagua', front, 22, 9, 'legs', lined(pano('#f8ecd4', scrolls(GOLD, .150, .050, 22), folds=(22, 2, 22), depth=.3)), 'skirt', closed=False, solid=.006, sway=1)
        for e in (.02, .98): trim('anagua-galao', *along(front, np.full(20, e), np.linspace(.01, .985, 20)), .014, .006, 'legs', G, 'skirt', closed=False, sway=1)

    apart('feet')
    if who == 'm':
        hide = couro('#6b3a22', lambda s: [s.y - .262])
        boots(hide, couro('#2f1b14'), .285, extra=lambda fn: (hoop('bota-friso', fn, .93, .022, .006, G, 26, part='feet', weight='boot'), hoop('bota-tira', lambda u, v: fn(u, .08 + .1 * v), .5, .013, .006, G, 24, part='feet', weight='foot')))
    else:
        slippers(pano(WINE, depth=.2, shine=.12), couro('#8a5a1e'), G)

    apart('over')
    crown(who == 'f')
