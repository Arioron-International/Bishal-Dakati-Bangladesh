"""Rajdhani Super Market — large Jatrabari shopping block.

OSM: 'Rajdhani Super Market রাজধানী সুপার মার্কেট' in t/7_7.json
cx=2862.6, cz=2988.0, 203.0×100.1 m (long axis 55.2° off east), h=41.6.
Modelled as a long glass-and-concrete mall: tall stepped bays, a skylit centre court,
vertical fins and a rooftop plant deck. No signage or logos.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 203.0, 100.1

CONC = mat("rj_conc", 0xd2cdc2, 0.8)
FIN = mat("rj_fin", 0xf2efe6, 0.65)
GLASS = mat("rj_glass", 0x6c9eb4, 0.12, 0.2)
DARK = mat("rj_dark", 0x3c3f45, 0.85)
ORANGE = mat("rj_orange", 0xc9743c, 0.7)

parts = []

# main mall mass, 8 levels
parts.append(box("mass", W, 34.0, D, (0, 17.0, 0), CONC))
parts.append(box("mass_cap", W + 1.4, 1.2, D + 1.4, (0, 34.6, 0), FIN))
parts.append(box("plinth", W + 1.6, 1.4, D + 1.6, (0, 0.7, 0), DARK))

# glass bays on both long faces
for k in range(7):
    y = 4.5 + k * 4.2
    for s, z in ((-1, -D / 2 - 0.3), (1, D / 2 + 0.3)):
        parts.append(box(f"bay{k}_{s}", W - 10.0, 2.6, 0.6, (0, y, z), GLASS))
for i in range(-9, 10):
    for s, z in ((-1, -D / 2 - 0.6), (1, D / 2 + 0.6)):
        parts.append(box(f"fin{i}_{s}", 1.1, 33.0, 1.2, (i * 10.6, 17.0, z), FIN))

# end bays, taller and stepped
for sx in (-1, 1):
    parts.append(box(f"endtower{sx}", 38.0, 14.0, D - 12.0, (sx * (W / 2 - 19.0), 41.0, 0), CONC))
    parts.append(box(f"endglass{sx}", 38.2, 8.0, D - 14.0, (sx * (W / 2 - 19.0), 40.0, 0), GLASS))
    parts.append(box(f"endcap{sx}", 40.0, 1.4, D - 10.0, (sx * (W / 2 - 19.0), 48.7, 0), DARK))

# skylit centre court
parts.append(box("court", 70.0, 5.0, 40.0, (0, 37.5, 0), GLASS))
parts.append(box("court_frame", 72.0, 0.8, 42.0, (0, 40.4, 0), DARK))
for i in range(-3, 4):
    parts.append(box(f"rib{i}", 0.5, 5.0, 42.0, (i * 10.0, 37.5, 0), FIN))

# entrance canopies on the front face
for sx in (-60.0, 0.0, 60.0):
    parts.append(box(f"canopy{sx:+.0f}", 24.0, 1.4, 12.0, (sx, 8.0, -D / 2 - 6.0), ORANGE))
    for dx in (-10.0, 10.0):
        parts.append(cyl(f"cc{sx:+.0f}_{dx:+.0f}", 0.6, 8.0, (sx + dx, 4.0, -D / 2 - 11.0), "y", FIN, verts=8))

# roof plant deck
for sx in (-50.0, 20.0, 60.0):
    parts.append(box(f"plant{sx:+.0f}", 18.0, 4.0, 10.0, (sx, 37.0, -26.0), CONC))
    parts.append(cyl(f"tank{sx:+.0f}", 3.0, 4.0, (sx, 37.0, 28.0), "y", FIN, verts=14))

ob = join("rajdhani", parts)
meta(ob, landmark="rajdhani")
export(out_path(), [ob])
