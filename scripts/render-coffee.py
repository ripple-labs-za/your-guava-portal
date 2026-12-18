"""Render Guava's handmade ceramic stills with Blender 4.5 in background mode."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from guava_studio import cam, material, turn, line, point, shot, scene, oval, math, bpy

celadon=material('Glaze',(.68,.086,.068),.19)
cream=material('Bone china',(.98,.87,.71))
coffee=material('Roast',(.29,.088,.018),.29)
foam=material('Foam',(1,.89,.67),.53)
crema=material('Crema',(.62,.255,.062),.5)
saucer=turn('Plate',[(0,.03),(1,.03),(1.66,.12),(1.8,.21),(1.83,.27),(1.8,.31),(1.66,.235),(1.03,.105),(.6,.102),(0,.105)],celadon)
cup=turn('Cup',[(0,.11),(.46,.11),(.5,.114),(.51,.18),(.7,.25),(.96,.62),(1.01,1.19),(1.012,1.26),(1,1.28),(.95,1.28),(.935,1.23),(.93,.5),(0,.2)],celadon)
line([(.95,0,1.1),(1.31,0,1.13),(1.44,0,.96),(1.38,0,.72),(.88,0,.49)],celadon,.092)
turn('Rim',[(.927,1.174),(.937,1.25),(.954,1.281),(.98,1.281),(.996,1.275)],cream)
turn('Espresso',[(.94,1.214),(.91,1.19),(.84,1.185),(.01,1.185),(0,1.185)],coffee)
turn('Crema',[(.912,1.196),(.89,1.198),(.87,1.19),(.8,1.187)],crema)
art=[]
for i in range(5):
    a=.71-i*.093
    y=-.55+i*.18
    for sign in [-1,1]:
        art.append(line([(0,y,1.186,.2),(sign*a*.76,y+.22,1.187,.98),
                         (sign*a,y+.54-i*.08,1.187,.8),
                         (sign*a*.81,y+.79-i*.117,1.187,.07)],foam,.044+i*.007))
art.append(line([(-.02,.31,1.19),(-.13,.46,1.19),(-.095,.57,1.19),(0,.51,1.19),(.095,.57,1.19),(.13,.46,1.19),(.02,.31,1.19)],foam,.071,True))
art.append(line([(0,-.7,1.2,.05),(0,.03,1.2,1),(0,.49,1.2,.3)],foam,.05))
# Foam sits flush with the crema, with a fine coffee grain under the milk.
for stroke in art:
    stroke.scale.z=.048
    stroke.location.z=1.19*(1-stroke.scale.z)
nodes=coffee.node_tree.nodes
noise=nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=25
noise.inputs['Detail'].default_value=6
mix=nodes.new('ShaderNodeMixRGB')
mix.blend_type='MULTIPLY'
mix.inputs[0].default_value=.74
mix.inputs[1].default_value=(.45,.148,.045,1)
coffee.node_tree.links.new(noise.outputs['Fac'],mix.inputs[2])
coffee.node_tree.links.new(mix.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
shot('morning',840,660)
cam.location=(0,-2,9)
point(cam,(.19,0,.84))
cam.data.ortho_scale=2.72
saucer.hide_render=True
for name, rgb, roast, count in [
        ('flat-white',(.88,.81,.7),(.33,.12,.036),5),
        ('latte',(.19,.385,.31),(.52,.225,.068),4),
        ('cappuccino',(.66,.13,.073),(.39,.144,.032),2),
        ('americano',(.27,.27,.29),(.055,.016,.005),0)]:
    for mat, colour in [(celadon,rgb),(coffee,roast)]:
        mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*colour,1)
    mix.inputs[1].default_value=(*roast,1)
    for j,obj in enumerate(art):
        obj.hide_render = j < (5-count)*2 or count==0
    shot(name,168,168)

# Bakery illustrations. Discrete layers keep their silhouette at 40 CSS px.
for obj in list(scene.objects):
    if obj.type in ('MESH','CURVE'):
        obj.hide_render=True

crust=material('Crust',(.67,.225,.035),.5)
layer=material('Pastry folds',(.98,.46,.113),.5)
gold=material('Golden tips',(.97,.6,.2),.4)
berry=material('Blueberry',(.055,.037,.065),.32)
paper=material('Paper',(.29,.095,.03),.67)
cam.location=(0,-3,8)
cam.data.ortho_scale=3.6
point(cam,(0,-.14,0))
for k in range(-6,7):
    a=k*.236
    x,y=1.4*math.sin(a),1.48*math.cos(a)-.52
    r=.68-abs(k)*.083
    oval((x,y,.06),(.38,r,r*.89),crust,-a)
    oval((x,y,.08),(.25,r+.015,r*.92),layer,-a)
    oval((x,y,.1),(.17,r+.01,r*.93),crust,-a)
for side in [-1,1]:
    oval((side*1.31,-.6,0),(.44,.13,.15),gold,side*1.05)
shot('croissant',168,168)
for obj in list(scene.objects):
    if obj.type=='MESH': obj.hide_render=True
cam.location=(0,-7,4)
point(cam,(0,0,.94))
cam.data.ortho_scale=3.02
turn('Baking cup',[(0,0),(.79,0),(1,1),(.96,1.1)],paper)
for k in range(32):
    a=k*math.tau/32
    line([(.8*math.cos(a),.8*math.sin(a),.03),(math.cos(a),math.sin(a),1.08)],crust,.048)
oval((0,0,1.17),(1.22,1.22,.61),crust)
for i in range(42):
    t=i*2.4
    r=math.sqrt(i/42)
    z=1.27+.47*math.sqrt(1-r*r)
    is_berry=i%5==2
    oval((r*math.cos(t),r*math.sin(t),z),(.16,.18,.145) if is_berry else (.3,.27,.175),
         berry if is_berry else (layer if i%3 else crust),t)
shot('muffin',168,168)
