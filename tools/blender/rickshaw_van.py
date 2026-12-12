"""Cargo rickshaw van (flatbed pedal tricycle) loaded with sacks. Prop: faces -z, 2.4 x 0.9 m."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
P = []
add = P.append

FRAME = mat("van_frame", 0x2f5d3a, 0.5, 0.4)
WOOD = mat("van_wood", 0x8a6038, 0.85)
BLACK = mat("van_black", 0x1a1a1a, 0.6, 0.3)
RUBBER = mat("rubber", 0x121212, 0.9)
SACK = mat("sack", 0xc9b98a, 0.95)
CLOTH = mat("van_cloth", 0xa83a2a, 0.9)
for x, z, r in ((-0.0, -1.05, 0.34), (-0.5, 0.75, 0.3), (0.5, 0.75, 0.3)):
    add(torus("tyre", r - 0.025, 0.025, (x, r, z), "x", RUBBER, major=24, minor=6))
add(pipe("fork", [(0, 0.34, -1.05), (0, 0.95, -0.75)], 0.02, FRAME))
add(pipe("bars", [(-0.3, 1.0, -0.78), (0.3, 1.0, -0.78)], 0.016, BLACK))
add(box("saddle", 0.14, 0.06, 0.26, (0, 0.82, -0.45), BLACK, bevel=0.02))
add(pipe("spine", [(0, 0.45, -0.9), (0, 0.55, 0.3)], 0.025, FRAME))
add(box("deck", 1.3, 0.06, 1.3, (0, 0.55, 0.35), WOOD))
add(box("rail_l", 0.04, 0.2, 1.3, (-0.65, 0.68, 0.35), WOOD))
add(box("rail_r", 0.04, 0.2, 1.3, (0.65, 0.68, 0.35), WOOD))
add(box("rail_b", 1.3, 0.2, 0.04, (0, 0.68, 1.0), WOOD))
for i, (x, z) in enumerate(((-0.3, 0.1), (0.3, 0.2), (-0.25, 0.7), (0.3, 0.75))):
    add(sphere("sack", 0.3, (x, 0.95, z), SACK if i % 2 else CLOTH, scale=(1, 0.85, 1.1), segs=10))
add(sphere("sack_top", 0.28, (0, 1.3, 0.45), SACK, scale=(1.1, 0.8, 1.2), segs=10))
export(out_path(), [join("prop", P)])
