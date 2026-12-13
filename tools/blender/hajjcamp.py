"""Hajj Camp, Ashkona (near Hazrat Shahjalal International Airport), where pilgrims gather before flying.

Fitted to its OpenStreetMap outline (109 x 136 m, stepped). Origin = footprint centroid at ground level
(world x=1906.3, z=-11765.2), turned by yaw 0.101 (see src/world/landmark-defs/hajjcamp.ts).

What makes it read as the camp: a broad white four-storey podium of tall pointed-arch windows with green
string courses, a taller central block rising to about 40 m out of the middle of it with a green dome on
top, and a tall pointed-arch portal in the middle of the front with a deep entrance canopy.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("hajj_wall", 0xf3f1ea, 0.8)
GREEN = mat("hajj_green", 0x1f6b43, 0.6)
GLASS = mat("hajj_window", 0x2f4a52, 0.25, 0.2)
ROOF = mat("hajj_roof", 0xa8a49b, 0.95)
DOME = mat("hajj_dome", 0x2e7d4f, 0.35, 0.3)
GOLD = mat("hajj_finial", 0xd4a73a, 0.3, 0.8)
PAVE = mat("hajj_paving", 0xcfc8b8, 0.9)

def pointed_arch(w, spring, top, seg=6):
    """Two-centred (pointed) arch outline, 2w wide, springing at y=spring and peaking at y=top."""
    right = [(-w + 2 * w * math.cos(math.radians(60) * i / seg), spring + (top - spring) * math.sin(math.radians(60) * i / seg) / math.sin(math.radians(60))) for i in range(seg + 1)]
    left = [(-x, y) for (x, y) in reversed(right[:-1])]
    return [(-w, 0), (w, 0)] + right + left


FOOT = [(-22.7, -63.3), (-22.6, -56), (-30.8, -55.8), (-30.7, -52.1), (-37.2, -51.9), (-36.6, -30.6), (-44.8, -30.5),
        (-43.6, 16.1), (-5.5, 15.2), (-7.3, 24.6), (-45.4, 27.1), (-46.8, 41.5), (-16.1, 39.3), (-22.1, 54.2), (-29.6, 55.9),
        (-28.8, 72.2), (48.4, 72.1), (48.1, 59.4), (38.8, 59.6), (38.4, 42), (62, 41.5), (60.8, -8.1), (44.8, -7.8),
        (43.8, -47.3), (24.4, -46.9), (24.2, -53.5), (19.2, -53.3), (18.9, -64.2)]
ST = 4.2
PH = 4 * ST  # podium, 16.8 m
TOWER = [(-30, -25), (40, -25), (40, 10), (-30, 10)]
TH = PH + 6 * ST  # 42 m

k = Kit()
k.prism(WALL, FOOT, 0, PH)
k.prism(ROOF, FOOT, PH, PH + 0.05)
k.parapet(WALL, FOOT, PH, 1.1, 0.35)
k.windows(GLASS, FOOT, 0.3, PH, ST, w=1.5, h=2.7, pitch=3.5, sill=0.7, arch=True, min_edge=4.0)
k.bands(GREEN, FOOT, [ST - 0.25, 2 * ST - 0.25, 3 * ST - 0.25, PH - 0.5], h=0.3, proud=0.12)

# ---- the central block and its dome ---------------------------------------------------------
k.prism(WALL, TOWER, PH, TH)
k.prism(ROOF, TOWER, TH, TH + 0.05)
k.windows(GLASS, TOWER, PH, TH, ST, w=1.4, h=2.6, pitch=3.5, sill=0.7, arch=True)
k.bands(GREEN, TOWER, [PH + i * ST - 0.25 for i in range(1, 7)], h=0.25, proud=0.1)
# crenellated crown of little pointed merlons round the top
for a, b, L, (ex, ez), (nx, nz) in edges_out(TOWER):
    k.seg(WALL, a, b, TH, TH + 1.0, 0.4, off=-0.2, n=(nx, nz), ext=0.2)
    for i in range(int(L // 2.0)):
        u = 1.0 + i * 2.0
        k.profile(GREEN, [(-0.5, 0), (0.5, 0), (0, 1.0)], a[0] + ex * u - nx * 0.2, TH + 1.0, a[1] + ez * u - nz * 0.2, ex, ez, 0.3)
DX, DZ = 5.0, -7.5
k.cyl(WALL, DX, DZ, 8.0, TH, TH + 3.0, n=24)
for i in range(12):
    a = 2 * math.pi * i / 12
    k.profile(GLASS, arch_pts(1.2, 0, 2.0, seg=6), DX + 8.05 * math.cos(a), TH + 0.4, DZ + 8.05 * math.sin(a),
              -math.sin(a), math.cos(a), 0.1)
k.dome(DOME, DX, TH + 3.0, DZ, 7.6, h=8.0, n=24, rings=8, onion=0.15)
k.cyl(GOLD, DX, DZ, 0.25, TH + 11.0, TH + 13.5, n=8, r2=0.05)
k.blob(GOLD, DX, TH + 11.4, DZ, 0.5, n=8)
# slim corner minarets on the central block
for (x, z) in ((-30, -25), (40, -25), (40, 10), (-30, 10)):
    k.cyl(WALL, x, z, 1.1, PH, TH + 6.0, n=12)
    k.cyl(GREEN, x, z, 1.5, TH + 1.0, TH + 1.5, n=12)
    k.dome(DOME, x, TH + 6.0, z, 1.2, h=1.8, n=12, rings=4, onion=0.3)
    k.cyl(GOLD, x, z, 0.08, TH + 7.8, TH + 9.0, n=6)

# ---- the pointed-arch portal and entrance canopy on the front -------------------------------
PX, PZ = -2.0, -63.8
k.box(WALL, PX - 7.5, PX + 7.5, 0, PH + 5.0, PZ - 1.6, PZ + 1.0)
pointed = pointed_arch(3.6, 9.0, 14.0)
k.profile(GLASS, pointed, PX, 0, PZ - 1.65, 1, 0, 0.12)
k.box(GREEN, PX - 7.7, PX + 7.7, PH + 4.4, PH + 5.0, PZ - 1.8, PZ + 1.0)
k.box(WALL, PX - 9, PX + 9, 6.0, 6.6, PZ - 1.6, PZ - 0.6)
k.box(PAVE, PX - 12, PX + 12, 0, 0.1, PZ - 4.0, PZ)

body = k.build("hajjcamp")
export(out_path(), [body])
