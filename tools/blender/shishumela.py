"""Shishu Mela, Shyamoli: Dhaka's children's amusement park on Mirpur Road.

Fitted to its OpenStreetMap outline, an 86 x 62 m rectangle. Origin = footprint centroid at ground level
(world x=-2559.6, z=-3206.4), turned by yaw 1.911 so local -z faces Mirpur Road (see
src/world/landmark-defs/shishumela.ts). Ride names and signs are left off (fictional park furniture only).

What makes it read as the park from the street: a big Ferris wheel over the wall, a bright gateway of
striped pillars with a rainbow arch and ticket booths, a carousel with a striped conical roof, a chair
swing ride, a little train track looping round the lawn, small pavilions with coloured roofs and trees,
all inside a low painted wall with railings.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("sm_wall", 0xf0e6c8, 0.85)
RAIL = mat("sm_railing", 0x2f5d8a, 0.5, 0.5)
LAWN = mat("sm_lawn", 0x5c9a3c, 0.95)
PATH = mat("sm_path", 0xd8c8a2, 0.95)
STEEL = mat("sm_steel", 0xd9dde0, 0.35, 0.7)
COL = [mat("sm_red", 0xe53935, 0.5), mat("sm_yellow", 0xfdd835, 0.5), mat("sm_blue", 0x1e88e5, 0.5),
       mat("sm_green", 0x43a047, 0.5), mat("sm_orange", 0xfb8c00, 0.5), mat("sm_pink", 0xec407a, 0.5)]
WHITE = mat("sm_white", 0xf7f7f2, 0.7)
TRUNK = mat("sm_trunk", 0x6d4c33, 0.9)
LEAF = mat("sm_leaves", 0x3f7f2e, 0.9)
TRACK = mat("sm_track", 0x5a4a3c, 0.8, 0.4)

X0, X1, Z0, Z1 = -43.0, 43.0, -31.2, 31.2
k = Kit()
k.box(LAWN, X0, X1, 0, 0.08, Z0, Z1)

# ---- boundary: low painted wall with railings, open at the gate ---------------------------
GATE = 0.0
for (a, b) in (((X0, Z0), (GATE - 5, Z0)), ((GATE + 5, Z0), (X1, Z0)), ((X1, Z0), (X1, Z1)), ((X1, Z1), (X0, Z1)), ((X0, Z1), (X0, Z0))):
    k.seg(WALL, a, b, 0, 1.0, 0.35, ext=0.17)
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    ex, ez = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    for i in range(int(L / 0.5) + 1):
        u = i * 0.5
        k.obox(RAIL, a[0] + ex * u, a[1] + ez * u, 1.0, 2.2, 0.05, 0.05, ex, ez)
    k.seg(RAIL, a, b, 2.15, 2.25, 0.08)
    for i in range(int(L / 4) + 1):
        u = i * 4
        k.obox(WALL, a[0] + ex * u, a[1] + ez * u, 0, 2.5, 0.5, 0.5, ex, ez)

# ---- the gateway: striped pillars, rainbow arch, ticket booths ----------------------------
for sx in (-1, 1):
    px = GATE + sx * 5.0
    for i in range(8):
        k.cyl(COL[i % len(COL)], px, Z0, 0.8, i * 0.9, (i + 1) * 0.9, n=12)
    k.dome(COL[1], px, 7.2, Z0, 1.0, h=1.4, n=12, rings=4, onion=0.3, tip=0.6)
    # ticket booth beside each pillar, inside the wall
    bx = GATE + sx * 8.5
    k.box(WHITE, bx - 1.5, bx + 1.5, 0, 2.6, Z0 + 0.4, Z0 + 3.0)
    k.pyramid(COL[2 if sx < 0 else 0], bx, Z0 + 1.7, 2.6, 3.6, 3.6, 3.2)
    k.box(COL[3], bx - 1.0, bx + 1.0, 1.0, 1.9, Z0 + 0.35, Z0 + 0.45)
for i, m in enumerate(COL):
    r = 5.0 - i * 0.35
    pts = [(math.cos(math.pi * j / 16) * r, math.sin(math.pi * j / 16) * r) for j in range(17)]
    pts += [(math.cos(math.pi * j / 16) * (r - 0.35), math.sin(math.pi * j / 16) * (r - 0.35)) for j in range(16, -1, -1)]
    k.profile(m, pts, GATE, 6.0, Z0, 1, 0, 0.5)
k.box(WHITE, GATE - 3.2, GATE + 3.2, 7.0, 8.4, Z0 - 0.3, Z0 + 0.3)  # blank name board
k.box(PATH, GATE - 4, GATE + 4, 0.08, 0.12, Z0, Z0 + 14)

# ---- Ferris wheel at the back right -------------------------------------------------------
WX, WZ, WR, WH = 22.0, 16.0, 11.0, 13.5
for sz in (-1.2, 1.2):
    for sx in (-1, 1):
        k.beam(STEEL, (WX + sx * 6.5, 0, WZ + sz * 1.6), (WX, WH, WZ + sz), 0.45)
    n = 32
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        k.beam(STEEL, (WX + WR * math.cos(a0), WH + WR * math.sin(a0), WZ + sz), (WX + WR * math.cos(a1), WH + WR * math.sin(a1), WZ + sz), 0.3)
    for i in range(16):
        a = 2 * math.pi * i / 16
        k.beam(STEEL, (WX, WH, WZ + sz), (WX + WR * math.cos(a), WH + WR * math.sin(a), WZ + sz), 0.12)
k.cyl(STEEL, WX, WZ, 0.01, WH, WH, n=4)
k.beam(STEEL, (WX, WH, WZ - 1.6), (WX, WH, WZ + 1.6), 0.6)
for i in range(12):
    a = 2 * math.pi * i / 12 + 0.13
    gx, gy = WX + WR * math.cos(a), WH + WR * math.sin(a)
    k.beam(STEEL, (gx, gy, WZ - 1.2), (gx, gy, WZ + 1.2), 0.12)
    k.box(COL[i % len(COL)], gx - 0.8, gx + 0.8, gy - 2.3, gy - 0.9, WZ - 0.9, WZ + 0.9)
    k.pyramid(WHITE, gx, WZ, gy - 0.9, gy - 0.4, 1.8, 1.9)
k.box(COL[2], WX - 3, WX + 3, 0, 0.6, WZ - 2.4, WZ + 2.4)  # loading platform

# ---- carousel with a striped conical roof --------------------------------------------------
CX, CZ = -20.0, 10.0
k.cyl(WHITE, CX, CZ, 6.0, 0, 0.6, n=24)
k.cyl(COL[0], CX, CZ, 1.0, 0.6, 4.5, n=12)
for i in range(12):
    a = 2 * math.pi * i / 12
    x, z = CX + 4.8 * math.cos(a), CZ + 4.8 * math.sin(a)
    k.cyl(STEEL, x, z, 0.06, 0.6, 4.5, n=6)
    k.box(COL[(i + 1) % len(COL)], x - 0.25, x + 0.25, 1.2, 2.0, z - 0.6, z + 0.6)  # the horses, as painted blocks
for i in range(12):
    a0, a1 = 2 * math.pi * i / 12, 2 * math.pi * (i + 1) / 12
    m = COL[0] if i % 2 else WHITE
    k._add(m, [(CX, 7.5, CZ), (CX + 6.4 * math.cos(a0), 4.5, CZ + 6.4 * math.sin(a0)), (CX + 6.4 * math.cos(a1), 4.5, CZ + 6.4 * math.sin(a1)),
               (CX, 4.5, CZ)], [[0, 1, 2], [3, 2, 1]])
k.blob(COL[1], CX, 7.4, CZ, 0.5, n=8)

# ---- chair swing ride -------------------------------------------------------------------
SX, SZ = -26.0, -14.0
k.cyl(STEEL, SX, SZ, 0.6, 0, 9.0, n=12)
k.cyl(COL[4], SX, SZ, 5.5, 9.0, 9.4, n=20)
k._add(COL[1], [(SX, 11.0, SZ)] + [(SX + 5.6 * math.cos(2 * math.pi * i / 20), 9.4, SZ + 5.6 * math.sin(2 * math.pi * i / 20)) for i in range(20)],
       [[0, 1 + i, 1 + (i + 1) % 20] for i in range(20)])
for i in range(10):
    a = 2 * math.pi * i / 10
    top = (SX + 5.0 * math.cos(a), 9.0, SZ + 5.0 * math.sin(a))
    seat = (SX + 6.2 * math.cos(a), 5.0, SZ + 6.2 * math.sin(a))
    k.beam(STEEL, top, seat, 0.04)
    k.box(COL[i % len(COL)], seat[0] - 0.3, seat[0] + 0.3, seat[1] - 0.3, seat[1], seat[2] - 0.3, seat[2] + 0.3)

# ---- little train track looping round the lawn, and pavilions ------------------------------
n = 48
for i in range(n):
    a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
    for d in (0.0, 0.9):
        rx, rz = 14.0 + d, 9.0 + d
        k.beam(TRACK, (rx * math.cos(a0), 0.15, -3 + rz * math.sin(a0)), (rx * math.cos(a1), 0.15, -3 + rz * math.sin(a1)), 0.12)
for i, (x, z) in enumerate(((-6, -20), (8, -20), (34, -12), (-36, 24), (0, 26))):
    k.box(WHITE, x - 2.2, x + 2.2, 0, 0.4, z - 2.2, z + 2.2)
    for (ox, oz) in ((-1.8, -1.8), (1.8, -1.8), (1.8, 1.8), (-1.8, 1.8)):
        k.cyl(WHITE, x + ox, z + oz, 0.14, 0.4, 2.8, n=6)
    k.pyramid(COL[i % len(COL)], x, z, 2.8, 4.6, 5.0, 5.0)
# trees along the walls
for (x, z) in ((-39, -26), (-39, -5), (-39, 15), (-30, 27), (-12, 27), (39, -26), (39, -3), (39, 27), (12, -27), (-14, -27)):
    k.cyl(TRUNK, x, z, 0.25, 0, 3.2, n=8)
    k.blob(LEAF, x, 4.6, z, 2.4, n=10)

body = k.build("shishumela")
export(out_path(), [body])
