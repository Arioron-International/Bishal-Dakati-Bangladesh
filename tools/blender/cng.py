"""Dhaka CNG auto-rickshaw (three-wheeler), with the steel-cage doors Dhaka added for safety.

Matches SPECS.cng in src/physics/vehicle.ts: half extents (0.68, 0.45, 1.35),
wheel radius 0.27, front wheel at z=-1.05, rear wheels at x=+-0.6, z=0.85.
Ground sits at y=-0.92 in chassis-local space.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
GY = -0.92  # ground
R = 0.27

# ---- materials -------------------------------------------------------------
GREEN = mat("cng_green", 0x1d8a3c, 0.38, 0.15)
GREEN_D = mat("cng_green_dark", 0x14622b, 0.5, 0.1)
CANVAS = mat("canvas", 0x1f5d2f, 0.85)
STEEL = mat("steel_black", 0x1c1c1c, 0.55, 0.6)
CHROME = mat("chrome", 0xd8dcde, 0.18, 1.0)
RUBBER = mat("rubber", 0x141414, 0.92)
GLASS = mat("glass", 0x223038, 0.05, 0.3, alpha=0.35)
VINYL = mat("vinyl_black", 0x1a1a1a, 0.45)
VINYL_R = mat("vinyl_maroon", 0x5a1a1a, 0.5)
STRIPE = mat("stripe_yellow", 0xf2c21b, 0.45)
WHITE = mat("paint_white", 0xeeeeee, 0.45)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.4)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
METER = mat("meter_grey", 0x606468, 0.5, 0.3)
RUST = mat("rust", 0x6b4a33, 0.9, 0.2)

parts = []
add = parts.append


def rrect(w, y0, y1, r, z, n=4):
    """Rounded-rectangle ring (game coords) in the plane z, from y0 to y1."""
    pts = []
    cx = [(w / 2 - r, y1 - r, 0), (-w / 2 + r, y1 - r, 90), (-w / 2 + r, y0 + r, 180), (w / 2 - r, y0 + r, 270)]
    for x, y, a0 in cx:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((x + math.cos(a) * r, y + math.sin(a) * r, z))
    return pts


# ---- lower tub (passenger + engine bay) -------------------------------------
tub = [rrect(1.18, GY + 0.30, GY + 0.74, 0.08, z) for z in (-0.62, -0.5)]
tub += [rrect(1.30, GY + 0.26, GY + 0.76, 0.1, z) for z in (-0.3, 1.05)]
tub += [rrect(1.26, GY + 0.30, GY + 0.74, 0.12, 1.28), rrect(1.16, GY + 0.36, GY + 0.70, 0.12, 1.34)]
add(loft("tub", tub, GREEN))

# yellow-white livery stripe along the tub
for side in (-1, 1):
    add(box("stripe", 0.012, 0.05, 1.55, (side * 0.652, GY + 0.62, 0.45), STRIPE))
    add(box("stripe2", 0.012, 0.018, 1.55, (side * 0.652, GY + 0.56, 0.45), WHITE))

# rear wheel housings (dark arches bulging from the tub)
for side in (-1, 1):
    arch = [(side * 0.6, GY + R + math.sin(math.radians(a)) * (R + 0.06), 0.85 + math.cos(math.radians(a)) * (R + 0.06))
            for a in range(0, 181, 15)]
    add(pipe("arch", [(side * 0.66, y, z) for (_, y, z) in arch], 0.03, GREEN_D, smooth_pts=True))
    add(box("housing", 0.2, 0.06, 0.7, (side * 0.58, GY + R + 0.33, 0.85), GREEN_D))
    add(box("mudflap", 0.22, 0.2, 0.01, (side * 0.6, GY + 0.16, 1.18), RUBBER))

# floor + footwell
add(box("floor", 1.2, 0.03, 1.8, (0, GY + 0.33, 0.25), RUST))

# ---- front nose cowl ---------------------------------------------------------
nose = [
    rrect(0.56, GY + 0.42, GY + 0.95, 0.16, -1.36, 5),
    rrect(0.78, GY + 0.36, GY + 1.08, 0.18, -1.30, 5),
    rrect(0.98, GY + 0.33, GY + 1.14, 0.18, -1.16, 5),
    rrect(1.12, GY + 0.32, GY + 1.16, 0.16, -0.95, 5),
    rrect(1.18, GY + 0.31, GY + 1.12, 0.12, -0.70, 5),
]
add(loft("nose", nose, GREEN))
# dash shelf where the windscreen sits
add(box("dash", 1.1, 0.05, 0.3, (0, GY + 1.15, -0.95), GREEN_D, bevel=0.015))

# front mudguard hugging the front wheel
mg = []
for a in range(-20, 200, 12):
    t = math.radians(a)
    y, z = GY + R + math.sin(t) * (R + 0.05), -1.05 + math.cos(t) * (R + 0.05)
    mg.append([(-0.12, y, z), (0.12, y, z), (0.12, y + 0.025 * math.sin(t), z + 0.025 * math.cos(t)),
               (-0.12, y + 0.025 * math.sin(t), z + 0.025 * math.cos(t))])
add(loft("mudguard", mg, GREEN_D))
add(pipe("fork_l", [(-0.1, GY + R, -1.05), (-0.1, GY + 0.75, -1.12)], 0.022, CHROME))
add(pipe("fork_r", [(0.1, GY + R, -1.05), (0.1, GY + 0.75, -1.12)], 0.022, CHROME))

# headlight pod, indicators, horn, number plate
add(cyl("head_housing", 0.11, 0.1, (0, GY + 0.86, -1.36), "z", CHROME, verts=28, bevel=0.01))
add(cyl("head_lens", 0.088, 0.02, (0, GY + 0.86, -1.42), "z", HEAD, verts=28))
for side in (-1, 1):
    add(box("indicator", 0.08, 0.05, 0.05, (side * 0.34, GY + 0.92, -1.26), AMBER, bevel=0.012))
add(cyl("horn", 0.045, 0.08, (0.18, GY + 0.62, -1.34), "z", CHROME, r2=0.02, verts=16))
add(box("plate_f", 0.36, 0.14, 0.012, (0, GY + 0.55, -1.38), PLATE))
add(box("plate_f_frame", 0.39, 0.17, 0.008, (0, GY + 0.55, -1.374), STEEL))

# ---- windscreen ----------------------------------------------------------------
wy0, wy1 = GY + 1.17, GY + 1.62
add(plane("windscreen", 0.98, wy1 - wy0, (0, (wy0 + wy1) / 2, -0.98), GLASS, "-z"))
frame = [(-0.5, wy0, -0.98), (-0.5, wy1, -0.98), (0.5, wy1, -0.98), (0.5, wy0, -0.98)]
add(pipe("ws_frame", frame + [frame[0]], 0.018, STEEL))
add(pipe("wiper", [(0.1, wy0 + 0.02, -1.0), (-0.25, wy0 + 0.32, -1.0)], 0.006, STEEL))

# ---- roof canopy ---------------------------------------------------------------
TOP = GY + 1.76
roof = [rrect(1.32, TOP - 0.07, TOP, 0.03, z) for z in (-1.04, 1.22)]
add(loft("roof", [rrect(1.26, TOP - 0.06, TOP - 0.01, 0.025, -1.1)] + roof, CANVAS))
add(box("roof_lip", 1.36, 0.03, 0.03, (0, TOP - 0.07, -1.05), STEEL))
# canvas sags between the roof bows
for z in (-0.6, -0.05, 0.5, 1.05):
    add(pipe("roof_bow", [(-0.66, TOP - 0.06, z), (0, TOP + 0.015, z), (0.66, TOP - 0.06, z)], 0.012, CANVAS, smooth_pts=True))
# rear canvas wall with a small window
add(box("back_wall", 1.28, TOP - (GY + 0.76) - 0.07, 0.03, (0, (TOP + GY + 0.76) / 2 - 0.03, 1.24), CANVAS))
add(box("back_window", 0.5, 0.2, 0.01, (0, TOP - 0.3, 1.257), GLASS))
add(pipe("back_window_frame", [(-0.26, TOP - 0.4, 1.26), (-0.26, TOP - 0.2, 1.26), (0.26, TOP - 0.2, 1.26), (0.26, TOP - 0.4, 1.26), (-0.26, TOP - 0.4, 1.26)], 0.008, STEEL))

# pillars
for side in (-1, 1):
    add(pipe("pillar_f", [(side * 0.52, GY + 1.15, -0.96), (side * 0.64, TOP - 0.06, -1.0)], 0.02, STEEL))
    add(pipe("pillar_r", [(side * 0.64, GY + 0.76, 1.2), (side * 0.64, TOP - 0.06, 1.2)], 0.02, STEEL))

# ---- the steel cage (grill doors) -------------------------------------------------
CY0, CY1 = GY + 0.78, TOP - 0.1
for side in (-1, 1):
    x = side * 0.655
    for (z0, z1) in ((-0.88, 0.1), (0.14, 1.16)):
        add(pipe("cage_frame", [(x, CY0, z0), (x, CY1, z0), (x, CY1, z1), (x, CY0, z1), (x, CY0, z0)], 0.014, STEEL))
        n = int((z1 - z0) / 0.085)
        for i in range(1, n):
            z = z0 + (z1 - z0) * i / n
            add(box("cage_bar", 0.012, CY1 - CY0, 0.012, (x, (CY0 + CY1) / 2, z), STEEL))
        for y in (CY0 + 0.3, CY0 + 0.6):
            add(box("cage_rail", 0.014, 0.014, z1 - z0, (x, y, (z0 + z1) / 2), STEEL))
    # hinges and the famous padlock latch
    for y in (CY0 + 0.08, CY1 - 0.08):
        add(cyl("hinge", 0.018, 0.06, (x, y, 1.16), "y", CHROME, verts=10))
    add(box("latch", 0.03, 0.05, 0.08, (x + side * 0.01, CY0 + 0.45, 0.16), CHROME))
    add(box("padlock", 0.035, 0.06, 0.045, (x + side * 0.03, CY0 + 0.38, 0.16), mat("brass", 0xb08d3c, 0.35, 0.9), bevel=0.008))

# ---- interior --------------------------------------------------------------------
# driver seat on the engine tunnel
add(box("drv_seat", 0.42, 0.1, 0.36, (0, GY + 0.86, -0.5), VINYL, bevel=0.04, segs=3))
add(box("drv_seat_base", 0.3, 0.12, 0.3, (0, GY + 0.75, -0.5), STEEL))
add(box("drv_back", 0.5, 0.32, 0.06, (0, GY + 1.1, -0.28), VINYL, bevel=0.03, segs=3))
# handlebar + grips + speedo
add(pipe("handlebar", [(-0.32, GY + 1.12, -0.82), (-0.18, GY + 1.17, -0.88), (0.18, GY + 1.17, -0.88), (0.32, GY + 1.12, -0.82)], 0.014, CHROME, smooth_pts=True))
add(pipe("steer_col", [(0, GY + 1.17, -0.88), (0, GY + 0.75, -1.1)], 0.024, STEEL))
for side in (-1, 1):
    add(cyl("grip", 0.022, 0.12, (side * 0.3, GY + 1.12, -0.83), "x", RUBBER, verts=10))
add(cyl("speedo", 0.06, 0.04, (0, GY + 1.2, -0.9), "z", METER, verts=18))
# fare meter box (installed, famously never used)
add(box("fare_meter", 0.16, 0.1, 0.08, (0.32, GY + 1.25, -0.9), METER, bevel=0.01))
add(box("fare_meter_lcd", 0.11, 0.035, 0.005, (0.32, GY + 1.26, -0.945), mat("lcd", 0x2b3d1c, 0.2, emit=0.2)))
# passenger bench and backrest
add(box("bench", 1.14, 0.14, 0.48, (0, GY + 0.84, 0.82), VINYL_R, bevel=0.05, segs=3))
add(box("bench_back", 1.14, 0.42, 0.1, (0, GY + 1.17, 1.12), VINYL_R, bevel=0.04, segs=3))
add(box("engine_cover", 1.0, 0.36, 0.5, (0, GY + 0.58, 0.82), STEEL, bevel=0.02))
# grab rail behind the driver
add(pipe("grab_rail", [(-0.5, GY + 1.3, -0.25), (0.5, GY + 1.3, -0.25)], 0.014, CHROME))

# mirrors on stalks
for side in (-1, 1):
    add(pipe("mirror_stalk", [(side * 0.55, GY + 1.3, -0.97), (side * 0.72, GY + 1.42, -1.02)], 0.009, STEEL))
    add(box("mirror", 0.12, 0.08, 0.02, (side * 0.75, GY + 1.45, -1.02), STEEL, bevel=0.01))
    add(box("mirror_glass", 0.1, 0.06, 0.005, (side * 0.75, GY + 1.45, -1.0), CHROME))

# ---- rear ---------------------------------------------------------------------
for side in (-1, 1):
    add(box("tail_light", 0.12, 0.09, 0.03, (side * 0.46, GY + 0.62, 1.34), BRAKE, bevel=0.01))
    add(box("tail_ind", 0.07, 0.05, 0.03, (side * 0.46, GY + 0.53, 1.34), AMBER, bevel=0.008))
add(box("plate_r", 0.42, 0.16, 0.012, (0, GY + 0.58, 1.36), PLATE))
add(box("bumper_r", 1.1, 0.05, 0.05, (0, GY + 0.38, 1.38), STEEL, bevel=0.01))
add(pipe("exhaust", [(0.35, GY + 0.35, 0.6), (0.4, GY + 0.3, 1.2), (0.42, GY + 0.3, 1.4)], 0.025, mat("exhaust", 0x3a3530, 0.6, 0.7)))
add(box("back_sign", 0.5, 0.12, 0.01, (0, GY + 1.0, 1.26), WHITE))

body = join("body", parts)
# driver anchor: the "sit" pose puts hips 0.52 m above this point, on the seat cushion
meta(body, seat=[0.0, -0.48, -0.5], exit=[-1.3, 0.0, -0.4], pose="sit")

# ---- wheel template (origin at hub, axle along x) -----------------------------------
w = []
w.append(torus("tyre", R - 0.065, 0.065, (0, 0, 0), "x", RUBBER, major=36, minor=10))
w[-1].scale.x = 1.15
for i in range(24):
    a = 2 * math.pi * i / 24
    w.append(box("lug", 0.13, 0.03, 0.04, (0, math.sin(a) * (R - 0.008), math.cos(a) * (R - 0.008)), RUBBER, rot=(a, 0, 0)))
w.append(cyl("rim", 0.15, 0.12, (0, 0, 0), "x", mat("rim_grey", 0x8a8f93, 0.35, 0.8), verts=24))
w.append(cyl("hubcap", 0.07, 0.14, (0, 0, 0), "x", CHROME, verts=18))
for i in range(5):
    a = 2 * math.pi * i / 5
    w.append(cyl("nut", 0.012, 0.15, (0, math.sin(a) * 0.1, math.cos(a) * 0.1), "x", CHROME, verts=6))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
