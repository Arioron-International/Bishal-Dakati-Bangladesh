"""Generic commuter motorbike (100-150cc), the kind that fills every Dhaka street: teardrop tank, long flat
seat for two, upright bars, a pillion grab rail and a chain guard. No brand, badge or ride-hail livery.

Matches SPECS.motorbike in src/physics/vehicle.ts: half extents (0.36, 0.42, 1.0), wheel radius 0.3,
front wheel at z=-0.68, rear wheel at z=0.66 (the physics rides on a narrow pair of rays at each axle;
the game draws one wheel at x=0 for each pair). Ground sits at y=-0.9 in chassis-local space.
The "paint" material is recoloured per bike at runtime.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
GY = -0.9  # ground
R = 0.3
FZ, RZ = -0.68, 0.66  # axles
HUB_F, HUB_R = (0, GY + R, FZ), (0, GY + R, RZ)

# ---- materials -------------------------------------------------------------
PAINT = mat("paint", 0xb71c1c, 0.3, 0.45)
BLACK = mat("frame_black", 0x161616, 0.6, 0.3)
SEAT = mat("seat_vinyl", 0x101010, 0.8)
CHROME = mat("chrome", 0xd8dcde, 0.18, 1.0)
ALLOY = mat("alloy", 0x8a8d90, 0.4, 0.8)
ENGINE = mat("engine_grey", 0x3a3c3e, 0.55, 0.6)
RUBBER = mat("rubber", 0x141414, 0.92)
EXHAUST = mat("exhaust", 0x3a3530, 0.5, 0.7)
GLASS = mat("glass", 0x223038, 0.05, 0.3, alpha=0.4)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.4)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
METER = mat("meter_grey", 0x606468, 0.5, 0.3)

parts = []
add = parts.append


def ring(w, h, y, z, n=10):
    """Ellipse ring (game coords) of width w and height h centred at (0, y) in the plane z."""
    return [(math.cos(2 * math.pi * i / n) * w / 2, y + math.sin(2 * math.pi * i / n) * h / 2, z) for i in range(n)]


# ---- frame -------------------------------------------------------------------
HEAD_TUBE = [(0, GY + 0.8, FZ + 0.26), (0, GY + 1.0, FZ + 0.2)]
add(pipe("head_tube", HEAD_TUBE, 0.035, BLACK))
add(pipe("backbone", [(0, GY + 0.92, FZ + 0.26), (0, GY + 0.86, -0.1), (0, GY + 0.8, 0.25)], 0.03, BLACK, smooth_pts=True))
add(pipe("down_tube", [(0, GY + 0.82, FZ + 0.28), (0, GY + 0.45, -0.25), (0, GY + 0.3, 0.05)], 0.03, BLACK, smooth_pts=True))
for side in (-1, 1):
    add(pipe("seat_rail", [(side * 0.09, GY + 0.8, 0.1), (side * 0.09, GY + 0.84, 0.85)], 0.016, BLACK))
    add(pipe("swingarm", [(side * 0.1, GY + 0.42, 0.08), (side * 0.1, GY + R, RZ)], 0.022, BLACK))
    # twin rear shocks with chrome springs
    add(pipe("shock", [(side * 0.12, GY + 0.84, 0.6), (side * 0.12, GY + R + 0.04, RZ - 0.04)], 0.018, CHROME))
    for k in range(7):
        t = k / 6
        add(torus("spring", 0.03, 0.006, (side * 0.12, GY + 0.82 - t * 0.38, 0.6 + t * 0.02), "y", CHROME, major=12, minor=4))

# ---- tank, side covers, seat, tail -------------------------------------------------
tank = [ring(0.12, 0.08, GY + 0.92, -0.46), ring(0.28, 0.2, GY + 0.9, -0.36), ring(0.3, 0.22, GY + 0.88, -0.18),
        ring(0.26, 0.18, GY + 0.86, -0.02), ring(0.14, 0.08, GY + 0.86, 0.06)]
add(loft("tank", tank, PAINT))
add(box("tank_cap", 0.07, 0.02, 0.07, (0, GY + 1.0, -0.28), CHROME, bevel=0.01))
add(box("knee_pad", 0.31, 0.06, 0.1, (0, GY + 0.82, -0.12), SEAT, bevel=0.02))
for side in (-1, 1):
    add(box("side_cover", 0.03, 0.2, 0.34, (side * 0.14, GY + 0.7, 0.3), PAINT, bevel=0.03, segs=3))
    add(box("stripe", 0.005, 0.03, 0.3, (side * 0.157, GY + 0.74, 0.3), mat("stripe_white", 0xeeeeee, 0.4)))
seat = [ring(0.2, 0.06, GY + 0.86, 0.0), ring(0.26, 0.1, GY + 0.89, 0.12), ring(0.27, 0.11, GY + 0.9, 0.45),
        ring(0.24, 0.1, GY + 0.92, 0.7), ring(0.16, 0.06, GY + 0.92, 0.82)]
add(loft("seat", seat, SEAT))
tail = [ring(0.2, 0.1, GY + 0.84, 0.62), ring(0.2, 0.1, GY + 0.84, 0.86), ring(0.12, 0.06, GY + 0.82, 0.96)]
add(loft("tail", tail, PAINT))
add(pipe("grab_rail", [(-0.12, GY + 0.9, 0.55), (-0.13, GY + 0.92, 0.85), (0.13, GY + 0.92, 0.85), (0.12, GY + 0.9, 0.55)], 0.013, CHROME, smooth_pts=True))

# ---- engine, chain, exhaust -----------------------------------------------------------
add(box("cylinder", 0.16, 0.24, 0.16, (0, GY + 0.52, -0.2), ENGINE, bevel=0.02, rot=(-0.45, 0, 0)))
for k in range(5):
    add(box("fin", 0.2, 0.012, 0.2, (0, GY + 0.46 + k * 0.035, -0.2 - k * 0.016), ENGINE, rot=(-0.45, 0, 0)))
add(box("crankcase", 0.26, 0.2, 0.32, (0, GY + 0.36, -0.02), ALLOY, bevel=0.04, segs=3))
add(cyl("clutch_cover", 0.1, 0.03, (0.14, GY + 0.36, -0.02), "x", ALLOY, verts=20, bevel=0.01))
add(box("chain_guard", 0.04, 0.06, 0.6, (-0.12, GY + R + 0.07, 0.36), BLACK, bevel=0.015))
add(pipe("exhaust", [(0.03, GY + 0.45, -0.26), (0.1, GY + 0.24, -0.15), (0.15, GY + 0.24, 0.2), (0.16, GY + 0.34, 0.45)], 0.025, EXHAUST, smooth_pts=True))
add(cyl("silencer", 0.05, 0.42, (0.17, GY + 0.38, 0.62), "z", CHROME, verts=18, r2=0.042))
add(cyl("heat_shield", 0.054, 0.2, (0.18, GY + 0.39, 0.55), "z", BLACK, verts=18, cap=False))
for side in (-1, 1):
    add(pipe("footpeg", [(side * 0.12, GY + 0.32, 0.0), (side * 0.22, GY + 0.32, 0.0)], 0.014, RUBBER))
    add(pipe("pillion_peg", [(side * 0.12, GY + 0.36, 0.42), (side * 0.2, GY + 0.36, 0.42)], 0.012, RUBBER))
# side stand folded up under the footpeg (the bike is always ridden or held upright in the game)
add(pipe("side_stand", [(-0.12, GY + 0.3, 0.02), (-0.14, GY + 0.26, 0.3)], 0.012, BLACK))

# ---- front end -----------------------------------------------------------------------
for side in (-1, 1):
    add(pipe("fork", [(side * 0.08, GY + R, FZ), (side * 0.08, GY + 0.98, FZ + 0.22)], 0.024, CHROME))
    add(pipe("fork_boot", [(side * 0.08, GY + 0.7, FZ + 0.15), (side * 0.08, GY + 0.82, FZ + 0.18)], 0.032, RUBBER))
add(box("top_clamp", 0.22, 0.03, 0.08, (0, GY + 0.99, FZ + 0.22), ALLOY, bevel=0.01))
add(pipe("handlebar", [(-0.34, GY + 1.08, FZ + 0.3), (-0.2, GY + 1.04, FZ + 0.24), (0.2, GY + 1.04, FZ + 0.24), (0.34, GY + 1.08, FZ + 0.3)], 0.013, CHROME, smooth_pts=True))
for side in (-1, 1):
    add(cyl("grip", 0.02, 0.12, (side * 0.31, GY + 1.07, FZ + 0.29), "x", RUBBER, verts=10))
    add(pipe("lever", [(side * 0.24, GY + 1.07, FZ + 0.26), (side * 0.34, GY + 1.06, FZ + 0.2)], 0.007, ALLOY))
    add(pipe("mirror_stalk", [(side * 0.22, GY + 1.06, FZ + 0.25), (side * 0.27, GY + 1.3, FZ + 0.28)], 0.007, CHROME))
    add(box("mirror", 0.11, 0.07, 0.02, (side * 0.29, GY + 1.32, FZ + 0.28), BLACK, bevel=0.012))
    add(box("mirror_glass", 0.09, 0.05, 0.004, (side * 0.29, GY + 1.32, FZ + 0.29), CHROME))
add(cyl("speedo", 0.06, 0.05, (0, GY + 1.07, FZ + 0.2), "z", METER, verts=20, bevel=0.01))
add(cyl("speedo_glass", 0.05, 0.005, (0, GY + 1.1, FZ + 0.22), "y", GLASS, verts=20))
# headlamp in a rounded nacelle, with indicators on stalks
add(box("nacelle", 0.24, 0.22, 0.14, (0, GY + 0.9, FZ + 0.08), BLACK, bevel=0.06, segs=4))
add(cyl("head_rim", 0.085, 0.03, (0, GY + 0.9, FZ - 0.0), "z", CHROME, verts=28, bevel=0.008))
add(cyl("head_lens", 0.075, 0.01, (0, GY + 0.9, FZ - 0.02), "z", HEAD, verts=28))
for side in (-1, 1):
    add(pipe("ind_stalk", [(side * 0.1, GY + 0.88, FZ + 0.06), (side * 0.16, GY + 0.88, FZ + 0.04)], 0.008, BLACK))
    add(box("indicator_f", 0.05, 0.04, 0.05, (side * 0.18, GY + 0.88, FZ + 0.03), AMBER, bevel=0.012))
# mudguard over the front tyre
mg = []
for a in range(20, 160, 10):
    t = math.radians(a)
    y, z = GY + R + math.sin(t) * (R + 0.04), FZ + math.cos(t) * (R + 0.04)
    mg.append([(-0.065, y, z), (0.065, y, z), (0.065, y + 0.02 * math.sin(t), z + 0.02 * math.cos(t)),
               (-0.065, y + 0.02 * math.sin(t), z + 0.02 * math.cos(t))])
add(loft("mudguard_f", mg, PAINT))
add(cyl("disc", 0.11, 0.008, (-0.07, GY + R, FZ), "x", ALLOY, verts=24))
add(box("caliper", 0.03, 0.07, 0.06, (-0.08, GY + R + 0.08, FZ + 0.06), BLACK, bevel=0.01))

# ---- rear --------------------------------------------------------------------------------
rg = []
for a in range(30, 130, 10):
    t = math.radians(a)
    y, z = GY + R + math.sin(t) * (R + 0.05), RZ + math.cos(t) * (R + 0.05)
    rg.append([(-0.07, y, z), (0.07, y, z), (0.07, y + 0.02 * math.sin(t), z + 0.02 * math.cos(t)),
               (-0.07, y + 0.02 * math.sin(t), z + 0.02 * math.cos(t))])
add(loft("mudguard_r", rg, BLACK))
add(box("tail_light", 0.12, 0.06, 0.04, (0, GY + 0.8, 0.95), BRAKE, bevel=0.015))
for side in (-1, 1):
    add(pipe("ind_stalk_r", [(side * 0.05, GY + 0.72, 0.93), (side * 0.15, GY + 0.72, 0.93)], 0.008, BLACK))
    add(box("indicator_r", 0.05, 0.04, 0.05, (side * 0.17, GY + 0.72, 0.93), AMBER, bevel=0.012))
add(box("plate_r", 0.26, 0.14, 0.012, (0, GY + 0.6, 0.98), PLATE))
add(box("plate_bracket", 0.08, 0.2, 0.012, (0, GY + 0.68, 0.96), BLACK))
add(box("mudflap", 0.12, 0.16, 0.01, (0, GY + 0.36, 0.98), RUBBER))

body = join("body", parts)
# rider anchor: the "ride" pose puts hips 0.62 m above this point, on the front of the seat
meta(body, seat=[0.0, GY + 0.3, 0.22], exit=[-0.95, 0.0, 0.1], pose="ride")

# ---- wheel template (origin at hub, axle along x): narrow tyre on a five-spoke alloy ----------------
w = []
w.append(torus("tyre", R - 0.05, 0.05, (0, 0, 0), "x", RUBBER, major=36, minor=10))
w.append(torus("rim", R - 0.1, 0.014, (0, 0, 0), "x", ALLOY, major=32, minor=6))
w.append(cyl("hub", 0.05, 0.12, (0, 0, 0), "x", ALLOY, verts=16))
for i in range(5):
    a = 2 * math.pi * i / 5
    end = (0, math.sin(a) * (R - 0.11), math.cos(a) * (R - 0.11))
    w.append(pipe("spoke", [(0, 0, 0), end], 0.016, ALLOY))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
