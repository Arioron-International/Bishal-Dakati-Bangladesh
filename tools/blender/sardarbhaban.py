"""Sardar Bhaban, Old Dhaka: a colonial-era merchant house off Dholaikhal Road.

OpenStreetMap marks it only as a point, so the model stands on the plain 48.6 x 11 m footprint just
beside that point (centroid world x=2253.3, z=3467.3), turned by yaw 1.227 so local -z faces
Lal Mohan Saha Street (see src/world/landmark-defs/sardarbhaban.ts).

What makes it read as an Old Dhaka heritage house: three tall storeys of faded ochre plaster, a
ground-floor verandah of round arches on square piers, upper floors of tall louvred green shutters
between paired pilasters, a long iron-railed balcony on the first floor, heavy cornices, and a
balustraded parapet with urns and a central pediment.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("sb_plaster", 0xd39a5a, 0.9)
TRIM = mat("sb_trim", 0xf0e3c6, 0.85)
SHUTTER = mat("sb_shutters", 0x2f6b4f, 0.7)
SHADE = mat("sb_shade", 0x4c3a2c, 0.95)
IRON = mat("sb_iron", 0x1f1f1f, 0.6, 0.6)
ROOF = mat("sb_roof", 0x8a8378, 0.95)

X0, X1, Z0, Z1 = -24.3, 24.3, -5.5, 5.5
ST = 5.2
H = 3 * ST
VD = 2.6  # ground-floor verandah depth
FOOT = [(X0, Z0), (X1, Z0), (X1, Z1), (X0, Z1)]

k = Kit()
# the house body; the ground floor steps back behind the verandah
k.box(WALL, X0, X1, 0, ST, Z0 + VD, Z1)
k.box(WALL, X0, X1, ST, H, Z0, Z1)
k.box(ROOF, X0, X1, H, H + 0.05, Z0, Z1)
k.box(SHADE, X0 + 0.3, X1 - 0.3, 0, ST - 0.6, Z0 + VD - 0.05, Z0 + VD)
k.arcade(TRIM, (X0 + 0.3, Z0 + VD), (X1 - 0.3, Z0 + VD), 0, ST, 3.4, VD - 0.3, (0, -1), pier=0.7, arch=TRIM)
# doors at the back of the verandah
for i in range(7):
    x = X0 + 3.6 + i * 6.7
    k.profile(SHUTTER, arch_pts(1.6, 0, 3.0, seg=8), x, 0.1, Z0 + VD - 0.08, 1, 0, 0.08)

# tall louvred shutters between paired pilasters on the upper floors, all four sides
for y0 in (ST, 2 * ST):
    for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT):
        kk = int(L // 3.0)
        st = (L - (kk - 1) * 3.0) / 2
        for i in range(kk):
            u = st + i * 3.0
            cx, cz = a[0] + ex * u, a[1] + ez * u
            k.obox(SHUTTER, cx + nx * 0.05, cz + nz * 0.05, y0 + 0.9, y0 + 3.9, 1.3, 0.1, ex, ez)
            k.profile(TRIM, [(-0.85, 0), (0.85, 0), (0, 0.55)], cx + nx * 0.08, y0 + 4.0, cz + nz * 0.08, ex, ez, 0.16)
            for s in (-1, 1):
                k.obox(TRIM, cx + ex * s * 1.5 + nx * 0.1, cz + ez * s * 1.5 + nz * 0.1, y0, y0 + ST - 0.3, 0.32, 0.2, ex, ez)
# cornices
k.bands(TRIM, FOOT, [ST - 0.35, 2 * ST - 0.35, H - 0.6], h=0.45, proud=0.3)
# first-floor balcony with iron railings along the front
k.box(TRIM, X0 + 0.5, X1 - 0.5, ST, ST + 0.25, Z0 - 1.2, Z0)
k.box(IRON, X0 + 0.5, X1 - 0.5, ST + 1.0, ST + 1.08, Z0 - 1.2, Z0 - 1.1)
for i in range(int((X1 - X0 - 1) / 0.25)):
    x = X0 + 0.6 + i * 0.25
    k.box(IRON, x - 0.02, x + 0.02, ST + 0.25, ST + 1.0, Z0 - 1.17, Z0 - 1.13)

# balustraded parapet with urns, and a central pediment
for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT):
    k.seg(TRIM, a, b, H, H + 0.2, 0.4, off=-0.2, n=(nx, nz), ext=0.2)
    k.seg(TRIM, a, b, H + 1.0, H + 1.2, 0.4, off=-0.2, n=(nx, nz), ext=0.2)
    for i in range(int(L / 0.35)):
        u = 0.2 + i * 0.35
        k.cyl(TRIM, a[0] + ex * u - nx * 0.2, a[1] + ez * u - nz * 0.2, 0.09, H + 0.2, H + 1.0, n=6)
    for i in range(int(L / 4.0) + 1):
        u = min(L, i * 4.0)
        px, pz = a[0] + ex * u - nx * 0.2, a[1] + ez * u - nz * 0.2
        k.obox(TRIM, px, pz, H, H + 1.4, 0.55, 0.55, ex, ez)
        k.cyl(TRIM, px, pz, 0.2, H + 1.4, H + 1.6, n=8)
        k.blob(TRIM, px, H + 1.8, pz, 0.28, n=8)
k.box(WALL, -4.5, 4.5, H, H + 2.6, Z0, Z0 + 0.6)
k.profile(TRIM, [(-5.2, 0), (5.2, 0), (0, 2.2)], 0, H + 2.6, Z0 + 0.3, 1, 0, 0.8)
k.profile(SHADE, circle_pts(0.9, 0, 16), 0, H + 1.3, Z0 - 0.02, 1, 0, 0.06)

body = k.build("sardarbhaban")
export(out_path(), [body])
