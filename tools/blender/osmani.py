"""Osmani Memorial Auditorium, Dhaka.

Civic modernist auditorium on its OpenStreetMap footprint "Osmani Memorial Auditorium"
(centroid 1508.17, 1842.07; 34.15 x 65.4 m, yaw -0.0527).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("osmani_concrete", 0xe5dfd3, 0.8)
PLINTH = mat("osmani_plinth", 0xb8b0a2, 0.9)
FIN = mat("osmani_fin", 0xd6cfc2, 0.75)
BRICK = mat("osmani_brick", 0x9c4832, 0.88)
GLASS = mat("osmani_glass", 0x22384a, 0.15, 0.2)
DARK = mat("osmani_dark", 0x1e2024, 0.9)
ROOF = mat("osmani_roof", 0x968e82, 0.95)
GOLD = mat("osmani_trim", 0xc49c48, 0.35, 0.7)

# Raised plinth (34 x 65 m)
box("plinth", 34.0, 1.2, 65.0, (0, 0.6, 0), PLINTH)

# Ceremonial steps at north (-z) and south (+z) fronts
for i in range(4):
    w = 22.0 + i * 0.8
    y = 0.15 + (3 - i) * 0.3
    box(f"step_n_{i}", w, 0.3, 0.6, (0, y, -32.8 - i * 0.55), PLINTH)
    box(f"step_s_{i}", w, 0.3, 0.6, (0, y, 32.8 + i * 0.55), PLINTH)

# Lower lobby / podium (y = 1.2 .. 7.8)
box("podium_core", 31.0, 6.6, 59.0, (0, 4.5, 0), GLASS)
# Projecting podium fascia / canopy
box("podium_roof", 33.8, 0.9, 64.2, (0, 8.15, 0), CONCRETE)
# Corner masonry piers
for sx in (-1, 1):
    for sz in (-1, 1):
        box(f"corner_{sx}_{sz}", 3.6, 6.8, 4.2, (sx * 14.8, 4.6, sz * 29.5), CONCRETE)

# Colonnade columns around the podium perimeter
for z in range(-24, 25, 6):
    for sx in (-1, 1):
        box(f"col_side_{sx}_{z}", 0.7, 6.6, 0.7, (sx * 16.1, 4.5, z), CONCRETE)
for x in range(-12, 13, 4):
    for sz in (-1, 1):
        box(f"col_end_{sz}_{x}", 0.7, 6.6, 0.7, (x, 4.5, sz * 31.2), CONCRETE)

# North entrance portico canopy
box("portico_canopy", 18.0, 1.1, 5.0, (0, 7.6, -32.0), CONCRETE)
box("portico_trim", 18.2, 0.25, 5.2, (0, 8.2, -32.0), GOLD)

# Upper auditorium volume (y = 8.6 .. 21.0)
box("upper_mass", 27.6, 12.4, 51.0, (0, 14.8, 0), CONCRETE)
# Terracotta brick accent bays on north & south upper faces
box("brick_n", 18.0, 9.5, 0.6, (0, 14.8, -25.6), BRICK)
box("brick_s", 18.0, 9.5, 0.6, (0, 14.8, 25.6), BRICK)
box("recess_n", 14.0, 7.2, 0.4, (0, 14.4, -25.8), DARK)

# Vertical concrete brise-soleil fins on east & west upper facades
for z in range(-22, 23, 2):
    for sx in (-1, 1):
        box(f"fin_{sx}_{z}", 1.1, 11.6, 0.35, (sx * 14.1, 14.6, z), FIN)

# Cantilevered ribbed auditorium roof slab + clerestory monitor
box("upper_roof_eave", 30.8, 1.1, 54.4, (0, 21.55, 0), CONCRETE)
box("upper_roof_top", 28.0, 0.4, 51.4, (0, 22.3, 0), ROOF)
box("clerestory_base", 16.0, 2.2, 34.0, (0, 23.4, 0), CONCRETE)
box("clerestory_glass", 16.4, 1.2, 34.4, (0, 23.6, 0), GLASS)
box("clerestory_cap", 17.6, 0.6, 35.6, (0, 24.7, 0), CONCRETE)

osmani = join("osmani", list(bpy.context.scene.objects))
meta(osmani, landmark="osmani")
export(out_path(), [osmani])
