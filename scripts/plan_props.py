# Blender props for prep and supplier drafts, made to read at small sizes.
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from counter import (bpy, math, material, box, disc, band, line, oval, render, mint, cream,
                     dark, chrome, gold, coral, pi)
from stationery import ink, pine, paper

ochre = material('Pencil', (1, .49, .035), .24)
oak = material('Oak', (.58, .27, .095), .41)


def list_board():
    box((0, 0, 1.89), (2.7, .25, 3.58), mint, .11)
    box((0, -.148, 1.868), (2.32, .105, 3.15), paper, .05)
    box((0, -.236, 3.32), (1.278, .158, .375), gold, .078)
    box((0, -.23, 3.586), (.692, .165, .413), gold, .077)
    disc(0, -.23, 3.792, .347, .169, gold, True)
    disc(0, -.325, 3.872, .129, .039, dark, True)
    for i, w in enumerate([1.13, 1.31, .86, .95]):
        z = 2.724-.585*i
        if i < 2:
            line([(-.949, -.255, z), (-.816, -.255, z-.125), (-.585, -.255, z+.136)], pine, .047)
        else:
            band(-.785, -.242, z, .146, .028, oak, True)
        box((-.375+w/2, -.21, z), (w, .047, .089), ink)
    # Yellow lacquer pencil, ferrule, eraser and sharpened tip.
    def along(t):
        return (1.035+.503*t, -.502, 1.738+.864*t)
    line([along(-1.21), along(1.25)], ochre, .148)
    line([along(1.248), along(1.39)], chrome, .158)
    line([along(1.39), along(1.58)], coral, .145)
    line([(*along(-1.21), 1), (*along(-1.532), .31)], oak, .148)
    line([(*along(-1.532), 1), (*along(-1.668), .04)], dark, .046)


def crate():
    for x, y, m in [(-.81, .42, cream), (.03, .42, mint), (.86, .42, cream), (-.52, -.42, mint), (.5, -.42, cream)]:
        disc(x, y, 1.38, .396, 2.04, m, bevel=.125)
        oval((x, y, 2.221), (.39, .39, .348), m)
        disc(x, y, 2.56, .227, .441, m, bevel=.068)
        disc(x, y, 2.832, .249, .167, coral if m == cream else pine, bevel=.041)
        band(x, y, 2.685, .222, .021, gold)
        disc(x, y, 1.88, .405, .509, paper)
    box((0, 0, .136), (3.123, 2.119, .239), oak)
    for i in range(3):
        z = .429+.445*i
        for sign in [-1, 1]:
            box((0, sign*1.045, z), (3.169, .128, .387), oak)
            box((sign*1.514, 0, z), (.137, 2.01, .387), oak)
            for x in [-1.342, 1.342]:
                disc(x, sign*1.114, z, .043, .025, gold, True)
    for x in [-1.33, 1.33]:
        box((x, 0, .84), (.212, 1.892, 1.34), oak)
    box((0, -1.131, .86), (1.43, .06, .623), paper)
    for i in range(12):
        box((-.544+.098*i, -1.17, .86), (.063 if i%2 else .038, .016, .359), ink)


if __name__ == '__main__':
    list_board()
    render('prep', (.122, 0, 2.109), (-4, -10, 5.26), 4.81, 620, 620)
    crate()
    render('order', (0, 0, 1.4), (4.6, -9, 6.3), 4.61, 620, 620)
