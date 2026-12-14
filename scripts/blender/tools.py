# Recanto do Elo: o que o personagem segura (src/recanto/props.js). Ver scripts/recanto-world.mjs.
#
# blender -b --factory-startup -P scripts/blender/tools.py -- tools <saída sem extensão> [textura] [amostras]
#
# A mão fica em (0, 0, 0) e o cabo segue o eixo Z, para a frente (a pegada de cada um está em PROP_GRIP, character-gltf.js).
# O caixote é centrado entre as duas mãos; a colheita em cima dele é do jogo, que conhece a cor.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
from elo_kit import TAU, blend, block, grid, heart, mix, noise, rgb, smooth, stud, sweep, tube
from farm_kit import BRASS, IRON, bin_, hoop, lathe, mark, model, plain, shaded, slats, turned, wood
from home_kit import fabric

STRAP = plain('#a8442f', light=.25)


def steel(edge=None):
    """Lâmina: cinza com riscos leves e fio claro. edge(s): 1 no fio."""
    def paint(s):
        col = rgb('#93a5b6') * (1 + .1 * noise(s.p, (90, 12, 90)) + .25 * s.n[:, 1])[:, None]
        return shaded(s, blend(col, rgb('#eef5fa'), edge(s)) if edge else col), np.zeros(len(col))
    return paint


def grip(p, z0, z1, r):
    """Tira de couro enrolada onde a mão segura."""
    def wrap(s):
        k = np.abs(((s.z - z0) / .018 + s.u) % 1 - .5)
        return shaded(s, rgb('#a8442f') * (1.1 - .45 * smooth(.3, .5, k))[:, None]), np.zeros(len(k))
    tube('empunhadura', [(0, 0, z0), (0, 0, (z0 + z1) / 2), (0, 0, z1)], r, p, wrap, sides=9, up=(0, 1, 0))


def can():
    p, blue, dark = model('HandCan'), plain('#3fa7a0', light=.35), plain('#2c7f7c', light=.3)
    lathe('corpo', p, (0, -.15, .13), [(.088, 0), (.096, .008), (.094, .03), (.084, .16), (.088, .172), (.076, .178), (.07, .16), (0, .155)], blue, 18, sharp=45)
    for y, r in ((-.135, .098), (.016, .089)): hoop(p, (0, y, .13), r, .016, BRASS, 18)
    with turned(90): mark(p, heart, (-.13, -.06, .087), .032, .012, plain('#fff0da', light=.3))
    with turned(-90): mark(p, heart, (.13, -.06, .087), .032, .012, plain('#fff0da', light=.3))
    d = np.array([0, math.sin(.6), math.cos(.6)])
    a = np.array([0, -.12, .2])
    tube('bico', [a, a + d * .1, a + d * .21], lambda t: mix(.022, .013, t), p, blue, sides=9, up=(1, 0, 0))
    tube('crivo', [a + d * .2, a + d * .235, a + d * .245], lambda t: (.014, .036, .034)[round(t * 2)], p, BRASS, sides=12, up=(1, 0, 0), sharp=40)
    tube('alca', [(0, .02, .075), (0, .025, .03), (0, -.01, .0), (0, -.07, .0), (0, -.11, .045)], .013, p, dark, sides=8, up=(1, 0, 0), sharp=70)
    tube('arco', [(0, .02, .06), (0, .075, .09), (0, .08, .14), (0, .02, .2)], .008, p, dark, sides=6, up=(1, 0, 0), sharp=70)


def hoe():
    p = model('HandHoe')
    tube('cabo', [(0, 0, -.15), (0, .004, .2), (0, 0, .6), (0, -.004, .9), (0, 0, 1.15)], lambda t: .021 - .004 * math.sin(t * math.pi), p, wood('#b9814c', 2, grain=.22), sides=9, up=(0, 1, 0), sharp=60)
    grip(p, -.05, .1, .0245)
    tube('encaixe', [(0, 0, 1.08), (0, 0, 1.11), (0, 0, 1.16)], lambda t: (.026, .032, .027)[round(t * 2)], p, IRON, sides=9, up=(0, 1, 0), sharp=45)
    sweep('pescoco', [(0, -.01, 1.13), (0, -.04, 1.145), (0, -.06, 1.14)], (1, 0, 0), .03, .036, p, IRON)
    grid('lamina', lambda u, v: (mix(-1, 1, u) * mix(.1, .062, v), mix(-.175, -.035, v) - .012 * np.cos((u - .5) * np.pi) * (1 - v), 1.145 - .035 * (1 - v) ** 1.5), 8, 4, p, steel(lambda s: smooth(.22, .05, s.v)), closed=False, solid=.013, inner=1, sharp=50)


def sickle():
    p = model('HandSickle')
    lathe_ = [(-.055, .012), (-.045, .021), (-.01, .019), (.03, .016), (.08, .02), (.1, .013)]
    tube('cabo', [(0, 0, z) for z, _ in lathe_], lambda t: lathe_[round(t * 5)][1], p, wood('#8a5a38', 2, grain=.22), sides=10, up=(0, 1, 0), sharp=50)
    tube('virola', [(0, 0, .09), (0, 0, .1), (0, 0, .125)], lambda t: (.017, .02, .012)[round(t * 2)], p, BRASS, sides=10, up=(0, 1, 0), sharp=45)

    def blade(u, v):  # meia-lua que afina até a ponta
        a = mix(math.radians(118), math.radians(-112), u)
        r = .128 - mix(.04, .003, np.maximum(u, 0) ** 1.4) * (1 - v)
        return np.full_like(u, .004), -.112 + r * np.sin(a), .165 + r * np.cos(a)
    grid('lamina', lambda u, v: blade(1 - u, v), 20, 2, p, steel(lambda s: smooth(.32, .08, s.v)), closed=False, solid=.008, inner=1, sharp=50)


def seeds():
    p = model('HandSeeds')
    lathe('saco', p, (0, -.165, 0), [(.045, 0), (.076, .022), (.084, .07), (.066, .125), (.028, .152), (.026, .165), (.044, .192), (.036, .196), (0, .176)], fabric('#dcc08f', dark=.5), 16, sharp=80)
    tube('barbante', [(.029 * math.sin(a), -.008 + .003 * math.sin(a * 2), .029 * math.cos(a)) for a in np.linspace(0, TAU, 13)], .0055, p, STRAP, sides=5, up=(0, 1, 0), sharp=70)
    for s in (1, -1): tube('laco', [(0, -.008, .028), (s * .026, .006, .036), (s * .03, -.012, .04), (s * .004, -.01, .032)], .0045, p, STRAP, sides=5, up=(0, 0, 1), dup='laco')
    for a in (0, 180):  # etiqueta com uma folhinha
        with turned(a):
            grid('etiqueta', lambda u, v: (mix(-.034, .034, u), mix(-.125, -.065, v), .094 - .012 * ((u - .5) * 2) ** 2 - .05 * np.abs(v - .42) ** 2), 4, 3, p, label, closed=False, solid=.003, dup='etiqueta')


def label(s):
    x, y = (s.u - .5) * 1.13, s.v - .5
    col = np.repeat(rgb('#fff6e4')[None], len(x), 0)
    col = blend(col, rgb('#d9534f'), smooth(.43, .46, np.maximum(np.abs(x) * .88, np.abs(y))))
    for side in (1, -1):
        q, t = (x * side - .13) * .8 + (y - .08) * .6, -(x * side - .13) * .6 + (y - .08) * .8
        col = blend(col, rgb('#5fa343'), smooth(1.06, .94, np.hypot(q / .17, t / .085)))
    return blend(col, rgb('#4b8236'), (np.abs(x) < .022) * (y < .05) * (y > -.3)), np.zeros(len(x))


def crate():
    p = model('HandCrate')
    w, h, d = .37, .2, .27
    bin_('caixote', p, (0, -h / 2, 0), (w, h, d), slats('#c08a55', .07), wall=.016, floor=.03)
    for x in (1, -1):
        for z in (1, -1): block('canto', (x * (w / 2 - .004), 0, z * (d / 2 - .004)), (.032, h + .012, .032), p, wood('#8a5a3c', 1), axis=1, dup='canto')
    for a in (0, 180):
        with turned(a): mark(p, heart, (0, -.012, d / 2 + .001), .038, .01, plain('#e8607c', light=.3))


if __name__ == '__main__':
    name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    for make in (can, hoe, sickle, seeds, crate): make()
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest))
