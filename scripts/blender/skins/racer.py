# Piloto de corrida: capacete fechado com queixeira, viseira escura, entradas de ar e aerofólio na nuca; balaclava;
# macacão com as faixas da equipe, gola e ombreiras; luvas e sapatilhas de cano baixo.
import math

import numpy as np

from elo_kit import block, blend, grid, mirrored, mix, rgb, smooth, stud, tube
from gear_kit import Opening, Shell, back, band, both, chrome, front, glass, ink, letters, patch, polar, rim, seam, solid, torus
from plush_kit import AY
from wear_kit import Figure, apart, boots, couro, cuffs, hands, hoop, pano, trousers

RED, WHITE, NAVY, GOLD, BLACK = '#e02330', '#f6f7fb', '#17264f', '#ffc72e', '#171a24'


def build():
    apart('over'); helmet()
    apart('body'); suit()
    apart('legs'); legs()
    apart('feet')
    shoe = couro(RED, marks=both(band(lambda s: s.y - .35 * s.z, .052, .0075, WHITE), seam(lambda s: s.y, .145)))
    boots(shoe, solid('#f2f3f6'), .205, [(.05, .052), (.10, .053), (.16, .060), (.205, .064)], extra=lambda fn: hoop('cano-borda', fn, .93, .016, .007, pano(NAVY), 26, part='feet', weight='boot'))

    def laces():
        for z in (.022, .046, .070): tube('cadarco', [(.052 + .05 * z, .088 - z * .30, z), (.083 + .05 * z, .108 - z * .36, z + .003), (.114 + .05 * z, .088 - z * .30, z)], .0052, 'feet', pano(WHITE), 'foot', sides=7)
    mirrored(laces)


# ---------- Capacete ----------
def helmet():
    chin = lambda az, el: .040 * np.exp(-(az / 46) ** 2) * np.exp(-((el + 33) / 17) ** 2) + .006 * np.exp(-(az / 80) ** 2) * np.exp(-((el - 34) / 18) ** 2)
    hull = Shell((.268, .276, .252, .276, .296), n=2.12, relief=chin)
    eyes = Opening(-5, 19, 18, 70, 3.1)

    def livery(s, col):
        """Pintura da equipe: raio de faixas que nasce na viseira e abre para a nuca."""
        az, el = polar(s.p)
        a = np.abs(az)
        sweep = el - 14 + (a - 70) * .34 * (a > 70)
        col = np.where((sweep > 10)[:, None], rgb(RED), col)
        col = np.where(((sweep > 2) & (sweep < 10))[:, None], rgb(GOLD), col)
        low = el + 30 - (a - 40) * .26
        col = np.where((low < 0)[:, None], rgb(NAVY), col)
        col = np.where(((low > 0) & (low < 5.5))[:, None], rgb(RED), col)
        top = (el > 34) & (np.abs(s.x) < .052)
        col = np.where(top[:, None], rgb(WHITE), col)
        col = np.where((top & (np.abs(np.abs(s.x) - .040) < .005))[:, None], rgb(NAVY), col)
        return blend(col, rgb(WHITE), letters('ELO', (((az + 360) % 360) - 180) / 57, (el - 10) / 57, .24, .18, .5) * (a > 120))  # nas costas

    shell = eyes.shell(hull, g=lambda v: .004 * smooth(0, .06, v))
    grid('capacete', shell, 72, 0, 'over', solid(WHITE, livery, shine=.34, gloss=.5), 'head', vs=[0, .02, .05, .09, .14, .2, .28, .37, .47, .58, .7, .84, 1], lip=(.013, 0), lip_depth=.03)
    rim('borracha', shell, .012, .006, solid(BLACK), .010, 80)
    # Balaclava por dentro: só os olhos aparecem.
    mask, slit = Shell((.238, .226, .218, .226, .234), n=2.0), Opening(-8, 17, 13, 52, 2.6)
    grid('balaclava', slit.shell(mask), 48, 0, 'over', pano('#f0f0ee', weave=1.4), 'head', vs=[0, .06, .16, .3, .5, .75, 1], lip=(.008, 0), lip_depth=.02)
    # Viseira fumê, um pouco para fora do casco, com a tarja da equipe em cima.
    glass('viseira', eyes.pane(hull, .013, 3.2), 60, 7, '#2b1f66', .42, 1.45)

    def strip(s, col):
        az, el = polar(s.p)
        return blend(col, rgb(WHITE), letters('ELO RACING', az / 57, (el - 12) / 57, .070, .15))
    patch('tarja', hull, (-66, 66), lambda u, v: mix(8.5, 15.5, v) - 3.2 * np.abs(2 * u - 1) ** 4, solid(NAVY, strip, shine=.2), 40, 2, g=.0165, solid_=.004)
    for k in (1, -1):
        p, n = hull.facing(k * 76, -3, .014)
        stud('eixo', p, n, .036, 'over', solid(BLACK, shine=.25), 'head', h=.42, sides=24)
        stud('eixo-parafuso', p + n * .0135, n, .017, 'over', chrome('#d7a53a', '#6a3a10', '#fff2c4'), 'head', h=.5, sides=6)
        # Entradas de ar: uma de cada lado da testa e as saídas da queixeira.
        p, n = hull.facing(k * 14, 41, .004)
        block('entrada', p, (.040, .023, .030), 'over', solid(WHITE, shine=.3), 'head')
        block('entrada-boca', p + n * .012 + (0, 0, .006), (.030, .013, .018), 'over', solid('#0d0f16'), 'head')
        patch('saida', hull, (33, 47) if k > 0 else (-47, -33), (-38, -33), solid('#0d0f16'), 6, 2, g=.004, solid_=.004)
    bars = lambda s, col: blend(col, rgb('#4a5266'), np.abs(((polar(s.p)[0] / 6.4) % 1) - .5) < .12)
    patch('grade-queixo', hull, (-19, 19), lambda u, v: mix(-43, -33, v) + 3 * np.abs(2 * u - 1) ** 2, solid('#141722', bars), 18, 3, g=.005, solid_=.005)
    # Aerofólio na nuca e a saia de baixo.
    patch('aerofolio', hull, (148, 212), lambda u, v: mix(26, 42, v) - 5 * np.abs(2 * u - 1) ** 2, solid(NAVY, shine=.3), 20, 4, g=lambda u, v: .006 + .034 * (1 - np.asarray(v)) ** 1.5, solid_=.008)
    torus('saia', (0, 1.083, .002), .166, (.018, .016), solid(BLACK), 'over', 'head', n=44, kz=1.04)


# ---------- Macacão ----------
def suit():
    f = Figure('m')
    f.neck()

    def marks(s, col):
        a, f_ = np.degrees(np.abs(np.arctan2(s.x, s.z))), front(s)
        edge = 24 + 10 * smooth(.86, .76, s.y)
        col = np.where((np.abs(a - 90) < edge)[:, None], rgb(NAVY), col)
        col = np.where((np.abs(np.abs(a - 90) - edge) < 2.6)[:, None], rgb(GOLD), col)
        yoke = s.y - .992 + .16 * np.abs(s.x)
        col = np.where((yoke > 0)[:, None], rgb(WHITE), col)
        col = np.where((np.abs(yoke + .003) < .0042)[:, None], rgb(NAVY), col)
        col = np.where(((np.abs(s.x) < .066) & (np.abs(s.y - .915) < .030) & f_)[:, None], rgb(WHITE), col)
        col = blend(col, rgb(RED), letters('ELO', s.x, s.y - .915, .040, .18, .5) * f_)
        col = blend(col, rgb(WHITE), letters('RACING', s.x, s.y - .866, .0185, .18) * f_)
        col = blend(col, rgb(WHITE), letters('7', -s.x, s.y - .915, .100, .18, .6) * back(s))
        return blend(col, col * .5, .5 * smooth(.0022, .0008, np.abs(s.x)) * f_ * (s.y < .850))
    f.wrap('macacao', pano(RED, marks, weave=.8, depth=.34, shine=.05), .700, 1.066, .0125, rows=14, cols=48, folds=lambda th, q: .0022 * np.sin(th * 9 + q * 40) * smooth(.86, .74, q))
    f.high_collar(pano(NAVY), 1.070, .038, .078, edge=pano(GOLD))
    f.belt(.770, .023, pano(NAVY, ink(lambda s: letters('TEAM ELO', s.x, s.y - .770, .017) * front(s), WHITE)), .0185)
    for k in (1, -1):
        f.strap('ombreira', [(62 * k, 1.046), (90 * k, 1.056), (118 * k, 1.046)], .046, .010, pano(NAVY), .014)
        f.strap('hans', [(36 * k, 1.066), (30 * k, 1.030), (27 * k, .985)], .032, .012, solid(BLACK), .014)
        f.strap('hans-friso', [(36 * k, 1.066), (30 * k, 1.030), (27 * k, .990)], .009, .004, pano(GOLD), .024)

    def arm(s, col):
        a, x = np.arctan2(s.z, s.y - AY), np.abs(s.x)
        col = np.where((np.abs(a) < .62)[:, None], rgb(NAVY), col)
        col = np.where((np.abs(np.abs(a) - .68) < .085)[:, None], rgb(GOLD), col)
        col = np.where((np.abs(x - .222) < .030)[:, None], rgb(WHITE), col)
        for k in (.190, .254): col = np.where((np.abs(x - k) < .0035)[:, None], rgb(NAVY), col)
        return blend(col, rgb(RED), letters('ELO', a * .060, .222 - x, .032, 0, .5) * (np.abs(a) < .9))
    f.sleeves(pano(RED, arm, weave=.8, depth=.34, shine=.05), [(.10, .071), (.17, .069), (.25, .060), (.33, .055), (.40, .050)], end=.402, root=.080)
    cuffs('punho', [(.372, .055), (.418, .049)], .374, .414, pano(NAVY), rows=3)

    def glove(s, col):
        col = np.where((np.abs(s.x) > .512)[:, None], rgb(RED), col)
        return np.where((np.abs(np.abs(s.x) - .505) < .004)[:, None], rgb(WHITE), col)
    hands(.405, couro(BLACK, marks=glove), .0065, 'luva')
    cuffs('luva-cano', [(.404, .057), (.444, .049)], .405, .442, couro(BLACK, marks=band(lambda s: np.abs(s.x), .414, .004, GOLD)), rows=3)


def legs():
    def marks(s, col):
        a = np.abs(np.arctan2(np.abs(s.x) - .079, s.z) - math.pi / 2)
        col = np.where((a < .62)[:, None], rgb(NAVY), col)
        col = np.where((np.abs(a - .68) < .075)[:, None], rgb(GOLD), col)
        knee = (np.abs(s.y - .350) < .046) & (s.z > 0) & (np.abs(np.abs(s.x) - .079) < .040)
        col = np.where(knee[:, None], rgb('#b81824'), col)
        return blend(col, col * .55, .6 * smooth(.2, .05, np.abs(np.sin(s.y * 190))) * knee)
    trousers(pano(RED, marks, weave=.8, depth=.34, shine=.05), [(.09, .058), (.16, .060), (.24, .066), (.35, .070), (.5, .075), (.60, .074), (.66, .066)], y0=.135, hip=.011, rows=11, cols=24)
