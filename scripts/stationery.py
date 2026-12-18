# Second set of Guava illustrations. Run in Blender with --python scripts/stationery.py
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from counter import (bpy, math, material, box, disc, band, line, oval, render, mint, cream,
                     dark, chrome, gold, coral, pi)

paper = material('Uncoated stock', (.97, .91, .81), .63)
ink = material('Thermal print', (.1, .082, .092), .56)
pine = material('Enamel', (.01, .127, .082), .28)


def printer():
    box((0, 0, .34), (3, 2.35, .61), pine, .27)
    box((0, 0, 1.016), (3.02, 2.36, 1.41), mint, .29)
    box((0, -.058, 1.715), (2.526, .28, .059), dark, .028)
    for i in range(3):
        disc(.947-i*.159, -.659, 1.723, .043, .023, [cream, pine, coral][i])
    box((-.75, -.65, 1.722), (.57, .237, .027), pine)
    box((-.75, -.65, 1.744), (.47, .173, .067), cream)
    box((0, -1.18, .97), (2.29, .05, .24), pine)
    box((0, -1.209, .99), (2.05, .015, .058), dark)
    # Continuous paper with a rolled-back cut edge.
    steps = 96
    verts, faces = [], []
    for i in range(steps+1):
        a = 1.75*i/steps
        for x in [-1.06, 1.06]:
            verts.append((x, -.055+1.8*(1-math.cos(a)), 1.7+1.8*math.sin(a)))
        if i:
            faces.append((2*i-2, 2*i-1, 2*i+1, 2*i))
    mesh = bpy.data.meshes.new('Roll')
    mesh.from_pydata(verts, [], faces)
    roll = bpy.data.objects.new('Paper', mesh)
    bpy.context.scene.collection.objects.link(roll)
    mesh.materials.append(paper)
    roll.modifiers.new('Stock', 'SOLIDIFY').thickness = .018
    for poly in mesh.polygons:
        poly.use_smooth = True

    def stroke(x, a, w, h, m):
        obj = box((x, -.055+1.84*(1-math.cos(a))-.04, 1.7+1.84*math.sin(a)), (w, .014, h), m, .004)
        obj.rotation_euler.x = -a
    for i in range(26):
        stroke(-.741+.059*i, .184, .036 if i%3 else .016, .21, ink)
    stroke(0, .325, 1.7, .019, ink)
    for i, w in enumerate([.79, .47, .936, .59, .82]):
        a = .424+i*.104
        stroke(-.84+w/2, a, w, .056, ink)
        stroke(.647, a, .385, .056, ink)
    stroke(0, .95, 1.7, .021, ink)
    stroke(0, 1.109, 1.1, .133, coral)


def leaf(x, y, z, length, sign):
    verts, faces, mid = [], [], []
    for i in range(25):
        t = i/24
        span = .38*math.sin(t*pi)**.82
        pos = (x+length*t*sign, y+.043*math.sin(pi*t), z+.4*t+.23*math.sin(pi*t))
        mid.append(pos)
        for j in range(-4, 5):
            verts.append((pos[0], pos[1]+span*(.18*abs(j/4)-.36*j/4), pos[2]+span*j/4))
            u = len(verts)-1
            if j > -4 and i:
                faces.append((u-10, u-9, u, u-1))
    mesh = bpy.data.meshes.new('Leaf')
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new('Leaf', mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(mint)
    obj.modifiers.new('Flesh', 'SOLIDIFY').thickness = .068
    obj.modifiers.new('Smooth', 'SUBSURF').render_levels = 2
    line([(a, b-.053, c, 1-i/25) for i, (a, b, c) in enumerate(mid)], pine, .028)


def conversation():
    oval((0, 0, 1.42), (1.67, .91, 1.269), coral)
    line([(-.444, 0, .94, 1), (-.79, 0, .46, .693), (-1.289, 0, .032, .019)], coral, .536)
    for x in [-.578, 0, .578]:
        oval((x, -.907+.171*x*x, 1.522), (.168, .108, .168), cream)
    line([(.14, 0, 2.52), (.33, 0, 2.93), (.5, 0, 3.095)], gold, .065)
    leaf(.25, 0, 2.747, 1.187, 1)
    leaf(.213, .08, 2.666, .883, -1)


if __name__ == '__main__':
    printer()
    render('sales', (0, 0, 1.94), (3.3, -8, 5.35), 4.96, 720, 720)
    conversation()
    render('conversation', (0, 0, 1.77), (-2.7, -10, 3.62), 4.13, 600, 600)
