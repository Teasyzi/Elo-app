# Cavaleiro: armadura de placas com frisos dourados, viseira levantada, pluma e capa.
import math

import numpy as np

from elo_kit import TAU, along, badge, blend, curve, grid, heart, heart_at, mirrored, mix, rgb, ring, smooth, stud, trim, tube
from paints import cloth, enamel, gold, leather, quilt, steel

X = curve([(.5, .124), (.66, .129), (.75, .131), (.8, .127), (.85, .121), (.9, .118), (.95, .119), (1.0, .116), (1.03, .105), (1.06, .085), (1.09, .066)])
Z = curve([(.5, .106), (.66, .111), (.75, .115), (.8, .110), (.85, .104), (.9, .100), (.95, .095), (1.0, .090), (1.03, .083), (1.06, .073), (1.09, .062)])
BODY = ring(X, Z)
GOLD, RED, BLUE = gold(), ('#b3202f', '#5d0d22', '#ec5a56'), ('#2f55a8', '#15265c', '#6d9be6')
AMBER = rgb('#f0bd4c')
deg = math.radians


def wrap(a):
    return (a + math.pi) % TAU - math.pi


def turn(n):
    return np.linspace(0, 1, n, endpoint=False)


def build():
    torso()
    arms()
    waist()
    legs()
    cape()
    helmet()


# ---------- Tronco ----------
def torso():
    flare = curve([(.775, .020), (.80, .010), (.84, .020), (.90, .032), (.95, .032), (1.0, .022), (1.04, .012), (1.062, .004)])
    chest = curve([(.775, .004), (.82, .006), (.9, .024), (.94, .026), (1.0, .014), (1.062, 0)])

    def plate(u, v):
        th, y = u * TAU, mix(.775, 1.062, v)
        b = chest(y) * np.maximum(np.cos(th), 0) ** 1.5
        return BODY(th, y, flare(y) + b + .28 * b * np.exp(-(wrap(th) / .11) ** 2))

    def marks(s):
        ax, front = np.abs(s.x), s.z > 0
        return [np.where(front, s.y - (.868 - .30 * ax), 9), np.where(front, s.y - (.852 - .30 * ax), 9), np.where(front, 9, s.y - (.985 - .6 * ax)), np.where(front | (s.y > .97), 9, ax)]
    grid('peitoral', plate, 44, 13, 'body', steel(engrave=marks), 'spine', lip=(.008, .006), lip_depth=.02)
    trim('friso-cintura', *along(plate, turn(36), np.full(36, .012)), .014, .006, 'body', GOLD, 'spine')

    def on_chest(dx, dy):
        return along(plate, np.asarray(dx) / .145 / TAU, (.945 + np.asarray(dy) - .775) / (1.062 - .775))
    badge('brasao-borda', heart, on_chest, .044, .0075, 'body', GOLD, 'spine', seg=44)
    badge('brasao', heart, on_chest, .034, .0125, 'body', enamel(*RED), 'spine', seg=44)
    # Gola: duas lâminas em volta do pescoço.
    for name, pts, y0, y1, weight in (('gola-baixa', [(0, .140), (.5, .122), (1, .104)], 1.022, 1.060, 'chest'), ('gola-alta', [(0, .104), (.4, .088), (1, .090)], 1.048, 1.098, 'neck')):
        r = curve(pts)

        def collar(u, v, r=r, y0=y0, y1=y1):
            return r(v) * np.sin(u * TAU), mix(y0, y1, v), r(v) * .9 * np.cos(u * TAU) + .004
        grid(name, collar, 32, 3, 'body', steel(), weight, lip=(.005, .005), lip_depth=.015)
        for v in (.03, .97) if weight == 'neck' else (.03,):
            trim(name + '-friso', *along(collar, turn(32), np.full(32, v)), .010, .0045, 'body', GOLD, weight)


# ---------- Braços ----------
AY = .997


def around(r, x0, x1, a0=0, a1=TAU, kz=1):
    """Superfície em volta do braço: u dá a volta (0 = em cima), v vai do ombro para a mão."""
    def fn(u, v):
        a, x = mix(a0, a1, u), mix(x0, x1, v)
        return x, AY + r(x) * np.cos(a), r(x) * kz * np.sin(a)
    return fn


def arms():
    def side():
        shoulder, arm = [['ShoulderL', .3], ['UpperArmL', .7]], [['UpperArmL', 1]]
        elbow, low, cuff, hand = [['UpperArmL', .5], ['LowerArmL', .5]], [['LowerArmL', 1]], [['LowerArmL', .45], ['WristL', .55]], [['WristL', 1]]
        sleeve = curve([(.08, .062), (.14, .058), (.2, .052), (.27, .047), (.33, .043), (.42, .041)])
        grid('manga', around(sleeve, .08, .42), 14, 9, 'body', quilt('#46527a', '#1d2444', '#7f8fbf', lambda q: np.arctan2(q.z, q.y - AY) * .048, lambda q: np.abs(q.x)), 'arm')
        # Ombreira: cúpula e duas lâminas que saem de baixo dela.
        for k, (pts, x0, x1, half, w) in enumerate([([(.21, .090), (.262, .083)], .212, .262, 112, arm), ([(.168, .102), (.224, .096)], .168, .224, 118, arm),
                                                    ([(.070, .060), (.092, .084), (.12, .101), (.15, .110), (.182, .111)], .070, .182, 122, shoulder)]):
            fn, dome_ = around(curve(pts), x0, x1, -deg(half), deg(half), kz=1.04), k == 2
            grid(f'ombreira{k}', fn, 22, 7 if dome_ else 2, 'body', steel(), w, closed=False, solid=.006)
            if dome_:
                us = np.concatenate([np.full(7, .03), np.linspace(.03, .97, 26)[1:-1], np.full(7, .97)])
                vs = np.concatenate([np.linspace(.12, .97, 7), np.full(24, .97), np.linspace(.97, .12, 7)])
            else:
                us, vs = np.linspace(.02, .98, 26), np.full(26, .95)
            trim(f'ombreira-friso{k}', *along(fn, us, vs), .013 if dome_ else .009, .0055, 'body', GOLD, w, closed=False)
            if dome_:
                for p, n in zip(*along(fn, [.1, .9], [.6, .6])): stud('rebite', p, n, .008, 'body', GOLD, w)

                def on(dx, dy, fn=fn):
                    return along(fn, .5 + np.asarray(dx) / .112 / (2 * deg(122)), .56 - np.asarray(dy) / .112)
                badge('ombreira-coracao', heart, on, .027, .008, 'body', GOLD, w, seg=32)
        # Cotovelo.
        fn = around(curve([(.234, .049), (.252, .060), (.271, .065), (.290, .060), (.308, .049)]), .234, .308)
        grid('cotovelo', fn, 18, 5, 'body', steel(), elbow, lip=(.004, .004))
        for v in (.06, .94): trim('cotovelo-friso', *along(fn, turn(20), np.full(20, v)), .008, .0045, 'body', GOLD, elbow)
        stud('cotovelo-disco', (.271, AY - .012, -.062), (0, -.2, -1), .024, 'body', GOLD, elbow, h=.5, sides=16)
        # Antebraço e punho da manopla.
        fn = around(curve([(.300, .045), (.325, .051), (.36, .051), (.412, .046)]), .300, .412)
        grid('antebraco', fn, 18, 4, 'body', steel(engrave=lambda q: [np.abs(q.x) - .322, np.abs(q.x) - .330]), low, lip=(.004, 0))
        fn = around(curve([(.378, .071), (.395, .062), (.42, .051), (.450, .045)]), .378, .450, kz=1.06)
        grid('punho', fn, 22, 4, 'body', steel(engrave=lambda q: [np.abs(q.x) - .408]), cuff, lip=(.006, .003), lip_depth=.016)
        trim('punho-friso', *along(fn, turn(24), np.full(24, .04)), .012, .006, 'body', GOLD, cuff)
        # Mão de couro com placas nas costas.
        hh = curve([(.435, .033), (.47, .035), (.51, .036), (.545, .032), (.568, .022), (.579, .004)])
        hw = curve([(.435, .036), (.47, .042), (.51, .047), (.545, .043), (.568, .031), (.579, .006)])

        def palm(u, v, g=0, a0=0, a1=TAU, x0=.435, x1=.579):
            a, x = mix(a0, a1, u), mix(x0, x1, v)
            c, q = np.cos(a), np.sin(a)
            k = (np.abs(c) ** 2.6 + np.abs(q) ** 2.6) ** (-1 / 2.6)
            return x, AY - .002 + (hh(x) + g) * c * k, .004 + (hw(x) + g) * q * k
        hide = leather('#6a4433', '#2e1a16', '#b07a55')

        def glove(q):
            col, m = hide(q)
            x, gap = np.abs(q.x), np.zeros(len(q.x))
            for z in (-.020, .004, .028): gap = np.maximum(gap, smooth(.0034, .0008, np.abs(q.z - z)) * smooth(.502, .515, x))
            return blend(col, rgb('#20120f'), gap * .9), m
        grid('luva', palm, 20, 0, 'body', glove, hand, vs=[0, .12, .25, .38, .5, .62, .72, .81, .88, .94, .98, 1])
        tube('polegar', [(.452, .992, .028), (.470, .988, .046), (.490, .985, .062), (.508, .984, .072), (.520, .984, .076)], lambda t: .0195 - .006 * t if t < .99 else .006, 'body', hide, hand)
        for k, (x0, x1) in enumerate([(.478, .512), (.448, .486)]):
            grid(f'placa-mao{k}', lambda u, v, x0=x0, x1=x1, k=k: palm(u, v, .005 + .0035 * k, -deg(66), deg(66), x0, x1), 14, 3, 'body', steel(), hand, closed=False, solid=.004)
        for p, n in zip(*along(lambda u, v: palm(u, v, .004, -deg(50), deg(50), .519, .521), [.12, .37, .63, .88], np.full(4, .5))): stud('no-dedo', p, n, .0088, 'body', GOLD, hand)
    mirrored(side)


# ---------- Cintura ----------
def waist():
    RX, RZ = curve([(.50, .196), (.60, .176), (.68, .156), (.80, .134)]), curve([(.50, .178), (.60, .160), (.68, .140), (.80, .119)])

    def skirt(u, v):
        th, y = u * TAU, mix(.53, .775, v)
        f = .011 * smooth(.76, .56, y) * np.cos(th * 14)
        return (RX(y) + f) * np.sin(th), y, (RZ(y) + f) * np.cos(th)

    def flat(th, y, g):
        return (RX(y) + g) * np.sin(th), y, (RZ(y) + g) * np.cos(th)
    grid('saiote', skirt, 84, 4, 'body', cloth(*RED, folds=(9, 3, 9), depth=.35), 'skirt', solid=.005, sway=1)
    trim('saiote-barra', *along(skirt, turn(84), np.full(84, .035)), .016, .004, 'body', GOLD, 'skirt', sway=1)

    def tasset(c, half, y0):
        rows = [*(k / 3 + q / 3 for k in range(3) for q in (0, .04, .5, .97)), 1]

        def place(u, v):
            t = 2 * u - 1
            return c + t * half * mix(1.04, .9, v), mix(y0 + .020 * np.abs(t) ** 2.4, .772, v)

        def lames(u, v):
            return flat(*place(u, v), .015 + .006 * (1 - (v * 3) % 1) * (v < .999))
        grid('escarcela', lames, 10, 0, 'body', steel(), 'skirt', closed=False, vs=rows, solid=.005, sharp=30)
        us = np.concatenate([np.full(8, .04), np.linspace(.04, .96, 14)[1:-1], np.full(8, .96)])
        vs = np.concatenate([np.linspace(.94, .05, 8), np.full(12, .05), np.linspace(.05, .94, 8)])
        trim('escarcela-friso', *along(lambda u, v: flat(*place(u, v), .021), us, vs), .010, .005, 'body', GOLD, 'skirt', closed=False)
    for c in (42, -42, 93, -93, 144, -144): tasset(deg(c), deg(24), .622 if abs(c) == 42 else .634)

    # Pano da frente com o coração.
    def panel(u, v):
        t = 2 * u - 1
        return flat(t * deg(17.5), mix(.512 + .016 * np.abs(t) ** 2, .772, v), .019 - .007 * v + .003 * np.cos(t * 5) * (1 - v))

    def crest(s, col):
        d = heart_at(s.x, s.y - .598, .030)
        return blend(blend(col, AMBER, smooth(1.03, .97, d) * (s.z > 0)), rgb(RED[1]), smooth(.76, .70, d) * (s.z > 0) * .9)
    grid('pano', panel, 12, 8, 'body', cloth(*RED, folds=(8, 3, 8), depth=.3, extra=crest), 'skirt', closed=False, solid=.005, sway=1)
    us = np.concatenate([np.full(9, .05), np.linspace(.05, .95, 12)[1:-1], np.full(9, .95)])
    vs = np.concatenate([np.linspace(.97, .04, 9), np.full(10, .04), np.linspace(.04, .97, 9)])
    trim('pano-friso', *along(panel, us, vs), .008, .003, 'body', GOLD, 'skirt', closed=False, sway=1)

    def belt(u, v):
        return BODY(u * TAU, mix(.760, .797, v), .0265 + .003 * np.sin(np.clip(v, 0, 1) * math.pi))
    grid('cinto', belt, 36, 1, 'body', leather('#7b4a2b', '#371c10', '#c28a55', stitch=lambda s: (np.minimum(np.abs(s.y - .7655), np.abs(s.y - .7915)), np.arctan2(s.x, s.z) * 150)), 'spine', lip=(.006, .006))
    a = turn(28) * TAU
    k = (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** (-1 / 5)
    P, N = along(belt, np.sin(a) * k * .027 / .155 / TAU, .5 + np.cos(a) * k * .62)
    trim('fivela', P + N * .003, N, .010, .006, 'body', GOLD, 'spine')
    tube('fivela-pino', [(-.024, .778, .150), (0, .779, .152), (.026, .778, .149)], .0042, 'body', GOLD, 'spine', sides=8)
    for p, n in zip(*along(belt, np.array([40, -40, 70, -70]) / 360, np.full(4, .5))): stud('tacha', p, n, .0075, 'body', GOLD, 'spine')


# ---------- Pernas ----------
def legs():
    pants = quilt('#3c4768', '#171d38', '#6c7bab', lambda q: np.arctan2(np.abs(q.x) - .078, q.z) * .06, lambda q: q.y)
    grid('quadril', lambda u, v: BODY(u * TAU, mix(.585, .792, v), .003), 32, 6, 'legs', pants, 'leg')

    def patch(pts, y0, y1, a0, a1, ridge=0):
        """Placa em volta da perna, de a0 a a1 graus (0 = frente, positivo = lado de fora)."""
        r = curve(pts)

        def at(u, v):
            a, y = mix(deg(a0), deg(a1), u), mix(y0, y1, v)
            q = r(y) + ridge * np.exp(-(wrap(a) / .16) ** 2)
            return .079 + q * np.sin(a), y, q * 1.04 * np.cos(a)
        return at

    def side():
        thigh, shin, knee = [['UpperLegL', 1]], [['LowerLegL', 1]], [['UpperLegL', .5], ['LowerLegL', .5]]
        cx, r = curve([(.08, .081), (.35, .079), (.62, .072), (.67, .068)]), curve([(.08, .050), (.2, .054), (.35, .058), (.5, .064), (.62, .068), (.67, .060)])

        def trouser(u, v):
            y = mix(.08, .67, v)
            return cx(y) + r(y) * np.sin(u * TAU), y, r(y) * 1.04 * np.cos(u * TAU)
        grid('calca', trouser, 16, 8, 'legs', pants, 'leg')

        def edged(name, fn, part, w):
            e, n, m = .035, 14, 5
            us = np.concatenate([np.linspace(e, 1 - e, n), np.full(m, 1 - e), np.linspace(1 - e, e, n), np.full(m, e)])
            vs = np.concatenate([np.full(n, e * 1.5), np.linspace(.12, .88, m), np.full(n, 1 - e * 1.5), np.linspace(.88, .12, m)])
            trim(name, *along(fn, us, vs), .010, .005, part, GOLD, w)
        fn = patch([(.39, .070), (.45, .075), (.55, .079)], .392, .552, -72, 118)
        grid('coxa', fn, 16, 4, 'legs', steel(), thigh, closed=False, solid=.005)
        edged('coxa-friso', fn, 'legs', thigh)
        fn = patch([(.092, .060), (.13, .060), (.2, .069), (.26, .074), (.322, .067)], .092, .322, 0, 360, ridge=.006)
        grid('greva', fn, 24, 6, 'feet', steel(engrave=lambda q: [np.where(q.z > 0, q.y - (h - .35 * np.abs(np.abs(q.x) - .079)), 9) for h in (.272, .260)]), shin, lip=(.004, .005), lip_depth=.014)
        for v in (.03, .97): trim('greva-friso', *along(fn, turn(22), np.full(22, v)), .012, .0055, 'feet', GOLD, shin)
        fn = patch([(.300, .072), (.325, .082), (.352, .087), (.380, .082), (.408, .072)], .300, .408, -66, 120, ridge=.007)
        grid('joelheira', fn, 18, 5, 'feet', steel(), knee, closed=False, solid=.005)
        edged('joelheira-friso', fn, 'feet', knee)

        def on(dx, dy, fn=fn):
            return along(fn, (66 + 84 + np.degrees(np.asarray(dx) / .085)) / 186, (.354 + np.asarray(dy) - .3) / .108)
        badge('joelheira-coracao', heart, on, .026, .010, 'feet', GOLD, knee, seg=30)

        # Sapato de placas.
        w = curve([(-.080, .0005), (-.077, .022), (-.066, .042), (-.03, .055), (.04, .062), (.09, .064), (.13, .050), (.150, .032), (.156, .018), (.158, .0005)])
        h = curve([(-.080, .001), (-.077, .05), (-.06, .084), (-.02, .104), (.02, .100), (.06, .080), (.1, .062), (.13, .048), (.150, .036), (.156, .024), (.158, .001)])

        def shoe(u, v, g=0):
            a, z = -u * TAU, mix(-.080, .158, v)
            c, q = np.cos(a), np.sin(a)
            k = (np.abs(c) ** 2.7 + np.abs(q) ** 2.7) ** (-1 / 2.7)
            lame = np.where((z > .022) & (z < .126), 1 - ((z - .022) / .026) % 1, 0) * .0055 * smooth(-.2, .5, c)
            return .081 + .05 * np.maximum(z, 0) + (w(z) + lame + g) * q * k, .012 + h(z) * .42 + np.where(c > 0, h(z) * .58 + lame, h(z) * .42) * c * k, z
        zs = [-.080, -.0785, -.076, -.066, -.045, -.02, .005, .0215, *(z + .026 * k for k in range(4) for z in (.0221, .035, .0475)), .1262, .138, .148, .1535, .1565, .158]
        vs = (np.array(zs) + .080) / .238
        grid('sapato', shoe, 20, 0, 'feet', steel(), 'foot', vs=vs, sharp=28)

        def sole(u, v):
            x, y, z = shoe(u, v, .002)
            return x, np.clip((y - .012) * .4, 0, .016), z
        grid('sola', sole, 20, 0, 'feet', leather('#4b3226', '#22130e', '#80583f'), 'foot', vs=np.append(vs[:-1:3], 1.0))
    mirrored(side)


# ---------- Capa ----------
def cape():
    RX = curve([(.20, .285), (.4, .262), (.6, .236), (.85, .184), (.95, .166), (1.0, .150), (1.04, .124)])
    RZ = curve([(.20, .262), (.4, .240), (.6, .216), (.85, .168), (.95, .150), (1.0, .130), (1.04, .106)])
    wide = curve([(.2, 74), (.6, 68), (.85, 55), (.97, 43), (1.04, 39)])

    def fn(u, v):
        t, y = 2 * u - 1, mix(.20, 1.04, v)
        th, f = math.pi + t * np.radians(wide(y)), smooth(1.0, .35, y) * (.013 * np.cos(t * 13) + .007 * np.cos(t * 7 + 1.3))
        return (RX(y) + f) * np.sin(th), y + .010 * np.cos(t * 13) * smooth(.4, .2, y), (RZ(y) + f) * np.cos(th)

    def crest(s, col):
        d, out = heart_at(s.x, s.y - .66, .092), s.n[:, 2] < 0
        return blend(col, AMBER, np.maximum(smooth(1.01, .98, d) * smooth(.82, .85, d), smooth(.69, .66, d)) * out)
    grid('capa', fn, 36, 16, 'body', cloth(*BLUE, folds=(7, 1.6, 7), depth=.55, extra=crest), 'mantle', closed=False, solid=.014, sway=1)
    us = np.concatenate([np.full(12, .018), [.022, .034], np.linspace(.05, .95, 38), [.966, .978], np.full(12, .982)])
    vs = np.concatenate([np.linspace(.97, .06, 12), [.030, .018], np.full(38, .015), [.018, .030], np.linspace(.06, .97, 12)])
    trim('capa-barra', *along(fn, us, vs), .015, .004, 'body', GOLD, 'mantle', closed=False, sway=1)
    # Gola enrolada, presa por dois broches.
    a = np.linspace(deg(48), deg(312), 24)
    path = np.stack([.128 * np.sin(a), 1.052 - .012 * np.cos(a), .106 * np.cos(a) - .004], 1)
    tube('gola-pano', path, lambda t: (.021 + .004 * math.sin(t * 19), .017 + .003 * math.cos(t * 23)), 'body', cloth(*BLUE, folds=(26, 8, 26), depth=.6), 'chest', sides=8)
    for s in (1, -1):
        stud('broche', (.100 * s, 1.052, .078), (.45 * s, .25, 1), .021, 'body', GOLD, 'chest', h=.55, sides=18)
        stud('broche-pedra', (.1035 * s, 1.054, .087), (.45 * s, .25, 1), .0115, 'body', enamel(*RED), 'chest', h=.8, sides=14)


# ---------- Elmo ----------
C = np.array([0, 1.305, .004])
EDGE = curve([(0, 24), (35, 28), (70, 40), (95, 43), (125, 41), (150, 41), (180, 47)])  # abertura do rosto, em graus, da testa ao queixo


def dome(d, g=0):
    dx, dy, dz = d
    n = 2.15
    r = ((np.abs(dx) / .262) ** n + (np.abs(dy) / np.where(dy > 0, .272, .230)) ** n + (np.abs(dz) / .256) ** n) ** (-1 / n) + g
    return C[0] + dx * r, C[1] + dy * r, C[2] + dz * r


def helmet():
    over, head = 'over', 'head'

    def shell(u, v):
        a = u * TAU
        w = mix(np.radians(EDGE(np.abs(np.degrees(wrap(a))))), math.pi, v)
        return dome((np.sin(w) * np.sin(a), np.sin(w) * np.cos(a), np.cos(w)))

    def holes(s):
        h = np.zeros(len(s.x))
        for k in range(3):
            for j in range(2): h = np.maximum(h, smooth(.0075, .0055, np.hypot(s.y - 1.165 + .024 * k, s.z - .168 + .018 * k + .026 * j)) * (np.abs(s.x) > .1))
        return h
    grid('elmo', shell, 46, 15, over, steel(holes=holes, engrave=lambda s: [np.where(s.z < .16, s.y - 1.245, 9)]), head, lip=(.010, 0), lip_depth=.035)
    trim('elmo-borda', *along(shell, turn(48), np.full(48, .012)), .020, .008, over, GOLD, head)
    for p, n in zip(*along(shell, np.array([k for k in range(6, 60, 6) if k != 30]) / 60, np.full(8, .085))): stud('elmo-rebite', p, n, .0075, over, GOLD, head)
    w = np.radians(np.linspace(30, 196, 30))
    ridge = np.stack(np.broadcast_arrays(*dome((np.zeros(30), np.sin(w), np.cos(w)))), 1)
    trim('elmo-crista', ridge, ridge - C, .030, .014, over, GOLD, head, closed=False)

    # Viseira: faixa que gira nas dobradiças e fica levantada na testa.
    lift = deg(47)

    def visor(u, v):
        az = mix(-1, 1, u) * deg(86)
        el = np.radians(mix(-17, 19, v)) * (1 - .62 * (np.abs(az) / deg(86)) ** 2.2)
        y, z = np.sin(el), np.cos(el) * np.cos(az)
        d = (np.cos(el) * np.sin(az), y * math.cos(lift) + z * math.sin(lift), z * math.cos(lift) - y * math.sin(lift))
        return dome(d, .013 + .030 * np.exp(-(az / .34) ** 2) * (1 - (2 * v - 1) ** 2 * .75))

    def slits(s):
        a, el = np.abs((s.u * 2 - 1) * 86), s.v * 36 - 17
        h = smooth(2.2, 1.5, np.abs(el - 8 + (a - 24) ** 2 * .004)) * smooth(9, 11, a) * smooth(50, 47, a)
        for k in range(4): h = np.maximum(h, smooth(1.25, .8, np.abs(a - 12 - k * 7)) * smooth(-10.5, -9, el) * smooth(1, -.5, el))
        return h
    grid('viseira', visor, 34, 7, over, steel(holes=slits), head, closed=False, solid=.007, sharp=45)
    us = np.concatenate([np.linspace(.03, .97, 40), np.full(3, .97), np.linspace(.97, .03, 40), np.full(3, .03)])
    vs = np.concatenate([np.full(40, .05), [.3, .5, .7], np.full(40, .95), [.7, .5, .3]])
    trim('viseira-friso', *along(visor, us, vs), .012, .006, over, GOLD, head)
    for s in (1, -1):
        stud('dobradica', (.270 * s, 1.307, .004), (s, 0, 0), .034, over, GOLD, head, h=.42, sides=20)
        stud('dobradica-pino', (.283 * s, 1.307, .004), (s, 0, 0), .015, over, steel(), head, h=.6, sides=14)

    # Aba da nuca em duas lâminas.
    for k, (y0, y1, r0) in enumerate([(1.062, 1.122, .226), (1.096, 1.160, .240)]):
        def flap(u, v, y0=y0, y1=y1, r0=r0):
            t = 2 * u - 1
            th, short = math.pi + t * deg(84), .034 * np.abs(t) ** 3
            y = mix(y0 + short, y1, v)
            hug = np.sqrt(np.maximum(1 - ((y - C[1]) / .236) ** 2, .05)) * .262 + .006  # encosta no elmo em cima
            r = mix(r0, hug, smooth(0, 1, v)) + .012 * (1 - v) ** 2
            return r * np.sin(th), y, r * .98 * np.cos(th) + .004
        grid(f'nuca{k}', flap, 26, 4, over, steel(), head, closed=False, solid=.006)
        us = np.concatenate([np.full(4, .015), np.linspace(.015, .985, 26)[1:-1], np.full(4, .985)])
        vs = np.concatenate([np.linspace(.9, .06, 4), np.full(24, .06), np.linspace(.06, .9, 4)])
        trim(f'nuca-friso{k}', *along(flap, us, vs), .010, .005, over, GOLD, head, closed=False)

    # Pluma: penas em leque saindo do suporte.
    w = deg(97)
    base = np.array([float(q) for q in dome((0., math.sin(w), math.cos(w)))])
    stud('pluma-base', base, base - C, .036, over, GOLD, head, h=.75, sides=18)

    def barbs(s, col):
        col = blend(col, rgb(RED[1]), .55 * smooth(.35, 0, s.v))
        return blend(col, rgb('#ff8f7e'), .5 * smooth(.6, 1, s.v) + .3 * smooth(.3, .9, np.abs(np.sin(s.u * TAU * 3 + s.v * 5))))
    plume = cloth(*RED, folds=(20, 20, 20), depth=.25, extra=barbs)
    for k, (sx, rise, reach, drop, r) in enumerate([(0, .150, .34, .165, .047), (.06, .125, .31, .155, .040), (-.06, .125, .31, .155, .040), (.035, .165, .25, .04, .040),
                                                    (-.035, .165, .25, .04, .040), (0, .175, .17, -.06, .038), (.10, .085, .26, .145, .033), (-.10, .085, .26, .145, .033)]):
        t = np.linspace(0, 1, 15)
        path = np.stack([base[0] + sx * t ** 1.2, base[1] + rise * np.sin(np.clip(t * 1.9, 0, math.pi / 2)) - (rise * .3 + drop) * t ** 2.6, base[2] - .01 - reach * t ** 1.25 + .05 * np.sin(t * math.pi)], 1)

        def fat(q, r=r):
            k = (.28 + .72 * math.sin(min(1, q * 1.45 + .12) * math.pi / 2)) * math.sqrt(max(0.0, 1 - q ** 5))
            return r * k + .002, r * .78 * k + .002
        tube(f'pena{k}', path, fat, over, plume, head, sides=12)
