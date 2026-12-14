# Príncipe e princesa: casaca branca com dragonas e faixa azul; vestido de baile com babados, laços e flores.
import math

import numpy as np

from elo_kit import along, blend, grid, mirrored, rgb, smooth, stud, trim, tube
from paints import gold
from plush_kit import bow, unit
from wear_kit import (AY, RUBY, SAPPHIRE, Figure, angle, apart, bare_legs, boots, cape, cord, coronet, couro, creases, cuffs, flower, gem, hands, hoop, lacquer, layers, pano,
                      pleats, scallop, skirt, slippers, trousers, tuck, under)

ROYAL, PEARL = '#2f5fb4', pano('#fff7ee', weave=0, shine=.3)


def crown():
    """Coroa do príncipe: aro com cinco pontas na frente e safira."""
    G = gold()
    peak = lambda a: .030 + .020 * np.abs(np.cos(np.radians(a * 3.5))) ** 1.5 + .052 * np.exp(-(a / 15) ** 2) + .018 * np.exp(-((np.abs(a) - 51) / 12) ** 2)
    rim = coronet('coroa', 1.456, .170, peak, G, 1.10, cols=84)
    hoop('coroa-aro', lambda u, v: rim(u, .04 + .02 * v), .5, .014, .007, G, 64, part='over', weight='head')
    for a, r, c in ((0, .020, SAPPHIRE), (51, .011, SAPPHIRE), (-51, .011, SAPPHIRE), (102, .010, RUBY), (-102, .010, RUBY)):
        t = math.radians(a)
        o = np.array([math.sin(t), 0, math.cos(t) * .98])
        gem(np.array([0, 1.484, .008]) + o * .176, o, r, c, sides=14)


def tiara():
    """Tiara de arcos finos com pérolas."""
    G = gold()

    def line(a, h): return np.stack([.176 * np.sin(a), 1.448 + h, .008 + .172 * np.cos(a)], -1), np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
    a = np.radians(np.linspace(-96, 96, 34))
    trim('tiara-aro', *line(a, 0 * a), .014, .008, 'over', G, 'head', closed=False)
    for k, (mid, half, high) in enumerate([(0, 17, .078), (30, 14, .054), (-30, 14, .054), (54, 11, .036), (-54, 11, .036)]):
        t = np.linspace(0, 1, 15)
        p, _ = line(np.radians(mid + (t * 2 - 1) * half), high * np.sin(t * math.pi) ** .8)
        tube('tiara-arco', p, .0048, 'over', G, 'head', sides=7)
        q, n = line(np.array(math.radians(mid)), np.array(high * .48))
        gem(q, n, .0150 if not k else .0095, ('#ff6fa0', '#8e1f55', '#ffd0e2') if not k else ('#9fd4ff', '#3a6db0', '#f2fbff'), sides=12)
        q, n = line(np.array(math.radians(mid)), np.array(high + .006))
        stud('tiara-perola', q, (0, 1, 0), .0085, 'over', PEARL, 'head', h=1.6, sides=10)


def epaulettes():
    """Dragonas: meia-lua dourada com franja."""
    G = gold()

    def side():
        fn = lambda u, v: (.128 + .052 * np.sin(u * math.tau) * v, AY + .064 + .012 * np.sqrt(np.maximum(1 - v ** 2, 0)) - .010 * np.maximum(np.sin(u * math.tau), 0) * v, .050 * np.cos(u * math.tau) * v)
        grid('dragona', lambda u, v: fn(u, 1 - v), 22, 3, 'body', G, 'torso', lip=(.006, 0))
        hoop('dragona-aro', lambda u, v: fn(u, .96 - .04 * v), .5, .014, .009, G, 26, weight='torso')
        for k in range(9):
            t = math.radians(8 + k * 20.5)
            p = np.array([.128 + .054 * math.sin(t), AY + .060, .052 * math.cos(t)])
            out = np.array([math.sin(t), 0, math.cos(t)])
            tube('dragona-franja', [p, p + out * .007 + (0, -.014, 0), p + out * .008 + (0, -.034, 0)], lambda q: .0072 * (1 - .15 * q), 'body', cord('#e0a52f', '#ffe9a0', 1.5), 'torso', sides=6)
    mirrored(side)


def prince(f):
    G, white = gold(), pano('#f8f5ee', folds=(10, 3, 10), depth=.28, lit=lambda s: .85 * smooth(.985, 1.02, s.y) * smooth(.075, .105, np.abs(s.x)))
    apart('body')
    f.neck()
    coat = f.wrap('casaca', white, .560, 1.062, lambda y: .011 + .020 * smooth(.72, .58, y), rows=11, solid=.005)
    hoop('casaca-barra', coat, .012, .016, .005, G, 56)
    f.high_collar(pano(ROYAL, depth=.2), edge=G)
    f.strap('casaca-frente', [(0, .58), (0, 1.035)], .010, .004, G, .0205, 12)
    for y in (.985, .935, .885, .835):
        for k in (1, -1):
            f.strap('alamar', [(2 * k, y), (14 * k, y + .004), (26 * k, y + .003)], .0085, .006, cord('#d99f2f', '#ffe9a0', 8), .013, 10)
            f.buttons([(27 * k, y + .003)], .0085, G, .013)
        f.buttons([(0, y)], .0085, G, .016)
    sash = pano(ROYAL, creases(4, .35), folds=(8, 8, 8), depth=.15, shine=.15)
    f.drape('faixa', [(62, 1.052), (38, .985), (8, .905), (-25, .835), (-62, .785)], .052, sash, .020, (3, .002), 18, 6)
    f.drape('faixa-costas', [(-62, .785), (-120, .845), (-180, .925), (-240, 1.0), (-298, 1.052)], .052, sash, .020, (3, .002), 18, 6)
    f.belt(.770, .017, pano(ROYAL, depth=.2), .022)
    for y in (.754, .786): trim('cinto-galao', *f.on(np.arange(44) * 360 / 44, np.full(44, y), .025), .007, .005, 'body', G, 'spine')
    f.buckle(.770, .026, .022, G, .030, pin=False)
    f.gem(0, .770, .012, SAPPHIRE, .028)
    f.sleeves(white, [(.10, .060), (.18, .056), (.27, .050), (.35, .050)], .36)
    cuffs('punho', [(.335, .0545), (.385, .0555), (.405, .0545)], .335, .408, pano(ROYAL, depth=.2), trims=(G, .010, .005))
    hands(.39, pano('#fbf9f4', weave=.5, depth=.15), .0015, 'luva')
    epaulettes()
    cape('capa', pano(ROYAL, folds=(6, 1.4, 6), depth=.5), .34, 1.040, 70, .97, edge=(G, .014, .005))

    apart('legs')
    navy = pano('#27407c', lambda s, col: blend(col, rgb('#e0aa3e'), smooth(.0105, .0090, np.abs(s.z)) * smooth(.085, .095, np.abs(s.x)) * (s.y < .70)), folds=(12, 5, 12), depth=.35)
    trousers(navy)
    apart('feet')
    boots(lacquer('#2a2735', .3), couro('#17141f'), .300, extra=lambda fn: hoop('bota-friso', fn, .94, .020, .006, G, 26, part='feet', weight='boot'))
    apart('over')
    crown()


def princess(f):
    G, PINK, ROSE = gold(), '#f48fb6', '#ffd6e4'
    satin = pano(PINK, folds=(12, 3, 12), depth=.3, shine=.12)
    apart('body')
    f.skin(.94)
    scoop = lambda a: .995 + .012 * np.exp(-((np.abs(a) - 30) / 18) ** 2) - .012 * np.exp(-(a / 10) ** 2)
    top = f.wrap('corpete', satin, .735, scoop, tuck(.009), rows=9)
    hoop('corpete-babado', top, .975, .020, .009, pano(ROSE, depth=.2), 60)
    for k in (-24, -8, 8, 24): f.strap('corpete-costura', [(k * .62, .785), (k * .8, .86), (k, .975)], .0045, .002, pano('#d9668f', depth=0), .0095, 10)
    f.buttons([(0, .935), (0, .895), (0, .855), (0, .815)], .0080, PEARL, .010)
    f.sleeves(pano(PINK, folds=(6, 30, 30), depth=.45, shine=.12), [(.10, .066), (.145, .076), (.185, .070), (.212, .050)], .212, root=.076, flatten=1.05)
    cuffs('manga-fita', [(.20, .054), (.222, .054)], .203, .222, pano(ROSE, depth=.2), weight=[['UpperArmL', 1]])
    hands(.16)
    cuffs('luva-cano', [(.285, .046), (.34, .0435), (.41, .0415), (.43, .0405)], .290, .432, pano('#fffaf5', folds=(40, 12, 12), depth=.22), rows=6, lip=(.004, 0), weight='arm')
    hands(.41, pano('#fffaf5', weave=.5, depth=.12), .0018, 'luva')
    cuffs('luva-friso', [(.285, .049), (.30, .0485)], .286, .298, pano(ROSE, depth=.1), weight=[['LowerArmL', 1]])
    f.belt(.768, .019, pano('#e0608f', depth=.2, shine=.15), .019)
    # Colar de pérolas com pingente.
    for k in range(15):
        a = math.radians(-70 + k * 10)
        p = np.array([.074 * math.sin(a), 1.050 - .022 * math.cos(a), .070 * math.cos(a) + .012])
        stud('colar', p, unit((math.sin(a), .4, math.cos(a))), .0062, 'body', PEARL, 'chest', h=1.2, sides=8)
    gem((0, 1.016, .096), (0, .2, 1), .0105, ('#ff6fa0', '#8e1f55', '#ffd0e2'), 'body', 'chest')

    apart('legs')
    bare_legs(hips=False)
    wide = [(.12, .285), (.30, .272), (.48, .245), (.62, .200), (.72, .150), (.775, .128)]
    # Cada camada já tem, no pedaço coberto, a cor da camada de cima.
    low, high = (lambda s, e=scallop(y, .040): smooth(.006, .014, s.y - e(angle(s))) for y in (.245, .440))
    tint, lit = under(('#f9aecb', low), (PINK, high))
    gown = skirt('vestido', pano(ROSE, layers(tint, pleats(20, .5)), depth=.2, lit=lit), wide, .125, .778, waves=(20, .011), cols=84, rows=10)
    hoop('vestido-barra', gown, .012, .014, .007, G, 84, part='legs', weight='skirt', sway=1)
    for k, (y0, y1, grow) in enumerate([(.245, .780, .012), (.440, .782, .024)]):  # duas camadas recortadas em ondas
        w = [(y, r + grow * smooth(.78, .60, y)) for y, r in wide]
        tint, lit = under((PINK, high))
        layer = skirt(f'babado{k}', pano(PINK if k else '#f9aecb', pleats(20, .45) if k else layers(tint, pleats(20, .45)), depth=.22, shine=.1, lit=None if k else lit), w, y0, y1, waves=(20, .011), cols=84, rows=8,
                      hem=scallop(0, .040), solid=0)  # sem avesso: por baixo já há outra camada
        hoop(f'babado-renda{k}', layer, .014, .013, .006, pano('#fffaf5', depth=.1), 96, part='legs', weight='skirt', sway=1)
        for j in range(8):
            a = j * 45 + 0.
            p, n = along(layer, [a / 360], [.030])
            if k: flower(p[0] + (0, .004, 0), n[0], .021, '#ff6fa0' if j % 2 == 0 else '#fff3f7', part='legs', weight='skirt')
            else: bow(p[0] + n[0] * .006 + (0, .006, 0), .030, '#e0608f', 'legs', 'skirt', normal=tuple(n[0]))
    apart('feet')
    slippers(pano('#f06f9f', depth=.2, shine=.2), couro('#b8446c'), G)
    mirrored(lambda: bow((.0855, .0605, .077), .024, '#ffd6e4', 'feet', 'foot', normal=(0, .75, .66)))
    apart('over')
    tiara()


def build(who):
    (prince if who == 'm' else princess)(Figure(who))
