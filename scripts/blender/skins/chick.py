# Pintinho: amarelo-gema, casquinha de ovo na cabeça, bico, asinhas e pés laranja.
import math

import numpy as np

from elo_kit import TAU, blend, grid, mirrored, mix, noise, rgb, smooth
from plush_kit import Patch, bead_eyes, blush, bow, dome, felt, fluffs, fur, hood, leaf, neckline, on_body, oval, puff, shaded, suit

BASE, SOFT, ORANGE = '#ffd342', '#fff0b0', '#ff9530'
FACE = Patch(0, 39)


def egg(s):
    col = np.repeat(rgb('#fffaf0')[None], len(s.x), 0) * (1 + .03 * noise(s.p, 70))[:, None]
    col = blend(col, rgb('#e9cfa6'), .75 * smooth(.62, .72, noise(s.p, 58, 8)))
    return shaded(s, blend(col, rgb('#ffffff'), .5 * smooth(.3, 1, s.n[:, 1]))), np.full(len(col), .10)


def shell(u, v):
    """Meia casca de ovo, com a beirada quebrada em zigue-zague e um pouco caída para o lado."""
    a = u * TAU
    w = mix(np.radians(37 + 26 * np.abs((u * 9) % 1 - .5) + 3 * np.sin(a * 2 + 1)), 0, v)
    x, y, z = np.sin(w) * np.sin(a), np.cos(w), np.sin(w) * np.cos(a)
    t, b = math.radians(-11), math.radians(-17)
    x, y = x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t)
    y, z = y * math.cos(b) - z * math.sin(b), y * math.sin(b) + z * math.cos(b)
    return dome((x, y, z), .015 + .040 * np.sin(v * math.pi / 2) ** 1.5)


def lobes(t):
    return .062 * np.sqrt(np.maximum(1 - np.maximum((t - .30) / .70, 0) ** 2.2, 0)) * (.60 + .40 * np.clip(t / .3, 0, 1)) * (1 + .10 * np.sin(t * 19))


def build():
    suit(BASE, belly=SOFT, foot=ORANGE, pad=None, cuff='#f5b92e', size=(.108, .155))
    neckline(BASE)
    hood(BASE, lambda s, col: blush(s, 41, 36, .034, '#ff7f6f', .65)(col), rim=SOFT)
    bead_eyes(22, 44, .0245, '#33262a')
    puff('bico', oval(.030, .017, 2.1, .9), lambda a, b: FACE.surface(a, b - .004), .040, 'over', felt(ORANGE, rim=False), 'head', seg=24, rings=6)
    puff('bico-baixo', oval(.022, .011, 2.1), lambda a, b: FACE.surface(a, b - .019), .023, 'over', felt('#e8751a', rim=False), 'head', seg=20, rings=5)
    grid('casca', shell, 54, 0, 'over', egg, 'head', vs=[0, .06, .2, .38, .56, .74, .9, 1], solid=.009, sharp=50)
    p, n = on_body(.075, .93, back=True)
    mirrored(lambda: leaf('asa', [p - n * .012, p + n * .035 + (.060, -.020, 0), p + n * .060 + (.115, -.085, 0), p + n * .055 + (.135, -.165, 0)], (-.35, .25, -1), lobes, fur('#ffc72e'), .016, 'body', 'chest', seg=14, rows=12))
    fluffs('rabo', [((0, .650, -.150), (x, .75, -1), l, .034) for x, l in ((0, .115), (.45, .090), (-.45, .090))], fur(BASE), 'legs', 'hips', sway=1)
    p, _ = on_body(0, .985)
    bow(p + (0, .012, .018), .062, '#4f9fe0', dots='#eaf6ff')
