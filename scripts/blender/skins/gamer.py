# Gamer: headset grande com orelhinhas de gato acesas e microfone, moletom da equipe com recortes e frisos de LED, controle
# pendurado no cinto, luvas sem dedo, calça com faixa e tênis de sola acesa.
import math

import numpy as np

from elo_kit import TAU, along, block, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from gear_kit import HEAD, back, band, both, chrome, front, glow, hose, letters, seam, solid, torus
from plush_kit import AY, ball, puff
from wear_kit import HAND, SHOE_V, Figure, apart, cuffs, hands, leg_at, pano, shoe_at, trousers

BLACK, VIOLET, CYAN, PINK, WHITE, GREY = '#23232f', '#6a35e8', '#25e6ff', '#ff3fb4', '#f4f5fb', '#3a3a4c'


def rgb_light(v):
    """LED que muda de ciano para violeta e rosa ao longo de v(s), de 0 a 1."""
    A = [rgb(c) for c in (CYAN, '#7b5cff', PINK)]

    def paint(s):
        t = np.clip(v(s), 0, 1)[:, None] * 2
        return np.where(t < 1, mix(A[0], A[1], np.minimum(t, 1)), mix(A[1], A[2], np.clip(t - 1, 0, 1))), np.full(len(s.x), 2.0)
    return paint


def build():
    apart('over'); headset()
    apart('body'); hoodie(); arms(); pad()
    apart('legs'); pants()
    apart('feet'); shoes_()


# ---------- Headset ----------
def headset():
    t = np.linspace(-1.62, 1.62, 40)
    arc = lambda r, dy=0, z=0: np.stack([np.sin(t) * r, HEAD[1] + .004 + dy + (r - .018) * np.cos(t), t * 0 + z - .006], 1)
    tube('arco', arc(.262), (.026, .012), 'over', solid(BLACK, shine=.25, gloss=.5), 'head', up=(0, 0, 1), sides=12, sharp=80)
    tube('arco-forro', arc(.250, -.002), (.021, .009), 'over', pano(GREY, lambda s, col: blend(col, col * .5, .5 * (np.abs(np.sin(np.arctan2(s.x, s.y - HEAD[1]) * 42)) < .25))), 'head', up=(0, 0, 1), sides=10, sharp=80)
    for z in (.021, -.033): tube('arco-led', arc(.2715, 0, z + .006)[4:-4], .0042, 'over', rgb_light(lambda s: .5 + s.x / .5), 'head', up=(0, 0, 1), sides=6, sharp=80)
    for k in (1, -1):
        # Orelha de gato: moldura escura, miolo de luz.
        def ear(u, v, k=k, size=1.0, deep=0.0):
            a, r = -np.asarray(u, float) * TAU, 1 - np.asarray(v, float)
            c, q = np.cos(a), np.sin(a)
            tip = .080 * np.maximum(c, 0) ** 1.7 + .030 * np.abs(c)
            x, y = (.052 * q * (1 - .35 * np.maximum(c, 0))) * size * r, np.where(c > 0, tip, -.026 * np.abs(c)) * size * r
            b = np.array([k * .118, HEAD[1] + .252, -.004])
            lean = k * .42
            return b[0] + x * math.cos(lean) + y * math.sin(lean), b[1] + y * math.cos(lean) - x * math.sin(lean), b[2] + deep + .004 * np.asarray(v) + 0 * x
        grid('orelha', lambda u, v, e=ear: e(u, np.asarray(v) * .38), 30, 2, 'over', solid(BLACK, shine=.25), 'head', solid=.026, inner=1)
        for z, side in ((.003, 1), (-.029, -1)):
            grid('orelha-luz', lambda u, v, e=ear, z=z, side=side: e(np.asarray(u) * side, np.asarray(v), .74, z), 24, 2, 'over', glow(PINK if k > 0 else CYAN, lambda s: .35 * np.ones(len(s.x))), 'head')
        # Concha: almofada, corpo e o disco de luz com o logo.
        c = np.array([k * .246, HEAD[1] - .022, -.004])
        ball('almofada', c + (k * -.006, 0, 0), (.034, .086, .078), pano('#2b2b39', weave=1.4), seg=26, rings=12)
        for name, x, r, p, h in (('concha', .014, .076, solid(BLACK, shine=.25, gloss=.6), .44), ('concha-aro', .046, .060, rgb_light(lambda s, c=c: .5 + (s.y - c[1]) / .12), .10), ('concha-tampa', .050, .052, solid(VIOLET, lambda s, col, c=c, k=k: blend(col, rgb(WHITE), letters('GG', -k * (s.z - c[2]), s.y - c[1], .034, 0, .7)), shine=.2, gloss=.6), .16)):
            stud(name, c + (k * x, 0, 0), (k, 0, 0), r, 'over', p, 'head', h=h, sides=30)
        tube('haste', [(k * .262, HEAD[1] + .010, -.006), (k * .268, HEAD[1] + .050, -.006), (k * .262, HEAD[1] + .090, -.006)], (.017, .010), 'over', chrome(), 'head', up=(0, 0, 1), sides=8)
    # Microfone à esquerda do boneco, com a espuma e a luz de ligado.
    m = [(.268, HEAD[1] - .060, .030), (.276, HEAD[1] - .110, .100), (.222, HEAD[1] - .142, .176), (.130, HEAD[1] - .146, .222)]
    tube('microfone', m, .0085, 'over', solid(BLACK, shine=.3), 'head', sides=8)
    ball('microfone-espuma', (.112, HEAD[1] - .146, .228), (.030, .021, .021), solid('#15151d'), seg=16, rings=9)
    stud('microfone-luz', (.146, HEAD[1] - .146, .226), (.4, .2, 1), .0075, 'over', glow('#ff4b4b'), 'head', h=.6, sides=8)


# ---------- Moletom da equipe ----------
def pixel(s, rows, x, y, size):
    """Desenho em pontos centrado em (x, y)."""
    B = np.array([[c == '1' for c in r] for r in rows])
    i, j = np.floor(x / size + B.shape[1] / 2).astype(int), np.floor(B.shape[0] / 2 - y / size).astype(int)
    ok = (i >= 0) & (i < B.shape[1]) & (j >= 0) & (j < B.shape[0])
    return ok & B[np.clip(j, 0, B.shape[0] - 1), np.clip(i, 0, B.shape[1] - 1)]


INVADER = ['00100000100', '00010001000', '00111111100', '01101110110', '11111111111', '10111111101', '10100000101', '00011011000']


def hoodie():
    f = Figure('m')
    f.neck()

    def marks(s, col):
        a = np.degrees(np.abs(np.arctan2(s.x, s.z)))
        cut = s.y - .935 - .55 * s.x  # recorte diagonal: violeta em cima, preto embaixo
        col = np.where((cut > 0)[:, None], rgb(VIOLET), col)
        col = np.where((np.abs(cut - .016) < .0058)[:, None], rgb(WHITE), col)
        col = np.where((np.abs(a - 90) < 13)[:, None], rgb(GREY), col)
        col = blend(col, rgb(WHITE), letters('PLAYER 1', -s.x, s.y - 1.000, .0235, 0, .4) * back(s))
        return blend(col, col * .5, .5 * smooth(.0026, .0009, np.abs(s.y - .792)))

    def lit(s):
        """O bichinho de fliperama aceso na frente e nas costas, e o friso do recorte."""
        x = np.where(s.z > 0, s.x, -s.x)
        on = pixel(s, INVADER, x, s.y - np.where(s.z > 0, .902, .905), np.where(s.z > 0, .0122, .0150)) * 1.0
        line = smooth(.0034, .0022, np.abs(s.y - .935 - .55 * s.x + .004))
        return np.maximum(on, line)
    cloth = pano(BLACK, marks, weave=1.2, depth=.36)

    def paint(s):
        col, m = cloth(s)
        on = lit(s)
        tone = mix(rgb(CYAN), rgb(PINK), np.clip(.5 + s.x / .16, 0, 1)[:, None])
        return blend(col, tone, on), np.where(on > .4, 1 + on, m)
    f.wrap('moletom', paint, .705, 1.070, lambda y: .022 + .010 * np.sin(np.clip((y - .72) / .22, 0, 1) * math.pi), rows=18, cols=52, folds=lambda th, y: .003 * np.sin(th * 7 + y * 30) * smooth(.88, .78, y), dense=1.25)
    f.wrap('moletom-barra', pano(GREY, lambda s, col: blend(col, col * .55, .6 * (np.abs(np.sin(np.arctan2(s.x, s.z) * 48)) < .3)), weave=.8), .694, .730, .020, rows=2, cols=44, lip=(.006, .006))
    f.panel('canguru', -38, 38, .742, .828, .036, pano(GREY, seam(lambda s: s.y, .820), weave=1.2), cols=14, rows=4)
    for k in (1, -1):
        f.strap('canguru-led', [(38 * k, .746), (36 * k, .790), (29 * k, .824)], .006, .004, glow(CYAN if k > 0 else PINK), .044)
        f.strap('cordao', [(17 * k, 1.048), (15 * k, 1.005), (17 * k, .955)], .0095, .009, pano(WHITE), .040)
        p, n = f.spot(17 * k, .948, .050)
        ball('cordao-ponta', p, (.008, .014, .008), glow(CYAN if k > 0 else PINK), 'body', 'chest', seg=10, rings=6)
    # Capuz caído nas costas.
    def hood(u, v):
        a = mix(math.radians(38), math.radians(322), u)
        r = .020 + .030 * np.sin(np.asarray(v) * math.pi) * (.5 + .5 * np.maximum(-np.cos(a), 0))
        R = .100 + .052 * np.maximum(-np.cos(a), 0)
        w = np.asarray(v) * TAU
        return (R + r * np.cos(w)) * np.sin(a) * 1.05, 1.060 - .050 * np.maximum(-np.cos(a), 0) * (np.asarray(v) < 2) + r * 1.25 * np.sin(w), (R + r * np.cos(w)) * np.cos(a) * 1.0 + .002
    grid('capuz', hood, 34, 14, 'body', pano(VIOLET, weave=1.2, depth=.45), 'chest', closed=False)
    f.high_collar(pano(GREY, weave=1.2), 1.064, .050, .078, edge=glow(CYAN))


def arms():
    f = Figure('m')
    x = lambda s: np.abs(s.x)

    def marks(s, col):
        a = np.abs(np.arctan2(s.z, s.y - AY))
        col = np.where((x(s) < .205)[:, None], rgb(VIOLET), col)
        col = np.where((np.abs(x(s) - .212) < .0062)[:, None], rgb(WHITE), col)
        return np.where((np.abs(x(s) - .262) < .014)[:, None], rgb(VIOLET), col)
    f.sleeves(pano(BLACK, marks, weave=1.2, depth=.38), lambda q: curve([(.10, .080), (.17, .080), (.25, .072), (.33, .068), (.385, .060)])(q) + .0022 * np.sin(q * 170) * smooth(.28, .33, q), end=.396, root=.088, cols=22, vs=[0, .06, .13, .20, .3, .42, .54, .64, .72, .79, .85, .91, .96, 1])
    for q, tone in ((.232, CYAN), (.2915, PINK)): mirrored(lambda q=q, tone=tone: torus('manga-led', (q, AY, 0), .0735 - (q - .232) * .09, (.0048, .0040), glow(tone), 'body', 'arm', axis='x', n=26, sides=6))
    cuffs('punho', [(.385, .056), (.424, .050)], .386, .420, pano(GREY, lambda s, col: blend(col, col * .55, .6 * (np.abs(np.sin(np.arctan2(s.z, s.y - AY) * 16)) < .3)), weave=.8), rows=2)
    hands(.40)
    cut = lambda s, col: blend(col, rgb(CYAN), smooth(.0040, .0026, np.abs(np.abs(s.x) - .505)))

    def glove():  # luva sem dedo
        from wear_kit import arm_at
        fn = arm_at(.425, .0055)
        grid('luva', lambda u, v: fn(u, np.asarray(v) * .56), 20, 6, 'body', pano(BLACK, cut, weave=1.4), HAND, lip=(.003, .005))
    mirrored(glove)
    # Pulseira larga com a telinha, no braço esquerdo.
    block('relogio', (.404, AY + .058, 0), (.034, .012, .040), 'body', solid(BLACK, shine=.3), [['LowerArmL', 1]])
    block('relogio-tela', (.404, AY + .0645, 0), (.026, .004, .032), 'body', glow('#8dff9c'), [['LowerArmL', 1]])


def pad():
    """Controle pendurado no quadril direito, com os botões acesos."""
    f = Figure('m')
    f.belt(.708, .013, solid(GREY), .027, 'cinto')
    c, n = f.spot(-58, .712, .060)
    at = lambda x, y, z=0: c + np.array([-math.cos(math.radians(58)) * -x, y, -math.sin(math.radians(58)) * -x]) + n * z

    def outline(a):
        q, o = np.sin(a), np.cos(a)
        grip = .020 * np.exp(-((np.abs(np.degrees(np.arctan2(np.abs(q), o))) - 128) / 22) ** 2)
        r = (np.abs(q / .060) ** 2.6 + np.abs(o / .036) ** 2.6) ** (-1 / 2.6) + grip
        return q * r, o * r
    flat = lambda x, y: (np.stack([at(a, b) for a, b in zip(np.atleast_1d(x), np.atleast_1d(y))]), np.repeat(n[None], np.size(x), 0))
    puff('controle', outline, flat, .022, 'body', solid(WHITE, gloss=.6), 'hips', seg=40, rings=5, sharp=70)
    for x, y, r, tone in ((-.026, .008, .0105, BLACK), (.012, -.010, .0105, BLACK)): stud('controle-analogico', at(x, y, .019), n, r, 'body', solid(tone), 'hips', h=.9, sides=12)
    for i, tone in enumerate(('#ff4b4b', '#ffd23f', '#4bff8a', '#4b9dff')):
        a = i * TAU / 4
        stud('controle-botao', at(.034 + .0092 * math.sin(a), .010 + .0092 * math.cos(a), .019), n, .0050, 'body', glow(tone), 'hips', h=.9, sides=8)


def pants():
    def marks(s, col):
        a = np.abs(np.arctan2(np.abs(s.x) - .079, s.z) - math.pi / 2)
        col = np.where((a < .40)[:, None], rgb(VIOLET), col)
        col = np.where((np.abs(a - .46) < .055)[:, None], rgb(WHITE), col)
        knee = (np.abs(s.y - .350) < .038) & (s.z > 0) & (np.abs(np.abs(s.x) - .079) < .044)
        col = np.where(knee[:, None], rgb(GREY), col)
        return blend(col, rgb(CYAN), letters('GG', np.abs(s.x) - .079, s.y - .350, .030, 0, .5) * knee * (s.x < 0) * .9)
    R = curve([(.09, .058), (.14, .066), (.22, .072), (.35, .074), (.5, .078), (.60, .077), (.66, .067)])
    trousers(pano(BLACK, marks, weave=1.2, depth=.4), lambda q: R(q) + .0028 * np.sin(q * 130) * smooth(.26, .16, q), y0=.128, hip=.012, rows=14, cols=24)
    mirrored(lambda: grid('calca-punho', leg_at(curve([(.098, .052), (.136, .056)]), .100, .136), 22, 2, 'legs', pano(GREY, weave=.8), 'leg', lip=(.004, .004)))


def shoes_():
    """Tênis cano alto, com a sola grossa de LED."""
    def upper(s, col):
        col = np.where((s.z > .070)[:, None], rgb(VIOLET), col)
        col = np.where((np.abs(s.z - .070) < .0045)[:, None], rgb(BLACK), col)
        side = np.abs(s.x - .081 * np.sign(s.x) - .05 * np.maximum(s.z, 0) * np.sign(s.x)) > .030
        wave = np.abs(s.y - .048 - .30 * (s.z + .02)) < .0085
        return np.where((side & wave & (s.z < .060))[:, None], rgb(BLACK), col)

    def side():
        grid('tenis', shoe_at(.004, 1.02), 22, 0, 'feet', solid(WHITE, upper, gloss=.4), 'foot', vs=SHOE_V)
        grid('cano', leg_at(curve([(.06, .054), (.10, .053), (.145, .059)]), .060, .140), 22, 3, 'feet', pano(WHITE, band(lambda s: s.y, .128, .007, VIOLET), weave=.8), 'boot', lip=(0, .008))

        def sole_(u, v, low=.0, high=.026, g=.011):
            x, y, z = shoe_at(g)(u, v)
            return x, np.clip((y - .012) * .9, 0, 1) * 0 + np.where(np.cos(np.asarray(u) * TAU) > 0, high, low), z
        grid('sola', lambda u, v: sole_(u, v, .0, .012, .010), 24, 0, 'feet', solid(BLACK), 'foot', vs=SHOE_V)
        grid('sola-led', lambda u, v: sole_(u, v, .010, .022, .0125), 24, 0, 'feet', rgb_light(lambda s: (s.z + .08) / .24), 'foot', vs=SHOE_V)
        grid('sola-alta', lambda u, v: sole_(u, v, .020, .034, .009), 24, 0, 'feet', solid(WHITE), 'foot', vs=SHOE_V)
        for z in (.018, .042, .066): tube('cadarco', [(.050 + .05 * z, .094 - z * .34, z), (.083 + .05 * z, .116 - z * .42, z + .003), (.116 + .05 * z, .094 - z * .34, z)], .0062, 'feet', glow(CYAN if z < .05 else PINK), 'foot', sides=7)
    mirrored(side)
