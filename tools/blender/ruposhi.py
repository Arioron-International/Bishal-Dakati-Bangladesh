"""Ruposhi Bangla Hotel, Dhaka.

Iconic late-modernist 14-storey hotel tower in Shahbagh.
Fictional name used throughout — no real chain logo or brand on the model.

OSM footprint: "Trade Intercontinental" cx=1565.25, cz=-2991.95,
  63.7 m (x) × 34.1 m (z), h=102.4.
Landmark origin = OSM centroid, ground y=0, yaw=0.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("ruposhi_concrete",  0xd0c8bc, 0.78)
SPANDREL = mat("ruposhi_spandrel",  0xb2a898, 0.82)
GLASS    = mat("ruposhi_glass",     0x2a4a5e, 0.14, 0.30)
PODIUM   = mat("ruposhi_podium",    0xc8c0b4, 0.84)
BALCONY  = mat("ruposhi_balcony",   0xe2ddd6, 0.80)
DARK     = mat("ruposhi_dark",      0x1a1e22, 0.90)
ROOF     = mat("ruposhi_roof",      0xa09890, 0.90)
METAL    = mat("ruposhi_metal",     0x8e9ea8, 0.30, 0.65)

TW = 63.7   # tower footprint width (x)
TD = 34.1   # tower footprint depth (z)
TH = 102.4  # overall height

# ── 2-storey podium ───────────────────────────────────────────────────────────
box("podium_base", TW, 7.6, TD, (0, 3.8, 0), PODIUM)
box("podium_fascia", TW + 2.0, 1.0, TD + 2.0, (0, 7.1, 0), CONCRETE)
# Podium glazed arcade (front/south)
box("arcade_glass_s", TW - 8.0, 5.8, 1.4, (0, 3.5, TD / 2 - 0.5), GLASS)
# Podium porte-cochère canopy
box("portcochere_slab",  22.0, 0.7,  8.0, (0, 5.4, TD / 2 + 4.5), CONCRETE)
for pi in (-1, 0, 1):
    box(f"portcochere_col_{pi}", 0.8, 5.4, 0.8, (pi * 8.0, 2.7, TD / 2 + 8.3), CONCRETE)
# Podium glazed arcade (north side)
box("arcade_glass_n", TW - 8.0, 5.8, 1.4, (0, 3.5, -(TD / 2 - 0.5)), GLASS)
# Podium colonnade columns east & west sides
for pz in range(-3, 4):
    box(f"col_e_{pz}", 1.0, 6.2, 1.0, (TW / 2 - 0.8, 3.1, pz * 5.0), CONCRETE)
    box(f"col_w_{pz}", 1.0, 6.2, 1.0, (-(TW / 2 - 0.8), 3.1, pz * 5.0), CONCRETE)

# ── Tower shaft (y = 7.6 .. 97) ──────────────────────────────────────────────
# Core glass curtain wall
box("tower_glass", TW - 2.0, TH - 10.0, TD - 2.0, (0, 50.0 + 3.8, 0), GLASS)

# Corner concrete pylons running full tower height
for sx in (-1, 1):
    for sz in (-1, 1):
        box(f"pylon_{sx}_{sz}", 4.2, TH - 8.0, 4.0,
            (sx * (TW / 2 - 2.1), 50.0 + 3.8, sz * (TD / 2 - 2.0)), CONCRETE)

# Horizontal concrete spandrel floor bands (every 3.6 m, 14 floors above podium)
for fi in range(1, 15):
    fy = 7.6 + fi * (TH - 10.0) / 14
    box(f"floor_{fi}", TW, 1.1, TD, (0, fy, 0), SPANDREL)

# Projecting balcony slabs on east & west facades (every other floor)
for fi in range(2, 14, 2):
    fy = 7.6 + fi * (TH - 10.0) / 14
    for sx in (-1, 1):
        box(f"balcony_{sx}_{fi}", 1.5, 0.3, TD - 4.0, (sx * (TW / 2 + 0.4), fy, 0), BALCONY)

# ── Mechanical penthouse & roof (y 97 .. TH) ─────────────────────────────────
box("mech_house",    TW - 6.0, 3.6, TD - 6.0, (0, TH - 4.6, 0), DARK)
box("roof_slab",     TW + 0.4, 0.8, TD + 0.4, (0, TH - 1.0, 0), CONCRETE)
box("roof_parapet",  TW - 1.0, 1.4, TD - 1.0, (0, TH + 0.3, 0), CONCRETE)
box("roof_pad",      TW - 3.0, 0.3, TD - 3.0, (0, TH + 1.0, 0), ROOF)
# Heli-pad 'H' marker (purely geometric, no text)
box("hpad_centre",   10.0, 0.08, 10.0, (0, TH + 1.1, 0), BALCONY)
# Mast / antenna
cyl("mast", 0.18, 8.0, (0, TH + 5.4, 0), "y", METAL, verts=8)

# ── Ground-floor landscaping wall ────────────────────────────────────────────
box("boundary_wall_s", TW + 10.0, 1.6, 0.4, (0, 0.8, TD / 2 + 7.0), CONCRETE)
box("boundary_wall_n", TW + 10.0, 1.6, 0.4, (0, 0.8, -(TD / 2 + 7.0)), CONCRETE)

ruposhi = join("ruposhi", list(bpy.context.scene.objects))
meta(ruposhi, landmark="ruposhi")
export(out_path(), [ruposhi])
