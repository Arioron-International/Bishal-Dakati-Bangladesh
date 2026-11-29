"""National Press Club / জাতীয় প্রেস ক্লাব (Topkhana Road, Dhaka).

Origin = centroid of the OSM footprint (game 1410.3, 1612.7).
Faces north (-z) toward Topkhana Road with a cantilevered entrance portico,
horizontal brise-soleil sun-breakers, and an east auditorium wing.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CREAM = mat("npc_cream", 0xeae5da, 0.55)
WHITE = mat("npc_white", 0xf4f2ec, 0.4)
BRICK = mat("npc_brick", 0x9b4d3a, 0.75)
SLATE = mat("npc_slate", 0x35383e, 0.6)
GLASS = mat("npc_glass", 0x2c4756, 0.18, 0.25)
PLINTH = mat("npc_plinth", 0xb8b2a6, 0.7)

# ---- 1. Plinth & entrance steps (north) ---------------------------------------------------------
box("plinth", 62.0, 0.6, 33.0, (0.0, 0.3, 0.0), PLINTH)
for i in range(3):
    box(f"step_{i}", 18.0 - i * 0.6, 0.16, 1.2, (0.0, 0.08 + i * 0.16, -17.2 + i * 0.6), PLINTH)

# ---- 2. Main 4-storey press block ---------------------------------------------------------------
box("main_block", 44.0, 14.0, 26.0, (-7.0, 7.6, 1.0), CREAM, bevel=0.06)
box("main_roof_trim", 45.0, 0.9, 27.0, (-7.0, 15.0, 1.0), WHITE)

# Recessed ribbon windows & horizontal brise-soleil fins on 3 upper floors
for fy in (5.2, 8.8, 12.4):
    box(f"win_n_{int(fy)}", 38.0, 1.8, 0.4, (-7.0, fy, -11.9), GLASS)
    box(f"win_s_{int(fy)}", 38.0, 1.8, 0.4, (-7.0, fy, 13.9), GLASS)
    box(f"fin_n_{int(fy)}", 42.0, 0.28, 1.4, (-7.0, fy + 1.05, -12.4), WHITE)
    box(f"fin_s_{int(fy)}", 42.0, 0.28, 1.4, (-7.0, fy + 1.05, 14.4), WHITE)

# Vertical terracotta brick piers breaking up the north facade
for px in (-26.0, -16.5, -7.0, 2.5, 12.0):
    box(f"pier_n_{px}", 1.3, 14.4, 1.1, (px, 7.8, -12.2), BRICK)

# ---- 3. North entrance portico (facing Topkhana Road) -------------------------------------------
box("portico_canopy", 16.0, 0.7, 6.5, (-7.0, 4.4, -14.8), WHITE, bevel=0.05)
box("portico_fascia", 16.2, 0.35, 6.7, (-7.0, 4.85, -14.8), BRICK)
for sx in (-13.5, -0.5):
    cyl(f"portico_col_{sx}", 0.4, 3.8, (sx, 2.5, -16.8), "y", WHITE, verts=16)

# ---- 4. East auditorium wing --------------------------------------------------------------------
box("east_wing", 16.0, 10.5, 24.0, (22.0, 5.85, 2.0), BRICK, bevel=0.06)
box("east_wing_cap", 16.8, 0.8, 24.8, (22.0, 11.4, 2.0), CREAM)
for pz in (-6.0, 2.0, 10.0):
    box(f"east_slit_{pz}", 0.4, 6.5, 2.2, (29.9, 6.0, pz), GLASS)

# ---- 5. Rooftop stair/AC penthouse --------------------------------------------------------------
box("penthouse", 14.0, 2.8, 10.0, (-7.0, 16.8, 2.0), SLATE)

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True)
print("EXPORTED", out)
