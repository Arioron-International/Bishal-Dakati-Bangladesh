"""GPO (General Post Office), Dhaka: the country's central post office at Zero Point / Gulistan.

Fitted to its OpenStreetMap footprint: a 217 m long front range on GPO Road with wings running back
round two service yards. Origin = footprint centroid at ground level (world x=1858.9, z=1659.1); the
game turns it by yaw -1.588 so local -z faces GPO Road (see src/world/landmark-defs/gpo.ts).

What makes it read as the GPO from the street: a long, low, cream mid-century range of three storeys
with deep concrete floor slabs carried on a colonnade of slender piers (the shaded verandahs that run
the whole front), a stepped entrance portico in the middle, and a square clock and stair tower rising
behind the entrance above the flat roofline.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WALL = mat("gpo_wall", 0xe4d9bf, 0.85)
TRIM = mat("gpo_trim", 0xf2eee4, 0.8)
PLINTH = mat("gpo_plinth", 0x8c5a46, 0.9)
GLASS = mat("gpo_glass", 0x24323a, 0.3, 0.2)
ROOF = mat("gpo_roof", 0x9c968a, 0.95)
STEP = mat("gpo_steps", 0xb9b2a3, 0.9)
CLOCK = mat("gpo_clock_face", 0xf7f3e8, 0.5)
HANDS = mat("gpo_clock_hands", 0x1a1a1a, 0.6)
RED = mat("gpo_post_red", 0xb71c1c, 0.6)

FOOT = [(-43.4, 46.3), (-43.4, 24.2), (53.4, 24.1), (53.4, 30.4), (69.8, 30.4), (69.8, -12.7), (41.6, -12.7),
        (41.6, -19.2), (32.1, -19.2), (32.2, -2.9), (-19, -2.9), (-18.9, -18.8), (-27.9, -18.8), (-27.9, 13.2),
        (-43.6, 13.2), (-43.6, -18.6), (-64.8, -18.5), (-64.8, -12.1), (-107.6, -12.1), (-107.6, -29.6),
        (109.7, -29.6), (109.7, 46.2)]
FRONT_Z = -29.6
VD = 2.6  # verandah depth: the front wall stands this far back inside the outline, behind the piers
MASS = [(x, FRONT_Z + VD if z == FRONT_Z else z) for (x, z) in FOOT]
X0, X1 = -107.6, 109.7
PL = 0.7          # plinth
ST = 4.4          # storey
H = PL + 3 * ST   # roof slab, 13.9 m

k = Kit()
k.prism(PLINTH, MASS, 0, PL)
k.prism(WALL, MASS, PL, H)
k.prism(ROOF, FOOT, H, H + 0.05)
k.parapet(TRIM, FOOT, H, 1.0, 0.3)
k.windows(GLASS, MASS, PL, H, ST, w=1.5, h=1.9, pitch=3.6, sill=1.0, frame=TRIM)
k.bands(TRIM, MASS, [PL + ST - 0.2, PL + 2 * ST - 0.2], h=0.3, proud=0.2)

# ---- the colonnaded verandah along the whole front: deep slabs on slender piers ---------------
for y in (PL + ST - 0.3, PL + 2 * ST - 0.3, H - 0.3):
    k.box(TRIM, X0, X1, y, y + 0.35, FRONT_Z, FRONT_Z + VD)
k.box(STEP, X0, X1, 0, PL, FRONT_Z, FRONT_Z + VD)
for x in [X0 + 0.3 + i * 4.8 for i in range(int((X1 - X0 - 0.6) // 4.8) + 1)]:
    if abs(x - 2.0) < 9:
        continue  # the portico takes the middle bays
    k.box(TRIM, x - 0.25, x + 0.25, PL, H, FRONT_Z + 0.05, FRONT_Z + 0.55)
# thin vertical sun fins between the piers on the upper floors
for x in [X0 + 2.7 + i * 4.8 for i in range(int((X1 - X0 - 3) // 4.8))]:
    if abs(x - 2.0) < 9:
        continue
    k.box(WALL, x - 0.08, x + 0.08, PL + ST, H - 0.3, FRONT_Z + 0.1, FRONT_Z + 1.5)

# ---- stepped entrance portico in the middle -----------------------------------------------
PX = 2.0
for i, d in enumerate((3.9, 3.4, 2.9, 2.4)):
    k.box(STEP, PX - 10 + i * 0.4, PX + 10 - i * 0.4, i * 0.18, (i + 1) * 0.18 + 0.01, FRONT_Z - d, FRONT_Z)
k.box(TRIM, PX - 9.5, PX + 9.5, 2 * ST + PL - 0.2, 2 * ST + PL + 0.6, FRONT_Z - 3.6, FRONT_Z)  # canopy slab
for x in (PX - 8.5, PX - 4.25, PX + 4.25, PX + 8.5):
    k.cyl(TRIM, x, FRONT_Z + 0.5, 0.5, PL, 2 * ST + PL - 0.2, n=12)
k.box(GLASS, PX - 3.0, PX + 3.0, PL, PL + 4.2, FRONT_Z + VD - 0.06, FRONT_Z + VD + 0.02)  # main doors
k.box(TRIM, PX - 9.5, PX + 9.5, H - 0.4, H + 2.2, FRONT_Z - 0.4, FRONT_Z)  # raised name panel band
# a red pillar box by the steps
k.cyl(RED, PX + 11.5, FRONT_Z - 2.0, 0.3, 0, 1.3, n=12)
k.dome(RED, PX + 11.5, 1.3, FRONT_Z - 2.0, 0.3, h=0.18, n=12, rings=3)

# ---- clock and stair tower behind the entrance --------------------------------------------
TX, TZ, TW = PX, -21.5, 7.0
TT = H + 13.0
k.box(WALL, TX - TW / 2, TX + TW / 2, H, TT, TZ - TW / 2, TZ + TW / 2)
k.box(TRIM, TX - TW / 2 - 0.3, TX + TW / 2 + 0.3, TT, TT + 0.6, TZ - TW / 2 - 0.3, TZ + TW / 2 + 0.3)
# tall stair slot windows on the tower front and back
for z, s in ((TZ - TW / 2, -1), (TZ + TW / 2, 1)):
    k.box(GLASS, TX - 0.9, TX + 0.9, H + 1.0, TT - 4.5, z + s * 0.04 - 0.05, z + s * 0.04 + 0.05)
# a clock on each face near the top
CY = TT - 2.3
for (cx, cz, ex, ez) in ((TX, TZ - TW / 2 - 0.08, 1, 0), (TX, TZ + TW / 2 + 0.08, 1, 0),
                         (TX - TW / 2 - 0.08, TZ, 0, 1), (TX + TW / 2 + 0.08, TZ, 0, 1)):
    k.profile(CLOCK, circle_pts(1.5, 0, 24), cx, CY, cz, ex, ez, 0.12)
    nx, nz = ez, -ex
    out = 1 if (cx - TX) * nx + (cz - TZ) * nz > 0 else -1
    hx, hz = cx + nx * 0.08 * out, cz + nz * 0.08 * out
    k.obox(HANDS, hx, hz, CY - 0.05, CY + 1.1, 0.12, 0.05, ex, ez)        # minute hand up
    k.obox(HANDS, hx + ex * 0.35, hz + ez * 0.35, CY - 0.05, CY + 0.07, 0.75, 0.05, ex, ez)  # hour hand
k.box(ROOF, TX - TW / 2, TX + TW / 2, TT + 0.6, TT + 0.7, TZ - TW / 2, TZ + TW / 2)
k.cyl(TRIM, TX, TZ, 0.08, TT + 0.7, TT + 4.0, n=6)  # flagstaff

body = k.build("gpo")
export(out_path(), [body])
