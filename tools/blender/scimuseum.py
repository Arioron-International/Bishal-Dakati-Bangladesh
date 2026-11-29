"""National Museum of Science & Technology — Agargaon.

OSM: 'National Museum of Science & Technology' in t/-6_-10.json
cx=-2170.4, cz=-3860.9, 114.5×85.0 m (long axis 34° off east), h=9.6.
Modelled as a low cream exhibition building: central glass drum under a dome, a front
portico on broad steps, two exhibition wings, and a separate planetarium sphere.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 114.5, 85.0

CREAM = mat("sm_cream", 0xe6dfcd, 0.75)
TERRA = mat("sm_terra", 0xb5654a, 0.7)
GLASS = mat("sm_glass", 0x7fb0c4, 0.12, 0.2)
DARK = mat("sm_dark", 0x45484d, 0.8)
STEP = mat("sm_step", 0xc9c2b2, 0.85)
GREEN = mat("sm_green", 0x5d8a4f, 0.9)
DOME = mat("sm_dome", 0xdad6ca, 0.35, 0.25)

parts = []

# plaza and lawn
parts.append(box("plaza", W, 0.4, D, (0, 0.2, 0), STEP))
parts.append(box("lawn_l", 24.0, 0.5, 26.0, (-38.0, 0.45, -26.0), GREEN))
parts.append(box("lawn_r", 24.0, 0.5, 26.0, (38.0, 0.45, -26.0), GREEN))

# exhibition wings, set slightly forward at the sides
for sx in (-1, 1):
    parts.append(box(f"wing{sx}", 36.0, 9.6, 56.0, (sx * 38.0, 5.2, 10.0), CREAM))
    parts.append(box(f"wing_cap{sx}", 37.4, 0.8, 57.4, (sx * 38.0, 10.4, 10.0), TERRA))
    for k in range(4):
        parts.append(box(f"win{sx}_{k}", 0.5, 4.0, 10.0, (sx * 56.3, 5.4, -10.0 + k * 13.0), GLASS))
        parts.append(box(f"winf{sx}_{k}", 8.0, 4.0, 0.5, (sx * 38.0 + (-12 + k * 8), 5.4, -18.25), GLASS))

# rear block linking the wings
parts.append(box("rear", 56.0, 11.0, 28.0, (0, 5.9, 26.0), CREAM))
parts.append(box("rear_cap", 57.4, 0.8, 29.4, (0, 11.8, 26.0), TERRA))

# central hall: glass drum under a dome
parts.append(cyl("drum", 17.0, 14.0, (0, 7.4, 2.0), "y", GLASS, verts=32))
parts.append(cyl("drum_ring", 17.8, 1.2, (0, 14.6, 2.0), "y", CREAM, verts=32))
parts.append(sphere("dome", 17.0, (0, 14.8, 2.0), DOME, scale=(1, 0.7, 1), segs=28))
parts.append(cyl("finial", 0.3, 6.0, (0, 29.5, 2.0), "y", DARK, verts=8))

# front portico on broad steps
for k in range(5):
    parts.append(box(f"step{k}", 34.0 - k * 1.6, 0.4, 14.0 - k * 1.6, (0, 0.6 + k * 0.4, -D / 2 + 14.0 - k * 0.8), STEP))
parts.append(box("portico_roof", 30.0, 1.4, 10.0, (0, 9.6, -D / 2 + 12.0), TERRA))
for sx in (-12.0, -6.0, 0.0, 6.0, 12.0):
    parts.append(cyl(f"pcol{sx:+.0f}", 0.9, 7.6, (sx, 5.6, -D / 2 + 16.0), "y", CREAM, verts=12))

# planetarium sphere on a low plinth, front right
parts.append(cyl("plan_plinth", 9.0, 1.0, (38.0, 0.9, -28.0), "y", STEP, verts=24))
parts.append(sphere("planetarium", 8.0, (38.0, 9.4, -28.0), DOME, segs=24))

# a rocket model on the left lawn
parts.append(cyl("rocket", 1.3, 14.0, (-38.0, 7.7, -26.0), "y", CREAM, verts=12))
parts.append(cyl("rocket_nose", 1.3, 3.0, (-38.0, 16.2, -26.0), "y", TERRA, verts=12, r2=0.1))
for a in range(3):
    ang = a * (2 * math.pi / 3)
    parts.append(box(f"fin{a}", 0.2, 3.0, 2.0, (-38.0 + math.cos(ang) * 1.6, 2.5, -26.0 + math.sin(ang) * 1.6), TERRA, rot=(0, -ang, 0)))

ob = join("scimuseum", parts)
meta(ob, landmark="scimuseum")
export(out_path(), [ob])
