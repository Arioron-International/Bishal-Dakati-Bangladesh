"""Nogor Bhaban — Dhaka South City Corporation headquarters, Fulbaria.

OSM: 'Nogor Bhaban' in t/3_5.json
cx=1565.7, cz=2234.8, 162.0×77.8 m (long axis 2° off east), h=57.6.
Modelled as a long arcaded podium with two flanking office blocks and a taller central
tower, vertical fins, a stepped crown and a flag mast.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 162.0, 77.8

WHITE = mat("ng_white", 0xeeeae0, 0.65)
GLASS = mat("ng_glass", 0x6f93ab, 0.12, 0.2)
GREY = mat("ng_grey", 0xa7a49c, 0.8)
DARK = mat("ng_dark", 0x3d4046, 0.8)
STEP = mat("ng_step", 0xc8c3b6, 0.85)

parts = []

# podium with colonnade across the front
parts.append(box("podium", W, 12.0, D, (0, 6.0, 0), GREY))
parts.append(box("podium_cap", W + 1.0, 0.9, D + 1.0, (0, 12.4, 0), WHITE))
parts.append(box("arcade", W - 6.0, 10.0, 1.0, (0, 5.0, -D / 2 - 5.5), DARK))
for i in range(-15, 16):
    parts.append(cyl(f"col{i}", 0.6, 10.0, (i * 5.1, 5.0, -D / 2 - 6.5), "y", WHITE, verts=8))
parts.append(box("arcade_roof", W - 4.0, 0.8, 7.0, (0, 10.4, -D / 2 - 3.5), WHITE))

# flanking office blocks, 9 storeys
for sx in (-1, 1):
    parts.append(box(f"block{sx}", 52.0, 26.0, 56.0, (sx * 52.0, 12.9 + 13.0, 4.0), GLASS))
    for k in range(6):
        parts.append(box(f"bblock{sx}_{k}", 53.2, 0.7, 57.2, (sx * 52.0, 17.0 + k * 4.2, 4.0), WHITE))
    parts.append(box(f"bcap{sx}", 53.0, 1.2, 57.0, (sx * 52.0, 39.6, 4.0), DARK))

# central tower
parts.append(box("tower", 44.0, 46.0, 34.0, (0, 12.9 + 23.0, 8.0), GLASS))
for k in range(10):
    parts.append(box(f"tband{k}", 45.2, 0.7, 35.2, (0, 16.0 + k * 4.4, 8.0), WHITE))
for i in range(-5, 6):
    parts.append(box(f"fin{i}", 0.9, 46.0, 1.3, (i * 3.8, 35.9, 8.0 - 17.0 - 0.8), WHITE))
parts.append(box("tower_crown", 46.0, 2.4, 36.0, (0, 59.1, 8.0), DARK))
parts.append(box("tower_step", 26.0, 3.0, 20.0, (0, 61.8, 8.0), WHITE))
parts.append(cyl("mast", 0.5, 16.0, (0, 71.0, 8.0), "y", DARK, verts=8))

# forecourt steps and entrance
for k in range(4):
    parts.append(box(f"step{k}", 30.0 - k * 2.0, 0.4, 8.0 - k * 1.0, (0, 0.2 + k * 0.4, -D / 2 - 12.0 + k * 0.6), STEP))
parts.append(box("entry", 20.0, 9.0, 1.0, (0, 5.0, -D / 2 - 0.5), GLASS))

ob = join("nogor", parts)
meta(ob, landmark="nogor")
export(out_path(), [ob])
