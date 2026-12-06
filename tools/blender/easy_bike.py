"""Battery easy-bike (the electric three-wheeler that fills Dhaka's side streets): a slim nose with the
headlamp and windscreen, motorbike-style handlebar and saddle for the driver, a flat open-sided canopy on
four posts, and two passenger benches facing each other over a battery box. Generic: no brand, badge or
livery text.

Matches SPECS.easy_bike in src/physics/vehicle.ts: half extents (0.56, 0.45, 1.4), wheel radius 0.25,
front wheel at z=-1.12, rear wheels at x=+-0.5, z=0.95. Ground sits at y=-0.85 in chassis-local space.
The "paint" material is recoloured per vehicle at runtime.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
GY = -0.85  # ground
R = 0.25
FZ, RZ, RX = -1.12, 0.95, 0.5  # axles

# ---- materials -------------------------------------------------------------
PAINT = mat("paint", 0x1e7d4a, 0.35, 0.25)
PAINT_D = mat("paint_dark", 0x16232b, 0.5, 0.2)
ROOF = mat("canopy_white", 0xeceae4, 0.55, 0.1)
STEEL = mat("steel_black", 0x1c1c1c, 0.55, 0.6)
CHROME = mat("chrome", 0xd8dcde, 0.18, 1.0)
RUBBER = mat("rubber", 0x141414, 0.92)
GLASS = mat("glass", 0x223038, 0.05, 0.3, alpha=0.35)
VINYL = mat("vinyl_black", 0x1a1a1a, 0.5)
VINYL_R = mat("vinyl_maroon", 0x5a1a1a, 0.55)
FLOOR = mat("floor_mat", 0x2b2b2b, 0.9)
STRIPE = mat("stripe_yellow", 0xf2c21b, 0.45)
WHITE = mat("trim_white", 0xeeeeee, 0.45)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.4)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
METER = mat("meter_grey", 0x606468, 0.5, 0.3)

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


# ---- nose: a slim cowl over the front wheel, rising to the dash ---------------------------
nose = [
    rrect(0.34, GY + 0.62, GY + 0.92, 0.1, -1.38, 4),
    rrect(0.5, GY + 0.55, GY + 1.02, 0.12, -1.3, 4),
    rrect(0.66, GY + 0.5, GY + 1.08, 0.12, -1.12, 4),
    rrect(0.78, GY + 0.48, GY + 1.1, 0.1, -0.92, 4),
]
add(loft("nose", nose, PAINT))
add(box("nose_stripe", 0.79, 0.04, 0.3, (0, GY + 0.66, -0.98), STRIPE))
# headlamp, indicators and a small horn grille on the nose
add(cyl("head_rim", 0.085, 0.04, (0, GY + 0.88, -1.39), "z", CHROME, verts=24, bevel=0.008))
add(cyl("head_lens", 0.074, 0.01, (0, GY + 0.88, -1.415), "z", HEAD, verts=24))
for side in (-1, 1):
    add(box("indicator_f", 0.07, 0.04, 0.04, (side * 0.2, GY + 0.95, -1.3), AMBER, bevel=0.01))
add(box("plate_f", 0.26, 0.11, 0.012, (0, GY + 0.66, -1.39), PLATE))
# front mudguard hugging the front wheel, and the fork
mg = []
for a in range(-10, 190, 12):
    t = math.radians(a)
    y, z = GY + R + math.sin(t) * (R + 0.04), FZ + math.cos(t) * (R + 0.04)
    mg.append([(-0.09, y, z), (0.09, y, z), (0.09, y + 0.02 * math.sin(t), z + 0.02 * math.cos(t)),
               (-0.09, y + 0.02 * math.sin(t), z + 0.02 * math.cos(t))])
add(loft("mudguard_f", mg, PAINT_D))
for side in (-1, 1):
    add(pipe("fork", [(side * 0.08, GY + R, FZ), (side * 0.08, GY + 0.62, FZ + 0.08)], 0.022, CHROME))

# ---- windscreen with a steel frame and a top rail into the canopy -----------------------
wy0, wy1 = GY + 1.1, GY + 1.55
WZ = -1.12  # windscreen, on the back of the nose
add(plane("windscreen", 0.74, wy1 - wy0, (0, (wy0 + wy1) / 2, WZ), GLASS, "-z"))
frame = [(-0.38, wy0, WZ), (-0.38, wy1, WZ), (0.38, wy1, WZ), (0.38, wy0, WZ)]
add(pipe("ws_frame", frame + [frame[0]], 0.016, STEEL))

# ---- driver: handlebar, speedo, saddle ----------------------------------------------------------
add(pipe("steer_col", [(0, GY + 0.98, -1.1), (0, GY + 1.2, -0.97)], 0.024, STEEL))
add(pipe("handlebar", [(-0.34, GY + 1.2, -0.86), (-0.18, GY + 1.22, -0.93), (0.18, GY + 1.22, -0.93), (0.34, GY + 1.2, -0.86)], 0.014, CHROME, smooth_pts=True))
for side in (-1, 1):
    add(cyl("grip", 0.02, 0.12, (side * 0.31, GY + 1.2, -0.87), "x", RUBBER, verts=10))
    add(pipe("mirror_stalk", [(side * 0.36, GY + 1.2, -0.98), (side * 0.48, GY + 1.42, -1.02)], 0.008, STEEL))
    add(box("mirror", 0.11, 0.07, 0.02, (side * 0.5, GY + 1.44, -1.02), STEEL, bevel=0.01))
    add(box("mirror_glass", 0.09, 0.05, 0.004, (side * 0.5, GY + 1.44, -1.008), CHROME))
add(cyl("speedo", 0.055, 0.04, (0, GY + 1.25, -0.99), "z", METER, verts=18))
add(box("dash_shelf", 0.7, 0.04, 0.14, (0, GY + 1.1, -1.04), PAINT_D, bevel=0.01))
add(box("saddle", 0.34, 0.09, 0.4, (0, GY + 0.95, -0.45), VINYL, bevel=0.04, segs=3))
add(box("saddle_post", 0.22, 0.32, 0.26, (0, GY + 0.74, -0.45), PAINT_D, bevel=0.02))
add(box("footboard", 0.74, 0.04, 0.56, (0, GY + 0.44, -0.62), FLOOR, bevel=0.01))

# ---- passenger tub: floor, side panels, two benches facing each other ---------------------------
add(box("floor", 1.08, 0.05, 1.5, (0, GY + 0.46, 0.55), FLOOR))
add(box("battery_box", 0.8, 0.28, 1.1, (0, GY + 0.3, 0.45), STEEL, bevel=0.02))
for side in (-1, 1):
    add(box("side_panel", 0.04, 0.34, 1.62, (side * 0.54, GY + 0.62, 0.55), PAINT, bevel=0.015))
    add(box("side_stripe", 0.006, 0.04, 1.6, (side * 0.562, GY + 0.7, 0.55), STRIPE))
    add(box("side_stripe2", 0.006, 0.015, 1.6, (side * 0.562, GY + 0.64, 0.55), WHITE))
    # wheel arch over each back wheel
    arch = [(side * 0.56, GY + R + math.sin(math.radians(a)) * (R + 0.06), RZ + math.cos(math.radians(a)) * (R + 0.06))
            for a in range(0, 181, 15)]
    add(pipe("arch", arch, 0.03, PAINT_D, smooth_pts=True))
    # grab bar along the open side, between the benches
    add(pipe("side_rail", [(side * 0.55, GY + 0.98, -0.1), (side * 0.55, GY + 0.98, 1.2)], 0.014, CHROME))
# front bench behind the driver, facing back; rear bench facing forward
add(box("bench_f", 1.0, 0.12, 0.36, (0, GY + 0.82, 0.03), VINYL_R, bevel=0.04, segs=3))
add(box("bench_f_back", 1.0, 0.42, 0.08, (0, GY + 1.1, -0.18), VINYL_R, bevel=0.03, segs=3))
add(box("bench_f_base", 0.96, 0.34, 0.32, (0, GY + 0.62, 0.03), PAINT_D))
add(box("bench_r", 1.0, 0.12, 0.38, (0, GY + 0.82, 1.12), VINYL_R, bevel=0.04, segs=3))
add(box("bench_r_back", 1.0, 0.46, 0.08, (0, GY + 1.12, 1.34), VINYL_R, bevel=0.03, segs=3))
add(box("bench_r_base", 0.96, 0.34, 0.34, (0, GY + 0.62, 1.12), PAINT_D))

# ---- canopy: flat roof on four posts -------------------------------------------------------------
TOP = GY + 2.08  # tall enough for the driver's head
for (x, z) in ((-0.5, -1.1), (0.5, -1.1), (-0.52, 1.36), (0.52, 1.36)):
    add(pipe("post", [(x, GY + 0.78 if z > 0 else GY + 1.1, z), (x, TOP - 0.05, z)], 0.02, STEEL))
add(box("roof", 1.16, 0.06, 2.62, (0, TOP, 0.14), ROOF, bevel=0.025, segs=3))
add(box("roof_lip", 1.18, 0.05, 2.64, (0, TOP - 0.05, 0.14), PAINT, bevel=0.015))
for z in (-0.6, 0.2, 1.0):
    add(box("roof_rib", 1.12, 0.02, 0.04, (0, TOP - 0.08, z), STEEL))
add(box("rear_valance", 1.12, 0.14, 0.03, (0, TOP - 0.13, 1.4), PAINT))
# a strip of tassels along the front of the canopy, as most of them carry
for i in range(-5, 6):
    add(box("tassel", 0.025, 0.08, 0.02, (i * 0.1, TOP - 0.13, -1.18), [STRIPE, VINYL_R][i % 2]))

# ---- rear: lights, plate, step, mudflaps --------------------------------------------------------
add(box("rear_panel", 1.08, 0.36, 0.04, (0, GY + 0.6, 1.38), PAINT, bevel=0.012))
for side in (-1, 1):
    add(box("tail_light", 0.12, 0.08, 0.03, (side * 0.42, GY + 0.72, 1.405), BRAKE, bevel=0.01))
    add(box("tail_ind", 0.07, 0.05, 0.03, (side * 0.42, GY + 0.62, 1.405), AMBER, bevel=0.008))
    add(box("mudflap", 0.2, 0.18, 0.01, (side * RX, GY + 0.14, 1.26), RUBBER))
add(box("plate_r", 0.32, 0.13, 0.012, (0, GY + 0.6, 1.41), PLATE))
add(box("step", 0.6, 0.03, 0.14, (0, GY + 0.34, 1.44), STEEL))
add(cyl("rear_axle", 0.03, 1.0, (0, GY + R, RZ), "x", STEEL, verts=10))
add(box("motor", 0.2, 0.16, 0.18, (0, GY + R, RZ), METER, bevel=0.02))

body = join("body", parts)
# driver astride the saddle like a motorbike rider: the "ride" pose puts hips 0.62 m above this point
meta(body, seat=[0.0, GY + 0.37, -0.45], exit=[-1.05, 0.0, -0.45], pose="ride")

# ---- wheel template (origin at hub, axle along x): small tyre on a pressed-steel rim -------------------
w = []
w.append(torus("tyre", R - 0.055, 0.055, (0, 0, 0), "x", RUBBER, major=32, minor=10))
w[-1].scale.x = 1.2
w.append(cyl("rim", 0.15, 0.1, (0, 0, 0), "x", mat("rim_silver", 0xa4a8ab, 0.35, 0.8), verts=24))
w.append(cyl("hubcap", 0.06, 0.12, (0, 0, 0), "x", CHROME, verts=16))
for i in range(4):
    a = 2 * math.pi * i / 4
    w.append(cyl("nut", 0.012, 0.13, (0, math.sin(a) * 0.09, math.cos(a) * 0.09), "x", CHROME, verts=6))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
