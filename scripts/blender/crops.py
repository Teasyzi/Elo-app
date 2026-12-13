# Recanto do Elo: as 11 plantações, cada uma em quatro tamanhos (ver scripts/recanto-world.mjs).
#
# blender -b --factory-startup -P scripts/blender/crops.py -- crops <saída sem extensão> [textura] [amostras]
#
# Um modelo por cultura e estágio (wheat_1 a wheat_4, com o id de shared/recanto.js), do tamanho de verdade e já com tudo
# o que cabe num quadrado de 1 m, com o chão em y = 0. 1 broto · 2 crescendo · 3 quase pronta (flor, fruto verde) · 4 pronta.
# Folhas são cartões (leaves.py) com um quadro de desenhos próprio; frutos, caules grossos e madeira vão para o quadro pintado.
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
import leaves
from elo_kit import PIECES, TAU, blend, curve, grid, mix, noise, rgb, smooth, tube
from farm_kit import lathe, model
from leaves import Cell, card, crown, place, tuft
from nature import bark, daisy, flat, painted, petal

# Pares de tons em src/recanto/painted.js: iguais o ano todo, para a cultura ser reconhecida em qualquer estação.
GREEN, GOLD, LIME, CRIMSON, BLUISH = 6, 7, 8, 9, 10

leaves.CELLS.clear()
leaves.CELLS.update(ruffle=(0, 0, 384, 384), lobed=(384, 0, 384, 384), cut=(768, 0, 256, 384), feather=(0, 384, 256, 512), compound=(256, 384, 256, 512), beet=(512, 384, 224, 384), ear=(736, 384, 96, 384),
                    panicle=(832, 384, 96, 384), tassel=(928, 384, 96, 384), blade=(512, 768, 128, 256), dense=(640, 768, 192, 256), small=(832, 768, 192, 192), oval=(0, 896, 128, 128), star=(128, 896, 128, 128))


# ---------- Desenho das folhas ----------
def stamp(c, d, ink):
    """Pinta onde d > 0 (distância até a borda)."""
    m = smooth(-c.px, c.px, d)
    c.lum[:] = c.lum + (ink - c.lum) * m
    c.alpha[:] = np.maximum(c.alpha, m)


def veins(x, y, step, slope=.9, w=.09):
    """Nervuras que sobem do meio para as bordas."""
    k = (y - np.abs(x) * slope) / step
    return smooth(w, w * .3, np.abs(k - np.round(k)))


def polar(x, y):
    return np.hypot(x, y), np.arctan2(x, y)


def ruffle():
    """Alface: leque de borda crespa, com o talo claro."""
    c = Cell('ruffle')
    x, y = c.X - .5, c.Y
    r, a = polar(x, y - .55)
    edge = .4 * (1 + .05 * np.sin(a * 15) + .035 * np.sin(a * 31 + 1) + .02 * np.sin(a * 53))
    d = np.maximum(edge - r, np.where(y < .6, .06 + .55 * y * .8 - np.abs(x), -1))
    ink = .5 + .3 * smooth(.35, 1, r / edge) + .16 * smooth(.2, .9, y) + .05 * np.sin(a * 15 + r * 20)
    ink += .13 * veins(x, y, .11) * smooth(.02, .12, np.abs(x))
    ink = ink + (1.02 - ink) * smooth(1, .5, np.abs(x) / (.075 * (1.02 - y) ** .8 + .004))
    stamp(c, d, ink)
    return c


def lobed():
    """Abóbora: folha larga de cinco pontas, com nervuras claras."""
    c = Cell('lobed')
    x, y = c.X - .5, c.Y
    r, a = polar(x, y - .5)
    edge = .445 * (1 + .075 * np.cos(a * 5) + .018 * np.sin(a * 23)) * (1 - .5 * np.exp(-((np.abs(a) - math.pi) / .28) ** 2))
    ink = .58 + .12 * smooth(.2, .9, y) + .1 * smooth(.6, 1, r / edge)
    for t in (0, .72, -.72, 1.5, -1.5, 2.3, -2.3):
        dx, dy = x, y - .28
        along, off = dx * math.sin(t) + dy * math.cos(t), np.abs(dx * math.cos(t) - dy * math.sin(t))
        ink += np.where(along > 0, .32 * smooth(.016, .004, off) - .1 * smooth(.07, .02, off), 0) * smooth(.62, .2, along)
    ink += .08 * np.tanh(6 * np.sin(a * 5 + 1.2)) * smooth(.1, .3, r)
    stamp(c, edge - r, ink)
    return c


def cut():
    """Melancia: folha funda de recortes redondos."""
    c = Cell('cut')
    x, y = c.X - c.wide / 2, c.Y
    wide = curve([(0, .04), (.12, .6), (.38, 1), (.7, .74), (.93, .34), (1, 0)])(y) * .31
    lobes = .3 + .7 * np.abs(np.sin(y * math.pi * 3.6 + .35)) ** .75
    ink = .6 + .14 * y + .12 * np.tanh(x * 14) * .5
    ink += .26 * smooth(.02, .005, np.abs(x)) + .14 * veins(x, y, .135, .7) * smooth(.3, .05, np.abs(x))
    stamp(c, wide * lobes - np.abs(x), ink)
    return c


def beet():
    """Beterraba: cabo e nervuras escuros (viram carmim) e a folha ondulada."""
    c = Cell('beet')
    x, y = c.X - c.wide / 2, c.Y
    q = np.clip((y - .3) / .7, 0, 1)
    half = .25 * np.sin(math.pi * q ** .72) ** .72 * (1 + .05 * np.sin(y * 58 + np.sign(x)))
    ink = .74 + .2 * y + .1 * np.tanh(x * 10) * .4
    ink = ink * (1 - .62 * np.maximum(veins(x, y, .12, .8, .07) * smooth(.26, .04, np.abs(x)) * smooth(.97, .8, y), smooth(1, .4, np.abs(x) / (.034 * (1.12 - y)))))
    stamp(c, np.where(y > .3, half - np.abs(x), -1), ink)
    stamp(c, np.where(y < .9, .026 * (1.15 - y) - np.abs(x), -1), .16 + .14 * y)
    return c


def feather(seed=3):
    """Cenoura: rama fininha, de três galhos por nó."""
    c, r = Cell('feather'), np.random.default_rng(seed)
    c.leaf(.25, 0, 0, .97, .011, .62, .3, 0, .2, .5)
    for i in range(8):
        t = .24 + .7 * i / 8
        long = .25 * math.sin(math.pi * (.3 + .62 * i / 8))
        for s in (1, -1):
            a = s * (1.02 - .5 * t)
            c.leaf(.25, t, a, long, .007, .6, .4, 0, .2, .5)
            for j in range(4):
                k = (j + .9) / 4.4
                for q in (1, -1): c.leaf(.25 + math.sin(a) * long * k, t + math.cos(a) * long * k, a + q * .8 + r.uniform(-.15, .15), .062 * (1.2 - .6 * k), .0125, r.uniform(.7, 1.0), .6, .05, .2)
            c.leaf(.25 + math.sin(a) * long * .85, t + math.cos(a) * long * .85, a, .05, .013, .98, .7, .05, .3)
    c.leaf(.25, .9, 0, .1, .016, .98, .7, .05, .3)
    return c


def compound(seed=4):
    """Tomateiro: folíolos aos pares e um na ponta."""
    c, r = Cell('compound'), np.random.default_rng(seed)
    c.leaf(.25, 0, 0, .8, .012, .7, .3, 0, .2, .5)
    for t, long in ((.22, .2), (.36, .12), (.46, .25), (.6, .13), (.68, .22)):
        for s in (1, -1):
            a = s * (1.12 - .3 * t) + r.uniform(-.08, .08)
            c.leaf(.25, t, a, long, long * .3, r.uniform(.66, .84), .8, .2, .4)
            for q in (1, -1): c.leaf(.25 + math.sin(a) * long * .3, t + math.cos(a) * long * .3, a + q * .62, long * .52, long * .14, r.uniform(.7, .9), .8, .1, .25)
    for q in (1, -1): c.leaf(.25, .74, q * .6, .16, .04, .84, .8, .12, .3)
    c.leaf(.25, .68, 0, .3, .075, .94, .8, .2, .4)
    return c


def ear(seed=5):
    """Espiga de trigo com as barbas."""
    c, r = Cell('ear'), np.random.default_rng(seed)
    for i in range(16): c.leaf(.125 + r.uniform(-.02, .02), .1 + i * .042, (i % 2 * 2 - 1) * r.uniform(.04, .2), .34, .0055, .92, .3, 0, .0, .4)
    for i in range(12):
        t = .02 + i * .052
        for s in (1, -1): c.leaf(.125 + s * .012, t + (s > 0) * .02, s * .42, .135, .034, r.uniform(.6, .9), .75, .12, .55)
    c.leaf(.125, .62, 0, .14, .034, .95, .75, .12, .4)
    return c


def panicle(seed=6):
    """Cacho de arroz: haste embaixo e os grãos na metade de cima."""
    c, r = Cell('panicle'), np.random.default_rng(seed)
    c.leaf(.125, .02, 0, .95, .012, .5, .3, 0, .2, .4)
    for i in range(30):
        t, s = .42 + .54 * i / 30, i % 2 * 2 - 1
        reach = .055 * math.sin(math.pi * (.25 + .7 * i / 30))
        c.leaf(.125 + s * r.uniform(.2, 1) * reach, t, s * r.uniform(.1, .5), .075, .02, r.uniform(.66, 1.0), .6, .12, .45)
    return c


def tassel(seed=7):
    """Pendão do milho."""
    c, r = Cell('tassel'), np.random.default_rng(seed)
    for k in (-.3, .3, -.17, .18, -.06, .07, 0):
        long = .95 - abs(k) * 1.1
        c.leaf(.125, .02, k, long, .009, .6, .3, 0, .2, .4)
        for j in range(12):
            t = .25 + .72 * j / 12
            c.leaf(.125 + math.sin(k) * long * t, math.cos(k) * long * t, k + (j % 2 * 2 - 1) * .4, .05, .011, r.uniform(.65, 1), .6, 0, .3)
    return c


def blade():
    """Degradê liso, com o meio claro: capim, milho, hastes e cabos."""
    c = Cell('blade')
    x = c.X / c.wide - .5
    c.alpha[:] = 1
    c.lum[:] = (.42 + .46 * c.Y) * (1 + .09 * np.tanh(x * 14) + .04 * np.sin(x * 60)) + .2 * smooth(.07, .02, np.abs(x))
    return c


def oval():
    c = Cell('oval')
    c.leaf(.5, .01, 0, .98, .34, .86, .8, .22)
    return c


def star():
    c = Cell('star')
    for k in range(6): c.leaf(.5, .5, k * TAU / 6 + .2, .49, .08, .6 + .07 * (k % 3), .7, .1, .3)
    return c


# ---------- Folhas modeladas ----------
def bend(base, turn, length, e0, e1, steps=3):
    """Linha que sai de `base` para o lado `turn`, com a inclinação indo de e0 a e1 (graus, 90 = em pé). Devolve a linha e o lado."""
    e = np.radians(mix(e0, e1, (np.arange(steps) + .5) / steps))
    o = np.array([math.sin(turn), 0, math.cos(turn)])
    walk = (np.cos(e)[:, None] * o + np.sin(e)[:, None] * (0, 1, 0)) * length / steps
    return np.concatenate([[base], np.asarray(base, float) + np.cumsum(walk, 0)]), np.array([math.cos(turn), 0, -math.sin(turn)])


def sheet(part, line, width, cell, slot, light=(.5, 1), across=1, cup=0.0, ruffle=0.0, sway=(0, .6), up=.5, cross=False, seed=0.0):
    """Folha que acompanha uma linha (ver bend). cup: bordas erguidas; ruffle: bordas onduladas; cross: de perfil."""
    S, side = np.asarray(line[0], float), np.asarray(line[1], float)
    n, t, s = len(S), np.linspace(0, 1, len(S)), np.linspace(-1, 1, across + 1)
    T = np.gradient(S, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    B = side - T * (T @ side)[:, None]
    B /= np.linalg.norm(B, axis=1, keepdims=True)
    N = np.cross(T, B)
    if cross: B, N = N, -B
    w = np.broadcast_to(np.asarray(width(t) if callable(width) else width, float), (n,))
    rise = w[:, None] * (cup * np.abs(s) ** 1.6 + ruffle * np.sin(t[:, None] * 11 + s * 2.2 + seed) * np.abs(s))
    P = S[:, None] + B[:, None] * (s * w[:, None] / 2)[..., None] + N[:, None] * rise[..., None]
    M = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
    M = M / np.maximum(np.linalg.norm(M, axis=2, keepdims=True), 1e-9) + np.array([0, up, 0])
    T2, S2 = np.meshgrid(t, s, indexing='ij')
    k = across + 1
    faces = [f for j in range(n - 1) for i in range(across) for a in [j * k + i] for f in ((a, a + 1, a + k + 1), (a, a + k + 1, a + k))]
    card(part, P.reshape(-1, 3), M.reshape(-1, 3), place(cell, (S2 * .5 + .5).ravel(), T2.ravel()), mix(light[0], light[1], T2).ravel(), slot, faces, mix(sway[0], sway[1], T2 ** 1.5).ravel())


TAPER = lambda w: lambda t: w * np.minimum(1, .55 + t * 3) * np.maximum(1 - t, .02) ** .55


def spots(n, r, turn=0.0):
    """n lugares espalhados por igual num círculo de raio r."""
    return [(math.sin(i * 2.39996 + turn) * r * math.sqrt((i + .5) / n), math.cos(i * 2.39996 + turn) * r * math.sqrt((i + .5) / n), i * 2.39996 + turn) for i in range(n)]


def FOUR(r, turn=.4):
    """Quatro pés por quadrado."""
    return [(math.sin(a) * r, math.cos(a) * r, a) for a in np.arange(4) / 4 * TAU + turn]


def sprout(p, x, z, turn, size, slot, cell='oval', n=2):
    """Brotinho: um cabinho e as primeiras folhas."""
    sheet(p, bend((x, -.03, z), turn, size * .6 + .03, 88, 80, 1), .02, 'blade', slot, (.5, .8), sway=(0, .2))
    for k in range(n): sheet(p, bend((x, size * .55, z), turn + k * TAU / n, size, 48, 2, 2), size * (.8 if cell == 'oval' else .62), cell, slot, (.82, 1.1), sway=(.1, .3), up=.9)


def spears(p, n, r, high, slot, width=.034, seed=1, light=(.5, 1.05), fall=(82, 50)):
    """Capim novo: lanças que abrem para fora."""
    q = np.random.default_rng(seed)
    for x, z, a in spots(n, r, seed): sheet(p, bend((x, -.03, z), a + q.uniform(-.5, .5), high * q.uniform(.75, 1.15), fall[0], fall[1] + q.uniform(-15, 15), 2), TAPER(width), 'blade', slot, light, sway=(0, .5))


# ---------- Tintas dos frutos ----------
def skin(base, deep, light='#ffffff', shine=.3, extra=None):
    """Casca lisa, com brilho em cima. extra(s, cor) desenha por cima."""
    b, d, l = rgb(base), rgb(deep), rgb(light)

    def paint(s):
        col = b * (1 + .07 * noise(s.p, 16) + .04 * noise(s.p, 60, 2))[:, None]
        col = blend(col, d, .55 * smooth(.2, -.7, s.n[:, 1]))
        if extra is not None: col = extra(s, col)
        return painted(s, blend(col, l, shine * smooth(.55, .95, s.n[:, 1] + .1 * noise(s.p, 22, 5))), .5), np.ones(len(col))
    return paint


def rings(deep, n=26):
    """Anéis finos da raiz."""
    d = rgb(deep)
    return lambda s, col: blend(col, d, .5 * smooth(.6, .95, np.sin(s.y * n * TAU + 2 * noise(s.p, 14))) * smooth(-.3, .4, noise(s.p, (26, 60, 26), 3)))


def drupe(base, deep, light):
    """Amora: gominhos redondos."""
    b, d, l = rgb(base), rgb(deep), rgb(light)

    def paint(s):
        r = np.floor(s.v * 5)
        k = s.u * 7 + (r % 2) * .5
        q = np.hypot(k - np.floor(k) - .5, s.v * 5 - r - .5) * 2
        col = blend(np.repeat(b[None], len(q), 0), d, smooth(.55, 1.05, q))
        return painted(s, blend(col, l, .75 * smooth(.5, .1, np.hypot(k - np.floor(k) - .4, s.v * 5 - r - .65) * 2)), .6), np.ones(len(q))
    return paint


def kernels(s):
    """Grãos do milho em fila."""
    k, r = s.u * 11, s.v * 15
    a, b = np.abs(k - np.floor(k) - .5) * 2, np.abs(r - np.floor(r) - .5) * 2
    tone = 1 + .16 * np.sin(np.floor(k) * 5.1 + np.floor(r) * 9.7)
    col = blend(rgb('#f9c52f') * tone[:, None], rgb('#b4660f'), smooth(.55, 1, np.maximum(a, b * .9)))
    return painted(s, blend(col, rgb('#fff2a8'), .7 * smooth(.45, .1, np.hypot(a, b))), .5), np.ones(len(a))


def husk(s):
    k = np.sin(s.u * TAU * 12) * .5 + .5
    col = blend(rgb('#86c04e') * (1 + .1 * noise(s.p, 20))[:, None], rgb('#cfe58a'), .5 * k + .3 * smooth(.5, 1, s.v))
    return painted(s, blend(col, rgb('#3f7a34'), .55 * smooth(.35, 0, s.v)), .5), np.ones(len(k))


def melon(s):
    """Melancia: listras escuras quebradas no sentido do comprido."""
    k = s.u * 9 + .16 * noise(s.p, (26, 26, 60), 2) + .1 * np.sin(s.v * 46 + np.floor(s.u * 9) * 2)
    f = np.abs(k - np.floor(k) - .5) * 2
    col = blend(rgb('#a4d866') * (1 + .07 * noise(s.p, 18))[:, None], rgb('#1d5c33'), smooth(.42, .62, f))
    col = blend(col, rgb('#2f7d3f'), .5 * smooth(.25, .45, f) * smooth(.1, .5, noise(s.p, (60, 60, 24), 6)))
    return painted(s, blend(col, rgb('#f2ffd0'), .34 * smooth(.6, .97, s.n[:, 1])), .5), np.ones(len(f))


def gourd(s):
    """Abóbora: fundo dos gomos mais vermelho."""
    g = np.abs(np.sin(s.u * TAU * 5))
    col = blend(rgb('#f58c22') * (1 + .06 * noise(s.p, 14))[:, None], rgb('#b8430f'), .85 * smooth(.5, .05, g) + .25 * smooth(.2, -.7, s.n[:, 1]))
    col = blend(col, rgb('#ffd07a'), .5 * smooth(.6, 1, g) * smooth(.2, .9, s.n[:, 1]))
    return painted(s, col, .5), np.ones(len(g))


VINE, STALK, STAKE, TWINE = flat('#5d9a3d'), flat('#7fae4c'), bark('#a8794e', 0, groove=44), flat('#e2cfa0')
SHROOM, STEM_PALE = flat('#f4e4c8'), flat('#8ba34e')
YELLOW, ORANGE_, WHITE = petal('#ffd63f', '#f39a1c', '#fff0a0'), petal('#ffb02e', '#e8701a', '#ffe08a'), petal('#fffafc', '#f3b6cd')


def fruit(p, at, r, high, paint, tag, sides=8, vs=(.03, .16, .38, .62, .85, .985), lobes=0, deep=0.0):
    """Fruto redondo apoiado pelo meio: raio r e meia altura high."""
    grid('fruto', lambda u, v: (at[0] + np.sin(u * TAU) * np.sin(v * np.pi) * r * (1 - deep + deep * np.abs(np.sin(u * TAU * lobes / 2)) if lobes else 1), at[1] - np.cos(v * np.pi) * high, at[2] + np.cos(u * TAU) * np.sin(v * np.pi) * r * (1 - deep + deep * np.abs(np.sin(u * TAU * lobes / 2)) if lobes else 1)), sides, 0, p, paint, vs=vs, dup=tag, sharp=80)


def star_on(p, at, size, turn=0.0, tilt=(0, 0)):
    """Estrelinha verde em cima do fruto."""
    q = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], float)
    c, s = math.cos(turn), math.sin(turn)
    P = [(at[0] + (a * c - b * s) * size, at[1] + (a * tilt[0] + b * tilt[1]) * size, at[2] - (a * s + b * c) * size) for a, b in q]
    card(p, P, np.tile([[-tilt[0], 1, tilt[1]]], (4, 1)), place('star', q[:, 0] * .5 + .5, q[:, 1] * .5 + .5), .9, GREEN, [(0, 1, 2), (0, 2, 3)], .0)


def curl(p, at, turn, size=.05, steps=9):
    """Gavinha enrolada."""
    t = np.linspace(0, 1, steps)
    a = t * TAU * 1.6
    o = np.array([math.sin(turn), 0, math.cos(turn)])
    line = np.asarray(at) + o * (t * size * 1.6)[:, None] + np.stack([np.cos(a) * size * .45 * t, np.sin(a) * size * .45 * t + t * size * .5, -np.sin(a) * size * .2], 1)
    tube('gavinha', line, .0045, p, VINE, sides=3, up=(.3, 1, .2), dense=(.6, .4), dup='gavinha', sharp=90)


def vine(p, turn, reach, seed=0.0, r=.013):
    """Rama que corre pelo chão, com uma ondinha. Devolve a função do caminho."""
    def at(t):
        a = turn + .5 * math.sin(t * 2.6 + seed)
        return np.array([math.sin(a) * reach * t, .035 + .03 * math.sin(t * 5 + seed), math.cos(a) * reach * t])
    tube('rama', [at(t) for t in np.linspace(0, 1, 5)], lambda t: r * (1 - .5 * t), p, VINE, sides=4, up=(0, 1, 0), dense=(.6, .5), dup='rama', sharp=90)
    return at


def leafstalk(p, base, turn, high, lean, size, cell, slot, seed=0, light=(.62, 1.02), dip=-22):
    """Folha larga no alto de um cabo, quase deitada."""
    line = bend(base, turn, high, 85, 85 - lean, 2)
    sheet(p, line, .014, 'blade', slot, (.45, .7), sway=(0, .3))
    tip = line[0][-1] - np.array([math.sin(turn), 0, math.cos(turn)]) * size * .26
    sheet(p, bend(tip, turn, size, 26, dip, 3), size * 1.04, cell, slot, light, 2, .07, .035, (.3, .5), .9, seed=seed)


# ---------- Culturas ----------
def wheat(p, k):
    if k == 1: return spears(p, 18, .37, .17, GREEN, .032, 1)
    if k == 2: return spears(p, 32, .38, .36, GREEN, .04, 2, fall=(86, 48))
    q, ripe = np.random.default_rng(3), k == 4
    slot, high, tone = (GOLD, .68, 0) if ripe else (GREEN, .56, .06)
    spears(p, 22, .38, high * .72, slot, .042, 4, (.3, .8), (86, 30))
    for x, z, a in spots(27, .38, .4):
        turn, long = a + q.uniform(-.8, .8), high * q.uniform(.86, 1.12)
        line = bend((x, -.03, z), turn, long, 90, 79 if ripe else 84, 3)
        sheet(p, line, .017, 'blade', slot, (.36, .85), sway=(0, .55))
        head = bend(line[0][-1], turn, .25 if ripe else .19, 70 if ripe else 80, 28 if ripe else 70, 2)
        for cross in (False, True): sheet(p, head, .1 if ripe else .075, 'ear', slot, (.78 + tone, 1.12), sway=(.55, .85), cross=cross, up=.8)


def rice(p, k):
    q = np.random.default_rng(5)
    for i, (x, z) in enumerate([(0, 0)] + [(math.sin(a) * .27, math.cos(a) * .27) for a in np.arange(5) / 5 * TAU + .3]):
        n, high = (6, 9, 10, 10)[k - 1], (.16, .33, .47, .5)[k - 1] * q.uniform(.92, 1.08)
        for j in range(n):
            a = j * 2.39996 + i
            sheet(p, bend((x + math.sin(a) * .018, -.03, z + math.cos(a) * .018), a, high * q.uniform(.8, 1.1), 86, (48, 30, 8, -8)[k - 1] + q.uniform(-14, 14), 2 if k < 3 else 3), TAPER((.026, .03, .032, .032)[k - 1]), 'blade', LIME if k == 4 else GREEN, (.42, 1.0) if k < 4 else (.36, .92), sway=(0, .7))
        if k < 3: continue
        for j in range(3 if k == 3 else 5):
            a = j * 2.39996 + i * 1.7 + .5
            sheet(p, bend((x, -.02, z), a, (.5, .66)[k - 3] * q.uniform(.92, 1.08), 92, (30, -62)[k - 3], 5), (.07, .115)[k - 3], 'panicle', GOLD if k == 4 else LIME, (.6, 1.12), sway=(0, .8), up=.8)


def berries(p, k):
    if k == 1:
        for x, z, a in spots(3, .16, .6): sprout(p, x, z, a, .15, GREEN, n=3)
        return
    clumps = {2: [(0, .16, 0, .15), (.11, .12, .06, .1)], 3: [(0, .3, 0, .23), (.18, .23, .08, .16), (-.17, .22, .09, .16), (.02, .2, -.18, .16)],
              4: [(0, .37, 0, .26), (.21, .28, .1, .19), (-.2, .27, .11, .19), (.03, .25, -.21, .19)]}[k]
    for a in (.3, 2.4, 4.4): tube('galho', [(0, -.03, 0), (math.sin(a) * .05, .08, math.cos(a) * .05), (math.sin(a) * .11, .18, math.cos(a) * .11)], .012, p, bark('#7a5238', 0), sides=4, up=(.2, .1, 1), dense=(.6, .5), dup='galho', sharp=90)
    crown(p, clumps, GREEN, 20 + k, .6, 'small', 1.4, -.6, lift=.04)
    if k == 2: return
    ripe, red = drupe('#5b3a9e', '#24103f', '#b9a0f2'), drupe('#d8405a', '#7c1430', '#ffb0ba')
    q, done = np.random.default_rng(9), []
    for d in leaves.sphere(60):
        c = min(clumps, key=lambda b: -np.dot(d, np.array(b[:3]) - (0, clumps[0][1] - .06, 0)))
        at = np.array(c[:3]) + d * np.array([c[3], c[3] * .86, c[3]]) * 1.14
        if d[1] < -.1 or d[1] > .93 or any(np.linalg.norm(at - o) < (.135 if k == 4 else .17) for o in done): continue
        done.append(at)
        if k == 3: daisy(p, at, .036, 5, WHITE, len(done), math.atan2(d[0], d[2]), 1.6 * (1 - d[1]))
        else: fruit(p, at, .046, .052, red if len(done) % 5 == 0 else ripe, 'amora' + str(len(done) % 5 == 0), 6, (.04, .25, .55, .82, .97))
        if len(done) >= (9 if k == 3 else 15): break


def lettuce(p, k):
    if k == 1:
        for x, z, a in spots(3, .16, .2): sprout(p, x, z, a, .15, LIME, n=3)
        return
    s = (0, .48, .78, 1)[k - 1]
    rows = [(8, .36, 34, -6, .33, .3), (7, .32, 58, 22, .3, .62), (6, .28, 78, 62, .26, 1.0), (4, .23, 92, 112, .21, .5)]
    for j, (n, long, e0, e1, wide, tone) in enumerate(rows if k > 2 else rows[1:3]):
        for i in range(n):
            a = (i + .5 * (j % 2)) / n * TAU + .13 * math.sin(i * 5 + j)
            sheet(p, bend((math.sin(a) * .02 * s, .0, math.cos(a) * .02 * s), a, long * s * (1 + .07 * math.sin(i * 3.1 + j)), e0, e1, 4), wide * s, 'ruffle', LIME, (.42 + .1 * j, .86 + .07 * j), 4, .2, .075, (0, .22), .7, seed=i * 1.9 + j)


def carrot(p, k):
    root = skin('#ff8f2e', '#d05a14', '#ffe0b0', .35, rings('#c9560f'))
    for i, (x, z, a) in enumerate(FOUR(.25)):
        if k == 1: sprout(p, x, z, a, .13, GREEN, 'feather', 3); continue
        top = (0, 0, .025, .1)[k - 1]
        if k > 2:
            r = .045 if k == 3 else .066
            lathe('cenoura', p, (x, -.06, z), [(r * .8, 0), (r * 1.02, (top + .06) * .55), (r, (top + .06) * .82), (r * .72, top + .058), (r * .3, top + .055), (0, top + .05)], root, 8, 1.4, sharp=70, dup=f'cenoura{k}')
        n, long = (6, 8, 9)[k - 2], (.23, .36, .43)[k - 2]
        for j in range(n):
            t = a + j * 2.39996
            sheet(p, bend((x + math.sin(t) * .012, top - .01, z + math.cos(t) * .012), t, long * (1 - .18 * (j / n)), 84, mix(-6, 72, j / n), 3), long * .52, 'feather', GREEN, (.5, 1.04), sway=(0, .7), up=.7)


def beets(p, k):
    root = skin('#a42352', '#5a0f30', '#f0a0b8', .3, rings('#6d1238'))
    for i, (x, z, a) in enumerate(FOUR(.25, .9)):
        if k == 1: sprout(p, x, z, a, .13, CRIMSON, n=2); continue
        r, top = (.03, .055, .088)[k - 2], (.0, .045, .105)[k - 2]
        if k > 2: lathe('beterraba', p, (x, -.04, z), [(r * .75, 0), (r, (top + .04) * .45), (r * .9, (top + .04) * .75), (r * .5, top + .036), (r * .22, top + .045), (0, top + .045)], root, 9, 1.4, sharp=70, dup=f'beterraba{k}')
        n, long = (4, 6, 7)[k - 2], (.19, .31, .38)[k - 2]
        for j in range(n):
            t = a + j * 2.39996
            sheet(p, bend((x + math.sin(t) * .012, top - .01, z + math.cos(t) * .012), t, long * (1 - .14 * j / n), 82, mix(4, 60, j / n), 4), long * .5, 'beet', CRIMSON, (.6, 1.06), 2, .16, .05, (0, .45), .7, seed=j)


def tomato(p, k):
    if k == 1:
        for x, z, a in spots(3, .15, 1.1): sprout(p, x, z, a, .15, GREEN, n=2)
        return
    high = (.34, .68, .88)[k - 2]
    tube('estaca', [(.02, -.05, 0), (.018, high * .6, .0), (.02, high + .12, 0)], .017, p, STAKE, sides=5, up=(0, 0, 1), dense=(.7, .4), dup=f'estaca{k}', sharp=50)
    way = lambda t: np.array([.02 + .038 * math.sin(t * 7), t * high, .038 * math.cos(t * 7)])
    tube('caule', [(0, -.04, .03)] + [way(t) for t in np.linspace(.08, 1, 7)], lambda t: .014 * (1 - .55 * t), p, VINE, sides=4, up=(.2, .1, 1), dense=(.6, .5), dup=f'caule{k}', sharp=90)
    for t in (.4, .78): lathe('barbante', p, (.02, high * t, 0), [(.03, 0), (.037, .008), (.03, .016)], TWINE, 6, .6, dup='barbante', sharp=80)
    n = (8, 17, 22)[k - 2]
    for i in range(n):
        t = .12 + .84 * i / (n - 1)
        long = (.24, .34, .4)[k - 2] * (1.06 - .42 * t)
        sheet(p, bend(way(t), i * 2.39996, long, 46 + 24 * t, -38 + 50 * t, 3), long * .74, 'compound', GREEN, (.5, .86 + .2 * t), 2, -.06, .03, (.1 + .2 * t, .5 + .3 * t), .8, seed=i)
    ripe, green = skin('#e2352c', '#8f1420', '#ffc9b0', .45), skin('#a6cf58', '#5b8f34', '#f4ffc8', .35)
    for c, (t, a) in enumerate(((.2, .3), (.36, 2.5), (.52, 4.7), (.68, .9), (.8, 3.3))[:(0, 4, 5)[k - 2]]):
        o, root = np.array([math.sin(a), 0, math.cos(a)]), way(t)
        side = np.array([o[2], 0, -o[0]])
        tube('cacho', [root, root + o * .07 + (0, .012, 0), root + o * .125 - (0, .03, 0)], .006, p, VINE, sides=3, up=(.1, 1, .2), dense=(.5, .4), dup='cacho', sharp=90)
        if k == 3 and c > 1: daisy(p, root + o * .14 + (0, -.01, 0), .034, 5, YELLOW, c, a, 1.2); continue
        for j, (s, h, d) in enumerate(((-.8, 0, 0), (.8, -.012, .01), (0, -.075, .02))[:2 if k == 3 or c > 3 else 3]):
            r = (.03, .056)[k - 3] * (1.06 - .06 * j)
            at = root + o * (.135 + d) + side * s * r + np.array([0, h - r * .9, 0])
            fruit(p, at, r, r * .84, green if k == 3 or (c == 4 and j) else ripe, ('tomate' if k == 4 and not (c == 4 and j) else 'verde'), 7, (.04, .25, .52, .8, .97))
            star_on(p, at + (0, r * .86, 0), r * .95, j + c, (.12, -.1))


def corn(p, k):
    if k == 1: return spears(p, 9, .3, .22, GREEN, .062, 6, fall=(80, 35))
    for i, a in enumerate((.5, 2.6, 4.7)):
        x, z, high = math.sin(a) * .2, math.cos(a) * .2, (.22, .6, .8)[k - 2] * (1, .9, 1.05)[i]
        stalk = bend((x, -.04, z), a, high + .04, 90, 86, 3)[0]
        tube('cana', stalk, lambda t: .021 * (1 - .45 * t), p, STALK, sides=5, up=(.2, 0, 1), dense=(.7, .4), dup=f'cana{k}', sharp=80)
        n = (4, 6, 7)[k - 2]
        for j in range(n):
            t = .12 + .84 * j / (n - 1)
            at = np.array([np.interp(t, np.linspace(0, 1, 4), stalk[:, q]) for q in range(3)])
            long = (.26, .42, .46)[k - 2] * (1 - .34 * abs(t - .5) * 2)
            turn = a + 1.2 + (j % 2) * math.pi + .35 * math.sin(j * 2 + i)
            # A folha que sai para fora do quadrado fica mais em pé.
            sheet(p, bend(at, turn, long, 74, -46 + 34 * t, 5), TAPER(.085 if k > 2 else .06), 'blade', BLUISH if k < 4 else GREEN, (.46, .98), 2, .22, .02, (.15 * t, .6 + .3 * t), .6, seed=j)
        if k < 3: continue
        for cross in (False, True): sheet(p, bend(stalk[-1], a, .2, 88, 80, 1), .13, 'tassel', GOLD, (.8, 1.1), sway=(.8, 1), cross=cross, up=.8)
        turn, at = a + .2, np.array([x, high * .46, z])
        with_turn = lambda v, r, u: None
        o, up = np.array([math.sin(turn), 0, math.cos(turn)]), np.array([0, 1, 0])
        d = o * math.sin(.5) + up * math.cos(.5)
        s1 = np.array([math.cos(turn), 0, -math.sin(turn)])
        s2 = np.cross(s1, d)

        def body(radius, long, start=0.0):
            def fn(u, v):
                r, h = radius(v), start + v * long
                c, s = np.sin(u * TAU) * r, np.cos(u * TAU) * r
                q = [at[m] + o[m] * .012 + d[m] * h + s1[m] * c + s2[m] * s for m in range(3)]
                return q[0], q[1], q[2]
            return fn
        if k == 4:
            grid('espiga', body(curve([(0, .038), (.35, .046), (.75, .037), (.95, .016), (1, .003)]), .27, .02), 8, 0, p, kernels, vs=(0, .3, .6, .84, .96, 1), dense=1.5, dup='espiga', sharp=80)
            for j in range(3): sheet(p, bend(at + o * .01, turn + (j - 1) * 2.0, .2, 70 + 6 * j, 18, 3), lambda t: .075 * np.maximum(1 - t ** 2.2, .03), 'blade', LIME, (.5, 1.0), 2, .3, 0, (.1, .3), .4)
        grid('palha', body(curve([(0, .022), (.3, .052), (.7, .048), (1, .02 if k == 3 else .047)]), .22 if k == 3 else .14), 8, 0, p, husk, vs=(0, .25, .6, 1), dup=f'palha{k}', sharp=80)
        if k == 3: sheet(p, bend(at + d * .19 + o * .012, turn, .09, 60, -40, 2), .07, 'tassel', GOLD, (.5, .9), sway=(.2, .4))


def watermelon(p, k):
    if k == 1:
        for x, z, a in spots(3, .17, 2): sprout(p, x, z, a, .16, BLUISH, n=2)
        return
    arms = ((.3, 2.2), (.3, 2.2, 4.3), (2.1, 3.1, 4.2, 5.2))[k - 2]
    reach = (.24, .36, .4)[k - 2]
    for i, a in enumerate(arms):
        way = vine(p, a, reach, i * 2.0)
        for j in range((3, 4, 3)[k - 2]):
            t = (j + .7) / 4.2 if k < 4 else .5 + .24 * j  # pronta: as folhas saem de baixo do fruto
            leafstalk(p, way(t), a + (j % 2 * 2 - 1) * 1.1 + .4 * i, (.06, .1, .12)[k - 2] * (1.1 - .3 * t), 26, (.17, .23, .26)[k - 2] * (1.08 - .25 * t), 'cut', BLUISH, i + j)
        if k > 2: curl(p, way(.98), a, .06)
    if k == 2: return
    for a, d in ((1.25, .24), (3.3, .28)): daisy(p, (math.sin(a) * d, .12, math.cos(a) * d), .042, 5, YELLOW, a, a, .7)

    def whole(x, z, r, long, turn, tag, sides, rows):
        c, s = math.cos(turn), math.sin(turn)

        def fn(u, v):
            q = np.sin(v * np.pi) ** .82 * r
            a, b, e = np.cos(u * TAU) * q, np.sin(u * TAU) * q, -np.cos(v * np.pi) * long
            return x + a * c + e * s, r * .9 + b, z + e * c - a * s
        grid('melancia', fn, sides, 0, p, melon, vs=np.linspace(.02, .98, rows), dup=tag, dense=1.2, sharp=80)
        tube('cabo', [(x - s * long * .97, r * .95, z - c * long * .97), (x - s * long * 1.15, r * 1.1, z - c * long * 1.15), (x - s * long * 1.3, r * .8, z - c * long * 1.3)], .01, p, VINE, sides=4, dense=(.5, .4), dup='cabo', sharp=90)
    if k == 3: whole(.1, .12, .07, .085, .9, 'mel-p', 9, 6); whole(-.2, -.05, .05, .06, 2.4, 'mel-m', 9, 6)
    else: whole(.07, .1, .175, .225, 1.0, 'mel-g', 14, 9); whole(-.24, -.16, .09, .11, 2.5, 'mel-p', 9, 6)


def pumpkin(p, k):
    if k == 1:
        for x, z, a in spots(3, .17, 3): sprout(p, x, z, a, .17, GREEN, n=2)
        return
    arms = ((.9, 3.0), (.9, 3.0, 5.0), (.5, 1.75, 3.0, 4.3, 5.5))[k - 2]
    for i, a in enumerate(arms):
        way = vine(p, a, (.22, .34, .4)[k - 2], i * 1.3, .016)
        for j in range((3, 3, 2)[k - 2]):
            t = (j + .8) / 4.1 if k < 4 else .78 + .22 * j
            leafstalk(p, way(t), a + (j % 2 * 2 - 1) * 1.0, (.1, .17, .19)[k - 2] * (1.1 - .35 * t), 24, (.16, .24, .25)[k - 2] * (1.06 - .22 * t), 'lobed', GREEN, i + j, dip=-30)
        if k == 3 or k == 4 and i % 2: curl(p, way(.97), a, .07)
    if k == 2: return
    for a, d in (((1.9, .2), (4.1, .24)) if k == 3 else ((2.1, .33),)):
        at = np.array([math.sin(a) * d, .15, math.cos(a) * d])
        trumpet = lambda u, v: (at[0] + np.sin(u * TAU) * .062 * (.2 + v * (.45 + .6 * np.abs(np.cos(u * TAU * 2.5)) ** .7)), at[1] - .05 + v * .075 - .02 * v * v, at[2] + np.cos(u * TAU) * .062 * (.2 + v * (.45 + .6 * np.abs(np.cos(u * TAU * 2.5)) ** .7)))
        grid('flor', trumpet, 10, 2, p, ORANGE_, solid=.003, inner=.5, dup='flor-abobora', sharp=80)

    def whole(x, z, r, tag, sides, turn, paint=gourd):
        groove = lambda u: 1 - .15 * (1 - np.abs(np.sin(u * TAU * 5)) ** .6)
        flat_ = lambda v: np.sin(v * np.pi) ** .72
        top = lambda v: r * .74 * (1 - np.cos(v * np.pi)) - r * .3 * smooth(.8, 1, v) + r * .1 * smooth(.2, 0, v)
        grid('abobora', lambda u, v: (x + np.sin(u * TAU + turn) * r * flat_(v) * groove(u), top(v) - .015, z + np.cos(u * TAU + turn) * r * flat_(v) * groove(u)), sides, 0, p, paint, vs=(.03, .14, .3, .5, .68, .82, .92, .985), dup=tag, dense=1.2, sharp=80)
        y = r * 1.14
        tube('abobora-cabo', [(x, y - .02, z), (x + .01, y + r * .16, z), (x + r * .16, y + r * .36, z + r * .05)], lambda t: (r * .16, r * .1, r * .12)[round(t * 2)], p, STEM_PALE, sides=5, up=(0, 0, 1), dup='abobora-cabo', sharp=50)
    if k == 3: whole(.06, .06, .115, 'ab-p', 20, .3, skin('#e8a93c', '#7f8f34', '#fff0b0', .3))
    else: whole(.04, .05, .25, 'ab-g', 30, .2); whole(-.27, -.17, .105, 'ab-p', 20, 1.0)


def mushroom(p, k):
    """Um tronquinho com musgo e os cogumelos em volta."""
    ring_ = rgb('#dcb27c')

    def log(s):
        col, _ = bark('#80583c', 1.0, groove=34)(s)
        end = smooth(.8, .95, np.abs(s.n[:, 0]))
        r = np.hypot(s.y - .07, s.z)
        return blend(col, painted(s, blend(np.repeat(ring_[None], len(r), 0), rgb('#9a6238'), .6 * smooth(.1, .8, np.sin(r * 260)))), end), np.ones(len(r))
    tube('tronco', [(-.33, .07, .0), (-.1, .075, .015), (.12, .072, -.01), (.33, .07, .0)], lambda t: .092 + .01 * math.sin(t * 9), p, log, sides=9, up=(0, 1, 0), dense=(.8, .8), dup='tronco-c', sharp=50)
    tube('galhinho', [(.14, .1, .03), (.18, .17, .07), (.2, .22, .08)], .022, p, bark('#80583c', .2), sides=5, up=(.2, .1, 1), dense=(.6, .5), dup='galhinho', sharp=60)
    for i, (x, z) in enumerate(((-.26, .13), (.3, -.12), (.02, -.14))): sheet(p, bend((x, -.02, z), i * 2.1, .14, 70, 10, 2), TAPER(.03), 'blade', GREEN, (.5, .95), sway=(0, .3)); sheet(p, bend((x, -.02, z), i * 2.1 + 2, .11, 76, 30, 2), TAPER(.028), 'blade', GREEN, (.5, .95), sway=(0, .3))
    g = (.26, .5, .78, 1)[k - 1]
    caps = [(-.17, .15, .02, .115, .12, -.1), (.04, .155, .0, .095, .07, .2), (-.02, -.02, .22, .12, .15, .1), (.2, -.02, .2, .085, .09, .3), (-.25, -.02, .22, .075, .07, -.3), (.24, -.02, -.22, .1, .12, .2), (-.08, -.02, -.22, .085, .1, -.2)][:(5, 6, 7, 7)[k - 1]]
    prof, up = curve([(0, .28), (.1, .88), (.17, 1), (.42, .9), (.72, .56), (1, .02)]), curve([(0, .1), (.1, -.02), (.17, .07), (.42, .52), (.72, .88), (1, 1)])
    dots = leaves.sphere(24)
    for x, y, z, r, tall, lean in caps:
        r, tall = r * g * (1 if k > 2 else .8), tall * g + .03
        top = np.array([x + lean * tall * .5, y + tall, z])

        def cap(s, top=top, r=r):
            q = (s.p - top) / np.array([r, r * .9, r])
            q = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6)
            col = blend(np.repeat(rgb('#df3f33')[None], len(q), 0), rgb('#8e1c24'), smooth(.45, 0, q[:, 1]))
            col = blend(col, rgb('#ff9170'), .45 * smooth(.6, 1, q[:, 1]))
            col = blend(col, rgb('#fff4e0'), smooth(.945, .962, (q @ dots.T).max(1)) * smooth(.1, .2, q[:, 1]))
            return painted(s, blend(col, rgb('#efd9b6'), smooth(.13, .08, s.v)), .5), np.ones(len(q))
        grid('pe', lambda u, v: (mix(x, top[0], v) + np.sin(u * TAU) * r * (.44 - .16 * v), y + v * (tall + r * .1), z + np.cos(u * TAU) * r * (.44 - .16 * v)), 6, 1, p, SHROOM, dense=.9, dup=f'pe{k}', sharp=80)
        grid('chapeu', lambda u, v: (top[0] + np.sin(u * TAU) * prof(v) * r, top[1] + up(v) * r * .88, top[2] + np.cos(u * TAU) * prof(v) * r), 10, 0, p, cap, vs=(0, .1, .17, .42, .72, 1), dense=1.3, dup=f'chapeu{k}', sharp=70)


ALL = dict(wheat=wheat, berries=berries, rice=rice, lettuce=lettuce, carrot=carrot, tomato=tomato, corn=corn, watermelon=watermelon, beet=beets, pumpkin=pumpkin, mushroom=mushroom)

if __name__ == '__main__':
    _, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    only = os.environ.get('ELO_ONLY')
    for name, make in ALL.items():
        if only and name not in only.split(','): continue
        for k in (1, 2, 3, 4): make(model(f'{name}_{k}', .5), k)
    lum, alpha = leaves.atlas([ruffle(), lobed(), cut(), feather(), compound(), beet(), ear(), panicle(), tassel(), blade(), leaves.dense(), tuft('small', 60, .19, .07, 4, .36, .8), oval(), star()])
    elo_kit.save_image(f'{out}-leaf.png', np.concatenate([np.repeat(lum[::-1, :, None] ** 2.2, 3, 2), alpha[::-1, :, None]], 2).astype(np.float32))
    with open(f'{out}-leaf.json', 'w', encoding='utf-8') as f: json.dump(leaves.CARDS, f)
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest))
