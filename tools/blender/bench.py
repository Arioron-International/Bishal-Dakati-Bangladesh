"""Concrete-and-timber park / footpath bench, 1.8 m long, seat faces -z.

Prop: origin on the ground at the centre.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
CONC = mat("concrete", 0xa9a699, 0.9)
WOOD = mat("bench_wood", 0x8a6038, 0.85)
P = []
add = P.append
for x in (-0.75, 0.75):
    add(box("leg", 0.1, 0.45, 0.5, (x, 0.225, 0), CONC, bevel=0.01))
    add(box("back_leg", 0.1, 0.45, 0.08, (x, 0.65, 0.24), CONC, rot=(-0.2, 0, 0)))
for i in range(3):
    add(box("seat", 1.8, 0.04, 0.12, (0, 0.46, -0.16 + i * 0.16), WOOD, bevel=0.008))
for i in range(2):
    add(box("back", 1.8, 0.1, 0.03, (0, 0.62 + i * 0.16, 0.26 + i * 0.03), WOOD, rot=(-0.2, 0, 0)))
export(out_path(), [join("prop", P)])
