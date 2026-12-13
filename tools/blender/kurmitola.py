"""Kurmitola General Hospital, on Airport Road: a large multi-wing public hospital.

Fitted to its OpenStreetMap outline (101 x 76 m): two tall wings joined by a front range with a shallow
V-shaped notch in the middle of the back. Origin = footprint centroid at ground level (world x=1674.1,
z=-8313.8), turned by yaw 0.012 (see src/world/landmark-defs/kurmitola.ts). No names or emblems.

What makes it read as the hospital: two eleven-storey wings in terracotta-red cladding with white floor
bands and tall white corner piers, a lower front range linking them, rows of square windows, a white
porte-cochère at the main door, and plant rooms and tanks on the roofs.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

RED = mat("kgh_red", 0xa9503a, 0.85)
WHITE = mat("kgh_white", 0xf0ede4, 0.8)
GLASS = mat("kgh_glass", 0x2a3a44, 0.2, 0.3)
ROOF = mat("kgh_roof", 0x9c978d, 0.95)
TANK = mat("kgh_tank", 0x2b2b2b, 0.6)

FOOT = [(51.8, -46.4), (51.8, 29.4), (20, 29.3), (20.1, -8.4), (1.4, -0.8), (-8.5, -2.8), (-19, -10.2), (-19.1, 29.5),
        (-49.2, 27.2), (-49.1, -46.4)]
ST = 3.8
WEST = [(-49.1, -46.4), (-19.0, -46.4), (-19.1, 29.5), (-49.2, 27.2)]
EAST = [(20.0, -46.4), (51.8, -46.4), (51.8, 29.4), (20.0, 29.3)]
LOW = 5 * ST          # front link range
HIGH = 11 * ST + 0.6  # wings, ~42.4 m

k = Kit()
k.prism(RED, FOOT, 0, LOW)
k.prism(ROOF, FOOT, LOW, LOW + 0.05)
k.windows(GLASS, FOOT, 0, LOW, ST, w=1.6, h=1.8, pitch=3.2, sill=0.9, frame=WHITE)
k.bands(WHITE, FOOT, [f * ST - 0.2 for f in range(1, 5)], h=0.35, proud=0.15)
k.parapet(WHITE, FOOT, LOW, 1.0, 0.3)
for wing in (WEST, EAST):
    k.prism(RED, wing, LOW, HIGH)
    k.prism(ROOF, wing, HIGH, HIGH + 0.05)
    k.windows(GLASS, wing, LOW, HIGH, ST, w=1.6, h=1.8, pitch=3.2, sill=0.9, frame=WHITE)
    k.bands(WHITE, wing, [f * ST - 0.2 for f in range(5, 12)], h=0.35, proud=0.15)
    k.parapet(WHITE, wing, HIGH, 1.2, 0.35)
    for (x, z) in wing:
        k.box(WHITE, x - 1.2, x + 1.2, 0, HIGH + 1.4, z - 1.2, z + 1.2)
    xs = [p[0] for p in wing]
    zs = [p[1] for p in wing]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    k.box(WHITE, cx - 5, cx + 5, HIGH, HIGH + 4.0, cz - 4, cz + 4)
    k.cyl(TANK, cx + 9, cz + 10, 1.4, HIGH, HIGH + 2.4, n=12)
    k.cyl(TANK, cx - 9, cz + 10, 1.4, HIGH, HIGH + 2.4, n=12)

# porte-cochère at the main door in the middle of the front
EX, EZ = 0.5, -46.4
k.box(WHITE, EX - 10, EX + 10, 5.0, 5.8, EZ - 1.3, EZ + 8.0)
for x in (-8.5, 8.5):
    k.box(WHITE, EX + x - 0.6, EX + x + 0.6, 0, 5.0, EZ - 1.2, EZ)
k.box(GLASS, EX - 6, EX + 6, 0, 4.2, EZ - 0.1, EZ + 0.05)

body = k.build("kurmitola")
export(out_path(), [body])
