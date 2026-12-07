"""Salimullah Muslim Hall, University of Dhaka (1931): the university's grand residential hall.

Fitted to its OpenStreetMap outline (148 x 163 m with stair and porch projections). Origin = footprint
centroid at ground level (world x=-246.6, z=1616.9), turned by yaw 1.575 (see
src/world/landmark-defs/salimullahhall.ts).

What makes it read as the hall: a long, low, two-storey colonial range in pale cream round a great lawn
courtyard, arched windows outside and deep arched verandahs on the courtyard side, a crenellated
parapet with little domed kiosks (chhatris) on the corners, and a tall arched gate tower in the middle of
the front range.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("smh_wall", 0xeee0b8, 0.85)
TRIM = mat("smh_trim", 0xfbf8ef, 0.8)
SHADE = mat("smh_shade", 0x6b5c45, 0.95)
GLASS = mat("smh_window", 0x2d2a26, 0.5)
LAWN = mat("smh_lawn", 0x5f8f3a, 0.95)
ROOF = mat("smh_roof", 0x9a9487, 0.95)
DOME = mat("smh_dome", 0xf4efe2, 0.6)
PATH = mat("smh_path", 0xc8b898, 0.95)

FOOT = [(35.8, -61.6), (-58.9, -61.5), (-58.9, -63.4), (-56.8, -63.4), (-56.8, -67.5), (-61.3, -67.6), (-61.3, -65.6),
        (-67.3, -65.6), (-67.3, -67.1), (-71.8, -67), (-71.8, -63.4), (-70.8, -63.4), (-70.9, -58.4), (-71.9, -58.4),
        (-71.8, -53), (-70.4, -53), (-70.3, 0.2), (-76.9, 0.3), (-76.9, 6.1), (-76, 6.1), (-74, 12.9), (-76.1, 17.9),
        (-76.6, 11.2), (-76.4, 11.2), (-70.3, 25.3), (-70.3, 75.9), (-74.9, 75.9), (-75, 91.4), (-70.3, 91.4),
        (-70.3, 94), (-55.6, 94), (-55.6, 88.1), (35.8, 88.1), (35.8, 94), (49.2, 94), (49.2, 88.8), (45.1, 88.8),
        (45.1, 83), (48.7, 82.9), (48.7, 78.4), (45.1, 78.4), (45.1, 79.3), (42.7, 79.3), (42.7, 73.1), (42.7, 58.9),
        (42.7, 55.1), (47.8, 55), (47.8, 49.5), (42.7, 49.5), (42.7, 24.8), (44.2, 24.8), (44.2, 22.6), (71.8, 22.6),
        (71.8, 7.1), (71.8, 3.1), (44.2, 3.1), (44.2, 0.2), (42.7, 0.2), (42.7, -23.6), (47.8, -23.6), (47.8, -29.2),
        (42.6, -29.2), (42.6, -53), (44.2, -53), (44.2, -49.9), (48.6, -49.9), (48.6, -57.3), (45, -57.3), (45.1, -63.4),
        (49.2, -63.5), (49.2, -68.9), (44.2, -68.9), (44.2, -64.8), (38.4, -64.7), (38.4, -68.9), (34.2, -68.9),
        (34.2, -64.8), (35.8, -64.8)]
# the main ranges round the courtyard (the outline's long walls), as (a, b) with the courtyard on their inside
CORE = [(-70.3, -61.5), (42.7, -61.5), (42.7, 88.1), (-70.3, 88.1)]
D = 12.5     # wing depth
ST = 4.6     # storey
H = 2 * ST   # 9.2 m to the roof

k = Kit()
k.prism(LAWN, FOOT, 0, 0.08)
k.ring(WALL, FOOT, 0, H, D, min_edge=0.3)
k.ring(ROOF, FOOT, H, H + 0.05, D, min_edge=0.3)
k.windows(GLASS, FOOT, 0.4, H, ST, w=1.3, h=2.2, pitch=3.8, sill=0.9, arch=True, min_edge=3.5, frame=TRIM)
k.bands(TRIM, FOOT, [0.0, ST - 0.15, H - 0.35], h=0.35, proud=0.15)
# crenellated parapet: a low wall with merlons every 1.6 m
for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 0.3):
    k.seg(TRIM, a, b, H, H + 0.6, 0.35, off=-0.17, n=(nx, nz), ext=0.17)
    for i in range(int(L // 1.6)):
        u = 0.8 + i * 1.6
        k.obox(TRIM, a[0] + ex * u - nx * 0.17, a[1] + ez * u - nz * 0.17, H + 0.6, H + 1.15, 0.7, 0.35, ex, ez)

# ---- deep arched verandahs on the courtyard side, both storeys --------------------------------------
for i in range(4):
    a, b = CORE[i], CORE[(i + 1) % 4]
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = (dx * dx + dz * dz) ** 0.5
    ex, ez = dx / L, dz / L
    nx, nz = -ez, ex
    mx, mz = sum(p[0] for p in CORE) / 4, sum(p[1] for p in CORE) / 4  # turn the normal into the courtyard
    if (mx - a[0]) * nx + (mz - a[1]) * nz < 0:
        nx, nz = -nx, -nz
    p0 = (a[0] + ex * D + nx * D, a[1] + ez * D + nz * D)
    p1 = (b[0] - ex * D + nx * D, b[1] - ez * D + nz * D)
    for y0 in (0, ST):
        k.arcade(TRIM, p0, p1, y0, y0 + ST, 3.8, 2.6, (nx, nz), pier=0.55, arch=TRIM, back=SHADE)
    # a path across the lawn from the middle of each range
    mx, mz = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
    k.obox(PATH, mx + nx * 20, mz + nz * 20, 0.08, 0.12, 3.0, 40.0, nx, nz)

# ---- domed kiosks on the outer corners of the main ranges -----------------------------------------
for (x, z) in ((-70.3, -61.5), (42.7, -61.5), (42.7, 88.1), (-70.3, 88.1)):
    sx = 1 if x > 0 else -1
    sz = 1 if z > 0 else -1
    cx, cz = x - sx * 2.6, z - sz * 2.6
    for (ox, oz) in ((-1.3, -1.3), (1.3, -1.3), (1.3, 1.3), (-1.3, 1.3)):
        k.box(TRIM, cx + ox - 0.18, cx + ox + 0.18, H + 1.15, H + 3.6, cz + oz - 0.18, cz + oz + 0.18)
    k.box(TRIM, cx - 1.8, cx + 1.8, H + 3.6, H + 3.9, cz - 1.8, cz + 1.8)
    k.dome(DOME, cx, H + 3.9, cz, 1.6, h=1.9, n=16, rings=5, onion=0.25, tip=0.8)

# ---- the gate tower in the middle of the front range ----------------------------------------------
GX, GZ0 = -11.5, -61.5
GW, GD, GH = 10.0, 6.0, 15.0
k.box(WALL, GX - GW / 2, GX + GW / 2, 0, GH, GZ0 - 1.5, GZ0 + GD)
k.box(TRIM, GX - GW / 2 - 0.3, GX + GW / 2 + 0.3, GH, GH + 0.6, GZ0 - 1.8, GZ0 + GD + 0.3)
k.profile(SHADE, arch_pts(4.4, 0, 7.4, seg=12), GX, 0, GZ0 - 1.55, 1, 0, 0.12)   # the gate arch
k.profile(TRIM, arch_pts(5.4, 0, 8.2, seg=12), GX, 0, GZ0 - 1.5, 1, 0, 0.06)
for i in range(6):
    k.box(TRIM, GX - GW / 2 + 0.4 + i * 1.84, GX - GW / 2 + 1.1 + i * 1.84, GH + 0.6, GH + 1.3, GZ0 - 1.8, GZ0 - 1.1)
for sx in (-1, 1):
    tx = GX + sx * (GW / 2 - 0.9)
    k.cyl(TRIM, tx, GZ0 - 0.6, 0.9, 0, GH + 2.0, n=10)
    k.dome(DOME, tx, GH + 2.0, GZ0 - 0.6, 1.0, h=1.2, n=12, rings=4, onion=0.25, tip=0.6)
k.dome(DOME, GX, GH + 0.6, GZ0 + GD / 2 - 0.8, 2.6, h=2.8, n=20, rings=6, onion=0.2, tip=1.2)

body = k.build("salimullahhall")
export(out_path(), [body])
