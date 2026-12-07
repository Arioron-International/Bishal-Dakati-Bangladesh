"""Dhaka Airport Railway Station (Biman Bandar), opposite Hazrat Shahjalal International Airport.

Fitted to the station building's OpenStreetMap outline (59 x 11 m). Origin = footprint centroid at
ground level (world x=1552.1, z=-11918.5), turned by yaw 2.206 so local -z faces the highway and the
airport, and +z the platforms and tracks behind (see src/world/landmark-defs/airportstation.ts).

What makes it read as the station: a long, low, white two-storey booking hall with a row of round-arched
openings on the road side and a blue band, a parapet carrying a row of small pyramid-roofed kiosks and a
clock in the middle, and a long green platform canopy on slender columns running along the track side.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("das_wall", 0xf1efe8, 0.8)
BLUE = mat("das_blue", 0x1e5a99, 0.5)
GREEN = mat("das_canopy", 0x2f7a4a, 0.55, 0.3)
GLASS = mat("das_opening", 0x2b2f33, 0.6)
STEEL = mat("das_steel", 0x6f7579, 0.5, 0.6)
PLAT = mat("das_platform", 0xb3aa98, 0.95)
EDGE = mat("das_platform_edge", 0xe6c229, 0.6)
CLOCK = mat("das_clock", 0xf8f6ee, 0.5)
HANDS = mat("das_hands", 0x111111, 0.6)
ROOF = mat("das_roof", 0x9a958b, 0.95)

# the front wall stands 1.7 m behind the outline: the station road runs right along it
X0, X1, Z0, Z1 = -29.3, 29.3, -3.8, 5.4
H = 8.4

k = Kit()
k.box(WALL, X0, X1, 0, H, Z0, Z1)
k.box(ROOF, X0, X1, H, H + 0.05, Z0, Z1)
FOOT = [(X0, Z0), (X1, Z0), (X1, Z1), (X0, Z1)]
k.bands(BLUE, FOOT, [3.8, H - 0.6], h=0.4, proud=0.12)
k.parapet(WALL, FOOT, H, 0.8, 0.25)
# round-arched openings on both long faces
for z, s in ((Z0, -1), (Z1, 1)):
    for i in range(13):
        x = X0 + 2.4 + i * 4.5
        k.profile(GLASS, arch_pts(2.4, 0, 3.4, seg=8), x, 0.2, z + s * 0.04, 1, 0, 0.1)
        k.profile(GLASS, arch_pts(1.4, 0, 2.2, seg=8), x, 4.8, z + s * 0.04, 1, 0, 0.1)
# small pyramid-roofed kiosks along the parapet, the clock in the middle
for i in range(7):
    x = X0 + 4.2 + i * 8.45
    if i == 3:
        continue
    k.box(WALL, x - 1.3, x + 1.3, H, H + 2.2, -1.3, 1.3)
    k.pyramid(GREEN, x, 0, H + 2.2, H + 3.8, 3.0, 3.0)
k.box(WALL, -2.4, 2.4, H, H + 4.2, -2.4, 2.4)
k.pyramid(GREEN, 0, 0, H + 4.2, H + 6.6, 5.4, 5.4)
for z, s in ((-2.45, -1), (2.45, 1)):
    k.profile(CLOCK, circle_pts(1.3, 0, 24), 0, H + 2.2, z + s * 0.05, 1, 0, 0.1)
    k.box(HANDS, -0.06, 0.06, H + 2.2, H + 3.2, z + s * 0.12 - 0.02, z + s * 0.12 + 0.02)
    k.box(HANDS, 0, 0.7, H + 2.15, H + 2.27, z + s * 0.12 - 0.02, z + s * 0.12 + 0.02)

# the platform and its canopy on the track side
PZ0, PZ1 = Z1, Z1 + 7.0
k.box(PLAT, X0 - 30, X1 + 30, 0, 0.9, PZ0, PZ1)
k.box(EDGE, X0 - 30, X1 + 30, 0.9, 0.93, PZ1 - 0.6, PZ1)
for i in range(16):
    x = X0 - 28 + i * 7.6
    k.cyl(STEEL, x, PZ0 + 3.5, 0.18, 0.9, 5.6, n=8)
k.vault(GREEN, (X0 - 30, PZ0 + 3.5), (X1 + 30, PZ0 + 3.5), 5.4, 0.9, 8.2, n=8)

body = k.build("airportstation")
export(out_path(), [body])
