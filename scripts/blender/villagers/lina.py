# Lina, a florista: coroa de flores fresca, vestido lilás com barra bordada, avental de jardim com o bolso cheio do que
# ela acabou de colher, luvas de terra e galochas amarelas.
import math

import numpy as np

from elo_kit import TAU, along, blend, block, grid, mix, noise, rgb, smooth, tube
from folk_kit import dusted, posy
from paints import gold
from plush_kit import ball, bow, leaf, unit, way
from wear_kit import (Figure, angle, apart, bare_legs, boots, cord, couro, creases, cuffs, flower, hands, hoop, lacquer, layers,
                      over_skirt, pano, pleats, skirt, skull, stripes, tuck)

LILAC, PLUM, CREAM, MOSS, LEAF, SUN, PINK, SKY, EARTH = '#a45fd6', '#6d3a9c', '#fff6e4', '#6f9440', '#7fae45', '#ffc93c', '#ff8fb4', '#8fc6f2', '#8a5a34'
BLOOMS = [(PINK, SUN), (CREAM, SUN), (SUN, '#8a4b20'), (LILAC, CREAM), ('#ff7a59', SUN), (SKY, CREAM)]


def build():
    f = Figure('f')
    apart('over'); wreath()
    apart('body'); body(f)
    apart('legs'); below(f)
    apart('feet'); feet()


def wreath():
    """Coroa de flores e folhas, com uma borboleta pousada e duas fitas atrás."""
    ring_ = lambda a: np.array([.203 * math.sin(a), 1.420 + .020 * math.cos(a), .006 + .208 * math.cos(a)])
    a = np.linspace(0, TAU, 49)
    for k in (0, 1):
        tube('galho', [ring_(t) + .008 * np.array([math.sin(t) * math.sin(t * 9 + k * 3.1), math.cos(t * 9 + k * 3.1), math.cos(t) * math.sin(t * 9 + k * 3.1)]) for t in a], .0075, 'over', cord(MOSS, '#a9c86a', 22), 'head', sides=7)
    rng = np.random.default_rng(8)
    for i in range(26):
        t = i / 26 * TAU + .08
        o = unit([math.sin(t), .35 + .5 * math.sin(i * 2.4), math.cos(t)])
        p = ring_(t)
        side = np.array([math.cos(t), 0, -math.sin(t)]) * (1 if i % 2 else -1)
        leaf('folha', [p, p + o * .010 + side * .022, p + o * .012 + side * .056 + (0, .012 * math.sin(i * 1.7), 0)], o, lambda q: .0165 * np.sin(np.clip(q * .9 + .08, 0, 1) * math.pi) ** .8,
             pano((LEAF, MOSS, '#97bf5c')[i % 3], lambda s, col: blend(col, col * .6, .6 * smooth(.05, .02, np.abs(((s.u + .25) % .5) - .25)))), .005, seg=8, rows=5)
    for i in range(15):  # as da frente são as maiores
        t = i / 15 * TAU
        o = unit([math.sin(t), .30 + .10 * math.sin(i * 5), math.cos(t)])
        petal, heart = BLOOMS[(i * 2 + i // 5) % 6]
        big = .030 + .013 * max(math.cos(t), 0) + .004 * (i % 2)
        flower(ring_(t) + o * .012 + (0, .010 * math.sin(i * 3.3), 0), o, big, petal, heart, 5 + (i % 3 == 1) * 3, spin=i)
    # Borboleta em cima da flor da direita.
    at, up = np.array([-.112, 1.492, .176]), unit([-.2, .9, .35])
    tube('borboleta', [at - (.0, .0, -.016), at + up * .003, at + (0, .006, -.018)], lambda t: .0042 * (1.2 - t), 'over', couro('#3a2440'), 'head', sides=7)
    for k in (1, -1):
        for long, wide, d in ((.066, .026, (k * .62, .74, .26)), (.044, .020, (k * .86, .24, -.34))):
            d = unit(d)
            leaf('asa', [at, at + d * long * .55, at + d * long], (0, .1, 1), lambda q, w=wide: w * np.sin(np.clip(q * .86 + .08, 0, 1) * math.pi) ** .55,
                 pano('#ff8a2b', lambda s, col: blend(blend(col, rgb('#3d1f3a'), .95 * smooth(.66, .78, s.v)), rgb('#fff3d6'), .95 * smooth(.05, .03, np.abs(s.v - .84)) * (np.sin(s.u * TAU * 6) > 0))), .004, seg=12, rows=7)
    for k in (1, -1):  # fitas
        tube('fita', way([(k * .020, 1.404, -.212), (k * .040, 1.33, -.250), (k * .034, 1.23, -.262), (k * .056, 1.12, -.256)])(np.linspace(0, 1, 12)), lambda t: (.013 + .004 * t, .0024), 'over', pano(PINK, weave=.4), 'head', sides=8, up=(0, .2, -1))
    bow((0, 1.408, -.222), .052, PINK, 'over', 'head', normal=(0, .1, -1))


def body(f):
    f.skin(.975)
    blouse = pano(CREAM, creases(18, .35), weave=.8, depth=.35)
    fn = f.wrap('blusa', blouse, .90, lambda a: 1.034 + .020 * np.abs(np.sin(np.radians(a) / 2)), .006, rows=5, cols=44, folds=lambda th, y: .0026 * np.cos(th * 26) * smooth(.99, 1.035, y))
    hoop('babado', fn, .985, .022, .010, pano('#fffaf0', depth=.2), 64)
    # Corpete lilás com alças largas e três botões de madeira.
    f.wrap('corpete', pano(LILAC, layers(creases(9, .25), stripes((.792, .0020, CREAM))), depth=.4), .725, lambda a: .968 - .028 * np.exp(-(a / 24) ** 2) + .020 * np.exp(-((np.abs(a) - 78) / 22) ** 2), tuck(.013), rows=9, cols=44)
    for k in (1, -1):
        f.strap('alca', [(34 * k, .955), (40 * k, 1.005), (66 * k, 1.052), (120 * k, 1.045), (150 * k, .985), (152 * k, .94)], .034, .009, pano(LILAC, depth=.3), .014)
        f.buttons([(35 * k, .972)], .011, couro('#c98f4e', worn=.4), .024)
    for y in (.835, .875, .915): f.buttons([(0, y)], .0095, couro('#c98f4e', worn=.4), .014)
    # Broche: uma joaninha.
    p, n = f.spot(-27, .925, .019)
    ball('joaninha', p, (.014, .012, .009), lacquer('#e0392f', marks=lambda s, col: blend(col, rgb('#231a22'), np.maximum(smooth(.0018, .0010, np.abs(s.x - p[0])), (np.sin((s.x - p[0]) * 700) * np.sin((s.y - p[1]) * 620) > .55) * 1.))), 'body', 'chest', seg=14, rings=8)
    # Mangas bufantes e curtas.
    f.sleeves(blouse, [(.10, .070), (.15, .082), (.205, .084), (.245, .066), (.258, .052)], .258, root=.082, cols=26)
    cuffs('punho', [(.246, .0535), (.272, .0515)], .248, .270, pano(LILAC, depth=.3), lip=(.006, .006), weight=[['UpperArmL', 1]])
    hands(.25)
    # Luvas de jardim: cano curto e terra na ponta dos dedos.
    glove = pano('#e7b65a', layers(lambda s, col: blend(col, rgb(CREAM), smooth(.0052, .0040, np.hypot((np.abs(s.x) * 46) % 1 - .5, (np.arctan2(s.z, s.y - .997) * 1.9) % 1 - .5) * .022) * (np.abs(s.x) < .50)),
                                   lambda s, col: blend(col, rgb(EARTH), .65 * smooth(.49, .56, np.abs(s.x) + .02 * noise(s.p, 40)))), weave=.8, depth=.3)
    cuffs('luva-cano', [(.352, .060), (.385, .0505), (.425, .0440)], .352, .425, glove, rows=4)
    cuffs('luva-barra', [(.348, .0635), (.362, .0620)], .350, .362, pano(MOSS, depth=.3), lip=(.006, .006))
    hands(.415, glove, .0035, 'luva')


def below(f):
    bare_legs(.17, hips=False)
    # Saia com flores bordadas na barra e a renda da anágua aparecendo.
    n, at = 12, .376

    def garden(s, col):
        t = np.radians(angle(s)) / TAU * n
        x, k = ((t % 1) - .5) * TAU * .255 / n, np.floor(t).astype(int) % 6
        y = s.y - at
        col = blend(col, rgb(LEAF), .9 * smooth(.0034, .0022, np.abs(y + .014 - .010 * np.cos(x * TAU / (TAU * .255 / n)))) * 1.)
        for i, (petal, heart) in enumerate(BLOOMS):
            tone = np.where((k == i)[:, None], posy(x, y, .021, petal if petal != LILAC else '#e8c8ff', heart, 6, i)(col), col)
            col = tone
        return blend(col, rgb(CREAM), .9 * smooth(.0028, .0016, np.abs(s.y - .338)))
    skirt('anagua', pano(CREAM, pleats(22, .5), weave=.7, depth=.3), [(.275, .268), (.50, .200), (.66, .160)], .292, .640, waves=(22, .008), cols=88, rows=7, solid=.007, hem=lambda d: .008 * np.abs(np.sin(np.radians(d * 11))))
    gown = skirt('saia', pano(LILAC, layers(pleats(15, .55), garden), depth=.35), [(.315, .276), (.50, .216), (.64, .172), (.735, .144), (.775, .130)], .315, .778, waves=(15, .011), cols=90, rows=9)
    # Avental de jardim, com bolso fundo. Acompanha a saia por cima, sem atravessar.
    half = lambda v: mix(34, 46, 1 - np.asarray(v))
    edge = lambda s, col: blend(col, rgb(CREAM), .85 * smooth(.0030, .0018, np.abs(s.y - .436)))
    front = over_skirt(gown, half, .30, .012)
    grid('avental', front, 22, 7, 'legs', pano(MOSS, layers(edge, dusted(EARTH, .28, 16)), depth=.4), 'skirt', closed=False, solid=.006, sway=1)
    deep = lambda u, v: over_skirt(gown, lambda q: 23., 0, .020)(u, mix(.47, .74, v))
    grid('bolso', deep, 16, 4, 'legs', pano('#5f8236', lambda s, col: blend(col, rgb(CREAM), .85 * smooth(.0026, .0014, np.abs(s.y - .622)) * (np.sin(s.x * 900) > -.2)), depth=.35), 'skirt', closed=False, solid=.006, sway=1)
    top = lambda u: np.array([float(q) for q in deep(u, 1.)])
    for i, (u, h, r, lean) in enumerate(((.12, .052, .022, -.016), (.30, .086, .026, -.010), (.50, .064, .024, .002), (.69, .094, .027, .010), (.88, .056, .022, .018))):  # o que ela colheu hoje
        p = top(u) + (0, -.012, -.006)
        q = p + (lean, h, .012)
        tube('talo', [p, (p + q) / 2 + (0, 0, .004), q], .0036, 'legs', pano(LEAF), 'skirt', sides=6, sway=1)
        petal, heart = BLOOMS[(i * 2 + 1) % 6]
        flower(q, (lean * 9, .42, 1), r, petal, heart, 5 + 3 * (i % 2), 'legs', 'skirt', i)
        leaf('talo-folha', [p + (0, h * .35, 0), p + (lean + .012, h * .5, .010), p + (lean * 2 + .020, h * .72, .012)], (0, 0, 1), lambda t: .0085 * np.sin(np.clip(t * .9 + .08, 0, 1) * math.pi), pano(MOSS), .003, 'legs', 'skirt', seg=8, rows=5, sway=1)
    # Cinto de couro com a tesoura de poda e saquinhos de semente.
    f.belt(.768, .015, couro(EARTH, worn=.6), .026)
    f.buckle(.768, .022, .019, gold(), .032, pin=False)
    p, _ = f.spot(58, .748, .050)
    block('coldre', p + (.004, -.028, .004), (.040, .070, .022), 'legs', couro('#6b4227', lambda s: [np.abs(s.y - p[1] + .058)], worn=.6), 'hips', spin=math.radians(58), axis=1)
    for k in (1, -1):
        base = p + np.array([.004, .006, .004])
        tube('tesoura', way([base, base + (k * .010, .022, -k * .012), base + (k * .015, .046, -k * .018)])(np.linspace(0, 1, 6)), .0055, 'legs', lacquer('#e0392f'), 'hips', sides=7)
    for th, tone in ((-52, '#fbe7b8'), (-74, '#cfe6b4')):
        q, m = f.spot(th, .735, .046)
        block('sementes', q, (.036, .046, .010), 'legs', pano(tone, lambda s, col, q=q: posy(s.x - q[0], s.y - q[1], .011, PINK if th > -60 else SUN)(col), weave=.3), 'hips', spin=math.radians(th), axis=1)


def feet():
    rubber = lacquer(SUN, .30)
    sole_ = couro('#7d4a1e')

    def more(fn):
        hoop('galocha-borda', fn, .965, .020, .009, lacquer('#fff1b8', .25), 28, part='feet', weight='boot')
        p, n = along(fn, [.20], [.62])
        flower(p[0] + n[0] * .002, n[0], .026, CREAM, '#ff9a3c', 8, 'feet', 'boot')
    boots(rubber, sole_, .245, [(.05, .054), (.10, .056), (.16, .063), (.245, .070)], extra=more)
