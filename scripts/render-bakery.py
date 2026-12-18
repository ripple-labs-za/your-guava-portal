"""Render the baked goods collection with the shared Guava lighting."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from menu_studio import *

def zig(c,z,y=0,w=.7,x=0):
    for i in range(5):
        dy=y+(i-2)*.25
        line([(x-w,dy-.18,z),(x,dy,z+.01),(x+w,dy+.18,z)],c,.035)

for name in ['cookie','biscuit','scone','bagel','donut','chocolate-donut','cinnamon-roll','danish','tart','macaron','bun']:
    if name in ['cookie','biscuit']:
        for k in range(2):
            x=k*.21
            z=k*.24
            disc(.97,z,.22,bread if k else bake,x)
            for i in range(13):
                r=.78*(i/13)**.5
                a=i*2.39
                cube(x+r*cos(a),r*sin(a),z+.21,.18,.14,.09,roast if name=='cookie' else crumb,.04,a)
    if name=='scone':
        for j in range(2):
            disc(.83,.56*j,.42,bread)
            for i in range(15):
                a=i*pi*2/15
                oval((.69*cos(a),.69*sin(a),.56*j+.21),(.21,.22,.23),bread)
        disc(.9,.39,.12,cream)
        disc(.87,.5,.087,berry)
        oval((0,0,.99),(.44,.43,.09),white)
        berries(0,0,1.1)
    if name in ['donut','chocolate-donut','bagel']:
        ring(.68,.28,.38,bake if name=='bagel' else bread)
        if name!='bagel':
            ring(.68,.4,.364,pink if name=='donut' else choc)
        for i in range(42):
            a=i*2.389
            offset=rng.uniform(-.22,.22)
            z=(.28 if name=='bagel' else .4)+math.sqrt(.38**2-offset**2)-.007
            oval(((.68+offset)*cos(a),(.68+offset)*sin(a),z),(.065,.026,.021),cream if name=='bagel' else [berry,mustard,white,mint][i%4],a*3)
    if name=='cinnamon-roll':
        disc(.98,0,.39,bake)
        swirl(bread,.43,.94,3.7,.132)
        swirl(cream,.557,.91,2.8,.042)
    if name=='danish':
        cube(0,0,.1,1.89,1.8,.32,bread,.15)
        for i in [-1,1]:
            line([(-.81*i,.81,.28),(-.14*i,-.67,.36),(.79*i,-.79,.32)],bake,.14)
        oval((0,0,.37),(.58,.58,.1),mustard)
        berries(0,0,.51,.22)
    if name=='tart':
        disc(.92,.05,.35,bread)
        disc(.84,.4,.06,mustard)
        ring(.89,.41,.079,bake)
        swirl(white,.47,.51,2.7,.12,rise=.44)
    if name=='macaron':
        for j,c in enumerate([pink,matcha,rose]):
            x,y=[(-.62,-.47),(.65,-.47),(0,.57)][j]
            disc(.58,.16,.18,cream,x,y)
            for z in [0,.35]:
                oval((x,y,z),(.62,.62,.23),c)
                ring(.56,z,.068,c,x,y)
    if name=='bun':
        oval((0,0,0),(1,.9,.58),bake)
        for k in [0,pi/2]:
            line([(cos(k)*v,sin(k)*v,.59-.36*v*v) for v in [-.86,-.4,0,.4,.86]],cream,.063)
    finish(name,47)

for name in ['brownie','blondie','rusk','chocolate-bar','banana-bread','loaf','bread','pie','sausage-roll','pain-chocolat','breadstick']:
    if name in ['brownie','blondie','rusk','chocolate-bar']:
        c=choc if name in ['brownie','chocolate-bar'] else bread
        for j in range(2):
            cube(.12*j,.07*j,j*.41,1.69,1.45 if name!='rusk' else .82,.42,c,.072,.14*j)
        if name=='chocolate-bar':
            for x in [-.56,0,.56]:
                for y in [-.46,0,.46]:cube(x,y,.66,.49,.4,.12,roast,.05)
        else:
            for i in range(21):
                x,y=rng.uniform(-.5,.77),rng.uniform(-.24,.36)
                cube(x,y,.627,.14,.12,.065,nut if name=='rusk' else roast,.028,i)
            if name!='rusk':zig(choc if name=='blondie' else caramel,.665,w=.68,x=.11)
    if name in ['banana-bread','loaf','bread','breadstick']:
        oval((0,.28,.54),(1.34,.64,.63),bake)
        for x in [-.65,-.22,.2,.62]:
            line([(x-.14,-.22,.84),(x,.25,1.15-.18*x*x),(x+.19,.72,.89)],crumb,.059)
        if name!='breadstick':
            for j in range(2):
                x,y=.13+.22*j,-.48-.25*j
                cube(x,y,.34,1.54,.36,.69,bake,.17)
                cube(x,y-.13,.36,1.38,.18,.55,crumb if name=='bread' else bread,.086)
                if name=='banana-bread':
                    for k in range(11):oval((x+rng.uniform(-.56,.56),y-.224,rng.uniform(.15,.57)),(.053,.028,.042),nut)
    if name=='pie':
        disc(.87,0,.55,bake)
        oval((0,0,.57),(.99,.99,.28),bread)
        ring(.94,.6,.073,bake)
        for i in [-1,0,1]:oval((i*.34,0,.84-abs(i)*.012),(.048,.21,.02),nut,-.33)
    if name in ['sausage-roll','pain-chocolat']:
        for i in [-1,1]:
            x=i*.46
            cube(x,0,.45,.96,1.88,.84,bread,.39)
            for j in range(4):cube(x,.56-j*.38,.8,.73,.23,.15,bake,.075)
            oval((x,-.946,.43),(.26,.05,.21),choc if name=='pain-chocolat' else nut)
            line([(x-.28,-.94,.34),(x,-.97,.71),(x+.31,-.95,.38)],crumb,.049)
    finish(name,34)

for name,c,icing in [('cake',bread,cream),('carrot-cake',bake,white),('cheesecake',cream,cream),('chocolate-cake',choc,roast),('red-velvet',berry,white),('tiramisu',sand,choc),('lemon-cake',mustard,white)]:
    for j,m in enumerate([bake,c,icing,c,icing]):
        cube(0,0,[.05,.25,.45,.65,.86][j],1.92,1.32,[.11,.31,.106,.31,.145][j],m,.035)
    if name=='carrot-cake':
        line([(-.5,-.24,.94,.08),(.05,0,1.04,.83),(.41,.13,1.04,1.1)],mango,.14)
        herb(.57,.15,1.07,.18)
    elif name=='tiramisu':zig(nut,.95)
    else:
        swirl(white,.99,.38,2.55,.124,x=.31,rise=.38)
        berries(-.26,-.04,1.04)
    finish(name,31)

for name in ['cupcake','choc-muffin','ice-cream','pancakes','waffle','french-toast','crepe']:
    if name in ['cupcake','choc-muffin','ice-cream']:
        cone=name=='ice-cream'
        turn('Wrapper',[(0,0),(.12 if cone else .55,0),(.75,1.15),(.76,1.2),(0,1.2)],bread if cone else teal)
        for i in range(22):
            a=i*pi/11
            r=.12 if cone else .55
            line([(r*cos(a),r*sin(a),0),(.75*cos(a),.75*sin(a),1.18)],crumb if cone else mint,.026)
        if name=='choc-muffin':
            oval((0,0,1.25),(.89,.89,.58),choc)
            for i in range(18):
                a=i*2.37
                r=rng.uniform(0,.72)
                cube(r*cos(a),r*sin(a),1.84-.48*r*r,.19,.16,.123,roast,.046,a)
        else:
            swirl(pink if cone else cream,1.21,.78,4,.235,rise=1.22)
            oval((0,0,2.46),(.185,.185,.185),berry)
    if name in ['pancakes','crepe']:
        for k in range(4):
            disc(1,.17*k,.167,bread)
            disc(.92,.17*k+.147,.025,bake)
        disc(.76,.68,.041,caramel)
        cube(-.17,-.12,.75,.55,.53,.11,mustard,.045,.4)
        berries(.39,.16,.78)
    if name in ['waffle','french-toast']:
        cube(0,0,.16,1.87,1.87,.32,bake,.14)
        if name=='waffle':
            for i in range(-3,4):
                cube(0,i*.28,.34,1.78,.087,.094,bread)
                cube(i*.28,0,.34,.087,1.78,.094,bread)
        else:cube(0,0,.3,1.68,1.68,.11,bread)
        zig(caramel,.4)
        berries(.03,.1,.5,.23)
    finish(name,32 if name in ['cupcake','choc-muffin','ice-cream'] else 49)
