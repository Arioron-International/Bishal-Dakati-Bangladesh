"""Kamalapur Railway Station, Dhaka.

Iconic 1960s brutalist-modernist terminal building by Dani Karavan & Robert Boughey.
Features the distinctive hyperbolic-paraboloid saddle-shell concrete tent roofs
(six bays) over the main concourse hall.

OSM footprint: unnamed large hall cx=3318.8, cz=1200.8, 66.8×26.6m, h=44.8.
Landmark origin = OSM centroid (x=3318.8, z=1200.8), ground y=0, yaw=0.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("kami_concrete", 0xd4cfc8, 0.80)
BRICK    = mat("kami_brick",    0xb06040, 0.90)
GLASS    = mat("kami_glass",    0x1e3040, 0.14, 0.20)
DARK     = mat("kami_dark",     0x18191c, 0.95)
ROOF     = mat("kami_roof",     0xbfb8b0, 0.75)
TRIM     = mat("kami_trim",     0xa09890, 0.85)
PLATFORM = mat("kami_platform", 0x9e9892, 0.92)

W = 66.8   # building full width (x-axis)
D = 26.6   # building full depth (z-axis)

# ── Ground plinth / platform ──────────────────────────────────────────────────
box("plinth", W, 1.0, D + 12.0, (0, 0.5, 0), PLATFORM)

# ── Main concourse base walls (y 0 .. 7) ─────────────────────────────────────
# End walls (east and west) + interior piers
for sx in (-1, 1):
    box(f"endwall_{sx}", 2.4, 7.2, D, (sx * (W / 2 - 1.2), 4.0, 0), CONCRETE)
# Structural H-piers every ~11 m along length (5 bays → 6 piers)
for xi in range(6):
    px = -W / 2 + xi * (W / 5)
    box(f"pier_{xi}_l", 1.6, 14.0, 2.0, (px, 8.0, -(D / 2 - 1.5)), CONCRETE)
    box(f"pier_{xi}_r", 1.6, 14.0, 2.0, (px, 8.0,  (D / 2 - 1.5)), CONCRETE)

# ── Main lobby / ticket hall (y 1 .. 7) ─────────────────────────────────────
box("hall_body", W - 4.8, 6.0, D - 4.0, (0, 4.0, 0), GLASS)
# Horizontal transom band between glass and tent roofs
box("hall_transom", W, 0.9, D + 1.0, (0, 7.55, 0), CONCRETE)

# ── Hyperbolic-paraboloid tent roofs ─────────────────────────────────────────
# Each bay is a saddle shell: low at sides, high at peak in the middle.
# We approximate with a ridge-box + two side-wedge boxes per bay.
# 5 bays, each ~13.36 m wide; bay centres at x = -26.7 .. +26.7
BAY_W = W / 5          # ~13.36 m per bay
TENT_Y0 = 7.6          # eave height
TENT_Y_PEAK = 20.0     # ridge / peak height
TENT_THICK = 0.55      # slab thickness

for bi in range(5):
    bx = -W / 2 + (bi + 0.5) * BAY_W
    # Central ridge slab (top of saddle)
    box(f"ridge_{bi}", BAY_W - 0.3, TENT_THICK, 4.0, (bx, TENT_Y_PEAK, 0), ROOF)
    # North half-shell (slopes up from north eave to ridge)
    for ni in range(4):
        frac = ni / 4
        sw = D / 2 * (1 - frac * 0.3)
        sy = TENT_Y0 + (TENT_Y_PEAK - TENT_Y0) * frac
        sz = -(D / 4) * (1 - frac * 0.5)
        box(f"shell_n_{bi}_{ni}", BAY_W - 0.3, TENT_THICK, D / 8 + 0.4,
            (bx, sy + 0.4, sz - D / 8), ROOF)
    # South half-shell
    for ni in range(4):
        frac = ni / 4
        sy = TENT_Y0 + (TENT_Y_PEAK - TENT_Y0) * frac
        sz = (D / 4) * (1 - frac * 0.5)
        box(f"shell_s_{bi}_{ni}", BAY_W - 0.3, TENT_THICK, D / 8 + 0.4,
            (bx, sy + 0.4, sz + D / 8), ROOF)
    # Curved eave drip edge (simple horizontal slab at sides)
    box(f"eave_n_{bi}", BAY_W - 0.2, 0.4, 1.4, (bx, TENT_Y0, -(D / 2 + 0.5)), CONCRETE)
    box(f"eave_s_{bi}", BAY_W - 0.2, 0.4, 1.4, (bx, TENT_Y0,  (D / 2 + 0.5)), CONCRETE)

# ── Platform canopy wings (east and west, low shed roofs) ────────────────────
for sx in (-1, 1):
    ox = sx * (W / 2 + 15.0)
    box(f"canopy_{sx}", 30.0, 0.5, D + 4.0, (ox, 6.4, 0), ROOF)
    # Canopy support posts
    for pz in range(-3, 4):
        box(f"cpost_{sx}_{pz}", 0.6, 6.4, 0.6, (ox, 3.2, pz * 4.5), CONCRETE)

# ── Entrance portico (south face, main road side) ────────────────────────────
box("portico_slab", 42.0, 0.8, 7.0, (0, 5.5, D / 2 + 3.0), CONCRETE)
for px in (-16, -8, 0, 8, 16):
    box(f"pcol_{px}", 0.9, 5.5, 0.9, (px, 2.75, D / 2 + 3.0), CONCRETE)
box("portico_fascia", 42.0, 1.4, 0.4, (0, 6.0, D / 2 + 6.5), CONCRETE)
# Entrance lettering band (blank brick band above glass)
box("sign_band", 36.0, 2.2, 0.5, (0, 9.5, D / 2 - 0.1), BRICK)

# ── Service/admin block (north side, lower asymmetric wing) ─────────────────
box("admin_block", 28.0, 10.4, 10.0, (-W / 2 + 15.0, 5.2, -(D / 2 + 5.5)), BRICK)
box("admin_roof",  28.6, 0.5, 10.6, (-W / 2 + 15.0, 10.65, -(D / 2 + 5.5)), ROOF)
# Admin block windows (louvre strips)
for zi in range(5):
    box(f"admin_win_{zi}", 24.0, 0.8, 0.3,
        (-W / 2 + 15.0, 2.0 + zi * 1.9, -(D / 2 + 10.8)), GLASS)

# ── Walkway bridge over access road (east end) ──────────────────────────────
box("bridge_deck", 1.0, 0.4, 20.0, (W / 2 + 8.0, 5.8, 0), CONCRETE)
box("bridge_rail_e", 1.0, 0.8, 20.0, (W / 2 + 8.0, 6.3, 0), TRIM)

# ── Ground-level kiosk / booking counters row ───────────────────────────────
for ki in range(-2, 3):
    box(f"kiosk_{ki}", 4.0, 2.4, 2.0, (ki * 8.0, 1.2, D / 2 + 10.0), BRICK)
    box(f"kiosk_roof_{ki}", 4.6, 0.3, 2.6, (ki * 8.0, 2.55, D / 2 + 10.0), ROOF)

kamalapur = join("kamalapur", list(bpy.context.scene.objects))
meta(kamalapur, landmark="kamalapur")
export(out_path(), [kamalapur])
