# Galáxia (lendária): quem veste é a própria galáxia. O tecido é céu em movimento (kind='cosmos', ver character-elo.js), com
# nebulosas e estrelas que piscam; coroa de raios, anéis com planetas em órbita da cabeça, buraco negro no peito, ombreiras de
# cristal e manto com a barra de luz. O corpo f tem vestido; o m, casaca.
import math

import numpy as np

from elo_kit import TAU, along, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from gear_kit import HEAD, both, chrome, glow, nebula, seam, solid, torus
from paints import gold
from plush_kit import AY, ball, unit
from wear_kit import BARE_R, SHOE_V, Figure, apart, border, cape, cuffs, hands, hoop, leg_at, pano, shoe_at, skirt, sole, trousers
from wizard import star

VIOLET, MAGENTA, BLUE, ICE, PEACH = '#6a2cf0', '#ff3db0', '#1f6bff', '#9fe9ff', '#ffb27a'
SKY = nebula(VIOLET, MAGENTA, BLUE, size=6)
DARK_SKY = nebula('#4420c8', '#b02bc0', '#1748d8', size=5, seed=2)
SILVER = chrome('#cfd6f2', '#5a4fa0', '#ffffff')
ROSE = gold('#ffb48a', '#8a3a52', '#fff0dc')  # ouro rosado
LIGHT = glow('#ff9ff0', lambda s: .45 * np.ones(len(s.x)))
cosmos = dict(kind='cosmos', dense=.45)


def build(who):
    apart('over'); crown()
    apart('body'); body(who)
    apart('legs'); below(who)
    apart('feet'); feet(who)


def crystal(name, a, b, r, part, weight, tone=ICE, sides=6):
    """Cristal comprido: duas pontas, com a luz mais forte no meio."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    c = rgb(tone)

    def paint(s):
        facet = .5 + .5 * np.sin(s.u * TAU * sides * .5)
        return blend(np.repeat(c[None], len(s.x), 0), np.ones(3), .65 * facet * smooth(0, .6, s.v)), np.full(len(s.x), 1.9)
    tube(name, [a, a + (b - a) * .30, b], lambda t: r * (.05 if t == 0 else 1 if t < .6 else .03), part, paint, weight, sides=sides, sharp=20)


# ---------- Coroa e anéis ----------
def orbit(r, tilt, spin, n=72, up=0):
    """Círculo inclinado em volta da cabeça: função do ângulo."""
    a, b = math.radians(tilt), math.radians(spin)

    def at(t):
        t = np.asarray(t, float)
        x, z = r * np.sin(t), r * np.cos(t)
        y, z = z * math.sin(a) + x * math.sin(b), z * math.cos(a)
        return np.stack([x * math.cos(b), HEAD[1] + up + y, HEAD[2] + z], -1)
    return at


def crown():
    """Diadema de raios com uma estrela na testa; em volta, dois anéis inclinados com planetas."""
    R = .252
    for i in range(-5, 6):
        a = i * .345
        long = .150 - .020 * abs(i) + (.035 if i == 0 else 0)
        o = np.array([math.sin(a), 0, math.cos(a) * .97])
        p = np.array([0, 1.432 + .012 * math.cos(a), .006]) + o * R
        tip = p + o * long * .42 + (0, long, 0)
        tube('raio', [p, p + (tip - p) * .5, tip], lambda t: (.0105 * (1 - t) + .0022, .0065 * (1 - t) + .002), 'over', ROSE, 'head', sides=8, up=tuple(o))
        if abs(i) % 2 == 0: star(tip + (0, .010, 0), .024 if i else .034, 'over', 'head', tuple(o), LIGHT if i else glow('#fff3c8', lambda s: .6 * np.ones(len(s.x))))
        else: ball('raio-luz', tip, .0105, glow(ICE), seg=12, rings=7)
    t = np.linspace(-1.95, 1.95, 46)
    band_ = np.stack([R * np.sin(t), 1.430 + .012 * np.cos(t), .006 + R * .97 * np.cos(t)], 1)
    trim('diadema', band_, np.stack([np.sin(t), t * 0, np.cos(t)], 1), .024, .010, 'over', ROSE, 'head', closed=False)
    for i in range(-4, 5):
        a = i * .345 + .1725
        stud('diadema-pedra', (R * 1.03 * math.sin(a), 1.430 + .012 * math.cos(a), .006 + R * math.cos(a)), (math.sin(a), 0, math.cos(a)), .0075, 'over', glow(MAGENTA if i % 2 else ICE), 'head', h=.6, sides=10)
    stud('testa', (0, 1.440, .264), (0, .1, 1), .025, 'over', glow(VIOLET, lambda s: smooth(.026, .004, np.hypot(s.x, s.y - 1.440))), 'head', h=.8, sides=6)

    # Anel de poeira: fita larga com faixas, clara por dentro e rosa por fora.
    def dust(s):
        q = s.v
        col = np.where((q < .5)[:, None], mix(rgb(ICE), rgb('#c79bff'), (q * 2)[:, None]), mix(rgb('#c79bff'), rgb(MAGENTA), (q * 2 - 1)[:, None]))
        gap = smooth(.06, .02, np.abs(q - .62)) + .5 * smooth(.05, .02, np.abs(q - .28))
        grain = .8 + .35 * np.sin(s.u * TAU * 40 + q * 30) * np.sin(q * 60)
        return blend(col * grain[:, None], rgb('#3a1c7a'), .8 * np.clip(gap, 0, 1)), np.full(len(q), 1.85)
    inner, outer = orbit(.338, 25, 9, up=.030), orbit(.398, 25, 9, up=.030)  # na frente passa por cima do diadema
    for flip in (1, -1):
        def ribbon(u, v, flip=flip):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            a = u * TAU * flip
            P = mix(inner(a), outer(a), v[..., None]) + (0, .0018 * flip, 0)
            return tuple(np.moveaxis(P, -1, 0))
        grid('anel-poeira', ribbon, 84, 3, 'over', dust, 'head', sharp=85, dense=.9)
    thin = orbit(.430, -31, -7, up=.030)  # e este, por baixo do queixo
    tube('anel-fino', thin(np.linspace(0, TAU, 73)), .0046, 'over', glow('#ffd9f4'), 'head', sides=6, sharp=85)
    # Planetas: um com anel próprio, um azul e uma lua cor de pêssego.
    mid = orbit(.368, 25, 9, up=.030)
    p = mid(1.02)
    stripes_ = lambda s, col: blend(blend(col, rgb('#ffe2bd'), .7 * (np.sin((s.y - p[1]) * 190) > .3)), rgb('#b5563f'), .6 * (np.sin((s.y - p[1]) * 190 + 2.6) > .72))
    ball('planeta', p, .046, solid(PEACH, stripes_, gloss=.7), seg=26, rings=14)
    u = np.linspace(0, TAU, 33)
    trim('planeta-anel', np.stack([p[0] + .072 * np.sin(u), p[1] + .018 * np.sin(u + .5), p[2] + .070 * np.cos(u)], 1), np.tile([-.15, 1., .1], (33, 1)), .020, .004, 'over', glow('#ffe9c2'), 'head')
    q = thin(-2.0)
    ball('planeta-azul', q, .030, solid('#2f8dff', lambda s, col: blend(col, rgb('#e9fbff'), smooth(.1, .5, np.sin(s.p[:, 0] * 90 + np.sin(s.p[:, 1] * 120)) * np.cos(s.p[:, 1] * 100))), gloss=.8), seg=20, rings=11)
    ball('lua', mid(-2.25), .021, solid('#d9c9ff', gloss=.6), seg=16, rings=9)
    ball('cometa', thin(1.75), .012, glow('#ffffff'), seg=10, rings=6)
    tube('cometa-cauda', thin(np.linspace(1.75, 1.15, 12)), lambda t: .0105 * (1 - t) + .0012, 'over', glow(ICE), 'head', sides=7)


# ---------- Tronco ----------
def body(who):
    f, lady = Figure(who), who == 'f'
    f.neck()
    low = .705 if lady else .690
    f.wrap('corpo', SKY, low, 1.052 if lady else 1.076, .010 if lady else .013, rows=14, cols=48, **cosmos)
    if lady:
        edge = lambda d: .985 + .040 * np.cos(np.radians(2 * d)) ** 2
        f.wrap('colo', pano('#1a0f3d', lambda s, col: blend(col, rgb('#8f6bff'), .4 * smooth(.2, .8, np.sin(s.x * 260) * np.sin(s.y * 260))), weave=.3, shine=.2), .960, 1.078, .0055, rows=5, cols=40)
        f.strap('decote', [(-180, 1.034), (-110, 1.030), (-52, 1.018), (0, .972), (52, 1.018), (110, 1.030), (180, 1.034)], .014, .008, ROSE, .016, 60)
    f.high_collar(solid('#1a0f3d', shine=.3), 1.066, .030, .071, edge=ROSE)
    for k in (1, -1):  # filigrana que abraça a cintura e sobe até o ombro
        f.strap('filigrana', [(0, .800), (26 * k, .840), (50 * k, .915), (58 * k, .990), (64 * k, 1.040)], .010, .007, ROSE, .018, 34)
        f.strap('filigrana', [(0, .800), (40 * k, .790), (88 * k, .830), (110 * k, .910)], .008, .006, ROSE, .018, 30)
        for th, y in ((26, .840), (50, .915), (58, .990)): stud('filigrana-luz', *f.spot(th * k, y, .026), .0075, 'body', LIGHT, 'plush', h=.6, sides=10)
    f.belt(.762, .019, ROSE, .020)
    black_hole(f)
    shoulders()
    # Mangas de céu, com a boca em ponta e a luva clara.
    sleeve = f.sleeves(SKY, [(.10, .068), (.17, .066), (.25, .058), (.33, .054), (.40, .049)], end=.400, root=.080, cols=22, **cosmos)
    cuffs('canhao', [(.338, .070), (.372, .060), (.428, .049)], .338, .426, SILVER, rows=4, trims=(ROSE, .012, .006))
    mirrored(lambda: torus('canhao-luz', (.382, AY, 0), .0595, (.0050, .0042), glow(MAGENTA), 'body', [['LowerArmL', 1]], axis='x', n=26, sides=6))
    hands(.415, solid('#e9e2ff', shine=.3, gloss=.6), .005, 'luva')
    mantle(lady)


def black_hole(f):
    """Buraco negro: esfera escura, o disco de luz inclinado e o halo que dá a volta por cima."""
    c, n = f.spot(0, .935, .030)
    ball('buraco', c, (.026, .026, .020), solid('#05020c', gloss=.9), 'body', 'chest', seg=22, rings=12)

    def fire(s):
        t = np.clip(s.v, 0, 1)
        col = np.where((t < .5)[:, None], mix(rgb('#ffffff'), rgb('#ffd27a'), (t * 2)[:, None]), mix(rgb('#ffd27a'), rgb(MAGENTA), (t * 2 - 1)[:, None]))
        return col * (.82 + .25 * np.sin(s.u * TAU * 9 + t * 8))[:, None], np.full(len(t), 2.0)
    for flip in (1, -1):
        def disc(u, v, flip=flip):
            u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
            a, r = u * TAU * flip, mix(.030, .058, v)
            x, d = r * np.sin(a), r * np.cos(a)
            return c[0] + x, c[1] - d * .30 + x * .16 + .0012 * flip, c[2] + d * .62 + .010
        grid('disco', disc, 44, 3, 'body', fire, 'chest', sharp=85, dense=1.4)
    t = np.linspace(-1.75, 1.75, 26)
    tube('halo', np.stack([c[0] + .031 * np.sin(t), c[1] + .031 * np.cos(t), c[2] + .012 + 0 * t], 1), .0040, 'body', glow('#ffe7b8'), 'chest', sides=6, up=(0, 0, 1))


def shoulders():
    """Ombreiras: meia-lua de ouro rosado com leque de cristais."""
    w = [['ShoulderL', .35], ['UpperArmL', .65]]

    def side():
        def shell(u, v):
            a, x = mix(-2.0, 2.0, u), mix(.094, .212, v)
            r = np.interp(v, [0, .3, .7, 1], [.074, .096, .098, .084])
            return x, AY + .004 + r * np.cos(a), r * 1.02 * np.sin(a)
        grid('ombreira', shell, 24, 7, 'body', SILVER, w, closed=False, solid=.008)
        border('ombreira-friso', shell, .013, .007, ROSE, .03, 7, 24, weight=w, top=True)
        for i, (z, long, tone) in enumerate(((-.056, .078, '#c79bff'), (-.028, .104, ICE), (0, .128, '#ffffff'), (.028, .104, '#ff9ff0'), (.056, .078, '#c79bff'))):
            y = AY + .004 + math.sqrt(max(.094 ** 2 - z * z, 0))
            crystal('cristal', (.152, y - .012, z), (.152 + long * .42, y + long, z * 1.7), .0150, 'body', w, tone)
        stud('ombreira-estrela', (.150, AY + .010, .100), (.1, .1, 1), .020, 'body', LIGHT, w, h=.5, sides=5)
    mirrored(side)


def mantle(lady):
    """Manto de céu até o chão, com a barra acesa e estrelas na ponta."""
    fn = cape('manto', DARK_SKY, .085, 1.046, 78 if lady else 72, 1.10, 13, rows=18, cols=46, solid=.012, kind='cosmos', dense=.4, inner=.8)
    border('manto-luz', fn, .012, .007, glow('#ff8fe6', lambda s: .35 * np.ones(len(s.x))), .012, 18, 60, weight='mantle', sway=1)
    a = np.linspace(math.radians(42), math.radians(318), 30)
    tube('manto-gola', np.stack([.130 * np.sin(a), 1.056 - .012 * np.cos(a), .108 * np.cos(a) - .004], 1), lambda t: (.021 + .003 * math.sin(t * 21), .016), 'body', DARK_SKY, 'chest', sides=10, kind='cosmos')
    for k in (1, -1): star((k * .098, 1.052, .094), .030, 'body', 'chest', (.4 * k, .15, 1), ROSE)
    tube('manto-corrente', [(-.090, 1.046, .100), (-.045, 1.018, .124), (0, 1.010, .128), (.045, 1.018, .124), (.090, 1.046, .100)], .0055, 'body', ROSE, 'chest', sides=7)


# ---------- Da cintura para baixo ----------
def below(who):
    if who == 'f':
        trousers(pano('#1a0f3d', weave=.3), y0=.50, rows=4, hip=-.002)
        mirrored(lambda: grid('meia', leg_at(lambda y: BARE_R(y) + .002, .072, .55), 18, 8, 'legs', solid('#e9e2ff', shine=.2), 'leg'))
        gown = skirt('vestido', SKY, [(.105, .345), (.30, .268), (.52, .196), (.66, .160), (.748, .139)], .110, .748, waves=(11, .017), cols=88, rows=14, solid=.012, kind='cosmos', dense=.45)
        hoop('vestido-luz', gown, .022, .013, .008, glow('#ff8fe6', lambda s: .35 * np.ones(len(s.x))), 110, part='legs', weight='skirt', sway=1)
        # Pétalas de prata por cima, presas na cintura.
        W = curve([(.36, .268), (.52, .212), (.66, .176), (.752, .150)])
        for i in range(7):
            mid = (i + .5) * TAU / 7 + .0

            def petal(u, v, mid=mid):
                u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
                t = 2 * u - 1
                y = mix(.400 + .165 * np.abs(t) ** 1.8, .752, v)
                a = mid + t * .425 * (.62 + .38 * np.sin(np.clip(v, 0, 1) * math.pi * .5 + .2))
                r = W(y) + .012
                return r * np.sin(a), y, r * .94 * np.cos(a)
            grid('petala', petal, 10, 7, 'legs', solid('#d9d2ff', seam(lambda s: np.abs(s.u - .5) * .1, 0, .004), shine=.55, gloss=.7), 'skirt', closed=False, solid=.007, sway=1, dup='petala')
            border('petala-friso', petal, .009, .005, ROSE, .04, 7, 12, part='legs', weight='skirt', sway=1)
    else:
        trousers(DARK_SKY, [(.09, .052), (.16, .058), (.24, .064), (.35, .067), (.5, .073), (.60, .073), (.66, .065)], y0=.12, hip=.006, rows=11, cols=24, kind='cosmos', dense=.45)
        mirrored(lambda: tube('perna-friso', [(.0805 + r * math.sin(1.35), y, r * math.cos(1.35)) for y, r in ((.62, .078), (.50, .0785), (.40, .074), (.30, .071))], .0052, 'legs', ROSE, 'leg', sides=7))
        W = curve([(.30, .236), (.50, .194), (.66, .164), (.752, .148)])

        def tails(u, v):
            """Abas da casaca: abertas na frente, compridas atrás."""
            u, v = np.asarray(u, float), np.asarray(v, float)
            a = mix(math.radians(42), math.radians(318), u)
            y = mix(.300 + .210 * np.maximum(np.cos(a * .5) ** 2, 0) ** .8, .752, v)
            return (W(y) + .010 * np.cos(a * 9) * (1 - v)) * np.sin(a), y, (W(y) * .94 + .010 * np.cos(a * 9) * (1 - v)) * np.cos(a)
        grid('casaca', tails, 56, 9, 'legs', SKY, 'skirt', closed=False, solid=.011, sway=1, kind='cosmos', dense=.45)
        border('casaca-friso', tails, .014, .007, ROSE, .015, 12, 46, part='legs', weight='skirt', sway=1)


def feet(who):
    lady = who == 'f'

    def side():
        grid('bota', shoe_at(.002), 22, 0, 'feet', SILVER, 'foot', vs=SHOE_V)
        sole(glow(VIOLET, k=.9), .005, .016)
        R = curve([(.05, .051), (.10, .053), (.18, .064), (.27, .071), (.34, .075)])
        top = .165 if lady else .315

        def shaft(u, v):
            a = np.asarray(u, float) * TAU
            return leg_at(R, 0, 1)(u, mix(.055, top - .030 + .042 * np.maximum(np.cos(a), 0) ** 1.6, v))
        grid('cano', shaft, 26, 7, 'feet', SILVER, 'boot', lip=(0, .006), lip_depth=.016)
        P, N = along(shaft, np.linspace(0, 1, 34, endpoint=False), np.full(34, .97))
        trim('cano-friso', P, N, .013, .006, 'feet', ROSE, 'boot')
        for i in range(2):  # asinha de cristal no calcanhar
            crystal('asa', (.118, .110 + .030 * i, -.052), (.165, .165 + .046 * i, -.135), .0115, 'feet', 'boot', ICE if i else '#ff9ff0')
        stud('bota-luz', (.0815, .100, .062), (0, 1, .35), .014, 'feet', LIGHT, 'foot', h=.5, sides=5)
    mirrored(side)
