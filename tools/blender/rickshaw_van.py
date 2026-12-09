"""Dhaka cargo rickshaw van: a cycle front end pulling a flat plank bed with low steel rails,
loaded with rice sacks, a couple of crates and a tarp-wrapped bundle.

Matches SPECS.rickshaw_van in src/physics/vehicle.ts: half extents (0.64, 0.35, 1.35),
wheel radius 0.34, front wheel at z=-1.15, rear wheels at x=+-0.62, z=0.85.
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
FZ = -1.15  # front wheel
RZ = 0.85   # rear axle
RX = 0.62   # rear wheel track (half)

STEEL = mat("frame_paint", 0x1b3b6f, 0.45, 0.5)     # recoloured per van at runtime
CHROME = mat("chrome", 0xd8dcde, 0.18, 1.0)
RUBBER = mat("rubber", 0x151515, 0.9)
BLACK = mat("steel_black", 0x1c1c1c, 0.55, 0.5)
PLANK = mat("plank", 0x8a6038, 0.85)
PLANK_DARK = mat("plank_dark", 0x5f4127, 0.9)
TIN = mat("tin_painted", 0xc8a227, 0.45, 0.6)
ART = mat("rickshaw_art", 0xffffff, 0.6)             # replaced by a painted panel
SACK = mat("jute_sack", 0xd9c9a3, 0.95)
SACK_W = mat("poly_sack", 0xeeeae0, 0.8)
STRIPE = [mat("sack_stripe_g", 0x2e7d32, 0.8), mat("sack_stripe_r", 0xc62828, 0.8)]
CRATE = mat("crate_wood", 0xb48a55, 0.85)
TARP = mat("tarp", 0x1565c0, 0.6)                    # recoloured per van at runtime
ROPE = mat("rope", 0xa1885a, 0.9)
REFLECT = mat("reflector", 0xd50000, 0.2, emit=0.3)
TASSEL = [mat("tassel_y", 0xffd600, 0.6), mat("tassel_g", 0x00c853, 0.6), mat("tassel_r", 0xff3d00, 0.6)]

parts = []
add = parts.append

# ---- bicycle front -----------------------------------------------------------------
HEAD_TOP = (0, GY + 1.1, FZ + 0.12)
HEAD_BOT = (0, GY + 0.86, FZ + 0.07)
for side in (-1, 1):
    add(pipe("fork", [(side * 0.05, WY, FZ), (side * 0.045, GY + 0.62, FZ + 0.03), HEAD_BOT], 0.016, STEEL))
add(pipe("head_tube", [HEAD_BOT, HEAD_TOP], 0.024, STEEL))
add(pipe("stem", [HEAD_TOP, (0, GY + 1.22, FZ + 0.15)], 0.014, CHROME))
bar = [(-0.33, GY + 1.2, FZ + 0.28), (-0.22, GY + 1.23, FZ + 0.18), (0, GY + 1.22, FZ + 0.15),
       (0.22, GY + 1.23, FZ + 0.18), (0.33, GY + 1.2, FZ + 0.28)]
add(pipe("handlebar", bar, 0.012, CHROME, smooth_pts=True))
for side in (-1, 1):
    add(cyl("grip", 0.02, 0.11, (side * 0.31, GY + 1.2, FZ + 0.26), "x", RUBBER, verts=10))
    add(pipe("lever", [(side * 0.25, GY + 1.22, FZ + 0.22), (side * 0.29, GY + 1.2, FZ + 0.15)], 0.005, CHROME))
add(cyl("bell", 0.03, 0.025, (-0.14, GY + 1.25, FZ + 0.17), "y", CHROME, verts=16, r2=0.012))
for i in range(7):
    add(box("bar_tassel", 0.012, 0.15, 0.004, (-0.2 + i * 0.066, GY + 1.11, FZ + 0.2), TASSEL[i % 3]))
# front mudguard and a small painted name plate
mg = []
for a in range(10, 200, 15):
    t = math.radians(a)
    y, z = WY + math.sin(t) * (R + 0.04), FZ + math.cos(t) * (R + 0.04)
    y2, z2 = WY + math.sin(t) * (R + 0.055), FZ + math.cos(t) * (R + 0.055)
    mg.append([(-0.05, y, z), (0.05, y, z), (0.05, y2, z2), (-0.05, y2, z2)])
add(loft("mudguard_f", mg, TIN))
add(box("nameplate", 0.16, 0.09, 0.005, (0, GY + 0.98, FZ + 0.04), ART))

# ---- main frame, saddle, drive train -------------------------------------------
SZ = -0.6
SADDLE = (0, GY + 1.19, SZ)
CRANK = (0, GY + 0.39, SZ)
add(pipe("top_tube", [HEAD_TOP, (0, GY + 1.05, SZ - 0.03)], 0.02, STEEL))
add(pipe("down_tube", [HEAD_BOT, CRANK], 0.022, STEEL))
add(pipe("seat_tube", [CRANK, (0, GY + 1.12, SZ - 0.01)], 0.02, STEEL))
add(box("saddle", 0.2, 0.06, 0.28, SADDLE, mat("saddle_leather", 0x2b1a12, 0.6), bevel=0.025, segs=3))
for side in (-1, 1):
    add(pipe("saddle_spring", [(side * 0.06, GY + 1.12, SZ + 0.07), (side * 0.06, GY + 1.16, SZ + 0.09)], 0.008, CHROME))
add(torus("chainring", 0.1, 0.008, CRANK, "x", CHROME, major=28, minor=5))
add(cyl("chainring_plate", 0.08, 0.006, CRANK, "x", CHROME, verts=20))
for side, ang in ((-1, 0.9), (1, 0.9 + math.pi)):
    end = (side * 0.11, CRANK[1] + math.sin(ang) * 0.17, CRANK[2] + math.cos(ang) * 0.17)
    add(pipe("crank", [(side * 0.06, CRANK[1], CRANK[2]), end], 0.01, CHROME))
    add(box("pedal", 0.1, 0.02, 0.06, (end[0] + side * 0.05, end[1], end[2]), BLACK))
add(cyl("sprocket", 0.06, 0.008, (0.12, WY, RZ), "x", CHROME, verts=18))
add(pipe("chain_top", [(0.03, CRANK[1] + 0.1, CRANK[2]), (0.12, WY + 0.06, RZ)], 0.006, BLACK))
add(pipe("chain_bot", [(0.03, CRANK[1] - 0.1, CRANK[2]), (0.12, WY - 0.06, RZ)], 0.006, BLACK))

# ---- the flat cargo bed ---------------------------------------------------------
BX = 0.6                 # half width of the deck
BZ0, BZ1 = -0.3, 1.32    # deck front and back edge
TOP = GY + 0.76          # deck surface, just clear of the rear tyres
# chassis: two rails from the crank to a cross frame under the deck, axle hangers
for side in (-1, 1):
    add(pipe("rail", [CRANK, (side * 0.22, GY + 0.5, BZ0), (side * 0.45, TOP - 0.08, BZ0 + 0.1)], 0.02, STEEL))
    add(pipe("hanger", [(side * 0.5, TOP - 0.06, RZ - 0.18), (side * 0.5, WY, RZ), (side * 0.5, TOP - 0.06, RZ + 0.18)], 0.016, STEEL))
add(pipe("rear_axle", [(-RX, WY, RZ), (RX, WY, RZ)], 0.018, BLACK))
for z in (BZ0 + 0.05, (BZ0 + BZ1) / 2, BZ1 - 0.05):
    add(box("cross", 2 * BX, 0.05, 0.05, (0, TOP - 0.07, z), STEEL))
for side in (-1, 1):
    add(box("side_angle", 0.05, 0.08, BZ1 - BZ0, (side * (BX - 0.02), TOP - 0.06, (BZ0 + BZ1) / 2), STEEL))
# planks run front to back with small gaps
n = 8
pw = 2 * BX / n
for i in range(n):
    x = -BX + pw * (i + 0.5)
    add(box("plank", pw - 0.012, 0.035, BZ1 - BZ0, (x, TOP - 0.018, (BZ0 + BZ1) / 2), PLANK if i % 3 else PLANK_DARK, bevel=0.004, segs=1))
# low rails: corner posts, top rail round the sides and back, open at the front for loading
RAIL = 0.24
for (x, z) in ((-BX + 0.02, BZ0 + 0.02), (BX - 0.02, BZ0 + 0.02), (-BX + 0.02, BZ1 - 0.02), (BX - 0.02, BZ1 - 0.02),
               (-BX + 0.02, 0.5), (BX - 0.02, 0.5)):
    add(pipe("post", [(x, TOP, z), (x, TOP + RAIL, z)], 0.014, STEEL))
add(pipe("top_rail", [(-BX + 0.02, TOP + RAIL, BZ0 + 0.02), (-BX + 0.02, TOP + RAIL, BZ1 - 0.02),
                      (BX - 0.02, TOP + RAIL, BZ1 - 0.02), (BX - 0.02, TOP + RAIL, BZ0 + 0.02)], 0.014, STEEL))
for side in (-1, 1):
    add(pipe("mid_rail", [(side * (BX - 0.02), TOP + RAIL / 2, BZ0 + 0.02), (side * (BX - 0.02), TOP + RAIL / 2, BZ1 - 0.02)], 0.01, STEEL))
add(pipe("back_mid", [(-BX + 0.02, TOP + RAIL / 2, BZ1 - 0.02), (BX - 0.02, TOP + RAIL / 2, BZ1 - 0.02)], 0.01, STEEL))
# painted tin skirt below the deck at the back, reflectors and a hanging tassel row
add(box("back_skirt", 2 * BX, 0.16, 0.02, (0, TOP - 0.13, BZ1 + 0.01), TIN))
add(plane("back_art", 0.5, 0.12, (0, TOP - 0.13, BZ1 + 0.022), ART, "+z"))
for side in (-1, 1):
    add(cyl("reflector", 0.035, 0.01, (side * 0.45, TOP - 0.13, BZ1 + 0.025), "z", REFLECT, verts=14))
    # rear mudflaps behind the wheels
    # rear mudflaps hang from the deck behind the wheels
    add(box("mudflap", 0.12, 0.44, 0.01, (side * RX, TOP - 0.3, RZ + R + 0.05), mat("flap_red", 0xc62828, 0.6)))
    add(box("flap_bracket", 0.05, 0.03, R + 0.08, (side * RX, TOP - 0.08, RZ + (R + 0.05) / 2), STEEL))

# ---- cargo ----------------------------------------------------------------------


def sack(name, at, size, m, rot=0.0, stripe=None):
    w, h, d = size
    add(box(name, w, h, d, at, m, bevel=min(w, h, d) * 0.4, segs=3, rot=(0, rot, 0)))
    if stripe is not None:
        add(box(name + "_stripe", w * 1.01, h * 0.75, 0.05, (at[0], at[1], at[2]), stripe, bevel=0.02, segs=2, rot=(0, rot, 0)))


# two rows of rice sacks lying flat at the front of the bed, one more on top
sack("sack", (-0.28, TOP + 0.11, 0.02), (0.5, 0.22, 0.34), SACK_W, 0.05, STRIPE[0])
sack("sack", (0.27, TOP + 0.11, 0.0), (0.5, 0.22, 0.34), SACK, -0.04)
sack("sack", (-0.27, TOP + 0.11, 0.38), (0.5, 0.22, 0.34), SACK, 0.03)
sack("sack", (0.28, TOP + 0.11, 0.37), (0.5, 0.22, 0.34), SACK_W, -0.06, STRIPE[1])
sack("sack", (0.0, TOP + 0.31, 0.2), (0.52, 0.2, 0.34), SACK_W, 0.12, STRIPE[0])
# crates stacked at the back
add(box("crate", 0.42, 0.3, 0.36, (-0.3, TOP + 0.15, 0.86), CRATE, bevel=0.01, segs=1))
for dy in (-0.09, 0.0, 0.09):
    add(box("crate_slat", 0.43, 0.02, 0.37, (-0.3, TOP + 0.15 + dy, 0.86), PLANK_DARK))
add(box("crate2", 0.36, 0.26, 0.32, (-0.28, TOP + 0.43, 0.88), CRATE, bevel=0.01, segs=1, rot=(0, 0.15, 0)))
# a tarp-wrapped bundle tied with rope
add(box("bundle", 0.48, 0.34, 0.5, (0.27, TOP + 0.17, 0.95), TARP, bevel=0.08, segs=3))
for z in (0.8, 1.1):
    add(box("bundle_rope", 0.5, 0.36, 0.025, (0.27, TOP + 0.17, z), ROPE, bevel=0.03, segs=2))
# a rope lashed across the load from rail to rail
for z in (0.2, 0.9):
    add(pipe("lash", [(-BX + 0.02, TOP + RAIL, z), (-0.2, TOP + 0.42, z), (0.2, TOP + 0.42, z), (BX - 0.02, TOP + RAIL, z)], 0.008, ROPE))

body = join("body", parts)
# puller anchor: the "pedal" pose puts hips 0.71 m above this point, on the saddle
meta(body, seat=[0.0, SADDLE[1] + 0.04 - 0.71, SZ], exit=[-1.15, 0.0, -0.55], pose="pedal")

# ---- spoked wheel template (origin at hub, axle along x) ---------------------------
w = [torus("tyre", R - 0.022, 0.024, (0, 0, 0), "x", RUBBER, major=40, minor=8),
     torus("rim", R - 0.045, 0.01, (0, 0, 0), "x", CHROME, major=40, minor=6),
     cyl("hub", 0.03, 0.09, (0, 0, 0), "x", CHROME, verts=14)]
for i in range(32):
    a = 2 * math.pi * i / 32
    side = 0.035 if i % 2 else -0.035
    w.append(pipe("spoke", [(side, math.sin(a + 0.15) * 0.028, math.cos(a + 0.15) * 0.028),
                            (0, math.sin(a) * (R - 0.05), math.cos(a) * (R - 0.05))], 0.0022, CHROME, res=4))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
