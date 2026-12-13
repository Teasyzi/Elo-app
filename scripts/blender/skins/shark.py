# Tubarão: azul-acinzentado, barriga clara, boca aberta cheia de dentes, barbatanas e rabo de peixe.
import numpy as np

from elo_kit import TAU, blend, rgb, smooth
from plush_kit import Patch, bead_eyes, fur, hood, leaf, neckline, on_body, sewn, suit, tail, teeth, tip

BASE, WHITE, DARK = '#6d95bd', '#f7fbfd', '#3f6285'


def face(s, col):
    # Parte de baixo clara, guelras, sobrancelhas bravinhas e narinas.
    col = blend(col, rgb(WHITE), smooth(-.006, .008, 1.165 + .10 * np.maximum(s.z, -.1) - s.y + .006 * np.sin(s.z * 60)))
    for k in (1, -1):
        col = sewn(s, Patch(84 * k, 6), [(x, -.040, x, .042, 0) for x in (-.034, 0, .034)], DARK, .0068)(col)
        col = sewn(s, Patch(34 * k, 52), [(-.030 * k, .010, .030 * k, .034, 0)], DARK, .0068)(col)
    x, y = Patch(0, 43).flat(s)
    return blend(col, rgb(DARK), smooth(1.15, .85, np.hypot((np.abs(x) - .022) / .008, y / .005)))


def fin(w, k=.75):
    return lambda t: w * np.maximum(1 - t ** 1.5, 0) ** k


def build():
    suit(BASE, belly=WHITE, pad='#ffb3c0', size=(.112, .185), mid=.725)
    neckline(BASE)
    shell = hood(BASE, face, rim='#d8607a', seam=False)
    teeth(shell, [-150, -128, -106, -85, -64, -42, -21, 0, 21, 42, 64, 85, 106, 128, 150], .042, .0185)
    bead_eyes(36, 43, .0225, '#1f2330')
    coat, side = fur(BASE), (1, 0, 0)
    leaf('barbatana', [(0, 1.530, -.010), (0, 1.645, -.045), (0, 1.735, -.105), (0, 1.775, -.165)], side, fin(.112), coat, .026, seg=16)
    p, n = on_body(0, .90, back=True)
    leaf('barbatana-costas', [p - n * .020, p + n * .065 + (0, .022, 0), p + n * .120, p + n * .155 - (0, .045, 0)], side, fin(.072), coat, .020, 'body', 'spine')
    pale = lambda s, col: blend(col, rgb(WHITE), smooth(.55, .7, np.cos(s.u * TAU)))
    tail([(0, .670, -.050), (0, .560, -.245), (0, .505, -.370), (0, .500, -.460)], tip(lambda t: .080 * (1 - t) ** .8 + .024), fur(BASE, pale))
    leaf('rabo-cima', [(0, .495, -.415), (0, .575, -.480), (0, .665, -.545), (0, .735, -.605)], side, fin(.056, .7), coat, .018, 'legs', 'hips', sway=1)
    leaf('rabo-baixo', [(0, .510, -.415), (0, .440, -.480), (0, .375, -.525)], side, fin(.046, .7), coat, .016, 'legs', 'hips', sway=1)
