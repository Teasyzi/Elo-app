# Akai Ville · primeira rua. Um metro por unidade, frente em +Z.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import numpy as np
import elo_kit
import tiles
from elo_kit import PIECES, block, grid, heart, stud, tube
from farm import barnboard, rubble, shell, two_slopes, side_window, bushes
from farm_kit import (BRASS, CREAM, DARK, OAK, Roof, arm, barrel, bin_, board, flags,
                      footing, lantern, mark, model, pile, plain, slats, stripes, wood)

BEAM = wood('#80452f', 0)
MINT = wood('#25756b', 1, planks=.15, across=0)


def inn():
    p = model('AkaiInn', 8)
    roof = Roof(3.74, 3.8, 2.25, flare=.25)
    shell(p, 6.6, 5.8, roof, '#efbf87')
    footing(p, 6.6, 5.8, .35, door=(-.95, .95))
    two_slopes(p, roof, 3.32, '#b84941', '#804038', high=.23)
    for z in [-2.96, 2.96]:
        for y in [2.47, 4.06]:
            block('travessa', (0, y, z), (6.78, .16, .15), p, BEAM)
        for x in [-3.21, -1.12, 1.12, 3.21]:
            block('pilar', (x, 2.06, z), (.16, 4.12, .17), p, DARK, axis=1)
    for x in [-2.16, 0, 2.16]:
        side_window(p, 0, 3.01, x, 2.97, 3.78, .46, seed=int(7+x))
        side_window(p, 180, 3.01, x, 2.97, 3.78, .46, box=False)
        if x:
            side_window(p, 0, 2.95, x, .98, 1.94, .56)
            for s in [-1, 1]:
                block('veneziana', (x+s*.76, 1.46, 3.01), (.28, 1.04, .07), p, MINT, axis=1)
    for a in [-90, 90]:
        for x in [-1.45, 1.45]:
            side_window(p, a, 3.33, x, 1.08, 2.02, .45, box=False)
            side_window(p, a, 3.33, x, 2.8, 3.64, .45, box=False)
    for s in [-1, 1]:
        board('porta', p, min(0,s*.81), max(0,s*.81), .1, 2.25, 2.96, paint=MINT)
        block('batente', (s*.87, 1.19, 3.02), (.13, 2.38, .14), p, CREAM, axis=1)
        stud('macaneta', (s*.13, 1, 3.03), (0,0,1), .057, p, BRASS, h=1, sides=10)
        arm(p, (s*1.12, 2.26, 3.05), .32)
        block('coluna', (s*1.46, 1.13, 3.84), (.15, 2.26, .15), p, OAK, axis=1)
    block('entrada', (0, .07, 3.44), (3.22, .14, 1.1), p, flags('#cbb7a5'))
    two_slopes(p, Roof(1.8, 2.14, .68, centre=(0,0,3.53)), .68, '#396862', '#234c48')
    block('lareira', (2.27, 4.95, -1.65), (.68, 2.46, .72), p, flags('#a36754'), axis=1)
    block('tampa', (2.27, 6.18, -1.65), (.86, .2, .91), p, BEAM)
    mark(p, heart, (0, 4.95, 2.98), .49, .12, plain('#ad3942'))
    mark(p, heart, (0, 4.98, 3.08), .27, .07, BRASS)
    for s in [-1, 1]:
        tube('fio', [(s*.25,4.84,3.1), (s*1.4,4.43,3.1), (s*2.6,4.46,3.1)], .018, p, DARK, sides=5)
        for x,y in [(.68,4.69),(1.4,4.43),(2.25,4.45)]:
            lantern(p, (s*x,y,3.1), size=.7)
    bushes(p, [(-2.98,3.28),(2.98,3.28)])


def stall(name, color, produce):
    p = model(name, 3)
    for x in [-1.25,1.25]:
        for z in [-.56,.56]:
            block('poste', (x,1.1,z), (.1,2.2,.1), p, OAK, axis=1)
    block('testeira', (0,2.19,.59), (2.72,.13,.16), p, BEAM)
    block('banca', (0,.38,.28), (2.6,.76,.74), p, slats('#a3643d'))
    block('tampo', (0,.79,.28), (2.78,.09,.84), p, BEAM)
    for y in [.13,.65]:
        block('faixa',(0,y,.665),(2.62,.11,.04),p,wood(color,0))
    for i,kind in enumerate(produce):
        x = (i-1)*.83
        bin_('cesto',p,(x,.84,.31),(.78,.23,.61),slats('#d2a163',.12))
        pile(p,kind,x-.27,x+.27,.12,.5,1.04,10,i+3)
    cloth = stripes(color, '#fff0cd', .28)
    grid('lona',lambda u,v: (u*2.96-1.48,2.16+.57*np.sin(np.pi*v),.91-v*1.82),12,10,p,cloth,closed=False,solid=.035,inner=.6)
    grid('babado',lambda u,v: (u*2.96-1.48,2.18-(1-v)*(.16+.11*np.abs(np.sin(u*np.pi*11))),np.full_like(u,.91)),44,1,p,cloth,closed=False,solid=.02,inner=.6)
    for s in [-1,1]:
        lantern(p,(s*1.24,2.13,.74),size=.82)
    barrel(p,(-.85,0,-.59),.27,.8)


if __name__ == '__main__':
    _, out, *rest = sys.argv[sys.argv.index('--')+1:]
    elo_kit.reset()
    inn()
    stall('Harvest', '#cf5043', ['cabbage','tomato','corn'])
    stall('Grove', '#238e7b', ['tomato','corn','cabbage'])
    stall('Sunrise', '#ee982b', ['corn','cabbage','tomato'])
    used = sorted({p['tint'] for p in PIECES if p['kind']=='tile'})
    for tile in used:
        img = dict(roof=lambda: tiles.shakes(grain=.08,jitter=.04)[0][...,:3], wall=barnboard, stone=rubble)[tile]()
        elo_kit.save_image(f'{out}-{tile}.png', np.concatenate([np.clip(img,0,1),np.ones((*img.shape[:2],1))],2).astype(np.float32))
    elo_kit.finish(os.path.abspath(out), *(int(v) for v in rest), extras=dict(tiles=used))
