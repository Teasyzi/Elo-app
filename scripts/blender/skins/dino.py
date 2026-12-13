# Dinossauro: verde-água com placas laranja da cabeça ao rabo, dentinhos na boca do capuz e garras.
import numpy as np

from elo_kit import TAU, blend, rgb, smooth
from plush_kit import Patch, aim, bead_eyes, fur, hood, neckline, on_body, patches, spikes, spikes_on, spot, suit, tail, teeth, tip

BASE, LIGHT, DARK, PLATE, GLOW = '#4fae84', '#f8eeb4', '#2f7d63', '#f58a35', '#ffd072'
BACK = [(.10, .88, -.10, .034), (-.10, .80, -.13, .040), (.13, .70, -.12, .042), (-.13, .62, -.12, .034), (.22, 1.05, -.03, .026), (.31, 1.05, .02, .022), (-.25, 1.05, -.02, .030), (-.33, 1.04, .03, .018),
        (.16, .46, -.03, .034), (-.165, .36, .0, .034), (-.15, .52, -.04, .024), (.16, .27, .01, .026)]
HEAD = [(.24, 1.42, -.05, .040), (-.22, 1.44, -.06, .034), (.26, 1.26, -.10, .032), (-.26, 1.30, -.09, .044), (.16, 1.33, -.23, .036), (-.15, 1.22, -.22, .036), (.20, 1.14, -.14, .026)]
TAIL = [(0, .670, -.050), (0, .545, -.245), (0, .420, -.365), (0, .320, -.470), (0, .310, -.575)]


def coat(s, col, part):
    return blend(col, rgb(DARK), .8 * patches(s, BACK))


def face(s, col):
    x, y = Patch(0, 42).flat(s)
    col = blend(col, rgb(DARK), .8 * patches(s, HEAD))
    return blend(col, rgb('#215c49'), smooth(1.1, .85, np.hypot((np.abs(x) - .026) / .0085, y / .0055)))


def belly(s, col):
    return blend(col, col * np.array([.78, .62, .50]), .8 * smooth(.0050, .002, np.abs((s.y + s.x ** 2) % .044 - .022)))


def rings(s, col):
    col = blend(col, rgb(DARK), .8 * smooth(.35, .7, np.sin(s.v * 34)) * smooth(-.35, -.6, np.cos(s.u * TAU)))
    return blend(col, rgb(LIGHT), smooth(.70, .80, np.cos(s.u * TAU)))


def build():
    suit(BASE, belly=LIGHT, pad=LIGHT, marks=coat, tum=belly, claws='#fff6d8', size=(.104, .165), mid=.715)
    neckline(BASE)
    shell = hood(BASE, face, rim='#2f7d63', seam=False)
    teeth(shell, [-74, -54, -34, -15, 15, 34, 54, 74], .036, .0165)
    bead_eyes(27, 47, .0235, '#2a2732', white='#fffdf2')
    spikes([(spot(0, el, -.012), aim(0, el), h, w) for el, h, w in ((64, .062, .042), (85, .092, .056), (109, .108, .062), (133, .100, .060), (156, .078, .050))], PLATE, GLOW)
    for y, h, w in ((.955, .062, .044), (.855, .078, .052), (.750, .078, .052)):
        p, n = on_body(0, y, back=True)
        spikes([(p - n * .010, n + (0, .25, 0), h, w)], PLATE, GLOW, 'body', 'spine')
    fat = tip(lambda t: .092 * (1 - t) ** .85 + .020)
    tail(TAIL, fat, fur(BASE, rings))
    spikes_on(TAIL, fat, ((.20, .070, .048), (.40, .066, .044), (.59, .056, .038), (.76, .044, .030)), PLATE, GLOW)
