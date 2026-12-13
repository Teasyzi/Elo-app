"""Chapéus, tiaras e capacetes. O centro e a rotação seguem o osso da cabeça."""
import numpy as np
from elo_kit import TAU, block, stud, trim, tube, grid, rgb, blend, smooth
from paints import gold, steel
from plush_kit import ball, leaf, turn
from wear_kit import (pano, lacquer, couro, lathe, back, headband, coronet, gem, flower, hoop,
                      EMERALD, SAPPHIRE, RUBY, TURQUOISE)
from textiles import cloth

WHITE = '#fff9e9'
DARK = '#262239'


def petal(name, p, tip, w, color, depth=.015, bend=.035):
    mid = (np.array(p) + tip) / 2 + (0, bend, .016)
    leaf(name, [p, mid, tip], (0,0,1), lambda t: w * (.1 + np.sin(t*np.pi)**.72), pano(color), depth)


def cap(name, color, shape, decoration=None, k=1.13):
    return lathe(name, shape, decoration or pano(color), back(k), oval=.98, cols=44)


def brim_hat(kind, a, b, c):
    straw = kind in ('straw','sun','festa','safari')
    width = {'witch':.398, 'wizard':.338, 'gaucho':.36, 'sun':.378, 'top':.302, 'safari':.316}.get(kind, .344)
    linen = '#edbe68' if straw else a
    if straw:
        def weave(s, col):
            lines = np.hypot(s.x,s.z)*810 + s.y*650
            return col * (1 + .20 * np.sin(lines) + .12 * np.cos(np.arctan2(s.x,s.z)*144))[:,None]
        paint = pano(linen, weave)
    else:
        paint = cloth(linen, 'stars' if kind in ('wizard','witch') else 'plain', c)
    profile = [(.212,1.398),(.23,1.380),(width-.018,1.379),(width,1.388),(width-.007,1.399),(.251,1.406),(.237,1.425)]
    if kind in ('wizard','witch'):
        profile += [(.206,1.535),(.149,1.641),(.082,1.754),(.043,1.790),(.004,1.802)]
    elif kind == 'top':
        profile += [(.235,1.54),(.252,1.666),(.245,1.677),(.001,1.68)]
    else:
        profile += [(.222,1.509),(.192,1.56),(.136,1.578),(.001,1.581)]
    def warp(x,y,z):
        sway = .126*smooth(1.56,1.81,y) if kind == 'witch' else 0
        return x+sway, y + (.012 if straw or kind=='witch' else .002)*np.sin(np.arctan2(x,z)*4)*smooth(.252,.344,np.hypot(x,z)), z*np.where(z<0,1.13,1)
    lathe('aba',profile,paint,warp,cols=52)
    lathe('fita',[(.237,1.414),(.245,1.418),(.243,1.457),(.232,1.46)],pano(c if kind!='sun' else b),back(1.13),cols=44)
    if kind in ('sun','straw','festa'):
        flower((.174,1.44,.18),(.7,.1,.7),.056, b if kind=='sun' else '#e04c4b', petals=7)
    elif kind in ('top','wizard','witch'):
        gem((0,1.44,.254),(0,0,1),.027,EMERALD if kind=='witch' else RUBY)
        if kind=='top':
            petal('pluma',(.196,1.436,.165),(.310,1.701,.118),.045,c)


def helmet(kind,a,b,c):
    hard = kind in ('hard','fire')
    shade = {'hard':'#ffb925','fire':'#c62036','guard':'#2b3a4d','pilot':'#79432f','dive':'#164464'}.get(kind,a)
    shell = lacquer(shade,.37) if kind!='pilot' else couro(shade)
    profile = [(.212,1.38),(.241,1.376),(.272,1.403),(.263,1.466),(.221,1.534),(.15,1.58),(.002,1.612)]
    cap('casco',a,profile,shell)
    cap('aro',b,[(.226,1.38),(.31 if hard else .272,1.377),(.308 if hard else .28,1.395),(.243,1.413)],lacquer(c))
    if hard:
        t = np.linspace(.05,3.08,24)
        tube('nervura',np.stack([t*0,1.4+.215*np.sin(t),.262*np.cos(t)],1),.016,'over',shell,'head')
        if kind == 'fire':
            gem((0,1.464,.266),(0,.33,1),.040,RUBY)
        return
    for k in (-1,1):
        ball('lateral',(k*.239,1.326,-.015),(.04,.106,.09),shell)
        stud('fone',(k*.272,1.335,-.013),(k,0,0),.059,'over',lacquer(c),'head')
    if kind in ('orbit','race','bot','dive'):
        t=np.linspace(-1.70,1.70,38)
        edge=np.stack([np.sin(t)*.254,1.062+.253*(1-np.cos(t)),.239*np.cos(t)],1)
        tube('proteção',edge,.024,'over',shell,'head',sides=12)
        tube('friso',edge+(0,.008,.018),.009,'over',lacquer(c),'head')
    if kind in ('pilot','dive'):
        for k in (-1,1):
            at=(k*.09,1.44 if kind=='pilot' else 1.308,.252)
            stud('aro',at,(k*.26,0,1),.089,'over',couro(b),'head',h=.25,sides=28)
            stud('lente',np.array(at)+(0,0,.019),(k*.26,0,1),.073,'over',lacquer('#46acbf',.62),'head',h=.23,sides=28)
    if kind=='bot':
        for k in (-1,1):
            tube('antena',[(k*.16,1.534,0),(k*.21,1.688,0)],.009,'over',steel(),'head')
            ball('led',(k*.21,1.688,0),.027,lacquer(c))


def soft(kind,a,b,c):
    if kind in ('cap','officer','hound'):
        profile=[(.23,1.382),(.257,1.396),(.256,1.44),(.225,1.514),(.157,1.565),(.001,1.59)]
        if kind=='officer': profile=[(.224,1.38),(.25,1.41),(.292,1.485),(.287,1.51),(.198,1.562),(.001,1.567)]
        cap('boné',a,profile,cloth(a,'check' if kind=='hound' else 'plain',c))
        def brim(u,v):
            th=(u-.5)*2.45
            r=.231+.139*v*np.cos(th)
            return np.sin(th)*r,1.403-.046*v-.023*np.sin(th)**2,r*np.cos(th)+.008
        grid('pala',brim,32,5,'over',couro(b),'head',closed=False,solid=.012)
        if kind=='officer': gem((0,1.47,.291),(0,.16,1),.03,SAPPHIRE)
        else: ball('botão',(0,1.59,.005),.016,pano(c))
    elif kind == 'beret':
        lathe('boina',[(.210,1.387),(.244,1.397),(.295,1.46),(.269,1.544),(.17,1.586),(.001,1.599)],
              pano(c if b=='#406984' else '#722638'),lambda x,y,z:(x+.042*smooth(1.41,1.51,y),y-.16*x,z*np.where(z<0,1.15,1)))
        gem((-.12,1.481,.247),(-.4,0,1),.022,EMERALD)
    elif kind=='chef':
        cap('toque',a,[(.212,1.381),(.251,1.394),(.248,1.546),(.191,1.623),(.002,1.644)])
        for t in turn(9)*TAU:
            ball('gomo',(.18*np.sin(t),1.596,.19*np.cos(t)),(.116,.103,.116),pano(WHITE))
        ball('copa',(0,1.633,0),(.18,.115,.18),pano(WHITE))
    elif kind in ('santa','snow','night'):
        lathe('gorro',[(.214,1.393),(.26,1.413),(.244,1.506),(.20,1.569),(.126,1.629),(.04,1.659),(.002,1.665)],
              cloth(a,'snow' if kind!='night' else 'stars',c),lambda x,y,z:(x+.154*smooth(1.51,1.68,y)*(kind!='snow'),y,z*np.where(z<0,1.17,1)))
        cap('pelúcia',c,[(.23,1.377),(.267,1.384),(.274,1.426),(.265,1.45),(.242,1.46)])
        ball('pompom',(.19 if kind!='snow' else 0,1.658,0),.061,pano(c),lumps=.09)
    else:
        pumpkin = kind=='pumpkin'
        color={'pumpkin':a,'berry':a,'mushroom':c,'sunflower':'#845127'}[kind]
        def gored(x,y,z):
            d=1+.063*np.cos(np.arctan2(x,z)*10) if pumpkin else 1
            return d*x,y,d*z*np.where(z<0,1.09,1)
        lathe('chapéu',[(.202,1.41),(.25,1.381),(.298,1.425),(.288,1.511),(.22,1.582),(.135,1.627),(.002,1.65)],
              cloth(color,'seed' if kind=='berry' else 'dots' if kind=='mushroom' else 'plain',c),gored,cols=60)
        if kind=='sunflower':
            for t in turn(16)*TAU:
                p=np.array([.245*np.sin(t),1.413,.26*np.cos(t)])
                petal('pétala',p,p+(.128*np.sin(t),.048,.13*np.cos(t)),.06,c)
        elif kind!='mushroom':
            tube('talo',[(0,1.622,0),(.025,1.724,0)],.024,'over',pano('#647b34'),'head')
            for t in turn(7)*TAU:
                petal('folha',(0,1.66,0),(.197*np.sin(t),1.61,.205*np.cos(t)),.055,'#82ba45')

def decoration(kind,a,b,c):
    if kind in ('straw','sun','festa','safari','gaucho','witch','wizard','top'):
        brim_hat(kind,a,b,c)
    elif kind in ('hard','fire','guard','pilot','orbit','race','bot','dive'):
        helmet(kind,a,b,c)
    elif kind in ('cap','officer','hound','beret','chef','santa','snow','night','pumpkin','berry','sunflower','mushroom'):
        soft(kind,a,b,c)
    elif kind in ('planet','halo','love'):
        phi = turn(56)*TAU
        R=.222 if kind=='planet' else .149
        y=1.594 if kind=='planet' else 1.573
        line=np.stack([np.sin(phi)*R,y+.064*np.sin(phi)*(kind=='planet'),np.cos(phi)*R],1)
        trim('auréola',line,np.stack([phi*0,phi*0+1,phi*0],1),.019,.019,'over',gold(),'head')
        if kind=='planet':
            ball('planeta',line[7],.052,pano(c))
            ball('lua',line[30],.026,pano('#90deff'))
        if kind=='love':
            flower((0,y,.15),(0,0,1),.038,'#ff677f')
    elif kind in ('phones','antenna','visor'):
        t=np.linspace(-1.66,1.66,38)
        line=np.stack([np.sin(t)*.25,1.316+.222*np.cos(t),t*0],1)
        tube('arco',line,.018,'over',couro(b),'head',up=(0,0,1))
        tube('luz',line+(0,0,.016),.005,'over',lacquer(c),'head',up=(0,0,1))
        for k in (-1,1):
            ball('fone',(.248*k,1.297,0),(.035,.075,.071),couro(DARK))
            for x,r,color in ((.265,.062,c),(.274,.046,a)):
                stud('disco',(k*x,1.297,0),(k,0,0),r,'over',lacquer(color),'head',h=.4,sides=22)
            if kind=='antenna':
                petal('aleta',(k*.255,1.30,0),(k*.31,1.528,-.071),.036,c)
        if kind=='visor':
            def screen(u,v):
                th=(u-.5)*2.86
                return .266*np.sin(th),1.273 + (v-.5)*.102,.241*np.cos(th)+.015
            def lights(s, col):
                band = smooth(.009,.004,np.abs(s.y-1.279))
                rim = smooth(.038,.046,np.abs(s.y-1.273))
                return blend(col,rgb(c),np.maximum(band,rim))
            grid('visor',screen,32,6,'over',lacquer('#28244e',.55,lights),'head',closed=False,solid=.008)
    elif kind in ('rose','garden','bridal','coral','plumes','elf'):
        if kind=='elf':
            for k in (-1,1):
                petal('orelha',(k*.18,1.282,.021),(k*.338,1.391,-.053),.048,'#e1a067',.031)
                ball('brinco',(k*.233,1.265,.05),.016,gold())
        coronet('diadema',1.434,.204,lambda d:.019+.042*np.maximum(0,np.cos(np.radians(9*d)))**4,gold())
        for i in range(-2,3):
            t=i*.413
            at=np.array([.19*np.sin(t),1.48,.197*np.cos(t)+.016])
            if kind=='plumes':
                petal('pluma',at,at+(.09*i,.316-.045*abs(i),-.085),.052,[a,b,c][i%3])
            if kind in ('coral','elf','plumes'):
                gem(at,(np.sin(t),.36,np.cos(t)),.017,TURQUOISE)
                if kind!='plumes':
                    petal('folha',at,at+(.064*i,.086,-.03),.027,c)
            else:
                flower(at,(np.sin(t),.3,np.cos(t)),.046 if i==0 else .038,WHITE if kind=='bridal' else c)
    else:
        headband('faixa',1.414,.025,.224,couro(c if kind!='bat' else b),.011,1.02)
        if kind in ('horn','bat','hero'):
            for k in (-1,1):
                if kind=='horn':
                    leaf('chifre',[(k*.156,1.448,0),(k*.216,1.54,0),(k*.188,1.66,.023)],(0,0,1),lambda t:.055*(1-t),lacquer('#af2037'),.056)
                else:
                    for i in range(3):
                        petal('asa',(k*.214,1.422,.05),(k*(.304+i*.016),1.45+.061*i,-.06),.027,c if kind=='hero' else b)
        elif kind=='mohawk':
            for i in range(-3,4):
                p=(0,1.498-.006*i*i,i*.047)
                petal('crista',p,(0,1.65-.012*i*i,i*.069),.065,c,.042)
        elif kind=='medic':
            stud('espelho',(0,1.431,.221),(0,.3,1),.052,'over',steel(),'head',sides=22)
            stud('centro',(0,1.444,.251),(0,.3,1),.015,'over',couro(b),'head')
        elif kind=='skull':
            ball('caveira',(0,1.44,.219),(.051,.05,.027),pano(WHITE))
            for k in (-1,1): ball('olho',(k*.02,1.44,.244),.012,couro(DARK))
        elif kind=='silk':
            gem((0,1.432,.234),(0,.32,1),.018,SAPPHIRE)
        elif kind=='band':
            for k in (-1,1): petal('ponta',(.197,1.414,.113),(.299,1.42+.068*k,.112),.025,c)
