# Recanto do Elo: azulejos do chão (grama, terra e calçamento), só em claro e escuro: a cor sai em src/recanto/ground.js.
#
# blender -b --factory-startup -P scripts/blender/ground.py -- ground <saída sem extensão>
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
from elo_kit import smooth
from tiles import blur, field, rand, relief, wrap_noise

PX = 512


def stamp(img, size, x, y, half, draw):
    """Desenha num pedaço do azulejo que dá a volta nas bordas. draw(dx, dy) -> (tom, cobertura)."""
    k = PX / size
    i, j, r = int(x * k), int(y * k), int(half * k) + 2
    a, b = np.meshgrid(np.arange(i - r, i + r + 1), np.arange(j - r, j + r + 1))
    tone, m = draw((a + .5) / k - x, (b + .5) / k - y)
    at = (b % PX, a % PX)
    img[at] = img[at] + (tone - img[at]) * m


def grass(size=4.0):
    X, Y = field(size, size, PX / size)
    img = .5 + .07 * wrap_noise(X, Y, size, size, 3, 3) + .05 * wrap_noise(X, Y, size, size, 9, 9, 4)
    r = np.random.default_rng(3)
    for n in range(5200):  # folhinhas deitadas, em tufos: as de baixo mais escuras
        x, y, long = r.uniform(0, size), r.uniform(0, size), r.uniform(.13, .26)
        a = r.normal(0, .55) + .5 * wrap_noise(np.array(x), np.array(y), size, size, 4, 4, 9)
        wide, tone = long * .12, .34 + .26 * n / 5200 + .1 * wrap_noise(np.array(x), np.array(y), size, size, 5, 5, 12) + r.uniform(-.06, .07)
        c, s = np.cos(a), np.sin(a)

        def blade(dx, dy):
            t, q = (dx * s + dy * c) / long + .5, dx * c - dy * s
            d = wide * np.sin(np.pi * np.clip(t, 0, 1)) ** .7 - np.abs(q - .12 * long * t * t)
            return tone + .2 * t * t, smooth(-.004, .006, d) * ((t > 0) & (t < 1))
        stamp(img, size, x, y, long * .62, blade)
    return np.clip(img, 0, 1)


def earth(size=3.0):
    X, Y = field(size, size, PX / size)
    h = .010 * wrap_noise(X, Y, size, size, 4, 4) + .007 * wrap_noise(X, Y, size, size, 11, 11, 2) + .004 * wrap_noise(X, Y, size, size, 27, 27, 5) + .002 * wrap_noise(X, Y, size, size, 61, 61, 6)
    lit, gap, edge = relief(h, PX / size)
    img = .56 + .05 * wrap_noise(X, Y, size, size, 2, 2, 8) + .5 * lit - .3 * gap + .05 * edge
    r = np.random.default_rng(8)
    for n in range(95):  # pedrinhas
        x, y, s, f, tone = r.uniform(0, size), r.uniform(0, size), r.uniform(.016, .055) * (1.4 if n % 9 == 0 else .8), r.uniform(.65, 1), r.uniform(.6, .86)
        stamp(img, size, x + s * .2, y - s * .35, s * 1.6, lambda dx, dy: (.2, .5 * smooth(1.35, .8, np.hypot(dx, dy / f) / s)))
        stamp(img, size, x, y, s * 1.2, lambda dx, dy: (tone + .22 * (dy - .4 * dx) / s, smooth(1.04, .9, np.hypot(dx, dy / f) / s)))
    return np.clip(img, 0, 1)


def cobble(size=3.0, n=9):
    X, Y = field(size, size, PX / size)
    best, second, who = np.full(X.shape, 9.), np.full(X.shape, 9.), np.zeros(X.shape)
    for i in range(n):
        for j in range(n):
            x, y = (i + .5 + .34 * (rand(i, j, 1) - .5) * 2 + .5 * (j % 2)) / n * size, (j + .5 + .3 * (rand(i, j, 2) - .5) * 2) / n * size
            dx, dy = np.abs(X - x % size), np.abs(Y - y)
            d = np.hypot(np.minimum(dx, size - dx), np.minimum(dy, size - dy)) / (.9 + .25 * rand(i, j, 3))
            closer = d < best
            second = np.where(closer, best, np.minimum(second, d))
            who, best = np.where(closer, i * 31 + j, who), np.where(closer, d, best)
    gap = second - best
    h = .05 * smooth(0, .12, gap) ** .6 + .004 * wrap_noise(X, Y, size, size, 23, 23) + .003 * wrap_noise(X, Y, size, size, 47, 47, 3)
    lit, dark, edge = relief(h, PX / size)
    img = .52 + .26 * rand(who, 5) + .3 * lit - .3 * dark + .12 * edge
    return np.clip(np.where(gap < .03, img + (.16 - img) * smooth(.03, .012, gap), img), 0, 1)


if __name__ == '__main__':
    name, out, *_ = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    for tile in (grass, earth, cobble):
        lum = tile().astype(np.float32)
        linear = np.where(lum <= .04045, lum / 12.92, ((lum + .055) / 1.055) ** 2.4)
        elo_kit.save_image(f'{out}-{tile.__name__}.png', np.concatenate([np.repeat(linear[..., None], 3, 2), np.ones((*lum.shape, 1), np.float32)], 2))
