"""Teacher-Student Centre (TSC), University of Dhaka, Constantinos Doxiadis, 1961.

Fitted to its OpenStreetMap footprints: the 78 x 13 m main block ("Teacher Student Center"),
the 52 x 21 m auditorium south of it across an open courtyard, the single-storey game room and
the L-shaped cafeteria wing further south. The complex is turned about 9 degrees off the grid;
local axes run along its long edges (x along the blocks, +z south-ish) and the game turns it
back with yaw (see src/world/landmark-defs/tsc.ts). Origin = world (290, 1358), ground at y=0.

What makes it read as the TSC: low, horizontal modernist blocks in white and grey concrete,
the main block lifted on pilotis behind a deep grid of sunshades, red-brick screen walls, an
open paved courtyard linked by covered walkways, and the auditorium's zig-zag folded-plate
roof with a taller stage house at its west end.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_concrete", 0xe9e6de, 0.75)
GREY = mat("grey_concrete", 0xa8a69f, 0.85)
BRICK = mat("brick_screen", 0xa65638, 0.9)
DARK = mat("shadow_recess", 0x24262a, 0.6)
GLASS = mat("glass_dark", 0x2c3a44, 0.25, 0.2)
PAVE = mat("courtyard_paving", 0xc8c0b2, 0.9)
ROOF = mat("roof_slab", 0x8f8d88, 0.9)


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


parts = []

# ---- courtyard and plinth paving ------------------------------------------------------------
parts.append(span("court", -48, 36, 0, 0.15, -30.4, -16.4, PAVE))
parts.append(span("forecourt", -40, 38, 0, 0.1, -48, -43.9, PAVE))

# ---- main block (Teacher Student Center): x -40.5..37.9, z -43.9..-30.4 ----------------------
MX0, MX1, MZ0, MZ1 = -40.5, 37.9, -43.9, -30.4
GF, UF, TOP = 4.2, 9.2, 9.8
# ground floor: glazed hall set back behind pilotis
parts.append(span("gf_glass", MX0 + 2.5, MX1 - 2.5, 0.15, GF, MZ0 + 2.2, MZ1 - 2.2, GLASS))
parts.append(span("gf_end_w", MX0, MX0 + 2.5, 0.15, GF, MZ0, MZ1, BRICK))
parts.append(span("gf_end_e", MX1 - 2.5, MX1, 0.15, GF, MZ0, MZ1, BRICK))
n = 16
for k in range(n + 1):
    x = MX0 + 2.5 + k * (MX1 - MX0 - 5) / n
    for z in (MZ0 + 0.6, MZ1 - 0.6):
        parts.append(box("piloti", 0.7, GF - 0.15, 0.7, (x, (GF + 0.15) / 2, z), WHITE))
# first floor slab, recessed dark wall behind a grid of sunshades
parts.append(span("ff_slab", MX0 - 0.6, MX1 + 0.6, GF, GF + 0.5, MZ0 - 1.4, MZ1 + 1.4, WHITE))
parts.append(span("uf_core", MX0 + 0.4, MX1 - 0.4, GF + 0.5, UF, MZ0 + 0.6, MZ1 - 0.6, DARK))
parts.append(span("uf_end_w", MX0, MX0 + 1.2, GF + 0.5, UF, MZ0, MZ1, WHITE))
parts.append(span("uf_end_e", MX1 - 1.2, MX1, GF + 0.5, UF, MZ0, MZ1, WHITE))
parts.append(span("roof_slab", MX0 - 1.0, MX1 + 1.0, UF, UF + 0.45, MZ0 - 1.6, MZ1 + 1.6, WHITE))
parts.append(span("parapet", MX0 - 1.0, MX1 + 1.0, UF + 0.45, TOP, MZ0 - 1.6, MZ0 - 1.3, WHITE))
parts.append(span("parapet", MX0 - 1.0, MX1 + 1.0, UF + 0.45, TOP, MZ1 + 1.3, MZ1 + 1.6, WHITE))
n = 44
for k in range(n + 1):
    x = MX0 + 1.2 + k * (MX1 - MX0 - 2.4) / n
    for (z0, z1) in ((MZ0 - 1.4, MZ0 + 0.6), (MZ1 - 0.6, MZ1 + 1.4)):
        parts.append(span("fin", x - 0.12, x + 0.12, GF + 0.5, UF, z0, z1, WHITE))
for y in (GF + 2.3,):  # mid-height light shelf of the brise-soleil
    for (z0, z1) in ((MZ0 - 1.4, MZ0 + 0.6), (MZ1 - 0.6, MZ1 + 1.4)):
        parts.append(span("shelf", MX0 + 1.2, MX1 - 1.2, y, y + 0.18, z0, z1, GREY))
# stair and water-tank block on the roof
parts.append(span("roof_tank", -6, 4, UF + 0.45, UF + 3.6, MZ0 + 3, MZ1 - 3, GREY))
# grand entrance canopy on the north side
parts.append(span("canopy", -9, 9, 3.4, 3.8, MZ0 - 7, MZ0 - 1.4, WHITE))
for x in (-8.5, 8.5):
    parts.append(box("canopy_post", 0.5, 3.4, 0.5, (x, 1.7, MZ0 - 6.6), WHITE))

# ---- covered walkways across the courtyard --------------------------------------------------
for (x0, x1) in ((-38, -34), (24, 28)):
    parts.append(span("walk_roof", x0, x1, 3.2, 3.55, MZ1 + 1.4, -16.4, WHITE))
    for z in (-28, -24, -20):
        parts.append(box("walk_post", 0.35, 3.2, 0.35, (x0 + 0.4, 1.6, z), GREY))
        parts.append(box("walk_post", 0.35, 3.2, 0.35, (x1 - 0.4, 1.6, z), GREY))

# ---- auditorium: x -50.2..1.6, z -16.4..4.8 -----------------------------------------------
AX0, AX1, AZ0, AZ1 = -50.2, 1.6, -16.4, 4.8
AH = 11.5
SX1 = AX0 + 9.0  # stage house at the west end
parts.append(span("stage_house", AX0, SX1, 0, 16.5, AZ0 + 1, AZ1 - 1, GREY))
parts.append(span("stage_cap", AX0 - 0.4, SX1 + 0.4, 16.5, 17.0, AZ0 + 0.6, AZ1 - 0.6, WHITE))
parts.append(span("hall", SX1, AX1, 0, AH, AZ0 + 3.5, AZ1, GREY))
# foyer along the courtyard: glass behind white columns, under the roof overhang
parts.append(span("foyer_glass", SX1, AX1 - 1.0, 0.15, 5.0, AZ0 + 0.8, AZ0 + 3.5, GLASS))
parts.append(span("foyer_band", SX1, AX1, 5.0, AH, AZ0 + 0.6, AZ0 + 3.5, WHITE))
for k in range(9):
    x = SX1 + 0.6 + k * (AX1 - SX1 - 1.2) / 8
    parts.append(box("foyer_col", 0.6, 5.0, 0.6, (x, 2.5, AZ0 - 0.6), WHITE))
parts.append(span("foyer_canopy", SX1, AX1 + 0.6, 5.0, 5.4, AZ0 - 1.2, AZ0 + 0.8, WHITE))
# brick screen walls: horizontal slatted brick over a dark backing on the south and east
for y in [0.6 + 0.55 * i for i in range(19)]:
    parts.append(span("screen_s", SX1 + 0.5, AX1 - 0.5, y, y + 0.28, AZ1, AZ1 + 0.35, BRICK))
    parts.append(span("screen_e", AX1, AX1 + 0.35, y, y + 0.28, AZ0 + 3.5, AZ1, BRICK))
for x in [SX1 + 0.5 + k * (AX1 - SX1 - 1) / 7 for k in range(8)]:
    parts.append(span("screen_pier", x - 0.3, x + 0.3, 0, AH, AZ1 - 0.1, AZ1 + 0.5, WHITE))
for z in (AZ0 + 3.5, (AZ0 + AZ1) / 2 + 1.7, AZ1):
    parts.append(span("screen_pier", AX1 - 0.1, AX1 + 0.5, 0, AH, z - 0.3, z + 0.3, WHITE))
# the zig-zag folded-plate roof: ridges running north-south, overhanging the foyer
FOLDS = 8
pts = []
w = (AX1 + 0.8 - SX1) / FOLDS
for k in range(FOLDS + 1):
    pts.append((SX1 + k * w, AH + 0.2))
    if k < FOLDS:
        pts.append((SX1 + (k + 0.5) * w, AH + 3.4))
top = [(x, y + 0.35) for (x, y) in reversed(pts)]
outline = pts + top
roof = prism("folded_roof", outline, "z", AZ1 - AZ0 + 2.6, WHITE)
roof.location = G(0, 0, (AZ0 + AZ1) / 2 - 0.3)
parts.append(roof)
# dark gable infill so the zig-zag reads against the sky on the ends
gable = []
for k in range(FOLDS):
    gable += [(SX1 + k * w, AH), (SX1 + (k + 0.5) * w, AH + 3.4)]
gable += [(SX1 + FOLDS * w, AH)]
for zz in (AZ0 + 3.6, AZ1 - 0.1):
    g = prism("roof_gable", gable, "z", 0.2, DARK)
    g.location = G(0, 0, zz)
    parts.append(g)

# ---- game room: x -20.5..0.3, z 17..38.9 ------------------------------------------------------
parts.append(span("game_room", -19.8, -0.4, 0, 3.4, 17.7, 38.2, WHITE))
parts.append(span("game_win", -20.0, -0.2, 1.0, 2.6, 18.5, 37.4, GLASS))
parts.append(span("game_roof", -21.5, 1.3, 3.4, 3.8, 16.0, 39.9, ROOF))

# ---- cafeteria wing (L-shaped, single storey with a deep verandah roof) ----------------------
for (x0, x1, z0, z1) in ((4.3, 24.5, 15.6, 51.8), (24.5, 34.8, 25.3, 44.2), (34.8, 70.7, 16.9, 25.6)):
    parts.append(span("caf", x0 + 1.8, x1 - 0.4 if x1 < 70 else x1 - 1.8, 0, 3.8, z0 + 1.8, z1 - 1.8, BRICK))
    parts.append(span("caf_glass", x0 + 1.6, x1 - 1.6, 0.9, 3.0, z0 + 1.7, z1 - 1.7, GLASS))
    parts.append(span("caf_roof", x0 - 0.6, x1 + 0.6, 3.8, 4.3, z0 - 0.6, z1 + 0.6, WHITE))
    parts.append(span("caf_fascia", x0 - 0.6, x1 + 0.6, 4.3, 4.8, z0 - 0.6, z0 - 0.3, GREY))
    for (a, b, fixed, along_x) in ((x0, x1, z0 - 0.2, True), (z0, z1, x0 - 0.2, False)):
        n = max(2, int((b - a) / 4))
        for k in range(n + 1):
            t = a + 0.4 + k * (b - a - 0.8) / n
            at = (t, 1.9, fixed) if along_x else (fixed, 1.9, t)
            parts.append(box("caf_col", 0.4, 3.8, 0.4, at, WHITE))

tsc = flat(join("tsc", parts))
meta(tsc, landmark="tsc")
export(out_path(), [tsc])
