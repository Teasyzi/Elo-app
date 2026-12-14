# Super-herói: máscara nos olhos, uniforme com relevo de músculo, escudo com raio no peito, capa até o pé presa nos ombros,
# cinto de ouro, luvas e botas com a boca em V.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim
from gear_kit import both, muscles, seam, solid
from paints import gold
from plush_kit import AY, puff
from wear_kit import HAND, SHOE_V, Figure, apart, cape, cuffs, hands, leg_at, lined, pano, shoe_at, skull, sole, trousers

BLUE, DEEP, RED, WINE, YELLOW, WHITE = '#1f5fe0', '#153a9c', '#e3242f', '#a3121f', '#ffc928', '#ffffff'
GOLD = gold('#f0ad22')


def build():
    apart('over'); mask()
    apart('body'); suit(); mantle()
    apart('legs'); tights()
    apart('feet'); boots_()


def mask():
    """Máscara de herói: cada lado é uma folha com o buraco do olho, e as pontas sobem para a têmpora."""
    plate = lambda az, el, g: np.moveaxis(np.asarray(skull(az, el, g)[0]), -1, 0)
    for k in (1, -1):
        def half(u, v, k=k, edge=0):
            a, v = np.asarray(u, float) * TAU * k, np.asarray(v, float)
            q, c = np.sin(a), np.cos(a)  # q: para fora; c: para cima
            hole = ((np.abs(q) / 15.0) ** 2.4 + (np.abs(c) / 14.2) ** 2.4) ** (-1 / 2.4)
            out = ((np.abs(q) / np.where(q > 0, 25, 30)) ** 2.6 + (np.abs(c) / np.where(c > 0, 21, 20.5)) ** 2.6) ** (-1 / 2.6)
            out = out + 13 * np.exp(-((np.arctan2(q, c) - 1.02) / .34) ** 2)  # a ponta
            x, y = q * mix(hole, out, v), c * mix(hole, out, v)
            az = 23.5 + x
            return tuple(plate(k * np.maximum(az, 0), -10.5 + y + 2.5 * np.exp(-(az / 7) ** 2) * (c < 0) * v, mix(.007, .0105, np.sin(np.clip(v, 0, 1) * math.pi)) + edge))
        grid('mascara', half, 54, 0, 'over', solid(RED, gloss=.5), 'head', vs=[0, .12, .4, .7, .9, 1], solid=.006, inner=.2)
        P, N = along(half, np.linspace(0, 1, 60, endpoint=False), np.full(60, .985))
        trim('mascara-borda', P, N, .0085, .0035, 'over', GOLD, 'head')
        P, N = along(half, np.linspace(0, 1, 44, endpoint=False), np.full(44, .02))
        trim('mascara-olho', P, N, .006, .003, 'over', solid(WINE), 'head')


def shield(a, size=1.0):
    """Contorno do escudo: topo em três pontas e o bico embaixo."""
    pts = np.array([(0, .058), (.030, .066), (.074, .052), (.072, .012), (.046, -.036), (0, -.070), (-.046, -.036), (-.072, .012), (-.074, .052), (-.030, .066), (0, .058)]) * size
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    t = (np.asarray(a) / TAU % 1) * run[-1]
    return np.interp(t, run, pts[:, 0]), np.interp(t, run, pts[:, 1])


def bolt(x, y):
    """Raio: 1 dentro."""
    P = np.array([(.016, .046), (-.026, -.004), (-.004, -.002), (-.016, -.048), (.028, .008), (.005, .006)])
    inside = np.zeros(len(x), bool)
    for (x0, y0), (x1, y1) in zip(P, np.roll(P, -1, 0)):
        inside ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0 + 1e-12) + x0)
    return inside * 1.0


def suit():
    f = Figure('m')
    f.neck()

    def marks(s, col):
        a = np.degrees(np.abs(np.arctan2(s.x, s.z)))
        side = 74 - 20 * np.sin(np.clip((s.y - .74) / .30, 0, 1) * math.pi)
        dark = (a > side) & (a < 138)
        col = np.where(dark[:, None], rgb(DEEP), col)
        col = np.where((np.abs(a - side) < 1.8)[:, None], rgb(YELLOW), col)
        x = np.abs(s.x)
        line = smooth(.0026, .0010, x) * (s.y < .925) + .8 * smooth(.0030, .0010, np.abs(s.y - .925 + .35 * np.maximum(x - .03, 0) * (x - .03) * 20)) * (x < .10)
        return blend(col, col * .55, .6 * line * (s.z > 0))
    f.wrap('uniforme', pano(BLUE, marks, weave=.4, depth=.20, shine=.12), .700, 1.082, .0055, rows=30, cols=60, folds=muscles(1.0, .019))
    f.high_collar(pano(DEEP, shine=.1), 1.066, .026, .070, edge=GOLD)
    f.sleeves(pano(BLUE, seam(lambda s: np.arctan2(s.z, s.y - AY), 0, .03, .25), weave=.4, depth=.22, shine=.12), lambda q: curve([(.10, .064), (.15, .066), (.20, .062), (.245, .051), (.30, .052), (.35, .047), (.40, .043)])(q), end=.38, root=.076, cols=22, vs=[0, .06, .13, .20, .3, .38, .46, .54, .62, .70, .80, .90, 1])

    # Escudo: borda de ouro, fundo vermelho e o raio.
    def chest(x, y): return f.on(np.degrees(np.asarray(x) / .128), .948 + np.asarray(y), .020)
    puff('escudo-borda', lambda a: shield(a, 1.16), chest, .010, 'body', GOLD, 'chest', seg=60, rings=4, sharp=40)
    face = solid(RED, lambda s, col: blend(col, rgb(YELLOW), bolt(s.x * .96, s.y - .946)), gloss=.4)
    puff('escudo', lambda a: shield(a, .98), lambda x, y: (lambda q: (q[0] + q[1] * .0065, q[1]))(chest(x, y)), .009, 'body', face, 'chest', seg=60, rings=5, sharp=60)
    # Cinto com a fivela de estrela.
    f.belt(.762, .022, solid(YELLOW, gloss=.5), .016)
    for th in (34, -34, 62, -62):
        p, n = f.spot(th, .762, .022)
        stud('cinto-placa', p, n, .016, 'body', GOLD, 'spine', h=.4, sides=4)
    p, n = f.spot(0, .762, .022)
    stud('fivela', p, n, .034, 'body', GOLD, 'spine', h=.35, sides=28)
    stud('fivela-meio', p + n * .010, n, .022, 'body', solid(RED, lambda s, col: blend(col, rgb(WHITE), np.hypot(s.x, s.y - .762) < .012 * (.62 + .38 * np.cos(5 * np.arctan2(s.x, s.y - .762))) + .002)), 'spine', h=.3, sides=24)

    # Luvas com a boca em V e três barbatanas.
    glove = pano(RED, weave=.5, depth=.25, shine=.1)
    hands(.36, glove, .0055, 'luva')

    def cuff():
        fn = lambda u, v: (lambda a, x, r: (x, AY + r * np.cos(a), r * np.sin(a)))(np.asarray(u) * TAU, mix(.300 + .030 * np.abs(np.sin(np.asarray(u) * TAU * .5)) ** 2, .425, v), mix(.066, .046, np.clip(v, 0, 1) ** .7))
        grid('canhao', fn, 26, 5, 'body', glove, [['LowerArmL', 1]], lip=(.006, 0), lip_depth=.014)
        P, N = along(fn, np.linspace(0, 1, 30, endpoint=False), np.full(30, .02))
        trim('canhao-borda', P, N, .013, .006, 'body', GOLD, [['LowerArmL', 1]])
        for i in range(3):
            x = .338 + i * .026
            grid('barbatana', lambda u, v, x=x: (x + .020 * np.asarray(u) - .022 * np.asarray(v), AY + .0 * np.asarray(u), -.050 - .034 * np.asarray(v)), 2, 2, 'body', solid(YELLOW), [['LowerArmL', 1]], closed=False, solid=.007)
    mirrored(cuff)


def mantle():
    """Capa até o tornozelo, com a gola enrolada e os dois broches."""
    folds = lambda s, col: blend(blend(col, col * np.array([.52, .40, .50]), .55 * smooth(.1, -.9, np.cos((s.u * 2 - 1) * 15))), np.minimum(col * 1.22 + .03, 1), .30 * smooth(.4, 1, np.cos((s.u * 2 - 1) * 15)))
    inside = lambda s, col: np.where((s.n[:, 2] > .15)[:, None], folds(s, np.repeat(rgb(YELLOW)[None] * .92, len(s.x), 0)), folds(s, col))
    cape('capa', lined(pano(RED, inside, weave=.6, depth=.22, shine=.08)), .105, 1.052, 66, 1.0, 15, edge=(GOLD, .013, .005), rows=18, cols=44, solid=.010)
    a = np.linspace(math.radians(40), math.radians(320), 30)
    path = np.stack([.126 * np.sin(a), 1.056 - .010 * np.cos(a), .104 * np.cos(a) - .002], 1)
    from elo_kit import tube
    tube('gola-capa', path, lambda t: (.020 + .004 * math.sin(t * 19), .016), 'body', pano(RED, weave=.5, depth=.5), 'chest', sides=9)
    for k in (1, -1):
        stud('broche', (k * .094, 1.050, .086), (.5 * k, .2, 1), .024, 'body', GOLD, 'chest', h=.5, sides=20)
        stud('broche-pedra', (k * .0975, 1.0515, .096), (.5 * k, .2, 1), .014, 'body', solid(RED, shine=.5, gloss=.8), 'chest', h=.7, sides=16)


def tights():
    def marks(s, col):
        a = np.abs(np.arctan2(np.abs(s.x) - .079, s.z) - math.pi / 2)
        col = np.where((a < .56)[:, None], rgb(DEEP), col)
        col = np.where((np.abs(a - .60) < .05)[:, None], rgb(YELLOW), col)
        cut = .608 + .55 * np.maximum(np.abs(s.x) - .030, 0) + .10 * (s.z < 0) * 0  # o calção vermelho por cima
        col = np.where((s.y > cut)[:, None], rgb(RED), col)
        return np.where((np.abs(s.y - cut) < .0035)[:, None], rgb(WINE), col)
    R = curve([(.09, .048), (.16, .054), (.24, .062), (.32, .062), (.37, .060), (.48, .071), (.60, .073), (.66, .065)])
    trousers(pano(BLUE, marks, weave=.4, depth=.22, shine=.12), R, y0=.10, hip=.007, rows=16, cols=26)


def boots_():
    red = pano(RED, weave=.5, depth=.25, shine=.10)

    def side():
        grid('bota', shoe_at(.002), 22, 0, 'feet', red, 'foot', vs=SHOE_V)
        sole(solid(WINE), .005, .020)
        R = curve([(.05, .050), (.10, .052), (.18, .064), (.26, .071), (.34, .075)])
        top = lambda a: .300 + .052 * np.maximum(np.cos(a), 0) ** 1.6  # sobe na frente, em bico

        def shaft(u, v):
            a = np.asarray(u, float) * TAU
            y = mix(.055, top(a), v)
            return leg_at(R, 0, 1)(u, y)
        grid('cano', shaft, 26, 8, 'feet', red, 'boot', lip=(0, .006), lip_depth=.016)
        P, N = along(shaft, np.linspace(0, 1, 34, endpoint=False), np.full(34, .975))
        trim('cano-borda', P, N, .015, .007, 'feet', GOLD, 'boot')
        stud('cano-pedra', (.081, .318, .0815), (0, .1, 1), .016, 'feet', GOLD, 'boot', h=.5, sides=4)
    mirrored(side)
