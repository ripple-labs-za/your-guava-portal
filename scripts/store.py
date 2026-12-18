# Blender shopfront and till models. Run after counter.py, in a fresh scene.
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from counter import (bpy, math, material, box, disc, band, line, oval, render, mint, cream,
                     dark, chrome, gold, coral, pi)
from stationery import ink, pine, paper
from plan_props import ochre, oak

glass = material('Smoked glass', (.025, .068, .086), .13)
roof = material('Roof', (.27, .026, .06), .4)


def boutique():
    box((0, 0, .14), (4.4, 3.02, .271), pine, .118)
    box((0, .25, 1.59), (3.86, 2.115, 2.81), cream, .112)
    box((0, .25, 3.039), (4.052, 2.246, .24), oak, .1)
    box((0, .25, 3.172), (4.173, 2.408, .239), coral, .094)
    for sign in [-1, 1]:
        box((sign*1.923, .22, 1.646), (.09, 1.364, 1.48), mint)
        box((sign*1.98, .22, 1.646), (.034, 1.185, 1.303), glass)
        box((sign*2.01, .22, 1.646), (.033, .058, 1.315), mint)
    box((-.562, -.846, 1.35), (2.236, .13, 1.461), pine)
    box((-.562, -.932, 1.35), (2.041, .052, 1.271), glass)
    for x in [-.955, -.169]:
        box((x, -.982, 1.35), (.062, .06, 1.291), mint)
    box((-.562, -1.003, .674), (2.405, .44, .136), oak)
    box((1.126, -.876, 1.2), (.95, .129, 1.838), pine)
    box((1.126, -.951, 1.238), (.803, .079, 1.766), mint)
    box((1.126, -.998, 1.49), (.641, .06, .885), glass)
    box((1.126, -1.023, .672), (.632, .05, .439), pine)
    oval((.864, -1.109, .985), (.082, .085, .082), gold)
    box((1.126, -1.103, .271), (1.167, .65, .128), oak)
    for i in range(-5, 6):
        mat = coral if not i%2 else paper
        x = i*.361
        box((x, -1.13, 2.481), (.371, 1.116, .168), mat, .046).rotation_euler.x = .48
        box((x, -1.597, 2.124), (.366, .134, .346), mat, .056)
        disc(x, -1.597, 1.966, .179, .129, mat, True, .036)
    disc(0, -.886, 3.164, .516, .185, gold, True, .049)
    disc(0, -.987, 3.164, .458, .063, pine, True)
    oval((0, -1.027, 3.164), (.204, .065, .296), cream)
    line([(-.035, -1.096, 2.927), (.044, -1.103, 3.13), (-.052, -1.101, 3.413)], oak, .029)
    for i in range(3):
        x = -1.631+.337*i
        disc(x, -1.185, .46, .149, .355, coral, False, .04)
        for j in [-1, 0, 1]:
            obj = oval((x+.072*j, -1.21, .787), (.102, .103, .255), pine if j else mint)
            obj.rotation_euler.y = .71*j


def reader():
    box((0, .02, 1.867), (2.475, .846, 3.729), pine, .28)
    box((0, -.16, 1.972), (2.506, .696, 3.724), mint, .229)
    box((0, -.517, 2.598), (2.137, .109, 1.969), dark, .05)
    box((0, -.576, 2.598), (1.917, .052, 1.741), glass, .02)
    band(0, -.618, 2.596, .569, .047, mint, True)
    line([(-.342, -.623, 2.621), (-.095, -.623, 2.399), (.333, -.623, 2.859)], cream, .069)
    for i in range(-1, 2):
        for j in range(3):
            mat = [coral, ochre, pine][i+1] if j == 0 else paper
            box((i*.702, -.534, .538+.38*j), (.58, .175, .283), mat, .077)
    box((0, -.122, 3.833), (1.969, .116, .021), dark)
    box((0, -.122, 4.302), (1.789, .077, 1.37), coral, .038)
    box((0, -.171, 4.636), (1.788, .025, .236), roof)
    box((-.51, -.182, 4.198), (.418, .029, .306), gold)


if __name__ == '__main__':
    boutique()
    render('store', (0, -.096, 1.68), (4.48, -10, 5.69), 5.94, 850, 740)
    reader()
    render('payment', (0, -.091, 2.5), (-5.5, -10, 5.47), 5.796, 534, 534)
