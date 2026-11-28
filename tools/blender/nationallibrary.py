"""National Library of Bangladesh (Sher-e-Bangla Nagar / Agargaon, Dhaka).

Fitted to its OpenStreetMap footprint: a 59 x 48 m near-square block rotated about 17 deg off the
grid (two small wedges on the back edge are left to the plain footprint's neighbours). Origin =
footprint centroid at ground level. Local axes: -z toward Syed Mahbub Morshed Avenue to the south
(the front). The game rotates it by `yaw` (see src/world/landmark-defs/nationallibrary.ts).

What makes it read as the library: a heavy brutalist block of exposed red brick and board-marked
concrete, every upper floor screened by a dense rhythm of deep vertical concrete fins and floor
slabs (brise-soleil) over dark glazing, solid brick stair towers at the corners, a recessed
colonnaded ground floor with a broad entrance canopy, and a square light well cut through the
middle.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

BRICK = mat("red_brick", 0x974631, 0.9)
CONCRETE = mat("exposed_concrete", 0xa8a397, 0.9)
GLASS = mat("window_dark", 0x1d2327, 0.25, 0.3)
PAVING = mat("forecourt_paving", 0xc2bbad, 0.95)

# footprint in local metres (world minus centroid -1933.9, -3518.9, rotated by -yaw)
X0, X1, Z0, Z1 = -29.8, 29.2, -24.9, 23.4
STOREY = 4.2
FLOORS = 5
H = STOREY * FLOORS  # 21 m to the roof slab
GF = STOREY  # ground floor height
FIN = 1.1  # fin / slab projection
TW = 6.0  # corner tower size


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


parts = []

# ---- main mass with the light well ------------------------------------------------------
IX0, IX1, IZ0, IZ1 = X0 + FIN, X1 - FIN, Z0 + FIN, Z1 - FIN  # wall line behind the fins
core = span("core", IX0, IX1, GF, H, IZ0, IZ1, BRICK)
cut(core, [span("lightwell", -10.5, 10.5, GF + 0.3, H + 2, -8.5, 8.5, BRICK)])
parts.append(core)
# glazed ground floor, set well back behind the colonnade
parts.append(span("ground", IX0 + 2.5, IX1 - 2.5, 0, GF, IZ0 + 2.5, IZ1 - 2.5, GLASS))
parts.append(span("ground_slab", X0, X1, GF - 0.5, GF, Z0, Z1, CONCRETE))

# ---- brise-soleil: floor slabs and deep vertical fins on all four faces -----------------
# dark glazing bands on each upper floor, sitting just proud of the brick wall
for f in range(1, FLOORS):
    y = f * STOREY
    for (x0, x1, z0, z1) in ((IX0, IX1, IZ0 - 0.05, IZ0 + 0.1), (IX0, IX1, IZ1 - 0.1, IZ1 + 0.05),
                             (IX0 - 0.05, IX0 + 0.1, IZ0, IZ1), (IX1 - 0.1, IX1 + 0.05, IZ0, IZ1)):
        parts.append(span("glaze", x0, x1, y + 0.9, y + STOREY - 0.6, z0, z1, GLASS))
    # projecting floor slab
    for (x0, x1, z0, z1) in ((X0, X1, Z0, IZ0), (X0, X1, IZ1, Z1), (X0, IX0, IZ0, IZ1), (IX1, X1, IZ0, IZ1)):
        parts.append(span("slab", x0, x1, y + STOREY - 0.45, y + STOREY, z0, z1, CONCRETE))

FS = 2.0  # fin spacing
for along, lo, hi, faces in (("x", X0 + TW, X1 - TW, ((Z0, IZ0), (IZ1, Z1))), ("z", Z0 + TW, Z1 - TW, ((X0, IX0), (IX1, X1)))):
    n = int((hi - lo) / FS)
    for k in range(n + 1):
        c = lo + k * (hi - lo) / n
        for (a, b) in faces:
            if along == "x":
                parts.append(span("fin", c - 0.18, c + 0.18, GF, H, a, b, CONCRETE))
            else:
                parts.append(span("fin", a, b, GF, H, c - 0.18, c + 0.18, CONCRETE))

# ---- solid brick stair towers at the four corners, rising above the roof ----------------
for x in (X0, X1 - TW):
    for z in (Z0, Z1 - TW):
        parts.append(span("tower", x, x + TW, 0, H + 3.0, z, z + TW, BRICK))
        parts.append(span("tower_cap", x - 0.2, x + TW + 0.2, H + 3.0, H + 3.5, z - 0.2, z + TW + 0.2, CONCRETE))
        for f in range(1, FLOORS + 1):  # thin concrete string courses on the towers
            parts.append(span("tower_band", x - 0.08, x + TW + 0.08, f * STOREY - 0.35, f * STOREY, z - 0.08, z + TW + 0.08, CONCRETE))

# roof slab and parapet
parts.append(span("roof", X0, X1, H, H + 0.6, Z0, Z1, CONCRETE))
cut(parts[-1], [span("roof_well", -10.5, 10.5, H - 1, H + 2, -8.5, 8.5, CONCRETE)])
parts.append(span("parapet", X0 + TW, X1 - TW, H + 0.6, H + 1.5, Z0, Z0 + 0.4, CONCRETE))
parts.append(span("parapet", X0 + TW, X1 - TW, H + 0.6, H + 1.5, Z1 - 0.4, Z1, CONCRETE))
# rooftop plant room
parts.append(span("plant", 14.0, 22.0, H + 0.6, H + 4.0, 10.0, 16.0, CONCRETE))

# ---- ground-floor colonnade ----------------------------------------------------------------
for x in range(int(X0 + TW + 2), int(X1 - TW), 5):
    for z in (Z0 + 0.8, Z1 - 0.8):
        parts.append(box("column", 0.8, GF - 0.5, 0.8, (x, (GF - 0.5) / 2, z), CONCRETE))
for z in range(int(Z0 + TW + 2), int(Z1 - TW), 5):
    for x in (X0 + 0.8, X1 - 0.8):
        parts.append(box("column", 0.8, GF - 0.5, 0.8, (x, (GF - 0.5) / 2, z), CONCRETE))

# ---- entrance: broad canopy and steps on the avenue side ----------------------------------
parts.append(span("canopy", -10, 10, GF - 0.9, GF - 0.4, Z0 - 6.0, Z0, CONCRETE))
for x in (-9.4, 9.4):
    parts.append(box("canopy_post", 0.6, GF - 0.9, 0.6, (x, (GF - 0.9) / 2, Z0 - 5.5), CONCRETE))
for i in range(3):
    parts.append(span("step", -12, 12, 0, 0.15 * (i + 1), Z0 - 7.5 + i * 0.8, Z0 + 1.0, PAVING))
parts.append(span("entry_doors", -6, 6, 0.45, 3.4, IZ0 + 2.4, IZ0 + 2.5, CONCRETE))
parts.append(span("entry_glass", -5.6, 5.6, 0.45, 3.2, IZ0 + 2.35, IZ0 + 2.4, GLASS))

library = join("nationallibrary", parts)
flat(library)
meta(library, landmark="nationallibrary")
export(out_path(), [library])
