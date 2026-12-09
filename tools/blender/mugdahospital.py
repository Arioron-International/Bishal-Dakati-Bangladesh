"""Mugda Medical College & Hospital, Mugda: a large public teaching hospital.

Fitted to its OpenStreetMap outline (107 x 77 m, stepped). Origin = footprint centroid at ground level
(world x=3768.8, z=1273.7), turned by yaw 3.098 so local -z faces the hospital forecourt and Hazi Kadam Ali
Road (see src/world/landmark-defs/mugdahospital.ts). No hospital names or emblems.

What makes it read as the hospital: an eight-storey white block banded with long ribbons of blue-green
glass between white slab edges and thin vertical fins, built round light wells, a broad drop-off canopy
on round columns at the main entrance, and lift rooms and water tanks on the roof.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("mmc_white", 0xefeee8, 0.75)
GLASS = mat("mmc_glass", 0x3f7f8c, 0.12, 0.4)
GREY = mat("mmc_grey", 0xb4b2ab, 0.9)
ROOF = mat("mmc_roof", 0x9c988f, 0.95)
TANK = mat("mmc_tank", 0x2b5c88, 0.5)

FOOT = [(19.5, 15.6), (19.5, 35.6), (-52.5, 35.5), (-52.5, 15.7), (-59.7, 15.7), (-59.7, -41.2), (22.7, -41.2), (22.7, -39.1),
        (47.3, -39.2), (47.3, 13.6), (22.8, 13.6), (22.8, 15.5)]
ST = 3.8
N = 8
H = N * ST

k = Kit()
k.ring(WHITE, FOOT, 0, H, 17.0)
k.ring(ROOF, FOOT, H, H + 0.05, 17.0)
k.parapet(WHITE, FOOT, H, 1.2, 0.3)
for f in range(N):
    y = f * ST
    for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 3.0):
        k.seg(GLASS, a, b, y + 0.9, y + 2.9, 0.1, off=0.04, n=(nx, nz))
k.bands(WHITE, FOOT, [f * ST - 0.2 for f in range(1, N)], h=0.4, proud=0.35)
for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 8.0):
    for i in range(1, int(L // 4.0)):
        u = i * 4.0 + (L % 4.0) / 2
        k.obox(WHITE, a[0] + ex * u + nx * 0.3, a[1] + ez * u + nz * 0.3, 0, H, 0.25, 0.6, ex, ez)

# main entrance canopy on the front
EX, EZ = -18.0, -41.2
k.box(WHITE, EX - 13, EX + 13, 5.0, 5.8, EZ - 9.0, EZ)
for x in (-11, -3.6, 3.6, 11):
    for z in (-8.0, -3.0):
        k.cyl(WHITE, EX + x, EZ + z, 0.4, 0, 5.0, n=12)
k.box(GLASS, EX - 8, EX + 8, 0, 4.4, EZ - 0.1, EZ + 0.05)
k.box(GREY, EX - 14, EX + 14, 0, 0.15, EZ - 10, EZ)

# roof plant
for (x0, x1, z0, z1) in ((-40, -28, -36, -28), (30, 42, -34, -26), (-30, -18, 24, 32)):
    k.box(WHITE, x0, x1, H, H + 4.0, z0, z1)
    k.box(GREY, x0 - 0.3, x1 + 0.3, H + 4.0, H + 4.3, z0 - 0.3, z1 + 0.3)
for (x, z) in ((-55, -10), (-55, -2), (40, 0), (40, 8)):
    k.cyl(TANK, x, z, 1.3, H, H + 2.4, n=12)

body = k.build("mugdahospital")
export(out_path(), [body])
