"""Bashundhara City — big Panthapath shopping mall and office tower.

OSM: 'Bashundhara City' in t/-1_-3.json
cx=-243.5, cz=-805.2, 147.7×116.7 m (long axis 11.7° off east), h=25.6 in OSM.
Modelled as a glass-banded retail podium with a central entrance atrium and dome,
and an office tower rising from the back half. No signage or logos.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 147.7, 116.7

GLASS = mat("bc_glass", 0x6fa3b8, 0.12, 0.2)
TGLASS = mat("bc_tglass", 0x4f86a8, 0.10, 0.25)
CONC = mat("bc_conc", 0xd9d4c8, 0.75)
FIN = mat("bc_fin", 0xf1efe8, 0.6)
DARK = mat("bc_dark", 0x3b3d42, 0.8)
WARM = mat("bc_warm", 0xb9825a, 0.7)

parts = []

# retail podium, 26 m
parts.append(box("podium", W, 26.0, D, (0, 13.0, 0), CONC))
parts.append(box("podium_cap", W + 1.2, 1.2, D + 1.2, (0, 26.4, 0), FIN))
parts.append(box("podium_plinth", W + 1.6, 1.4, D + 1.6, (0, 0.7, 0), DARK))

# glass bands on all four faces, one per retail level
for k in range(5):
    y = 4.2 + k * 4.5
    parts.append(box(f"band_f{k}", W - 8, 2.8, 0.6, (0, y, -D / 2 - 0.3), GLASS))
    parts.append(box(f"band_b{k}", W - 8, 2.8, 0.6, (0, y, D / 2 + 0.3), GLASS))
    parts.append(box(f"band_l{k}", 0.6, 2.8, D - 8, (-W / 2 - 0.3, y, 0), GLASS))
    parts.append(box(f"band_r{k}", 0.6, 2.8, D - 8, (W / 2 + 0.3, y, 0), GLASS))

# vertical fins across the front and back faces
for i in range(-6, 7):
    parts.append(box(f"fin_f{i}", 1.2, 24.0, 1.1, (i * 11.0, 13.0, -D / 2 - 0.5), FIN))
    parts.append(box(f"fin_b{i}", 1.2, 24.0, 1.1, (i * 11.0, 13.0, D / 2 + 0.5), FIN))

# entrance atrium: glass box, canopy and columns, domed skylight
parts.append(box("atrium", 38.0, 30.0, 10.0, (0, 15.0, -D / 2 - 5.0), GLASS))
parts.append(box("atrium_frame", 40.0, 1.0, 12.0, (0, 30.5, -D / 2 - 5.0), FIN))
parts.append(box("canopy", 50.0, 1.6, 16.0, (0, 9.0, -D / 2 - 8.0), WARM))
for sx in (-22.0, -8.0, 8.0, 22.0):
    parts.append(cyl(f"col{sx:+.0f}", 0.8, 9.0, (sx, 4.5, -D / 2 - 15.0), "y", FIN, verts=10))
parts.append(sphere("dome", 17.0, (0, 27.0, -D / 2 + 14.0), GLASS, scale=(1, 0.55, 1), segs=20))

# office tower over the rear half
TZ = D / 2 - 26.0
parts.append(box("tower", 106.0, 46.0, 42.0, (0, 26.0 + 23.0, TZ), TGLASS))
for k in range(9):
    parts.append(box(f"tband{k}", 107.6, 0.9, 43.6, (0, 29.0 + k * 5.0, TZ), FIN))
for sx in (-53.0, 53.0):
    parts.append(box(f"tcore{sx:+.0f}", 4.0, 46.0, 44.0, (sx, 49.0, TZ), CONC))
parts.append(box("tower_crown", 108.0, 3.0, 44.0, (0, 73.5, TZ), DARK))
parts.append(box("tower_mech", 40.0, 5.0, 20.0, (-10.0, 77.0, TZ), CONC))
parts.append(cyl("mast", 0.45, 14.0, (30.0, 81.0, TZ), "y", DARK, verts=8))

# podium roof plant and parking ramp
parts.append(box("plant1", 22.0, 4.0, 12.0, (-48.0, 28.5, -26.0), CONC))
parts.append(box("plant2", 16.0, 3.0, 10.0, (40.0, 28.0, -20.0), CONC))
parts.append(box("ramp", 6.0, 0.8, 30.0, (66.0, 27.0, 10.0), DARK, rot=(math.radians(-8), 0, 0)))

ob = join("bashundhara", parts)
meta(ob, landmark="bashundhara")
export(out_path(), [ob])
