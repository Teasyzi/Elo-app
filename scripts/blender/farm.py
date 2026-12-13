# Recanto do Elo: construções e objetos da fazenda (ver scripts/recanto-world.mjs).
#
# blender -b --factory-startup -P scripts/blender/farm.py -- farm <saída sem extensão> [textura] [amostras]
#
# Cada modelo é uma parte, com o pé em (0, 0, 0), a frente em +Z e o tamanho de verdade em metros. Os azulejos (telha,
# tábua e pedra) são neutros: a cor de cada construção vai na malha. kind 'glass' acende à noite. O que o jogo mexe é uma
# parte separada, com o zero no eixo (WindmillSails e as de farm_things.py). ELO_ONLY=barn,shop faz só esses modelos.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
import farm_things
import tiles
from elo_kit import PIECES, TAU, blend, block, curve, grid, heart, mix, noise, rgb, smooth, stud, sweep, tube
from farm_kit import (BOARD, BRASS, CREAM, IRON, OAK, ROCK, ROPE, SHAKE, STEEL, Roof, arm, ball, barge, barrel, bin_, board, carrot, colored, flags, footing, hay, hoop,
                      lantern, lathe, mark, model, opening, pile, plain, pumpkin, ridge, shaded, shingles, slats, slope, spin, stave, stripes, turned, vane, wood, xdoor)
from houses import flowers, masonry

FLAT, SIDE = wood('#fff0da', 0, grain=.07), wood('#a8703f', 0)


class Gambrel(Roof):
    """Telhado de celeiro: duas inclinações de cada lado, com a quebra no meio."""
    def __init__(self, reach, y0, low, high):
        super().__init__(reach, y0, low + high)
        self.knee = y0 + low

    def y(self, t):
        return np.interp(t, [0, .5, 1], [self.y0, self.knee, self.y0 + self.rise])


def shell(p, w, d, roof, color):
    """Quatro paredes de tábua debaixo de um telhado de duas águas, com a cumeeira da frente para trás."""
    half = float(roof.height(w / 2)) - .04
    for angle in (90, -90): board('lado', p, -d / 2, d / 2, 0, half, w / 2, angle=angle, color=color, cols=4)
    for angle in (0, 180): board('oitao', p, -w / 2, w / 2, 0, lambda a: roof.height(np.abs(a)) - .04, d / 2, angle=angle, color=color, cols=16)
    corner_posts(p, w, d, 0, half, .15)


def corner_posts(p, w, d, y0, y1, size):
    for x in (1, -1):
        for z in (1, -1): block('cunhal', (x * (w / 2 - .02), (y0 + y1) / 2, z * (d / 2 - .02)), (size, y1 - y0, size), p, CREAM, axis=1, dense=.6, dup='cunhal')


def two_slopes(p, r, half, color, cap, along=0, wide=.07, high=.17, cols=4, under=.1):
    """Telhado pronto: duas águas, cumeeira e testeiras. along: 0 = cumeeira da frente para trás; 90 = de lado a lado."""
    n, (cx, cy, cz) = len(PIECES), r.centre
    for a in (90 - along, -90 - along): slope('telhado', r, a, -half, half, p, cols=cols, under=under)
    colored(n, color, 'roof')
    top, e = cy + r.y(1.) + .03, half + .03
    ridge('cumeeira', [(cx, top, cz - e), (cx, top, cz + e)] if not along else [(cx - e, top, cz), (cx + e, top, cz)], p, r=high * .5, step=high * 1.8, paint=wood(cap, 0 if along else 2, grain=.1))
    for a in (along, along + 180): barge('testeira', r, a, half - .01, CREAM, w=wide, h=high, part=p, down=high * .24, curl=False, n=13)


def side_window(p, angle, dist, x, y0, y1, half=.26, box=True, seed=1):
    """Janela, com ou sem floreira, numa parede qualquer."""
    with turned(angle, *spin(angle, (x, 0, dist))):
        opening(p, half, y0, y1, .08, .02, CREAM, width=.075, deep=.08, cross=(1, 1), curtain='#ffe3a6', name='janela')
        if box:
            block('floreira', (0, y0 - .13, .12), (half * 2 + .16, .13, .15), p, SIDE, dense=.8)
            flowers(p, -half, half, y0 - .05, .12, seed, 7, (0, 2, 1), .6)


def bushes(p, spots):
    for x, z in spots:
        for k in range(3): ball('moita', (x + .12 * math.sin(k * 2.1), .12, z + .2 * (k - 1)), .17, p, plain('#5f9a45', light=.5), dense=.4, dup='moita')
        for k in range(4): ball('moita-flor', (x + .17 * math.sin(k * 2.4), .24 + .03 * (k % 2), z + .13 * (k - 1.5)), .04, p, plain(('#f7a8c4', '#fff3d0')[k % 2]), dense=.4, dup=f'moita-flor{k % 2}')


# ---------- Celeiro ----------
def barn():
    p, W, D, RED, DEEP = model('Barn', 5), 4.4, 3.7, '#cf5142', '#b8402f'
    r, z, hole = Gambrel(W / 2 + .26, 1.95, 1.4, .85), D / 2, plain('#3c2722')
    shell(p, W, D, r, RED)
    footing(p, W, D, .2, door=(-1.1, 1.1))
    two_slopes(p, r, D / 2 + .3, '#71829c', '#5d6d87')
    board('vao', p, -1.0, 1.0, 0, 1.86, z + .012, paint=hole)
    for s in (1, -1):
        xdoor(p, s * .495, .03, .97, 1.8, z + .015, DEEP)
        block('porta-batente', (s * 1.06, .95, z + .04), (.13, 1.9, .09), p, CREAM, axis=1, dup='batente')
        stud('puxador', (s * .09, .95, z + .12), (0, 0, 1), .035, p, IRON, h=1, sides=8)
        arm(p, (s * 1.55, 1.98, z), .22, 1.15)
        mark(p, heart, (s * 1.62, 2.55, z + .01), .1, .03, plain('#fff0da'))
    block('porta-trilho', (0, 1.93, z + .07), (2.4, .12, .1), p, FLAT)
    # Porta do palheiro, com feno saindo, e a viga com a roldana.
    board('palheiro', p, -.48, .48, 2.36, 3.16, z + .014, paint=hole)
    for x, y, q in ((-.24, 2.5, .2), (.06, 2.52, .24), (.3, 2.47, .18), (-.06, 2.68, .2)): ball('feno', (x, y, z + .02), q, p, hay(), dense=.5)
    for y in (2.3, 3.22): block('palheiro-verga', (0, y, z + .055), (1.2, .12, .1), p, FLAT, dup='palheiro-verga')
    for s in (1, -1):
        block('palheiro-lado', (s * .53, 2.76, z + .05), (.11, .92, .09), p, CREAM, axis=1, dup='palheiro-lado')
        with turned(s * -70, s * .6, 2.76, z + .09): block('palheiro-folha', (s * .23, 0, 0), (.46, .84, .05), p, wood(DEEP, 1, planks=.12, across=0), axis=1)
    block('viga', (0, 3.62, z + .42), (.12, .13, .9), p, wood('#8a5a3c', 2), axis=2)
    for s in (1, -1): stud('roldana', (s * .01, 3.46, z + .74), (s, 0, 0), .1, p, IRON, h=.4, sides=12)
    tube('corda', [(0, 3.4, z + .84), (.01, 3.0, z + .84), (0, 2.72, z + .84)], .018, p, ROPE, sides=5, up=(1, 0, 0))
    tube('gancho', [(0, 2.72, z + .84), (.05, 2.64, z + .84), (0, 2.57, z + .84), (-.05, 2.62, z + .84)], .016, p, IRON, sides=5, up=(0, 0, 1))
    for a in (90, -90):
        for x in (-.95, .95): side_window(p, a, W / 2, x, .95, 1.6, .25, box=x * a > 0, seed=2)
    # Torrinha com cata-vento.
    y = float(r.y(1.))
    block('torrinha', (0, y + .2, 0), (.62, .62, .62), p, wood('#fff0da', 1, planks=.16, across=0, grain=.06), axis=1)
    for a in (0, 90, 180, 270): board('torrinha-grade', p, -.18, .18, y + .16, y + .42, .315, paint=wood('#c9a884', 0, planks=.065, across=1), angle=a)
    lathe('torrinha-telhado', p, (0, y + .5, 0), [(.5, 0), (.6, .02), (.3, .26), (.07, .48), (0, .5)], shingles('#71829c', 5, 16), 4, turn=TAU / 8, sharp=25)
    vane(p, (0, y + .95, 0), .95)
    barrel(p, (1.78, 0, z + .32), .24, .58)
    farm_things.bale(p, (-1.75, 0, z + .36), .3)
    bushes(p, [(2.36, -1.2), (-2.36, 1.0)])


# ---------- Loja ----------
def shelves(s):
    """Fundo da loja: prateleiras com potes coloridos."""
    col = np.repeat(rgb('#8a5a3a')[None], len(s.x), 0) * (1 + .15 * noise(s.p, (6, 60, 6)))[:, None]
    r, f = np.floor(s.y / .34), (s.y / .34) % 1
    k = s.x / .17 + .3 * r
    i, g = np.floor(k), np.abs(k - np.floor(k) - .5)
    tones, tall = np.stack([rgb(c) for c in ('#f2c14e', '#e8654f', '#7fb86a', '#f7e2c2', '#8fc4d9', '#e58fb0')]), .26 * tiles.rand(i, r, 2)
    jar, cap = (g < .36) & (f > .12) & (f < .52 + tall), (g < .3) & (f > .46 + tall) & (f < .56 + tall)
    col = np.where(jar[:, None], tones[(tiles.rand(i, r, 5) * 5.99).astype(int)] * (1.1 - .7 * g)[:, None], col)
    col = np.where(cap[:, None], rgb('#d9b98c'), col)
    col = np.where((f < .12)[:, None], rgb('#c08a55') * (.7 + 3 * f)[:, None], col)
    return col * (.6 + .45 * smooth(.9, .2, s.v))[:, None] * np.array([1.1, 1, .86]), np.zeros(len(col))


def shop():
    p, W, D, MINT, ROSE = model('Shop', 4), 2.8, 2.9, '#7fbfae', '#e8607c'
    r, z = Roof(W / 2 + .3, 2.0, 1.45, flare=.3), D / 2 - .1
    high = lambda a: r.height(np.abs(a)) - .04
    half, depth = float(high(W / 2)), z + D / 2
    with turned(0, 0, 0, (z - D / 2) / 2):
        for a in (90, -90): board('lado', p, -depth / 2, depth / 2, 0, half, W / 2, angle=a, color=MINT, cols=4)
        footing(p, W, depth, .2, door=(.5, 1.28))
        corner_posts(p, W, depth, 0, half, .14)
    board('tras', p, -W / 2, W / 2, 0, high, D / 2, angle=180, color=MINT, cols=12)
    board('frente-alto', p, -W / 2, W / 2, 1.98, high, z, color=MINT, cols=12)
    for a, b, y in ((-W / 2, -1.14, 1.98), (.42, .56, 1.98), (1.24, W / 2, 1.98), (-1.14, .42, .86)): board('frente', p, a, b, 0, y, z, color=MINT)
    two_slopes(p, r, D / 2 + .3, '#e2775c', '#c95f47')
    # Balcão aberto: prateleiras no fundo, tampo e moldura.
    board('fundo', p, -1.14, .42, .86, 1.98, z - .5, paint=shelves)
    PIECES[-1]['kind'] = 'glass'
    for x, a in ((-1.14, 90), (.42, -90)): board('fundo-lado', p, -.25, .25, .86, 1.98, 0, paint=wood('#8a5a3a', 1, planks=.14, across=2), angle=a, centre=(x, 0, z - .25))
    grid('fundo-teto', lambda u, v: (mix(-1.14, .42, u), np.full_like(u, 1.97), mix(z - .5, z, v)), 1, 1, p, plain('#5d3d28'), closed=False, dense=.4)
    block('balcao', (-.36, .9, z - .1), (1.72, .08, .86), p, wood('#c98f58', 0), dense=1.2)
    for x in (-1.17, .45): block('balcao-lado', (x, 1.44, z + .04), (.1, 1.08, .1), p, CREAM, axis=1, dup='balcao-lado')
    for k, (x, kind) in enumerate(((-.94, 'tomato'), (-.36, 'carrot'), (.2, 'cabbage'))):
        with turned(0, x, .36, z + .34, tilt=24):
            bin_('banca', p, (0, 0, 0), (.52, .2, .36), slats('#c99a62', .1), dup='banca')
            pile(p, kind, -.17, .17, -.1, .1, .17, (9, 6, 4)[k], k + 2)
    block('banca-apoio', (-.36, .32, z + .26), (1.6, .07, .34), p, SIDE)
    for x in (-1.08, .36): block('banca-pe', (x, .16, z + .36), (.08, .32, .08), p, OAK, axis=1, dup='banca-pe')
    lathe('balanca', p, (-.95, .94, z + .16), [(.09, 0), (.09, .03), (.03, .05), (.03, .15), (.12, .17), (.13, .2), (.1, .18), (0, .175)], BRASS, 10, sharp=40)
    for k in range(3): stud('moeda', (.1 + .07 * k, .945, z + .2 - .05 * (k % 2)), (0, 1, 0), .034, p, BRASS, h=.5, sides=10, dup='moeda')
    # Toldo listrado com babado.
    cloth_, x0, x1, out = stripes(ROSE, '#fff4e6', .2), -1.36, .64, .86
    grid('toldo', lambda u, v: (mix(x0, x1, u), 1.78 + .3 * v - .05 * np.sin(v * np.pi), z + out - (out - .02) * v), 10, 3, p, cloth_, closed=False, solid=.02, inner=.4)
    grid('toldo-babado', lambda u, v: (mix(x0, x1, u), 1.785 - (1 - v) * (.1 + .06 * np.abs(np.sin(u * np.pi * 10))), np.full_like(u, z + out + .002)), 40, 1, p, cloth_, closed=False, solid=.015, inner=.4)
    for x in (x0 + .06, x1 - .06): tube('toldo-haste', [(x, 1.6, z + .03), (x, 1.68, z + .45), (x, 1.77, z + .84)], .016, p, IRON, sides=5, dup='toldo-haste')
    # Porta com janelinha, degrau e a placa em cima.
    board('porta', p, .56, 1.24, .02, 1.94, z + .02, paint=wood('#e2775c', 1, planks=.135, across=0))
    for x in (.53, 1.27): block('porta-batente', (x, .98, z + .04), (.1, 1.96, .1), p, CREAM, axis=1, dup='porta-batente')
    block('porta-verga', (.9, 1.98, z + .045), (.92, .11, .12), p, FLAT)
    with turned(0, .9, 0, z + .03): opening(p, .17, 1.28, 1.62, .1, .01, CREAM, width=.05, deep=.05, cross=(1, 0), curtain='#ffe3a6', name='porta-vidro')
    stud('porta-macaneta', (1.14, .98, z + .05), (0, 0, 1), .035, p, BRASS, h=1, sides=8)
    block('degrau', (.9, .04, z + .3), (.9, .08, .5), p, flags('#c3b8ae'), dense=.9)
    block('placa', (-.1, 2.42, z + .07), (1.5, .42, .07), p, FLAT, dense=1.2)
    for s in (1, -1): block('placa-borda', (-.1, 2.42 + s * .22, z + .08), (1.58, .06, .1), p, SIDE, dup='placa-borda')
    for x, t in ((-.45, .5), (-.1, 0), (.25, -.5)): carrot(p, (x - .12 * math.sin(t * .8), 2.5, z + .15), math.pi / 2, t * .8, 1.35)
    mark(p, heart, (-.1, 2.92, z + .02), .13, .04, plain(ROSE, light=.3))
    arm(p, (1.18, 2.22, z), .24)
    # O lado que a câmera mais vê: janela, caixote de milho, barril de flores e abóboras.
    side_window(p, -90, W / 2, .1, 1.0, 1.62, .34, seed=5)
    side_window(p, 90, W / 2, -.2, 1.0, 1.62, .3, seed=6)
    with turned(-90, -W / 2 - .28, 0, -.75):
        bin_('caixote', p, (0, 0, 0), (.5, .34, .38), slats('#c08a55', .115))
        pile(p, 'corn', -.14, .14, -.1, .1, .33, 8, 4)
    with turned(-78, -W / 2 - .3, 0, .95):
        barrel(p, (0, 0, 0), .23, .44, top=False)
        flowers(p, -.13, .13, .42, 0, 8, 8, (0, 1, 2), .6)
    for x, d, q in ((-W / 2 - .3, -.28, .15), (-W / 2 - .26, -1.15, .18)): pumpkin(p, (x, 0, d), q, x)


# ---------- Galinheiro ----------
def coop():
    p, W, D, B, SUN, TEAL = model('ChickenCoop', 3), 1.7, 1.5, .42, '#f3c766', '#5fa39a'
    r, z = Roof(D / 2 + .26, B + 1.02, .85, flare=.25), D / 2
    high = lambda a: r.height(np.abs(a)) - .03
    half = float(high(z))
    for a in (0, 180): board('parede', p, -W / 2, W / 2, B, half, z, angle=a, color=SUN, cols=3)
    for a in (90, -90): board('oitao', p, -z, z, B, high, W / 2, angle=a, color=SUN, cols=12)
    grid('fundo', lambda u, v: (mix(-W / 2, W / 2, u), np.full_like(u, B), mix(-z, z, v)), 1, 1, p, plain('#7c5436'), closed=False, dense=.4)
    two_slopes(p, r, W / 2 + .24, TEAL, '#4b8880', along=90, wide=.055, high=.13, cols=3, under=.07)
    corner_posts(p, W, D, B, half, .1)
    for x in (1, -1):
        for q in (1, -1): block('pe', (x * (W / 2 - .06), .22, q * (z - .06)), (.11, .46, .11), p, OAK, axis=1, dup='pe')
    for q in (1, -1): block('barrote', (0, B - .02, q * (z - .02)), (W + .1, .1, .09), p, SIDE, dup='barrote')
    # Portinha em arco e rampa com ripas.
    grid('portinha', lambda u, v: (mix(-.2, .2, u), mix(B + .06, B + .4 + .2 * np.sqrt(np.maximum(0, 1 - mix(-1, 1, u) ** 2)), v), np.full_like(u, z + .012)), 10, 1, p, plain('#3a2620'), closed=False)
    round_ = [(.22 * math.cos(q), B + .4 + .22 * math.sin(q), z + .03) for q in np.linspace(0, np.pi, 9)]
    sweep('portinha-moldura', [(.22, B + .04, z + .03), (.22, B + .25, z + .03), *round_, (-.22, B + .25, z + .03), (-.22, B + .04, z + .03)], (0, 0, 1), .07, .06, p, CREAM)
    sweep('rampa', [(0, B + .02, z + .02), (0, .03, z + .78)], (0, 1, 0), .36, .04, p, wood('#c08a55', 2, planks=.12, across=0))
    for k in range(5): block('rampa-ripa', (0, mix(.1, B, k / 4), mix(z + .72, z + .12, k / 4)), (.36, .03, .035), p, wood('#8a5a3c', 0), dup='ripa')
    for s in (1, -1):
        with turned(0, s * .54, 0, z): opening(p, .13, B + .34, B + .66, .06, .015, CREAM, width=.05, deep=.05, cross=(1, 0), curtain='#ffe3a6', name='janelinha')
    mark(p, heart, (0, B + .78, z + .005), .07, .025, plain('#e8607c'))
    # Ninhos dos lados, com tampa, palha e ovos.
    for side in (-90, 90):
        with turned(side, math.copysign(W / 2, side), 0, 0):
            for k in (-1, 0, 1):
                bin_('ninho', p, (k * .4, B + .08, .17), (.39, .3, .34), wood('#e9b653', 0, planks=.15, across=1), wall=.025, dup='ninho')
                ball('palha', (k * .4, B + .3, .17), .15, p, hay(), dense=.5, dup='palha')
                for i, q in enumerate((-.05, .06)): ball('ovo', (k * .4 + q, B + .45, .2 + q * .4), .042, p, plain(('#fff1de', '#f0c8a0')[i]), dup=f'ovo{i}')
            sweep('ninho-tampa', [(-.64, B + .78, .1), (.64, B + .78, .1)], (0, .45, .9), .035, .34, p, wood(TEAL, 0, planks=.12, across=1))
            for s in (1, -1): sweep('ninho-apoio', [(s * .5, B + .42, .3), (s * .5, B + .68, .16)], (1, 0, 0), .025, .025, p, OAK, dup='apoio')


# ---------- Silo ----------
def silo():
    p, R, high, RED = model('Silo', 3), 7.2 / TAU, 3.35, '#cf5142'
    n = len(PIECES)
    grid('corpo', lambda u, v: (R * np.sin(u * TAU + np.pi), mix(.34, high, v), R * np.cos(u * TAU + np.pi)), 24, 7, p, None, kind='tile', tile=BOARD, tint='wall')
    grid('base', lambda u, v: ((R + .09) * np.sin(u * TAU + np.pi), mix(0, .36, v), (R + .09) * np.cos(u * TAU + np.pi)), 24, 1, p, None, kind='tile', tile=ROCK, tint='stone')
    colored(n, RED, 'wall')
    colored(n, '#b3a9a6', 'stone')
    lathe('base-topo', p, (0, .34, 0), [(R + .1, 0), (R + .1, .03), (R - .02, .05)], plain('#b3a9a6'), 24, dense=.4)
    for y in (.95, 1.75, 2.55): hoop(p, (0, y, 0), R + .022, .075, STEEL, 24, 'aro-silo')
    lathe('beiral', p, (0, high - .06, 0), [(R, 0), (R + .16, .02), (R + .16, .1), (R + .05, .13)], CREAM, 24, dense=.5, sharp=30)

    def panels(s):
        k = s.u * 12
        f = np.abs(k - np.round(k))
        col = rgb('#8fa3b8') * (1 + .12 * (tiles.rand(np.floor(k) % 12, 3) - .5) + .25 * s.n[:, 1] + .05 * noise(s.p, 14))[:, None]
        col = blend(col, rgb('#d9e6ef'), .7 * smooth(.07, .04, f) * smooth(.03, .05, f))
        return shaded(s, blend(col, rgb('#4d5f75'), .7 * smooth(.035, .01, f))), np.zeros(len(col))
    lathe('cupula', p, (0, high + .05, 0), [((R + .07) * math.cos(a), .98 * math.sin(a)) for a in np.linspace(0, 1.45, 8)], panels, 24, sharp=60)
    lathe('cupula-topo', p, (0, high + .98, 0), [(.16, 0), (.16, .1), (.22, .12), (.06, .26), (0, .27)], STEEL, 10, sharp=30)
    vane(p, (0, high + 1.2, 0), .7)
    # Escada, portinhola e o grão que escapa.
    with turned(35):
        for s in (1, -1): sweep('escada', [(s * .17, .1, R + .12), (s * .17, high + .1, R + .14)], (0, 0, 1), .04, .05, p, IRON, dup='escada')
        for k in range(11): block('escada-degrau', (0, .3 + k * .29, R + .13), (.32, .03, .03), p, IRON, dup='degrau', dense=.5)
    with turned(-18):
        block('porta', (0, .78, R), (.74, .92, .14), p, wood('#fff0da', 1, planks=.12, across=0, grain=.07), axis=1)
        board('porta-folha', p, -.27, .27, .42, 1.14, R + .075, paint=wood('#b8402f', 1, planks=.11, across=0))
        sweep('porta-tranca', [(-.36, .78, R + .1), (.36, .78, R + .1)], (0, 1, 0), .04, .08, p, IRON)
        mark(p, heart, (0, 1.5, R - .01), .15, .05, plain('#fff0da'))
    with turned(-40):
        ball('graos', (0, -.06, R + .42), .34, p, hay('#e9b94e'), dense=.6)
        farm_things.sack(p, (.42, 0, R + .34), .22)


# ---------- Moinho ----------
HUB = (0, 4.72, 1.42)  # eixo das pás


def windmill():
    p, top = model('Windmill', 4), 4.2
    R = curve([(0, 1.5), (.25, 1.22), (1, .86)])
    n, wide = len(PIECES), lambda y: R(y / top)
    for name, y0, y1, rows, tint, tile in (('torre-pedra', 0, 1.15, 3, 'stone', ROCK), ('torre', 1.15, top, 6, 'roof', SHAKE)):
        def wall(u, v, y0=y0, y1=y1):
            y, a = mix(y0, y1, v), u * TAU + TAU / 16
            return wide(y) * np.sin(a) / math.cos(math.pi / 8), y, wide(y) * np.cos(a) / math.cos(math.pi / 8)
        grid(name, wall, 8, rows, p, None, kind='tile', tile=tile, tint=tint, sharp=30)
    colored(n, '#c3b5a9', 'stone')
    colored(n, '#f4dcb8', 'roof')
    belt = float(wide(1.15)) / math.cos(math.pi / 8)
    lathe('faixa', p, (0, 1.08, 0), [(belt, 0), (belt + .1, .03), (belt + .1, .13), (belt - .02, .16)], wood('#a8703f', 1), 8, turn=TAU / 16, sharp=25, dense=.6)
    # Chapéu de telhas e a viga do eixo.
    lathe('chapeu', p, (0, top - .02, 0), [(.8, 0), (1.14, -.05), (1.17, .0), (1.02, .34), (.78, .72), (.42, 1.08), (.1, 1.28), (0, 1.3)], shingles('#e2775c', 7, 20), 16, sharp=50, dense=1)
    lathe('chapeu-bola', p, (0, top + 1.22, 0), [(.05, 0), (.1, .08), (.04, .16), (.06, .22), (0, .34)], BRASS, 8)
    tube('eixo', [(0, HUB[1], .5), (0, HUB[1], 1.0), (0, HUB[1], HUB[2] - .04)], .11, p, wood('#8a5a3c', 2), sides=8, up=(1, 0, 0))
    # Porta, janelas e sacos de farinha.
    z = float(wide(.8))
    block('porta-vao', (0, .82, z - .06), (.9, 1.64, .5), p, masonry('#c3b5a9'), axis=1)
    board('porta', p, -.32, .32, .02, 1.5, z + .2, paint=wood('#5fa39a', 1, planks=.125, across=0))
    for s in (1, -1): block('porta-batente', (s * .36, .78, z + .2), (.09, 1.56, .07), p, CREAM, axis=1, dup='porta-batente')
    block('porta-verga', (0, 1.56, z + .2), (.9, .11, .1), p, FLAT)
    stud('macaneta', (.22, .8, z + .22), (0, 0, 1), .035, p, BRASS, h=1, sides=8)
    block('degrau', (0, .04, z + .42), (.95, .08, .5), p, flags('#c3b8ae'))
    for a, y in ((0, 2.45), (90, 2.0), (-90, 2.9), (180, 2.2)):
        with turned(a, *spin(a, (0, 0, float(wide(y)) - .01))): opening(p, .2, y, y + .46, .12, .03, CREAM, width=.07, deep=.12, cross=(1, 1), curtain='#ffe3a6', name='janela')
    for x, d, q in ((.74, .34, .24), (1.04, .06, .2)): farm_things.sack(p, (x, 0, z + d), q)
    arm(p, (-.66, 1.62, z - .1), .3)
    # Pás: ficam separadas para girar.
    p = model('WindmillSails')
    stud('cubo', (0, 0, 0), (0, 0, 1), .19, p, wood('#8a5a3c', 1), h=.9, sides=10)

    def sail(s):
        col = rgb('#fff6e6') * (1 + .06 * noise(s.p, 9) + .05 * noise(s.p, 60))[:, None]
        near = lambda q, n, size: np.abs(q * n - np.round(q * n)) / n * size
        d = np.minimum(near(s.u, 3, .5), near(s.v, 6, 1.55))
        col = blend(col, rgb('#e8607c'), smooth(.076, .068, np.abs(s.v - .917)))
        return shaded(s, blend(col, rgb('#b98552'), smooth(.02, .014, d)), .6), np.zeros(len(col))
    for k in range(4):
        n, c, q = len(PIECES), math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
        sweep('pa-viga', [(0, .1, .06), (0, 1.0, .06), (0, 2.08, .06)], (0, 0, 1), np.array([.1, .08, .055]), .06, p, wood('#8a5a3c', 1), ch=.009, dup='pa-viga')
        grid('pa-pano', lambda u, v: (mix(.0, .52, u), mix(.46, 2.04, v), .075 + .07 * u * u), 2, 3, p, sail, closed=False, solid=.018, inner=1, dup='pa-pano')
        for piece in PIECES[n:]:
            x, y, w = (piece['verts'] - elo_kit.STAGE).T
            piece['verts'] = np.stack([x * c + y * q, y * c - x * q, w], 1) + elo_kit.STAGE


# ---------- Caixa d'água ----------
def tower():
    p, foot, head, top, R = model('WaterTower', 3), 1.12, .74, 2.75, .95
    h = lambda y: mix(foot, head, y / top)
    for x in (1, -1):
        for z in (1, -1):
            sweep('perna', [(x * foot, 0, z * foot), (x * head, top, z * head)], (x, 0, z), .15, .15, p, wood('#8a5a3c', 1), dup='perna')
            block('sapata', (x * foot, .06, z * foot), (.34, .16, .34), p, plain('#b3a9a6'), dup='sapata')
    for a in (0, 90, 180, 270):
        with turned(a):
            for y0, y1 in ((.25, 1.3), (1.4, 2.5)):
                for s in (1, -1): sweep('travessa', [(-s * h(y0), y0, h(y0) + .06 + .025 * s), (s * h(y1), y1, h(y1) + .06 + .025 * s)], (0, 0, 1), .07, .045, p, SIDE, dup=f'travessa{y0}')
            block('cinta', (0, 1.35, h(1.35) + .06), (2 * h(1.35) + .16, .1, .07), p, SIDE, dup='cinta')
    lathe('plataforma', p, (0, top - .04, 0), [(0, 0), (1.16, 0), (1.16, .1), (.8, .1)], wood('#c08a55', 0, planks=.16, across=2), 16, sharp=30)
    h0, h1, q = top + .06, top + 1.4, curve([(0, .93), (.5, 1.0), (1, .93)])
    lathe('tanque', p, (0, h0, 0), [(R * float(q(v)), (h1 - h0) * v) for v in np.linspace(0, 1, 6)], stave('#c08a55', 24), 20, sharp=60)
    for v in (.12, .5, .88): hoop(p, (0, mix(h0, h1, v), 0), R * float(q(v)) + .015, .07, STEEL, 20, 'aro-caixa')
    lathe('telhado', p, (0, h1 - .03, 0), [(.86, -.02), (1.15, -.06), (1.18, -.02), (.82, .34), (.4, .66), (.1, .82), (0, .84)], shingles('#5fa39a', 6, 20), 18, sharp=50)
    lathe('telhado-bola', p, (0, h1 + .76, 0), [(.05, 0), (.09, .07), (.04, .14), (0, .28)], BRASS, 8)
    mark(p, lambda a: (np.sin(a) * np.abs(np.sin(a / 2)) ** 1.2 * .9, np.cos(a)), (0, mix(h0, h1, .7), R + .01), .17, .05, plain('#4fb3e0', light=.4))
    # Cano com registro e balde; escada do lado.
    tube('cano', [(0, top, 0), (0, 1.2, 0), (0, .62, .05), (0, .5, .3), (0, .5, .62), (0, .36, .7)], .05, p, plain('#5d7690', light=.4), sides=8, up=(1, 0, 0))
    stud('registro', (0, .57, .48), (0, 1, 0), .1, p, plain('#d9534f', light=.3), h=.4, sides=8)
    farm_things.bucket(p, (0, 0, .72), .14)
    with turned(90):
        for s in (1, -1): sweep('escada', [(s * .16, .05, 1.36), (s * .16, top + .1, 1.06)], (0, 0, 1), .045, .055, p, OAK, dup='escada')
        for k in range(8): block('escada-degrau', (0, .3 + k * .32, mix(1.36, 1.06, (.25 + k * .32) / (top + .05))), (.34, .04, .04), p, OAK, dup='degrau', dense=.6)


# ---------- Celeiro aberto, com o trator ----------
def open_barn():
    p, W, D, HONEY = model('OpenBarn', 5), 4.3, 3.3, '#d79a5b'
    r, z, inner = Roof(D / 2 + .4, 2.15, 1.15, flare=.12), D / 2, .06
    high = lambda a: r.height(np.abs(a)) - .04
    for a, d in ((0, -z + inner), (180, z)): board('tras', p, -W / 2, W / 2, 0, 2.3, d, angle=a, color=HONEY)
    for a in (90, -90):
        for d in (W / 2, -W / 2 + inner): board('oitao', p, -z, z, 2.2, high, d, angle=a, color=HONEY, cols=12)
    for a, d in ((-90, W / 2), (90, -W / 2 + inner)): board('lado', p, -z, z, 0, 2.3, d, angle=a, color=HONEY)
    two_slopes(p, r, W / 2 + .32, '#8f9d62', '#7b8a50', along=90, cols=5)
    for x, q in ((-W / 2 + .05, z - .05), (0, z - .05), (W / 2 - .05, z - .05), (-W / 2 + .05, -z + .08), (W / 2 - .05, -z + .08)):
        block('poste', (x, 1.09, q), (.17, 2.18, .17), p, OAK, axis=1, dense=.7, dup='poste')
        for s in (1, -1):
            if q > 0 and abs(x + s * .4) < W / 2: sweep('mao-francesa', [(x + s * .06, 1.6, q), (x + s * .5, 2.06, q)], (0, 0, 1), .09, .1, p, SIDE, dup='mao')
    block('viga', (0, 2.12, z - .05), (W + .2, .16, .15), p, SIDE, dense=.7)
    block('viga-lado', (W / 2 - .05, 2.11, 0), (.14, .15, D), p, wood('#a8703f', 2), axis=2, dense=.7)
    grid('piso', lambda u, v: (mix(-W / 2, W / 2, u), np.full_like(u, .02), mix(z, -z, v)), 4, 3, p, flags('#b59a7c', .5, '#8a6f55'), closed=False, dense=.5)
    # Ferramentas na parede, feno, barril, saco, lampião e o trator.
    block('cabideiro', (-.55, 1.62, -z + .12), (1.5, .08, .06), p, SIDE)
    for k, kind in enumerate(('pa', 'ancinho', 'enxada')): farm_things.tool(p, kind, (-1.05 + k * .5, .52, -z + .19))
    for x, y, d, a in ((1.5, 0, -1.15, 0), (1.5, .4, -1.18, .12), (1.45, 0, -.62, -.06)): farm_things.block_hay(p, (x, y, d), a)
    barrel(p, (-1.75, 0, -1.2), .25, .62)
    farm_things.sack(p, (-1.72, 0, -.55), .24)
    lantern(p, (-1.05, 2.05, z - .05), 1.15, .1)
    mark(p, heart, (0, 2.12, z + .03), .09, .03, plain('#e8607c'))
    with turned(16, .12, .02, .12): farm_things.tractor(p)


# ---------- Poço ----------
def well():
    p, R = model('Well', 2), .58
    r = np.random.default_rng(2)
    for row in range(4):
        for k in range(11):
            a, tone = (k + .5 * (row % 2)) / 11 * TAU, ('#b5adb0', '#a59da6', '#c2b6ac', '#9d98a5')[int(r.integers(4))]
            x, _, z = spin(math.degrees(a), (0, 0, R + r.uniform(-.015, .02)))
            block('pedra', (x, .09 + row * .175, z), (.34, .17, .2), p, plain(tone, light=.25), spin=a, ch=.045, dense=.6, dup=f'{tone}{k % 3}')
    lathe('borda', p, (0, .72, 0), [(R - .16, 0), (R + .13, 0), (R + .14, .05), (R + .1, .09), (R - .12, .09), (R - .15, .05), (R - .15, -.3)], flags('#c3b9b4', .3), 16, sharp=45)

    def water(s):
        return blend(np.repeat(rgb('#2f8fb8')[None], len(s.x), 0), rgb('#8fdcf0'), .7 * smooth(.3, .8, noise(s.p, 7))), np.zeros(len(s.x))
    grid('agua', lambda u, v: (.5 * (1 - v) * np.sin(u * TAU), np.full_like(u, .5), .5 * (1 - v) * np.cos(u * TAU)), 14, 1, p, water)
    for s in (1, -1):
        block('poste', (s * .6, 1.15, 0), (.12, 1.5, .12), p, OAK, axis=1, dup='poste')
        sweep('mao-francesa', [(s * .58, 1.55, 0), (s * .36, 1.82, 0)], (0, 0, 1), .07, .07, p, OAK, dup='mao')
    tube('sarilho', [(-.66, 1.42, 0), (0, 1.42, 0), (.72, 1.42, 0)], .055, p, wood('#c08a55', 0), sides=8, up=(0, 0, 1))
    tube('manivela', [(.72, 1.42, 0), (.8, 1.42, 0), (.8, 1.26, .08), (.92, 1.26, .08)], .018, p, IRON, sides=5, up=(.2, .3, 1))
    tube('corda-volta', [(-.14, 1.42, 0), (0, 1.42, 0), (.14, 1.42, 0)], .07, p, stripes('#d9b77c', '#b8935a', .028), sides=8, up=(0, 0, 1))
    tube('corda', [(0, 1.42, .07), (0, 1.2, .08), (0, 1.06, .08)], .014, p, ROPE, sides=5, up=(1, 0, 0))
    farm_things.bucket(p, (0, .78, .08), .12)
    g = Roof(.62, 1.68, .56, flare=.2)
    two_slopes(p, g, .86, '#e2775c', '#c95f47', along=90, wide=.05, high=.11, cols=2, under=.05)
    for a in (90, -90):
        with turned(a, math.copysign(.62, a), 0, 0):
            board('oitao', p, -.5, .5, 1.74, lambda q: np.maximum(g.height(np.abs(q)) - .04, 1.745), 0, paint=wood('#c08a55', 1, planks=.12, across=2), cols=8)
            mark(p, heart, (0, 1.93, 0), .07, .03, plain('#e8607c'))
    flowers(p, -.25, .2, .05, R + .24, 4, 7, (0, 2, 1), .6)
    bushes(p, [(-.74, .35)])


# ---------- Azulejos ----------
def barnboard(px=220, w=2.4, h=2.4, n=14):
    """Tábuas em pé, pintadas e um pouco gastas, com pregos."""
    x, y = tiles.field(w, h, px)
    step = w / n
    i = np.floor(x / step)
    f = x - i * step
    tone = .93 + .13 * tiles.rand(i % n, 3) + .05 * tiles.wrap_noise(x, y, w, h, 100, 4, 1) + .04 * tiles.wrap_noise(x, y, w, h, 9, 7, 2)
    worn = smooth(.42, .8, tiles.wrap_noise(x, y, w, h, 46, 6, 5) * .7 + tiles.wrap_noise(x, y, w, h, 7, 5, 6) * .5)
    rel = .012 * np.clip((np.minimum(f, step - f) - .003) / .009, 0, 1) + .0012 * tiles.wrap_noise(x, y, w, h, 90, 5, 4)
    for yy in (.3, 1.2, 2.1): tone = tone * (1 - .55 * smooth(.011, .005, np.hypot(np.abs(f - step / 2) - step * .28, y - yy)))
    return blend(tiles.paint(tone, rel, px, (.44, .34, .42)), np.array([.80, .70, .60]) * tone[..., None], .4 * worn)


def rubble(px=200, w=2.4, h=1.8):
    """Muro de pedras arredondadas."""
    x, y = tiles.field(w, h, px)
    rel, tone = tiles.stones(x, y, w, ((.2, 8), (.17, 9), (.21, 7), (.18, 9), (.2, 8), (.17, 9), (.21, 7), (.18, 8), (.28, 6)), 5)
    warm = tiles.wrap_noise(x, y, w, h, 7, 6, 12)[..., None] * np.array([.07, .01, -.06])
    return tiles.paint(tone * (1 + .07 * tiles.wrap_noise(x, y, w, h, 34, 28, 13)), rel, px, (.4, .36, .46)) * (1 + warm)


if __name__ == '__main__':
    name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    only = os.environ.get('ELO_ONLY')
    for make in (barn, shop, coop, silo, windmill, tower, open_barn, well, *farm_things.ALL):
        if not only or make.__name__ in only.split(','): make()
    used = sorted({p['tint'] for p in PIECES if p['kind'] == 'tile'})
    for tile in used:
        img = dict(roof=lambda: tiles.shakes(grain=.08, jitter=.04)[0][..., :3], wall=barnboard, stone=rubble)[tile]()
        elo_kit.save_image(f'{out}-{tile}.png', np.concatenate([np.clip(img, 0, 1), np.ones((*img.shape[:2], 1))], 2).astype(np.float32))
    # Construção grande se vê de longe: leva menos textura que o que fica perto da câmera.
    big = dict(Barn=.75, Shop=1.0, Silo=.65, Windmill=.75, WindmillSails=.7, WaterTower=.6, OpenBarn=.75, Well=1.0, ChickenCoop=1.0)
    plain_ = dict.fromkeys(('balcao', 'balcao-pe', 'porta-vao', 'alicerce', 'alicerce-topo', 'testeira', 'prateleira', 'chassi', 'telhado-forro', 'plataforma', 'armario', 'porta-batente', 'quadro'), .5)
    plain_.update(dict.fromkeys(('chapeu', 'degraus', 'telhado', 'cupula', 'tanque', 'tampo', 'balcao-tampo', 'cipo', 'fardo', 'vao', 'palheiro', 'tampa', 'porta', 'ninho-tampa'), .7))
    for p in PIECES:
        k = big.get(p['part'], 1.5) * plain_.get(p['name'], 1)
        p['charts'] = [(a * k, b * k) for a, b in p['charts']]
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest), extras=dict(tiles=used, hub=HUB))
