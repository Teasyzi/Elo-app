"""Equipamento das skins: capacetes modelados um a um, vidro, luz acesa, tecido de galáxia, mangueiras, caixas e letras.
Cada capacete tem a forma do de verdade (ver os arquivos de skins/); aqui ficam só as ferramentas."""
import math
from contextlib import contextmanager

import numpy as np

import elo_kit
from elo_kit import TAU, along, blend, block, curve, grid, mix, noise, rgb, smooth, stage, stud, trim, tube
from plush_kit import ball, shaded, turn, unit, way
from wear_kit import tones

HEAD = np.array([0, 1.305, .006])


# ---------- Tintas ----------
def solid(base, marks=None, shine=.0, gloss=.35, grime=.0):
    """Superfície lisa pintada: casco, plástico, borracha. marks(s, cor) desenha por cima; shine: de 0 (fosco) a 1 (metal)."""
    b, d, l = tones(base)

    def paint(s):
        col = np.repeat(b[None], len(s.x), 0) * (1 + .03 * noise(s.p, 26))[:, None]
        if grime: col = blend(col, d, grime * smooth(.1, .8, noise(s.p, 14)))
        m = np.full(len(s.x), float(shine))
        if marks is not None:
            out = marks(s, col)
            col, m = out if isinstance(out, tuple) else (out, m)
        lit = np.clip(m - 1, 0, 1)
        dark = blend(col, col * .5, .5 * smooth(.05, -.9, s.n[:, 1]))
        dark = blend(shaded(s, blend(dark, np.minimum(dark * 1.3 + .05, 1), gloss * smooth(.25, 1, s.n[:, 1]))), np.minimum(dark * 1.4 + .08, 1), .6 * s.edge)
        return blend(dark, col, lit), m
    return paint


def glow(color, core=None, k=1.0):
    """Luz acesa: a cor aparece inteira, de dia e de noite. core(s): onde fica quase branca (0 a 1)."""
    c = rgb(color)

    def paint(s):
        col = np.repeat(c[None], len(s.x), 0)
        if core is not None: col = blend(col, np.minimum(c * .5 + .6, 1), core(s))
        return col, np.full(len(s.x), 1 + k)
    return paint


def chrome(base='#aeb9c9', dark='#39435c', light='#ffffff', bands=None):
    """Metal polido: céu em cima, horizonte escuro e chão claro, como um espelho."""
    b, d, l = rgb(base), rgb(dark), rgb(light)

    def paint(s):
        n = s.n[:, 1]
        col = np.repeat(b[None], len(n), 0) * (1 + .03 * noise(s.p, 40))[:, None]
        col = blend(col, l, .7 * smooth(.35, .9, n))
        col = blend(col, d, .75 * smooth(.22, .0, np.abs(n + .06)))
        col = blend(col, b * .8 + .12, .6 * smooth(-.35, -.9, n))
        if bands is not None: col = bands(s, col)
        return blend(shaded(s, col, .8), l, .8 * s.edge), np.ones(len(n))
    return paint


def nebula(*colors, size=7, seed=0):
    """Cores da galáxia para peças kind='cosmos': manchas que se misturam. O jogo faz as nuvens e as estrelas em cima."""
    C = [rgb(c) for c in colors]

    def paint(s):
        col = np.repeat(C[0][None], len(s.x), 0)
        for i, c in enumerate(C[1:]): col = blend(col, c, smooth(-.05, .45, noise(s.p + (i + 1) * 3.7 + seed, (size, size * .7, size), 3 + i)))
        return col, np.zeros(len(col))
    return paint


def band(v, at, half, color, soft=.0012):
    """Marca: faixa de meia largura half onde v(s) vale at."""
    c = rgb(color)
    return lambda s, col: blend(col, c, smooth(half + soft, half - soft, np.abs(v(s) - at)))


def seam(v, at, w=.0022, k=.75):
    """Marca: costura ou junta de chapa."""
    return lambda s, col: blend(col, col * .42, k * smooth(w, w * .3, np.abs(v(s) - at)))


def both(*marks):
    def all_(s, col):
        for m in marks: col = m(s, col)
        return col
    return all_


FONT = {'A': '01110 10001 10001 11111 10001 10001 10001', 'C': '01111 10000 10000 10000 10000 10000 01111', 'D': '11110 10001 10001 10001 10001 10001 11110', 'E': '11111 10000 10000 11110 10000 10000 11111', 'F': '11111 10000 10000 11110 10000 10000 10000',
        'G': '01111 10000 10000 10111 10001 10001 01111', 'I': '111 010 010 010 010 010 111', 'K': '10001 10010 10100 11000 10100 10010 10001', 'L': '10000 10000 10000 10000 10000 10000 11111', 'M': '10001 11011 10101 10101 10001 10001 10001',
        'N': '10001 11001 10101 10101 10011 10001 10001', 'O': '01110 10001 10001 10001 10001 10001 01110', 'P': '11110 10001 10001 11110 10000 10000 10000', 'R': '11110 10001 10001 11110 10100 10010 10001', 'S': '01111 10000 10000 01110 00001 00001 11110',
        'T': '11111 00100 00100 00100 00100 00100 00100', 'U': '10001 10001 10001 10001 10001 10001 01110', 'V': '10001 10001 10001 10001 10001 01010 00100', 'X': '10001 10001 01010 00100 01010 10001 10001', '0': '01110 10001 10011 10101 11001 10001 01110',
        '1': '00100 01100 00100 00100 00100 00100 01110', '2': '01110 10001 00001 00110 01000 10000 11111', '7': '11111 00001 00010 00100 00100 01000 01000', '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00001 01110', 'Y': '10001 10001 01010 00100 00100 00100 00100', ' ': '00 00 00 00 00 00 00'}


def letters(text, dx, dy, high, lean=0.0, fat=0.0):
    """Máscara (0 a 1) de um texto centrado em (0, 0). dx: para a direita de quem lê; dy: para cima. lean: itálico;
    fat: quanto o traço engorda, em pontos da letra."""
    rows = [FONT[c].split() for c in text]
    wide = sum(len(r[0]) + 1 for r in rows) - 1
    px = high / 7
    x, y = np.asarray(dx) - lean * np.asarray(dy), np.asarray(dy)
    i, j = x / px + wide / 2, 3.5 - y / px
    if fat:
        step = fat * px * .5
        return np.max([letters(text, x + a, y + b, high) for a in (-step, 0, step) for b in (-step, 0, step)], 0)
    out, at = np.zeros(np.shape(x)), 0
    for r in rows:
        bits = np.array([[c == '1' for c in line] for line in r])
        n = bits.shape[1]
        for a in (-.28, .28):
            for b in (-.28, .28):  # quatro amostras por ponto: a borda sai macia
                p, q = np.floor(i - at + a).astype(int), np.floor(j + b).astype(int)
                ok = (p >= 0) & (p < n) & (q >= 0) & (q < 7)
                out += .25 * (ok & bits[np.clip(q, 0, 6), np.clip(p, 0, n - 1)])
        at += n + 1
    return out


def ink(mask, color):
    """Marca a partir de uma máscara mask(s)."""
    c = rgb(color)
    return lambda s, col: blend(col, c, np.clip(mask(s), 0, 1))


def front(s): return s.z > .02


def back(s): return s.z < -.02


# ---------- Vidro ----------
@contextmanager
def apart_glass():
    """O vidro é pintado longe das outras peças: não faz sombra no rosto nem pega a sombra do capacete."""
    old = elo_kit.ORIGIN.copy()
    stage(0, 0, 9 * 7)
    yield
    stage(*old)


def glass(name, fn, nu, nv, color, cover=.12, mirror=1.0, weight='head', closed=True, **more):
    """Peça transparente. cover: quanto a cor tapa (0 a 1); mirror: quanto espelha (acima de 1, furta-cor)."""
    c = rgb(color)
    with apart_glass():
        grid(name, fn, nu, nv, 'visor', lambda s: (np.repeat(c[None], len(s.x), 0), np.zeros(len(s.x))), weight, closed=closed, kind=f'visor:{cover}:{mirror}', dense=.15, sharp=80, **more)


# ---------- Cascos ----------
def to(az, el):
    """Direção em graus: az para a esquerda do boneco, el para cima."""
    a, e = np.radians(az), np.radians(el)
    return np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)


def polar(p, at=HEAD):
    """(az, el) em graus de cada ponto, vistos do meio da cabeça."""
    q = p - at
    return np.degrees(np.arctan2(q[:, 0], q[:, 2])), np.degrees(np.arctan2(q[:, 1], np.hypot(q[:, 0], q[:, 2])))


class Shell:
    """Casco em volta da cabeça: elipse achatada, com relevos. size: (lado, cima, baixo, frente, trás)."""
    def __init__(s, size, at=HEAD, n=2.15, relief=None):
        s.size, s.c, s.n, s.relief = size, np.asarray(at, float), n, relief

    def out(s, d, g=0):
        x, y, z = (np.asarray(q, float) for q in d)
        side, up, down, fore, aft = s.size
        r = ((np.abs(x) / side) ** s.n + (np.abs(y) / np.where(y > 0, up, down)) ** s.n + (np.abs(z) / np.where(z > 0, fore, aft)) ** s.n) ** (-1 / s.n)
        if s.relief is not None: r = r + s.relief(np.degrees(np.arctan2(x, z)), np.degrees(np.arctan2(y, np.hypot(x, z))))
        r = r + g
        return s.c[0] + x * r, s.c[1] + y * r, s.c[2] + z * r

    def at(s, az, el, g=0):
        return np.stack(np.broadcast_arrays(*s.out(to(az, el), g)), -1)

    def facing(s, az, el, g=0):
        """Ponto e normal em (az, el)."""
        e = .4
        a, b = s.at(az + e, el, g) - s.at(az - e, el, g), s.at(az, el + e, g) - s.at(az, el - e, g)
        return s.at(az, el, g), unit(np.cross(a, b))


class Opening:
    """Abertura de um casco em volta de uma direção: wide/up/down em graus, n = quão quadrada. Cada ponto da borda fica à
    mesma distância do vizinho, para o canto sair limpo."""
    def __init__(s, el, up, down, wide, n=2.6):
        s.el, s.up, s.down, s.wide, s.n = math.radians(el), up, down, wide, n
        a = np.linspace(0, TAU, 721)
        w = s.reach(a)
        q = np.stack([np.sin(a) * w, np.cos(a) * w], 1)
        run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        s.a, s.run = a, run / run[-1]

    def reach(s, a):
        c, q = np.cos(a), np.sin(a)
        return ((np.abs(q) / s.wide) ** s.n + (np.abs(c) / np.where(c > 0, s.up, s.down)) ** s.n) ** (-1 / s.n)

    def turn(s, u):
        return np.interp(np.asarray(u, float) % 1, s.run, s.a)

    def to(s, a, w):
        """Direção a w graus do centro da abertura, para o lado a."""
        w = np.radians(w)
        x, y, z = np.sin(w) * np.sin(a), np.sin(w) * np.cos(a), np.cos(w)
        c, q = math.cos(s.el), math.sin(s.el)
        return x, y * c + z * q, z * c - y * q

    def shell(s, hull, g=0, grow=0, until=180):
        """Superfície do casco, da borda da abertura (v = 0) até a nuca (v = 1)."""
        def fn(u, v):
            a = s.turn(u)
            return hull.out(s.to(a, mix(s.reach(a) + grow, until, np.asarray(v, float))), g(v) if callable(g) else g)
        return fn

    def pane(s, hull, g=0, grow=0):
        """Superfície que fecha a abertura: do centro (v = 1) até a borda (v = 0)."""
        def fn(u, v):
            a = s.turn(-np.asarray(u, float))  # ao contrário da beirada do casco, para a face ficar para fora
            return hull.out(s.to(a, (s.reach(a) + grow) * (1 - np.asarray(v, float) * .995)), g)
        return fn


def rim(name, fn, w, h, paint, v=.012, n=64, lift=0, part='over', weight='head', **more):
    """Friso na borda de uma superfície fechada."""
    P, N = along(fn, turn(n), np.full(n, float(v)))
    trim(name, P + N * lift, N, w, h, part, paint, weight, **more)


def patch(name, hull, az, el, paint, nu=12, nv=6, g=.004, solid_=.006, part='over', weight='head', **more):
    """Placa sobre o casco: az e el são (de, até), ou funções de (u, v)."""
    A = az if callable(az) else (lambda u, v: mix(az[0], az[1], u))
    E = el if callable(el) else (lambda u, v: mix(el[0], el[1], v))
    fn = lambda u, v: hull.out(to(A(u, v), E(u, v)), g(u, v) if callable(g) else g)
    grid(name, fn, nu, nv, part, paint, weight, closed=False, solid=solid_, **more)
    return fn


def torus(name, at, R, r, paint, part, weight, axis='y', n=40, sides=10, kz=1, **more):
    """Anel. axis: 'y' deitado, 'z' de frente, 'x' de lado."""
    a = np.linspace(0, TAU, n + 1)
    c, q, o = np.sin(a) * R, np.cos(a) * R * kz, a * 0
    P = {'y': (c, o, q), 'z': (c, q, o), 'x': (o, q, c)}[axis]
    tube(name, np.stack(P, 1) + np.asarray(at, float), r, part, paint, weight, sides=sides, up={'y': (0, 1, 0), 'z': (0, 0, 1), 'x': (1, 0, 0)}[axis], sharp=80, **more)


def hose(name, points, r, paint, part='body', weight='chest', ribs=0, n=26, sides=9, **more):
    """Mangueira por pontos. ribs: quantos anéis (sanfona)."""
    line = way(points)(np.linspace(0, 1, n if not ribs else ribs * 4 + 1))
    tube(name, line, (lambda t: r * (1 + .16 * math.cos(t * ribs * TAU))) if ribs else r, part, paint, weight, sides=sides, sharp=80, **more)


def muscles(s_x=1.0, deep=.012):
    """Relevo de peito e barriga para `Figure.wrap(folds=...)`: peitoral, linha do meio e gomos."""
    def folds(th, y):
        x = np.sin(th) * .13
        f = np.cos(th) > 0
        pec = np.exp(-((np.abs(x) - .052) / .045) ** 2 - ((y - .965) / .036) ** 2)
        abs_ = np.exp(-((np.abs(x) - .027) / .020) ** 2) * (.5 + .5 * np.cos((y - .895) / .043 * TAU)) * smooth(.74, .78, y) * smooth(.93, .90, y)
        lat = np.exp(-((np.degrees(np.abs((th + math.pi) % TAU - math.pi)) - 92) / 26) ** 2 - ((y - .95) / .055) ** 2)
        return deep * (f * (pec * 1.15 + abs_ * .42) + .6 * lat) * s_x
    return folds


def fin_shoe(paint, ribs, high=.05):
    """Nadadeira curta calçada: o pé de borracha e a pá que abre na frente."""
    from elo_kit import mirrored
    from wear_kit import shoe_at, SHOE_V

    def side():
        grid('pe-nadadeira', shoe_at(.005, .92), 20, 0, 'feet', paint, 'foot', vs=SHOE_V)

        def blade(u, v):
            t = 2 * np.asarray(u, float) - 1
            z = mix(.055, .262, v)
            w = mix(.052, .098, smooth(0, .9, v)) * (1 - .10 * np.abs(np.asarray(v) - 1) ** 6)
            return .092 + .07 * v + t * w, .022 + .010 * (1 - v) + .010 * np.maximum(np.abs(t) - .8, 0) * 5 + .004 * np.cos(t * 9.4) * (1 - .5 * v), z - .028 * np.abs(t) ** 3 * v
        grid('pa', blade, 14, 8, 'feet', ribs, 'foot', closed=False, solid=.008, inner=.8)
        for k in (-1, 1):
            at = lambda v, k=k: np.array([float(q) for q in blade(.5 + .47 * k, v)]) + (0, .003, 0)
            tube('pa-borda', [at(v) for v in (0, .25, .5, .75, .97)], lambda t: .010 - .004 * t, 'feet', paint, 'foot', sides=7)
    mirrored(side)
