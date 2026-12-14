# Robô: cabeça de lata com o rosto numa tela acesa, antenas e parafusos; tronco de casco com o reator, o medidor e os
# botões; braços e pernas de cano sanfonado com capas de metal; mãos de pinça e pés de bloco.
import math

import numpy as np

from elo_kit import TAU, along, block, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim, tube
from gear_kit import Opening, Shell, back, band, both, chrome, glass, glow, letters, patch, polar, rim, seam, solid, to, torus
from plush_kit import AY, ball
from wear_kit import Figure, LEG_X, apart, cuffs, leg_at

SHELL, ORANGE, DARK, CYAN, STEEL = '#e9eef4', '#ff7a1f', '#2c3444', '#38e8ff', '#a9b5c6'


def plate(base=SHELL, marks=None, shine=.42): return solid(base, marks, shine=shine, gloss=.5)


def ribbed(v, step, base=DARK):
    return solid(base, lambda s, col: blend(blend(col, col * .4, .8 * smooth(.2, -.9, np.cos(v(s) / step * TAU))), rgb('#8592a8'), .55 * smooth(.45, 1, np.cos(v(s) / step * TAU))), shine=.45)


def build():
    apart('over'); head()
    apart('body'); torso(); arms()
    apart('legs'); legs()
    apart('feet'); feet()


# ---------- Cabeça ----------
def head():
    hull = Shell((.272, .258, .232, .262, .262), n=3.4)
    window = Opening(-7, 25, 25, 47, 3.8)

    def marks(s, col):
        az, el = polar(s.p)
        a = np.abs(az)
        col = blend(col, rgb(ORANGE), (np.abs(s.x) < .040) * (el > 22) * 1.0)
        for d in (np.abs(s.x) - .040 - 9 * (el < 22), s.y - 1.232 + 9 * (a < 52), a - 118): col = blend(col, col * .38, .8 * smooth(.0030 if np.ndim(d) and np.max(np.abs(d)) < 12 else .7, .001, np.abs(d)))
        for k in range(4): col = blend(col, rgb(DARK), .9 * ((a > 150) & (np.abs(el + 8 - k * 7) < 1.5)))  # respiro na nuca
        return col
    shell = window.shell(hull)
    grid('cabeca', shell, 64, 0, 'over', plate(SHELL, marks), 'head', vs=[0, .04, .1, .18, .28, .4, .52, .64, .76, .88, 1], lip=(.014, 0), lip_depth=.02)
    rim('moldura', shell, .024, .012, plate(ORANGE), .02, 72)

    def screen(s):
        """Tela preta com o rosto de luz: dois olhos, bochechas e o sorriso."""
        az, el = polar(s.p)
        col = blend(np.repeat(rgb('#0b1020')[None], len(az), 0), rgb('#1a2848'), smooth(10, 24, el + az * .25))
        col = col * (1 - .25 * (np.abs(((el / 1.5) % 1) - .5) < .22))[:, None]
        lit = np.zeros(len(az))
        for k in (1, -1):
            x, y = az - k * 18.5, el + 4.5
            eye = smooth(1.06, .94, (np.abs(x / 7.4) ** 3.2 + np.abs(y / 9.6) ** 3.2) ** (1 / 3.2))
            lit = np.maximum(lit, eye)
            spark = smooth(1.1, .9, np.hypot((x + 2.6) / 2.2, (y - 4.2) / 2.6))
            col = blend(col, rgb(CYAN), eye)
            col = blend(col, rgb('#eaffff'), spark * eye)
            cheek = smooth(1.1, .8, np.hypot((az - k * 31) / 5.6, (el + 18.5) / 3.0))
            col, lit = blend(col, rgb('#ff6f9c'), cheek * .9), np.maximum(lit, cheek * .8)
        r = np.hypot(az / 10.5, (el + 15.0) / 8.0)
        smile = smooth(.16, .10, np.abs(r - 1)) * (el < -16.2)
        col, lit = blend(col, rgb(CYAN), smile), np.maximum(lit, smile)
        return col, np.where(lit > .3, 1 + lit, .35)
    patch('tela', hull, (-49, 49), (-34, 20), screen, 30, 16, g=-.008, solid_=0, dense=1.6)
    glass('tela-vidro', window.pane(hull, .004, .5), 52, 6, '#9fd8ff', .02, .85)
    for k in (1, -1):  # ouvidos com a antena e os parafusos do queixo
        for name, x, r, p, h in (('ouvido', .262, .066, plate(ORANGE), .45), ('ouvido-aro', .286, .050, chrome(), .30), ('ouvido-luz', .297, .030, glow(CYAN, lambda s: smooth(.03, 0, np.hypot(s.y - 1.300, s.z)) * .6), .35)):
            stud(name, (k * x, 1.300, 0), (k, 0, 0), r, 'over', p, 'head', h=h, sides=26)
        tube('antena', [(k * .292, 1.350, -.010), (k * .312, 1.430, -.016), (k * .318, 1.520, -.024)], lambda t: .0115 - .004 * t, 'over', chrome(), 'head', sides=9, up=(0, 0, 1))
        for y in (1.405, 1.440): torus('antena-anel', (k * (.306 + (y - 1.4) * .12), y, -.015), .015, (.0045, .006), plate(ORANGE), 'over', 'head', n=14, sides=7)
        ball('antena-ponta', (k * .319, 1.538, -.025), .025, glow(ORANGE, lambda s: smooth(.2, 1, s.n[:, 1]) * .5))
        for y in (1.130, 1.440):
            p, n = hull.facing(k * 60, math.degrees(math.atan2(y - 1.305, .30)), .001)
            stud('rebite', p, n, .0125, 'over', chrome(), 'head', h=.5, sides=10)
    # No alto: a lampada girando dentro do domo.
    stud('farol-base', (0, 1.556, -.020), (0, 1, 0), .046, 'over', chrome(), 'head', h=.35, sides=24)
    ball('farol', (0, 1.580, -.020), (.030, .034, .030), glow('#ff3b3b', lambda s: smooth(.2, .9, s.n[:, 1]) * .5))
    grid('pescoco', lambda u, v: ((.082 + .010 * np.cos(np.asarray(v) * TAU * 5)) * np.sin(u * TAU), mix(1.040, 1.118, v), (.078 + .010 * np.cos(np.asarray(v) * TAU * 5)) * np.cos(u * TAU)), 26, 20, 'over', ribbed(lambda s: s.y - 1.040, .0156), 'neck')


# ---------- Tronco ----------
def torso():
    f = Figure('m')
    f.wrap('miolo', ribbed(lambda s: s.y, .022), .700, 1.070, lambda y: .004 + .004 * np.cos(y / .022 * TAU), rows=40, cols=36)
    wide = curve([(.812, .016), (.84, .046), (.90, .062), (.97, .062), (1.02, .048), (1.058, .020)])

    def marks(s, col):
        a = np.degrees(np.abs(np.arctan2(s.x, s.z)))
        col = blend(col, rgb(ORANGE), (np.abs(a - 90) < 13) * 1.0)
        for d, w in ((np.abs(a - 90) - 13, .9), ((s.y - .858) * 1000, 2.2), ((s.y - 1.022) * 1000, 2.2)): col = blend(col, col * .4, .75 * smooth(w, w * .3, np.abs(d)))
        col = blend(col, rgb(DARK), letters('ELO 7', -s.x, s.y - .985, .030, 0, .4) * back(s))
        for k in range(5): col = blend(col, rgb(DARK), .9 * (np.abs(s.y - .890 - k * .013) < .0034) * (np.abs(s.x) < .060) * back(s))
        return col
    f.wrap('casco', plate(SHELL, marks), .812, 1.058, wide, rows=16, cols=52, lip=(.010, .010))
    G = lambda th, y, g=0: f.spot(th, y, float(wide(y)) + g)
    for th in (30, -30, 150, -150):
        for y in (.842, 1.036):
            p, n = G(th, y)
            stud('rebite', p, n, .0095, 'body', chrome(), 'chest', h=.5, sides=8)
    # Reator no meio do peito, com a grade em volta.
    p, n = G(0, .958)
    for name, d, r, q, h in (('reator-aro', 0, .052, chrome(), .34), ('reator-fundo', .010, .041, solid(DARK, shine=.3), .25)): stud(name, p + n * d, n, r, 'body', q, 'chest', h=h, sides=32)

    def core(s):
        x, y = s.x - p[0], s.y - p[1]
        r, a = np.hypot(x, y), np.arctan2(y, x)
        lit = np.maximum(smooth(.018, .014, r), smooth(.0042, .0026, np.abs(r - .026)) * (np.abs(np.sin(a * 4)) > .25))
        return blend(np.repeat(rgb('#0e1a30')[None], len(r), 0), blend(np.repeat(rgb(CYAN)[None], len(r), 0), rgb('#ffffff'), smooth(.012, .002, r)), lit), np.where(lit > .3, 1 + lit, .2)
    stud('reator', p + n * .017, n, .035, 'body', core, 'chest', h=.22, sides=30, dense=1.6)
    # Medidor de bateria e botões embaixo.
    q, m = G(-21, .886)
    block('bateria', q, (.066, .030, .018), 'body', solid(DARK, shine=.3), 'chest')
    for i, tone in enumerate(('#ff5a4a', '#ffc53a', '#6bff7c', '#6bff7c')): block('bateria-luz', q + (-.022 + i * .0147, 0, .010), (.0105, .018, .006), 'body', glow(tone), 'chest')
    for i, tone in enumerate((ORANGE, '#ffd23f', '#4f9dff')):
        q, m = G(13 + i * 11, .886)
        stud('botao', q, m, .0125, 'body', solid(tone, gloss=.7), 'chest', h=.9, sides=14)
    # Cinto de engrenagens e o quadril.
    f.wrap('quadril-casco', plate(STEEL, seam(lambda s: np.abs(s.x), .004)), .690, .770, lambda y: .030 - .010 * smooth(.73, .69, y), rows=5, cols=44, lip=(.008, .008), weight='spine')
    for th in range(0, 360, 30):
        p_, n_ = f.spot(th + 15, .786, .022)
        block('dente', p_, (.018, .022, .016), 'body', plate(ORANGE), 'spine')
    # Chave de corda nas costas, como brinquedo de lata.
    b, nb = G(180, .930)
    tube('corda-eixo', [b, b + (0, 0, -.052)], .012, 'body', chrome(), 'chest', sides=10)
    for k in (1, -1): torus('corda', b + (k * .032, 0, -.062), .026, (.009, .009), chrome('#e0a63a', '#7a4a10', '#fff0bd'), 'body', 'chest', axis='z', n=22)


# ---------- Braços ----------
def arms():
    x = lambda s: np.abs(s.x)

    def side():
        up, low, wrist = [['UpperArmL', 1]], [['LowerArmL', 1]], [['WristL', 1]]
        ball('ombro', (.168, AY + .002, 0), (.078, .084, .084), plate(ORANGE, seam(lambda s: np.abs(s.z), .0, .0022)), 'body', [['ShoulderL', .3], ['UpperArmL', .7]], seg=26, rings=14)
        stud('ombro-disco', (.180, AY, .080), (.2, 0, 1), .032, 'body', chrome(), up, h=.4, sides=20)
        grid('cano-braco', lambda u, v: (lambda q, r: (q, AY + r * np.cos(u * TAU), r * np.sin(u * TAU)))(mix(.205, .330, v), .040 + .0052 * np.cos(mix(.205, .330, np.asarray(v)) / .0156 * TAU)), 16, 34, 'body', ribbed(x, .0156), 'arm')
        R = curve([(.300, .050), (.325, .064), (.365, .066), (.405, .060), (.420, .052)])
        grid('antebraco', lambda u, v: (mix(.300, .420, v), AY + R(mix(.300, .420, v)) * np.cos(u * TAU), R(mix(.300, .420, v)) * np.sin(u * TAU)), 26, 8, 'body', plate(SHELL, both(band(x, .318, .0075, ORANGE), seam(x, .392))), low, lip=(.008, .008))
        stud('luz-braco', (.360, AY + .064, 0), (0, 1, 0), .015, 'body', glow(CYAN, lambda s: np.ones(len(s.x)) * .3), low, h=.5, sides=16)
        # Punho e a mão de pinça: três dedos grossos de metal com a ponta de borracha.
        torus('punho', (.436, AY, 0), .034, (.015, .014), chrome(), 'body', wrist, axis='x', n=26)
        ball('palma', (.470, AY, 0), (.036, .038, .046), plate(STEEL), 'body', wrist, seg=20, rings=10)
        for name, pts, r in (('dedo', [(.485, AY + .006, .026), (.525, AY + .010, .038), (.560, AY - .006, .030)], .0165), ('dedo', [(.485, AY + .006, -.022), (.525, AY + .010, -.032), (.560, AY - .006, -.026)], .0165), ('polegar', [(.470, AY - .012, .040), (.500, AY - .030, .060), (.528, AY - .046, .054)], .0150)):
            tube(name, pts, lambda t, r=r: r * (1 - .18 * t), 'body', plate(SHELL), wrist, sides=10)
            ball(name + '-ponta', pts[-1], r * 1.05, solid(DARK), 'body', wrist, seg=12, rings=7)
    mirrored(side)


# ---------- Pernas ----------
def legs():
    y = lambda s: s.y

    def side():
        ball('junta-quadril', (.074, .640, .004), (.066, .058, .072), plate(ORANGE), 'legs', [['Hips', .4], ['UpperLegL', .6]], seg=22, rings=12)
        R = lambda q: .046 + .0056 * np.cos(q / .0170 * TAU)
        grid('cano-perna', leg_at(R, .300, .640, 1.0), 18, 80, 'legs', ribbed(y, .0170), 'leg')
        S = curve([(.470, .056), (.50, .070), (.555, .076), (.600, .066)])
        grid('coxa', leg_at(S, .470, .600, 1.0), 26, 7, 'legs', plate(SHELL, both(seam(y, .575), band(y, .488, .006, ORANGE))), [['UpperLegL', 1]], lip=(.008, .008))
        ball('joelho', (.0795, .375, .012), (.056, .050, .060), plate(ORANGE), 'legs', [['UpperLegL', .5], ['LowerLegL', .5]], seg=20, rings=11)
        stud('joelho-disco', (.0795, .375, .068), (0, 0, 1), .026, 'legs', chrome(), [['UpperLegL', .5], ['LowerLegL', .5]], h=.4, sides=18)
    mirrored(side)
    block('bacia', (0, .668, .002), (.150, .070, .150), 'legs', plate(STEEL), 'hips', ch=.022)


def feet():
    y = lambda s: s.y

    def side():
        R = curve([(.085, .064), (.12, .078), (.20, .086), (.27, .080), (.315, .064)])
        grid('canela', leg_at(R, .085, .315, 1.02), 28, 11, 'feet', plate(SHELL, both(band(y, .292, .0075, ORANGE), seam(y, .125), seam(y, .252))), [['LowerLegL', 1]], lip=(.008, .010))
        stud('canela-luz', (.0805, .205, .089), (0, 0, 1), .019, 'feet', glow(CYAN, lambda s: np.ones(len(s.x)) * .3), [['LowerLegL', 1]], h=.4, sides=20)
        w = lambda z: .064 + .016 * smooth(-.08, .06, z)

        def shoe(u, v, high=.088, low=.018, g=0):
            """Bloco arredondado: alto no calcanhar, com o bico baixo."""
            a, z = -np.asarray(u) * TAU, mix(-.092, .150, v)
            e = np.sqrt(np.maximum(1 - (np.abs(z - .029) / .1215) ** 5, 1e-4))
            c, q = np.cos(a), np.sin(a)
            k = (np.abs(c) ** 4.2 + np.abs(q) ** 4.2) ** (-1 / 4.2)
            h = (high - .030 * smooth(.02, .14, z)) * e
            return .084 + .03 * np.maximum(z, 0) + (w(z) + g) * e * q * k, low + h * .5 + h * .5 * c * k, z
        V = [0, .02, .06, .14, .28, .45, .62, .78, .9, .96, .99, 1]
        grid('pe', shoe, 24, 0, 'feet', plate(ORANGE, seam(lambda s: s.z, .062)), 'foot', vs=V)
        grid('sola', lambda u, v: shoe(u, v, .030, .002, .007), 24, 0, 'feet', solid(DARK, lambda s, col: blend(col, col * .4, .7 * (np.abs(np.sin(s.z * 150)) < .3))), 'foot', vs=V)
        stud('pe-parafuso', (.150, .062, -.010), (1, .15, 0), .019, 'feet', chrome(), 'foot', h=.5, sides=8)
    mirrored(side)
