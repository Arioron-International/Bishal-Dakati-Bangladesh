"""Hatirjheel Amphitheatre & Promenade Pylons, Hatirjheel Island, Dhaka.

Open-air lakeside amphitheatre on Hatirjheel Island (cx=2543.0, cz=-2965.0)
with stepped semicircular raked seating, lakeside stage canopy, and twin
cable-stayed promenade bridge pylons.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("hj_concrete", 0xdcd7cf, 0.78)
WHITE    = mat("hj_white",    0xf2efe8, 0.60)
TERRACE  = mat("hj_terrace",  0xc2bbb0, 0.86)
STAGE    = mat("hj_stage",    0x33373d, 0.85)
GLASS    = mat("hj_glass",    0x244760, 0.16, 0.25)
STEEL    = mat("hj_steel",    0x9ba4ad, 0.35, 0.72)
GREEN    = mat("hj_green",    0x356e3a, 0.88)

# ── Waterfront promenade plaza ────────────────────────────────────────────────
box("plaza_deck", 56.0, 0.8, 52.0, (0, 0.4, 0), TERRACE)
box("stage_pad", 24.0, 1.2, 14.0, (0, 0.6, -15.0), STAGE)

# ── Semicircular stepped amphitheatre seating (7 tiers) ─────────────────────────
N_ARCS = 13
for tier in range(7):
    r = 14.0 + tier * 2.6
    y = 1.0 + tier * 0.75
    for i in range(N_ARCS):
        a = math.radians(-78 + i * (156.0 / (N_ARCS - 1)))
        sx = r * math.sin(a)
        sz = -12.0 + r * math.cos(a)
        box(f"seat_{tier}_{i}", 4.2, 0.75, 2.5, (sx, y, sz), CONCRETE, rot=(0, -a, 0))

# Outer perimeter colonnade behind top tier
for i in range(9):
    a = math.radians(-76 + i * (152.0 / 8))
    px = 32.5 * math.sin(a)
    pz = -12.0 + 32.5 * math.cos(a)
    cyl(f"col_{i}", 0.45, 7.5, (px, 4.5, pz), "y", WHITE, verts=10)

# Sweeping segmented white canopy over the upper seating arc
for i in range(8):
    a = math.radians(-70 + i * (140.0 / 7))
    cx = 28.0 * math.sin(a)
    cz = -12.0 + 28.0 * math.cos(a)
    box(f"canopy_{i}", 7.4, 0.45, 11.0, (cx, 8.6, cz), WHITE, rot=(0, -a, 0))

# ── Stage acoustic shell & backstage pavilion ─────────────────────────────────
box("backstage", 20.0, 5.2, 5.5, (0, 3.0, -22.5), CONCRETE)
box("backstage_glass", 14.0, 3.4, 0.5, (0, 2.8, -19.7), GLASS)
box("stage_canopy", 22.0, 0.5, 10.0, (0, 7.8, -17.0), WHITE, rot=(math.radians(-8), 0, 0))

# ── Twin promenade bridge pylons with diagonal stays (signature Hatirjheel look)
for sx in (-1, 1):
    px = sx * 19.0
    box(f"pylon_{sx}", 1.2, 16.0, 1.2, (px, 8.0, -14.0), WHITE, rot=(0, 0, math.radians(sx * 8)))
    for k in range(3):
        box(f"stay_{sx}_{k}", 0.16, 12.0 - k * 2.2, 0.16,
            (px - sx * (3.5 + k * 2.5), 7.5 + k * 0.8, -14.0), STEEL, rot=(0, 0, math.radians(sx * (32 + k * 10))))

# Landscaped planters at plaza corners
for sx in (-1, 1):
    box(f"planter_{sx}", 8.0, 0.6, 5.0, (sx * 22.0, 0.9, 18.0), GREEN)

hatirjheel = join("hatirjheel", list(bpy.context.scene.objects))
meta(hatirjheel, landmark="hatirjheel")
export(out_path(), [hatirjheel])
