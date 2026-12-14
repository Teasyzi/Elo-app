# Cyberpunk: roupa de rua do futuro. Óculos de faixa furta-cor com a leitura acesa, implante na têmpora, jaqueta curta de gola
# alta com a beirada de neon, colete com fivelas, um braço de metal, calça de bolsos com tiras e botas de plataforma.
import math

import numpy as np

import elo_kit
from elo_kit import TAU, along, block, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from gear_kit import HEAD, Shell, back, band, both, chrome, front, glass, glow, hose, letters, seam, solid, to, torus
from plush_kit import AY, ball
from wear_kit import SHOE_V, Figure, apart, border, couro, cuffs, hands, leg_at, pano, shoe_at, skull, trousers

INK, COAL, YELLOW, PINK, CYAN, STEEL = '#1c1d27', '#34364a', '#ffe11f', '#ff2fa0', '#1fe9ff', '#aeb8c8'


def right_only(make):
    """Modela o lado esquerdo, espelha e guarda só o direito."""
    start = len(elo_kit.PIECES)
    mirrored(make)
    n = (len(elo_kit.PIECES) - start) // 2
    for p in elo_kit.PIECES[start + n:]:
        p['twin'] = None
    del elo_kit.PIECES[start:start + n]


def build():
    apart('over'); face()
    apart('body'); jacket(); arm(); harness()
    apart('legs'); cargo()
    apart('feet'); platform()


# ---------- Rosto ----------
def face():
    """Faixa de vidro que abraça os olhos, com a moldura de neon em cima e os módulos nas têmporas."""
    band_ = Shell((.256, .238, .236, .238, .246), n=2.2)
    low, high = (lambda a: -19.5 + 9 * (np.abs(a) / 74) ** 2.2), (lambda a: 4.0 + 1.5 * (np.abs(a) / 74) ** 2)
    edge = lambda el: (lambda a, g: band_.facing(a, el(a), g))
    glass('visor', lambda u, v: band_.out(to(mix(-76, 76, u), mix(low(mix(-76, 76, np.asarray(u))), high(mix(-76, 76, np.asarray(u))), v)), .002), 44, 8, '#ff2a9a', .30, 1.7, closed=False)
    a = np.linspace(-77, 77, 50)
    P, N = edge(high)(a, .004)
    trim('visor-alto', P, N, .020, .010, 'over', solid(INK, shine=.35), 'head', closed=False)
    P, N = edge(lambda q: high(q) + .0)(a[3:-3], .0125)
    trim('visor-neon', P, N, .0062, .004, 'over', glow(CYAN, lambda s: .25 * np.ones(len(s.x))), 'head', closed=False)
    P, N = edge(low)(a, .003)
    trim('visor-baixo', P, N, .009, .006, 'over', solid(INK, shine=.35), 'head', closed=False)
    for k in (1, -1):
        p, n = band_.facing(k * 82, -7, .004)
        block('modulo', p, (.026, .072, .090), 'over', solid(COAL, both(seam(lambda s: s.y, 1.262), seam(lambda s: s.y, 1.290)), shine=.35), 'head')
        stud('modulo-disco', p + (k * .013, -.004, -.006), (k, 0, 0), .026, 'over', chrome(), 'head', h=.35, sides=22)
        stud('modulo-luz', p + (k * .021, -.004, -.006), (k, 0, 0), .015, 'over', glow(PINK, lambda s: .4 * np.ones(len(s.x))), 'head', h=.4, sides=18)
        hose('cabo', [p + (k * .006, -.034, -.030), (k * .205, 1.160, -.080), (k * .120, 1.105, -.110)], .0075, solid(INK), 'over', 'head', sides=7)
    p, n = band_.facing(82, -7, .004)
    tube('antena', [p + (.012, .030, -.020), p + (.020, .120, -.044), p + (.022, .190, -.066)], lambda t: .0075 - .0035 * t, 'over', chrome(), 'head', sides=8)
    ball('antena-luz', p + (.022, .198, -.069), .0115, glow(PINK))
    # Circuito aceso na bochecha direita.
    for pts in ([(-34, -27), (-44, -27), (-50, -34), (-62, -34)], [(-38, -32), (-44, -38), (-56, -41)]):
        Q = np.array(pts, float)
        t = np.linspace(0, 1, 14)
        run = np.linspace(0, 1, len(Q))
        P, N = skull(np.interp(t, run, Q[:, 0]), np.interp(t, run, Q[:, 1]), .0025)
        trim('circuito', P, N, .0048, .0022, 'over', glow(CYAN), 'head', closed=False)
        stud('circuito-ponto', P[0], N[0], .0052, 'over', glow(CYAN), 'head', h=.4, sides=8)


# ---------- Jaqueta ----------
def jacket():
    f = Figure('m')
    f.neck()
    inner = lambda s, col: blend(blend(col, col * .5, .6 * (np.abs(np.sin(s.y * 210)) < .22)), rgb(PINK), smooth(.0030, .0018, np.abs(np.abs(s.x) - .030)) * front(s) * (s.y < .99))
    f.wrap('segunda-pele', pano(COAL, inner, weave=.8, depth=.2), .700, 1.084, .0045, rows=12, cols=40)

    def marks(s, col):
        a = np.degrees(np.abs(np.arctan2(s.x, s.z)))
        col = np.where(((s.y > .985) & (a > 40))[:, None], rgb(YELLOW), col)
        col = np.where((np.abs(s.y - .985) < .004)[:, None] & (a > 40)[:, None], rgb(INK), col)
        stripe = ((s.x * 1.0 + s.y) / .030) % 1 < .5  # faixa de perigo na barra das costas
        low = (np.abs(s.y - .842) < .013) & (a > 120)
        col = np.where(low[:, None], np.where(stripe[:, None], rgb(YELLOW), rgb(INK)), col)
        return blend(col, col * .45, .6 * smooth(.0028, .0010, np.abs(a - 88) * .002))
    G = lambda y: .024 + .020 * np.sin(np.clip((y - .80) / .25, 0, 1) * math.pi) + .006 * smooth(.85, .80, y)
    leather = couro(INK, marks=marks, shine=.30, worn=.35)

    def lit(s):
        col, m = leather(s)
        x, y = -s.x, s.y - .920
        on = letters('ELO', x, y, .050, 0, .5) * back(s)
        frame = smooth(.0032, .0018, np.abs(np.maximum(np.abs(x) / .086, np.abs(y) / .044) - 1) * .05) * back(s)
        return blend(blend(col, rgb(CYAN), on), rgb(PINK), frame), np.where(np.maximum(on, frame) > .4, 2.0, m)
    coat = f.wrap('jaqueta', lit, .812, lambda d: 1.066 - .016 * np.exp(-((np.abs(d) - 92) / 26) ** 2), G, gap=lambda y: 17 + 16 * smooth(.92, 1.05, y) - 6 * smooth(.86, .81, y), rows=14, cols=54, solid=.011, dense=1.2)
    border('jaqueta-neon', coat, .0075, .005, glow(PINK), .012, 16, 44)
    for k in (1, -1):
        f.strap('bolso', [(32 * k, .872), (58 * k, .892)], .015, .007, chrome(), .046)
        f.strap('ombro', [(66 * k, 1.040), (92 * k, 1.052), (118 * k, 1.040)], .050, .012, couro(COAL, shine=.3), .036)
    # Gola alta que fecha em volta do queixo, acesa por dentro.
    def collar(u, v, g=0):
        a = mix(math.radians(24), math.radians(336), u)
        y = mix(1.046, 1.172 - .020 * np.cos(a), v)
        r = .098 + .044 * np.asarray(v) ** 1.3 + g
        return r * 1.06 * np.sin(a), y, r * np.cos(a) - .004
    grid('gola', collar, 36, 6, 'body', couro(INK, marks=band(lambda s: s.v, .5, .06, YELLOW), shine=.3), 'chest', closed=False, solid=.012)
    grid('gola-forro', lambda u, v: collar(1 - np.asarray(u), v, -.0135), 36, 3, 'body', glow('#c01f8a', k=.55), 'chest', closed=False)
    border('gola-neon', collar, .0085, .006, glow(PINK), .02, 10, 4, weight='chest', top=True)

    # Manga direita: a mesma jaqueta, com as faixas.
    def sleeve(s, col):
        x = np.abs(s.x)
        col = np.where((x < .190)[:, None], rgb(YELLOW), col)
        col = np.where((np.abs(x - .194) < .0045)[:, None], rgb(COAL), col)
        col = np.where((np.abs(x - .345) < .014)[:, None], np.where(((((s.z + x) / .022) % 1) < .5)[:, None], rgb(YELLOW), rgb(INK)), col)
        return col
    R = curve([(.10, .080), (.17, .078), (.25, .068), (.33, .064), (.40, .057)])
    right_only(lambda: f.sleeves(couro(INK, marks=sleeve, shine=.30, worn=.35), lambda q: R(q) + .0022 * np.sin(q * 160) * smooth(.24, .30, q), end=.404, root=.088, mirror=False, cols=22, vs=[0, .06, .13, .20, .3, .42, .54, .64, .74, .83, .91, 1]))
    right_only(lambda: torus('manga-neon', (.236, AY, 0), .0715, (.0050, .0042), glow(CYAN), 'body', 'arm', axis='x', n=26, sides=6))
    from wear_kit import arm_at, HAND

    def glove():
        fn = arm_at(.398, .0045)
        grid('luva', fn, 20, 0, 'body', couro(COAL, marks=seam(lambda s: np.abs(s.x), .505), shine=.2), 'arm', vs=[0, .16, .3, .44, .56, .67, .77, .85, .92, .97, 1])
        tube('polegar', np.array([(.452, .993, .026), (.470, .989, .046), (.489, .986, .061), (.505, .985, .070), (.516, .985, .074)]), lambda t: (.0225 - .005 * t if t < .99 else .007), 'body', couro(COAL, shine=.2), HAND)
    right_only(glove)
    f.sleeves(couro(INK, marks=lambda s, col: np.where((np.abs(s.x) < .190)[:, None], rgb(YELLOW), col), shine=.3), [(.10, .080), (.165, .079), (.205, .072)], end=.206, root=.088, name='manga-curta', mirror=False, cols=22)


def arm():
    """Braço esquerdo de metal: pistões, juntas escuras e a luz correndo por dentro."""
    up, low, wrist = [['UpperArmL', 1]], [['LowerArmL', 1]], [['WristL', 1]]
    x = lambda s: np.abs(s.x)
    metal = lambda marks=None: chrome('#c3ccd9', '#3f4860', bands=marks)
    at = lambda R, a, b: (lambda u, v: (mix(a, b, v), AY + R(mix(a, b, v)) * np.cos(u * TAU), R(mix(a, b, v)) * np.sin(u * TAU)))
    torus('braco-neon', (.208, AY, 0), .0715, (.0060, .0048), glow(PINK), 'body', 'arm', axis='x', n=28, sides=6)
    grid('braco-miolo', at(lambda q: .036 + .0035 * np.cos(q / .012 * TAU), .200, .440), 14, 60, 'body', solid('#12131b', shine=.3), 'arm')
    grid('braco-alto', at(curve([(.206, .060), (.225, .062), (.252, .056)]), .206, .252), 24, 4, 'body', metal(seam(x, .229)), up, lip=(.008, .008))
    ball('cotovelo', (.276, AY, 0), (.030, .047, .047), solid('#20222e', shine=.4), 'body', [['UpperArmL', .5], ['LowerArmL', .5]], seg=22, rings=11)
    for z in (1, -1):
        stud('cotovelo-disco', (.276, AY, z * .044), (0, 0, z), .026, 'body', metal(), [['UpperArmL', .5], ['LowerArmL', .5]], h=.4, sides=20)
        stud('cotovelo-luz', (.276, AY, z * .053), (0, 0, z), .013, 'body', glow(CYAN), [['UpperArmL', .5], ['LowerArmL', .5]], h=.4, sides=14)
    R = curve([(.298, .046), (.318, .056), (.355, .057), (.395, .050), (.412, .044)])
    plates = both(seam(x, .338), seam(x, .380), seam(lambda s: np.arctan2(s.z, s.y - AY), 1.1, .035), seam(lambda s: np.arctan2(s.z, s.y - AY), -1.1, .035))
    grid('antebraco', at(R, .298, .412), 26, 8, 'body', metal(plates), low, lip=(.008, .008))
    for z in (-.020, .020): tube('pistao', [(.306, AY + .056, z), (.350, AY + .064, z), (.398, AY + .054, z)], .0072, 'body', solid(YELLOW, shine=.2), low, sides=8)
    P = np.array([(.304, AY + .030, .050), (.345, AY + .026, .0565), (.404, AY + .022, .046)])
    tube('antebraco-luz', P, .0046, 'body', glow(CYAN), low, sides=6)
    torus('pulso', (.428, AY, 0), .038, (.012, .012), solid('#20222e', shine=.4), 'body', wrist, axis='x', n=24)
    from wear_kit import arm_at
    joints = lambda s, col: blend(blend(col, rgb('#171821'), np.maximum.reduce([smooth(.0042, .0024, np.abs(np.abs(s.x) - q)) for q in (.478, .512, .540)])), rgb('#171821'), smooth(.0034, .0016, np.minimum(np.abs(s.z - .004), np.minimum(np.abs(s.z - .024), np.abs(s.z + .018)))) * (np.abs(s.x) > .512))
    grid('mao-metal', arm_at(.432, .004), 20, 0, 'body', metal(joints), wrist, vs=[0, .12, .25, .38, .5, .62, .72, .81, .88, .94, .98, 1])
    tube('polegar-metal', np.array([(.452, .993, .026), (.470, .989, .046), (.489, .986, .061), (.505, .985, .070), (.516, .985, .074)]), lambda t: (.0215 - .005 * t if t < .99 else .007), 'body', metal(), wrist)
    stud('mao-luz', (.470, AY + .041, .002), (0, 1, 0), .014, 'body', glow(PINK), wrist, h=.4, sides=16)


def harness():
    f = Figure('m')
    web = pano('#12131b', weave=1.8)
    f.belt(.770, .021, web, .020)
    f.buckle(.770, .032, .022, chrome(), .026)
    f.strap('tira', [(-70, .780), (-30, .835), (-4, .905), (16, .985)], .026, .008, web, .012)
    for th, y in ((-30, .835), (4, .930)):
        p, n = f.spot(th, y, .022)
        block('engate', p, (.034, .028, .012), 'body', solid(YELLOW), 'chest')
    for th in (64, 92, -76):
        p, n = f.spot(th, .752, .046)
        block('bolsa', p, (.056, .066, .040), 'body', pano(COAL, both(seam(lambda s: s.y, .764), band(lambda s: s.y, .742, .003, YELLOW)), weave=1.6), 'spine')
    p, n = f.spot(38, .770, .030)
    block('celula', p, (.026, .040, .018), 'body', solid(INK, shine=.3), 'spine')
    block('celula-luz', p + n * .009, (.014, .028, .008), 'body', glow('#8dff4f'), 'spine')


# ---------- Pernas ----------
def cargo():
    def marks(s, col):
        a = np.arctan2(np.abs(s.x) - .079, s.z)
        knee = (np.abs(s.y - .350) < .052) & (s.z > 0) & (np.abs(np.abs(s.x) - .079) < .048)
        col = np.where(knee[:, None], rgb(INK), col)
        col = blend(col, rgb('#5a5e78'), .8 * smooth(.25, .08, np.abs(np.sin(s.y * 165))) * knee)
        return blend(col, col * .45, .6 * smooth(.05, .02, np.abs(a - math.pi / 2)))
    R = curve([(.12, .058), (.19, .070), (.28, .077), (.36, .078), (.5, .083), (.60, .080), (.66, .068)])
    trousers(pano(COAL, marks, weave=1.5, depth=.45), lambda q: R(q) + .003 * np.sin(q * 105) * smooth(.34, .20, q), y0=.160, hip=.014, rows=15, cols=26)

    def side():
        block('bolso-perna', (.158, .480, .006), (.026, .098, .086), 'legs', pano('#3c3f55', both(seam(lambda s: s.y, .508), band(lambda s: s.y, .505, .0026, PINK)), weave=1.5), [['UpperLegL', 1]], axis=1)
        for y, tone in ((.560, INK), (.415, INK)):
            P, N = along(leg_at(lambda q: R(q) + .003, y - .01, y + .01), np.linspace(0, 1, 28, endpoint=False), np.full(28, .5))
            trim('perna-tira', P, N, .018, .006, 'legs', pano(tone, weave=1.8), [['UpperLegL', 1]])
        block('perna-fivela', (.079, .560, .0905), (.028, .024, .010), 'legs', solid(YELLOW), [['UpperLegL', 1]])
    mirrored(side)
    mirrored(lambda: tube('perna-neon', [(.081 + .0845 * math.sin(a), y, .0845 * math.cos(a)) for a, y in ((1.25, .60), (1.25, .50), (1.1, .40), (1.1, .30), (1.2, .20))], .0042, 'legs', glow(CYAN), 'leg', sides=6))


def platform():
    """Bota de plataforma, com a sola de neon e três fivelas."""
    hide = couro(INK, marks=seam(lambda s: s.y, .205), shine=.32, worn=.4)

    def side():
        grid('bota', shoe_at(.006, 1.02), 22, 0, 'feet', hide, 'foot', vs=SHOE_V)
        R = curve([(.05, .056), (.11, .060), (.19, .076), (.262, .082)])
        shaft = leg_at(R, .060, .262)
        grid('cano', shaft, 24, 7, 'feet', hide, 'boot', lip=(0, .009), lip_depth=.016)

        def slab(u, v, low, high, g):
            x, y, z = shoe_at(g)(u, v)
            return x, np.where(np.cos(np.asarray(u) * TAU) > 0, high, low), z
        for name, low, high, g, p in (('sola', 0, .018, .013, solid('#12131b', lambda s, col: blend(col, rgb(COAL), (np.abs(np.sin(s.z * 170)) < .35)))), ('sola-neon', .016, .026, .0115, glow(PINK)), ('sola-alta', .024, .042, .014, solid(INK, shine=.2))):
            grid(name, lambda u, v, low=low, high=high, g=g: slab(u, v, low, high, g), 24, 0, 'feet', p, 'foot', vs=SHOE_V)
        for y in (.135, .180, .228):
            P, N = along(shaft, np.linspace(0, 1, 26, endpoint=False), np.full(26, (y - .060) / .202))
            trim('fivela-tira', P, N, .018, .007, 'feet', couro(COAL, shine=.3), 'boot')
            block('fivela', (.0815, y, float(R(y)) * 1.04 + .008), (.030, .024, .010), 'feet', chrome(), 'boot')
        stud('bico', (.0885, .058, .128), (0, .5, 1), .030, 'feet', chrome('#c3ccd9', '#3f4860'), 'foot', h=.5, sides=20)
    mirrored(side)
