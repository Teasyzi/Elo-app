# Recanto do Elo: macacões de pelúcia. Corpo fofo, capuz, patas e os enfeites que os bichinhos dividem; cada bicho é um
# arquivo de scripts/blender/skins/ que escolhe cores, manchas, orelhas, cara e rabo. Medidas em metros (ver elo_kit.py).
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, disc, grid, heart_at, mirrored, mix, noise, rgb, ring, smooth, stud, trim, tube
from paints import gold, leather

deg = math.radians
AY = .997                        # altura do braço aberto
C = np.array([0, 1.300, 0.0])    # centro do capuz
INK, PINK, CREAM = '#2b2733', '#ffa9bd', '#fff3df'


def turn(n):
    return np.linspace(0, 1, n, endpoint=False)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def xyz(points):
    """(..., 3) -> três matrizes, como `grid` pede."""
    return tuple(np.moveaxis(points, -1, 0))


# ---------- Tintas ----------
def shaded(s, col, depth=1.0):
    """Luz de contato colorida: o escuro puxa para a própria cor, mais quente, e as quinas clareiam."""
    d = col * np.array([.50, .38, .52]) + np.array([.012, .006, .016])
    col = blend(col, d, .85 * depth * smooth(.92, .25, s.far))
    col = blend(col, d * .62, .8 * depth * smooth(.8, .22, s.near))
    return blend(col, np.minimum(col * 1.25 + .05, 1), .35 * s.edge)


def fur(base, marks=None, flow='y', seams=None, tuft=1.0, lit=None):
    """Pelúcia de pelo curto, que cai no sentido de `flow`. marks(s, cor) pinta as manchas; seams(s): distâncias até as costuras.
    lit(s): onde apagar a sombra de contato (1 = toda), no que fica debaixo de outra parte e aparece quando ela não é vestida."""
    b, axis = rgb(base), 'xyz'.index(flow)
    tuft = tuft * (1 - .45 * b.mean())  # pelo claro mostra menos o tufo, para não parecer encardido

    def paint(s):
        if lit: s.far, s.near = mix(s.far, 1, lit(s)), mix(s.near, 1, lit(s))
        col = np.repeat(b[None], len(s.x), 0)
        if marks is not None: col = marks(s, col)
        bend = np.stack([noise(s.p, 26, k) for k in (1, 4, 7)], 1) * .012
        long, fine = np.full(3, 62.), np.full(3, 165.)
        long[axis], fine[axis] = 20, 50
        t = noise(s.p + bend, long, 2) * .55 + noise(s.p + bend, fine, 5) * .45
        col = blend(col, col * np.array([.62, .52, .62]), .62 * tuft * smooth(-.02, -.62, t))
        col = blend(col, np.minimum(col * 1.22 + .045, 1), .75 * tuft * smooth(.05, .62, t))
        col = blend(col, np.minimum(col * 1.16 + .04, 1), .35 * smooth(.1, 1, s.n[:, 1]))
        if seams is not None:
            for d in seams(s): col = blend(col, col * np.array([.52, .42, .54]), .62 * smooth(.0062, .0012, np.abs(d)))
        return shaded(s, col), np.zeros(len(col))
    return paint


def felt(base, stitch=None, marks=None, rim=True):
    """Feltro costurado por cima da pelúcia. Nas peças de `puff`, v = 1 é a beirada e u dá a volta."""
    b, st = rgb(base), rgb(stitch) if stitch else None

    def paint(s):
        col = np.repeat(b[None], len(s.x), 0) * (1 + .07 * noise(s.p, 240) + .05 * noise(s.p, 60, 3))[:, None]
        if marks is not None: col = marks(s, col)
        if rim: col = blend(col, col * np.array([.66, .56, .66]), .5 * smooth(.80, 1.0, s.v))
        if st is not None: col = blend(col, st, .9 * smooth(.035, .02, np.abs(s.v - .84)) * smooth(-.15, .2, np.sin(s.u * TAU * 26)))
        col = blend(col, np.minimum(col * 1.16 + .04, 1), .4 * smooth(.2, 1, s.n[:, 1]))
        return shaded(s, col), np.zeros(len(col))
    return paint


def ribbed(base, ribs):
    """Punho de malha canelada."""
    b = rgb(base)

    def paint(s):
        w = np.sin(s.u * TAU * ribs)
        col = np.repeat(b[None], len(s.x), 0)
        col = blend(blend(col, col * np.array([.55, .46, .56]), .7 * smooth(0, -.9, w)), np.minimum(col * 1.2 + .05, 1), .5 * smooth(.2, 1, w))
        return shaded(s, col), np.zeros(len(col))
    return paint


def knit(base, stripe=None, rows=26, cols=10, run=lambda s: s.v, wide=lambda s: s.u):
    """Tricô de pontos em V. stripe: (cor, função que diz onde ela aparece). run/wide: ao longo e de lado, de 0 a 1."""
    b = rgb(base)

    def paint(s):
        col = np.repeat(b[None], len(s.x), 0)
        if stripe is not None: col = blend(col, rgb(stripe[0]), stripe[1](s))
        a = wide(s) * cols % 1 - .5
        w = np.sin((run(s) * rows + np.abs(a) * 1.5) * TAU)
        col = blend(col, col * np.array([.5, .42, .52]), .65 * smooth(0, -.9, w) + .5 * smooth(.40, .5, np.abs(a)))
        col = blend(col, np.minimum(col * 1.2 + .06, 1), .45 * smooth(.2, 1, w))
        return shaded(s, col), np.zeros(len(col))
    return paint


def horny(base, dark, light, rings=9):
    """Chifre ou unha: anéis e brilho de leve."""
    b, d, l = rgb(base), rgb(dark), rgb(light)

    def paint(s):
        col = blend(np.repeat(b[None], len(s.x), 0), l, smooth(.35, 1, s.v))
        col = blend(col, d, .55 * smooth(.45, 0, s.v) + (.35 * smooth(.55, 1, np.sin(s.v * TAU * rings)) * smooth(1, .6, s.v) if rings else 0))
        col = blend(col, l, .35 * smooth(.2, 1, s.n[:, 1]))
        return shaded(s, col), np.full(len(col), .12)
    return paint


def glossy(base, light=None, spark=()):
    """Botão de olho: cor cheia e pontos de luz. spark: [(centro, raio)...]."""
    b, l = rgb(base), rgb(light or base)

    def paint(s):
        col = blend(np.repeat(b[None], len(s.x), 0), l, .7 * smooth(.2, -.9, s.n[:, 1]))
        for at, r in spark: col = blend(col, rgb('#ffffff'), smooth(r, r * .72, np.linalg.norm(s.p - at, axis=1)))
        return col, np.full(len(col), .3)
    return paint


# ---------- Corpo ----------
BX = curve([(.500, .163), (.515, .174), (.55, .181), (.64, .180), (.72, .173), (.80, .159), (.88, .145), (.95, .133), (1.0, .123), (1.04, .112), (1.085, .100)])
BZ = curve([(.500, .140), (.515, .151), (.55, .159), (.64, .160), (.72, .154), (.80, .142), (.88, .128), (.95, .115), (1.0, .105), (1.04, .099), (1.085, .092)])
TORSO, LOW = ring(BX, BZ), .500
ARM = curve([(.12, .080), (.17, .072), (.22, .070), (.29, .0685), (.35, .066), (.385, .058), (.405, .048)])
HAND, WRIST, ANKLE = [['WristL', 1]], [['LowerArmL', .4], ['WristL', .6]], [['LowerLegL', .35], ['FootL', .65]]


def body_at(u, v, g=0):
    """Superfície do corpo: u dá a volta (0 = frente), v de 0 (barra) a 1 (pescoço)."""
    th, y = u * TAU, mix(LOW, 1.085, v)
    return TORSO(th, y, g + .016 * np.exp(-((y - .69) / .11) ** 2) * np.maximum(np.cos(th), 0) ** 1.4)


def on_body(x, y, back=False, g=0):
    """Ponto e normal na frente (ou nas costas) do corpo, na altura y."""
    half = math.asin(max(-1, min(1, x / float(BX(y))))) / TAU
    P, N = along(lambda u, v: body_at(u, v, g), [(.5 - half if back else half) % 1], [(y - LOW) / (1.085 - LOW)])
    return P[0], N[0]


def side_x(y, z):
    """Lado do corpo: x da superfície na altura y e profundidade z."""
    return BX(y) * np.maximum(1 - (np.abs(z) / BZ(y)) ** 2.2, .02) ** (1 / 2.2)


def sleeve_at(u, v, g=0):
    """Manga: nasce encostada no corpo, sem degrau, e vai até o punho. u = 0 em cima."""
    a, x1 = u * TAU, .178
    c, q = np.cos(a), np.sin(a)
    t, far = np.clip(v / .3, 0, 1), np.where(v < .3, x1, mix(x1, .405, np.clip((v - .3) / .7, 0, 1)))
    y0, z0 = AY - .004 + .094 * c, .088 * q
    y1, z1 = AY + (ARM(x1) + .003) * c, (ARM(x1) + .003) * q
    root, knee, r = (side_x(y0, z0) - .016, y0, z0), (side_x(y1, z1) + .006, y1, z1), ARM(far) + g
    return tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * m + t * t * e for p, m, e in zip(root, knee, (far, AY + r * c, r * q)))


def paw_at(at, size, front, amp=.09, floor=None):
    """Pata: almofada redonda com três dedos na ponta. front: 'x' (mão) ou 'z' (pé). floor: altura do chão."""
    def fn(u, v, g=0):
        az, el, n = u * TAU, mix(-math.pi / 2, math.pi / 2, v), 2.45
        a = (az + math.pi) % TAU - math.pi
        d = np.cos(el) * np.sin(az), np.sin(el), np.cos(el) * np.cos(az)
        r = sum((np.abs(k) / m) ** n for k, m in zip(d, size)) ** (-1 / n)
        toe = smooth(deg(66), deg(52), np.abs(a)) * np.cos(el) ** 3
        side, up, fwd = [k * (r * (1 + amp * toe * (np.abs(np.cos(a * 4.5)) ** .8 - .45)) + g) for k in d]
        y = at[1] + up if floor is None else np.maximum(at[1] + up, floor)
        return (at[0] + fwd, y, at[2] - side) if front == 'x' else (at[0] + side, y, at[2] + fwd)
    return fn


def pads(x, y, size, color):
    """Almofadinhas da pata: um coração e três dedos. (x, y): metros no plano da palma, y para a ponta."""
    k = smooth(1.06, .94, heart_at(x, -(y + size * .25), size * .62))
    for t in (-.62, 0, .62): k = np.maximum(k, smooth(1.12, .9, np.hypot(x - t * size, y - size * (.86 - .22 * abs(t))) / (size * .25)))
    return lambda col: blend(col, rgb(color), k)


def claws_on(paw, v, color, part, weight, r, length):
    """Unhas de feltro na ponta dos dedos."""
    for p, n in zip(*along(paw, np.array([-40, 0, 40]) / 360 % 1, np.full(3, v))):
        n = unit(n + (0, -.15, 0))
        tube('unha', [p - n * r * .8, p + n * length * .35, p + n * length * .75, p + n * length], lambda t: r * (1 - t) ** .6 + .0012, part, horny(color, color, '#ffffff', 0), weight, sides=8)


def suit(color, belly=None, hand=None, foot=None, limb=None, cuff=None, pad=PINK, marks=None, size=(.104, .150), mid=.705, tum=None, claws=None):
    """Macacão: corpo, mangas, calça e patas. marks(s, cor, parte) pinta manchas; parte: 'body', 'arm' ou 'leg'.
    limb: cor das mangas e da calça; size e mid: meia largura, meia altura e centro da barriga; tum(s, cor): desenho nela."""
    hand, foot, limb, cuff = hand or color, foot or color, limb or color, cuff or limb or color

    def coat(part, base, flow, seams=None, extra=None, lit=None):
        def both(s, col):
            if marks is not None: col = marks(s, col, part)
            return extra(s, col) if extra else col
        return fur(base, both, flow, seams, lit=lit)

    def tummy(s, col):
        if belly is None: return col
        d = np.hypot(s.x / size[0], (s.y - mid) / size[1] / np.where(s.y > mid, 1.12, 1)) + np.where(s.z > 0, 0, 9)
        col = blend(col, col * np.array([.5, .4, .52]), .6 * smooth(1.10, 1.0, d))
        inside = np.repeat(rgb(belly)[None], len(col), 0)
        col = blend(col, tum(s, inside) if tum else inside, smooth(1.03, .98, d))
        dash = np.sin(np.arctan2(s.x, s.y - mid) * 46)
        return blend(col, rgb(belly) * np.array([.62, .5, .6]), .75 * smooth(.028, .012, np.abs(d - .925)) * smooth(-.2, .2, dash))
    grid('corpo', body_at, 40, 0, 'body', coat('body', color, 'y', lambda s: [np.where(s.z < 0, s.x, 9)], tummy), 'plush', vs=[0, .02, .055, .10, .17, .26, .36, .46, .56, .66, .75, .83, .90, .95, 1], lip=(.016, 0), lip_depth=.03)

    def arm():
        grid('manga', sleeve_at, 22, 0, 'body', coat('arm', limb, 'x', lambda s: [(s.v - .155) * .25, np.where(s.n[:, 1] < 0, s.z, 9)]), 'plush', vs=[0, .05, .11, .17, .235, .3, .42, .56, .70, .82, .90, .96, 1])

        def band(u, v):
            a, r = u * TAU, .047 + .007 * np.sin(np.clip(v, 0, 1) * math.pi)
            return mix(.396, .432, v), AY + r * np.cos(a), r * np.sin(a)
        grid('punho', band, 22, 4, 'body', ribbed(cuff, 20), WRIST, lip=(.004, .004))
        palm = paw_at((.490, AY - .002, .002), (.053, .043, .078), 'x', amp=.10)

        def soft(s, col):
            return np.where((s.n[:, 1] < -.2)[:, None], pads(s.z, s.x - .492, .036, pad)(col), col) if pad else col
        grid('pata-mao', palm, 26, 0, 'body', fur(hand, soft, 'x', tuft=.7), HAND, vs=[0, .08, .17, .27, .37, .45, .53, .62, .72, .83, .93, 1])
        tube('polegar', [(.462, .990, .030), (.474, .989, .052), (.490, .988, .068), (.505, .988, .076)], lambda t: .0215 - .004 * t if t < .99 else .010, 'body', fur(hand, None, 'x', tuft=.7), HAND, sides=10)
        if claws: claws_on(palm, .43, claws, 'body', HAND, .0085, .020)
    mirrored(arm)

    # Calça: o quadril some debaixo do corpo; sozinha, é uma calça de pelúcia.
    hips = ring(curve([(.545, .148), (.66, .146), (.75, .139), (.805, .130)]), curve([(.545, .080), (.585, .106), (.64, .123), (.75, .121), (.805, .114)]))
    grid('quadril', lambda u, v: hips(u * TAU, mix(.545, .805, v)), 32, 6, 'legs', coat('leg', limb, 'y', lit=lambda s: 1), 'leg')
    cx = curve([(.085, .0835), (.3, .083), (.5, .079), (.66, .072)])
    cr = curve([(.085, .050), (.098, .062), (.125, .075), (.18, .082), (.35, .083), (.46, .084), (.52, .079), (.60, .074), (.66, .066)])

    def leg():
        def trouser(u, v):
            a, y = u * TAU, mix(.085, .66, v)
            x = cr(y) * np.sin(a)
            return cx(y) + np.where(x < 0, x * np.minimum(1, (cx(y) - .0025) / cr(y)), x), y, cr(y) * 1.03 * np.cos(a) + .002
        grid('calca', trouser, 22, 0, 'legs', coat('leg', limb, 'y', lambda s: [np.where((np.abs(s.z) < .05) & (np.abs(s.x) > .09), s.z, 9)], lit=lambda s: smooth(.40, .52, s.y)), 'leg', vs=[0, .022, .06, .12, .22, .34, .46, .58, .70, .80, .90, 1])

        def band(u, v):
            a, r = u * TAU, .054 + .005 * np.sin(np.clip(v, 0, 1) * math.pi)
            return .0835 + r * np.sin(a), mix(.072, .112, v), (r + .001) * np.cos(a)
        grid('tornozelo', band, 22, 3, 'feet', ribbed(cuff, 20), ANKLE, lip=(.003, .004))
        shoe = paw_at((.0865, .050, .034), (.067, .054, .118), 'z', amp=.085, floor=.003)

        def sole(s, col):
            return np.where((s.n[:, 1] < -.6)[:, None], pads(np.abs(s.x) - .0865, s.z - .050, .052, pad)(col), col) if pad else col
        grid('pata-pe', shoe, 30, 0, 'feet', fur(foot, sole, 'z', tuft=.7), 'foot', vs=[0, .12, .22, .29, .35, .42, .5, .58, .67, .76, .86, .94, 1])
        if claws: claws_on(shoe, .37, claws, 'feet', 'foot', .011, .026)
    mirrored(leg)


def roll(name, line, normals, r, part, paint, weight=None, sides=9, **more):
    """Rolinho fechado em volta de uma linha (borda do capuz, gola). r: raio ou função de u."""
    P, N = np.asarray(line, float), unit(normals)
    T, n = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)), len(P)
    N = unit(N - T * (N * T).sum(1, keepdims=True))
    B, R = np.cross(N, T), np.array([r(i / n) if callable(r) else r for i in range(n)])[:, None]

    def fn(u, v):
        i, w = np.round(np.asarray(u) * n).astype(int) % n, (np.asarray(v) * TAU + math.pi)[..., None]  # a emenda fica por dentro
        return xyz(P[i] + R[i] * (N[i] * np.cos(w) + B[i] * np.sin(w)))
    grid(name, fn, n, sides, part, paint, weight, us=turn(n), **more)


def around_neck(rx, rz, y, dip=.014, n=34, rise=.5):
    """Linha em volta do pescoço, mais baixa na frente, e para onde ela olha."""
    a = turn(n) * TAU
    return np.stack([rx * np.sin(a), y - dip * np.cos(a), rz * np.cos(a) + .006], 1), np.stack([np.sin(a), np.full(n, rise), np.cos(a)], 1)


def neckline(color, r=.030):
    """Gola fofa: faz a passagem do capuz para o corpo e fica no corpo, para combinar com outras cabeças."""
    roll('gola', *around_neck(.118, .108, 1.064), lambda u: r * (1 + .05 * math.sin(u * TAU * 9)), 'body', fur(color), 'chest')


# ---------- Capuz ----------
EDGE = curve([(0, 26), (35, 30), (70, 39), (100, 42), (130, 43), (155, 46), (180, 49)])  # abertura do rosto, em graus, da testa ao queixo


def dome(d, g=0):
    dx, dy, dz = d
    n = 2.12
    r = ((np.abs(dx) / .288) ** n + (np.abs(dy) / np.where(dy > 0, .288, .236)) ** n + (np.abs(dz) / .280) ** n) ** (-1 / n) + g
    return C[0] + dx * r, C[1] + dy * r, C[2] + dz * r


def aim(az, el):
    """Direção a partir do centro do capuz, em graus (az: para a esquerda do boneco; el: para cima)."""
    a, e = math.radians(az), math.radians(el)
    return np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])


def spot(az, el, g=0):
    return np.array([float(q) for q in dome(aim(az, el), g)])


class Patch:
    """Pedaço plano do capuz em volta de (az, el): leva desenhos (dx, dy), em metros, para a superfície e de volta."""
    def __init__(s, az, el, r=.285):
        s.w, s.r = aim(az, el), r
        s.u = unit(np.cross((0, 1, 0), s.w))
        s.v = np.cross(s.w, s.u)

    def out(s, dx, dy, g=0):
        t = np.hypot(dx, dy) / s.r
        k = np.where(t > 1e-9, np.sin(t) / np.maximum(t * s.r, 1e-9), 1 / s.r)
        return np.stack(np.broadcast_arrays(*dome([s.u[i] * dx * k + s.v[i] * dy * k + s.w[i] * np.cos(t) for i in range(3)], g)), -1)

    def surface(s, dx, dy, g=0):
        dx, dy, e = np.asarray(dx, float), np.asarray(dy, float), 1e-3
        return s.out(dx, dy, g), unit(np.cross(s.out(dx + e, dy, g) - s.out(dx - e, dy, g), s.out(dx, dy + e, g) - s.out(dx, dy - e, g)))

    def flat(s, q):
        d = unit(q.p - C)
        t = np.arccos(np.clip(d @ s.w, -1, 1))
        k = np.where(t > 1e-6, t / np.maximum(np.sin(t), 1e-6), 1) * s.r
        return d @ s.u * k, d @ s.v * k


def hood(color, marks=None, rim=None, edge=EDGE, seam=True, rim_r=.019):
    """Capuz redondo em volta do rosto, com a beirada em rolinho."""
    def shell(u, v):
        a = u * TAU
        w = mix(np.radians(edge(np.abs(np.degrees((a + math.pi) % TAU - math.pi)))), math.pi, v)
        return dome((np.sin(w) * np.sin(a), np.sin(w) * np.cos(a), np.cos(w)))
    grid('capuz', shell, 44, 0, 'over', fur(color, marks, 'y', (lambda s: [np.where((s.z < .12) & (s.y > 1.2), s.x, 9)]) if seam else None), 'head',
         vs=[0, .04, .10, .17, .24, .31, .38, .45, .52, .60, .68, .76, .84, .92, 1], lip=(.012, 0), lip_depth=.03)
    P, N = along(shell, turn(46), np.full(46, .012))
    roll('capuz-borda', P - N * .004, N, lambda u: rim_r * (1 + .06 * math.sin(u * TAU * 13)), 'over', fur(rim or color, tuft=.8), 'head')
    return shell


def oval(w, h=None, n=2.0, top=1.0):
    """Contorno oval para `puff`: meia largura e meia altura; top estreita a parte de cima."""
    h = h or w

    def line(a):
        c, q = np.cos(a), np.sin(a)
        k = (np.abs(c) ** n + np.abs(q) ** n) ** (-1 / n)
        return q * k * w * np.where(c > 0, mix(1, top, c), 1), c * k * h
    return line


def puff(name, outline, surface, height, part, paint, weight=None, seg=30, rings=5, **more):
    """Almofada costurada: contorno outline(a), em metros, deitado em surface(dx, dy) -> (pontos, normais), com a barriga cheia."""
    a = np.linspace(0, TAU, seg, endpoint=False)
    rows = [(1.0, -.25)] + [(k, math.sqrt(max(0.0, 1 - k ** 2))) for k in (math.cos(i / rings * math.pi / 2) for i in range(rings))]

    def lay(a):
        ox, oy = outline(a)
        V = []
        for k, h in rows:
            P, N = surface(ox * k, oy * k)
            V.append(P + N * h * height)
        return np.stack(V), np.stack([ox, oy], 1), N
    V, o, N = lay(a)
    if (np.cross(V[2, 1] - V[2, 0], V[3, 0] - V[2, 0]) * N[0]).sum() < 0: V, o, N = lay(-a)  # para a face ficar virada para fora
    P, N = surface(np.zeros(1), np.zeros(1))
    size = np.abs(o).max()
    flat = np.concatenate([o * (k + (.10 if i == 0 else 0)) + size * 1.4 for i, (k, _) in enumerate(rows)] + [np.full((1, 2), size * 1.4)])
    par = np.concatenate([np.stack([a / TAU, np.full(seg, k)], 1) for k, _ in rows] + [np.zeros((1, 2))])
    disc(name, V, (P + N * height)[0], flat, par, part, paint, weight, **{'sharp': 70, **more})


def plane(at, normal, up=(0, 1, 0)):
    """Superfície plana para `puff`, longe do capuz."""
    at, N = np.asarray(at, float), unit(normal)
    X = unit(np.cross(up, N))
    Y = np.cross(N, X)
    return lambda x, y: (at + X * np.asarray(x)[:, None] + Y * np.asarray(y)[:, None], np.repeat(N[None], len(x), 0))


def button(surface, r, height, color, light, part='over', weight='head', tall=1.12):
    """Olho de botão brilhante, com dois pontos de luz."""
    P, N = surface(np.zeros(1), np.zeros(1))
    p, n = P[0], N[0]
    right = unit(np.cross((0, 1, 0), n))
    up, top = np.cross(n, right), p + n * height * .86
    spark = [(top - right * r * .30 + up * r * .38, r * .30), (top + right * r * .34 - up * r * .32, r * .15)]
    puff('olho', oval(r, r * tall), surface, height, part, glossy(color, light, spark), weight, seg=22, rings=4)


def bead_eyes(az=24, el=47, r=.025, color=INK, light='#5b5470', white=None):
    """Olhos do capuz. white: fundo de feltro por baixo do botão."""
    for side in (1, -1):
        if white: puff('olho-branco', oval(r * 1.62, r * 1.75), Patch(az * side, el).surface, r * .55, 'over', felt(white), 'head', seg=26)
        at, g = Patch((az - (2.5 if white else 0)) * side, el), r * .40 if white else 0
        button(lambda x, y, at=at, g=g: at.surface(x, y, g), r, r * .6, color, light)


def sewn(s, at, strokes, color, w=.0042):
    """Bordado no capuz: riscos [(x0, y0, x1, y1, curva)...] no plano de um Patch. Devolve uma função cor -> cor."""
    x, y = at.flat(s)
    d = np.full(len(x), 9.)
    for x0, y0, x1, y1, b in strokes:
        t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
        d = np.minimum(d, np.hypot(x - mix(x0, x1, t), y - mix(y0, y1, t) - b * 4 * t * (1 - t)))
    return lambda col: blend(col, rgb(color), smooth(w, w * .55, d))


def blush(s, az, el, r=.036, color='#ff8f9f', k=.55):
    """Bochechas coradas dos dois lados."""
    d = np.minimum(*[np.hypot(x, y * 1.25) for x, y in (Patch(az * side, el).flat(s) for side in (1, -1))])
    return lambda col: blend(col, rgb(color), k * smooth(1, .25, d / r))


def way(points):
    """Caminho suave por pontos: t de 0 a 1 -> (..., 3)."""
    P = np.asarray(points, float)
    k = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    lines = [curve(list(zip(k / k[-1], P[:, i]))) for i in range(3)]
    return lambda t: np.stack([f(t) for f in lines], -1)


def ear(name, points, front, width, color, inner=PINK, thick=.018, cup=.026, marks=None, part='over', weight='head', seg=18, rows=9, inset=.78, until=.86):
    """Orelha: folha cheia com a frente funda. points: caminho da base à ponta; front: para onde a frente olha;
    width(t): meia largura. inner: cor do forro, que vai até `until` e deixa uma borda (`inset`)."""
    path, e = way(points), 1e-3

    def fn(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a, t = u * TAU, np.clip(v, 0, 1)
        T = unit(path(np.clip(t + e, 0, 1)) - path(np.clip(t - e, 0, 1)))
        f = np.broadcast_to(np.asarray(front, float), T.shape)
        N = unit(f - T * (f * T).sum(-1, keepdims=True))
        w, c = np.maximum(width(t), 0), np.cos(a)
        deep = thick * np.minimum(1, w / .03) ** .7 * c - cup * np.minimum(1, w / .05) * np.where(c > 0, c ** 2, 0)
        return xyz(path(t) + np.cross(T, N) * (w * np.sin(a))[..., None] + N * deep[..., None])

    def both(s, col):
        a = s.u * TAU
        if marks is not None: col = marks(s, col)
        return blend(col, rgb(inner), smooth(inset + .05, inset - .03, np.abs(np.sin(a))) * (np.cos(a) > 0) * smooth(until + .03, until - .03, s.v)) if inner else col
    grid(name, fn, seg, 0, part, fur(color, both, 'y', tuft=.8), weight, vs=1 - (1 - np.linspace(0, 1, rows + 1)) ** 1.35)


def round_ear(w):
    """Largura de orelha redonda."""
    return lambda t: w * np.sqrt(np.maximum(1 - np.maximum((t - .38) / .62, 0) ** 2.2, 0)) * mix(.82, 1, smooth(0, .4, t))


def sharp_ear(w, full=.85):
    """Largura de orelha pontuda."""
    return lambda t: w * np.maximum(1 - t ** 1.25, 0) ** full


def leaf(name, points, front, width, paint, thick=.010, part='over', weight='head', seg=12, rows=9, **more):
    """Folha cheia e lisa: barbatana, asa, pétala. Como `ear`, mas com a tinta pronta e sem forro."""
    path, e = way(points), 1e-3

    def fn(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a, t = u * TAU, np.clip(v, 0, 1)
        T = unit(path(np.clip(t + e, 0, 1)) - path(np.clip(t - e, 0, 1)))
        f = np.broadcast_to(np.asarray(front, float), T.shape)
        N = unit(f - T * (f * T).sum(-1, keepdims=True))
        w = np.maximum(width(t), 0)
        return xyz(path(t) + np.cross(T, N) * (w * np.sin(a))[..., None] + N * (np.minimum(thick * (1 - .72 * t), w) * np.cos(a))[..., None])
    grid(name, fn, seg, 0, part, paint, weight, vs=1 - (1 - np.linspace(0, 1, rows + 1)) ** 1.35, **more)


def ball(name, at, size, paint, part='over', weight='head', seg=18, rings=9, lumps=0, **more):
    """Bola ou ovo. lumps: quanto ela é encaroçada (pompom)."""
    at, (a, b, c) = np.asarray(at, float), size if np.ndim(size) else (size,) * 3

    def fn(u, v):
        e, w = math.pi * (np.asarray(v) - .5), np.asarray(u) * TAU
        k = 1 + lumps * np.sin(w * 5 + np.sin(e * 3) * 2) * np.sin(e * 6 + 1) * np.cos(e)
        return at[0] + a * k * np.cos(e) * np.sin(w), at[1] + b * k * np.sin(e), at[2] + c * k * np.cos(e) * np.cos(w)
    grid(name, fn, seg, rings, part, paint, weight, **more)


def on_ball(at, r, facing):
    """Superfície de uma bola em volta da direção `facing`, para `puff` e `button`."""
    at, w = np.asarray(at, float), unit(facing)
    X = unit(np.cross((0, 1, 0), w))
    Y = np.cross(w, X)

    def surface(x, y, g=0):
        t = np.hypot(x, y) / r
        k = np.where(t > 1e-9, np.sin(t) / np.maximum(t, 1e-9), 1) / r
        N = X * (np.asarray(x) * k)[:, None] + Y * (np.asarray(y) * k)[:, None] + w * np.cos(t)[:, None]
        return at + N * (r + g), N
    return surface


def teeth(shell, angles, length=.034, width=.0155, color='#fffdf4'):
    """Dentes de feltro na beirada do capuz. angles: graus em volta do rosto, com 0 na testa."""
    P, N = along(shell, np.array(angles) / 360 % 1, np.full(len(angles), .012))
    mouth = P.mean(0) * (0, 1, 1) if len(angles) > 8 else np.array([0, 1.26, P[:, 2].mean()])
    for p, n in zip(P, N):
        d = unit(mouth - p)
        p = p + d * .013 + n * .004  # nasce por dentro do debrum, para a gengiva passar inteira por cima
        tube('dente', [p - d * .010, p + d * length * .35, p + d * length * .72, p + d * length], lambda t: (width * (1 - t) ** .85 + .0010, .0070 * (1 - t) + .0012), 'over', felt(color, rim=False), 'head', sides=8, up=tuple(n))


def strands(color, dark=None):
    """Crina ou mecha: fios que correm pelo comprimento."""
    b = rgb(color)
    d = rgb(dark) if dark else b * np.array([.60, .48, .66])

    def paint(s):
        col = np.repeat(b[None], len(s.x), 0)
        w = np.sin(s.u * TAU * 4 + np.sin(s.v * 5) * 1.2) * .6 + np.sin(s.u * TAU * 9 - s.v * 4) * .4
        col = blend(blend(col, d, .6 * smooth(0, -.9, w)), np.minimum(col * 1.2 + .08, 1), .5 * smooth(.2, .9, w))
        return shaded(s, blend(col, np.minimum(col * 1.15 + .05, 1), .4 * smooth(.2, 1, s.n[:, 1]))), np.zeros(len(col))
    return paint


def scales(a, b, size):
    """Escamas em fileiras: 1 na linha de cada uma. a, b: metros de lado e para cima."""
    line, step = np.zeros(len(a)), size * .62
    for k in (0, 1):
        j = np.floor(b / step) + k
        half = .5 * (j % 2)
        x = a - (np.round(a / size - half) + half) * size
        d = np.hypot(x, b - j * step) / (size * .62)
        line = np.maximum(line, smooth(.14, .05, np.abs(d - .93)) * (b < j * step))
    return line


def patches(s, spots, wobble=.16):
    """Manchas de borda irregular: [(x, y, z, raio)...]. Devolve de 0 a 1."""
    d = np.full(len(s.x), 9.)
    n = noise(s.p, 22, 4)
    for x, y, z, r in spots: d = np.minimum(d, np.linalg.norm(s.p - (x, y, z), axis=1) / r)
    return smooth(1.05, .95, d * (1 + wobble * n))


def tail(points, radius, paint, name='rabo', sides=14, rows=16, part='legs', weight='hips', sway=1, **more):
    """Rabo ou mecha. u = 0 corre por baixo e u = .5 por cima, mesmo quando ele sobe."""
    tube(name, way(points)(np.linspace(0, 1, rows)), radius, part, paint, weight, sides=sides, sway=sway, **{'up': (1, 0, 0), **more})


def tip(r, k=5):
    """Raio de um tubo que termina redondo: r(t) até perto da ponta."""
    return lambda t: max((r(t) if callable(r) else r) * math.sqrt(max(0.0, 1 - t ** k)), .0015)


def fluffs(name, places, paint, part='over', weight='head', **more):
    """Tufos de pelo: [(ponto, direção, comprimento, raio)...]."""
    for p, d, l, r in places:
        p, d, drop = np.asarray(p, float), unit(d), np.array([0, -.18 * l, 0])
        tube(name, [p - d * l * .25, p + d * l * .25, p + d * l * .62 + drop * .4, p + d * l + drop], lambda t, r=r: r * (1 - t ** 1.6) ** .8 + .001, part, paint, weight, sides=7, **more)


# ---------- Enfeites ----------
def bow(at, size, color, part='body', weight='chest', tails=False, tilt=0, dots=None, normal=(0, 0, 1)):
    """Laço de pano: duas asas cheias, com pregas saindo do nó."""
    at, N = np.asarray(at, float), unit(normal)
    X = unit(np.cross((0, 1, 0), N))
    Y = np.cross(N, X)
    X, Y = X * math.cos(tilt) + Y * math.sin(tilt), Y * math.cos(tilt) - X * math.sin(tilt)
    b = rgb(color)
    d, l = b * np.array([.42, .34, .46]), np.minimum(b * 1.3 + .08, 1)

    def paint(s):
        x, y = (s.p - at) @ X / size, (s.p - at) @ Y / size
        fan, col = np.sin(np.arctan2(y, np.abs(x) + .15) * 11), np.repeat(b[None], len(s.x), 0)
        if dots: col = blend(col, rgb(dots), smooth(.21, .16, np.hypot((x * 3 + .5) % 1 - .5, (y * 3 + .5) % 1 - .5)))
        col = blend(blend(col, d, .5 * smooth(.1, -.9, fan) * smooth(1.1, .2, np.abs(x))), l, .4 * smooth(.3, 1, fan))
        return shaded(s, blend(col, l, .35 * smooth(.2, 1, s.n[:, 1]))), np.zeros(len(col))
    for side in (1, -1):
        def wing(u, v, side=side):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            a, t = u * TAU * side, np.clip(v, 0, 1)
            end = size * np.sqrt(np.maximum(1 - np.maximum((t - .80) / .20, 0) ** 2.4, 0))
            w, h = end * (.16 + .50 * np.sin(t * math.pi / 2) ** 1.5), end * (.10 + .20 * np.sin(t * math.pi))
            return xyz(at + X * (side * size * 1.05 * t)[..., None] + Y * (w * np.cos(a))[..., None] + N * (h * np.sin(a) - size * .16 * t ** 2)[..., None])
        grid('laco-asa', wing, 16, 0, part, paint, weight, vs=[0, .12, .28, .45, .62, .76, .87, .95, 1])
        if tails:
            path = [at + X * side * size * (.10 + .42 * t) - Y * size * (.05 + 1.15 * t) + N * size * (.05 - .12 * t) for t in np.linspace(0, 1, 7)]
            tube('laco-ponta', path, lambda t: (size * (.13 + .15 * t), size * .05), part, paint, weight, sides=8, up=tuple(N))
    puff('laco-no', oval(size * .23, size * .27, 2.6), lambda x, y: (at + X * x[:, None] + Y * y[:, None] + N * size * .10, np.repeat(N[None], len(x), 0)), size * .20, part, paint, weight, seg=18, rings=4)


def collar(color, y=1.018, r=.0105):
    """Coleira de couro em volta da gola. Devolve onde pendurar o guizo."""
    roll('coleira', *around_neck(.126, .113, y, .012, rise=0), r, 'body', leather(color, '#4a1420', '#ff9a9a'), 'chest', sides=8)
    return np.array([0, y - .012, .119 + r])


def bell(at, r=.024, part='body', weight='chest'):
    """Guizo dourado."""
    at, G = np.asarray(at, float), gold()

    def paint(s):
        col, m = G(s)
        q = (s.p - at) / r
        slot = np.maximum(smooth(.17, .10, np.abs(q[:, 0])) * smooth(.1, -.1, q[:, 1]), smooth(.24, .16, np.hypot(q[:, 0], q[:, 1] + .18))) * (q[:, 2] > 0)
        return blend(col, rgb('#4a240c') * .5, slot), m * (1 - slot)

    def ball(u, v):
        e = math.pi * (v - .5)
        return at[0] + r * np.cos(e) * np.sin(u * TAU), at[1] + r * np.sin(e), at[2] + r * np.cos(e) * np.cos(u * TAU)
    grid('guizo', ball, 20, 10, part, paint, weight)
    a = turn(20) * TAU
    out = np.stack([np.sin(a), np.zeros(20), np.cos(a)], 1)
    trim('guizo-cinta', at + out * r + (0, r * .08, 0), out, r * .28, r * .14, part, G, weight)


def scarf(color, stripe, r=.030, end=.21):
    """Cachecol de tricô com uma ponta solta."""
    def band(n, at=0): return lambda s: smooth(-.1, .1, np.sin((s.v if at else s.u) * TAU * n + at))
    roll('cachecol', *around_neck(.128, .118, 1.052, .016, 38, .4), lambda u: r * (1 + .07 * math.sin(u * TAU * 5 + 1)), 'body', knit(color, (stripe, band(7)), 58, 8, lambda s: s.u, lambda s: s.v), 'chest', sides=10)
    top = np.array([.054, 1.024, .136])
    path = way([top, top + (.012, -.045, .020), top + (.018, -.11, .030), top + (.022, -end, .030)])
    tube('cachecol-ponta', path(np.linspace(0, 1, 10)), lambda t: (.033 + .006 * t, .012), 'body', knit(color, (stripe, band(3, 1)), 26, 8), 'chest', sides=10, up=(0, 0, 1))
    for k in range(5):
        x, y, z = top + (.022 + (k - 2) * .0145, -end, .030)
        tube('franja', [(x, y + .006, z), (x + .001, y - .016, z + .001), (x + (k - 2) * .0012, y - .034, z)], lambda t: .0062 * (1 - .25 * t), 'body', knit(color if k % 2 else stripe, None, 8, 2), 'chest', sides=6)
    stud('cachecol-no', top + (0, -.004, .012), (.35, .1, 1), .034, 'body', knit(color, None, 2, 1, lambda s: s.y * 12, lambda s: s.x * 12), 'chest', h=.75, sides=14)


def spikes(points, color, light, part='over', weight='head', thick=.38, sway=0):
    """Placas de feltro em fila no meio da cabeça, das costas ou do rabo: [(base, direção, altura, meia largura)...]."""
    b, l = rgb(color), rgb(light)

    def paint(s):
        col = blend(np.repeat(b[None], len(s.x), 0), l, .8 * smooth(.35, 1, s.v)) * (1 + .06 * noise(s.p, 200))[:, None]
        return shaded(s, col), np.zeros(len(col))
    for p, d, h, w in points:
        p, d = np.asarray(p, float), unit(d)
        row = np.cross((1, 0, 0), d)  # ao longo da coluna

        def plate(u, v, p=p, d=d, h=h, w=w, row=row):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            k = np.maximum(1 - np.clip(v, 0, 1) ** 1.5, 0) ** .75 * w
            # u = 0 fica do lado esquerdo (+X) e a volta segue para `row`, para a face olhar para fora
            return xyz(p + d * (h * (1.2 * v - .2))[..., None] - row * (k * np.sin(u * TAU))[..., None] + np.array([1., 0, 0]) * (k * thick * np.cos(u * TAU))[..., None])
        grid('placa', plate, 14, 0, part, paint, weight, vs=[0, .2, .4, .6, .78, .91, 1], sway=sway)


def spikes_on(points, fat, places, color, light):
    """Placas em cima de um rabo. fat(t): raio do rabo; places: [(t, altura, meia largura)...]."""
    path = way(points)
    for t, h, w in places:
        n = unit(np.cross(path(np.array(t + .02)) - path(np.array(t - .02)), (1, 0, 0)))
        n = n if n[1] >= 0 else -n
        spikes([(path(np.array(t)) + n * (fat(t) - .010), n, h, w)], color, light, 'legs', 'hips', sway=1)
