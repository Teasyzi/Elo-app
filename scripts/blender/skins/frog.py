# Sapinho: verde com pintas nas costas, olhões no alto do capuz, boca larga bordada e bochechas rosadas.
import numpy as np

from elo_kit import blend, mirrored, rgb, smooth
from plush_kit import Patch, ball, blush, button, felt, fur, hood, neckline, on_ball, oval, patches, puff, sewn, spot, suit

BASE, LIGHT, DARK, MOUTH = '#6fc14b', '#e9f7b4', '#3d8a34', '#2f6b2b'
TOP = Patch(0, 41)
BACK = [(.07, .86, -.14, .034), (-.085, .78, -.14, .040), (.095, .68, -.15, .042), (-.05, .62, -.17, .034), (-.02, .95, -.12, .024), (.24, .99, -.07, .024), (.33, 1.02, -.06, .020), (-.25, 1.01, -.065, .026),
        (-.34, .99, -.06, .018), (.13, .42, -.07, .030), (-.14, .34, -.06, .032), (-.12, .50, -.08, .022), (.14, .26, -.05, .022)]
HEAD = [(.17, 1.43, -.17, .040), (-.14, 1.36, -.24, .048), (.06, 1.26, -.28, .036), (-.22, 1.22, -.16, .034), (.23, 1.24, -.15, .028), (.02, 1.50, -.18, .026)]


def coat(s, col, part):
    return blend(col, rgb(DARK), .75 * patches(s, BACK))


def face(s, col):
    col = blend(col, rgb(DARK), .75 * patches(s, HEAD))
    col = sewn(s, TOP, [(-.105, .012, .105, .012, -.044), (-.112, .020, -.098, .006, 0), (.112, .020, .098, .006, 0)], MOUTH, .0048)(col)
    x, y = TOP.flat(s)
    col = blend(col, rgb(MOUTH), smooth(.0062, .004, np.hypot(np.abs(x) - .014, y - .030)))
    return blush(s, 33, 35, .030, '#ff8f9f', .75)(col)


def build():
    suit(BASE, belly=LIGHT, pad=LIGHT, marks=coat, cuff=DARK)
    neckline(BASE)
    hood(BASE, face, rim=LIGHT)
    mirrored(lambda: ball('olho-bola', spot(37, 56, .022), (.074, .076, .072), fur(BASE), seg=22, rings=11))
    for side in (1, -1):
        c, look = spot(37 * side, 56, .022), (.10 * side, .10, 1)
        puff('olho-branco', oval(.053, .056), on_ball(c, .073, look), .014, 'over', felt('#fffef6', rim=False), 'head', seg=28)
        at = on_ball(c - (.006 * side, 0, 0), .073, look)
        button(lambda x, y, at=at: at(x, y, .011), .031, .012, '#2a2732', '#5b5470', tall=1.15)
