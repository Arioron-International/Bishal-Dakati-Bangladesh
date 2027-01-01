"""Parked commuter motorbike (125 cc, the most common vehicle on Dhaka's streets), on its side stand.

Prop: origin on the ground under the middle of the bike, facing -z, about 1.95 m long.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
PAINT = mat("bike_paint", 0xb3202a, 0.35, 0.25)
BLACK = mat("bike_black", 0x1a1a1a, 0.5, 0.4)
CHROME = mat("chrome", 0xd0d4d6, 0.2, 1.0)
RUBBER = mat("rubber", 0x121212, 0.9)
SEAT = mat("bike_seat", 0x1c1c20, 0.7)
LAMP = mat("bike_lamp", 0xfff2cf, 0.15, emit=0.5)
P = []
add = P.append
R = 0.31
for z in (-0.68, 0.62):
    add(torus("tyre", R - 0.05, 0.05, (0, R, z), "x", RUBBER, major=24, minor=8))
    add(cyl("hub", 0.12, 0.07, (0, R, z), "x", CHROME, verts=14))
add(pipe("fork", [(0, R, -0.68), (0, 0.78, -0.5)], 0.022, CHROME))
add(pipe("swing", [(0, R, 0.62), (0, 0.42, 0.25)], 0.025, BLACK))
add(box("frame", 0.1, 0.1, 0.8, (0, 0.5, 0.0), BLACK, bevel=0.02))
add(box("engine", 0.22, 0.26, 0.34, (0, 0.38, -0.02), BLACK, bevel=0.03))
add(box("tank", 0.2, 0.2, 0.46, (0, 0.77, -0.22), PAINT, bevel=0.07, segs=3))
add(box("seat", 0.22, 0.09, 0.62, (0, 0.78, 0.3), SEAT, bevel=0.035, segs=3))
add(box("tail", 0.16, 0.1, 0.3, (0, 0.8, 0.66), PAINT, bevel=0.04, segs=2))
add(box("fender_f", 0.1, 0.04, 0.4, (0, 0.46, -0.72), PAINT, bevel=0.015))
add(box("fender_r", 0.12, 0.04, 0.4, (0, 0.5, 0.7), PAINT, bevel=0.015))
add(pipe("bars", [(-0.36, 0.98, -0.4), (-0.12, 1.0, -0.46), (0.12, 1.0, -0.46), (0.36, 0.98, -0.4)], 0.018, CHROME))
add(sphere("headlamp", 0.1, (0, 0.98, -0.6), LAMP, scale=(1, 0.95, 0.75), segs=12))
for s in (-1, 1):
    add(sphere("mirror", 0.04, (s * 0.34, 1.12, -0.42), BLACK, scale=(1.4, 0.8, 0.4), segs=8))
add(pipe("exhaust", [(0.12, 0.28, -0.1), (0.14, 0.24, 0.5), (0.14, 0.3, 0.88)], 0.04, CHROME, res=8))
add(pipe("stand", [(-0.1, 0.34, 0.1), (-0.3, 0.0, 0.14)], 0.016, BLACK))
body = join("prop", P)
body.rotation_euler = (0, 0, math.radians(-9))  # leaning on the side stand
bpy.context.view_layer.objects.active = body
bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
export(out_path(), [body])
