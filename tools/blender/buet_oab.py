"""BUET Old Academic Building (OAB), Bangladesh University of Engineering and Technology, Palashi.

Fitted to its OpenStreetMap outline: a 73 m front block on the campus road and a 155 m range behind it,
both built round courtyards. Origin = footprint centroid at ground level (world x=-9.9, z=1792.3), turned
by yaw -0.214 so local -z faces the road (see src/world/landmark-defs/buet_oab.ts).

What makes it read as the OAB: three storeys of exposed red brick with white string courses and white-framed
arched windows, two slightly projecting corner pavilions on the front, and a pedimented white entrance porch
on columns in the middle of the front, under a flat roof with a plain white parapet.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

BRICK = mat("oab_brick", 0x9a4632, 0.9)
WHITE = mat("oab_white", 0xf1ede2, 0.8)
GLASS = mat("oab_window", 0x262a2c, 0.4, 0.1)
ROOF = mat("oab_roof", 0x8f897d, 0.95)
COURT = mat("oab_court", 0x6d8f45, 0.95)
STEP = mat("oab_steps", 0xb8b0a0, 0.9)

FOOT = [(-74.5, 17.3), (-74.7, 68.2), (80.6, 68.2), (80.8, 14.9), (35.1, 14.9), (35.1, -21.6), (20.2, -21.6), (20.1, -18),
        (2.3, -18), (2.3, -19.9), (-5, -19.9), (-5, -18), (-21.2, -18), (-21.2, -22.7), (-37.7, -22.7), (-37.8, 17.3)]
ST = 4.0
H = 3 * ST + 0.6

k = Kit()
k.prism(COURT, FOOT, 0, 0.08)
k.ring(BRICK, FOOT, 0, H, 11.5)
k.ring(ROOF, FOOT, H, H + 0.05, 11.5)
k.windows(GLASS, FOOT, 0.6, H, ST, w=1.3, h=2.1, pitch=3.3, sill=0.8, arch=True, frame=WHITE)
k.bands(WHITE, FOOT, [0.0, 0.5, ST + 0.45, 2 * ST + 0.45, H - 0.4], h=0.3, proud=0.12)
k.parapet(WHITE, FOOT, H, 1.0, 0.3)

# corner pavilions: a storey higher, with white quoins
for (x0, x1, z0) in ((-37.7, -21.2, -22.7), (20.2, 35.1, -21.6)):
    k.box(BRICK, x0, x1, H, H + 3.4, z0, z0 + 12)
    k.box(WHITE, x0 - 0.2, x1 + 0.2, H + 3.4, H + 4.0, z0 - 0.2, z0 + 12.2)
    for x in (x0, x1):
        for i in range(int((H + 3.4) // 1.2)):
            k.box(WHITE, x - 0.35, x + 0.35, i * 1.2, i * 1.2 + 0.6, z0 - 0.12, z0 + 0.7)
    mid = (x0 + x1) / 2
    k.profile(GLASS, arch_pts(1.8, 0, 2.4, seg=10), mid, H + 0.5, z0 - 0.06, 1, 0, 0.1)

# entrance porch with a pediment
PX, PZ = -1.3, -19.9
for i, d in enumerate((5.6, 5.1, 4.6)):
    k.box(STEP, PX - 7 + i * 0.3, PX + 7 - i * 0.3, i * 0.2, (i + 1) * 0.2, PZ - d, PZ)
for x in (-5.5, -2.0, 2.0, 5.5):
    k.cyl(WHITE, PX + x, PZ - 4.3, 0.42, 0.6, 2 * ST, n=12)
k.box(WHITE, PX - 6.6, PX + 6.6, 2 * ST, 2 * ST + 0.9, PZ - 5.0, PZ)
k.profile(WHITE, [(-6.8, 0), (6.8, 0), (0, 2.6)], PX, 2 * ST + 0.9, PZ - 4.6, 1, 0, 0.8)
k.profile(BRICK, [(-5.6, 0.35), (5.6, 0.35), (0, 2.1)], PX, 2 * ST + 0.9, PZ - 5.05, 1, 0, 0.1)
k.profile(GLASS, arch_pts(3.0, 0, 4.2, seg=12), PX, 0.6, PZ - 0.06, 1, 0, 0.12)

body = k.build("buet_oab")
export(out_path(), [body])
