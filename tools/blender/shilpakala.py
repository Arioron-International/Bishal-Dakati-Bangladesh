"""Shilpakala Academy (Fine Arts Building complex), Dhaka University.

Bangladesh Shilpakala Academy / Faculty of Fine Arts on the DU campus.
Sprawling low-rise arts campus: main gallery block, an open-air theatre wing,
sculpture court, and administrative block, all in raw concrete/brick modernism.

OSM footprint: "Fine Arts Building" cx=170.8, cz=918.1, 98.4×69.3m, h=6.4.
Landmark origin = OSM centroid, ground y=0, yaw=0.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("shilpa_concrete",  0xd8d2c8, 0.80)
BRICK    = mat("shilpa_brick",     0xb85a30, 0.88)
GLASS    = mat("shilpa_glass",     0x243040, 0.16, 0.18)
RENDER   = mat("shilpa_render",    0xe4ddd4, 0.78)
ROOF     = mat("shilpa_roof",      0xa8a099, 0.90)
DARK     = mat("shilpa_dark",      0x1c1e20, 0.92)
TRIM     = mat("shilpa_trim",      0x607848, 0.80)   # green garden trim
TERRACE  = mat("shilpa_terrace",   0xbcb5aa, 0.88)

BW = 98.4   # overall campus bounding width (x)
BD = 69.3   # overall campus bounding depth (z)

# ── Ground plinth / courtyard paving ─────────────────────────────────────────
box("campus_paving", BW, 0.25, BD, (0, 0.125, 0), TERRACE)

# ── Main gallery / exhibition block (east wing, ~38×52m) ─────────────────────
box("gallery_body",   38.0, 6.4, 52.0, (28.0, 3.2, -4.0), CONCRETE)
box("gallery_roof",   39.2, 0.4, 53.2, (28.0, 6.6, -4.0), ROOF)
# Clerestory skylights along gallery ridge
for zi in range(-3, 4):
    box(f"skylight_{zi}", 24.0, 0.8, 1.4, (28.0, 7.3, zi * 7.0), GLASS)
# Gallery entrance portico (south side of east wing)
box("gallery_portico_slab", 18.0, 0.5, 5.0, (28.0, 5.1, 22.0), CONCRETE)
for px in (-7, 0, 7):
    box(f"gal_col_{px}", 0.8, 5.1, 0.8, (28.0 + px, 2.55, 22.0), BRICK)
# Gallery brick relief panels on east facade
for zi in range(-3, 4):
    box(f"gal_panel_{zi}", 0.4, 4.0, 5.2, (47.4, 3.4, zi * 7.0 - 2.0), BRICK)
# Gallery windows (west curtain wall)
for zi in range(-3, 4):
    box(f"gal_win_{zi}", 1.6, 3.6, 4.0, (9.3, 3.5, zi * 7.0), GLASS)

# ── Administration / faculty block (north-west corner, ~36×20m) ──────────────
box("admin_body",  36.0, 7.2, 20.0, (-29.0, 3.6, -22.0), BRICK)
box("admin_roof",  37.2, 0.4, 21.2, (-29.0, 7.4, -22.0), ROOF)
# Admin windows – horizontal ribbon
for fi in range(2):
    box(f"admin_win_n_{fi}", 28.0, 1.4, 0.4,
        (-29.0, 1.8 + fi * 3.0, -32.5), GLASS)
    box(f"admin_win_s_{fi}", 28.0, 1.4, 0.4,
        (-29.0, 1.8 + fi * 3.0, -11.5), GLASS)
# Admin entrance lobby (south face projection)
box("admin_lobby_porch", 10.0, 4.8, 3.0, (-22.0, 2.4, -11.0), RENDER)
box("admin_lobby_glass", 7.0, 3.6, 0.5, (-22.0, 2.0, -9.6), GLASS)

# ── Open-air amphitheatre / studio court (south-west, ~24×22m) ───────────────
# Stage platform
box("stage", 14.0, 0.8, 8.0, (-30.0, 0.4, 24.0), TERRACE)
# Curved rake seating terraces (3 rows, simplified as wedge boxes)
for ri in range(3):
    box(f"rake_{ri}", 20.0 + ri * 2.0, 0.6, 3.0,
        (-30.0, 0.3 + ri * 0.5, 15.0 + ri * 2.8), CONCRETE)
# Back wall with mural surround (symbolic brick relief)
box("theatre_backwall", 24.0, 5.6, 1.6, (-30.0, 2.8, 30.0), BRICK)
for pi in range(-2, 3):
    box(f"mural_{pi}", 3.6, 4.0, 0.3, (-30.0 + pi * 4.4, 2.6, 30.8), RENDER)
# Canopy over stage (sail-like concrete slab)
box("stage_canopy", 16.0, 0.5, 10.0, (-30.0, 7.0, 21.5), CONCRETE)
for pc in (-1, 1):
    box(f"canopy_col_{pc}", 0.6, 7.0, 0.6, (-30.0 + pc * 6.5, 3.5, 21.5), CONCRETE)

# ── Sculpture court colonnade (central spine connecting east & west) ──────────
for ci in range(-3, 4):
    box(f"spine_col_{ci}", 0.7, 3.6, 0.7, (ci * 6.0, 1.8, 2.0), CONCRETE)
box("spine_beam", BW - 10.0, 0.4, 0.5, (2.0, 3.6, 2.0), CONCRETE)

# ── South boundary / entrance gate ───────────────────────────────────────────
box("gate_L", 1.4, 4.2, 1.4, (-BW / 2 + 12.0, 2.1, BD / 2 - 0.5), BRICK)
box("gate_R", 1.4, 4.2, 1.4, (-BW / 2 + 22.0, 2.1, BD / 2 - 0.5), BRICK)
box("gate_lintel", 10.0, 0.6, 0.6, (-BW / 2 + 17.0, 4.5, BD / 2 - 0.5), CONCRETE)

# ── Perimeter boundary wall (low, only along north and east) ─────────────────
box("wall_north", BW, 2.0, 0.4, (0, 1.0, -(BD / 2 - 0.2)), BRICK)
box("wall_east",  0.4, 2.0, BD, (BW / 2 - 0.2, 1.0, 0), BRICK)

shilpakala = join("shilpakala", list(bpy.context.scene.objects))
meta(shilpakala, landmark="shilpakala")
export(out_path(), [shilpakala])
