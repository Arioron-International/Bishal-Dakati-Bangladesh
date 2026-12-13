"""Uttar Kutubkhali Jame Masjid, Jatrabari: a neighbourhood mosque on Mosque Road.

OpenStreetMap marks it as a point inside an unnamed 22 x 12 m footprint; the model fills that footprint
(centroid world x=4894.9, z=3851.9), turned by yaw -0.167 so local -z faces Mosque Road (see
src/world/landmark-defs/kutubkhali.ts). The lane is only a couple of metres off the front wall, so
nothing stands out past the outline.

What makes it read as the mosque: a white two-storey prayer hall with green-framed pointed-arch windows,
a row of three green domes on drums along the roof (the middle one bigger), little corner finials on
the parapet, and a slender minaret with two balconies and an onion top at the back corner.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("kk_wall", 0xf5f3ec, 0.8)
GREEN = mat("kk_green", 0x2e7d4f, 0.5)
GLASS = mat("kk_window", 0x23403a, 0.4)
DOME = mat("kk_dome", 0x3a8f5c, 0.35, 0.2)
GOLD = mat("kk_finial", 0xd4a73a, 0.3, 0.8)
ROOF = mat("kk_roof", 0xb3ada0, 0.95)

# the plain OSM outline, with its front pulled back off Mosque Road, which bends in to touch its east corner
FOOT = [(-7.6, -2.9), (-3.6, -3.6), (5.8, -3.6), (5.9, -1.9), (10.9, -1.9), (11.3, 1), (10.9, 4.4), (0.7, 6.3), (-10.8, 6.3), (-9.1, 1.9)]
ST = 3.8
H = 2 * ST


def pointed(w, spring, top, seg=5):
    right = [(-w + 2 * w * math.cos(math.radians(60) * i / seg), spring + (top - spring) * math.sin(math.radians(60) * i / seg) / math.sin(math.radians(60))) for i in range(seg + 1)]
    return [(-w, 0), (w, 0)] + right + [(-x, y) for (x, y) in reversed(right[:-1])]


k = Kit()
k.prism(WALL, FOOT, 0, H)
k.prism(ROOF, FOOT, H, H + 0.05)
for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 3.0):
    n = int(L // 2.6)
    st = (L - (n - 1) * 2.6) / 2
    for y0 in (0.4, ST + 0.2):
        for i in range(n):
            u = st + i * 2.6
            cx, cz = a[0] + ex * u + nx * 0.05, a[1] + ez * u + nz * 0.05
            k.profile(GREEN, pointed(0.75, 1.6, 2.6), cx, y0 + 0.4, cz, ex, ez, 0.08)
            k.profile(GLASS, pointed(0.55, 1.5, 2.35), cx + nx * 0.03, y0 + 0.5, cz + nz * 0.03, ex, ez, 0.08)
k.bands(GREEN, FOOT, [ST - 0.1, H - 0.3], h=0.25, proud=0.12)
k.parapet(WALL, FOOT, H, 0.9, 0.25)
for (x, z) in FOOT:
    x, z = x * 0.96, z * 0.96 + 0.1
    k.cyl(WALL, x, z, 0.25, H, H + 1.6, n=8)
    k.dome(GREEN, x, H + 1.6, z, 0.3, h=0.45, n=8, rings=3, onion=0.3)

# three domes on drums along the roof
for (x, r) in ((-5.6, 1.8), (0.0, 2.6), (5.6, 1.8)):
    k.cyl(WALL, x, 0.3, r + 0.2, H, H + 1.0, n=20)
    k.cyl(GREEN, x, 0.3, r + 0.35, H + 1.0, H + 1.2, n=20)
    k.dome(DOME, x, H + 1.2, 0.3, r, h=r * 1.25, n=20, rings=7, onion=0.35)
    k.cyl(GOLD, x, 0.3, 0.07, H + 1.2 + r * 1.25, H + 1.2 + r * 1.25 + 1.0, n=6)
    k.blob(GOLD, x, H + 1.5 + r * 1.25, 0.3, 0.18, n=8)

# the minaret at the back corner
MX, MZ = 8.2, 2.6
MH = 22.0
k.cyl(WALL, MX, MZ, 1.1, 0, MH, n=12, r2=0.85)
for y in (12.0, 18.5):
    k.cyl(GREEN, MX, MZ, 1.6, y, y + 0.3, n=12)
    for i in range(12):
        a = 2 * math.pi * i / 12
        k.cyl(WALL, MX + 1.45 * math.cos(a), MZ + 1.45 * math.sin(a), 0.06, y + 0.3, y + 1.2, n=4)
    k.cyl(GREEN, MX, MZ, 1.6, y + 1.2, y + 1.35, n=12)
k.cyl(WALL, MX, MZ, 0.9, MH, MH + 1.6, n=12)
k.dome(DOME, MX, MH + 1.6, MZ, 1.0, h=1.6, n=12, rings=5, onion=0.4)
k.cyl(GOLD, MX, MZ, 0.05, MH + 3.2, MH + 4.2, n=6)

# entrance arch on the front wall
k.profile(GREEN, pointed(1.3, 2.4, 4.0), 1.0, 0, -3.62, 1, 0, 0.06)
k.profile(GLASS, pointed(1.0, 2.2, 3.6), 1.0, 0, -3.66, 1, 0, 0.04)

body = k.build("kutubkhali")
export(out_path(), [body])
