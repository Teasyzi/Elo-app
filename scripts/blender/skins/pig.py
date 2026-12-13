# Porquinho: rosa, orelhas dobradas, focinho redondo, laço azul de bolinhas e rabo de molinha.
import math

import numpy as np

from elo_kit import blend, mirrored, rgb, smooth
from plush_kit import Patch, aim, bead_eyes, blush, bow, ear, fur, hood, neckline, oval, puff, spot, suit, tail, tip

BASE, SOFT, ROSE = '#ffb3c1', '#ffdbe1', '#f27f9a'
FACE = Patch(0, 40)


def snout(s, col):
    x, y = FACE.flat(s)
    col = blend(col, rgb('#b8476a'), smooth(1.12, .88, np.hypot((np.abs(x) - .019) / .0095, (y - .002) / .0145)))
    return blend(col, rgb('#c95576'), .5 * smooth(.06, .02, np.abs(s.v - .80)))


def build():
    suit(BASE, belly=SOFT, hand=ROSE, foot=ROSE, pad='#ffd3dc')
    neckline(BASE)
    hood(BASE, lambda s, col: blush(s, 42, 36, .038, '#ff6f8e', .6)(col), rim=SOFT)
    bead_eyes(23, 50, .0235, '#3a2630')
    puff('focinho', oval(.056, .041, 2.2), FACE.surface, .040, 'over', fur('#f8899f', snout, tuft=.3), 'head', seg=32)
    wide = lambda t: .080 * np.maximum(1 - np.clip(t, 0, 1) ** 1.9, 0) ** .75
    mirrored(lambda: ear('orelha', [spot(40, 54, -.035), spot(40, 56, .060), spot(38, 52, .112), spot(36, 40, .098)], (.30, .25, 1), wide, BASE, ROSE, thick=.018, cup=.020, until=.84, rows=12))
    spring = [(0, .655, -.095), (0, .655, -.170)]
    for t in np.linspace(0, 1, 22):
        a, r = t * 4.2 * math.pi, .036 * (1 - .25 * t)
        spring.append((r * math.sin(a), .652 + r * (1 - math.cos(a)), -.180 - .085 * t))
    tail(spring, tip(lambda t: .0165 - .005 * t, 9), fur(ROSE), sides=9, rows=44, up=(0, 0, 1))
    bow(spot(0, 74, .020), .072, '#5f9ff0', 'over', 'head', dots='#f1f7ff', tilt=math.radians(8), normal=aim(0, 40))
