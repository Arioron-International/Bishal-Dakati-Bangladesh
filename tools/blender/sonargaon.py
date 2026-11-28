"""Pan Pacific Sonargaon Hotel Dhaka — large five-star hotel on Kazi Nazrul Islam Avenue.

OSM: 'Pan Pacific Sonargaon Hotel Dhaka' in t/0_-2.json
cx=148.0, cz=-615.0, 123.2×66.2 m (long axis -20.6° off east), h=6.4 in OSM (podium only).
Modelled as a long stepped guest-room slab over a lobby podium, with a porte-cochere,
roof-terrace pool and balcony-strip facade. No signage or logos.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 123.2, 66.2

SAND = mat("sg_sand", 0xcdbb9c, 0.75)
BROWN = mat("sg_brown", 0x6e5a48, 0.2, 0.15)
STRIP = mat("sg_strip", 0xe9e0cf, 0.65)
DARK = mat("sg_dark", 0x3f3c3a, 0.8)
WATER = mat("sg_water", 0x4fa3c7, 0.1, 0.1)
GLASS = mat("sg_glass", 0x7aa6b8, 0.12, 0.2)

parts = []

# lobby and ballroom podium
parts.append(box("podium", W, 10.0, D, (0, 5.0, 0), SAND))
parts.append(box("podium_cap", W + 1.0, 0.8, D + 1.0, (0, 10.4, 0), STRIP))
parts.append(box("lobby_glass", 70.0, 7.0, 0.6, (0, 4.5, -D / 2 - 0.3), GLASS))

# porte-cochere
parts.append(box("canopy", 34.0, 1.6, 16.0, (0, 8.4, -D / 2 - 8.0), STRIP))
for sx in (-15.0, -5.0, 5.0, 15.0):
    parts.append(cyl(f"col{sx:+.0f}", 0.7, 8.4, (sx, 4.2, -D / 2 - 14.5), "y", SAND, verts=10))

# lower guest slab
parts.append(box("slab_low", 112.0, 20.0, 34.0, (0, 10.0 + 10.0, 4.0), SAND))
# upper guest slab, stepped back
parts.append(box("slab_up", 84.0, 26.0, 24.0, (0, 30.0 + 13.0, 6.0), SAND))

# balcony strips and window bands, front (-z) and back (+z) faces of both slabs
for k in range(6):
    y = 12.5 + k * 3.3
    parts.append(box(f"lo_win_f{k}", 106.0, 1.7, 0.5, (0, y, 4.0 - 17.0 - 0.25), BROWN))
    parts.append(box(f"lo_win_b{k}", 106.0, 1.7, 0.5, (0, y, 4.0 + 17.0 + 0.25), BROWN))
    parts.append(box(f"lo_bal_f{k}", 106.0, 0.35, 1.4, (0, y - 1.0, 4.0 - 17.0 - 0.7), STRIP))
for k in range(8):
    y = 33.5 + k * 3.2
    parts.append(box(f"up_win_f{k}", 78.0, 1.7, 0.5, (0, y, 6.0 - 12.0 - 0.25), BROWN))
    parts.append(box(f"up_win_b{k}", 78.0, 1.7, 0.5, (0, y, 6.0 + 12.0 + 0.25), BROWN))
    parts.append(box(f"up_bal_f{k}", 78.0, 0.35, 1.4, (0, y - 1.0, 6.0 - 12.0 - 0.7), STRIP))

# end fins and core stripes
for sx in (-56.0, 56.0):
    parts.append(box(f"lo_end{sx:+.0f}", 2.4, 20.0, 36.0, (sx, 20.0, 4.0), STRIP))
for sx in (-42.0, 42.0):
    parts.append(box(f"up_end{sx:+.0f}", 2.4, 26.0, 26.0, (sx, 43.0, 6.0), STRIP))
for i in range(-4, 5):
    parts.append(box(f"fin{i}", 0.9, 26.0, 1.2, (i * 9.0, 43.0, 6.0 - 12.0 - 0.9), STRIP))

# crown, plant, roof-terrace pool
parts.append(box("crown", 86.0, 2.2, 26.0, (0, 57.1, 6.0), DARK))
parts.append(box("mech", 30.0, 4.0, 12.0, (-12.0, 60.2, 6.0), SAND))
parts.append(box("pool_deck", 44.0, 0.4, 20.0, (-34.0, 10.7, -22.0), STRIP))
parts.append(box("pool", 36.0, 0.3, 12.0, (-34.0, 10.95, -22.0), WATER))
parts.append(cyl("mast", 0.4, 10.0, (30.0, 63.0, 6.0), "y", DARK, verts=8))

ob = join("sonargaon", parts)
meta(ob, landmark="sonargaon")
export(out_path(), [ob])
