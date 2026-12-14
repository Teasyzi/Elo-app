# Bruxo e bruxa da floresta: chapéu torto e remendado com cogumelos, poções acesas no cinto, xale de penas de corvo e
# vassoura nas costas. Nada de estrelas: quem lê o céu é o mago (wizard.py).
import math

import numpy as np

from elo_kit import TAU, along, block, blend, curve, grid, mirrored, mix, noise, rgb, smooth, stud, trim, tube
from gear_kit import band, both, chrome, glow, hose, seam, solid, torus
from paints import gold
from plush_kit import AY, ball, leaf, turn, unit, way
from wear_kit import BARE_R, SHOE_V, Figure, apart, arm_at, bare_legs, boots, cord, couro, creases, cuffs, hands, hoop, lathe, leg_at, lined, pano, pleats, shoe_at, skirt, sole, trousers

PLUM, MOSS, ORANGE, BONE, BARK, POTION, NIGHT = '#4a2a63', '#5f7d2f', '#f2872b', '#efe3c6', '#7a4d2c', '#8dff3d', '#2a2038'
BRASS = gold('#c98f35', '#5f3510', '#ffe3a0')


def patchwork(*spots):
    """Remendos costurados: (x, y, meia largura, cor)."""
    def marks(s, col):
        for x, y, w, tone in spots:
            a, b = s.x - x, s.y - y
            d = np.maximum(np.abs(a), np.abs(b * .9)) - w
            on = s.z > 0
            col = np.where(((d < 0) & on)[:, None], rgb(tone) * (1 + .12 * noise(s.p, 60))[:, None], col)
            run = np.sin((a + b) * 620) > -.1
            col = blend(col, rgb(BONE), .95 * smooth(.0030, .0016, np.abs(d + .0045)) * run * on)
        return col
    return marks


def build(who):
    lady = who == 'f'
    apart('over'); hat(lady)
    apart('body'); body(who)
    apart('legs'); below(who)
    apart('feet'); feet(lady)


# ---------- Chapéu ----------
def hat(lady):
    """Cone mole que dobra para o lado, com amassados, remendo, fita com fivela, cogumelos e folhas."""
    base = PLUM if lady else NIGHT

    stain = lambda s, col: blend(col, col * np.array([.55, .6, .5]), .5 * smooth(.1, .6, noise(s.p, 9)))
    felt = pano(base, both(stain, patchwork((-.080, 1.540, .036, MOSS if lady else '#6b4a8c'))), weave=1.8, depth=.6, folds=(9, 16, 9))
    ripple = lambda x, y, z: (x, y + smooth(.24, .40, np.hypot(x, z)) * (.030 * np.sin(np.arctan2(x, z) * 3 + .6) + .014 * np.sin(np.arctan2(x, z) * 5)), z * np.where(z < 0, 1.12, 1))
    lathe('aba', [(.212, 1.402), (.232, 1.380), (.330, 1.374), (.396, 1.384), (.400, 1.392), (.390, 1.400), (.270, 1.406), (.236, 1.416)], felt, ripple, cols=64)
    # A copa segue uma linha torta: sobe, tomba para o lado e a ponta cai.
    spine = [(0, 1.395, -.012), (-.004, 1.480, -.014), (.004, 1.570, -.022), (.030, 1.660, -.036), (.082, 1.735, -.052), (.152, 1.772, -.064), (.222, 1.752, -.072), (.262, 1.690, -.076)]
    fat = curve([(0, .246), (.13, .236), (.28, .198), (.42, .158), (.56, .116), (.70, .076), (.84, .042), (.95, .019), (1, .006)])
    line = way(spine)(np.linspace(0, 1, 30))
    tube('copa', line, lambda t: (float(fat(t)) * (1.07 - .07 * t) * (1 + .045 * math.sin(t * 38) * smooth(.12, .3, t)), float(fat(t)) * (1 + .055 * math.sin(t * 34 + 1) * smooth(.12, .3, t))), 'over', felt, 'head', sides=30, up=(0, 0, 1), sharp=80)
    lathe('fita', [(.240, 1.410), (.253, 1.416), (.248, 1.462), (.236, 1.468)], pano(ORANGE if lady else MOSS, weave=1.4, depth=.5), lambda x, y, z: (x, y, z * np.where(z < 0, 1.13, 1)), cols=48)
    a = turn(30) * TAU  # fivela de latão
    k = (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** (-1 / 5)
    P = np.stack([np.sin(a) * k * .038, 1.440 + np.cos(a) * k * .032, .262 + 0 * a], 1)
    trim('fivela', P, np.tile([0, .12, 1.], (30, 1)), .012, .010, 'over', BRASS, 'head')
    tube('fivela-pino', [(-.036, 1.440, .264), (0, 1.441, .268), (.036, 1.440, .264)], .0048, 'over', BRASS, 'head', sides=7)
    # Cogumelos e folhas que nasceram na aba.
    dots = lambda s, col: blend(col, rgb(BONE), smooth(.45, .58, np.sin(s.u * TAU * 4) * np.sin(s.v * 15)))
    for x, z, h, r in ((.205, .205, .060, .038), (.262, .150, .042, .028), (.160, .262, .034, .022)):
        y = 1.402 + .012
        tube('cogumelo-pe', [(x, y - .01, z), (x + .004, y + h * .6, z), (x + .002, y + h, z)], lambda t: .011 - .003 * t, 'over', pano(BONE), 'head', sides=9)
        ball('cogumelo', (x + .002, y + h, z), (r, r * .72, r), solid('#e2452f' if r > .03 else ORANGE, dots, gloss=.6), seg=18, rings=9)
    for i, (dx, dz, tone) in enumerate(((-.22, .17, MOSS), (-.255, .115, '#8aa63b'), (-.19, .215, ORANGE))):
        leaf('folha', [(dx, 1.408, dz), (dx * 1.22, 1.440, dz * 1.2), (dx * 1.46, 1.424, dz * 1.36)], (0, 1, .2), lambda t: .034 * np.sin(np.clip(t * .94 + .05, 0, 1) * math.pi) ** .8, pano(tone, depth=.5), .006)
    tube('ponta', [(.262, 1.692, -.076), (.268, 1.660, -.076), (.266, 1.630, -.076)], .004, 'over', cord(ORANGE), 'head', sides=6)  # sininho na ponta
    ball('sino', (.266, 1.610, -.076), (.021, .023, .021), BRASS, seg=16, rings=9)


# ---------- Tronco ----------
def body(who):
    f, lady = Figure(who), who == 'f'
    f.neck()
    cloth = PLUM if lady else '#4d5a2c'
    if lady:
        lace = lambda s, col: blend(col, rgb(ORANGE), smooth(.0034, .0020, np.abs(np.abs(s.x) - .020 * np.abs(((s.y / .046) % 1) * 2 - 1))) * (s.z > 0) * (s.y < .925) * (s.y > .785))
        f.wrap('corpete', pano(PLUM, both(lace, seam(lambda s: np.abs(s.x), .052)), weave=.8, depth=.4), .715, 1.030, .010, rows=12, cols=44)
        f.wrap('blusa', pano(BONE, creases(16, .4), weave=.8, depth=.4), .930, 1.076, lambda y: .013 + .004 * np.sin(y * 90), rows=5, cols=44)
    else:
        f.wrap('tunica', pano(cloth, both(creases(13, .5), patchwork((.050, .858, .026, BARK))), weave=1.6, depth=.5), .690, 1.076, .012, rows=13, cols=46, folds=lambda th, y: .005 * np.cos(th * 11) * smooth(.80, .70, y))
        f.strap('cordao', [(-12, 1.050), (-6, .985), (0, .930)], .009, .007, cord(BARK), .018)
        f.strap('cordao', [(12, 1.050), (6, .985), (0, .930)], .009, .007, cord(BARK), .018)
        p, n = f.spot(0, .918, .024)
        leaf('dente', [p + (0, .012, 0), p + (.004, -.014, .004), p + (.010, -.036, .002)], (0, 0, 1), lambda t: .012 * (1 - t) + .002, solid(BONE, gloss=.6), .008, 'body', 'chest', seg=10, rows=6)
    # Xale de penas de corvo: três fileiras em volta dos ombros.
    for row, (y, r, n_, long) in enumerate(((.975, .172, 20, .098), (1.012, .150, 18, .090), (1.046, .124, 16, .080))):
        for i in range(n_):
            a = (i + .5 * (row % 2)) / n_ * TAU
            if math.cos(a) > .90 and row < 2: continue
            o = np.array([math.sin(a), 0, math.cos(a) * .84])
            wide = 1 + .34 * abs(math.sin(a))
            p = o * r * wide * .84 + (0, y + .028, -.004)
            tone = ('#2b2640', '#3b3358', '#241f33')[(i + row) % 3]
            leaf('pena', [p, p + o * .040 + (0, -long * .45, 0), p + o * .052 + (0, -long, 0)], o + (0, .35, 0), lambda t: .031 * np.sin(np.clip(t * .86 + .12, 0, 1) * math.pi) ** .7, pano(tone, lambda s, col: blend(blend(col, col * .5, .7 * smooth(.10, .03, np.abs(((s.u * 2) % 1) - .5))), rgb('#6f7fd0'), .22 * smooth(.5, .9, s.v)), shine=.14, weave=.3), .007, 'body', 'chest', seg=10, rows=5, dup=f'pena{row}{(i + row) % 3}')
    f.high_collar(pano(NIGHT, weave=1.2), 1.066, .034, .078)
    p, n = f.spot(0, 1.018, .050)  # broche: olho de âmbar
    stud('broche', p, n, .027, 'body', BRASS, 'chest', h=.5, sides=20)
    stud('broche-olho', p + n * .011, n, .018, 'body', glow(ORANGE, lambda s: .0 * s.x), 'chest', h=.6, sides=18)
    tube('broche-pupila', [p + n * .0225 + (0, .012, 0), p + n * .0245, p + n * .0225 + (0, -.012, 0)], lambda t: .0042 * math.sin(math.pi * (t * .9 + .05)) + .0008, 'body', solid('#1a0f08'), 'chest', sides=7, up=(0, 0, 1))
    # Mangas largas e rasgadas.
    R = curve([(.10, .074), (.17, .070), (.25, .070), (.32, .082), (.385, .100)])
    f.sleeves(lined(pano(NIGHT if lady else BARK, creases(12, .5, 'v'), weave=1.6, depth=.5)), R, end=.372, root=.084, cols=26, vs=[0, .06, .13, .20, .3, .42, .55, .68, .80, .90, 1], solid=.007, inner=.5)
    cuffs('faixa', [(.300, .052), (.420, .044)], .318, .416, pano(BONE, lambda s, col: blend(col, col * .5, .6 * (np.abs(np.sin(np.abs(s.x) * 270 + s.z * 30)) < .25)), weave=1.4), rows=4)
    hands(.40)
    belt(f, lady)
    broom()


def bottle(at, r, h, liquid, tone):
    """Garrafinha: vidro com a poção acesa, gargalo e rolha."""
    x, y, z = at
    prof = np.array([(.001, 0), (r * .7, .002), (r, h * .16), (r, h * .42), (r * .55, h * .62), (r * .34, h * .70), (r * .34, h * .84), (r * .46, h * .86), (r * .46, h * .92), (.001, h * .93)])
    t = np.linspace(0, 1, len(prof))
    full = lambda s: smooth(y + h * .50, y + h * .47, s.y)

    def paint(s):
        f_ = full(s)
        col = blend(np.repeat(rgb(tone)[None], len(s.x), 0), rgb(liquid), f_)
        bubble = smooth(.5, .7, noise(s.p, 130, 2)) * f_
        col = blend(col, np.minimum(rgb(liquid) * .5 + .6, 1), bubble + .8 * smooth(.10, .04, np.abs(((s.u + .12) % 1) - .0)) * 1.0)
        return col, np.where(f_ > .5, 1.75, .4)
    grid('frasco', lambda u, v: (x + np.interp(v, t, prof[:, 0]) * np.sin(u * TAU), y + np.interp(v, t, prof[:, 1]), z + np.interp(v, t, prof[:, 0]) * np.cos(u * TAU)), 16, 0, 'body', paint, 'spine', vs=t, sharp=70)
    tube('rolha', [(x, y + h * .88, z), (x, y + h * 1.04, z)], r * .40, 'body', pano('#c99560', weave=2), 'spine', sides=9)


def belt(f, lady):
    f.belt(.762, .020, couro(BARK, worn=.7), .026 if lady else .024)
    f.buckle(.762, .034, .026, BRASS, .032)
    for th, r, h, liquid in ((44, .026, .094, POTION), (70, .021, .078, '#ff5fd2'), (-70, .023, .086, '#4fd8ff')):
        p, n = f.spot(th, .690, .062)
        bottle(p, r, h, liquid, '#cfe8d8')
        tube('laco', [f.spot(th, .768, .034)[0], p + (0, h * .80, 0)], .0042, 'body', cord(BARK), 'spine', sides=6)
    p, n = f.spot(-42, .722, .056)  # bolsinha de ervas
    ball('bolsa', p, (.040, .038, .032), couro('#8a5a34', worn=.6), 'body', 'spine', seg=18, rings=10)
    torus('bolsa-laco', p + (0, .032, 0), .022, .006, cord(BONE), 'body', 'spine', n=16, sides=6)
    for k, tone in ((-.012, '#8aa63b'), (.010, MOSS), (.0, ORANGE)): leaf('erva', [p + (k, .034, 0), p + (k * 1.8, .062, .008), p + (k * 2.6, .078, .016)], (0, 0, 1), lambda t: .010 * np.sin(np.clip(t + .08, 0, 1) * math.pi), pano(tone), .004, 'body', 'spine', seg=8, rows=5)


def broom():
    """Vassoura de galhos atravessada nas costas."""
    a, b = np.array([.215, 1.235, -.185]), np.array([-.205, .640, -.205])
    d = unit(b - a)
    knots = lambda t: .0135 * (1 + .12 * math.sin(t * 31)) + (.003 if t < .04 else 0)
    tube('cabo', [a + (b - a) * t + np.array([.006 * math.sin(t * 9), 0, .004 * math.cos(t * 7)]) for t in np.linspace(0, 1, 13)], knots, 'body', couro('#8a5c36', marks=lambda s, col: blend(col, col * .5, .6 * smooth(.2, .9, noise(s.p, (60, 12, 60)))), worn=.5), 'chest', sides=10)
    straw = pano('#d9a94f', lambda s, col: blend(col, col * .42, .75 * smooth(-.1, -.9, np.sin(s.u * TAU * 17 + s.v * 4))), weave=.5, depth=.4)
    X = unit(np.cross(d, (0, 0, 1)))
    Z = np.cross(X, d)
    R = curve([(0, .020), (.12, .034), (.22, .030), (.45, .062), (.8, .072), (1, .066)])

    def brush(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        w = R(v) * (1 + .10 * np.sin(u * TAU * 9) * v)
        end = .02 * np.sin(u * TAU * 11) * smooth(.8, 1, v)
        return tuple(b[i] + d[i] * (v * .235 - .025 + end) + X[i] * w * np.sin(u * TAU) * 1.12 + Z[i] * w * np.cos(u * TAU) * .72 for i in range(3))
    grid('palha', brush, 34, 9, 'body', straw, 'chest', lip=(0, .02), lip_depth=.02)
    for q in (.030, .052): tube('palha-fio', [b + d * q + (X * math.sin(t) * 1.12 + Z * math.cos(t) * .72) * .036 for t in np.linspace(0, TAU, 17)], .0055, 'body', cord(ORANGE), 'chest', sides=6)


# ---------- Da cintura para baixo ----------
def below(who):
    lady = who == 'f'
    tatter = lambda d: .022 * np.sign(np.sin(np.radians(d * 9))) * np.abs(np.sin(np.radians(d * 9))) ** .5 + .014 * np.sin(np.radians(d * 23))
    if lady:
        rings = lambda s, col: np.where((((s.y / .052) % 1) < .5)[:, None], rgb(MOSS), rgb(NIGHT))
        trousers(pano(NIGHT), y0=.50, hip=-.002, rows=5)
        mirrored(lambda: grid('meia', leg_at(lambda y: BARE_R(y) + .002, .072, .56), 20, 12, 'legs', pano(NIGHT, rings, weave=.6, depth=.25), 'leg'))
        under = skirt('anagua', pano(ORANGE, pleats(18, .6), weave=1.0, depth=.4), [(.315, .276), (.55, .190), (.735, .146)], .330, .735, waves=(18, .010), cols=90, rows=8, solid=.008, hem=tatter)
        top = skirt('saia', pano(PLUM, both(pleats(13, .65), patchwork((.115, .520, .032, MOSS))), weave=1.5, depth=.5), [(.40, .282), (.57, .200), (.745, .150)], .415, .745, waves=(13, .016), cols=90, rows=8, solid=.009, hem=lambda d: 1.6 * tatter(d + 9))
        hoop('saia-fio', top, .10, .006, .004, cord(ORANGE), 90, part='legs', weight='skirt', sway=1)
    else:
        trousers(pano(BARK, creases(9, .45), weave=1.6, depth=.5), [(.09, .058), (.16, .066), (.24, .070), (.35, .072), (.5, .076), (.60, .074), (.66, .066)], y0=.16, rows=10)
        robe = skirt('manto', pano(NIGHT, both(pleats(12, .65), patchwork((.135, .430, .034, '#6b4a8c'), (-.120, .350, .030, MOSS))), weave=1.7, depth=.55), [(.20, .268), (.45, .214), (.62, .176), (.745, .150)], .205, .745, waves=(12, .015), cols=90, rows=10, solid=.010, hem=lambda d: 1.5 * tatter(d))


def feet(lady):
    """Sapatos de bico virado, com fivela."""
    hide = couro(NIGHT if lady else BARK, worn=.6)
    tall = .150 if lady else .235
    shaft = boots(hide, couro('#2a1a12'), tall, [(.05, .052), (.10, .054), (.16, .062), (.24, .072)], extra=lambda fn: hoop('cano-dobra', fn, .92, .024, .009, couro(ORANGE if lady else MOSS, worn=.5), 28, part='feet', weight='boot'))

    def side():
        tube('bico', [(.0875, .038, .120), (.0905, .046, .160), (.0920, .078, .188), (.0910, .104, .180), (.0900, .104, .162)], lambda t: .029 * (1 - t) ** .7 + .006, 'feet', hide, 'foot', sides=12, up=(1, 0, 0))
        ball('bico-sino', (.0900, .098, .156), .0125, BRASS, 'feet', 'foot', seg=12, rings=7)
        block('fivela', (.083, .100, .052), (.044, .012, .034), 'feet', BRASS, 'foot')
        block('fivela-fundo', (.083, .1035, .052), (.028, .012, .018), 'feet', hide, 'foot')
    mirrored(side)
