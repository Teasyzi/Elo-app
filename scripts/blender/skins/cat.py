# Gatinho: tigrado laranja, com focinho, bigodes, rabo listrado e guizo.
import numpy as np

from elo_kit import blend, mirrored, rgb, smooth
from plush_kit import CREAM, INK, PINK, Patch, bead_eyes, bell, blush, collar, ear, felt, fur, hood, neckline, oval, puff, sewn, sharp_ear, spot, suit, tail, tip

BASE, STRIPE = '#f6a245', '#cf6a1e'
FACE, TOP = Patch(0, 37), Patch(0, 66)


def stripes(s, at, half, wave=.006):
    """Listras macias: `at` corre pelo corpo, em metros."""
    return smooth(half, half * .55, np.abs((at + wave * np.sin(s.p[:, 1] * 60 + s.p[:, 0] * 40)) % .085 - .0425))


def coat(s, col, part):
    back = smooth(.02, -.05, s.z)
    k = {'body': lambda: stripes(s, s.y, .0125) * back, 'arm': lambda: stripes(s, np.abs(s.x), .012) * smooth(-.4, .2, s.n[:, 1]), 'leg': lambda: stripes(s, s.y, .012) * np.maximum(smooth(.10, .13, np.abs(s.x)), back) * smooth(.60, .52, s.y)}[part]()
    return blend(col, rgb(STRIPE), k * .9)


def face(s, col):
    for strokes in ([(0, -.028, 0, .062, 0)], [(-.044, -.022, -.054, .046, .0), (.044, -.022, .054, .046, .0)]): col = sewn(s, TOP, strokes, STRIPE, .0125)(col)
    d = np.abs(s.x)
    for y in (1.20, 1.275, 1.35): col = blend(col, rgb(STRIPE), smooth(.012, .007, np.abs(s.y - y + (d - .25) * .35)) * smooth(.205, .235, d) * (s.z < .16) * (s.z > -.12) * .9)
    for k, y in enumerate((1.19, 1.27, 1.35, 1.43)): col = blend(col, rgb(STRIPE), smooth(.013, .008, np.abs(s.y - y + d * .22)) * smooth(.15 - .018 * k, .11 - .018 * k, d) * (s.z < -.05) * .9)
    col = blush(s, 42, 33, .034)(col)
    return col


def build():
    suit(BASE, belly=CREAM, hand=CREAM, foot=CREAM, marks=coat)
    neckline(BASE)
    hood(BASE, face, rim=CREAM)
    bead_eyes(21, 46, .0255, INK)
    for x in (.021, -.021): puff('focinho', oval(.030, .025), lambda a, b, x=x: FACE.surface(a + x, b), .021, 'over', fur(CREAM, tuft=.5), 'head', seg=22)
    puff('nariz', oval(.0135, .010, 2, .95), lambda a, b: FACE.surface(a, b + .019, .015), .011, 'over', felt('#ef7d92', rim=False), 'head', seg=18, rings=4)

    def side():
        a, b = spot(50, 45, -.03), spot(43, 54, .125)
        ear('orelha', [a, a * .45 + b * .55 + (.004, .004, 0), b], (.30, .1, 1), sharp_ear(.074), BASE, PINK, marks=lambda s, col: blend(col, rgb(STRIPE), smooth(.80, .9, s.v)))
    mirrored(side)
    ring = lambda s, col: blend(blend(col, rgb(STRIPE), smooth(-.1, .25, np.sin(s.v * 34))), rgb(CREAM), smooth(.82, .86, s.v))
    tail([(0, .65, -.095), (0, .57, -.235), (.015, .56, -.33), (.035, .65, -.385), (.05, .77, -.375), (.045, .85, -.335)], tip(lambda t: .036 + .004 * t), fur(BASE, ring))
    bell(collar('#d63f55') + (0, -.026, .010), .026)
