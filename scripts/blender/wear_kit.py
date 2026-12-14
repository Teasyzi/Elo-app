# Recanto do Elo: oficina de roupas das skins. Camisa, casaco, saia, calça, bota, mão, capa, chapéu e coroa; cada
# fantasia é um arquivo de scripts/blender/skins/ que escolhe cortes, cores e enfeites. Medidas em metros (ver elo_kit.py).
import math

import numpy as np

from elo_kit import TAU, along, blend, block, curve, grid, mirrored, mix, noise, rgb, ring, smooth, stage, stud, trim, tube
from paints import enamel, gold
from plush_kit import AY, around_neck, oval, puff, roll, shaded, turn, unit, way

deg = math.radians
HAND, WRIST = [['WristL', 1]], [['LowerArmL', .4], ['WristL', .6]]
HEAD = np.array([0, 1.308, .008])  # centro da cabeça, o mesmo em volta do qual o jogo aumenta os enfeites (HEAD_CENTRE)


def apart(part):
    """Cada parte é pintada longe das outras: quem mistura roupas não vê a sombra do que não vestiu."""
    stage(0, 0, 9 * ('body', 'legs', 'feet', 'over').index(part))


def bind(**fixed):
    """Valores que a peça usa quando quem chama não diz outro."""
    return lambda more: {**fixed, **more}


# ---------- Tintas ----------
def tones(base):
    """Cor, sombra e luz do mesmo pano: a sombra puxa para o roxo."""
    b = rgb(base)
    return b, b * np.array([.46, .36, .52]) + np.array([.004, .002, .008]), np.minimum(b * 1.32 + .05, 1)


def skin(rosy=0):
    """Pele: branco com a sombra de contato. A cor vem do avatar (tint='skin')."""
    def paint(s):
        col = np.ones((len(s.x), 3))
        col = blend(col, (.72, .50, .47), .42 * smooth(.80, .15, s.far))
        return blend(col, (.60, .36, .35), .42 * smooth(.60, .1, s.near)), np.zeros(len(col))
    return paint


BARE = dict(paint=skin(), tint='skin')


def pano(base, marks=None, folds=(15, 4, 15), depth=.42, shine=0, weave=1.0, lit=None):
    """Pano: dobras largas, trama leve e sombra colorida. marks(s, cor) desenha por cima; shine: cetim (até .3)."""
    b, d, l = tones(base)

    def paint(s):
        if lit: s.far, s.near = mix(s.far, 1, lit(s)), mix(s.near, 1, lit(s))
        col = np.repeat(b[None], len(s.x), 0)
        if marks is not None: col = marks(s, col)
        f = noise(s.p, folds) * .6 + noise(s.p, tuple(k * 2.1 for k in folds), 5) * .4
        col = blend(col, col * np.array([.50, .40, .55]), depth * smooth(.02, -.75, f))
        col = blend(col, np.minimum(col * 1.28 + .04, 1), depth * .8 * smooth(.05, .75, f) + .26 * smooth(.2, 1, s.n[:, 1]))
        col = col * (1 + weave * .035 * np.sin((s.x + s.z) * 1900) * np.sin(s.y * 1900))[:, None]
        return shaded(s, col), np.full(len(col), shine)
    return paint


def couro(base, stitch=None, marks=None, shine=.14, worn=.5):
    """Couro: grão miúdo, quina gasta e pesponto. stitch(s): distâncias até as costuras."""
    b, d, l = tones(base)

    def paint(s):
        g = noise(s.p, 55) * .5 + noise(s.p, 130, 2) * .5
        col = np.repeat(b[None], len(s.x), 0)
        if marks is not None: col = marks(s, col)
        col = blend(blend(col, d, .38 * smooth(0, -.8, g)), l, .32 * smooth(.1, .9, g) + .28 * smooth(.2, 1, s.n[:, 1]))
        if stitch is not None:
            run = np.sin((s.x * 1.1 + s.y + s.z * .9) * 620)
            for a in stitch(s):
                col = blend(col, d * .7, .5 * smooth(.0034, .0012, np.abs(a)))
                col = blend(col, rgb('#f3dcae'), .9 * smooth(.0018, .0008, np.abs(a)) * smooth(-.2, .25, run))
        return blend(shaded(s, col), l, worn * s.edge), np.full(len(col), shine)
    return paint


def lacquer(base, shine=.35, marks=None):
    """Laca ou verniz: cor funda com brilho em cima."""
    b, d, l = tones(base)

    def paint(s):
        col = np.repeat(b[None], len(s.x), 0) * (1 + .04 * noise(s.p, 30))[:, None]
        if marks is not None: col = marks(s, col)
        col = blend(blend(col, col * .5, .5 * smooth(.1, -.9, s.n[:, 1])), l, .4 * smooth(.3, 1, s.n[:, 1]))
        return blend(shaded(s, col), l, .7 * s.edge), np.full(len(col), shine)
    return paint


def cord(base, light=None, twist=9):
    """Cordão torcido. twist: voltas por peça."""
    b, d, l = tones(base)
    l = rgb(light) if light else l

    def paint(s):
        w = np.sin((s.u + s.v * twist) * TAU * 2)
        col = blend(blend(np.repeat(b[None], len(s.x), 0), d, .75 * smooth(-.1, -.9, w)), l, .6 * smooth(.2, 1, w))
        return shaded(s, col), np.zeros(len(col))
    return paint


def angle(s):
    """Volta do corpo, em graus: 0 na frente, positivo para a esquerda do boneco."""
    return np.degrees(np.arctan2(s.x, s.z))


def pleats(n, k=.6, wob=.6, light=.25):
    """Sombra no fundo das pregas de `skirt` e `wrap` (mesma conta das dobras do molde) e luz na crista."""
    def marks(s, col):
        w = np.cos(s.u * TAU * n + wob * np.sin(s.u * TAU * 3))
        dark = blend(col * np.array([.58, .50, .66]), col, .18)
        return blend(blend(col, dark, k * smooth(.15, -.95, w)), np.minimum(col * 1.18 + .03, 1), light * smooth(.4, 1, w))
    return marks


def creases(n, k=.5, along_='u', wob=1.2):
    """Dobras compridas de pano caído: riscos de sombra que correm por v (ou por u)."""
    def marks(s, col):
        a, b = (s.u, s.v) if along_ == 'u' else (s.v, s.u)
        w = np.sin(a * math.pi * n + wob * np.sin(b * 4 + a * 2)) + .4 * np.sin(a * math.pi * n * 2.3 + b * 5)
        return blend(blend(col, col * np.array([.55, .42, .58]), k * smooth(.1, -1.1, w)), np.minimum(col * 1.25 + .03, 1), k * .5 * smooth(.3, 1.2, w))
    return marks


def arminho(color='#fbf6ec', step=.036, spots=True):
    """Pele branca de arminho, com as pontinhas pretas."""
    b = rgb(color)

    def paint(s):
        long = noise(s.p, (70, 34, 70), 2) * .6 + noise(s.p, 190, 5) * .4
        col = np.repeat(b[None], len(s.x), 0)
        col = blend(blend(col, col * np.array([.74, .68, .74]), .65 * smooth(0, -.7, long)), np.ones(3), .6 * smooth(.05, .7, long))
        if spots:
            a, h = np.arctan2(s.x, s.z) * np.maximum(np.hypot(s.x, s.z), .08) / step, s.y / step
            row = np.floor(h)
            fa, fh = (a + .5 * (row % 2)) % 1 - .5, h % 1 - .5
            col = blend(col, rgb('#2b2430'), .92 * smooth(.16, .09, np.hypot(fa * 1.5, (fh - .05) * .62)) * (np.abs(fh) < .36))
        return shaded(s, col, .8), np.zeros(len(col))
    return paint


def stripes(*bands):
    """Faixas deitadas: (y, meia altura, cor)."""
    def marks(s, col):
        for y, h, c in bands: col = blend(col, rgb(c), smooth(h + .0012, h - .0012, np.abs(s.y - y)))
        return col
    return marks


def layers(*marks):
    def both(s, col):
        for m in marks: col = m(s, col)
        return col
    return both


# ---------- Corpo ----------
SHAPE = {
    'm': ([(.42, .158), (.55, .152), (.66, .142), (.74, .135), (.82, .131), (.90, .130), (.96, .126), (1.0, .119), (1.035, .104), (1.07, .080), (1.10, .061)],
          [(.42, .128), (.55, .124), (.66, .118), (.74, .115), (.82, .112), (.90, .108), (.96, .100), (1.0, .092), (1.035, .081), (1.07, .068), (1.10, .058)]),
    'f': ([(.42, .162), (.55, .156), (.66, .144), (.74, .129), (.80, .121), (.86, .123), (.92, .127), (.96, .123), (1.0, .115), (1.035, .100), (1.07, .077), (1.10, .060)],
          [(.42, .134), (.55, .129), (.66, .119), (.74, .109), (.80, .104), (.86, .107), (.92, .109), (.96, .102), (1.0, .091), (1.035, .080), (1.07, .067), (1.10, .057)])
}


def tuck(g, y0=.775):
    """Folga que some embaixo do cinto, para a blusa ficar por dentro da saia."""
    return lambda y: mix(-.008, g, smooth(y0 - .030, y0 + .004, y))


def flat(g):
    return g if callable(g) else lambda y: g


class Figure:
    """O boneco por baixo da roupa. at(volta, altura, folga) -> ponto; as peças de tronco são feitas em cima dele."""
    def __init__(s, who='m'):
        s.who = who
        s.X, s.Z = (curve(k) for k in SHAPE[who])
        s.at = ring(s.X, s.Z)

    def on(s, th, y, g=0):
        """Pontos e normais em (graus, altura)."""
        th, y = np.broadcast_arrays(np.asarray(th, float), np.asarray(y, float))
        return along(lambda u, v: s.at(u * TAU, v, flat(g)(v)), th.ravel() / 360, y.ravel())

    def spot(s, th, y, g=0):
        P, N = s.on([th], [y], g)
        return P[0], N[0]

    def wrap(s, name, paint, y0, y1, g=.004, gap=None, folds=None, cols=36, rows=9, vs=None, **more):
        """Pano em volta do tronco. y0 e y1: altura, ou função da volta (graus); gap(y): meia abertura na frente, em
        graus; folds(volta, y): dobras. Devolve a superfície, para pôr barra e botões."""
        low, high = [k if callable(k) else (lambda a, k=k: k) for k in (y0, y1)]

        def fn(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            if gap is None: th = u * TAU
            else:
                a = np.radians(gap(mix(low(0.), high(0.), v)))
                th = mix(a, TAU - a, u)
            turned = (np.degrees(th) + 180) % 360 - 180
            y = mix(low(turned), high(turned), v)
            return s.at(th, y, flat(g)(y) + (folds(th, y) if folds else 0))
        grid(name, fn, cols, rows, paint=paint, vs=vs, closed=gap is None, **bind(part='body', weight='plush')(more))
        return fn

    def strap(s, name, points, w, h, paint, g=.010, n=26, **more):
        """Faixa em cima do corpo por pontos (graus, altura)."""
        P = np.asarray(points, float)
        line = way(np.stack([P[:, 0] * .0022, P[:, 1], P[:, 0] * 0], 1))(np.linspace(0, 1, n))
        at, N = s.on(line[:, 0] / .0022, line[:, 1], g)
        trim(name, at, N, w, h, paint=paint, closed=False, **bind(part='body', weight='plush', dense=.8)(more))

    def drape(s, name, points, w, paint, g=.012, ripple=(4, .004), rows=22, cols=10, solid=.006, **more):
        """Pano largo atravessado no corpo por pontos (graus, altura), com dobras no comprimento. w: largura (ou função de 0 a 1)."""
        P = np.asarray(points, float)
        line, wide = way(np.stack([P[:, 0] * .0022, P[:, 1], P[:, 0] * 0], 1)), w if callable(w) else (lambda t: w)

        def fn(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            t, e = np.clip(v, 0, 1), 2e-3
            T = unit(line(np.clip(t + e, 0, 1)) - line(np.clip(t - e, 0, 1)))
            at, off = line(t), (u - .5) * wide(t)
            f = ripple[1] * (np.sin(u * math.pi * ripple[0] + t * 2.5) + .5 * np.sin(u * math.pi * ripple[0] * 2.3 + t * 5))
            y = at[..., 1] - T[..., 0] * off
            return s.at(np.radians((at[..., 0] + T[..., 1] * off) / .0022), y, flat(g)(y) + f)
        grid(name, fn, cols, rows, paint=paint, closed=False, solid=solid, **bind(part='body', weight='plush')(more))
        return fn

    def gem(s, th, y, r, colors, g=.016, **more):
        """Pedra presa na roupa."""
        gem(*s.spot(th, y, g), r, colors, **bind(part='body', weight='plush')(more))

    def bare_arms(s, r=((.10, .058), (.165, .051), (.23, .0435), (.30, .0410), (.40, .038))):
        """Ombro, braço e mão de pele."""
        s.sleeves(BARE['paint'], list(r), end=.36, root=.066, name='braco', tint='skin')
        hands(.35)

    def belt(s, y, h, paint, g=.012, name='cinto', weight='spine', **more):
        """Cinto com meia altura h."""
        G = flat(g)
        fn = lambda u, v: s.at(u * TAU, mix(y - h, y + h, v), G(y) + .003 * np.sin(np.clip(v, 0, 1) * math.pi))
        grid(name, fn, 36, 1, 'body', paint, weight, lip=(.005, .005), **more)
        return fn

    def buckle(s, y, w, h, paint=None, g=.016, th=0, pin=True, thick=.009):
        """Fivela quadrada na frente."""
        paint, a = paint or gold(), turn(28) * TAU
        k = (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** (-1 / 5)
        P, N = s.on(th + np.degrees(np.sin(a) * k * w / float(s.Z(y) + g)), y + np.cos(a) * k * h, g)
        trim('fivela', P, N, thick, .006, 'body', paint, 'spine')
        if pin:
            p, n = s.spot(th, y, g)
            tube('fivela-pino', [p + (-w * .9, 0, .002), p + (0, .001, .004), p + (w * .95, 0, .001)], .0038, 'body', paint, 'spine', sides=7)

    def buttons(s, places, r, paint=None, g=.008, **more):
        for th, y in places:
            p, n = s.spot(th, y, g)
            stud('botao', p, n, r, paint=paint or gold(), **bind(part='body', weight='plush', h=.55, sides=12)(more))

    def panel(s, name, th0, th1, y0, y1, g, paint, wide=0, fall=1.3, folds=None, cols=12, rows=8, solid=.006, hem=None, **more):
        """Pano solto de th0 a th1 (graus). wide: quanto abre embaixo (fall: quão perto da barra); hem(u): recorte da barra, em metros."""
        def fn(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            y = mix(y0 + (hem(u) if hem else 0), y1, v)
            th = np.radians(mix(th0, th1, u))
            return s.at(th, y, flat(g)(y) + wide * (1 - v) ** fall + (folds(u, v) if folds else 0))
        grid(name, fn, cols, rows, paint=paint, closed=False, solid=solid, **bind(part='body', weight='plush')(more))
        return fn

    def high_collar(s, paint, y=1.072, h=.030, r=.066, edge=None):
        """Gola alta, justa no pescoço."""
        fn = lambda u, v: ((r + .004 * v) * np.sin(u * TAU), y + h * (v - .35) - .008 * np.cos(u * TAU), (r + .002 * v) * np.cos(u * TAU) + .004)
        grid('gola-alta', fn, 26, 2, 'body', paint, 'chest', solid=.006)
        if edge: hoop('gola-friso', fn, .96, .009, .004, edge, 30, weight='chest')

    def crossed(s, paint, end=(-30, .80), w=.030, h=.008, g=.010, deep=.965, top=1.080, under=True):
        """Gola de quimono: duas faixas que vêm da nuca e se cruzam no peito, a esquerda por cima."""
        for k, up in ((-1, 0), (1, .006)) if under else ((1, 0),):
            s.strap('gola', [(180 * k, top + .008), (120 * k, top + .004), (62 * k, top - .012), (26 * k, mix(deep, top, .48)), (0, deep), (-18 * k, mix(end[1], deep, .5)), (end[0] * k, end[1])], w, h, paint, g + up, 30)

    def skin(s, low=.90, g=-.001):
        """Colo e pescoço à mostra."""
        s.wrap('colo', BARE['paint'], low, 1.098, g, cols=30, rows=5, tint='skin')
        s.neck()

    def neck(s, low=1.03):
        grid('pescoco', lambda u, v: (.0495 * np.sin(u * TAU), mix(low, 1.205, v), .0490 * np.cos(u * TAU) + .003), 18, 3, 'body', weight='neck', **BARE)

    def sleeves(s, paint, r, end=.405, root=.080, x1=.165, g=0, flatten=1, name='manga', cols=20, vs=None, mirror=True, **more):
        """Mangas que nascem encostadas no corpo. r: raio por distância [(x, raio)...]; end: até onde vão.
        flatten: quanto ela é mais larga de frente para trás. Devolve a superfície do lado esquerdo."""
        R = r if callable(r) else curve(r)

        def side(y, z): return s.X(y) * np.maximum(1 - (np.abs(z) / s.Z(y)) ** 2.2, .02) ** (1 / 2.2)

        def fn(u, v):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            c, q = np.cos(u * TAU), np.sin(u * TAU)
            t, far = np.clip(v / .3, 0, 1), np.where(v < .3, x1, mix(x1, end, np.clip((v - .3) / .7, 0, 1)))
            y0, z0 = AY - .004 + root * c, root * .95 * q
            y1, z1 = AY + (R(x1) + g) * c, (R(x1) + g) * flatten * q
            base, knee, rr = (side(y0, z0) - .014, y0, z0), (np.maximum(side(y1, z1), .10) + .010, y1, z1), R(far) + g
            return tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * m + t * t * e for p, m, e in zip(base, knee, (far, AY + rr * c, rr * flatten * q)))
        make = lambda: grid(name, fn, cols, 0, paint=paint, vs=vs or [0, .06, .13, .20, .3, .42, .55, .68, .80, .90, 1], **bind(part='body', weight='plush')(more))
        mirrored(make) if mirror else make()
        return fn


def hoop(name, fn, v, w, h, paint, n=44, lift=0, part='body', weight='plush', **more):
    """Friso que dá a volta numa superfície fechada, na altura v."""
    P, N = along(fn, turn(n), np.full(n, float(v)))
    trim(name, P + N * lift, N, w, h, part, paint, weight, **more)


def border(name, fn, w, h, paint, e=.02, side=12, across=34, part='body', weight='plush', top=False, **more):
    """Friso na borda de uma superfície aberta: desce por um lado, passa na barra e sobe pelo outro."""
    us = np.concatenate([np.full(side, e), np.linspace(e, 1 - e, across + 2)[1:-1], np.full(side, 1 - e)])
    vs = np.concatenate([np.linspace(1 - e, e * 2, side), np.full(across, e), np.linspace(e * 2, 1 - e, side)])
    if top: us, vs = np.concatenate([us, np.linspace(1 - e, e, across + 2)[1:-1]]), np.concatenate([vs, np.full(across, 1 - e)])
    trim(name, *along(fn, us, vs), w, h, part, paint, weight, closed=top, **more)


# ---------- Braços e mãos ----------
def around(r, x0, x1, kz=1, a0=0, a1=TAU):
    """Superfície em volta do braço: u dá a volta (0 = em cima), v vai do ombro para a mão."""
    R = r if callable(r) else curve(r)

    def fn(u, v):
        a, x = mix(a0, a1, u), mix(x0, x1, v)
        return x, AY + R(x) * np.cos(a), R(x) * kz * np.sin(a)
    return fn


HH = curve([(.10, .054), (.2, .0425), (.3, .0405), (.40, .0375), (.435, .0365), (.47, .0375), (.51, .0365), (.545, .0315), (.568, .022), (.579, .004)])
HW = curve([(.10, .052), (.2, .0415), (.3, .0395), (.40, .0365), (.435, .0370), (.47, .0425), (.51, .0450), (.545, .0410), (.568, .0295), (.579, .006)])


def arm_at(x0, g=0):
    """Braço e mão do boneco, de x0 até a ponta dos dedos."""
    def fn(u, v):
        x = mix(x0, .579, v)
        c, q = np.cos(u * TAU), np.sin(u * TAU)
        n = mix(2.0, 2.6, smooth(.41, .47, x))
        k = (np.abs(c) ** n + np.abs(q) ** n) ** (-1 / n)
        return x + g * smooth(.55, .579, x), AY - .001 + (HH(x) + g) * c * k, .002 + (HW(x) + g) * q * k
    return fn


def hands(x0=.36, paint=None, g=0, name='mao', sides=18, **more):
    """Mãos (e o braço desde x0). Sem tinta é pele; com tinta é luva."""
    look = dict(paint=paint, **more) if paint else {**BARE, **more}
    xs = [x0, *[x for x in (.16, .22, .28, .34, .40, .43, .46, .49, .515, .537, .553, .566, .5745) if x > x0 + .012], .579]

    def side():
        grid(name, arm_at(x0, g), sides, 0, 'body', weight='arm', vs=(np.array(xs) - x0) / (.579 - x0), **look)
        tube('polegar', np.array([(.452, .993, .026), (.470, .989, .046), (.489, .986, .061), (.505, .985, .070), (.516, .985, .074)]), lambda t: (.0185 + g - .005 * t if t < .99 else .007), 'body', weight=HAND, **look)
    mirrored(side)


def cuffs(name, r, x0, x1, paint, kz=1, weight=None, lip=(.004, .004), rows=3, trims=None, cols=20, **more):
    """Punhos, braceletes e braçadeiras. trims: (friso, largura, altura) nas duas beiradas."""
    w = weight or ([['LowerArmL', 1]] if (x0 + x1) / 2 < .385 else WRIST)

    def side():
        fn = around(r, x0, x1, kz)
        grid(name, fn, cols, rows, 'body', paint, w, lip=lip, **more)
        if trims:
            for v in (.05, .95): hoop(name + '-friso', fn, v, trims[1], trims[2], trims[0], 22, weight=w)
    mirrored(side)


# ---------- Pernas e pés ----------
LEG_X = curve([(.05, .081), (.1, .0815), (.3, .080), (.5, .078), (.62, .072), (.68, .066)])
BARE_R = curve([(.05, .037), (.10, .038), (.20, .046), (.30, .0495), (.36, .0500), (.45, .057), (.58, .066), (.68, .064)])


def leg_at(R, y0, y1, kz=1.03, g=0):
    """Superfície em volta da perna esquerda; por dentro ela não passa do meio do corpo."""
    def fn(u, v):
        a, y = u * TAU, mix(y0, y1, v)
        r = R(y) + g
        x = r * np.sin(a)
        return LEG_X(y) + np.where(x < 0, x * np.minimum(1, (LEG_X(y) - .0025) / r), x), y, r * kz * np.cos(a)
    return fn


def trousers(paint, r=None, y0=.10, part='legs', name='calca', rows=9, hip=.004, cols=20, weight='leg', lip=(.004, 0), **more):
    """Calça: quadril e duas pernas. r: raio por altura. Devolve a superfície da perna esquerda."""
    R = r if callable(r) else curve(r or [(.09, .0465), (.16, .054), (.24, .061), (.35, .065), (.5, .070), (.60, .070), (.66, .064)])
    hips = ring(curve([(.53, .140), (.62, .143), (.70, .138), (.765, .131)]), curve([(.53, .088), (.60, .112), (.68, .115), (.765, .110)]))
    grid('quadril', lambda u, v: hips(u * TAU, mix(.545, .765, v), hip), 32, 5, part, paint, weight, **more)
    fn = leg_at(R, y0, .655)
    mirrored(lambda: grid(name, fn, cols, rows, part, paint, weight, lip=lip, **more))
    return fn


def bare_legs(y0=.10, hips=True, r=BARE_R):
    """Pernas à mostra (embaixo da saia)."""
    if hips: trousers(BARE['paint'], r, y0, name='perna', hip=-.004, tint='skin', lip=(0, 0), rows=8)
    else: mirrored(lambda: grid('perna', leg_at(r, y0, .655), 18, 8, 'legs', weight='leg', **BARE))


SHOE_W = curve([(-.076, .0005), (-.073, .021), (-.062, .040), (-.03, .052), (.035, .058), (.08, .060), (.115, .048), (.133, .031), (.139, .017), (.141, .0005)])
SHOE_H = curve([(-.076, .001), (-.073, .05), (-.057, .084), (-.02, .100), (.02, .094), (.055, .074), (.09, .058), (.117, .046), (.134, .034), (.139, .022), (.141, .001)])
SHOE_V = (np.array([-.076, -.0745, -.071, -.061, -.042, -.018, .006, .03, .052, .074, .095, .113, .126, .134, .1385, .141]) + .076) / .217


def shoe_at(g=0, tall=1.0, flat_=.42):
    """Forma do sapato esquerdo: v vai do calcanhar para a ponta."""
    def fn(u, v):
        a, z = -u * TAU, mix(-.076, .141, v)
        c, q = np.cos(a), np.sin(a)
        k = (np.abs(c) ** 2.6 + np.abs(q) ** 2.6) ** (-1 / 2.6)
        h = SHOE_H(z) * tall
        return .081 + .05 * np.maximum(z, 0) + (SHOE_W(z) + g) * q * k, .012 + h * flat_ + np.where(c > 0, h * (1 - flat_) + g, h * flat_) * c * k, z * (1 + g * 4)
    return fn


def sole(paint, g=.003, high=.016):
    def fn(u, v):
        x, y, z = shoe_at(g)(u, v)
        return x, np.clip((y - .012) * .4, 0, high), z
    grid('sola', fn, 20, 0, 'feet', paint, 'foot', vs=SHOE_V)


def shoes(paint, sole_paint, g=0, tall=1.0, **more):
    """Sapato fechado com sola."""
    def side():
        grid('sapato', shoe_at(g, tall), 20, 0, 'feet', paint, 'foot', vs=SHOE_V, **more)
        sole(sole_paint, g + .003)
    mirrored(side)


def boots(paint, sole_paint, top=.30, r=None, lip=(0, .005), extra=None, kz=1.04, shaft=None, **more):
    """Botas de cano. r: raio do cano por altura; extra(superfície do cano): enfeites do lado esquerdo."""
    R = curve(r or [(.05, .050), (.10, .053), (.16, .062), (.24, .069), (.34, .071), (.45, .077)])
    tube_ = leg_at(R, .055, top, kz)

    def side():
        grid('bota', shoe_at(), 20, 0, 'feet', paint, 'foot', vs=SHOE_V, **more)
        sole(sole_paint)
        grid('cano', tube_, 20, 7, 'feet', shaft or paint, 'boot', lip=lip, lip_depth=.016, **more)
        if extra: extra(tube_)
    mirrored(side)
    return tube_


def feet(**more):
    """Pé descalço, com os dedos desenhados (para sandália)."""
    def toes(s):
        col, m = BARE['paint'](s)
        a = np.abs(s.x) - .081 - .05 * np.maximum(s.z, 0)
        gap = np.zeros(len(s.x))
        for x in (-.017, .003, .019, .033): gap = np.maximum(gap, smooth(.0030, .0008, np.abs(a - x)) * smooth(.084, .100, s.z - np.abs(x) * .5) * (s.y > .016))
        return blend(col, (.55, .30, .30), .75 * gap), m

    def side():
        grid('pe', shoe_at(-.006, .84), 18, 0, 'feet', toes, 'foot', vs=SHOE_V, tint='skin')
        grid('canela', leg_at(BARE_R, .045, .145, g=-.0012), 18, 3, 'feet', weight='boot', **BARE)
    mirrored(side)


def slippers(paint, sole_paint, edge=None, skin_=True):
    """Sapatilha: aberta em cima do pé, com friso na abertura."""
    open_ = curve([(-.076, 162), (-.062, 146), (-.035, 122), (.0, 112), (.035, 116), (.058, 140), (.072, 168), (.080, 180), (.141, 180)])
    if skin_: feet()
    body = shoe_at(.001, .90)
    vs = np.unique(np.concatenate([SHOE_V, [.60, .66]]))

    def fn(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        half = open_(mix(-.076, .141, v)) / 360
        return body(.5 + (2 * u - 1) * half, v)

    def side():
        grid('sapatilha', fn, 22, 0, 'feet', paint, 'foot', vs=vs, closed=False, solid=.003)
        sole(sole_paint, .004)
        if edge:
            v = np.linspace(.04, .70, 22)
            for e in (.006, .994): trim('sapatilha-friso', *along(fn, np.full(22, e), v), .009, .004, 'feet', edge, 'foot', closed=False)
    mirrored(side)


def sandal_sole(paint, high=.020, g=.004):
    """Sola de sandália, mais larga que o pé."""
    def fn(u, v):
        x, y, z = shoe_at(g, .84)(u, v)
        return x, np.clip((y - .004) * .9, 0, high), z
    mirrored(lambda: grid('sola', fn, 20, 0, 'feet', paint, 'foot', vs=SHOE_V))


def over_foot(points, w, h, paint, name='tira', lift=.003, n=15):
    """Tira por cima do pé: pontos (volta em graus, 0 = em cima; z)."""
    P = np.asarray(points, float)
    us = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(P)), P[:, 0]) / 360
    vs = (np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(P)), P[:, 1]) + .076) / .217

    def side():
        at, N = along(shoe_at(-.006 + lift, .84), us, vs)
        trim(name, at, N, w, h, 'feet', paint, 'foot', closed=False)
    mirrored(side)


def geta(wood, strap, high=.030):
    """Tamanco de madeira com dois dentes e tiras em V."""
    def side():
        def plank(u, v):
            z, a = mix(-.084, .148, v), u * TAU
            c, q = np.cos(a), -np.sin(a)
            k = (np.abs(c) ** 5 + np.abs(q) ** 5) ** (-1 / 5)
            w = .057 * np.sqrt(np.maximum(1 - (np.abs(z - .032) / .1165) ** 6, 0)) + .0005
            return .084 + .03 * np.maximum(z, 0) + w * q * k, high + .007 + .0085 * c * k, z
        grid('geta', plank, 16, 0, 'feet', wood, 'foot', vs=[0, .02, .06, .14, .3, .5, .7, .86, .94, .98, 1])
        for z in (-.036, .068): block('geta-dente', (.084 + .02 * max(z, 0), high * .5 + .001, z), (.098, high, .026), 'feet', wood, 'foot')
        for k in (1, -1):
            line = way([(.084 + k * .056, high + .012, .000), (.084 + k * .048, high + .044, .030), (.086 + k * .020, high + .048, .064), (.089, high + .026, .090)])
            tube('geta-tira', line(np.linspace(0, 1, 9)), .0085, 'feet', strap, 'foot', sides=8)
        stud('geta-no', (.089, high + .028, .090), (0, .6, 1), .010, 'feet', strap, 'foot', h=.8)
    mirrored(side)


def tabi(color, high=.030):
    """Meia de dedo separado, para usar com tamanco ou sandália."""
    def split(s, col): return blend(col, col * .45, .8 * smooth(.0035, .001, np.abs(np.abs(s.x) - .081 - .05 * np.maximum(s.z, 0) + .012)) * smooth(.055, .075, s.z))

    def lift(g):
        base = shoe_at(g, .80)
        return lambda u, v: (lambda p: (p[0], p[1] + high - .006, p[2]))(base(u, v))

    def side():
        grid('meia', lift(-.005), 18, 0, 'feet', pano(color, split, weave=.6, depth=.15), 'foot', vs=SHOE_V)
        grid('meia-cano', leg_at(curve([(.05, .040), (.2, .049)]), .06, .170), 18, 3, 'feet', pano(color, weave=.6, depth=.2), 'boot', lip=(0, .004))
    mirrored(side)


# ---------- Saias e capas ----------
def over_skirt(gown, half, low=0, g=.012):
    """Superfície na frente da saia, com a folga g: avental, saia de baixo. half(v): meia abertura em graus."""
    def fn(u, v):
        x, y, z = gown((np.asarray(u, float) * 2 - 1) * half(v) / 360 % 1, mix(low, .99, v))
        r = np.hypot(x, z)
        return x * (1 + g / r), y, z * (1 + g / r)
    return fn


def lined(paint):
    """Avesso claro: quando o pano dobra, um pedaço do avesso pode aparecer por fora, e escuro ele parece um rasgo."""
    def both(s):
        k = .85 * smooth(.05, -.25, (s.n[:, 0] * s.x + s.n[:, 2] * s.z) / np.maximum(np.hypot(s.x, s.z), 1e-6))
        s.far, s.near = mix(s.far, 1, k), mix(s.near, 1, k)
        return paint(s)
    return both


def scallop(y0, deep, n=4):
    """Altura da barra recortada em ondas, por ângulo em graus."""
    return lambda d: y0 + deep * np.abs(np.sin(np.radians(d * n))) ** .8


def under(*covers):
    """Tecido que fica embaixo de outro: covers são (cor, onde(s) de 0 a 1). Devolve marks e lit para pano()."""
    def marks(s, col):
        for c, where in covers: col = blend(col, rgb(c), where(s))
        return col
    return marks, lambda s: np.max([where(s) for _, where in covers], 0)


def skirt(name, paint, wide, y0, y1, oval=.92, waves=(14, .010), folds=None, part='legs', weight='skirt', rows=8, cols=56, solid=.009, hem=None, **more):
    """Saia: meia largura por altura, com pregas que abrem para a barra. waves: (quantas, altura). Devolve a superfície."""
    W, (n, deep) = curve(wide), waves

    def fn(u, v):
        th, y = np.broadcast_arrays(u * TAU, mix(y0, y1, v))
        k = smooth(y1, mix(y1, y0, .75), y)
        f = folds(th, k) if folds else deep * k * np.cos(th * n + .6 * np.sin(th * 3))
        y = y + (hem(np.degrees(th)) * (1 - v) if hem else 0)
        return (W(y) + f) * np.sin(th), y, (W(y) * oval + f) * np.cos(th)
    grid(name, fn, cols, rows, part, lined(paint), weight, solid=solid, **bind(sway=1)(more))
    return fn


def cape(name, paint, y0=.22, y1=1.04, spread=74, size=1.0, waves=13, edge=None, solid=.010, cols=34, rows=14, weight='mantle', **more):
    """Capa nas costas. edge: (tinta, largura, altura) da barra."""
    RX = curve([(.20, .285), (.4, .262), (.6, .236), (.85, .184), (.95, .166), (1.0, .150), (1.04, .124), (1.08, .096)])
    RZ = curve([(.20, .262), (.4, .240), (.6, .216), (.85, .168), (.95, .150), (1.0, .130), (1.04, .106), (1.08, .086)])
    wide = curve([(.2, spread), (.6, spread * .92), (.85, spread * .75), (.97, spread * .58), (1.04, spread * .53)])

    def fn(u, v):
        t, y = 2 * u - 1, mix(y0, y1, v)
        th, f = math.pi + t * np.radians(wide(y)), smooth(1.0, .35, y) * (.013 * np.cos(t * waves) + .007 * np.cos(t * waves * .54 + 1.3))
        return (RX(y) * size + f) * np.sin(th), y + .010 * np.cos(t * waves) * smooth(y0 + .2, y0, y), (RZ(y) * size + f) * np.cos(th)
    grid(name, fn, cols, rows, 'body', paint, weight, closed=False, solid=solid, sway=1, **more)
    if edge: border(name + '-barra', fn, edge[1], edge[2], edge[0], weight=weight, sway=1)
    return fn


# ---------- Cabeça ----------
def skull(az, el, g=0):
    """Ponto na cabeça (sem cabelo) na direção (az, el), em graus, e para onde ele olha."""
    a, e = np.radians(az), np.radians(el)
    d = np.stack(np.broadcast_arrays(np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)), -1)
    size = np.array([.230, .209, .203])
    P = d / np.linalg.norm(d / size, axis=-1, keepdims=True)
    N = unit(P / size ** 2)
    return np.array([0, 1.302, .010]) + P + N * np.asarray(g, float)[..., None], N


def lathe(name, profile, paint, warp=None, oval=1.0, cols=36, smoothed=True, at=HEAD, **more):
    """Peça torneada em volta da cabeça: [(raio, altura)...] de baixo (por dentro) para cima. warp(x, y, z) entorta.
    Devolve a superfície."""
    P = np.asarray(profile, float)
    k = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=0), axis=1), 1e-6))])
    k /= k[-1]
    R, Y = (curve(list(zip(k, P[:, i]))) for i in (0, 1)) if smoothed else ((lambda v: np.interp(v, k, P[:, 0])), (lambda v: np.interp(v, k, P[:, 1])))

    def fn(u, v):
        a, v = np.broadcast_arrays(np.asarray(u, float) * TAU, np.clip(np.asarray(v, float), 0, 1))
        r = R(v)
        x, y, z = r * np.sin(a), Y(v) + 0 * a, r * oval * np.cos(a)
        if warp: x, y, z = warp(x, y, z)
        return at[0] + x, y, at[2] + z
    vs = np.unique(np.concatenate([k, (k[1:] + k[:-1]) / 2])) if smoothed else k
    grid(name, fn, cols, 0, paint=paint, vs=vs, **bind(part='over', weight='head')(more))
    return fn


def back(k=1.12):
    """Estica a nuca do chapéu, para caber o cabelo."""
    return lambda x, y, z: (x, y, np.where(z < 0, z * k, z))


def face(az, el, g=.006):
    """Superfície do rosto em volta de (az, el), para `puff`."""
    return lambda x, y: skull(az + np.degrees(np.asarray(x) / .212), el + np.degrees(np.asarray(y) / .206), g)


def eyepatch(hide):
    """Tapa-olho no olho esquerdo do boneco, com a tira por cima da testa."""
    az, el = 23.5, -10.5
    puff('tapa-olho', oval(.050, .047, 2.6), face(az, el, .004), .017, 'over', hide, 'head', seg=30, rings=4)
    a = np.linspace(0, 360, 60, endpoint=False)
    P, N = skull(a, el + 13 + 17 * np.cos(np.radians(a + 70)), mix(.0055, -.010, smooth(32, 46, np.abs((a + 180) % 360 - 186))))  # nas têmporas entra por baixo do cabelo
    trim('tapa-olho-tira', P, N, .016, .004, 'over', hide, 'head')


def headband(name, y, half, r, paint, tilt=0, oval=.98, thick=.004, cols=40, **more):
    """Faixa em volta da cabeça. tilt: quanto sobe na frente (m)."""
    def fn(u, v):
        a = u * TAU
        bulge = thick * np.sin(np.clip(v, 0, 1) * math.pi)
        return HEAD[0] + (r + bulge) * np.sin(a), y + mix(-half, half, v) + tilt * np.cos(a), HEAD[2] + (r + bulge) * oval * np.cos(a)
    grid(name, fn, cols, 2, 'over', paint, 'head', lip=(.005, .005), **more)
    return fn


def coronet(name, y, r, height, paint, flare=1.12, oval=.98, cols=72, solid=.007, **more):
    """Coroa: aro que abre para cima. height(volta em graus): altura de cada ponto da borda."""
    def fn(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a = u * TAU
        h = height((np.degrees(a) + 180) % 360 - 180)
        rr = r * mix(1, flare, v * h / .1)
        return HEAD[0] + rr * np.sin(a), y + h * v, HEAD[2] + rr * oval * np.cos(a)
    grid(name, fn, cols, 4, 'over', paint, 'head', solid=solid, **more)
    return fn


def gem(at, normal, r, colors, part='over', weight='head', setting=None, sides=14):
    """Pedra lapidada com engaste."""
    at, n = np.asarray(at, float), unit(normal)
    stud('engaste', at, n, r * 1.35, part, setting or gold(), weight, h=.35, sides=sides + 4)
    stud('pedra', at + n * r * .30, n, r, part, enamel(*colors), weight, h=.75, sides=sides)


RUBY, SAPPHIRE, EMERALD, TURQUOISE = ('#d42a45', '#5c0a22', '#ff9a9a'), ('#2f6fd6', '#122a70', '#a9d0ff'), ('#1f9e62', '#084430', '#9cf0c0'), ('#2fb8b4', '#0c5560', '#b8fff0')


def flower(at, normal, r, petal, heart='#f7c948', petals=5, part='over', weight='head', spin=0, name='flor'):
    """Flor de pano: pétalas gordinhas e miolo."""
    at, n = np.asarray(at, float), unit(normal)
    X = unit(np.cross((0, 1, 0) if abs(n[1]) < .95 else (1, 0, 0), n))
    Y = np.cross(n, X)
    b, d, l = tones(petal)

    def fn(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a, t = -u * TAU, np.clip(v, 0, 1)
        lobe = .74 + .26 * np.abs(np.cos((a - spin) * petals / 2)) ** .7
        q = r * lobe * np.where(t < .25, mix(.8, 1, t / .25), np.sqrt(np.maximum(1 - ((t - .25) / .75) ** 2, 0)))
        h = r * np.where(t < .25, mix(-.10, .14, t / .25), .14 + .20 * np.sin((t - .25) / .75 * math.pi * .62))
        return tuple(np.moveaxis(at + X * (q * np.sin(a))[..., None] + Y * (q * np.cos(a))[..., None] + n * h[..., None], -1, 0))

    def paint(s):
        q = (s.p - at) @ np.stack([X, Y], 1)
        rr, a = np.hypot(*q.T) / r, np.arctan2(q[:, 0], q[:, 1]) - spin
        col = blend(np.repeat(b[None], len(rr), 0), d * 1.3, .55 * smooth(.16, .02, np.abs(np.sin(a * petals / 2 + math.pi / 2)) * rr) + .55 * smooth(.5, .2, rr))
        return shaded(s, blend(col, l, .6 * smooth(.6, .95, rr))), np.zeros(len(col))
    grid(name, fn, petals * 5, 0, part, paint, weight, vs=[0, .25, .45, .65, .82, .94, 1])
    stud(name + '-miolo', at + n * r * .27, n, r * .30, part, pano(heart, weave=0), weight, h=.7, sides=10)
