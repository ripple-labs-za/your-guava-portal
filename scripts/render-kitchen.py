"""Render Guava's kitchen and retail catalogue."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from menu_studio import *

def egg(x=0,y=0,z=.42,s=.56):
    oval((x,y,z),(s,.89*s,.081),white,.24)
    oval((x+.014,y+.029,z+.085),(.42*s,.42*s,.16),gold)

def lettuce(z,r=.89):
    for j in range(10):
        a=j*pi/5
        oval((r*cos(a),r*sin(a),z),(.36,.34,.069),leaf if j%2 else lime,j)

def avo(z,x=0,y=0):
    for j in range(6):
        u=x+.17*j-.46
        oval((u,y,z+j*.018),(.19,.6,.09),leaf,-.42)
        oval((u-.02,y,z+.045+j*.018),(.16,.55,.08),lime,-.42)

def toast(z):
    cube(0,0,z,1.94,1.74,.27,bake,.21)
    cube(0,0,z+.075,1.79,1.58,.156,crumb,.1)

def cheese(z):
    cube(0,0,z,1.89,1.94,.13,mustard,.071,.26)

def bacon(z,x=0,y=0):
    for j in range(2):
        pts=[(x+.26*j+.08*sin(i*2),y+i*.2,z+.05*cos(i*2)) for i in range(-4,5)]
        line(pts,berry,.13)
        line([(a,b,c+.11) for a,b,c in pts],pink,.034)

for name in ['toast','avo-toast','eggs','eggs-toast','bacon','breakfast','omelette','benedict','salmon','toastie','sandwich','wrap','panini','burger','hotdog','pizza','quiche','fries','chips']:
    if name in ['toast','avo-toast','eggs-toast','toastie','sandwich','salmon']:
        toast(.16)
        if name=='avo-toast':
            avo(.43)
            seeds(0,0,.61,.5,9,roast)
        elif name=='salmon':
            for j in range(5):
                cube(j*.26-.54,0,.42+.022*j,.45,1.32,.18,pink,.08,.35)
            herb(.13,.08,.65)
        elif name=='eggs-toast':
            egg(0,0,.39,.76)
        elif name=='toast':
            cube(-.07,0,.39,.67,.63,.13,mustard,.05,.44)
        else:
            cheese(.352)
            if name=='sandwich':lettuce(.5,.83)
            for i in [-1,1]:disc(.51,.48,.19,poppy,i*.43,-.31)
            toast(.75)
            if name=='toastie':
                for j in range(-2,3):cube(j*.31,0,.914,.064,1.17,.025,nut,.02,.31)
    elif name in ['eggs','bacon','breakfast','omelette','benedict']:
        disc(1.36,0,.15,sand)
        ring(1.29,.16,.063,white)
        if name=='omelette':
            oval((0,0,.28),(1.11,.69,.23),mustard)
            for i in range(14):
                oval((rng.uniform(-.73,.73),rng.uniform(-.4,.4),.49),(.09,.058,.04),poppy if i%2 else leaf,i)
        elif name=='bacon':
            bacon(.33,-.7)
            bacon(.33,-.1)
            bacon(.33,.47)
        elif name=='benedict':
            for i in [-.58,.58]:
                disc(.52,.16,.24,bread,i)
                disc(.47,.4,.13,pink,i)
                oval((i,0,.63),(.44,.44,.26),cream)
                oval((i,-.09,.81),(.39,.39,.124),mustard)
                herb(i,0,.94,.13)
        else:
            egg(-.47,.22,.24)
            egg(.17,-.51,.24)
            if name=='breakfast':
                bacon(.28,.56,.16)
                disc(.24,.16,.19,poppy,-.09,.83)
            herb(-.76,-.54,.3)
    elif name=='burger':
        disc(.99,.01,.3,bread)
        lettuce(.33,.79)
        disc(1.02,.4,.31,roast)
        cheese(.74)
        disc(.96,.84,.15,poppy)
        oval((0,0,1.1),(1.07,1.07,.46),bake)
        for k in range(28):
            a=k*2.381
            r=.78*math.sqrt(k/28)
            oval((r*cos(a),r*sin(a),1.565-.23*r*r),(.064,.027,.017),cream,a)
    elif name in ['panini','wrap','hotdog']:
        for i in [-1,1]:
            cube(0,i*.37,.46,2.48,.8,.85,bread if name!='wrap' else cream,.37)
        if name=='hotdog':
            oval((0,0,.71),(1.31,.28,.28),tea)
            line([(k*.16,.13*sin(k*1.8),.994-.003*k*k) for k in range(-6,7)],mustard,.045)
        else:
            for i in range(6):
                cube(i*.32-.8,0,.905,.068,1.17,.04,caramel,.023,-.33)
            for i in [-1,1]:
                oval((1.2,i*.34,.48),(.17,.31,.3),leaf)
                oval((1.29,i*.34,.48),(.15,.17,.16),poppy)
            if name=='wrap':cube(-.29,0,.522,.84,1.6,.86,teal,.18)
    elif name in ['pizza','quiche']:
        disc(1.18,0,.24,bake)
        ring(1.09,.24,.135,bread)
        disc(1.03,.248,.033,mustard)
        for k in range(9):
            a=k*pi/4
            r=.73 if k!=8 else 0
            disc(.212,.29,.041,poppy,r*cos(a),r*sin(a))
            if k%2:herb(.38*cos(a+.36),.38*sin(a+.36),.34,.1)
    elif name in ['fries','chips']:
        for i in range(13):
            o=cube((i%7-3)*.23,.18*(i//7),1,.19,.21,rng.uniform(1.9,2.8),mustard if i%3 else gold)
            o.rotation_euler.y=(i%7-3)*.094
        cube(0,0,.58,1.72,.89,1.29,poppy,.146)
        oval((0,-.455,.6),(.29,.035,.26),mustard)
    finish(name,30 if name in ['fries','chips','burger','panini','hotdog','wrap','sandwich','toastie'] else 53)

for name in ['salad','fruit','granola','oats','yoghurt','acai','pasta','rice','bowl','curry','snack']:
    turn('Bowl',[(0,0),(.46,0),(.68,.11),(1.07,.71),(1.15,1),(1.08,1),(.84,.33),(0,.23)],teal)
    ring(1.106,.98,.043,cream)
    disc(1.067,.81,.123,grape if name=='acai' else milk if name in ['oats','granola'] else mango if name=='curry' else white)
    if name in ['salad','bowl','fruit']:
        for j in range(32):
            a=j*2.38
            r=.82*math.sqrt(j/32)
            x,y=r*cos(a),r*sin(a)
            if name=='fruit':oval((x,y,1),(.19,.19,.19),[berry,grape,lime,gold][j%4])
            else:herb(x,y,.97+.016*(j%3),.2)
        if name!='fruit':
            for j in range(5):
                a=j*1.27
                oval((.68*cos(a),.68*sin(a),1.133),(.21,.21,.19),poppy)
            if name=='bowl':egg(0,0,1.16,.52)
    elif name in ['oats','granola','acai','yoghurt']:
        for i in range(4):disc(.238,.93+i*.02,.103,crumb,.43,i*.347-.55)
        berries(-.26,.19,.993,.223)
        seeds(-.23,-.46,.97,.38,31,nut)
    elif name in ['pasta','rice','curry']:
        for j in range(39):
            r=math.sqrt(j/39)*.94
            x,y=r*cos(j*2.39),r*sin(j*2.39)
            if name=='pasta':ring(.118,.99,.052,gold,x,y)
            else:oval((x,y,.98),(.15,.063,.045),cream if name=='rice' else nut,j)
        herb(0,0,1.12,.29)
    else:seeds(0,0,1,.93,100,bake)
    finish(name,55)

for name,c in [('coffee-beans',sand),('retail',teal),('gift',rose),('house',teal)]:
    if name in ['coffee-beans','retail']:
        cube(0,0,1.18,1.84,1.13,2.32,c,.17)
        cube(0,0,2.41,1.84,.31,.18,c,.066)
        cube(0,-.57,1.25,1.24,.058,1.22,cream if c==teal else teal)
        oval((0,-.63,1.25),(.27,.05,.4),roast)
        line([(-.08,-.7,.95),(.05,-.71,1.21),(-.03,-.71,1.53)],bread,.033)
    if name=='gift':
        cube(0,0,.7,1.8,1.73,1.38,c)
        cube(0,0,1.45,1.95,1.86,.33,c)
        cube(0,0,.84,.31,1.92,1.69,cream)
        cube(0,0,.84,1.99,.28,1.69,cream)
        for i in [-1,1]:line([(0,0,1.76),(.52*i,0,2.21),(.61*i,0,1.89),(0,0,1.72)],cream,.087)
    if name=='house':
        # A serving cloche keeps the unknown item neutral.
        disc(1.32,.02,.14,sand)
        oval((0,0,.17),(1.17,1.17,.97),teal)
        ring(1.16,.25,.039,mustard)
        oval((0,0,1.22),(.15,.15,.15),gold)
    finish(name,26)
