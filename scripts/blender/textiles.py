"""Estampas das coleções. Desenho em metros, contínuo nas costuras do atlas."""
import numpy as np
from elo_kit import blend, rgb, noise, smooth
from wear_kit import pano


def cloth(base, motif, accent, shine=0):
    ink, ivory = rgb(accent), rgb('#fff4dd')

    def marks(s, c):
        x, y = s.x, s.y
        a = x + .5 * s.z
        u, v = (a / .064 + .5 * np.floor(y / .064)) % 1 - .5, (y / .064) % 1 - .5
        r, th = np.hypot(u, v), np.arctan2(v, u)
        def line(d, w):
            return smooth(w + .0014, w, np.abs(d))
        def stripe(t, step, w):
            return line((t + step / 2) % step - step / 2, w)
        if motif in ('check', 'patch'):
            for p in (a, y):
                c = blend(c, c * .23, .66 * stripe(p, .067, .016))
                c = blend(c, ivory, .8 * stripe(p + .01, .067, .002))
            if motif == 'patch':
                c = blend(c, rgb('#df3549'), .9 * (np.sin(a * 54) * np.sin(y * 54) > .32))
        if motif in ('panel','hex','carbon'):
            d = np.maximum(np.abs(u) * .86 + np.abs(v) * .5, np.abs(v))
            c = blend(c, ink, .44 * smooth(.038, .018, np.abs(d - .38)))
            if motif == 'panel':
                c = blend(c, ink, .9 * line(y - .96 + .42 * np.abs(x), .012))
        if motif in ('pin','stripe','seam'):
            c = blend(c, ivory, .22 * stripe(a, .023, .0008)) if motif == 'pin' else blend(c, ink, .82 * line(y - .93, .024))
        if motif == 'camo':
            field = noise(s.p, (25, 31, 15), 6)
            c = blend(blend(c, c * .32, field < -.23), ink, .63 * (field > .24))
        if motif in ('hibiscus','stars','brocade','cosmos','snow','dots','ink','seed','heart','leaf','map','feather'):
            if motif == 'cosmos':
                c = blend(c, rgb('#ff5acc'), .63 * smooth(-.1,.5,noise(s.p, (10,7,12),3)))
            if motif == 'heart':
                mask = np.hypot(u, v - .5 * np.abs(u)) < .24
            elif motif in ('seed','leaf','feather'):
                mask = np.hypot((u + v * .4) * 1.7, v) < (.16 if motif == 'seed' else .30)
            elif motif == 'ink':
                return blend(blend(c, ink, r < .17), rgb('#2388b7'), noise(s.p,(33,26,31),3) > .51)
            elif motif == 'dots':
                mask = r < .18
            else:
                petals = 6 if motif in ('snow','brocade') else 5
                mask = r < .105 + .245 * (.5 + .5 * np.cos(petals * th)) ** (1 if motif == 'hibiscus' else 4)
            c = blend(c, ivory if motif != 'leaf' else ink, mask * (.35 if motif in ('map','brocade','feather') else .94))
            c = blend(c, ink, r < .074)
        if motif in ('scale','diamond','chevron'):
            d = np.hypot(u, v - .31) - .48 if motif == 'scale' else np.abs(u) + np.abs(v) - .45
            if motif == 'chevron':
                d = (y - .93 - np.abs(x) * .52) * 4
            c = blend(c, ink, .78 * smooth(.06,.025,np.abs(d)))
        if motif in ('ten','eight','college','pixel','bolt'):
            # Número nas costas e no peito. As costas são vistas no sentido inverso.
            X = np.where(s.z < 0, -x, x)
            Y = (.91 - y) / .027
            glyph = {'ten':['0100111','1100101','0100101','0100101','1110111'],
                     'eight':['111','101','111','101','111'],
                     'college':['1111','1000','1110','1000','1111'],
                     'pixel':['0100010','1111111','1011101','0111110','0100010'],
                     'bolt':['0011','0110','1111','0110','1100']}[motif]
            bitmap = np.array([list(row) for row in glyph]) == '1'
            i, j = np.floor(X/.021 + bitmap.shape[1]/2).astype(int), np.floor(Y+2.5).astype(int)
            c = blend(c, ink, (i >= 0) & (i < bitmap.shape[1]) & (j >= 0) & (j < 5) & bitmap[j%5, i%bitmap.shape[1]])
        if motif == 'rib':
            c = blend(c, ink, (np.abs(x)<.011) | ((np.abs(x)<.10) & (y>.80) & (stripe(y + x*x*3, .044,.011)>.5)))
        if motif in ('shin','arm'):
            # Osso comprido com duas pontas arredondadas em cada extremidade.
            if motif == 'shin':
                along, across = s.y, np.abs(x) - .081
                lo, hi = .118, .571
            else:
                along, across = np.abs(x), s.y - .993
                lo, hi = .165, .365
            length = (hi-lo-.038)*.5
            t = np.abs(along-(hi+lo)*.5)
            side = np.abs(across)
            ends = smooth(.015,.012,np.hypot(t-length,side-.010))
            bone = np.maximum(ends, (t < length)*smooth(.012,.009,side))
            c = blend(c, ivory, bone)
        if motif == 'finish':
            c = blend(c, np.where(((np.floor(x/.027)+np.floor(y/.027))%2)[:,None], ivory, rgb('#19162b')), np.abs(y-.92)<.041)
        if motif == 'reflect':
            for h in (.79,.95):
                c = blend(blend(c, ink, line(y-h,.021)), ivory, line(y-h,.009))
        if motif == 'pumpkin':
            eyes = np.abs(np.abs(x)-.046)<(.022 - np.abs(y-.95)*.9)
            mouth = line(y-.852-4*x*x,.012) * (np.abs(x)<.088)
            c = blend(c, rgb('#462137'), np.maximum(eyes,mouth))
        return c
    return pano(base, marks, depth=.34, shine=shine)
