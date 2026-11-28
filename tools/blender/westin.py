"""Westin Hotel Dhaka — fictional luxury hotel in Gulshan 2.

OSM: 'Westin Hotel Dhaka' in t/5_-14.json
cx=2198.2, cz=-5442.5, 56.3×52.8 m, h=41.6
Modelled as an H-shaped glass tower over a granite podium.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

GLASS   = mat("wst_glass",   0x8bb5ca, 0.14, 0.15)
FRAME   = mat("wst_frame",   0xd8d8d8, 0.60)
BASE    = mat("wst_base",    0xb3ae9e, 0.75)
ROOF    = mat("wst_roof",    0x4a4a50, 0.80)
ENTRY   = mat("wst_entry",   0xc8b896, 0.70)

parts = []

# ground-floor podium — 56 × 53 m × 7 m tall granite cladding
parts.append(box("podium",   56.3,  7.0, 52.8, (0,  3.5, 0), BASE))

# entrance canopy (south face)
parts.append(box("canopy",   22.0,  1.5,  5.0, (0,  7.5, -26.0), ENTRY))

# tower block — west half (H)
parts.append(box("tower_w",  32.0, 35.0, 44.0, (-10.0, 24.5, 0), GLASS))

# tower block — east wing
parts.append(box("tower_e",  20.0, 35.0, 44.0, (14.0, 24.5, 0), GLASS))

# horizontal linking slab
parts.append(box("link",     56.3,  4.0, 44.0, (0,  9.0, 0), FRAME))

# annex service wing (north)
parts.append(box("annex",    40.0, 20.0, 10.0, (-4.0, 17.0, 26.0), FRAME))

# mechanical penthouse
parts.append(box("mech",     28.0,  3.5, 32.0, (0, 43.75, 0), ROOF))

# rooftop parapet cap
parts.append(box("parapet",  58.0,  0.8, 54.0, (0, 42.4, 0), ROOF))

ob = join("westin", parts)
meta(ob, landmark="westin")
export(out_path(), [ob])
