"""Shaheed Suhrawardi Medical College and Hospital — Sher-e-Bangla Nagar.

OSM: 'Shaheed Suhrawardi Medical College and Hospital' in t/-6_-7.json
cx=-2235.7, cz=-2778.9, 124.5×181.1 m (long axis 79.9° off east), h=28.8.
Modelled as a comb of three long ward wings joined by a front spine block, with a
raised central entrance bay, balcony strips and a rooftop water tank. No signage.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 124.5, 181.1

BRICK = mat("ss_brick", 0xc9b8a0, 0.8)
BAND = mat("ss_band", 0xf0ebe0, 0.65)
GLASS = mat("ss_glass", 0x7da6ba, 0.14, 0.2)
ROOF = mat("ss_roof", 0x58595c, 0.85)
RED = mat("ss_red", 0x9c3b32, 0.7)
LAWN = mat("ss_lawn", 0x6a8f4e, 0.95)

parts = []

# lawn and drive
parts.append(box("grounds", W, 0.3, D, (0, 0.15, 0), LAWN))

# front spine block (towards -z), 8 storeys
SPZ = -D / 2 + 18.0
parts.append(box("spine", W - 4.0, 28.8, 30.0, (0, 14.4, SPZ), BRICK))
parts.append(box("spine_roof", W - 2.0, 1.0, 32.0, (0, 29.3, SPZ), ROOF))
for k in range(7):
    y = 4.0 + k * 3.6
    parts.append(box(f"spine_win{k}", W - 10.0, 1.8, 0.5, (0, y, SPZ - 15.2), GLASS))
    parts.append(box(f"spine_bal{k}", W - 10.0, 0.3, 1.2, (0, y - 1.0, SPZ - 15.7), BAND))

# three ward wings running back (+z)
WLEN = D - 52.0
for sx in (-44.0, 0.0, 44.0):
    parts.append(box(f"wing{sx:+.0f}", 26.0, 25.2, WLEN, (sx, 12.6, SPZ + 15.0 + WLEN / 2), BRICK))
    parts.append(box(f"wing_roof{sx:+.0f}", 27.4, 1.0, WLEN + 1.4, (sx, 25.7, SPZ + 15.0 + WLEN / 2), ROOF))
    for k in range(6):
        y = 4.0 + k * 3.6
        for s2 in (-1, 1):
            parts.append(box(f"ww{sx:+.0f}_{s2}_{k}", 0.5, 1.8, WLEN - 8.0, (sx + s2 * 13.2, y, SPZ + 15.0 + WLEN / 2), GLASS))
            parts.append(box(f"wb{sx:+.0f}_{s2}_{k}", 1.2, 0.3, WLEN - 8.0, (sx + s2 * 13.7, y - 1.0, SPZ + 15.0 + WLEN / 2), BAND))

# cross-links between wings, mid and rear
for zz in (SPZ + 15.0 + WLEN * 0.45, SPZ + 15.0 + WLEN * 0.95):
    parts.append(box(f"link{zz:.0f}", W - 20.0, 10.0, 12.0, (0, 5.0, zz), BRICK))
    parts.append(box(f"linkroof{zz:.0f}", W - 18.0, 0.8, 13.0, (0, 10.4, zz), ROOF))

# raised central entrance bay with portico
parts.append(box("entry_tower", 30.0, 38.0, 12.0, (0, 19.0, SPZ - 10.0), BAND))
parts.append(box("entry_glass", 22.0, 30.0, 0.6, (0, 16.0, SPZ - 16.3), GLASS))
parts.append(box("entry_cap", 32.0, 1.4, 14.0, (0, 38.7, SPZ - 10.0), RED))
parts.append(box("portico", 34.0, 1.2, 12.0, (0, 7.4, SPZ - 21.0), BAND))
for sx in (-14.0, -7.0, 0.0, 7.0, 14.0):
    parts.append(cyl(f"pcol{sx:+.0f}", 0.7, 7.0, (sx, 3.5, SPZ - 25.5), "y", BAND, verts=10))
for k in range(4):
    parts.append(box(f"step{k}", 34.0 - k * 2.0, 0.35, 8.0 - k * 1.2, (0, 0.5 + k * 0.35, SPZ - 28.0 + k * 0.7), BAND))

# roof water tanks and stair heads
for sx in (-44.0, 44.0):
    parts.append(cyl(f"tank{sx:+.0f}", 3.2, 4.0, (sx, 28.2, 6.0), "y", BAND, verts=14))
    parts.append(box(f"stair{sx:+.0f}", 6.0, 3.0, 6.0, (sx, 27.8, 40.0), BRICK))

ob = join("ssmch", parts)
meta(ob, landmark="ssmch")
export(out_path(), [ob])
