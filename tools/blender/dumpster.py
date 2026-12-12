"""Municipal waste skip with a heap of rubbish spilling off the front, and a sack beside it.

Prop: origin on the ground at the centre, about 1.9 x 1.3 m, open side faces -z.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
BIN = mat("skip_green", 0x2c5e3d, 0.6, 0.45)
BIN_D = mat("skip_dark", 0x1b3a26, 0.7, 0.4)
RUBBISH = mat("rubbish", 0x6b5f4a, 0.95)
PLASTIC = mat("rubbish_plastic", 0xcfcfc4, 0.8)
SACK = mat("sack", 0xc9b98a, 0.95)
P = []
add = P.append
add(box("floor", 1.9, 0.08, 1.2, (0, 0.2, 0), BIN_D))
add(box("back", 1.9, 1.0, 0.06, (0, 0.72, 0.6), BIN, bevel=0.01))
for s in (-1, 1):
    add(box("side", 0.06, 1.0, 1.2, (s * 0.95, 0.72, 0), BIN, bevel=0.01))
add(box("rim", 1.96, 0.05, 0.1, (0, 1.24, 0.6), BIN_D))
for x in (-0.7, 0.7):
    add(box("foot", 0.12, 0.2, 1.1, (x, 0.1, 0), BIN_D))
add(box("heap", 1.7, 0.4, 1.0, (0, 1.1, 0), RUBBISH, bevel=0.15, segs=2))
add(sphere("heap_front", 0.5, (0, 0.34, -0.85), RUBBISH, scale=(1.5, 0.5, 1.0), segs=10))
for i, (x, y, z) in enumerate(((-0.4, 1.4, -0.1), (0.3, 1.38, 0.1), (0.1, 0.5, -1.0), (-0.5, 0.3, -0.9))):
    add(sphere("bag", 0.22, (x, y, z), PLASTIC if i % 2 else SACK, scale=(1, 0.8, 0.9), segs=8))
add(sphere("sack", 0.3, (1.4, 0.3, -0.2), SACK, scale=(1, 1.1, 0.8), segs=10))
export(out_path(), [join("prop", P)])
