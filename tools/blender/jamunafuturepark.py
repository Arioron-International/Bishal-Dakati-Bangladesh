"""Jamuna Future Park, Kuril / Bashundhara: one of the largest shopping malls in South Asia.

Fitted to its OpenStreetMap outline: a 227 x 210 m block whose east end bows out in a long curve.
Origin = footprint centroid at ground level (world x=3136.9, z=-7658.7), turned by yaw -2.911 so local -z
faces the main forecourt (see src/world/landmark-defs/jamunafuturepark.ts).

What makes it read as the mall: a huge, low, horizontal box, four tall shopping levels wrapped in
alternating bands of pale cladding and blue-tinted glass, a tall glazed entrance atrium under a curved
glass vault in the middle of the front with a wide canopy over the drop-off, a blank sign band above it
(no real branding), and a long glass skylight vault down the middle of the flat roof with plant rooms
dotted round it.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CLAD = mat("jfp_cladding", 0xd9d0bf, 0.6, 0.1)
GLASS = mat("jfp_glass", 0x2f5a78, 0.12, 0.4)
DARK = mat("jfp_dark", 0x263038, 0.5, 0.2)
ROOF = mat("jfp_roof", 0xa7a39a, 0.95)
STEEL = mat("jfp_steel", 0xbfc4c8, 0.35, 0.8)
SIGN = mat("jfp_sign", 0xf5f5f2, 0.4, emit=0.15)
PLANT = mat("jfp_plant", 0x8d8a84, 0.8, 0.3)
PAVE = mat("jfp_paving", 0xc4bdb0, 0.9)

FOOT = [(56.9, 119), (-145.6, 119.1), (-147.1, 13.2), (-144.9, -89.2), (-44.6, -89.9), (53.7, -90.4), (65.5, -56.1),
        (71.9, -22.2), (79.7, -4.6), (78.7, 18.5), (75.3, 83)]
LV = 4.8
H = 4 * LV  # 19.2 m

k = Kit()
k.prism(CLAD, FOOT, 0, H)
k.prism(ROOF, FOOT, H, H + 0.05)
k.parapet(CLAD, FOOT, H, 1.2, 0.4)
# glass ribbons on every level, set into the cladding
for i in range(4):
    y0 = i * LV + (0.6 if i else 0.0)
    for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 2.0):
        k.seg(GLASS if i else DARK, a, b, y0, y0 + (2.6 if i else 3.6), 0.12, off=0.05, n=(nx, nz))
    # thin vertical mullions every 6 m over the ribbons
    for a, b, L, (ex, ez), (nx, nz) in edges_out(FOOT, 6.0):
        for j in range(1, int(L // 6)):
            u = j * 6
            k.obox(STEEL, a[0] + ex * u + nx * 0.14, a[1] + ez * u + nz * 0.14, y0, y0 + (2.6 if i else 3.6), 0.18, 0.14, ex, ez)

# ---- the glazed entrance atrium in the middle of the front -------------------------------------
AX, AZ = -44.6, -89.9
AW, AD, AH = 30.0, 8.0, H + 4.0
k.box(GLASS, AX - AW / 2, AX + AW / 2, 0, AH, AZ - AD, AZ + 0.5)
for j in range(7):
    x = AX - AW / 2 + j * AW / 6
    k.box(STEEL, x - 0.2, x + 0.2, 0, AH, AZ - AD - 0.15, AZ - AD + 0.25)
for y in (LV, 2 * LV, 3 * LV):
    k.box(STEEL, AX - AW / 2, AX + AW / 2, y - 0.2, y + 0.2, AZ - AD - 0.15, AZ - AD + 0.25)
k.vault(GLASS, (AX - AW / 2, AZ - AD / 2 + 0.25), (AX + AW / 2, AZ - AD / 2 + 0.25), AH, 3.0, AD + 0.5, n=10)
for x in (AX - AW / 2, AX + AW / 2):
    k.profile(STEEL, [(-(AD + 0.5) / 2, 0)] + [(-(AD + 0.5) / 2 * math.cos(math.pi * i / 10),
              3.0 * math.sin(math.pi * i / 10)) for i in range(11)], x, AH, AZ - AD / 2 + 0.25, 0, 1, 0.5)
# blank sign band (no real branding) and the drop-off canopy
k.box(SIGN, AX - 22, AX + 22, H - 3.2, H - 0.4, AZ - 0.5, AZ - 0.1)
# (the forecourt road runs only about 12 m off the front wall, so the canopy columns stay well back from it)
k.box(STEEL, AX - 26, AX + 26, 5.6, 6.2, AZ - 11, AZ - AD)
for x in (AX - 24, AX - 12, AX + 12, AX + 24):
    k.cyl(STEEL, x, AZ - 9.4, 0.3, 0, 5.6, n=10)
k.box(PAVE, AX - 30, AX + 30, 0, 0.12, AZ - 11, AZ)

# two more entrances on the long sides
for (x0, x1, z0, z1) in ((-147.1 - 4, -147.1 + 0.5, -20, 0), (-30, -10, 119.1 - 0.5, 119.1 + 4)):
    k.box(GLASS, x0, x1, 0, 2 * LV, z0, z1)
    k.box(STEEL, min(x0, x1) - 1, max(x0, x1) + 1, 2 * LV, 2 * LV + 0.6, z0 - 1, z1 + 1)

# ---- roof: a long skylight vault and plant rooms ------------------------------------------------
k.vault(GLASS, (-125, 15), (45, 15), H, 4.0, 14, n=10)
for x in range(-120, 50, 10):
    k.profile(STEEL, [(-7.0 * math.cos(math.pi * i / 10), 4.0 * math.sin(math.pi * i / 10)) for i in range(11)]
              + [(6.6, 0.0)] + [(6.6 * math.cos(math.pi * (10 - i) / 10), 3.6 * math.sin(math.pi * (10 - i) / 10)) for i in range(1, 10)]
              + [(-6.6, 0.0)], x, H, 15, 0, 1, 0.3)
for (x, z, w, d) in ((-110, 70, 18, 12), (-60, 85, 14, 10), (10, 75, 16, 12), (-100, -50, 14, 10), (0, -55, 18, 12),
                     (45, -20, 10, 10)):
    k.box(PLANT, x - w / 2, x + w / 2, H, H + 3.2, z - d / 2, z + d / 2)
    for i in range(int(w // 3)):
        k.cyl(DARK, x - w / 2 + 1.5 + i * 3, z, 1.0, H + 3.2, H + 3.6, n=10)

body = k.build("jamunafuturepark")
export(out_path(), [body])
