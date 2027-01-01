"""Pole-mounted-style ground transformer cabinet behind a wire cage. Prop: origin on the ground, 1.4 x 1.4 m, 2.6 m tall."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
P = []
add = P.append

CAGE = mat("cage_steel", 0x4a4f54, 0.5, 0.6)
TANK = mat("trafo_grey", 0x7b8288, 0.55, 0.4)
RED = mat("warn_red", 0xb02020, 0.5)
CONC = mat("concrete", 0xa9a699, 0.9)
add(box("plinth", 1.4, 0.2, 1.4, (0, 0.1, 0), CONC, bevel=0.02))
add(box("tank", 0.9, 1.0, 0.7, (0, 0.8, 0), TANK, bevel=0.04))
for x in (-0.28, 0, 0.28):
    add(cyl("bushing", 0.05, 0.3, (x, 1.45, 0), "y", mat("porcelain", 0xd9c9b0, 0.4), verts=8))
for x in (-0.7, 0.7):
    for z in (-0.7, 0.7):
        add(box("cage_post", 0.05, 2.2, 0.05, (x, 1.3, z), CAGE))
for y in (0.5, 1.2, 1.9, 2.4):
    add(pipe("cage_rail", [(-0.7, y, -0.7), (0.7, y, -0.7), (0.7, y, 0.7), (-0.7, y, 0.7)], 0.015, CAGE, closed=True))
add(box("warning", 0.3, 0.2, 0.02, (0, 1.6, -0.72), RED))
export(out_path(), [join("prop", P)])
