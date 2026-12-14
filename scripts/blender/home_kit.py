# Recanto do Elo: formas macias, tecidos e objetos pequenos dos móveis (furniture.py).
import math

import numpy as np

import tiles
from elo_kit import TAU, blend, block, curve, grid, heart, heart_at, mix, noise, rgb, smooth, stud, sweep, tube
from farm_kit import BRASS, IRON, STEEL, ball, hoop, lathe, mark, plain, shaded, turned, wood

# ---------- Cores da casa ----------
HONEY, WALNUT, MILK, MINT = '#cf9457', '#8f5a38', '#fff0da', '#86c8b8'
TEAL, ROSE, BLUSH, MUSTARD = '#3f918f', '#e56f86', '#f8c9cc', '#f0b441'
NAVY, LILAC, SAGE, CLAY, SKY = '#46578f', '#b09ddb', '#9cbf86', '#cf7048', '#8fbfe0'
GOLD, DARK_METAL, CHROME = BRASS, IRON, STEEL
CERAMIC = plain('#fbf7f0', light=.22)
W = {name: [wood(tone, k, grain=grain) for k in range(3)] for name, tone, grain in
     (('honey', HONEY, .15), ('walnut', WALNUT, .17), ('milk', MILK, .05), ('mint', MINT, .05), ('rose', '#ee93a3', .05), ('sky', '#9cc7e2', .05), ('lilac', '#c3b4e6', .05), ('cocoa', '#6b4230', .15))}


# ---------- Tintas ----------
def places(s):
    """Duas medidas (m) em cima da superfície, pelo lado para onde ela olha."""
    up, side = np.abs(s.n[:, 1]) > .62, np.abs(s.n[:, 0]) > .72
    return np.where(up, s.x, np.where(side, s.z, s.x)), np.where(up, s.z, s.y)


def motif(kind, a, b, size, base, tones):
    """Estampa: devolve a cor de cada ponto. (a, b) em metros; size: passo da repetição."""
    i, j = np.floor(a / size), np.floor(b / size)
    f, g = a / size - i - .5, b / size - j - .5
    col, T = np.repeat(base[None], len(a), 0), [rgb(t) for t in tones]
    if kind == 'check':  # xadrez de toalha: as faixas se somam no cruzamento
        u, v = (np.abs(f) < .25) * 1.0, (np.abs(g) < .25) * 1.0
        return blend(col, T[0], .5 * u + .5 * v)
    if kind == 'stripe':
        col = blend(col, T[0], smooth(.27, .24, np.abs(f)))
        return blend(col, T[-1], smooth(.05, .035, np.abs(np.abs(f) - .38))) if len(T) > 1 else col
    if kind == 'dots':
        k = a / size + .5 * (j % 2)
        return blend(col, T[0], smooth(.21, .17, np.hypot(k - np.floor(k) - .5, g)))
    if kind == 'hearts':
        k = a / size + .5 * (j % 2)
        return blend(col, T[0], smooth(1.1, .92, heart_at(k - np.floor(k) - .5, g, .3)))
    if kind == 'stars':
        k = a / size + .5 * (j % 2)
        x, y = k - np.floor(k) - .5, g
        r, q = np.hypot(x, y), np.arctan2(x, y)
        return blend(col, T[0], smooth(.02, -.02, r - .17 - .1 * np.cos(q * 5)))
    if kind == 'daisies':
        k = a / size + .5 * (j % 2)
        x, y = k - np.floor(k) - .5, g
        r, q = np.hypot(x, y), np.arctan2(x, y)
        col = blend(col, T[0], smooth(.02, -.02, r - .25 - .06 * np.cos(q * 6)))
        return blend(col, T[-1], smooth(.1, .07, r))
    if kind == 'quilt':  # retalhos costurados, um liso e um com desenho
        pick = (tiles.rand(i, j, 3) * len(T) * .999).astype(int)
        col = np.stack(T)[pick]
        col = np.where(((i + j) % 2 == 0)[:, None], blend(col, base, smooth(1.08, .94, heart_at(f, g, .3))), col)
        edge = .5 - np.maximum(np.abs(f), np.abs(g))
        col = blend(col, col * .62, smooth(.035, .01, edge))
        return blend(col, np.minimum(col * 1.4 + .1, 1), .8 * smooth(.02, .01, np.abs(edge - .085)) * (np.sin((a + b) * TAU / .022) > -.2))
    raise ValueError(kind)


def fabric(base, kind=None, tones=(), size=.1, light=.16, at=places, dark=.5):
    """Tecido macio: trama fina, estampa e luz em cima."""
    b = rgb(base)

    def paint(s):
        x, y = at(s)
        col = motif(kind, x, y, size, b, tones) if kind else np.repeat(b[None], len(s.x), 0)
        col = col * (1 + .05 * noise(s.p, 9) + .05 * noise(s.p, 190) + light * s.n[:, 1])[:, None]
        return shaded(s, np.clip(col, 0, 1), dark), np.zeros(len(col))
    return paint


def velvet(base, sheen=.34):
    """Veludo: clareia no contorno, como tecido de pelo curto."""
    b = rgb(base)

    def paint(s):
        rim = smooth(.2, .95, np.abs(s.n[:, 1]) * .6 + .4 * s.near)
        col = b[None] * (.9 + .07 * noise(s.p, 8) + .04 * noise(s.p, 150) + sheen * .6 * rim + .12 * s.n[:, 1])[:, None]
        return shaded(s, np.clip(col, 0, 1), .45), np.zeros(len(col))
    return paint


def glow(low, high, y0, y1):
    """Peça que acende à noite: de uma cor a outra, de baixo para cima."""
    a, b = rgb(low), rgb(high)
    return lambda s: (mix(a, b, smooth(y0, y1, s.y)[:, None]) * (1 + .12 * s.n[:, 1])[:, None], np.zeros(len(s.x)))


def ceramic_tiles(base, tone, size=.12, grout='#d9e6ea'):
    """Azulejo de banheiro, com um colorido a cada tanto."""
    b, t, m = rgb(base), rgb(tone), rgb(grout)

    def paint(s):
        a, c = places(s)
        i, j = np.floor(a / size), np.floor(c / size)
        f, g = a / size - i, c / size - j
        col = np.where((tiles.rand(i, j, 5) > .74)[:, None], t, b) * (.95 + .1 * tiles.rand(i, j, 2))[:, None]
        col = blend(col, np.minimum(col * 1.2 + .1, 1), .6 * smooth(.06, .0, np.abs(f + g - .45)) * (f + g < .6))
        return shaded(s, blend(col, m * .8, smooth(.055, .03, np.minimum(np.minimum(f, 1 - f), np.minimum(g, 1 - g)))), .6), np.zeros(len(col))
    return paint


# ---------- Formas macias ----------
def power(t, k): return np.sign(t) * np.abs(t) ** k


def soft(name, part, at, size, paint, e=.45, f=.5, nu=20, nv=8, ears=0, **more):
    """Almofada, colchão ou bloco arredondado. e: cantos vistos de cima (menor = mais quadrado); f: de lado; ears: pontas."""
    w, h, d = (k / 2 for k in size)

    def fn(u, v):
        a, b = u * TAU, mix(-np.pi / 2, np.pi / 2, v)
        c = np.maximum(np.cos(b), 0) ** f * (1 + ears * np.abs(np.sin(2 * a)) ** 4)
        return at[0] + w * c * power(np.sin(a), e), at[1] + h * power(np.sin(b), f), at[2] + d * c * power(np.cos(a), e)
    grid(name, fn, nu, nv, part, paint, **{'sharp': 80, **more})


def pillow(part, at, size, paint, tilt=0, turn=0, name='almofada', **more):
    """Travesseiro ou almofada de ponta: gordinho no meio. tilt: encosta em alguma coisa (graus)."""
    with turned(turn, *at, tilt=tilt): soft(name, part, (0, 0, 0), size, paint, e=.42, f=.86, nu=20, nv=8, ears=.07, **more)


def bend(a, half, r=.035):
    """Pano em cima de uma beirada: quanto anda de lado e quanto cai."""
    over = np.abs(a) - (half - r)
    t = np.clip(over / r, 0, np.pi / 2)
    return np.sign(a) * np.where(over <= 0, np.abs(a), half - r + r * np.sin(t)), np.where(over <= 0, 0, r * (1 - np.cos(t)) + np.maximum(over - r * np.pi / 2, 0))


def drape(name, part, size, y, falls, paint, centre=(0, 0), n=(6, 6), solid=.016, wave=.01, flare=.06, r=.035, puff=.012, **more):
    """Pano estendido que cai nas beiradas. falls: quanto cai (lados, frente, trás)."""
    def knots(half, low, high, k):
        edge = half - r
        one = lambda fall: ([edge + r * np.pi / 2 + (fall - r) * q for q in (1, .5)] if fall > r else []) + ([edge + r * np.pi / 2, edge + r * np.pi / 4] if fall else []) + [edge if fall else half]
        return np.array([-q for q in one(low)] + list(np.linspace(-half + r, half - r, k + 1)[1:-1]) + one(high)[::-1])
    X, Z = knots(size[0] / 2, falls[0], falls[0], n[0]), -knots(size[1] / 2, falls[1], falls[2], n[1])

    def fn(u, v):
        a, b = np.interp(u, np.linspace(0, 1, len(X)), X), np.interp(v, np.linspace(0, 1, len(Z)), Z)
        x, fx = bend(a, size[0] / 2, r) if falls[0] else (a, a * 0)
        z, fz = bend(b, size[1] / 2, r)
        fz = np.where(np.where(b > 0, falls[1], falls[2]) > 0, fz, 0)
        z = np.where(np.where(b > 0, falls[1], falls[2]) > 0, z, b)
        fall, both = np.maximum(fx, fz), np.minimum(fx, fz)
        ripple = wave * np.sin(a * 23 + b * 19) * smooth(.03, .14, fall)
        lump = puff * np.sin(a * 11 + 1) * np.cos(b * 9) * (fall < .01)
        return centre[0] + x + np.sign(a) * (both * flare + ripple * (fx > fz)), y - fall + lump, centre[1] + z + np.sign(b) * (both * flare + ripple * (fz >= fx))
    flat = lambda s: (np.interp(s.u, np.linspace(0, 1, len(X)), X), np.interp(s.v, np.linspace(0, 1, len(Z)), Z))
    grid(name, fn, len(X) - 1, len(Z) - 1, part, paint(flat) if getattr(paint, 'flat', False) else paint, closed=False, solid=solid, sharp=75, inner=.15, **more)


def cloth(base, kind=None, tones=(), size=.1, **more):
    """Tecido para `drape`: a estampa acompanha o pano, e não o espaço."""
    make = lambda at: fabric(base, kind, tones, size, at=at, **more)
    make.flat = True
    return make


# ---------- Pés, gavetas e puxadores ----------
def foot(part, x, z, h, top=.034, low=.02, paint=None, lean=(0, 0), y=0, dup='pe'):
    tube('pe', [(x + lean[0], y, z + lean[1]), (x + lean[0] * .5, y + h / 2, z + lean[1] * .5), (x, y + h, z)], lambda t: mix(low, top, t), part, paint or W['honey'][1], sides=8, up=(0, 0, 1), dup=f'{dup}{h:.2f}')


def four(part, w, d, h, **more):
    """Quatro pés nos cantos. lean (graus de abertura, em metros) abre para fora."""
    lean = more.pop('lean', 0)
    for x in (1, -1):
        for z in (1, -1): foot(part, x * w / 2, z * d / 2, h, lean=(x * lean, z * lean), **more)


def turned_leg(part, x, z, h, r=.034, paint=None, dup='perna'):
    """Perna torneada, com bolinhas."""
    k = h
    lathe('perna', part, (x, 0, z), [(r * .5, 0), (r * .85, .05 * k), (r * .5, .13 * k), (r * .72, .42 * k), (r, .62 * k), (r * .62, .68 * k), (r * 1.15, .75 * k), (r * .7, .82 * k), (r * 1.1, .86 * k), (r * 1.1, k)], paint or W['honey'][1], 10, sharp=50, dup=f'{dup}{h:.2f}')


def drawer(part, at, size, paint, knobs=1, metal=GOLD, r=.017, out=.022, dup=None, style='knob'):
    """Frente de gaveta ou porta, com o puxador. at: meio da frente."""
    x, y, z = at
    block('gaveta', (x, y, z + out / 2 - .004), (size[0], size[1], out + .008), part, paint, ch=.009, dup=dup)
    for k in range(knobs):
        q = x + (k - (knobs - 1) / 2) * size[0] * .5
        if style == 'cup': tube('puxador', [(q - .045, y + .012, z + out), (q - .03, y, z + out + .022), (q + .03, y, z + out + .022), (q + .045, y + .012, z + out)], .008, part, metal, sides=6, up=(0, 1, 0), dup='puxador-concha')
        else: stud('puxador', (q, y, z + out + .004), (0, 0, 1), r, part, metal, h=1.1, sides=10, dup='puxador')


def pull(part, at, long, metal=CHROME, axis=1, out=.028):
    """Alça comprida de porta."""
    x, y, z = at
    d = np.eye(3)[axis] * long / 2
    P = np.array([(x, y, z)], float)
    tube('alca', [P[0] - d, P[0] - d * .82 + (0, 0, out), P[0] + d * .82 + (0, 0, out), P[0] + d], .009, part, metal, sides=6, up=(1, 0, 0) if axis == 1 else (0, 1, 0), dup=f'alca{long}')


def scallop(name, part, x0, x1, y, z, n, drop, thick, paint, up=False, **more):
    """Barrado de ondinhas, pendurado (ou em pé, se up) na frente de um móvel."""
    s = 1 if up else -1

    def fn(u, v):
        hang = drop * (.35 + .65 * np.abs(np.sin(u * np.pi * n)))
        return mix(x0, x1, u), y + (v * hang if up else -(1 - v) * hang), np.full_like(u, z)
    grid(name, fn, n * 5, 1, part, paint, closed=False, solid=thick, inner=.5, **more)


# ---------- Objetos em cima dos móveis ----------
BOOKS = ('#d9534f', '#3f918f', '#f0b441', '#46578f', '#9cbf86', '#b09ddb', '#f3e3c3', '#cf7048')


def cover(tone):
    """Capa de livro: frisos dourados na lombada e folhas claras em cima e atrás."""
    b = rgb(tone)

    def paint(s):
        col = np.repeat(b[None], len(s.x), 0) * (1 + .08 * noise(s.p, 30))[:, None]
        for k in (.16, .22, .84): col = blend(col, rgb('#f4cf78'), (np.abs(s.v - k) < .018) * (s.n[:, 2] > .4) * .9)
        page = (s.n[:, 1] > .7) | (s.n[:, 2] < -.7)
        return shaded(s, np.where(page[:, None], rgb('#f8ecd2') * (1 - .1 * (np.sin(s.x * 900) > 0))[:, None], col)), np.zeros(len(col))
    return paint


COVERS = [cover(t) for t in BOOKS]


def books(part, x0, x1, y, z, deep, seed=1, high=(.17, .25), lean=True):
    """Fila de livros em pé, com um tombado no fim."""
    r, x = np.random.default_rng(seed), x0
    while x < x1 - .03:
        w, h, k = r.uniform(.022, .042), r.uniform(*high), int(r.integers(len(BOOKS)))
        last = lean and x + w + .07 > x1
        tip = min(.22, (x1 - x - w) / h) if last else 0
        if last and tip > .05:
            with turned(0, x + w, y, z): sweep('livro', [(-w / 2, 0, 0), (-w / 2 + h * tip, h * math.sqrt(1 - tip * tip), 0)], (0, 0, 1), w, deep, part, COVERS[k], ch=.003, dup=f'livro{k}')
            return
        block('livro', (x + w / 2, y + h / 2, z + r.uniform(-.008, .008)), (w, h, deep), part, COVERS[k], axis=1, ch=.003, dup=f'livro{k}')
        x += w + .003


def pile_of_books(part, at, picks=(1, 0, 2), size=(.16, .028, .12)):
    x, y, z = at
    for i, k in enumerate(picks): block('livro-deitado', (x + .006 * (-1) ** i, y + size[1] * (i + .5), z), (size[0] * (1 - .07 * i), size[1], size[2]), part, plain(BOOKS[k]), spin=.14 * (-1) ** i, ch=.004, dup=f'livro-deitado{k}')
    return y + size[1] * len(picks)


def mug(part, at, tone=ROSE, r=.032):
    x, y, z = at
    lathe('caneca', part, at, [(r * .8, 0), (r, r * .4), (r, r * 2), (r * .84, r * 2), (r * .8, r * 1.5), (0, r * 1.5)], plain(tone, light=.3), 10, sharp=45, dup='caneca' + tone)
    tube('caneca-asa', [(x + r * .9, y + r * 1.6, z), (x + r * 1.7, y + r * 1.4, z), (x + r * 1.6, y + r * .7, z), (x + r * .9, y + r * .5, z)], r * .18, part, plain(tone, light=.3), sides=5, up=(0, 0, 1), dup='caneca-asa' + tone)


def candle(part, at, h=.1, r=.022, tone='#fff3dc'):
    x, y, z = at
    lathe('vela', part, at, [(r, 0), (r, h), (r * .7, h + .004), (0, h - .004)], plain(tone), 8, sharp=40, dup=f'vela{h}')
    lathe('vela-chama', part, (x, y + h, z), [(.003, 0), (r * .5, r * .7), (r * .3, r * 1.5), (0, r * 2.4)], glow('#ff9d3c', '#fff3b0', y + h, y + h + r * 2), 6, kind='glass', dup='chama')


def vase(part, at, h=.14, r=.05, tone=SKY, blooms=('#f28bb0', '#fff3d6', '#ffc94d'), n=5, seed=1, spread=.08):
    """Vaso com flores de cabo, vistas de todos os lados."""
    x, y, z = at
    lathe('vaso', part, at, [(r * .6, 0), (r, h * .35), (r * .86, h * .68), (r * .5, h * .86), (r * .66, h), (r * .5, h), (0, h * .8)], plain(tone, light=.3), 12, sharp=60, dup='vasinho' + tone)
    posy(part, (x, y + h * .9, z), blooms, n, seed, spread)


GREEN = plain('#5f9f4c', light=.45)


def posy(part, at, blooms, n=5, seed=1, spread=.08, high=.11, size=.034):
    r = np.random.default_rng(seed)
    for k in range(n):
        a, q = k * 2.4, spread * (.25 + .75 * (k / max(n - 1, 1)))
        top = np.array(at) + (q * math.sin(a), high * r.uniform(.75, 1.15), q * math.cos(a))
        tube('cabo', [at, (np.array(at) + top) / 2 + (0, .02, 0), top], .004, part, GREEN, sides=4, up=(.1, 0, 1), dup='cabo-flor')
        bloom(part, top, (math.sin(a) * .7, 1, math.cos(a) * .7), size * r.uniform(.85, 1.1), blooms[k % len(blooms)])
        if k % 2 == 0: ball('folhinha', np.array(at) + (q * .7 * math.sin(a + 1), high * .3, q * .7 * math.cos(a + 1)), .026, part, GREEN, dense=.5, dup='folhinha')


def bloom(part, at, normal, r, tone, middle='#ffd35c', petals=6):
    """Flor aberta: pétalas em volta do miolo, viradas para `normal`."""
    n = np.asarray(normal, float)
    n /= np.linalg.norm(n)
    a = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0))
    a /= np.linalg.norm(a)
    b = np.cross(n, a)

    def fn(u, v):
        q = r * (1 + .28 * np.cos(u * TAU * petals)) * (1 - v)
        return np.moveaxis(np.asarray(at, float) + (q * np.cos(u * TAU))[..., None] * a + (q * np.sin(u * TAU))[..., None] * b + (r * .34 * (1 - v) ** 2)[..., None] * n, -1, 0)
    grid('flor', fn, petals * 4, 0, part, plain(tone, light=.2), vs=[0, .5, 1], solid=r * .12, sharp=60, inner=.6, dup='flor' + tone)
    stud('miolo', np.asarray(at, float) + n * r * .03, n, r * .34, part, plain(middle), h=.8, sides=7, dup='miolo' + middle)


def frame(part, at, size, rim, picture, lean=-12, turn=0):
    """Porta-retrato em pé."""
    with turned(turn, *at, tilt=lean):
        w, h = size
        block('retrato', (0, h / 2, 0), (w, h, .016), part, rim, ch=.005, dup='retrato')
        grid('retrato-foto', lambda u, v: (mix(-w / 2 + .012, w / 2 - .012, u), mix(.012, h - .012, v), np.full_like(u, .0095)), 1, 1, part, picture, closed=False)


def couple(s):
    """A foto do casal: céu, morro e um coração."""
    x, y = s.u - .5, s.v - .5
    col = mix(rgb('#ffe1b8'), rgb('#9fd3ef'), smooth(.3, .9, s.v)[:, None])
    col = blend(col, rgb('#8ac46a'), smooth(.01, -.01, s.v - .3 - .07 * np.sin(s.u * 5 + 1)))
    return blend(col, rgb('#e8536f'), smooth(1.06, .94, heart_at(x, y - .04, .24))), np.zeros(len(col))


def basket(part, at, r, h, tone='#d9a864', rim='#b5814f'):
    """Cesto trançado."""
    x, y, z = at

    def weave(s):
        k = s.u * 22
        row = np.floor(s.v * 14)
        col = rgb(tone) * (.82 + .26 * ((np.floor(k) + row) % 2) * (np.sin((k % 1) * np.pi)) + .1 * np.sin((s.v * 14 % 1) * np.pi))[:, None]
        return shaded(s, col), np.zeros(len(col))
    lathe('cesto', part, at, [(r * .78, 0), (r, h * .5), (r * .96, h), (r * .86, h), (r * .84, h * .7), (0, h * .7)], weave, 14, sharp=45)
    a = np.linspace(0, TAU, 17)
    tube('cesto-borda', [(x + r * .92 * math.sin(q), y + h, z + r * .92 * math.cos(q)) for q in a], r * .07, part, plain(rim), sides=5, up=(0, 1, 0), sharp=70)


def pot(part, at, r, h, tone, band=None):
    """Vaso de planta, com terra."""
    x, y, z = at
    lathe('vaso', part, at, [(r * .68, 0), (r * .95, h * .78), (r * 1.08, h * .8), (r * 1.08, h), (r * .9, h), (r * .88, h * .88)], plain(tone, light=.2), 14, sharp=40)
    lathe('terra', part, (x, y + h * .86, z), [(r * .9, 0), (r * .5, .012), (0, .016)], plain('#6b4a36', light=.1), 10)
    if band: hoop(part, (x, y + h * .42, z), r * .86, h * .16, plain(band), 14)
