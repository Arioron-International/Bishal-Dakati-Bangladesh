"""Bangladesh Telecom Tower — fictional government telecom building.

OSM: 'Bangladesh Telecommunications Company Limited' in t/5_-11.json
cx=2249.7, cz=-4050.8, 64.2×47.0 m, h=41.6
Ten-storey beige government block with a telecoms mast on roof.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

FACADE   = mat("btcl_facade",   0xbfb9ae, 0.78)
GLASS    = mat("btcl_glass",    0x7098b4, 0.18, 0.08)
TRIM     = mat("btcl_trim",     0x5a5a5e, 0.65)
BASE     = mat("btcl_base",     0xa09890, 0.80)
ROOF     = mat("btcl_roof",     0x282830, 0.82)
ANTENNA  = mat("btcl_antenna",  0x909098, 0.40, 0.70)
GATE     = mat("btcl_gate",     0x9a9490, 0.80)

parts = []

# perimeter podium
parts.append(box("perimeter", 64.2,  1.5, 47.0, (0,  0.75, 0), BASE))

# main building body — 10 floors × 3.84 m = 38.4 m
parts.append(box("body",      60.0, 38.0, 43.0, (0, 20.0, 0), FACADE))

# window bands — every 3.84 m
for i in range(10):
    y = 2.0 + i * 3.84 + 1.5
    parts.append(box(f"win{i}", 60.4, 1.8, 43.4, (0, y, 0), GLASS))

# horizontal cornice bands
for y in [10.0, 20.0, 30.0]:
    parts.append(box(f"cor_{int(y)}", 61.0, 0.8, 44.0, (0, y, 0), TRIM))

# stair/lift core above roof
parts.append(box("core",      10.0,  5.0,  8.0, (0, 41.5, 0), FACADE))

# roof parapet
parts.append(box("parapet",   62.0,  1.0, 44.5, (0, 39.3, 0), ROOF))

# telecoms mast base + pole
parts.append(box("mast_base",  3.0,  2.0,  3.0, (0, 42.0, 0), ANTENNA))
parts.append(box("mast",       1.0, 20.0,  1.0, (0, 53.0, 0), ANTENNA))

# cross-arms / dish mounts
parts.append(box("arm_h",      8.0,  0.5,  0.5, (0, 55.0, 0), ANTENNA))
parts.append(box("arm_v",      0.5,  0.5,  8.0, (0, 58.0, 0), ANTENNA))

# security gatehouse
parts.append(box("gate",       6.0,  3.0,  4.0, (0,  1.5, -25.0), GATE))

ob = join("btcl", parts)
meta(ob, landmark="btcl")
export(out_path(), [ob])
