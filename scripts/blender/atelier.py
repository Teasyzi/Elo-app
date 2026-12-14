"""Cortes e acessórios das coleções. Os quatro grupos de malha permanecem independentes."""
import numpy as np
from elo_kit import block, stud, grid, smooth, tube, mirrored
from paints import gold, steel
from plush_kit import ball, leaf
from wear_kit import (Figure, leg_at, apart, pano, couro, lacquer, cuffs, hands, boots, shoes,
                      trousers, skirt, hoop, cape, border, flower, EMERALD, arminho, BARE_R)
from headwear import decoration, WHITE, DARK
from textiles import cloth
from collections_elo import DESIGNS


def wings(name, a, b, c):
    feather = name in ('angel','cupid','carnaval')
    for k in (1,-1):
        for i in range(5 if feather else 3):
            if feather:
                tip = (.389-i*.047, 1.20-i*.100)
                color = [a,c,b][i%3] if name=='carnaval' else WHITE
            elif name == 'devil':
                tip = (.36-i*.058,1.123-i*.17)
                color = b
            else:
                tip = [(.396,1.188),(.409,.912),(.291,.68)][i]
                color = [a,c,b][i]
            p=(.060*k,.930,-.12)
            end=(tip[0]*k,tip[1],-.242)
            mid=((.23-.015*i)*k,1.02-i*.083,-.212)
            leaf('asa',[p,mid,end],(0,0,-1),lambda t:(.058 if feather else .081)*(.10+np.sin(np.pi*t)**.84),
                 pano(color,shine=.2),.021,'body','chest')
            tube('nervura',np.array([p,mid,end])-(0,0,.017),.004,'body',gold() if feather else lacquer(c),'chest',sides=7)


def pack(name, a, b, c):
    if name in ('diver','firefighter','spacesuit'):
        for k in (-1,1):
            ball('cilindro',(k*.061,.869,-.174),(.058,.169,.061),lacquer(c if name!='spacesuit' else a),'body','chest')
            for y in (.793,.946):
                ball('cinta',(k*.061,y,-.174),(.058,.015,.061),couro(b),'body','chest')
    else:
        block('mochila',(0,.868,-.16),(.235,.276,.107),'body',couro(b),'chest',axis=1)
        block('bolso',(0,.817,-.224),(.188,.112,.037),'body',pano(a),'chest')
        for k in (-1,1):
            block('alça',(k*.064,.924,-.22),(.024,.148,.022),'body',couro(c),'chest',axis=1)
        if name in ('adventurer','elf'):
            tube('manta',[(-.156,1.016,-.173),(.156,1.016,-.173)],.048,'body',pano(c),'chest',sides=16)


def jacket(f, name, style, a, b, c, fabric, accent):
    lady = f.who=='f'
    lining=pano(WHITE)
    dress=style in ('tailor','gala')
    if lady and name in ('wedding','formal','vampire'):
        # Corpete de festa e gola bordada. Os três vestidos guardam o mesmo esqueleto.
        f.wrap('corpete',fabric,.723,1.070,.010)
        for k in (-1,1):
            f.strap('bordado',[(0,.944),(k*28,1.004),(k*68,1.043)],.017,.008,accent,.018)
            f.strap('prega',[(k*33,.77),(k*38,.874),(k*56,.99)],.009,.005,accent,.015)
        f.belt(.759,.024,accent,.020)
        for i in (-1,0,1):
            flower(*f.spot(i*14,.766,.029),.022,WHITE if name=='wedding' else c,part='body',weight='spine')
        if name=='wedding':
            cape('véu',pano('#fff8ef',shine=.12),.276,1.064,spread=60,size=1.13,edge=(accent,.010,.005))
        if name=='vampire':
            f.gem(0,.949,.017,EMERALD,.027)
    elif style in ('tailor','gala','coat','biker','jacket'):
        lining=pano(WHITE if style!='biker' else DARK)
        f.wrap('camisa',lining,.741,1.076,.005)
        wide = style=='coat'
        jacket=f.wrap('casaco',fabric,.509 if wide else .711,
                      lambda d:1.059-.045*np.exp(-((np.abs(d)-95)/28)**2),
                      lambda y:.015+.018*smooth(.785,.53,y),
                      gap=lambda y:6+33*smooth(.875,1.055,y)+18*smooth(.765,.56 if wide else .70,y),
                      rows=12,solid=.007)
        border('debrum',jacket,.009,.005,accent,.02,14,36)
        for k in (-1,1):
            f.strap('lapela',[(52*k,1.046),(34*k,1.007),(38*k,.985),(10*k,.894)],.027,.011,pano(b),.023)
            f.strap('bolso',[(27*k,.823),(56*k,.839)],.014,.008,accent,.020,10)
        if style=='coat':
            f.buttons([(14,y) for y in (.72,.79,.86)],.008,accent,.024)
            if name=='doctor':
                for k in (-1,1):
                    f.strap('estetoscópio',[(79*k,1.04),(58*k,1.031),(42*k,.967),(46*k,.90)],.011,.009,couro(DARK),.033)
                f.buttons([(-46,.896)],.021,steel(),.033)
                f.buttons([(46,.896)],.013,couro(DARK),.033)
        elif dress:
            for k in (-1,1):
                ball('gravata',(k*.027,1.019,.115),(.026,.023,.013),accent,'body','chest')
            ball('nó',(0,1.018,.126),.015,pano(b),'body','chest')
            f.buttons([(0,y) for y in (.925,.969)],.006,couro(b),.012)
            if name=='wedding':
                flower(*f.spot(38,.964,.031),.023,'#f597ab',part='body',weight='chest')
        else:
            f.strap('zíper',[(0,.765),(0,1.04)],.008,.005,steel(),.011)
            if name=='punk':
                f.buttons([(d,.965) for d in (-78,-61,61,78)],.010,steel(),.028)
    elif style in ('overall','apron'):
        dungarees=pano(b if style=='overall' else '#c59063')
        for k in (-1,1):
            f.strap('suspensório',[(35*k,.883),(43*k,.989),(78*k,1.046),(126*k,1.039),(155*k,.885)],
                    .033,.009,dungarees,.018)
            f.buttons([(34*k,.933)],.009,gold(),.028)
        f.panel('peito',-44,44,.747,.950,.022,dungarees)
        f.panel('bolso',-24,24,.818,.892,.030,pano(c))
        if name=='artist':
            for i,color in enumerate(('#3066aa','#ec3751','#f4d532')):
                tube('pincel',[(.012*i,.865,.142),(.027*i,.946,.138)],.006,'body',pano(color),'chest')
    elif style in ('space','vest','rescue','badge','scout','racing'):
        if name in ('spacesuit','robot','scifi'):
            block('painel',(0,.936,.125),(.142,.112,.036),'body',lacquer(b),'chest')
            block('tela',(0,.955,.147),(.114,.047,.009),'body',lacquer('#26517a'),'chest')
            for i,color in enumerate((c,WHITE,'#47dabd')):
                stud('led',((i-1)*.038,.908,.148),(0,0,1),.011,'body',lacquer(color),'chest')
        elif name=='gaucho':
            f.crossed(accent,(-11,.862),w=.042,deep=.978,g=.025)
        else:
            for k in (-1,1):
                f.strap('alça',[(67*k,1.04),(47*k,.991),(36*k,.910),(43*k,.799)],.030,.009,couro(b),.014)
                f.panel('bolso',14*k-15,14*k+15,.842,.913,.023,pano(b))
                f.buttons([(k*17,.899)],.007,accent,.028)
            if style=='badge':
                f.gem(30,.97,.016,EMERALD,.021)
        if name in ('diver','firefighter','spacesuit','adventurer','elf','swat','robot'):
            pack(name,a,b,c)
    elif style=='hoodie':
        f.high_collar(pano(a),1.053,.075,.089,edge=accent)
        for k in (-1,1):
            f.strap('cordão',[(20*k,1.047),(13*k,1.009),(17*k,.92)],.009,.008,accent,.022)
        f.panel('canguru',-37,37,.741,.835,.019,pano(b))
        ball('capuz',(0,.965,-.125),(.159,.117,.076),fabric,'body','chest')
    elif style in ('double','sleep'):
        f.crossed(accent,(-25,.82),w=.018,g=.016)
        f.buttons([(k*28,y) for k in (-1,1) for y in (.82,.88,.94)],.008,couro(b),.022)
    elif style in ('wings','parade'):
        wings(name,a,b,c)
        f.crossed(accent,(-40,.82),w=.021,g=.017)
        f.gem(0,.966,.017,EMERALD,.031)
    elif style in ('cloak','sprite','fins'):
        if name!='hero':
            f.crossed(accent,(-29,.843),w=.024,g=.017)
            f.gem(0,.956,.017,EMERALD,.029)
        if style=='fins':
            for k in (-1,1):
                for i in range(3):
                    leaf('barbatana',[(.109*k,.746,-.055),(.191*k,.78,-.09),((.227-i*.011)*k,.91-i*.088,-.128)],
                         (0,0,1),lambda t:.035*np.sin(np.pi*t),accent,part='body',weight='spine')
        if style=='sprite':
            flower(*f.spot(0,.832,.021),.039,c,part='body',weight='spine')
    if style=='cloak' or name in ('vampire','circus'):
        cape('manto',cloth(c if name=='hero' else '#8a142e' if name=='vampire' else b,
                            'stars' if name in ('galaxy','wizard') else 'plain',c),.295,edge=(gold(),.014,.006))
    if style=='fur':
        f.high_collar(arminho(c,spots=False),1.02,.084,.107)
        f.strap('pelúcia',[(0,.77),(0,1.05)],.035,.018,accent,.023)
        f.buttons([(0,y) for y in (.84,.903,.97)],.010,couro(b),.036)

def build(name, who):
    d = DESIGNS[name]
    style, motif, head = d.style, d.motif, d.head
    a,b,c = ('#'+v for v in (d.main,d.lower,d.trim))
    f=Figure(who)
    lady=who=='f'
    if name=='wedding':
        if lady:
            a,b,c='#fff9ef','#fffdf9','#f4bc90'
        else:
            head='silk'
    if name=='junina' and lady:
        a,b='#fa5c7c','#e23d54'
    if name=='formal' and lady: b=a
    if name=='farmer' and lady: a='#f68c46'
    if name=='gaucho' and lady: a,b='#fbebca','#972445'
    if name=='beach' and lady: a,b='#fa8176','#188896'
    if name=='suit' and lady: a,b='#394674','#283765'
    apart('over')
    decoration(head,a,b,c)
    metal=style in ('space','parade','racing','fins')
    fabric=cloth(a,motif,c,.30 if metal else .06)
    accent=lacquer(c) if metal else pano(c,depth=.23)
    sleeve=pano(WHITE) if style=='jacket' else fabric
    if style=='bones':
        sleeve=cloth(a,'arm',c)
    short=style in ('kit','sprite','resort','wings','fins','parade','overall')
    apart('body')
    f.neck()
    if style not in ('tailor','gala','coat','biker','jacket'):
        f.wrap('blusa',fabric,.707,1.078,.009,folds=lambda th,y:.002*np.sin(13*th))
    f.high_collar(accent,1.070,.030,.073)
    end=.233 if short else .387
    if short: f.bare_arms()
    f.sleeves(sleeve,[(.10,.065),(.17,.073 if short else .063),(.225,.061),(.31,.053),(.39,.049)],end,root=.078)
    if short:
        cuffs('barra',[(.216,.063),(.244,.063)],.219,.241,accent,weight='arm')
    else:
        cuffs('punho',[(.366,.053),(.419,.049)],.372,.411,accent if style!='fur' else arminho(c,spots=False),rows=3)
        hands(.387,couro(b) if style in ('space','vest','rescue','racing','bones') else None)
    jacket(f,name,style,a,b,c,fabric,accent)
    if style not in ('tailor','coat','gala','biker','jacket'):
        f.belt(.768,.024,accent,.025)
        if style not in ('kit','wings','sprite','resort','bones','sleep'):
            f.buckle(.768,.028,.021,gold() if not metal else steel(),.032)
    apart('legs')
    flared= lady and name not in ('adventurer','punk')
    dress=flared or name in ('wizard','witch','galaxy')
    sporty=style in ('kit','resort','sprite','parade','wings')
    leather=style in ('cloak','vest','scout','fur','space','rescue','biker','badge','racing')
    pants=cloth(b,motif if style in ('sleep','space','vest','rescue','bones') else 'plain',c)
    if style=='bones':
        pants=cloth(b,'shin',c)
    if dress or sporty:
        trousers(pants,y0=.446 if not dress else .49,lip=(.008,0))
        if style in ('kit','cloak'):
            paint = pano(WHITE if style=='kit' else b)
            more = {}
        else:
            from wear_kit import skin
            paint, more = skin(), {'tint':'skin'}
        mirrored(lambda: grid('meia',leg_at(BARE_R,.072,.551),18,8,'legs',paint,'leg',**more))
    else:
        trousers(pants,y0=.076)
    if dress:
        low=.166 if name in ('formal','wedding','gaucho','wizard','witch','galaxy','vampire') else .426 if sporty else .364
        base=.278 if low<.3 else .236
        skirt_color=cloth(b,'stars' if style=='cloak' else motif if style in ('parade','fins','sprite','resort','gala') else 'pin',c)
        fn=skirt('saia',skirt_color,[(low,base),(.57,.184),(.713,.158),(.771,.15)],low,.771,
                 waves=(16,.010),cols=80,rows=10,solid=.020 if low<.3 else .009,hem=lambda t:.011*np.cos(np.radians(t*8)))
        hoop('bainha',fn,.066,.019,.007,accent,96,part='legs',weight='skirt',sway=1)
        if name in ('junina','wedding','circus','formal','gaucho'):
            hoop('renda',fn,.144,.016,.007,pano(WHITE),96,part='legs',weight='skirt',sway=1)
            if name in ('junina','wedding','formal'):
                for i in range(12):
                    t=i*np.pi/6
                    normal=np.array([np.sin(t),.27,np.cos(t)])
                    at=np.array(fn(i/12,.21))+.005*normal
                    flower(at,normal,.021,c if i%2==0 else WHITE,part='legs',weight='skirt',spin=t)
    apart('feet')
    if leather:
        boots(couro(b) if not metal else lacquer(b),couro(DARK),.24,
              r=[(.05,.055),(.13,.061),(.24,.071)],
              extra=lambda fn:hoop('debrum',fn,.92,.018,.007,accent,26,part='feet',weight='boot'))
    else:
        shoes(couro(b if style in ('tailor','gala','coat') else a),pano(c if style not in ('tailor','gala') else DARK),.002)
        for k in (-1,1):
            for z in (.035,.062):
                tube('cadarço',[(k*.047,.081,z),(k*.083,.102-z*.32,z),(k*.12,.081,z)],.005,
                     'feet',accent,'foot',sides=7)
