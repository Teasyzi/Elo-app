# Recanto do Elo: objetos da fazenda, dos postes às máquinas (entram no farm.glb, ver farm.py).
#
# As medidas seguem o que o jogo já usava em código: quem encosta, senta, abre ou lê a placa continua no mesmo lugar.
# Partes que o jogo gira ou desliza têm o zero no eixo: Coin, MailFlag, BatedeiraSpin, QueijeiraSpin, TearSlide, SprinklerHead.
import math

import numpy as np

import tiles
from elo_kit import TAU, blend, block, curve, grid, heart, mix, noise, rgb, smooth, stud, sweep, tube
from farm_kit import (BRASS, CORN, CREAM, DARK, IRON, OAK, ROPE, STEEL, ball, barrel, bin_, carrot, cloth, flags, hay, hoop, lamp, lantern, lathe, mark, model, pile, plain,
                      pumpkin, shaded, slats, spin, stripes, turned, wood)
from houses import flowers, masonry

PINK, ROSE, LEAF, STONE = plain('#f28bb0', light=.25), plain('#e8607c', light=.3), plain('#5f9a45', light=.5), plain('#b8b0b4', light=.25)
FLAT, SIDE, DEEP = wood('#fff0da', 0, grain=.07), wood('#a8703f', 0), wood('#8a5a3c', 1)


# ---------- Pedaços que outras construções também usam ----------
def bale(part, at, r=.32, long=.5):
    """Fardo redondo deitado de lado, com a espiral na ponta."""
    x, y, z = at

    def roll(s):
        q, a = np.hypot(s.y - y - r, s.z - z), np.arctan2(s.y - y - r, s.z - z)
        col, face = hay()(s)[0], np.abs(s.n[:, 0]) > .7
        ring = np.sin((q / r * 5 + a / TAU) * TAU)
        col = np.where(face[:, None], blend(col, col * .5, .7 * smooth(.3, .9, ring)), col)
        return blend(col, rgb('#f6efe0'), ~face * smooth(.03, .02, np.abs(np.abs(s.x - x) - long * .22)) * .9), np.zeros(len(col))
    tube('fardo', [(x - long / 2, y + r, z), (x - long / 2 + .04, y + r, z), (x + long / 2 - .04, y + r, z), (x + long / 2, y + r, z)], lambda t: r * (.9 if t in (0, 1) else 1), part, roll, sides=14, up=(0, 0, 1), sharp=50)


def block_hay(part, at, turn=0, size=(.8, .4, .5)):
    """Fardo quadrado com dois cordões."""
    x, y, z = at
    block('fardo', (x, y + size[1] / 2, z), size, part, hay(), spin=turn, ch=.04, dup='fardo-quadrado')
    for k in (-.22, .22):
        dx, _, dz = spin(math.degrees(turn), (k, 0, 0))
        block('fardo-cordao', (x + dx, y + size[1] / 2, z + dz), (.025, size[1] + .02, size[2] + .02), part, ROPE, spin=turn, ch=.004, dense=.4, dup='fardo-cordao')


def sack(part, at, r=.22):
    """Saco de pano amarrado em cima."""
    lathe('saco', part, at, [(r * .7, 0), (r, r * .35), (r * 1.04, r * .9), (r * .86, r * 1.6), (r * .34, r * 2.0), (r * .42, r * 2.25), (r * .3, r * 2.3), (0, r * 2.1)], cloth('#dcc39a'), 12, sharp=70, dup='saco')
    hoop(part, (at[0], at[1] + r * 2.0, at[2]), r * .35, .03, ROSE, 8, 'saco-laco')


def bucket(part, at, r=.13):
    x, y, z = at
    lathe('balde', part, at, [(r * .74, 0), (r, r * 1.7), (r * .88, r * 1.7), (r * .8, r * 1.2), (0, r * 1.2)], plain('#8fb3c9', light=.35), 12, sharp=40, dup=f'balde{r}')
    hoop(part, (x, y + r * 1.3, z), r * .96, .03, STEEL, 12, f'balde-aro{r}')
    tube('balde-alca', [(x - r, y + r * 1.6, z), (x - r * .7, y + r * 2.5, z), (x, y + r * 2.8, z), (x + r * .7, y + r * 2.5, z), (x + r, y + r * 1.6, z)], .012, part, IRON, sides=4, up=(0, 0, 1), dup=f'balde-alca{r}')


def tool(part, kind, at, lean=.0):
    """Ferramenta de cabo, encostada na parede de trás."""
    x, y, z = at
    tube('cabo', [(x, y, z), (x + lean, y + .6, z), (x + lean * 2, y + 1.18, z)], .022, part, wood('#c79a63', 1), sides=6, up=(0, 0, 1), dup='cabo')
    if kind == 'pa': grid('pa', lambda u, v: (x + mix(-.12, .12, u) * (.35 + .65 * np.sin(np.clip(v * 1.25 + .1, 0, 1) * np.pi / 2)), y + .04 - .34 * (1 - v), z + .03 * np.cos(mix(-1, 1, u) * 1.5)), 4, 4, part, STEEL, closed=False, solid=.015)
    elif kind == 'ancinho':
        block('ancinho', (x, y, z), (.4, .045, .045), part, SIDE)
        for k in range(6): block('dente', (x - .17 + k * .068, y - .07, z + .01), (.02, .13, .02), part, IRON, axis=1, dense=.4, dup='dente')
    else: grid('enxada', lambda u, v: (x + mix(-.11, .11, u), y - .02 - .2 * (1 - v), z + .05 - .05 * v), 1, 1, part, STEEL, closed=False, solid=.016)


def wheel(part, at, r, wide, rim='#f4c84e', tyre='#3b3d4a', tread=12):
    x, y, z = at

    def rubber(s):
        q, a = np.hypot(s.y - y, s.z - z) / r, np.arctan2(s.y - y, s.z - z)
        col = np.repeat(rgb(tyre)[None], len(q), 0) * (1 + .6 * smooth(.2, .5, np.sin(a * tread + 4 * np.sign(s.x - x) * (s.x - x) / wide)) * (q > .93))[:, None]
        col = np.where((q < .62)[:, None], rgb(rim) * (1.0 - .35 * smooth(.5, .6, q) + .12 * np.cos(a * 5) * (q > .25))[:, None], col)
        return shaded(s, np.where((q < .16)[:, None], rgb('#d9534f'), col)), np.zeros(len(q))
    w = wide / 2
    tube('roda', [(x - w, y, z), (x - w * .7, y, z), (x + w * .7, y, z), (x + w, y, z)], lambda t: r * (.9 if t in (0, 1) else 1), part, rubber, sides=18, up=(0, 0, 1), sharp=40, dup=f'roda{r}')


def tractor(p):
    """Trator pequeno, de frente para +Z."""
    red, dark = plain('#d9483b', light=.35), plain('#4a4d5c', light=.3)
    for s in (1, -1):
        wheel(p, (s * .5, .46, -.5), .46, .24)
        wheel(p, (s * .42, .27, .68), .27, .17, tread=9)
        grid('paralama', lambda u, v, s=s: (s * .5 + mix(-.16, .16, u), .46 + .54 * np.sin(mix(.3, 2.75, v)), -.5 + .54 * np.cos(mix(.3, 2.75, v))), 1, 7, p, red, closed=False, solid=.03)
        stud('farol', (s * .2, .74, 1.0), (0, 0, 1), .075, p, lamp, h=.5, sides=10, kind='glass')
    block('chassi', (0, .42, .1), (.5, .2, 1.5), p, dark, axis=2)
    block('capo', (0, .68, .46), (.5, .42, 1.06), p, red, axis=2, ch=.08)
    grid('grade', lambda u, v: (mix(-.17, .17, u), mix(.5, .66, v), np.full_like(u, .996)), 1, 1, p, stripes('#4a4d5c', '#d9d3c7', .03, 1), closed=False)
    for s in (1, -1): block('faixa', (s * .252, .72, .46), (.01, .07, .9), p, plain('#fff0da'), axis=2, ch=.002, dup='faixa')
    block('assento', (0, .78, -.52), (.46, .1, .42), p, plain('#3f4250'), ch=.04)
    block('encosto', (0, .98, -.74), (.44, .36, .09), p, plain('#3f4250'), ch=.04)
    tube('volante-haste', [(0, .86, .0), (0, 1.0, -.08), (0, 1.12, -.16)], .022, p, IRON, sides=6, up=(1, 0, 0))
    a = np.linspace(0, TAU, 15)
    tube('volante', [(.17 * math.cos(k), 1.13 + .11 * math.sin(k), -.17 + .12 * math.sin(k)) for k in a], .02, p, plain('#3f4250'), sides=5, up=(0, -.7, .7))
    tube('escape', [(.17, .86, .62), (.17, 1.2, .62), (.17, 1.26, .6), (.17, 1.3, .55)], .035, p, STEEL, sides=8, up=(1, 0, 0))


def coin_mark(part, at, r, z_thick=.03):
    """Moeda com coração, de frente."""
    stud('moeda', at, (0, 0, 1), r, part, BRASS, h=z_thick / r * 2, sides=18)
    mark(part, heart, (at[0], at[1], at[2] + z_thick * 1.6), r * .5, .016, ROSE, 20)


# ---------- Estrada, lago e cercas ----------
def road():
    p = model('Lamp', 1)
    lathe('pe', p, (0, 0, 0), [(.15, 0), (.15, .06), (.1, .1), (.085, .3), (.11, .34), (.06, .4)], IRON, 10, sharp=30)
    tube('haste', [(0, .38, 0), (0, 1.2, 0), (0, 1.98, 0)], lambda t: .045 - .01 * t, p, IRON, sides=8, up=(0, 0, 1))
    for s in (1, -1): tube('voluta', [(0, 1.62, 0), (s * .12, 1.78, 0), (s * .2, 1.95, 0), (s * .13, 2.02, 0)], .016, p, IRON, sides=5, up=(0, 0, 1), dup='voluta')
    lantern(p, (0, 2.45, 0), 1.65, 0)
    lathe('ponta', p, (0, 2.44, 0), [(.03, 0), (.055, .05), (.02, .1), (0, .16)], IRON, 8)
    with turned(0, 0, 0, .05): mark(p, heart, (0, 1.5, 0), .075, .02, ROSE)
    p = model('LakeBench', 1.4)
    for k in range(3): block('assento', (0, .425, -.12 + k * .145), (1.44, .06, .13), p, wood('#c08a55', 0), dup='assento')
    for k in range(2): sweep('encosto', [(-.72, .64 + k * .17, -.25 - k * .03), (.72, .64 + k * .17, -.25 - k * .03)], (0, 1, -.15), .05, .13, p, wood('#c08a55', 0), dup='encosto')
    for s in (1, -1):
        sweep('lado', [(s * .62, 0, -.18), (s * .62, .42, -.22), (s * .62, .94, -.31)], (0, 0, 1), .07, .09, p, OAK, dup='lado')
        sweep('perna', [(s * .62, 0, .22), (s * .62, .4, .18)], (0, 0, 1), .07, .08, p, OAK, dup='perna')
        sweep('braco', [(s * .64, .66, -.26), (s * .64, .68, .0), (s * .64, .64, .22)], (0, 1, 0), .09, .05, p, OAK, dup='braco')
        block('braco-pe', (s * .63, .52, .18), (.05, .24, .05), p, OAK, axis=1, dup='braco-pe')
    with turned(0, 0, 0, -.22): mark(p, heart, (0, .82, 0), .09, .03, ROSE)
    p = model('Pier', 2)
    r = np.random.default_rng(6)
    for k in range(11): block('tabua', (-1.14 + k * .228, .13 + r.uniform(-.008, .008), r.uniform(-.025, .025)), (.21, .05, .98), p, wood(('#b98450', '#c08a55', '#ad7a49')[k % 3], 2), axis=2, spin=r.uniform(-.02, .02), dup=f'tabua{k % 3}')
    for z in (.34, -.34): block('longarina', (0, .07, z), (2.36, .08, .09), p, SIDE, dup='longarina')
    for x in (-1.1, 0, 1.1):
        for s in (1, -1):
            high = .5 if x else .3
            lathe('estaca', p, (x, -.5, s * .46), [(.075, 0), (.075, .5 + high - .04), (.05, .5 + high), (0, .5 + high + .01)], DEEP, 8, sharp=50, dup=f'estaca{high}')
            if x: hoop(p, (x, high - .1, s * .46), .085, .07, ROPE, 8, 'estaca-corda')
    for s in (1, -1): tube('corda', [(-1.1, .4, s * .46), (-.5, .27, s * .47), (0, .24, s * .47), (.5, .27, s * .47), (1.1, .4, s * .46)], .016, p, ROPE, sides=5, up=(0, 0, 1), dup='corda')
    p = model('Rowboat')

    def hull(u, v):
        t, a = mix(-1, 1, u), mix(-1.62, 1.62, v)
        wide, high = .42 * (1 - np.abs(t) ** 2.6), .34 + .1 * t * t
        return t * .98, high - (high - .02 - .1 * np.abs(t) ** 4) * np.maximum(np.cos(a), 0) ** .7, wide * np.sin(np.clip(a, -np.pi / 2, np.pi / 2))

    def planks(s):
        col = np.where((s.y > .3)[:, None], rgb('#fff0da'), rgb('#5fb0b5')) * (1 + .1 * noise(s.p, (4, 50, 50)))[:, None]
        return shaded(s, blend(col, col * .5, smooth(.012, .004, np.abs(s.y / .1 - np.round(s.y / .1)) * .1))), np.zeros(len(col))
    grid('casco', hull, 12, 8, p, planks, closed=False, solid=.03, inner=.8, sharp=60)
    for x in (-.35, .3): block('banco', (x, .27, 0), (.2, .04, .68), p, wood('#c08a55', 2), axis=2, dup='banco')
    for s in (1, -1): tube('remo', [(-.75, .37, s * .12), (0, .325, s * .2), (.62, .37, s * .12)], .02, p, wood('#d3a36a', 0), sides=5, up=(0, 1, 0), dup='remo')


def fences():
    p = model('FencePost')
    lathe('estaca', p, (0, 0, 0), [(.066, 0), (.06, .3), (.058, .62), (.03, .7), (0, .71)], wood('#b5814f', 1), 7, sharp=50)
    p = model('FenceRail')  # um metro para +X: o jogo estica até a próxima estaca
    for y, bend in ((.24, .012), (.48, -.01)): sweep('travessa', [(0, y, 0), (.5, y + bend, .006), (1, y, 0)], (0, 1, 0), .045, .075, p, wood('#cf9d67', 0), dup='travessa')
    p = model('Sign')
    for s in (1, -1):
        lathe('poste', p, (s * .5, 0, 0), [(.055, 0), (.05, 1.4), (.02, 1.47), (0, 1.475)], OAK, 7, sharp=50, dup='poste')
        for k in range(2): ball('moita', (s * .5 + .07 * (k - .5), .06, .06), .08, p, LEAF, dense=.4, dup='moita')
    for k, (dx, w) in enumerate(((.01, 1.3), (-.015, 1.34), (.012, 1.28))): block('tabua', (dx, .845 + k * .205, .035), (w, .198, .05), p, wood(('#f3ddb6', '#f7e5c4', '#f0d8ae')[k], 0, grain=.1), ch=.012, dup=f'tabua{k}')
    sweep('telhadinho', [(-.76, 1.44, .04), (0, 1.5, .04), (.76, 1.44, .04)], (0, 1, 0), .2, .05, p, wood('#e2775c', 0))
    for s in (1, -1):
        for y in (.845, 1.255): stud('prego', (s * .5, y, .06), (0, 0, 1), .018, p, IRON, h=.8, sides=6, dup='prego')
    p = model('Stake')
    lathe('estaca', p, (0, 0, 0), [(.045, 0), (.042, .52), (.04, .68), (.015, .76), (0, .765)], lambda s: (np.where((np.abs(s.y - .6) < .06)[:, None], rgb('#fff0da'), wood('#c08a55', 1)(s)[0]), np.zeros(len(s.x))), 6, sharp=50)
    p = model('StakeRope')  # um metro de corda com bandeirinha
    path = [(t, .6 - .28 * t * (1 - t), 0) for t in np.linspace(0, 1, 7)]
    tube('corda', path, .011, p, ROPE, sides=4, up=(0, 0, 1))
    for k, tone in ((.28, '#f28bb0'), (.72, '#ffe08a')):
        y = .6 - .28 * k * (1 - k)
        grid('bandeirinha', lambda u, v: (k + mix(-.07, .07, u) * v, y - .15 * (1 - v), np.zeros_like(u)), 1, 1, p, cloth(tone), closed=False, vs=[.02, 1], solid=.006, inner=1)


# ---------- Venda, câmbio, correio e portal ----------
def trade():
    p = model('SellBox', 1.4)
    bin_('caixote', p, (0, 0, 0), (.98, .56, .72), slats('#c08a55', .14), wall=.05, floor=.36)
    for x in (1, -1):
        for z in (1, -1): block('canto', (x * .47, .29, z * .34), (.09, .6, .09), p, OAK, axis=1, dup='canto')
    with turned(0, 0, .56, -.36, tilt=-62):
        block('tampa', (0, .03, .36), (1.04, .06, .78), p, wood('#a8703f', 0, planks=.13, across=2))
        for s in (1, -1): block('tampa-ripa', (s * .4, .07, .36), (.08, .03, .7), p, OAK, axis=2, dup='tampa-ripa')
    pile(p, 'tomato', -.4, -.14, -.2, .2, .5, 7, 2)
    pile(p, 'corn', -.06, .14, -.2, .2, .5, 5, 3)
    pile(p, 'cabbage', .22, .38, -.16, .16, .5, 3, 5)
    for x in (-.08, .06): carrot(p, (x, .6, .12), math.pi, 1.2, 1.1)
    coin_mark(p, (0, .28, .365), .15)

    p = model('Exchange', 2)
    awning, z = stripes('#f28bb0', '#fff4e6', .19), .0
    block('balcao', (0, .44, 0), (1.56, .88, .62), p, wood('#fbe7cf', 1, planks=.13, across=0, grain=.07), dense=.8)
    block('balcao-tampo', (0, .91, .02), (1.74, .08, .84), p, wood('#c98f58', 0), ch=.02)
    block('balcao-pe', (0, .05, .01), (1.64, .1, .68), p, SIDE)
    coin_mark(p, (0, .48, .315), .22, .035)
    for s in (1, -1):
        mark(p, heart, (s * .52, .48, .31), .1, .03, ROSE)
        for q in (-.28, .3): block('poste', (s * .78, 1.5, q), (.075, 1.24 if q < 0 else 1.1, .075), p, CREAM, axis=1, dup=f'poste{q}')
    x0, zf, zb = .98, .62, -.5
    grid('toldo', lambda u, v: (mix(-x0, x0, u), 2.0 + .34 * np.sin(v * np.pi / 2), mix(zf, zb, v)), 10, 4, p, awning, closed=False, solid=.02, inner=.4)
    grid('babado', lambda u, v: (mix(-x0, x0, u), 2.005 - (1 - v) * (.1 + .07 * np.abs(np.sin(u * np.pi * 10))), np.full_like(u, zf + .003)), 40, 1, p, awning, closed=False, solid=.015, inner=.4)
    for k, (x, n) in enumerate(((-.5, 4), (-.36, 2), (.44, 3))):
        for i in range(n): stud('moeda', (x, .955 + i * .022, .16 - .05 * (k % 2)), (0, 1, 0), .058, p, BRASS, h=.35, sides=12, dup='moeda-pilha')
    ball('cofre', (.1, 1.07, .06), .13, p, PINK)
    for s in (1, -1):
        stud('cofre-orelha', (.1 + s * .07, 1.19, .09), (s * .3, 1, .3), .04, p, ROSE, h=.8, sides=6, dup='orelha')
        ball('cofre-olho', (.1 + s * .05, 1.1, .175), .014, p, plain('#3b2a30'), dense=.6, dup='olho')
    stud('cofre-focinho', (.1, 1.06, .18), (0, 0, 1), .046, p, ROSE, h=.7, sides=10)
    lantern(p, (-.78, 2.0, .42), .95, .08)
    flowers(p, .62, .82, .95, .2, 3, 5, (0, 2, 3), .6)

    p = model('Coin')
    lathe_ = [(-.04, .25), (-.03, .28), (.03, .28), (.04, .25)]
    tube('moeda', [(0, 0, q) for q, _ in lathe_], lambda t: lathe_[round(t * 3)][1], p, BRASS, sides=22, up=(0, 1, 0), sharp=40)
    for a in (0, 180):
        with turned(a): hoop_ = stud('moeda-miolo', (0, 0, .036), (0, 0, 1), .21, p, plain('#f6cb55', light=.3), h=.04, sides=20, dup='miolo'); mark(p, heart, (0, 0, .045), .12, .03, ROSE, 24)


def post():
    p = model('Mailbox', 1)
    pink = lambda s: (shaded(s, rgb('#f07fa8') * (1 + .06 * noise(s.p, 8) + .2 * s.n[:, 1])[:, None]), np.zeros(len(s.x)))
    lathe('poste', p, (0, 0, 0), [(.07, 0), (.055, .1), (.055, .9)], OAK, 8, sharp=40)
    sweep('mao-francesa', [(0, .68, .04), (0, .9, .22)], (1, 0, 0), .05, .05, p, OAK)
    block('prateleira', (0, .92, 0), (.36, .05, .6), p, wood('#a8703f', 2), axis=2)
    arc = [(-.21, .95)] + [(.21 * math.cos(a) * -1, 1.17 + .21 * math.sin(a)) for a in np.linspace(0, np.pi, 9)] + [(.21, .95)]
    A = np.array(arc)
    ts = np.linspace(0, 1, len(A))
    grid('caixa', lambda u, v: (np.interp(u, ts, A[:, 0]), np.interp(u, ts, A[:, 1]), mix(.32, -.32, v)), 0, 1, p, pink, closed=False, us=ts, sharp=40)
    for s in (1, -1):
        with turned(0 if s > 0 else 180):
            grid('tampo', lambda u, v: (np.interp(u, ts, A[:, 0]) * np.where(v > .5, 1, 1), mix(.95, np.interp(u, ts, A[:, 1]), v), np.full_like(u, .315)), 0, 1, p, pink, closed=False, us=ts)
    front = [(x * .84, mix(.97, y, .9) if y > .96 else .975, .326) for x, y in arc]
    sweep('portinha', front, (0, 0, 1), .03, .03, p, plain('#fff0da'), ch=.006)
    mark(p, heart, (0, 1.17, .32), .085, .025, plain('#fff0da', light=.3))
    stud('puxador', (0, 1.31, .33), (0, 0, 1), .022, p, BRASS, h=1.2, sides=8)
    flowers(p, -.16, .16, .03, .06, 3, 7, (0, 1, 2), .6)
    p = model('MailFlag')
    block('haste', (0, .16, 0), (.022, .36, .03), p, CREAM, axis=1)
    block('bandeira', (0, .29, .085), (.02, .12, .17), p, ROSE, axis=2)
    stud('eixo', (.012, 0, 0), (1, 0, 0), .03, p, BRASS, h=.6, sides=8)
    p = model('NoteBoard', 1.2)
    cork = lambda s: (shaded(s, rgb('#d9a76c') * (1 + .16 * noise(s.p, 60) + .1 * noise(s.p, 22, 3))[:, None]), np.zeros(len(s.x)))
    for s in (1, -1): block('poste', (s * .5, .72, 0), (.09, 1.44, .09), p, OAK, axis=1, dup='poste')
    block('quadro', (0, 1.05, 0), (.96, .7, .056), p, cork)
    for s in (1, -1):
        block('moldura', (0, 1.05 + s * .35, .012), (1.02, .06, .08), p, SIDE, dup='moldura')
        sweep('telhadinho', [(0, 1.58, .03), (s * .66, 1.4, .03)], (0, 1, 0), .26, .045, p, wood('#e2775c', 0))
    mark(p, heart, (0, 1.5, .155), .06, .025, plain('#fff0da'))
    flowers(p, -.4, .1, .03, .1, 7, 8, (1, 2, 0), .6)


def portal():
    p, R, CY = model('Portal', 2), .95, 1.25
    lathe('degraus', p, (0, 0, 0), [(1.36, 0), (1.34, .13), (1.28, .17), (1.06, .17), (1.04, .27), (.98, .31), (0, .31)], flags('#cbbfc9', .38, '#7a6b86'), 26, sharp=35, dense=1)
    bark = wood('#a87850', 1, grain=.3)
    a = np.linspace(0, TAU, 49)
    for k in range(2):
        def vine(t, k=k):
            q = t * 9 + k * np.pi
            rr = R + .036 * np.cos(q)
            return np.stack([np.sin(t) * rr, CY - np.cos(t) * rr, .036 * np.sin(q)], -1)
        tube('cipo', vine(a), lambda t: .046 + .006 * math.sin(t * 40), p, bark, sides=7, up=(0, 0, 1), sharp=80)
    for s in (1, -1):
        for x, z, bend in ((.62, .02, .1), (.8, .22, .24), (.78, -.22, .24)): tube('raiz', [(s * .42, .45, 0), (s * (x - bend * .6), .42, z * .5), (s * x, .28, z)], lambda t: .075 - .04 * t, p, bark, sides=6, up=(.1, .2, 1), sharp=80)
        # Folhas e flores subindo pelo anel.
        r = np.random.default_rng(3)
        for k in range(13):
            t = s * (.62 + k * .125)
            c, f = np.array([math.sin(t), -math.cos(t), 0]), (1 if k % 3 else -1)
            at = np.array([0, CY, 0]) + c * (R + .07 + r.uniform(-.03, .05)) + (0, 0, f * .07)
            ball('folha', at, r.uniform(.05, .085), p, plain(('#5f9a45', '#7fb655')[k % 2], light=.5), dense=.4, dup=f'folha{k % 2}')
            if k % 2:
                at = at + (0, 0, f * .06)
                stud('flor', at, (c[0] * .4, c[1] * .4 + .2, f), .062, p, plain(('#fbb3cd', '#fff3d6', '#f07fa8')[k % 3], light=.3), h=.5, sides=7, dense=.7, dup=f'flor{k % 3}')
                stud('flor-miolo', at + (0, .004, f * .026), (c[0] * .4, c[1] * .4 + .2, f), .022, p, BRASS, h=.6, sides=5, dense=.6, dup='flor-miolo')


# ---------- Bichos: feno, cocho e latões ----------
def feed():
    bale(model('HayBale', 1), (0, 0, 0))
    block_hay(model('HayBlock', 1), (0, 0, 0))
    p = model('Trough', 1.4)
    bin_('cocho', p, (0, .12, 0), (1.5, .26, .46), wood('#a8703f', 0, planks=.13, across=1), wall=.045, floor=.17)
    for s in (1, -1): block('cocho-pe', (s * .6, .1, 0), (.1, .2, .56), p, OAK, axis=2, dup='cocho-pe')
    for k in range(5): ball('racao', (-.5 + k * .25, .27, .02 * (-1) ** k), .13, p, hay('#e3b04c'), dense=.5, dup='racao')
    p = model('MilkCan', .8)
    lathe('latao', p, (0, 0, 0), [(.15, 0), (.16, .04), (.16, .34), (.1, .44), (.1, .5), (.125, .52), (.125, .56), (.04, .6), (0, .6)], STEEL, 12, sharp=35)
    for s in (1, -1): tube('alca', [(s * .15, .34, 0), (s * .21, .4, 0), (s * .12, .47, 0)], .013, p, IRON, sides=4, up=(0, 0, 1), dup='alca')
    barrel(model('Barrel', .8), (0, 0, 0))
    p = model('FlowerTub', .8)
    barrel(p, (0, 0, 0), .3, .32, top=False)
    flowers(p, -.18, .18, .31, -.1, 2, 9, (0, 1, 3), .7)
    flowers(p, -.2, .2, .3, .08, 9, 9, (2, 4, 0), .7)
    p = model('CrateStack', 1)
    bin_('caixote', p, (-.27, 0, 0), (.5, .34, .42), slats('#c08a55', .115), dup='caixote')
    with turned(8, .3, 0, .03): bin_('caixote', p, (0, 0, 0), (.5, .34, .42), slats('#c08a55', .115), dup='caixote')
    with turned(-6, .0, .34, 0): bin_('caixote', p, (0, 0, 0), (.5, .34, .42), slats('#cf9d67', .115), dup='caixote'); pile(p, 'tomato', -.16, .16, -.12, .12, .33, 10, 3)
    pile(p, 'cabbage', -.42, -.34, -.1, .1, .32, 2, 4)
    pumpkin(p, (.62, 0, .3), .16, 1)
    p = model('Wheelbarrow', 1)
    wheel(p, (0, .17, .52), .17, .08, '#c08a55', '#4a4d5c')
    for s in (1, -1):
        sweep('braco', [(s * .06, .18, .52), (s * .2, .33, .05), (s * .25, .46, -.72)], (0, 1, 0), .045, .05, p, wood('#b5814f', 2), dup='braco')
        sweep('pe', [(s * .22, .36, -.16), (s * .24, .0, -.24)], (0, 0, 1), .045, .045, p, OAK, dup='pe')
    lathe('cacamba', p, (0, .34, .04), [(.42, 0), (.62, .26), (.57, .26), (.4, .06), (0, .06)], plain('#5fa39a', light=.3), 4, stretch=(.62, .78), turn=TAU / 8, sharp=30)
    for k, (x, z) in enumerate(((-.1, .12), (.1, -.06), (-.04, -.16))): pumpkin(p, (x, .42, z), .12, k)
    p = model('Scarecrow', 1)
    block('estaca', (0, .75, -.05), (.08, 1.5, .08), p, OAK, axis=1)
    sweep('bracos', [(-.66, 1.12, -.02), (0, 1.16, -.02), (.66, 1.12, -.02)], (0, 1, 0), .06, .06, p, SIDE)
    lathe('camisa', p, (0, .62, 0), [(.23, 0), (.2, .3), (.17, .52), (.08, .6)], stripes('#5f8fc4', '#8fb7dc', .07, 1), 10, stretch=(1, .72))
    for s in (1, -1):
        tube('manga', [(s * .1, 1.14, 0), (s * .34, 1.13, 0), (s * .52, 1.12, 0)], lambda t: .09 - .01 * t, p, stripes('#5f8fc4', '#8fb7dc', .07, 0), sides=8, up=(0, 0, 1), dup='manga')
        ball('palha-mao', (s * .58, 1.11, 0), .085, p, hay(), dense=.6, dup='palha-mao')
        tube('suspensorio', [(s * .13, .64, .165), (s * .12, .95, .15), (s * .09, 1.17, .07)], .018, p, ROSE, sides=4, up=(1, 0, 0), dup='suspensorio')
        ball('olho', (s * .06, 1.42, .155), .02, p, plain('#3b2a30'), dense=.8, dup='olho')
        stud('bochecha', (s * .1, 1.36, .135), (s * .5, 0, 1), .03, p, PINK, h=.2, sides=8, dup='bochecha')
    lathe('calca', p, (0, .42, 0), [(.16, 0), (.24, .05), (.24, .24)], cloth('#8a5a3c'), 10, stretch=(1, .72))
    for k in range(5): ball('palha-barra', (.17 * math.sin(k * 1.26), .44, .12 * math.cos(k * 1.26)), .07, p, hay(), dense=.4, dup='palha-barra')
    ball('cabeca', (0, 1.38, 0), .17, p, cloth('#ecd0a0'))
    tube('sorriso', [(-.06, 1.34, .16), (0, 1.315, .17), (.06, 1.34, .16)], .009, p, plain('#a8442f'), sides=4)
    lathe('chapeu', p, (0, 1.46, -.02), [(.3, 0), (.31, .02), (.17, .05), (.15, .16), (.08, .23), (0, .24)], hay('#e3b65a'), 14, sharp=50)
    hoop(p, (0, 1.54, -.02), .165, .04, ROSE, 12)


# ---------- Portão da vila ----------
def vila_gate():
    p, red = model('VilaGate', 3), plain('#cf4536', light=.25)
    for s in (1, -1):
        lathe('base', p, (s * 1.5, 0, 0), [(.3, 0), (.3, .18), (.24, .26), (.2, .26)], masonry('#b8b0b4', .13, .2), 10, sharp=35, dup='base')
        lathe('coluna', p, (s * 1.5, .2, 0), [(.155, 0), (.14, 1.4), (.135, 2.62)], red, 12, dup='coluna')
        for y in (.34, 2.5): hoop(p, (s * 1.5, y, 0), .16, .09, IRON, 12, 'aro')
        tube('corrente', [(s * .95, 2.86, 0), (s * .95, 2.62, 0)], .016, p, IRON, sides=4, up=(0, 0, 1), dup='corrente')
        # Lanternas de papel.
        lathe('lanterna', p, (s * 1.5, 1.98, .34), [(.05, 0), (.06, .02), (.115, .09), (.13, .17), (.115, .25), (.06, .32), (.05, .34), (0, .34)], lantern_paper, 12, kind='glass', dup='lanterna')
        block('lanterna-braco', (s * 1.5, 2.4, .2), (.035, .035, .34), p, IRON, axis=2, dup='lanterna-braco')
        tube('lanterna-fio', [(s * 1.5, 2.4, .34), (s * 1.5, 2.31, .34)], .01, p, IRON, sides=4, up=(0, 0, 1), dup='lanterna-fio')
        flowers(p, s * 1.5 - .2, s * 1.5 + .2, .04, .3, 3, 7, (0, 2, 0), .6)
    block('viga-baixo', (0, 2.72, 0), (3.5, .17, .17), p, red, dense=.7)
    X = np.linspace(-2.1, 2.1, 13)
    beam = lambda y: np.stack([X, y + .16 * np.abs(X / 2.1) ** 2.4, np.zeros(13)], 1)
    sweep('viga', beam(2.99), (0, 1, 0), .24, .2, p, red, dense=.7)
    sweep('viga-capa', beam(3.13), (0, 1, 0), .4, .09, p, wood('#4a4d5c', 0), dense=.7)
    block('placa', (0, 2.25, 0), (2.36, .74, .09), p, wood('#f7e5c4', 0, grain=.1), ch=.02, dense=.8)
    for s in (1, -1): block('placa-borda', (0, 2.25 + s * .38, 0), (2.46, .07, .13), p, SIDE, dup='placa-borda')
    for s in (1, -1): block('placa-lado', (s * 1.2, 2.25, 0), (.07, .8, .13), p, OAK, axis=1, dup='placa-lado')


def lantern_paper(s):
    ribs = np.abs(np.sin(s.y * 105))
    col = np.repeat(rgb('#ffb46b')[None], len(s.x), 0) * (.74 + .3 * ribs)[:, None]
    return np.where(((s.v < .16) | (s.v > .84))[:, None], rgb('#5b2a2a'), blend(col, rgb('#ffe9b8'), .5 * smooth(.5, 1, np.abs(s.n[:, 2])))), np.zeros(len(col))


# ---------- Oficina, bancada, aspersor e estufa ----------
def machines():
    p = model('WorkPad')
    for k in range(7): block('tabua', (-.57 + k * .19, .03, 0), (.18, .06, 1.12), p, wood(('#c9a06c', '#bf9460', '#d1aa78')[k % 3], 2), axis=2, ch=.01, dup=f'tabua{k % 3}')
    cream, mint = plain('#fbf1e2', light=.25), plain('#7fc4b4', light=.3)
    p = model('Batedeira', 1)
    block('armario', (0, .27, 0), (.78, .54, .56), p, wood('#7fc4b4', 1, planks=.195, across=0, grain=.06), dense=1)
    block('tampo', (0, .56, 0), (.86, .05, .64), p, wood('#d9a76c', 0), dense=1)
    for s in (1, -1): stud('puxador', (s * .07, .36, .285), (0, 0, 1), .022, p, BRASS, h=1, sides=8, dup='puxador')
    lathe('tigela', p, (0, .59, .07), [(.1, 0), (.12, .02), (.23, .13), (.25, .2), (.22, .2), (.17, .1), (0, .08)], plain('#e9f1f5', light=.35), 14, sharp=50)
    lathe('massa', p, (0, .72, .07), [(.2, 0), (.1, .02), (0, .03)], cream, 12)
    block('pescoco', (0, .84, -.2), (.14, .56, .15), p, PINK, axis=1, ch=.04)
    tube('cabeca', [(0, 1.16, -.3), (0, 1.17, -.1), (0, 1.16, .2)], lambda t: (.1, .125, .085)[round(t * 2)], p, PINK, sides=10, up=(1, 0, 0), sharp=60)
    mark(p, heart, (0, 1.16, .2), .05, .02, cream)
    with turned(90): stud('botao', (.06, 1.17, .115), (0, 0, 1), .03, p, BRASS, h=.8, sides=8)
    p = model('BatedeiraSpin')
    tube('eixo', [(0, .12, 0), (0, -.06, 0)], .018, p, STEEL, sides=6, up=(0, 0, 1))
    for k in range(3):
        with turned(k * 60): tube('fuet', [(.02, -.04, 0), (.085, -.14, 0), (.05, -.23, 0), (0, -.25, 0), (-.05, -.23, 0), (-.085, -.14, 0), (-.02, -.04, 0)], .008, p, STEEL, sides=4, up=(0, 0, 1), dup='fuet')
    p = model('Queijeira', 1)
    barrel(p, (0, 0, 0), .42, .8, '#c08a55')
    lathe('prensa', p, (0, .8, 0), [(.3, 0), (.36, .02), (.36, .06), (0, .07)], plain('#f4ead8'), 16, sharp=40)
    for s in (1, -1): sweep('arco', [(s * .44, .5, 0), (s * .44, 1.36, 0)], (0, 0, 1), .07, .07, p, OAK, dup='arco')
    block('arco-topo', (0, 1.38, 0), (1.0, .1, .11), p, SIDE)
    tube('fuso', [(0, 1.5, 0), (0, 1.2, 0), (0, 1.1, 0)], .03, p, STEEL, sides=8, up=(0, 0, 1))
    tube('fuso-cabo', [(-.16, 1.5, 0), (0, 1.5, 0), (.16, 1.5, 0)], .018, p, DARK, sides=6, up=(0, 0, 1))
    tube('torneira', [(0, .2, .4), (0, .2, .5), (0, .13, .52)], .025, p, BRASS, sides=6, up=(1, 0, 0))
    bucket(p, (0, 0, .52), .09)
    p = model('QueijeiraSpin')

    def cheese(s):
        holes = smooth(.35, .5, noise(s.p, 14, 3))
        rind = np.hypot(s.x, s.z) > .262
        col = np.where(rind[:, None] & (np.abs(s.n[:, 1]) < .5)[:, None], rgb('#f0a63c'), rgb('#ffdb6b'))
        return shaded(s, blend(col, rgb('#c98a2e'), .7 * holes)), np.zeros(len(col))
    a = np.linspace(.4, TAU - .4, 13)
    line = np.array([(0, 0)] + [(.27 * math.sin(k), .27 * math.cos(k)) for k in a] + [(0, 0)])
    ts = np.linspace(0, 1, len(line))
    grid('queijo', lambda u, v: (np.interp(u, ts, line[:, 0]), mix(-.08, .08, v), np.interp(u, ts, line[:, 1])), 0, 1, p, cheese, closed=False, us=ts, sharp=40)
    grid('queijo-topo', lambda u, v: (np.interp(u, ts, line[:, 0]) * (1 - v), np.full_like(u, .08), np.interp(u, ts, line[:, 1]) * (1 - v)), 0, 1, p, cheese, closed=False, us=ts)
    p = model('Tear', 1)
    for x in (1, -1):
        for z in (1, -1): block('pe', (x * .46, .58, z * .26), (.08, 1.16, .08), p, OAK, axis=1, dup='pe')
        block('lado', (x * .46, .46, 0), (.06, .08, .5), p, wood('#a8703f', 2), axis=2, dup='lado')
    for y, z in ((1.16, -.26), (1.16, .26), (.48, .28)): tube('rolo', [(-.52, y, z), (0, y, z), (.52, y, z)], .05, p, wood('#c08a55', 0), sides=8, up=(0, 0, 1), dup='rolo')

    def weave(s):
        k = np.floor((1 - s.v) * 16)
        tones = np.stack([rgb(c) for c in ('#f28bb0', '#fff0da', '#7fc4b4', '#f6cf4a')])
        zig = np.abs(((s.u * 12 + s.v * 8) % 1) - .5) < .12
        col = np.where(zig[:, None] & ((k % 4) == 0)[:, None], rgb('#e8607c'), tones[(k % 4).astype(int)])
        return shaded(s, col * (.92 + .14 * np.sin(s.u * 300))[:, None], .6), np.zeros(len(col))
    grid('tecido', lambda u, v: (mix(-.4, .4, u), mix(.5, 1.18, v), mix(.3, -.2, v)), 1, 2, p, weave, closed=False, solid=.012, inner=1)
    grid('fios', lambda u, v: (mix(-.4, .4, u), np.full_like(u, 1.2), mix(.24, -.24, v)), 1, 1, p, stripes('#fff6e6', '#d9b77c', .025), closed=False)
    bin_('cesto', p, (.0, 0, .0), (.5, .2, .3), slats('#cf9d67', .06))
    for k, tone in enumerate(('#f28bb0', '#7fc4b4', '#f6cf4a')): ball('novelo', (-.14 + k * .14, .2, .02 * (-1) ** k), .085, p, plain(tone, light=.25), dup='novelo' + tone)
    p = model('TearSlide')
    tube('pente', [(-.46, 0, 0), (0, 0, 0), (.46, 0, 0)], .03, p, wood('#cf9d67', 0), sides=6, up=(0, 0, 1))
    block('lancadeira', (.1, .04, .02), (.22, .04, .06), p, ROSE, ch=.018)


def bench():
    p = model('ToolBench', 1.5)
    block('tampo', (0, .79, 0), (1.66, .09, .74), p, wood('#c98f58', 0, planks=.185, across=2), ch=.015)
    for x in (1, -1):
        for z in (1, -1): block('pe', (x * .7, .38, z * .27), (.11, .76, .11), p, OAK, axis=1, dup='pe')
    block('prateleira', (0, .24, 0), (1.46, .05, .56), p, SIDE)
    for x, tone in ((-.45, '#5fa39a'), (.02, '#e2775c')): block('caixa', (x, .37, .02), (.36, .22, .34), p, wood(tone, 0, planks=.11, across=1), dup='caixa' + tone); block('caixa-alca', (x, .5, .02), (.2, .03, .04), p, IRON, dup='caixa-alca')
    bucket(p, (.5, .265, .02), .12)
    # Morsa, martelo, serrote e regador.
    block('morsa', (-.64, .9, .2), (.16, .14, .12), p, IRON); block('morsa-boca', (-.64, .95, .33), (.16, .12, .06), p, IRON)
    tube('martelo-cabo', [(-.36, .855, .22), (-.18, .86, .02), (-.08, .86, -.1)], .018, p, wood('#c79a63', 0), sides=6)
    with turned(40, -.07, 0, -.11): block('martelo', (0, .875, 0), (.2, .065, .065), p, STEEL)
    with turned(-18, .16, .845, .1):
        grid('serrote', lambda u, v: (mix(0, .42, u), np.full_like(u, .012), mix(.07, -.07 + .06 * u, v)), 1, 1, p, STEEL, closed=False, solid=.008, inner=.5)
        block('serrote-cabo', (-.06, .015, 0), (.14, .035, .14), p, wood('#a8442f', 2), ch=.014)
    lathe('regador', p, (.56, .835, -.06), [(.12, 0), (.125, .03), (.115, .22), (.09, .24), (.04, .24)], plain('#4fa3cf', light=.35), 12, sharp=40)
    tube('regador-bico', [(.66, .89, -.06), (.78, .98, -.06), (.86, 1.08, -.06)], lambda t: .028 - .008 * t, p, plain('#4fa3cf', light=.35), sides=6, up=(0, 0, 1))
    tube('regador-alca', [(.5, 1.07, -.06), (.48, 1.2, -.06), (.6, 1.21, -.06), (.64, 1.07, -.06)], .014, p, plain('#3b7f9f', light=.3), sides=5, up=(0, 0, 1))
    stud('regador-crivo', (.87, 1.09, -.06), (.7, .7, 0), .045, p, BRASS, h=.5, sides=8)


def sprinkler():
    p = model('Sprinkler')
    lathe('base', p, (0, .08, 0), [(.3, 0), (.29, .05), (.2, .09), (.08, .11), (.06, .34), (.085, .38), (.05, .42)], lambda s: (shaded(s, np.where((s.y < .17)[:, None], rgb('#b8b0b4'), rgb('#3f9fce')) * (1 + .08 * noise(s.p, 16) + .25 * s.n[:, 1])[:, None]), np.zeros(len(s.x))), 12, sharp=35)
    p = model('SprinklerHead')
    ball('bola', (0, 0, 0), .095, p, plain('#3f9fce', light=.35))
    tube('braco', [(-.28, .05, 0), (-.14, .03, 0), (0, .03, 0), (.14, .03, 0), (.28, .05, 0)], .025, p, plain('#3f9fce', light=.35), sides=6, up=(0, 0, 1))
    for s in (1, -1): stud('bico', (s * .27, .055, 0), (s, .4, 0), .045, p, BRASS, h=1.2, sides=8, dup='bico')
    stud('topo', (0, .08, 0), (0, 1, 0), .04, p, BRASS, h=1, sides=8)


def greenhouse():
    """Só a estrutura: os vidros são do jogo (equipment.js), porque são transparentes."""
    p, W, D, high, top, door = model('Greenhouse', 3), 3.36, 2.36, 1.55, 2.25, .6
    white, flat, rock = wood('#fffaf0', 1, grain=.05), wood('#fffaf0', 0, grain=.05), masonry('#b8a89a', .13, .24)
    x, z = W / 2, D / 2
    for (ax, az, bx, bz) in ((-x, -z, x, -z), (-x, -z, -x, z), (x, -z, x, z), (-x, z, -door, z), (door, z, x, z)):
        horiz, long = az == bz, math.hypot(bx - ax, bz - az)
        mid, n = ((ax + bx) / 2, (az + bz) / 2), max(1, round(long / .85))
        block('alicerce', (mid[0], .13, mid[1]), (long + .16, .28, .18) if horiz else (.18, .28, long + .16), p, rock, axis=0 if horiz else 2, dense=.8)
        block('alicerce-topo', (mid[0], .28, mid[1]), (long + .18, .04, .22) if horiz else (.22, .04, long + .18), p, STONE, axis=0 if horiz else 2, dense=.6)
        block('meio', (mid[0], .98, mid[1]), (long, .045, .05) if horiz else (.05, .045, long), p, flat if horiz else wood('#fffaf0', 2, grain=.05), axis=0 if horiz else 2, dense=.6)
        for i in range(n + 1):
            end = i in (0, n)
            block('montante', (mix(ax, bx, i / n), (high + .26) / 2, mix(az, bz, i / n)), (.085 if end else .05, high - .26, .085 if end else .05), p, white, axis=1, dense=.6, dup=f'montante{end}')
    for s in (1, -1):
        block('frechal', (0, high, s * z), (W + .16, .09, .11), p, flat, dup='frechal')
        block('frechal-lado', (s * x, high, 0), (.1, .09, D + .1), p, wood('#fffaf0', 2, grain=.05), axis=2, dup='frechal-lado')
        mark_at = (s * x, 0, 0)
        with turned(90 * s, *mark_at): mark(p, heart, (0, 1.84, .02), .1, .03, ROSE)
        for i in range(5):
            end = i in (0, 4)
            sweep('caibro', [(mix(-x, x, i / 4), high, s * z), (mix(-x, x, i / 4), top, 0)], (0, 1, 0), .075 if end else .045, .07 if end else .045, p, wood('#fffaf0', 2, grain=.05), dense=.6, dup=f'caibro{end}')
        block('batente', (s * door, .9, z), (.09, 1.3, .1), p, white, axis=1, dup='batente')
    block('cumeeira', (0, top + .01, 0), (W + .26, .1, .1), p, flat)
    for k in range(9): stud('renda', (mix(-x, x, k / 8), top + .07, 0), (0, 1, 0), .045, p, flat, h=1.5, sides=6, dense=.5, dup='renda')
    for s in (1, -1): lathe('ponteira', p, (s * (x + .08), top + .04, 0), [(.04, 0), (.07, .06), (.03, .12), (.04, .16), (0, .26)], BRASS, 8, dup='ponteira')
    # Folha da porta aberta, degrau e vasos.
    with turned(62, door + .04, 0, z + .04):
        for q in (.03, .55): block('folha-lado', (q, .88, 0), (.06, 1.24, .05), p, white, axis=1, dup='folha-lado')
        for y in (.29, .86, 1.47): block('folha-travessa', (.29, y, 0), (.56, .06, .05), p, flat, dup='folha-travessa')
    block('degrau', (0, .03, z + .22), (1.2, .07, .5), p, flags('#c3b8ae'), dense=.9)
    for s, tone in ((1, '#d97a52'), (-1, '#e2a24e')):
        q = (s * 1.22, 0, z + .34)
        lathe('vaso', p, q, [(.1, 0), (.15, .22), (.17, .22), (.17, .27), (.13, .27), (.12, .2), (0, .2)], plain(tone, light=.2), 12, sharp=40)
        ball('vaso-folhas', (q[0], .34, q[2]), .14, p, LEAF, dense=.5, dup='vaso-folhas')
        for k in range(5): stud('vaso-flor', (q[0] + .12 * math.sin(k * 1.26), .4 + .02 * (k % 2), q[2] + .12 * math.cos(k * 1.26)), (math.sin(k * 1.26), .8, math.cos(k * 1.26)), .045, p, plain(('#f28bb0', '#fff3d6')[k % 2], light=.3), h=.5, sides=7, dense=.6, dup=f'vaso-flor{k % 2}')


def soil():
    """Canteiro arado em tom neutro: a cor (seca ou molhada) é do jogo."""
    p = model('Soil')

    def furrow(u, v):
        x, z = mix(-.503, .503, u), mix(.503, -.503, v)  # encosta no quadrado vizinho
        edge = smooth(0, .12, v) * smooth(1, .88, v) * (.75 + .25 * smooth(0, .1, u) * smooth(1, .9, u))
        return x + .008 * np.sin(z * 31), -.02 + edge * (.085 + .03 * np.cos((v * 4 - .5) * TAU) + .006 * np.sin(x * 17 + z * 5)), z

    def dirt(s):
        crumbs = noise(s.p, 38) * .5 + noise(s.p, 85, 3) * .5
        tone = .74 + 4.2 * (s.y - .05) + .2 * crumbs
        return np.repeat(np.clip(tone, .3, 1.15)[:, None], 3, 1) * np.array([1.0, .98, .95]) * (.75 + .25 * s.far)[:, None], np.zeros(len(s.x))
    grid('terra', furrow, 5, 0, p, dirt, closed=False, vs=np.concatenate([[0, .04], np.linspace(.125, .875, 13), [.96, 1]]), dense=1.4, sharp=60)


ALL = (road, fences, trade, post, portal, feed, vila_gate, machines, bench, sprinkler, greenhouse, soil)
