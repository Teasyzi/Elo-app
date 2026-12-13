# Recanto do Elo: as quatro casas por fora (ver scripts/recanto-houses.mjs).
#
# blender -b --factory-startup -P scripts/blender/houses.py -- <casa> <saída sem extensão> [textura] [amostras]
#
# Medidas em metros, com o centro da casa na origem e a frente em +Z. As partes ('part') viram nós do arquivo:
#   top      telhado, oitões, sótão, chaminé, beirais e o que fica preso na casa (some quando alguém entra)
#   porch    cobertura e degrau da porta: (0, 0, 0) é o meio do vão, na face de fora da parede
#   post     coluna da varanda corrida (só a casa de campo): o jogo repete ao longo da frente, longe da porta
#   frame    batente e bandeira da porta · leaf: a folha, com o eixo na dobradiça
#   inside   a mesma janela por dentro, com cortina e varão
#   window   janela com venezianas e floreira: (0, 0, 0) é o pé da parede, no meio da janela, na face de fora
# kind 'glass' acende à noite. O segundo valor das tintas diz quanto a cor escolhida pelo casal entra, e `tint` diz qual:
# roof (telhado), wall (parede) ou door (porta e venezianas).
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
import tiles
from elo_kit import PIECES, TAU, along, badge, blend, block, curve, grid, heart, heart_at, mix, noise, rgb, shift, smooth, stage, stud, sweep, trim, tube

H, WALL_T = 2.4, .16
deg = math.radians
SIZE = dict(casinha=(6, 5), chale=(8, 6), campo=(10, 8), casarao=(12, 9))
STYLE = {}
LAMPS, POSTS = [], []  # lampiões [x, y, z] e colunas [x, z, raio] da porta, para o clarão e a colisão


# ---------- Tintas ----------
def shaded(s, col, dark=.32):
    """Sombra de contato e quina clara, na própria cor."""
    d = col * np.array([dark, dark * .8, dark * 1.05])
    col = blend(col, d, .8 * smooth(.95, .3, s.far))
    col = blend(col, d * .7, .7 * smooth(.85, .3, s.near))
    return blend(col, np.minimum(col * 1.35 + .06, 1), .75 * s.edge)


def wood(base, axis=0, tint=0, grain=.16, planks=0, across=0):
    """Madeira com veio ao longo de `axis`. planks: largura das tábuas no sentido `across`. tint: entra a cor do casal."""
    b = rgb(base)

    def paint(s):
        f = np.full(3, 34.0)
        f[axis] = 3.2
        q = s.p * 1.0
        if planks:
            i = np.floor(s.p[:, across] / planks)
            q[:, axis] += i * 3.7
        g = noise(q, f) * .6 + noise(q, f * 2.3, 4) * .4
        col = b * (1 + grain * g)[:, None]
        if planks:
            v = s.p[:, across] / planks - i
            col = col * (1 + .1 * (tiles.rand(i, 3) - .5))[:, None]
            gap = np.minimum(v, 1 - v) * planks
            col = blend(col, col * .42, smooth(.011, .003, gap))
            col = blend(col, np.minimum(col * 1.25, 1), .5 * smooth(.02, .012, gap) * smooth(.01, .013, gap))
        col = col * (1 + .12 * s.n[:, 1])[:, None]
        return shaded(s, col), np.full(len(col), float(tint))
    return paint


def plain(base, tint=0, light=.16):
    b = rgb(base)

    def paint(s):
        col = b * (1 + .05 * noise(s.p, 9) + light * s.n[:, 1])[:, None]
        return shaded(s, col), np.full(len(col), float(tint))
    return paint


def masonry(base, row=.2, col_=.34, mortar='#6f6a70'):
    """Pedras assentadas: usa a volta e a altura da peça."""
    b, m = rgb(base), rgb(mortar)

    def paint(s):
        a = np.where(np.abs(s.n[:, 0]) > .7, s.z, np.where(np.abs(s.n[:, 2]) > .7, s.x, s.x + s.z)) + .012 * noise(s.p, 11)
        y = s.y + .014 * noise(s.p, 8, 3)
        r = np.floor(y / row)
        k = (a + (r % 2) * col_ * .5 + .1 * tiles.rand(r, 2)) / col_
        i = np.floor(k)
        d = np.minimum(np.minimum(k - i, 1 - k + i) * col_, np.minimum(y - r * row, (r + 1) * row - y))
        tone = .74 + .46 * tiles.rand(i, r, 7)
        col = b * tone[:, None] * (1 + np.array([.05, 0, -.05]) * noise(s.p, 5, 8)[:, None]) * (1 + .08 * noise(s.p, 40))[:, None]
        col = blend(col, np.minimum(col * 1.3, 1), .5 * smooth(.016, .03, d) * smooth(.05, .03, d) * ((r + 1) * row - y < row * .5))
        flat = np.abs(s.n[:, 1]) > .7
        col = np.where(flat[:, None], b * (1.05 + .06 * noise(s.p, 12))[:, None], blend(col, m * .62, smooth(.016, .007, d)))
        return shaded(s, col), np.zeros(len(col))
    return paint


def pane(curtain='#fff2e2', cross=None, reach=.42):
    """Vidro: céu refletido, dois riscos de luz e cortina dos lados. (u, v) de 0 a 1 no vidro."""
    c = rgb(curtain)

    def paint(s):
        u, v = s.u, s.v
        col = mix(rgb('#7fb4d8'), rgb('#cfe9f5'), smooth(.1, 1, v)[:, None])
        k = u * .8 + v * .55
        col = blend(col, rgb('#ffffff'), .5 * (smooth(.05, .035, np.abs(k - .72)) + .7 * smooth(.018, .01, np.abs(k - .83))))
        side = np.minimum(u, 1 - u)
        hang = side - reach * (1 - .55 * np.sin(np.clip(1 - v, 0, 1) * math.pi * .62) ** 1.5)
        fold = .86 + .14 * np.sin(side * 120 + v * 3)
        col = blend(col, c * fold[:, None], smooth(.02, -.01, hang))
        col = blend(col, c * .93, smooth(.86, .885, v))
        d = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
        return col * (.62 + .38 * smooth(0, .1, d))[:, None] * (.7 + .3 * smooth(.1, .5, s.far))[:, None], np.zeros(len(u))
    return paint


def lamp(s):
    return blend(np.repeat(rgb('#ffdf94')[None], len(s.x), 0), rgb('#fffbe8'), smooth(.2, .9, s.n[:, 1] * .5 + .5)), np.zeros(len(s.x))


LEAF, IRON = plain('#4f8f4a', light=.4), plain('#3a3d4d', light=.35)


# ---------- Telhado ----------
def spin(a, p):
    """Gira (direita, altura, frente) em volta do eixo y: 0 = água da frente, 90 = da direita, 180 = de trás."""
    c, s = math.cos(deg(a)), math.sin(deg(a))
    x, y, z = p
    return x * c + z * s, y, z * c - x * s


class Roof:
    """Perfil do telhado: da beirada (t = 0) até a cumeeira (t = 1). reach: distância até o centro; top: onde termina."""
    def __init__(self, reach, y0, rise, flare=.5, top=0, centre=(0, 0, 0)):
        self.reach, self.y0, self.rise, self.flare, self.top, self.centre = reach, y0, rise, flare, top, np.asarray(centre, float)

    def out(self, t, reach=None, top=None):
        reach, top = self.reach if reach is None else reach, self.top if top is None else top
        return reach + (top - reach) * t

    def y(self, t):
        return self.y0 + self.rise * ((1 - self.flare) * t + self.flare * t * t)

    def height(self, out):
        """Altura do telhado a `out` metros do centro."""
        return self.y(np.clip((self.reach - np.asarray(out, float)) / (self.reach - self.top), 0, 1))


def slope(name, roof, angle, left, right, part='top', reach=None, top=None, sag=0, lift=.035, soffit=True, cols=None, wide=None, under=.1, t1=1.0):
    """Uma água do telhado, com as fiadas em degrau. left/right: até onde vai para os lados, em função de t."""
    tw, th = STYLE['roof_tile']
    row = th / STYLE['roof_rows']
    cx, cy, cz = roof.centre
    left, right = [k if callable(k) else (lambda t, k=k: np.full_like(np.asarray(t, float), k)) for k in (left, right)]

    def at(a, t, up=0.0):
        n = np.asarray(t, float)
        o, y = roof.out(n, reach, top), roof.y(n)
        e = 1e-3
        do, dy = roof.out(n + e, reach, top) - o, roof.y(n + e) - y
        l = np.hypot(do, dy)
        no, ny = dy / l, -do / l  # para fora e para cima
        s = sag * (np.asarray(a, float) ** 2)
        return np.stack(np.broadcast_arrays(*spin(angle, (a, y + ny * up + s, o + no * up))), -1) + (cx, cy, cz)
    ts = np.linspace(0, t1, 200)
    run = np.concatenate([[0], np.cumsum(np.hypot(np.diff(roof.out(ts, reach, top)), np.diff(roof.y(ts))))])
    n = max(1, round(run[-1] / row))
    cut = np.interp(np.linspace(0, run[-1], n + 1), run, ts)
    m = cols or max(2, round((right(0.) - left(0.)) / 1.1))
    V, faces, corner, par = [], [], [], []
    for k in range(n):
        t0, te = cut[k], cut[k + 1]
        a0, a1 = [np.linspace(float(left(t)), float(right(t)), m + 1) for t in (t0, te)]
        low, high, butt = at(a0, t0, lift), at(a1, te, .004), at(a0, t0, -.02 if k else -.06)
        b = len(V) * 3 * (m + 1) if False else sum(len(v) for v in V)
        V += [butt, low, high]
        for i in range(m):
            p, q, r = b + i, b + (m + 1) + i, b + 2 * (m + 1) + i
            faces += [(p, p + 1, q + 1, q), (q, q + 1, r + 1, r)]
            corner += [(0, [(a0[i], k * row + .002), (a0[i + 1], k * row + .002), (a0[i + 1], k * row + .02), (a0[i], k * row + .02)]),
                       (0, [(a0[i], k * row + .02), (a0[i + 1], k * row + .02), (a1[i + 1], (k + 1) * row), (a1[i], (k + 1) * row)])]
    V = np.concatenate(V)
    elo_kit.add(name, V, faces, np.zeros((len(V), 2)), corner, [(1, 1)], part, None, kind='tile', tile=(tw, th), sharp=25)
    PIECES[-1]['tint'] = 'roof'
    if soffit:  # forro, visto de baixo
        grid(name + '-forro', lambda u, v: np.moveaxis(at(mix(left(1 - v), right(1 - v), u), (1 - v) * t1, -under), -1, 0), 6, 4, part, wood(STYLE['beam'], 0, planks=.2, across=2), closed=False, dense=.3)
    return at


def gable(name, roof, angle, dist, half, floor=H, part='top', gap=.05, skin=True, paint=None, dense=1):
    """Oitão: a parede triangular embaixo das duas águas. dist: distância do centro até a face de fora."""
    cx, cy, cz = roof.centre

    def fn(u, v):
        a = mix(-half, half, u)
        top = roof.height(np.abs(a)) - gap
        return np.moveaxis(np.stack(np.broadcast_arrays(*spin(angle, (a, floor + np.maximum(top - floor, .001) * v, np.full_like(a, dist)))), -1) + (cx, cy, cz), -1, 0)
    if not skin:
        grid(name, fn, 16, 6, part, paint, closed=False, dense=dense)
        return
    grid(name, fn, 16, 5, part, None, closed=False, kind='tile', tile=STYLE['wall_tile'])
    p = PIECES[-1]
    v = p['verts'] - p['at']
    back = [spin(-angle, (x - cx, y, z - cz)) for x, y, z in v]
    p['corner'] = [(0, [(back[i][0], STYLE['gable_from'] + (back[i][1] - floor) * STYLE.get('gable_scale', .62)) for i in f]) for f in p['faces']]
    p['tint'] = 'wall'


def barge(name, roof, angle, dist, paint, w=.07, h=.2, part='top', down=.05, t1=.985, curl=True, n=10):
    """Tábua que acompanha a beirada do oitão, dos dois lados, com a ponta enrolada."""
    cx, cy, cz = roof.centre
    for s in (1, -1):
        t = np.linspace(0, t1, n)
        path = np.stack([np.stack(spin(angle, (s * roof.out(q), roof.y(q) - down, dist))) for q in t]) + (cx, cy, cz)
        sweep(name, path, (0, 1, 0), w, h, part, paint, dense=.8)
        if curl:
            c, f = path[0] + (0, -.03, 0), np.array(spin(angle, (0, 0, 1)))
            stud(name + '-ponta', c + f * w * .4, f, h * .62, part, paint, h=.35, sides=14)


def ridge(name, path, part='top', r=.11, step=.34, paint=None):
    """Cumeeira: uma fila de telhas meia-cana."""
    P = np.asarray(path, float)
    long = np.linalg.norm(np.diff(P, axis=0), axis=1).sum()
    k = max(1, round(long / step))
    f = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]) / long
    ts = np.array([(i + q) / k for i in range(k) for q in (0.0, .94)])
    pts = np.stack([np.interp(ts, f, P[:, a]) for a in range(3)], 1)
    fat = np.tile([r * 1.12, r * .92], k)
    tube(name, pts, lambda t: (float(np.interp(t, np.linspace(0, 1, len(fat)), fat)),) * 2, part, paint or wood('#f2f2f2', 0, tint=1, grain=.06), sides=8, tint='roof', sharp=40, dense=(.6, .8))


def ball(name, at, r, part, paint, **more):
    """Bolinha, frutinha ou flor: esfera simples."""
    v = np.linspace(0, 1, 6)
    grid(name, lambda u, v: (at[0] + r * np.sin(v * math.pi) * np.sin(u * TAU), at[1] - r * np.cos(v * math.pi), at[2] + r * np.sin(v * math.pi) * np.cos(u * TAU)), 8, 0, part, paint, vs=v, **{'sharp': 60, 'dense': .6, **more})


# ---------- Janela ----------
def arch(x, half, y, bow):
    """Altura do topo de um vão arqueado."""
    return y + bow * (1 - np.clip(np.abs(x) / half, 0, 1) ** 2)


def opening(part, half, y0, y1, bow, z, frame, width=.09, deep=.1, cross=(1, 1), curtain='#fff2e2', bars=.032, name='vidro', tint=None, kind='glass'):
    """Vidro com moldura e travessas."""
    top = lambda x: arch(x, half, y1, bow)
    grid(name, lambda u, v: (mix(-half, half, u), mix(y0, top(mix(-half, half, u)), v), np.full_like(u, z)), 10, 6, part, pane(curtain), closed=False, kind=kind, dense=1.2)
    xs = np.linspace(half, -half, 13 if bow else 2)
    line = np.concatenate([[[half, y0, z]], [[half, mix(y0, y1, .5), z]], np.stack([xs, top(xs), np.full(len(xs), z)], 1), [[-half, mix(y0, y1, .5), z]], [[-half, y0, z]]])
    P, n = line, len(line)
    C = np.array([0, (y0 + y1) / 2, z])
    out = P - C
    out[:, 2] = 0
    sweep(name + '-moldura', P, (0, 0, 1), width, deep, part, frame, tint=tint, ch=.016)
    sweep(name + '-peitoril', [(-half - .1, y0 - .02, z + .03), (half + .1, y0 - .02, z + .03)], (0, 1, 0), deep + .08, .075, part, frame, tint=tint)
    for k in range(1, cross[0] + 1):
        x = mix(-half, half, k / (cross[0] + 1))
        sweep(name + '-travessa', [(x, y0, z + .012), (x, float(top(x)), z + .012)], (0, 0, 1), bars, .03, part, frame, tint=tint, ch=.006)
    for k in range(1, cross[1] + 1):
        y = mix(y0, y1, k / (cross[1] + 1) + .06)
        sweep(name + '-travessa', [(-half, y, z + .012), (half, y, z + .012)], (0, 1, 0), .03, bars, part, frame, tint=tint, ch=.006)


BLOOM = [('#f47fa4', '#ffd7e2'), ('#ffd35c', '#fff3c4'), ('#ffffff', '#ffe9a8'), ('#e8506a', '#ffb3bd'), ('#b58be8', '#ecdcff')]


def flowers(part, x0, x1, y, z, seed=0, n=9, colors=(0, 1, 2), dense=.7):
    """Folhagem baixa com florzinhas."""
    for i in range(max(3, n // 2)):
        x = mix(x0, x1, (i + .5) / max(3, n // 2))
        ball('folhagem', (x, y + .02 + .02 * tiles.rand(i, seed), z), .095, part, LEAF, dense=.5, dup='folha')
    for i in range(n):
        a, b = BLOOM[colors[i % len(colors)]]
        at = (mix(x0, x1, (i + .5) / n), y + .085 + .05 * float(tiles.rand(i, seed, 5)), z + .03 + .05 * float(tiles.rand(i, seed, 6)))

        def petal(s, a=a, b=b):
            return shaded(s, np.repeat(rgb(a)[None], len(s.x), 0) * (1 + .25 * s.n[:, 1])[:, None]), np.zeros(len(s.x))
        stud('flor', at, (.2 * (tiles.rand(i, seed, 7) - .5), .45, 1), .042, part, petal, h=.5, sides=7, dense=dense, dup='flor' + a)
        stud('miolo', np.array(at) + (0, .008, .019), (0, .35, 1), .016, part, plain(b), h=.5, sides=5, dense=dense, dup='miolo' + b)


def window(st):
    stage(0, 0, 60)
    ghost_wall(1.3)
    p, half, y0, y1, bow, z = 'window', .36, .98, 1.86 - st.get('bow', 0), st.get('bow', 0), .02
    frame = wood(st['frame'], 1, grain=.07)
    opening(p, half, y0, y1, bow, z, frame, cross=st.get('cross', (1, 1)), curtain=st.get('curtain', '#fff2e2'))
    if st.get('shutters', True):
        for s in (1, -1):
            c = s * (half + .045 + .125)
            w, hi = .235, y1 + bow * .35

            def leaf(u, v, c=c, hi=hi):
                return mix(c - w / 2, c + w / 2, u), mix(y0 - .02, hi, v), np.full_like(u, .052)
            cut = st.get('cut', 'heart')

            def board(q, c=c, hi=hi):
                x, y = q.x - c, q.y
                e = np.minimum(w / 2 - np.abs(x), np.minimum(y - y0 + .02, hi - y))
                col = np.ones((len(x), 3)) * .9 * (1 + .05 * noise(q.p, (60, 5, 60)))[:, None]
                if cut == 'slats':
                    v = ((y - y0) / .052) % 1
                    on = smooth(.034, .04, e)
                    col = col * (1 - on * (.42 * smooth(.35, 0, v) - .1 * smooth(.6, .9, v)))[:, None]
                else:
                    col = blend(col, col * .5, smooth(.006, .002, np.abs(np.abs(x) - .04)))
                    for yy in (y0 + .1, hi - .1): col = blend(col, col * 1.12, smooth(.034, .03, np.abs(y - yy))); col = blend(col, col * .55, smooth(.005, .001, np.abs(np.abs(y - yy) - .035)))
                    col = blend(col, rgb('#2b2233'), smooth(1.08, .95, heart_at(x, y - mix(y0, hi, .56), .042)))
                col = blend(col, col * .62, smooth(.02, .006, e) * .5)
                return shaded(q, col), np.ones(len(x))
            grid('veneziana', leaf, 1, 1, p, board, closed=False, solid=.034, tint='door', inner=.1)
    if st.get('box', True):
        y, front = y0 - .17, st.get('box_paint', wood(st['beam'], 0))
        block('floreira', (0, y, .155), (.92, .15, .19), p, front)
        for s in (1, -1): sweep('floreira-pe', [(s * .33, y - .16, .03), (s * .33, y - .07, .15)], (0, 1, 0), .04, .04, p, front)
        for k in (-.25, 0, .25): badge('floreira-enfeite', heart, lambda dx, dy, k=k: (np.stack([k + dx, y + dy, np.full_like(dx, .25)], 1), np.tile([0, 0, 1.], (len(dx), 1))), .034, .012, p, plain(st.get('mark', '#ffffff')), seg=18, rings=2)
        flowers(p, -.41, .41, y + .09, .16, seed=3, n=10, colors=st['flowers'])
    if st.get('keystone'):
        block('verga', (0, y1 + bow + .07, .05), (.13, .17, .1), p, plain(st['frame']), axis=1)


def inside(st):
    """A janela por dentro: moldura, varão e cortina amarrada."""
    stage(200, 0, 60)
    ghost_wall(1.3)
    half, y0, y1, bow = .36, .98, 1.86 - st.get('bow', 0), st.get('bow', 0)
    opening('inside', half, y0, y1, bow, .008, wood(st['frame'], 1, grain=.07), width=.08, deep=.034, cross=st.get('cross', (1, 1)), curtain='#cfe9f5', name='por-dentro', kind='detail')
    rod, out = plain(st['mark'] if st.get('keystone') else '#6b4630'), .05  # out: distância do varão até a parede
    tube('varao', [(-.6, 2.03, out), (0, 2.03, out), (.6, 2.03, out)], .013, 'inside', rod, sides=6, up=(0, 0, 1))
    c, d = rgb(st['cloth']), rgb(st['cloth']) * .55
    for s in (1, -1):
        stud('varao-ponta', (s * .6, 2.03, out), (s, 0, 0), .028, 'inside', rod, h=1, sides=8)
        block('varao-suporte', (s * .585, 2.03, out / 2), (.02, .03, out), 'inside', rod, axis=2)
        wide = curve([(0, .25), (.45, .12), (.55, .1), (.62, .12), (1, .2)])

        def hang(u, v, s=s):  # v = 0 em cima
            w = wide(v)
            x = .56 - w + w * (u if s > 0 else 1 - u)
            z = out + .003 + .011 * np.sin(u * 5 * TAU) * (1 - .5 * np.exp(-((v - .55) / .08) ** 2))
            return s * x, mix(2.02, .84, v), mix(.016, z, smooth(0, .1, u if s < 0 else 1 - u))  # a beira de fora volta até a parede

        def fabric(q):
            col = c * (1 + .16 * np.cos(q.u * 5 * TAU))[:, None]
            col = blend(col, np.ones(3) * .92, .8 * smooth(.03, .02, np.abs(q.v - .95)))
            return shaded(q, blend(col, d, smooth(.03, .024, np.abs(q.v - .55)))), np.zeros(len(col))
        grid('cortina', hang, 20, 7, 'inside', fabric, closed=False, solid=.01, dense=.8, inner=.2)


def ghost_wall(half, top=H):
    grid('sombra', lambda u, v: (mix(-half, half, u), mix(0, top, v), np.zeros_like(u)), 1, 1, 'x', None, closed=False, kind='ghost')


# ---------- Porta ----------
def door(st):
    half, high = .57, 2.02
    # Folha: abre para dentro; o eixo da dobradiça fica em x = 0.
    stage(40, 0, 60)

    def leaf(u, v):
        return mix(.012, 2 * half - .012, u), mix(.03, high, v), np.full_like(u, .03)

    def boards(s):
        x, y = s.x - half, s.y
        e = np.minimum(half - np.abs(x), np.minimum(y - .03, high - y))
        col = np.ones((len(x), 3)) * .9 * (1 + .07 * noise(s.p, (50, 4, 50)))[:, None]
        if st.get('panels'):
            for cx in (-.26, .26):
                for a, b in ((.2, .86), (1.0, 1.36)):
                    d = np.maximum(np.abs(x - cx) - .19, np.maximum(a - y, y - b))
                    col = blend(col, col * .5, smooth(.012, .004, np.abs(d)))
                    col = blend(col, np.minimum(col * 1.14, 1), smooth(-.02, -.05, d))
        else:
            k = (x + half) / (2 * half) * 6
            g = np.minimum(k - np.floor(k), 1 - k + np.floor(k)) * .19
            col = col * (1 + .1 * (tiles.rand(np.floor(k), 4) - .5))[:, None]
            col = blend(col, col * .45, smooth(.008, .002, g))
        col = blend(col, col * .6, smooth(.03, .0, e) * .6)
        return shaded(s, col), np.ones(len(x))
    grid('folha', leaf, 2, 3, 'leaf', boards, closed=False, solid=.06, tint='door', inner=1)
    if not st.get('panels'):
        for y in (.4, 1.3):
            for z in (.045, -.045): sweep('ferragem', [(.05, y, z), (.74, y, z)], (0, 1, 0), .02, .065, 'leaf', IRON, ch=.006)
    for z, f in ((.036, 1), (-.036, -1)):  # janelinha de coração, dos dois lados
        on = lambda dx, dy, z=z, f=f: (np.stack([half + dx * f, 1.64 + dy, np.full_like(dx, z)], 1), np.tile([0, 0, float(f)], (len(dx), 1)))
        if st.get('panels'): on = lambda dx, dy, z=z, f=f: (np.stack([half + dx * f, 1.68 + dy, np.full_like(dx, z)], 1), np.tile([0, 0, float(f)], (len(dx), 1)))
        badge('coracao-moldura', heart, on, .165, .014, 'leaf', wood(st['frame'], 1, grain=.05), seg=30, rings=2)
        badge('coracao-vidro', heart, on, .125, .024, 'leaf', lamp, seg=30, rings=2, kind='glass')
        stud('macaneta', (2 * half - .1, 1.0, z + f * .02), (0, 0, f), .048, 'leaf', plain('#e6b04a', light=.4), h=1.0, sides=12)
    # Batente: postes, verga e o painel de cima, que fecha o vão até o beiral.
    stage(80, 0, 60)
    frame = wood(st['frame'], 1, grain=.07)
    for s in (1, -1): block('batente', (s * .64, 1.06, -WALL_T / 2 + .03), (.15, 2.12, WALL_T + .12), 'frame', frame, axis=1, ch=.02)
    block('verga', (0, 2.09, -WALL_T / 2 + .035), (1.5, .15, WALL_T + .16), 'frame', wood(st['frame'], 0, grain=.07), ch=.02)
    block('bandeira', (0, 2.28, -WALL_T / 2), (1.32, .25, WALL_T + .03), 'frame', wood(st['beam'], 0), ch=.01)
    for k, sz in ((0, .085), (-.34, .055), (.34, .055)): badge('bandeira-coracao', heart, lambda dx, dy, k=k: (np.stack([k + dx, 2.285 + dy, np.full_like(dx, .016)], 1), np.tile([0, 0, 1.], (len(dx), 1))), sz, .02, 'frame', plain(st.get('mark', '#ffffff')), seg=22, rings=2)
    block('soleira', (0, .015, -.02), (1.5, .04, .42), 'frame', plain(st.get('step', '#a9a3a0')), ch=.015)


def lantern(part, at, chain=.12, size=1.0):
    """Lampião pendurado: caixinha de luz com telhadinho."""
    x, y, z = at
    k = size
    LAMPS.append([round(x, 3), round(y - chain - .14 * k, 3), round(z, 3)])
    sweep('lampiao-corrente', [(x, y, z), (x, y - chain, z)], (0, 0, 1), .016, .016, part, IRON, ch=.003)
    y -= chain
    ball('lampiao-argola', (x, y, z), .022 * k, part, IRON)
    grid('lampiao-chapeu', lambda u, v: (x + mix(.1, .012, v) * k * np.sin(u * TAU), y - .015 - .07 * k * (1 - v) ** 1.0, z + mix(.1, .012, v) * k * np.cos(u * TAU)), 6, 2, part, IRON, sharp=20, dense=.7)
    grid('lampiao-vidro', lambda u, v: (x + mix(.052, .07, v) * k * np.sin(u * TAU), y - .215 * k + .14 * k * v, z + mix(.052, .07, v) * k * np.cos(u * TAU)), 6, 1, part, lamp, kind='glass', sharp=20, dense=.7)
    for i in range(6):
        a = i / 6 * TAU
        sweep('lampiao-haste', [(x + .055 * k * math.sin(a), y - .215 * k, z + .055 * k * math.cos(a)), (x + .074 * k * math.sin(a), y - .07 * k, z + .074 * k * math.cos(a))], (0, 0, 1), .012, .012, part, IRON, ch=.002, dense=.5)
    stud('lampiao-base', (x, y - .215 * k, z), (0, -1, 0), .066 * k, part, IRON, h=.5, sides=6)


def slab(part, w, d, paint=None):
    """Degrau de lajes na frente da porta."""
    def stone(s):
        k = (s.x + .12 * noise(s.p, 4)) / .42
        r = (s.z + .1 * noise(s.p, 5, 2)) / .4
        g = np.minimum(np.minimum(k - np.floor(k), 1 - k + np.floor(k)), np.minimum(r - np.floor(r), 1 - r + np.floor(r)))
        col = rgb('#b9b0a6') * (.82 + .3 * tiles.rand(np.floor(k), np.floor(r)))[:, None] * (1 + .06 * noise(s.p, 24))[:, None]
        return shaded(s, blend(col, rgb('#6d6468'), smooth(.07, .025, g))), np.zeros(len(col))
    block('degrau', (0, .005, d / 2), (w, .05, d), part, paint or stone, ch=.015, dense=.9)


def small_gable(part, roof_kw, z0, z1, paint, front=True, board=None, name='alpendre'):
    """Telhadinho de duas águas com a cumeeira para a frente, de z0 (parede) até z1."""
    r = Roof(**roof_kw)
    d, c = z1 - z0, (z0 + z1) / 2
    r.centre = np.array([r.centre[0], r.centre[1], r.centre[2] + c])
    for a in (90, -90): slope(f'{name}-agua', r, a, -d / 2, d / 2, part, cols=2, under=.06)
    barge(f'{name}-testeira', r, 0, d / 2 - .01, paint, w=.06, h=.15, part=part, down=.02, n=7)
    cx, cy, cz = r.centre
    ridge(f'{name}-cumeeira', [(cx, cy + r.y(1.) + .02, z1 + .03), (cx, cy + r.y(1.) + .02, z0)], part, r=.075, step=.26)
    if front: gable(f'{name}-oitao', r, 0, d / 2 - .09, r.reach - .14, floor=r.y0 + .04, part=part, skin=False, paint=board or wood(STYLE['beam'], 1, planks=.14, across=0))
    return r


def mat(color='#b98a52', edge='#6b4630', z=.36, w=.98, d=.58):
    """Capacho trançado com coração, entre a soleira e o degrau."""
    a, b = rgb(color), rgb(edge)

    def braid(s):
        u, v = s.x, s.z - z
        e = np.minimum(w / 2 - np.abs(u), d / 2 - np.abs(v))
        k = np.sin(u * 150 + 2.4 * np.sign(np.sin(v * 95))) * .5 + .5
        col = a * (.74 + .3 * k + .1 * noise(s.p, 30))[:, None]
        col = blend(col, b * (.85 + .3 * k)[:, None], np.maximum(smooth(.075, .06, e), smooth(1.06, .94, heart_at(u, -v, .15))))
        return shaded(s, col), np.zeros(len(col))
    block('capacho', (0, .05, z), (w, .035, d), 'porch', braid, ch=.012, dense=1.4)


# ---------- Chaminé ----------
def chimney(at, base, top, w, st, pots=1, lean=.02):
    x, z = at
    s = masonry(st['stone'])
    ys = np.linspace(base, top, 5)
    path = np.stack([x + lean * np.sin((ys - base) * 2.1), ys, np.full(5, z)], 1)
    wide = np.linspace(w * 1.16, w * .94, 5)
    sweep('chamine', path, (0, 0, 1), wide, wide, 'top', s, ch=.03)
    X, Z = path[-1][0], z
    block('chamine-gola', (X, top + .02, Z), (w * 1.22, .13, w * 1.22), 'top', plain(st['stone']), ch=.03)
    block('chamine-tampa', (X, top + .13, Z), (w * 1.06, .1, w * 1.06), 'top', plain(st['stone']), ch=.03)
    out = []
    for k in range(pots):
        px = X + (k - (pots - 1) / 2) * w * .5
        r = curve([(0, .12), (.5, .095), (.82, .1), (.9, .13), (1, .125)])
        grid('chamine-pote', lambda u, v: (px + r(v) * np.sin(u * TAU), top + .16 + .3 * v, Z + r(v) * np.cos(u * TAU)), 12, 6, 'top', plain('#c9694d', light=.2), lip=(0, .02), lip_depth=.06)
        out.append([round(px, 3), round(top + .48, 3), round(Z, 3)])
    return out


def eyes(roof, x, part, st, width=1.1, base=.35, rise=.62, depth=1.6, name='agua-furtada', bow=.12):
    """Água-furtada: casinha com janela saindo da água da frente."""
    y = float(roof.height(roof.reach * (1 - base)))
    front = roof.reach * (1 - base)
    z1, half = front + .06, width / 2
    r = small_gable(part, dict(reach=half + .16, y0=y + .62, rise=rise, flare=.35, centre=(x, 0, 0)), z1 - depth, z1 + .22, wood(st['frame'], 0, grain=.07), front=False, name=name)

    def face(u, v):
        a = mix(-half, half, u)
        return x + a, mix(y - .25, r.height(np.abs(a)) - .05, v), np.full_like(a, z1)
    grid(name + '-frente', face, 8, 3, part, wood(st['beam'], 1, planks=.14, across=0), closed=False)
    for s in (1, -1): grid(name + '-lado', (lambda u, v, s=s: (np.full_like(u, x + s * half), mix(y - .3, y + .68, v), mix(z1, z1 - depth, u) if s > 0 else mix(z1 - depth, z1, u))), 2, 1, part, wood(st['beam'], 2, planks=.16, across=1), closed=False, dense=.5)
    with shift(x, 0, z1): opening(part, width * .27, y + .06, y + .62, bow, .02, wood(st['frame'], 1, grain=.07), width=.07, deep=.08, cross=(1, 0), name=name + '-vidro')
    return r


def body_ghost(w, d):
    """O corpo da casa, só para fazer sombra no telhado."""
    x, z = w / 2 + WALL_T / 2 - .01, d / 2 + WALL_T / 2 - .01
    line = np.array([(x, z), (x, -z), (-x, -z), (-x, z)])
    grid('corpo', lambda u, v: (line[np.round(u * 4).astype(int) % 4, 0], v * H, line[np.round(u * 4).astype(int) % 4, 1]), 4, 1, 'x', None, kind='ghost')


def corners(w, d, st, size=.26, kind='post'):
    """Cunhais: postes de madeira ou pedras nos quatro cantos."""
    for sx in (1, -1):
        for sz in (1, -1):
            x, z = sx * (w / 2 + WALL_T / 2 - size / 2 + .03), sz * (d / 2 + WALL_T / 2 - size / 2 + .03)
            if kind == 'post':
                block('cunhal', (x, 1.2, z), (size, 2.42, size), 'top', wood(st['beam'], 1), axis=1, ch=.03, dense=.5, dup='cunhal')
                block('cunhal-pe', (x, .2, z), (size + .1, .42, size + .1), 'top', plain(st['stone']), axis=1, ch=.04, dense=.5, dup='cunhal-pe')
            else:
                for k in range(8):
                    q = size + (.14 if k % 2 else .02)
                    block('cunhal', (sx * (w / 2 + WALL_T / 2 - q / 2 + .04), .15 + k * .3, sz * (d / 2 + WALL_T / 2 - q / 2 + .04)), (q, .285, q), 'top', plain(st['stone']), axis=1, ch=.035, dense=.4, dup=f'pedra{k % 2}')


def bulbs(points, part, every=.42, drop=.16):
    """Cordão de luzinhas entre pontos."""
    for a, b in zip(points, points[1:]):
        a, b = np.asarray(a, float), np.asarray(b, float)
        n = max(2, round(np.linalg.norm(b - a) / every))
        t = np.linspace(0, 1, n * 2 + 1)
        path = a + (b - a) * t[:, None] - np.array([0, 1, 0]) * (4 * t * (1 - t) * drop)[:, None]
        tube('fio', path, .009, part, IRON, sides=4, dense=(3, .1), dup='fio')
        for k in range(1, n * 2, 2): ball('luzinha', path[k] - (0, .045, 0), .042, part, lamp, kind='glass', dense=.5, dup='luz')


# ---------- As casas ----------
def casinha():
    """Casinha de conto de fadas: telha escama, telhado que desce em curva e chaminé de pedra torta."""
    w, d = SIZE['casinha']
    st = dict(frame='#fff6e8', beam='#8a5a3c', stone='#a9a3a0', flowers=(0, 2, 3), bow=.2, mark='#ffd9e2', cloth='#e8829f')
    STYLE.update(st, roof_tile=(1.8, 1.5), roof_rows=6, wall_tile=(3, H), gable_from=1.0)
    stage(0, 0, 0)
    body_ghost(w, d)
    r, L, sag = Roof(d / 2 + .52, 2.32, 2.3, flare=.6), w / 2 + .42, .011
    front = slope('agua', r, 0, -L, L, sag=sag)
    slope('agua-tras', r, 180, -L, L, sag=sag)
    cream = wood(st['frame'], 0, grain=.07)
    for a in (90, -90):
        gable('oitao', r, a, w / 2 + WALL_T / 2, d / 2 + WALL_T / 2)
        barge('testeira', r, a, L - .02, cream, h=.2, down=-.04)
        s = 1 if a > 0 else -1
        # Janelinha redonda do sótão.
        a0, z = np.linspace(0, TAU, 20, endpoint=False), s * (w / 2 + WALL_T / 2 + .02)
        grid('olho-vidro', lambda u, v: (np.full_like(u, z), 3.1 + .27 * (1 - v) * np.cos(u * TAU), -s * .27 * (1 - v) * np.sin(u * TAU) * -1), 18, 2, 'top', lambda q: (pane()(type('P', (), dict(u=q.z / .54 + .5, v=(q.y - 2.83) / .54, far=q.far))())), kind='glass')
        ring_ = np.stack([np.full(20, z), 3.1 + .29 * np.cos(a0), .29 * np.sin(a0)], 1)
        trim('olho-moldura', ring_, np.tile([s, 0, 0.], (20, 1)), .1, .05, 'top', cream)
        for p, q in (((z + s * .02, 2.83, 0), (z + s * .02, 3.37, 0)), ((z + s * .02, 3.1, -.27), (z + s * .02, 3.1, .27))): sweep('olho-travessa', [p, q], (s, 0, 0), .035, .03, 'top', cream, ch=.006)
    ridge('cumeeira', [(x, r.y(1.) + sag * x * x + .03, 0) for x in np.linspace(-L - .04, L + .04, 9)], r=.13)
    for s in (1, -1): ball('cumeeira-bola', (s * (L + .08), r.y(1.) + sag * L * L + .12, 0), .12, 'top', cream)
    eyes(r, 0, 'top', st, width=1.2, base=.36, rise=.62)
    corners(w, d, st)
    for z, s in ((d / 2, 1), (-d / 2, -1)): block('frechal', (0, 2.33, z + s * .11), (w + .2, .16, .1), 'top', wood(st['beam'], 0))
    smoke = chimney((1.9, -.95), 2.9, 5.15, .62, st, lean=.05)
    bulbs([(x, 2.16, d / 2 + .5) for x in (-3.1, -1.55, 0, 1.55, 3.1)], 'top', drop=.12)
    window(st)
    inside(st)
    door(dict(st, step='#a9a3a0'))
    stage(120, 0, 60)
    ghost_wall(1.6)
    slab('porch', 1.9, 1.1)
    mat()
    for s in (1, -1):
        x = s * .9
        POSTS.append([x, .98, .08])
        block('esteio', (x, 1.03, .98), (.12, 2.0, .12), 'porch', wood(st['beam'], 1), axis=1)
        block('esteio-pe', (x, .12, .98), (.22, .24, .22), 'porch', plain(st['stone']), axis=1, ch=.03)
        sweep('mao-francesa', [(x, 1.55, .96), (x, 1.84, .86), (x, 2.02, .6)], (1, 0, 0), .07, .07, 'porch', wood(st['beam'], 1))
        block('viga', (x, 2.06, .55), (.12, .14, 1.15), 'porch', wood(st['beam'], 2), axis=2)
    block('viga-frente', (0, 2.06, .98), (1.98, .14, .12), 'porch', wood(st['beam'], 0))
    small_gable('porch', dict(reach=1.16, y0=2.06, rise=.86, flare=.5), -.1, 1.26, cream, board=wood('#f1dcc0', 1, planks=.13, across=0))
    badge('alpendre-coracao', heart, lambda dx, dy: (np.stack([dx, 2.46 + dy, np.full_like(dx, 1.172)], 1), np.tile([0, 0, 1.], (len(dx), 1))), .15, .04, 'porch', plain('#d8485f', light=.3), seg=30)
    lantern('porch', (0, 1.99, .6), chain=.04)
    for s in (1, -1): pot('porch', (s * .88, 0, 1.28), '#c9694d', s)
    return smoke


def pot(part, at, color, seed=0, r=.15, colors=(0, 2, 1)):
    x, y, z = at
    f = curve([(0, .66), (.75, 1), (.8, 1.16), (1, 1.16)])
    grid('vaso', lambda u, v: (x + r * f(v) * np.sin(u * TAU), y + .27 * v, z + r * f(v) * np.cos(u * TAU)), 10, 5, part, plain(color, light=.25), lip=(0, .015), lip_depth=.05, dense=.7)
    with shift(x, 0, z): flowers(part, -.1, .1, y + .3, -.03, seed=7 + seed, n=6, colors=colors)


def chale():
    """Chalé da serra: telhado alto até quase o chão, toras, sacada com flores no oitão."""
    w, d = SIZE['chale']
    st = dict(frame='#6b432b', beam='#7a4d31', stone='#a9a3a0', flowers=(3, 1, 2), cross=(1, 1), curtain='#f6d9d9', mark='#f6e0bd', cloth='#c8434f', box_paint=wood('#6b432b', 0))
    STYLE.update(st, roof_tile=(2.0, 1.5), roof_rows=5, wall_tile=(3, H), gable_from=.5, gable_scale=.6)
    stage(0, 0, 0)
    body_ghost(w, d)
    r, L = Roof(w / 2 + .78, 2.06, 3.7, flare=.12), d / 2 + .85
    for a in (90, -90): slope('agua', r, a, -L, L)
    carved, f = wood('#8f5d3c', 0), d / 2 + WALL_T / 2
    for a in (0, 180):
        gable('oitao', r, a, f, w / 2 + WALL_T / 2)
        barge('testeira', r, a, L - .03, carved, w=.09, h=.3, down=-.02)
        s = 1 if a == 0 else -1
        # Madeiramento aparente: travessas e tesoura.
        for y, half in ((2.5, w / 2 + .1), (4.05, 2.0)): block('travessa', (0, y, s * (f + .07)), (2 * half, .18, .16), 'top', wood(st['beam'], 0))
        block('pendural', (0, 4.75, s * (L - .1)), (.13, 1.35, .12), 'top', wood(st['beam'], 1), axis=1)
        block('tirante', (0, 4.45, s * (L - .1)), (2.0, .14, .12), 'top', wood(st['beam'], 0))
        for k in (1, -1): sweep('escora', [(k * .06, 4.5, s * (L - .1)), (k * .72, 4.98, s * (L - .1))], (0, 0, 1), .09, .09, 'top', wood(st['beam'], 0))
        badge('oitao-coracao', heart, lambda dx, dy, s=s: (np.stack([dx * s, 4.45 + dy, np.full_like(dx, s * (L - .03))], 1), np.tile([0, 0, float(s)], (len(dx), 1))), .2, .06, 'top', plain('#d8485f', light=.3), seg=30)
        if s > 0:  # porta-janela da sacada
            with shift(0, 0, f):
                for x in (-1.45, 1.45): small_window(x, 2.95, .24, .52, 0, wood(st['frame'], 1))
                opening('top', .5, 2.72, 3.7, .12, .02, wood(st['frame'], 1), cross=(3, 1), curtain='#f6d9d9')
            block('sacada-piso', (0, 2.62, f + .42), (4.9, .12, .84), 'top', wood(st['beam'], 0, planks=.14, across=2))
            for x in (-2.3, -.8, .8, 2.3): sweep('sacada-mao', [(x, 2.12, f + .05), (x, 2.3, f + .42), (x, 2.56, f + .62)], (1, 0, 0), .1, .1, 'top', wood(st['beam'], 2))
            for y in (2.78, 3.2): block('sacada-corrimao', (0, y, f + .8), (4.9, .08, .09), 'top', wood(st['beam'], 0))
            for x in np.linspace(-2.35, 2.35, 19): balustre(x, 2.8, 3.18, f + .8, st)
            for k in (1, -1): block('sacada-lado', (k * 2.4, 3.2, f + .42), (.09, .08, .78), 'top', wood(st['beam'], 2), axis=2); block('sacada-poste', (k * 2.4, 2.98, f + .8), (.12, .62, .12), 'top', wood(st['beam'], 1), axis=1)
            block('sacada-floreira', (0, 3.02, f + .93), (4.3, .17, .18), 'top', wood('#8f5d3c', 0))
            flowers('top', -2.1, 2.1, 3.12, f + .94, seed=5, n=26, colors=(3, 3, 2, 1))
        else: turn_window(st, s * f, 3.0)
    ridge('cumeeira', [(0, r.y(1.) + .04, -L - .05), (0, r.y(1.) + .04, L + .05)], r=.14)
    corners(w, d, st, size=.3)
    smoke = chimney((2.0, -1.3), 3.3, 6.1, .7, st, lean=.03)
    bulbs([(-4.3, 2.35, L - .05), (-2.5, 2.35, L - .05), (0, 2.35, L - .05), (2.5, 2.35, L - .05), (4.3, 2.35, L - .05)], 'top', drop=.14)
    window(st)
    inside(st)
    door(dict(st, frame='#6b432b', mark='#f6e0bd'))
    stage(120, 0, 60)
    ghost_wall(1.6)
    slab('porch', 2.1, 1.1)
    mat('#a8744a', '#5a3626')
    for s in (1, -1):
        x = s * .95
        POSTS.append([x, 1.0, .09])
        tube('tora', [(x, 0, 1.0), (x, .6, 1.0), (x, 1.3, 1.0), (x, 2.2, 1.0)], lambda t: .085 - .012 * math.sin(t * 9), 'porch', wood(st['beam'], 1), up=(0, 0, 1), sides=9)
        sweep('mao-francesa', [(x, 1.6, .97), (x, 1.85, .82), (x, 2.02, .5)], (1, 0, 0), .07, .07, 'porch', wood(st['beam'], 1))
        lantern('porch', (x, 2.0, 1.14), chain=.1, size=.95)
    block('viga-frente', (0, 2.12, 1.0), (2.3, .15, .15), 'porch', wood(st['beam'], 0))
    lenha('porch', (1.32, 0, .3))
    return smoke


def lenha(part, at):
    """Pilha de lenha."""
    x, y, z = at
    for i, (dx, dy) in enumerate([(-.17, 0), (0, 0), (.17, 0), (-.085, .145), (.085, .145), (0, .29)]):
        c = (x + dx, y + .08 + dy, z)

        def end(s, c=c):
            q = np.hypot(s.x - c[0], s.y - c[1])
            face = np.abs(s.n[:, 2]) > .7
            col = np.where(face[:, None], rgb('#e6c08c') * (1 + .12 * np.sin(q * 260))[:, None], rgb('#6b4630') * (1 + .2 * noise(s.p, (30, 30, 5)))[:, None])
            return shaded(s, blend(col, rgb('#6b4630'), smooth(.066, .074, q))), np.zeros(len(col))
        tube('lenha', [(c[0], c[1], z + .24), (c[0], c[1], z), (c[0], c[1], z - .24)], .08, part, end, sides=8, sharp=40)


def balustre(x, y0, y1, z, st):
    grid('balaustre', lambda u, v: (x + mix(-1, 1, u) * curve([(0, .045), (.3, .06), (.5, .028), (.7, .06), (1, .045)])(v), mix(y0, y1, v), np.full_like(u, z)), 1, 6, 'top', wood(st['beam'], 1), closed=False, solid=.03, dense=.6, inner=.6, dup='balaustre')


def small_window(x, y, half, high, bow, paint):
    with shift(x, 0, 0): opening('top', half, y, y + high, bow, .02, paint, width=.075, deep=.085, cross=(1, 1), curtain='#f7dfe6', name='janelinha')


def turn_window(st, z, y):
    """Janela no oitão de trás: modelada de frente e girada."""
    n = len(PIECES)
    opening('top', .3, y, y + .7, 0, .02, wood(st['frame'], 1), width=.08, deep=.08, cross=(1, 1), name='janela-tras')
    for p in PIECES[n:]:  # gira 180° em volta de y e leva para a parede de trás
        p['verts'] = p['verts'] * (-1, 1, -1) + (0, 0, z)


def campo():
    """Casa de campo: tábuas claras, telhado largo com duas águas-furtadas e varanda corrida com colunas brancas."""
    w, d = SIZE['campo']
    st = dict(frame='#ffffff', beam='#f3ead9', stone='#b5765f', flowers=(1, 2, 4), cross=(1, 2), cut='slats', mark='#8fb7d8', cloth='#7fa8cf', curtain='#ffffff', box_paint=wood('#ffffff', 0, grain=.05))
    STYLE.update(st, roof_tile=(2.0, 1.5), roof_rows=6, wall_tile=(3, H), gable_from=.552, gable_scale=.6)
    stage(0, 0, 0)
    body_ghost(w, d)
    r, L, white = Roof(d / 2 + .5, 2.42, 3.1, flare=.2), w / 2 + .45, wood('#ffffff', 0, grain=.05)
    slope('agua', r, 0, -L, L)
    slope('agua-tras', r, 180, -L, L)
    for a in (90, -90):
        s = 1 if a > 0 else -1
        gable('oitao', r, a, w / 2 + WALL_T / 2, d / 2 + WALL_T / 2)
        barge('testeira', r, a, L - .02, white, h=.26, down=-.04, curl=False)
        n = len(PIECES)
        opening('top', .42, 3.1, 4.05, .2, .02, white, width=.1, deep=.1, cross=(1, 1), curtain='#ffffff', name='janela-oitao')
        for p in PIECES[n:]: x, y, z = p['verts'].T; p['verts'] = np.stack([s * (z + w / 2 + WALL_T / 2), y, -s * x], 1)
    ridge('cumeeira', [(-L - .04, r.y(1.) + .03, 0), (L + .04, r.y(1.) + .03, 0)], r=.12)
    for x in (-2.6, 2.6): eyes(r, x, 'top', st, width=1.35, base=.4, rise=.72, depth=2.4, bow=.1)
    corners(w, d, dict(st, beam='#ffffff'), size=.2)
    # Varanda corrida.
    f, deep = d / 2 + WALL_T / 2, 1.35
    v = Roof(f + deep + .22, 2.1, .32, flare=0, top=f - .02)
    slope('varanda', v, 0, -w / 2 - .35, w / 2 + .35)
    block('varanda-viga', (0, 2.01, f + deep), (w + .44, .18, .13), 'top', white)
    for s in (1, -1): block('varanda-lado', (s * (w / 2 + .1), 2.0, f + deep / 2), (.1, .16, deep), 'top', wood('#ffffff', 2, grain=.05), axis=2)
    smoke = chimney((-3.1, -.9), 4.2, 6.35, .72, dict(st, stone='#b5765f'), pots=2)
    bulbs([(x, 1.97, f + deep + .1) for x in (-5, -2.5, 0, 2.5, 5)], 'top', drop=.16)
    window(st)
    inside(st)
    door(dict(st, beam='#ffffff', mark='#e9b44c', panels=True, step='#b5765f'))
    # Coluna: a viga está a 2,03 m.
    stage(160, 0, 60)
    block('coluna', (0, .97, 0), (.15, 1.88, .15), 'post', wood('#ffffff', 1, grain=.05), axis=1, ch=.025)
    block('coluna-pe', (0, .2, 0), (.24, .4, .24), 'post', plain('#b5765f'), axis=1, ch=.03)
    block('coluna-topo', (0, 1.87, 0), (.24, .1, .24), 'post', wood('#ffffff', 0, grain=.05), ch=.02)
    for s in (1, -1): sweep('coluna-renda', [(s * .06, 1.46, 0), (s * .17, 1.7, 0), (s * .42, 1.87, 0)], (0, 0, 1), .06, .07, 'post', wood('#ffffff', 0, grain=.05))
    stage(120, 0, 60)
    ghost_wall(1.6)
    slab('porch', 2.0, 1.35, wood('#c9a27a', 0, planks=.15, across=2))
    mat('#5f86b0', '#f3ead9')
    lantern('porch', (0, 2.06, .75), chain=.1, size=1.1)
    for s in (1, -1): pot('porch', (s * .98, 0, .3), '#6f9bc4', s, colors=(1, 2, 4))
    return smoke


def casarao():
    """Casarão: telhado de quatro águas, torrinhas nos cantos da frente, frontão no meio e colunas na porta."""
    w, d = SIZE['casarao']
    st = dict(frame='#fbf3e3', beam='#efe2c8', stone='#c9bfae', flowers=(3, 0, 2), bow=.24, cross=(1, 2), shutters=False, keystone=True, curtain='#f7dfe6', mark='#d8a63c', cloth='#a8324a', box_paint=plain('#c9bfae'))
    STYLE.update(st, roof_tile=(1.8, 1.5), roof_rows=6, wall_tile=(3, H), gable_from=1.12, gable_scale=.6)
    stage(0, 0, 0)
    body_ghost(w, d)
    cream, f, over = plain(st['frame']), d / 2 + WALL_T / 2, .5
    D, W, flat = d / 2 + over, w / 2 + over, 1.9
    r = Roof(D, 2.5, 3.0, flare=.34, top=0)
    hip = lambda t, s: s * mix(W, flat, np.asarray(t, float))
    for a in (0, 180): slope('agua', r, a, lambda t: hip(t, -1), lambda t: hip(t, 1), cols=10)
    for a in (90, -90): slope('agua-lado', r, a, lambda t: -r.out(t), lambda t: r.out(t), reach=W, top=flat, cols=7)
    t = np.linspace(0, 1, 9)
    for sx in (1, -1):
        for sz in (1, -1):  # na frente, o espigão nasce atrás da torrinha
            ridge('espigao', [(sx * hip(q, 1), r.y(q) + .04, sz * r.out(q)) for q in (np.linspace(.22, 1, 8) if sz > 0 else t)], r=.11)
        finial((sx * flat, r.y(1.) + .1, 0), st)
    ridge('cumeeira', [(-flat, r.y(1.) + .05, 0), (flat, r.y(1.) + .05, 0)], r=.14)
    # Cornija em volta, com dentinhos.
    for z, s in ((f, 1), (-f, -1)): block('cornija', (0, 2.36, z + s * .1), (w + .5, .2, .24), 'top', cream, ch=.05); block('cornija-baixo', (0, 2.2, z + s * .05), (w + .3, .1, .12), 'top', cream)
    for x, s in ((w / 2 + .08, 1), (-w / 2 - .08, -1)): block('cornija', (x + s * .1, 2.36, 0), (.24, .2, d + .5), 'top', cream, axis=2, ch=.05); block('cornija-baixo', (x + s * .05, 2.2, 0), (.12, .1, d + .3), 'top', cream, axis=2)
    # Frontão do meio, saindo do telhado.
    g = small_gable('top', dict(reach=2.15, y0=3.15, rise=1.55, flare=.1), .6, f + .42, cream, front=False, name='frontao')
    grid('frontao-parede', lambda u, v: (mix(-1.85, 1.85, u), mix(2.4, g.height(np.abs(mix(-1.85, 1.85, u))) - .05, v), np.full_like(u, f + .16)), 14, 5, 'top', plain(st['beam'], tint=0), closed=False)
    for s in (1, -1): grid('frontao-lado', (lambda u, v, s=s: (np.full_like(u, s * 1.85), mix(2.4, 3.36, v), mix(f + .16, 1.2, u) if s > 0 else mix(1.2, f + .16, u))), 2, 1, 'top', plain(st['beam']), closed=False, dense=.5)
    with shift(0, 0, f + .16):
        opening('top', .42, 2.75, 3.62, .26, .02, cream, width=.11, deep=.1, cross=(1, 1), curtain='#f7dfe6', name='frontao-janela')
        for s in (1, -1): small_window(s * 1.15, 2.78, .24, .62, .14, cream)
        badge('frontao-brasao', heart, lambda dx, dy: (np.stack([dx, 4.24 + dy, np.full_like(dx, .0)], 1), np.tile([0, 0, 1.], (len(dx), 1))), .17, .05, 'top', plain('#d8a63c', light=.35), seg=30)
    for sx in (1, -1): turret((sx * (w / 2 + .02), f - .14), st, sx)
    corners(w, d, st, size=.34, kind='quoin')
    smoke = chimney((4.0, -1.2), 3.6, 6.0, .72, st, pots=2) + chimney((-4.0, -1.2), 3.6, 6.0, .72, st, pots=2)
    bulbs([(x, 2.14, f + .34) for x in (-4.6, -2.3, 0, 2.3, 4.6)], 'top', drop=.12)
    window(st)
    inside(st)
    door(dict(st, panels=True, step='#c9bfae'))
    stage(120, 0, 60)
    ghost_wall(1.8)
    slab('porch', 2.5, 1.35, plain('#d8cfbf'))
    mat('#a8324a', '#e6b04a')
    for s in (1, -1):
        x, z = s * .98, 1.08
        POSTS.append([x, z, .15])
        block('coluna-base', (x, .14, z), (.36, .2, .36), 'porch', cream, axis=0, ch=.03)
        q = curve([(0, .15), (.04, .15), (.07, .125), (.5, .118), (.92, .1), (.95, .13), (1, .13)])
        grid('coluna', lambda u, v, x=x: (x + q(v) * (1 + .03 * np.cos(u * TAU * 10) * (np.abs(v - .5) < .42)) * np.sin(u * TAU), .22 + 1.72 * v, z + q(v) * np.cos(u * TAU)), 20, 0, 'porch', cream, vs=[0, .04, .07, .1, .5, .9, .92, .95, 1], dense=.8)
        block('coluna-topo', (x, 1.98, z), (.34, .1, .34), 'porch', cream, ch=.02)
        lantern('porch', (s * .62, 2.03, 1.08), chain=.06, size=1.0)
        pot('porch', (s * 1.12, 0, 1.42), '#c9bfae', s, r=.17, colors=(3, 0, 2))
    block('entablamento', (0, 2.13, .62), (2.4, .2, 1.2), 'porch', cream, ch=.03, dense=.6)
    block('sacada', (0, 2.28, .64), (2.6, .1, 1.3), 'porch', cream, ch=.03, dense=.6)
    for k in np.linspace(-1.15, 1.15, 10): rail_post(k, 1.2, cream)
    for s in (1, -1):
        for z in (.3, .6, .9): rail_post(s * 1.2, z, cream)
        block('sacada-lado', (s * 1.2, 2.72, .66), (.09, .07, 1.16), 'porch', cream, axis=2)
    block('sacada-corrimao', (0, 2.72, 1.2), (2.5, .07, .1), 'porch', cream)
    return smoke


def rail_post(x, z, paint):
    q = curve([(0, .035), (.3, .05), (.55, .024), (1, .035)])
    grid('balaustre', lambda u, v: (x + q(v) * np.sin(u * TAU), 2.32 + .38 * v, z + q(v) * np.cos(u * TAU)), 6, 4, 'porch', paint, dense=.5, dup='balaustre')


def finial(at, st, part='top', size=1.0):
    """Ponteira dourada."""
    x, y, z = at
    r = curve([(0, .07), (.12, .05), (.3, .11), (.48, .04), (.62, .065), (.76, .025), (1, .004)])
    grid('ponteira', lambda u, v: (x + size * r(v) * np.sin(u * TAU), y + size * .72 * v, z + size * r(v) * np.cos(u * TAU)), 10, 12, part, plain('#d8a63c', light=.4), dense=.6)


def turret(at, st, s):
    """Torrinha redonda pendurada no canto da frente."""
    x, z = at
    cream = plain(st['frame'])
    R = curve([(1.5, .10), (1.75, .42), (2.05, .72), (2.2, .86), (3.72, .86)])
    grid('torre-pe', lambda u, v: (x + R(mix(1.5, 2.2, v)) * np.sin(u * TAU), mix(1.5, 2.2, v), z + R(mix(1.5, 2.2, v)) * np.cos(u * TAU)), 20, 6, 'top', cream, dense=.7)
    ball('torre-pingente', (x, 1.48, z), .12, 'top', plain('#d8a63c', light=.4))
    grid('torre', lambda u, v: (x + .86 * np.sin(u * TAU), mix(2.2, 3.72, v), z + .86 * np.cos(u * TAU)), 20, 2, 'top', None, kind='tile', tile=STYLE['wall_tile'])
    p = PIECES[-1]
    p['tint'] = 'wall'
    p['corner'] = [(c, [(a * 6 / 5.4, 1.15 + (b * .72)) for a, b in uv]) for c, uv in p['corner']]
    for y in (2.22, 3.7): tube('torre-anel', [(x + .9 * math.sin(a), y, z + .9 * math.cos(a)) for a in np.linspace(0, TAU, 25)], .06, 'top', cream, sides=6)
    for k in range(4):
        a = deg(45 * s) + (k - 1.5) * deg(58)
        n = len(PIECES)
        opening('top', .19, 2.55, 3.2, .16, .03, cream, width=.07, deep=.08, cross=(0, 1), curtain='#f7dfe6', name='torre-janela')
        for q in PIECES[n:]:
            v = q['verts'] + (0, 0, .855)
            q['verts'] = np.stack([v[:, 0] * math.cos(a) + v[:, 2] * math.sin(a) + x, v[:, 1], v[:, 2] * math.cos(a) - v[:, 0] * math.sin(a) + z], 1)
    cone = Roof(1.16, 3.66, 2.25, flare=.35, top=.02)
    tw, th = STYLE['roof_tile']
    row, n, V, faces, corner = th / STYLE['roof_rows'], 10, [], [], []
    m, around = 20, 4  # quatro azulejos em volta
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        a = np.linspace(0, TAU, m + 1)
        base = sum(len(v) for v in V)
        for rr, y in ((cone.out(t0) - .01, cone.y(t0) - (.07 if not k else .03)), (cone.out(t0) + .03, cone.y(t0)), (cone.out(t1), cone.y(t1))): V.append(np.stack([x + rr * np.sin(a), np.full(m + 1, y), z + rr * np.cos(a)], 1))
        U = a / TAU * around * tw
        for i in range(m):
            q0, q1, q2 = base + i, base + m + 1 + i, base + 2 * (m + 1) + i
            faces += [(q0, q0 + 1, q1 + 1, q1), (q1, q1 + 1, q2 + 1, q2)]
            corner += [(0, [(U[i], k * row + .002), (U[i + 1], k * row + .002), (U[i + 1], k * row + .02), (U[i], k * row + .02)]), (0, [(U[i], k * row + .02), (U[i + 1], k * row + .02), (U[i + 1], (k + 1) * row), (U[i], (k + 1) * row)])]
    V = np.concatenate(V)
    elo_kit.add('torre-telhado', V, faces, np.zeros((len(V), 2)), corner, [(1, 1)], 'top', None, kind='tile', tile=(tw, th), sharp=35)
    PIECES[-1]['tint'] = 'roof'
    grid('torre-forro', lambda u, v: (x + mix(.8, 1.14, v) * np.sin(u * TAU), np.full_like(u, 3.6), z + mix(.8, 1.14, v) * np.cos(u * TAU)), 20, 1, 'top', cream, dense=.4)
    finial((x, cone.y(1.) - .05, z), st, size=1.15)


TILES = dict(
    casinha=(lambda: tiles.scales(), lambda: tiles.wall(tiles.plaster)),
    chale=(lambda: tiles.shakes(), lambda: tiles.wall(tiles.logs, foot=((.2, 7), (.18, 8)))),
    campo=(lambda: tiles.shakes(rows=6, grain=.05, jitter=.015, cols=8), lambda: tiles.wall(tiles.clapboard, stone='#b5765f')),
    casarao=(lambda: tiles.scales(point=1, sag=.6, cols=6), lambda: tiles.wall(tiles.manor, foot=((.38, 6),), stone='#b9b2a8'))
)

CARE = dict(window=2.6, inside=1.8, leaf=2.6, frame=1.6, porch=1.5, post=1.2)  # o que se vê de perto ganha mais textura

if __name__ == '__main__':
    name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    smoke = globals()[name]()
    mask = lambda k: 1 - .5 * k  # nunca zero: o WebP descarta a cor do que é transparente
    for which, make in zip(('roof', 'wall'), TILES[name]):
        img = make()[0]
        img[..., 3] = mask(img[..., 3])
        elo_kit.save_image(f'{out}-{which}.png', img)
    for p in PIECES: p['charts'] = [(a * CARE.get(p['part'], 1), b * CARE.get(p['part'], 1)) for a, b in p['charts']]
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest), alpha=mask, extras=dict(smoke=smoke, lamps=LAMPS, posts=POSTS))
