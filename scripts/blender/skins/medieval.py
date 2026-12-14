# Idade Média: soldado de cota de malha com elmo de nasal e tabardo; dama de vestido verde com cadarço e flores no cabelo.
import math

import numpy as np

from elo_kit import along, blend, curve, grid, mix, noise, rgb, smooth, stud, trim, tube
from paints import gold, steel
from plush_kit import leaf, shaded, unit
from wear_kit import (AY, Figure, angle, apart, back, bare_legs, boots, cord, couro, cuffs, flower, hands, hoop, lathe, layers, pano, pleats, skirt, skull, slippers,
                      trousers, tuck)

BLUE, GOLD, GREEN = '#2f5fa8', '#e3ad3f', '#4c7d45'


def mail(across=None, along_=lambda s: s.y, step=.0125):
    """Cota de malha: argolas entrelaçadas. across(s) e along_(s): medidas em volta e no comprimento (m)."""
    b, d, l = rgb('#8390a6'), rgb('#2c344d'), rgb('#e2ebf7')

    def paint(s):
        a = (across(s) if across else np.arctan2(s.x, s.z) * .135) / step
        h = along_(s) / (step * .62)
        row = np.floor(h)
        x, y = (a + .5 * (row % 2)) % 1 - .5, h % 1 - .5
        r = np.hypot(x, y * .62 + .10)
        col = blend(np.repeat(d[None], len(r), 0), b, smooth(.02, .30, r) * smooth(.60, .44, r))
        col = blend(col, l, .85 * smooth(.10, .02, np.abs(r - .36)) * smooth(-.1, .35, y))
        return shaded(s, col * (1 + .08 * noise(s.p, 30))[:, None], .8), np.full(len(col), .7)
    return paint


def helmet():
    """Elmo cônico com nasal, aros e protetor de nuca de malha."""
    S, G = steel(), gold()
    dome = lathe('elmo', [(.214, 1.385), (.232, 1.392), (.236, 1.425), (.226, 1.475), (.196, 1.540), (.140, 1.600), (.070, 1.638), (.018, 1.652), (.0005, 1.653)], S, back(), .98, 40)
    hoop('elmo-aro', dome, .135, .046, .010, G, 56, part='over', weight='head')
    for k in range(16):
        p, n = along(dome, [(k + .5) / 16], [.135])
        stud('elmo-rebite', p[0] + n[0] * .009, n[0], .0075, 'over', S, 'head', sides=8)
    for u in (0, .25, .5, .75):
        v = np.linspace(.16, .985, 18)
        trim('elmo-nervura', *along(dome, np.full(18, u), v), .030, .009, 'over', G, 'head', closed=False)
        for q in (.30, .48, .66, .82):
            p, n = along(dome, [u], [q])
            stud('elmo-rebite', p[0] + n[0] * .008, n[0], .0062, 'over', S, 'head', sides=8)
    stud('elmo-topo', (0, 1.650, .008), (0, 1, 0), .024, 'over', G, 'head', h=.9, sides=16)
    # Nasal: lâmina que desce na frente do nariz.
    y = np.linspace(1.432, 1.268, 12)
    z = .008 + curve([(1.26, .252), (1.30, .250), (1.36, .240), (1.43, .238)])(y)
    half = curve([(1.262, .016), (1.285, .021), (1.33, .016), (1.40, .015), (1.435, .022)])(y)
    tube('nasal', np.stack([0 * y, y, z], 1), lambda t: (float(np.interp(t, np.linspace(0, 1, 12), half)), .0065), 'over', S, 'head', sides=10, up=(0, 0, 1))
    trim('nasal-friso', np.stack([0 * y, y, z + .0060], 1), np.repeat([[0, 0, 1.]], 12, 0), .009, .005, 'over', G, 'head', closed=False)

    def flap(u, v):
        th = np.radians(66 + 228 * np.asarray(u, float))
        v = np.asarray(v, float)
        r = .263 + .020 * smooth(1, .62, v) + .006 * np.cos(th * 12) * (1 - v)
        return r * np.sin(th), 1.175 + .225 * v + .020 * np.cos(th * 2) * (1 - v), .004 + r * np.cos(th) * np.where(np.cos(th) < 0, mix(1.04, 1.10, v), 1)
    grid('elmo-malha', flap, 34, 5, 'over', mail(lambda s: np.arctan2(s.x, s.z) * .236), 'head', closed=False, solid=.007)
    trim('elmo-malha-barra', *along(flap, np.linspace(.015, .985, 36), np.full(36, .02)), .012, .006, 'over', G, 'head', closed=False)


def cross(y, size, color, thin=.20):
    """Cruz de braços que abrem na ponta, dos dois lados do pano."""
    def marks(s, col):
        a, b = np.abs(s.x) / size, np.abs(s.y - y) / size
        arm = lambda p, q: (p < 1) & (q < thin * (1 + 1.1 * p ** 3))
        d = arm(a, b) | arm(b, a)
        big = (lambda p, q: (p < 1.10) & (q < thin * (1 + 1.1 * p ** 3) + .09))
        col = blend(col, rgb('#173468'), .8 * (big(a, b) | big(b, a)))
        return blend(col, rgb(color), d * 1.)
    return marks


def soldier(f):
    G, S = gold(), steel()
    apart('body')
    f.neck()
    f.wrap('malha', mail(), .655, 1.060, .006, rows=9)
    f.high_collar(mail(lambda s: np.arctan2(s.x, s.z) * .07), 1.070, .030)
    f.sleeves(mail(lambda s: np.arctan2(s.z, s.y - AY) * .055, lambda s: -np.abs(s.x)), [(.10, .060), (.18, .056), (.27, .053), (.33, .052)], .335)
    hide = couro('#6d4226', lambda s: [np.abs(s.x) - .345, np.abs(s.x) - .405])
    cuffs('luva-cano', [(.335, .0555), (.36, .0560), (.40, .048), (.425, .0455)], .335, .425, hide, rows=4, trims=(G, .008, .005))
    hands(.405, couro('#5b361f'), .0035, 'luva')
    tabard = pano(BLUE, layers(cross(.905, .076, GOLD), lambda s, col: blend(col, rgb(GOLD), .95 * smooth(.0035, .0025, np.abs(s.y - .505)))), folds=(10, 3, 10), depth=.35)
    wave = lambda u, v: .006 * np.cos(u * 14) * (1 - v) ** 2
    for th, name in ((0, 'frente'), (180, 'costas')):
        fn = f.panel('tabardo-' + name, th - 58, th + 58, .470, 1.050, lambda y: .013 + .006 * smooth(.74, .66, y), tabard, .030, 3.4, wave, 18, 12)
        us = np.concatenate([np.full(14, .015), np.linspace(.015, .985, 24)[1:-1], np.full(14, .985)])
        vs = np.concatenate([np.linspace(.98, .03, 14), np.full(22, .012), np.linspace(.03, .98, 14)])
        trim('tabardo-barra', *along(fn, us, vs), .013, .005, 'body', G, 'plush', closed=False)
    f.belt(.770, .019, couro('#5d361f', lambda s: [s.y - .784, s.y - .756]), .024)
    f.buckle(.770, .029, .024, G, .032)
    f.strap('cinto-ponta', [(9, .765), (12, .72), (13, .655)], .022, .006, couro('#5d361f'), .032, 10)
    for k in (-70, 70, 110, -110): f.buttons([(k, .770)], .008, G, .030)

    apart('legs')
    trousers(pano('#5a4636', folds=(12, 5, 12), depth=.4))
    skirt('malha-saia', mail(lambda s: np.arctan2(s.x, s.z) * .17), [(.52, .163), (.62, .1545), (.70, .145), (.765, .134)], .525, .765, waves=(9, .002), rows=5, cols=48)
    apart('feet')
    boots(couro('#6b4128', lambda s: [s.y - .268]), couro('#2f1d14'), .290, extra=lambda fn: [hoop('bota-tira', fn, v, .017, .006, couro('#3c2416'), 24, part='feet', weight='boot') for v in (.35, .90)]
          + [stud('bota-fivela', *(q[0] for q in along(fn, [.12], [v])), .011, 'feet', G, 'boot', sides=10) for v in (.35, .90)])
    apart('over')
    helmet()


def lady(f):
    G, cream = gold(), pano('#fbf3e0', folds=(12, 12, 12), depth=.35)
    green = pano(GREEN, folds=(11, 3, 11), depth=.4)
    apart('body')
    f.skin(.95)
    blouse = f.wrap('blusa', cream, .90, lambda a: 1.030 + .022 * np.abs(np.sin(np.radians(a) / 2)), .006, rows=5, folds=lambda th, y: .0025 * np.cos(th * 24) * smooth(1.0, 1.04, y))
    hoop('blusa-babado', blouse, .985, .018, .008, pano('#fff9ec', depth=.2), 60)
    f.wrap('corpete', green, .735, lambda a: .985 - .030 * np.exp(-(a / 26) ** 2) + .035 * np.exp(-((np.abs(a) - 75) / 20) ** 2), tuck(.012), rows=9, gap=lambda y: 7 + 16 * smooth(.80, .98, y))
    for k in (1, -1):
        f.strap('corpete-friso', [(7.5 * k, .785), (10 * k, .84), (17 * k, .91), (25 * k, .965)], .011, .006, G, .0135, 14)
    f.strap('corpete-fundo', [(0, .78), (0, .97)], .070, .003, cream, .007, 10)
    lace = cord('#7a4b28', '#d9a86a', 6)
    for k, y in enumerate((.800, .836, .872, .908)):
        w = 9 + 3.2 * k
        for e in (1, -1): f.strap('corpete-cadarco', [(-w * e, y), (0, y + .017), ((w + 2) * e, y + .034)], .0070, .005, lace, .017, 8)
    f.belt(.772, .012, couro('#7a4b28', worn=.4), .020)
    f.buckle(.772, .018, .016, G, .027, pin=False)
    f.sleeves(cream, [(.10, .068), (.16, .076), (.24, .074), (.31, .078), (.365, .066), (.392, .046)], .392, root=.080)
    cuffs('punho', [(.382, .049), (.412, .0475)], .384, .410, green, trims=(G, .008, .005), weight=[['LowerArmL', .6], ['WristL', .4]])
    cuffs('manga-fita', [(.20, .0775), (.215, .0775)], .200, .216, green, weight=[['UpperArmL', 1]], lip=(.008, .008))
    hands(.37)

    apart('legs')
    bare_legs(hips=False)
    wide = [(.12, .250), (.30, .226), (.50, .196), (.64, .168), (.73, .144), (.775, .130)]
    leafy = lambda s, col: blend(col, rgb(GOLD), .95 * np.maximum(smooth(.0028, .0016, np.abs(s.y - .172 - .010 * np.sin(np.radians(angle(s)) * 16))),
                                                                  smooth(.0085, .0065, np.hypot((np.radians(angle(s)) * 16 / math.tau * 2 % 1 - .5) * .044, s.y - .172))))
    # O avental compartilha a saia: duas superfícies se atravessavam ao correr e sentar.
    def apron(s, col):
        width = 13 + 9 * np.clip((.772 - s.y) / .535, 0, 1)
        inside = smooth(width + .55, width - .55, np.abs(angle(s))) * smooth(.234, .240, s.y)
        cloth = blend(col, rgb('#fbf3e0'), inside)
        seam = smooth(.0035, .0020, np.abs(s.y - .262))
        dots = smooth(.008, .006, np.hypot(s.x % .024 - .012, s.y - .280))
        return blend(cloth, rgb('#c9553f'), inside * (.90 * seam + .80 * dots))

    gown = skirt('vestido', pano(GREEN, layers(apron, pleats(16, .65), leafy), depth=.25), wide, .118, .778, waves=(16, .012), cols=80, rows=9)
    for v, w in ((.010, .014), (.135, .008)): hoop('vestido-barra', gown, v, w, .006, G, 80, part='legs', weight='skirt', sway=1)

    apart('feet')
    slippers(couro('#7a4b28'), couro('#3c2416'), couro('#b98350'))

    # Coroa de flores.
    apart('over')
    vine = np.arange(44) * 360 / 44
    P, N = skull(vine, 38 + 3 * np.cos(np.radians(vine)) + 1.6 * np.sin(np.radians(vine * 7)), .012)
    trim('ramo', P, N, .012, .010, 'over', cord('#4f7a3c', '#9cc26a', 26), 'head')
    colors = ['#ff8fa8', '#fff6ea', '#ffd25e', '#fff6ea', '#f0647f', '#fff6ea', '#ffd25e']
    for k, a in enumerate(np.linspace(-156, 180, 15)):
        p, n = skull(a, 38 + 3 * math.cos(math.radians(a)), .024)
        if k % 2 == 1 or abs(a) < 100: flower(p, n, .030 if k % 2 == 1 else .023, colors[k % 7], '#f2b134' if colors[k % 7] != '#ffd25e' else '#c9772e', spin=k)
        side = unit(np.cross((0, 1, 0), n))
        for e in (1, -1):
            q = p + side * e * .022
            leaf('folha', [q, q + side * e * .016 + n * .008 + (0, .012, 0), q + side * e * .036 + n * .006 + (0, .010 * e, 0)], n, lambda t: .0125 * np.sin(np.clip(t * .93 + .07, 0, 1) * math.pi) ** .8, pano('#5f9147', weave=0, depth=.3), .004, seg=6, rows=5)


def build(who):
    (soldier if who == 'm' else lady)(Figure(who))
