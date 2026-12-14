# Mago das Estrelas: astrônomo da corte. Chapéu de cone sem aba, com a lua crescente na ponta, manto aberto com constelações
# bordadas em ouro que brilham, mangas de sino, túnica de marfim, faixa dourada e o astrolábio no peito.
import math

import numpy as np

from elo_kit import TAU, along, block, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from gear_kit import HEAD, back, band, both, chrome, front, glow, seam, solid, torus
from paints import gold
from plush_kit import AY, ball, unit
from wear_kit import Figure, apart, border, boots, cape, couro, creases, cuffs, hands, hoop, lathe, lined, pano, pleats, skirt, trousers

ROYAL, DEEP, IVORY, AMBER, SKY = '#2446b8', '#16245f', '#f7f0dc', '#ffcf4d', '#9fd0ff'
GOLD = gold('#edb02f', '#83500f', '#fff2bf')


def build():
    apart('over'); cone()
    apart('body'); robe()
    apart('legs'); gown()
    apart('feet')
    boots(couro(DEEP, worn=.4), couro('#3a2a18'), .20, [(.05, .052), (.10, .054), (.16, .063), (.20, .067)], extra=lambda fn: hoop('bota-borda', fn, .93, .016, .007, GOLD, 26, part='feet', weight='boot'))


# ---------- Bordado do céu ----------
# Desenhos de constelação, em coordenadas de -1 a 1: cada quadro do tecido sorteia um.
SKY_MAPS = [
    [((-.75, .35), (-.30, .55), (.10, .30), (.45, .10), (.40, -.40), (.85, -.55), (.95, -.02), (.45, .10))],              # concha
    [((-.70, -.60), (-.35, -.10), (-.05, .15), (.35, .20), (.75, .65)), ((-.05, .15), (.15, -.45), (.60, -.60))],          # caçador
    [((-.80, .10), (-.40, .45), (.0, .05), (.40, .50), (.80, .15))],                                                      # rainha
    [((.0, .80), (.0, .10), (.0, -.70)), ((-.60, .25), (.0, .10), (.62, .32))],                                           # cisne
]


def constellation(x, y, w, which=0, flip=1):
    """Linhas e estrelas das constelações num quadro de meia largura w: (linha, estrela), de 0 a 1."""
    a, b, which = np.asarray(x) / w * flip, np.asarray(y) / w, np.broadcast_to(which, np.shape(x))
    line, star_ = np.zeros(len(a)), np.zeros(len(a))
    for k, paths in enumerate(SKY_MAPS):
        on = which == k
        for path in paths:
            P = np.array(path)
            for p, q in zip(P, P[1:]):
                d = q - p
                t = np.clip(((a - p[0]) * d[0] + (b - p[1]) * d[1]) / (d @ d), 0, 1)
                line = np.maximum(line, on * smooth(.026, .012, np.hypot(a - p[0] - t * d[0], b - p[1] - t * d[1])))
            for i, p in enumerate(P):
                r, th = np.hypot(a - p[0], b - p[1]), np.arctan2(a - p[0], b - p[1])
                star_ = np.maximum(star_, on * smooth(1.1, .8, r / ((.085 if i % 2 else .115) * (.45 + .9 * np.maximum(np.cos(4 * th), 0) ** 3))))
    for i in range(7):  # estrelinhas soltas
        p = np.array([math.sin(i * 5.1 + 1) * .93, math.cos(i * 3.7) * .93])
        star_ = np.maximum(star_, smooth(.040, .022, np.hypot(a - p[0], b - p[1])))
    return line, star_


def starry(base, places, weave=.7, depth=.42, extra=None):
    """Veludo com constelações: places(s) devolve (x, y, meia largura) em volta de cada ponto, ou None."""
    cloth = pano(base, extra, weave=weave, depth=depth, folds=(11, 3, 11))

    def paint(s):
        col, m = cloth(s)
        x, y, w, *which = places(s)
        line, star = constellation(x, y, w, *which)
        col = blend(blend(col, rgb('#c9973a'), .7 * line), rgb('#fff3b8'), star)
        return col, np.where(star > .5, 2.0, m)
    return paint


def around(step, high, w, shift=.5):
    """Repete o bordado em volta do corpo: um quadro a cada step graus e a cada high metros."""
    def places(s):
        a = np.degrees(np.arctan2(s.x, s.z))
        row = np.floor(s.y / high)
        k = a / step + shift * (row % 2) + .5
        i = np.floor(k)
        luck = np.abs(np.sin(i * 12.99 + row * 78.23) * 43758.5) % 1
        return (k - i - .5) * math.radians(step) * np.maximum(np.hypot(s.x, s.z), .05), (s.y / high % 1 - .5) * high, w, np.floor(luck * 3.999), np.where((luck * 7) % 1 > .5, 1, -1)
    return places


# ---------- Chapéu ----------
def cone():
    """Cone comprido, um pouco caído para trás, com a faixa de marfim, o galão em espiral e a lua na ponta."""
    def warp(x, y, z):
        h = np.clip((y - 1.44) / .48, 0, 1)
        return x + .020 * np.sin(h * 5) * h, y - .05 * h ** 3, z * np.where(z < 0, 1 + .12 * (1 - h), 1) - .150 * h ** 2.1

    def spiral(s, col):
        t = (np.arctan2(s.x, s.z) / TAU + (s.y - 1.46) / .20) % 1
        return blend(col, rgb('#d9a63a'), smooth(.060, .045, np.abs(t - .5)) * (s.y > 1.47))
    lathe('chapeu', [(.226, 1.404), (.246, 1.400), (.256, 1.440), (.228, 1.525), (.188, 1.620), (.143, 1.715), (.095, 1.808), (.049, 1.885), (.020, 1.922), (.002, 1.930)], starry(ROYAL, around(60, .150, .058), extra=spiral), warp, cols=60)
    lathe('faixa-chapeu', [(.246, 1.386), (.268, 1.392), (.274, 1.420), (.268, 1.452), (.250, 1.458)], pano(IVORY, weave=.6, depth=.3), lambda x, y, z: (x, y, z * np.where(z < 0, 1.12, 1)), cols=52)
    for y in (1.392, 1.452): torus('friso-chapeu', (HEAD[0], y, -.010), .270, (.008, .007), GOLD, 'over', 'head', n=52, kz=1.04)
    for i in range(9):  # pedras na faixa
        a = (i - 4) * .40
        p = np.array([.277 * math.sin(a), 1.422, .268 * math.cos(a) + .004])
        n = (math.sin(a), 0, math.cos(a))
        if i == 4: continue
        stud('engaste', p, n, .017, 'over', GOLD, 'head', h=.5, sides=14)
        stud('pedra', p + np.array(n) * .006, n, .0115, 'over', solid('#3fa7ff' if i % 2 else '#ff5d7a', shine=.5, gloss=.9), 'head', h=.8, sides=12)
    # Sol de ouro na testa, com o miolo aceso.
    c = np.array([0, 1.428, .279])
    stud('sol', c, (0, .05, 1), .038, 'over', GOLD, 'head', h=.4, sides=28)
    for i in range(12):
        a = i * TAU / 12
        tip = .066 if i % 2 == 0 else .054
        tube('sol-raio', [c + (math.sin(a) * .034, math.cos(a) * .034, .004), c + (math.sin(a) * tip, math.cos(a) * tip, -.002)], lambda t: .0085 * (1 - t) + .001, 'over', GOLD, 'head', sides=6, up=(0, 0, 1))
    stud('sol-miolo', c + (0, 0, .013), (0, .05, 1), .022, 'over', glow(AMBER, lambda s: smooth(.02, 0, np.hypot(s.x, s.y - 1.428))), 'head', h=.6, sides=22)
    # Lua crescente no alto, deitada como um barquinho, com a estrela dentro.
    m = np.array([-.018, 1.900, -.152])
    t = np.linspace(-2.35, 2.35, 30)
    tube('lua', np.stack([m[0] + .066 * np.sin(t), m[1] + .058 - .066 * np.cos(t), t * 0 + m[2]], 1), lambda q: .0035 + .0165 * math.sin(math.pi * q) ** .8, 'over', GOLD, 'head', sides=12, up=(0, 0, 1))
    star(m + (0, .068, 0), .034, 'over', 'head')


def star(at, r, part, weight, normal=(0, 0, 1), paint=None, thick=.35):
    """Estrela de cinco pontas, cheia dos dois lados."""
    at, n = np.asarray(at, float), unit(normal)
    X = unit(np.cross((0, 1, 0), n))
    Y = np.cross(n, X)

    def fn(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a = -u * TAU
        rim_ = r * np.interp((a * 5 / TAU) % 1, [0, .5, 1], [1, .44, 1])
        w = (v * 2 - 1)
        q = rim_ * (1 - np.abs(w))
        return tuple(np.moveaxis(at + X * (q * np.sin(a))[..., None] + Y * (q * np.cos(a))[..., None] + n * (w * r * thick)[..., None], -1, 0))
    grid('estrela', fn, 20, 2, part, paint or glow('#ffe27a', lambda s: .3 * np.ones(len(s.x))), weight, sharp=20)


# ---------- Manto ----------
def robe():
    f = Figure('m')
    f.neck()
    f.wrap('tunica', pano(IVORY, creases(15, .35), weave=.7, depth=.35), .700, 1.076, .008, rows=11, cols=40)
    f.strap('tunica-galao', [(0, .735), (0, 1.052)], .030, .005, pano(ROYAL, lambda s, col: blend(col, rgb(AMBER), smooth(.0062, .0045, np.abs(s.x) + np.abs(((s.y / .034) % 1) - .5) * .012)), weave=.5), .011)
    G = lambda y: .022 + .016 * smooth(.86, .72, y)
    coat = f.wrap('manto', lined(starry(ROYAL, around(66, .190, .078))), .700, lambda d: 1.066 - .014 * np.exp(-((np.abs(d) - 92) / 26) ** 2), G, gap=lambda y: 24 + 10 * smooth(.92, 1.05, y) - 4 * smooth(.80, .72, y), rows=13, cols=54, solid=.010, dense=1.2)
    border('manto-galao', coat, .022, .008, GOLD, .018, 16, 44)
    # Faixa de ouro na cintura, com as pontas caindo.
    f.belt(.770, .026, pano(AMBER, lambda s, col: blend(col, col * .55, .6 * (np.abs(np.sin(s.y * 260 + np.sin(np.arctan2(s.x, s.z) * 3) * 1.5)) < .3)), weave=.5, shine=.2), .046, 'faixa')
    for th, y0 in ((12, .560), (20, .590)): f.panel('faixa-ponta', th - 6, th + 6, y0, .775, .052, lined(pano(AMBER, weave=.5, depth=.4, shine=.2)), wide=.030, cols=6, rows=6, weight='skirt', sway=1)
    # Mozeta: capinha curta nos ombros, com a barra recortada em pontas e uma estrela em cada.
    RX, RZ = curve([(.905, .238), (.96, .208), (1.01, .168), (1.050, .128), (1.075, .100)]), curve([(.905, .178), (.96, .160), (1.01, .134), (1.050, .108), (1.075, .090)])
    point = lambda u: .030 * np.abs(((np.asarray(u, float) * 12) % 1) - .5) * 2

    def capelet(u, v):
        y = mix(.905 + point(u), 1.075, v)
        return RX(y) * np.sin(u * TAU), y, RZ(y) * np.cos(u * TAU) - .002
    grid('mozeta', capelet, 96, 8, 'body', lined(starry(DEEP, around(45, .150, .052), depth=.3)), 'mantle', solid=.009, dense=1.1)
    hoop('mozeta-galao', capelet, .035, .014, .006, GOLD, 144, weight='mantle')
    for i in range(12):
        u = (i + .5) / 12
        x, y, z = (float(q) for q in capelet(np.array(u), np.array(0.)))
        star((x * 1.03, y - .012, z * 1.03 + .004), .0165, 'body', 'mantle', (math.sin(u * TAU), .1, math.cos(u * TAU)))
    # Gola em pé, aberta na frente.
    collar = lambda u, v: (lambda a: ((.088 + .040 * np.asarray(v)) * np.sin(a), mix(1.058, 1.150 - .030 * np.cos(a), v), (.082 + .036 * np.asarray(v)) * np.cos(a) - .004))(mix(math.radians(42), math.radians(318), u))
    grid('gola', collar, 34, 5, 'body', pano(ROYAL, weave=.6, depth=.35), 'chest', closed=False, solid=.010)
    border('gola-galao', collar, .012, .006, GOLD, .02, 8, 30, weight='chest', top=True)
    # Astrolábio no peito: três anéis cruzados em volta de um planeta aceso.
    c, n = f.spot(0, .975, .090)
    ball('planeta', c, .022, glow('#58c8ff', lambda s: smooth(.2, 1, s.n[:, 1]) * .5), 'body', 'mantle', seg=18, rings=10)
    for tilt, spin, r in ((20, 0, .046), (-52, 30, .040), (70, -24, .043)):
        t = np.linspace(0, TAU, 29)
        a, b = math.radians(tilt), math.radians(spin)
        P = np.stack([r * np.sin(t), r * np.cos(t) * math.cos(a), r * np.cos(t) * math.sin(a)], 1)
        P = np.stack([P[:, 0] * math.cos(b) - P[:, 1] * math.sin(b), P[:, 0] * math.sin(b) + P[:, 1] * math.cos(b), P[:, 2]], 1)
        tube('anel', c + P, (.0046, .0030), 'body', GOLD, 'mantle', sides=7, up=(0, 0, 1), sharp=80)
    for k in (1, -1): tube('corrente', [c + (k * .040, .016, 0), (k * .080, 1.030, .120), (k * .098, 1.062, .060)], .0052, 'body', GOLD, 'mantle', sides=7)
    # Mangas de sino.
    R = curve([(.10, .080), (.17, .076), (.24, .078), (.31, .102), (.37, .134), (.405, .146)])
    sleeve = f.sleeves(lined(starry(ROYAL, lambda s: (((np.arctan2(s.z, s.y - AY) / TAU * 3 + .5) % 1 - .5) * .24, np.abs(s.x) - .285, .080))), R, end=.405, root=.086, cols=30, vs=[0, .06, .13, .20, .3, .42, .54, .66, .78, .89, 1], solid=.009, inner=.7)
    mirrored(lambda: hoop('manga-galao', sleeve, .985, .022, .008, GOLD, 40, weight='arm'))
    cuffs('manga-dentro', [(.28, .062), (.40, .050)], .290, .404, pano(IVORY, creases(8, .4, 'v'), weave=.6), rows=4, trims=(GOLD, .010, .005))
    hands(.395)
    book(f)


def book(f):
    """Livro de mapas do céu pendurado no cinto."""
    p, n = f.spot(-64, .690, .070)
    spin = math.radians(-26)
    block('livro', p, (.040, .092, .072), 'body', couro('#7a2436', worn=.5), 'spine', axis=1)
    block('livro-folhas', p + (.0, 0, .004), (.028, .080, .070), 'body', pano(IVORY, lambda s, col: blend(col, col * .7, .7 * (np.abs(np.sin(s.x * 900)) < .4)), weave=.2), 'spine', axis=1)
    stud('livro-sol', p + (-.021, 0, 0), (-1, 0, 0), .018, 'body', GOLD, 'spine', h=.3, sides=8)
    tube('livro-corrente', [p + (0, .046, 0), f.spot(-64, .770, .060)[0]], .004, 'body', GOLD, 'spine', sides=6)


def gown():
    trousers(pano(IVORY, weave=.6), [(.09, .044), (.16, .046), (.24, .046), (.35, .044), (.5, .044), (.60, .046), (.66, .048)], y0=.14, hip=-.012, rows=8)  # fina: sentado, a coxa não fura a túnica
    inner = skirt('tunica-saia', pano(IVORY, pleats(16, .5), weave=.7, depth=.35), [(.165, .222), (.45, .184), (.62, .158), (.745, .138)], .175, .745, waves=(16, .008), cols=80, rows=8, solid=0, lip=(.04, 0))  # sem avesso: sentado, ele furava a frente
    hoop('tunica-barra', inner, .05, .022, .006, pano(AMBER, shine=.2), 90, part='legs', weight='skirt', sway=1)
    W = curve([(.150, .292), (.40, .238), (.60, .194), (.745, .166)])

    def coat(u, v):
        """Saia do manto, aberta na frente."""
        u, v = np.asarray(u, float), np.asarray(v, float)
        open_ = np.radians(mix(34, 26, v))
        a, y = mix(open_, TAU - open_, u), mix(.150, .745, v)
        k = smooth(.745, .30, y)
        fold = .014 * k * np.cos(a * 12)
        return (W(y) + fold) * np.sin(a), y, (W(y) * .93 + fold) * np.cos(a)
    grid('manto-saia', coat, 78, 11, 'legs', lined(starry(ROYAL, around(52, .215, .092), extra=lambda s, col: blend(col, col * np.array([.55, .5, .7]), .5 * smooth(.1, -.9, np.cos(np.arctan2(s.x, s.z) * 12))))), 'skirt', closed=False, solid=.012, sway=1, dense=1.15)
    border('manto-saia-galao', coat, .024, .008, GOLD, .014, 16, 60, part='legs', weight='skirt', sway=1)
