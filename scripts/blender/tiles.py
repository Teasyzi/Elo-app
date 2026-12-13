# Recanto do Elo: azulejos pintados que se repetem nas casas (telhas e paredes de fora).
#
# Cada função devolve (imagem linear + alfa, tamanho em metros). A linha 0 é a de baixo. O alfa diz quanto a cor que o
# casal escolheu entra: 1 = tinge (parede, telha), 0 = cor própria (pedra do pé da parede, madeira).
# O desenho nasce de um relevo: dele saem as quinas claras, as frestas escuras e o lado que pega luz.
import numpy as np
from elo_kit import blend, rgb, smooth


def field(w, h, px):
    """Grade de pontos em metros: x (colunas) e y (linhas)."""
    nx, ny = int(round(w * px)), int(round(h * px))
    return np.meshgrid((np.arange(nx) + .5) / px, (np.arange(ny) + .5) / px)


def rand(*k):
    """Número fixo de 0 a 1 para cada índice."""
    s = sum(np.asarray(v, float) * p for v, p in zip(k, (127.1, 311.7, 74.7, 53.3)))
    s = np.sin(s + 1.7) * 43758.5453
    return s - np.floor(s)


def wrap_noise(x, y, w, h, nx, ny, seed=0):
    """Ruído suave que emenda nas bordas: nx por ny manchas no azulejo. De -1 a 1."""
    a, b = x / w * nx, y / h * ny
    i, j = np.floor(a), np.floor(b)
    u, v = a - i, b - j
    u, v, out = u * u * (3 - 2 * u), v * v * (3 - 2 * v), 0
    for dx in (0, 1):
        for dy in (0, 1): out = out + rand((i + dx) % nx, (j + dy) % ny, seed) * np.abs(1 - dx - u) * np.abs(1 - dy - v)
    return out * 2 - 1


def blur(h, r):
    """Borrão que emenda nas bordas; r em pontos."""
    fy, fx = np.fft.fftfreq(h.shape[0])[:, None], np.fft.fftfreq(h.shape[1])[None]
    return np.real(np.fft.ifft2(np.fft.fft2(h) * np.exp(-2 * (np.pi * r) ** 2 * (fx ** 2 + fy ** 2))))


def relief(h, px):
    """Do relevo (m): luz de cima e da esquerda (-1..1), fresta (0..1) e quina (0..1)."""
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * px / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * px / 2
    n = np.sqrt(1 + gx ** 2 + gy ** 2)
    light = (-gy * .8 + gx * .35) / n
    near, far = blur(h, px * .012), blur(h, px * .045)
    return light, np.clip((far - h) * 38, 0, 1), np.clip((h - near) * 130, 0, 1)


def paint(tone, h, px, dark, light=(1.16, 1.14, 1.08), depth=.85):
    """Cor neutra (perto de 1) a partir do tom de cada ponto e do relevo."""
    lit, gap, edge = relief(h, px)
    col = np.repeat(tone[..., None], 3, 2) if tone.ndim == 2 else tone.copy()
    col = col * (1 + .28 * np.clip(lit, -1, 1))[..., None]
    col = blend(col, col * np.asarray(dark), depth * gap)
    return blend(col, col * np.asarray(light) + .05, .7 * edge)


def stones(x, y, w, rows, seed=3):
    """Pedras irregulares em fiadas: relevo, cor e (distância da junta)."""
    h, tone, top = np.zeros_like(x), np.ones_like(x), 0
    for r, (high, n) in enumerate(rows):
        step = w / n
        shift = rand(r, seed) * step
        wob = .012 * np.sin(x / w * np.pi * 2 * 3 + r * 2) + .008 * np.sin(x / w * np.pi * 2 * 7 + r)
        i0 = np.floor((x + shift) / step)
        jit = lambda i: (rand(i % n, r, seed) - .5) * step * .45
        i = np.where((x + shift) < i0 * step + jit(i0), i0 - 1, np.where((x + shift) >= (i0 + 1) * step + jit(i0 + 1), i0 + 1, i0))
        a, b = i * step + jit(i), (i + 1) * step + jit(i + 1)
        d = np.minimum(np.minimum(x + shift - a, b - x - shift), np.minimum(y - top - wob * (r > 0), top + high - y + wob))
        inside = (y >= top) & (y < top + high)
        bump = np.sqrt(np.clip(d - .008, 0, .05) / .05) * .035
        h, tone = np.where(inside, bump, h), np.where(inside, .78 + .4 * rand(i % n, r, seed + 5), tone)
        top += high
    return h, tone


# ---------- Telhas ----------
def scales(px=256, w=1.8, h=1.5, rows=6, cols=6, point=.5, sag=.5):
    """Escama arredondada (point=0,5) ou em bico (point=1)."""
    x, y = field(w, h, px)
    hh, ww = h / rows, w / cols
    tone, rel, done = np.zeros_like(x), np.zeros_like(x), np.zeros_like(x, bool)
    for k in (1, 0, -1):  # a fiada de cima cobre a de baixo
        r = np.floor(y / hh) + k
        o = (r % 2) * ww / 2
        i = np.floor((x + o) / ww)
        dx = np.abs((x + o) / ww - i - .5) * 2
        j = (rand(i % cols, r % rows, 1) - .5) * .03
        base = r * hh + j + hh * sag * (dx ** 2.4 if point < 1 else dx ** 1.15)
        on = (y >= base) & ~done
        side = np.clip((1 - dx) * ww / 2, 0, .02) / .02
        t = .016 * np.sqrt(np.clip((y - base) / .02, 0, 1)) + .034 * (1 - np.clip((y - base) / (hh * 1.9), 0, 1))
        rel = np.where(on, t * (.35 + .65 * side), rel)
        tone = np.where(on, .84 + .3 * rand(i % cols, r % rows, 2) - .16 * np.clip((y - base) / hh - .55, 0, 1), tone)
        done |= on
    grain = wrap_noise(x, y, w, h, 60, 10, 4) * .05 + wrap_noise(x, y, w, h, 14, 12, 5) * .06
    col = paint(tone * (1 + grain), rel, px, (.42, .34, .46))
    warm = wrap_noise(x, y, w, h, 5, 4, 8)[..., None] * np.array([.05, 0, -.05])
    return np.concatenate([col * (1 + warm), np.ones((*x.shape, 1))], 2), (w, h)


def shakes(px=256, w=2.0, h=1.5, rows=5, grain=.16, jitter=.06, cols=9):
    """Tabuinhas (madeira ou ardósia) de larguras diferentes, com a barra desencontrada."""
    x, y = field(w, h, px)
    hh, tone, rel, done = h / rows, np.zeros_like(x), np.zeros_like(x), np.zeros_like(x, bool)
    step = w / cols
    for k in (1, 0, -1):
        r = np.floor(y / hh) + k
        s = x + rand(r % rows, 9) * step
        i0 = np.floor(s / step)
        jit = lambda i: (rand(i % cols, r % rows, 6) - .5) * step * .5
        i = np.where(s < i0 * step + jit(i0), i0 - 1, np.where(s >= (i0 + 1) * step + jit(i0 + 1), i0 + 1, i0))
        a, b = i * step + jit(i), (i + 1) * step + jit(i + 1)
        d = np.minimum(s - a, b - s)
        base = r * hh + (rand(i % cols, r % rows, 1) - .5) * jitter
        on = (y >= base) & ~done
        t = .016 * np.sqrt(np.clip((y - base) / .02, 0, 1)) + .034 * (1 - np.clip((y - base) / (hh * 1.9), 0, 1))
        rel = np.where(on, t * (.2 + .8 * np.clip(d / .014, 0, 1)), rel)
        tone = np.where(on, .8 + .36 * rand(i % cols, r % rows, 2) - .14 * np.clip((y - base) / hh - .55, 0, 1), tone)
        done |= on
    lines = wrap_noise(x, y, w, h, 110, 5, 4) * grain + wrap_noise(x, y, w, h, 10, 8, 5) * .07
    col = paint(tone * (1 + lines), rel, px, (.42, .36, .46))
    warm = wrap_noise(x, y, w, h, 6, 5, 8)[..., None] * np.array([.06, 0, -.05])
    return np.concatenate([col * (1 + warm), np.ones((*x.shape, 1))], 2), (w, h)


# ---------- Paredes de fora ----------
WALL = 2.4


def wall(body, px=200, w=3.0, foot=((.21, 8), (.17, 9)), stone='#a9a3a0', foot_dark=(.36, .33, .45)):
    """Parede inteira, do chão ao beiral: pé de pedra e o corpo desenhado por body(x, y, w)."""
    x, y = field(w, WALL, px)
    rel, tone, tint, own = body(x, y, w)
    col = paint(tone, rel, px, (.5, .42, .52))
    if own is not None: col = blend(col, own[0] * paint(own[1], rel, px, (.45, .36, .42)), own[2])
    top = sum(k for k, _ in foot)
    sh, st = stones(x, y, w, foot)
    warm = wrap_noise(x, y, w, WALL, 9, 8, 12)[..., None] * np.array([.07, .01, -.06])
    rock = paint(st * (1 + .07 * wrap_noise(x, y, w, WALL, 40, 32, 13)), sh, px, foot_dark) * rgb(stone) * (1 + warm)
    on = y < top
    col, tint = np.where(on[..., None], rock, col), np.where(on, 0, tint)
    col = col * (1 - .5 * smooth(.05, 0, y - top) * (y >= top))[..., None]                                      # sombra em cima das pedras
    shade = (1 - .42 * smooth(1.95, 2.38, y)) * (1 - .22 * smooth(.35, 0, y))                                   # beiral e chão
    return np.concatenate([col * (shade[..., None] ** np.array([1, 1.08, .92])), np.clip(tint, 0, 1)[..., None]], 2), (w, WALL)


def plaster(x, y, w):
    """Reboco passado à mão, com uns tijolinhos aparecendo."""
    rel = .004 * wrap_noise(x, y, w, WALL, 16, 22, 1) + .003 * wrap_noise(x, y, w, WALL, 44, 30, 2)
    tone = 1 + .05 * wrap_noise(x, y, w, WALL, 5, 4, 3) + .03 * wrap_noise(x, y, w, WALL, 24, 18, 6)
    hole = 9.0
    for cx, cy, r in ((.7, 1.9, .17), (2.2, .72, .22)):
        hole = np.minimum(hole, np.hypot((x - cx) * .8, y - cy) - r * (1 + .28 * wrap_noise(x, y, w, WALL, 15, 14, 7)))
    inn = smooth(.012, -.012, hole)
    row = np.floor(y / .085)
    bx = (x + (row % 2) * .1) / .2
    d = np.minimum(np.minimum((bx - np.floor(bx)) * .2, (1 - bx + np.floor(bx)) * .2), np.minimum(y - row * .085, (row + 1) * .085 - y))
    brick = np.clip((d - .004) / .01, 0, 1) * .012
    rel = rel * (1 - inn) + (brick - .02) * inn + .006 * smooth(.03, 0, np.abs(hole)) * (hole > 0)
    tones = .82 + .34 * rand(np.floor(bx) % 15, row, 4)
    return rel, tone, 1 - inn, (rgb('#c98468'), tones, inn)


def logs(x, y, w):
    """Toras deitadas."""
    step = .25
    r = np.floor((y - .38) / step)
    v = (y - .38) / step - r
    rel = .07 * np.sqrt(np.clip(1 - (2 * v - 1) ** 2, 0, 1))
    tone = .9 + .14 * rand(r, 3) + .1 * wrap_noise(x, y, w, WALL, 7, 110, 1) + .06 * wrap_noise(x, y, w, WALL, 16, 60, 2)
    for cx, cr in ((.4, 1), (1.7, 3), (2.6, 5), (1.1, 6), (2.2, 0)):
        q = np.hypot((x - cx) * .7, y - .38 - (cr + .52) * step)
        tone = tone * (1 - .35 * smooth(.034, .018, q)) * (1 + .1 * np.sin(q * 330) * smooth(.085, .03, q))
    return rel, tone, np.ones_like(x), None


def clapboard(x, y, w):
    """Tábuas deitadas, uma por cima da outra."""
    step = .168
    r = np.floor((y - .384) / step)
    v = (y - .384) / step - r
    rel = .03 * (1 - v) * np.clip(v / .08, 0, 1)
    cut = np.abs(((x / w + rand(r, 2)) % 1) - .5) * w
    rel = rel - .012 * smooth(.006, .002, cut)
    tone = .97 + .07 * rand(r, 5, np.floor((x / w + rand(r, 2) + .5) % 2)) + .035 * wrap_noise(x, y, w, WALL, 8, 90, 1)
    return rel, tone, np.ones_like(x), None


def manor(x, y, w):
    """Reboco liso com fiadas de pedra clara embaixo e um friso no meio."""
    rel, tone = .003 * wrap_noise(x, y, w, WALL, 18, 20, 1), 1 + .045 * wrap_noise(x, y, w, WALL, 6, 5, 3) + .02 * wrap_noise(x, y, w, WALL, 34, 28, 6)
    low = (y < .98)
    row = np.floor((y - .38) / .3)
    bx = (x + (row % 2) * .3) / .6
    d = np.minimum(np.minimum((bx - np.floor(bx)) * .6, (1 - bx + np.floor(bx)) * .6), np.minimum(y - .38 - row * .3, .38 + (row + 1) * .3 - y))
    rel = np.where(low, .028 * np.clip((d - .006) / .016, 0, 1), rel)
    tone = np.where(low, .84 + .14 * rand(np.floor(bx) % 5, row, 4) + .05 * wrap_noise(x, y, w, WALL, 40, 34, 8), tone)
    belt = (y >= .98) & (y < 1.07)
    rel = np.where(belt, .045 * np.sqrt(np.clip(1 - ((y - 1.025) / .045) ** 2, 0, 1)), rel)
    tint = np.where(low, .55, np.where(belt, .12, 1.0))
    return rel, np.where(belt, .98, tone), tint, (rgb('#efe6d6'), tone, np.where(belt, 1.0, np.where(low, .45, 0)))
