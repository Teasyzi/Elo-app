# Astronauta: traje de caminhada espacial (EMU). Bolha de vidro com a viseira de ouro levantada, casco branco com as duas
# lanternas, touca de rádio, painel de controle no peito, anéis de metal nas juntas e a mochila de oxigênio.
import math

import numpy as np

from elo_kit import TAU, along, block, blend, curve, grid, mirrored, mix, rgb, smooth, stud, trim
from gear_kit import Opening, Shell, back, band, both, chrome, glass, glow, hose, letters, patch, polar, rim, seam, solid, to, torus
from plush_kit import AY, ball
from wear_kit import SHOE_V, Figure, apart, boots, cuffs, hands, hoop, leg_at, pano, shoe_at, sole, trousers

WHITE, RED, GREY, DARK = '#eef1f5', '#d8352f', '#8f9aa8', '#2b3140'


def bellows(v, step, k=.55, where=None):
    """Dobras da sanfona de pano nas juntas."""
    def marks(s, col):
        w = np.cos(v(s) / step * TAU)
        on = where(s) if where else 1
        return blend(blend(col, col * np.array([.62, .64, .74]), k * smooth(.1, -.9, w) * on), np.minimum(col * 1.1 + .03, 1), .4 * smooth(.4, 1, w) * on)
    return marks


def flag(s, col):
    """Bandeira do Brasil no ombro esquerdo: a manga pende, então o comprido da bandeira dá a volta no braço."""
    x, y = np.arctan2(s.z, s.y - AY) * .075, .212 - np.abs(s.x)
    on = (np.maximum(np.abs(x) / .034, np.abs(y) / .024) < 1) & (s.x > 0)
    d, r = np.abs(x) / .029 + np.abs(y) / .019, np.hypot(x, y)
    c = np.where((d < 1)[:, None], rgb('#ffd21f'), rgb('#129a4a'))
    c = np.where((r < .0095)[:, None], rgb('#1b3f8f'), c)
    c = np.where(((r < .0095) & (np.abs(y + x * .25 - .001) < .0016))[:, None], rgb('#ffffff'), c)
    return np.where(on[:, None], c, col)


def mission(s, col):
    """Emblema da missão: um foguete."""
    x, y = s.x + .042, s.y - .988
    r = np.hypot(x, y)
    c = np.where((r > .0215)[:, None], rgb('#ffce4a'), rgb('#1d3a86'))
    body = np.hypot(x * 2.1, (y - .001) * .92) < .0125
    c = np.where(body[:, None], rgb('#f4f7ff'), c)
    c = np.where((body & (y > .005))[:, None], rgb(RED), c)
    c = np.where(((np.abs(x) < .007) & (y < -.008) & (y > -.014))[:, None], rgb('#ff9a3c'), c)
    return np.where(((r < .026) & (s.z > 0))[:, None], c, col)


def build():
    apart('over'); helmet()
    apart('body'); torso(); arms(); pack()
    apart('legs'); legs()
    apart('feet'); feet()


# ---------- Capacete ----------
def helmet():
    bubble = Shell((.292, .285, .262, .300, .285), n=2.05)
    face = Opening(-4, 47, 46, 66, 2.5)
    # Touca de rádio ("Snoopy"): branca, com as laterais marrons e os dois microfones.
    cap, frame = Shell((.243, .232, .222, .222, .238), n=2.0), Opening(-6, 34, 47, 52, 2.3)

    def sides(s, col):
        az, el = polar(s.p)
        col = blend(col, rgb('#5a4234'), smooth(62, 66, np.abs(az)) * smooth(40, 36, el))
        return blend(col, col * .5, .7 * smooth(1.6, .5, np.abs(np.abs(az) - 64)) + .5 * smooth(1.2, .4, np.abs(az)) * (el > 20))
    hood = frame.shell(cap)
    grid('touca', hood, 46, 0, 'over', pano('#f2efe8', sides, weave=1.2), 'head', vs=[0, .05, .14, .26, .4, .55, .7, .85, 1], lip=(.010, 0), lip_depth=.02)
    rim('touca-borda', hood, .014, .007, pano('#d9d2c6'), .02, 52)
    for k in (1, -1):
        stud('fone', cap.at(k * 88, -8, -.004), to(k * 88, -8), .052, 'over', solid('#4a372d', shine=.1), 'head', h=.42, sides=22)
        hose('microfone', [cap.at(k * 70, -30, .004), cap.at(k * 52, -44, .010), cap.at(k * 30, -50, .016)], .0065, solid(DARK), 'over', 'head', sides=7)
        ball('microfone-ponta', cap.at(k * 27, -50, .018), (.014, .011, .011), solid('#20242f'))
    # Bolha de vidro e o anel de metal em que ela trava.
    glass('bolha', lambda u, v: bubble.out(to(np.asarray(u) * 360, mix(-62, 89.5, v)), -.004), 44, 18, '#cfe9f7', .05, 1.0)
    for y, r, h, p in ((1.078, .190, .015, chrome('#a9b4c4')), (1.101, .184, .010, solid('#3d4757', shine=.6))): torus('anel', (0, y, .010), r, (h * 1.1, h), p, 'over', 'head', n=48)
    for k in range(8):
        a = k * TAU / 8 + .4
        stud('trava', (.196 * math.sin(a), 1.079, .010 + .196 * math.cos(a)), (math.sin(a), 0, math.cos(a)), .011, 'over', solid('#5b6678', shine=.8), 'head', h=.7, sides=8)

    # Casco branco em volta da bolha: deixa o rosto livre e cobre o alto, os lados e a nuca.
    def lines(s, col):
        az, el = polar(s.p)
        return blend(col, col * .5, .6 * smooth(1.0, .3, np.abs(np.abs(az) - 112)) * (el < 50) + .6 * smooth(1.0, .3, np.abs(el - 50)) * (np.abs(az) > 60))
    white = solid(WHITE, lines, gloss=.5, grime=.05)
    shell = face.shell(bubble, g=lambda v: .012 + .012 * smooth(0, .12, v))
    grid('casco', shell, 64, 0, 'over', white, 'head', vs=[0, .03, .08, .15, .24, .35, .48, .62, .76, .9, 1], lip=(.012, 0), lip_depth=.016)
    rim('casco-borda', shell, .020, .009, solid('#dfe4ea', gloss=.6), .015, 72)
    # Viseira de ouro, levantada na testa: aparece por baixo da aba do casco.
    def golden(s):
        az, el = polar(s.p)
        t = el + 10 * (np.abs(az) / 60) ** 2.4
        col = np.repeat(rgb('#ffc21f')[None], len(az), 0)
        col = blend(col, rgb('#fff1b0'), smooth(37, 31, t) + .9 * smooth(3.4, .8, np.abs(t - 45 - .10 * az)))
        col = blend(col, rgb('#a85a08'), .85 * smooth(3.2, 1.0, np.abs(t - 39.5)) + .6 * smooth(50, 62, t))
        return col, np.ones(len(az))
    patch('viseira-ouro', bubble, (-60, 60), lambda u, v: mix(30 - 16 * np.abs(2 * u - 1) ** 2.4, 66, v), golden, 34, 7, g=.010, solid_=.006)
    us = np.linspace(-60, 60, 34)
    P, N = bubble.facing(us, 30 - 16 * np.abs(us / 60) ** 2.4, .013)
    trim('viseira-ouro-aro', P, N, .012, .007, 'over', solid('#c9ced6', shine=.7), 'head', closed=False)
    for k in (1, -1):  # dobradiças da viseira
        p, n = bubble.facing(k * 74, 4, .020)
        stud('dobradica', p, n, .034, 'over', solid('#d7dde5', shine=.3), 'head', h=.45, sides=20)
        stud('dobradica-parafuso', p + n * .014, n, .015, 'over', chrome(), 'head', h=.6, sides=12)
        # Lanternas: caixa branca com dois faróis acesos, uma de cada lado.
        at = bubble.at(k * 64, 33, .050)
        block('lanterna', at, (.062, .092, .088), 'over', white, 'head')
        block('lanterna-frente', at + (0, 0, .045), (.052, .082, .010), 'over', solid(DARK), 'head')
        for dy in (.020, -.020):
            stud('farol-aro', at + (0, dy, .049), (0, 0, 1), .0185, 'over', chrome(), 'head', h=.35, sides=14)
            stud('farol', at + (0, dy, .053), (0, 0, 1), .0135, 'over', glow('#fff3c4', lambda s: np.ones(len(s.x)) * .6), 'head', h=.5, sides=12)
    top = bubble.at(0, 72, .046)  # câmera no alto
    block('camera', top, (.060, .036, .070), 'over', white, 'head')
    stud('camera-lente', top + (0, 0, .036), (0, 0, 1), .0135, 'over', solid('#12151f', shine=.5), 'head', h=.6, sides=12)


# ---------- Tronco ----------
def torso():
    f = Figure('m')
    f.neck()
    y = lambda s: s.y
    flaps = both(bellows(y, .034, .5, lambda s: smooth(.865, .835, s.y)), seam(y, .872), seam(y, 1.028), seam(lambda s: np.abs(s.x), .100, k=.45))
    f.wrap('tronco', pano(WHITE, flaps, weave=1.1, depth=.3), .700, 1.080, lambda q: .030 + .012 * smooth(.86, .95, q) - .012 * smooth(1.02, 1.08, q), rows=16, cols=44)
    f.wrap('peito-rigido', pano(WHITE, both(mission, seam(y, .884, k=.4), seam(y, 1.018, k=.4)), weave=.6, depth=.18), .872, 1.036, .0455, rows=6, cols=44, lip=(.010, .010))
    torus('anel-gola', (0, 1.062, .006), .146, (.017, .014), chrome('#a9b4c4'), 'body', 'chest', n=44, kz=.95)
    f.belt(.768, .020, chrome('#aeb8c6'), .043, 'anel-cintura')
    for k in range(10):
        p, n = f.spot(k * 36 + 18, .768, .050)
        stud('anel-trava', p, n, .010, 'body', solid('#5b6678', shine=.8), 'spine', h=.6, sides=8)
    c = np.array([.010, .930, .171])  # painel de controle no peito

    def front_(s, col):
        x, yy, on = s.x - c[0], s.y - c[1], s.n[:, 2] > .7
        for x0, x1, y0, y1, tone in ((-.062, -.018, .006, .034, '#c9d1db'), (-.012, .030, -.002, .034, '#dfe5ec'), (-.062, -.030, -.036, -.008, '#b9c2ce')):
            col = blend(col, rgb(tone), (x > x0) & (x < x1) & (yy > y0) & (yy < y1) & on)
            edge = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(yy - y0, y1 - yy))
            col = blend(col, col * .35, smooth(.0016, .0006, np.abs(edge)) * on * .8)
        for i in range(5): col = blend(col, rgb(DARK), (np.abs(x + .056 - i * .009) < .0026) & (np.abs(yy - .020) < .009) & on)
        return col

    def dial(s, col):
        x, yy = s.x - c[0] - .054, s.y - c[1] - .012
        col = blend(col, rgb(DARK), (np.hypot(x, yy) > .0115) & (np.abs(np.sin(np.arctan2(yy, x) * 6)) < .32))
        return blend(col, rgb(RED), np.abs(x * .8 - yy) < .0012)
    block('painel', c, (.150, .088, .058), 'body', solid('#e7ebf0', front_, gloss=.3), 'chest')
    block('painel-aba', c + (0, .050, -.006), (.120, .018, .044), 'body', solid('#d5dbe3'), 'chest')
    stud('mostrador-aro', c + (.054, .012, .030), (0, 0, 1), .0205, 'body', chrome(), 'chest', h=.4, sides=20)
    stud('mostrador', c + (.054, .012, .0345), (0, 0, 1), .0165, 'body', solid('#fbfbf6', dial), 'chest', h=.12, sides=20)
    for i, tone in enumerate((RED, '#3a7bd5', '#f2b632')): stud('chave', c + (-.052 + i * .024, -.022, .031), (0, .2, 1), .0085, 'body', solid(tone), 'chest', h=1.1, sides=10)
    stud('luz', c + (.030, -.026, .030), (0, 0, 1), .0065, 'body', glow('#4dff9a'), 'chest', h=.5, sides=8)
    for k, x in ((1, .088), (-1, -.068)):  # conectores e mangueiras que vão para a mochila
        stud('conector', (x, .888, .150), (k * .5, -.3, 1), .020, 'body', chrome('#c96a52' if k > 0 else '#5f86c9'), 'chest', h=.7, sides=14)
        hose('mangueira', [(x, .884, .160), (x + k * .050, .835, .165), (k * .195, .840, .070), (k * .185, .850, -.080), (k * .120, .880, -.150)], .0135, solid('#dfe3e9', bellows(lambda s: s.v, 1 / 24, .7)), ribs=14, sides=9)


def arms():
    f = Figure('m')
    x = lambda s: np.abs(s.x)
    fold = lambda s: smooth(.245, .262, np.abs(s.x)) * smooth(.345, .33, np.abs(s.x))
    cloth = pano(WHITE, both(bellows(x, .020, .6, fold), band(x, .246, .0052, RED), seam(x, .165, k=.5), seam(x, .352, k=.5), flag), weave=1.1, depth=.28)
    R = curve([(.10, .088), (.15, .090), (.20, .086), (.245, .076), (.30, .072), (.35, .070), (.40, .062)])
    f.sleeves(cloth, lambda q: R(q) + .0032 * np.cos(q / .020 * TAU) * smooth(.25, .262, q) * smooth(.345, .332, q), end=.402, root=.086, cols=24, vs=[0, .06, .13, .20, .3, .40, .46, .50, .54, .58, .62, .66, .70, .74, .78, .82, .88, 1])
    cuffs('anel-pulso', [(.398, .061), (.426, .061)], .399, .424, chrome('#a9b4c4'), lip=(.005, .005), rows=2)

    def tips(s, col):
        col = blend(col, rgb('#9aa9bd'), smooth(.528, .534, np.abs(s.x)))
        return blend(col, col * .5, .7 * smooth(.0024, .0008, np.abs(np.abs(s.x) - .531)) + .5 * smooth(.0022, .0008, np.abs(np.abs(s.x) - .468)))
    hands(.418, pano(WHITE, tips, weave=1.2, depth=.3), .0105, 'luva')
    cuffs('luva-punho', [(.424, .062), (.450, .055)], .425, .450, pano('#d9dee6'), rows=2, lip=(.004, .004))
    lines = lambda s, col: blend(col, rgb('#5c6b84'), (np.abs(((s.x * 170) % 1) - .5) < .13) & (np.abs(s.z - .012) < .019) & (s.n[:, 1] > .5))
    block('caderno', (.350, AY + .076, .012), (.050, .014, .052), 'body', solid('#fffdf4', lines), [['LowerArmL', 1]])  # lista de tarefas no punho


def pack():
    """Mochila de suporte de vida, com a faixa vermelha, a tampa e a unidade de resgate embaixo."""
    name = lambda s, col: blend(col, rgb(DARK), .9 * letters('ELO 1', -s.x, s.y - .930, .030) * back(s) * (s.n[:, 2] < -.6))
    white = pano(WHITE, both(band(lambda s: s.y, 1.052, .010, RED), seam(lambda s: s.y, .985), seam(lambda s: np.abs(s.x), .098), name), weave=1.0, depth=.16)
    block('mochila', (0, .955, -.215), (.292, .270, .128), 'body', white, 'chest', axis=1, ch=.022)
    block('mochila-alto', (0, 1.102, -.196), (.210, .050, .096), 'body', white, 'chest', ch=.016)
    block('resgate', (0, .795, -.196), (.262, .076, .104), 'body', solid('#e3e7ec', both(seam(lambda s: np.abs(s.x), .07), seam(lambda s: s.y, .795, k=.4))), 'chest', ch=.014)
    for k in (1, -1):
        block('alca', (k * .105, 1.040, -.085), (.044, .030, .150), 'body', pano('#d4dae2'), 'chest', axis=2)
        stud('bico', (k * .120, .770, -.232), (k * .6, -.4, -1), .012, 'body', chrome(), 'chest', h=.8, sides=10)
        block('lado', (k * .150, .960, -.200), (.018, .160, .080), 'body', solid('#cfd6df'), 'chest', axis=1)
    stud('valvula', (.060, .905, -.281), (0, 0, -1), .016, 'body', chrome('#c96a52'), 'chest', h=.7, sides=14)


# ---------- Pernas ----------
def legs():
    y = lambda s: s.y
    fold = lambda s: smooth(.285, .30, s.y) * smooth(.42, .405, s.y)
    cloth = pano(WHITE, both(bellows(y, .022, .6, fold), band(y, .520, .0060, RED), seam(y, .445, k=.5), seam(y, .262, k=.5)), weave=1.1, depth=.3)
    R = curve([(.10, .066), (.20, .077), (.28, .080), (.36, .080), (.45, .085), (.58, .086), (.66, .072)])
    trousers(cloth, lambda q: R(q) + .0034 * np.cos(q / .022 * TAU) * smooth(.288, .30, q) * smooth(.42, .408, q), y0=.150, hip=.030, rows=22, cols=24)

    def knee():
        fn = leg_at(lambda q: R(q) + .008, .318, .392)
        grid('joelheira', lambda u, v: fn((np.asarray(u) - .5) * .42, v), 12, 5, 'legs', pano('#dfe4ea', seam(y, .355, k=.4)), [['UpperLegL', .5], ['LowerLegL', .5]], closed=False, solid=.006)
    mirrored(knee)


def feet():
    boot = pano('#e9edf2', both(seam(lambda s: s.y, .190, k=.5), band(lambda s: s.y, .236, .0055, RED)), weave=1.0, depth=.25)
    boots(boot, solid('#707c8d'), .262, [(.05, .060), (.12, .068), (.20, .081), (.262, .086)], extra=lambda fn: hoop('bota-borda', fn, .95, .016, .007, pano('#d4dae2'), 28, part='feet', weight='boot'))

    def more():
        sole(solid('#5d6878'), .010, .024)
        for z in (.030, .072):
            P, N = along(shoe_at(.002), np.linspace(-.24, .24, 13) % 1, np.full(13, (z + .076) / .217))
            trim('tira', P, N, .015, .005, 'feet', solid(GREY), 'foot', closed=False)
    mirrored(more)
