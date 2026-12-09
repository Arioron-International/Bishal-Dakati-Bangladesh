"""Bongo Bazar Shopping Complex, Fulbaria / Gulistan: Dhaka's huge wholesale clothing market.

Fitted to its OpenStreetMap outline (134 x 87 m, an L of two blocks). Origin = footprint centroid at
ground level (world x=1324.1, z=2228.4), turned by yaw 1.636 so local -z faces the market lane (see
src/world/landmark-defs/bongobazar.ts). Shop signs are blank coloured boards: no real names.

What makes it read as the market: a long, plain, three-storey concrete block in weathered cream and grey,
its ground floor one continuous row of shop fronts behind rolling shutters, the floors above crowded with
coloured signboards and small windows, broad gateway openings into the lanes, and a roofscape of
corrugated tin sawtooth sheds and water tanks.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("bb_wall", 0xcfc6ae, 0.95)
GREY = mat("bb_grey", 0x8e8b82, 0.95)
SHUTTER = mat("bb_shutter", 0x9aa1a6, 0.5, 0.6)
DARK = mat("bb_dark", 0x26231f, 0.9)
TIN = mat("bb_tin", 0x8f9a9f, 0.5, 0.6)
RUST = mat("bb_rust_tin", 0x8a5a3c, 0.7, 0.4)
TANK = mat("bb_tank", 0x1d1d1d, 0.6)
SIGNS = [mat("bb_sign_r", 0xc62828, 0.5), mat("bb_sign_y", 0xf9a825, 0.5), mat("bb_sign_b", 0x1565c0, 0.5),
         mat("bb_sign_g", 0x2e7d32, 0.5), mat("bb_sign_w", 0xf2f2ee, 0.5)]

# the OSM outline, trimmed where it overhangs Nazimuddin Road (west) and the main road (front)
FOOT = [(70.2, 9.7), (67.3, 38), (-53.0, 37.9), (-53.0, -45.3), (23.4, -45.3), (18.8, 4.3)]
ST = 4.0
H = 3 * ST

k = Kit()
k.prism(WALL, FOOT, 0, H)
k.prism(GREY, FOOT, H, H + 0.05)
k.parapet(WALL, FOOT, H, 0.9, 0.25)
k.bands(GREY, FOOT, [ST - 0.2, 2 * ST - 0.2], h=0.4, proud=0.5)  # shade slabs over each floor

i_sign = 0
for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 6.0):
    n = int(L // 3.2)
    st = (L - (n - 1) * 3.2) / 2
    for i in range(n):
        u = st + i * 3.2
        cx, cz = a[0] + ex * u, a[1] + ez * u
        gate = i % 14 == 7
        if gate:
            # a gateway into the lanes: a dark opening two bays wide
            k.obox(DARK, cx + nx * 0.03, cz + nz * 0.03, 0, 3.4, 3.0, 0.08, ex, ez)
            continue
        # rolling shutter with its ribbing
        k.obox(SHUTTER, cx + nx * 0.04, cz + nz * 0.04, 0.1, 3.2, 2.9, 0.08, ex, ez)
        for r in range(6):
            k.obox(GREY, cx + nx * 0.09, cz + nz * 0.09, 0.4 + r * 0.45, 0.45 + r * 0.45, 2.9, 0.03, ex, ez)
        # signboards and small windows on the floors above
        for f in (1, 2):
            y = f * ST
            if (i + f) % 3:
                m = SIGNS[i_sign % len(SIGNS)]
                i_sign += 1
                k.obox(m, cx + nx * 0.6, cz + nz * 0.6, y + 0.3, y + 1.3, 2.9, 0.1, ex, ez)
            k.obox(DARK, cx + nx * 0.03, cz + nz * 0.03, y + 1.6, y + 3.2, 1.6, 0.08, ex, ez)

# roof: corrugated tin sawtooth sheds and black water tanks
import math  # noqa: E402
for (x0, x1, z0, z1, m) in ((-50, 10, -39, -12, TIN), (-50, 10, -6, 30, RUST), (22, 62, 14, 32, TIN)):
    w = x1 - x0
    nb = int(w // 6)
    for j in range(nb):
        xa = x0 + j * 6
        k._add(m, [(xa, H, z0), (xa + 6, H, z0), (xa + 6, H, z1), (xa, H, z1), (xa, H + 2.2, z0), (xa, H + 2.2, z1)],
               [[0, 1, 2, 3], [0, 4, 5, 3], [1, 4, 5, 2], [0, 1, 4], [3, 5, 2]])
        k.box(GREY, xa - 0.1, xa + 0.1, H, H + 2.2, z0, z1)
for (x, z) in ((-52, 30), (-30, -41), (0, 33), (40, 35), (64, 14), (14, -41)):
    k.cyl(TANK, x, z, 0.9, H, H + 1.8, n=12)

body = k.build("bongobazar")
export(out_path(), [body])
