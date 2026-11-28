"""Renaissance Dhaka Hotel — fictional luxury hotel in Gulshan 1.

OSM: 'Renaissance Dhaka' in t/6_-12.json
cx=2476.9, cz=-4476.6, 37.3×27.7 m, h=60.8
Modelled as a tall glass-and-panel tower over a dark travertine podium.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

FACADE  = mat("ren_facade",  0xc7bfae, 0.70)
GLASS   = mat("ren_glass",   0x6ea3bc, 0.13, 0.12)
FRAME   = mat("ren_frame",   0x909096, 0.55)
PODIUM  = mat("ren_podium",  0x9a9080, 0.78)
ROOF    = mat("ren_roof",    0x303035, 0.82)
CANOPY  = mat("ren_canopy",  0xe6e2da, 0.60)

parts = []

# podium base
parts.append(box("podium",   37.3,  8.0, 27.7, (0,  4.0, 0), PODIUM))

# porte-cochère entrance canopy (south face)
parts.append(box("cochère",  12.0,  1.0,  6.0, (0,  8.5, -16.0), CANOPY))

# lower hotel block 1-5F with solid facade
parts.append(box("low_blk",  37.3, 16.0, 27.7, (0, 16.0, 0), FACADE))
parts.append(box("band1",    37.8,  0.6, 28.2, (0, 12.3, 0), FRAME))
parts.append(box("band2",    37.8,  0.6, 28.2, (0, 20.3, 0), FRAME))

# glass tower — 6F-18F
parts.append(box("tower",    35.0, 36.0, 25.5, (0, 42.0, 0), GLASS))
for i, y in enumerate([27.5, 38.0, 48.5, 55.5]):
    parts.append(box(f"tband{i}", 35.4, 0.5, 25.9, (0, y, 0), FRAME))

# mechanical penthouse
parts.append(box("mech",     20.0,  3.5, 15.0, (0, 62.0, 0), ROOF))

# rooftop parapet
parts.append(box("parapet",  37.8,  1.0, 28.2, (0, 60.8, 0), ROOF))

ob = join("renaissance", parts)
meta(ob, landmark="renaissance")
export(out_path(), [ob])
