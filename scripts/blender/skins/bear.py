# Ursinho: marrom-mel, focinho creme bordado, gravata-borboleta e rabinho de pompom.
from elo_kit import mirrored
from plush_kit import Patch, ball, bead_eyes, blush, bow, ear, felt, fur, hood, neckline, on_body, oval, puff, round_ear, sewn, spot, suit

BASE, LIGHT, DARK = '#a8704a', '#f2d6aa', '#3a2a2a'
FACE = Patch(0, 42)


def muzzle(s, col):
    return sewn(s, FACE, [(0, .004, 0, -.016, 0), (-.026, -.016, 0, -.016, -.010), (0, -.016, .026, -.016, -.010)], DARK, .0034)(col)


def build():
    suit(BASE, belly=LIGHT, pad=LIGHT)
    neckline(BASE)
    hood(BASE, lambda s, col: blush(s, 46, 36)(col), rim=LIGHT)
    bead_eyes(23, 52, .0235, DARK)
    puff('focinho', oval(.064, .043, 2.2), FACE.surface, .036, 'over', fur(LIGHT, muzzle, tuft=.5), 'head', seg=30)
    puff('nariz', oval(.020, .0135, 2.3, 1.1), lambda a, b: FACE.surface(a, b + .015, .029), .014, 'over', felt(DARK, rim=False), 'head', seg=20, rings=4)
    mirrored(lambda: ear('orelha', [spot(51, 43, -.035), spot(50, 45, .035), spot(49, 46, .100)], (.12, .05, 1), round_ear(.072), BASE, LIGHT, thick=.026, cup=.034, inset=.66, until=.80))
    ball('rabo', (0, .66, -.180), .050, fur(BASE), 'legs', 'hips', lumps=.05)
    p, _ = on_body(0, .985)
    bow(p + (0, .012, .018), .062, '#d43f4f', dots='#ffd9d2')
