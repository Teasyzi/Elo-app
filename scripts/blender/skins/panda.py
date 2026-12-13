# Panda: branco com mangas, ombros e calça pretos, olheiras tortinhas e um broto de bambu costurado na barriga.
import math

import numpy as np

from elo_kit import TAU, blend, mirrored, rgb, smooth, tube
from paints import cloth
from plush_kit import Patch, ball, bead_eyes, blush, ear, felt, fur, hood, leaf, neckline, on_body, oval, puff, round_ear, sewn, spot, suit

WHITE, BLACK = '#fbf8f1', '#36313f'
FACE = Patch(0, 40)


def coat(s, col, part):
    return blend(col, rgb(BLACK), smooth(.905, .915, s.y + .010 * np.sin(s.x * 70) - .05 * np.abs(s.x))) if part == 'body' else col


def face(s, col):
    for side in (1, -1):
        x, y = Patch(22 * side, 46).flat(s)
        x, y = x * .84 + y * .54 * side, y * .84 - x * .54 * side
        col = blend(col, rgb(BLACK), smooth(1.06, .96, np.hypot(x / .036, y / .050)))
    return blush(s, 42, 32, .030, '#ff9fae', .5)(col)


def muzzle(s, col):
    return sewn(s, FACE, [(0, .002, 0, -.012, 0), (-.018, -.012, 0, -.012, -.007), (0, -.012, .018, -.012, -.007)], BLACK, .0030)(col)


def bamboo():
    stem, (p, n), (q, m) = cloth('#8cc04f', '#3f7a2c', '#cfe98a', (30, 8, 30), .4), on_body(.045, .62), on_body(-.030, .84)
    a, b = p + n * .010, q + m * .014

    def at(t): return a + (b - a) * t + (0, 0, .010 * math.sin(t * math.pi))
    for k in range(3):
        u, v = at(k / 3 + .004), at((k + 1) / 3 - .004)
        tube('bambu', [u + (v - u) * t for t in (0, .1, .5, .9, 1)], lambda t: .0125 + .0030 * (abs(t - .5) * 2) ** 4, 'body', stem, 'spine', sides=10)
    vein = lambda s, col: blend(col, rgb('#d6f09a'), .6 * smooth(.10, .03, np.abs(np.sin(s.u * TAU))) * (np.cos(s.u * TAU) > 0))
    green = cloth('#5da53a', '#2c6a2a', '#a9dd6a', (40, 12, 40), .4, vein)
    for dx, dy, l, t in ((-.6, .75, .085, 1), (.55, .8, .080, 1), (.95, .25, .075, .67), (-.95, .15, .070, .36)):
        c = at(t) + (0, 0, .012)
        leaf('folha', [c, c + (dx * l * .5, dy * l * .5, .010), c + (dx * l, dy * l, .002)], (0, 0, 1), lambda t: .017 * np.sin(np.clip(t, 0, 1) ** .75 * math.pi) ** .8 + .0015 * (1 - t), green, .005, 'body', 'spine', rows=7)


def build():
    suit(WHITE, limb=BLACK, hand=BLACK, foot=BLACK, pad='#ff9fae', marks=coat)
    neckline(BLACK)
    hood(WHITE, face, rim='#ffffff')
    bead_eyes(20.5, 47, .0195, '#17141d', '#6b6580')
    puff('focinho', oval(.038, .026), FACE.surface, .020, 'over', fur('#ffffff', muzzle, tuft=.4), 'head', seg=24)
    puff('nariz', oval(.0155, .0105, 2.3, 1.1), lambda a, b: FACE.surface(a, b + .010, .015), .011, 'over', felt(BLACK, rim=False), 'head', seg=18, rings=4)
    mirrored(lambda: ear('orelha', [spot(50, 47, -.035), spot(49, 49, .035), spot(48, 50, .092)], (.12, .05, 1), round_ear(.068), BLACK, None, thick=.028, cup=.034))
    ball('rabo', (0, .66, -.178), .048, fur(WHITE), 'legs', 'hips', lumps=.05)
    bamboo()
