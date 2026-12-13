# Recanto do Elo: galinha, vaca e alpaca (ver scripts/recanto-world.mjs).
#
# blender -b --factory-startup -P scripts/blender/animals.py -- animals <saída sem extensão> [textura] [amostras]
#
# Um modelo por bicho, em metros, olhando para +Z, com o pé em y = 0. Cada um tem um esqueleto simples (RIGS): cada ponto
# segue até dois ossos, e quem mexe os ossos é o jogo (src/recanto/critters.js). O segundo valor das tintas é a pelagem:
# onde vale 1, a pintura é quase branca e o jogo multiplica pela cor daquele bicho.
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
import leaves
from elo_kit import PIECES, TAU, blend, curve, grid, mirrored, mix, noise, rgb, smooth, stage, tube
from farm_kit import hoop, lathe, turned
from nature import painted

# Osso: (pai, lugar da junta). A ordem é a mesma do jogo.
RIGS = dict(
    chicken=dict(Body=(None, (0, .22, 0)), Neck=('Body', (0, .34, .07)), Head=('Neck', (0, .47, .12)), Eyes=('Head', (0, .515, .2)), WingL=('Body', (.135, .34, .04)), WingR=('Body', (-.135, .34, .04)),
                 LegL=('Body', (.065, .17, .0)), LegR=('Body', (-.065, .17, .0)), Tail=('Body', (0, .33, -.15))),
    cow=dict(Body=(None, (0, .6, -.05)), Neck=('Body', (0, .76, .3)), Head=('Neck', (0, .95, .48)), Eyes=('Head', (0, 1.04, .74)), EarL=('Head', (.2, 1.08, .54)), EarR=('Head', (-.2, 1.08, .54)),
             LegFL=('Body', (.18, .42, .24)), LegFR=('Body', (-.18, .42, .24)), LegBL=('Body', (.18, .42, -.33)), LegBR=('Body', (-.18, .42, -.33)), Tail=('Body', (0, .8, -.5)), Tail2=('Tail', (0, .58, -.6))),
    alpaca=dict(Body=(None, (0, .66, -.06)), Neck=('Body', (0, .84, .22)), Neck2=('Neck', (0, 1.04, .31)), Head=('Neck2', (0, 1.24, .37)), Eyes=('Head', (0, 1.315, .52)), EarL=('Head', (.08, 1.43, .37)), EarR=('Head', (-.08, 1.43, .37)),
                LegFL=('Body', (.14, .46, .17)), LegFR=('Body', (-.14, .46, .17)), LegBL=('Body', (.14, .46, -.28)), LegBR=('Body', (-.14, .46, -.28)), Tail=('Body', (0, .8, -.42))))


# ---------- Ossos ----------
def line(P, a, b):
    """Quanto cada ponto já andou de a para b (0 a 1)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    return np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)


def chain(t, *stops):
    """Passa de osso em osso: stops são (osso, t em que ele manda sozinho)."""
    out = {}
    for k, (bone, at) in enumerate(stops):
        w = np.ones(len(t))
        if k: w = np.minimum(w, smooth(stops[k - 1][1], at, t))
        if k < len(stops) - 1: w = np.minimum(w, 1 - smooth(at, stops[k + 1][1], t))
        out[bone] = w
    return out


def leg(P, bone, y0, y1):
    k = smooth(y0, y1, P[:, 1])
    return {bone: 1 - k, 'Body': k}


RULES = dict(
    hen=lambda P: chain(line(P, (0, .3, .06), (0, .5, .13)), ('Body', .05), ('Neck', .5), ('Head', .9)),
    cowneck=lambda P: chain(line(P, (0, .72, .26), (0, .95, .5)), ('Body', .05), ('Neck', .5), ('Head', .95)),
    cowtail=lambda P: chain(line(P, (0, .8, -.5), (0, .45, -.62)), ('Body', -.1), ('Tail', .2), ('Tail2', .75)),
    paca=lambda P: chain(line(P, (0, .78, .17), (0, 1.24, .37)), ('Body', .0), ('Neck', .34), ('Neck2', .68), ('Head', 1)),
    pacatail=lambda P: chain(line(P, (0, .8, -.36), (0, .8, -.46)), ('Body', 0), ('Tail', .8)),
    hentail=lambda P: chain(line(P, (0, .3, -.1), (0, .36, -.2)), ('Body', 0), ('Tail', .8)),
)


def skinned(out):
    """Acrescenta ao arquivo de peças os dois ossos de cada ponto: [osso, outro osso, peso do outro]."""
    with open(out + '.json', encoding='utf-8') as f: data = json.load(f)
    for piece in data['pieces']:
        names, P, rule = list(RIGS[piece['part']]), np.array(piece['position']).reshape(-1, 3), piece['weight']
        if isinstance(rule, str) and ':' in rule:
            bone, y0, y1 = rule.split(':')
            if P[:, 0].mean() < 0: bone = bone[:-1] + 'R'  # a perna espelhada é a do outro lado
            w = leg(P, bone, float(y0), float(y1))
        else: w = RULES[rule](P) if isinstance(rule, str) else {bone: np.full(len(P), float(k)) for bone, k in rule}
        W = np.zeros((len(P), len(names)))
        for bone, k in w.items(): W[:, names.index(bone)] = k
        order = np.argsort(-W, axis=1)
        a, b = order[:, 0], order[:, 1]
        wa, wb = W[np.arange(len(P)), a], W[np.arange(len(P)), b]
        piece['skin'] = np.stack([a, b, np.round(255 * wb / np.maximum(wa + wb, 1e-9))], 1).astype(int).ravel().tolist()
    data['extras'] = dict(rigs={who: [[bone, list(bones).index(parent) if parent else -1, *at] for bone, (parent, at) in bones.items()] for who, bones in RIGS.items()})
    with open(out + '.json', 'w', encoding='utf-8') as f: json.dump(data, f)


# Olhos: lugar, para onde olham e tamanho (largura, altura, fundo).
EYES = dict(chicken=((.062, .53, .203), (.55, .06, .83), (.018, .024, .009)), cow=((.112, 1.055, .753), (.42, .08, .9), (.034, .047, .016)), alpaca=((.074, 1.327, .512), (.5, .1, .85), (.025, .036, .012)))


def axes(n):
    """Para fora, para o lado e para cima de uma superfície virada para n."""
    n = np.asarray(n, float) / np.linalg.norm(n)
    s = np.cross((0, 1, 0), n)
    s /= np.linalg.norm(s)
    return n, s, np.cross(n, s)


# ---------- Formas ----------
def model(name, ground):
    """Próximo bicho, longe dos outros em Z: o espelho (mirrored) precisa do meio do corpo em x = 0."""
    stage(0, 0, 16 * list(RIGS).index(name))
    grid('chao', lambda u, v: (mix(-ground, ground, u), np.full_like(u, -.004), mix(ground, -ground, v)), 1, 1, 'x', None, closed=False, kind='ghost')
    return name


def orb(name, p, at, size, paint, weight, sides=14, rows=9, warp=None, v0=.03, v1=.985, **more):
    """Corpo redondo. warp(P, direção) muda a forma, com P em volta do centro."""
    def fn(u, v):
        q = np.stack(np.broadcast_arrays(np.sin(u * TAU) * np.sin(v * np.pi), -np.cos(v * np.pi), np.cos(u * TAU) * np.sin(v * np.pi)), -1)
        P = q * np.asarray(size, float)
        if warp is not None: P = warp(P, q)
        return P[..., 0] + at[0], P[..., 1] + at[1], P[..., 2] + at[2]
    grid(name, fn, sides, 0, p, paint, weight, vs=np.linspace(v0, v1, rows), **{'sharp': 80, **more})


def spun(name, p, stations, paint, weight, sides=16, rows=11, warp=None, **more):
    """Corpo deitado ao longo de Z: estações (z, meia largura, meia altura, altura do meio)."""
    S = np.array(stations, float)
    t = np.linspace(0, 1, len(S))
    z, rx, ry, cy = [curve(list(zip(t, S[:, k]))) for k in range(4)]

    def fn(u, v):
        c, s = np.cos(u * TAU), np.sin(u * TAU)
        P = np.stack(np.broadcast_arrays(c * rx(v), cy(v) + s * ry(v), z(v)), -1)
        if warp is not None: P = warp(P, np.stack(np.broadcast_arrays(c, s, v * 0), -1))
        return P[..., 0], P[..., 1], P[..., 2]
    grid(name, fn, sides, 0, p, paint, weight, vs=np.linspace(0, 1, rows), **{'sharp': 80, **more})


def fluff(name, p, at, size, weight, n=40, high=.14, seed=0, tone='#fbf7f2', sides=20, rows=13, coat=1.0, **more):
    """Bola de lã: gominhos redondos na forma e, na pintura, sombra entre eles e um caracol em cada um."""
    a, b, at_, size_ = seed * 1.3, rgb(tone), np.asarray(at, float), np.asarray(size, float)
    D = leaves.sphere(n) @ np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    wide = 2.05 / math.sqrt(n)
    unit = lambda q: q / np.maximum(np.linalg.norm(q, axis=-1, keepdims=True), 1e-9)
    warp = lambda P, q: P * (1 + high * (smooth(math.cos(wide), 1, (unit(q) @ D.T).max(-1)) - .4))[..., None]

    def paint(s):
        q = unit((s.p - at_) / size_)
        dots = q @ D.T
        i = dots.argmax(1)
        lump = smooth(math.cos(wide), 1, dots.max(1))
        e1 = unit(np.cross(D[i], (.13, 1, .07)))
        x, y = (q * e1).sum(1), (q * np.cross(D[i], e1)).sum(1)
        r = np.hypot(x, y) / wide
        curl = np.sin(np.arctan2(y, x) * np.where(i % 2, 1, -1) + r * 8 + i)
        col = b * (.9 + .12 * lump + .08 * s.n[:, 1] + .03 * noise(s.p, 60))[:, None]
        shade_ = np.array([.66, .58, .64])
        col = blend(col, col * shade_, .7 * smooth(.42, .0, lump) + .34 * smooth(.35, .95, curl) * smooth(1.1, .8, r) * smooth(.05, .25, r))
        return painted(s, np.clip(col, 0, 1), .6), np.full(len(col), float(coat))
    orb(name, p, at, size, paint, weight, sides, rows, warp, **more)


def bead(name, p, at, n, size, paint, weight, sides=12, rows=4, **more):
    """Meia bolinha achatada encostada numa superfície (olho, narina, focinho). size: (largura, altura, fundo)."""
    n, s, t = axes(n)
    at = np.asarray(at, float)

    def fn(u, v):
        r, h = np.cos(v * np.pi / 2), np.sin(v * np.pi / 2)
        P = at + (np.sin(-u * TAU) * r * size[0])[..., None] * s + (np.cos(u * TAU) * r * size[1])[..., None] * t + (h * size[2] - size[2] * .12 * (v < .01))[..., None] * n
        return P[..., 0], P[..., 1], P[..., 2]
    if np.dot(np.cross(np.stack(fn(np.array([.26]), np.array([.2])), -1) - np.stack(fn(np.array([.25]), np.array([.2])), -1), np.stack(fn(np.array([.25]), np.array([.3])), -1) - np.stack(fn(np.array([.25]), np.array([.2])), -1))[0], n) < 0:
        inner = fn
        fn = lambda u, v: inner(-u, v)
    grid(name, fn, sides, 0, p, paint(at, s, t, size) if getattr(paint, 'placed', False) else paint, weight, vs=np.linspace(0, .97, rows), **{'sharp': 80, 'dense': 1.6, **more})


def petal_(name, p, root, tip, wide, face, paint, weight, bow=.0, thick=.014, shape=None, rows=6, cols=4, cup=.0, **more):
    """Orelha, pena ou língua: folha grossa de root a tip, com a frente virada para `face`."""
    a, b, f = [np.asarray(k, float) for k in (root, tip, face)]
    d = b - a
    f = f - d * (f @ d) / (d @ d)
    f /= np.linalg.norm(f)
    s = np.cross(d / np.linalg.norm(d), f)
    shape = shape or (lambda v: np.sin(np.pi * np.clip(.16 + .84 * v, 0, .985)) ** .7)

    def fn(u, v):
        k = u * 2 - 1
        P = a + d * np.asarray(v)[..., None] + s * (k * wide / 2 * shape(v))[..., None] + f * (bow * np.sin(v * np.pi) + cup * wide * k * k * shape(v))[..., None]
        return P[..., 0], P[..., 1], P[..., 2]
    e = lambda u, v: np.stack(fn(np.array([u]), np.array([v])), -1)[0]
    if np.cross(e(.6, .5) - e(.4, .5), e(.5, .6) - e(.5, .4)) @ f < 0:
        inner = fn
        fn = lambda u, v: inner(1 - u, v)
    grid(name, fn, cols, 0, p, paint, weight, closed=False, solid=thick, vs=1 - (1 - np.linspace(0, 1, rows + 1)) ** 1.5, **{'sharp': 50, 'inner': .8, **more})


ROUND = lambda v: np.sin(np.pi * np.clip(.2 + .8 * v, 0, .992)) ** .5  # pena: ponta redonda


# ---------- Tintas ----------


def lids(s, done, flat, who, line='#3a2420'):
    """Olho fechado: o risco pintado no rosto, que aparece quando o jogo recolhe os olhos."""
    at, n, size = EYES[who]
    for side in (1, -1):
        n_, a, b = axes((n[0] * side, n[1], n[2]))
        q = s.p - (at[0] * side, at[1], at[2])
        x, y, near = q @ a / size[0], q @ b / size[1], np.abs(q @ n_) < size[0] * 1.6
        done = blend(done, flat, near * smooth(1.5, 1.15, np.hypot(x, y)))
        done = blend(done, rgb(line), near * smooth(.15, .08, np.abs(y + .3 - .42 * x ** 2)) * smooth(1.0, .86, np.abs(x)))
    return done


def fur(base='#f4f1ee', coat=1.0, grain=(26, 70, 26), depth=.1, extra=None, dark=.5, face=None, folds=()):
    """Pelo curto. coat: quanto a cor do bicho entra; extra(s, cor, coat) desenha por cima e devolve os dois; face: bicho de quem é o rosto;
    folds: dobras (x, y, z, raio) que abrem quando o bicho se mexe, quase sem sombra pintada."""
    b = rgb(base)

    def paint(s):
        g = noise(s.p, grain) * .6 + noise(s.p, tuple(k * 2.2 for k in grain), 3) * .4
        col = b * (1 + depth * g + .1 * s.n[:, 1])[:, None]
        k = np.full(len(col), float(coat))
        if extra is not None: col, k = extra(s, col, k)
        col = np.clip(col, 0, 1)
        done = painted(s, col, dark)
        for *at, r in folds: done = blend(done, col, .85 * smooth(r, r * .7, np.linalg.norm(s.p - at, axis=1)))
        return lids(s, done, col, face) if face else done, np.clip(k, 0, 1)
    return paint


def solid(base, light=.16, coat=0.0):
    b = rgb(base)
    return lambda s: (painted(s, b * (1 + light * s.n[:, 1] + .05 * noise(s.p, 30))[:, None], .5), np.full(len(s.x), float(coat)))


def eye(iris='#6b3d26', deep='#1d1214'):
    """Olho grande e brilhante."""
    def placed(at, s_, t_, size):
        def paint(s):
            q = s.p - (at)
            x, y = q @ s_ / size[0], q @ t_ / size[1]
            col = blend(np.repeat(rgb(deep)[None], len(x), 0), rgb(iris), .85 * smooth(.2, -.75, y) * smooth(1.05, .7, np.hypot(x, y)))
            col = blend(col, rgb('#ffffff'), smooth(.36, .3, np.hypot(x + .24, (y - .38) * 1.05)) + .85 * smooth(.17, .12, np.hypot(x - .34, y + .34)))
            return col, np.zeros(len(x))
        return paint
    placed.placed = True
    return placed


EYE, HOOF, GOLD_, NOSTRIL = eye(), solid('#5b4238'), solid('#f0b93a', .3), solid('#a4505f', .05)


def blush(s, col, at, r=.05, color='#ff9d9a', k=.6):
    for x, y, z in at: col = blend(col, rgb(color), k * smooth(r, r * .35, np.linalg.norm(s.p - (x, y, z), axis=1)))
    return col


# ---------- Galinha ----------
def chicken():
    p = model('chicken', .5)

    def plumes(s, col, k):
        """Penas em escama, com a ponta redonda para trás e para baixo."""
        b = (-s.z * .8 - s.y * .6) / .05
        r = np.floor(b)
        a = np.arctan2(s.x, s.y - .1 + .0 * s.z) * 3.4 + .5 * (r % 2)
        d = np.hypot((a - np.floor(a) - .5) * 1.9, b - r)
        return blend(col, col * np.array([.8, .73, .74]), .6 * smooth(.62, .98, d) * smooth(1.25, 1.0, d) + .22 * smooth(1.0, 1.06, d)), k
    folds = ((0, .36, .06, .2), (0, .47, .12, .15))
    body = fur('#fbf7f1', 1, (30, 30, 30), .03, lambda s, col, k: (blend(plumes(s, col, k)[0], col, smooth(-.01, .07, s.z)), k), folds=folds)
    orb('corpo', p, (0, .265, -.01), (.165, .155, .205), body, [['Body', 1]], 16, 11, lambda P, q: P + np.stack([-P[..., 0] * .28 * smooth(0, 1, -q[..., 2]), .085 * smooth(.1, 1, -q[..., 2]) + .03 * smooth(.2, 1, q[..., 2]), P[..., 2] * 0], -1))
    tube('pescoco', [(0, .29, .035), (0, .35, .085), (0, .43, .12), (0, .5, .135)], lambda t: .1 + .02 * math.sin(math.pi * min(t * 2.2, 1)) - .015 * t, p, body, 'hen', sides=14, up=(0, 0, 1), sharp=80)
    face = fur('#fffaf3', 1, (30, 30, 30), .04, lambda s, col, k: (blush(s, col, ((.068, .49, .19), (-.068, .49, .19)), .035), k), face='chicken')
    orb('cabeca', p, (0, .505, .135), (.092, .092, .095), face, [['Head', 1]], 14, 9)
    # Colar de penas: ondas em volta do pescoço.
    grid('colar', lambda u, v: (np.sin(u * TAU) * (.093 + .05 * v), .435 - .08 * v - .024 * v * np.abs(np.sin(u * TAU * 5)) ** .6 - .02 * np.cos(u * TAU), .125 - .02 * v + np.cos(u * TAU) * (.093 + .05 * v)), 40, 0, p, fur('#fffdf8', 1, (30, 30, 30), .03, folds=folds), [['Neck', 1]], vs=(1, .5, 0), sharp=80, dense=.8)
    red = solid('#e2343a', .25)
    for k, (z, y, r) in enumerate(((.185, .595, .026), (.145, .612, .036), (.1, .598, .03))): orb('crista', p, (0, y, z), (.017, r * 1.15, r), red, [['Head', 1]], 8, 6, dense=.8)
    for s in (1, -1): orb('barbela', p, (s * .017, .435, .218), (.014, .032, .019), red, [['Head', 1]], 7, 6, dense=.9, dup='barbela')
    spike = lambda z0, y0, z1, y1, w, h: (lambda u, v: (np.sin(u * TAU) * w * (1 - v) ** .8, mix(y0, y1, v) + np.cos(u * TAU) * h * (1 - v) ** .8, mix(z0, z1, v)))
    for y, long, h in ((.502, .075, .022), (.486, .055, .013)):
        fn = spike(.215, y, .215 + long, y - .012, .03, h)
        grid('bico', lambda u, v, fn=fn: fn(-u, v), 8, 0, p, solid('#f7a52b', .25), [['Head', 1]], vs=(0, .45, .8, .97), sharp=60, dense=1.2)
    mirrored(lambda: bead('olho', p, *EYES['chicken'], EYE, [['Eyes', 1]]))
    feather = lambda n: fur('#fbf6ef', 1, (60, 20, 60), .06, lambda s, col, k: (blend(col, col * np.array([.66, .6, .64]), .6 * smooth(.09, .02, np.abs(s.v * n - np.round(s.v * n)) / n * 6 - .02 * np.cos(s.u * TAU * 3))), k))

    def wing():
        orb('asa', p, (.152, .285, -.015), (.036, .085, .125), feather(4), [['WingL', 1]], 12, 8, lambda P, q: P + np.stack([-.03 * smooth(.2, 1, -q[..., 2]), .05 * smooth(0, 1, -q[..., 2]) - .02 * smooth(0, 1, q[..., 2]), P[..., 2] * 0], -1))
        for k in range(3): petal_('pena-asa', p, (.166 - .004 * k, .318 - .03 * k, -.04), (.146, .345 - .045 * k, -.205 + .016 * k), .062, (1, .1, 0), fur(('#f3ebe2', '#eae0d6', '#f3ebe2')[k], 1, (70, 70, 14), .07), [['WingL', 1]], .01, .012, shape=ROUND)
    mirrored(wing)
    for k, (x, lift, long) in enumerate(((0, .2, .18), (.05, .17, .17), (-.05, .17, .17), (.085, .12, .145), (-.085, .12, .145))):
        petal_('rabo', p, (x * .45, .34, -.14), (x * 1.5, .34 + lift, -.16 - long * .85), .08, (x * 4, .6, .7), fur('#f0e7dd', 1, (60, 60, 20), .08), 'hentail', -.02, .014, shape=ROUND, dup='rabo')

    def foot():
        skin = solid('#f49a2c', .2)
        tube('perna', [(.065, .18, 0), (.066, .1, .004), (.068, .018, .0)], lambda t: (.026, .014, .0125)[round(t * 2)], p, skin, [['LegL', 1]], sides=6, up=(0, 0, 1), sharp=80)
        for a, long in ((0, .062), (.62, .055), (-.62, .055), (math.pi, .036)): tube('dedo', [(.068, .016, 0), (.068 + math.sin(a) * long * .6, .016, math.cos(a) * long * .6), (.068 + math.sin(a) * long, .006, math.cos(a) * long)], lambda t: (.0125, .0115, .006)[round(t * 2)], p, skin, [['LegL', 1]], sides=5, up=(0, 1, 0), dup='dedo', sharp=80)
    mirrored(foot)


# ---------- Vaca ----------
SPOTS = np.array([(.3, .78, .12, .2), (-.32, .62, -.2, .23), (.2, .86, -.42, .17), (-.2, .9, .16, .15), (.3, .5, -.3, .13), (-.28, .5, .28, .1), (0, .3, .1, .1)])
FACE = np.array([(-.15, 1.07, .68, .13), (.24, 1.16, .46, .15), (0, 1.22, .42, .1)])


def patches(spots, wobble=.035):
    """Malhas: a cor do bicho entra nelas; o resto é branco."""
    def extra(s, col, k):
        d = np.min([np.linalg.norm(s.p - q[:3], axis=1) - q[3] for q in spots], axis=0) + wobble * noise(s.p, 11, 2) + .012 * noise(s.p, 34, 4)
        return col, smooth(.008, -.008, d)
    return extra


def cow():
    p = model('cow', .9)
    hide = fur('#fff8ee', 0, (24, 60, 24), .035, patches(SPOTS), folds=((0, .76, .34, .36), (0, .95, .48, .26)))
    spun('corpo', p, [(-.56, .03, .03, .68), (-.53, .18, .17, .67), (-.4, .285, .27, .645), (-.12, .33, .315, .615), (.14, .325, .315, .62), (.33, .26, .275, .66), (.43, .14, .16, .7), (.46, .03, .03, .71)], hide, [['Body', 1]], 18, 13)
    tube('pescoco', [(0, .68, .22), (0, .78, .33), (0, .88, .43), (0, .97, .52)], lambda t: (.22 - .05 * t, .23 - .05 * t), p, hide, 'cowneck', sides=14, up=(1, 0, 0), sharp=80)
    two = patches(FACE, .02)

    def cheeks(s, col, k):
        col, k = two(s, col, k)
        b = np.max([smooth(.062, .025, np.linalg.norm((s.p - (x, .965, .745)) * (1, 1.2, .8), axis=1)) for x in (.16, -.16)], axis=0)
        return blend(col, rgb('#ffab9f'), .55 * b), k * (1 - b)
    orb('cabeca', p, (0, 1.02, .575), (.225, .215, .215), fur('#fffaf2', 0, (40, 40, 40), .03, cheeks, face='cow', folds=((0, .95, .46, .2),)), [['Head', 1]], 18, 12, lambda P, q: P * np.stack([1 - .1 * smooth(0, -1, q[..., 1]), 1 + 0 * q[..., 0], 1 + .06 * smooth(.4, -.6, q[..., 1])], -1))

    def snout(s, col, k):
        smile = np.abs(s.y - (.868 + 2.6 * s.x ** 2 - .9 * np.maximum(np.abs(s.x) - .08, 0)))
        col = blend(col, rgb('#b3606a'), .8 * smooth(.0055, .0022, smile) * smooth(.105, .085, np.abs(s.x)) * smooth(.8, .84, s.z))
        return blend(col, rgb('#fff3ea'), .85 * smooth(.765, .7, s.z + .05 * noise(s.p, 20))), k
    orb('focinho', p, (0, .915, .745), (.16, .112, .125), fur('#ffb9b0', 0, (40, 40, 40), .03, snout), [['Head', 1]], 16, 10, lambda P, q: P * np.stack([1 + .08 * smooth(.2, -.7, q[..., 1]), 1 + 0 * q[..., 0], 1 + 0 * q[..., 0]], -1))
    mirrored(lambda: bead('narina', p, (.062, .95, .852), (.35, .35, .87), (.019, .015, .004), NOSTRIL, [['Head', 1]], 9, 3))
    mirrored(lambda: bead('olho', p, *EYES['cow'], EYE, [['Eyes', 1]], 14, 4))

    def ear():
        inside = fur('#fff6ec', 1, (50, 50, 50), .05, lambda s, col, k: (blend(np.where((s.n[:, 2] > .2)[:, None], col, col), rgb('#ffb3aa'), smooth(.25, .45, s.n[:, 2]) * smooth(.06, .03, np.abs(s.y - 1.085 + .12 * (s.x - .2)))), k * (1 - smooth(.25, .45, s.n[:, 2]) * smooth(.06, .03, np.abs(s.y - 1.085 + .12 * (s.x - .2))))))
        petal_('orelha', p, (.185, 1.095, .54), (.39, 1.055, .52), .125, (0, .12, 1), inside, [['EarL', 1]], -.018, .02, cup=.1)
    mirrored(ear)

    def horn(s):
        return painted(s, blend(np.repeat(rgb('#fff0d2')[None], len(s.x), 0), rgb('#b98a5c'), smooth(.55, 1, s.v)), .5), np.zeros(len(s.x))
    mirrored(lambda: tube('chifre', [(.1, 1.19, .55), (.15, 1.245, .555), (.168, 1.305, .575), (.155, 1.345, .6)], lambda t: (.036, .031, .021, .007)[round(t * 3)], p, horn, [['Head', 1]], sides=8, up=(0, 0, 1), sharp=80))
    lock = fur('#f2ece6', 1, (60, 14, 60), .16)
    for x, y, z, rx, ry, rz in ((0, 1.215, .66, .07, .05, .075), (.052, 1.2, .64, .055, .04, .06), (-.052, 1.2, .645, .055, .042, .06), (.005, 1.165, .725, .042, .05, .035)): orb('topete', p, (x, y, z), (rx, ry, rz), lock, [['Head', 1]], 9, 7, dense=.9)

    def limb(x, z, bone):
        bend_ = .015 if z > 0 else -.02
        tube('perna', [(x * .8, .56, z), (x * .92, .47, z), (x, .36, z + bend_), (x * 1.02, .2, z + bend_), (x * 1.02, .07, z)], lambda t: (.06, .118, .108, .08, .078)[round(t * 4)], p, hide, f'{bone}:.36:.5', sides=10, up=(0, 0, 1), sharp=80)
        lathe('casco', p, (x * 1.02, 0, z), [(0, .004), (.094, 0), (.098, .03), (.087, .088), (.07, .09)], HOOF, 10, 1, weight=[[bone, 1]], sharp=60)
    mirrored(lambda: limb(.18, .24, 'LegFL'))
    mirrored(lambda: limb(.18, -.33, 'LegBL'))
    pink = solid('#ffb3b4', .1)
    orb('ubere', p, (0, .325, -.2), (.125, .085, .12), pink, [['Body', 1]], 12, 8)
    for x, z in ((.05, -.15), (-.05, -.15), (.05, -.25), (-.05, -.25)): orb('teta', p, (x, .245, z), (.017, .03, .017), pink, [['Body', 1]], 6, 5, dup='teta')
    tube('rabo', [(0, .8, -.48), (0, .785, -.555), (0, .66, -.6), (0, .48, -.615)], lambda t: .024 - .008 * t, p, fur('#fff8ee', 0), 'cowtail', sides=6, up=(1, 0, 0), sharp=80)
    orb('rabo-ponta', p, (0, .4, -.62), (.036, .095, .036), lock, [['Tail2', 1]], 8, 7, lambda P, q: P * (1 + .25 * np.stack([-q[..., 1]] * 3, -1) * (1, 0, 1)))
    # Coleira com sino.
    with turned(0, 0, .805, .365, tilt=42):
        hoop(p, (0, 0, 0), .208, .045, solid('#d8413f', .2), 20)
        PIECES[-1]['weight'] = [['Neck', 1]]
    lathe('sino', p, (0, .625, .525), [(.052, 0), (.056, .012), (.044, .03), (.036, .065), (.018, .084), (0, .087)], GOLD_, 12, 1.4, weight=[['Neck', 1]], sharp=60)
    orb('badalo', p, (0, .622, .525), (.015, .015, .015), solid('#8a5a1e'), [['Neck', 1]], 6, 5)


# ---------- Alpaca ----------
def alpaca():
    p = model('alpaca', .9)
    skin_ = fur('#f3e9df', 1, (50, 50, 50), .05)
    fluff('corpo', p, (0, .69, -.07), (.3, .265, .385), [['Body', 1]], 52, .17, 0, sides=28, rows=18)

    for k, (y, z, r, h) in enumerate(((.86, .21, .185, .16), (1.02, .285, .16, .15), (1.16, .33, .15, .13))): fluff('pescoco', p, (0, y, z), (r, h, r), 'paca', 24, .17, k + 1, sides=18, rows=12)
    fluff('gola', p, (0, 1.3, .375), (.172, .165, .138), [['Head', 1]], 28, .17, 1, sides=20, rows=13)

    def visage(s, col, k):
        """Focinho claro, nariz em Y e sorriso."""
        m = smooth(.53, .575, s.z - .12 * np.abs(s.x) + .006 * noise(s.p, 40))
        col, k = blend(col, rgb('#fff4e6'), m), k * (1 - m)
        nose = np.hypot(s.x / .023, (s.y - 1.287) / .0125)
        mouth = np.where(s.y > 1.262, np.abs(s.x), np.abs(s.y - (1.253 + 5 * s.x ** 2))) + np.where(np.abs(s.x) > .042, 1, 0) + np.where(s.y > 1.285, 1, 0)
        col = blend(col, rgb('#6d4a44'), smooth(1.1, .85, nose) * (s.z > .56) + .8 * smooth(.0038, .0016, mouth) * (s.z > .56))
        b = np.max([smooth(.034, .014, np.linalg.norm((s.p - (x, 1.272, .51)), axis=1)) for x in (.088, -.088)], axis=0)
        return blend(col, rgb('#ff9f9c'), .6 * b), k * (1 - b * .7)
    face = fur('#f6ede4', 1, (50, 50, 50), .04, visage, face='alpaca')
    orb('rosto', p, (0, 1.305, .42), (.122, .12, .125), face, [['Head', 1]], 16, 11)
    orb('focinho', p, (0, 1.272, .525), (.07, .054, .073), face, [['Head', 1]], 14, 9)
    fluff('topete', p, (0, 1.437, .4), (.128, .09, .118), [['Head', 1]], 22, .24, 2, sides=20, rows=12)
    mirrored(lambda: bead('olho', p, *EYES['alpaca'], EYE, [['Eyes', 1]], 14, 4))
    mirrored(lambda: petal_('orelha', p, (.078, 1.43, .375), (.112, 1.585, .37), .062, (.25, -.1, 1), fur('#f6ede4', 1, (50, 20, 50), .05, lambda s, col, k: (blend(col, rgb('#ffb7ab'), smooth(.3, .6, s.n[:, 2]) * smooth(.024, .01, np.abs(s.x - .078 - .22 * (s.y - 1.43)))), k * (1 - smooth(.3, .6, s.n[:, 2]) * smooth(.024, .01, np.abs(s.x - .078 - .22 * (s.y - 1.43)))))), [['EarL', 1]], .012, .016, cup=.12))

    def limb(x, z, bone, seed):
        fluff('calca', p, (x * .94, .47, z), (.112, .19, .125), f'{bone}:.42:.58', 22, .16, seed, sides=15, rows=11)
        tube('perna', [(x, .36, z), (x, .2, z + .006), (x, .05, z)], lambda t: (.066, .052, .054)[round(t * 2)], p, skin_, [[bone, 1]], sides=9, up=(0, 0, 1), sharp=80)
        for s in (1, -1): orb('dedo', p, (x + s * .023, .026, z + .022), (.026, .028, .045), solid('#5f4a42'), [[bone, 1]], 8, 6, dup='dedo')
    mirrored(lambda: limb(.145, .16, 'LegFL', 3))
    mirrored(lambda: limb(.145, -.28, 'LegBL', 5))
    fluff('rabo', p, (0, .79, -.46), (.09, .09, .08), 'pacatail', 14, .24, 4, sides=13, rows=9)

    # Colar de lã trançada com pompons.
    def woven(s):
        k = np.floor(s.u * 24) % 4
        tones = np.array([rgb(c) for c in ('#f0597c', '#ffd45e', '#3fb6b0', '#fff3e2')])
        col = tones[k.astype(int)] * (1 + .1 * np.sin(s.u * TAU * 48) * np.sin(s.v * 14))[:, None]
        return painted(s, blend(col, rgb('#c23a63'), smooth(.2, .12, np.minimum(s.v, 1 - s.v))), .5), np.zeros(len(k))
    with turned(0, 0, .925, .255, tilt=20):
        hoop(p, (0, 0, 0), .178, .05, woven, 24)
        PIECES[-1]['weight'] = [['Neck', 1]]
        for k, c in enumerate(('#f0597c', '#3fb6b0', '#ffd45e', '#3fb6b0', '#f0597c')):
            a = (k - 2) * .46
            orb('pompom', p, (math.sin(a) * .186, -.045, math.cos(a) * .186), (.033, .033, .033), solid(c, .2), [['Neck', 1]], 9, 7)


ALL = (chicken, cow, alpaca)

if __name__ == '__main__':
    _, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    only = os.environ.get('ELO_ONLY')
    for make in ALL:
        if not only or make.__name__ in only.split(','): make()
    care = dict(olho=2.2, cabeca=1.5, rosto=1.6, focinho=1.7, narina=1.2, corpo=.8)
    for q in PIECES:
        k = care.get(q['name'], 1) * (1.7 if q['part'] == 'chicken' else 1)
        q['charts'] = [(a * k, b * k) for a, b in q['charts']]
    out = os.path.abspath(out)
    elo_kit.finish(out, *(int(v) for v in rest))
    skinned(out)
