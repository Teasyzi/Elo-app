# Pinguim: azul-marinho com rosto e barriga brancos, bico, topete, abas nos braços e cachecol de tricô.
import numpy as np

from elo_kit import blend, mirrored, rgb, smooth
from plush_kit import Patch, bead_eyes, blush, felt, fluffs, fur, hood, leaf, neckline, oval, puff, scarf, spot, suit

BASE, WHITE, ORANGE = '#34456f', '#fdfbf6', '#ffa02e'
FACE = Patch(0, 41)


def face(s, col):
    for k in (1, -1):  # máscara branca: duas voltas em cima dos olhos e o contorno do rosto
        x, y = Patch(25 * k, 40).flat(s)
        col = blend(col, rgb(WHITE), smooth(1.04, .98, np.hypot(x / .082, y / .066)))
    col = blend(col, rgb(WHITE), smooth(1.02, .97, np.hypot(s.x / .235, (s.y - 1.19) / .215)) * (s.z > .03) * (s.y < 1.40))
    return blush(s, 37, 33, .030, '#ff9fae', .6)(col)


def build():
    suit(BASE, belly=WHITE, foot=ORANGE, pad=None, size=(.124, .200), mid=.735)
    neckline(BASE)
    hood(BASE, face, rim=WHITE, seam=False)
    bead_eyes(22, 47, .0235)
    puff('bico', oval(.034, .020, 2.1, .9), lambda a, b: FACE.surface(a, b + .004), .046, 'over', felt(ORANGE, rim=False), 'head', seg=24, rings=6)
    puff('bico-baixo', oval(.025, .012, 2.1), lambda a, b: FACE.surface(a, b - .014), .026, 'over', felt('#e57f1c', rim=False), 'head', seg=20, rings=5)
    fluffs('topete', [(spot(0, 92, -.012), (x, 1, z), l, .020) for x, z, l in ((0, .10, .085), (.42, -.05, .070), (-.42, -.05, .070), (0, -.50, .060))], fur(BASE))
    round_tip = lambda t: .062 * np.sqrt(np.maximum(1 - np.maximum((t - .25) / .75, 0) ** 2, 0)) * (.75 + .25 * np.clip(t / .25, 0, 1))
    mirrored(lambda: leaf('aba', [(.175, .985, -.050), (.28, .985, -.098), (.40, .990, -.110), (.50, .995, -.095)], (0, .35, -1), round_tip, fur('#2b3a60', flow='x'), .012, 'body', 'arm', seg=14, rows=10))
    leaf('rabo', [(0, .670, -.090), (0, .590, -.205), (0, .545, -.275)], (0, 1, -.6), lambda t: .062 * np.maximum(1 - t ** 1.8, 0) ** .7, fur(BASE), .022, 'legs', 'hips', sway=1)
    scarf('#e0425a', '#fff1e4')
