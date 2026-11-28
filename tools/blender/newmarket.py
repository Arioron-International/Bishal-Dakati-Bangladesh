"""New Market City Complex — Dhaka's old central shopping block, Azimpur/New Market.

OSM: 'New Market City Complex' in t/-4_2.json
cx=-1205.6, cz=1135.8, 169.6×84.0 m (long axis 8.4° off east), h=48.
Modelled as an arcaded shopping podium with a stepped office tower behind and a
glass atrium spine. No signage or logos.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

W, D = 169.6, 84.0

TAN = mat("nm_tan", 0xcab99a, 0.8)
CREAM = mat("nm_cream", 0xeee6d2, 0.65)
GLASS = mat("nm_glass", 0x7098ae, 0.14, 0.2)
DARK = mat("nm_dark", 0x44403c, 0.85)
RUST = mat("nm_rust", 0x9a5b3f, 0.75)

parts = []

# shopping podium, four levels
parts.append(box("podium", W, 17.0, D, (0, 8.5, 0), TAN))
parts.append(box("podium_cap", W + 1.2, 1.0, D + 1.2, (0, 17.4, 0), CREAM))
for k in range(3):
    y = 5.0 + k * 4.4
    for s, z in ((-1, -D / 2 - 0.3), (1, D / 2 + 0.3)):
        parts.append(box(f"pw{k}_{s}", W - 8.0, 2.2, 0.6, (0, y, z), GLASS))
        parts.append(box(f"pb{k}_{s}", W - 8.0, 0.35, 1.8, (0, y - 1.3, z + s * 0.6), CREAM))

# arcade across the front
parts.append(box("arcade_roof", W - 4.0, 0.8, 7.0, (0, 6.0, -D / 2 - 3.5), CREAM))
for i in range(-16, 17):
    parts.append(cyl(f"col{i}", 0.55, 6.0, (i * 5.0, 3.0, -D / 2 - 6.5), "y", CREAM, verts=8))

# central glass atrium spine
parts.append(box("atrium", 20.0, 6.0, D - 6.0, (0, 20.0, 0), GLASS))
parts.append(box("atrium_frame", 21.4, 0.8, D - 4.6, (0, 23.4, 0), DARK))

# stepped office tower behind
parts.append(box("tower_lo", 110.0, 14.0, 36.0, (0, 24.0, 22.0), CREAM))
parts.append(box("tower_up", 76.0, 17.0, 30.0, (0, 39.5, 22.0), TAN))
for k in range(4):
    parts.append(box(f"lo_w{k}", 104.0, 1.8, 0.5, (0, 20.0 + k * 3.2, 22.0 - 18.25), GLASS))
for k in range(5):
    parts.append(box(f"up_w{k}", 70.0, 1.8, 0.5, (0, 33.0 + k * 3.3, 22.0 - 15.25), GLASS))
parts.append(box("tower_cap", 78.0, 1.8, 32.0, (0, 48.9, 22.0), DARK))
parts.append(box("tower_mech", 24.0, 4.0, 14.0, (-14.0, 52.0, 22.0), TAN))
parts.append(cyl("tank", 3.4, 4.5, (22.0, 52.0, 22.0), "y", CREAM, verts=14))

# corner turrets and rust accent bands
for sx in (-1, 1):
    parts.append(box(f"turret{sx}", 12.0, 24.0, 12.0, (sx * (W / 2 - 6.0), 12.0, -D / 2 + 6.0), RUST))
    parts.append(box(f"turret_cap{sx}", 13.0, 1.2, 13.0, (sx * (W / 2 - 6.0), 24.6, -D / 2 + 6.0), DARK))
parts.append(box("band_rust", W + 0.8, 1.2, D + 0.8, (0, 9.0, 0), RUST))

ob = join("newmarket", parts)
meta(ob, landmark="newmarket")
export(out_path(), [ob])
