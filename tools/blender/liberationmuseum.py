"""Liberation War Museum (Agargaon, Dhaka), opened 2017.

Fitted to its OpenStreetMap footprint: a 19 x 63 m rectangle whose long axis runs about 16 deg off
north-south. Origin = footprint centroid at ground level. Local axes: x across the short side,
-z toward Syed Mahbub Morshed Avenue at the north end (the front). The game rotates it by `yaw`
(see src/world/landmark-defs/liberationmuseum.ts).

What makes it read as the museum: a long mass of exposed red brick held in exposed-concrete
frames, stepping up in terraces from the street end, its walls cut by tall narrow slit windows;
a deep concrete-framed entrance recessed into the front, reached across a sloping paved ramp, with
an eternal-flame plinth on the forecourt.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

BRICK = mat("red_brick", 0x9b4a32, 0.9)
CONCRETE = mat("exposed_concrete", 0xa9a49a, 0.9)
DARK = mat("slit_window", 0x1c1f22, 0.4, 0.1)
GLASS = mat("entrance_glass", 0x2a3238, 0.2, 0.4)
PAVING = mat("plaza_paving", 0xbdb5a6, 0.95)
FLAME = mat("eternal_flame", 0xff8a1e, 0.5, 0.0, emit=6.0)
STEEL = mat("flame_bowl", 0x4a4a48, 0.4, 0.7)

# footprint in local metres (world minus centroid -2401.8, -3489.2, rotated by -yaw)
X0, X1, Z0, Z1 = -9.4, 9.4, -31.2, 31.4


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


parts = []

# ---- terraced brick mass: three tiers rising away from the street -----------------------
TIERS = [(Z0, -12.0, 9.0), (-12.0, 10.0, 16.0), (10.0, Z1, 23.0)]
LEVEL = 4.0  # concrete floor-band spacing

front = []  # street-tier pieces the entrance recess is cut through
for i, (z0, z1, h) in enumerate(TIERS):
    parts.append(span("tier", X0, X1, 0, h, z0, z1, BRICK))
    if i == 0:
        front.append(parts[-1])
    # exposed concrete floor bands wrapping the tier
    y = LEVEL
    while y < h - 0.5:
        parts.append(span("band", X0 - 0.15, X1 + 0.15, y - 0.3, y + 0.3, z0 - (0.15 if i == 0 else 0), z1 + 0.15, CONCRETE))
        if i == 0 and y < 7.6:
            front.append(parts[-1])
        y += LEVEL
    # concrete coping and a brick parapet on the terrace roof
    parts.append(span("coping", X0 - 0.25, X1 + 0.25, h, h + 0.4, z0 - 0.25, z1 + 0.25, CONCRETE))
    if i < len(TIERS) - 1:
        parts.append(span("parapet_w", X0, X0 + 0.35, h + 0.4, h + 1.3, z0, z1, BRICK))
        parts.append(span("parapet_e", X1 - 0.35, X1, h + 0.4, h + 1.3, z0, z1, BRICK))
        parts.append(span("parapet_n", X0, X1, h + 0.4, h + 1.3, z0, z0 + 0.35, BRICK))
    # concrete corner piers framing the brick
    for x in (X0 - 0.2, X1 - 0.6):
        for z in (z0 - 0.2, z1 - 0.6):
            parts.append(span("pier", x, x + 0.8, 0, h, z, z + 0.8, CONCRETE))

    # tall narrow slit windows in both long walls, one per bay between floor bands
    bays = int((z1 - z0) / 3.0)
    for k in range(bays):
        zc = z0 + (k + 0.5) * (z1 - z0) / bays
        y = 0.9 if i else LEVEL + 0.6  # tier 1 ground floor stays blank for the entrance hall
        while y + 2.6 < h - 0.4:
            top = min(y + LEVEL - 1.2, h - 0.8)
            for (a, b) in ((X0 - 0.06, X0 + 0.05), (X1 - 0.05, X1 + 0.06)):
                parts.append(span("slit", a, b, y, top, zc - 0.25, zc + 0.25, DARK))
            y += LEVEL

    # the raised front faces of the upper tiers (seen over the terraces): slits as well
    if i:
        for k in range(5):
            xc = X0 + 2.2 + k * (X1 - X0 - 4.4) / 4
            y = TIERS[i - 1][2] + 1.8
            while y + 2.4 < h - 0.4:
                parts.append(span("slit_n", xc - 0.25, xc + 0.25, y, min(y + LEVEL - 1.2, h - 0.8), z0 - 0.06, z0 + 0.05, DARK))
                y += LEVEL

# ---- deep recessed entrance in the street front ---------------------------------------
for ob in front:
    cut(ob, [span("recess", -3.4, 3.4, 0.0, 6.2, Z0 - 1, Z0 + 6.0, CONCRETE)])
parts.append(span("doors", -3.4, 3.4, 0.0, 6.2, Z0 + 5.9, Z0 + 6.0, GLASS))
for x in (-3.4, -1.1, 1.1, 3.4):  # mullions in the glazed back wall
    parts.append(span("mullion", x - 0.08, x + 0.08, 0, 6.2, Z0 + 5.8, Z0 + 5.9, CONCRETE))
parts.append(span("recess_floor", -3.4, 3.4, 0.0, 0.06, Z0, Z0 + 6.0, PAVING))
# heavy concrete portal frame standing proud of the brick
parts.append(span("portal_l", -5.2, -3.4, 0, 7.6, Z0 - 0.7, Z0 + 0.2, CONCRETE))
parts.append(span("portal_r", 3.4, 5.2, 0, 7.6, Z0 - 0.7, Z0 + 0.2, CONCRETE))
parts.append(span("portal_lintel", -5.2, 5.2, 6.2, 7.6, Z0 - 0.7, Z0 + 0.2, CONCRETE))

# ---- forecourt: paving, a sloping ramp up to the entrance and the eternal flame ---------
FZ = Z0 - 5.0  # forecourt edge, just short of the avenue
parts.append(span("forecourt", X0 - 1.5, X1 + 1.5, 0, 0.12, FZ, Z0, PAVING))
ramp = prism("ramp", [(FZ, 0.0), (Z0, 0.0), (Z0, 0.45), (FZ + 0.6, 0.12)], "x", 6.8, PAVING)
parts.append(ramp)
for x in (-3.7, 3.7):  # low brick cheek walls along the ramp
    parts.append(span("ramp_wall", x - 0.3, x + 0.3, 0, 1.0, FZ + 0.8, Z0 - 0.7, BRICK))

FX, FZC = -7.2, Z0 - 2.6
parts.append(span("flame_plinth", FX - 1.1, FX + 1.1, 0, 1.1, FZC - 1.1, FZC + 1.1, CONCRETE))
parts.append(span("flame_step", FX - 1.6, FX + 1.6, 0, 0.3, FZC - 1.6, FZC + 1.6, CONCRETE))
parts.append(cyl("flame_bowl", 0.55, 0.35, (FX, 1.27, FZC), "y", STEEL, verts=16, r2=0.75))
parts.append(cyl("flame", 0.45, 1.3, (FX, 2.0, FZC), "y", FLAME, verts=12, r2=0.02))

museum = join("liberationmuseum", parts)
flat(museum)
meta(museum, landmark="liberationmuseum")
export(out_path(), [museum])
