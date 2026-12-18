"""Shared Blender studio, lighting and ceramic modelling tools."""
import math
from pathlib import Path
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parents[1] / 'public' / 'art'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.max_bounces = 5
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 94
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.46, .43, .41)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

def material(name, rgb, rough=.25):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = rough
    return m

def turn(name, profile, mat):
    n = 128
    verts = [(r*math.cos(i*math.tau/n),r*math.sin(i*math.tau/n),z)
             for r,z in profile for i in range(n)]
    faces = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i)
             for j in range(len(profile)-1) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = True
    smooth = obj.modifiers.new('Wheel thrown', 'SUBSURF')
    smooth.render_levels = 2
    return obj

def line(points, mat, width, closed=False):
    path = bpy.data.curves.new('Pour','CURVE')
    path.dimensions='3D'
    path.bevel_depth=width
    path.bevel_resolution=5
    curve=path.splines.new('BEZIER')
    curve.bezier_points.add(len(points)-1)
    for point, pos in zip(curve.bezier_points,points):
        point.co = pos[:3]
        point.radius = pos[3] if len(pos)>3 else 1.
        point.handle_left_type=point.handle_right_type='AUTO'
    curve.use_cyclic_u = closed
    obj=bpy.data.objects.new('Pour',path)
    scene.collection.objects.link(obj)
    path.materials.append(mat)
    return obj

def point(obj, pos):
    obj.rotation_euler=(Vector(pos)-obj.location).to_track_quat('-Z','Y').to_euler()

for pos,size,power in [((-4,-3,6),4,490),((4,3,4),3,310),((2,-5,2),3,85)]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    lamp=bpy.context.object
    lamp.data.energy=power
    lamp.data.size=size
    point(lamp,(0,0,.6))
bpy.ops.object.camera_add(location=(1,-7,6.8))
scene.camera=cam=bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=3.96
point(cam,(0,0,.46))
def shot(name, width, height):
    scene.render.resolution_x=width
    scene.render.resolution_y=height
    scene.render.filepath=str(out/(name+'.webp'))
    bpy.ops.render.render(write_still=True)

def oval(position, scale, surface, angle=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36,ring_count=18,location=position)
    obj=bpy.context.object
    obj.scale=scale
    obj.rotation_euler.z=angle
    obj.data.materials.append(surface)
    for face in obj.data.polygons:
        face.use_smooth=True
    return obj
