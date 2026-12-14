# Recanto do Elo: os móveis da casa por dentro (shared/recanto-house.js). Ver scripts/recanto-world.mjs.
#
# blender -b --factory-startup -P scripts/blender/furniture.py -- furniture <saída sem extensão> [textura] [amostras]
#
# Um metro por unidade, pé no chão em y = 0 e frente em +Z (a cabeceira das camas fica em -Z). O jogo centraliza cada móvel
# pela caixa dele e conta quantos quadradinhos de meio metro ocupa: quem já decorou a casa continua com tudo no lugar, por
# isso a largura e o fundo não mudam de tamanho sem conferir tests/recanto-furniture.test.mjs.
# kind 'glass' acende à noite (abajures, fogo da lareira, televisão).
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
from elo_kit import PIECES, TAU, blend, block, curve, grid, heart, heart_at, mix, noise, rgb, smooth, stud, sweep, tube
from farm_kit import ball, bin_, hoop, lathe, mark, model, plain, shaded, slats, stripes, turned, wood
from home_kit import (BLUSH, BOOKS, CERAMIC, CHROME, CLAY, DARK_METAL, GOLD, GREEN, HONEY, LILAC, MILK, MINT, MUSTARD, NAVY, ROSE, SAGE, SKY, TEAL, W, WALNUT, basket, bloom, books, candle,
                      ceramic_tiles, cloth, couple, drape, drawer, fabric, foot, four, frame, glow, mug, pile_of_books, pillow, posy, pot, pull, scallop, soft, turned_leg, vase, velvet)

LINEN, SHEET = fabric('#fffaf2', dark=.62), fabric('#fdf3e6', dark=.6)
RED = plain('#d9534f', light=.3)


# ---------- Quarto ----------
def sleep(p, w, d, y, quilt, band, pillows, back=0.0, foot_fall=.0, side=.17, h=.16):
    """Colchão, coberta com a dobra de cima e travesseiros. y: onde o colchão apoia."""
    top = y + h
    soft('colchao', p, (0, y + h / 2, 0), (w, h, d), SHEET, e=.2, f=.3, nu=20, nv=6)
    reach = d * .68
    drape('coberta', p, (w + .035, reach), top + .022, (side, foot_fall, 0), quilt, centre=(0, d / 2 - reach / 2 + (.02 if foot_fall else -.01)), n=(6, 6))
    drape('dobra', p, (w + .05, .2), top + .036, (side * .82, 0, 0), band, centre=(0, d / 2 - reach - .02), n=(6, 2), puff=.006)
    for x, size, paint in pillows: pillow(p, (x, top + .075, -d / 2 + .17 + back), (size, .15, .3), paint, tilt=20, name='travesseiro')


def headboard(p, w, z, y0, low, high, paint, thick=.05, n=12, bow=.5):
    """Cabeceira de madeira com o topo em arco."""
    arc = lambda u: mix(low, high, np.maximum(np.sin(u * np.pi), 0) ** bow)
    grid('cabeceira', lambda u, v: (mix(-w / 2, w / 2, u), mix(y0, arc(u), v), np.full_like(u, z + thick / 2)), n, 2, p, paint, closed=False, solid=thick, inner=.5)
    x = np.linspace(-w / 2, w / 2, n + 1)
    sweep('cabeceira-borda', np.stack([x, arc(np.linspace(0, 1, n + 1)) + .008, np.full(n + 1, z)], 1), (0, 1, 0), thick + .03, .032, p, paint, ch=.01)


def beds():
    # Solteiro: madeira mel, coração vazado e colcha de xadrez verde.
    p = model('Bed_Single', 1.6)
    w, d, oak = .86, 1.76, W['honey']
    headboard(p, w - .04, -d / 2 + .04, .12, .56, .7, wood(HONEY, 1, planks=.135, across=0))
    for s in (1, -1):
        lathe('poste', p, (s * (w / 2 - .02), 0, -d / 2 + .045), [(.026, 0), (.034, .08), (.034, .6), (.026, .62), (.042, .66), (.02, .71), (0, .715)], oak[1], 10, sharp=50, dup='poste')
        lathe('poste-pe', p, (s * (w / 2 - .02), 0, d / 2 - .045), [(.026, 0), (.034, .08), (.034, .36), (.026, .375), (.04, .41), (.02, .45), (0, .455)], oak[1], 10, sharp=50, dup='poste-pe')
        block('lateral', (s * (w / 2 - .02), .2, 0), (.035, .11, d - .12), p, oak[2], axis=2, dup='lateral')
    block('peseira', (0, .27, d / 2 - .045), (w - .07, .22, .035), p, wood(HONEY, 1, planks=.135, across=0), ch=.008)
    block('peseira-topo', (0, .385, d / 2 - .045), (w - .06, .03, .055), p, oak[0])
    mark(p, heart, (0, .54, -d / 2 + .066), .07, .016, plain('#fff0da'))
    sleep(p, w - .08, d - .12, .2, cloth('#f5f1e0', 'check', ('#5fa693',), .15), fabric('#fffaf2', 'stripe', ('#86c8b8',), .05), [(0, .56, LINEN)], back=.03, side=.13)
    pillow(p, (.02, .47, -.5), (.3, .11, .26), fabric('#e56f86', 'hearts', ('#fff0da',), .075), tilt=38, name='almofadinha')

    # Casal: postes torneados e colcha de retalhos.
    p = model('BedDouble', 1.9)
    w, d, oak = 1.27, 1.9, W['walnut']
    headboard(p, w - .1, -d / 2 + .05, .12, .58, .8, oak[0], bow=.8)
    for s in (1, -1):
        for z, h in ((-d / 2 + .05, .74), (d / 2 - .05, .46)):
            lathe('poste', p, (s * (w / 2 - .045), 0, z), [(.03, 0), (.044, .06), (.03, .12), (.042, .16), (.042, h * .62), (.028, h * .68), (.04, h * .78), (.024, h * .84), (.044, h * .92), (.022, h), (0, h + .012)], oak[1], 10, sharp=50, dup=f'poste{h}')
        block('lateral', (s * (w / 2 - .045), .21, 0), (.045, .13, d - .14), p, oak[2], axis=2, dup='lateral')
    headboard(p, w - .1, d / 2 - .05, .12, .34, .42, oak[0], thick=.04, bow=.8)
    for s in (1, -1): blossom(p, (s * .2, .56, -d / 2 + .08), .035)
    mark(p, heart, (0, .63, -d / 2 + .078), .085, .02, plain(ROSE, light=.3))
    sleep(p, w - .14, d - .15, .22, cloth('#fff6e8', 'quilt', (ROSE, '#f6c6ca', MUSTARD, '#9fcfc4', '#f3a48f'), .17), fabric('#f8c9cc', 'dots', ('#fffaf2',), .05), [(.28, .5, LINEN), (-.28, .5, LINEN)], back=.04, side=.15)
    for s, tone in ((.14, '#f0b441'), (-.14, '#86c8b8')): pillow(p, (s, .5, -.5), (.27, .11, .24), fabric(tone, 'daisies', ('#fffaf2', '#e56f86'), .08), tilt=40, turn=s * 60, name='almofadinha')

    # King: cabeceira estofada em gomos, pés dourados e manta de tricô.
    p = model('Bed_King', 1.9)
    w, d, blue = 1.46, 1.94, velvet('#3d7f92')
    n = 7
    for k in range(n):
        q = (k + .5) / n
        high = .74 + .12 * math.sin(q * math.pi)
        soft('gomo', p, (mix(-w / 2, w / 2, q), (.16 + high) / 2, -d / 2 + .07), (w / n + .012, high - .16, .13), blue, e=.6, f=.28, nu=12, nv=8, dup='gomo')
    soft('base', p, (0, .2, .04), (w, .2, d - .1), blue, e=.16, f=.4, nu=24, nv=6)
    four(p, w - .16, d - .2, .12, top=.026, low=.014, paint=GOLD, lean=.015)
    sleep(p, w - .05, d - .16, .27, cloth('#fffaf2', 'stripe', ('#f3e7d6',), .16), fabric('#f3e7d6', dark=.6), [(.34, .6, LINEN), (-.34, .6, LINEN)], back=.07, foot_fall=.15, side=.15, h=.15)
    drape('manta', p, (w + .02, .48), .462, (.2, 0, 0), knit('#f0b441'), centre=(0, .46), n=(6, 3), puff=.006)
    for s in (1, -1): fringe(p, (s * (w / 2 + .012), .24, .46), .46, '#f0b441', side=s)
    for s, tone, kind in ((.2, '#e56f86', None), (-.2, '#f8c9cc', 'hearts')): pillow(p, (s, .56, -.46), (.32, .12, .28), fabric(tone, kind, ('#e56f86',), .08), tilt=42, turn=s * 40, name='almofadinha')

    # Beliche: pintado de creme, uma coberta de estrelas e outra de listras.
    p = model('Bed_Bunk', 1.8)
    w, d, milk = .88, 1.78, W['milk']
    for s in (1, -1):
        for z in (1, -1):
            block('poste', (s * (w / 2 - .035), .7, z * (d / 2 - .035)), (.07, 1.4, .07), p, milk[1], axis=1, dup='poste')
            ball('poste-bola', (s * (w / 2 - .035), 1.425, z * (d / 2 - .035)), .042, p, W['honey'][1], dup='poste-bola')
        for y in (.2, .94): block('lateral', (s * (w / 2 - .035), y, 0), (.04, .12, d - .12), p, W['honey'][2], axis=2, dup='lateral')
    for y in (.3, .52, 1.06, 1.26):
        for z in (1, -1):
            if z > 0 and y in (.52,): continue
            block('travessa', (0, y, z * (d / 2 - .035)), (w - .1, .07, .03), p, W['honey'][0], dup='travessa')
    block('grade', (-(w / 2 - .035), 1.2, 0), (.03, .06, d - .12), p, W['honey'][2], axis=2)
    block('grade', (w / 2 - .035, 1.2, -.28), (.03, .06, d * .62), p, W['honey'][2], axis=2)
    block('grade-fim', (w / 2 - .035, 1.1, .26), (.03, .26, .04), p, milk[1], axis=1)
    for y, quilt, band, tone in ((.2, cloth('#f2745f', 'stripe', ('#fff0da', '#f0b441'), .13), fabric('#fff6e8'), '#8fbfe0'), (.94, cloth('#4b61a0', 'stars', ('#ffe08a',), .15), fabric('#cfe3f3'), '#f0b441')):
        soft('colchao', p, (0, y + .09, 0), (w - .12, .13, d - .13), SHEET, e=.2, f=.35, nu=20, nv=6, dup='colchao')
        drape('coberta', p, (w - .1, 1.16), y + .172, (.07, 0, 0), quilt, centre=(0, d / 2 - .66), n=(6, 5))
        drape('dobra', p, (w - .09, .17), y + .184, (.06, 0, 0), band, centre=(0, d / 2 - 1.27), n=(6, 2), puff=.004)
        pillow(p, (0, y + .205, -d / 2 + .25), (.52, .12, .27), fabric('#fffaf2', 'dots', (tone,), .06), tilt=10, name='travesseiro')
    for s in (1, -1): sweep('escada', [(w / 2 + .06, 0, .5 + s * .13), (w / 2 + .015, 1.2, .5 + s * .13)], (0, 0, 1), .035, .035, p, milk[1], dup='escada')
    for k in range(4): block('degrau', (w / 2 + .052 - k * .011, .2 + k * .25, .5), (.034, .034, .28), p, W['honey'][2], axis=2, dup='degrau')


def blossom(p, at, r, tone='#f8c9cc'):
    bloom(p, at, (0, 0, 1), r, tone)


def knit(base):
    """Tricô: trancinhas em relevo pintado, acompanhando o pano."""
    b = rgb(base)

    def make(at):
        def paint(s):
            a, c = at(s)
            k = a / .05
            f = k - np.floor(k) - .5
            stitch = np.sin((c / .028 + np.abs(f) * 1.6) * TAU)
            col = b * (.92 + .13 * stitch * (np.abs(f) < .42) + .05 * noise(s.p, 60))[:, None]
            return shaded(s, blend(col, col * .68, smooth(.4, .48, np.abs(f))), .5), np.zeros(len(a))
        return paint
    make.flat = True
    return make


def fringe(p, at, long, tone, side=1, n=16):
    """Franja na beirada de um pano (ao longo de z)."""
    x, y, z = at

    def strands(s):
        k = s.u * n
        f = np.abs(k - np.floor(k) - .5)
        return shaded(s, blend(np.repeat(rgb(tone)[None], len(f), 0), rgb(tone) * .5, smooth(.3, .46, f)), .6), np.zeros(len(f))
    grid('franja', lambda u, v: (x + side * .004 + .004 * np.sin(u * n * TAU), y - .05 * (1 - v), mix(z + long / 2, z - long / 2, u) if side > 0 else mix(z - long / 2, z + long / 2, u)), n, 1, p, strands, closed=False, solid=.006, inner=1)


def bedside():
    p = model('NightStand_1', .9)  # redondo na frente, com o livro da noite e uma caneca
    for x in (1, -1):
        for z in (1, -1): turned_leg(p, x * .165, z * .165, .2, r=.022)
    block('caixa', (0, .275, 0), (.39, .16, .39), p, W['honey'][0], ch=.012)
    block('tampo', (0, .365, .002), (.43, .028, .43), p, W['honey'][0], ch=.01)
    drawer(p, (0, .275, .195), (.31, .115), W['milk'][0])
    scallop('saia', p, -.17, .17, .197, .192, 4, .028, .012, W['honey'][0])
    top = pile_of_books(p, (-.07, .379, .03), (1, 2))
    frame(p, (.09, .379, -.1), (.12, .15), W['walnut'][0], couple, turn=-18)
    mug(p, (.11, .379, .1), ROSE)
    block('marcador', (-.07, top + .001, .03), (.012, .003, .15), p, RED, axis=2, ch=.001, dense=.5)
    p = model('NightStand_3', .9)  # duas gavetas, menta, com despertador e flores
    four(p, .33, .33, .08, top=.026, low=.02, paint=W['honey'][1])
    block('caixa', (0, .22, 0), (.4, .29, .4), p, W['mint'][1], ch=.014)
    block('tampo', (0, .375, .002), (.43, .026, .43), p, W['honey'][0], ch=.01)
    for y in (.153, .287): drawer(p, (0, y, .2), (.34, .115), W['milk'][0], dup='gaveta-criado')
    clock(p, (-.09, .388, .05), .055)
    vase(p, (.1, .388, -.06), .1, .036, '#f8c9cc', ('#fff3d6', '#f28bb0'), 5, 4, .055)
    block('lenco', (.02, .391, .0), (.3, .004, .24), p, fabric('#fffaf2', 'dots', (ROSE,), .035), ch=.002)


def clock(p, at, r):
    """Despertador de duas campainhas."""
    x, y, z = at

    def face(s):
        dx, dy = s.x - x, s.y - y - r * 1.15
        q, a = np.hypot(dx, dy) / r, np.arctan2(dx, dy)
        col = np.repeat(rgb('#fffaf0')[None], len(q), 0)
        col = blend(col, rgb('#6b4230'), (np.abs(q - .72) < .07) * (np.abs(((a / TAU * 12) + .5) % 1 - .5) < .1) * 1.0)
        for ang, long, wide in ((.9, .62, .05), (-1.05, .42, .07)):
            run, off = dx * math.sin(ang) + dy * math.cos(ang), dx * math.cos(ang) - dy * math.sin(ang)
            col = blend(col, rgb('#3a3d4d'), (run > 0) * (run < long * r) * (np.abs(off) < wide * r) * 1.0)
        return col, np.zeros(len(q))
    with turned(0):
        tube('relogio', [(x, y + r * 1.15, z - r * .45), (x, y + r * 1.15, z - r * .3), (x, y + r * 1.15, z + r * .32), (x, y + r * 1.15, z + r * .45)], lambda t: r * (.86 if t in (0, 1) else 1.02), p, plain(ROSE, light=.3), sides=18, up=(0, 1, 0), sharp=45)
        stud('relogio-face', (x, y + r * 1.15, z + r * .44), (0, 0, 1), r * .84, p, face, h=.08, sides=18)
        for s in (1, -1):
            stud('campainha', (x + s * r * .55, y + r * 2.1, z), (s * .45, 1, 0), r * .42, p, GOLD, h=.8, sides=10, dup='campainha')
            tube('relogio-pe', [(x + s * r * .5, y + r * .35, z), (x + s * r * .75, y, z)], r * .12, p, GOLD, sides=5, up=(0, 0, 1), dup='relogio-pe')


def chests():
    p = model('Drawer_1', 1.5)  # cômoda baixa: duas gavetas largas, toalhinha, flores e caixa de joias
    w, d, oak = 1.25, .48, W['walnut']
    four(p, w - .24, d - .16, .17, top=.032, low=.018, paint=W['honey'][1], lean=.035)
    block('caixa', (0, .375, 0), (w, .42, d), p, oak[0], ch=.022)
    for s in (1, -1):
        for y in (.275, .472): drawer(p, (s * .3, y, d / 2), (.57, .175), W['milk'][0], metal=GOLD, style='cup', dup='gaveta-comoda')
    drape('toalhinha', p, (.5, .3), .59, (0, .07, 0), cloth('#fffaf2', 'daisies', ('#f4a7b5', '#f0b441'), .075), centre=(0, d / 2 - .155), n=(5, 4), solid=.006, wave=.004, r=.015, puff=0)
    vase(p, (-.38, .586, -.02), .17, .06, TEAL, ('#ffc94d', '#f28bb0', '#fff3d6'), 7, 2, .1)
    bin_('joias', p, (.06, .596, .0), (.2, .07, .14), wood(ROSE, 0, grain=.05), wall=.012, floor=.05)
    for k, tone in enumerate(('#ffe08a', '#8fbfe0', '#f28bb0', '#ffe08a')): ball('joia', (-.0 + k * .04, .655, .02 * (-1) ** k), .018, p, plain(tone, light=.4), dup='joia' + tone)
    frame(p, (.42, .586, -.06), (.17, .2), W['honey'][0], couple, turn=-10)
    p = model('Drawer_4', 1.6)  # cômoda alta: quatro gavetas coloridas, cesto e velas
    four(p, w - .24, d - .16, .16, top=.034, low=.02, paint=W['honey'][1], lean=.03)
    block('caixa', (0, .52, 0), (w, .73, d), p, W['honey'][0], ch=.022)
    tones = ('mint', 'rose', 'sky', 'milk')
    for k, (s, y) in enumerate(((-1, .7), (1, .7), (-1, .345), (1, .345))): drawer(p, (s * .3, y, d / 2), (.56, .32), W[tones[k]][0], knobs=2, r=.02)
    basket(p, (.36, .885, 0), .12, .14)
    for k, tone in enumerate(('#f8c9cc', '#fffaf2', '#86c8b8')): pillow(p, (.36 + (k - 1) * .06, 1.02, .0), (.06, .1, .15), fabric(tone), name='toalha', dup='toalha' + tone)
    for k, h in enumerate((.12, .085, .15)): candle(p, (-.46 + k * .075, .885, .03 * (-1) ** k), h)
    mirror(p, (-.04, .885, -.12), .17, W['walnut'][0])


def mirror(p, at, r, rim, stand=True):
    """Espelho redondo de mesa ou de parede."""
    x, y, z = at

    def glass(s):
        k = (s.x - x) / r * .7 + (s.y - y) / r * .7
        col = mix(rgb('#a9d3e8'), rgb('#e8f6fb'), smooth(-.4, 1.4, k)[:, None])
        return blend(col, rgb('#ffffff'), .8 * (smooth(.1, .07, np.abs(k - .35)) + .7 * smooth(.04, .02, np.abs(k - .6)))), np.zeros(len(k))
    cy = y + r + (.05 if stand else 0)
    stud('espelho', (x, cy, z + .004), (0, 0, 1), r, p, glass, h=.03, sides=28, dense=1.1)
    a = np.linspace(0, TAU, 29)
    tube('espelho-aro', [(x + r * math.sin(q), cy + r * math.cos(q), z) for q in a], .02, p, rim, sides=7, up=(0, 0, 1), sharp=70)
    stud('espelho-costas', (x, cy, z - .006), (0, 0, -1), r, p, W['honey'][1], h=.03, sides=28, dense=.4)
    if stand:
        block('espelho-base', (x, y + .016, z), (r * 1.1, .032, .12), p, W['walnut'][0], ch=.01)
        mark(p, heart, (x, cy + r + .02, z + .012), .034, .018, plain(ROSE, light=.3))


def closet():
    """Guarda-roupa: portas pintadas, espelho oval, coroa em ondas e caixas de chapéu em cima."""
    p = model('Closet', 1.7)
    w, d, h, milk = .94, .5, 1.6, W['milk']
    for x in (1, -1):
        for z in (1, -1): lathe('pezinho', p, (x * (w / 2 - .06), 0, z * (d / 2 - .06)), [(.03, 0), (.05, .035), (.035, .08), (.05, .1)], W['honey'][1], 10, sharp=50, dup='pezinho')
    block('caixa', (0, .1 + h / 2, 0), (w, h, d), p, milk[1], axis=1, ch=.018, dense=.7)
    block('rodape', (0, .15, .004), (w + .03, .1, d + .02), p, W['honey'][0])
    block('cornija', (0, 1.69, .006), (w + .04, .06, d + .035), p, W['honey'][0], ch=.016)
    scallop('coroa', p, -w / 2, w / 2, 1.715, d / 2 + .004, 5, .085, .03, W['honey'][0], up=True)
    mark(p, heart, (0, 1.765, d / 2 + .006), .05, .02, plain(ROSE, light=.3))
    z = d / 2
    for s in (1, -1):
        block('porta', (s * .222, .93, z + .012), (.425, 1.4, .034), p, W['rose'][1], axis=1, ch=.012, dup='porta')
        if s < 0:
            block('porta-painel', (s * .222, 1.26, z + .03), (.31, .58, .012), p, milk[1], axis=1, ch=.005)
            with turned(0): posy_panel(p, (s * .222, 1.26, z + .038))
        block('porta-painel', (s * .222, .53, z + .03), (.31, .46, .012), p, milk[1], axis=1, ch=.005, dup='porta-painel')
        pull(p, (s * .035, .92, z + .028), .16, GOLD)
    oval = lambda a: (np.sin(a) * .5, np.cos(a))
    mark(p, oval, (.222, 1.26, z + .026), .3, .02, W['honey'][1], 32, 'espelho-aro')

    def shine(s):
        k = (s.x - .222) / .15 * .5 + (s.y - 1.26) / .28 * .8
        col = mix(rgb('#a4d0e6'), rgb('#ecf8fc'), smooth(-.5, 1.2, k)[:, None])
        return blend(col, rgb('#ffffff'), .85 * (smooth(.09, .06, np.abs(k - .15)) + .7 * smooth(.04, .02, np.abs(k - .36)))), np.zeros(len(k))
    mark(p, oval, (.222, 1.26, z + .036), .265, .014, shine, 32, 'espelho')
    for k, (x, r, hh, tone) in enumerate(((-.24, .17, .12, '#86c8b8'), (-.22, .135, .1, '#f0b441'))):
        y = 1.72 + (.125 if k else 0)
        lathe('chapeleira', p, (x, y, -.04), [(r * .95, 0), (r * .95, hh * .7), (r, hh * .7), (r, hh), (0, hh + .004)], fabric(tone, 'stripe', ('#fffaf2',), .05, at=lambda s: (s.u * 1.0, s.v)), 18, sharp=40)
        hoop(p, (x, y + hh * .62, -.04), r * 1.0, .02, plain(ROSE, light=.3), 18)
    soft('mala', p, (.2, 1.79, -.04), (.36, .14, .26), plain('#b5734a', light=.2), e=.3, f=.35, nu=16, nv=6)
    for s in (1, -1): block('mala-cinta', (.2 + s * .09, 1.79, -.04), (.022, .146, .268), p, W['walnut'][2], ch=.004, dup='mala-cinta')


def posy_panel(p, at):
    """Ramo pintado em relevo na porta."""
    x, y, z = at
    for k, (dx, dy, r, tone) in enumerate(((0, .12, .05, '#f28bb0'), (-.07, .02, .04, '#ffc94d'), (.07, .0, .042, '#8fbfe0'), (-.01, -.08, .046, '#f28bb0'), (.05, -.16, .03, '#ffc94d'))): bloom(p, (x + dx, y + dy, z), (0, 0, 1), r, tone, '#fff3d6')
    for dx, dy, a in ((-.06, .1, .7), (.07, .1, -.7), (-.07, -.1, 2.2), (.0, .21, 0), (.02, -.22, 3.0)):
        mark(p, lambda q: (np.sin(q) * .42, np.cos(q) * (1 - .25 * np.abs(np.sin(q)))), (x + dx, y + dy, z - .002), .045, .008, GREEN, 12, 'folha-porta')


def desk():
    p = model('Desk', 1.8)
    w, d, oak = 1.44, .66, W['honey']
    block('tampo', (0, .715, 0), (w, .04, d), p, wood(HONEY, 0, planks=.165, across=2), ch=.014)
    for x in (w / 2 - .06, w / 2 - .46):
        for z in (1, -1): foot(p, x, z * (d / 2 - .07), .34, top=.03, low=.02, paint=oak[1], dup='pe-mesa')
    for z in (1, -1): foot(p, -w / 2 + .07, z * (d / 2 - .07), .7, top=.034, low=.022, paint=oak[1], lean=(-.0, 0), dup='pe-comprido')
    block('gaveteiro', (w / 2 - .26, .52, -.005), (.48, .36, d - .06), p, W['milk'][1], ch=.012)
    for k, tone in enumerate(('sky', 'milk', 'rose')): drawer(p, (w / 2 - .26, .64 - k * .115, d / 2 - .036), (.43, .1), W[tone][0], r=.015)
    block('fundo', (-.2, .58, -d / 2 + .05), (1.0, .2, .025), p, oak[0])
    y = .735
    # Luminária, caderno aberto, lápis, livros e plantinha.
    stud('luz-base', (-.55, y, -.14), (0, 1, 0), .075, p, plain(TEAL, light=.3), h=.35, sides=16)
    tube('luz-haste', [(-.55, y, -.14), (-.6, y + .17, -.16), (-.52, y + .3, -.12)], .009, p, GOLD, sides=6, up=(0, 0, 1))
    with turned(40, -.5, y + .3, -.11, tilt=38):
        lathe('luz-cupula', p, (0, -.1, 0), [(.085, 0), (.06, .05), (.03, .085), (.014, .1), (0, .1)], plain(TEAL, light=.3), 14, sharp=60, solid=.006, inner=.3)
        ball('luz-lampada', (0, -.075, 0), .032, p, glow('#ffd98a', '#fff6d0', y, y + .3), kind='glass')
    for s in (1, -1):
        with turned(s * 4, s * .088 - .12, y, .09): grid('caderno', lambda u, v, s=s: (mix(-.085, .085, u), .006 + .02 * np.sqrt(np.maximum(0, np.sin((u if s < 0 else 1 - u) * np.pi * .5))), mix(.12, -.12, v)), 4, 1, p, notebook(s), closed=False, solid=.008, inner=.4)
    tube('lapis', [(.08, y + .02, .2), (.1, y + .022, .1), (.12, y + .025, -.01)], .006, p, plain(MUSTARD, light=.3), sides=6)
    lathe('copo-lapis', p, (-.28, y, -.2), [(.036, 0), (.04, .09), (.034, .09), (.032, .04), (0, .04)], plain(ROSE, light=.3), 12, sharp=45)
    for k, tone in enumerate((MUSTARD, SKY, SAGE, CLAY)): tube('lapis-copo', [(-.28 + .012 * math.cos(k * 1.6), y + .045, -.2 + .012 * math.sin(k * 1.6)), (-.28 + .034 * math.cos(k * 1.6), y + .15 + .012 * k, -.2 + .034 * math.sin(k * 1.6))], .0055, p, plain(tone, light=.3), sides=6, up=(.1, 0, 1), dup='lapis-copo' + tone)
    top = pile_of_books(p, (.4, y, -.12), (0, 3, 2), (.2, .032, .15))
    pot(p, (.4, top, -.12), .045, .07, '#fff0da')
    for k in range(6): leaf(p, (.4, top + .06, -.12), k * 60, .09, .035, 55, GREEN, 'folha-mesa')
    mug(p, (.17, y, -.16), MINT)


def notebook(side):
    def paint(s):
        col = np.repeat(rgb('#fffaf0')[None], len(s.x), 0)
        line = np.abs((s.v * 11) % 1 - .5) > .42
        col = blend(col, rgb('#9cc3de'), (line & (s.v < .9)) * .8)
        if side > 0: col = blend(col, rgb('#e8536f'), smooth(1.08, .94, heart_at(s.u - .5, (s.v - .45) * 1.35, .26)))
        else: col = blend(col, rgb('#4a5a7a'), ((np.abs((s.v * 11 + .16 * np.sin(s.u * 60)) % 1 - .25) < .07) & (s.u > .12) & (s.u < .78) & (s.v < .84) & (s.v > .2)) * .8)
        return shaded(s, col, .7), np.zeros(len(col))
    return paint


def leaf(p, at, turn, long, wide, rise, paint, dup, droop=70, fold=.25, n=5, split=0, solid=.0025):
    """Folha que sai do caule: sobe `rise` graus e vai caindo `droop` até a ponta. split: recortes da costela-de-adão."""
    t = np.linspace(0, 1, n + 1)
    ang = np.radians(rise - droop * t)
    X, Y = np.concatenate([[0], np.cumsum(np.cos(ang[:-1]) * long / n)]), np.concatenate([[0], np.cumsum(np.sin(ang[:-1]) * long / n)])
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))

    def fn(u, v):
        q, side = np.interp(v, t, X), (u * 2 - 1)
        body = np.sin(np.clip(v, 0, 1) * np.pi) ** .62 * (1.15 - .5 * v)
        if split: body = body * (1 - .42 * split * (np.abs(side) > .6) * (np.sin(v * np.pi * 7) > .2))
        a = side * wide / 2 * np.maximum(body, .03)
        y = np.interp(v, t, Y) + fold * np.abs(a)
        return at[0] + q * s + a * c, at[1] + y, at[2] + q * c - a * s
    grid('folha', fn, 4, n * (3 if split else 1), p, paint, closed=False, solid=solid, sharp=70, inner=.5, dup=dup)


# ---------- Sala ----------
def legs_of(p, w, d, h=.12, paint=None): four(p, w, d, h, top=.03, low=.018, paint=paint or W['honey'][1], lean=.03)


def seams(p, at, size, tone, e=.3):
    """Vivo: o cordãozinho que contorna uma almofada."""
    a = np.linspace(0, TAU, 25)
    q = [(at[0] + size[0] / 2 * float(np.sign(np.sin(k)) * np.abs(np.sin(k)) ** e), at[1], at[2] + size[2] / 2 * float(np.sign(np.cos(k)) * np.abs(np.cos(k)) ** e)) for k in a]
    tube('vivo', q, .007, p, plain(tone, light=.2), sides=4, up=(0, 1, 0), sharp=80)


def sofas():
    # Poltrona: encosto em concha, manta no braço e almofada.
    p = model('Couch_Small2', 1.5)
    pink = velvet('#e58a94')
    legs_of(p, .62, .58, .13)
    soft('base', p, (0, .22, .02), (.8, .2, .78), pink, e=.5, f=.45, nu=24, nv=6)
    a = np.linspace(math.radians(-128), math.radians(128), 15)
    path = [(.36 * math.sin(k) * (1 + .04 * math.cos(k)), .4 + .15 * max(0, math.cos(k)) ** .8, -.36 * math.cos(k) + (.02 if math.cos(k) > 0 else 0)) for k in a[::-1]]
    tube('concha', path, lambda t: (.085 + .015 * math.sin(t * math.pi), .19 + .13 * max(0, math.cos(mix(-128, 128, t) * math.pi / 180)) ** .8), p, pink, sides=12, sharp=80)
    for s in (1, -1): stud('braco-ponta', (path[0][0] * s * (1 if path[0][0] > 0 else -1), .4, path[0][2] - .0), (s * .62 * (-1 if path[0][0] * s < 0 else 1) * s, 0, .9), .07, p, pink, h=.35, sides=12, dup='braco-ponta')
    soft('assento', p, (0, .37, .06), (.56, .15, .6), velvet('#f0a3aa'), e=.5, f=.5)
    seams(p, (0, .37, .06), (.565, 0, .605), '#fff0da', .5)
    for k in range(5): stud('botao', (.27 * math.sin((k - 2) * .55), .6, -.27 * math.cos((k - 2) * .55) + .0), (-math.sin((k - 2) * .55), .1, math.cos((k - 2) * .55)), .014, p, GOLD, h=.7, sides=8, dup='botao')
    pillow(p, (-.05, .52, -.1), (.32, .13, .3), fabric('#f0b441', 'daisies', ('#fffaf2', '#e56f86'), .09), tilt=62, turn=8)

    # Sofá de dois lugares, retrô, azul-petróleo com pés de palito.
    p = model('Couch_Medium1', 2.2)
    blue, w, d = velvet('#2f8a8c'), 2.18, .94
    legs_of(p, w - .5, d - .36, .17)
    soft('base', p, (0, .26, .02), (w - .12, .2, d - .12), blue, e=.28, f=.4, nu=24, nv=6)
    for s in (1, -1):
        with turned(0, s * (w / 2 - .1), .44, .03): soft('braco', p, (0, 0, 0), (.2, .42, d - .08), blue, e=.45, f=.42, nu=16, nv=8, dup='braco')
        soft('assento', p, (s * .45, .42, .09), (.89, .17, .68), velvet('#3f9b9b'), e=.3, f=.5)
        seams(p, (s * .45, .42, .09), (.895, 0, .685), '#8fd0c6', .3)
        with turned(0, s * .45, .65, -.27, tilt=-12): soft('encosto', p, (0, 0, 0), (.9, .46, .22), velvet('#3f9b9b'), e=.34, f=.42)
        for k in (-.2, .2): stud('botao', (s * .45 + k, .69, -.158), (0, .2, 1), .017, p, plain('#8fd0c6', light=.3), h=.6, sides=8, dup='botao')
    soft('costas', p, (0, .55, -.37), (w - .06, .56, .16), blue, e=.3, f=.35, nu=24, nv=8)
    pillow(p, (-.74, .64, -.03), (.36, .14, .34), fabric('#f0b441', 'stripe', ('#fffaf2', '#e56f86'), .11), tilt=58, turn=28)
    pillow(p, (.76, .64, -.03), (.36, .14, .34), fabric('#fff0da', 'hearts', ('#e56f86',), .1), tilt=58, turn=-28)

    # Sofá de três lugares, coral, braços redondos e manta xadrez.
    p = model('Couch_Large1', 2.6)
    body, seat, w, d = velvet('#d96a5b'), velvet('#e37f6d'), 2.44, .88
    legs_of(p, w - .5, d - .34, .1, W['walnut'][1])
    soft('base', p, (0, .2, .02), (w - .2, .22, d - .1), body, e=.22, f=.35, nu=24, nv=6)
    for s in (1, -1):
        soft('braco', p, (s * (w / 2 - .15), .31, .02), (.24, .42, d - .06), body, e=.35, f=.5, nu=16, nv=6, dup='braco')
        x = s * (w / 2 - .145)
        tube('braco-rolo', [(x, .54, d / 2 - .04), (x, .54, d / 2 - .08), (x, .54, 0), (x, .55, -d / 2 + .1)], lambda t: .145 * (.9 if t == 0 else 1), p, body, sides=14, up=(0, 1, 0), sharp=60, dup='braco-rolo')
        stud('braco-flor', (x, .54, d / 2 - .04), (0, 0, 1), .06, p, W['walnut'][1], h=.4, sides=12, dup='braco-flor')
    soft('costas', p, (0, .5, -.34), (w - .3, .68, .2), body, e=.25, f=.35, nu=24, nv=8)
    for k in (0, -1, 1):  # a do meio primeiro: as outras repetem a sombra dela
        soft('assento', p, (k * .62, .38, .09), (.62, .18, .68), seat, e=.3, f=.5, dup='assento')
        with turned(0, k * .62, .68, -.2, tilt=-12): soft('encosto', p, (0, 0, 0), (.62, .46, .22), seat, e=.34, f=.5, ears=.03, dup='encosto')
        stud('botao', (k * .62, .72, -.085), (0, .2, 1), .02, p, plain('#fff0da', light=.3), h=.6, sides=8, dup='botao')
    throw(p, w / 2 - .145, .54, .155, .02, .4)
    pillow(p, (-.82, .6, .0), (.38, .15, .36), fabric('#86c8b8', 'dots', ('#fffaf2',), .07), tilt=58, turn=24)
    pillow(p, (.56, .6, .02), (.34, .14, .32), fabric('#fff0da', 'stripe', ('#f0b441', '#e56f86'), .11), tilt=58, turn=-14)

    # Sofá em L, creme, com a parte comprida do lado direito.
    p = model('Couch_L', 2.8)
    body, seat, w, d = fabric('#e9dcc6', light=.2), fabric('#f4ead8', light=.2), 2.46, 1.92
    z0 = -d / 2  # costas
    for x, z in ((-w / 2 + .14, z0 + .14), (-w / 2 + .14, z0 + .74), (w / 2 - .14, z0 + .14), (w / 2 - .14, d / 2 - .14), (w / 2 - .76, d / 2 - .14)): foot(p, x, z, .1, top=.034, low=.024, paint=W['honey'][1])
    soft('base', p, (0, .2, z0 + .45), (w, .22, .88), body, e=.2, f=.35, nu=24, nv=6)
    soft('base-longa', p, (w / 2 - .45, .2, .02), (.9, .22, d - .04), body, e=.22, f=.35, nu=20, nv=6)
    soft('costas', p, (0, .52, z0 + .13), (w - .02, .76, .24), body, e=.2, f=.3, nu=24, nv=8)
    soft('braco', p, (-w / 2 + .12, .4, z0 + .45), (.24, .5, .88), body, e=.3, f=.4, nu=16, nv=8)
    soft('braco-longo', p, (w / 2 - .12, .4, z0 + .62), (.24, .5, 1.22), body, e=.25, f=.4, nu=16, nv=8)
    for x in (.03, -.66):
        soft('assento', p, (x, .38, z0 + .53), (.68, .18, .72), seat, e=.28, f=.5, dup='assento')
    soft('assento-longo', p, (w / 2 - .57, .38, .1), (.68, .18, d - .32), seat, e=.24, f=.5, nu=24, nv=8)
    for x in (.03, -.66, .7):
        with turned(0, x, .7, z0 + .31, tilt=-12): soft('encosto', p, (0, 0, 0), (.67, .48, .24), seat, e=.36, f=.55, ears=.04, dup='encosto')
    for at, size, tone, kind, marks, turn in (((-.82, .62, -.42), .4, '#5fa693', 'daisies', ('#fffaf2', '#f0b441'), 22), ((-.5, .6, -.36), .34, '#f0b441', None, (), -8), ((.62, .62, -.4), .4, '#e56f86', 'stripe', ('#fff0da',), -18)):
        pillow(p, at, (size, .15, size * .94), fabric(tone, kind, marks, .1), tilt=58, turn=turn)
    drape('manta', p, (.7, .5), .478, (.12, .0, 0), knit('#8fbfe0'), centre=(w / 2 - .5, .52), n=(5, 4), puff=.006)

    # Sofá clássico: madeira entalhada, veludo vinho com botões.
    p = model('Sofa2', 2)
    wine, w, d, oak = velvet('#a83e58'), 1.78, .67, W['walnut']
    for x in (-w / 2 + .12, 0, w / 2 - .12): turned_leg(p, x, d / 2 - .07, .16, r=.032, paint=oak[1], dup='perna-sofa')
    for x in (1, -1): foot(p, x * (w / 2 - .12), -d / 2 + .08, .16, paint=oak[1])
    block('quadro', (0, .19, .0), (w - .08, .08, d - .04), p, oak[0], ch=.02)
    scallop('quadro-saia', p, -w / 2 + .05, w / 2 - .05, .16, d / 2 - .018, 6, .04, .02, oak[0])
    soft('assento', p, (0, .3, .05), (w - .26, .2, d - .16), velvet('#bb4c66'), e=.22, f=.5, nu=28, nv=8)
    seams(p, (0, .3, .05), (w - .255, 0, d - .155), '#e9b23f', .22)
    hump = lambda q: .54 + .14 * np.maximum(np.sin(np.pi * q), 0) ** 1.2 + .03 * np.sin(np.pi * 3 * q) ** 2
    X = np.linspace(-w / 2 + .1, w / 2 - .1, 21)
    back = lambda u, v: (mix(-w / 2 + .1, w / 2 - .1, u), mix(.24, hump(u), v), -d / 2 + .13 - .05 * v + .05 * np.maximum(np.sin(v * np.pi), 0) ** .6 * np.sqrt(np.clip(8 * np.minimum(u, 1 - u), 0, 1)))
    grid('encosto', back, 20, 8, p, tufted('#a83e58', w - .2, .17), closed=False, solid=.1, inner=.7, sharp=70)
    for r_ in range(2):
        for k in range(8 - r_):
            u, v = (k + 1 + .5 * r_) / 9, .45 + .27 * r_
            q = [float(c) for c in back(np.array(u), np.array(v))]
            stud('botao', (q[0], q[1], q[2] - .002), (0, .1, 1), .013, p, plain('#e9b23f', light=.4), h=.7, sides=8, dup='botao')
    sweep('moldura', np.stack([X, hump(np.linspace(0, 1, 21)) + .012, np.full(21, -d / 2 + .06)], 1), (0, 1, 0), .075, .05, p, oak[0], ch=.016)
    mark(p, heart, (0, .735, -d / 2 + .09), .05, .03, GOLD)
    for s in (1, -1):
        x = s * (w / 2 - .09)
        tube('braco', [(x, .47, d / 2 - .06), (x, .47, d / 2 - .1), (x, .47, 0), (x, .5, -d / 2 + .1)], lambda t: .085 * (.88 if t == 0 else 1), p, wine, sides=12, up=(0, 1, 0), sharp=60, dup='braco')
        block('braco-lado', (x, .34, -.01), (.07, .24, d - .12), p, wine, axis=2, ch=.02, dup='braco-lado')
        stud('braco-rosa', (x, .47, d / 2 - .055), (0, 0, 1), .07, p, oak[1], h=.3, sides=14, dup='braco-rosa')
        stud('braco-rosa-miolo', (x, .47, d / 2 - .035), (0, 0, 1), .028, p, GOLD, h=.7, sides=10, dup='braco-rosa-miolo')
        tube('rolinho', [(x - s * .32, .455, .05), (x - s * .2, .455, .05), (x - s * .12, .455, .05)], .062, p, velvet('#e9b23f'), sides=12, up=(0, 0, 1), sharp=50, dup='rolinho')


def throw(p, x, y, r, z, wide):
    """Manta xadrez jogada por cima do braço redondo do sofá."""
    a = np.concatenate([[-2.05], np.linspace(-1.75, 1.75, 9), [2.05]])

    def fn(u, v):
        k = np.interp(v, np.linspace(0, 1, len(a)), a)
        c = np.clip(k, -np.pi / 2, np.pi / 2)
        fall = np.maximum(np.abs(k) - np.pi / 2, 0) * .5
        wave = .008 * np.sin(u * 14 + k * 2)
        return x + (r + wave) * np.sin(c) * -1, y + (r + wave) * np.cos(c) - fall, z + (u - .5) * wide + .02 * np.sin(k * 2)
    grid('manta', fn, 8, 0, p, fabric('#fff0da', 'check', ('#3f918f',), .12, at=lambda s: (s.u * wide, s.v * .72)), closed=False, vs=np.linspace(0, 1, len(a)), solid=.014, sharp=75, inner=.2)


def tufted(base, wide, step):
    """Estofado em losangos, puxado pelos botões."""
    b = rgb(base)

    def paint(s):
        a, c = s.x / step, s.y / step * 1.1
        d1, d2 = np.abs(((a + c) % 1) - .5), np.abs(((a - c) % 1) - .5)
        fold = np.maximum(smooth(.4, .5, d1), smooth(.4, .5, d2))
        col = b * (1.1 + .1 * noise(s.p, 8) + .15 * s.n[:, 1])[:, None]
        return shaded(s, blend(col, col * .48, .8 * fold), .45), np.zeros(len(a))
    return paint


def tables():
    p = model('Table_RoundSmall', 1.2)
    oak = W['honey']
    lathe('pe', p, (0, 0, 0), [(.2, 0), (.21, .025), (.12, .06), (.05, .1), (.04, .2), (.06, .26), (.045, .33), (.1, .4), (.12, .42)], oak[1], 16, sharp=60)
    for k in range(3):
        with turned(k * 120 + 60): sweep('pezinho', [(0, .09, .06), (0, .07, .18), (0, .02, .27)], (0, 1, 0), .06, .045, p, oak[2], dup='pezinho-mesa')
    lathe('tampo', p, (0, .42, 0), [(.38, 0), (.425, .008), (.43, .03), (.41, .045), (0, .046)], rings(HONEY), 28, sharp=40)
    lathe('croche', p, (0, .466, 0), [(.27, 0), (.268, .004), (0, .006)], doily, 30, sharp=60)
    # Chá para dois.
    lathe('bule', p, (-.08, .472, -.05), [(.05, 0), (.085, .04), (.08, .08), (.045, .11), (.04, .115), (0, .14)], plain('#f8c9cc', light=.3), 14, sharp=60)
    ball('bule-bola', (-.08, .617, -.05), .014, p, GOLD)
    tube('bule-bico', [(-.15, .53, -.05), (-.19, .55, -.05), (-.205, .59, -.05)], lambda t: .016 - .006 * t, p, plain('#f8c9cc', light=.3), sides=7, up=(0, 0, 1))
    tube('bule-asa', [(-.01, .565, -.05), (.045, .57, -.05), (.04, .51, -.05), (.0, .505, -.05)], .008, p, GOLD, sides=5, up=(0, 0, 1))
    for at, tone in (((.13, .472, .1), '#86c8b8'), ((-.12, .472, .17), '#f0b441')):
        stud('pires', at, (0, 1, 0), .055, p, CERAMIC, h=.12, sides=16, dup='pires')
        mug(p, (at[0], at[1] + .006, at[2]), tone, .026)
    vase(p, (.13, .472, -.13), .1, .036, '#fffaf2', ('#f28bb0', '#ffc94d'), 5, 3, .055)

    p = model('Table_RoundLarge', 2)
    w, d = 1.64, .86
    for s in (1, -1):
        lathe('pe', p, (s * .42, .05, 0), [(.1, 0), (.06, .06), (.045, .16), (.07, .24), (.05, .33), (.11, .42), (.13, .45)], W['walnut'][1], 14, sharp=60, dup='pe-jantar')
        for a in (0, 180):
            with turned(a, s * .42, 0, 0): sweep('garra', [(0, .1, .04), (0, .075, .18), (0, .02, .3)], (0, 1, 0), .075, .05, p, W['walnut'][2], dup='garra')
    block('trave', (0, .16, 0), (.8, .06, .06), p, W['walnut'][0])
    oval = lambda r: (lambda u: np.sign(np.sin(u * TAU)) * (w / 2 - d / 2) * smooth(0, .22, np.abs(np.sin(u * TAU))) + r * d / 2 * np.sin(u * TAU), lambda u: r * d / 2 * np.cos(u * TAU))
    prof = [(.94, .5), (1, .508), (1, .535), (.97, .55), (0, .55)]
    vs = np.linspace(0, 1, len(prof))
    R, Y = np.array([q[0] for q in prof]), np.array([q[1] for q in prof])

    def top(u, v):
        r = np.interp(v, vs, R)
        side = np.sin(u * TAU)
        return (np.sign(side) * (w / 2 - d / 2) * smooth(0, .3, np.abs(side)) * np.minimum(1, r * 1.0) + r * d / 2 * side), np.interp(v, vs, Y), r * d / 2 * np.cos(u * TAU)
    grid('tampo', top, 36, 0, p, wood(WALNUT, 0, planks=.145, across=2), vs=vs, sharp=40)
    drape('caminho', p, (.34, d - .0), .559, (0, .1, .1), cloth('#fff6e8', 'stripe', ('#e56f86', '#f0b441'), .17), n=(3, 6), solid=.005, r=.012, wave=.003, puff=0)
    for s in (1, -1):
        stud('prato', (s * .5, .553, .18 * s), (0, 1, 0), .115, p, plate, h=.1, sides=22, dup='prato')
        lathe('copo', p, (s * .5 - .16, .552, -.1 * s), [(.022, 0), (.03, .075), (.026, .075), (.02, .04), (0, .04)], plain('#bfe3ee', light=.35), 10, sharp=45, dup='copo')
        for k, dx in enumerate((.145, .17)): block('talher', (s * .5 + dx, .555, .18 * s), (.01, .005, .14), p, CHROME, axis=2, ch=.002, dense=.5, dup='talher')
    bowl(p, (0, .564, 0))


def rings(base):
    """Tampo redondo com os anéis da madeira."""
    b = rgb(base)

    def paint(s):
        q = np.hypot(s.x * 1.04, s.z) + .012 * noise(s.p, 7)
        col = b * (1 + .13 * np.sin(q * 95 + 2 * noise(s.p, 5, 2)) + .08 * noise(s.p, (50, 4, 50)))[:, None]
        return shaded(s, blend(col, col * .5, smooth(.012, .004, np.abs(np.hypot(s.x, s.z) - .36)) * .8)), np.zeros(len(q))
    return paint


def doily(s):
    """Toalhinha de crochê redonda."""
    q, a = np.hypot(s.x, s.z), np.arctan2(s.x, s.z)
    edge = .255 + .014 * np.abs(np.sin(a * 12))
    col = np.repeat(rgb('#fffaf2')[None], len(q), 0)
    hole = (np.abs(np.sin(a * 12)) > .5) * ((np.abs(q - .2) < .014) | (np.abs(q - .13) < .012))
    col = blend(col, rgb('#d9a469'), hole * .8)
    return blend(col, rgb('#e9b9a8'), smooth(.0, .012, q - edge + .012) * .8), np.zeros(len(q))


def plate(s):
    k = s.v
    col = np.repeat(rgb('#fffaf2')[None], len(k), 0) * (1 + .1 * s.n[:, 1])[:, None]
    return shaded(s, blend(col, rgb('#3f918f'), smooth(.06, .03, np.abs(k - .97)) + smooth(.03, .015, np.abs(k - .72)) * .6), .6), np.zeros(len(k))


def bowl(p, at, r=.13):
    x, y, z = at
    lathe('fruteira', p, at, [(r * .45, 0), (r * .5, .012), (r * .95, .06), (r, .07), (r * .9, .07), (r * .5, .03), (0, .03)], plain('#86c8b8', light=.3), 18, sharp=50)
    for k, (dx, dz, tone, q) in enumerate(((-.05, .02, '#d9534f', .042), (.045, .035, '#f28a34', .04), (.01, -.05, '#9fc94f', .041), (0, .02, '#f28a34', .038))): ball('fruta', (x + dx, y + .07 + (.04 if k == 3 else 0), z + dz), q, p, plain(tone, light=.3), dup='fruta' + tone)
    tube('banana', [(x - .1, y + .075, z - .03), (x - .04, y + .115, z - .05), (x + .05, y + .115, z - .04), (x + .1, y + .08, z - .02)], lambda t: .016 * (.5 if t in (0, 1) else 1), p, plain('#ffd84d', light=.3), sides=6, up=(0, 0, 1), sharp=70)


def chairs():
    for name, paint, tone in (('Chair_1', W['honey'], None), ('Chair_3', W['milk'], '#e56f86')):
        p = model(name, .8)
        for s in (1, -1):
            turned_leg(p, s * .135, .135, .39, r=.02, paint=paint[1], dup='perna-cadeira' + name)
            sweep('pe-tras', [(s * .14, 0, -.165), (s * .135, .4, -.14), (s * .135, .6, -.155), (s * .125, .78, -.19)], (0, 0, 1), .032, .034, p, paint[1], dup='pe-tras' + name)
            ball('ponta', (s * .125, .795, -.192), .022, p, paint[1], dup='ponta' + name)
            block('trave', (s * .137, .16, 0), (.02, .022, .27), p, paint[2], axis=2, dup='trave' + name)
        block('trave-frente', (0, .2, .135), (.26, .022, .02), p, paint[0])
        soft('assento-madeira', p, (0, .405, -.002), (.36, .04, .345), paint[0], e=.35, f=.35, nu=20, nv=4)
        if tone is None:  # ripas, com coração na de cima
            for y, h in ((.53, .05), (.62, .05)): sweep('ripa', [(-.13, y, -.15), (0, y, -.166), (.13, y, -.15)], (0, 1, 0), .018, h, p, paint[0], dup='ripa')
            grid('ripa-alta', lambda u, v: (mix(-.135, .135, u), .69 + v * (.08 + .035 * np.sin(u * np.pi)), -.16 - .014 * np.sin(u * np.pi)), 8, 1, p, paint[0], closed=False, solid=.022, inner=.7)
            mark(p, heart, (0, .742, -.172), .032, .012, plain(ROSE, light=.3))
            soft('assento-palha', p, (0, .428, 0), (.29, .022, .28), straw, e=.4, f=.6, nu=16, nv=4)
        else:  # estofada, com palitos
            for x in (-.07, 0, .07): tube('palito', [(x * .9, .42, -.145), (x, .58, -.158), (x * 1.1, .72, -.178)], .009, p, W['honey'][1], sides=6, up=(0, 0, 1), dup='palito')
            grid('encosto-alto', lambda u, v: (mix(-.14, .14, u), .69 + v * (.1 + .04 * np.sin(u * np.pi)), -.165 - .014 * np.sin(u * np.pi)), 8, 1, p, paint[0], closed=False, solid=.024, inner=.7)
            blossom(p, (0, .752, -.17), .03, '#e56f86')
            soft('almofada', p, (0, .452, .005), (.33, .075, .31), fabric('#fff6e8', 'check', (tone,), .065), e=.42, f=.75, nu=20, nv=6)
            for s in (1, -1): stud('laco', (s * .12, .45, -.135), (s * .5, .3, 1), .02, p, plain(tone, light=.3), h=.6, sides=6, dup='laco')


def straw(s):
    a, c = s.x / .022, s.z / .022
    over = (np.floor(a) + np.floor(c)) % 2
    col = rgb('#e3c084') * (.82 + .24 * np.where(over > 0, np.abs(np.sin(a * np.pi)), np.abs(np.sin(c * np.pi))))[:, None]
    return shaded(s, col, .5), np.zeros(len(a))


def shelves():
    p = model('Bookshelf', 1.4)
    w, d, h, oak = 1.02, .32, 1.86, W['honey']
    for s in (1, -1): block('lado', (s * (w / 2 - .018), h / 2 + .03, 0), (.036, h - .04, d), p, oak[1], axis=1, dup='lado')
    grid('fundo', lambda u, v: (mix(-w / 2 + .03, w / 2 - .03, u), mix(.08, h, v), np.full_like(u, -d / 2 + .02)), 1, 1, p, wood('#7fb5ad', 1, planks=.12, across=0, grain=.05), closed=False, solid=.014, inner=.3)
    levels = (.09, .45, .81, 1.17, 1.53)
    for y in levels: block('tabua', (0, y, 0), (w - .06, .03, d - .01), p, oak[0], dup='tabua')
    block('rodape', (0, .04, .0), (w + .01, .08, d), p, oak[0])
    block('cornija', (0, h + .02, .004), (w + .02, .05, d), p, oak[0], ch=.014)
    scallop('coroa', p, -w / 2 + .02, w / 2 - .02, h + .04, d / 2 - .012, 6, .07, .024, oak[0], up=True)
    mark(p, heart, (0, h + .075, d / 2 - .01), .036, .016, plain(ROSE, light=.3))
    z, deep = -.0, .19
    books(p, -.46, .1, levels[4] + .015, z, deep, 3, (.17, .25))
    books(p, -.1, .46, levels[3] + .015, z, deep, 9, (.18, .27))
    books(p, -.46, -.02, levels[2] + .015, z, deep, 14, (.18, .27))
    books(p, .12, .46, levels[2] + .015, z, deep, 21, (.17, .25), False)
    books(p, -.46, .46, levels[1] + .015, z, deep, 33, (.19, .28))
    vase(p, (.3, levels[4] + .015, .02), .12, .05, '#f8c9cc', ('#ffc94d', '#f28bb0'), 5, 6, .07)
    globe(p, (-.3, levels[3] + .015, .02))
    top = pile_of_books(p, (.04, levels[2] + .015, .02), (5, 4), (.12, .028, .15))
    ball('enfeite', (.04, top + .03, .02), .032, p, GOLD)
    for k, tone in enumerate(('#e9b4a6', '#86c8b8')): bin_('caixa', p, (-.24 + k * .47, levels[0] + .015, .01), (.4, .23, .25), fabric(tone, 'stripe', ('#fffaf2',), .07), wall=.016, floor=.18); stud('caixa-furo', (-.24 + k * .47, levels[0] + .15, .136), (0, 0, 1), .024, p, GOLD, h=.3, sides=10, dup='caixa-furo')
    pillow(p, (-.24, levels[0] + .25, .01), (.3, .09, .18), fabric('#f0b441'), name='pano')

    p = model('Shelf_Small1', 1.1)  # rack com a televisão antiga
    w, d = .86, .28
    four(p, w - .16, d - .1, .09, top=.022, low=.014, paint=W['walnut'][1], lean=.02)
    for y in (.1, .28): block('tabua', (0, y, 0), (w, .028, d), p, W['walnut'][0], ch=.008, dup='tabua')
    for x in (-w / 2 + .016, -.14, w / 2 - .016): block('divisoria', (x, .19, 0), (.026, .16, d - .02), p, W['walnut'][1], axis=1, dup='divisoria')
    grid('fundo', lambda u, v: (mix(-w / 2 + .02, w / 2 - .02, u), mix(.1, .28, v), np.full_like(u, -d / 2 + .014)), 1, 1, p, W['walnut'][0], closed=False, solid=.01, inner=.4)
    books(p, -.4, -.17, .114, .0, .17, 5, (.11, .14))
    block('console', (.14, .145, .02), (.22, .05, .16), p, plain('#fff0da', light=.3), ch=.012)
    for k, tone in enumerate(('#e56f86', '#86c8b8')): stud('console-botao', (.1 + k * .05, .145, .1), (0, 0, 1), .012, p, plain(tone, light=.3), h=.6, sides=8)
    soft('tv', p, (0, .5, -.01), (.56, .4, .24), W['rose'][0], e=.28, f=.3, nu=24, nv=10)
    scr = lambda u, v: (mix(-.235, .1, u), mix(.34, .65, v), .108 + .018 * np.sin(u * np.pi) * np.sin(v * np.pi))
    sweep('tv-moldura', [(-.25, .33, .104), (.115, .33, .104), (.115, .66, .104), (-.25, .66, .104), (-.25, .33, .104)], (0, 0, 1), .03, .03, p, plain('#fff0da', light=.25), ch=.008)
    grid('tv-tela', scr, 8, 6, p, screen, closed=False, kind='glass')
    for k, y in enumerate((.62, .54)): stud('tv-botao', (.19, y, .105), (0, 0, 1), .026, p, GOLD, h=.7, sides=12, dup='tv-botao')
    for k in range(4): block('tv-som', (.19, .38 + k * .028, .108), (.08, .01, .012), p, W['walnut'][0], ch=.003, dup='tv-som')
    for s in (1, -1):
        tube('antena', [(s * .02, .69, -.02), (s * .09, .8, -.03), (s * .16, .9, -.04)], .006, p, CHROME, sides=5, up=(0, 0, 1), dup='antena')
        ball('antena-bola', (s * .165, .907, -.04), .014, p, RED, dup='antena-bola')


def screen(s):
    """Um morro, o sol e dois bonequinhos: o desenho da tarde."""
    u, v = s.u, s.v
    col = mix(rgb('#ffd08a'), rgb('#7fb9e8'), smooth(.35, .95, v)[:, None])
    col = blend(col, rgb('#fff3c4'), smooth(.13, .11, np.hypot((u - .72) * 1.08, v - .66)))
    col = blend(col, rgb('#6fae5a'), smooth(.01, -.01, v - .34 - .08 * np.sin(u * 6 + .5)))
    for x, tone in ((.34, '#e8536f'), (.47, '#46578f')):
        col = blend(col, rgb(tone), smooth(.01, -.01, np.maximum(np.abs(u - x) - .045, np.abs(v - .38) - .1)))
        col = blend(col, rgb('#f2c6a0'), smooth(.058, .048, np.hypot((u - x) * 1.08, v - .52)))
    col = blend(col, rgb('#e8536f'), smooth(1.08, .92, heart_at((u - .405) * 1.08, v - .72, .07)))
    edge = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    return col * (.55 + .45 * smooth(0, .12, edge) + .04 * np.sin(v * 190))[:, None], np.zeros(len(u))


def globe(p, at, r=.07):
    x, y, z = at

    def map_(s):
        land = noise(s.p, 22, 4) + .5 * noise(s.p, 50, 2) > .12
        return shaded(s, np.where(land[:, None], rgb('#8ac06a'), rgb('#5aa7d6')) * (1 + .2 * s.n[:, 1])[:, None]), np.zeros(len(s.x))
    lathe('globo-base', p, at, [(.05, 0), (.045, .012), (.012, .02), (.01, .035)], GOLD, 12, sharp=50)
    ball('globo', (x, y + .035 + r, z), r, p, map_, dense=1)
    a = np.linspace(-.3, math.pi + .3, 10)
    tube('globo-arco', [(x + r * 1.12 * math.sin(k), y + .035 + r - r * 1.12 * math.cos(k), z) for k in a], .006, p, GOLD, sides=5, up=(0, 0, 1))


def bricks(base, row=.062, long=.15, mortar='#e9d8c2'):
    """Tijolinhos claros da lareira."""
    b, m = rgb(base), rgb(mortar)
    from tiles import rand

    def paint(s):
        a = np.where(np.abs(s.n[:, 0]) > .7, s.z, s.x)
        c = np.where(np.abs(s.n[:, 1]) > .7, s.z, s.y)
        r = np.floor(c / row)
        k = a / long + .5 * (r % 2)
        i = np.floor(k)
        d = np.minimum(np.minimum(k - i, 1 - k + i) * long, np.minimum(c - r * row, (r + 1) * row - c))
        col = b * (.82 + .34 * rand(i, r, 3) + .06 * noise(s.p, 40))[:, None] * (1 + np.array([.05, 0, -.04]) * noise(s.p, 6)[:, None])
        return shaded(s, blend(col, m * .85, smooth(.007, .003, d))), np.zeros(len(a))
    return paint


def fireplace():
    p = model('Fireplace', 2)
    w, d, rock = 1.42, .48, bricks('#cf7d5f')
    for s in (1, -1): block('pilar', (s * .53, .405, -.01), (.34, .65, d - .06), p, rock, axis=1, ch=.012, dup='pilar')
    block('verga', (0, .84, -.01), (w - .02, .22, d - .05), p, rock, ch=.012)
    x = .36
    for s in (1, -1): grid('boca-lado', lambda u, v, s=s: (np.full_like(u, s * x), mix(.1, .75, v), mix(.2, -.2, u) if s < 0 else mix(-.2, .2, u)), 1, 1, p, bricks('#6b4a44', mortar='#4a3836'), closed=False)
    grid('boca-fundo', lambda u, v: (mix(-x, x, u), mix(.08, .76, v), np.full_like(u, -.17)), 1, 1, p, bricks('#5d403c', mortar='#42302f'), closed=False, solid=.05, inner=.3)
    arch = [(-x, .1, .215), (-x, .48, .215)] + [(x * math.sin(a), .48 + .22 * math.cos(a), .215) for a in np.linspace(-math.pi / 2, math.pi / 2, 11)[1:-1]] + [(x, .48, .215), (x, .1, .215)]
    grid('boca-arco', lambda u, v: (mix(-x, x, u), mix(.48 + .22 * np.sqrt(np.maximum(0, 1 - (2 * u - 1) ** 2)), .74, v), np.full_like(u, .205)), 14, 1, p, rock, closed=False, solid=.04)
    sweep('boca-pedra', arch, (0, 0, 1), .09, .06, p, plain('#fff0da', light=.2), ch=.014, dense=.8)
    mark(p, heart, (0, .735, .242), .05, .025, plain(ROSE, light=.3))
    block('soleira', (0, .045, .02), (w, .09, d), p, plain('#e6d3bd', light=.2), ch=.018)
    block('prateleira', (0, 1.0, .0), (w + .02, .065, d + .02), p, W['walnut'][0], ch=.016)
    block('prateleira-baixo', (0, .955, -.005), (w - .05, .03, d - .03), p, W['walnut'][0], ch=.008)
    # Lenha e fogo.
    for k, (a, y, z) in enumerate(((10, .13, .03), (-14, .13, -.06), (4, .19, -.015))):
        with turned(a, 0, y, z): tube('lenha', [(-.2, 0, 0), (-.19, 0, 0), (.19, .0, 0), (.2, 0, 0)], lambda t: .042 * (.9 if t in (0, 1) else 1), p, log, sides=9, up=(0, 0, 1), sharp=45, dup='lenha')
    for fx, fz, r, h, low, high in ((0, -.02, .12, .34, '#ff6a2b', '#ffb648'), (-.1, .0, .075, .22, '#ff7a30', '#ffc65a'), (.11, -.01, .08, .25, '#ff7a30', '#ffc65a'), (.01, .05, .06, .2, '#ffc04d', '#fff3b8')):
        grid('fogo', lambda u, v, fx=fx, fz=fz, r=r, h=h: (fx + r * np.sin(np.clip(v * 1.12 + .12, 0, 1) * np.pi) ** .8 * np.sin(u * TAU) + .03 * np.sin(v * 4) * v, .2 + h * v, fz + .6 * r * np.sin(np.clip(v * 1.12 + .12, 0, 1) * np.pi) ** .8 * np.cos(u * TAU)), 9, 6, p, glow(low, high, .2, .2 + h), kind='glass', sharp=80)
    for s in (1, -1): tube('grade', [(s * .25, .09, .12), (s * .25, .2, .12), (s * .25, .24, .14)], .012, p, DARK_METAL, sides=6, up=(0, 0, 1), dup='grade')
    tube('grade-barra', [(-.27, .17, .12), (0, .17, .12), (.27, .17, .12)], .01, p, DARK_METAL, sides=6, up=(0, 0, 1))
    # Em cima: relógio, velas, retrato e meias penduradas.
    y = 1.033
    clock(p, (0, y, .0), .085)
    for k, h in enumerate((.16, .11)): candle(p, (-.56 + k * .075, y, .03 * (-1) ** k), h, .026)
    frame(p, (.36, y, -.06), (.17, .2), W['honey'][0], couple, turn=-12)
    vase(p, (.58, y, .02), .12, .045, '#86c8b8', ('#fff3d6', '#f28bb0'), 5, 8, .06)
    pile_of_books(p, (-.3, y, .0), (3, 0, 2), (.15, .028, .12))


def log(s):
    end = np.abs(s.n[:, 0]) > .7
    q = np.hypot(s.y - s.y.mean(), s.z - s.z.mean())
    col = np.where(end[:, None], rgb('#e3b478') * (1 - .25 * (np.sin(s.v * 40 + s.u * 2) > .4))[:, None], rgb('#7a4a30') * (1 + .4 * noise(s.p, (6, 60, 60)))[:, None])
    return shaded(s, col), np.zeros(len(q))


# ---------- Cozinha ----------
COUNTER, DEEP, TOP = .498, .5, .7
BUTCHER = wood('#d9a262', 0, planks=.083, across=2, grain=.12)


def cabinet(p, tone='mint', top=True, w=COUNTER, d=DEEP, h=TOP, hole=0):
    """Corpo dos móveis da cozinha, todos da mesma altura e largura: lado a lado viram uma bancada só. hole: fundura da cuba."""
    block('rodape', (0, .04, -.02), (w - .02, .08, d - .06), p, W['cocoa'][0], dense=.5)
    block('corpo', (0, .075 + (h - .115 - hole) / 2, -.005), (w - .004, h - .115 - hole, d - .03), p, W[tone][1], axis=1, ch=.008)
    if top: block('bancada', (0, h - .02, 0), (w, .042, d), p, BUTCHER, ch=.007)
    return d / 2 - .02


def kitchen():
    p = model('Kitchen_Fridge', 1.2)
    w, d, mint = .57, .54, plain('#8fd0c2', light=.28)
    four(p, w - .12, d - .12, .05, top=.028, low=.022, paint=DARK_METAL)
    soft('corpo', p, (0, .75, -.015), (w, 1.42, d - .05), mint, e=.16, f=.12, nu=28, nv=12)
    z = d / 2 - .045
    soft('porta', p, (0, 1.185, z), (w - .015, .5, .075), mint, e=.18, f=.2, nu=24, nv=8)
    soft('porta', p, (0, .5, z), (w - .015, .83, .075), mint, e=.18, f=.14, nu=24, nv=8)
    for y, long in ((1.06, .18), (.76, .24)): pull(p, (-.21, y, z + .034), long, CHROME, out=.034)
    block('friso', (0, .925, z + .03), (w - .04, .014, .02), p, CHROME, ch=.004)
    mark(p, heart, (.13, 1.27, z + .036), .035, .012, plain('#fff0da', light=.3))
    for k, (x, y, tone, kind) in enumerate(((.04, .72, '#ffe08a', 0), (.16, .64, '#f8c9cc', 1), (.0, .55, '#fffaf2', 2))):
        with turned(0, x, y, z + .038): block('bilhete', (0, 0, 0), (.085, .1, .004), p, note(tone, kind), ch=.001, spin=0)
        ball('ima', (x, y + .04, z + .043), .011, p, plain(('#d9534f', '#46578f', '#3f918f')[k], light=.3), dup='ima' + str(k))
    basket(p, (0, 1.452, -.02), .17, .1)
    for k, tone in enumerate(('#d9534f', '#f28a34', '#9fc94f', '#ffd84d')): ball('fruta', (.07 * math.sin(k * 1.6), 1.53, -.02 + .07 * math.cos(k * 1.6)), .046, p, plain(tone, light=.3), dup='fruta' + tone)

    p = model('Kitchen_Oven', 1)
    z = cabinet(p, 'milk', top=False)
    block('mesa', (0, TOP - .02, 0), (COUNTER, .042, DEEP), p, plain('#4a4d5c', light=.3), ch=.01)
    for x in (1, -1):
        for q in (1, -1):
            stud('boca', (x * .115, TOP + .001, q * .115), (0, 1, 0), .075, p, DARK_METAL, h=.12, sides=14, dup='boca')
            for a in range(2):
                with turned(a * 90 + 45, x * .115, TOP + .018, q * .115): block('trempe', (0, 0, 0), (.15, .012, .012), p, DARK_METAL, ch=.003, dense=.5, dup='trempe')
    block('painel', (0, .6, z + .006), (COUNTER - .02, .09, .03), p, W['milk'][0], ch=.008)
    for k in range(4): stud('botao', (-.165 + k * .11, .6, z + .024), (0, 0, 1), .022, p, plain(ROSE if k % 2 else TEAL, light=.3), h=.9, sides=12, dup=f'botao{k % 2}')
    block('porta', (0, .335, z + .008), (COUNTER - .03, .38, .034), p, W['milk'][0], ch=.012)
    block('janela-moldura', (0, .32, z + .024), (.36, .23, .012), p, CHROME, ch=.006)
    grid('janela', lambda u, v: (mix(-.165, .165, u), mix(.22, .42, v), np.full_like(u, z + .0315)), 1, 1, p, baking, closed=False, kind='glass')
    pull(p, (0, .485, z + .024), .36, CHROME, axis=0, out=.036)
    lathe('panela', p, (-.115, TOP + .025, -.115), [(.07, 0), (.085, .012), (.088, .1), (.094, .104), (.094, .112), (.06, .13), (0, .136)], plain('#d9534f', light=.3), 16, sharp=45)
    ball('panela-pomo', (-.115, TOP + .172, -.115), .016, p, GOLD)
    for s in (1, -1): tube('panela-alca', [(-.115 + s * .085, TOP + .1, -.14), (-.115 + s * .122, TOP + .105, -.115), (-.115 + s * .085, TOP + .1, -.09)], .009, p, DARK_METAL, sides=5, up=(0, 1, 0), dup='panela-alca')
    lathe('frigideira', p, (.115, TOP + .025, .115), [(.06, 0), (.085, .03), (.079, .03), (.056, .008), (0, .008)], plain('#4a4d5c', light=.3), 16, sharp=45)
    tube('frigideira-cabo', [(.175, TOP + .05, .06), (.21, TOP + .06, .025), (.24, TOP + .065, -.005)], .011, p, W['honey'][0], sides=6, up=(0, 1, 0))
    stud('ovo', (.105, TOP + .034, .12), (0, 1, 0), .044, p, plain('#fffaf2'), h=.12, sides=12)
    stud('ovo-gema', (.105, TOP + .038, .12), (0, 1, 0), .018, p, plain('#ffb92e'), h=.6, sides=9)

    p = model('Kitchen_Sink', 1.1)
    z = cabinet(p, top=False, hole=.16)
    for s in (1, -1):
        block('corpo-lado', (s * .238, .58, -.005), (.018, .17, DEEP - .03), p, W['mint'][1], axis=1, ch=.004, dup='corpo-lado')
        block('bancada-lado', (s * .225, TOP - .02, .05), (.048, .042, DEEP - .1), p, wood('#d9a262', 2, grain=.12), axis=2, ch=.007, dup='bancada-lado')
    block('corpo-fundo', (0, .58, -.236), (.47, .17, .018), p, W['mint'][1], ch=.004)
    block('bancada', (0, TOP - .02, -.2), (COUNTER, .042, .1), p, BUTCHER, ch=.007)
    bin_('cuba', p, (0, TOP - .17, .05), (.402, .18, .41), basin, wall=.026, floor=.05)
    stud('ralo', (0, TOP - .119, .05), (0, 1, 0), .03, p, CHROME, h=.12, sides=12)
    block('cortina-vara', (0, .525, z + .008), (.42, .014, .014), p, GOLD, ch=.004)
    grid('cortina', lambda u, v: (mix(-.205, .205, u), mix(.1, .52, v), z + .012 + .012 * np.sin(u * TAU * 7) * (1.1 - .6 * v)), 42, 1, p, fabric('#fff6e8', 'check', (ROSE,), .07), closed=False, solid=.006, inner=.3, sharp=80)
    tube('torneira', [(0, TOP + .02, -.185), (0, TOP + .17, -.185), (0, TOP + .215, -.15), (0, TOP + .215, -.08), (0, TOP + .175, -.05)], .013, p, GOLD, sides=8, up=(1, 0, 0), sharp=70)
    for s in (1, -1):
        stud('registro', (s * .075, TOP + .02, -.185), (0, 1, 0), .02, p, GOLD, h=1.6, sides=8, dup='registro')
        block('registro-cruz', (s * .075, TOP + .06, -.185), (.05, .012, .012), p, CERAMIC, ch=.004, dup='registro-cruz')
    lathe('sabao', p, (.19, TOP, -.18), [(.022, 0), (.026, .06), (.012, .08), (.01, .1), (0, .1)], plain('#f0b441', light=.3), 10, sharp=50)
    pot(p, (-.19, TOP, -.18), .034, .06, CLAY)
    for k in range(7): ball('manjericao', (-.19 + .026 * math.sin(k * 2.2), TOP + .075 + .012 * (k % 3), -.18 + .026 * math.cos(k * 2.2)), .022, p, GREEN, dense=.6, dup='manjericao')

    p = model('Kitchen_2Drawers', 1)
    z = cabinet(p)
    for y, h in ((.575, .14), (.395, .18), (.185, .2)): drawer(p, (0, y, z), (COUNTER - .05, h), W['milk'][0], metal=GOLD, style='cup')
    with turned(-12, .03, TOP, .02): block('tabua', (0, .013, 0), (.3, .024, .2), p, W['honey'][0], ch=.008); bread(p, (-.03, .026, .0)); knife(p, (.1, .03, .02))
    lathe('pote', p, (-.18, TOP, -.16), [(.045, 0), (.05, .01), (.05, .12), (.04, .13)], jar, 14, sharp=45)
    lathe('pote-tampa', p, (-.18, TOP + .128, -.16), [(.048, 0), (.048, .02), (0, .024)], plain(ROSE, light=.3), 14, sharp=40)

    p = model('Kitchen_Cabinet1', 1)
    z = cabinet(p)
    block('porta', (0, .37, z + .006), (COUNTER - .045, .54, .03), p, W['milk'][1], axis=1, ch=.01)
    block('painel', (0, .37, z + .022), (.32, .42, .012), p, W['mint'][1], axis=1, ch=.005)
    for k in range(3): bloom(p, ((-.08, .02, .07)[k], (.43, .35, .45)[k], z + .03), (0, 0, 1), (.04, .05, .034)[k], ('#f28bb0', '#ffc94d', '#8fbfe0')[k], '#fff3d6')
    stud('puxador', (-.2, .42, z + .024), (0, 0, 1), .018, p, GOLD, h=1.1, sides=10)
    for k, (x, h, fill) in enumerate(((-.15, .15, '#f0b441'), (-.03, .12, '#cf7048'), (.08, .17, '#f3e3c3'))):
        lathe('mantimento', p, (x, TOP, -.13), [(.046, 0), (.05, .01), (.05, h - .02), (.04, h)], jar_of(fill, h), 14, sharp=45)
        lathe('mantimento-tampa', p, (x, TOP + h - .004, -.13), [(.045, 0), (.045, .018), (.012, .024), (.012, .034), (0, .036)], W['honey'][1], 14, sharp=40)
    lathe('tigela', p, (.12, TOP, .1), [(.045, 0), (.1, .06), (.092, .062), (.05, .02), (0, .02)], plain('#8fbfe0', light=.3), 16, sharp=50)
    for k in range(4): ball('limao', (.12 + .036 * math.sin(k * 1.6), TOP + .055, .1 + .036 * math.cos(k * 1.6)), .032, p, plain('#ffe14d', light=.3), dup='limao')
    drape('pano', p, (.2, .12), TOP + .016, (0, .12, 0), cloth('#fffaf2', 'stripe', (ROSE, TEAL), .07), centre=(-.11, DEEP / 2 - .052), n=(3, 3), solid=.005, r=.014, puff=0)


def note(tone, kind):
    def paint(s):
        col = np.repeat(rgb(tone)[None], len(s.x), 0)
        x, y = s.x - s.x.mean(), s.y - s.y.mean()
        if kind == 1: col = blend(col, rgb('#d9405f'), smooth(1.08, .92, heart_at(x, y, .028)))
        elif kind == 2: col = blend(blend(col, rgb('#8ac46a'), y < -.012 + .006 * np.sin(x * 90)), rgb('#ffc94d'), smooth(.014, .011, np.hypot(x - .018, y - .02)))
        else: col = blend(col, rgb('#6b5a4a'), ((np.abs((y / .016) % 1 - .5) < .14) & (np.abs(x) < .03) & (y < .02)) * .8)
        return col, np.zeros(len(col))
    return paint


def baking(s):
    """Dentro do forno: luz quente e um bolo."""
    col = mix(rgb('#ffb04a'), rgb('#a8401e'), smooth(0, .75, np.hypot(s.u - .5, (s.v - .4) * .7))[:, None])
    col = blend(col, rgb('#5d2b1c'), (np.abs(s.v - .27) < .025) * .9)
    col = blend(col, rgb('#f2c070'), smooth(.01, -.01, np.maximum(np.abs(s.u - .5) - .24, np.abs(s.v - .42) - .12 - .05 * np.cos((s.u - .5) * 8))))
    col = blend(col, rgb('#fff0da'), smooth(.01, -.01, np.maximum(np.abs(s.u - .5) - .25, np.abs(s.v - .56) - .035 - .02 * np.sin(s.u * 40))))
    return col, np.zeros(len(col))


def basin(s):
    return shaded(s, rgb('#f7f7f2') * (1 + .16 * s.n[:, 1])[:, None], .6), np.zeros(len(s.x))


def jar(s):
    cookie = smooth(.2, .35, noise(s.p, 30, 2))
    return shaded(s, blend(np.repeat(rgb('#dcecec')[None], len(s.x), 0), blend(np.repeat(rgb('#d9a05a')[None], len(s.x), 0), rgb('#6b3f25'), smooth(.4, .55, noise(s.p, 90))), (s.v < .72) * (.5 + .5 * cookie)), .6), np.zeros(len(s.x))


def jar_of(tone, h):
    def paint(s):
        y = s.y - TOP
        col = np.repeat(rgb('#dfeeee')[None], len(y), 0)
        col = blend(col, rgb(tone) * 1.0, y < h * .68)
        col = blend(col, np.minimum(rgb(tone) * 1.25, 1), (y < h * .68) * smooth(.1, .5, noise(s.p, 120)) * .6)
        label = (np.abs(y - h * .4) < h * .16) & (np.abs(s.n[:, 0]) < .62) & (s.n[:, 2] > 0)
        return shaded(s, np.where(label[:, None], rgb('#fffaf2'), col), .6), np.zeros(len(y))
    return paint


def bread(p, at):
    x, y, z = at

    def crust(s):
        cut = np.abs(((s.x - x + (s.z - z) * .5) / .045) % 1 - .5) < .13
        col = blend(rgb('#d08a3e') * (1 + .25 * s.n[:, 1] + .1 * noise(s.p, 30))[:, None], rgb('#f7dfae'), cut * (s.n[:, 1] > .45) * .9)
        return shaded(s, col), np.zeros(len(col))
    soft('pao', p, (x, y + .035, z), (.19, .075, .085), crust, e=.75, f=.8, nu=16, nv=8)


def knife(p, at):
    x, y, z = at
    block('faca', (x, y, z - .035), (.022, .004, .1), p, CHROME, axis=2, ch=.001)
    block('faca-cabo', (x, y + .002, z + .045), (.02, .014, .07), p, W['walnut'][2], axis=2, ch=.004)


def stool():
    p = model('Stool', .7)
    for k in range(4):
        a = k * 90 + 45
        with turned(a): tube('perna', [(0, 0, .155), (0, .28, .13), (0, .54, .1)], lambda t: mix(.013, .02, t), p, W['honey'][1], sides=8, up=(1, 0, 0), dup='perna-banqueta')
    for y, r in ((.2, .137), (.34, .124)):
        q = np.linspace(0, TAU, 17)
        tube('aro', [(r * math.sin(k), y, r * math.cos(k)) for k in q], .009, p, W['honey'][0], sides=6, up=(0, 1, 0), sharp=70)
    lathe('assento-madeira', p, (0, .53, 0), [(.13, 0), (.15, .01), (.15, .03)], W['honey'][0], 18, sharp=45)
    lathe('assento', p, (0, .56, 0), [(.15, 0), (.162, .022), (.15, .05), (.1, .064), (0, .068)], fabric('#e05a55', 'check', ('#fff0da',), .075), 20, sharp=80)
    stud('botao', (0, .626, 0), (0, 1, 0), .016, p, GOLD, h=.5, sides=8)


def trashcan():
    p = model('Trashcan_Cylindric', .7)
    body = plain('#f6a6a0', light=.25)
    lathe('balde', p, (0, 0, 0), [(.13, 0), (.14, .02), (.158, .38), (.162, .39)], body, 18, sharp=50)
    for y, r in ((.03, .143), (.36, .16)): hoop(p, (0, y, 0), r, .024, CHROME, 18)
    lathe('tampa', p, (0, .39, 0), [(.168, 0), (.17, .02), (.13, .065), (.05, .085), (0, .088)], CHROME, 18, sharp=50)
    lathe('tampa-pomo', p, (0, .475, 0), [(.012, 0), (.026, .02), (.02, .036), (0, .04)], plain('#fff0da', light=.3), 10)
    mark(p, heart, (0, .2, .148), .055, .014, plain('#fffaf2', light=.3))
    block('pedal', (0, .02, .165), (.08, .016, .05), p, DARK_METAL, ch=.005)


# ---------- Banheiro ----------
def bathroom():
    p = model('Bathroom_Toilet2', 1.1)
    lathe('pe', p, (0, 0, .05), [(.13, 0), (.125, .03), (.1, .12), (.11, .2), (.17, .3)], CERAMIC, 16, stretch=(1, 1.35), sharp=60)
    lathe('vaso', p, (0, .26, .08), [(.12, 0), (.19, .07), (.205, .13), (.205, .145), (0, .145)], CERAMIC, 20, stretch=(1, 1.22), sharp=60)
    lathe('assento', p, (0, .405, .08), [(.205, 0), (.213, .012), (.205, .026), (.19, .03)], W['honey'][2], 20, stretch=(1, 1.22), sharp=60)
    lathe('tampa', p, (0, .432, .08), [(.2, 0), (.206, .01), (.18, .024), (0, .03)], W['honey'][2], 20, stretch=(1, 1.22), sharp=60)
    mark_up(p, (0, .463, .1), .05, plain(ROSE, light=.3))
    soft('caixa', p, (0, .57, -.24), (.42, .36, .19), CERAMIC, e=.25, f=.18, nu=20, nv=8)
    block('caixa-tampa', (0, .755, -.24), (.45, .04, .21), p, CERAMIC, ch=.014)
    stud('descarga', (0, .774, -.24), (0, 1, 0), .026, p, GOLD, h=.5, sides=12)
    tube('papel', [(.1, .815, -.24), (.14, .815, -.24), (.2, .815, -.24)], .04, p, plain('#fffaf2'), sides=14, up=(0, 0, 1), sharp=40)
    pot(p, (-.14, .774, -.24), .034, .055, '#86c8b8')
    for k in range(5): leaf(p, (-.14, .825, -.24), k * 72 + 10, .075, .026, 66, GREEN, 'folha-vasinho')

    p = model('Bathroom_Sink', 1.1)  # gabinete com cuba, espelho e bancada
    w, d = .62, .36
    four(p, w - .1, d - .1, .1, top=.026, low=.018, paint=W['honey'][1])
    block('gabinete', (0, .32, 0), (w - .02, .44, d - .02), p, W['lilac'][0], ch=.012)
    for s in (1, -1): block('porta', (s * .146, .31, d / 2 - .012), (.275, .37, .024), p, W['milk'][1], axis=1, ch=.008, dup='porta-pia'); stud('puxador', (s * .035, .34, d / 2 + .004), (0, 0, 1), .014, p, GOLD, h=1.1, sides=8, dup='puxador')
    block('bancada', (0, .555, 0), (w, .035, d), p, plain('#fffaf2', light=.2), ch=.01)
    lathe('cuba', p, (0, .57, .03), [(.09, 0), (.16, .05), (.175, .085), (.16, .088), (.12, .03), (0, .02)], plain('#dff1f6', light=.3), 18, stretch=(1, .78), sharp=60)
    tube('torneira', [(0, .57, -.12), (0, .72, -.12), (0, .745, -.09), (0, .73, -.04)], .011, p, GOLD, sides=8, up=(1, 0, 0))
    for s in (1, -1): sweep('espelho-haste', [(s * .2, .57, -d / 2 + .025), (s * .17, .98, -d / 2 + .025)], (0, 0, 1), .025, .02, p, W['honey'][1], dup='espelho-haste')
    mirror(p, (0, .82, -d / 2 + .035), .19, W['honey'][1], stand=False)
    lathe('copo', p, (-.23, .572, -.06), [(.024, 0), (.028, .07), (.024, .07), (.02, .03), (0, .03)], plain('#f8c9cc', light=.3), 10, sharp=45)
    for k, tone in enumerate(('#3f918f', '#e56f86')): tube('escova', [(-.23 + .006 * k, .6, -.06), (-.245 + .035 * k, .7, -.06 - .012 * k)], .005, p, plain(tone, light=.3), sides=5, up=(0, 0, 1)); block('escova-cerda', (-.241 + .035 * k, .7, -.06 - .012 * k), (.014, .022, .01), p, CERAMIC, axis=1, ch=.002, dense=.5)
    soft('sabonete', p, (.22, .585, .02), (.07, .026, .045), plain('#f4a7b5', light=.3), e=.6, f=.6, nu=12, nv=6)
    vase(p, (.24, .572, -.1), .07, .026, '#f0b441', ('#fff3d6', '#f28bb0'), 4, 2, .04)

    p = model('Bathroom_Bathtub', 1.9)
    w, d = .72, 1.72
    for x in (1, -1):
        for z in (1, -1): tube('pata', [(x * .2, .14, z * .56), (x * .25, .08, z * .6), (x * .25, .025, z * .63)], lambda t: mix(.04, .026, t) if t < 1 else .036, p, GOLD, sides=8, up=(0, 0, 1), dup='pata')
    R = curve([(0, .55), (.12, .78), (.5, .93), (.85, .985), (1, 1.0)])

    def tub(u, v):
        a = u * TAU
        k, high = R(v), .08 + .42 * v
        long = d / 2 * (1 + .0 * np.cos(a))
        rise = .06 * smooth(.2, 1, np.abs(np.cos(a))) * v
        e = .78
        return w / 2 * k * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e, high + rise, long * (k * .12 + .88 * (.82 + .18 * k)) * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e

    def enamel(s):
        col = blend(np.repeat(rgb('#ef9aa6')[None], len(s.x), 0), rgb('#fffaf2'), smooth(.36, .375, s.y))
        col = blend(col, rgb('#e9b23f'), smooth(.012, .007, np.abs(s.y - .365)) * .9)
        return shaded(s, col * (1 + .18 * s.n[:, 1])[:, None], .5), np.zeros(len(col))
    grid('banheira', tub, 32, 7, p, enamel, sharp=70, solid=.03, inner=.5)
    rim = [tub(np.array(k / 32), np.array(1.0)) for k in range(33)]
    tube('borda', [(float(x), float(y) + .004, float(z)) for x, y, z in rim], .03, p, CERAMIC, sides=8, up=(0, 1, 0), sharp=70)
    foam(p, w, d)
    duck(p, (.06, .5, .3))
    for s in (1, -1): stud('registro', (s * .07, .575, -d / 2 + .03), (0, 1, 0), .022, p, GOLD, h=1.6, sides=8, dup='registro')
    tube('torneira', [(0, .56, -d / 2 + .03), (0, .7, -d / 2 + .03), (0, .73, -d / 2 + .08), (0, .7, -d / 2 + .15)], .015, p, GOLD, sides=8, up=(1, 0, 0), sharp=70)
    block('bandeja', (0, .555, .0), (w + .02, .022, .17), p, W['honey'][0], ch=.006)
    candle(p, (-.2, .566, .0), .07, .026, '#f8c9cc')
    mug(p, (.2, .566, .02), TEAL, .03)
    pile_of_books(p, (0, .566, .0), (3,), (.15, .022, .11))

    p = model('Bathroom_Shower1', 1.2)
    w, tile = .84, ceramic_tiles('#f4fbfd', '#8fcfd6')
    block('piso', (0, .05, 0), (w, .1, w), p, plain('#f4efe6', light=.2), ch=.02)
    grid('piso-dentro', lambda u, v: (mix(-.36, .36, u), np.full_like(u, .103), mix(.36, -.36, v)), 1, 1, p, ceramic_tiles('#cfe9ec', '#9fd3d8', .08), closed=False)
    stud('ralo', (0, .104, 0), (0, 1, 0), .04, p, CHROME, h=.1, sides=14)
    block('parede', (0, .84, -w / 2 + .025), (w, 1.5, .05), p, tile, axis=1, ch=.008)
    block('parede-lado', (-w / 2 + .025, .84, .02), (.05, 1.5, w - .06), p, tile, axis=1, ch=.008)
    block('parede-topo', (0, 1.6, -w / 2 + .025), (w + .01, .03, .07), p, W['honey'][0], ch=.008)
    block('parede-topo', (-w / 2 + .025, 1.6, .03), (.07, .03, w - .05), p, W['honey'][2], axis=2, ch=.008)
    tube('cano', [(.02, .62, -.355), (.02, 1.46, -.355), (.02, 1.52, -.3), (.02, 1.5, -.18)], .012, p, GOLD, sides=8, up=(1, 0, 0), sharp=70)
    lathe('chuveiro', p, (.02, 1.45, -.17), [(.08, 0), (.078, .012), (.02, .035), (.012, .06)], GOLD, 16, sharp=45)
    stud('chuveiro-furos', (.02, 1.452, -.17), (0, -1, 0), .074, p, spray, h=.08, sides=16)
    for s in (1, -1): stud('registro', (.02 + s * .07, .78, -.365), (0, 0, 1), .028, p, CERAMIC if s > 0 else plain(ROSE, light=.3), h=.9, sides=8)
    q = np.linspace(0, math.pi / 2, 8)
    rail = [(w / 2 - .03, 1.5, -w / 2 + .04), (w / 2 - .03, 1.5, .12)] + [(.12 + (w / 2 - .15) * math.cos(a), 1.5, .12 + (w / 2 - .15) * math.sin(a)) for a in q[1:-1]] + [(.1, 1.5, w / 2 - .03), (-w / 2 + .04, 1.5, w / 2 - .03)]
    tube('varao', rail, .012, p, GOLD, sides=6, up=(0, 1, 0), sharp=70)
    P = np.array(rail)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]) / np.linalg.norm(np.diff(P, axis=0), axis=1).sum()

    def curtain(u, v):  # do canto de trás até o meio da curva, franzida
        t = mix(.42, .02, u)
        x, z = np.interp(t, run, P[:, 0]), np.interp(t, run, P[:, 2])
        fold = .026 * np.sin(u * TAU * 9) * (1.15 - .4 * v)
        return x + fold * .9, mix(.14, 1.48, v), z + fold * .5
    grid('cortina', curtain, 54, 2, p, fabric('#fffaf2', 'daisies', ('#f28bb0', '#f0b441'), .17, at=lambda s: (s.u * 1.1, s.v * 1.34)), closed=False, solid=.008, inner=.7, sharp=80)
    for k, (tone, h) in enumerate((('#f0b441', .12), ('#86c8b8', .15), ('#e56f86', .1))): lathe('xampu', p, (-.3, .1, -.26 + k * .075), [(.026, 0), (.028, h * .7), (.014, h * .85), (.014, h), (0, h)], plain(tone, light=.3), 10, sharp=50)

    p = model('Bathroom_WashingMachine', 1)
    w, d = .56, .53
    four(p, w - .1, d - .1, .03, top=.026, low=.024, paint=DARK_METAL)
    block('corpo', (0, .34, 0), (w, .62, d), p, plain('#fbf7f0', light=.18), axis=1, ch=.026)
    block('painel', (0, .58, d / 2 + .002), (w - .04, .1, .02), p, W['sky'][0], ch=.008)
    for k in range(3): stud('botao', (-.04 + k * .07, .58, d / 2 + .014), (0, 0, 1), .02 if k < 2 else .028, p, plain((ROSE, MUSTARD, '#fffaf2')[k], light=.3), h=.8, sides=12)
    block('sabao-gaveta', (-.17, .58, d / 2 + .012), (.14, .06, .012), p, plain('#fffaf2', light=.2), ch=.004)
    stud('porta', (0, .3, d / 2 + .002), (0, 0, 1), .185, p, plain('#e9eef2', light=.3), h=.14, sides=26)
    stud('porta-vidro', (0, .3, d / 2 + .022), (0, 0, 1), .14, p, laundry, h=.22, sides=24, dense=1.2)
    a = np.linspace(0, TAU, 25)
    tube('porta-aro', [(.15 * math.sin(k), .3 + .15 * math.cos(k), d / 2 + .028) for k in a], .016, p, CHROME, sides=6, up=(0, 0, 1), sharp=70)
    basket(p, (.06, .65, -.02), .17, .13)
    for k, (dx, dz, tone, kind) in enumerate(((-.05, .03, '#8fbfe0', 'stripe'), (.06, -.02, '#fffaf2', 'dots'), (0, .05, '#f8c9cc', None))): pillow(p, (.06 + dx, .78 + .015 * k, -.02 + dz), (.19, .09, .16), fabric(tone, kind, (ROSE if kind == 'dots' else '#fffaf2',), .05), turn=40 * k, tilt=10 * k - 6, name='roupa')


def mark_up(p, at, r, paint):
    """Coração deitado, visto de cima."""
    from elo_kit import badge
    badge('enfeite', heart, lambda dx, dy: (np.stack([at[0] + dx, np.full_like(dx, at[1]), at[2] - dy], 1), np.tile([0, 1., 0], (len(dx), 1))), r, .01, p, paint, seg=22, rings=2)


def spray(s):
    q = np.hypot(s.x - .02, s.z + .17)
    a = np.arctan2(s.x - .02, s.z + .17)
    hole = (np.abs(np.sin(q * 190)) > .75) & (np.abs(np.sin(a * 6)) > .6)
    return np.where(hole[:, None], rgb('#6b4a1c'), rgb('#f2cf78')), np.zeros(len(q))


def laundry(s):
    """Roupa girando atrás do vidro."""
    x, y = s.x / .14, (s.y - .3) / .14
    q, a = np.hypot(x, y), np.arctan2(y, x)
    tones = np.stack([rgb(c) for c in ('#e56f86', '#f0b441', '#8fbfe0', '#fffaf2', '#3f918f')])
    swirl = ((a / TAU * 5 + q * 1.3) % 5).astype(int) % 5
    col = tones[swirl] * (.75 + .25 * np.sin(a * 5 + q * 8))[:, None]
    col = blend(col, rgb('#5f8fb0'), .35)
    col = blend(col, rgb('#ffffff'), .75 * smooth(.09, .05, np.abs(x * .7 + y * .7 - .55)) * (q < .9))
    return blend(col, rgb('#37566e'), smooth(.82, 1.0, q) * .7), np.zeros(len(q))


def foam(p, w, d):
    """Água com espuma."""
    def water(s):
        col = mix(rgb('#7fcbe0'), rgb('#bfe9f2'), smooth(-.4, .6, noise(s.p, 9))[:, None])
        return col, np.zeros(len(col))
    grid('agua', lambda u, v: (np.sign(np.sin(u * TAU)) * np.abs(np.sin(u * TAU)) ** .78 * (w / 2 - .035) * (1 - v), np.full_like(u, .485), np.sign(np.cos(u * TAU)) * np.abs(np.cos(u * TAU)) ** .78 * (d / 2 - .04) * (1 - v)), 24, 0, p, water, vs=[0, 1], dense=.6)
    r = np.random.default_rng(4)
    white = lambda s: (blend(np.repeat(rgb('#ffffff')[None], len(s.x), 0), rgb('#cfe6f2'), smooth(.3, -.8, s.n[:, 1])), np.zeros(len(s.x)))
    for k in range(26):
        a, q = r.uniform(0, TAU), r.uniform(.2, .84) ** .7
        z = math.cos(a) * q * (d / 2 - .1)
        if abs(z) < .11: continue
        ball('espuma', (math.sin(a) * q * (w / 2 - .09), .49 + r.uniform(0, .02), z), r.uniform(.03, .062), p, white, dense=.4, dup='espuma')


def duck(p, at):
    x, y, z = at
    yellow = plain('#ffd23f', light=.3)
    with turned(-35, x, y, z):
        soft('pato', p, (0, .03, 0), (.085, .07, .12), yellow, e=.85, f=.85, nu=14, nv=7)
        ball('pato-cabeca', (0, .092, .032), .036, p, yellow)
        stud('pato-bico', (0, .088, .064), (0, 0, 1), .016, p, plain('#f2822e', light=.3), h=1.1, sides=7)
        for s in (1, -1): ball('pato-olho', (s * .02, .102, .06), .006, p, plain('#3b2a30'), dense=1, dup='pato-olho')
        tube('pato-rabo', [(0, .05, -.05), (0, .07, -.07)], lambda t: .016 - .01 * t, p, yellow, sides=6, up=(1, 0, 0))


# ---------- Tapetes ----------
def rug(p, w, d, paint, n=(8, 8), round_=False, edge=None):
    if round_: lathe('tapete', p, (0, 0, 0), [(w / 2, 0), (w / 2, .01), (w / 2 - .02, .016), (w / 4, .016), (0, .016)], paint, 40, sharp=50, dense=1)
    else: block('tapete', (0, .008, 0), (w, .016, d), p, paint, ch=.004, dense=1)


def rugs():
    p = model('Carpet_1')
    w, d = .94, 1.3

    def persian(s):
        x, z = np.abs(s.x), np.abs(s.z)
        edge = np.minimum(w / 2 - x, d / 2 - z)
        col = np.repeat(rgb('#c9505a')[None], len(x), 0)
        col = blend(col, rgb('#fff0da'), (edge < .075) * 1.0)
        tri = np.abs((((np.where(w / 2 - x < d / 2 - z, s.z, s.x)) / .075) % 1) - .5) * 2
        col = blend(col, rgb('#3f918f'), (edge < .07) * (edge > .014) * (tri < (edge - .014) / .056))
        col = blend(col, rgb('#f0b441'), (np.abs(edge - .087) < .011) * 1.0)
        dia = x / (w / 2 - .12) + z / (d / 2 - .14)
        i, j = np.floor(s.x / .13 + .5), np.floor(s.z / .13 + .5)
        col = blend(col, rgb('#f0b441'), smooth(.1, .0, np.abs(s.x - i * .13) / .02 + np.abs(s.z - j * .13) / .028 - 1) * (edge > .1) * ((i + j) % 2 == 0))
        col = blend(col, rgb('#f8c9cc'), smooth(.02, -.02, dia - .86))
        col = blend(col, rgb('#3f918f'), smooth(.02, -.02, dia - .74))
        col = blend(col, rgb('#fff0da'), smooth(.02, -.02, dia - .46))
        col = blend(col, rgb('#c9505a'), smooth(1.06, .95, heart_at(s.x, -s.z, .12)))
        return col * (.93 + .07 * np.sin(s.z * 900) + .05 * noise(s.p, 60))[:, None], np.zeros(len(x))
    rug(p, w, d, persian)
    for s in (1, -1):
        with turned(0 if s > 0 else 180, 0, 0, s * d / 2):
            def strands(q):
                f = np.abs((q.u * 34) % 1 - .5)
                return blend(np.repeat(rgb('#fff0da')[None], len(f), 0), rgb('#b58a5c'), smooth(.28, .45, f)), np.zeros(len(f))
            grid('franja', lambda u, v: (mix(-w / 2 + .01, w / 2 - .01, u), np.full_like(u, .006), .045 * (1 - v)), 17, 1, p, strands, closed=False, solid=.005, inner=.5, dup='franja')
    p = model('Carpet_2')
    w = 1.38

    def field(s):
        x, z = s.x, s.z
        edge = w / 2 - np.maximum(np.abs(x), np.abs(z))
        col = np.repeat(rgb('#8cc0ad')[None], len(x), 0)
        along = np.where(np.abs(x) > np.abs(z), z, x)
        col = blend(col, rgb('#fff6e8'), (edge > .035 + .035 * np.abs(np.sin(along / w * np.pi * 10))) * 1.0)
        col = blend(col, rgb('#f0b441'), (np.abs(edge - .125) < .008) * 1.0)
        k = .23
        i, j = np.floor(x / k + .5), np.floor(z / k + .5)
        f, g = x - i * k, z - j * k
        q, a = np.hypot(f, g), np.arctan2(f, g)
        tones = np.stack([rgb(c) for c in ('#f28bb0', '#f0b441', '#8fbfe0')])[((i + 2 * j) % 3).astype(int)]
        inside = (np.maximum(np.abs(i), np.abs(j)) <= 2)
        flower = smooth(.004, -.004, q - .052 - .018 * np.cos(a * 5)) * inside
        col = blend(col, rgb('#8cc0ad'), smooth(.004, -.002, np.abs(np.abs(f + g) - 0) - .004) * inside * (q > .07) * (q < .12))
        col = np.where((flower > .5)[:, None], tones, col)
        col = blend(col, rgb('#fffaf2'), smooth(.02, .016, q) * inside)
        return col * (.94 + .06 * np.sin(x * 800) + .05 * noise(s.p, 60))[:, None], np.zeros(len(x))
    rug(p, w, w, field)
    p = model('Carpet_Round')
    w = 1.12

    def braid(s):
        q, a = np.hypot(s.x, s.z), np.arctan2(s.x, s.z)
        k = q / .047
        r = np.floor(k)
        tones = np.stack([rgb(c) for c in ('#e56f86', '#fff0da', '#f8c9cc', '#fff0da', '#f0b441', '#fff0da', '#86c8b8')])
        col = tones[(r % 7).astype(int)]
        twist = np.sin(a * np.maximum(r, 1) * 9 + (k - r) * 5)
        col = col * (.9 + .12 * twist * np.sin((k - r) * np.pi) - .25 * smooth(.14, .0, np.minimum(k - r, 1 - k + r)))[:, None]
        return blend(col, rgb('#e56f86'), smooth(1.05, .95, heart_at(s.x, -s.z, .085)) * .95), np.zeros(len(q))
    rug(p, w, w, braid, round_=True)


# ---------- Plantas ----------
def veined(low, high, n=7):
    """Folha com nervuras: u de lado a lado, v do pé à ponta."""
    a, b = rgb(low), rgb(high)

    def paint(s):
        side = np.abs(s.u * 2 - 1)
        col = mix(a, b, (smooth(0, 1, s.v) * .6 + .4 * side)[:, None]) * (1 + .2 * s.n[:, 1])[:, None]
        rib = np.maximum(smooth(.12, .04, side), smooth(.13, .04, np.abs(((s.v * n - side * 1.4) % 1) - .5)) * .5)
        return shaded(s, blend(col, np.minimum(b * 1.25 + .03, 1), rib * .75), .5), np.zeros(len(col))
    return paint


LUSH, LIGHT_LEAF, SWORD = veined('#2c7a45', '#7cc25a'), veined('#4b9a44', '#b4dc6c', 5), None


def plants():
    p = model('Houseplant_3', .5)  # cacto com flor
    pot(p, (0, 0, 0), .085, .12, '#e98b6a', '#fff0da')

    def cactus(s):
        rib = np.cos(s.u * TAU * 8)
        col = blend(rgb('#4f9d57') * (1 + .2 * s.n[:, 1])[:, None], rgb('#8fcb74'), smooth(.1, 1, rib) * .6)
        return shaded(s, blend(col, rgb('#fff8e0'), smooth(.92, .99, rib) * (np.abs(((s.v * 9) % 1) - .5) < .14)), .5), np.zeros(len(col))
    fat = curve([(0, .62), (.3, 1), (.7, .96), (.9, .62), (1, .02)])
    grid('cacto', lambda u, v: (.06 * fat(v) * (1 + .07 * np.cos(u * TAU * 8)) * np.sin(u * TAU), .1 + .22 * v, .06 * fat(v) * (1 + .07 * np.cos(u * TAU * 8)) * np.cos(u * TAU)), 24, 8, p, cactus, sharp=80)
    for s, y in ((1, .17), (-1, .21)): tube('cacto-braco', [(s * .045, y, 0), (s * .085, y + .005, 0), (s * .1, y + .04, 0), (s * .1, y + .075, 0)], lambda t: .022 if t < 1 else .012, p, plain('#62ad62', light=.3), sides=8, up=(0, 0, 1), sharp=80, dup='cacto-braco')
    bloom(p, (0, .318, .005), (.1, 1, .2), .036, '#f2709c')
    bloom(p, (.1, .248, 0), (.2, 1, .2), .022, '#ffc94d', '#f2822e')

    p = model('Houseplant_6', .8)  # folhagem em arco, no cesto
    basket(p, (0, 0, 0), .12, .17)
    r = np.random.default_rng(2)
    for k in range(22):
        ring = k % 3
        leaf(p, (.03 * math.sin(k * 2.4), .13, .03 * math.cos(k * 2.4)), k * 137.5, (.27, .32, .35)[ring] * r.uniform(.92, 1.05), .042, (42, 62, 80)[ring], (LUSH, LIGHT_LEAF)[k % 2], f'arco{k % 2}{ring}', droop=(105, 110, 100)[ring], n=6)

    p = model('Houseplant_7', .9)  # costela-de-adão
    pot(p, (0, 0, 0), .115, .17, '#3f918f', '#f0b441')
    for k in range(9):
        a, high, out = k * 137.5, (.2, .3, .38)[k % 3], (.135, .11, .05)[k % 3]
        s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
        tip = (out * s, .14 + high, out * c)
        tube('talo', [(.02 * s, .14, .02 * c), (out * .5 * s, .14 + high * .62, out * .5 * c), tip], .006, p, GREEN, sides=5, up=(c, 0, -s), dup=f'talo{k % 3}')
        leaf(p, tip, a, .185, .19, 12, LUSH, 'adao', droop=62, fold=.16, n=5, split=1)

    p = model('Houseplant_8', .9)  # figueira de copa redonda
    pot(p, (0, 0, 0), .13, .2, '#fff0da', '#e56f86')
    tube('tronco', [(0, .17, 0), (.018, .4, .01), (-.012, .62, -.006), (0, .86, 0)], lambda t: mix(.021, .014, t), p, wood('#8a6142', 1, grain=.3), sides=7, up=(0, 0, 1))
    r = np.random.default_rng(5)
    for k in range(46):
        a, b = k * 137.5, math.degrees(math.asin(1 - 2 * (k + .5) / 46))
        q = math.cos(math.radians(b))
        at = (.12 * q * math.sin(math.radians(a)), .93 + .14 * math.sin(math.radians(b)), .12 * q * math.cos(math.radians(a)))
        leaf(p, at, a, r.uniform(.11, .14), .082, b * .8 + 12, (LUSH, LIGHT_LEAF)[k % 3 == 0], f'figo{int(k % 3 == 0)}', droop=45, n=3, fold=.2)
    ball('copa', (0, .93, 0), .15, p, plain('#2f7a45', light=.5), dense=.5)


# ---------- Luz ----------
def shade_paint(low, high, y0, y1, pleats=0, marks=None):
    """Cúpula acesa por dentro: mais clara no meio, com pregas ou desenho."""
    a, b = rgb(low), rgb(high)

    def paint(s):
        t = (s.y - y0) / (y1 - y0)
        col = mix(a, b, np.clip(1 - np.abs(t - .45) * 1.7, 0, 1)[:, None])
        if pleats: col = col * (.86 + .16 * np.abs(np.sin(s.u * np.pi * pleats)))[:, None]
        if marks:
            k, g = s.u * 6, (t - .5) * (y1 - y0) / .12
            col = blend(col, rgb(marks), smooth(1.1, .92, heart_at(k - np.floor(k) - .5, g, .27)) * .85)
        return blend(col, a * .6, smooth(.05, .02, np.minimum(t, 1 - t))), np.zeros(len(t))
    return paint


def lights():
    p = model('Light_Floor1', .8)  # tripé de madeira com cúpula plissada
    for k in range(3):
        with turned(k * 120): tube('tripe', [(0, 0, .17), (0, .42, .085), (0, .84, .012)], lambda t: mix(.011, .015, t), p, W['honey'][1], sides=7, up=(1, 0, 0), dup='tripe')
    hoop(p, (0, .47, 0), .075, .014, GOLD, 14)
    lathe('no', p, (0, .82, 0), [(.02, 0), (.03, .02), (.02, .05), (.012, .06), (.012, .12)], GOLD, 10, sharp=50)
    grid('cupula', lambda u, v: ((.175 - .055 * v) * (1 + .018 * np.cos(u * TAU * 22)) * np.sin(u * TAU), .86 + .23 * v, (.175 - .055 * v) * (1 + .018 * np.cos(u * TAU * 22)) * np.cos(u * TAU)), 44, 3, p, shade_paint('#ffcf8a', '#fff6dc', .86, 1.09, 22), kind='glass', sharp=80)
    lathe('cupula-dentro', p, (0, 1.075, 0), [(.12, 0), (.05, -.01), (0, -.01)], glow('#fff0c0', '#fffbe8', 1, 1.1), 14, kind='glass', dense=.4)
    for y, q in ((.866, .177), (1.086, .122)): hoop(p, (0, y, 0), q, .014, plain(ROSE, light=.3), 22)

    p = model('Light_Floor3', .6)  # cogumelo
    stalk = curve([(0, 1.0), (.25, .82), (.6, .72), (1, .8)])
    lathe('pe', p, (0, 0, 0), [(.07 * float(stalk(v)), .2 * v) for v in np.linspace(0, 1, 6)], glow('#ffe3b0', '#fff8e0', 0, .2), 14, kind='glass', sharp=80)

    def cap(s):
        col = np.repeat(rgb('#e9564f')[None], len(s.x), 0) * (1 + .2 * s.n[:, 1])[:, None]
        for a, b, r in ((.1, .75, .035), (.35, .55, .03), (.6, .72, .038), (.85, .5, .03), (.22, .28, .026), (.48, .25, .024), (.74, .24, .028), (.98, .26, .024), (.5, .97, .036)):
            q = np.array([.15 * math.sin(a * TAU) * math.cos(b * 1.5), .19 + .15 * math.sin(b * 1.5), .15 * math.cos(a * TAU) * math.cos(b * 1.5)])
            col = blend(col, rgb('#fff6e0'), smooth(r, r * .86, np.linalg.norm(s.p - q, axis=1)))
        return col, np.zeros(len(col))
    lathe('chapeu', p, (0, .19, 0), [(.06, -.004), (.14, -.012), (.152, .01), (.145, .05), (.115, .1), (.065, .14), (0, .155)], cap, 22, kind='glass', sharp=80, dense=1.2)
    stud('base', (0, .0, 0), (0, 1, 0), .085, p, W['honey'][1], h=.2, sides=16)
    for k in range(5): tube('capim', [(.085 * math.sin(k * 1.4), .0, .085 * math.cos(k * 1.4)), (.1 * math.sin(k * 1.4 + .1), .05, .1 * math.cos(k * 1.4 + .1))], lambda t: .009 * (1 - t * .8), p, GREEN, sides=4, up=(.1, 0, 1), dup='capim')

    p = model('Light_Stand1', .9)  # lanterna de papel pendurada num bambu
    bamboo = lambda s: (shaded(s, blend(rgb('#a9b65a') * (1 + .15 * noise(s.p, (30, 4, 30)))[:, None], rgb('#6f7d33'), smooth(.03, .012, np.abs((s.v * 6) % 1 - .5)))), np.zeros(len(s.x)))
    lathe('base', p, (-.07, 0, 0), [(.13, 0), (.13, .03), (.11, .045), (0, .05)], W['walnut'][1], 18, sharp=45)
    tube('haste', [(-.12, .03, 0), (-.125, .5, 0), (-.11, 1.0, 0), (-.06, 1.3, 0), (.03, 1.38, 0), (.08, 1.34, 0)], lambda t: mix(.018, .009, t), p, bamboo, sides=8, up=(0, 0, 1), sharp=70)
    tube('fio', [(.08, 1.34, 0), (.08, 1.22, 0)], .004, p, DARK_METAL, sides=4, up=(0, 0, 1))
    y0, y1 = .88, 1.2
    prof = curve([(0, .42), (.12, .74), (.5, 1), (.88, .74), (1, .42)])
    grid('lanterna', lambda u, v: (.08 + .125 * prof(v) * (1 + .012 * np.cos(v * TAU * 11)) * np.sin(u * TAU), mix(y0, y1, v), .125 * prof(v) * (1 + .012 * np.cos(v * TAU * 11)) * np.cos(u * TAU)), 20, 12, p, shade_paint('#ff9a5c', '#fff0c4', y0, y1, marks='#d9405f'), kind='glass', sharp=85)
    for y in (y0, y1): lathe('lanterna-aro', p, (.08, y - .008, 0), [(.056, 0), (.06, .008), (.056, .018), (0, .018)], W['cocoa'][0], 14, sharp=45)
    tube('borla', [(.08, y0, 0), (.08, y0 - .05, 0), (.08, y0 - .12, 0)], lambda t: (.005, .01, .014)[round(t * 2)], p, plain('#d9405f', light=.3), sides=7, up=(0, 0, 1), sharp=60)
    drops = [(-.125, .3, 1), (-.12, .62, -1), (-.105, .92, 1)]
    for x, y, s in drops: leaf(p, (x, y, 0), 90 * s, .12, .03, 40, LIGHT_LEAF, 'bambu', droop=70, n=3)


def window():
    """Janela de reserva: só aparece se a casa por fora não carregar."""
    p = model('Window_Large1')
    w, h = .82, .76
    grid('vidro', lambda u, v: (mix(-w / 2 + .05, w / 2 - .05, u), mix(.06, h - .04, v), np.full_like(u, .004)), 1, 1, p, sky, closed=False, kind='glass')
    for s in (1, -1): block('lado', (s * (w / 2 - .03), h / 2, 0), (.06, h, .05), p, W['milk'][1], axis=1, dup='lado')
    for y, t in ((.03, .06), (h - .025, .05), (h * .55, .03)): block('travessa', (0, y, .0), (w - .12, t, .05 if t > .04 else .03), p, W['milk'][0], dup=f'travessa{t}')
    block('meio', (0, h / 2, 0), (.035, h - .08, .03), p, W['milk'][1], axis=1)
    block('peitoril', (0, .005, .012), (w + .04, .03, .09), p, W['honey'][0], ch=.008)


def sky(s):
    k = s.u * .8 + s.v * .6
    col = mix(rgb('#8fc7e8'), rgb('#dff3fb'), smooth(0, 1, s.v)[:, None])
    return blend(col, rgb('#ffffff'), .6 * (smooth(.06, .04, np.abs(k - .7)) + .7 * smooth(.02, .01, np.abs(k - .82)))), np.zeros(len(k))


ALL = (beds, bedside, chests, closet, desk, sofas, tables, chairs, shelves, fireplace, kitchen, stool, trashcan, bathroom, rugs, plants, lights, window)

if __name__ == '__main__':
    name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    only = os.environ.get('ELO_ONLY')
    for make in ALL:
        if not only or make.__name__ in only.split(','): make()
    # O que fica escondido ou é liso leva menos textura.
    less = dict.fromkeys(('costas', 'base', 'base-longa', 'corpo', 'colchao', 'lado', 'caixa', 'rodape', 'espelho-costas', 'braco-lado', 'pilar', 'soleira', 'quadro', 'parede', 'parede-lado'), .6)
    more = dict.fromkeys(('livro', 'flor', 'miolo', 'retrato-foto', 'tv-tela', 'bilhete', 'prato', 'relogio-face', 'caderno', 'caneca', 'fruta', 'ovo', 'pao'), 1.7)
    for p in PIECES:
        k = less.get(p['name'], 1) * more.get(p['name'], 1)
        p['charts'] = [(a * k, b * k) for a, b in p['charts']]
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest))
