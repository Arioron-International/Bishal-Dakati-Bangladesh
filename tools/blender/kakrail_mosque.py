"""Kakrail Mosque / কাকরাইল মসজিদ (Tabligh Markaz, Ramna, Dhaka).

Origin = centroid of the OSM footprint (game 1083.4, 781.4).
Main prayer hall sits on the north-central block (x: -22..+14, z: -42..+20);
south wing extends along the west side (x: -25..+4, z: +20..+54), matching the
real L-shaped OSM outline while keeping clear of Kakrail Road to the east.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CREAM = mat("mosque_cream", 0xe8e2d5, 0.55)
WHITE = mat("mosque_white", 0xf4f2ec, 0.35)
GREEN = mat("mosque_green", 0x2f6b4f, 0.45)
SLATE = mat("mosque_slate", 0x3b4046, 0.6)
GLASS = mat("mosque_glass", 0x3b5868, 0.2, 0.2)
BRASS = mat("mosque_brass", 0xc8a248, 0.25, 0.85)
PLINTH = mat("mosque_plinth", 0xb8b2a6, 0.65)


def dome(name, x, y, z, r, h_scale=0.85):
    sphere(f"{name}_bulb", r, (x, y, z), WHITE, scale=(1.0, h_scale, 1.0), segs=24)
    cyl(f"{name}_drum", r * 0.92, 1.4, (x, y - 0.5, z), "y", CREAM, verts=24)
    cyl(f"{name}_finial_base", 0.25, 0.8, (x, y + r * h_scale + 0.3, z), "y", BRASS, verts=12, r2=0.06)
    cyl(f"{name}_finial_spire", 0.06, 2.2, (x, y + r * h_scale + 1.4, z), "y", BRASS, verts=8, r2=0.01)


def minaret(name, x, z, base_y=0.6, h=32.0):
    # Square plinth
    box(f"{name}_base", 3.2, 3.0, 3.2, (x, base_y + 1.5, z), CREAM, bevel=0.05)
    # Main octagonal shaft
    cyl(f"{name}_shaft", 1.25, h - 7.0, (x, base_y + 3.0 + (h - 7.0) / 2, z), "y", WHITE, verts=8, r2=0.95)
    # Two balconies
    for by in (base_y + h * 0.45, base_y + h * 0.72):
        cyl(f"{name}_balc_{int(by)}", 1.7, 0.6, (x, by, z), "y", GREEN, verts=8)
        cyl(f"{name}_rail_{int(by)}", 1.72, 0.5, (x, by + 0.55, z), "y", WHITE, verts=8)
    # Lantern & cupola
    top_y = base_y + h - 4.0
    cyl(f"{name}_lantern", 0.85, 2.4, (x, top_y + 1.2, z), "y", GLASS, verts=8)
    dome(f"{name}_cap", x, top_y + 2.6, z, 1.05, h_scale=1.1)


# ---- 1. Stepped plinth --------------------------------------------------------------------------
box("plinth_north", 39.0, 0.6, 65.0, (-4.0, 0.3, -10.0), PLINTH)
box("plinth_south", 30.0, 0.6, 36.0, (-10.0, 0.3, 37.0), PLINTH)

# ---- 2. Main 3-storey prayer hall (north-central) -----------------------------------------------
box("hall_main", 35.0, 17.4, 60.0, (-4.0, 9.3, -10.0), CREAM, bevel=0.08)
# Parapet & green cornice trim
box("hall_cornice", 36.0, 0.8, 61.0, (-4.0, 18.2, -10.0), GREEN)
box("hall_parapet", 35.4, 1.1, 60.4, (-4.0, 19.15, -10.0), WHITE)

# Recessed colonnade bays along east facade (facing Kakrail Road) & west facade
for z in range(-34, 18, 8):
    box(f"east_bay_{z}", 0.5, 14.5, 5.2, (13.6, 8.8, z), GLASS)
    box(f"east_pier_{z}", 0.9, 16.0, 1.2, (13.8, 9.2, z + 3.8), WHITE)
    box(f"west_bay_{z}", 0.5, 14.5, 5.2, (-21.6, 8.8, z), GLASS)

# Horizontal floor bands
for fy in (5.8, 11.6):
    box(f"band_{int(fy)}", 35.8, 0.55, 60.8, (-4.0, fy, -10.0), WHITE)

# Grand eastern entrance portico
box("portico_roof", 6.0, 1.2, 16.0, (15.5, 6.2, -10.0), GREEN)
for pz in (-16.5, -10.0, -3.5):
    cyl(f"portico_col_{pz}", 0.45, 5.6, (17.5, 3.1, pz), "y", WHITE, verts=16)

# ---- 3. South wing (L-extension) ----------------------------------------------------------------
box("south_wing", 26.0, 12.2, 33.0, (-11.0, 6.7, 36.5), CREAM, bevel=0.06)
box("south_cornice", 26.8, 0.6, 33.8, (-11.0, 13.0, 36.5), GREEN)
box("south_parapet", 26.2, 0.9, 33.2, (-11.0, 13.75, 36.5), WHITE)
for z in range(24, 52, 8):
    box(f"south_east_bay_{z}", 0.5, 9.6, 4.8, (2.1, 6.4, z), GLASS)

# ---- 4. Domes & twin minarets -------------------------------------------------------------------
# Central large dome + two flanking domes on main hall roof (y = 19.7)
dome("main_dome", -4.0, 20.4, -10.0, 7.6, h_scale=0.88)
dome("north_dome", -4.0, 20.0, -28.0, 4.4, h_scale=0.85)
dome("south_dome", -4.0, 20.0, 8.0, 4.4, h_scale=0.85)

# Twin minarets at the northeast & southeast corners of the main hall
minaret("minaret_ne", 13.0, -39.0, base_y=0.6, h=33.0)
minaret("minaret_se", 13.0, 19.0, base_y=0.6, h=33.0)

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True)
print("EXPORTED", out)
