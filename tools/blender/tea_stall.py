"""Roadside tea stall (cha dokan): tin-roofed kiosk with a counter, kettle stove, jars and two benches.

Prop: origin on the ground at the centre of the kiosk, front (the counter) faces -z, about 2.6 x 2.4 m.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
TIN = mat("tin_blue", 0x3b6fa0, 0.6, 0.4)
TIN_R = mat("tin_rust", 0x8a5a3a, 0.8, 0.3)
WOOD = mat("stall_wood", 0x7a5534, 0.85)
WOOD_D = mat("stall_wood_dark", 0x4a331f, 0.9)
CLOTH = mat("stall_cloth", 0xd24a2a, 0.9)
STEEL = mat("steel", 0x9a9fa3, 0.35, 0.8)
GLASS = mat("jar_glass", 0xcfe6ea, 0.1, 0.0, alpha=0.5)
BISC = mat("biscuit", 0xd9a441, 0.7)
GAS = mat("gas_green", 0x2f6f4a, 0.5, 0.3)
P = []
add = P.append
for x in (-1.15, 1.15):
    for z in (-0.75, 0.75):
        add(box("post", 0.08, 2.2, 0.08, (x, 1.1, z), WOOD_D))
add(box("roof", 2.7, 0.06, 1.9, (0, 2.24, 0), TIN, rot=(0.12, 0, 0)))
add(box("roof_rib", 2.7, 0.03, 0.1, (0, 2.3, -0.5), TIN_R))
add(box("back", 2.3, 1.8, 0.06, (0, 1.0, 0.8), TIN_R))
add(box("side", 0.06, 1.8, 1.5, (-1.15, 1.0, 0.0), TIN_R))
add(box("counter", 2.2, 0.08, 0.6, (0, 0.95, -0.55), WOOD))
add(box("counter_front", 2.2, 0.9, 0.06, (0, 0.5, -0.82), WOOD_D))
add(box("awning", 2.5, 0.04, 0.55, (0, 1.95, -1.0), CLOTH, rot=(0.35, 0, 0)))
add(box("shelf", 2.0, 0.04, 0.3, (0, 1.5, 0.62), WOOD))
for i in range(5):
    add(cyl("jar", 0.09, 0.26, (-0.8 + i * 0.4, 1.66, 0.62), "y", GLASS, verts=10))
    add(cyl("biscuits", 0.075, 0.2, (-0.8 + i * 0.4, 1.64, 0.62), "y", BISC, verts=8))
add(box("stove", 0.5, 0.35, 0.4, (0.6, 0.78, -0.5), STEEL, bevel=0.02))
add(cyl("kettle", 0.15, 0.3, (0.6, 1.1, -0.5), "y", STEEL, verts=12, r2=0.1))
add(cyl("gas", 0.16, 0.45, (-0.8, 0.22, -0.3), "y", GAS, verts=12))
for z, rot in ((-1.5, 0), (-1.5, 0)):
    add(box("bench_top", 1.5, 0.05, 0.3, (0.0, 0.45, z), WOOD, bevel=0.01))
    for x in (-0.6, 0.6):
        add(box("bench_leg", 0.06, 0.45, 0.28, (x, 0.22, z), WOOD_D))
add(box("stool", 0.3, 0.04, 0.3, (1.5, 0.3, -0.9), WOOD))
for x, z in ((1.4, -1.0), (1.6, -0.8), (1.4, -0.8), (1.6, -1.0)):
    add(box("stool_leg", 0.03, 0.3, 0.03, (x, 0.15, z), WOOD_D))
export(out_path(), [join("prop", P)])
