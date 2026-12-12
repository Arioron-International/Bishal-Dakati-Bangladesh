"""Parked bicycle on its kickstand. Prop: origin on the ground, faces -z, 1.7 m long."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
P = []
add = P.append

FRAME = mat("bike_frame", 0x2a4f8a, 0.4, 0.5)
BLACK = mat("bike_black", 0x1a1a1a, 0.6, 0.3)
RUBBER = mat("rubber", 0x121212, 0.9)
CHROME = mat("chrome", 0xd0d4d6, 0.25, 1.0)
R = 0.34
for z in (-0.55, 0.55):
    add(torus("tyre", R - 0.02, 0.02, (0, R, z), "x", RUBBER, major=24, minor=6))
    add(cyl("hub", 0.04, 0.05, (0, R, z), "x", CHROME, verts=8))
add(pipe("tube1", [(0, R, 0.55), (0, 0.62, 0.2), (0, 0.66, -0.3), (0, R, -0.55)], 0.016, FRAME))
add(pipe("tube2", [(0, 0.66, -0.3), (0, 0.4, 0.2)], 0.016, FRAME))
add(pipe("tube3", [(0, 0.4, 0.2), (0, R, 0.55)], 0.014, FRAME))
add(pipe("bars", [(-0.28, 0.98, -0.42), (0, 1.0, -0.4), (0.28, 0.98, -0.42)], 0.014, CHROME))
add(pipe("stem", [(0, 0.66, -0.3), (0, 0.98, -0.4)], 0.016, CHROME))
add(box("saddle", 0.12, 0.05, 0.26, (0, 0.92, 0.22), BLACK, bevel=0.015))
add(pipe("post", [(0, 0.4, 0.2), (0, 0.9, 0.22)], 0.014, CHROME))
add(box("carrier", 0.28, 0.02, 0.4, (0, 0.62, 0.7), BLACK))
ob = join("prop", P)
ob.rotation_euler = (0, 0, math.radians(-12))
bpy.context.view_layer.objects.active = ob
bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
export(out_path(), [ob])
