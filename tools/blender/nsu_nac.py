"""North Academic Building (NAC), North South University, Bashundhara.

Fitted to its OpenStreetMap outline: a 205 m long, stepped academic block with a long light slot cut into
it from the east. Origin = footprint centroid at ground level (world x=3356.9, z=-7868.8), turned by yaw
0.092 so the long front (local -z) faces the campus drive (see src/world/landmark-defs/nsu_nac.ts).

What makes it read as the NAC: a big six-storey block in warm terracotta brick, every floor a deep grid of
brick piers and dark glazing, white slab edges, glass stair cores, a tall glazed atrium rising above the
roof near the middle, and a broad entrance canopy on slender columns.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

BRICK = mat("nac_brick", 0xa65a3f, 0.9)
SLAB = mat("nac_slab", 0xe8e4dc, 0.8)
GLASS = mat("nac_glass", 0x22343f, 0.15, 0.3)
ATRIUM = mat("nac_atrium", 0x5a8aa6, 0.1, 0.4)
STEEL = mat("nac_steel", 0xc9cdd0, 0.35, 0.8)
ROOF = mat("nac_roof", 0x9d978c, 0.95)

FOOT = [(-1.5, -31.8), (24.2, -31.7), (41.3, -31.6), (66.8, -31.6), (66.7, -4.9), (-36, -5.1), (-36, 12.6), (77.8, 13),
        (77.9, -3.8), (109.2, -3.6), (109.3, 2.1), (121.1, 2.2), (121.1, 39.4), (43, 40.3), (-55.8, 40.3),
        (-55.8, 35.1), (-64.9, 35.1), (-64.9, 19.4), (-83.8, 19.4), (-83.8, -10.1), (-72.3, -10.1), (-72.2, -12.9),
        (-65, -12.9), (-65, -22.4), (-55, -22.3), (-55, -32), (-35.3, -31.9)]
ST = 3.7
H = 6 * ST  # 22.2 m

k = Kit()
k.prism(BRICK, FOOT, 0, H)
k.prism(ROOF, FOOT, H, H + 0.05)
k.parapet(SLAB, FOOT, H, 1.1, 0.35)
k.windows(GLASS, FOOT, 0.0, H, ST, w=2.3, h=2.5, pitch=3.0, sill=0.6, proud=0.06, min_edge=3.0)
k.bands(SLAB, FOOT, [i * ST - 0.15 for i in range(1, 6)], h=0.3, proud=0.25)
# deep brick fins every 6 m on the long walls
for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 20.0):
    for i in range(1, int(L // 6.0)):
        u = i * 6.0 + (L % 6.0) / 2
        k.obox(BRICK, a[0] + ex * u + nx * 0.45, a[1] + ez * u + nz * 0.45, 0, H + 0.6, 0.7, 0.9, ex, ez)

# glass stair cores on the front corners
for (x, z) in ((-50.0, -32.0), (62.0, -31.6)):
    k.box(GLASS, x - 3, x + 3, 0, H + 3.0, z - 0.8, z + 4.5)
    k.box(SLAB, x - 3.2, x + 3.2, H + 3.0, H + 3.4, z - 1.0, z + 4.7)

# tall atrium rising out of the roof
AX0, AX1, AZ0, AZ1 = -10.0, 30.0, 18.0, 36.0
k.box(ATRIUM, AX0, AX1, H, H + 6.5, AZ0, AZ1)
for i in range(9):
    x = AX0 + i * 5
    k.box(STEEL, x - 0.15, x + 0.15, H, H + 6.6, AZ0 - 0.1, AZ1 + 0.1)
k.box(SLAB, AX0 - 0.4, AX1 + 0.4, H + 6.5, H + 7.0, AZ0 - 0.4, AZ1 + 0.4)

# entrance canopy in the middle of the front
EX, EZ = 12.0, -31.7
k.box(SLAB, EX - 14, EX + 14, 5.4, 6.0, EZ - 7.0, EZ)
for x in (-12, -4, 4, 12):
    k.cyl(STEEL, EX + x, EZ - 6.2, 0.25, 0, 5.4, n=10)
k.box(ATRIUM, EX - 8, EX + 8, 0, 4.8, EZ - 0.1, EZ + 0.05)

body = k.build("nsu_nac")
export(out_path(), [body])
