# Vaquinha: branca de manchas, chifrinhos, orelhas caídas, focinho rosa e sino dourado no pescoço.
import math

import numpy as np

from elo_kit import blend, mirrored, rgb, smooth
from plush_kit import Patch, bead_eyes, bell, blush, collar, ear, fur, hood, horny, neckline, oval, patches, puff, sewn, spot, suit, tail, tip

WHITE, DARK, ROSE, WINE = '#fffaf1', '#46383a', '#ffb9c8', '#c0607c'
FACE = Patch(0, 39)
BODY = [(.135, .80, .10, .058), (-.15, .64, .09, .062), (-.10, .93, .09, .042), (.10, .86, -.11, .075), (-.10, .70, -.14, .082), (.15, .62, -.08, .052), (.22, 1.00, .05, .052), (.33, .99, -.05, .048),
        (-.25, 1.02, -.04, .056), (-.35, .98, .04, .042), (.13, .44, .07, .050), (.10, .28, -.07, .052), (-.15, .30, .05, .050), (-.10, .46, -.08, .052), (-.05, .20, .08, .034), (.15, .19, .04, .034)]
HEAD = [(-.165, 1.47, .115, .085), (.20, 1.30, -.17, .100), (-.13, 1.40, -.24, .080), (-.26, 1.17, .02, .058), (.265, 1.18, .10, .040)]


def coat(s, col, part):
    return blend(col, rgb(DARK), patches(s, BODY, .22))


def face(s, col):
    return blend(blush(s, 45, 33, .030)(col), rgb(DARK), patches(s, HEAD, .18))


def muzzle(s, col):
    x, y = FACE.flat(s)
    col = blend(col, rgb(WINE), smooth(1.15, .85, np.hypot((np.abs(x) - .030) / .0105, (y - .012) / .0075)))
    return sewn(s, FACE, [(-.034, -.014, .034, -.014, -.010)], WINE, .0032)(col)


def build():
    suit(WHITE, belly=ROSE, hand=DARK, foot=DARK, marks=coat, size=(.086, .118), mid=.675)
    neckline(WHITE)
    hood(WHITE, face, rim='#ffffff')
    bead_eyes(24, 52, .0235, '#2a2028', '#6b5560')
    puff('focinho', oval(.078, .040, 2.4), FACE.surface, .036, 'over', fur(ROSE, muzzle, tuft=.4), 'head', seg=34)

    def side():
        tail([spot(27, 66, -.02), (.135, 1.600, .035), (.160, 1.650, .040), (.160, 1.690, .046), (.145, 1.722, .052)], tip(lambda t: .031 - .019 * t, 6), horny('#f3dfb4', '#b98a52', '#fff8e2', 5), 'chifre', 12, 13, 'over', 'head', 0)
        ear('orelha', [spot(72, 38, -.035), (.315, 1.470, .030), (.385, 1.445, .040), (.440, 1.392, .052)], (0, -.45, 1), lambda t: .050 * np.sin(np.clip(t * .80 + .20, 0, 1) * math.pi) ** .75, DARK, ROSE, thick=.017, until=.90)
    mirrored(side)
    tail([(0, .655, -.095), (.005, .600, -.235), (.02, .480, -.275), (.035, .360, -.280), (.04, .300, -.275)], tip(.0165, 30), fur(WHITE), sides=10)
    tail([(.035, .335, -.280), (.045, .270, -.275), (.050, .190, -.280), (.052, .140, -.290)], lambda t: .012 + .026 * math.sin(min(1, t * 1.15) * math.pi) ** .8 if t < .86 else .012 * (1 - t) / .14 + .001, fur(DARK), 'rabo-ponta', rows=12)
    bell(collar('#b24a2c') + (0, -.034, .014), .034)
