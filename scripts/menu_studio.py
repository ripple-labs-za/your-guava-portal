"""Shared materials and primitives for the small Guava menu stills."""
from guava_studio import cam, material, turn, line, point, shot, scene, oval, math, bpy
from math import sin, cos, pi
from random import Random
from mathutils import Vector
import sys

scene.cycles.samples=16
scene.cycles.max_bounces=4
scene.render.image_settings.quality=96
scene.render.threads_mode='FIXED'
scene.render.threads=5
rng=Random(1)
def pigment(code,rough=.42,grain=0):
    rgb=[(int(code[j:j+2],16)/255)**2.2 for j in (0,2,4)]
    m=material(code,rgb,rough)
    if grain:
        nodes=m.node_tree.nodes
        noise=nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=grain
        noise.inputs['Detail'].default_value=4
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.43
        bump.inputs['Distance'].default_value=.046
        link=m.node_tree.links.new
        link(noise.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])
    return m

cream=pigment('ffedcc')
white=pigment('fffcf2',.25)
sand=pigment('edd7b4',.28)
berry=pigment('be2544')
poppy=pigment('e05041',.23)
leaf=pigment('539338')
lime=pigment('add348')
teal=pigment('267865',.23)
mint=pigment('96d6bc',.25)
blue=pigment('5395c0',.2)
sky=pigment('ace1ee',.19)
slate=pigment('253743',.22)
gold=pigment('fcac31')
mustard=pigment('fdca51')
mango=pigment('ff782b')
pink=pigment('f2949b',.3)
roast=pigment('442114')
coffee=pigment('773a22')
mocha=pigment('a75e39')
caramel=pigment('ce8650')
milk=pigment('e1ab6c')
bake=pigment('c46a22',.52,26)
bread=pigment('efae59',.6,38)
crumb=pigment('ffd595',.56,47)
choc=pigment('642f23',.5,22)
nut=pigment('ab572f',.56,19)
matcha=pigment('88af4a')
grape=pigment('493556')
rose=pigment('d35379')
tea=pigment('a7461c',.2)
ice=pigment('dbf3fa',.12)

def cube(x,y,z,w,h,d,c,r=.06,angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object
    o.dimensions=(w,h,d)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.z=angle
    o.data.materials.append(c)
    m=o.modifiers.new('Soft edge','BEVEL')
    m.width=min(r,d*.46,h*.46,w*.46)
    m.segments=5
    o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o

def disc(r,z,h,c,x=0,y=0):
    o=turn('Round',[(0,z),(r*.96,z),(r,z+.01),(r,z+h-.01),(r*.96,z+h),(0,z+h)],c)
    o.location=(x,y,0)
    return o

def ring(r,z,t,c,x=0,y=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=64,minor_segments=12,location=(x,y,z))
    o=bpy.context.object
    o.data.materials.append(c)
    for p in o.data.polygons:p.use_smooth=True
    return o

def swirl(c,z,r=.58,n=3.5,t=.044,x=0,y=0,rise=.01):
    pts=[]
    for k in range(55):
        u=k/54
        a=2*pi*u*n
        v=r*(1-u)
        pts.append((x+v*cos(a),y+v*sin(a),z+u*rise,1-u**5))
    line(pts,c,t)

def herb(x,y,z,s=.2):
    for i in range(3):
        a=i*2.28
        oval((x+.72*s*cos(a),y+.72*s*sin(a),z+.012*i),(s,.47*s,.044),leaf if i else lime,a)

def seeds(x,y,z,r,n,col=cream):
    for i in range(n):
        a=rng.random()*pi*2
        d=rng.random()**.5*r
        oval((x+d*cos(a),y+d*sin(a),z),(.052,.022,.017),col,a)

def finish(name,angle=48):
    # Fit the silhouette, including handles and the tips of straws, in an orthographic frame.
    cam.location=(2.2,-9,9.26*math.tan(math.radians(angle)))
    point(cam,(0,0,0))
    bpy.context.view_layer.update()
    inv=cam.matrix_world.inverted()
    objs=[o for o in scene.objects if o.type in ('MESH','CURVE')]
    points=[inv@(o.matrix_world@Vector(v)) for o in objs for v in o.bound_box]
    bounds=[(min(v[i] for v in points),max(v[i] for v in points)) for i in (0,1)]
    cam.data.ortho_scale=max(b-a for a,b in bounds)*1.085
    cam.location+=cam.rotation_euler.to_matrix()@Vector([sum(b)/2 for b in bounds]+[0])
    if '--' not in sys.argv or name in sys.argv[sys.argv.index('--')+1:]:
        shot(name,192,192)
    for o in objs:bpy.data.objects.remove(o,do_unlink=True)

def berries(x,y,z,r=.145):
    for i in range(4):
        oval((x+r*cos(i*2),y+r*sin(i*2),z+.04*i),(r,r,r),grape if i%2 else berry)
    herb(x+.1,y+.08,z+r+.08,.12)
