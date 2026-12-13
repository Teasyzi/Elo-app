# Ninja: capuz que cobre a boca, faixa com placa de metal, quimono curto, caneleiras enfaixadas e espada curta nas costas.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from paints import gold, steel
from plush_kit import AY, dome, roll, turn, unit, xyz
from wear_kit import SHOE_V, Figure, apart, couro, creases, cuffs, hands, hoop, lacquer, leg_at, pano, shoe_at, skull, sole, trousers

NAVY, DEEP, RED = '#39456f', '#262c4a', '#cf3240'
EDGE = curve([(0, 24), (35, 28), (70, 39), (100, 42), (130, 43), (155, 46), (180, 49)])  # abertura do capuz, em graus, da testa ao queixo


def mesh(s, col):
    """Malha de arrastão embaixo do quimono."""
    a, b = (s.x + s.y) / .011 % 1 - .5, (s.x - s.y) / .011 % 1 - .5
    return blend(col, rgb('#11142a'), .9 * np.maximum(smooth(.16, .10, np.abs(a)), smooth(.16, .10, np.abs(b))))


def hood():
    cloth = pano(NAVY, folds=(8, 5, 8), depth=.45)

    def shell(u, v):
        a = u * TAU
        w = mix(np.radians(EDGE(np.abs(np.degrees((a + math.pi) % TAU - math.pi)))), math.pi, v)
        return dome((np.sin(w) * np.sin(a), np.sin(w) * np.cos(a), np.cos(w)), -.006)
    grid('capuz', shell, 46, 0, 'over', cloth, 'head', vs=[0, .04, .10, .17, .24, .31, .38, .45, .52, .60, .68, .76, .84, .92, 1], lip=(.010, 0), lip_depth=.03)
    P, N = along(shell, turn(48), np.full(48, .012))
    roll('capuz-borda', P - N * .004, N, .0125, 'over', pano(DEEP, depth=.3), 'head')

    # Máscara: pano que sobe por cima do nariz, com dobras.
    def mask(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        az, t = (u * 2 - 1) * 66, 1 - np.abs(u * 2 - 1) ** 2
        P, _ = skull(az, mix(-72, -24 + 5 * t, v), .012 + .010 * t * np.sin(v * math.pi) ** .6 + .0025 * np.sin(v * 13 + u * 4) * t)
        return xyz(P)
    grid('mascara', mask, 26, 8, 'over', pano('#465286', creases(5, .5, 'v'), folds=(6, 30, 6), depth=.2), 'head', closed=False, solid=.005)
    trim('mascara-borda', *along(mask, np.linspace(.01, .99, 34), np.full(34, .985)), .013, .007, 'over', pano('#5a6aa0', depth=.2), 'head', closed=False)

    # Faixa na testa, com placa de metal e pontas que voam atrás.
    def band(g, half, tilt=10): return lambda u, v: (lambda a, e: dome((np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)), g + .003 * np.sin(np.clip(v, 0, 1) * math.pi)))(u * TAU, np.radians(22 + tilt * np.cos(u * TAU) + mix(-half, half, v)))
    red = pano(RED, creases(2, .35, 'v'), folds=(8, 40, 8), depth=.35)
    grid('faixa', band(.004, 5.6), 46, 3, 'over', red, 'head', lip=(.006, .006))
    plate = lambda u, v: band(.011, 4.9)((u * 2 - 1) * .115 % 1, v)
    grid('placa', plate, 14, 3, 'over', steel(engrave=lambda s: [np.abs(np.hypot(s.x, (s.y - 1.446) * 1.2) - .015), np.hypot(s.x, (s.y - 1.446) * 1.2) - .005]), 'head', closed=False, solid=.006)
    for u in (.06, .94):
        for v in (.2, .8):
            p, n = along(plate, [u], [v])
            stud('placa-rebite', p[0], n[0], .0055, 'over', gold(), 'head', sides=8)
    knot = np.array([float(q) for q in dome((0., math.sin(math.radians(12)), -math.cos(math.radians(12))), .010)])
    stud('faixa-no', knot, (0, .1, -1), .027, 'over', red, 'head', h=.9, sides=14)
    for k, (dx, drop, back) in enumerate([(.085, .20, .085), (-.060, .25, .060)]):
        t = np.linspace(0, 1, 11)
        path = np.stack([knot[0] + dx * t + .012 * np.sin(t * 7 + k), knot[1] - drop * t ** 1.2, knot[2] - .012 - back * np.sin(t * 1.9) * (1 - .35 * t) - .012 * np.sin(t * 6)], 1)
        tube('faixa-ponta', path, lambda q: (.014 + .014 * q, .0048), 'over', red, 'head', sides=10, up=(0, .25, -1))


def build():
    f = Figure('m')
    cloth, trimc = pano(NAVY, folds=(11, 4, 11), depth=.5), pano('#5a6aa0', depth=.25)
    red = pano(RED, creases(3, .45, 'v'), folds=(8, 40, 8), depth=.35)
    apart('body')
    f.skin(.97)
    f.wrap('malha', pano('#565b78', mesh, weave=0, depth=.1), .90, 1.058, .002, rows=5)
    robe = f.wrap('quimono', cloth, .575, lambda a: 1.072 - .085 * np.exp(-(a / 17) ** 2), lambda y: .010 + .014 * smooth(.74, .58, y), rows=11, solid=.005, folds=lambda th, y: .005 * np.cos(th * 10 + 2) * smooth(.74, .58, y))
    hoop('quimono-barra', robe, .012, .014, .005, trimc, 56)
    f.crossed(trimc, (-30, .80), .032, .008, .012, .955, 1.082)
    f.belt(.772, .030, red, .022)
    stud('faixa-no', *f.spot(34, .772, .026), .027, 'body', red, 'spine', h=.8, sides=14)
    for th, low in ((30, .60), (43, .63)): f.strap('faixa-ponta', [(34, .765), (th + 2, .70), (th + 6, low)], .036, .008, red, .032, 10)
    f.sleeves(cloth, [(.10, .064), (.18, .062), (.26, .058), (.305, .054)], .310, root=.074)
    wrap_ = lambda s, col: blend(col, rgb('#11142a'), .6 * smooth(.0022, .0010, np.abs((np.abs(s.x) + np.arctan2(s.z, s.y - AY) * .0045) % .021 - .0105)))
    cuffs('faixa-braco', [(.295, .0505), (.35, .0485), (.425, .0455)], .297, .428, pano('#454a68', wrap_, folds=(40, 12, 12), depth=.3), rows=6, weight='arm')
    for x in (.318, .400): cuffs('faixa-braco-cordao', [(.29, .054), (.43, .0500)], x - .006, x + .006, pano(RED, depth=.2), rows=1, weight=[['LowerArmL', 1]], lip=(.003, .003))
    hands(.40, pano(DEEP, depth=.3), .0030, 'luva')

    # Espada curta atravessada nas costas.
    a, b = np.array([-.205, .905, -.150]), np.array([.200, .700, -.155])
    d = unit(b - a)
    tube('bainha', [a + d * .135, a + d * .30, b], lambda t: (.0165, .011), 'body', lacquer('#20243c', .45), 'spine', sides=12, up=(0, 0, -1))
    tube('bainha-ponta', [b - d * .020, b + d * .012], (.0185, .013), 'body', gold(), 'spine', sides=12, up=(0, 0, -1))
    wrap2 = lambda s, col: blend(col, rgb('#f3e2bf'), .9 * (np.abs((s.v * 6 + s.u * 2) % 1 - .5) < .16))
    tube('punho-espada', [a - d * .010, a + d * .060, a + d * .120], lambda t: (.0145, .0115), 'body', pano('#20243c', wrap2, depth=.1), 'spine', sides=12, up=(0, 0, -1))
    tube('guarda', [a + d * .120, a + d * .130], (.030, .024), 'body', gold(), 'spine', sides=16, up=(0, 0, -1))
    stud('pomo', a - d * .010, -d, .016, 'body', gold(), 'spine', h=.7, sides=12)
    for t in (.17, .30): tube('bainha-cordao', [a + d * t - d * .006, a + d * t + d * .006], (.0195, .0140), 'body', pano(RED, depth=.2), 'spine', sides=12, up=(0, 0, -1))

    apart('legs')
    trousers(cloth, [(.09, .0465), (.16, .052), (.22, .058), (.28, .078), (.35, .084), (.48, .081), (.60, .073), (.66, .064)], rows=12)

    apart('feet')
    wraps = lambda s, col: blend(col, rgb('#11142a'), .6 * smooth(.0026, .0012, np.abs((s.y + np.arctan2(np.abs(s.x) - .081, s.z) * .006) % .030 - .015)))
    split = lambda s, col: blend(col, rgb('#11142a'), .9 * smooth(.0040, .0015, np.abs(np.abs(s.x) - .081 - .05 * np.maximum(s.z, 0) + .012)) * smooth(.050, .070, s.z))

    def side():
        grid('tabi', shoe_at(), 20, 0, 'feet', pano(DEEP, split, depth=.3), 'foot', vs=SHOE_V)
        sole(couro('#8f7a5c'), .003, .012)
        fn = leg_at(curve([(.05, .049), (.10, .052), (.16, .060), (.24, .066), (.30, .068)]), .055, .270, 1.04)
        grid('caneleira', fn, 20, 8, 'feet', pano('#454a68', wraps, folds=(12, 40, 12), depth=.3), 'boot', lip=(0, .005), lip_depth=.016)
        for v in (.20, .90): hoop('caneleira-cordao', fn, v, .014, .007, pano(RED, depth=.2), 24, part='feet', weight='boot')
        stud('caneleira-no', *(q[0] for q in along(fn, [.18], [.90])), .012, 'feet', pano(RED, depth=.2), 'boot', h=.9, sides=10)
    mirrored(side)

    apart('over')
    hood()
