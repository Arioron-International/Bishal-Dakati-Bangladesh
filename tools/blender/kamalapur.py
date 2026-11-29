"""Kamalapur Railway Station, Dhaka.

Iconic 1960s brutalist-modernist terminal building by Dani Karavan & Robert Boughey.
Features the distinctive hyperbolic-paraboloid saddle-shell concrete tent roofs
(a 5 x 2 grid of shells) over the main concourse hall.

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
# ── Main lobby / ticket hall (y 1 .. 7) ─────────────────────────────────────
box("hall_body", W - 4.8, 6.0, D - 4.0, (0, 4.0, 0), GLASS)
# Horizontal transom band between glass and tent roofs
box("hall_transom", W, 0.6, D, (0, 7.3, 0), CONCRETE)

# ── Concrete tent roofs ─────────────────────────────────────────────────────
# The station's signature: a grid of thin concrete shells, each rising from columns at its corners to a
# peak, with every edge arching between columns, so each facade reads as a row of scalloped arches.
# Height over a unit (u, v in -1..1): an edge arch of EDGE_H plus a crown that lifts the middle to PEAK.
NX, NZ = 5, 2
UX, UZ = W / NX, D / NZ
TENT_Y0, EDGE_H, PEAK = 7.6, 5.2, 20.0
SHELL = 0.45
SEG = 12


def tent_y(u, v):
    edge = EDGE_H * max(1 - u * u, 1 - v * v)
    crown = (PEAK - TENT_Y0 - EDGE_H) * (1 - u * u) * (1 - v * v)
    return TENT_Y0 + edge + crown


def tent(name, cx, cz):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    top, bot = {}, {}
    for i in range(SEG + 1):
        for j in range(SEG + 1):
            u, v = -1 + 2 * i / SEG, -1 + 2 * j / SEG
            x, z, y = cx + u * UX / 2, cz + v * UZ / 2, tent_y(u, v)
            top[i, j] = bm.verts.new(G(x, y, z))
            bot[i, j] = bm.verts.new(G(x, y - SHELL, z))
    for i in range(SEG):
        for j in range(SEG):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            bm.faces.new([top[k] for k in q])
            bm.faces.new([bot[k] for k in reversed(q)])
    # the shell's cut edge, so it has visible thickness against the sky
    ring = [(i, 0) for i in range(SEG)] + [(SEG, j) for j in range(SEG)] + \
           [(i, SEG) for i in range(SEG, 0, -1)] + [(0, j) for j in range(SEG, 0, -1)]
    for k in range(len(ring)):
        a, b = ring[k], ring[(k + 1) % len(ring)]
        bm.faces.new((top[a], top[b], bot[b], bot[a]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(ROOF)
    return ob


for bi in range(NX):
    for bj in range(NZ):
        tent(f"tent_{bi}_{bj}", -W / 2 + (bi + 0.5) * UX, -D / 2 + (bj + 0.5) * UZ)
# slim columns where four shells meet, carrying the corners down to the plinth
for bi in range(NX + 1):
    for bj in range(NZ + 1):
        box(f"column_{bi}_{bj}", 0.9, TENT_Y0, 0.9, (-W / 2 + bi * UX, TENT_Y0 / 2, -D / 2 + bj * UZ), CONCRETE)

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
