# Akai Ville: os prédios e objetos que faltavam (a estalagem e a feira estão em plaza.py). Ver scripts/recanto-world.mjs.
#
# blender -b --factory-startup -P scripts/blender/town.py -- town <saída sem extensão> [textura] [amostras]
#
# Um metro por unidade, pé em (0, 0, 0) e frente em +Z. Cada morador tem a sua casa: FlowerShop (Lina), Bakery (Téo) e
# Forge (Ivo). Partes que o jogo mexe têm o zero no eixo: TowerBell (pendura em cima), TowerHour e TowerMinute (apontam
# para as 12) e MillSails. Onde cada uma encaixa vai em extras (EXTRAS). kind 'glass' acende à noite.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
import tiles
from elo_kit import PIECES, TAU, blend, block, curve, grid, heart, heart_at, mix, noise, rgb, smooth, stud, sweep, tube
from farm import SIDE, barnboard, bushes, corner_posts, rubble, side_window, two_slopes
from farm_kit import (BOARD, BRASS, CREAM, DARK, IRON, OAK, ROCK, ROPE, SHAKE, STEEL, Roof, arm, ball, barrel, bin_, board, carrot, cloth, colored, flags, footing, hay, hoop, lamp, lantern,
                      lathe, mark, model, opening, pile, plain, pumpkin, shaded, shingles, slats, spin, stave, stripes, turned, vane, wood, xdoor)
from farm_things import bale, block_hay, bucket, lantern_paper, sack, wheel
from houses import LEAF, flowers, masonry

PLASTER = (2.4, 2.4)
BEAMS = [wood('#7d4a34', k) for k in range(3)]
FLAT, ROSE, RED, HOLE = wood('#fff0da', 0, grain=.07), plain('#e8607c', light=.3), plain('#cf4536', light=.25), plain('#3a2620')
K4, K8 = 1 / math.cos(math.pi / 4), 1 / math.cos(math.pi / 8)
EXTRAS = {}


# ---------- Peças ----------
def timber(p, angle, dist, lines, w=.15, deep=.1):
    """Vigas aparentes numa parede: cada linha é (x0, y0, x1, y1)."""
    with turned(angle):
        for x0, y0, x1, y1 in lines:
            axis = (0 if angle % 180 == 0 else 2) if abs(y1 - y0) < abs(x1 - x0) * .3 else 1
            sweep('viga-parede', [(x0, y0, dist + deep / 2 - .025), (x1, y1, dist + deep / 2 - .025)], (0, 0, 1), w, deep, p, BEAMS[axis], dense=.6)


def walls(p, w, d, y0, roof, color, along=0, tile='plaster', size=PLASTER):
    """Quatro paredes até o telhado. along: 0 = cumeeira da frente para trás; 90 = de lado a lado."""
    reach = (d if along else w) / 2
    half = float(roof.height(reach)) - .04
    for a in (0, 180) if along else (90, -90): board('parede', p, -(w if along else d) / 2, (w if along else d) / 2, y0, half, reach, angle=a, color=color, cols=4, tile=tile, size=size)
    for a in (90, -90) if along else (0, 180): board('oitao', p, -reach, reach, y0, lambda q: roof.height(np.abs(q)) - .04, (w if along else d) / 2, angle=a, color=color, cols=14, tile=tile, size=size)
    return half


def skirt(p, w, d, high, color='#b9aca6', out=.04):
    """Parte de baixo da parede em pedra."""
    for a, half, dist in ((0, w / 2, d / 2), (180, w / 2, d / 2), (90, d / 2, w / 2), (-90, d / 2, w / 2)):
        board('pedra', p, -half - out, half + out, 0, high, dist + out, angle=a, tile='stone', size=ROCK, color=color)
        with turned(a): block('pedra-topo', (0, high, dist + out / 2 - .01), (half * 2 + out * 2 + .04, .05, .12), p, plain(color), dense=.4)


def arch_door(p, angle, dist, x, w, h, color, bow=.0, step=True, glass=True, frame=CREAM):
    """Porta de tábuas, reta ou em arco, com moldura, coração de vidro, maçaneta e degrau."""
    half = w / 2
    with turned(angle, *spin(angle, (x, 0, dist))):
        top = lambda u: h + bow * np.sqrt(np.maximum(0, 1 - (2 * u - 1) ** 2))
        grid('porta', lambda u, v: (mix(-half, half, u), mix(.08, top(u), v), np.full_like(u, .035)), 12 if bow else 2, 2, p, wood(color, 1, planks=w / 6, across=0), closed=False)
        if bow:
            q = np.linspace(0, np.pi, 9)
            path = [(half + .04, .05, .05), (half + .04, h * .6, .05), *[((half + .04) * math.cos(a), h + (bow + .04) * math.sin(a), .05) for a in q], (-half - .04, h * .6, .05), (-half - .04, .05, .05)]
            sweep('porta-moldura', path, (0, 0, 1), .12, .13, p, frame)
        else:
            for s in (1, -1): block('porta-batente', (s * (half + .05), h / 2 + .04, .05), (.12, h + .08, .13), p, frame, axis=1, dense=.7)
            block('porta-verga', (0, h + .08, .06), (w + .36, .14, .16), p, FLAT if frame is CREAM else BEAMS[0])
        for y in (h * .3, h * .78): sweep('ferragem', [(-half + .02, y, .045), (half * .35, y, .045)], (0, 1, 0), .02, .055, p, IRON, ch=.005, dense=.5)
        stud('macaneta', (half - .1, h * .5, .05), (0, 0, 1), .045, p, BRASS, h=1, sides=8)
        if glass:
            mark(p, heart, (0, h * .72, .04), .15, .025, frame, 24, 'porta-coracao')
            mark(p, heart, (0, h * .72, .055), .11, .022, lamp, 24, 'porta-luz')
            PIECES[-1]['kind'] = 'glass'
        if step: block('degrau', (0, .045, .32), (w + .5, .09, .56), p, flags('#c6b8ac'), dense=.8)


def awning(p, x0, x1, y, z, out, color, step=.22, fall=.3):
    """Toldo listrado com babado e duas hastes."""
    paint, n = stripes(color, '#fff4e6', step), round((x1 - x0) / step)
    grid('toldo', lambda u, v: (mix(x0, x1, u), y + fall * v - .05 * np.sin(v * np.pi), z + out - (out - .02) * v), 10, 3, p, paint, closed=False, solid=.02, inner=.4)
    grid('toldo-babado', lambda u, v: (mix(x0, x1, u), y + .005 - (1 - v) * (.1 + .06 * np.abs(np.sin(u * np.pi * n))), np.full_like(u, z + out + .002)), n * 3, 1, p, paint, closed=False, solid=.015, inner=.4)
    for x in (x0 + .06, x1 - .06): tube('toldo-haste', [(x, y - .2, z + .03), (x, y - .11, z + out * .5), (x, y - .01, z + out - .03)], .016, p, IRON, sides=5, dup='toldo-haste')


def plaque(p, at, r, ground='#fff0da', rim='#a8703f'):
    """Placa redonda na fachada. O desenho de cada casa vai por cima."""
    x, y, z = at
    stud('placa', (x, y, z + .02), (0, 0, 1), r, p, plain(ground), h=.1, sides=24)
    a = np.linspace(0, TAU, 25)
    tube('placa-aro', [(x + r * math.sin(q), y + r * math.cos(q), z + .04) for q in a], .042, p, wood(rim, 1), sides=6, up=(0, 0, 1), sharp=60)


def blossom(p, at, r, petal='#b58be8', middle='#ffd35c', n=6):
    """Flor aberta de frente, em relevo."""
    x, y, z = at
    for k in range(n): stud('petala', (x + r * .6 * math.sin(k * TAU / n), y + r * .6 * math.cos(k * TAU / n), z), (0, 0, 1), r * .42, p, plain(petal), h=.4, sides=9, dup='petala' + petal)
    stud('miolo', (x, y, z + .02), (0, 0, 1), r * .34, p, plain(middle), h=.7, sides=10)


def drop(p, at, r, high, paint, tag):
    """Cacho pendurado (glicínia), bem simples."""
    lathe('cacho', p, (at[0], at[1] - high, at[2]), [(.01, 0), (r * .55, high * .3), (r, high * .72), (r * .5, high), (0, high)], paint, 6, sharp=70, dup=tag, dense=.9)


WISTERIA = [plain('#a98be0', light=.5), plain('#c8aef2', light=.5), plain('#8f6fd0', light=.5)]


def vine(p, path, seed=1, step=.2, size=1.0, hang=True):
    """Trepadeira: tronco fino, folhas e cachos."""
    P = np.asarray(path, float)
    tube('cipo', P, .035 * size, p, wood('#7a5a3c', 1), sides=5, up=(.2, .1, 1), dense=(.6, .5))
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    r = np.random.default_rng(seed)
    for k in range(int(run[-1] / step)):
        at = np.array([np.interp((k + .5) * step, run, P[:, i]) for i in range(3)]) + r.normal(0, .035, 3) + (0, 0, .05)
        ball('folhas', at, r.uniform(.1, .15) * size, p, LEAF, dense=.5, dup='folhas')
        if hang and k % 2 == 0: drop(p, at + (r.uniform(-.06, .06), -.02, .09), .065 * size, r.uniform(.2, .34) * size, WISTERIA[k // 2 % 3], f'cacho{k // 2 % 3}')


def display(kind):
    """Vitrine pintada: flores ou pães nas prateleiras. (u, v) de 0 a 1 no vidro."""
    def paint(s):
        wide, rows = (5, 2) if kind == 'flowers' else (4, 3)
        col = mix(rgb('#6b4630'), rgb('#a8744a'), s.v[:, None])
        r = np.floor(s.v * rows)
        f, k = s.v * rows - r, s.u * wide + .5 * (r % 2)
        i = np.floor(k)
        g = k - i - .5
        if kind == 'flowers':
            tones = np.stack([rgb(c) for c in ('#f47fa4', '#ffd35c', '#b58be8', '#ffffff', '#e8506a', '#8fc4f0')])
            col = blend(col, rgb('#4f8f4a'), smooth(.46, .4, np.hypot(g, (f - .46) * .9)))
            for q, (dx, dy) in enumerate(((-.2, .5), (.2, .52), (0, .72), (-.14, .28), (.16, .3), (0, .5))):
                c = tones[(tiles.rand(i, r, q) * 5.99).astype(int)]
                col = blend(col, c, smooth(.135, .115, np.hypot(g - dx, (f - dy) * 1.0)))
                col = blend(col, rgb('#ffe9a8'), smooth(.045, .03, np.hypot(g - dx, f - dy)))
            col = blend(col, rgb('#8fb3c9'), (np.abs(g) < .2 + .08 * f) * (f < .24) * 1.0)
        else:
            loaf = np.hypot(g / .42, (f - .34) / (.24 + .08 * tiles.rand(i, r, 3)))
            c = np.stack([rgb('#d98f45'), rgb('#e9b468'), rgb('#b8692e'), rgb('#f0cf94')])[(tiles.rand(i, r, 5) * 3.99).astype(int)]
            cut = smooth(.35, .75, np.sin((g * 1.4 + (f - .34) * .6) * 34)) * smooth(.8, .5, loaf)
            col = blend(col, blend(c * (1.12 - .35 * loaf)[:, None], rgb('#fff0cf'), .55 * cut), smooth(1.0, .92, loaf))
        col = blend(col, rgb('#c99a62'), (f < .07) * 1.0)
        col = blend(col, rgb('#ffffff'), .22 * smooth(.07, .04, np.abs(s.u * .8 + s.v * .55 - .8)))
        edge = np.minimum(np.minimum(s.u, 1 - s.u), np.minimum(s.v, 1 - s.v))
        return col * (.62 + .45 * smooth(0, .12, edge))[:, None] * np.array([1.08, 1.0, .88]), np.zeros(len(col))
    return paint


def shopfront(p, x, half, y0, y1, z, kind, frame=CREAM):
    """Vitrine com moldura e peitoril."""
    grid('vitrine', lambda u, v: (mix(x - half, x + half, u), mix(y0, y1, v), np.full_like(u, z + .02)), 8, 5, p, display(kind), closed=False, kind='glass', dense=1.6)
    for s in (1, -1): block('vitrine-lado', (x + s * half, (y0 + y1) / 2, z + .05), (.11, y1 - y0 + .1, .13), p, frame, axis=1, dup=f'vitrine-lado{kind}')
    for y, d in ((y0 - .03, .24), (y1 + .04, .14)): block('vitrine-trave', (x, y, z + d / 2 - .01), (half * 2 + .26, .1, d), p, FLAT)
    for s in (1, -1): sweep('vitrine-fio', [(x + s * half / 3, y0, z + .035), (x + s * half / 3, y1, z + .035)], (0, 0, 1), .035, .035, p, frame, ch=.006, dup=f'vitrine-fio{kind}')


def chimney(p, x, z, y0, y1, w=.6, color='#b0765c'):
    block('chamine', (x, (y0 + y1) / 2, z), (w, y1 - y0, w), p, masonry(color, .13, .26), axis=1, dense=.8)
    block('chamine-topo', (x, y1, z), (w + .16, .13, w + .16), p, plain('#8f8790'))
    for s in (1, -1): lathe('chamine-cano', p, (x + s * w * .2, y1 + .05, z), [(.09, 0), (.1, .2), (.075, .2), (.07, .05), (0, .05)], plain('#c46b4e'), 8, dup='chamine-cano')


# ---------- Floricultura da Lina ----------
def flower_shop():
    p, W, D = model('FlowerShop', 6), 4.4, 3.7
    roof, z = Roof(W / 2 + .36, 2.36, 2.35, flare=.42), D / 2
    half = walls(p, W, D, .5, roof, '#ffe3d6')
    skirt(p, W, D, .55)
    corner_posts_dark(p, W, D, .5, half)
    two_slopes(p, roof, z + .36, '#8d7cc4', '#6c5ca6', high=.19)
    for a, dist in ((0, z), (180, z)):
        timber(p, a, dist, [(-W / 2, 2.4, W / 2, 2.4), (-.86, 2.4, -.86, 3.5), (.86, 2.4, .86, 3.5), (-1.72, 2.46, -.92, 3.12), (1.72, 2.46, .92, 3.12)])
    for a in (90, -90):
        timber(p, a, W / 2, [(-z, 1.62, -.92, half), (z, 1.62, .92, half), (-z, .62, z, .62)])
        for x in (-.75, .75): side_window(p, a, W / 2, x, 1.05, 1.82, .32, seed=int(5 + x * 2 + a))
    side_window(p, 180, z, 0, 1.05, 1.85, .4, seed=3)
    # Vitrine com toldo, porta e a janela redonda do sótão.
    shopfront(p, -.78, .92, .92, 2.0, z, 'flowers')
    awning(p, -1.9, .34, 2.06, z, .72, '#9b7fd6')
    arch_door(p, 0, z, 1.22, .86, 1.62, '#5f9a7c', bow=.28)
    with turned(0, 0, 0, z): opening(p, .34, 2.72, 3.3, .26, .02, CREAM, width=.09, deep=.1, cross=(1, 1), curtain='#ffe3a6', name='janela')
    block('floreira', (0, 2.6, z + .17), (1.1, .17, .24), p, SIDE)
    flowers(p, -.48, .48, 2.69, z + .17, 5, 12, (4, 2, 0), .7)
    blossom(p, (0, 4.04, z + .05), .24, '#b58be8')
    arm(p, (.58, 2.02, z), .26, .9)
    # Escadinha de flores na frente, baldes e regador.
    for k, (y, d) in enumerate(((.22, .78), (.46, .52))):
        block('banca', (-.78, y, z + d), (1.9, .05, .26), p, SIDE, dup='banca')
        for s in (1, -1): block('banca-pe', (-.78 + s * .86, y / 2, z + d), (.06, y, .2), p, OAK, axis=1, dup=f'banca-pe{k}')
        for i in range(4):
            x, tone = -1.46 + i * .45, ((0, 3), (1, 2), (4, 1), (2, 0))[(i + k) % 4]
            lathe('vaso', p, (x, y + .025, z + d), [(.07, 0), (.1, .13), (.085, .13), (0, .1)], plain(('#d98a5f', '#8fb3c9')[(i + k) % 2]), 9, dup=f'vaso{(i + k) % 2}')
            flowers(p, x - .09, x + .09, y + .13, z + d - .02, i + k * 7, 5, tone, .6)
    for x, d, c in ((.36, .42, (0, 2, 1)), (1.95, .5, (2, 3, 0))):
        bucket(p, (x, 0, z + d), .16)
        flowers(p, x - .12, x + .12, .24, z + d, 9, 7, c, .7)
    vine(p, [(2.24, 0, z + .08), (2.28, .9, z + .1), (2.2, 1.7, z + .1), (2.02, 2.3, z + .14), (1.72, 2.86, z + .14), (1.2, 3.46, z + .14), (.72, 3.98, z + .14)], 3, .19)
    vine(p, [(-2.28, 0, z - .2), (-2.3, 1.0, z - .1), (-2.24, 1.9, z + .06), (-1.96, 2.42, z + .14), (-1.5, 3.1, z + .14)], 8, .21)
    bushes(p, [(2.4, -1.0), (-2.4, -1.2)])


def corner_posts_dark(p, w, d, y0, y1, size=.17):
    for x in (1, -1):
        for z in (1, -1): block('cunhal', (x * (w / 2 - .03), (y0 + y1) / 2, z * (d / 2 - .03)), (size, y1 - y0, size), p, BEAMS[1], axis=1, dense=.6, dup=f'cunhal{w}{d}')


# ---------- Padaria do Téo ----------
def bakery():
    p, W, D = model('Bakery', 6), 4.8, 3.6
    roof, z = Roof(D / 2 + .38, 2.4, 1.95, flare=.3), D / 2
    half = walls(p, W, D, .5, roof, '#ffe0a3', along=90)
    skirt(p, W, D, .55, '#c9b3a0')
    corner_posts_dark(p, W, D, .5, half)
    two_slopes(p, roof, W / 2 + .34, '#d9814a', '#b9602f', along=90, high=.18, cols=5)
    for a in (0, 180): timber(p, a, z, [(-W / 2, 2.34, W / 2, 2.34), (-W / 2, .62, W / 2, .62)] + ([(x, .6, x, 2.3) for x in (-.8, .8)] if a else [(.42, .6, .42, 2.3)]))
    for a in (90, -90): timber(p, a, W / 2, [(-z, 2.4, z, 2.4), (0, 2.4, 0, 3.95), (-1.1, 2.45, -.1, 3.6), (1.1, 2.45, .1, 3.6)])
    shopfront(p, -1.0, 1.02, .9, 2.0, z, 'breads')
    awning(p, -2.2, .2, 2.06, z, .78, '#e2763c', .24)
    arch_door(p, 0, z, 1.28, .92, 1.95, '#b5572f')
    side_window(p, 90, W / 2, 0, 1.1, 1.9, .42, seed=8)
    for x in (-1.55, 0, 1.55): side_window(p, 180, z, x, 1.1, 1.85, .34, box=x == 0, seed=9)
    # Água-furtada com a placa de rosca.
    front = Roof(.98, 2.72, 1.12, flare=.2, centre=(0, 0, z - .46))
    board('agua-furtada', p, -.78, .78, 2.5, lambda q: front.height(np.abs(q)) - .04, z + .12, color='#ffe0a3', cols=10, tile='plaster', size=PLASTER)
    for a in (90, -90): board('agua-furtada-lado', p, -.75, .75, 2.5, float(front.height(.78)) - .04, .78, angle=a, color='#ffe0a3', tile='plaster', size=PLASTER, centre=(0, 0, z - .63))
    two_slopes(p, front, .84, '#d9814a', '#b9602f', wide=.06, high=.13, cols=2, under=.06)
    plaque(p, (0, 2.98, z + .13), .36)
    t = np.linspace(-1, 1, 25)  # rosca trançada
    tube('rosca', [(.25 * math.sin(a * 2.75) * (1 - .25 * abs(a)), 3.0 + .2 * math.cos(a * 2.75) - .16 * abs(a) ** 3, z + .2 + .025 * math.cos(a * 8)) for a in t], lambda q: .034 + .018 * math.sin(q * math.pi), p, plain('#c9772f', light=.4), sides=7, up=(0, 0, 1))
    # Forno de tijolo do lado, com boca acesa, lenha e a chaminé alta.
    with turned(-90, -W / 2, 0, -.35):
        lathe('forno', p, (0, 0, .42), [(.98, 0), (.98, .9), (.94, 1.15), (.78, 1.48), (.45, 1.72), (0, 1.8)], masonry('#c0805f', .12, .25), 18, sharp=70, dense=.9)
        block('forno-base', (0, .1, .46), (2.1, .2, 1.96), p, flags('#b9aca6'), dense=.6)
        grid('forno-boca', lambda u, v: (mix(-.3, .3, u), mix(.62, .86 + .24 * np.sqrt(np.maximum(0, 1 - (2 * u - 1) ** 2)), v), np.full_like(u, 1.4)), 10, 3, p, embers, closed=False, kind='glass')
        block('forno-mesa', (0, .57, 1.42), (.96, .1, .34), p, plain('#9d949c'))
        a = np.linspace(0, np.pi, 9)
        sweep('forno-arco', [(.36, .62, 1.4), *[(.36 * math.cos(q), .86 + .3 * math.sin(q), 1.4) for q in a], (-.36, .62, 1.4)], (0, 0, 1), .13, .16, p, masonry('#a8674a', .1, .12))
        for k in range(7): tube('lenha', [(-1.28, .1 + .17 * (k // 3) + (.05 if k > 5 else 0), .55 + .19 * (k % 3) + .09 * (k // 3)), (-.98, .1 + .17 * (k // 3) + (.05 if k > 5 else 0), .55 + .19 * (k % 3) + .09 * (k // 3))], .085, p, log_, sides=7, up=(0, 0, 1), dup='lenha')
    chimney(p, -W / 2 - .34, -.35, 1.5, 5.0, .66)
    arm(p, (.5, 2.02, z), .26, .95)
    # Sacos de farinha e o cesto de bisnagas.
    for x, d, q in ((2.2, .36, .24), (2.02, .72, .2)): sack(p, (x, 0, z + d), q)
    lathe('cesto', p, (.36, 0, z + .42), [(.2, 0), (.25, .42), (.22, .42), (.19, .1), (0, .1)], stave('#c99355', 16), 12, sharp=40)
    for k in range(6):
        a = k * 1.05
        tube('bisnaga', [(.36 + .05 * math.sin(a), .2, z + .42 + .05 * math.cos(a)), (.36 + .12 * math.sin(a), .52, z + .42 + .1 * math.cos(a)), (.36 + .18 * math.sin(a), .8, z + .42 + .14 * math.cos(a))], lambda q: .05 * (1 - .5 * abs(q - .4)), p, crust, sides=6, up=(.2, .1, 1), dup='bisnaga')
    for k in range(5): ball('pao', (-1.75 + k * .37, .965, z + .16), .085, p, crust, dup='pao')


def crust(s):
    col = rgb('#d8913f') * (1 + .12 * noise(s.p, 18))[:, None]
    col = blend(col, rgb('#f7dca6'), .6 * smooth(.5, .9, np.sin((s.x + s.y + s.z) * 60)) * smooth(0, .5, s.n[:, 2] + s.n[:, 1]))
    return shaded(s, col), np.zeros(len(col))


def log_(s):
    end = np.abs(s.n[:, 0]) > .8 if np.ptp(s.x) < np.ptp(s.z) * 9 else np.zeros(len(s.x), bool)
    col = rgb('#8a5f41') * (1 + .25 * noise(s.p, (6, 40, 40)))[:, None]
    return shaded(s, np.where(end[:, None], rgb('#dcae78'), col)), np.zeros(len(col))


def embers(s):
    """Brasas: escuro em volta, laranja e amarelo no meio."""
    d = np.hypot(s.u - .5, (s.v - .25) * .8)
    col = blend(np.repeat(rgb('#3a1a12')[None], len(d), 0), rgb('#ff7a1c'), smooth(.55, .15, d + .12 * noise(s.p, 14)))
    return blend(col, rgb('#ffe08a'), smooth(.3, .05, d + .14 * noise(s.p, 22, 3))), np.zeros(len(col))


# ---------- Ferraria do Ivo ----------
def forge():
    p, W, D, cx = model('Forge', 7), 3.5, 3.8, 1.5
    z = D / 2
    with turned(0, cx):
        roof = Roof(W / 2 + .36, 2.3, 1.9, flare=.12)
        half = walls(p, W, D, 1.25, roof, '#cfa27a', tile='wall', size=BOARD)
        skirt(p, W, D, 1.3, '#a9a1a8')
        corner_posts_dark(p, W, D, 1.25, half)
        two_slopes(p, roof, z + .34, '#62758f', '#4b5c75', high=.19)
        for a in (0, 180): timber(p, a, z, [(-W / 2, 2.34, W / 2, 2.34), (0, 2.4, 0, 3.9), (-1.1, 2.4, -.1, 3.4), (1.1, 2.4, .1, 3.4)])
        arch_door(p, 0, z + .04, -.75, .96, 1.6, '#5d6d87', bow=.3, frame=masonry('#8f8792', .16, .14))
        side_window(p, 0, z, .78, 1.42, 2.04, .4, seed=4)
        side_window(p, 90, W / 2, 0, 1.42, 2.04, .5, seed=6)
        side_window(p, 180, z, 0, 1.42, 2.04, .5, box=False)
        # Placa: martelo e ferradura.
        with turned(0, 0, 2.98, z + .04):
            plaque(p, (0, 0, .0), .4)
            block('martelo-cabo', (.0, -.02, .09), (.06, .5, .05), p, wood('#c79a63', 1), axis=1)
            block('martelo', (0, .2, .1), (.34, .15, .1), p, STEEL)
        chimney(p, 1.0, -1.0, 2.6, 4.9, .62, '#9d8f94')
        lantern(p, (1.35, 2.32, z + .3), .95, .1)
        block('lampiao-braco', (1.35, 2.33, z + .16), (.045, .045, .34), p, IRON, axis=2)
        barrel(p, (1.45, 0, z + .34), .25, .6)
    # Telheiro aberto, com a forja, a bigorna e a água.
    x0, x1 = cx - W / 2, -3.3
    grid('telheiro', lambda u, v: (mix(x1 - .32, x0 + .02, v), mix(2.02, 2.72, v), mix(z + .28, -z + .05, u)), 4, 4, p, shingle_sheet, closed=False, solid=.08, inner=.5, dense=.8)
    for d in (z + .1, -z + .25):
        for x in (x1, mix(x1, x0, .52)): block('poste', (x, 1.02, d), (.16, 2.06 + (x > x1) * .3, .16), p, BEAMS[1], axis=1, dense=.6, dup=f'poste{x:.1f}')
        sweep('telheiro-viga', [(x1 - .2, 2.0, d), (x0, 2.6, d)], (0, 1, 0), .12, .15, p, BEAMS[0], dense=.6)
        sweep('mao-francesa', [(x1 + .04, 1.5, d), (x1 + .48, 2.04, d)], (0, 0, 1), .08, .08, p, BEAMS[1], dup='mao')
    board('telheiro-fundo', p, x1 - x0, 0, 0, 1.3, 0, angle=0, tile='stone', size=ROCK, color='#a9a1a8', centre=(x0, 0, -z + .2))
    grid('piso', lambda u, v: (mix(x1 - .1, x0, u), np.full_like(u, .025), mix(z + .1, -z + .2, v)), 4, 4, p, flags('#a39aa0', .42), closed=False, dense=.6)
    fx, fz = -2.15, -.85
    block('forja', (fx, .42, fz), (1.5, .84, 1.15), p, masonry('#8f8792', .17, .3), dense=.9)
    block('forja-borda', (fx, .86, fz), (1.64, .1, 1.28), p, plain('#7c7682'))
    grid('brasas', lambda u, v: (fx + mix(-.48, .48, u), .915 + .1 * np.sin(u * np.pi) * np.sin(v * np.pi), fz + .06 + mix(.36, -.36, v)), 8, 6, p, coals, closed=False, kind='glass')
    lathe('coifa', p, (fx, 1.55, fz), [(1.0, 0), (.98, .1), (.45, .62), (.3, .8), (.3, 2.3), (.36, 2.34), (.36, 2.46), (0, 2.46)], masonry('#9d8f94', .14, .28), 4, turn=TAU / 8, sharp=25, dense=.8)
    for s in (1, -1): block('coifa-pe', (fx + s * .62, 1.22, fz - .5), (.12, .68, .12), p, IRON, axis=1, dup='coifa-pe')
    # Fole do lado da forja.
    with turned(90, fx + 1.0, .78, fz):
        for s in (1, -1): sweep('fole', [(-.34, s * .1, 0), (.1, s * .1, 0), (.42, 0, 0)], (0, 1, 0), np.array([.5, .42, .08]), .04, p, SIDE, ch=.006, dup=f'fole{s}')
        sweep('fole-couro', [(-.3, 0, 0), (.08, 0, 0), (.36, 0, 0)], (0, 1, 0), np.array([.46, .38, .06]), np.array([.19, .16, .03]), p, plain('#7a3f34'), ch=.004)
    ax, az = -1.75, .95
    lathe('cepo', p, (ax, 0, az), [(.3, 0), (.27, .1), (.26, .48), (0, .48)], log_bark, 11, sharp=50)
    block('bigorna-pe', (ax, .52, az), (.34, .1, .24), p, IRON)
    block('bigorna-meio', (ax, .62, az), (.2, .14, .14), p, IRON)
    sweep('bigorna', [(ax - .42, .78, az), (ax - .18, .76, az), (ax + .12, .76, az), (ax + .3, .76, az)], (0, 1, 0), np.array([.03, .17, .2, .2]), np.array([.03, .13, .16, .16]), p, STEEL, ch=.004)
    tube('bigorna-martelo', [(ax + .02, .87, az + .02), (ax + .3, .88, az + .16)], .018, p, wood('#c79a63', 0), sides=6, up=(0, 1, 0))
    with turned(-28, ax, .88, az + .01): block('bigorna-marreta', (0, 0, 0), (.09, .09, .2), p, STEEL, axis=2)
    barrel(p, (-2.95, 0, .55), .28, .56, '#8a5f41', top=False)
    grid('agua', lambda u, v: (-2.95 + .22 * (1 - v) * np.sin(u * TAU), np.full_like(u, .47), .55 + .22 * (1 - v) * np.cos(u * TAU)), 12, 1, p, plain('#5aa6c8', light=.3))
    # Ferraduras, tenazes e espetos na parede do telheiro.
    block('cabideiro', (-1.0, 1.72, -z + .42), (1.6, .09, .06), p, SIDE)
    for k in range(3):
        x = -1.55 + k * .5
        a = np.linspace(-2.4, 2.4, 13)
        tube('ferradura', [(x + .12 * math.sin(q), 1.55 + .14 * math.cos(q), -z + .47) for q in a], .022, p, IRON, sides=6, up=(0, 0, 1), dup='ferradura')
    for k, x in enumerate((-.1, -.28)): block('ferro', (x, .62, -z + .5 + .04 * k), (.05, 1.24, .05), p, IRON, axis=1, dup='ferro')
    with turned(-90, x1 - .36, 0, -.9):
        for k in range(9): tube('lenha', [(-.34, .1 + .17 * (k // 4), -.3 + .19 * (k % 4) + .09 * (k // 4)), (.34, .1 + .17 * (k // 4), -.3 + .19 * (k % 4) + .09 * (k // 4))], .088, p, log_, sides=7, up=(0, 0, 1), dup='lenha-longa')


def shingle_sheet(s):
    r = np.floor(s.v * 7)
    k = s.z / .3 + (r % 2) * .5
    i, f, g = np.floor(k), k - np.floor(k), s.v * 7 - r
    col = rgb('#62758f') * (.86 + .3 * tiles.rand(i, r, 2) + .1 * noise(s.p, (8, 30, 30)))[:, None]
    col = blend(col, col * .4, np.maximum(smooth(.05, .02, np.minimum(f, 1 - f)), smooth(.12, .02, g)))
    return shaded(s, np.where((s.n[:, 1] < .2)[:, None], rgb('#7d5a44'), col)), np.zeros(len(col))


def coals(s):
    k = noise(s.p, 13) * .6 + noise(s.p, 27, 4) * .5
    col = blend(np.repeat(rgb('#4a1d14')[None], len(k), 0), rgb('#ff6a1a'), smooth(-.25, .2, k))
    return blend(col, rgb('#ffd56b'), smooth(.15, .6, k)), np.zeros(len(col))


def log_bark(s):
    up = s.n[:, 1] > .7
    q = np.hypot(s.x - s.x.mean(), s.z - s.z.mean())
    col = rgb('#7f5840') * (1 + .28 * noise(s.p, (30, 5, 30)))[:, None]
    return shaded(s, np.where(up[:, None], rgb('#d9ab73') * (1 - .18 * smooth(.2, .9, np.sin(q * 150)))[:, None], col)), np.zeros(len(col))


# ---------- Torre do sino ----------
def square(u, r):
    """Volta de um quadrado de meio-lado r: começa no canto (+, +) e desce por +X."""
    k = (np.asarray(u, float) * 4) % 4
    i, f = np.floor(k).astype(int), k - np.floor(k)
    C = np.array([(1, 1), (1, -1), (-1, -1), (-1, 1), (1, 1)], float)
    q = C[i] + (C[i + 1] - C[i]) * f[..., None]
    return q[..., 0] * r, q[..., 1] * r


def bell_tower():
    p, floor = model('BellTower', 6), 6.5
    h = curve([(0, 1.62), (2.5, 1.42), (floor, 1.18)])
    n = len(PIECES)
    for name, y0, y1, rows, tile, size in (('torre-pedra', 0, 2.5, 5, 'stone', ROCK), ('torre', 2.5, floor, 7, 'plaster', PLASTER)):
        def wall(u, v, y0=y0, y1=y1):
            y = mix(y0, y1, v)
            x, z = square(u, h(y))
            return x, y, z
        grid(name, wall, 12, rows, p, None, kind='tile', tile=size, tint=tile, sharp=30)
    colored(n, '#b9aca6', 'stone')
    colored(n, '#fff0d8', 'plaster')
    for x in (1, -1):
        for z in (1, -1): sweep('cunhal', [(x * (float(h(2.4)) - .02), 2.4, z * (float(h(2.4)) - .02)), (x * (float(h(floor)) - .02), floor, z * (float(h(floor)) - .02))], (0, 0, 1), .2, .2, p, BEAMS[1], dense=.5, dup='cunhal-torre')
    for y, high in ((2.5, .22), (4.15, .16)):
        for a in (0, 90, 180, 270):
            with turned(a): block('cinta', (0, y, float(h(y)) + .03), (2 * float(h(y)) + .22, high, .16), p, BEAMS[0], dense=.6, dup=f'cinta{y}')
    for a in (0, 90, 180, 270):
        with turned(a):
            for s in (1, -1): sweep('torre-x', [(s * 1.18, 2.62, float(h(2.6)) + .03), (s * .42, 4.06, float(h(4.0)) + .03)], (0, 0, 1), .13, .1, p, BEAMS[1], dup='torre-x', dense=.6)
            opening(p, .24, 3.02, 3.62, .16, float(h(3.3)) + .03, CREAM, width=.08, deep=.1, cross=(1, 1), curtain='#ffe3a6', name='janela')
    arch_door(p, 0, float(h(.9)) + .04, 0, 1.02, 1.5, '#b5402f', bow=.42, frame=masonry('#8f8792', .15, .16))
    for s in (1, -1): arm(p, (s * .92, 1.95, float(h(1.9)) - .02), .26, 1.1)
    block('degrau', (0, .03, float(h(0)) + .56), (2.0, .07, .5), p, flags('#b9aca6'))
    # Relógio: os ponteiros são do jogo.
    cy = 5.25
    cz = float(h(cy)) + .03
    stud('relogio', (0, cy, cz), (0, 0, 1), .84, p, clock_face(cy), h=.07, sides=32)
    a = np.linspace(0, TAU, 33)
    tube('relogio-aro', [(.86 * math.sin(q), cy + .86 * math.cos(q), cz + .04) for q in a], .07, p, wood('#b5402f', 1), sides=8, up=(0, 0, 1), sharp=60)
    mark(p, heart, (0, cy + 1.05, cz - .02), .17, .06, BRASS)
    EXTRAS['clock'] = [0, cy, round(cz + .075, 3)]
    # Campanário aberto, com o telhado vermelho de pontas largas.
    block('piso-sino', (0, floor + .08, 0), (3.0, .2, 3.0), p, BEAMS[0], dense=.5)
    for q in range(4):
        with turned(q * 90):
            block('parapeito', (0, floor + .72, 1.28), (2.56, .1, .12), p, FLAT, dup='parapeito', dense=.6)
            for k in range(7): block('balaustre', (-.96 + k * .32, floor + .42, 1.28), (.07, .52, .07), p, CREAM, axis=1, dup='balaustre', dense=.5)
            block('campanario-viga', (0, floor + 2.2, 1.24), (2.66, .2, .16), p, BEAMS[0], dup='campanario-viga', dense=.6)
            t = np.linspace(0, np.pi, 11)
            sweep('campanario-arco', [(1.04 * math.cos(b), floor + 1.62 + .5 * math.sin(b), 1.24) for b in t], (0, 0, 1), .12, .1, p, CREAM, dup='campanario-arco', dense=.6)
    for x in (1, -1):
        for z in (1, -1):
            block('campanario-coluna', (x * 1.24, floor + 1.16, z * 1.24), (.2, 2.0, .2), p, BEAMS[1], axis=1, dup='campanario-coluna', dense=.6)
    block('sino-viga', (0, floor + 2.12, 0), (2.5, .18, .18), p, BEAMS[0], dense=.6)
    EXTRAS['bell'] = [0, floor + 2.03, 0]
    top = floor + 2.28
    lathe('torre-telhado', p, (0, top, 0), [(1.3 * K4, -.02), (1.92 * K4, -.1), (1.95 * K4, .0), (1.36 * K4, .36), (.86 * K4, .95), (.46 * K4, 1.75), (.14 * K4, 2.55), (0, 2.6)], shingles('#cf4a3c', 12, 40), 4, turn=TAU / 8, sharp=25, dense=1)
    for x in (1, -1):
        for z in (1, -1):
            sweep('espigao', [(x * r, top + y, z * r) for r, y in ((1.97, .02), (1.36, .4), (.86, .99), (.46, 1.79), (.12, 2.6))], (0, 1, 0), .1, .1, p, wood('#9c3329', 0), dup='espigao', dense=.6)
            stud('espigao-ponta', (x * 1.98, top + .04, z * 1.98), (x, .3, z), .1, p, BRASS, h=1, sides=8, dup='espigao-ponta')
            tube('lanterna-fio', [(x * 1.8, top - .04, z * 1.8), (x * 1.8, top - .2, z * 1.8)], .012, p, IRON, sides=4, up=(0, 0, 1), dup='lanterna-fio')
            lathe('lanterna', p, (x * 1.8, top - .6, z * 1.8), [(.06, 0), (.07, .02), (.15, .1), (.17, .2), (.15, .3), (.07, .38), (.05, .4), (0, .4)], lantern_paper, 12, kind='glass', dup='lanterna')
    lathe('torre-ponta', p, (0, top + 2.5, 0), [(.14, 0), (.2, .1), (.09, .24), (.12, .34), (.03, .5), (.02, .9), (0, .92)], BRASS, 10, sharp=50)
    for a in (0, 180):
        with turned(a): mark(p, heart, (0, top + 3.5, .0), .2, .025, plain('#e0453a', light=.35), 24, 'torre-coracao')
    bushes(p, [(1.95, .6), (-1.95, -.4)])
    # Partes que se mexem.
    p = model('TowerBell')
    lathe('sino', p, (0, -.92, 0), [(.5, .0), (.52, .05), (.4, .2), (.33, .48), (.28, .64), (.13, .74), (.07, .76), (0, .76)], BRASS, 18, sharp=60)
    lathe('sino-dentro', p, (0, -.92, 0), [(0, .6), (.24, .55), (.34, .2), (.5, .0)], plain('#8a6326'), 14)
    hoop(p, (0, -.75, 0), .405, .035, plain('#c98f2a', light=.4), 18)
    tube('sino-alca', [(-.09, -.18, 0), (-.06, -.04, 0), (0, 0, 0), (.06, -.04, 0), (.09, -.18, 0)], .03, p, IRON, sides=6, up=(0, 0, 1))
    tube('badalo', [(0, -.4, 0), (0, -.86, 0)], .02, p, IRON, sides=5, up=(0, 0, 1))
    ball('badalo-bola', (0, -.92, 0), .075, p, IRON)
    for name, long, wide in (('TowerHour', .42, .1), ('TowerMinute', .64, .075)):
        p = model(name)
        sweep('ponteiro', [(0, -.12, 0), (0, long * .55, 0), (0, long, 0)], (0, 0, 1), np.array([wide * .7, wide, .02]), .035, p, plain('#3a2a33'), ch=.006)
        stud('ponteiro-eixo', (0, 0, .01), (0, 0, 1), .07, p, BRASS, h=.6, sides=12)


def clock_face(cy):
    def paint(s):
        x, y = s.x, s.y - cy
        r, a = np.hypot(x, y), np.arctan2(x, y) % TAU
        col = rgb('#fff4df') * (1 + .04 * noise(s.p, 8))[:, None]
        col = blend(col, rgb('#f3d9b5'), smooth(.5, .52, r) * smooth(.56, .54, r))
        k = a / TAU * 12
        near = np.abs(k - np.round(k)) / 12 * TAU * r
        big = np.round(k) % 3 == 0
        col = blend(col, rgb('#4a2f38'), smooth(.03, .02, near) * ((r > .58) & (r < .7) & ~big))
        for q in range(4):
            hx, hy = .64 * math.sin(q * TAU / 4), .64 * math.cos(q * TAU / 4)
            col = blend(col, rgb('#d8303a'), smooth(1.08, .94, heart_at(x - hx, y - hy, .085)))
        return shaded(s, col, .6), np.zeros(len(r))
    return paint


# ---------- Moinho da vila ----------
def mill():
    p, deck, top = model('Mill', 7), 2.3, 6.3
    R = curve([(0, 2.05), (deck, 1.82), (top, 1.12)])
    n = len(PIECES)
    for name, y0, y1, rows, tile, size in (('moinho-pedra', 0, deck, 5, 'stone', ROCK), ('moinho', deck, top, 7, 'roof', SHAKE)):
        def wall(u, v, y0=y0, y1=y1):
            y, a = mix(y0, y1, v), u * TAU + TAU / 16
            return R(y) * np.sin(a) * K8, y, R(y) * np.cos(a) * K8
        grid(name, wall, 8, rows, p, None, kind='tile', tile=size, tint=tile, sharp=30)
    colored(n, '#c3b5a9', 'stone')
    colored(n, '#8fc2b4', 'roof')
    for k in range(8):
        a = (k + .5) / 8 * TAU
        sweep('moinho-quina', [(R(y) * K8 * math.sin(a), y, R(y) * K8 * math.cos(a)) for y in (deck, 4.3, top)], (math.sin(a), 0, math.cos(a)), .14, .1, p, CREAM, dup='moinho-quina', dense=.5)
    # Varanda em volta, com mãos-francesas.
    lathe('varanda', p, (0, deck - .06, 0), [(1.7 * K8, 0), (2.62 * K8, 0), (2.62 * K8, .12), (1.7 * K8, .12)], wood('#a8703f', 0, planks=.2, across=2), 8, turn=TAU / 16, sharp=25, dense=.6)
    for k in range(8):
        with turned(k * 45):
            for x in (-1.0, 0): block('varanda-poste', (x, deck + .42, 2.52), (.09, .74, .09), p, CREAM, axis=1, dup='varanda-poste', dense=.6)
            for y in (.44, .78): block('varanda-corrimao', (0, deck + y, 2.52), (2.14, .07, .07), p, FLAT, dup='varanda-corrimao', dense=.5)
            sweep('varanda-mao', [(0, deck - .75, float(R(1.5)) - .02), (0, deck - .08, 2.42)], (1, 0, 0), .12, .12, p, BEAMS[1], dup='varanda-mao', dense=.6)
    # Chapéu vermelho, de lado a lado, e a viga do eixo.
    cap = Roof(1.5, top - .12, 1.5, flare=-.35)
    board('chapeu-oitao', p, -1.28, 1.28, top - .1, lambda q: cap.height(np.abs(q)) - .05, 1.18, paint=wood('#fff0da', 1, planks=.16, across=0, grain=.06), cols=12)
    board('chapeu-oitao', p, -1.28, 1.28, top - .1, lambda q: cap.height(np.abs(q)) - .05, 1.28, paint=wood('#fff0da', 1, planks=.16, across=0, grain=.06), cols=12, angle=180)
    lathe('chapeu-base', p, (0, top - .12, 0), [(1.1 * K8, 0), (1.42 * K8, .02), (1.42 * K8, .14), (0, .14)], BEAMS[0], 8, turn=TAU / 16, sharp=25, dense=.5)
    two_slopes(p, cap, 1.5, '#cf4a3c', '#a5352b', wide=.07, high=.15, cols=3, under=.07)
    hub = (0, top + .58, 1.95)
    EXTRAS['millHub'] = [hub[0], round(hub[1], 3), hub[2]]
    tube('eixo', [(0, hub[1], .6), (0, hub[1], 1.4), (0, hub[1], hub[2] - .04)], .14, p, BEAMS[2], sides=8, up=(1, 0, 0))
    # Porta, janelas, sacos e a pedra de moer.
    z = float(R(.9))
    block('porta-vao', (0, .98, z - .12), (1.5, 1.96, .5), p, masonry('#c3b5a9'), axis=1, dense=.6)
    for s in (1, -1): xdoor(p, s * .33, .05, .64, 1.74, z + .1, '#b5402f', .09)
    block('porta-verga', (0, 1.88, z + .2), (1.66, .16, .16), p, BEAMS[0])
    for a, y in ((0, 3.3), (0, 4.75), (90, 3.7), (-90, 4.2), (180, 3.5)):
        with turned(a, *spin(a, (0, 0, float(R(y)) + .01))): opening(p, .24, y, y + .52, .12, .03, CREAM, width=.08, deep=.14, cross=(1, 1), curtain='#ffe3a6', name='janela')
    for a in (90, -90): side_window(p, a, float(R(1.2)) + .02, 0, .9, 1.6, .34, seed=6)
    for s in (1, -1): lantern(p, (s * .98, 2.2, z + .36), 1.1, .16)
    with turned(14, 1.5, 0, z + .16, tilt=-14):
        stud('mo', (0, .5, 0), (0, 0, 1), .5, p, flags('#b5adb3', .3), h=.3, sides=20)
        stud('mo-furo', (0, .5, .15), (0, 0, 1), .1, p, plain('#5a5360'), h=.1, sides=8)
    for x, d, q in ((-1.15, .3, .27), (-1.5, .05, .23), (-1.3, .62, .2)): sack(p, (x, 0, z + d), q)
    # Pás de treliça com pano vermelho.
    p = model('MillSails')
    stud('cubo', (0, 0, 0), (0, 0, 1), .25, p, BEAMS[1], h=.9, sides=10)

    def sail(s):
        near = lambda q, n, size: np.abs(q * n - np.round(q * n)) / n * size
        d = np.minimum(near(s.u, 3, .7), near(s.v, 8, 2.2))
        col = rgb('#fff6e6') * (1 + .06 * noise(s.p, 9) + .05 * noise(s.p, 60))[:, None]
        col = np.where(((s.v > .72) | (s.v < .14))[:, None], rgb('#d9483b') * (1 + .06 * noise(s.p, 30))[:, None], col)
        return shaded(s, blend(col, rgb('#a8703f'), smooth(.026, .018, d)), .6), np.zeros(len(col))
    for k in range(4):
        n, c, q = len(PIECES), math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
        sweep('pa-viga', [(0, .1, .08), (0, 1.5, .08), (0, 3.0, .08)], (0, 0, 1), np.array([.14, .11, .07]), .08, p, BEAMS[1], ch=.011, dup='pa-viga')
        grid('pa-pano', lambda u, v: (mix(.0, .72, u), mix(.62, 2.94, v), .1 + .1 * u * u), 2, 3, p, sail, closed=False, solid=.022, inner=1, dup='pa-pano')
        for piece in PIECES[n:]:
            x, y, w = (piece['verts'] - elo_kit.STAGE).T
            piece['verts'] = np.stack([x * c + y * q, y * c - x * q, w], 1) + elo_kit.STAGE


# ---------- Estábulo ----------
def stable():
    p, W, D, HONEY = model('Stable', 7), 6.0, 3.5, '#d9975c'
    roof, z = Roof(D / 2 + .5, 2.36, 1.75, flare=.15), D / 2
    half = walls(p, W, D, .4, roof, HONEY, along=90, tile='wall', size=BOARD)
    skirt(p, W, D, .45, '#b3a9a6')
    corner_posts(p, W, D, .42, half, .17)
    two_slopes(p, roof, W / 2 + .36, '#4f8f86', '#3b736b', along=90, high=.18, cols=6)
    # Baias: meia-porta embaixo, escuro e feno em cima.
    for k, x in enumerate((-2.02, -.36)):
        board('vao', p, x - .58, x + .58, .1, 2.12, z + .05, paint=HOLE)
        for dx, y, q in ((-.3, 1.12, .2), (.05, 1.16, .24), (.34, 1.1, .18)): ball('feno', (x + dx, y, z + .0), q, p, hay(), dense=.5, dup='feno')
        xdoor(p, x, .08, 1.14, 1.08, z + .03, '#b5402f', .11)
        for s in (1, -1): block('baia-poste', (x + s * .66, 1.1, z + .08), (.15, 2.2, .14), p, CREAM, axis=1, dup='baia-poste')
        block('baia-verga', (x, 2.17, z + .085), (1.62, .16, .15), p, FLAT, dup='baia-verga')
    arch_door(p, 0, z, 1.72, 1.0, 1.95, '#8a5a3c')
    a = np.linspace(-2.5, 2.5, 15)
    tube('ferradura', [(.72 + .17 * math.sin(q), 1.42 - .19 * math.cos(q), z + .04) for q in a], .036, p, IRON, sides=6, up=(0, 0, 1))
    # Palheiro: um oitão na frente, com o feno e a roldana.
    front = Roof(1.2, 2.66, 1.45, flare=.12, centre=(0, 0, z - .5))
    board('palheiro-oitao', p, -.98, .98, 2.44, lambda q: front.height(np.abs(q)) - .04, z + .16, color=HONEY, cols=10)
    for a in (90, -90): board('palheiro-parede', p, -.72, .72, 2.44, float(front.height(.98)) - .04, .98, angle=a, color=HONEY, centre=(0, 0, z - .56))
    two_slopes(p, front, .96, '#4f8f86', '#3b736b', wide=.06, high=.14, cols=2, under=.06)
    board('palheiro', p, -.42, .42, 2.66, 3.32, z + .18, paint=HOLE)
    for dx, y, q in ((-.2, 2.76, .16), (.08, 2.8, .2), (.28, 2.74, .14)): ball('feno', (dx, y, z + .18), q, p, hay(), dense=.5)
    for y in (2.6, 3.36): block('palheiro-verga', (0, y, z + .22), (1.04, .1, .1), p, FLAT, dup='palheiro-verga')
    for s in (1, -1): block('palheiro-lado', (s * .47, 2.98, z + .21), (.1, .7, .09), p, CREAM, axis=1, dup='palheiro-lado')
    for a in (90, -90): side_window(p, a, W / 2, 0, 1.0, 1.7, .4, box=False)
    for x in (-1.6, 0, 1.6): side_window(p, 180, z, x, 1.05, 1.7, .32, box=False)
    for s in (-1.19, .9): arm(p, (s, 1.95, z + .1), .22, .95)
    # Cocho com água, fardos, sela no cavalete e balde.
    with turned(0, -1.15, 0, z + .95):
        bin_('cocho', p, (0, 0, 0), (1.5, .42, .46), wood('#9a6540', 0, planks=.14, across=1), wall=.07, floor=.3)
        grid('agua', lambda u, v: (mix(-.66, .66, u), np.full_like(u, .33), mix(.15, -.15, v)), 2, 1, p, plain('#63b3d6', light=.3), closed=False)
    for x, y, d, a in ((2.62, 0, .5, .1), (2.6, .4, .46, -.12), (2.66, 0, 1.06, .2)): block_hay(p, (x, y, z + d), a)
    for s in (1, -1):
        for q in (1, -1): sweep('cavalete', [(1.0 + s * .3, 0, z + .95 + q * .2), (1.0 + s * .3, .62, z + .95)], (1, 0, 0), .07, .07, p, OAK, dup='cavalete')
    block('cavalete-topo', (1.0, .64, z + .95), (.86, .09, .09), p, SIDE)
    grid('sela', lambda u, v: (1.0 + mix(-.26, .26, u), .7 + .06 * np.cos(u * TAU) - .34 * (2 * np.abs(v - .5)) ** 2, z + .95 + mix(-.24, .24, v)), 6, 8, p, plain('#a5482f', light=.35), closed=False, solid=.04, inner=.4)
    bucket(p, (.42, 0, z + .62), .15)
    vane(p, (1.9, float(roof.y(1.)) + .05, 0), .9)


# ---------- Coreto ----------
def gazebo():
    p, R, f = model('Gazebo', 4), 1.75, .26
    lathe('coreto-base', p, (0, 0, 0), [((R + .12) * K8, 0), ((R + .12) * K8, f - .04), (R * K8, f), (0, f)], flags('#cdbcae', .36), 8, turn=TAU / 16, sharp=25, dense=.8)
    for k in range(8):
        a = (k + .5) / 8 * TAU
        x, z = (R - .1) * K8 * math.sin(a), (R - .1) * K8 * math.cos(a)
        lathe('coreto-coluna', p, (x, f, z), [(.1, 0), (.1, .12), (.065, .2), (.06, 1.9), (.1, 2.02), (.1, 2.12)], CREAM, 8, dup='coreto-coluna')
        with turned(k * 45):
            d, half = R - .1, (R - .1) * math.tan(math.pi / 8)
            block('coreto-viga', (0, f + 2.16, d), (half * 2 + .16, .16, .14), p, RED, dup='coreto-viga', dense=.6)
            t = np.linspace(.25, np.pi - .25, 9)
            sweep('coreto-arco', [(half * .97 * math.cos(q), f + 1.62 + .5 * math.sin(q), d) for q in t], (0, 0, 1), .07, .06, p, CREAM, dup='coreto-arco', dense=.6)
            if k:
                for y in (.32, .74): block('coreto-corrimao', (0, f + y, d), (half * 2 - .1, .07, .08), p, FLAT, dup='coreto-corrimao', dense=.6)
                for q in range(5): block('coreto-grade', (mix(-half * .72, half * .72, q / 4), f + .53, d), (.045, .38, .045), p, CREAM, axis=1, dup='coreto-grade', dense=.5)
                if k % 2 == 0:
                    block('floreira', (0, f + .84, d + .1), (.9, .14, .2), p, SIDE, dup='coreto-floreira')
                    flowers(p, -.38, .38, f + .92, d + .1, k, 8, ((0, 2, 4), (4, 2, 1))[k // 2 % 2], .6)
            else: block('degrau', (0, .06, R + .34), (1.3, .13, .42), p, flags('#cdbcae'), dense=.8)
    top = f + 2.24
    lathe('coreto-telhado', p, (0, top, 0), [((R - .05) * K8, 0), (2.2 * K8, -.1), (2.22 * K8, -.02), (1.5 * K8, .36), (.92 * K8, .82), (.5 * K8, 1.2), (.42 * K8, 1.26)], shingles('#cf4a3c', 7, 32), 8, turn=TAU / 16, sharp=25)
    lathe('coreto-vidro', p, (0, top + 1.22, 0), [(.4, 0), (.4, .34)], lamp, 8, turn=TAU / 16, kind='glass', sharp=25)
    for k in range(8):
        a = (k + .5) / 8 * TAU
        block('coreto-vidro-haste', (.4 * math.sin(a), top + 1.39, .4 * math.cos(a)), (.05, .36, .05), p, CREAM, axis=1, dup='coreto-vidro-haste', dense=.5)
    lathe('coreto-topo', p, (0, top + 1.55, 0), [(.42, 0), (.58, -.03), (.58, .03), (.3, .3), (.07, .55), (0, .56)], shingles('#cf4a3c', 4, 16), 8, turn=TAU / 16, sharp=25)
    lathe('coreto-ponta', p, (0, top + 2.06, 0), [(.06, 0), (.11, .08), (.04, .18), (.02, .42), (0, .43)], BRASS, 8)
    mark(p, heart, (0, f + 2.17, R - .02), .13, .05, BRASS)
    lantern(p, (0, f + 2.2, 0), 1.5, .2)
    # Mesa do chá no meio, com toalha vermelha, bule e xícaras.
    tea_table(p, 0, f, 0)


def tea_table(p, x, y, z):
    lathe('mesa-pe', p, (x, y, z), [(.24, 0), (.22, .05), (.06, .12), (.06, .6), (.14, .66)], OAK, 8, dup='mesa-pe')
    lathe('mesa', p, (x, y + .64, z), [(.46, -.2), (.45, 0), (.4, .04), (0, .045)], lambda s: (shaded(s, blend(np.repeat(rgb('#d9483b')[None], len(s.x), 0), rgb('#fff4e6'), smooth(.62, .5, np.abs(np.sin(s.u * TAU * 7))) * (s.v < .3) + smooth(.04, .02, np.abs(np.hypot(s.x - x, s.z - z) - .33)) * (s.v > .5))), np.zeros(len(s.x))), 18, sharp=60, dup='mesa')
    lathe('bule', p, (x, y + .68, z), [(.07, 0), (.12, .05), (.125, .1), (.08, .17), (.05, .18), (.05, .2), (.02, .22), (0, .24)], plain('#fff4e6', light=.2), 12, dup='bule')
    tube('bule-bico', [(x + .1, y + .74, z), (x + .17, y + .79, z), (x + .2, y + .86, z)], .02, p, plain('#fff4e6'), sides=6, up=(0, 0, 1), dup='bule-bico')
    tube('bule-alca', [(x - .1, y + .84, z), (x - .19, y + .82, z), (x - .19, y + .73, z), (x - .11, y + .72, z)], .014, p, plain('#d9483b'), sides=6, up=(0, 0, 1), dup='bule-alca')
    for s in (1, -1): lathe('xicara', p, (x + s * .12, y + .68, z + s * .22), [(.07, 0), (.075, .012), (.035, .015), (.05, .07), (.042, .07), (0, .03)], plain('#fff4e6'), 10, dup='xicara')


def stool(p, x, z, y=0, color='#d9483b'):
    lathe('banquinho', p, (x, y, z), [(.17, 0), (.14, .1), (.14, .34), (.19, .4)], OAK, 9, dup='banquinho')
    lathe('banquinho-almofada', p, (x, y + .4, z), [(.2, 0), (.215, .05), (.16, .09), (0, .095)], cloth(color), 12, dup='almofada' + color)


# ---------- Praça ----------
def square_things():
    p, r = model('FirePit', 2), np.random.default_rng(4)
    for k in range(13):
        a = k / 13 * TAU
        block('fogueira-pedra', (.78 * math.sin(a), .13, .78 * math.cos(a)), (.36, .28 + .06 * (k % 2), .3), p, plain(('#a9a1a8', '#b9aeb0', '#968e99')[k % 3], light=.3), spin=a, ch=.07, dense=.8, dup=f'fogueira-pedra{k % 6}')
    grid('cinza', lambda u, v: (.64 * (1 - v) * np.sin(u * TAU), .06 + .07 * v, .64 * (1 - v) * np.cos(u * TAU)), 16, 3, p, coals, kind='glass')
    for k in range(6):
        a = k / 6 * TAU + .2
        tube('tora', [(.58 * math.sin(a), .06, .58 * math.cos(a)), (.04 * math.sin(a), .62 + .06 * (k % 2), .04 * math.cos(a))], .075, p, charred, sides=7, up=(.3, .1, 1), dup=f'tora{k % 3}')
    p = model('LogBench', 1.6)  # banco de meia-tora, com almofadas
    sweep('tora-assento', [(-.92, .36, 0), (0, .38, 0), (.92, .36, 0)], (0, 1, 0), .44, .16, p, wood('#c08a55', 0), ch=.04)
    for s in (1, -1): lathe('tora-pe', p, (s * .6, 0, 0), [(.2, 0), (.18, .14), (.19, .3), (0, .3)], log_bark, 9, dup='tora-pe')
    for s, tone in ((1, '#d9483b'), (-1, '#f2c14e')): lathe('almofada', p, (s * .42, .44, 0), [(.19, 0), (.21, .04), (.16, .08), (0, .085)], cloth(tone), 14)
    p = model('TeaTable', 1.6)
    tea_table(p, 0, 0, 0)
    for x, z in ((.62, .2), (-.58, .28)): stool(p, x, z)
    # Mesa do jogo da memória: peças viradas e dois bancos.
    p = model('MemoryTable', 1.8)
    lathe('jogo-pe', p, (0, 0, 0), [(.34, 0), (.3, .08), (.14, .18), (.14, .5), (.26, .6)], masonry('#b9aca6', .16, .24), 8, turn=TAU / 16, sharp=40)
    lathe('jogo-mesa', p, (0, .6, 0), [(.6, 0), (.68, .02), (.68, .09), (.62, .12), (0, .12)], flags('#d8c9ba', .3), 8, turn=TAU / 16, sharp=30)
    icons = ('#e8506a', '#ffd35c', '#5f9a45', '#8fc4f0')
    for k in range(16):
        x, z = -.3 + (k % 4) * .2, -.3 + (k // 4) * .2
        up = k in (2, 5, 8, 15)
        block('peca', (x, .74, z), (.15, .035, .15), p, plain('#fff4e0' if up else '#d9483b', light=.1), ch=.01, dup='peca' + ('1' if up else '0'))
        if up: stud('peca-desenho', (x, .758, z), (0, 1, 0), .045, p, plain(icons[(k * 3) % 4]), h=.15, sides=8, dup=f'peca-desenho{(k * 3) % 4}')
    for s in (1, -1): stool(p, 0, s * 1.0, color=('#8fb3d9', '#f28bb0')[s > 0])
    # Carroça de flores e abóboras, com toldo.
    p = model('MarketCart', 2)
    for s in (1, -1):
        wheel(p, (s * .62, .4, -.12), .4, .1, '#e9b23f', '#7d4a34', 12)
        sweep('carroca-varal', [(s * .4, .52, .7), (s * .36, .56, 1.2), (s * .34, .44, 1.62)], (0, 1, 0), .07, .07, p, OAK, dup='varal')
        for d in (.56, -.72): block('carroca-poste', (s * .5, 1.36, d), (.06, 1.3, .06), p, CREAM, axis=1, dup='carroca-poste')
    block('carroca-pe', (0, .24, .72), (.07, .48, .07), p, OAK, axis=1)
    tube('carroca-eixo', [(-.66, .4, -.12), (0, .4, -.12), (.66, .4, -.12)], .04, p, IRON, sides=6, up=(0, 0, 1))
    with turned(0, 0, .5, -.08): bin_('carroca', p, (0, 0, 0), (1.12, .36, 1.42), slats('#c98a4e', .12), wall=.05)
    for x, d, q in ((-.3, -.45, .17), (.08, -.5, .15), (.34, -.3, .14)): pumpkin(p, (x, .66, d), q, x)
    for k, c in enumerate(((0, 2, 4), (1, 3, 2))): flowers(p, -.42, .42, .84, .18 + k * .26, k + 2, 9, c, .6)
    awning_cloth = stripes('#2f8f80', '#fff4e6', .19)
    grid('carroca-toldo', lambda u, v: (mix(-.62, .62, u), 2.0 + .26 * np.sin(u * np.pi), mix(.74, -.9, v)), 10, 2, p, awning_cloth, closed=False, solid=.025, inner=.5)
    # Caixotes, barris e verduras da feira.
    p = model('MarketCrates', 2)
    for (x, y, z, a), kind in zip(((-.4, 0, .1, .1), (.2, 0, .2, -.08), (-.1, .36, .12, .25)), ('cabbage', 'corn', 'tomato')):
        with turned(math.degrees(a), x, y, z):
            bin_('caixote', p, (0, 0, 0), (.54, .34, .44), slats('#c99a62', .11), dup='caixote')
            pile(p, kind, -.17, .17, -.12, .12, .33, 7, 3)
    barrel(p, (.72, 0, -.15), .27, .68)
    barrel(p, (.3, 0, -.45), .24, .6, '#9a6540')
    sack(p, (-.8, 0, -.3), .24)
    # Poste e cordão de luzes em volta da praça; o cordão tem um metro e o jogo estica.
    p = model('FestoonPost', 1.2)
    lathe('mastro-base', p, (0, 0, 0), [(.24, 0), (.24, .12), (.16, .2), (.1, .22)], masonry('#b9aca6', .12, .18), 10, sharp=35)
    lathe('mastro', p, (0, .2, 0), [(.075, 0), (.06, 1.6), (.055, 3.2), (.09, 3.26), (.09, 3.32), (0, 3.4)], RED, 9, sharp=50)
    for y in (.5, 3.2): hoop(p, (0, y, 0), .078, .07, BRASS, 12, 'mastro-aro')
    stud('mastro-ponta', (0, 3.56, 0), (0, 1, 0), .085, p, BRASS, h=1.2, sides=10)
    flowers(p, -.17, .17, .16, .2, 4, 7, (0, 2, 4), .6)
    p = model('FestoonCord')
    tube('fio', [(t, -.62 * 4 * t * (1 - t), 0) for t in np.linspace(0, 1, 13)], .014, p, plain('#c8313a'), sides=4, up=(0, 0, 1), dense=(.5, .5))
    p = model('FestoonBulb')
    lathe('bulbo-soquete', p, (0, -.07, 0), [(.026, 0), (.03, .05), (.012, .075), (0, .08)], IRON, 7)
    lathe('bulbo', p, (0, -.2, 0), [(0, 0), (.045, .02), (.066, .06), (.05, .11), (.026, .14)], lamp, 8, kind='glass', sharp=70)


# ---------- Mural e cantinho de fotos ----------
def notice():
    p = model('NoticeBoard', 2.4)
    for s in (1, -1):
        lathe('mural-poste', p, (s * 1.06, 0, 0), [(.11, 0), (.085, .12), (.075, 2.6), (.02, 2.72), (0, 2.73)], BEAMS[1], 9, sharp=50, dup='mural-poste')
        for k in range(3): ball('moita', (s * 1.06 + .13 * (k - 1), .09, .1 + .03 * (k % 2)), .11, p, LEAF, dense=.4, dup='moita')
        flowers(p, s * 1.06 - .15, s * 1.06 + .15, .12, .16, 3 + s, 5, (0, 2, 4), .6)
        lantern(p, (s * 1.06, 2.34, .28), .9, .1)
        block('mural-braco', (s * 1.06, 2.35, .16), (.04, .04, .3), p, IRON, axis=2, dup='mural-braco')
    block('mural-tabua', (0, 1.62, 0), (2.06, 1.44, .07), p, cork, dense=1.1)
    for y in (.88, 2.36): block('mural-moldura', (0, y, .01), (2.2, .1, .13), p, BEAMS[0], dup='mural-moldura')
    for s in (1, -1): block('mural-moldura-lado', (s * 1.0, 1.62, .01), (.1, 1.44, .13), p, BEAMS[1], axis=1, dup='mural-moldura-lado')
    r = Roof(.42, 2.5, .4, flare=.2)
    two_slopes(p, r, 1.36, '#cf4a3c', '#a5352b', along=90, wide=.05, high=.1, cols=3, under=.05)
    for a in (90, -90):
        with turned(a, math.copysign(1.2, a)): board('mural-oitao', p, -.3, .3, 2.54, lambda q: np.maximum(r.height(np.abs(q)) - .03, 2.545), 0, paint=wood('#c08a55', 1, planks=.12, across=2), cols=6)
    # Papéis com alfinetes e o fio vermelho que liga um ao outro.
    pins = []
    for k, (x, y, w, h, a, tone, kind) in enumerate(((-.68, 1.42, .46, .62, .05, '#fff6dc', 'list'), (-.12, 1.38, .48, .66, -.04, '#ffe9ef', 'heart'), (.46, 1.44, .44, .58, .06, '#e8f4ff', 'list'), (.8, 1.18, .26, .32, -.12, '#fff0b8', 'heart'), (.82, 1.68, .24, .24, .1, '#e3f5da', 'list'))):
        c, s = math.cos(a), math.sin(a)

        def note(u, v, x=x, y=y, w=w, h=h, c=c, s=s):
            dx, dy = mix(-w / 2, w / 2, u), mix(-h / 2, h / 2, v)
            return x + dx * c - dy * s, y + dx * s + dy * c, .05 + .02 * (1 - v) ** 2

        def ink(q, tone=tone, kind=kind):
            col = np.repeat(rgb(tone)[None], len(q.u), 0) * (1 - .06 * (q.v < .1))[:, None]
            line = (np.abs((q.v * 9) % 1 - .5) < .16) & (np.abs(q.u - .5) < .34 - .1 * tiles.rand(np.floor(q.v * 9), 3)) & (q.v < .74) & (q.v > .1)
            if kind == 'heart': line &= q.v < .34; col = blend(col, rgb('#e0455f'), smooth(1.08, .94, heart_at((q.u - .5), (q.v - .58) * 1.3, .2)))
            else: col = blend(col, rgb('#d8303a'), (np.abs(q.v - .84) < .035) * (np.abs(q.u - .5) < .26) * .8)
            return blend(col, rgb('#8a6f66'), line * .75), np.zeros(len(col))
        grid('papel', note, 2, 4, p, ink, closed=False, solid=.006, inner=.3, dense=2.2)
        top = (x - (h / 2 - .04) * s, y + (h / 2 - .04) * c, .075)
        stud('alfinete', top, (0, 0, 1), .028, p, plain(('#d8303a', '#e9b23f')[k % 2], light=.4), h=1, sides=8, dup=f'alfinete{k % 2}')
        pins.append(top)
    for a, b in zip(pins[:-1], pins[1:]): tube('fio', [a, ((a[0] + b[0]) / 2, min(a[1], b[1]) - .05, .085), b], .008, p, plain('#d8303a'), sides=4, up=(0, 0, 1), dense=(.6, .5))


def cork(s):
    col = rgb('#d3a06a') * (1 + .12 * noise(s.p, 60) + .1 * noise(s.p, 26, 3))[:, None]
    return shaded(s, blend(col, rgb('#9a6a3e'), .5 * smooth(.35, .7, noise(s.p, 44, 7)))), np.zeros(len(col))


def sunset(s):
    """Painel das fotos: entardecer na Akai Ville, com o fio vermelho e os corações."""
    u, v = s.u * 3, s.v * 2  # em "metros" de desenho: 3 x 2
    sky = blend(np.repeat(rgb('#ffb98a')[None], len(u), 0), rgb('#8fb6ea'), smooth(.7, 1.75, v))
    sky = blend(sky, rgb('#ffe6a8'), .9 * np.exp(-((v - .74) / .25) ** 2))
    d = np.hypot(u - 1.5, v - .95)
    sky = blend(sky, rgb('#fff3cf'), .7 * smooth(.62, .3, d))
    sky = blend(sky, rgb('#ff8f7a'), smooth(1.06, .97, heart_at(u - 1.5, v - .98, .36)))
    cloud = np.zeros(len(u))
    for x, y, r in ((.45, 1.5, .2), (.7, 1.56, .26), (.98, 1.48, .18), (2.2, 1.62, .18), (2.45, 1.68, .24), (2.7, 1.6, .17)): cloud = np.maximum(cloud, smooth(r, r * .86, np.hypot(u - x, (v - y) * 1.5)))
    sky = blend(sky, rgb('#fffaf2'), .85 * cloud)
    hills = ((.72 + .16 * np.sin(u * 1.9 + .5), '#b69ad0'), (.56 + .13 * np.sin(u * 2.6 + 2.2), '#7fa8a0'), (.36 + .07 * np.sin(u * 2.1 + 4), '#6fae66'))
    for y, c in hills: sky = blend(sky, rgb(c) * (1 + .25 * (v - y))[:, None], smooth(y + .008, y - .008, v))
    for x, y, r in ((.35, .46, .1), (.62, .42, .13), (2.35, .44, .12), (2.66, .48, .1), (2.05, .4, .07)):  # casinhas
        wall_, roof_ = (np.abs(u - x) < r) & (v > y - r) & (v < y + r * .5), (np.abs(u - x) < (y + r * 1.5 - v) * 1.15) & (v >= y + r * .5)
        sky = blend(sky, rgb('#fff0d6'), wall_ * 1.0)
        sky = blend(sky, rgb('#cf4a3c'), roof_ * 1.0)
        sky = blend(sky, rgb('#ffcf6b'), ((np.abs(u - x) < r * .28) & (np.abs(v - y + r * .2) < r * .3)) * 1.0)
    for x, y, r, c in ((.12, .3, .16, '#4f8f4a'), (2.9, .3, .18, '#4f8f4a'), (1.0, .3, .1, '#5f9a45'), (1.86, .3, .09, '#5f9a45')): sky = blend(sky, rgb(c), smooth(r, r * .9, np.hypot(u - x, v - y)))
    thread = .26 + .1 * np.sin(u * 3.4) + .03 * np.sin(u * 9)
    sky = blend(sky, rgb('#d8303a'), smooth(.016, .009, np.abs(v - thread)))
    for x in (.5, 1.5, 2.5): sky = blend(sky, rgb('#d8303a'), smooth(1.06, .95, heart_at(u - x, v - (.26 + .1 * math.sin(x * 3.4) + .03 * math.sin(x * 9)), .085)))
    e = np.minimum(np.minimum(s.u, 1 - s.u) * 3, np.minimum(s.v, 1 - s.v) * 2)
    return sky * (.8 + .2 * smooth(0, .12, e))[:, None] * (1 + .03 * noise(s.p, 90))[:, None], np.zeros(len(u))


def photo():
    """Palco das fotos: piso em y = .168 e gente em z = .95 (PHOTO_STAGE, em vila.js)."""
    p = model('PhotoStage', 5)
    grid('palco', lambda u, v: (mix(-2.36, 2.36, u), np.full_like(u, .168), mix(1.43, -.43, v)), 4, 3, p, wood('#e0b07a', 0, planks=.19, across=2), closed=False, dense=1)
    for a, half, d in ((0, 2.4, 1.45), (180, 2.4, .45), (90, .95, 2.4), (-90, .95, 2.4)):
        with turned(a, 0, 0, .5 if a in (90, -90) else 0): block('palco-borda', (0, .08, d), (half * 2 + .08, .17, .09), p, (BEAMS[0] if a % 180 == 0 else BEAMS[2]), dense=.8)
    for s in (1, -1): block('palco-degrau', (s * 1.2, .045, 1.64), (1.5, .09, .3), p, flags('#c6b8ac'), dup='palco-degrau')
    grid('painel', lambda u, v: (mix(-2.0, 2.0, u), mix(.24, 2.9, v), np.full_like(u, -.28)), 1, 1, p, sunset, closed=False, dense=1.9)
    board('painel-costas', p, -2.05, 2.05, .2, 2.95, .34, paint=wood('#a8703f', 1, planks=.3, across=0), angle=180)
    for s in (1, -1):
        lathe('arco-poste', p, (s * 2.16, .1, -.12), [(.14, 0), (.11, .14), (.09, .2), (.085, 2.7), (.12, 2.78), (.12, 2.86)], CREAM, 10, dup='arco-poste')
        stud('arco-bola', (s * 2.16, 3.06, -.12), (0, 1, 0), .13, p, BRASS, h=1.1, sides=12, dup='arco-bola')
        lantern(p, (s * 2.16, 2.5, .22), 1.05, .1)
        block('arco-braco', (s * 2.16, 2.51, .08), (.045, .045, .34), p, IRON, axis=2, dup='arco-braco')
    t = np.linspace(0, np.pi, 17)
    arch = np.stack([2.14 * np.cos(t), 2.86 + .62 * np.sin(t), np.full(17, -.12)], 1)
    sweep('arco', arch, (0, 0, 1), .14, .14, p, CREAM)
    block('arco-viga', (0, 2.94, -.12), (4.4, .13, .16), p, FLAT)
    # Rosas por todo o arco e descendo pelos postes.
    r, roses = np.random.default_rng(5), [plain('#e8506a', light=.45), plain('#f7a8c4', light=.45), plain('#fff0f2', light=.3)]
    spots = [arch[0] * (1 - q) + np.array([2.16, 1.3, -.12]) * q for q in np.linspace(1, 0, 6)] + list(np.stack([np.interp(np.linspace(0, 16, 21), np.arange(17), arch[:, i]) for i in range(3)], 1)) + [arch[-1] * (1 - q) + np.array([-2.16, 1.3, -.12]) * q for q in np.linspace(0, 1, 6)]
    for k, at in enumerate(spots):
        at = np.asarray(at) + (r.uniform(-.05, .05), r.uniform(-.05, .05), .1)
        ball('folhas', at, r.uniform(.11, .15), p, LEAF, dense=.5, dup='folhas')
        for q in range(2): rose(p, at + (r.uniform(-.1, .1), r.uniform(-.08, .1), .1), r.uniform(.06, .085), roses[(k + q) % 3], f'rosa{(k + q) % 3}')
    mark(p, heart, (0, 3.5, .02), .3, .1, plain('#d8303a', light=.35), 32)
    # Cordão de luzes na frente do painel.
    cord = [(x, 2.84 - .3 * (1 - (2 * ((x + 2.1) % 2.1) / 2.1 - 1) ** 2), -.02) for x in np.linspace(-2.1, 2.099, 23)]
    tube('luzes-fio', cord, .01, p, DARK, sides=4, up=(0, 0, 1), dense=(.4, .5))
    for k in range(1, 22, 2): lathe('luz', p, (cord[k][0], cord[k][1] - .12, cord[k][2]), [(0, 0), (.035, .02), (.045, .06), (.02, .11)], lamp, 7, kind='glass', dup='luz')
    for s, c in ((1, (0, 4, 2)), (-1, (2, 1, 0))):
        barrel(p, (s * 2.12, .17, .62), .24, .4, '#b27a45', top=False)
        flowers(p, s * 2.12 - .15, s * 2.12 + .15, .55, .62, 6, 9, c, .7)
    p = model('PhotoStool')
    lathe('banco-foto', p, (0, 0, 0), [(.23, 0), (.21, .06), (.17, .16), (.15, .6), (.2, .78), (.25, .84)], wood('#c08a55', 1), 14, sharp=50)
    lathe('banco-foto-almofada', p, (0, .84, 0), [(.26, 0), (.285, .05), (.27, .12), (.18, .155), (0, .16)], cloth('#f28bb0'), 18, sharp=60)


def rose(p, at, r, paint, tag):
    stud('rosa', at, (0, .25, 1), r * 1.1, p, paint, h=.7, sides=7, dup=tag)
    stud('rosa-miolo', np.asarray(at) + (0, .012, r * .5), (0, .25, 1), r * .55, p, paint, h=.8, sides=5, dup=tag + 'm')


def charred(s):
    col = blend(rgb('#8a5f41') * (1 + .25 * noise(s.p, (30, 8, 30)))[:, None], rgb('#2c2224'), smooth(.25, .5, s.y + .08 * noise(s.p, 12)))
    return shaded(s, blend(col, rgb('#ff7a2a'), .8 * smooth(.5, .62, s.y + .12 * noise(s.p, 20)))), np.zeros(len(col))


# ---------- Azulejo novo: reboco ----------
def plaster(px=180, w=2.4, h=2.4):
    """Reboco passado à mão: claro, com marcas leves da desempenadeira e uns risquinhos."""
    x, y = tiles.field(w, h, px)
    W = lambda nx, ny, seed: tiles.wrap_noise(x, y, w, h, nx, ny, seed)
    rel = .004 * W(15, 20, 1) + .003 * W(44, 30, 2) + .0016 * W(90, 24, 5)
    tone = .99 + .05 * W(5, 4, 3) + .035 * W(22, 16, 6)
    crack = smooth(.02, .004, np.abs(W(7, 6, 11))) * smooth(.35, .6, W(4, 5, 12))
    return tiles.paint(tone * (1 - .16 * crack), rel, px, (.6, .5, .56))


ALL = (flower_shop, bakery, forge, bell_tower, mill, stable, gazebo, square_things, notice, photo)

if __name__ == '__main__':
    _, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    only = os.environ.get('ELO_ONLY')
    for make in ALL:
        if not only or make.__name__ in only.split(','): make()
    used = sorted({p['tint'] for p in PIECES if p['kind'] == 'tile'})
    for tile in used:
        img = dict(roof=lambda: tiles.shakes(grain=.08, jitter=.04)[0][..., :3], wall=barnboard, stone=rubble, plaster=plaster)[tile]()
        elo_kit.save_image(f'{out}-{tile}.png', np.concatenate([np.clip(img, 0, 1), np.ones((*img.shape[:2], 1))], 2).astype(np.float32))
    # Prédio grande leva menos textura que o que fica perto da câmera.
    big = dict(BellTower=.55, Mill=.6, MillSails=.6, Stable=.7, Bakery=.8, FlowerShop=.85, Forge=.75, Gazebo=.85, PhotoStage=1.15)
    coarse = dict.fromkeys(('alicerce', 'pedra-topo', 'viga-parede', 'cunhal', 'piso', 'painel-costas', 'telhado-forro', 'varanda', 'chapeu-base', 'chamine', 'coifa', 'porta-vao', 'telheiro', 'piso-sino', 'cinta'), .6)
    for p in PIECES:
        k = big.get(p['part'], 1.4) * coarse.get(p['name'], 1)
        p['charts'] = [(a * k, b * k) for a, b in p['charts']]
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest), extras=dict(tiles=used, **EXTRAS))
