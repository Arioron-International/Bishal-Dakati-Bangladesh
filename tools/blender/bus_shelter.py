"""Roadside bus shelter: steel frame, sloped tin roof, bench and a route board. Prop: opening faces -z, 3.2 x 1.4 m."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
P = []
add = P.append

STEEL = mat("shelter_steel", 0x3a4048, 0.5, 0.6)
ROOF = mat("shelter_roof", 0x2f7a5a, 0.5, 0.3)
GLASS = mat("shelter_glass", 0x9fc3cc, 0.1, 0.0, alpha=0.35)
BENCH = mat("shelter_bench", 0x8a6038, 0.85)
BOARD = mat("shelter_board", 0xf2c21b, 0.5)
for x in (-1.5, 1.5):
    add(box("post_f", 0.08, 2.5, 0.08, (x, 1.25, -0.6), STEEL))
    add(box("post_b", 0.08, 2.2, 0.08, (x, 1.1, 0.6), STEEL))
add(box("roof", 3.4, 0.06, 1.5, (0, 2.45, 0), ROOF, rot=(0.14, 0, 0)))
add(box("back_glass", 3.0, 1.4, 0.03, (0, 1.2, 0.6), GLASS))
add(box("side_glass", 0.03, 1.4, 1.2, (-1.5, 1.2, 0), GLASS))
add(box("bench", 2.4, 0.05, 0.4, (0, 0.5, 0.35), BENCH))
for x in (-1.0, 1.0):
    add(box("bench_leg", 0.05, 0.5, 0.35, (x, 0.25, 0.35), STEEL))
add(box("route_board", 0.6, 0.9, 0.04, (1.65, 1.4, -0.6), BOARD))
add(pipe("pole", [(1.65, 0, -0.6), (1.65, 2.2, -0.6)], 0.035, STEEL))
export(out_path(), [join("prop", P)])
