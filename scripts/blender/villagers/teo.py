# Téo, o padeiro: baixinho e barrigudo, touca fofa caída para o lado, lenço vermelho, mangas dobradas e um avental que já
# viu muita farinha. Leva os pães do dia num cesto nas costas, porque está sempre atrasado para a entrega.
import math

import numpy as np

from elo_kit import TAU, blend, curve, grid, mirrored, mix, noise, rgb, smooth, stud, tube
from folk_kit import basket, build_of, dusted, gingham, pin
from plush_kit import around_neck, ball, leaf, roll, unit, way
from wear_kit import Figure, apart, back, cord, couro, creases, cuffs, lathe, layers, leg_at, pano, shoes, stripes, trousers

MUSTARD, CREAM, RED, CRUST, BROWN, FLOUR, WOOD = '#eeb32e', '#fff4df', '#d8402f', '#d98a3a', '#7c5638', '#fffdf6', '#c99358'


def bread(name, points, r, part='body', weight='chest', cuts=5):
    """Pão comprido: casca dourada, cortes claros em cima e ponta tostada."""
    def paint(s):
        col = np.repeat(rgb(CRUST)[None], len(s.x), 0) * (1 + .10 * noise(s.p, 60))[:, None]
        col = blend(col, rgb('#8f4c1c'), .75 * np.maximum(smooth(.14, .02, s.v), smooth(.86, .98, s.v)) + .35 * smooth(.1, .6, noise(s.p, 34, 3)))
        cut = np.abs(((s.v * cuts + s.u * .9) % 1) - .5)
        col = blend(blend(col, rgb('#a85f24'), .7 * smooth(.22, .16, cut)), rgb('#ffe9bd'), .95 * smooth(.14, .08, cut))
        return blend(col, col * .55, .7 * smooth(.8, .25, s.far)), np.zeros(len(col))
    tube(name, way(points)(np.linspace(0, 1, 13)), lambda t: r * (math.sin(math.pi * (t * .90 + .05)) ** .42 + .04 * math.sin(t * cuts * TAU)), part, paint, weight, sides=12, sharp=80)


def build():
    f = build_of(Figure('m'), side=lambda y: .024 * np.exp(-((y - .80) / .12) ** 2), front=lambda y: .078 * np.exp(-((y - .810) / .105) ** 2))
    apart('over'); cap()
    apart('body'); body(f)
    apart('legs'); below(f)
    apart('feet')
    shoes(couro('#8c5a36', marks=dusted('#e8d5b8', .30, 26), worn=.5), couro('#f0dcb8'), .004, 1.04)
    for z in (.030, .056):
        mirrored(lambda z=z: tube('cadarco', [(.047, .080, z), (.085, .104 - z * .30, z + .004), (.122, .080, z)], .0052, 'feet', cord(CREAM), 'foot', sides=7))


def cap():
    """Touca de padeiro: faixa listrada e copa fofa que tomba para a esquerda dele."""
    lathe('faixa', [(.214, 1.388), (.238, 1.384), (.246, 1.400), (.244, 1.446), (.232, 1.456)], pano(CREAM, stripes((1.404, .0045, RED), (1.436, .0045, RED)), weave=.9, depth=.3), back(1.13), cols=44)

    def flop(x, y, z):
        a, k = np.arctan2(x, z), smooth(1.43, 1.58, y)
        r = 1 + .050 * np.cos(a * 9 + .5) * np.sin(np.clip((y - 1.44) / .19, 0, 1) * math.pi) ** .7
        return x * r + .055 * k, y - .20 * np.maximum(x, 0) * k - .03 * k, z * r * np.where(z < 0, 1.13, 1)
    lathe('copa', [(.226, 1.440), (.262, 1.462), (.300, 1.512), (.292, 1.568), (.226, 1.612), (.120, 1.632), (.001, 1.636)], pano(FLOUR, creases(9, .30), weave=.7, depth=.35), flop, cols=64)
    # Espiga de trigo presa na faixa.
    a = np.array([-.150, 1.404, .204])
    top = a + (-.052, .150, .006)
    tube('espiga-talo', [a, (a + top) / 2 + (0, 0, .018), top], .0040, 'over', pano('#c99b3b'), 'head', sides=6)
    for i in range(9):
        t = .34 + .62 * (i // 2) / 4
        p, k = a + (top - a) * t + (0, 0, .008), (1 if i % 2 else -1)
        d = unit((-.33 + k * .55, .82, .22)) if i < 8 else unit((-.33, .94, 0))
        leaf('grao', [p, p + d * .020, p + d * .040], (0, 0, 1), lambda q: .0088 * np.sin(np.clip(q * .9 + .08, 0, 1) * math.pi), pano('#f0c04c', depth=.5), .008, seg=8, rows=5)


def body(f):
    f.neck()
    shirt = pano(MUSTARD, layers(gingham(CREAM, .034, .42), dusted(FLOUR, .35, 20, 3)), weave=.9, depth=.4)
    f.wrap('camisa', shirt, .700, 1.076, .007, rows=11, cols=44)
    for k in (1, -1): f.strap('colarinho', [(96 * k, 1.074), (50 * k, 1.062), (16 * k, 1.030)], .032, .009, pano(CREAM, depth=.3), .014)
    f.buttons([(0, 1.000)], .0075, couro(BROWN), .010)
    # Mangas dobradas no cotovelo, com a dobra gorda.
    f.sleeves(shirt, [(.10, .070), (.17, .070), (.235, .066), (.262, .064)], .262, root=.082, cols=24)
    cuffs('dobra', [(.232, .0685), (.262, .0730), (.290, .0685)], .236, .290, pano(CREAM, layers(gingham(MUSTARD, .034, .35)), depth=.35), rows=4, lip=(.010, .010), weight=[['UpperArmL', .6], ['LowerArmL', .4]])
    f.bare_arms([(.10, .050), (.23, .048), (.30, .0455), (.40, .040)])
    # Lenço vermelho de bolinhas com o nó na frente.
    dots = lambda s, col: blend(col, rgb(CREAM), smooth(.0058, .0044, np.hypot((np.arctan2(s.x, s.z) * 4.2) % 1 - .5, (s.y * 46) % 1 - .5) * .020))
    red = pano(RED, dots, weave=.6, depth=.35)
    f.panel('lenco', -36, 36, .985, 1.070, lambda y: .018 + .008 * np.sin(np.clip((y - .985) / .085, 0, 1) * math.pi), red, hem=lambda u: .070 * np.abs(2 * np.asarray(u) - 1) ** 1.2, cols=16, rows=5)
    roll('lenco-volta', *around_neck(.094, .086, 1.066, .012, 34, .5), lambda u: .017 * (1 + .07 * math.sin(u * TAU * 11)), 'body', red, 'chest', sides=8)
    p = np.array([.0, 1.048, .104])
    stud('lenco-no', p, (0, .2, 1), .019, 'body', red, 'chest', h=.8, sides=12)
    for k in (1, -1): leaf('lenco-ponta', [p, p + (k * .026, -.012, .012), p + (k * .052, -.034, .008)], (0, 0, 1), lambda t: .016 * np.sin(np.clip(t * .8 + .16, 0, 1) * math.pi) ** .6, red, .006, 'body', 'chest')
    # Peitilho do avental, com a marca da mão de farinha.
    f.panel('peitilho', -42, 42, .765, .968, .020, pano(CREAM, layers(hand(-.028, .885), dusted(FLOUR, .5, 14)), weave=1.2, depth=.42), folds=lambda u, v: .003 * np.cos(u * 13), cols=20, rows=8)
    for k in (1, -1): f.strap('alca', [(39 * k, .958), (48 * k, 1.010), (74 * k, 1.052), (118 * k, 1.048), (150 * k, .960), (166 * k, .800)], .022, .007, pano(CREAM, weave=1.2, depth=.35), .018)
    pack()


def hand(x0, y0):
    """Marca de mão na altura da barriga."""
    def marks(s, col):
        x, y, on = s.x - x0, s.y - y0, s.z > 0
        d = np.hypot(x / .022, y / .021) - 1
        for dx, high in ((-.017, .024), (-.006, .033), (.006, .033), (.017, .025)):
            d = np.minimum(d, np.maximum(np.abs(x - dx * (1 + (y - .01) * 12)) / .0052 - 1, np.abs(y - high * .62) / (high * .62) - 1))
        d = np.minimum(d, np.hypot((x - .028 - (y + .002) * .5) / .007, (y - .004) / .017) - 1)
        return blend(col, rgb('#e9c796'), .85 * smooth(.14, -.05, d) * on)
    return marks


def pack():
    """Cesto de pães nas costas."""
    fn = basket('cesto', (0, 0, -.205), .112, .070, .735, .965, 'body', 'chest', WOOD, .84)
    P = np.stack(fn(np.linspace(0, 1, 37), np.ones(37)), 1)
    tube('pano-cesto', P + (0, .010, 0), lambda t: (.019 + .004 * math.sin(t * TAU * 8), .012), 'body', pano(FLOUR, gingham(RED, .030, .5), depth=.35), 'chest', sides=9, up=(0, 1, 0))
    for x, z, dx, dz, h, r in ((-.062, -.200, -.085, -.012, .330, .030), (.004, -.226, .012, -.030, .390, .032), (.066, -.200, .080, -.006, .300, .030)):
        b = np.array([x, .880, z])
        bread('baguete', [b, b + (dx * .5, h * .5, dz * .5), b + (dx, h, dz)], r)
    bread('pao', [(-.052, .985, -.180), (.0, .998, -.170), (.052, .985, -.180)], .036, cuts=3)
    for k in (1, -1):
        tube('cesto-alca', way([(k * .066, .945, -.130), (k * .100, 1.048, -.060), (k * .104, 1.060, .030), (k * .118, .985, .098), (k * .140, .880, .070), (k * .128, .790, -.060), (k * .084, .775, -.140)])(np.linspace(0, 1, 26)), lambda t: (.012, .005), 'body', couro(BROWN, worn=.6), 'chest', sides=8, up=(k * 1., 0, .3))


def below(f):
    trousers(pano(BROWN, layers(gingham('#4d3524', .040, .45), lambda s, col: blend(col, rgb('#d9c3a3'), .30 * smooth(.35, .9, noise(s.p, 16, 5)) * smooth(.30, .45, s.y))), weave=1.2, depth=.4), [(.09, .056), (.16, .062), (.24, .067), (.35, .071), (.5, .076), (.60, .074), (.66, .066)], y0=.105, rows=9)
    mirrored(lambda: grid('barra', leg_at(lambda y: .0665 + 0 * y, .098, .134), 20, 2, 'legs', pano('#a67a52', weave=1.2), 'leg', lip=(.006, .006)))
    # Saia do avental: até o joelho, com a barra vermelha e o bolso da colher de pau e do rolo.
    cloth = pano(CREAM, layers(stripes((.452, .0045, RED), (.470, .0022, RED)), dusted('#ecd2a6', .40, 15, 2)), weave=1.2, depth=.42)
    f.panel('avental', -80, 80, .428, .770, lambda y: .022 + .010 * smooth(.74, .60, y), cloth, .030, 1.6, lambda u, v: .007 * np.cos(u * 17) * (1 - v) ** 1.5, 30, 10, .007, part='legs', weight='skirt', sway=1)
    f.panel('bolso', -40, 34, .560, .672, lambda y: .046 + .014 * smooth(.56, .68, y), pano('#f6e3c0', stripes((.662, .0030, RED)), weave=1.2, depth=.4), .014, 1.4, None, 16, 4, .006, part='legs', weight='skirt', sway=1)
    f.belt(.772, .012, pano(CREAM, weave=1.2, depth=.35), .028)
    for k in (1, -1):  # laço do avental, atrás
        p, _ = f.spot(180, .772, .032)
        leaf('laco', [p, p + (k * .045, .014, -.010), p + (k * .080, -.010, -.006)], (0, 0, -1), lambda t: .022 * np.sin(np.clip(t * .86 + .10, 0, 1) * math.pi) ** .7, pano(CREAM, depth=.4), .008, 'legs', 'hips')
        tube('laco-ponta', [p, p + (k * .022, -.060, -.008), p + (k * .034, -.130, -.004)], lambda t: (.011 + .003 * t, .003), 'legs', pano(CREAM, depth=.4), 'hips', sides=8, up=(0, 0, -1))
    a, b = f.spot(-27, .600, .044)[0], f.spot(-40, .800, .060)[0]
    pin('rolo', a - unit(b - a) * .01, b, [(0, .020), (.60, .020), (.62, .012), (.66, .009), (.72, .014), (.90, .0145), (.97, .010), (1, .003)], couro(WOOD, marks=dusted(FLOUR, .5, 60), worn=.5), 'legs', 'skirt', sway=1)
    a = f.spot(16, .610, .046)[0]
    b = a + (.022, .165, .016)
    tube('colher', [a, (a + b) / 2, b], .0065, 'legs', couro(WOOD, worn=.4), 'skirt', sides=8, sway=1)
    ball('colher-concha', b + (.003, .022, .002), (.019, .027, .009), couro(WOOD, worn=.4), 'legs', 'skirt', seg=14, rings=8, sway=1)
