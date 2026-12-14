# Galáctico (lendária): cavaleiro estelar. Armadura de pérola com o traje de aurora por baixo (kind='cosmos'), núcleo de
# estrela no peito, elmo aberto com cristas de cometa e, nas costas, o portal: um anel de runas com o universo dentro.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from gear_kit import HEAD, Opening, Shell, both, glow, nebula, seam, solid
from paints import gold
from plush_kit import AY, ball, leaf
from wear_kit import SHOE_V, Figure, apart, border, cuffs, hands, hoop, leg_at, shoe_at, sole, trousers
from galaxy import crystal

TEAL, GREEN, BLUE, MINT, LIME = '#0aa5b5', '#17d98a', '#2a4bff', '#7dffe6', '#d6ff8f'
AURORA = nebula(TEAL, GREEN, BLUE, size=5, seed=5)
PALE_GOLD = gold('#f0d27a', '#7d6420', '#fffbe0')
CORE = glow(MINT, lambda s: .4 * np.ones(len(s.x)))
cosmos = dict(kind='cosmos', dense=.45)


def pearl(marks=None, base='#f3f6ff'):
    """Madrepérola: branco que puxa para rosa, verde e azul conforme a curva."""
    def sheen(s, col):
        t = s.n[:, 0] * .35 + s.n[:, 1] * .55 + s.y * 1.3
        hue = .5 + .5 * np.cos(TAU * (t[:, None] + np.array([0, .33, .67])))
        col = blend(col, hue * .55 + .45, .30)
        return marks(s, col) if marks else col
    return solid(base, sheen, shine=.55, gloss=.6)


def build():
    apart('over'); helm()
    apart('body'); chest(); arms(); portal()
    apart('legs'); legs()
    apart('feet'); feet()


# ---------- Elmo ----------
def helm():
    """Elmo de cavaleiro estelar: a cúpula é céu, presa por uma testeira de pérola em bico e duas guardas que descem pelo
    rosto. O queixo fica livre. Das têmporas saem asas de cometa."""
    hull = Shell((.256, .262, .236, .250, .272), n=2.05)
    face = Opening(-14, 37, 96, 47, 2.0)
    dome = face.shell(hull, g=-.004)
    grid('cupula', dome, 60, 0, 'over', AURORA, 'head', vs=[0, .05, .12, .22, .34, .48, .62, .76, .9, 1], lip=(.010, 0), lip_depth=.02, **cosmos)

    def guard(u, v):
        """Testeira e guardas: largas na têmpora, finas no queixo, com o bico no meio da testa."""
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        a = mix(-math.radians(142), math.radians(142), u)
        t = np.abs(np.degrees(a))
        wide = 13 + 15 * np.exp(-((t - 74) / 26) ** 2) + 17 * np.exp(-(t / 13) ** 2) - 7 * smooth(105, 142, t)
        beak = -9 * np.exp(-(t / 10) ** 2)
        return hull.out(face.to(a, face.reach(a) + beak + wide * v), .010 + .012 * np.sin(np.clip(v, 0, 1) * math.pi))
    grid('testeira', guard, 72, 6, 'over', pearl(), 'head', closed=False, solid=.010, inner=.4)
    border('testeira-friso', guard, .013, .007, PALE_GOLD, .05, 6, 70, part='over', weight='head', top=True)
    # Arcos de ouro que seguram a cúpula, da testa à nuca.
    for k, (az0, w) in enumerate(((0, .016), (38, .010), (-38, .010))):
        e = np.linspace(26, 168, 30)
        x, y, z = np.sin(np.radians(az0)) * np.sin(np.radians(e)) * .75, np.sin(np.radians(e)), np.cos(np.radians(e))
        r = np.sqrt(x ** 2 + y ** 2 + z ** 2)
        P = np.stack(hull.out((x / r, y / r, z / r), -.002), 1)
        trim('arco', P, P - HEAD, w, .009, 'over', PALE_GOLD, 'head', closed=False)
    # Estrela da testa, no bico.
    p, n = hull.facing(0, 27, .026)
    from wizard import star
    star(p, .050, 'over', 'head', tuple(n), PALE_GOLD, .30)
    stud('testa', p + n * .012, n, .022, 'over', CORE, 'head', h=.9, sides=8)
    for k in (1, -1):
        p, n = hull.facing(k * 84, -2, .014)
        stud('lado', p, n, .046, 'over', PALE_GOLD, 'head', h=.40, sides=28)
        stud('lado-luz', p + n * .016, n, .032, 'over', glow('#39d8ff', lambda s, p=p: smooth(.030, .004, np.hypot(s.y - p[1], s.z - p[2]))), 'head', h=.45, sides=24)
        # Asa: cinco penas de luz em leque, a de cima mais comprida.
        for i, (rise, back_, long, tone) in enumerate(((.92, .40, .40, MINT), (.66, .75, .37, '#8fe3ff'), (.36, .93, .33, '#7cc4ff'), (.06, 1.0, .27, '#a9a0ff'), (-.22, .97, .21, LIME))):
            o = np.array([k * .26, rise, -back_])
            o = o / np.linalg.norm(o)
            a = p + n * .010 + (0, .020 - i * .010, -.010 - .004 * i)
            pts = [a, a + o * long * .5 + (k * .030, 0, 0), a + o * long]
            lit = lambda s, tone=tone: (blend(np.repeat(rgb(tone)[None], len(s.x), 0), np.ones(3), .75 * smooth(.45, 0, s.v) + .6 * smooth(.12, .03, np.abs(((s.u * 2) % 1) - .5))), np.full(len(s.x), 1.95))
            leaf('pena', pts, (1, 0, 0), lambda t: .036 * np.sin(np.clip(t * .80 + .14, 0, 1) * math.pi) ** .75, lit, .0085, seg=12, rows=9)
            leaf('pena-base', [a, a + o * long * .18 + (k * .012, 0, 0), a + o * long * .36 + (k * .022, 0, 0)], (1, 0, 0), lambda t: .041 * np.sin(np.clip(t * .62 + .30, 0, 1) * math.pi) ** .8, pearl(), .0125, seg=12, rows=6)


# ---------- Tronco ----------
def chest():
    f = Figure('m')
    f.neck()
    f.wrap('traje', AURORA, .690, 1.076, .006, rows=12, cols=44, **cosmos)
    f.high_collar(pearl(), 1.066, .034, .078, edge=PALE_GOLD)
    G = curve([(.800, .016), (.84, .034), (.90, .042), (.97, .040), (1.02, .028), (1.056, .014)])

    def low(d):  # o peitoral acaba em ponta na frente e atrás
        return .872 - .062 * np.maximum(np.cos(np.radians(d)), 0) ** 3 - .050 * np.maximum(-np.cos(np.radians(d)), 0) ** 3

    def lines(s, col):
        for q in (.020, .044): col = blend(col, col * .45, .7 * smooth(.0026, .0009, np.abs(s.y - .985 + 1.0 * np.abs(s.x) * .55 + q)) * (np.abs(s.x) > .040))
        return col
    plate = f.wrap('peitoral', pearl(lines), low, lambda d: 1.056 - .030 * np.exp(-((np.abs(d) - 92) / 24) ** 2), G, rows=12, cols=56, lip=(.010, .008))
    hoop('peitoral-friso', plate, .02, .015, .007, PALE_GOLD, 72)
    for k in (1, -1):  # veias de luz que saem do núcleo
        f.strap('veia', [(13 * k, .965), (30 * k, 1.000), (54 * k, 1.018)], .0075, .006, CORE, .044, 20)
        f.strap('veia', [(13 * k, .930), (34 * k, .918), (62 * k, .942)], .0075, .006, glow('#39d8ff'), .045, 20)
        f.strap('veia', [(4 * k, .905), (9 * k, .862), (4 * k, .832)], .0065, .006, glow(LIME), .040, 14)
    p, n = f.spot(0, .948, .042)
    from wizard import star
    stud('nucleo-aro', p, n, .046, 'body', PALE_GOLD, 'chest', h=.35, sides=32)
    stud('nucleo', p + n * .010, n, .036, 'body', glow(TEAL, lambda s: smooth(.036, .004, np.hypot(s.x, s.y - .948))), 'chest', h=.5, sides=30)
    star(p + n * .030, .030, 'body', 'chest', tuple(n), glow('#ffffff'), .30)
    f.belt(.768, .022, pearl(), .022)
    for th in (-150, -110, -70, -35, 35, 70, 110, 150): stud('cinto-luz', *f.spot(th, .768, .028), .010, 'body', CORE, 'spine', h=.5, sides=6)
    p, n = f.spot(0, .768, .028)
    stud('cinto-fivela', p, n, .032, 'body', PALE_GOLD, 'spine', h=.4, sides=6)
    stud('cinto-pedra', p + n * .010, n, .020, 'body', CORE, 'spine', h=.7, sides=6)


def arms():
    f = Figure('m')
    f.sleeves(AURORA, [(.10, .062), (.17, .058), (.25, .050), (.33, .046), (.40, .043)], end=.40, root=.076, **cosmos)

    def side():
        up, low, sh = [['UpperArmL', 1]], [['LowerArmL', 1]], [['ShoulderL', .35], ['UpperArmL', .65]]
        for i, (x0, x1, r0, r1, half) in enumerate(((.176, .238, .088, .076, 1.75), (.136, .200, .100, .094, 1.85), (.086, .166, .082, .112, 1.95))):
            fn = lambda u, v, x0=x0, x1=x1, r0=r0, r1=r1, half=half, i=i: (lambda a, r: (mix(x0, x1, v) + (.026 * np.maximum(np.cos(a), 0) ** 2 * v if i == 2 else 0), AY + .004 + r * np.cos(a), r * 1.03 * np.sin(a)))(mix(-half, half, u), mix(r0, r1, np.sin(np.asarray(v) * math.pi * (.5 if i == 2 else .5))))
            grid(f'ombreira{i}', fn, 24, 5, 'body', pearl(), sh if i else up, closed=False, solid=.008)
            border(f'ombreira-friso{i}', fn, .012, .006, PALE_GOLD, .04, 5, 24, weight=sh if i else up, top=True)
        ball('ombreira-luz', (.150, AY + .116, 0), (.026, .016, .026), CORE, 'body', sh, seg=18, rings=9)
        R = curve([(.290, .060), (.315, .068), (.36, .062), (.418, .050)])
        guard = lambda u, v: (mix(.290 - .030 * np.maximum(np.cos(np.asarray(u) * TAU), 0) ** 3, .420, v), AY + R(mix(.290, .420, v)) * np.cos(u * TAU), R(mix(.290, .420, v)) * np.sin(u * TAU))
        grid('manopla', guard, 28, 7, 'body', pearl(seam(lambda s: np.abs(s.x), .372)), low, lip=(.008, .006))
        P, N = along(guard, np.linspace(0, 1, 34, endpoint=False), np.full(34, .03))
        trim('manopla-friso', P, N, .012, .006, 'body', PALE_GOLD, low)
        tube('manopla-luz', [(.292, AY + .072, 0), (.340, AY + .069, 0), (.400, AY + .058, 0)], (.0075, .004), 'body', CORE, low, sides=7, up=(0, 1, 0))
        crystal('manopla-cristal', (.318, AY + .050, -.030), (.238, AY + .104, -.072), .0125, 'body', low, MINT)
    mirrored(side)
    hands(.405, solid('#10363f', both(seam(lambda s: np.abs(s.x), .500), seam(lambda s: np.abs(s.x), .535)), shine=.3), .005, 'luva')


def portal():
    """O portal nas costas: anel de pérola com runas acesas, raios e o universo no meio."""
    c, R = np.array([0, 1.215, -.318]), .372  # grande: de frente, faz um halo em volta da cabeça
    for flip in (1, -1):
        def disc(u, v, flip=flip):
            a, r = -np.asarray(u, float) * TAU * flip, .340 * (1 - np.asarray(v, float) * .998)
            return c[0] + r * np.sin(a), c[1] + r * np.cos(a), c[2] + (.004 + .020 * (1 - (r / .340) ** 2)) * flip
        grid('portal', disc, 44, 6, 'body', nebula('#0bb8c9', '#2a4bff', '#17d98a', '#8a3dff', size=7, seed=9), 'chest', sharp=85, **cosmos)
    a = np.linspace(0, TAU, 65)
    ringed = lambda r, dz: np.stack([c[0] + r * np.sin(a), c[1] + r * np.cos(a), a * 0 + c[2] + dz], 1)

    def rune(s):
        """Runas: 24 marcas diferentes no aro."""
        x, y = s.x - c[0], s.y - c[1]
        t = np.arctan2(x, y) / TAU * 24
        i, q, r = np.floor(t), t - np.floor(t) - .5, (np.hypot(x, y) - R) / .022
        k = np.abs(np.sin(i * 12.9 + 4.1) * 43.7) % 1
        mark = (np.abs(q) < .07) | ((np.abs(r - .45) < .16) & (np.abs(q) < .25) & (k > .35)) | ((np.abs(r + .45) < .16) & (q > 0) & (q < .28) & (k < .7)) | ((np.hypot(q * 3.2, r) < .75) & (np.hypot(q * 3.2, r) > .42) & (k > .75))
        on = mark & (np.abs(r) < .85)
        base, m = pearl()(s)
        return np.where(on[:, None], rgb('#2affd5'), base), np.where(on, 2.0, m)
    tube('portal-aro', ringed(R, 0), (.026, .014), 'body', rune, 'chest', sides=12, up=(0, 0, 1), sharp=80)
    for r in (.341, .402): tube('portal-friso', ringed(r, .004), (.0065, .009), 'body', PALE_GOLD, 'chest', sides=7, up=(0, 0, 1), sharp=80)
    for i in range(12):  # raios de cristal em volta
        t = i * TAU / 12
        o = np.array([math.sin(t), math.cos(t), 0])
        long = (.088, .046)[i % 2] * (1.15 if i in (0, 3, 9) else 1)
        crystal('portal-raio', c + o * .398, c + o * (.410 + long), .0135 if i % 2 == 0 else .0095, 'body', 'chest', MINT if i % 2 == 0 else '#7cc4ff')
    for k in (1, -1): tube('portal-braco', [(k * .070, 1.000, -.110), (k * .150, 1.010, -.220), (k * .262, .955, -.312)], .0145, 'body', pearl(), 'chest', sides=9)


# ---------- Pernas ----------
def legs():
    R = curve([(.09, .046), (.16, .052), (.24, .059), (.35, .062), (.5, .069), (.60, .070), (.66, .064)])
    trousers(AURORA, R, y0=.10, hip=.005, rows=10, cols=22, **cosmos)

    def side():
        w = [['UpperLegL', 1]]
        fn = leg_at(lambda y: R(y) + .012, .430, .575)
        plate = lambda u, v: fn((np.asarray(u) - .5) * .56 + .10, v)
        grid('coxa', plate, 16, 5, 'legs', pearl(), w, closed=False, solid=.007)
        border('coxa-friso', plate, .010, .005, PALE_GOLD, .04, 6, 16, part='legs', weight=w, top=True)
        crystal('coxa-luz', (.112, .555, .082), (.100, .455, .082), .0095, 'legs', w, MINT)
    mirrored(side)
    # Abas de aurora na frente e atrás, com a ponta de ouro.
    W, Z = curve([(.34, .176), (.60, .158), (.755, .146)]), curve([(.34, .182), (.60, .156), (.755, .134)])
    for name, mid, half, y0 in (('aba', 0, .62, .360), ('aba', math.pi, .74, .270)):
        def flap(u, v, mid=mid, half=half, y0=y0):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            t = 2 * u - 1
            y = mix(y0 + .120 * np.abs(t) ** 1.5, .755, v)
            a = mid + t * half * mix(1.0, .88, v)
            g = .018 + .010 * np.cos(t * 7) * (1 - v)
            return (W(np.maximum(y, .34)) + g) * np.sin(a), y, (Z(np.maximum(y, .34)) + g + .03 * (1 - v) ** 2) * np.cos(a)
        grid(name, flap, 16, 9, 'legs', nebula('#0bb8c9', '#17d98a', '#2a4bff', size=5, seed=7), 'skirt', closed=False, solid=.008, sway=1, **cosmos)
        border(name + '-friso', flap, .012, .006, PALE_GOLD, .03, 9, 20, part='legs', weight='skirt', sway=1)


def feet():
    def side():
        R = curve([(.06, .054), (.12, .057), (.20, .069), (.28, .077), (.36, .082)])
        shin = leg_at(R, .062, .318)
        grid('bota', shoe_at(.005), 22, 0, 'feet', pearl(seam(lambda s: s.z, .070)), 'foot', vs=SHOE_V)
        sole(glow('#1fe0d0', k=.9), .010, .017)
        grid('greva', shin, 26, 8, 'feet', pearl(both(seam(lambda s: s.y, .120), seam(lambda s: s.y, .258))), [['LowerLegL', 1]], lip=(0, .008), lip_depth=.014)
        tube('greva-luz', [(.081, .300, .084), (.081, .220, .077), (.081, .135, .064)], (.0078, .004), 'feet', CORE, [['LowerLegL', 1]], sides=7, up=(0, 0, 1))
        knee = [['UpperLegL', .5], ['LowerLegL', .5]]
        fn = leg_at(curve([(.318, .074), (.352, .086), (.400, .078)]), .318, .402)
        cap = lambda u, v: fn((np.asarray(u) - .5) * .46, v)
        grid('joelheira', cap, 16, 5, 'feet', pearl(), knee, closed=False, solid=.007)
        border('joelheira-friso', cap, .010, .005, PALE_GOLD, .05, 5, 14, part='feet', weight=knee, top=True)
        stud('joelheira-luz', (.0795, .362, .0905), (0, .1, 1), .016, 'feet', CORE, knee, h=.5, sides=6)
        for i in range(2): crystal('asa', (.130, .205 + .045 * i, -.040), (.190, .262 + .060 * i, -.128), .0125, 'feet', [['LowerLegL', 1]], (MINT, '#7cc4ff')[i])
        hoop('bota-friso', shin, .05, .012, .006, PALE_GOLD, 26, part='feet', weight=[['LowerLegL', 1]])
    mirrored(side)
