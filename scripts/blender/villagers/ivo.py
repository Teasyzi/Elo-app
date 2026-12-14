# Ivo, o ferreiro: ombros largos, braços grossos e sujos de fuligem, avental de couro com rebites e marcas de faísca, óculos
# de forja na testa e o martelo no cinto. No bolso do avental tem uma flor. Ele não quer falar sobre isso.
import math

import numpy as np

from elo_kit import TAU, along, blend, block, grid, mirrored, mix, noise, rgb, smooth, stud, trim, tube
from folk_kit import build_of, dusted, pin
from paints import gold, steel
from plush_kit import AY, unit, way
from wear_kit import Figure, apart, boots, couro, creases, cuffs, flower, hands, hoop, lacquer, layers, pano, shoe_at, skin, skull, trousers

SLATE, COAL, HIDE, DARK, EMBER, CREAM = '#5a6f8c', '#353a4a', '#8a5430', '#4d2c1a', '#ff8a2b', '#efe2c8'
BRASS = gold('#c98f35', '#5f3510', '#ffe3a0')


def scorched(s, col):
    """Couro de forja: queimadinhos redondos e a barra escura."""
    col = blend(col, rgb('#1f130c'), .8 * smooth(.52, .66, noise(s.p, 48, 2)))
    return blend(col, rgb('#2a180e'), np.clip(.55 * smooth(.50, .40, s.y) + .25 * smooth(.2, .7, noise(s.p, 12, 5)), 0, 1))


def sooty(k=.55):
    """Pele com fuligem: escurece a cor do avatar em manchas."""
    base = skin()

    def paint(s):
        col, m = base(s)
        return blend(col, np.array([.22, .20, .20]), k * smooth(.10, .55, noise(s.p, 22, 3)) * smooth(.22, .34, np.abs(s.x))), m
    return paint


def build():
    f = build_of(Figure('m'), side=lambda y: .028 * np.exp(-((y - .965) / .085) ** 2) + .010 * np.exp(-((y - .78) / .10) ** 2), front=lambda y: .016 * np.exp(-((y - .95) / .07) ** 2))
    apart('over'); goggles()
    apart('body'); body(f)
    apart('legs'); below(f)
    apart('feet')
    toe = lambda s, col: blend(col, rgb('#2a1a12'), .6 * smooth(.05, .01, s.y))
    boots(couro('#5b3a26', lambda s: [s.y - .232, s.y - .215], toe, worn=.8), couro('#22180f'), .270, [(.05, .060), (.10, .063), (.16, .070), (.24, .076), (.27, .078)],
          extra=lambda fn: [hoop('bota-tira', fn, v, .020, .008, couro(DARK, worn=.6), 26, part='feet', weight='boot') for v in (.42, .90)] + [stud('bota-fivela', *(q[0] for q in along(fn, [.10], [v])), .013, 'feet', BRASS, 'boot', sides=10) for v in (.42, .90)])
    tip = shoe_at(.0045, 1.0)
    mirrored(lambda: grid('biqueira', lambda u, v: tip(u, mix(.80, 1.0, v)), 20, 7, 'feet', steel('#7f8a9c'), 'foot'))


def goggles():
    """Óculos de forja empurrados para a testa."""
    a = np.linspace(0, 360, 56, endpoint=False)
    P, N = skull(a, 30 + 12 * np.cos(np.radians(a)), .012)
    trim('tira', P, N, .026, .007, 'over', couro(DARK, worn=.6), 'head')
    for k in (1, -1):
        p, n = skull(k * 19, 42, .030)
        stud('aro', p, n, .052, 'over', couro('#6b3f22', worn=.7), 'head', h=.42, sides=24)
        stud('aro-latao', p + n * .020, n, .045, 'over', BRASS, 'head', h=.34, sides=24)
        stud('lente', p + n * .031, n, .034, 'over', lacquer('#2f9c8f', .75, lambda s, col, p=p: blend(col, rgb('#d8fff2'), .9 * smooth(.006, .003, np.abs((s.x - p[0]) + (s.y - p[1]) * .6 + .010)))), 'head', h=.32, sides=22)
        x = unit(np.cross((0, 1, 0), n))
        for t in range(6):
            q = t / 6 * TAU
            stud('parafuso', p + n * .032 + (x * math.cos(q) + np.cross(n, x) * math.sin(q)) * .040, n, .0042, 'over', steel(), 'head', sides=6)
    p, n = skull(0, 43, .036)
    tube('ponte', [skull(8, 43, .034)[0], p + n * .006, skull(-8, 43, .034)[0]], .0085, 'over', BRASS, 'head', sides=8)


def body(f):
    f.neck()
    shirt = pano(SLATE, layers(creases(12, .35), dusted('#23262f', .50, 15, 2)), weave=1.3, depth=.5)
    f.wrap('camisa', shirt, .700, 1.078, .009, rows=12, cols=46)
    f.wrap('gola', pano('#73879f', weave=1.3), 1.044, 1.090, .010, gap=lambda y: 9 + 10 * smooth(1.05, 1.09, y), rows=3, cols=34, solid=.006)
    for y in (1.030, 1.000): f.buttons([(0, y)], .0075, couro(DARK), .011)
    # Mangas arregaçadas acima do cotovelo; braço grosso.
    f.sleeves(shirt, [(.10, .082), (.17, .083), (.215, .078), (.232, .076)], .232, root=.092, cols=24)
    cuffs('dobra', [(.205, .0820), (.232, .0860), (.258, .0790)], .208, .256, pano('#73879f', dusted('#23262f', .4, 18), weave=1.3), rows=4, lip=(.012, .012), weight=[['UpperArmL', .8], ['LowerArmL', .2]])
    f.sleeves(sooty(), [(.10, .070), (.20, .071), (.27, .065), (.32, .062), (.365, .054), (.40, .046)], end=.40, root=.070, name='braco', tint='skin')
    hands(.385, g=.0045)
    # Munhequeiras de couro com duas tiras e rebites.
    cuffs('munhequeira', [(.330, .0640), (.375, .0590), (.425, .0520)], .332, .424, couro(HIDE, lambda s: [np.abs(s.x) - .341, np.abs(s.x) - .415], scorched, worn=.8), rows=4)
    for x, r in ((.357, .0650), (.398, .0600)): cuffs('munhequeira-tira', [(x - .010, r), (x + .010, r - .0015)], x - .009, x + .009, couro(DARK, worn=.7), lip=(.005, .005))
    mirrored(lambda: [stud('munhequeira-rebite', (x, AY + r * .72, r * .72), (0, .7, .7), .0082, 'body', BRASS, [['LowerArmL', .5], ['WristL', .5]], sides=9) for x, r in ((.357, .0655), (.398, .0605))])
    # Avental de couro: peitilho com costura, rebites e alças cruzadas atrás.
    hide = couro(HIDE, lambda s: [s.y - .968, np.abs(np.arctan2(s.x, s.z)) - .745], scorched, worn=.8)
    f.panel('peitilho', -48, 48, .752, .980, .022, hide, cols=22, rows=9, solid=.008)
    for k in (1, -1):
        f.strap('alca', [(43 * k, .962), (47 * k, 1.025), (68 * k, 1.083), (114 * k, 1.080), (156 * k, .985), (204 * k, .815)], .027, .008, couro(DARK, worn=.7), lambda y: .024 + .014 * smooth(.97, 1.03, y))
        f.buttons([(42 * k, .962), (44 * k, .790)], .0105, BRASS, .034)
    f.panel('bolso', -34, 6, .846, .922, .034, couro('#7a4827', lambda s: [s.y - .912], worn=.9), cols=14, rows=3)
    # A flor da Lina.
    p, _ = f.spot(-12, .918, .040)
    tube('flor-talo', [p + (0, -.02, 0), p + (.002, .012, .006), p + (.006, .030, .012)], .0032, 'body', pano('#6f9440'), 'chest', sides=6)
    flower(p + (.006, .034, .014), (.1, .35, 1), .023, CREAM, '#ffc93c', 7, 'body', 'chest')
    q, _ = f.spot(-28, .915, .040)
    tube('lapis', [q + (0, -.03, 0), q + (-.004, .034, .006)], .0055, 'body', pano(EMBER), 'chest', sides=6)


def below(f):
    trousers(pano(COAL, layers(creases(8, .4), dusted('#15161c', .5, 14, 4)), weave=1.5, depth=.5), [(.09, .062), (.16, .068), (.24, .073), (.35, .077), (.5, .082), (.60, .079), (.66, .070)], y0=.190, hip=.008, rows=10)
    hide = couro(HIDE, lambda s: [s.y - .415], scorched, worn=.9)
    f.panel('avental', -66, 66, .392, .772, lambda y: .026 + .012 * smooth(.74, .58, y), hide, .030, 1.6, lambda u, v: .006 * np.cos(u * 11) * (1 - v) ** 1.5, 28, 11, .009, lambda u: .010 * np.sin(np.asarray(u) * 21) + .016 * np.abs(2 * np.asarray(u) - 1) ** 3, part='legs', weight='skirt', sway=1)
    f.belt(.770, .022, couro(DARK, lambda s: [s.y - .787, s.y - .753], worn=.8), .036)
    f.buckle(.770, .036, .028, BRASS, .048)
    for th in (-64, -40, 40, 64, 120, -120): f.buttons([(th, .770)], .0085, BRASS, .045)
    # Martelo pendurado do lado esquerdo e a tenaz do direito.
    p, _ = f.spot(82, .770, .056)
    tube('argola', way([p + (0, .012, .022), p + (.016, -.010, .022), p + (.016, -.010, -.022), p + (0, .012, -.022)])(np.linspace(0, 1, 10)), .0065, 'legs', couro(DARK), 'hips', sides=7)
    top = p + (.014, .012, 0)
    pin('martelo-cabo', top + (0, .020, 0), top + (.018, -.235, .004), [(0, .012), (.5, .0125), (.8, .015), (1, .011)], couro('#b57c45', worn=.6), 'legs', 'hips')
    block('martelo', top + (0, .034, 0), (.046, .046, .112), 'legs', steel('#8490a4'), 'hips', axis=2, ch=.010)
    block('martelo-face', top + (0, .034, .060), (.052, .052, .020), 'legs', steel('#aab6c8'), 'hips', axis=2, ch=.006)
    q, _ = f.spot(-84, .770, .054)
    for k in (1, -1):
        tube('tenaz', way([q + (-.012, .050, k * .018), q + (-.012, .020, k * .004), q + (-.012, -.005, -k * .010), q + (-.014, -.090, -k * .020), q + (-.016, -.190, -k * .014)])(np.linspace(0, 1, 14)), .0068, 'legs', steel('#5d6779'), 'hips', sides=7)
    stud('tenaz-pino', q + (-.020, .010, 0), (-1, 0, 0), .0105, 'legs', BRASS, 'hips', sides=9)
