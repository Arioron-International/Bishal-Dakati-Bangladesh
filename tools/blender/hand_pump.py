"""Hand-operated tube-well pump on a concrete plinth. Prop: origin on the ground, 0.5 m footprint, 1.2 m tall."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
P = []
add = P.append

CONC = mat("concrete", 0xa9a699, 0.9)
IRON = mat("pump_iron", 0x2a2f33, 0.6, 0.6)
BLUE = mat("pump_blue", 0x2a5d9a, 0.5, 0.3)
add(box("plinth", 0.9, 0.2, 0.9, (0, 0.1, 0), CONC, bevel=0.02))
add(cyl("body", 0.09, 0.8, (0, 0.6, 0), "y", BLUE, verts=10))
add(cyl("head", 0.12, 0.2, (0, 1.1, 0), "y", IRON, verts=10))
add(pipe("handle", [(0, 1.15, 0.1), (0, 1.3, -0.2), (0, 1.3, -0.5)], 0.02, IRON))
add(pipe("spout", [(0, 0.95, 0), (0, 0.9, -0.22), (0, 0.8, -0.3)], 0.03, IRON))
add(box("basin", 0.5, 0.06, 0.4, (0, 0.23, -0.35), CONC, bevel=0.01))
export(out_path(), [join("prop", P)])
