"""BRAC University Building 1 — fictional university campus landmark.

OSM: 'BRAC University Building 1' in t/3_-10.json
cx=1445.6, cz=-3991.6, 40.2×38.3 m, h=64
Modelled as a stepped red-brick tower with a glass curtain-wall wing.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

BRICK    = mat("brac_brick",    0xb85c3a, 0.85)
GLASS    = mat("brac_glass",    0x7bbcc0, 0.12, 0.10)
CONCRETE = mat("brac_concrete", 0xceccc8, 0.80)
FRAME    = mat("brac_frame",    0x686868, 0.60)
ROOF     = mat("brac_roof",     0x2e2e30, 0.82)
BASE     = mat("brac_base",     0xa49e96, 0.75)

parts = []

# ground podium
parts.append(box("base",     40.2,  2.0, 38.3, (0,  1.0, 0), BASE))

# lower podium block — 3 brick-clad storeys
parts.append(box("podium",   40.2, 10.0, 38.3, (0,  7.0, 0), BRICK))

# tower shaft A — north half, brick
parts.append(box("shaft_a",  38.0, 49.0, 18.0, (0, 36.5, -9.0), BRICK))

# tower shaft B — south half, glass curtain wall
parts.append(box("shaft_b",  38.0, 49.0, 18.0, (0, 36.5,  9.0), GLASS))

# bridging floor plate at level 3
parts.append(box("bridge",   40.0,  2.5, 36.0, (0, 11.25, 0), CONCRETE))

# lift/stair core protruding above roof
parts.append(box("core",      8.0,  7.0,  8.0, (0, 64.5, 0), FRAME))

# rooftop parapet
parts.append(box("parapet",  40.5,  1.2, 38.8, (0, 61.6, 0), ROOF))

ob = join("brac_uni", parts)
meta(ob, landmark="brac_uni")
export(out_path(), [ob])
