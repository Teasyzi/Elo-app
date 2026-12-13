# Recanto do Elo: peças que se repetem nas construções (farm.py) e nos objetos (farm_things.py) da fazenda.
import math
from contextlib import contextmanager

import numpy as np

import elo_kit
import tiles
from elo_kit import PIECES, TAU, badge, blend, block, curve, grid, heart, mix, noise, rgb, smooth, stage, stud, sweep, tube
from houses import IRON, STYLE, Roof, ball, barge, lamp, opening, plain, ridge, shaded, slope, spin, wood

BOARD, SHAKE, ROCK = (2.4, 2.4), (2.0, 1.5), (2.4, 1.8)  # tamanho dos azulejos, em metros
STYLE.update(frame='#fff3e0', beam='#8a5a3c', roof_tile=SHAKE, roof_rows=5, wall_tile=BOARD, gable_from=0, gable_scale=1)
CREAM, OAK, DARK, PLANK = wood('#fff0da', 1, grain=.07), wood('#a8703f', 1), wood('#6f472c', 1), wood('#c08a55', 0, planks=.14, across=1)
ROPE, BRASS, STEEL = plain('#d9b77c'), plain('#e9b23f', light=.4), plain('#9fb0c0', light=.4)
NEXT = [0]


def model(name, ground=0):
    """Próximo modelo, longe dos outros. ground: lado do chão de mentira, que escurece o pé."""
    NEXT[0] += 16
    stage(NEXT[0], 0, 0)
    if ground: grid('chao', lambda u, v: (mix(-ground, ground, u), np.full_like(u, -.004), mix(ground, -ground, v)), 1, 1, 'x', None, closed=False, kind='ghost')
    return name


@contextmanager
def turned(angle, x=0, y=0, z=0, tilt=0):
    """Modela de frente e depois gira (tilt: deita para a frente) e leva para o lugar."""
    n, base = len(PIECES), elo_kit.STAGE.copy()
    yield
    c, s, ct, st = math.cos(math.radians(angle)), math.sin(math.radians(angle)), math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    for p in PIECES[n:]:
        a, b, d = (p['verts'] - base).T
        b, d = b * ct - d * st, d * ct + b * st
        p['verts'] = np.stack([a * c + d * s, b, d * c - a * s], 1) + (x, y, z) + base


def colored(n, color, which=None):
    """Cor das peças de azulejo criadas depois da número n."""
    for p in PIECES[n:]:
        if p['kind'] == 'tile' and (which is None or p['tint'] == which): p['color'] = rgb(color).tolist()


# ---------- Tintas ----------
def stave(base, n=14, grain=.16):
    """Tabuinhas em volta de um barril."""
    b = rgb(base)

    def paint(s):
        k = s.u * n
        i = np.floor(k) % n
        g = noise(s.p + i[:, None] * 1.7, (24, 3.4, 24))
        col = b * (1 + grain * g + .2 * (tiles.rand(i, 3) - .5))[:, None]
        return shaded(s, blend(col, col * .4, smooth(.09, .02, np.minimum(k - np.floor(k), 1 - k + np.floor(k))))), np.zeros(len(col))
    return paint


def hay(base='#ecc65e'):
    b, deep, light = rgb(base), rgb('#a97427'), rgb('#fff0ad')

    def paint(s):
        a, c = noise(s.p, (15, 74, 15)), noise(s.p, (64, 17, 58), 3)
        col = b * (1 + .1 * noise(s.p, 5))[:, None]
        col = blend(blend(col, deep, .6 * smooth(.15, .75, np.maximum(-a, -c))), light, .6 * smooth(.3, .8, np.maximum(a, c)))
        return shaded(s, col, .5), np.zeros(len(col))
    return paint


def stripes(a, b, step, axis=0):
    """Pano listrado."""
    a, b = rgb(a), rgb(b)

    def paint(s):
        k = s.p[:, axis] / step
        col = np.where((np.floor(k) % 2)[:, None] > 0, a, b) * (1 + .05 * noise(s.p, 70) + .12 * s.n[:, 1])[:, None]
        return shaded(s, blend(col, col * .8, smooth(.03, .0, np.abs(k - np.round(k))) * .5), .5), np.zeros(len(col))
    return paint


def cloth(base):
    b = rgb(base)

    def paint(s):
        weave = np.sin(s.x * 420) * np.sin(s.y * 420 + s.z * 420)
        return shaded(s, b * (1 + .05 * weave + .08 * noise(s.p, 7) + .1 * s.n[:, 1])[:, None], .45), np.zeros(len(s.x))
    return paint


def shingles(base, rows=7, cols=16):
    """Tabuinhas pintadas, para telhados redondos (u em volta, v para cima)."""
    b = rgb(base)

    def paint(s):
        r = np.floor(s.v * rows)
        k = s.u * cols + (r % 2) * .5
        i, f, g = np.floor(k) % cols, k - np.floor(k), s.v * rows - r
        col = b * (.86 + .3 * tiles.rand(i, r, 2) + .1 * noise(s.p, (30, 8, 30)))[:, None]
        col = blend(col, col * .38, np.maximum(smooth(.07, .02, np.minimum(f, 1 - f)), smooth(.14, .02, g)))
        col = blend(col, np.minimum(col * 1.3 + .03, 1), .5 * smooth(.14, .2, g) * smooth(.4, .24, g))
        return shaded(s, col), np.zeros(len(col))
    return paint


def flags(base, size=.36, gap='#5f5862'):
    """Lajes irregulares vistas de cima; de lado, pedras em fila."""
    b, m = rgb(base), rgb(gap)

    def paint(s):
        side = np.abs(s.n[:, 1]) < .5
        a = np.where(side, np.arctan2(s.x, s.z) * np.maximum(np.hypot(s.x, s.z), .2), s.x + .1 * size * noise(s.p, 5))
        c = np.where(side, 0, s.z + .1 * size * noise(s.p, 6, 2))
        r = np.floor(c / size)
        k = a / size + (r % 2) * .5
        i = np.floor(k)
        d = np.minimum(np.minimum(k - i, 1 - k + i), np.where(side, 1, np.minimum(c / size - r, 1 - c / size + r)))
        col = b * (.84 + .28 * tiles.rand(i, r, 4) + .06 * noise(s.p, 24))[:, None]
        return shaded(s, blend(col, m * .8, smooth(.07, .03, d))), np.zeros(len(col))
    return paint


def slats(base, step=.12, gap='#4a2e1c'):
    """Caixote de ripas: u dá a volta nos quatro lados."""
    b, m = rgb(base), rgb(gap)

    def paint(s):
        r = np.floor(s.y / step)
        f = s.y / step - r
        k = (s.u * 4) % 1
        corner = np.minimum(k, 1 - k)
        col = b * (.9 + .2 * tiles.rand(r, np.floor(s.u * 4), 2) + .14 * noise(s.p, (5, 40, 5)))[:, None]
        col = np.where((corner < .09)[:, None], b * (.8 + .12 * noise(s.p, (40, 5, 40)))[:, None], blend(col, m, smooth(.16, .1, np.minimum(f, 1 - f))))
        return shaded(s, blend(col, col * .5, smooth(.02, .008, np.abs(corner - .09)))), np.zeros(len(col))
    return paint


# ---------- Formas ----------
def lathe(name, part, at, profile, paint, sides=14, dense=.8, stretch=(1, 1), turn=0, **more):
    """Peça torneada: (raio, altura) de baixo por fora até em cima no meio."""
    R, Y = np.array([p[0] for p in profile], float), np.array([p[1] for p in profile], float)
    vs = np.linspace(0, 1, len(R))
    grid(name, lambda u, v: (at[0] + np.interp(v, vs, R) * np.sin(u * TAU + turn) * stretch[0], at[1] + np.interp(v, vs, Y), at[2] + np.interp(v, vs, R) * np.cos(u * TAU + turn) * stretch[1]), sides, 0, part, paint, vs=vs, dense=dense, **more)


def bin_(name, part, at, size, paint, wall=.03, floor=.04, **more):
    """Caixote aberto (largura, altura, fundo)."""
    w, h, d = size
    k = math.sqrt(2) / 2
    inner = k - wall / min(w, d) * math.sqrt(2)
    lathe(name, part, at, [(k, 0), (k, h), (inner, h), (inner, floor), (0, floor)], paint, 4, stretch=(w, d), turn=TAU / 8, sharp=30, **more)


def barrel(part, at, r=.27, h=.68, color='#b27a45', top=True, sides=14):
    """Barril de ripas com aros. Sem tampa, serve de vaso."""
    x, y, z = at
    q = curve([(0, r * .84), (.5, r), (1, r * .84)])
    end = [(r * .78, h), (r * .78, h - .03), (0, h - .03)] if top else [(r * .78, h), (r * .74, h * .6), (0, h * .6)]
    lathe('barril', part, at, [(float(q(v)), h * v) for v in np.linspace(0, 1, 6)] + end, stave(color), sides, sharp=50)
    for k in (.16, .84): hoop(part, (x, y + h * k, z), float(q(k)) + .006, .055, IRON, sides, f'aro{r}')


def hoop(part, at, r, high, paint, sides=20, dup=None):
    """Aro de ferro em volta de um corpo redondo."""
    grid('aro', lambda u, v: (at[0] + r * np.sin(u * TAU), at[1] + (v - .5) * high, at[2] + r * np.cos(u * TAU)), sides, 1, part, paint, lip=(.012, .012), dense=.5, dup=dup)


def board(name, part, x0, x1, y0, top, z, paint=None, color=None, cols=1, rows=None, angle=0, tile='wall', size=BOARD, centre=(0, 0, 0)):
    """Parede de azulejo (ou de tinta) de frente para `angle`, a z metros do centro. top: altura ou função da largura."""
    high = top if callable(top) else (lambda a: np.full_like(a, top))
    if paint is None:  # a luz de contato fica nos pontos: um a cada meio metro
        cols, rows = max(cols, round((x1 - x0) / .5)), rows or max(1, round((float(np.max(high(np.linspace(x0, x1, 9)))) - y0) / .45))

    def fn(u, v):
        a = mix(x0, x1, u)
        return np.moveaxis(np.stack(np.broadcast_arrays(*spin(angle, (a, mix(y0, high(a), v), np.full_like(a, z)))), -1) + centre, -1, 0)
    if paint is not None:
        grid(name, fn, cols, rows or 1, part, paint, closed=False)
        return
    n = len(PIECES)
    grid(name, fn, cols, rows, part, None, closed=False, kind='tile', tile=size)
    p = PIECES[-1]
    back = [spin(-angle, (x - centre[0], y, q - centre[2])) for x, y, q in p['verts'] - elo_kit.STAGE]
    p['corner'], p['tint'] = [(0, [(back[i][0], back[i][1]) for i in f]) for f in p['faces']], tile
    colored(n, color)


def footing(part, w, d, high=.22, out=.05, color='#b3a9a6', door=None):
    """Alicerce de pedra. door: (x0, x1) sem pedra na frente."""
    n = len(PIECES)
    for angle, half, dist in ((0, w / 2, d / 2), (180, w / 2, d / 2), (90, d / 2, w / 2), (-90, d / 2, w / 2)):
        for a, b in ([(-half - out, door[0]), (door[1], half + out)] if door and angle == 0 else [(-half - out, half + out)]):
            board('alicerce', part, a, b, 0, high, dist + out, angle=angle, tile='stone', size=ROCK, color=color)
            x, _, z = spin(angle, ((a + b) / 2, 0, dist + out / 2 - .04))
            block('alicerce-topo', (x, high, z), (b - a, .03, out + .1), part, plain(color), spin=math.radians(angle), dense=.4)
    colored(n, color, 'stone')


def lantern(part, at, size=1.0, hang=.12):
    """Lampião de ferro com vidro que acende."""
    x, y, z = at
    if hang: sweep('lampiao-haste', [(x, y, z), (x, y - hang, z)], (0, 0, 1), .018, .018, part, IRON, ch=.004, dense=.5)
    y, k = y - hang, size
    lathe('lampiao-chapeu', part, (x, y - .1 * k, z), [(.02 * k, 0), (.115 * k, 0), (.08 * k, .035 * k), (.03 * k, .09 * k), (0, .1 * k)], IRON, 8, sharp=30)
    lathe('lampiao-vidro', part, (x, y - .25 * k, z), [(.055 * k, 0), (.078 * k, .07 * k), (.07 * k, .15 * k)], lamp, 8, kind='glass')
    lathe('lampiao-base', part, (x, y - .285 * k, z), [(0, 0), (.07 * k, 0), (.07 * k, .03 * k), (.05 * k, .04 * k), (0, .04 * k)], IRON, 8, sharp=30)
    for i in range(4):
        a = (i + .5) / 4 * TAU
        sweep('lampiao-grade', [(x + .062 * k * math.sin(a), y - .25 * k, z + .062 * k * math.cos(a)), (x + .08 * k * math.sin(a), y - .1 * k, z + .08 * k * math.cos(a))], (0, 0, 1), .012, .012, part, IRON, ch=.002, dense=.4)


def arm(part, at, reach, size=1.0):
    """Braço de ferro saindo da parede, com lampião."""
    x, y, z = at
    block('braco', (x, y, z + reach / 2), (.04, .04, reach), part, IRON, axis=2)
    lantern(part, (x, y, z + reach), size, .05)


def xdoor(part, cx, y0, w, h, z, color, bars=.11, solid=.05):
    """Folha de porta de celeiro, com moldura clara e travessa em X."""
    board('folha', part, cx - w / 2 + .03, cx + w / 2 - .03, y0 + .03, y0 + h - .03, z + solid, paint=wood(color, 1, planks=.13, across=0))
    zz, flat = z + solid + .02, wood('#fff0da', 0, grain=.07)
    for s in (1, -1): block('folha-lado', (cx + s * (w / 2 - bars / 2), y0 + h / 2, zz), (bars, h, .05), part, CREAM, axis=1, dup='folha-lado')
    for y in (y0 + bars / 2, y0 + h - bars / 2, y0 + h * .52): block('folha-travessa', (cx, y, zz + .004), (w - bars * 1.6, bars, .05), part, flat, dup='folha-travessa')
    a = w / 2 - bars
    for s in (1, -1): sweep('folha-x', [(cx - s * a, y0 + bars, zz - .004), (cx + s * a, y0 + h * .52 - bars / 2, zz - .004)], (0, 0, 1), bars * .8, .035, part, CREAM, dup='folha-x')


def mark(part, outline, at, size, high, paint, seg=24, name='enfeite'):
    """Enfeite em relevo de frente para +Z."""
    badge(name, outline, lambda dx, dy: (np.stack([at[0] + dx, at[1] + dy, np.full_like(dx, at[2])], 1), np.tile([0, 0, 1.], (len(dx), 1))), size, high, part, paint, seg=seg, rings=2)


def vane(part, at, size=1.0):
    """Cata-vento de ferro com coração."""
    x, y, z = at
    sweep('catavento-haste', [(x, y, z), (x, y + .52 * size, z)], (0, 0, 1), .022, .022, part, IRON, ch=.004)
    sweep('catavento-seta', [(x - .24 * size, y + .3 * size, z), (x + .24 * size, y + .3 * size, z)], (0, 1, 0), .02, .022, part, IRON, ch=.004)
    stud('catavento-ponta', (x + .24 * size, y + .3 * size, z), (1, 0, 0), .05 * size, part, IRON, h=1.8, sides=4)
    for a in (0, 180):
        with turned(a, x, 0, z): mark(part, heart, (0, y + .46 * size, .0), .11 * size, .014, plain('#d9534f', light=.3), 20, 'catavento-coracao')


# ---------- Colheita ----------
CARROT, GREEN, PUMPKIN = plain('#f28a34', light=.25), plain('#5fa83f', light=.35), plain('#ee8a2d', light=.25)
TOMATO, CABBAGE, CORN, EGG = plain('#e0453a', light=.3), plain('#9fd06a', light=.3), plain('#f6cf4a', light=.25), plain('#fbe9d2')


def pumpkin(part, at, r=.17, turn=0):
    x, y, z = at
    ribs = lambda u, v: r * np.sin(v * np.pi) ** .8 * (1 + .1 * np.abs(np.sin(u * TAU * 4 + turn)))
    grid('abobora', lambda u, v: (x + ribs(u, v) * np.sin(u * TAU), y + r * .78 * (1 - np.cos(v * np.pi)), z + ribs(u, v) * np.cos(u * TAU)), 16, 0, part, PUMPKIN, vs=np.linspace(.04, .96, 7), sharp=80, dup='abobora')
    tube('abobora-cabo', [(x, y + r * 1.5, z), (x + .02, y + r * 1.75, z), (x + .06, y + r * 1.9, z + .01)], .026, part, plain('#7a8a3a'), sides=5, dup='cabo')


def carrot(part, at, turn=0, lie=1.3, size=1.0):
    """Cenoura com folhas. turn: para onde aponta o lado das folhas; lie: quanto está deitada."""
    d = np.array([math.sin(turn) * math.sin(lie), math.cos(lie), math.cos(turn) * math.sin(lie)])
    at = np.asarray(at, float)
    tube('cenoura', [at, at - d * .1 * size, at - d * .24 * size], lambda t: (.045 * size, .034 * size, .006)[round(t * 2)], part, CARROT, sides=6, up=(.2, 1, .1), sharp=70, dup='cenoura')
    for k in (-.35, 0, .35):
        q = d + np.array([math.cos(turn) * k, .25, -math.sin(turn) * k])
        tube('rama', [at, at + q * .07 * size, at + q * .15 * size], lambda t: (.008, .022, .005)[round(t * 2)], part, GREEN, sides=4, up=(.2, 1, .1), dup='rama')


def pile(part, kind, x0, x1, z0, z1, y, n=8, seed=1):
    """Colheita empilhada num caixote."""
    r = np.random.default_rng(seed)
    for k in range(n):
        x = mix(x0, x1, (k * .618) % 1) * .75 + r.uniform(x0, x1) * .25
        z = mix(z0, z1, (k * .381) % 1) * .75 + r.uniform(z0, z1) * .25
        h = y + (.04 if k > n * .6 else 0)
        if kind == 'tomato': ball('tomate', (x, h, z), .058, part, TOMATO, dup='tomate')
        elif kind == 'cabbage': ball('repolho', (x, h, z), .095, part, CABBAGE, dup='repolho')
        elif kind == 'egg': ball('ovo', (x, h, z), .036, part, EGG, dup='ovo')
        elif kind == 'corn': tube('milho', [(x - .09, h, z), (x, h + .012, z), (x + .1, h, z)], lambda t: (.02, .038, .012)[round(t * 2)], part, CORN, sides=6, dup='milho')
        elif kind == 'carrot': carrot(part, (x, h + .02, z - .06), r.uniform(-.4, .4) + math.pi, 1.45, .9)
