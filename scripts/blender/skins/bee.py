# Abelhinha: listras felpudas, antenas de pompom, asas com nervuras, gola clara e ferrão.
import math

import numpy as np

from elo_kit import TAU, blend, mirrored, rgb, smooth, tube
from plush_kit import Patch, ball, bead_eyes, blush, fur, hood, horny, leaf, neckline, on_body, sewn, shaded, spot, suit, tail

BASE, DARK, CREAM = '#ffc931', '#3b2f38', '#fff4d6'


def coat(s, col, part):
    if part == 'leg': return col
    if part == 'arm':
        x = np.abs(s.x) + .003 * np.sin(np.arctan2(s.z, s.y - .997) * 5)
        return blend(col, rgb(DARK), smooth(-.004, .004, .022 - np.minimum(np.abs(x - .235), np.abs(x - .335))))
    y = s.y + .003 * np.sin(np.arctan2(s.x, s.z) * 7)
    return blend(col, rgb(DARK), smooth(-.004, .004, np.abs((y - .555) % .128 - .064) - .032) * (s.y < .93))


def face(s, col):
    back = smooth(-.004, .004, np.abs((s.y - 1.10) % .150 - .075) - .040) * smooth(0, -.05, s.z + .03 * np.cos(s.y * 40))
    col = sewn(s, Patch(0, 41), [(-.020, .004, .020, .004, -.012)], '#6b3a2a', .0042)(blend(col, rgb(DARK), back))
    return blush(s, 37, 35, .036, '#ff7f7f', .7)(col)


def glass(s):
    """Asa clara com nervuras."""
    a, col = np.sin(s.u * TAU), np.repeat(rgb('#dff3ff')[None], len(s.x), 0)
    vein = np.maximum(smooth(.05, .02, np.abs(a - .10 * np.sin(s.v * 5))), smooth(.05, .02, np.abs(np.abs(a) - .55)) * (s.v > .2) * (s.v < .9))
    vein = np.maximum(vein, smooth(.030, .012, np.abs(s.v - .55 - .12 * np.abs(a))))
    col = blend(blend(col, rgb('#ffffff'), .7 * smooth(.2, .9, s.v)), rgb('#8cb9d6'), np.maximum(.75 * vein, .6 * smooth(.88, .97, np.abs(a))))
    return shaded(s, col, .6), np.full(len(col), .25)


def wing(w):
    return lambda t: w * np.sqrt(np.maximum(1 - np.maximum((t - .50) / .50, 0) ** 2.3, 0)) * (.30 + .70 * np.sin(np.clip(t / .6, 0, 1) * math.pi / 2) ** 1.2)


def build():
    suit(BASE, hand=DARK, foot=DARK, cuff=DARK, pad='#ffb0bd', marks=coat)
    neckline(CREAM, .036)
    hood(BASE, face, rim=CREAM, seam=False)
    bead_eyes(23, 47, .0275, '#2b2028', '#6b5560')

    def side():
        a = spot(22, 68, -.015)
        tail([a, a + (.012, .060, .010), a + (.032, .118, .030), a + (.066, .150, .058)], .0088, fur(DARK, tuft=.5), 'antena', 8, 11, 'over', 'head', 0)
        ball('antena-bola', a + (.072, .158, .064), .031, fur(DARK), seg=16, rings=8, lumps=.04)
        p, n = on_body(.040, .92, back=True)
        leaf('asa', [p - n * .010, p + n * .050 + (.085, .060, 0), p + n * .080 + (.215, .135, 0), p + n * .080 + (.330, .170, 0)], (.12, -.12, -1), wing(.088), glass, .006, 'body', 'chest', seg=16, rows=11)
        leaf('asa-baixa', [p - n * .010 - (0, .025, 0), p + n * .045 + (.080, -.035, 0), p + n * .065 + (.180, -.070, 0), p + n * .065 + (.255, -.115, 0)], (.12, .08, -1), wing(.064), glass, .006, 'body', 'chest', seg=16, rows=10)
    mirrored(side)
    tail([(0, .660, -.065), (0, .620, -.205), (0, .580, -.270)], lambda t: .062 * (1 - t) ** .6 + .006, fur(BASE, lambda s, col: blend(col, rgb(DARK), smooth(.40, .45, s.v))), 'bumbum', rows=9)
    tube('ferrao', [(0, .592, -.250), (0, .560, -.300), (0, .525, -.345)], lambda t: .016 * (1 - t) ** .8 + .0015, 'legs', horny(DARK, '#1f181d', '#7a6a78', 0), 'hips', sides=10, sway=1)
