# Recanto do Elo: tintas das skins feitas no Blender. Cada uma devolve (cor linear, metal 0..1) para um Spot.
import numpy as np
from elo_kit import blend, noise, rgb, smooth

NAVY = rgb('#2c3350')


def line(d, w=0.0022):
    """Sulco gravado: risco escuro com um fio claro embaixo. d: distância com sinal até a linha (m)."""
    return smooth(w, w * 0.35, np.abs(d)), smooth(w, w * 0.35, np.abs(d + w * 1.6))


def steel(base='#8f9db3', dark='#3f4a69', engrave=None, holes=None, shine=1.0):
    b, d = rgb(base), rgb(dark)

    def paint(s):
        col = b * (1 + 0.05 * noise(s.p, (90, 14, 90)) + 0.04 * noise(s.p, 22, 3))[:, None]
        col = blend(col, d, 0.34 * smooth(0.25, -0.9, s.n[:, 1]))              # por baixo reflete o chão
        col = blend(col, rgb('#d3deec'), 0.34 * smooth(0.2, 0.95, s.n[:, 1]))  # por cima, o céu
        col = blend(col, d, 0.85 * smooth(0.95, 0.35, s.far))
        col = blend(col, NAVY, 0.8 * smooth(0.82, 0.3, s.near))
        if engrave is not None:
            for e in engrave(s):
                a, c = line(e)
                col = blend(blend(col, d * 0.8, a * 0.85), rgb('#f7fbff'), c * 0.6)
        col = blend(col, rgb('#ffffff'), 0.75 * s.edge)
        m = np.full(len(col), shine)
        if holes is not None:
            h = holes(s)
            col, m = blend(col, NAVY * 0.25, h), m * (1 - h)
        return col, m
    return paint


def gold(base='#e3a52f', dark='#7d4313', light='#ffe9a0'):
    b, d, l = rgb(base), rgb(dark), rgb(light)

    def paint(s):
        col = b * (1 + 0.05 * noise(s.p, 40))[:, None]
        col = blend(col, d, 0.5 * smooth(0.3, -0.9, s.n[:, 1]))
        col = blend(col, l, 0.45 * smooth(0.15, 0.95, s.n[:, 1]))
        col = blend(col, d, 0.9 * smooth(0.9, 0.3, s.far))
        col = blend(col, rgb('#4a240c'), 0.7 * smooth(0.75, 0.25, s.near))
        return blend(col, rgb('#fff8dc'), 0.8 * s.edge), np.full(len(col), 1.0)
    return paint


def cloth(base, dark, light, folds=(16, 4, 16), depth=0.5, extra=None):
    """Pano pintado: dobras largas, sombra colorida, trama leve. extra(s, cor) desenha por cima."""
    b, d, l = rgb(base), rgb(dark), rgb(light)

    def paint(s):
        f = noise(s.p, folds) * 0.6 + noise(s.p, tuple(k * 2.1 for k in folds), 5) * 0.4
        col = np.repeat(b[None], len(s.x), 0)
        col = blend(col, d, depth * smooth(0.05, -0.75, f))
        col = blend(col, l, depth * 0.8 * smooth(0.05, 0.75, f))
        col = blend(col, l, 0.28 * smooth(0.2, 1, s.n[:, 1]))
        col = col * (1 + 0.035 * np.sin((s.x + s.z) * 1900) * np.sin(s.y * 1900))[:, None]
        if extra is not None: col = extra(s, col)
        col = blend(col, d * 0.55, 0.85 * smooth(0.92, 0.25, s.far))
        col = blend(col, d * 0.3, 0.75 * smooth(0.8, 0.25, s.near))
        return blend(col, l, 0.4 * s.edge), np.zeros(len(col))
    return paint


def leather(base, dark, light, stitch=None, shine=0.15):
    """Couro. stitch(s) -> (distância até a costura, fase do pesponto)."""
    b, d, l = rgb(base), rgb(dark), rgb(light)

    def paint(s):
        g = noise(s.p, 55) * 0.5 + noise(s.p, 130, 2) * 0.5
        col = np.repeat(b[None], len(s.x), 0)
        col = blend(blend(col, d, 0.35 * smooth(0, -0.8, g)), l, 0.3 * smooth(0.1, 0.9, g))
        col = blend(col, l, 0.3 * smooth(0.2, 1, s.n[:, 1]))
        if stitch is not None:
            a, dash = stitch(s)
            col = blend(col, d * 0.6, 0.5 * smooth(0.0028, 0.001, np.abs(a)))
            col = blend(col, rgb('#f0d6a2'), smooth(0.0015, 0.0007, np.abs(a)) * smooth(-0.1, 0.3, np.sin(dash)))
        col = blend(col, d * 0.5, 0.85 * smooth(0.9, 0.3, s.far))
        col = blend(col, d * 0.3, 0.75 * smooth(0.8, 0.25, s.near))
        return blend(col, l, 0.65 * s.edge), np.full(len(col), shine)
    return paint


def quilt(base, dark, light, across, length, step=0.034):
    """Gibão acolchoado em losangos. across/length: medidas em metros ao redor e ao longo."""
    b, d, l = rgb(base), rgb(dark), rgb(light)

    def paint(s):
        a, c = across(s), length(s)
        p, q = np.abs(((a + c) / step) % 1 - 0.5) * 2, np.abs(((a - c) / step) % 1 - 0.5) * 2
        seam = np.minimum(1 - p, 1 - q)
        col = np.repeat(b[None], len(s.x), 0) * (1 + 0.06 * noise(s.p, 60))[:, None]
        col = blend(blend(col, l, 0.6 * smooth(0.35, 0.95, seam)), d, 0.95 * smooth(0.2, 0.02, seam))
        col = blend(col, d * 0.5, 0.85 * smooth(0.9, 0.25, s.far))
        col = blend(col, d * 0.3, 0.7 * smooth(0.8, 0.25, s.near))
        return blend(col, l, 0.3 * s.edge), np.zeros(len(col))
    return paint


def enamel(base, dark, light):
    """Esmalte ou pedra: cor cheia com brilho em cima."""
    b, d, l = rgb(base), rgb(dark), rgb(light)

    def paint(s):
        col = np.repeat(b[None], len(s.x), 0)
        col = blend(col, l, 0.75 * smooth(0.3, 0.95, s.n[:, 1]) + 0.25 * smooth(0.75, 0.1, s.v))
        col = blend(col, d, 0.7 * smooth(0.1, -0.8, s.n[:, 1]))
        return blend(blend(col, d * 0.6, 0.9 * smooth(0.85, 0.3, s.near)), l, 0.5 * s.edge), np.full(len(col), 0.55)
    return paint
