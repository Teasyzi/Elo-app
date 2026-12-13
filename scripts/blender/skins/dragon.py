# Dragãozinho: vermelho-carmim escamado, asas de morcego, chifres, placas douradas, garras e rabo em ponta de lança.
import math

import numpy as np

from elo_kit import TAU, blend, curve, grid, mirrored, rgb, smooth, tube
from plush_kit import Patch, aim, button, felt, fur, hood, horny, leaf, neckline, on_body, oval, puff, scales, sewn, shaded, spikes, spikes_on, spot, suit, tail, tip, unit, xyz

BASE, DARK, GOLD, LIGHT, CREAM, WINE = '#c22f47', '#7d1830', '#f0a034', '#ffdf8f', '#ffe3a6', '#5e1226'
TAIL = [(0, .670, -.050), (0, .535, -.245), (.01, .420, -.365), (.04, .360, -.480), (.085, .400, -.580)]
WING = np.array([(.500, 1.215, -.235), (.555, .985, -.265), (.440, .830, -.250), (.255, .765, -.205)])  # pontas dos dedos da asa
ROOT = np.array([.050, .965, -.118])


def coat(s, col, part):
    if part == 'arm': k = scales(np.arctan2(s.z, s.y - .997) * .07, -np.abs(s.x), .036) * smooth(-.3, .1, s.n[:, 1])
    elif part == 'leg': k = scales(np.arctan2(np.abs(s.x) - .083, s.z) * .082, s.y, .038) * smooth(.10, .13, np.abs(s.x))
    else: k = scales(np.arctan2(s.x, -s.z) * .155, s.y, .040) * smooth(.04, -.02, s.z)
    return blend(col, rgb(DARK), .62 * k)


def face(s, col):
    col = blend(col, rgb(DARK), .62 * scales(np.arctan2(s.x, -s.z) * .25, s.y, .046) * smooth(.06, -.02, s.z))
    x, y = Patch(0, 41).flat(s)
    col = blend(col, rgb(WINE), smooth(1.1, .85, np.hypot((np.abs(x) - .024) / .009, y / .006)))
    for k in (1, -1): col = sewn(s, Patch(28 * k, 47), [(-.040 * k, .034, .038 * k, .052, .006)], WINE, .0068)(col)
    return col


def belly(s, col):
    return blend(col, rgb('#d98a2a'), .75 * smooth(.0055, .002, np.abs((s.y + .9 * s.x ** 2) % .044 - .022)))


def web(u, v):
    """Pele da asa: leque que sai do ombro, com a beirada em gomos entre os dedos."""
    u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
    k = np.clip(u, 0, 1) * 3
    i = np.clip(np.floor(k).astype(int), 0, 2)
    f = (k - i)[..., None]
    p = ROOT + (WING[i] * (1 - f) + WING[i + 1] * f - ROOT) * (1 - .20 * np.sin(f * math.pi) ** .8) * v[..., None]
    p[..., 2] -= .030 * np.sin(v * math.pi) + .020 * np.sin(f[..., 0] * math.pi) * v
    return xyz(p)


def skin(s):
    f, col = (s.u * 3) % 1, np.repeat(rgb(GOLD)[None], len(s.x), 0)
    col = blend(blend(col, rgb('#c45a22'), .8 * smooth(.55, .05, s.v)), rgb(LIGHT), .55 * smooth(.6, 1, s.v))
    return shaded(s, blend(col, rgb('#c9642a'), .5 * smooth(.16, .03, np.minimum(f, 1 - f)) + .22 * smooth(.6, 1, np.sin(s.v * 30 + f * 4)))), np.zeros(len(col))


def build():
    suit(BASE, belly=CREAM, pad=LIGHT, marks=coat, tum=belly, claws='#fff0c8', size=(.104, .170), mid=.72)
    neckline(BASE)
    hood(BASE, face, rim=DARK, seam=False)
    for side in (1, -1):
        puff('olho-branco', oval(.039, .036), Patch(26 * side, 46).surface, .016, 'over', felt('#ffe066', rim=False), 'head', seg=26)
        button(lambda x, y, at=Patch(24 * side, 46): at.surface(x, y, .0125), .0145, .009, '#2a1420', '#6b2a3a', tall=1.75)
    horn = lambda rings=0: horny(CREAM, '#b5762e', '#fffaf0', rings)

    def half():
        tail([spot(30, 62, -.025), (.175, 1.590, -.030), (.215, 1.660, -.085), (.228, 1.735, -.115), (.212, 1.795, -.105)], tip(lambda t: .041 * (1 - t) ** .75 + .004, 12), horn(6), 'chifre', 14, 15, 'over', 'head', 0)
        inner = lambda s, col: blend(col, rgb(GOLD), smooth(.75, .6, np.abs(np.sin(s.u * TAU))) * (np.cos(s.u * TAU) > 0) * smooth(.9, .8, s.v))
        leaf('orelha', [spot(74, 24, -.030), (.350, 1.435, -.035), (.405, 1.490, -.080)], (.2, .1, 1), lambda t: .052 * np.maximum(1 - t ** 1.3, 0) ** .75, fur(BASE, inner), .014)
        grid('asa', web, 0, 0, 'body', skin, 'chest', closed=False, us=np.linspace(0, 1, 22), vs=[0, .15, .35, .55, .75, .9, 1], solid=.006, inner=.8)
        for k, r in enumerate((.020, .015, .014, .013)):
            line = np.stack(web(k / 3, np.linspace(0, 1, 8)), -1) - (0, 0, .002)
            tube('asa-dedo', [*line, line[-1] + unit(line[-1] - line[-2]) * .018], lambda t, r=r: r * (1 - .62 * t) if t < .99 else .002, 'body', fur(BASE, None, 'x', tuft=.6), 'chest', sides=9)
        e = WING[0]
        tube('asa-garra', [e - (.010, .010, 0), e + (-.004, .030, .006), e + (-.022, .062, .016)], lambda t: .012 * (1 - t) ** .7 + .0015, 'body', horn(), 'chest', sides=8)
    mirrored(half)
    spikes([(spot(0, el, -.012), aim(0, el), h, w) for el, h, w in ((64, .050, .036), (84, .074, .046), (106, .086, .052), (129, .082, .050), (152, .066, .044))], GOLD, LIGHT)
    for y, h, w in ((.94, .050, .038), (.845, .062, .044), (.750, .064, .044)):
        p, n = on_body(0, y, back=True)
        spikes([(p - n * .010, n + (0, .25, 0), h, w)], GOLD, LIGHT, 'body', 'spine')
    fat = tip(lambda t: .080 * (1 - t) ** .85 + .016, 14)
    tail(TAIL, fat, fur(BASE, lambda s, col: blend(blend(col, rgb(DARK), .62 * scales(s.u * .42, s.v * .60, .038)), rgb(CREAM), smooth(.72, .82, np.cos(s.u * TAU)))), rows=20)
    spikes_on(TAIL, fat, ((.22, .058, .040), (.42, .054, .036), (.62, .044, .030)), GOLD, LIGHT)
    e = np.array(TAIL[-1])
    leaf('rabo-ponta', [e + (-.012, -.010, .020), e + (.018, .035, -.030), e + (.045, .105, -.060)], (.9, -.1, .4), curve([(0, .006), (.18, .050), (.45, .038), (.8, .014), (1, 0)]), felt(GOLD, rim=False), .012, 'legs', 'hips', sway=1)
