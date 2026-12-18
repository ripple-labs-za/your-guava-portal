# Render the Guava counter collection from Blender, using the existing café studio.
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from guava_studio import bpy, math, scene, cam, point, material, line, oval, out, shot

(out / 'studio').mkdir(exist_ok=True)
scene.render.threads_mode = 'FIXED'
scene.render.threads = 3
scene.cycles.samples = 36
scene.world.color = (.31, .29, .28)
pi = math.pi
coral = material('Hibiscus lacquer', (.82, .054, .093), .23)
mint = material('Celadon', (.126, .55, .375), .24)
cream = material('Bone china', (.97, .86, .69))
dark = material('Espresso', (.022, .014, .018), .31)
chrome = material('Brushed steel', (.62, .65, .7), .18)
gold = material('Brass', (.83, .45, .17), .24)
for m in [chrome, gold]:
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .93
foam = material('Crema', (.44, .141, .045), .4)


def finish(obj, mat, bevel):
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Soft edge', 'BEVEL')
        mod.width = bevel
        mod.segments = 6
        obj.modifiers.new('Smooth face', 'WEIGHTED_NORMAL')
    return obj


def box(loc, size, mat, bevel=.04):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel)


def disc(x, y, z, r, h, mat, horizontal=False, bevel=.016):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=r, depth=h,
                                      location=(x, y, z), rotation=(pi/2 if horizontal else 0, 0, 0))
    return finish(bpy.context.object, mat, bevel)


def band(x, y, z, r, width, mat, horizontal=False):
    bpy.ops.mesh.primitive_torus_add(major_segments=80, location=(x, y, z),
                                   rotation=(pi/2 if horizontal else 0, 0, 0),
                                   major_radius=r, minor_radius=width)
    obj = bpy.context.object
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True


def cup(x, y, z, mat, upside=False):
    bpy.ops.mesh.primitive_cone_add(vertices=80, radius1=.265 if upside else .178,
                                   radius2=.178 if upside else .265, depth=.34, location=(x, y, z+.17))
    finish(bpy.context.object, mat, .054)
    band(x, y, z+.032 if upside else z+.324, .241, .025, cream)
    band(x, y, z+.34 if upside else z, .14, .015, mat)
    band(x+.257, y, z+.17, .091, .032, mat, True)
    if not upside:
        disc(x, y, z+.34, .219, .012, foam)


def machine():
    for x in [-1.13, 1.13]:
        for y in [-.79, .79]:
            disc(x, y, .105, .18, .21, dark)
            disc(x, y, .149, .187, .065, gold)
    box((0, -.06, .34), (2.83, 2.36, .36), coral, .155)
    box((0, -.57, .519), (2.57, 1.18, .066), chrome, .038)
    for i in range(-13, 14):
        box((i*.09, -.59, .553), (.043, .96, .009), dark)
    box((0, .49, 1.67), (2.83, 1.3, 2.95), coral, .24)
    box((0, -.16, 1.28), (2.45, .12, 1.59), chrome)
    box((0, .02, 2.55), (2.87, 2.24, 1.38), coral, .28)
    box((0, -.15, 1.898), (2.66, 1.81, .112), gold, .052)
    box((0, .02, 3.221), (2.52, 1.91, .109), chrome, .052)
    for side in [-1, 1]:
        line([(side*1.16, -.64, 3.26), (side*1.16, -.63, 3.53),
              (side*1.16, .72, 3.53), (side*1.16, .74, 3.26)], gold, .032)
        for i in range(7):
            box((1.435*side, .16+i*.077, 2.56), (.011, .032, .44), dark)
    for i in range(3):
        cup(-.84+.695*i, .06, 3.276, [cream, mint, cream][i], True)
    disc(0, -1.112, 2.594, .381, .13, gold, True)
    disc(0, -1.186, 2.594, .329, .035, cream, True)
    band(0, -1.21, 2.594, .34, .018, chrome, True)
    for i in range(-8, 9):
        a = i*pi/11
        mark = box((.266*math.sin(a), -1.209, 2.594+.266*math.cos(a)),
                   (.013, .01, .072 if i%2 == 0 else .036), coral if i > 4 else dark)
        mark.rotation_euler.y = a
    line([(0, -1.231, 2.594), (.134, -1.231, 2.765, .36)], coral, .02)
    disc(0, -1.24, 2.594, .04, .024, dark, True)
    for x in [-.89, .89]:
        disc(x, -1.11, 2.59, .23, .09, chrome, True)
        disc(x, -1.22, 2.59, .185, .22, dark, True, .04)
        disc(x, -1.331, 2.59, .132, .012, gold, True)
        box((x, -1.342, 2.659), (.016, .009, .086), cream)
    for x in [-.47, .47]:
        disc(x, -1.11, 2.28, .045, .026, mint, True)
    for r, z, h, m in [(.42, 1.8, .123, chrome), (.37, 1.7, .125, dark),
                       (.38, 1.609, .122, chrome), (.32, 1.515, .09, gold), (.062, 1.42, .16, chrome)]:
        disc(-.219, -.68, z, r, h, m)
    line([(-.219, -.68, 1.62), (-.48, -1.258, 1.62)], chrome, .072)
    line([(-.48, -1.218, 1.62, .74), (-.828, -1.99, 1.62)], dark, .108)
    oval((-.828, -1.99, 1.62), (.108, .108, .108), dark)
    line([(.943, -.61, 1.86), (.95, -.64, 1.38), (1.207, -.779, 1.13),
          (1.319, -1.16, .873)], chrome, .044)
    line([(1.314, -1.154, .877), (1.34, -1.24, .81)], dark, .061)
    disc(-.218, -.707, .584, .419, .057, cream)
    cup(-.218, -.707, .618, mint)


def render(name, target, location, scale, width, height):
    cam.location = location
    cam.data.ortho_scale = scale
    point(cam, target)
    shot('studio/'+name, width, height)
    for obj in list(scene.objects):
        if obj.type not in ('LIGHT', 'CAMERA'):
            bpy.data.objects.remove(obj, do_unlink=True)


if __name__ == '__main__':
    machine()
    render('espresso', (0, 0, 1.85), (4, -8, 5), 4.92, 1024, 1024)
