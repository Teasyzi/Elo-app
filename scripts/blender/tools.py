# Recanto do Elo: o que o personagem segura (src/recanto/props.js). Ver scripts/recanto-world.mjs.
#
# blender -b --factory-startup -P scripts/blender/tools.py -- tools <saída sem extensão> [textura] [amostras]
#
# A mão fica em (0, 0, 0) e o cabo segue o eixo Z, para a frente (a pegada de cada um está em PROP_GRIP, character-gltf.js).
# O caixote é centrado entre as duas mãos; a colheita em cima dele é do jogo, que conhece a cor.
# Pesca (src/recanto/fishing.js): as três varas, HandRod (bambu), HandRodFibra e HandRodCarbono (a ponta, de onde sai a linha, é o
# ponto mais longe em +Z), FishFloat (a boia, com a linha d'água em y = 0) e o que sai do lago. Os peixes olham para +Z, com o
# meio do corpo na origem.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np

import elo_kit
from elo_kit import TAU, blend, block, curve, grid, heart, mix, noise, rgb, smooth, stud, sweep, tube
from farm_kit import BRASS, IRON, ball, bin_, hoop, lathe, mark, model, plain, shaded, slats, turned, wood
from home_kit import fabric, soft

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


# ---------- Trabalho dos moradores da vila ----------
def hammer():
    """Martelo de forja: a face que bate aponta para −Y, como a lâmina da enxada."""
    p = model('HandHammer')
    tube('cabo', [(0, 0, -.13), (0, 0, 0), (0, 0, .16), (0, 0, .36)], lambda t: mix(.021, .016, math.sin(t * math.pi)), p, wood('#b57c45', 2, grain=.24), sides=9, up=(0, 1, 0), sharp=60)
    grip(p, -.09, .05, .0245)
    tube('cabeca', [(0, .095, .34), (0, .085, .34), (0, .03, .34), (0, -.03, .34), (0, -.085, .34), (0, -.1, .34)], lambda t: (.034, .04, .034, .034, .05, .046)[round(t * 5)], p, steel(lambda s: smooth(-.085, -.098, s.y)), sides=8, up=(0, 0, 1), sharp=35)
    tube('cunha', [(0, 0, .37), (0, 0, .385)], .012, p, BRASS, sides=7, up=(0, 1, 0), sharp=40)


def tongs():
    """Tenaz segurando um ferro em brasa."""
    p = model('HandTongs')
    for s in (1, -1):
        tube('braco', [(s * .022, 0, -.1), (s * .016, 0, .02), (0, s * .004, .16), (-s * .02, 0, .23), (-s * .012, 0, .31)], .0095, p, IRON, sides=6, up=(0, 1, 0), sharp=60, dup='braco')
    stud('pino', (0, .012, .16), (0, 1, 0), .014, p, BRASS, sides=8)
    hot = lambda s: (blend(np.repeat(rgb('#ff7a1c')[None], len(s.z), 0), rgb('#fff0a0'), smooth(.36, .52, s.z)) * (1 + .12 * noise(s.p, 60))[:, None], np.zeros(len(s.z)))
    block('ferro', (0, 0, .42), (.036, .026, .28), p, hot, axis=2)


def broom():
    """Vassoura de palha: a ponta encosta no chão a 1,16 da mão."""
    p = model('HandBroom')
    tube('cabo', [(0, 0, -.24), (0, .003, .2), (0, 0, .5), (0, 0, .84)], lambda t: .019 - .002 * math.sin(t * math.pi), p, wood('#c08a52', 2, grain=.22), sides=9, up=(0, 1, 0), sharp=60)
    grip(p, -.05, .08, .0225)
    straw = lambda s: (shaded(s, rgb('#e2b65a') * (.82 + .30 * np.abs(np.sin(s.u * 70 + noise(s.p, 30) * 2)) + .1 * s.n[:, 1] - .25 * smooth(1.08, 1.16, s.z))[:, None]), np.zeros(len(s.u)))
    grid('palha', lambda u, v: (np.sin(u * TAU) * mix(.034, .165, np.clip(v, 0, 1) ** 1.25) * (1 + .03 * np.cos(u * 60) * v), np.cos(u * TAU) * mix(.03, .05, v), .80 + .36 * v - .012 * np.abs(np.cos(u * 40)) * v), 26, 6, p, straw, sharp=70)
    grid('palha-fundo', lambda u, v: (np.sin(u * TAU) * .165 * (1 - v), np.cos(u * TAU) * .05 * (1 - v), 1.155 - .02 * v), 26, 1, p, straw)
    for z, w, h in ((.82, .038, .034), (.90, .066, .038)): grid('amarra', lambda u, v, z=z, w=w, h=h: (np.sin(u * TAU) * (w + .004), np.cos(u * TAU) * (h + .004), z + (v - .5) * .022), 18, 1, p, STRAP, solid=.006)


def tray():
    """Bandeja com o bule e duas xícaras. Centrada entre as duas mãos, como o caixote."""
    p = model('HandTray')
    china, blue = plain('#fff6ea', light=.35), plain('#3c8f8a', light=.35)
    grid('bandeja', lambda u, v: (np.sin(u * TAU) * .215 * (.9 + .1 * v), -.035 + .04 * v ** 2, np.cos(u * TAU) * .15 * (.9 + .1 * v)), 24, 2, p, wood('#b9763f', 0), solid=.012)
    grid('bandeja-fundo', lambda u, v: (np.sin(u * TAU) * .195 * (1 - v), np.full_like(u, -.028), np.cos(u * TAU) * .136 * (1 - v)), 24, 1, p, wood('#cf8f55', 0))
    lathe('bule', p, (-.05, -.028, -.01), [(.04, 0), (.066, .02), (.076, .055), (.062, .095), (.036, .112), (.038, .118), (.03, .13), (0, .138)], china, 16, sharp=50)
    lathe('bule-faixa', p, (-.05, .012, -.01), [(.0745, 0), (.079, .012), (.0765, .026)], blue, 16)
    ball('bule-pomo', (-.05, .118, -.01), .013, p, blue)
    tube('bule-bico', [(.015, .01, -.01), (.045, .03, -.01), (.06, .068, -.01)], lambda t: mix(.017, .009, t), p, china, sides=8, up=(0, 0, 1), sharp=70)
    tube('bule-alca', [(-.11, .07, -.01), (-.15, .066, -.01), (-.155, .026, -.01), (-.118, .006, -.01)], .0085, p, blue, sides=7, up=(0, 0, 1), sharp=70)
    for x, z in ((.115, .05), (.125, -.055)):
        lathe('pires', p, (x, -.028, z), [(.018, 0), (.044, .01), (.04, .012), (0, .008)], china, 12, sharp=50, dup='pires')
        lathe('xicara', p, (x, -.018, z), [(.015, 0), (.027, .016), (.032, .042), (.028, .04), (0, .034)], blue, 12, sharp=50, dup='xicara')
        lathe('cha', p, (x, .019, z), [(.0285, 0), (0, .0015)], plain('#b5672a', light=.2), 10, dup='cha')


# ---------- Pesca ----------
def bamboo(s):
    k = np.abs(((s.z - .14) / .21) % 1 - .5)
    col = mix(rgb('#b98a3e'), rgb('#e0bf6c'), smooth(.1, 1.2, s.z)[:, None]) * (1 + .16 * noise(s.p, (60, 60, 6)))[:, None]
    return shaded(s, blend(col, rgb('#7a5422'), smooth(.46, .49, k))), np.zeros(len(k))


def blank(base, tip, ring, every=.3):
    """Vara de fibra ou carbono: lisa, com anéis de linha colorida onde vão os passadores."""
    def paint(s):
        col = mix(rgb(base), rgb(tip), smooth(.2, 1.3, s.z)[:, None]) * (1 + .1 * np.sin(s.z * 260) * (np.abs(s.n[:, 0]) > .4))[:, None]
        return shaded(s, blend(col, rgb(ring), smooth(.045, .035, np.abs((s.z / every + .12) % 1 - .5))), .75), np.zeros(len(col))
    return paint


def rods():
    cork = lambda s: (shaded(s, rgb('#d9a56b') * (1 + .22 * noise(s.p, 70) + .1 * s.n[:, 1])[:, None]), np.zeros(len(s.x)))
    foam = lambda s: (shaded(s, rgb('#2b2f3a') * (1 + .3 * noise(s.p, 90) + .14 * s.n[:, 1])[:, None]), np.zeros(len(s.x)))
    gold = plain('#ffc93c', light=.5)
    rod('HandRod', 1.2, .021, cork, bamboo, STRAP, BRASS)
    rod('HandRodFibra', 1.34, .019, cork, blank('#0f6fb8', '#6cc6f2', '#fffaf0'), plain('#e5393f', light=.35), IRON)
    rod('HandRodCarbono', 1.48, .0175, foam, blank('#20242e', '#4a5266', '#ffc93c', .26), plain('#20242e', light=.5), gold)


def rod(name, end, thick, handle, stick, reel, trim):
    p = model(name)
    path = [(-.26, .026), (-.24, .032), (-.06, .029), (.1, .027), (.13, .023)]
    tube('cortica', [(0, 0, z) for z, _ in path], lambda t: path[round(t * 4)][1], p, handle, sides=10, up=(0, 1, 0), sharp=50)
    for z, r in ((-.262, .03), (.135, .026)): tube('virola', [(0, 0, z - .012), (0, 0, z), (0, 0, z + .014)], lambda t, r=r: r * (.86, 1, .8)[round(t * 2)], p, trim, sides=10, up=(0, 1, 0), sharp=45)
    Z = np.linspace(.14, end, 9)
    tube('vara', [(0, 0, z) for z in Z], lambda t: mix(thick, .0075, t), p, stick, sides=8, up=(0, 1, 0), sharp=70)
    for k, r in ((.265, .02), (.55, .018), (.79, .015), (.986, .013)):
        z = .14 + (end - .14) * k
        a = np.linspace(0, TAU, 9)
        tube('passador', [(r * math.sin(q), -.012 - r + r * math.cos(q) * -1, z) for q in a], .0042, p, IRON, sides=4, up=(0, 0, 1), dup='passador')
    with turned(90):  # molinete embaixo do cabo
        tube('molinete', [(-.06, -.065, -.022), (-.06, -.065, -.016), (-.06, -.065, .016), (-.06, -.065, .022)], lambda t: .04 if t in (0, 1) else .046, p, reel, sides=14, up=(0, 1, 0), sharp=40)
        tube('molinete-aro', [(-.06, -.065, -.027), (-.06, -.065, -.02)], .03, p, trim, sides=12, up=(0, 1, 0), sharp=40)
        tube('manivela', [(-.06, -.065, .02), (-.06, -.065, .04), (-.035, -.085, .045), (-.02, -.095, .045)], .005, p, IRON, sides=5, up=(0, 1, .2))
        ball('manivela-pomo', (-.018, -.097, .055), .012, p, plain('#fff0da', light=.3))
    block('molinete-pe', (0, -.03, .06), (.014, .03, .05), p, IRON, axis=2)


def bobber():
    p = model('FishFloat')
    r = .1

    def skin(s):
        col = np.where((s.y > .012)[:, None], rgb('#e5393f'), rgb('#fffaf2')) * (1 + .18 * s.n[:, 1])[:, None]
        return shaded(s, blend(col, rgb('#3a2a2a'), smooth(.012, .007, np.abs(s.y - .012))), .6), np.zeros(len(s.x))
    lathe('boia', p, (0, -r * .82, 0), [(0, 0), (r * .5, r * .12), (r * .9, r * .55), (r, r * .95), (r * .86, r * 1.4), (r * .5, r * 1.78), (.02, r * 1.95)], skin, 16, sharp=80)
    tube('haste', [(0, r * 1.1, 0), (0, r * 1.6, 0), (0, r * 2.1, 0)], .012, p, plain('#fffaf2', light=.3), sides=7, up=(0, 0, 1))
    ball('haste-ponta', (0, r * 2.15, 0), .022, p, plain('#ffd23f', light=.4))


FLAT = [(0, .1), (.02, .42), (.09, .66), (.22, .9), (.36, 1), (.6, .78), (.84, .42), (1, .26)]      # bagre e pintado: cabeça chata
LONG = [(0, .06), (.03, .3), (.12, .58), (.28, .9), (.45, 1), (.7, .92), (.88, .66), (1, .4)]        # pirarucu: comprido e grosso até o rabo


def fish(name, long, high, wide, back, side, belly, fin, mark=None, tall=.5, forked=.5, body=None, top=(.28, .72), whisk=(), smoothskin=False, eye=1):
    """Peixe: perfil liso, barriga clara, escamas pintadas e nadadeiras finas. tall: altura da nadadeira de cima; top: onde ela
    começa e acaba (0 na boca, 1 no rabo). whisk: comprimento de cada par de bigodes. smoothskin: couro, sem escamas. eye: tamanho do olho."""
    p = model(name)
    shape = curve(body or [(0, .02), (.035, .34), (.11, .64), (.26, .93), (.42, 1), (.62, .8), (.84, .4), (1, .22)])
    H = lambda v: high / 2 * shape(v)
    b, m, w, f = rgb(back), rgb(side), rgb(belly), rgb(fin)

    def scales(s):
        y = s.y / (high / 2)
        col = blend(blend(np.repeat(m[None], len(y), 0), b, smooth(.1, .65, y)), w, smooth(-.15, -.65, y))
        c = long / 16
        r = np.floor(s.z / c)
        k = (s.y / c + .5 * (r % 2)) % 1 - .5
        arc = np.hypot((s.z / c - r) - .15, k)
        if not smoothskin: col = col * (1 + .13 * smooth(.62, .44, np.abs(arc - .55) + .4) * (s.z < long * .24))[:, None]
        if mark: col = mark(s, col, y)
        col = blend(col, col * .55, smooth(.012, .005, np.abs(np.hypot(s.z - long * .3, s.y * .8) - long * .13)) * (s.z < long * .3) * .8)  # guelra
        mouth = smooth(.006, .002, np.abs(s.y + high * .07)) * (s.z > long * .45)
        return shaded(s, blend(col, rgb('#4a2a2a'), mouth), .55), np.zeros(len(y))
    grid('corpo', lambda u, v: (wide / high * H(v) * np.sin(u * TAU), H(v) * np.cos(u * TAU), mix(long / 2, -long * .36, v)), 14, 0, p, scales, sharp=80, dense=1.4, vs=[0, .02, .06, .12, .2, .3, .42, .55, .68, .8, .9, 1])

    def ray(s):
        col = np.repeat(f[None], len(s.x), 0) * (.8 + .35 * np.abs(np.sin(s.u * 22)))[:, None]
        return shaded(s, col, .7), np.zeros(len(col))
    z0, h = -long * .33, high * .5
    for d in (1, -1): grid('rabo', lambda u, v, d=d: (np.zeros_like(u), d * mix(.12, 1, v) * h * (.35 + .75 * u), z0 - u * long * (.2 - .0 * v) - forked * .12 * long * v * u), 4, 2, p, ray, closed=False, solid=.006 * long / .3, inner=1, dup='rabo' + name)
    grid('barbatana', lambda u, v: (np.zeros_like(u), H(mix(*top, u)) * .9 + v * high * tall * .5 * np.sin(np.clip(u * 1.1 + .12, 0, 1) * np.pi) ** .6, mix(long * .5, -long * .36, mix(*top, u)) - v * long * .05), 6, 1, p, ray, closed=False, solid=.006 * long / .3, inner=1)
    grid('barbatana-baixo', lambda u, v: (np.zeros_like(u), -H(mix(.58, .8, u)) * .9 - v * high * .24 * np.sin(np.clip(u + .1, 0, 1) * np.pi) ** .6, mix(long * .5, -long * .36, mix(.58, .8, u)) - v * long * .04), 4, 1, p, ray, closed=False, solid=.006 * long / .3, inner=1)
    for s in (1, -1):
        grid('lateral', lambda u, v, s=s: (s * (wide * .42 + v * wide * .5), -high * .1 - v * high * .16 + (u - .5) * high * (.12 + .2 * v), long * .14 - v * long * .14 + (u - .5) * -long * .02), 2, 2, p, ray, closed=False, solid=.005 * long / .3, inner=1)
        q = (s * wide * .34, high * .1, long * .36)
        stud('olho', q, (s, .1, .25), long * .058 * eye, p, plain('#fffdf5', light=.2), h=.45, sides=14, dup='olho' + name)
        stud('olho-miolo', (q[0] + s * long * .016 * eye, q[1] + .001, q[2] + long * .005), (s, .1, .3), long * .036 * eye, p, plain('#1d1a24'), h=.5, sides=12, dup='olho-miolo' + name)
        for k, w0 in enumerate(whisk):
            a, w1 = np.array([s * wide * .2, -high * (.12 + .1 * k), long * (.475 - .02 * k)]), w0 * long
            tube('bigode', [a + w1 * np.array([s * .75 * math.sin(t * 1.9), -.42 * t ** 1.5, .3 * math.sin(t * 2.6) - .55 * t * t]) for t in np.linspace(0, 1, 8)], lambda t: long * .0085 * (1.2 - t), p, plain(back, light=.2), sides=5, up=(0, 1, 0), sharp=80)


def fishes():
    bars = lambda n, tone, low=-.5: (lambda s, col, y: blend(col, rgb(tone), smooth(.25, .6, np.sin(s.z * n)) * (y > low) * .6))
    fish('FishLambari', .2, .075, .035, '#5f86a6', '#cfe0ea', '#ffffff', '#f0b441', lambda s, col, y: blend(col, rgb('#e56f5a'), smooth(.12, .05, np.abs(y - .05)) * (s.z < .06) * .7))
    fish('FishAcara', .24, .15, .05, '#2f6fb0', '#5fb4e0', '#ffe07a', '#f2a13a', bars(62, '#24508a'), tall=.7, forked=.1)
    fish('FishTilapia', .32, .155, .06, '#6f7d86', '#b9c4c4', '#f4efe2', '#c9737a', bars(46, '#59666f', -.2), tall=.55, forked=.1)
    fish('FishTraira', .42, .12, .085, '#5b4a2e', '#9a7f4b', '#e8d8ad', '#7a6236', lambda s, col, y: blend(col, rgb('#3f321d'), smooth(.1, .5, noise(s.p, 26)) * (y > -.3) * .75), tall=.5, forked=.0)
    fish('FishCarpa', .5, .19, .11, '#e8702a', '#ff9d4a', '#fff3df', '#ffb35c', lambda s, col, y: blend(col, rgb('#fffaf0'), smooth(.12, .3, noise(s.p, 11, 4)) * (y > -.7)), tall=.45, forked=.4)
    fish('FishDourado', .58, .2, .1, '#c98a1c', '#ffc93c', '#ffe9a0', '#f2662b', lambda s, col, y: blend(col, rgb('#8a5a14'), smooth(.35, .7, np.sin(s.y * 190)) * (np.abs(y) < .7) * .35), tall=.5, forked=.7)

    # Os seis de estação, de noite e lendário: cada um com a marca que a gente reconhece de longe.
    disc = lambda s, z, y, r: np.hypot(s.z - z, s.y - y) - r
    dots = lambda s, size, room: smooth(.34, .2, np.hypot((s.z / size + .5 * (np.floor(s.y / size) % 2)) % 1 - .5, (s.y / size) % 1 - .5) + .12 * noise(s.p, 1 / size)) * room
    fish('FishPiau', .36, .125, .06, '#7c6a3c', '#dccb8f', '#fffaf0', '#e8b04a', lambda s, col, y: blend(col, rgb('#2c2415'), sum(smooth(.004, -.004, disc(s, z, .004, .0135)) for z in (.06, -.03, -.105)) * .9), tall=.5, forked=.5)
    fish('FishTruta', .44, .125, .07, '#4f6b4a', '#c3cfa8', '#fdf3ea', '#c98d5a', lambda s, col, y: blend(blend(col, rgb('#ec6f86'), smooth(.34, .1, np.abs(y - .02)) * (s.z < .13) * .8), rgb('#1f2a1c'), dots(s, .026, y > .12) * .85), tall=.42, forked=.15)
    fish('FishBagre', .5, .14, .135, '#4a3f36', '#8a7560', '#f0e2cc', '#5f5044', lambda s, col, y: blend(col, rgb('#3a3029'), smooth(.15, .55, noise(s.p, 15)) * (y > -.2) * .6), tall=.6, forked=.35, body=FLAT, top=(.3, .46), whisk=(.34, .17), smoothskin=True, eye=.72)
    fish('FishTucunare', .58, .19, .1, '#7f8a22', '#f0c22e', '#fff0c4', '#e0562c', lambda s, col, y: blend(blend(col, rgb('#1d1f14'), smooth(.55, .9, np.cos((s.z + .035) * 48)) * (y > -.45) * (np.abs(s.z + .03) < .16) * .9), rgb('#14150f'), smooth(.004, -.004, disc(s, -.185, .004, .017))), tall=.62, forked=.15, top=(.24, .8))
    fish('FishPintado', .74, .15, .15, '#59636b', '#b3bcc0', '#fbfbf7', '#7d878d', lambda s, col, y: blend(col, rgb('#14171b'), dots(s, .032, y > -.25) * .95), tall=.7, forked=.8, body=FLAT, top=(.32, .46), whisk=(.36, .18), smoothskin=True, eye=.62)
    fish('FishPirarucu', 1.05, .24, .19, '#33443c', '#6f8f78', '#e4ddc6', '#8f2f2b', lambda s, col, y: blend(col, rgb('#d8332c'), smooth(.12, -.34, s.z) * smooth(.3, .52, np.abs(np.hypot((s.z / .066) % 1 - .6, (s.y / .066 + .5 * (np.floor(s.z / .066) % 2)) % 1 - .5)))), tall=.36, forked=-.1, body=LONG, top=(.62, .95), eye=.5)

    p = model('FishBoot')  # bota velha, furada na ponta
    hide = lambda s: (shaded(s, rgb('#7d5236') * (1 + .25 * noise(s.p, 18) + .12 * s.n[:, 1])[:, None]), np.zeros(len(s.x)))
    lathe('cano', p, (0, -.08, -.06), [(.062, 0), (.058, .08), (.068, .17), (.072, .18), (.056, .18), (.05, .1), (0, .08)], hide, 14, stretch=(1, 1.1), sharp=50)
    soft('pe-bota', p, (0, -.09, .03), (.12, .1, .26), hide, e=.7, f=.7, nu=16, nv=8)
    soft('sola', p, (0, -.135, .03), (.13, .035, .275), plain('#3f3230'), e=.6, f=.5, nu=16, nv=4)
    stud('furo', (.02, -.075, .145), (.2, .7, 1), .022, p, plain('#2a1a14'), h=.2, sides=8)
    for k in range(3): block('cadarco', (0, -.02 + k * .03, .012 - k * .004), (.07, .01, .012), p, plain('#e9d8b0'), ch=.003, spin=.3 * (-1) ** k, dup='cadarco')

    p = model('FishShell')  # concha dourada com pérola
    gold = lambda s: (shaded(s, mix(rgb('#c98a1c'), rgb('#ffe08a'), (.5 + .5 * np.cos(np.arctan2(s.x, s.z + .1) * 16))[:, None]) * (1 + .2 * s.n[:, 1])[:, None], .6), np.zeros(len(s.x)))
    for tilt, y, up in ((0, -.03, 1), (-48, -.02, -1)):
        with turned(0, 0, y, -.09, tilt=tilt): grid('concha', lambda u, v: (.13 * np.sin((u - .5) * 2.5) * v ** .7 * (1 + .05 * np.cos(u * 34)), -up * .05 * np.sin(np.clip(v, 0, 1) * np.pi * .62) * np.cos((u - .5) * 2.2) + up * .03, .2 * np.cos((u - .5) * 2.1) * v ** .8), 18, 4, p, gold, closed=False, solid=up * .012 if up > 0 else .012, inner=1, vs=[.02, .3, .6, .85, 1], sharp=70)
    ball('perola', (0, 0, .0), .034, p, plain('#fff6f0', light=.4))


if __name__ == '__main__':
    name, out, *rest = sys.argv[sys.argv.index('--') + 1:]
    elo_kit.reset()
    only = os.environ.get('ELO_ONLY')
    for make in (can, hoe, sickle, seeds, crate, rods, bobber, fishes, hammer, tongs, broom, tray):
        if not only or make.__name__ in only.split(','): make()
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest))
