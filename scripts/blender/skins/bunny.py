# Coelhinho: branco-rosado, uma orelha em pé e outra dobrada, olhinhos fechados e rabo de pompom.
import numpy as np

from plush_kit import PINK, Patch, ball, blush, bow, ear, felt, fur, hood, neckline, on_body, oval, puff, sewn, spot, suit

BASE, SOFT, DARK = '#fff4f7', '#ffccd9', '#6b4753'
FACE = Patch(0, 42)


def face(s, col):
    for side in (1, -1): col = sewn(s, Patch(22 * side, 48), [(-.027, -.006, .027, -.006, .020), (.027 * side, -.006, .037 * side, .003, 0)], DARK, .0046)(col)
    return blush(s, 33, 38, .036, '#ff8fa8', .65)(col)


def muzzle(s, col):
    return sewn(s, FACE, [(0, .006, 0, -.012, 0), (-.018, -.013, 0, -.012, -.008), (0, -.012, .018, -.013, -.008)], DARK, .0030)(col)


def wide(t):
    return .058 * np.sqrt(np.maximum(1 - np.maximum((t - .55) / .45, 0) ** 2.2, 0)) * (.62 + .38 * np.sin(np.clip(t / .6, 0, 1) * np.pi / 2))


def build():
    suit(BASE, belly=SOFT)
    neckline(BASE)
    hood(BASE, face, rim='#ffffff')
    for x in (.0165, -.0165): puff('focinho', oval(.025, .020), lambda a, b, x=x: FACE.surface(a + x, b - .010), .016, 'over', fur('#ffffff', tuft=.4), 'head', seg=20)
    puff('nariz', oval(.0125, .0095, 2, 1.2), lambda a, b: FACE.surface(a, b + .009, .012), .010, 'over', felt('#ff86a2', rim=False), 'head', seg=18, rings=4)
    ear('orelha', [spot(26, 66, -.03), (.142, 1.68, -.015), (.165, 1.80, -.025), (.172, 1.905, -.015)], (.06, 0, 1), wide, BASE, PINK, thick=.020, cup=.028, until=.88, rows=11, inset=.68)
    ear('orelha-dobrada', [spot(-26, 66, -.03), (-.140, 1.675, -.010), (-.185, 1.755, .012), (-.262, 1.740, .050), (-.315, 1.655, .075)], (-.10, 0, 1), wide, BASE, PINK, thick=.020, cup=.028, until=.88, rows=13, inset=.68)
    ball('rabo', (0, .655, -.205), .066, fur('#ffffff'), 'legs', 'hips', lumps=.07, seg=22, rings=11)
    p, _ = on_body(0, .985)
    bow(p + (0, .012, .018), .068, '#ff8aa6', dots='#fff3f5', tails=True)
