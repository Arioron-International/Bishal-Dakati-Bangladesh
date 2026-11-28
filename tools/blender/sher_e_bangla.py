"""Sher-e-Bangla National Cricket Stadium, Mirpur 2, Dhaka.

224 m x 245 m oval cricket stadium on the unnamed OSM footprint
(cx=-2997.49, cz=-6947.84, 48-point oval, h=19.2).
Models the exterior bowl wall, concourse colonnade, eight segmented white
precast canopy roof shells, inner pitch/outfield grass, and 4 floodlight towers.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("sb_concrete", 0xd6d1c9, 0.80)
WALL     = mat("sb_wall",     0xc2bcb2, 0.85)
CANOPY   = mat("sb_canopy",   0xf0ede6, 0.65)
GLASS    = mat("sb_glass",    0x1e384c, 0.16, 0.25)
GREEN    = mat("sb_grass",    0x2f6b32, 0.92)
PITCH    = mat("sb_pitch",    0xb8a47c, 0.90)
SEAT_B   = mat("sb_seat_b",   0x215580, 0.80)
SEAT_G   = mat("sb_seat_g",   0x277346, 0.80)
DARK     = mat("sb_dark",     0x1e2226, 0.90)
STEEL    = mat("sb_steel",    0x8a949e, 0.35, 0.70)
LAMP     = mat("sb_lamp",     0xfff4d8, 0.20, 0.10, emit=1.6)

RX = 110.0  # outer x semi-axis (~220 m wide)
RZ = 120.0  # outer z semi-axis (~240 m deep)
N_SEG = 32  # ring segments

def ring_pos(rx, rz, i, n=N_SEG):
    a = 2.0 * math.pi * i / n
    return rx * math.cos(a), rz * math.sin(a), a

# ── Playing field (grass oval + central cricket pitch) ────────────────────────
# Approximate oval turf with stepped cylindrical disc scaled in X/Z
me_grass = bpy.data.meshes.new("outfield")
bm = bmesh.new()
verts = [bm.verts.new(G(RX * 0.72 * math.cos(2 * math.pi * i / N_SEG), 0.15, RZ * 0.72 * math.sin(2 * math.pi * i / N_SEG))) for i in range(N_SEG)]
bm.faces.new(verts)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.to_mesh(me_grass)
bm.free()
ob_grass = bpy.data.objects.new("outfield", me_grass)
bpy.context.collection.objects.link(ob_grass)
ob_grass.data.materials.append(GREEN)
flat(ob_grass)

box("pitch_strip", 3.2, 0.22, 22.0, (0, 0.18, 0), PITCH)

# ── Exterior bowl, seating tiers, colonnade & segmented canopy roofs ──────────
for i in range(N_SEG):
    a = 2.0 * math.pi * (i + 0.5) / N_SEG
    ry = -a
    seg_w = 2.0 * math.pi * ((RX + RZ) * 0.5) / N_SEG + 1.2

    # Outer concourse plinth & perimeter wall
    ox, oz = RX * math.cos(a), RZ * math.sin(a)
    box(f"wall_out_{i}", 3.0, 13.0, seg_w, (ox, 6.5, oz), WALL, rot=(0, ry, 0))

    # Ground-floor glazed/dark concourse band
    box(f"concourse_{i}", 3.4, 4.2, seg_w * 0.85, (ox, 2.3, oz), DARK, rot=(0, ry, 0))

    # Exterior structural fins every segment
    fx, fz = (RX + 2.2) * math.cos(a), (RZ + 2.2) * math.sin(a)
    box(f"fin_{i}", 2.2, 16.5, 1.4, (fx, 8.25, fz), CONCRETE, rot=(0, ry, 0))

    # Lower & upper seating bowl tiers (stepped inward)
    lx, lz = (RX * 0.84) * math.cos(a), (RZ * 0.84) * math.sin(a)
    box(f"tier_lo_{i}", 14.0, 5.0, seg_w * 0.90, (lx, 2.5, lz), SEAT_G, rot=(0, ry, 0))
    ux, uz = (RX * 0.92) * math.cos(a), (RZ * 0.92) * math.sin(a)
    box(f"tier_hi_{i}", 12.0, 10.5, seg_w * 0.95, (ux, 5.25, uz), SEAT_B, rot=(0, ry, 0))

    # Segmented canopy roof shells (leave 4 small gaps for floodlight corners)
    if i % 8 != 1:
        cx, cz = (RX * 0.93) * math.cos(a), (RZ * 0.93) * math.sin(a)
        box(f"canopy_{i}", 24.0, 0.7, seg_w * 0.96, (cx, 19.2, cz), CANOPY, rot=(0, ry, math.radians(8)))
        # Steel roof support strut
        box(f"strut_{i}", 16.0, 0.6, 0.9, (cx * 1.02, 17.6, cz * 1.02), STEEL, rot=(0, ry, math.radians(10)))

# ── Press box / Grandstand pavilion (west side, -x) ───────────────────────────
box("pavilion_core", 14.0, 24.0, 52.0, (-RX + 3.0, 12.0, 0), CONCRETE)
box("pavilion_glass", 14.6, 8.0, 44.0, (-RX + 3.0, 16.0, 0), GLASS)
box("pavilion_roof", 18.0, 1.2, 56.0, (-RX + 3.0, 24.6, 0), CANOPY)

# ── Four corner floodlight towers ─────────────────────────────────────────────
for idx_f, deg_f in enumerate((35, 145, 215, 325)):
    rad = math.radians(deg_f)
    px, pz = (RX + 9.0) * math.cos(rad), (RZ + 9.0) * math.sin(rad)
    cyl(f"pylon_{idx_f}", 1.4, 48.0, (px, 24.0, pz), "y", STEEL, verts=8)
    # Angled light head bank facing stadium center
    rot_y = -rad
    box(f"head_frame_{idx_f}", 2.0, 8.0, 14.0, (px * 0.98, 48.0, pz * 0.98), DARK, rot=(0, rot_y, math.radians(-18)))
    box(f"head_lamp_{idx_f}", 0.5, 6.8, 12.6, (px * 0.97, 47.7, pz * 0.97), LAMP, rot=(0, rot_y, math.radians(-18)))

sher = join("sher_e_bangla", list(bpy.context.scene.objects))
meta(sher, landmark="sher_e_bangla")
export(out_path(), [sher])
