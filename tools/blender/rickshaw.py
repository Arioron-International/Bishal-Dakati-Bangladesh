"""Dhaka cycle rickshaw: tall folding hood, painted back board, tassels and plastic flowers.

Matches SPECS.rickshaw in src/physics/vehicle.ts: half extents (0.6, 0.35, 1.25),
wheel radius 0.34, front wheel at z=-1.1, rear wheels at x=+-0.58, z=0.75.
Ground sits at y=-0.89 in chassis-local space.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
GY = -0.89
R = 0.34
WY = GY + R  # wheel centre height

STEEL = mat("frame_paint", 0x1b3b6f, 0.45, 0.5)     # blue-painted frame
CHROME = mat("chrome", 0xd8dcde, 0.18, 1.0)
RUBBER = mat("rubber", 0x151515, 0.9)
BLACK = mat("steel_black", 0x1c1c1c, 0.55, 0.5)
WOOD = mat("wood", 0x7a5232, 0.8)
TIN = mat("tin_painted", 0xc8a227, 0.45, 0.6)
HOOD = mat("hood_vinyl", 0x1a1a1a, 0.35, 0.05)       # recoloured per rickshaw at runtime
HOOD_TRIM = mat("hood_trim", 0xd81b60, 0.4)
SEAT = mat("seat_vinyl", 0xb71c1c, 0.4)              # recoloured per rickshaw at runtime
ART = mat("rickshaw_art", 0xffffff, 0.6)             # replaced by the painted back board
SEQUIN = mat("sequin", 0xe0e0e0, 0.1, 1.0)
REFLECT = mat("reflector", 0xd50000, 0.2, emit=0.3)
FLOWER = [mat("flower_r", 0xff1744, 0.5), mat("flower_y", 0xffea00, 0.5), mat("flower_p", 0xe040fb, 0.5)]
TASSEL = [mat("tassel_y", 0xffd600, 0.6), mat("tassel_g", 0x00c853, 0.6), mat("tassel_r", 0xff3d00, 0.6),
          mat("tassel_b", 0x2979ff, 0.6)]
LEAF = mat("plastic_leaf", 0x2e7d32, 0.5)

parts = []
add = parts.append

# ---- bicycle front -----------------------------------------------------------------
HEAD_TOP = (0, GY + 1.1, -0.98)
HEAD_BOT = (0, GY + 0.86, -1.03)
for side in (-1, 1):
    add(pipe("fork", [(side * 0.05, WY, -1.1), (side * 0.045, GY + 0.62, -1.07), HEAD_BOT], 0.016, STEEL))
add(pipe("head_tube", [HEAD_BOT, HEAD_TOP], 0.024, STEEL))
add(pipe("stem", [HEAD_TOP, (0, GY + 1.22, -0.95)], 0.014, CHROME))
# wide, swept-back handlebar
bar = [(-0.34, GY + 1.2, -0.82), (-0.22, GY + 1.23, -0.92), (0, GY + 1.22, -0.95), (0.22, GY + 1.23, -0.92), (0.34, GY + 1.2, -0.82)]
add(pipe("handlebar", bar, 0.012, CHROME, smooth_pts=True))
for side in (-1, 1):
    add(cyl("grip", 0.02, 0.11, (side * 0.32, GY + 1.2, -0.84), "x", RUBBER, verts=10))
    # brake lever + small mirrors
    add(pipe("lever", [(side * 0.26, GY + 1.22, -0.88), (side * 0.3, GY + 1.2, -0.95)], 0.005, CHROME))
    add(pipe("mirror_rod", [(side * 0.2, GY + 1.23, -0.92), (side * 0.24, GY + 1.42, -0.93)], 0.005, CHROME))
    add(cyl("mirror", 0.045, 0.012, (side * 0.24, GY + 1.45, -0.93), "z", CHROME, verts=16))
# bell
add(cyl("bell", 0.03, 0.025, (-0.14, GY + 1.25, -0.93), "y", CHROME, verts=16, r2=0.012))
# plastic flowers tied to the handlebar
for i, x in enumerate((-0.12, 0.0, 0.12)):
    add(sphere("flower", 0.035, (x, GY + 1.28, -0.96), FLOWER[i % 3], scale=(1, 0.7, 1), segs=10))
    add(box("leaf", 0.06, 0.006, 0.03, (x + 0.03, GY + 1.26, -0.95), LEAF, rot=(0, 0.6, 0.3)))
# tassel strips hanging from the bar
for i in range(10):
    x = -0.3 + i * 0.065
    add(box("bar_tassel", 0.012, 0.16, 0.004, (x, GY + 1.1, -0.9), TASSEL[i % 4]))
# front mudguard and its painted flap
mg = []
for a in range(10, 200, 15):
    t = math.radians(a)
    y, z = WY + math.sin(t) * (R + 0.04), -1.1 + math.cos(t) * (R + 0.04)
    y2, z2 = WY + math.sin(t) * (R + 0.055), -1.1 + math.cos(t) * (R + 0.055)
    mg.append([(-0.05, y, z), (0.05, y, z), (0.05, y2, z2), (-0.05, y2, z2)])
add(loft("mudguard_f", mg, TIN))
add(box("nameplate", 0.16, 0.09, 0.005, (0, GY + 0.98, -1.07), ART))

# ---- main frame, saddle, drive train -------------------------------------------
SADDLE = (0, GY + 1.19, -0.55)
CRANK = (0, GY + 0.39, -0.55)
add(pipe("top_tube", [HEAD_TOP, (0, GY + 1.05, -0.58)], 0.02, STEEL))
add(pipe("down_tube", [HEAD_BOT, CRANK], 0.022, STEEL))
add(pipe("seat_tube", [CRANK, (0, GY + 1.12, -0.56)], 0.02, STEEL))
add(box("saddle", 0.2, 0.06, 0.28, SADDLE, mat("saddle_leather", 0x2b1a12, 0.6), bevel=0.025, segs=3))
for side in (-1, 1):
    add(pipe("saddle_spring", [(side * 0.06, GY + 1.12, -0.48), (side * 0.06, GY + 1.16, -0.46)], 0.008, CHROME))
# long chassis rails to the rear axle
for side in (-1, 1):
    add(pipe("rail", [CRANK, (side * 0.25, GY + 0.42, 0.1), (side * 0.45, GY + 0.45, 0.75)], 0.02, STEEL))
add(pipe("rear_axle", [(-0.6, WY, 0.75), (0.6, WY, 0.75)], 0.018, BLACK))
add(pipe("axle_stay", [(-0.45, GY + 0.45, 0.75), (-0.45, WY, 0.75)], 0.015, STEEL))
add(pipe("axle_stay2", [(0.45, GY + 0.45, 0.75), (0.45, WY, 0.75)], 0.015, STEEL))
# chainring, cranks, pedals, chain
add(torus("chainring", 0.1, 0.008, CRANK, "x", CHROME, major=28, minor=5))
add(cyl("chainring_plate", 0.08, 0.006, CRANK, "x", CHROME, verts=20))
for side, ang in ((-1, 0.9), (1, 0.9 + math.pi)):
    end = (side * 0.11, CRANK[1] + math.sin(ang) * 0.17, CRANK[2] + math.cos(ang) * 0.17)
    add(pipe("crank", [(side * 0.06, CRANK[1], CRANK[2]), end], 0.01, CHROME))
    add(box("pedal", 0.1, 0.02, 0.06, (end[0] + side * 0.05, end[1], end[2]), BLACK))
add(cyl("sprocket", 0.06, 0.008, (0.12, WY, 0.75), "x", CHROME, verts=18))
add(pipe("chain_top", [(0.03, CRANK[1] + 0.1, CRANK[2]), (0.12, WY + 0.06, 0.75)], 0.006, BLACK))
add(pipe("chain_bot", [(0.03, CRANK[1] - 0.1, CRANK[2]), (0.12, WY - 0.06, 0.75)], 0.006, BLACK))

# ---- passenger carriage ------------------------------------------------------------
BX = 0.5  # half width of the carriage (rear wheels sit at 0.58)
add(box("footboard", 2 * BX - 0.1, 0.03, 0.4, (0, GY + 0.62, 0.05), WOOD, bevel=0.01))
add(box("footboard_tin", 2 * BX - 0.12, 0.005, 0.38, (0, GY + 0.64, 0.05), TIN))
add(box("seat_box", 2 * BX, 0.42, 0.62, (0, GY + 0.86, 0.66), WOOD, bevel=0.015))
add(plane("seat_box_front_art", 2 * BX - 0.08, 0.34, (0, GY + 0.86, 0.344), ART, "-z"))
for side in (-1, 1):
    add(plane("seat_box_side_art", 0.56, 0.34, (side * (BX + 0.003), GY + 0.86, 0.66), ART, "+x" if side > 0 else "-x"))
# quilted seat cushion and backrest
add(box("cushion", 2 * BX - 0.02, 0.12, 0.58, (0, GY + 1.12, 0.66), SEAT, bevel=0.05, segs=3))
for i in range(6):
    add(sphere("quilt", 0.06, (-0.38 + i * 0.152, GY + 1.18, 0.66), SEAT, scale=(1.2, 0.35, 2.2), segs=10))
add(box("backrest", 2 * BX - 0.04, 0.5, 0.12, (0, GY + 1.45, 0.98), SEAT, bevel=0.05, segs=3, rot=(-0.18, 0, 0)))
for i in range(5):
    add(sphere("back_quilt", 0.06, (-0.36 + i * 0.18, GY + 1.45, 0.91), SEAT, scale=(1.3, 1.9, 0.4), segs=10))
# painted back board: the famous rickshaw art panel
add(box("back_board", 2 * BX, 0.5, 0.03, (0, GY + 0.85, 1.0), WOOD))
add(plane("back_art", 2 * BX - 0.06, 0.44, (0, GY + 0.85, 1.017), ART, "+z"))
for side in (-1, 1):
    add(cyl("reflector", 0.035, 0.01, (side * 0.4, GY + 0.66, 1.02), "z", REFLECT, verts=14))

# rear mudguards
for side in (-1, 1):
    rg = []
    for a in range(-10, 170, 15):
        t = math.radians(a)
        y, z = WY + math.sin(t) * (R + 0.04), 0.75 + math.cos(t) * (R + 0.04)
        y2, z2 = WY + math.sin(t) * (R + 0.055), 0.75 + math.cos(t) * (R + 0.055)
        x0, x1 = side * 0.54, side * 0.63
        rg.append([(x0, y, z), (x1, y, z), (x1, y2, z2), (x0, y2, z2)])
    add(loft("mudguard_r", rg, TIN))
    add(box("mudflap", 0.1, 0.22, 0.01, (side * 0.585, GY + 0.2, 0.75 + R + 0.02), mat("flap_red", 0xc62828, 0.6)))

# ---- the folding hood ---------------------------------------------------------------
PY, PZ, RR = GY + 1.25, 0.82, 0.78  # pivot (hinges on the seat sides) and hood radius
HX = BX + 0.04
A0, A1 = 20, 108  # sweep from the low back edge up and over to the front lip


def hp(x, a, r=RR):
    t = math.radians(a)
    return (x, PY + math.sin(t) * r, PZ + math.cos(t) * r)


steps = list(range(A0, A1 + 1, 4))
# top shell (thin curved slab)
add(loft("hood_top", [[hp(-HX, a), hp(HX, a), hp(HX, a, RR - 0.02), hp(-HX, a, RR - 0.02)] for a in steps], HOOD))
# flat side fans
for side in (-1, 1):
    x0, x1 = side * HX, side * (HX - 0.015)
    add(loft("hood_side", [[(x0, PY, PZ), hp(x0, a), hp(x1, a), (x1, PY, PZ)] for a in steps], HOOD))
# bows (ribs) showing through the vinyl, and chrome hinge bosses
for a in (40, 64, 88):
    add(pipe("bow", [hp(-HX - 0.006, a), hp(HX + 0.006, a)], 0.012, HOOD))
    for side in (-1, 1):
        add(pipe("bow_side", [(side * (HX + 0.008), PY, PZ), hp(side * (HX + 0.008), a)], 0.01, BLACK))
for side in (-1, 1):
    add(cyl("hinge", 0.05, 0.03, (side * (HX + 0.02), PY, PZ), "x", CHROME, verts=16))
    add(pipe("hood_stay", [(side * (HX + 0.02), PY, PZ), (side * (BX + 0.02), GY + 1.05, 0.38)], 0.012, CHROME))
# decorated front band with sequins and a tassel fringe
front = [hp(x, A1, RR + 0.005) for x in [-HX + i * (2 * HX) / 20 for i in range(21)]]
add(box("hood_band", 2 * HX + 0.02, 0.09, 0.03, (0, front[0][1] - 0.03, front[0][2] - 0.01), HOOD_TRIM, rot=(0.0, 0, 0)))
for i, p in enumerate(front):
    add(cyl("sequin", 0.014, 0.006, (p[0], p[1] - 0.03, p[2] - 0.03), "z", SEQUIN, verts=10))
    add(box("fringe", 0.03, 0.13, 0.004, (p[0], p[1] - 0.14, p[2] - 0.02), TASSEL[i % 4]))
# side trim along the hood edge
for side in (-1, 1):
    add(pipe("hood_edge", [hp(side * (HX + 0.004), a, RR + 0.004) for a in steps], 0.012, HOOD_TRIM, smooth_pts=True))
# painted panel on the hood's back
add(plane("hood_back_art", 0.5, 0.26, hp(0, 30, RR + 0.01), ART, "+z"))

body = join("body", parts)
# puller anchor: the "pedal" pose puts hips 0.71 m above this point, on the saddle
meta(body, seat=[0.0, SADDLE[1] + 0.04 - 0.71, -0.55], exit=[-1.1, 0.0, -0.5], pose="pedal")

# ---- spoked wheel template (origin at hub, axle along x) ---------------------------
w = [torus("tyre", R - 0.022, 0.022, (0, 0, 0), "x", RUBBER, major=40, minor=8),
     torus("rim", R - 0.045, 0.01, (0, 0, 0), "x", CHROME, major=40, minor=6),
     cyl("hub", 0.03, 0.09, (0, 0, 0), "x", CHROME, verts=14)]
for i in range(32):
    a = 2 * math.pi * i / 32
    side = 0.035 if i % 2 else -0.035
    w.append(pipe("spoke", [(side, math.sin(a + 0.15) * 0.028, math.cos(a + 0.15) * 0.028),
                            (0, math.sin(a) * (R - 0.05), math.cos(a) * (R - 0.05))], 0.0022, CHROME, res=4))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
