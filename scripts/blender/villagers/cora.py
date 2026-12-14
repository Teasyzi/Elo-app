# Cora, a estalajadeira: lenço de bolinhas amarrado no alto, vestido vinho de gola de renda, avental com o bule bordado, xale
# de crochê nos ombros e o molho de chaves que faz barulho antes de ela chegar.
import math

import numpy as np

from elo_kit import blend, block, grid, heart_at, mirrored, mix, rgb, smooth, stud, tube
from gear_kit import torus
from paints import gold, steel
from plush_kit import AY, ball, knit, leaf, unit
from wear_kit import Figure, angle, apart, boots, cord, couro, creases, cuffs, gem, hands, hoop, layers, over_skirt, pano, pleats, skirt, skull, stripes, trousers

WINE, DEEP, CREAM, TEAL, ROSE, BROWN = '#97304d', '#5f1a33', '#fff5e6', '#3c8f8a', '#f2a9b8', '#6b4128'


def build():
    f = Figure('f')
    apart('over'); kerchief()
    apart('body'); body(f)
    apart('legs'); below(f)
    apart('feet')
    boots(couro(BROWN, lambda s: [s.y - .150], worn=.5), couro('#2f1d14'), .175, [(.05, .050), (.10, .052), (.175, .058)], extra=lambda fn: hoop('bota-borda', fn, .94, .014, .006, couro('#8c5a38'), 24, part='feet', weight='boot'))
    for y, z in ((.094, .040), (.080, .060), (.118, .050)):
        mirrored(lambda y=y, z=z: tube('cadarco', [(.060, y - .012, z), (.083, y + .006, z + .010), (.106, y - .012, z)], .0046, 'feet', cord(CREAM), 'foot', sides=7))


def kerchief():
    """Lenço dobrado que amarra em cima da cabeça; colher de chá espetada no coque; brincos de pérola."""
    def dots(s, col):
        x, y = np.arctan2(s.x, s.y - 1.30) * .25 / .030, (s.z + .5) / .026
        return blend(col, rgb(CREAM), smooth(.0078, .0062, np.hypot((x + .5 * (np.floor(y) % 2)) % 1 - .5, y % 1 - .5) * .028))
    red = pano(WINE, dots, weave=.6, depth=.35)

    def band(u, v):
        t, v = np.radians(mix(-112, 112, np.asarray(u, float))), np.asarray(v, float)
        w = .052 * np.cos(np.clip(np.abs(t) / 1.96, 0, 1) * 1.25) + .004
        z = mix(w, -w, v)
        r = .2270 + .006 * np.sin(v * math.pi) - .55 * z ** 2 + .0035 * np.sin(v * 14)
        return r * np.sin(t), 1.300 + (r - .004) * np.cos(t), .058 - .018 * np.cos(t) + z - .05 * (1 - np.cos(t))
    grid('lenco', band, 40, 7, 'over', red, 'head', closed=False, solid=.006)
    p = np.array([.056, 1.522, .050])
    flat = pano(WINE, lambda s, col: blend(col, rgb(CREAM), smooth(.0072, .0058, np.hypot((s.x / .027 + .5 * (np.floor(s.y / .023) % 2)) % 1 - .5, (s.y / .023) % 1 - .5) * .025)), weave=.6, depth=.35)
    stud('lenco-no', p, (.2, 1, .25), .026, 'over', flat, 'head', h=.9, sides=14)
    for k, long, rise in ((1, .105, .052), (-1, .098, .060)):
        leaf('lenco-ponta', [p, p + (k * long * .5, rise, .006), p + (k * long, rise * .72, .014)], (0, -.25, 1), lambda t: .030 * np.sin(np.clip(t * .78 + .10, 0, 1) * math.pi) ** .7, flat, .011, seg=12, rows=8)
    silver = steel('#c9d4e2')
    a, b = np.array([.128, 1.565, -.050]), np.array([-.112, 1.462, -.112])
    tube('colher', [a, (a + b) / 2, b], lambda t: .0062 + .002 * t, 'over', silver, 'head', sides=8)
    ball('colher-concha', a + unit(a - b) * .024, (.027, .020, .010), silver, seg=14, rings=8)
    for k in (1, -1): ball('brinco', skull(k * 88, -24, .004)[0], .0135, pano('#fffaf2', weave=0, depth=.1, shine=.3), seg=12, rings=8)


def lace(x, y, step):
    """Furinhos de renda."""
    return smooth(.30, .22, np.hypot((x / step) % 1 - .5, (y / step) % 1 - .5))


def sprigs(across, sx, sy, r):
    """Pontinhos rosa desencontrados no pano; across(s): medida em volta, em metros."""
    def marks(s, col):
        x, y = across(s) / sx, s.y / sy
        return blend(col, rgb(ROSE), .75 * smooth(r * 1.15, r * .8, np.hypot((x + .5 * (np.floor(y) % 2)) % 1 - .5, y % 1 - .5) * sx))
    return marks


def body(f):
    f.neck()
    dress = pano(WINE, layers(sprigs(lambda s: np.where(np.abs(s.x) > .165, np.abs(s.x), np.arctan2(s.x, s.z) * .135), .034, .030, .0038), creases(11, .25)), weave=.8, depth=.4)
    f.wrap('vestido', dress, .720, 1.074, .009, rows=11, cols=46)
    # Gola redonda de renda e camafeu.
    f.wrap('gola', pano(CREAM, lambda s, col: blend(col, col * .55, .8 * lace(np.arctan2(s.x, s.z) * .12, s.y, .0125) * smooth(1.040, 1.030, s.y)), weave=.4, depth=.25), lambda a: 1.004 - .010 * np.cos(np.radians(a * 12)), 1.080,
           lambda y: .016 + .006 * smooth(1.06, 1.01, y), gap=lambda y: 3 + 14 * smooth(1.06, 1.00, y), rows=6, cols=70, solid=.005)
    p, n = f.spot(0, 1.040, .022)
    gem(p, n, .0135, ('#3c8f8a', '#1b4f4c', '#c9fff4'), 'body', 'chest')
    f.buttons([(0, y) for y in (.995, .960)], .0075, pano('#fffaf2', weave=0, shine=.3), .012)
    # Mangas: bufante no ombro e justa no braço, com punho de renda.
    f.sleeves(dress, [(.10, .082), (.15, .092), (.195, .086), (.225, .064), (.30, .057), (.385, .049)], .388, root=.088, cols=26, vs=[0, .06, .13, .20, .3, .36, .42, .48, .56, .68, .84, 1])
    cuffs('punho', [(.366, .054), (.392, .0575), (.414, .052)], .368, .412, pano(CREAM, lambda s, col: blend(col, col * .55, .7 * lace(np.arctan2(s.z, s.y - AY) * .05, np.abs(s.x), .011)), weave=.4, depth=.25), rows=4, lip=(.005, .005))
    hands(.385)
    shawl(f)
    f.panel('peitilho', -36, 36, .772, .952, .020, pano(CREAM, teapot(0, .866, .046), weave=1., depth=.35), cols=20, rows=8)
    for k in (1, -1): f.strap('alca', [(34 * k, .940), (42 * k, 1.000), (70 * k, 1.050), (118 * k, 1.046), (150 * k, .960), (166 * k, .800)], .026, .007, pano(CREAM, weave=1., depth=.35), .018)


def teapot(x0, y0, r):
    """Bule bordado, com um coração no vapor."""
    def marks(s, col):
        x, y, on = s.x - x0, s.y - y0, (s.z > 0) * 1.
        pot = np.hypot(x / (r * .62), (y + r * .22) / (r * .50)) - 1
        lid = np.maximum(np.hypot(x / (r * .36), (y - r * .20) / (r * .22)) - 1, (r * .16 - y) / r)
        knob = np.hypot(x / (r * .09), (y - r * .46) / (r * .09)) - 1
        spout = np.maximum(np.abs((y + r * .10) - (x - r * .55) * 1.1) / (r * .12) - 1, np.abs(x - r * .74) / (r * .24) - 1)
        handle = np.abs(np.hypot((x + r * .66) / (r * .30), (y + r * .14) / (r * .32)) - 1) / .24 - 1
        d = np.minimum.reduce([pot, lid, knob, spout, np.where(x < -r * .45, handle, 9)])
        col = blend(col, rgb(TEAL), .95 * smooth(.08, -.04, d) * on)
        col = blend(col, rgb(CREAM), .95 * smooth(.10, .02, np.abs(np.hypot(x / (r * .20), (y + r * .22) / (r * .20)) - 1)) * on)
        return blend(col, rgb('#e0526e'), .95 * smooth(1.06, .96, heart_at(x - r * .98, y - r * .62, r * .26)) * on)
    return marks


def shawl(f):
    """Xale de crochê caído nos ombros, com franja."""
    yarn = knit(TEAL, (CREAM, lambda s: np.clip(smooth(.14, .10, np.abs(s.v - .20)) + smooth(.10, .07, np.abs(s.v - .48)), 0, 1)), 15, 46, lambda s: s.v, lambda s: s.u)

    def fn(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        k = np.clip(np.sin(u * math.pi), 0, 1)  # mais comprido atrás
        y = mix(1.030 - .062 * (1 - k) - .175 * k ** 1.5, 1.068 - .022 * (1 - k), v)
        a = np.radians(mix(40, 320, u))
        over = smooth(.58, .95, np.abs(np.sin(a)))  # no ombro o xale monta na manga e desce com o braço
        z0 = .100 * np.clip(np.cos(a) * 1.35, -.98, .98)
        saddle = np.sign(np.sin(a)) * mix(.205, .088, v), AY + np.sqrt(.108 ** 2 - z0 ** 2) + .004 * np.cos(u * 40) * (1 - v), z0
        return tuple(mix(p, q, over) for p, q in zip(f.at(a, y, .026 + .010 * (1 - v) + .006 * np.cos(u * 40) * (1 - v)), saddle))
    grid('xale', fn, 56, 8, 'body', yarn, 'torso', closed=False, solid=.009)
    for i in range(34):
        p, q = (np.array([float(c) for c in fn((i + .5) / 34, v)]) for v in (.02, .10))
        o = unit((p[0], 0, p[2]))
        down = unit(unit(p - q) + (0, -.35, 0))
        tube('franja', [p - down * .006, p + o * .003 + down * .020, p + o * .002 + down * .042], lambda t: .0062 * (1 - .35 * t), 'body', cord(TEAL if i % 3 else CREAM), 'torso', sides=5)


def below(f):
    trousers(pano(CREAM), y0=.46, hip=-.002, rows=5)
    skirt('anagua', pano(CREAM, pleats(24, .5), weave=.6, depth=.3), [(.12, .256), (.35, .196)], .128, .34, waves=(24, .007), cols=90, rows=5, solid=.007, hem=lambda d: .006 * np.abs(np.sin(np.radians(d * 12))))
    gown = skirt('saia', pano(WINE, layers(sprigs(lambda s: np.radians(angle(s)) * .20, .042, .036, .0042), pleats(17, .55), stripes((.196, .0050, DEEP), (.212, .0022, CREAM))), depth=.4), [(.155, .272), (.35, .238), (.55, .192), (.68, .156), (.775, .131)], .155, .778, waves=(17, .010), cols=96, rows=11)
    edge = lambda s, col: blend(blend(col, col * .55, .7 * lace(s.x, s.y, .0135) * smooth(.300, .290, s.y)), rgb(TEAL), .9 * smooth(.0026, .0014, np.abs(s.y - .312)))
    grid('avental', over_skirt(gown, lambda v: mix(30, 42, 1 - np.asarray(v)), .165, .012), 24, 10, 'legs', pano(CREAM, layers(edge, creases(9, .25)), weave=1., depth=.35), 'skirt', closed=False, solid=.006, sway=1)
    f.belt(.770, .016, pano(CREAM, weave=1., depth=.3), .026)
    for k in (1, -1):  # laço atrás
        p, _ = f.spot(180, .772, .030)
        leaf('laco', [p, p + (k * .060, .020, -.016), p + (k * .104, -.012, -.010)], (0, 0, -1), lambda t: .030 * np.sin(np.clip(t * .86 + .10, 0, 1) * math.pi) ** .7, pano(CREAM, depth=.4), .010, 'legs', 'hips')
        tube('laco-ponta', [p, p + (k * .034, -.090, -.030), p + (k * .050, -.200, -.052)], lambda t: (.016 + .006 * t, .003), 'legs', pano(CREAM, depth=.4), 'skirt', sides=8, up=(0, 0, -1), sway=1)
    # Molho de chaves na cintura.
    p, _ = f.spot(50, .742, .044)
    torus('argola', p, .030, .0042, gold(), 'legs', 'hips', 'z', n=22, sides=7)
    for i, (dx, long, tone) in enumerate(((-.016, .062, gold()), (.002, .076, steel('#b9c4d4')), (.019, .056, gold('#c98f35', '#5f3510', '#ffe3a0')))):
        a = p + (dx, -.027, .003 + .003 * i)
        b = a + (dx * .7, -long, .004)
        tube('chave', [a, b], .0040, 'legs', tone, 'hips', sides=7)
        torus('chave-anel', a + (0, .002, 0), .0105, .0034, tone, 'legs', 'hips', 'z', n=14, sides=6)
        for q in (.0, .012): block('chave-dente', b + (.007, q + .002, 0), (.013, .0055, .0045), 'legs', tone, 'hips')
    # Pano de prato preso no cinto.
    f.panel('pano', -70, -40, .600, .775, .036, pano('#fdf7ea', stripes((.618, .004, '#d8402f'), (.630, .002, '#d8402f')), weave=1.5, depth=.4), .030, 1.3, lambda u, v: .006 * np.cos(u * 10), 10, 6, part='legs', weight='skirt', sway=1)
