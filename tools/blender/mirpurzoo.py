"""National Zoological Garden Entrance Gate, Mirpur 1, Dhaka.

Ceremonial red-brick and cream-concrete entrance arch complex straddling
Zoo Road (cx=-4640.0, cz=-7551.0), with twin octagonal flanking turrets,
ticket kiosks, and wide roadway clearance.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

BRICK    = mat("zoo_brick",    0xa84b31, 0.88)
CREAM    = mat("zoo_cream",    0xe8e0d0, 0.78)
DARK     = mat("zoo_dark",     0x202328, 0.90)
ROOF     = mat("zoo_roof",     0x2f6848, 0.76)  # green tiled turret roofs
GOLD     = mat("zoo_gold",     0xc79e44, 0.35, 0.68)
TERRACE  = mat("zoo_terrace",  0xb5aea2, 0.90)

# Roadway clearance: 18 m wide central span (-9 .. +9 along x), 7.5 m high
# ── Flanking octagonal brick turrets ──────────────────────────────────────────
for sx in (-1, 1):
    tx = sx * 12.0
    box(f"turret_plinth_{sx}", 6.4, 1.0, 6.4, (tx, 0.5, 0), TERRACE)
    cyl(f"turret_body_{sx}", 2.6, 11.0, (tx, 6.5, 0), "y", BRICK, verts=8)
    cyl(f"turret_band_{sx}", 2.85, 0.7, (tx, 7.0, 0), "y", CREAM, verts=8)
    cyl(f"turret_cornice_{sx}", 3.0, 0.8, (tx, 12.2, 0), "y", CREAM, verts=8)
    # Conical green-tiled turret cap
    cyl(f"turret_roof_{sx}", 3.2, 3.8, (tx, 14.5, 0), "y", ROOF, verts=8)
    cyl(f"turret_finial_{sx}", 0.25, 1.6, (tx, 17.0, 0), "y", GOLD, verts=8)

# ── Central ceremonial arch span over Zoo Road ────────────────────────────────
box("arch_lintel", 22.0, 3.2, 3.6, (0, 9.6, 0), BRICK)
box("arch_frieze", 23.0, 0.9, 4.0, (0, 11.6, 0), CREAM)
box("arch_crest", 10.0, 1.8, 1.2, (0, 12.9, 0), CREAM)
box("arch_medallion", 4.2, 1.2, 1.5, (0, 12.9, 0), GOLD)

# Decorative arch haunches framing the 18 m road opening
for sx in (-1, 1):
    box(f"pier_in_{sx}", 2.2, 8.2, 3.6, (sx * 8.4, 4.1, 0), CREAM)
    box(f"haunch_{sx}", 3.2, 2.2, 3.2, (sx * 6.8, 7.6, 0), CREAM, rot=(0, 0, math.radians(sx * 35)))

# ── Flanking ticket booths & boundary wing walls ──────────────────────────────
for sx in (-1, 1):
    bx = sx * 19.5
    box(f"booth_{sx}", 8.0, 4.2, 5.0, (bx, 2.1, 0), CREAM)
    box(f"booth_window_{sx}", 5.0, 1.8, 5.2, (bx, 2.4, 0), DARK)
    box(f"booth_roof_{sx}", 9.2, 0.6, 6.2, (bx, 4.5, 0), ROOF)
    # Wing wall extending outward
    box(f"wing_wall_{sx}", 12.0, 2.8, 0.7, (sx * 29.5, 1.4, 0), BRICK)
    box(f"wing_cap_{sx}", 12.2, 0.3, 0.9, (sx * 29.5, 2.95, 0), CREAM)

mirpurzoo = join("mirpurzoo", list(bpy.context.scene.objects))
meta(mirpurzoo, landmark="mirpurzoo")
export(out_path(), [mirpurzoo])
