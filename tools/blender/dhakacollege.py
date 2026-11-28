"""Dhaka College Main Building — Dhanmondi/New Market, colonial red-brick campus block.

OSM: 'Dhaka College Main Building' in t/-3_2.json, two footprints:
  main  cx=-1063.2, cz=971.8, 76.5×139.7 m (long axis -11.9° off east)
  annex cx=-1018.9, cz=938.4  (offset +44.3, -33.4 m from the main centroid)
Modelled as a two-storey verandah block with arched bays, a central clock tower with
dome, end pavilions with small domes, and a smaller annex wing. No signage.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 139.7, 76.5   # long axis along local x here

BRICK = mat("dc_brick", 0xa8493a, 0.85)
CREAM = mat("dc_cream", 0xeadfc6, 0.7)
ARCH = mat("dc_arch", 0x3b2a24, 0.9)
ROOF = mat("dc_roof", 0x6e3b2e, 0.85)
DOME = mat("dc_dome", 0xd8d4c4, 0.4, 0.2)
GREEN = mat("dc_green", 0x5f8a4c, 0.95)

parts = []

parts.append(box("lawn", W + 10.0, 0.3, D + 10.0, (0, 0.15, 0), GREEN))

# main two-storey block along x, front verandah to -z
MZ = -8.0
parts.append(box("main", W, 11.0, 26.0, (0, 5.5, MZ), BRICK))
parts.append(box("main_cornice", W + 1.0, 0.9, 27.0, (0, 11.4, MZ), CREAM))
parts.append(box("main_roof", W - 2.0, 0.8, 24.0, (0, 12.2, MZ), ROOF))
# verandah arcade, lower and upper
for lvl, y in ((0, 3.2), (1, 8.2)):
    parts.append(box(f"ver{lvl}", W - 6.0, 0.5, 5.0, (0, y + 2.0, MZ - 15.5), CREAM))
    n = 26
    for i in range(n):
        x = -W / 2 + 6.0 + i * ((W - 12.0) / (n - 1))
        parts.append(box(f"arch{lvl}_{i}", 2.6, 3.8, 0.5, (x, y, MZ - 13.2), ARCH))
        parts.append(cyl(f"pil{lvl}_{i}", 0.35, 5.0, (x + 2.1, y, MZ - 17.8), "y", CREAM, verts=8))

# central clock tower and dome
parts.append(box("tower", 14.0, 24.0, 14.0, (0, 12.0, MZ - 9.0), BRICK))
parts.append(box("tower_band", 15.0, 0.8, 15.0, (0, 24.4, MZ - 9.0), CREAM))
parts.append(box("clock_face", 5.0, 5.0, 0.5, (0, 20.0, MZ - 16.25), CREAM))
parts.append(cyl("tower_drum", 6.0, 5.0, (0, 27.0, MZ - 9.0), "y", CREAM, verts=20))
parts.append(sphere("tower_dome", 6.0, (0, 29.5, MZ - 9.0), DOME, scale=(1, 0.9, 1), segs=20))
parts.append(cyl("tower_spire", 0.25, 5.0, (0, 36.2, MZ - 9.0), "y", ARCH, verts=8))

# end pavilions with small domes
for sx in (-1, 1):
    px = sx * (W / 2 - 9.0)
    parts.append(box(f"pav{sx}", 18.0, 15.0, 22.0, (px, 7.5, MZ - 3.0), BRICK))
    parts.append(box(f"pav_cap{sx}", 19.0, 0.9, 23.0, (px, 15.4, MZ - 3.0), CREAM))
    parts.append(sphere(f"pav_dome{sx}", 5.0, (px, 16.2, MZ - 3.0), DOME, scale=(1, 0.8, 1), segs=16))

# rear classroom wing running back (+z)
parts.append(box("rear", 22.0, 10.0, 34.0, (-30.0, 5.0, 22.0), BRICK))
parts.append(box("rear_cap", 23.0, 0.8, 35.0, (-30.0, 10.4, 22.0), CREAM))
for k in range(5):
    parts.append(box(f"rw{k}", 0.5, 3.0, 4.0, (-30.0 - 11.25, 6.0, 8.0 + k * 7.0), ARCH))

# annex: world offset (+44.3, -33.4) from the main centroid; with yaw -1.363 rad that is
# local (-23.6, -50.2). Its 59.9 m side runs along local x, 53.1 m along local z.
AX, AZ = -23.6, -50.2
parts.append(box("annex", 59.9, 9.0, 53.1, (AX, 4.5, AZ), BRICK))
parts.append(box("annex_cap", 61.0, 0.8, 54.2, (AX, 9.4, AZ), CREAM))
for i in range(9):
    parts.append(box(f"aw{i}", 3.0, 3.2, 0.5, (AX - 24.0 + i * 6.0, 4.5, AZ - 26.8), ARCH))

ob = join("dhakacollege", parts)
meta(ob, landmark="dhakacollege")
export(out_path(), [ob])
