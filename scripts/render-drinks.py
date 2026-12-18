"""Run with blender --background --factory-startup --python scripts/render-drinks.py"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from menu_studio import *

for name,ceramic,drink in [
    ('espresso',slate,roast),('cortado',mint,mocha),('mocha',coffee,choc),
    ('matcha',teal,matcha),('chai',mustard,caramel),('hot-chocolate',berry,choc),
    ('tea',sand,tea),('green-tea',mint,matcha),('rooibos',poppy,tea),
    ('coffee',teal,coffee),('macchiato',poppy,roast),('milk',blue,white),
    ('filter',slate,roast),('soup',sand,mango)]:
    bowl=name=='soup'
    turn('Stoneware',[(0,0),(.54,0),(.61,.03),(.79,.2),(.95,.81),(.95,1),(.915,1.05),(.84,1.05),(.82,.95),(.82,.2),(0,.18)],ceramic)
    ring(.887,1.03,.046,cream)
    disc(.856,.92,.065,drink)
    if not bowl:
        line([(.89,0,.92),(1.4,0,.89),(1.44,0,.52),(.87,0,.26)],ceramic,.119)
    if name in ['tea','green-tea','rooibos']:
        line([(.1,-.05,1),(-.65,-.42,1.1),(-.89,-.68,.97),(-1.1,-.94,.82)],cream,.018)
        cube(-1.1,-.94,.82,.44,.47,.06,teal if name!='rooibos' else mustard,.05,.15)
        herb(-.28,.23,1,.21)
        if name=='rooibos':
            disc(.27,.99,.033,mustard,.42,-.14)
            ring(.24,1.025,.025,cream,.42,-.14)
            for k in range(3):
                a=k*pi/3
                line([(.42-.21*cos(a),-.14-.21*sin(a),1.03),(.42+.21*cos(a),-.14+.21*sin(a),1.03)],cream,.012)
    elif name in ['espresso','filter','coffee']:
        ring(.776,.986,.036,caramel)
        for j in range(12):
            a=2.55+j*.085
            oval((.7*cos(a),.7*sin(a),.99),(.034,.034,.013),milk)
    elif name=='hot-chocolate':
        for x,y in [(.22,.28),(-.28,0),(.19,-.3)]:
            cube(x,y,1.06,.37,.35,.22,white,.11,1.1+x)
    elif name=='macchiato':
        oval((0,0,.993),(.39,.37,.04),cream)
    elif name!='milk':
        swirl(cream,1,.68,2.65,.065)
        if bowl:herb(.01,.01,1.054,.23)
        if name in ['chai','mocha']:seeds(.03,.02,1.06,.46,9,roast)
    finish(name,64 if not bowl else 56)

for name,liquid,lid in [('takeaway',sand,slate),('iced-coffee',mocha,mint),('iced-latte',milk,sand),
    ('iced-matcha',matcha,teal),('iced-tea',tea,mango),('lemonade',mustard,teal),
    ('juice',mango,teal),('apple-juice',lime,teal),('green-juice',leaf,cream),
    ('berry-smoothie',rose,berry),('mango-smoothie',gold,poppy),('smoothie',pink,teal),
    ('frappe',caramel,teal),('shake',pink,berry),('chocolate-shake',coffee,poppy),
    ('vanilla-shake',cream,teal),('soda',roast,poppy),('cold-drink',sky,teal),
    ('cold-brew',roast,caramel),('beer',gold,cream)]:
    paper=name=='takeaway'
    whipped='shake' in name or name=='frappe'
    turn('Cup',[(0,.015),(.54,.015),(.61,.02),(.62,.11),(.74,1.94),(.75,2.03),(.7,2.055),(0,2.055)],liquid)
    ring(.59,.085,.048,cream if paper else sky)
    ring(.73,2.025,.042,white)
    if paper:
        disc(.81,2.06,.11,lid)
        disc(.73,2.13,.16,lid)
        disc(.695,.59,.79,teal)
        oval((0,-.68,1),(.25,.042,.26),sand)
        herb(0,-.73,1.07,.14)
    elif name=='beer':
        for k in range(9):
            oval((.48*cos(k),.48*sin(k),2.07),(.32,.31,.22),white)
        line([(.7,0,1.69),(1.19,0,1.53),(1.12,0,.48),(.65,0,.39)],sand,.114)
    else:
        line([(.28,.3,2),(.47,.36,2.79),(.69,.36,2.97)],lid,.069)
        line([(-.34,-.52,.29),(-.41,-.57,1.15),(-.46,-.59,1.86)],cream,.024)
        if whipped:
            swirl(cream,2.09,.59,3.5,.17,rise=.54)
            oval((.03,0,2.65),(.13,.13,.13),berry)
        elif 'smoothie' in name:
            herb(-.13,-.07,2.07,.24)
            seeds(0,0,2.08,.52,9,grape)
        else:
            for k in range(4):
                cube(.4*cos(k*1.57+.2),.4*sin(k*1.57+.2),2.065,.34,.35,.12,sand if 'coffee' in name or 'latte' in name else ice,.06,k)
            if name in ['juice','lemonade','iced-tea']:
                for r,y,c in [(.369,-.47,gold),(.32,-.505,white),(.28,-.54,mango if name=='juice' else mustard)]:
                    oval((-.54,y,2.07),(r,.04,r),c)
                for k in range(3):
                    a=pi*k/3
                    line([(-.54-.26*cos(a),-.59,2.07-.26*sin(a)),(-.54+.26*cos(a),-.59,2.07+.26*sin(a))],cream,.016)
        if name in ['iced-coffee','iced-latte','iced-matcha']:
            ring(.687,1.3,.046,sand)
            disc(.74,1.78,.2,coffee if name!='iced-matcha' else leaf)
    finish(name,24)

for name,c,label in [('water',sky,blue),('sparkling',mint,teal),('cola',berry,white),('can',teal,cream),('energy',slate,lime)]:
    can=name in ['can','cola','energy']
    if can:
        disc(.66,0,2,c)
        ring(.61,2,.047,sand)
        disc(.586,2,.02,slate)
        oval((0,.12,2.04),(.11,.25,.045),cream)
        ring(.61,.02,.045,sand)
        for k in range(2):
            line([(-.59,-.35,.63+k*.19),(-.03,-.68,1+k*.19),(.61,-.27,1.24+k*.19)],label,.056)
    else:
        turn('Bottle',[(0,0),(.48,0),(.54,.12),(.54,1.68),(.51,1.84),(.24,2.15),(.23,2.52),(0,2.52)],c)
        disc(.284,2.37,.25,label)
        disc(.568,.63,.83,white)
        line([(-.48,-.32,.86),(-.2,-.54,.99),(.17,-.55,.95),(.47,-.34,1.09)],label,.049)
        for k in [.23,.39,1.65]:ring(.537,k,.023,cream)
    finish(name,18)
