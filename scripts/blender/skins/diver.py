# Mergulhador: capuz de neoprene, máscara de duas lentes com a saia de silicone, regulador na boca, colete equilibrador com
# mangueiras e manômetro, cinto de lastro, cilindro nas costas e nadadeiras.
import math

import numpy as np

from elo_kit import TAU, block, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from gear_kit import Opening, Shell, band, both, chrome, fin_shoe, front, glass, glow, hose, letters, polar, rim, seam, solid, torus
from plush_kit import AY, ball
from wear_kit import Figure, apart, cuffs, hands, leg_at, pano, skull, trousers

BLACK, BLUE, YELLOW, AQUA, STEEL, INK = '#272d38', '#1c5fae', '#ffd31a', '#35d0dc', '#b9c3cf', '#171b23'


def rubber(base=BLACK, marks=None): return solid(base, marks, gloss=.45)


def build():
    apart('over'); head()
    apart('body'); wetsuit(); vest(); tank(); gauges()
    apart('legs'); legs()
    apart('feet')
    ribs = lambda s, col: blend(blend(col, col * .55, .7 * smooth(.16, .05, np.abs(((s.u * 7) % 1) - .5)) * (s.v > .12)), rgb(BLACK), smooth(.10, .04, np.abs(s.u - .5)) * .9 * (s.v > .10))
    fin_shoe(rubber(), solid(YELLOW, ribs, gloss=.4))
    shaft = leg_at(curve([(.05, .050), (.10, .051), (.165, .058)]), .055, .165)
    mirrored(lambda: grid('botinha', shaft, 20, 4, 'feet', rubber('#2a303a', band(lambda s: s.y, .146, .006, YELLOW)), 'boot', lip=(0, .005)))


# ---------- Cabeça ----------
def head():
    cap, face = Shell((.246, .237, .222, .224, .240), n=2.02), Opening(-12, 29, 33, 46, 2.3)
    hood = face.shell(cap)

    def marks(s, col):
        az, el = polar(s.p)
        col = blend(col, col * .4, .8 * smooth(.0024, .0008, np.abs(s.x)) * (s.y > 1.30) + .8 * smooth(1.2, .4, np.abs(np.abs(az) - 78)))
        return blend(col, rgb(YELLOW), smooth(1.7, 1.2, np.abs(np.abs(az) - 100)) * (el < 44) * (el > -60))
    grid('capuz', hood, 50, 0, 'over', rubber(BLACK, marks), 'head', vs=[0, .04, .11, .21, .33, .47, .62, .8, 1], lip=(.011, 0), lip_depth=.022)
    rim('capuz-borda', hood, .013, .006, rubber('#2d333e'), .015, 56)
    grid('capuz-pescoco', lambda u, v: (mix(.128, .104, v) * np.sin(u * TAU), mix(1.028, 1.125, v), mix(.118, .094, v) * np.cos(u * TAU) + .004), 30, 4, 'over', rubber(), 'neck', lip=(.004, 0))
    # Máscara: a saia de silicone fecha em volta dos olhos e do nariz, o aro amarelo segura as duas lentes.
    plate = lambda az, el, g: np.asarray(skull(az, el, g)[0])
    xyz = lambda P: tuple(np.moveaxis(P, -1, 0))

    def outline(a, grow=0):
        """Contorno da máscara em graus (az, el): dois lóbulos que sobem no meio, por cima do nariz."""
        c, q = np.cos(a), np.sin(a)
        r = ((np.abs(q) / (39 + grow)) ** 3 + (np.abs(c) / np.where(c > 0, 17.5 + grow, 20 + grow)) ** 3) ** (-1 / 3)
        x, y = q * r, c * r
        return x, y - 9.5 + np.where(c > 0, -1.6 * np.exp(-(x / 7) ** 2), 4.5 * np.exp(-((np.abs(x) - 17) / 8) ** 2))

    def skirt(u, v):
        az, el = outline(np.asarray(u) * TAU, mix(5.0, -1.5, v))
        return xyz(plate(az, el, mix(.004, .040, np.asarray(v) ** .8)))
    grid('saia-mascara', skirt, 56, 5, 'over', rubber(INK), 'head', lip=(.004, 0))

    def frame(u, v):
        az, el = outline(np.asarray(u) * TAU, mix(.6, -4.6, v))
        return xyz(plate(az, el, .040 + .014 * np.sin(np.clip(v, 0, 1) * math.pi)))
    grid('aro-mascara', frame, 60, 4, 'over', solid(YELLOW, gloss=.5), 'head', solid=.006, inner=.6)
    tube('ponte', [plate(0, 7.0, .050), plate(0, -2, .056), plate(0, -12, .054)], (.0115, .015), 'over', solid(YELLOW, gloss=.5), 'head', sides=8, up=(0, 0, 1))
    ball('nariz', plate(0, -22, .030), (.026, .024, .026), rubber(INK))
    for k in (1, -1):
        def lens(u, v, k=k):
            a, r = -np.asarray(u) * TAU, 1 - np.asarray(v) * .995
            return xyz(plate(k * 20.5 + 15.6 * np.sin(a) * r, -9 + 13.6 * np.cos(a) * r, .044))
        glass(f'lente{k}', lens, 30, 4, '#4fc3e0', .30, 1.2)
        block('fivela', cap.at(k * 66, -4, .006), (.018, .040, .040), 'over', solid(YELLOW), 'head')
    a = np.linspace(50, 310, 42)  # tira da máscara em volta do capuz
    for name, n, g, w, h, p in (('tira', 0, .003, .030, .006, rubber(INK)), ('tira-friso', 8, .008, .006, .003, solid(YELLOW))):
        b = a[n:len(a) - n]
        P, N = cap.facing(b, -2 + 5 * np.cos(np.radians(b - 180)), g)
        trim(name, P, N, w, h, 'over', p, 'head', closed=False)
    # Segundo estágio do regulador na boca, com o botão de purga e os dois escapes de bolha.
    c = plate(0, -33, .048)
    disc = lambda s, col: blend(col, rgb(BLACK), (np.abs(((np.hypot(s.x - c[0], s.y - c[1]) / .0085) % 1) - .5) < .16) | (np.hypot(s.x - c[0], s.y - c[1]) < .008))
    ball('bocal', c + (0, .002, -.030), (.030, .020, .034), rubber(INK))
    for name, dz, r, p, h in (('regulador', -.004, .050, solid(BLACK, shine=.2), .50), ('regulador-aro', .020, .040, chrome(), .16), ('regulador-tampa', .024, .034, solid(YELLOW, disc), .28)):
        stud(name, c + (0, 0, dz), (0, -.12, 1), r, 'over', p, 'head', h=h, sides=26)
    for k in (1, -1): tube('escape', [c + (k * .020, -.034, .002), c + (k * .042, -.047, -.004), c + (k * .060, -.050, -.016)], lambda t: (.013 - .004 * t, .010), 'over', rubber(INK), 'head', sides=8)
    hose('mangueira-ar', [c + (-.048, -.004, .004), c + (-.095, -.030, -.030), (-.168, 1.112, .085), (-.165, 1.078, -.020), (-.095, 1.072, -.120)], .0130, rubber('#101319'), 'over', 'head', n=24)


# ---------- Roupa de neoprene ----------
def wetsuit():
    f = Figure('m')
    f.neck()

    def marks(s, col):
        a, e = np.degrees(np.abs(np.arctan2(s.x, s.z))), 62 + 26 * np.sin((s.y - .72) / .34 * math.pi)
        col = np.where((a > e)[:, None], rgb(BLUE), col)
        return np.where((np.abs(a - e) < 2.6)[:, None], rgb(AQUA), col)
    f.wrap('neoprene', rubber(BLACK, marks), .700, 1.078, .0085, rows=12, cols=44)
    f.high_collar(rubber('#2a303a'), 1.068, .034, .074)

    def arm(s, col):
        a, x = np.abs(np.arctan2(s.z, s.y - AY)), np.abs(s.x)
        col = np.where((a < .75)[:, None], rgb(BLUE), col)
        col = np.where((np.abs(a - .79) < .060)[:, None], rgb(AQUA), col)
        ring = np.abs(x - .268) < .020
        return blend(np.where(ring[:, None], rgb(INK), col), rgb('#4a5462'), .7 * (np.abs(np.sin(x * 520)) < .3) * ring)
    f.sleeves(rubber(BLACK, arm), [(.10, .064), (.17, .061), (.24, .053), (.31, .049), (.40, .045)], end=.404, root=.076)
    hands(.390, rubber('#2a303a', lambda s, col: np.where((np.abs(s.x) > .508)[:, None], rgb(INK), col)), .006, 'luva')
    cuffs('luva-punho', [(.400, .052), (.436, .048)], .402, .434, rubber(BLACK, band(lambda s: np.abs(s.x), .418, .0055, YELLOW)), rows=3)
    # Computador de mergulho no punho esquerdo: o número da profundidade aceso na tela.
    low = [['LowerArmL', 1]]
    stud('computador', (.372, AY + .046, 0), (0, 1, 0), .034, 'body', rubber(INK), low, h=.5, sides=22)

    def screen(s):
        m = letters('18', -s.z, s.x - .372, .024)
        return blend(np.repeat(rgb('#0d2a30')[None], len(s.x), 0), rgb('#7dffd0'), m), 1.2 + .6 * m
    stud('computador-tela', (.372, AY + .061, 0), (0, 1, 0), .026, 'body', screen, low, h=.12, sides=20)


def vest():
    """Colete equilibrador: bolsas cheias de ar, fitas de ajuste, bolsos e o cinto de lastro."""
    f = Figure('m')

    def marks(s, col):
        col = blend(col, rgb(YELLOW), smooth(.0042, .0030, np.abs(np.abs(s.x) - (.070 + .10 * np.clip(s.y - .90, 0, 1)))) * front(s))
        return blend(col, col * .5, .6 * smooth(.0024, .0008, np.abs(s.y - .880)))
    web = pano(INK, weave=1.8)
    f.wrap('colete', pano('#272d37', marks, weave=1.6, depth=.35), .775, lambda d: 1.050 - .020 * np.exp(-((np.abs(d) - 92) / 26) ** 2), lambda y: .022 + .016 * np.sin(np.clip((y - .775) / .25, 0, 1) * math.pi), gap=lambda y: 15 + 12 * smooth(.95, 1.05, y), rows=12, cols=48, solid=.010)
    f.belt(.792, .019, web, .030, 'cinto-lastro')
    f.buckle(.792, .030, .022, chrome(), .036)
    for th in (62, -62, 98, -98): block('lastro', f.spot(th, .792, .042)[0], (.034, .036, .036), 'body', solid('#8b95a3', shine=.5), 'spine')
    for k in (1, -1):
        block('bolso', f.spot(44 * k, .850, .048)[0], (.072, .066, .034), 'body', pano('#323a46', both(band(lambda s: s.y, .872, .0055, YELLOW), seam(lambda s: s.y, .862)), weave=1.6), 'chest')
        f.strap('fita', [(24 * k, 1.044), (30 * k, .985), (34 * k, .925)], .022, .006, web, .038)
        block('engate', f.spot(32 * k, .955, .046)[0], (.032, .024, .012), 'body', solid(YELLOW), 'chest')
        p, n = f.spot(21 * k, .905, .050)
        stud('argola', p, n, .011, 'body', chrome(), 'chest', h=.5, sides=12)
    f.strap('peitoral', [(-22, .930), (0, .930), (22, .930)], .022, .006, web, .046)
    block('peitoral-fivela', f.spot(0, .930, .052)[0], (.036, .030, .012), 'body', solid(YELLOW), 'chest')


def gauges():
    """Mangueira sanfonada de inflar (esquerda), regulador reserva amarelo e manômetro (direita)."""
    hose('traqueia', [(.105, 1.052, -.060), (.122, 1.068, .030), (.104, 1.010, .128), (.088, .930, .158), (.078, .872, .166)], .0165, rubber(INK), ribs=18, sides=10)
    block('inflador', (.076, .852, .172), (.028, .052, .028), 'body', solid(BLACK), 'chest', axis=1)
    for dy, tone in ((.012, '#e5383b'), (-.010, STEEL)): stud('inflador-botao', (.076, .852 + dy, .186), (0, 0, 1), .009, 'body', solid(tone), 'chest', h=.8, sides=10)
    hose('reserva', [(-.090, 1.055, -.130), (-.150, .990, -.060), (-.178, .905, .030), (-.130, .862, .130), (-.092, .905, .168)], .0105, solid(YELLOW, gloss=.5))
    stud('reserva-corpo', (-.085, .915, .166), (-.3, .1, 1), .030, 'body', solid(YELLOW, gloss=.5), 'chest', h=.5, sides=22)
    stud('reserva-tampa', (-.089, .917, .181), (-.3, .1, 1), .020, 'body', rubber(INK), 'chest', h=.25, sides=18)
    hose('manometro-mangueira', [(.085, 1.045, -.140), (.168, .960, -.060), (.178, .860, .060), (.118, .800, .140)], .0085, rubber('#101319'))
    stud('manometro', (.112, .795, .150), (.3, .25, 1), .028, 'body', rubber(INK), 'chest', h=.5, sides=20)
    needle = lambda s, col: blend(col, rgb('#e5383b'), (np.abs((s.x - .1155) * .7 - (s.y - .799)) < .0016) | ((s.x < .108) & (s.y < .797)))
    stud('manometro-face', (.1155, .799, .163), (.3, .25, 1), .021, 'body', solid('#fbfbf6', needle), 'chest', h=.12, sides=20)


def tank():
    """Cilindro de alumínio com a faixa, a válvula e o primeiro estágio."""
    def marks(s, col):
        col = np.where((np.abs(s.y - .985) < .030)[:, None], rgb(YELLOW), col)
        return np.where((np.abs(np.abs(s.y - .985) - .032) < .0035)[:, None], rgb('#1c8a4a'), col)
    T = np.linspace(0, 1, 11)
    Y, R = np.array([.640, .648, .668, .72, .80, .90, 1.00, 1.045, 1.075, 1.092, 1.100]), np.array([.001, .050, .071, .076, .076, .076, .076, .070, .050, .028, .022])
    grid('cilindro', lambda u, v: (np.interp(v, T, R) * np.sin(u * TAU), np.interp(v, T, Y), -.206 + np.interp(v, T, R) * np.cos(u * TAU)), 26, 0, 'body', solid('#c3ccd7', marks, shine=.8), 'chest', vs=T, sharp=50)
    grid('cilindro-pe', lambda u, v: (.078 * np.sin(u * TAU), mix(.636, .700, v), -.206 + .078 * np.cos(u * TAU)), 26, 2, 'body', rubber(INK), 'chest', lip=(.010, .004))
    for q in (.800, .930): torus('cinta', (0, q, -.206), .079, (.005, .013), pano(INK, weave=1.8), 'body', 'chest', n=30)
    block('encosto', (0, .905, -.138), (.150, .230, .020), 'body', solid('#2f3641'), 'chest', axis=1)
    block('valvula', (0, 1.112, -.206), (.030, .034, .030), 'body', chrome(), 'chest', axis=1)
    stud('valvula-registro', (.018, 1.114, -.206), (1, 0, 0), .020, 'body', rubber(INK), 'chest', h=1.1, sides=10)
    ball('primeiro-estagio', (0, 1.116, -.178), (.026, .024, .024), chrome('#aab4c2'), 'body', 'chest')


def legs():
    def marks(s, col):
        a = np.abs(np.arctan2(np.abs(s.x) - .079, s.z) - math.pi / 2)
        col = np.where((a < .70)[:, None], rgb(BLUE), col)
        return np.where((np.abs(a - .74) < .055)[:, None], rgb(AQUA), col)
    R = curve([(.09, .050), (.16, .055), (.24, .062), (.35, .066), (.5, .071), (.60, .071), (.66, .064)])
    trousers(rubber(BLACK, marks), R, y0=.120, hip=.008, rows=10, cols=22)

    def knee():
        fn = leg_at(lambda q: R(q) + .006, .305, .398)
        grid('joelheira', lambda u, v: fn((np.asarray(u) - .5) * .40, v), 12, 5, 'legs', rubber(INK, lambda s, col: blend(col, rgb('#4a5462'), .8 * (np.abs(np.sin(s.y * 260)) < .28))), [['UpperLegL', .5], ['LowerLegL', .5]], closed=False, solid=.005)
    mirrored(knee)
    for name, y, size, p in (('faca', .250, (.018, .100, .030), rubber(INK)), ('faca-cabo', .318, (.018, .046, .026), solid(YELLOW))): block(name, (-.153, y, .010), size, 'legs', p, [['LowerLegR', 1]], axis=1)
