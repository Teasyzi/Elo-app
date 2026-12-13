# Samurai: armadura de lâminas laqueadas e atadas com cordão, elmo com crista dourada e ombreiras largas.
import math

import numpy as np

from elo_kit import along, blend, curve, grid, mirrored, mix, noise, rgb, smooth, stud, trim, tube
from paints import gold
from plush_kit import AY, leaf, shaded, unit
from wear_kit import Figure, angle, apart, around, back, boots, border, cord, couro, cuffs, hands, hoop, lacquer, lathe, over_foot, pano, trousers

RED, INK, CREAM, GOLD = '#c02b36', '#2b2a3d', '#f3e2bf', '#e0aa3e'


def lames(color, lace, high=.030, across=None, along_=lambda s: s.y, step=.017, at=0.):
    """Lâminas laqueadas em fila, presas por pontos de cordão. across(s) e along_(s): medidas em volta e no comprimento (m)."""
    b, t = rgb(color), rgb(lace)

    def paint(s):
        a, h = (across(s) if across else np.radians(angle(s)) * .140) / step, (along_(s) - at) / high % 1
        x = a % 1 - .5
        col = np.repeat(b[None], len(a), 0) * (1 + .05 * noise(s.p, 40))[:, None]
        col = blend(col, np.minimum(b * 1.55 + .05, 1), .75 * smooth(.80, .95, h) * smooth(1.0, .97, h) + .22 * smooth(.35, .75, h))  # quina de cima pega luz
        col = blend(col, b * .22, .95 * smooth(.11, .03, h))                                                                        # fresta entre as lâminas
        col = blend(col, b * .45, .5 * smooth(.07, .02, np.abs(np.abs(x) - .5)))
        thread = smooth(.20, .13, np.abs(x)) * smooth(.16, .22, h) * smooth(.74, .68, h)
        col = blend(blend(col, b * .25, .7 * smooth(.30, .20, np.abs(x)) * smooth(.12, .2, h) * smooth(.78, .7, h)), t * (1 + .18 * np.sin(h * 60))[:, None], thread)
        return shaded(s, col), np.full(len(a), .32) * (1 - thread)
    return paint


def helmet():
    G, black = gold(), lacquer(INK, .4)
    dome = lathe('kabuto', [(.222, 1.385), (.240, 1.392), (.246, 1.425), (.240, 1.480), (.215, 1.545), (.160, 1.597), (.080, 1.624), (.0005, 1.632)], black, back(), .98, 48)
    for k in range(1, 16):
        trim('kabuto-nervura', *along(dome, np.full(12, k / 16), np.linspace(.20, .93, 12)), .0085, .006, 'over', lacquer('#45425e', .4), 'head', closed=False)
    hoop('kabuto-aro', dome, .13, .034, .008, G, 56, part='over', weight='head')
    stud('kabuto-topo', (0, 1.628, .004), (0, 1, 0), .034, 'over', G, 'head', h=.45, sides=20)
    stud('kabuto-topo2', (0, 1.640, .004), (0, 1, 0), .019, 'over', G, 'head', h=.9, sides=14)

    def visor(u, v):  # aba da frente
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a = np.radians(mix(-74, 74, u))
        r = .238 + (.070 * np.cos(a * .95) + .012) * (1 - v)
        return r * np.sin(a), 1.412 - .030 * (1 - v) - .010 * np.abs(np.sin(a)), .008 + r * .98 * np.cos(a)
    grid('kabuto-aba', visor, 24, 3, 'over', black, 'head', closed=False, solid=.009)
    trim('kabuto-aba-friso', *along(visor, np.linspace(.02, .98, 30), np.full(30, .05)), .012, .007, 'over', G, 'head', closed=False)

    # Protetor de nuca: três lâminas que abrem para baixo.
    for k in range(3):
        y1, r0, r1 = 1.412 - .052 * k, .262 + .026 * k, .288 + .026 * k

        def flap(u, v, y1=y1, r0=r0, r1=r1):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            a = np.radians(mix(72, 288, u))
            r = mix(r1, r0, v)
            return r * np.sin(a), y1 - .062 * (1 - v) + .012 * np.cos(a * 2), .008 + r * .98 * np.cos(a) * np.where(np.cos(a) < 0, 1.05, 1)
        grid(f'nuca{k}', flap, 34, 2, 'over', lames(RED, CREAM, .064, lambda s: np.radians(angle(s)) * .29, step=.024, at=y1 - .060), 'head', closed=False, solid=.007)
        trim(f'nuca-friso{k}', *along(flap, np.linspace(.012, .988, 36), np.full(36, .06)), .011, .006, 'over', G, 'head', closed=False)

    def wing():  # abas viradas, dos dois lados do rosto
        def fn(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            return .262 + .050 * u + .010 * v, 1.335 + .085 * v - .012 * u, .100 + .022 * u - .016 * v
        grid('aba-lado', fn, 4, 4, 'over', lacquer(RED, .35), 'head', closed=False, solid=.008)
        us, vs = np.array([.06, .5, .94, .94, .94, .5, .06, .06]), np.array([.06, .06, .06, .5, .94, .94, .94, .5])
        trim('aba-lado-friso', *along(fn, us, vs), .010, .006, 'over', G, 'head')
        p, n = along(fn, [.5], [.5])
        stud('aba-lado-selo', p[0] + n[0] * .002, n[0], .019, 'over', G, 'head', h=.35, sides=18)
    mirrored(wing)

    def crest():  # crista em V
        pts = [(.006, 1.440, .262), (.050, 1.500, .268), (.094, 1.580, .262), (.118, 1.665, .246), (.124, 1.730, .226)]
        leaf('crista', pts, (0, .12, 1), lambda t: .0235 * (1 - t) ** .75 * (1 + .25 * np.sin(t * 5)) + .0015, G, .008, seg=10, rows=12)
    mirrored(crest)
    stud('crista-selo', (0, 1.452, .256), (0, .10, 1), .034, 'over', G, 'head', h=.45, sides=26)
    stud('crista-sol', (0, 1.4535, .2685), (0, .10, 1), .020, 'over', lacquer(RED, .4), 'head', h=.5, sides=20)
    for k in (1, -1):  # cordão do elmo, embaixo do queixo
        tube('cordao', [(.215 * k, 1.335, .075), (.200 * k, 1.235, .100), (.135 * k, 1.140, .134), (.062 * k, 1.098, .128), (.002 * k, 1.080, .118)], .0085, 'over', cord(CREAM, '#ffffff', 12), 'head', sides=8)


def build():
    f, G = Figure('m'), gold()
    night = pano('#33304a', folds=(10, 4, 10), depth=.45)
    apart('body')
    f.skin(.99)
    f.wrap('quimono', night, .70, lambda a: 1.068 - .052 * np.exp(-(a / 16) ** 2), .004, rows=7)
    f.crossed(pano(CREAM, depth=.2), (-26, .93), .030, .007, .006, .985, 1.078)
    # Couraça: placa do peito lisa em cima, lâminas embaixo.
    chest = f.wrap('couraca', lames(RED, CREAM, .041, at=.735), .738, lambda a: .968 + .020 * np.cos(np.radians(a * 2)) - .035 * np.exp(-((np.abs(a) - 90) / 26) ** 2), .020, rows=7, lip=(.006, .008))
    hoop('couraca-friso', chest, .965, .022, .007, G, 60)
    hoop('couraca-base', chest, .03, .014, .007, G, 60)
    for th in (34, -34, 146, -146):
        f.strap('alca', [(th, .958), (th * (1.02 if abs(th) < 90 else .99), 1.015), (th * (1.10 if abs(th) < 90 else .96), 1.060)], .034, .009, lacquer(INK), .016, 8)
        if abs(th) < 90: f.buttons([(th, .965)], .012, G, .026)
    stud('selo', *f.spot(0, .915, .022), .027, 'body', G, 'chest', h=.28, sides=26)
    stud('selo-sol', *f.spot(0, .915, .029), .016, 'body', lacquer(INK, .4), 'chest', h=.5, sides=20)
    # Faixa de pano na cintura, com nó.
    f.belt(.765, .022, pano(CREAM, folds=(12, 60, 12), depth=.45), .025)
    for k in (1, -1): f.strap('faixa-ponta', [(4 * k, .758), (9 * k, .70), (12 * k, .625)], .034, .008, pano(CREAM, folds=(40, 8, 40), depth=.4), .034, 9)
    stud('faixa-no', *f.spot(0, .763, .030), .026, 'body', pano(CREAM, folds=(50, 50, 50), depth=.5), 'spine', h=.7, sides=14)

    f.sleeves(night, [(.10, .062), (.18, .062), (.25, .060), (.31, .050)], .315, root=.070)
    cuffs('manopla', [(.295, .0515), (.35, .0505), (.41, .0465)], .297, .412, lames(INK, GOLD, .028, lambda s: np.arctan2(s.z, s.y - AY) * .05, lambda s: np.abs(s.x), .020, .298), rows=4, trims=(G, .009, .006), weight='arm')
    hands(.39, pano('#33304a', weave=1, depth=.3), .0030, 'luva')

    def shoulder():  # ombreira: placa larga de quatro lâminas, presa no braço
        fn0 = around(curve([(.10, .076), (.16, .080), (.29, .086)]), .290, .118, 1.06, math.radians(-82), math.radians(82))
        fn = lambda u, v: fn0(1 - np.asarray(u, float), v)
        grid('ombreira', fn, 16, 8, 'body', lames(RED, CREAM, .042, lambda s: np.arctan2(s.z, s.y - AY) * .085, lambda s: -np.abs(s.x), .019, -.290), 'arm', closed=False, solid=.008)
        e, m = np.linspace(.02, .98, 18), np.linspace(.04, .96, 10)
        us, vs = np.concatenate([e, np.full(8, .98), e[::-1], np.full(8, .02)]), np.concatenate([np.full(18, .03), m[1:-1], np.full(18, .97), m[::-1][1:-1]])
        trim('ombreira-friso', *along(fn, us, vs), .012, .006, 'body', G, 'arm')
    mirrored(shoulder)

    apart('legs')
    trousers(night, [(.09, .0465), (.16, .054), (.24, .066), (.35, .076), (.5, .077), (.60, .072), (.66, .064)])
    for k in range(7):
        th = k * 360 / 7
        fn = f.panel(f'saiote{k}', th - 23.5, th + 23.5, .500, .758, .022, lames(RED, CREAM, .043, at=.500), .040, cols=8, rows=7, solid=.007, part='legs', weight='skirt', sway=1)
        border(f'saiote-friso{k}', fn, .010, .006, G, .03, 9, 12, part='legs', weight='skirt', sway=1)
    hip = lambda u, v: f.at(u * math.tau, mix(.742, .772, v), .020)
    grid('saiote-cos', hip, 36, 1, 'legs', lacquer(INK), 'hips', lip=(.004, .004))

    apart('feet')
    straw = cord('#d9b36a', '#fff0c0', 30)
    boots(pano('#f1ebdd', depth=.2, weave=.6), couro('#b98f4c'), .300, shaft=lames(INK, GOLD, .050, lambda s: np.arctan2(np.abs(s.x) - .081, s.z) * .065, step=.026, at=.085),
          extra=lambda fn: [hoop('caneleira-friso', fn, v, .012, .006, G, 26, part='feet', weight='boot') for v in (.16, .95)] + [hoop('caneleira-tira', fn, v, .011, .006, cord(CREAM, '#ffffff', 16), 26, part='feet', weight='boot') for v in (.40, .70)])
    for line in ([(-95, .045), (-35, .060), (0, .066), (35, .060), (95, .045)], [(-95, .0), (-40, .012), (0, .018), (40, .012), (95, .0)]): over_foot(line, .013, .008, straw, 'sandalia', .016)

    apart('over')
    helmet()
