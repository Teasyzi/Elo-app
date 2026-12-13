# Grécia antiga: túnica branca pregueada com barra de grega, manto preso no ombro, louros dourados e sandálias.
import math

import numpy as np

from elo_kit import along, blend, mirrored, rgb, smooth, stud, trim
from paints import gold
from plush_kit import leaf, unit
from wear_kit import RUBY, SAPPHIRE, Figure, angle, apart, bare_legs, cape, cord, couro, creases, cuffs, curve, feet, hoop, layers, leg_at, over_foot, pano, pleats, sandal_sole, skirt, skull

WHITE, GOLD = '#fbf8f1', '#d9a53a'
KEY = [(0, 0, 1, .14), (0, 0, .14, 1), (0, .86, .72, 1), (.58, .34, .72, 1), (.30, .34, .72, .48), (.30, .34, .44, .68)]  # um passo da grega


def meander(y, h, color, n, on=None):
    """Grega: desenho de labirinto que corre na barra."""
    def marks(s, col):
        a, b = (on(s) if on else angle(s) / 360) * n % 1, (s.y - y) / h
        k = np.zeros(len(a))
        for x0, y0, x1, y1 in KEY: k = np.maximum(k, (a >= x0) & (a <= x1) & (b >= y0) & (b <= y1))
        k = np.maximum(k, (np.abs(b + .32) < .10) | (np.abs(b - 1.32) < .10))
        return blend(col, rgb(color), k)
    return marks


def laces(top):
    """Sandália de tiras trançadas até a canela."""
    hide = couro('#b5793f', worn=.3)
    sandal_sole(couro('#8a5a30'))
    over_foot([(-100, .062), (-40, .070), (0, .072), (40, .070), (100, .062)], .013, .005, hide)
    over_foot([(-100, .020), (-40, .030), (0, .034), (40, .030), (100, .020)], .013, .005, hide)
    over_foot([(0, .100), (0, .07), (0, .034), (0, .010)], .011, .005, hide)

    def side():
        fn = leg_at(curve([(.05, .037), (.10, .038), (.20, .046), (.30, .0495)]), .06, top, g=.002)
        t = np.linspace(0, 1, 44)
        for k in (1, -1): trim('laco', *along(fn, (k * t * 1.5) % 1 if k > 0 else (-t * 1.5) % 1, .08 + t * .88), .009, .0045, 'feet', hide, 'boot', closed=False)
        hoop('laco-cima', fn, .97, .012, .006, hide, 24, part='feet', weight='boot')
    mirrored(side)


def laurel(r=.004):
    """Louros dourados: dois ramos que nascem atrás e se encontram na testa."""
    G = gold()

    def side():
        for k, az in enumerate(np.linspace(14, 158, 11)):
            for up in (1, -1):
                p, n = skull(az, 37 + 3 * math.cos(math.radians(az)), r)
                fwd = unit(np.cross((0, 1, 0), n)) * -1
                tip = p + fwd * .050 + n * .016 + np.array([0, .030 * up, 0])
                leaf('louro', [p, (p + tip) / 2 + n * .008, tip], n, lambda t: .0155 * np.sin(np.clip(t * .94 + .06, 0, 1) * math.pi) ** .7, G, .005, seg=6, rows=5)
    mirrored(side)
    a = np.arange(40) * 9.
    P, N = skull(a, 37 + 3 * np.cos(np.radians(a)), r)
    trim('louro-aro', P, N, .011, .007, 'over', G, 'head')
    for az in (-9, 0, 9): stud('louro-fruto', *(q for q in skull(az, 40, r + .010)), .0095, 'over', G, 'head', h=1, sides=10)


def build(who):
    f, female = Figure(who), who == 'f'
    color, dark = ('#5d94d8', SAPPHIRE) if female else ('#c8324a', RUBY)
    apart('body')
    f.skin()
    f.bare_arms()
    folds = lambda th, y: .0045 * np.cos(th * 20 + .6 * np.sin(th * 3)) * smooth(1.06, .98, y) * smooth(.775, .82, y)
    scoop = lambda a: 1.062 - .062 * np.exp(-(a / 38) ** 2) - .030 * np.exp(-((np.abs(a) - 180) / 45) ** 2)
    top = f.wrap('tunica', pano(WHITE, pleats(20), depth=.25), .735, scoop, lambda y: .009 * smooth(.735, .78, y), folds=folds, cols=78, solid=.004)
    hoop('tunica-gola', top, .985, .011, .004, gold(), 60)
    for side in (1, -1): stud('tunica-broche', *f.spot(62 * side, 1.052, .012), .0155, 'body', gold(), 'plush', sides=14)
    f.belt(.792, .017, pano(GOLD, folds=(30, 30, 30), depth=.3, shine=.3), .016)
    for y in (.775, .809): trim('cinto-cordao', *f.on(np.arange(44) * 360 / 44, np.full(44, y), .018), .010, .007, 'body', cord('#d9a53a', '#ffe9a0', 40), 'spine')
    f.buckle(.792, .026, .021, g=.022, pin=False)
    f.gem(0, .792, .0105, dark, .022)

    # Manto: atravessa o peito, dá a volta nas costas e cai do ombro esquerdo.
    cloth = pano(color, creases(5, .6), folds=(9, 9, 9), depth=.2)
    f.drape('manto-frente', [(66, 1.050), (38, .985), (0, .905), (-45, .830), (-95, .800)], lambda t: .070 + .035 * np.sin(t * math.pi), cloth, .022)
    f.drape('manto-costas', [(-95, .800), (-140, .850), (-185, .935), (-240, 1.010), (-294, 1.050)], lambda t: .070 + .035 * np.sin(t * math.pi), cloth, .024)
    cape('manto-cauda', cloth, .50 if female else .40, .945, 46, .84, 9, (gold(), .012, .004))
    f.gem(64, 1.040, .017, dark, .030)
    cuffs('bracelete', [(.335, .046), (.375, .045)], .335, .378, gold(), trims=(gold(), .009, .006))

    apart('legs')
    bare_legs(hips=False)
    hem = .150 if female else .430
    wide = [(.15, .245), (.35, .215), (.55, .184), (.70, .157), (.775, .145)] if female else [(.43, .185), (.55, .174), (.70, .155), (.775, .145)]
    gown = skirt('saia', pano(WHITE, layers(pleats(20, .75), meander(hem + .022, .030, GOLD, 24 if female else 18)), depth=.25), wide, hem, .778, waves=(20, .011), cols=88, rows=9)
    hoop('saia-barra', gown, .010, .011, .005, gold(), 88, part='legs', weight='skirt', sway=1)
    apart('feet')
    feet()
    laces(.26)
    apart('over')
    laurel()
