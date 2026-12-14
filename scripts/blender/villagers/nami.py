# Nami, a pescadora: macacão de borracha azul por cima da malha listrada, botas altas, chapéu mole espetado de iscas e o
# cesto do dia na cintura, com o rabo do peixe para fora. A trança comprida cai no ombro.
import math

import numpy as np

from elo_kit import TAU, blend, block, grid, mirrored, mix, rgb, smooth, tube
from folk_kit import basket, unrolled, wicker
from gear_kit import solid
from paints import steel
from plush_kit import around_neck, ball, knit, leaf, roll, strands, unit, way
from wear_kit import Figure, apart, back, boots, couro, creases, cuffs, hands, hoop, lacquer, lathe, layers, leg_at, pano, trousers

RUBBER, DEEP, NAVY, CREAM, CORAL, SUN, HAIR, SILVER = '#2f8fc4', '#1f6a9c', '#2a3f66', '#fbf1de', '#f26b4a', '#ffc83d', '#26344a', '#a9c3d6'


def rubber(*ys):
    """Borracha lustrosa com emendas grossas nas alturas ys."""
    return lacquer(RUBBER, .22, (lambda s, col: blend(col, rgb(DEEP), .8 * np.max([smooth(.0040, .0022, np.abs(s.y - y)) for y in ys], 0))) if ys else None)


def build():
    f = Figure('f')
    apart('over'); hat(); braid()
    apart('body'); body(f)
    apart('legs'); below(f)
    apart('feet')
    boots(lacquer(CORAL, .26), couro(CREAM), .330, [(.05, .054), (.10, .056), (.16, .064), (.24, .071), (.33, .076)],
          extra=lambda fn: [hoop('bota-borda', fn, .965, .022, .009, lacquer(CREAM, .2), 28, part='feet', weight='boot'), hoop('bota-faixa', fn, .80, .010, .004, lacquer(CREAM, .2), 28, part='feet', weight='boot')])


def fish(at, d, size, part, weight):
    """Peixe saindo do cesto de rabo para cima, na direção d."""
    at, d = np.asarray(at, float), unit(d)
    side = unit(np.cross(d, (0, 0, 1)))
    scales = solid(SILVER, lambda s, col: blend(col, rgb('#5f8fb4'), .8 * smooth(.3, .9, np.sin((s.p @ d) * 520) * np.sin((s.p @ side) * 620))), shine=.35, gloss=.5)
    tube('peixe', [at - d * size * .5, at + d * size * .2, at + d * size * .75], lambda t: (size * (.30 - .22 * t), size * (.18 - .12 * t)), part, scales, weight, sides=12, up=(0, 0, 1), sharp=80)
    for k in (1, -1):
        leaf('rabo', [at + d * size * .66, at + d * size * .98 + side * k * size * .16, at + d * size * 1.24 + side * k * size * .34], (0, 0, 1), lambda t: size * .16 * np.sin(np.clip(t * .8 + .12, 0, 1) * math.pi) ** .7,
             solid('#6fa3c4', lambda s, col: blend(col, rgb(NAVY), .5 * (np.sin(s.u * TAU * 5) > .4)), gloss=.5), size * .05, part, weight, seg=10, rows=6)


def hat():
    """Chapéu de pesca com costuras na aba, uma boia e três iscas de pena."""
    stitch = lambda s, col: blend(col, rgb(CREAM), .85 * np.max([smooth(.0020, .0010, np.abs(np.hypot(s.x, s.z * np.where(s.z < 0, .9, 1)) - r)) for r in (.268, .288, .308)], 0) * (np.sin(np.arctan2(s.x, s.z) * 150) > -.3) * (s.y < 1.43))
    felt = pano('#5fa8d3', layers(stitch, creases(7, .25)), weave=1.6, depth=.45, folds=(10, 8, 10))
    droop = lambda x, y, z: (x, y - smooth(.275, .335, np.hypot(x, z)) * (.012 + .022 * np.abs(np.sin(np.arctan2(x, z))) ** 2 + .006 * np.sin(np.arctan2(x, z) * 5 + 1)), z * np.where(z < 0, 1.12, 1))
    lathe('aba', [(.214, 1.404), (.236, 1.398), (.290, 1.384), (.326, 1.366), (.331, 1.372), (.326, 1.381), (.262, 1.412), (.240, 1.424)], felt, droop, cols=60)
    lathe('copa', [(.240, 1.408), (.243, 1.440), (.232, 1.500), (.216, 1.546), (.192, 1.566), (.120, 1.580), (.001, 1.584)], felt, back(1.12), cols=48)
    lathe('fita', [(.240, 1.416), (.251, 1.420), (.248, 1.456), (.238, 1.462)], pano(CREAM, lambda s, col: blend(col, rgb(NAVY), .9 * (np.abs(s.y - 1.438) < .006)), depth=.3), back(1.12), cols=48)
    at = lambda a, y=1.440, g=.256: np.array([g * math.sin(a), y, .008 + g * math.cos(a)])
    p = at(.62, 1.452)
    ball('boia', p, (.024, .030, .022), lacquer(CREAM, .4, lambda s, col: blend(col, rgb('#e23b2e'), smooth(p[1] - .001, p[1] + .001, s.y))), seg=16, rings=10)
    for k in (1, -1): tube('boia-pino', [p + (0, k * .024, 0), p + (0, k * .046, 0)], .0042, 'over', lacquer(NAVY), 'head', sides=7)
    for a, tone, two in ((-.50, SUN, CORAL), (-.92, '#56c48a', CREAM), (-.10, '#ff7fb0', SUN)):
        q, o = at(a), np.array([math.sin(a), .1, math.cos(a)])
        tube('anzol', way([q + o * .004, q + o * .010 + (0, -.016, 0), q + o * .010 + (.010, -.028, 0), q + o * .008 + (.018, -.018, 0)])(np.linspace(0, 1, 9)), .0026, 'over', steel(), 'head', sides=6)
        for k in (-1, 0, 1): leaf('pena', [q + o * .003, q + o * .012 + (k * .010, .026, 0), q + o * .010 + (k * .020, .052 - abs(k) * .008, 0)], o, lambda t: .0090 * np.sin(np.clip(t * .88 + .08, 0, 1) * math.pi) ** .8, pano(tone if k else two, depth=.4), .004, seg=8, rows=5)
        ball('isca', q + o * .006, (.0090, .0075, .0090), lacquer(two), seg=10, rings=6)


def braid():
    """Trança que sai da nuca e cai na frente do ombro esquerdo."""
    line = way([(.110, 1.215, -.175), (.178, 1.150, -.120), (.196, 1.085, -.015), (.168, 1.020, .085), (.142, .930, .142), (.134, .840, .158)])
    hair, n = strands(HAIR, '#141d2c'), 9
    for i in range(n):
        t = i / (n - 1)
        a, b = line(np.array([max(t - .03, 0.)]))[0], line(np.array([min(t + .10, 1.)]))[0]
        side = unit(np.cross(unit(b - a), unit((a[0] * .6, .2, a[2] + .3))))
        r, k = .040 - .012 * t, 1 if i % 2 else -1
        tube('tranca', way([a - side * k * r * .75, (a + b) / 2 + side * k * r * .10 + unit((.5, 0, .9)) * r * .30, b + side * k * r * .55])(np.linspace(0, 1, 7)), lambda q, r=r: r * (.34 + .62 * math.sin(math.pi * (q * .84 + .08))), 'over', hair, 'head', sides=9)
    e = line(np.array([1.]))[0]
    tube('tranca-elastico', [e + (0, .006, 0), e + (-.001, -.016, .001)], .0235, 'over', pano(CORAL), 'head', sides=12, up=(0, 0, 1))
    for k in (-1, 0, 1): leaf('tranca-ponta', [e + (0, -.012, 0), e + (k * .012, -.050, .004), e + (k * .016 - .004, -.088, .002)], (.4, 0, 1), lambda t: .016 * np.maximum(1 - t, 0) ** .6 + .001, hair, .012, seg=9, rows=5)


def body(f):
    f.neck()
    # Malha listrada com gola alta de tricô.
    knitted = knit(CREAM, (NAVY, lambda s: smooth(.26, .20, np.abs(((unrolled(s)[1] + .006) / .040) % 1 - .5))), 1, 1, lambda s: unrolled(s)[1] / .011, lambda s: unrolled(s)[0] / .013)
    f.wrap('malha', knitted, .72, 1.074, .011, rows=12, cols=46)
    roll('gola', *around_neck(.092, .084, 1.074, .010, 36, .7), lambda u: .026 * (1 + .03 * math.sin(u * TAU * 18)), 'body', knit(CREAM, None, 44, 5, lambda s: s.u, lambda s: s.v), 'chest', sides=10)
    f.sleeves(knitted, [(.10, .074), (.17, .071), (.25, .069), (.33, .070), (.355, .066)], .355, root=.084, cols=24)
    cuffs('punho', [(.335, .0690), (.362, .0705), (.388, .0600)], .340, .386, knit(CREAM, None, 4, 26, lambda s: s.v, lambda s: s.u), rows=3, lip=(.010, .010))
    hands(.36)
    # Peitilho do macacão de borracha, alças com fivela e o bolso.
    f.wrap('macacao', rubber(.80), .705, lambda a: mix(.952, .845, smooth(48, 82, np.abs(a))), lambda y: .022 + .006 * smooth(.80, .72, y), rows=9, cols=46)
    for k in (1, -1):
        f.strap('alca', [(36 * k, .935), (44 * k, 1.000), (70 * k, 1.050), (118 * k, 1.046), (160 * k, .960), (186 * k, .850)], .030, .008, pano(SUN, depth=.3), .026)
        f.buckle(.936, .019, .016, steel(), .038, 36 * k, pin=False, thick=.0075)
    f.panel('bolso', -22, 22, .830, .905, .034, lacquer(DEEP, .22, lambda s, col: blend(col, rgb(CREAM), .9 * smooth(.0022, .0012, np.abs(s.y - .893)) * (np.sin(s.x * 900) > -.2))), cols=14, rows=3)
    # Peixinho de esmalte no bolso.
    ball('broche-peixe', f.spot(0, .862, .042)[0], (.017, .010, .006), lacquer(CORAL), 'body', 'chest', seg=14, rings=8)
    p = f.spot(-10.5, .862, .042)[0]
    for k in (1, -1): leaf('broche-rabo', [p + (.004, 0, 0), p + (-.006, k * .006, 0), p + (-.013, k * .011, 0)], (0, 0, 1), lambda t: .006 * np.sin(np.clip(t * .8 + .15, 0, 1) * math.pi), lacquer(CORAL), .003, 'body', 'chest', seg=8, rows=4)
    creel(f)


def creel(f):
    """Cesto de pescador na cintura, do lado direito, com a correia atravessada no peito."""
    at = (-.205, 0, .030)
    fn = basket('cesto', at, .056, .082, .640, .760, 'body', 'hips', '#c48a48', .86)
    grid('tampa', lambda u, v: tuple(mix(p, q, np.asarray(v) ** .8) for p, q in zip(fn(u, 1.0 + 0 * np.asarray(u)), (at[0] + .012, .792, at[2] - .012))), 26, 3, 'body', wicker('#d39a55', 22, 5), 'hips', solid=.006)
    block('trinco', (-.262, .752, .030), (.010, .040, .026), 'body', couro('#7a4b28', worn=.5), 'hips', axis=1)
    fish((-.212, .772, .074), (-.22, .80, .56), .112, 'body', 'hips')
    f.strap('correia', [(-62, .770), (-30, .880), (14, .985), (54, 1.052)], .020, .007, couro('#7a4b28', worn=.6), .038)
    f.strap('correia', [(54, 1.052), (100, 1.050), (150, .985), (205, .880), (262, .775)], .020, .007, couro('#7a4b28', worn=.6), .034)


def below(f):
    trousers(rubber(.300, .560), [(.09, .060), (.16, .066), (.24, .072), (.35, .079), (.5, .082), (.60, .078), (.66, .068)], y0=.250, hip=.010, rows=10, lip=(.006, 0))

    def knee():  # reforço no joelho
        fn = leg_at(lambda y: .0835 + 0 * y, .345, .455)
        grid('joelheira', lambda u, v: fn(mix(-.16, .16, u) % 1, v), 10, 4, 'legs', lacquer(DEEP, .2, lambda s, col: blend(col, rgb(CREAM), .8 * smooth(.0024, .0012, np.minimum(np.abs(s.y - .352), np.abs(s.y - .448))))), 'leg', closed=False, solid=.004)
    mirrored(knee)
    f.belt(.742, .016, couro('#7a4b28', worn=.6), .032)
    f.buckle(.742, .024, .020, steel(), .040)
