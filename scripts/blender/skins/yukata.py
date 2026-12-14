# Yukatas de festival: azul com ondas e faixa na testa; rosa com flores de cerejeira, laço grande e flores no cabelo.
# O quimono (corpo, mangas largas, golas cruzadas e saia que fecha de lado) também veste a skin Akai.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, noise, rgb, smooth, stud, trim, tube
from paints import gold
from plush_kit import AY, bow, leaf, roll, unit
from wear_kit import BARE, SHOE_V, Figure, angle, apart, bare_legs, cord, couro, cuffs, flower, geta, hands, hoop, leg_at, lined, pano, shoe_at, skull, tabi


def waves(color, size=.056, arm=False, arcs=(.92, .58, .26), thin=.075, where=None):
    """Ondas de escama (seigaiha): arcos em fila. arm: mede na manga; where(s): onde elas aparecem (0 a 1)."""
    def marks(s, col):
        a, b = wide(s, arm) / size, high(s, arm) / (size * .5)
        row = np.floor(b)
        ink = np.zeros(len(a))
        done = np.zeros(len(a), bool)
        for k in (0, -1):  # a fila de baixo cobre a de cima
            r0 = row + k
            x, y = (a + .5 * (r0 % 2)) % 1 - .5, (b - r0) * .5
            d = np.hypot(x, y) * 2
            hit = (d < 1) & ~done
            ink = np.where(hit, np.max([smooth(thin, thin * .5, np.abs(d - q)) for q in arcs], 0), ink)
            done |= hit
        return blend(col, rgb(color), .92 * ink * (where(s) if where else 1))
    return marks


def wide(s, arm):
    """Medida em volta do corpo ou da manga."""
    return np.arctan2(s.z, s.y - AY) * .080 if arm else np.radians(angle(s)) * .160


def high(s, arm):
    return -np.abs(s.x) if arm else s.y


def blossoms(colors, cell=.085, petals=5, seed=3, arm=False):
    """Flores de cerejeira espalhadas, com pétalas soltas."""
    def marks(s, col):
        a, b = wide(s, arm) / cell, high(s, arm) / cell
        for layer, (size, off) in enumerate(((.36, 0.), (.17, .5))):
            i, j = np.floor(a + off), np.floor(b + off)
            h = np.sin(i * 12.9898 + j * 78.233 + seed + layer * 7) * 43758.5453
            rnd = h - np.floor(h)
            x, y = (a + off) % 1 - .5 - (rnd - .5) * .34, (b + off) % 1 - .5 - (np.modf(rnd * 7.13)[0] - .5) * .34
            d, t = np.hypot(x, y), np.arctan2(x, y) + rnd * 6
            edge = size * (.62 + .38 * np.abs(np.cos(t * petals / 2)) ** .6) * (1 - .12 * smooth(.14, .05, np.abs(np.sin(t * petals / 2))))
            on = smooth(edge + .012, edge - .012, d)
            c = rgb(colors[layer % len(colors)])
            col = blend(col, c, on)
            col = blend(col, rgb('#e8668c'), on * (.55 * smooth(size * .42, size * .12, d) + .35 * smooth(.10, .04, np.abs(np.cos(t * petals / 2)))))
            col = blend(col, rgb('#ffe08a'), smooth(size * .15, size * .09, d))
        return col
    return marks


def kimono(f, cloth, collar_, under, lining, hem=.150, slit=20, trims=None, deep=.968, sleeve=(.345, .088), legs=True):
    """Quimono completo. cloth(arm): o tecido do corpo ou da manga; collar_ e under: as duas golas; lining: forro; hem: altura da barra.
    trims(nome, superfície, v, parte, peso): barrados. Devolve a saia."""
    apart('body')
    f.skin(.96)
    f.wrap('quimono', cloth(False), .70, lambda a: 1.074 - .090 * np.exp(-(a / 17) ** 2), .010, rows=8)
    if under: f.crossed(under, (-24, .88), .026, .006, .009, deep + .020, 1.084)
    f.crossed(collar_, (-30, .80), .034, .008, .0115, deep, 1.082)
    end, r = sleeve

    R = curve([(.10, .068), (.17, .068), (.25, .076), (end, r)])
    side = lambda y, z: f.X(y) * np.maximum(1 - (np.abs(z) / f.Z(y)) ** 2.2, .02) ** (1 / 2.2)

    def bell(u, v):  # manga larga: abre mais para trás do que para a frente
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        c, q = np.cos(u * TAU), np.sin(u * TAU)
        t, far = np.clip(v / .3, 0, 1), np.where(v < .3, .165, mix(.165, end, np.clip((v - .3) / .7, 0, 1)))
        y0, z0, y1, z1 = AY - .004 + .078 * c, .074 * q, AY + R(.165) * c, R(.165) * q
        base, knee, rr = (side(y0, z0) - .014, y0, z0), (np.maximum(side(y1, z1), .10) + .010, y1, z1), R(far)
        x, y, z = ((1 - t) ** 2 * p + 2 * t * (1 - t) * m + t * t * e for p, m, e in zip(base, knee, (far, AY + rr * c, rr * q)))
        return x, y, z * (1 + np.where(z < 0, .38, .12) * smooth(.16, end, x))

    def make():
        grid('manga', bell, 24, 0, 'body', cloth(True), 'plush', vs=[0, .06, .13, .20, .3, .42, .55, .68, .80, .90, 1], solid=.005)
        hoop('manga-barra', bell, .965, .020, .006, lining, 30)
        if trims: trims('manga', bell, .90, 'body', 'plush')
    mirrored(make)
    cuffs('braco', [(.22, .043), (.30, .0410), (.40, .038)], .240, .375, BARE['paint'], rows=4, weight='arm', tint='skin', lip=(0, 0))
    hands(.36)

    apart('legs')
    if legs: bare_legs(hips=False)
    W = curve([(hem, .176), (.30, .172), (.50, .170), (.64, .156), (.73, .136), (.778, .122)])

    def wrap_(u, v):  # a frente esquerda passa por cima da direita, com a ponta da barra aberta
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        y = mix(hem, .778, v)
        th = np.radians(mix(-slit - 4, 360 - slit + 26, u))
        over = .012 * smooth(.84, .91, u) * smooth(.745, .66, y) + .012 * smooth(.93, 1, u) * smooth(.45, hem, y)
        under_ = -.003 * smooth(.10, .02, u)
        r = W(y) + over + under_ + .003 * np.cos(th * 7) * smooth(.7, .3, y)
        return r * np.sin(th), y + .020 * smooth(.86, 1, u) * (1 - v) ** 2, r * .92 * np.cos(th)
    grid('saia', wrap_, 64, 10, 'legs', lined(cloth(False)), 'skirt', closed=False, solid=.006, sway=1)
    us = np.linspace(.004, .996, 76)
    trim('saia-barra', *along(wrap_, us, np.full(76, .012)), .022, .006, 'legs', lining, 'skirt', closed=False, sway=1)
    trim('saia-borda', *along(wrap_, np.full(18, .994), np.linspace(.015, .98, 18)), .016, .005, 'legs', lining, 'skirt', closed=False, sway=1)
    if trims:
        for k, v in enumerate((.065, .105)): trims('saia' + str(k), wrap_, v, 'legs', 'skirt')
    grid('cos', lambda u, v: f.at(u * TAU, mix(.745, .775, v), .012), 36, 1, 'legs', lining, 'hips', lip=(.004, .004))
    return wrap_


def festival_boy(f):
    navy, white = '#24386b', '#f7f3ea'
    cloth = lambda arm: pano(navy, waves('#dfe7f5', .060, arm), folds=(9, 3, 9), depth=.35)
    kimono(f, cloth, pano('#1b2a52', depth=.25), None, pano('#1b2a52', depth=.2))
    apart('body')
    obi = pano('#e2b23f', lambda s, col: blend(col, rgb('#9c5a1f'), .85 * np.maximum(smooth(.0030, .0018, np.abs(np.abs(s.y - .752) - .016)), smooth(.0026, .0014, np.abs(np.abs((np.degrees(np.arctan2(s.x, s.z)) / 9) % 1 - .5) * .020 - np.abs(s.y - .752))) * (np.abs(s.y - .752) < .011))), folds=(8, 40, 8), depth=.3)
    f.belt(.752, .024, obi, .020)
    stud('obi-no', *f.spot(180, .756, .024), .032, 'body', obi, 'spine', h=.7, sides=14)
    for th, low in ((172, .640), (191, .665)): f.strap('obi-ponta', [(180, .750), (th, .70), (th, low)], .040, .009, obi, .030, 9)
    # Leque preso na faixa.
    p, n = f.spot(38, .768, .030)
    for k in range(7):
        a = math.radians(-36 + k * 12)
        X = unit(np.cross((0, 1, 0), n))
        tip = p + X * .100 * math.sin(a) + np.array([0, .100 * math.cos(a), 0]) + n * .002 * k
        tube('leque', [p + n * .002 * k, (p + tip) / 2, tip], lambda t: (.0035 + .0115 * t, .0022), 'body', pano('#fbf4e4' if k % 2 else '#d9433f', weave=0, depth=.1), 'spine', sides=6, up=tuple(n))
    stud('leque-pino', p + n * .016, n, .0085, 'body', gold(), 'spine', sides=10)
    apart('feet')
    geta(couro('#b07a45', worn=.3), pano('#24386b', depth=.2))
    sole_feet()

    # Faixa torcida na testa, com nó do lado.
    apart('over')
    twist = pano(white, lambda s, col: blend(col, rgb('#3f62a8'), .9 * smooth(.16, .10, np.abs(((s.u * 46 + s.v) % 2) - 1))), weave=.5, depth=.2)
    a = np.arange(54) * 360 / 54
    P, N = skull(a, 26 + 10 * np.cos(np.radians(a)), .012)
    roll('faixa', P, N, lambda u: .0155 + .0030 * math.sin(u * TAU * 23), 'over', twist, 'head', sides=8)
    q, m = skull(-34, 34, .026)
    stud('faixa-no', q, m, .026, 'over', pano(white, depth=.3), 'head', h=.9, sides=12)
    for k in (1, -1):
        X = unit(np.cross((0, 1, 0), m))
        leaf('faixa-ponta', [q, q + X * .030 * k + m * .012 + (0, .016, 0), q + X * .064 * k + m * .012 + (0, .036 if k > 0 else .012, 0)], m, lambda t: .006 + .016 * t * (1 - t ** 8), pano(white, depth=.25), .006, seg=8, rows=6)


def sole_feet():
    """Pé descalço em cima do tamanco."""
    base = shoe_at(-.006, .84)

    def up(u, v):
        x, y, z = base(u, v)
        return x, y + .026, z

    def toes(s):
        col, m = BARE['paint'](s)
        a, gap = np.abs(s.x) - .081 - .05 * np.maximum(s.z, 0), np.zeros(len(s.x))
        for x in (-.017, .003, .019, .033): gap = np.maximum(gap, smooth(.0030, .0008, np.abs(a - x)) * smooth(.084, .100, s.z - np.abs(x) * .5) * (s.y > .045))
        return blend(col, (.55, .30, .30), .75 * gap), m

    def side():
        grid('pe', up, 18, 0, 'feet', toes, 'foot', vs=SHOE_V, tint='skin')
        grid('canela', leg_at(curve([(.05, .037), (.10, .038), (.20, .046)]), .060, .165, g=-.0012), 18, 3, 'feet', weight='boot', **BARE)
    mirrored(side)


def festival_girl(f):
    rose, red = '#f59ab8', '#c9304a'
    cloth = lambda arm: pano(rose, blossoms(['#fff6f4', '#ffd3df'], arm=arm), folds=(9, 3, 9), depth=.3)
    kimono(f, cloth, pano(red, depth=.25), pano('#fff3ea', depth=.15), pano('#e0607f', depth=.2), sleeve=(.340, .094))
    apart('body')
    obi = pano(red, blossoms(['#f2c76a', '#e8909c'], .060, seed=9), folds=(8, 40, 8), depth=.3)
    f.belt(.772, .044, obi, lambda y: .019)
    cordao = cord('#f2c76a', '#fff1c0', 30)
    trim('obi-cordao', *f.on(np.arange(44) * 360 / 44, np.full(44, .772), .0225), .013, .009, 'body', cordao, 'spine')
    flower(*f.spot(0, .772, .030), .021, '#fff6f4', '#f2c76a', part='body', weight='spine')
    p, n = f.spot(180, .800, .030)
    bow(p + n * .012, .120, red, 'body', 'spine', tails=True, normal=tuple(n), dots='#f2c76a')
    apart('feet')
    geta(couro('#8a3a35', worn=.3), pano(red, depth=.2))
    tabi('#fff6f0')

    # Flores no cabelo, com pingentes.
    apart('over')
    for az, el, r, c in ((58, 33, .046, '#ff8fb0'), (76, 22, .038, '#fff6f4'), (44, 44, .034, '#fff6f4'), (80, 38, .030, '#f2647f')):
        p, n = skull(az, el, .012)
        flower(p, n, r, c, '#f2c76a', spin=az)
    for az, el in ((52, 20), (66, 46), (90, 28)):
        p, n = skull(az, el, .010)
        side = unit(np.cross((0, 1, 0), n))
        leaf('folha', [p, p + side * .020 + n * .010, p + side * .046 + n * .006], n, lambda t: .015 * np.sin(np.clip(t * .93 + .07, 0, 1) * math.pi) ** .8, pano('#5f9147', weave=0, depth=.3), .004, seg=6, rows=5)
    for k in range(3):
        p, n = skull(80 + k * 7, 14 - k * 2, .016)
        for j in range(5): stud('pingente', p + (0, -.022 * j - .006 * k, 0) + n * .002 * j, unit(n + (0, .1, 0)), .0080 - .0006 * j, 'over', pano(('#ffd3df', '#fff6f4')[(j + k) % 2], weave=0, shine=.25), 'head', h=.9, sides=8)


def build(who):
    (festival_boy if who == 'm' else festival_girl)(Figure(who))
