"""Shaheed Suhrawardi Indoor Stadium, Mirpur: the national indoor sports arena.

Fitted to its OpenStreetMap outline, an 80 x 72 m rectangle. Origin =
footprint centroid at ground level (world x=-2709.1, z=-7476.5), turned by yaw -1.344 so local -z faces
Begum Rokeya Sharani (see src/world/landmark-defs/indoorstadium.ts).

What makes it read as the arena: a broad, low hall filling its plot, wrapped in close-set concrete fins
with dark glazing between them under a deep fascia with a blue band, a great shallow dome over the arena
ribbed like an umbrella and capped with a glazed lantern, and wide canopied entrances on the front and both
sides.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONC = mat("ssis_concrete", 0xd6d1c6, 0.8)
GLASS = mat("ssis_glass", 0x23333d, 0.2, 0.3)
ROOF = mat("ssis_roof", 0xb9bcbc, 0.5, 0.5)
RIB = mat("ssis_rib", 0xe8e5de, 0.7)
PAVE = mat("ssis_plaza", 0xbdb5a6, 0.95)
BAND = mat("ssis_band", 0x1f5f8b, 0.5)

X0, X1, Z0, Z1 = -39.8, 39.9, -35.8, 35.8
R = 33.0       # dome radius
DH = 12.0      # hall height
RISE = 9.0     # dome rise
N = 36         # ribs

k = Kit()
FOOT = [(X0, Z0), (X1, Z0), (X1, Z1), (X0, Z1)]
# the hall fills its plot: a low square drum of concrete fins and dark glazing round the arena
k.box(CONC, X0, X1, 0, 1.2, Z0, Z1)
k.box(GLASS, X0 + 0.4, X1 - 0.4, 1.2, DH, Z0 + 0.4, Z1 - 0.4)
for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT):
    for i in range(int(L // 3.0) + 1):
        u = min(L, i * 3.0 + (L % 3.0) / 2)
        k.obox(RIB, a[0] + ex * u - nx * 0.45, a[1] + ez * u - nz * 0.45, 1.2, DH, 0.6, 0.9, ex, ez)
k.box(CONC, X0, X1, DH, DH + 1.4, Z0, Z1)                                 # deep fascia round the roof
k.bands(BAND, FOOT, [DH + 0.5], h=0.4, proud=0.06)
k.box(ROOF, X0 + 0.5, X1 - 0.5, DH + 1.4, DH + 1.45, Z0 + 0.5, Z1 - 0.5)  # flat roof round the dome
# the great shallow dome over the arena, ribbed like an umbrella, with a glazed lantern
k.cyl(CONC, 0, 0, R + 0.8, DH + 1.4, DH + 2.6, n=72)
k.dome(ROOF, 0, DH + 2.6, 0, R + 0.4, h=RISE, n=72, rings=10)
for i in range(N):
    a = 2 * math.pi * i / N
    pts = []
    for j in range(9):
        t = j / 10
        rr = (R + 0.4) * math.cos(t * math.pi / 2) + 0.15
        pts.append((rr * math.cos(a), DH + 2.6 + RISE * math.sin(t * math.pi / 2) + 0.15, rr * math.sin(a)))
    for p, q in zip(pts, pts[1:]):
        k.beam(RIB, p, q, 0.5, 0.35)
TOP = DH + 2.6 + RISE
k.cyl(GLASS, 0, 0, 6.0, TOP - 0.6, TOP + 1.6, n=24)
k.cyl(CONC, 0, 0, 6.6, TOP + 1.6, TOP + 2.0, n=24)

# canopied entrances on the front and the two sides, the canopies cantilevered off the fascia
for (ex, ez, d) in ((0, -1, -Z0), (1, 0, X1), (-1, 0, -X0)):
    nx, nz = ez, -ex  # along the entrance face
    cx, cz = ex * (d + 2.5), ez * (d + 2.5)
    k.obox(CONC, cx, cz, 5.2, 6.0, 18.0, 5.0, nx, nz)
    k.obox(BAND, cx + ex * 2.5, cz + ez * 2.5, 5.2, 6.0, 18.2, 0.3, nx, nz)
    k.obox(GLASS, ex * (d - 0.35), ez * (d - 0.35), 0, 4.6, 12.0, 0.3, nx, nz)
    for st in range(3):
        k.obox(PAVE, cx + ex * (st * 0.6 - 0.6), cz + ez * (st * 0.6 - 0.6), 0, 0.6 - st * 0.18, 16.0, 1.2, nx, nz)

body = k.build("indoorstadium")
export(out_path(), [body])
