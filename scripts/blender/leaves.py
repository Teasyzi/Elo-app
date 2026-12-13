# Recanto do Elo: folhagem pintada (copas, pinheiros, moitas, samambaia e capim).
#
# A folhagem é feita de cartões: cada um mostra um tufo de folhas recortado pelo alfa. O quadro só guarda claro e escuro;
# a cor sai no jogo (src/recanto/painted.js), entre um tom de sombra e um de luz, e muda com a estação. `slot` diz qual
# par de tons: 0 copa verde, 1 copa que floresce e avermelha, 2 pinheiro, 3 moita, 4 rasteiras, 5 laranjeira (verde o ano todo).
import math

import numpy as np

from elo_kit import TAU, smooth

SIZE, OVER = 1024, 2
# Lugar de cada desenho no quadro: (x, y, largura, altura) em pontos, com y de cima para baixo.
CELLS = dict(tuft=(0, 0, 512, 512), bough=(512, 0, 512, 512), frond=(0, 512, 256, 512), dense=(256, 512, 256, 256), round=(256, 768, 256, 256), small=(512, 512, 256, 256), blade=(512, 768, 256, 256), reed=(768, 512, 128, 512))
CARDS = []  # ver card()


# ---------- Desenho ----------
class Cell:
    """Um desenho de 0 a 1 nos dois eixos, com y para cima."""
    def __init__(s, name):
        _, _, w, h = CELLS[name]
        s.name, s.w, s.h = name, w * OVER, h * OVER
        s.wide = w / h
        s.X, s.Y = np.meshgrid((np.arange(s.w) + .5) / s.w * s.wide, 1 - (np.arange(s.h) + .5) / s.h)
        s.lum, s.alpha, s.px = np.full(s.X.shape, .35), np.zeros(s.X.shape), 1.2 / s.h

    def leaf(s, x, y, ang, length, width, tone, point=1.0, rib=.14, shadow=.5, belly=.8):
        """Folha com o pé em (x, y), virada para `ang` (0 = para cima, cresce para a direita)."""
        pad = length + width + .04
        i0, i1 = int(max(0, (x - pad) / s.wide * s.w)), int(min(s.w, (x + pad) / s.wide * s.w + 1))
        j0, j1 = int(max(0, (1 - y - pad) * s.h)), int(min(s.h, (1 - y + pad) * s.h + 1))
        if i1 <= i0 or j1 <= j0: return
        box = (slice(j0, j1), slice(i0, i1))
        dx, dy = s.X[box] - x, s.Y[box] - y
        t = (dx * math.sin(ang) + dy * math.cos(ang)) / length
        c = dx * math.cos(ang) - dy * math.sin(ang)
        q = np.clip(t, 0, 1)
        half = width * np.sin(np.pi * q ** belly) ** point
        d = np.where((t > 0) & (t < 1), half - np.abs(c), -np.hypot(np.where(t < 0, t, np.maximum(t - 1, 0)) * length, c))
        lum, a = s.lum[box], s.alpha[box]
        lum *= 1 - shadow * smooth(-width * .55, 0, d) * (a > .5)      # sombra na folha de trás
        m = smooth(-s.px, s.px, d)
        ink = tone * (.72 + .42 * q) * (1 + .13 * np.tanh(c / width * 6)) * (.8 + .2 * smooth(0, width * .3, d))
        if rib: ink += rib * smooth(width * .13, width * .04, np.abs(c)) * smooth(0, .1, q) * smooth(1, .75, q)
        lum[:] = lum + (ink - lum) * m
        a[:] = np.maximum(a, m)

    def small(s):
        f = lambda a: a.reshape(s.h // OVER, OVER, s.w // OVER, OVER).mean((1, 3))
        a = f(s.alpha)
        lum = f(s.lum * np.maximum(s.alpha, 1e-3)) / np.maximum(f(np.maximum(s.alpha, 1e-3)), 1e-3)
        return np.clip(lum, 0, 1), a


def tuft(name, n, length, width, seed, spread=.36, point=.9, down=.35):
    """Tufo visto de frente: as folhas de fora primeiro, as do meio por cima."""
    c, r = Cell(name), np.random.default_rng(seed)
    for i in range(n):
        k = 1 - (i / n) ** .8
        a = i * 2.39996 + r.uniform(-.3, .3)
        x, y = .5 + math.sin(a) * spread * k * .72, .5 + math.cos(a) * spread * k * .72
        turn = a + r.uniform(-1.25, 1.25)
        turn += down * math.sin(turn)                                     # peso: a ponta tende a cair
        c.leaf(x, y, turn, length * r.uniform(.85, 1.15), width * r.uniform(.85, 1.15), r.uniform(.62, .95) * (.82 + .2 * (1 - k)), point)
    return c


def dense(seed=5):
    c, r = Cell('dense'), np.random.default_rng(seed)
    c.alpha[:] = 1
    for i in range(170): c.leaf(r.uniform(-.1, 1.1), r.uniform(-.1, 1.1), r.uniform(-.9, .9) + math.pi, r.uniform(.2, .28), r.uniform(.055, .075), r.uniform(.45, .78), .9)
    return c


def bough(seed=8):
    """Galho de pinheiro visto de cima: nasce em cima, no meio, e abre para baixo em dedos."""
    c, r = Cell('bough'), np.random.default_rng(seed)
    for layer, (n, reach, tone) in enumerate(((19, .97, .55), (17, .84, .68), (14, .66, .8), (10, .46, .92))):
        for i in range(n):
            k = (i + .5 + r.uniform(-.2, .2)) / n * 2 - 1
            a = math.pi - k * (1.06 - .08 * layer)
            long = reach * (1 - .3 * abs(k) ** 2.2) * r.uniform(.9, 1.05)
            c.leaf(.5 + k * .05, .99, a, long, .045 + .012 * (3 - layer), tone * r.uniform(.88, 1.1), .55, .06, .42, 1.35)
    return c


def frond(seed=3):
    """Folha de samambaia: pé embaixo, folíolos aos pares."""
    c, r = Cell('frond'), np.random.default_rng(seed)
    for i in range(17):
        t = i / 17
        long = .235 * math.sin(math.pi * (.16 + .8 * t)) ** .8
        for s in (1, -1): c.leaf(.25, .06 + t * .86, s * (1.12 - .5 * t), long, .026 + .01 * (1 - t), (.62 + .3 * t) * r.uniform(.92, 1.06), .7, .08, .45)
    c.leaf(.25, .88, 0, .12, .02, .95, .7)
    c.leaf(.25, .0, 0, .95, .008, 1, .3, 0, .3, .5)
    return c


def rounds(seed=6):
    """Trevos: três folhas redondas em cada haste."""
    c, r = Cell('round'), np.random.default_rng(seed)
    for i in range(26):
        k, a = 1 - i / 26, i * 2.39996
        x, y, turn = .5 + math.sin(a) * .34 * k, .5 + math.cos(a) * .34 * k, r.uniform(0, TAU)
        for j in range(3): c.leaf(x, y, turn + j * TAU / 3, .15, .062, r.uniform(.6, .95), .42, .18, .4, 1.5)
    return c


def blade():
    """Degradê liso para capim e folhas modeladas: escuro no pé, claro na ponta."""
    c = Cell('blade')
    c.alpha[:] = 1
    c.lum[:] = (.3 + .66 * c.Y) * (1 + .1 * np.tanh((c.X - .5) * 16)) + .1 * smooth(.04, .01, np.abs(c.X - .5))
    return c


def reed(seed=9):
    """Taboa: folhas compridas em pé."""
    c, r = Cell('reed'), np.random.default_rng(seed)
    for i in range(9):
        k = (i + .5) / 9 * 2 - 1
        c.leaf(.125 + k * .02, -.02, k * .12 + r.uniform(-.03, .03), r.uniform(.7, .99), .014, r.uniform(.6, .95), .45, .05, .4, .6)
    return c


def atlas(drawings=None):
    """(claro e escuro, alfa) do quadro inteiro. drawings: os desenhos de um quadro próprio (crops.py)."""
    lum, a = np.full((SIZE, SIZE), .5), np.zeros((SIZE, SIZE))
    for c in drawings or (tuft('tuft', 96, .18, .05, 2, .34), bough(), frond(), dense(), rounds(), tuft('small', 74, .15, .056, 4, .37, .75), blade(), reed()):
        x, y, w, h = CELLS[c.name]
        l, k = c.small()
        # Estica o tom para fora do recorte: sem isso, a borda das folhas pega a cor do vazio.
        for _ in range(24):
            near = sum(np.roll(l * (k > .02), (dy, dx), (0, 1)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            n = sum(np.roll((k > .02) * 1., (dy, dx), (0, 1)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            grow = (k <= .02) & (n > 0)
            l[grow], k = (near / np.maximum(n, 1))[grow], np.where(grow, .021, k)
        lum[y:y + h, x:x + w], a[y:y + h, x:x + w] = l, np.where(k <= .0211, 0, k)
    return lum, a


# ---------- Cartões ----------
def place(cell, u, v):
    """(u, v) de 0 a 1 no desenho, v para cima -> lugar no quadro (origem em cima)."""
    x, y, w, h = CELLS[cell]
    e = min(w, h) * .02  # folga: de longe, a textura mistura um pouco do desenho vizinho
    return np.stack([(x + e + np.asarray(u) * (w - 2 * e)) / SIZE, (y + e + (1 - np.asarray(v)) * (h - 2 * e)) / SIZE], -1)


def card(part, P, N, uv, light, slot, faces, sway=1.0):
    """Pedaço solto de folhagem. light: claro e escuro de cada ponto; sway: quanto o vento mexe."""
    P = np.asarray(P, float)
    N = np.asarray(N, float)
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    CARDS.append(dict(part=part, kind='leaf', position=P.round(4).ravel().tolist(), normal=N.round(3).ravel().tolist(), uv=np.asarray(uv).round(5).ravel().tolist(), light=np.broadcast_to(np.asarray(light, float), len(P)).round(3).tolist(),
                      sway=np.broadcast_to(np.asarray(sway, float), len(P)).round(3).tolist(), slot=slot, index=np.asarray(faces).ravel().tolist()))


def sphere(n):
    i = np.arange(n) + .5
    y, a = 1 - 2 * i / n, i * 2.39996323
    r = np.sqrt(1 - y * y)
    return np.stack([np.cos(a) * r, y, np.sin(a) * r], 1)


def crown(part, clumps, slot, seed=1, size=.78, cell='tuft', density=1.0, under=-.72, centre=None, lift=0):
    """Copa: cada (x, y, z, raio[, achatado]) é um tufo redondo, com miolo escuro e cartões em volta."""
    r = np.random.default_rng(seed)
    C = np.array([c[:3] for c in clumps], float)
    R = np.array([(c[3], c[3] * (c[4] if len(c) > 4 else .86), c[3]) for c in clumps])
    mid = np.asarray(centre if centre is not None else (C * R[:, :1] ** 2).sum(0) / (R[:, :1] ** 2).sum(), float)
    low, high = (C[:, 1] - R[:, 1]).min(), (C[:, 1] + R[:, 1]).max()

    def tone(P, d):
        up = smooth(low, high, P[:, 1])
        out = np.clip(np.linalg.norm((P - mid) / (np.ptp(C, axis=0) / 2 + R.mean(0)), axis=1), 0, 1.1)
        return np.clip(.34 + .44 * up + .24 * out + .12 * d[:, 1] + lift, .2, 1.08)
    for c, q in zip(C, R):
        # Miolo: tampa os vãos entre os cartões.
        us, vs = np.linspace(0, 1, 9), np.linspace(.06, .96, 5)
        U, V = np.meshgrid(us, vs)
        d = np.stack([np.sin(U * TAU) * np.sin(V * np.pi), -np.cos(V * np.pi), np.cos(U * TAU) * np.sin(V * np.pi)], -1).reshape(-1, 3)
        P = c + d * q * .84
        faces = [f for j in range(4) for i in range(8) for a in [j * 9 + i] for f in ((a, a + 1, a + 10), (a, a + 10, a + 9))]
        card(part, P, d + (P - mid) * .3, place('dense', U.ravel(), V.ravel()), tone(P, d) * .74, slot, faces, .6)
        n = int((17 * q[0] ** 2 + 15) * density)
        for k, d in enumerate(sphere(n)):
            if d[1] < under: continue
            p = c + d * q * r.uniform(.8, .98)
            if any(np.linalg.norm((p - c2) / q2) < .74 for c2, q2 in zip(C, R) if c2 is not c): continue
            n_ = d + r.normal(0, .3, 3)
            n_[1] += .12
            n_ /= np.linalg.norm(n_)
            side = np.cross((0, 1, 0), n_)
            side = side / np.linalg.norm(side) if np.linalg.norm(side) > .2 else np.array([1., 0, 0])
            up = np.cross(n_, side)
            a, s = r.uniform(-.7, .7), size * q[0] ** .4 * r.uniform(.8, 1.2) * .56
            side, up = side * math.cos(a) + up * math.sin(a), up * math.cos(a) - side * math.sin(a)
            corner = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], float)
            P = p + (side[None] * corner[:, :1] + up[None] * corner[:, 1:]) * s - d * .12 * s
            out = d * .65 + (p - mid) / (np.linalg.norm(p - mid) + 1e-6) * .5 + np.array([0, .16, 0])
            N = out[None] + (side[None] * corner[:, :1] + up[None] * corner[:, 1:]) * .22
            card(part, P, N, place(cell, corner[:, 0] * .5 + .5, corner[:, 1] * .5 + .5), np.clip(tone(P, np.repeat(d[None], 4, 0)) * r.uniform(.94, 1.06), .2, 1.1), slot, [(0, 1, 2), (0, 2, 3)])


def pine(part, height, base, wide, tiers, per, slot=2, seed=1):
    """Saias de galhos, da mais larga para a ponta."""
    r = np.random.default_rng(seed)
    for t in range(tiers):
        k = t / (tiers - 1)
        y, reach = base + (height - base) * (1 - (1 - k) ** 1.45) * .84, wide * (1 - .78 * k ** 1.05)
        drop, n = reach * (.46 + .5 * k * k), max(5, round(per * (1 - .45 * k)))
        for i in range(n):
            a = (i + .5 * (t % 2) + r.uniform(-.14, .14)) / n * TAU
            o, side = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
            long, half = reach * r.uniform(.92, 1.08), reach * math.sin(math.pi / n) * 1.75
            P, N, uv, L = [], [], [], []
            for j, (f, h) in enumerate(((.0, .17), (.55, -.28), (1, -1))):
                for s in (-1, 1):
                    P.append(o * long * f + side * s * half * (.24 + .76 * min(1, f * 1.25)) + np.array([0, y + drop * h - abs(s) * .04 * reach, 0]))
                    N.append(o * .75 + np.array([0, .62, 0]) + side * s * .38)
                    uv.append(place('bough', s * .5 * (.24 + .76 * min(1, f * 1.25)) + .5, 1 - f * .98))
                    L.append((.42 + .5 * f) * (.84 + .24 * k))
            card(part, P, N, uv, L, slot, [(0, 1, 3), (0, 3, 2), (2, 3, 5), (2, 5, 4)], (.3 + .7 * k) * .8)
        # Miolo escuro de cada saia.
        us = np.linspace(0, 1, 8)
        ring = np.stack([np.sin(us * TAU), np.zeros(8), np.cos(us * TAU)], 1)
        P = np.concatenate([ring * reach * .74 + (0, y - drop * .62, 0), np.tile([[0, y + drop * .5, 0]], (8, 1))])
        card(part, P, np.concatenate([ring + (0, .5, 0), ring + (0, .5, 0)]), place('dense', np.tile(us, 2), np.repeat([.05, .9], 8)), .38 + .12 * k, slot, [f for i in range(7) for f in ((i, i + 1, i + 8), (i + 1, i + 9, i + 8))], .4)
    top = base + (height - base) * .82
    # Ponteira: três buquês curtos, cada vez menores, e um brotinho.
    for k, (f, reach) in enumerate(((.06, .36), (.4, .26), (.7, .17))):
        y = top + (height - top) * f
        for i in range(5):
            a = (i + .5 * (k % 2)) / 5 * TAU
            o, side = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)]) * reach * .5
            P = [o * .02 + side * .35 + (0, y + reach * .95, 0), o * .02 - side * .35 + (0, y + reach * .95, 0), o * reach - side + (0, y - reach * .5, 0), o * reach + side + (0, y - reach * .5, 0)]
            card(part, P, [o * .8 + (0, .5, 0)] * 4, place('bough', np.array([.7, .3, .05, .95]), np.array([.98, .98, .04, .04])), [.6, .6, .98, .98], slot, [(0, 1, 2), (0, 2, 3)], .8)


def ribbon(part, base, turn, out, high, width, cell, slot, light=(.5, 1), steps=3, droop=.5, sway=1, wide_at=None, tilt=0.0):
    """Folha em arco: sai de `base` para o lado `turn`, sobe e cai. Serve para samambaia, capim e taboa."""
    o, side = np.array([math.sin(turn), 0, math.cos(turn)]), np.array([math.cos(turn), 0, -math.sin(turn)])
    side = side * math.cos(tilt) + np.array([0, math.sin(tilt), 0])
    P, N, uv, L, S = [], [], [], [], []
    for j in range(steps + 1):
        t = j / steps
        y = high * math.sin(t * math.pi * (.5 + droop * .5))
        c = np.asarray(base, float) + o * out * t + np.array([0, y, 0])
        w = width * (wide_at(t) if wide_at else 1)
        for s in (-1, 1):
            P.append(c + side * s * w / 2)
            N.append(np.array([0, 1, 0]) + o * .25 * t + side * s * .2)
            uv.append(place(cell, s * .5 + .5, t))
            L.append(light[0] + (light[1] - light[0]) * t)
            S.append(sway * t * t)
    faces = [f for j in range(steps) for a in [j * 2] for f in ((a, a + 1, a + 3), (a, a + 3, a + 2))]
    card(part, P, N, uv, L, slot, faces, S)
