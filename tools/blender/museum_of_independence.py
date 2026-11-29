"""Museum of Independence & Swadhinata Stambha (Suhrawardy Udyan, Dhaka).

Origin = centroid of the main Museum of Independence OSM footprint (game 557.9, 1111.7),
rotated by yaw = 0.186 rad so local +z runs south along the plaza axis toward the tower.
What makes it read from the street and skyline:
- The long terracotta-brick and granite ceremonial plaza (~38 m x 162 m)
- The north reflecting pool, Shikha Chirantani (eternal flame) dais, and low concrete museum canopy
- Swadhinata Stambha: the 50 m tall illuminated glass-and-steel tower at the south end
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

BRICK = mat("plaza_brick", 0x8a4b38, 0.85)
GRANITE = mat("granite", 0xb8b2a6, 0.55)
SLATE = mat("dark_slate", 0x35383e, 0.6)
CONCRETE = mat("museum_concrete", 0x9c988e, 0.7)
WATER = mat("reflecting_pool", 0x164452, 0.08, 0.1)
STEEL = mat("tower_steel", 0x25282e, 0.35, 0.7)
GLASS = mat("tower_glass", 0x9ad4eb, 0.15, 0.1, emit=0.55, alpha=0.85)
CROWN = mat("tower_crown", 0xd8f2ff, 0.1, 0.1, emit=1.4)
FLAME = mat("eternal_flame", 0xff7b1c, 0.2, 0.0, emit=3.2)
BRONZE = mat("bronze_ring", 0x5c4428, 0.4, 0.75)

CX = -3.9  # centre of the main plaza in local x

# ---- 1. Ceremonial plaza & east terrace ---------------------------------------------------------
box("plaza_base", 38.4, 0.28, 162.0, (CX, 0.14, -8.0), GRANITE)
box("plaza_brick", 35.0, 0.04, 158.0, (CX, 0.29, -8.0), BRICK)
# East gallery / mural wall along the OSM east strip
box("east_wall", 2.6, 2.8, 124.0, (17.1, 1.4, -32.0), BRICK, bevel=0.05)
box("east_wall_coping", 2.9, 0.22, 124.4, (17.1, 2.9, -32.0), GRANITE)

# North entrance steps
for i in range(4):
    box(f"north_step_{i}", 24.0 - i * 0.8, 0.08, 1.0, (CX, 0.04 + i * 0.07, -89.5 + i * 0.9), GRANITE)

# ---- 2. Reflecting pool (northern half of plaza) ------------------------------------------------
box("pool_rim", 20.4, 0.22, 56.0, (CX, 0.38, -46.0), GRANITE)
box("pool_water", 18.2, 0.06, 53.8, (CX, 0.48, -46.0), WATER)

# ---- 3. Underground museum entrance pavilion & skylights ------------------------------------------
box("museum_canopy", 26.0, 0.45, 16.0, (CX, 3.1, 6.0), CONCRETE, bevel=0.06)
for sx in (-10.5, 10.5):
    for sz in (0.0, 12.0):
        box(f"canopy_pier_{sx}_{sz}", 1.1, 3.0, 1.1, (CX + sx, 1.65, sz), SLATE)
# Low glass skylight boxes flanking the central axis
for sx in (-12.5, 4.7):
    box(f"skylight_{sx}", 5.0, 0.7, 14.0, (sx, 0.65, -8.0), GLASS)

# ---- 4. Shikha Chirantani (Eternal Flame) dais --------------------------------------------------
cyl("flame_dais_1", 6.2, 0.35, (CX, 0.46, 28.0), "y", GRANITE, verts=24)
cyl("flame_dais_2", 4.4, 0.35, (CX, 0.80, 28.0), "y", SLATE, verts=24)
cyl("flame_bowl", 1.3, 0.55, (CX, 1.25, 28.0), "y", BRONZE, verts=16, r2=1.6)
cyl("eternal_flame", 0.55, 1.3, (CX, 1.95, 28.0), "y", FLAME, verts=12, r2=0.05)

# ---- 5. Swadhinata Stambha (50 m illuminated glass tower) ---------------------------------------
TX, TZ = -4.6, 53.3
# Stepped granite podium
box("tower_podium_1", 12.4, 1.1, 12.4, (TX, 0.82, TZ), GRANITE, bevel=0.06)
box("tower_podium_2", 10.4, 1.2, 10.4, (TX, 1.95, TZ), SLATE, bevel=0.05)

# Glass core & structural steel ribs from y = 2.55 to y = 49.5
BASE_Y = 2.55
TOP_Y = 49.5
H = TOP_Y - BASE_Y
box("tower_glass_core", 7.2, H, 7.2, (TX, BASE_Y + H / 2, TZ), GLASS)

# Four corner steel piers
for sx in (-3.65, 3.65):
    for sz in (-3.65, 3.65):
        box(f"tower_pier_{sx}_{sz}", 0.7, H + 0.6, 0.7, (TX + sx, BASE_Y + H / 2, TZ + sz), STEEL)

# Horizontal mullion rings every 4.2 m
y = BASE_Y + 4.2
idx = 0
while y < TOP_Y - 1.0:
    box(f"tower_ring_{idx}", 7.9, 0.24, 7.9, (TX, y, TZ), STEEL)
    y += 4.2
    idx += 1

# Illuminated crown at 50 m
box("tower_crown", 7.6, 0.9, 7.6, (TX, TOP_Y + 0.45, TZ), CROWN)
box("tower_cap", 6.2, 0.35, 6.2, (TX, TOP_Y + 1.05, TZ), STEEL)

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True)
print("EXPORTED", out)
