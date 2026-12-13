# Unicórnio: branco-lilás, chifre dourado em espiral, crina e rabo de arco-íris e uma estrela no peito.
import math

import numpy as np

from elo_kit import TAU, blend, mirrored, rgb, smooth, tube
from paints import gold
from plush_kit import PINK, Patch, aim, blush, ear, felt, hood, neckline, on_body, plane, puff, sewn, sharp_ear, spot, strands, suit, tail, tip

BASE, LILAC, DARK = '#fbf3ff', '#cfaef5', '#6d4f86'
HUES = ['#ff86a8', '#ffb75e', '#ffe27a', '#86dca6', '#85bdf8', '#b892f5']
LASHES = [(.027, .003, .040, .001), (.019, -.008, .030, -.018), (.006, -.014, .010, -.028)]


def face(s, col):
    for side in (1, -1): col = sewn(s, Patch(25 * side, 41), [(-.027, .004, .027, .004, -.019), *[(a * side, b, c * side, d, 0) for a, b, c, d in LASHES]], DARK, .0044)(col)
    return blush(s, 38, 32, .032, '#ff93b4', .7)(col)


def spiral():
    G = gold('#f0b93c', '#a8631c', '#fff0b4')

    def paint(s):
        col, m = G(s)
        w = np.sin((s.v * 5.5 + s.u) * TAU)
        return blend(blend(col, rgb('#8a4c12'), .75 * smooth(-.55, -.95, w)), rgb('#fff6cf'), .5 * smooth(.6, 1, w)), m
    return paint


def star(a):
    k = .050 * (.70 + .30 * np.cos(np.asarray(a) * 5))
    return np.sin(a) * k, np.cos(a) * k


def lock(fat, taper, speed=1.3):
    """Grossura de uma mecha: enche depressa e afina até a ponta."""
    return tip(lambda t: .016 + fat * math.sin(min(1, t * speed + .12) * math.pi / 2) * (1 - taper * t), 4)


def mane():
    """Mechas que nascem no chifre: três caem na testa e as outras descem pela nuca."""
    for k, hue in enumerate(HUES):
        x, line = (k - 2.5) * .030, []
        for j, el in enumerate(np.linspace(82 + abs(k - 2.5) * 2, 208, 9)):
            line.append(spot(0, el, .016 + .010 * math.sin(j * 1.9 + k * 1.3)) + (x * (1 + .28 * math.sin(j * 1.3 + k)) + .010 * math.sin(j * 1.7 + k * 2), 0, 0))
        line += [line[-1] + (x * .25, -.045, -.030), line[-1] + (x * .45, -.075, -.070)]
        tail(line, lock(.023, .55), strands(hue), 'crina', 10, 26, 'over', 'head', 0)
    for hue, az, l in ((HUES[0], -9, 48), (HUES[4], -17, 51), (HUES[5], -25, 55)):
        tail([spot(az * .3, 76, 0), spot(az * .8, 66, .030), spot(az * 1.3, 59, .028), spot(az * 1.65 - 3, l, .022)], lock(.018, .6, 1.6), strands(hue), 'franja', 10, 14, 'over', 'head', 0)


def build():
    suit(BASE, belly='#ecd9ff', hand=LILAC, foot=LILAC, pad='#fff0fb')
    neckline(BASE)
    hood(BASE, face, rim='#ffffff')
    foot, up = spot(0, 60, -.02), aim(0, 66)
    tube('chifre', [foot + up * t for t in np.linspace(0, .235, 12)], lambda t: .0325 * (1 - t) ** .92 + .002 + .0016 * math.sin(t * 5.5 * TAU), 'over', spiral(), 'head', sides=16)

    def side():
        p, q = spot(42, 50, -.03), spot(36, 58, .115)
        ear('orelha', [p, p * .5 + q * .5 + (.006, .004, 0), q], (.24, .1, 1), sharp_ear(.058, .7), BASE, PINK, thick=.018)
    mirrored(side)
    mane()
    for k, hue in enumerate(HUES):
        x = (k - 2.5) * .026
        tail([(x * .3, .660, -.095), (x * .8, .640, -.215), (x * 1.5, .530, -.290 - .012 * (k % 2)), (x * 1.9, .390, -.300 - .02 * (k % 2)), (x * 1.7, .270 + .02 * (k % 3), -.320), (x * 1.5, .200 + .03 * (k % 3), -.365)], lock(.022, .5, 1.2), strands(hue), sides=10)
    puff('estrela', star, plane(*on_body(0, .735)), .016, 'body', felt('#ffd257', '#c98a1e'), 'spine', seg=40)
