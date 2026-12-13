# Raposa: laranja queimado, máscara e peito creme, meias escuras e um rabo enorme de ponta branca.
import math

import numpy as np

from elo_kit import TAU, blend, mirrored, noise, rgb, smooth
from plush_kit import Patch, bead_eyes, ear, felt, fur, hood, neckline, oval, puff, sewn, sharp_ear, spot, suit, tail

BASE, CREAM, DARK = '#ec7530', '#fff1de', '#3a2c34'
FACE = Patch(0, 40)


def jag(s, size=.016):
    """Beirada de pelo: a mancha acaba em pontas."""
    return size * noise(s.p, 34, 3) + size * .7 * noise(s.p, 80, 5)


def coat(s, col, part):
    if part == 'body': return blend(col, rgb(CREAM), smooth(-.006, .006, .100 - np.abs(s.x) - np.maximum(0, .86 - s.y) * 2 + jag(s)) * (s.z > 0))
    return blend(col, rgb(DARK), smooth(-.008, .008, (np.abs(s.x) - .305 if part == 'arm' else .27 - s.y) + jag(s)))


def face(s, col):
    x, y = FACE.flat(s)
    nose = .034 - np.abs(x) + np.maximum(0, .020 - y) * 3.2  # o claro do focinho abre para as bochechas
    cheek = np.hypot((s.y - 1.17) / .155, (s.z - .205) / .155)
    col = blend(col, rgb(CREAM), np.maximum(smooth(-.005, .006, nose + jag(s, .008)) * smooth(.060, .045, y), smooth(1.05, .97, cheek + jag(s, .06)) * (s.z > .02)))
    for k in (1, -1): col = blend(col, rgb(CREAM), smooth(1.15, .9, np.hypot(*[q / r for q, r in zip(Patch(21 * k, 60).flat(s), (.019, .011))])))
    return col


def muzzle(s, col):
    return sewn(s, FACE, [(0, 0, 0, -.012, 0), (-.014, -.013, 0, -.012, -.006), (0, -.012, .014, -.013, -.006)], DARK, .0028)(col)


def build():
    suit(BASE, belly=CREAM, hand=DARK, foot=DARK, cuff=DARK, pad='#ff9fb0', marks=coat)
    neckline(CREAM, .034)
    hood(BASE, face, rim=CREAM)
    bead_eyes(22, 48, .0235, '#241c22')
    puff('focinho', oval(.030, .022, 2, .8), FACE.surface, .030, 'over', fur(CREAM, muzzle, tuft=.4), 'head', seg=22)
    puff('nariz', oval(.0145, .0105, 2.2, 1.1), lambda a, b: FACE.surface(a, b + .008, .024), .013, 'over', felt(DARK, rim=False), 'head', seg=18, rings=4)

    def side():
        a, b = spot(47, 45, -.035), spot(41, 55, .150)
        ear('orelha', [a, a * .45 + b * .55 + (.006, .004, 0), b], (.28, .08, 1), sharp_ear(.086, .8), BASE, CREAM, marks=lambda s, col: blend(col, rgb(DARK), smooth(.56, .66, s.v + .03 * np.sin(s.u * 40))), thick=.020, until=.60, rows=11)
    mirrored(side)

    def fat(t):
        return .003 if t > .995 else .030 + .078 * math.sin(min(1, t * 1.25 + .08) * math.pi / 2) ** 1.5 * (1 - max(0, (t - .62) / .38) ** 2.2)
    brush = lambda s, col: blend(col, rgb(CREAM), smooth(.66, .70, s.v + .035 * np.sin(s.u * TAU * 5) + .02 * np.sin(s.u * TAU * 11)))
    tail([(0, .660, -.085), (.02, .540, -.260), (.05, .560, -.400), (.075, .700, -.480), (.07, .840, -.470), (.05, .950, -.420)], fat, fur(BASE, brush), sides=18, rows=20)
