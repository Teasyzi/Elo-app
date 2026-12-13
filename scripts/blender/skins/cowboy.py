# Velho Oeste: caubói de colete, lenço e perneiras; vaqueira de saia jeans, franjas e bota bordada.
import math

import numpy as np

from elo_kit import TAU, along, badge, blend, curve, grid, heart, mirrored, mix, noise, rgb, smooth, stud, trim, tube
from paints import gold, steel
from plush_kit import AY, around_neck, oval, puff, roll, turn, unit
from wear_kit import Figure, angle, apart, bare_legs, boots, border, couro, cuffs, hands, hoop, lathe, leg_at, pano, skirt, trousers, tuck


def jeans(base='#41618f', seams=None):
    """Brim: trama diagonal, partes gastas e costura laranja. seams(s): distâncias até as costuras."""
    def marks(s, col):
        col = col * (1 + .10 * np.sin((s.x + s.y * 1.4 + s.z) * 1300))[:, None]
        col = blend(col, rgb('#a9c3e0'), .26 * smooth(.05, .7, noise(s.p, (9, 5, 9), 3)))
        if seams:
            run = np.sin((s.x + s.y + s.z) * 620)
            for d in seams(s): col = blend(blend(col, col * .55, .5 * smooth(.006, .002, np.abs(d))), rgb('#e59a45'), .95 * smooth(.0019, .0010, np.abs(np.abs(d) - .0035)) * (run > -.45))
        return col
    return pano(base, marks, folds=(12, 6, 12), depth=.4, weave=0)


def plaid(across, along_, base='#c03a3c', dark='#6d1c2c', light='#f7dcae', step=.052):
    """Xadrez de flanela."""
    def marks(s, col):
        for q in (across(s), along_(s)):
            a = q / step % 1
            col = blend(col, rgb(dark), .62 * (np.abs(a - .5) < .24))
            col = blend(col, rgb(light), .70 * (np.abs(a - .04) < .035) + .35 * (np.abs(a - .5) < .030))
        return col
    return pano(base, marks, folds=(12, 12, 12), depth=.35)


def star(at, normal, r, paint, part, weight, points=5):
    """Estrela de xerife, com bolinha nas pontas."""
    at, n = np.asarray(at, float), unit(normal)
    X = unit(np.cross((0, 1, 0), n))
    Y = np.cross(n, X)
    k = np.arange(points * 2)
    a, rr = k * math.pi / points, np.where(k % 2 == 0, r, r * .50)

    def fn(u, v):
        i, v = np.floor(np.asarray(u) * points * 2 + .5).astype(int) % (points * 2), np.asarray(v, float)
        q, h = rr[i] * np.interp(v, [0, .3, .45, 1], [1, 1, .92, 0]), r * np.interp(v, [0, .3, .45, 1], [-.1, .14, .20, .34])
        return tuple(np.moveaxis(at + X * (q * np.sin(a[i]))[..., None] + Y * (q * -np.cos(a[i]) * -1)[..., None] + n * h[..., None], -1, 0))
    flip = lambda u, v: fn(1 - np.asarray(u, float), v)
    grid('estrela', flip, points * 2, 0, part, paint, weight, us=k / (points * 2), vs=[0, .3, .45, 1], sharp=20)
    for j in range(points):
        t = j * TAU / points
        stud('estrela-ponta', at + (X * math.sin(t) + Y * math.cos(t)) * r + n * r * .08, n, r * .17, part, paint, weight, h=.8, sides=8)


def hat(color, band, edge):
    """Chapéu de aba virada dos lados, com vinco em cima e estrela na fita."""
    def warp(x, y, z):
        r = np.hypot(x, z)
        y = y + smooth(.225, .37, r) * (.110 * (np.abs(x) / .37) ** 2.2 - .030 * (np.abs(z) / .37) ** 2)
        top, inside = smooth(1.49, 1.58, y), r < .23
        y = y - inside * top * (.042 * np.exp(-(x / .050) ** 2) + .020 * smooth(-.05, .16, z))
        return x * (1 - .26 * inside * smooth(1.45, 1.57, y) * smooth(0, .16, z)), y, np.where(z < 0, z * 1.17, z * 1.04)
    fn = lathe('chapeu', [(.212, 1.400), (.226, 1.390), (.300, 1.384), (.362, 1.386), (.372, 1.392), (.364, 1.399), (.300, 1.400), (.240, 1.405), (.226, 1.425), (.220, 1.480), (.206, 1.545),
                          (.180, 1.588), (.125, 1.604), (.060, 1.606), (.0005, 1.606)], couro(color, worn=.35, shine=.05), warp, .98, 56)
    v = np.linspace(.1, .6, 200)
    widest = v[np.argmax(fn(np.full(200, .25), v)[0])]
    hoop('chapeu-borda', fn, widest, .014, .006, edge, 72, part='over', weight='head')
    a = turn(56) * TAU
    line = np.stack([.2255 * np.sin(a), np.full(56, 1.436), .008 + .221 * np.cos(a) * np.where(np.cos(a) < 0, 1.17, 1.04)], 1)
    trim('chapeu-fita', line, np.stack([np.sin(a), 0 * a, np.cos(a)], 1), .040, .007, 'over', band, 'head')
    star((0, 1.440, .245), (0, 0, 1), .030, gold(), 'over', 'head')


def bandana(color, ink):
    """Lenço no pescoço, com a ponta na frente."""
    def dots(s, col):
        a, b = np.arctan2(s.x, s.z) * .12 / .024, s.y / .022
        return blend(col, rgb(ink), .9 * smooth(.20, .14, np.hypot((a + .5 * (np.floor(b) % 2)) % 1 - .5, b % 1 - .5)))
    cloth = pano(color, dots, folds=(16, 10, 16), depth=.4)
    roll('lenco-gola', *around_neck(.102, .094, 1.062, .018, 34, .6), lambda u: .019 + .003 * math.sin(u * TAU * 5), 'body', cloth, 'chest', sides=8)

    def tip(u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
        th, w = np.radians((u * 2 - 1) * 62), np.abs(u * 2 - 1)
        y = mix(.905 + .125 * w ** 1.15, 1.046, v)
        r = mix(.128, .104, smooth(.92, 1.05, y)) + .006 * np.cos(u * 16) * (1 - v) + .004
        return r * np.sin(th), y, (r * .93 + .020 * (1 - w) * np.sin(v * math.pi)) * np.cos(th) + .010
    grid('lenco-ponta', tip, 20, 6, 'body', cloth, 'chest', closed=False, solid=.005)


def buckle(f, y):
    """Fivela oval de rodeio."""
    puff('fivela', oval(.044, .031, 2.6), lambda u, v: f.on(np.degrees(np.asarray(u) / .135), y + np.asarray(v), .027), .011, 'body', gold(), 'spine', seg=30, rings=4)
    star(f.spot(0, y, .036)[0], (0, 0, 1), .016, steel(), 'body', 'spine')


def western(color, shaft, stitch, spur=True):
    """Bota de caubói: cano bordado, puxadores e espora."""
    S, dark = steel(), couro(color)

    def stitched(s, col):
        a, y = np.arctan2(np.abs(s.x) - .080, s.z) * .066, s.y - .205
        col = blend(col, rgb(color), .9 * smooth(.028, .025, np.abs(y + .105)))
        for k in (0, .010): col = blend(col, rgb(stitch), .95 * smooth(.0024, .0014, np.abs(np.abs(a) - .030 * np.abs(np.sin(y * 34)) - .006 - k)) * smooth(.078, .070, np.abs(y - .005)))
        return col

    def extra(fn):
        for e in (.25, .75):
            p, n = along(fn, [e], [.97])
            stud('bota-puxador', p[0], n[0], .013, 'feet', dark, 'boot', h=.5)

        def scoop(u, v):
            x, y, z = fn(u, v)
            return x, y - .022 * np.cos(np.asarray(u) * TAU) ** 2, z
        hoop('bota-friso', scoop, .955, .013, .007, dark, 30, part='feet', weight='boot')
        if not spur: return
        hoop('espora-tira', fn, .14, .013, .006, couro('#3f2517'), 24, part='feet', weight='foot')
        tube('espora', [(.081, .088, -.066), (.081, .092, -.092), (.081, .090, -.108)], .0062, 'feet', S, 'foot', sides=8, up=(1, 0, 0))
        for a in turn(8) * TAU: tube('espora-roseta', [(.081, .090, -.112), (.081, .090 + .017 * math.sin(a), -.112 + .017 * math.cos(a))], lambda t: .0042 * (1 - .6 * t), 'feet', gold(), 'foot', sides=5, up=(1, 0, 0))
    boots(dark, couro('#2d1a12'), .305, shaft=couro(shaft, marks=stitched), extra=extra)


def rider(f):
    G = gold()
    body, sleeve = plaid(lambda s: np.radians(angle(s)) * .135, lambda s: s.y), plaid(lambda s: np.arctan2(s.z, s.y - AY) * .055, lambda s: np.abs(s.x))
    apart('body')
    f.skin(1.0)
    f.wrap('camisa', body, .69, 1.066, .006, rows=9)
    f.strap('camisa-frente', [(0, .72), (0, 1.03)], .030, .003, body, .0075, 14)
    f.buttons([(0, y) for y in (.90, .855, .81)], .0078, pano('#fff3df', weave=0), .011)
    f.sleeves(sleeve, [(.10, .064), (.18, .061), (.27, .057), (.36, .053)], .375, root=.074)
    cuffs('punho', [(.365, .0540), (.408, .0505)], .366, .410, sleeve, rows=2)
    hands(.385)
    vest = f.wrap('colete', couro('#70452a'), .715, lambda a: 1.056 - .040 * np.exp(-((np.abs(a) - 88) / 30) ** 2), .0165,
                  gap=lambda y: 15 + 13 * smooth(.80, 1.0, y) + 12 * smooth(.80, .73, y), rows=10, solid=.007)
    border('colete-debrum', vest, .012, .006, couro('#4a2a18'), .02, 14, 36)
    for k in (1, -1):
        f.strap('colete-bolso', [(42 * k, .846), (70 * k, .846)], .022, .006, couro('#5b3620', lambda s: [s.y - .839]), .0185, 8)
        f.buttons([(56 * k, .846)], .0070, G, .0235)
    star(*f.spot(46, .925, .0185), .030, G, 'body', 'plush')
    f.belt(.755, .020, couro('#4b2a1a', lambda s: [s.y - .770, s.y - .740]), .022)
    for a in range(40, 330, 24): f.buttons([(a, .755)], .0070, steel(), .029)
    buckle(f, .755)
    bandana('#e9b03c', '#8c3a1f')

    apart('legs')
    trousers(jeans(seams=lambda s: [np.where(np.abs(s.x) > .09, s.z, 9), s.y - .118]))
    chap, shape = couro('#8a5733', lambda s: [s.y - .655]), curve([(.12, .076), (.2, .080), (.32, .083), (.40, .080), (.5, .080), (.62, .080), (.70, .078)])

    def side():  # perneira de couro com franja do lado de fora
        full = leg_at(shape, .125, .690, 1.06)
        fn = lambda u, v: full(mix(-.075, .56, np.asarray(u, float)) % 1, v)
        grid('perneira', fn, 18, 9, 'legs', chap, 'leg', closed=False, solid=.006)
        border('perneira-debrum', fn, .012, .006, couro('#5b3620'), .025, 12, 14, part='legs', weight='leg')
        for v in np.linspace(.04, .95, 15):
            p, n = (q[0] for q in along(fn, [.50], [v]))
            tube('franja', [p, p + n * .020 + (0, -.006, 0), p + n * .030 + (0, -.034, 0)], lambda t: (.0078, .0034), 'legs', couro('#a06c42', worn=.3), 'leg', sides=6, up=(0, 0, 1))
        for v in (.22, .50, .78): stud('perneira-concha', *(q[0] for q in along(fn, [.40], [v])), .016, 'legs', steel(), 'leg', h=.35, sides=14)
    mirrored(side)
    apart('feet')
    western('#5f3a22', '#8a5733', '#e8c48a')
    apart('over')
    hat('#7d4f2e', couro('#3f2517', lambda s: [s.y - 1.448, s.y - 1.424]), couro('#4a2a18'))


def cowgirl(f):
    G, rose, white = gold(), '#d94f7d', '#fff4ea'
    shirt = pano('#f29ab5', folds=(12, 12, 12), depth=.35)
    apart('body')
    f.skin(1.0)
    f.wrap('camisa', shirt, .735, 1.066, tuck(.006), rows=9)
    yoke = f.wrap('pala', pano(white, depth=.25), lambda a: .975 - .030 * np.abs((a / 45) % 2 - 1), 1.068, .0095, rows=4, cols=64)
    hoop('pala-vivo', yoke, .02, .008, .005, pano(rose, depth=.1), 72)
    f.strap('camisa-frente', [(0, .78), (0, 1.03)], .026, .003, pano(white, depth=.2), .0105, 14)
    f.buttons([(0, y) for y in (.93, .885, .84)], .0085, pano(rose, weave=0, shine=.25), .0135)
    f.sleeves(shirt, [(.10, .066), (.17, .066), (.27, .057), (.36, .053)], .375, root=.076)
    cuffs('punho', [(.36, .0545), (.410, .0510)], .362, .411, pano(white, depth=.2), rows=2, trims=(pano(rose, depth=.1), .007, .004))
    hands(.385)
    vest = f.wrap('colete', couro('#9a6238'), .800, lambda a: 1.058 - .045 * np.exp(-((np.abs(a) - 88) / 30) ** 2), .0185, gap=lambda y: 22 + 12 * smooth(.80, 1.0, y), rows=8, solid=.007)
    border('colete-debrum', vest, .012, .006, couro('#6b3f24'), .02, 14, 36)
    for th in np.linspace(27, 333, 35):  # franja do colete
        p, n = f.spot(th, .806, .020)
        tube('franja', [p, p + n * .006 + (0, -.022, 0), p + n * .009 + (0, -.052, 0)], lambda t: (.0082, .0035), 'body', couro('#b57a4a', worn=.3), 'plush', sides=6, up=tuple(n))
    for k in (1, -1): badge('colete-coracao', heart, lambda x, y, k=k: f.on(48 * k + np.degrees(np.asarray(x) / .125), .915 + np.asarray(y), .0185), .026, .006, 'body', pano(rose, depth=.1), 'plush', seg=30, rings=3)
    f.belt(.770, .017, couro('#6b3f24', lambda s: [s.y - .782, s.y - .758]), .021)
    buckle(f, .770)
    bandana(white, rose)

    apart('legs')
    bare_legs(hips=False)
    denim = jeans('#4a6c9c', lambda s: [np.radians(angle(s)) * .17, np.radians(angle(s) % 360 - 180) * .17, s.y - .420])
    gown = skirt('saia', denim, [(.36, .214), (.48, .195), (.60, .172), (.70, .150), (.775, .131)], .385, .778, waves=(14, .010), cols=72, rows=7)

    def lace(u, v):
        x, y, z = gown(u, .015)
        k = 1 + .03 * (1 - v)
        return x * k, y - (.046 - .008 * np.abs(np.sin(np.asarray(u) * TAU * 14))) * (1 - v), z * k
    holes = lambda s, col: blend(col, rgb('#d8a9b8'), .8 * smooth(.0062, .0046, np.hypot((angle(s) / 360 * 28 % 1 - .5) * .046, s.y - .368)))
    grid('saia-renda', lace, 112, 2, 'legs', pano('#fffaf2', holes, depth=.2), 'skirt', solid=.004, sway=1)
    hoop('saia-barra', gown, .02, .014, .006, pano(rose, depth=.1), 80, part='legs', weight='skirt', sway=1)
    t = np.linspace(0, 1, 12)
    for k in (1, -1): trim('bolso', *along(gown, (20 + 46 * t) * k / 360 % 1, (.365 - .115 * np.sin(t * math.pi / 2) ** 2) / .393), .010, .004, 'legs', pano('#e59a45', depth=.1), 'skirt', closed=False, sway=1)
    apart('feet')
    western('#8a4a3c', '#f3d9c4', rose, spur=False)
    apart('over')
    hat('#f1dfc0', pano(rose, depth=.2), pano('#d9668f', depth=.2))


def build(who):
    (rider if who == 'm' else cowgirl)(Figure(who))
