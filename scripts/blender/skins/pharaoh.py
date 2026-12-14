# Egito antigo: nemes listrado com a serpente, colar largo de contas, linho pregueado e avental de ouro.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim
from paints import gold
from plush_kit import C, dome, shaded, tail, unit
from wear_kit import (BARE_R, SAPPHIRE, TURQUOISE, Figure, angle, apart, bare_legs, border, couro, cuffs, feet, gem, hoop, layers, leg_at, lined, over_foot, over_skirt, pano, pleats,
                      sandal_sole, shoe_at, skirt, under)

BLUE, GOLD, TEAL, LINEN = '#2453a6', '#e6ad35', '#1f9f9c', '#fbf6ea'
EDGE = curve([(0, 33), (35, 35), (70, 41), (95, 45), (120, 52), (145, 66), (180, 84)])  # abertura do rosto, em graus, da testa ao queixo


def band(base, stripe, where, shine=.0):
    """Pano de listras largas. where(s): posição em listras."""
    a, b = rgb(base), rgb(stripe)

    def paint(s):
        w = where(s) % 1
        k = smooth(.28, .24, np.abs(w - .5))
        col = blend(np.repeat(a[None], len(w), 0), b, k)
        col = blend(col, col * .55, .55 * smooth(.04, .01, np.abs(np.abs(w - .5) - .26)))
        return shaded(s, blend(col, np.minimum(col * 1.25 + .04, 1), .35 * smooth(.2, 1, s.n[:, 1]))), np.maximum(.75 * k, shine)
    return paint


def collar(f, color, drops=True):
    """Colar largo: fileiras de contas de ouro, azul, coral e turquesa."""
    R = curve([(0, .086), (.35, .140), (.7, .184), (1, .205)])
    Y = curve([(0, 1.076), (.35, 1.052), (.7, 1.010), (1, .968)])

    def fn(u, v):
        a = np.asarray(u, float) * TAU
        out = 1 - np.asarray(v, float)
        flat = mix(1.0, .80, smooth(.1, 1, out))
        return R(out) * np.sin(a) * 1.0, Y(out) - .016 * np.cos(a) * out, R(out) * flat * np.cos(a)
    rows = [('#e6ad35', 1.0), (color, .84), ('#e6ad35', .70), ('#d9523f', .58), ('#f6efdc', .46), (TEAL, .34), ('#e6ad35', .20)]

    def beads(s):
        d, t = 1 - s.v, s.u
        col, m = np.repeat(rgb(GOLD)[None], len(d), 0), np.full(len(d), .9)
        for k, (c, end) in enumerate(rows):
            start = rows[k + 1][1] if k + 1 < len(rows) else 0
            on = (d <= end) & (d > start)
            n = 46 if k % 2 else 64
            x, y = (t * n + .5 * (k % 2)) % 1 - .5, (d - (start + end) / 2) / max(end - start, .01)
            bead = smooth(.46, .34, np.abs(x)) * smooth(.48, .38, np.abs(y))
            base = blend(np.repeat((rgb(c) * .42)[None], len(d), 0), rgb(c) * 1.0, bead)
            base = blend(base, np.minimum(rgb(c) * 1.5 + .12, 1), .75 * bead * smooth(.20, .05, np.hypot(x + .12, y - .18)))
            col, m = np.where(on[:, None], base, col), np.where(on, .85 if c == GOLD else .30, m)
        return shaded(s, col, .8), m
    grid('colar', fn, 44, 7, 'body', beads, 'torso', solid=.008)
    hoop('colar-friso', fn, .015, .014, .008, gold(), 56, weight='torso')
    hoop('colar-friso', fn, .97, .011, .007, gold(), 44, weight='chest')
    if drops:
        us = (np.arange(-7, 8) * 8.5 / 360) % 1
        P, N = along(fn, us, np.full(15, .02))
        for k, (p, n) in enumerate(zip(P, N)): stud('colar-gota', p + (0, -.014, 0) + n * .004, unit(n + (0, -.25, 0)), .0098, 'body', gold() if k % 2 else pano(color, weave=0, shine=.35), 'chest', h=.8, sides=10)


def nemes(color, accent):
    """Nemes: pano listrado que desce pelos ombros, testeira de ouro e a serpente."""
    G = gold()

    wide = curve([(1.064, .09), (1.085, .205), (1.12, .268), (1.18, .296), (1.26, .292), (1.34, .276), (1.42, .242), (1.48, .186), (1.52, .112), (1.5375, .0)])
    back_ = curve([(1.064, .07), (1.085, .150), (1.12, .205), (1.18, .238), (1.26, .252), (1.34, .250), (1.42, .226), (1.48, .176), (1.52, .108), (1.5375, .0)])
    front = curve([(1.064, .07), (1.085, .150), (1.12, .200), (1.18, .230), (1.26, .250), (1.34, .256), (1.42, .238), (1.48, .186), (1.52, .112), (1.5375, .0)])

    def shell(u, v):  # alto achatado em cima e aberto nos lados, como o pano de verdade
        a = u * TAU
        w = mix(np.radians(EDGE(np.abs(np.degrees((a + math.pi) % TAU - math.pi)))), math.pi, v)
        x, y, z = dome((np.sin(w) * np.sin(a), np.sin(w) * np.cos(a), np.cos(w)))
        up = (y - C[1]) / np.where(y > C[1], .288, .236)
        k = np.maximum(1 - np.abs(up) ** 2.12, 1e-6) ** (1 / 2.12)
        y = C[1] + up * .2365
        return x / .288 / k * wide(y), y, z / .280 / k * np.where(z < 0, back_(y), front(y))
    cloth = band(color, GOLD, lambda s: s.y / .040 + .9 * np.abs(s.x))
    grid('nemes', shell, 46, 0, 'over', cloth, 'head', vs=[0, .05, .11, .18, .25, .32, .39, .46, .53, .60, .68, .76, .84, .92, 1], lip=(.010, 0), lip_depth=.030)
    arc = np.linspace(-118, 118, 40)
    P, N = along(shell, (arc / 360) % 1, np.full(40, .030))
    trim('nemes-testeira', P, N, .036, .011, 'over', G, 'head', closed=False)

    def lappet():  # as duas pontas que caem na frente dos ombros
        def fn(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            y = mix(.955, 1.235, v)
            x = mix(mix(.074, .176, v ** 1.5), mix(.186, .276, v), u)
            return x, y, .140 + .050 * smooth(1.0, 1.18, y) - .080 * smooth(.3, 1, u) * smooth(1.02, 1.20, y) - .022 * u ** 2 - .030 * smooth(1.18, 1.235, y)
        grid('nemes-ponta', fn, 8, 10, 'over', band(color, GOLD, lambda s: s.y / .026), 'veil', closed=False, solid=.012)
        trim('nemes-ponta-barra', *along(fn, np.linspace(.04, .96, 10), np.full(10, .025)), .018, .008, 'over', G, 'veil', closed=False)
    mirrored(lappet)

    # Trança de pano nas costas, com anéis.
    tail([(0, 1.150, -.140), (0, 1.085, -.176), (0, 1.010, -.170), (0, .920, -.164), (0, .830, -.166)], lambda t: (.060 - .026 * t, .028 - .008 * t), band(color, GOLD, lambda s: s.y / .030), 'nemes-tranca', 14, 12, 'over', 'veil', 0)

    # Serpente: corpo em S, capelo aberto e cabeça.
    base = np.array([float(q) for q in shell(0., .05)]) + (0, .012, .010)
    tail([base + (0, -.012, -.012), base + (0, .020, .020), base + (0, .050, .026), base + (0, .080, .014), base + (0, .104, .020)], lambda t: (.014 + .020 * math.sin(min(1, t * 1.15) * math.pi) ** 1.5, .011),
         layers_gold(accent), 'serpente', 12, 12, 'over', 'head', 0)
    stud('serpente-cabeca', base + (0, .106, .020), (0, .25, 1), .0175, 'over', G, 'head', h=1.2, sides=12)
    for k in (1, -1): stud('serpente-olho', base + (.0105 * k, .112, .036), (.5 * k, .3, 1), .0048, 'over', pano('#a11d2d', weave=0, shine=.4), 'head', h=.8, sides=8)


def layers_gold(accent):
    """Ouro com escamas de esmalte no capelo."""
    G, c = gold(), rgb(accent)

    def paint(s):
        col, m = G(s)
        k = smooth(.010, .008, np.abs(s.x)) * smooth(.020, .030, s.v * .12) * smooth(.085, .075, s.v * .12) * (s.n[:, 2] > .3) * (np.abs((s.y / .013) % 1 - .5) < .34)
        return blend(col, c, k), m * (1 - .5 * k)
    return paint


def sandals(color):
    """Sandália de tira dourada com peito de pedra."""
    G = gold()
    sandal_sole(couro('#b98a45'))
    feet()
    strap = pano(GOLD, weave=0, shine=.5, depth=.1)
    over_foot([(-100, .030), (-40, .046), (0, .052), (40, .046), (100, .030)], .020, .006, strap)
    over_foot([(0, .098), (0, .07), (0, .050)], .010, .006, strap)
    over_foot([(-104, -.030), (-60, -.012), (0, .000), (60, -.012), (104, -.030)], .014, .006, strap)
    mirrored(lambda: gem(*(q[0] for q in along(shoe_at(.002, .84), [0.], [(.052 + .076) / .217])), .0105, color, 'feet', 'foot'))


def apron(f, gown, length, color, colors):
    """Avental: pontas de ouro e esmalte penduradas no cinto."""
    stripes_ = [rgb(c) for c in colors]

    def paint(s):
        x, y = np.abs(s.u - .5) * 2, 1 - s.v
        col, m = np.repeat(rgb(GOLD)[None], len(x), 0), np.full(len(x), .9)
        k = np.floor(y * 11).astype(int)
        f_ = y * 11 % 1
        inside = (x < .72) & (f_ > .14) & (f_ < .86) & (y < .96)
        c = np.stack([stripes_[i % len(stripes_)] for i in range(12)])[np.clip(k, 0, 11)]
        tri = np.abs((s.u * 8) % 1 - .5) * 2 < np.where(k % 2, (f_ - .14) / .72, 1.1)
        on = inside & tri
        return shaded(s, np.where(on[:, None], c, col)), np.where(on, .35, m)
    fn = over_skirt(gown, lambda v: 11 + 7 * (1 - v), 1 - length, .016)
    grid('avental', fn, 10, 10, 'legs', lined(paint), 'skirt', closed=False, solid=.006, sway=1)
    border('avental-friso', fn, .012, .007, gold(), .03, 12, 12, part='legs', weight='skirt', sway=1)


def covered(low, length):
    """Linho da saia, já dourado onde o avental cobre."""
    def where(s):
        v = ((s.y - low) / (.778 - low) - 1 + length) / (length - .01)
        return smooth(0, -1.5, np.abs(angle(s)) - 11 - 7 * (1 - np.clip(v, 0, 1))) * smooth(.01, .03, v)
    tint, lit = under((GOLD, where))
    return pano(LINEN, layers(tint, pleats(24, .55)), depth=.2, lit=lit)


def build(who):
    f, G, lady = Figure(who), gold(), who == 'f'
    color, accent = (TEAL, TURQUOISE) if lady else (BLUE, SAPPHIRE)
    apart('body')
    f.skin(.92)
    f.bare_arms()
    folds = lambda th, y: .003 * np.cos(th * 24 + .6 * np.sin(th * 3)) * smooth(.80, .84, y)
    linen = pano(LINEN, pleats(24, .55), depth=.2)
    f.wrap('tunica', linen, .735, lambda a: 1.020 - .015 * np.cos(np.radians(a * 2)), lambda y: mix(-.008, .007, smooth(.745, .779, y)), rows=8, cols=72, folds=folds)
    collar(f, color)
    f.belt(.772, .022, pano(GOLD, lambda s, col: blend(col, rgb(color), .95 * (np.abs(np.degrees(np.arctan2(s.x, s.z)) / 15 % 1 - .5) < .30) * (np.abs(s.y - .772) < .0125)), weave=0, shine=.55, depth=.1), .018)
    for y in (.748, .796): trim('cinto-friso', *f.on(np.arange(44) * 360 / 44, np.full(44, y), .020), .008, .006, 'body', G, 'spine')
    stud('cinto-disco', *f.spot(0, .772, .024), .036, 'body', G, 'spine', h=.28, sides=26)
    f.gem(0, .772, .019, accent, .033)
    cuffs('bracelete-alto', [(.215, .0480), (.250, .0470)], .216, .250, pano(color, weave=0, shine=.4, depth=.1), trims=(G, .012, .007), weight=[['UpperArmL', 1]])
    cuffs('bracelete', [(.355, .0450), (.405, .0435)], .358, .404, pano(color, lambda s, col: blend(col, rgb('#d9523f'), .95 * (np.abs(np.abs(s.x) - .381) < .006)), weave=0, shine=.4, depth=.1), trims=(G, .013, .007),
          weight=[['LowerArmL', .75], ['WristL', .25]])

    apart('legs')
    bare_legs(hips=False)
    if lady:
        wide, low = [(.12, .216), (.30, .196), (.50, .182), (.64, .163), (.73, .143), (.775, .130)], .115
        gown = skirt('vestido', covered(low, .80), wide, low, .778, waves=(24, .009), cols=96, rows=9)
        apron(f, gown, .80, color, [color, '#d9523f', TEAL, '#f6efdc'] if color != TEAL else [TEAL, '#d9523f', BLUE, '#f6efdc'])
    else:
        wide, low = [(.40, .188), (.50, .182), (.64, .163), (.73, .143), (.775, .130)], .400
        gown = skirt('saiote', covered(low, .88), wide, low, .778, waves=(24, .009), cols=96, rows=7)
        apron(f, gown, .88, color, [color, '#d9523f', TEAL, '#f6efdc'])
    hoop('barra', gown, .012, .016, .006, G, 96, part='legs', weight='skirt', sway=1)
    hoop('barra2', gown, .05 if lady else .10, .007, .004, pano(color, weave=0, depth=.1), 96, part='legs', weight='skirt', sway=1)
    if not lady: cuffs_leg(G, color)

    apart('feet')
    sandals(accent)
    apart('over')
    nemes(color, color)


def cuffs_leg(G, color):
    """Caneleiras de ouro, embaixo do joelho."""
    def side():
        fn = leg_at(BARE_R, .225, .275, g=.005)
        grid('caneleira', fn, 20, 2, 'legs', pano(color, weave=0, shine=.4, depth=.1), 'leg', lip=(.004, .004))
        for v in (.06, .94): hoop('caneleira-friso', fn, v, .011, .007, G, 22, part='legs', weight='leg')
    mirrored(side)
