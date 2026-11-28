"""Dhaka North City Corporation (DNCC) Nagar Bhaban, Gulshan 2.

Modern municipal headquarters on the exact OSM footprint "Dhaka North City Corporation"
(cx=2223.96, cz=-5714.66, 73.9 x 87.8 m, h=64.0 m).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("dncc_concrete", 0xe0dbd2, 0.74)
PODIUM   = mat("dncc_podium",   0xc6bfb4, 0.84)
GLASS    = mat("dncc_glass",    0x234863, 0.14, 0.35)
SPANDREL = mat("dncc_spandrel", 0xb6bec4, 0.65)
DARK     = mat("dncc_dark",     0x1a1e24, 0.90)
ROOF     = mat("dncc_roof",     0x8d8982, 0.92)
ACCENT   = mat("dncc_accent",   0x2e6f52, 0.70)  # civic green accent band


def extrude_poly(name, pts, y0, y1, m):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new(G(x, y0, z)) for x, z in pts]
    bm.faces.new(verts)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    res = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    ext_verts = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=ext_verts, vec=(0, 0, y1 - y0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(m)
    return flat(ob)


# Exact OSM footprint relative to centroid (2223.96, -5714.66)
PODIUM_PTS = [
    (-29.1, -44.4),
    (26.8, -53.4),
    (43.5, 13.8),
    (7.6, 34.4),
    (-3.0, 24.7),
    (-15.7, 15.5),
    (-30.4, 9.7),
]

# Inset tower footprint (~80% scale of podium)
TOWER_PTS = [(x * 0.80, z * 0.80) for x, z in PODIUM_PTS]

# ── 3-storey civic podium (y = 0 .. 14 m) ─────────────────────────────────────
extrude_poly("podium_base", PODIUM_PTS, 0.0, 13.5, PODIUM)
extrude_poly("podium_cap", [(x * 1.02, z * 1.02) for x, z in PODIUM_PTS], 13.5, 14.5, CONCRETE)

# Ground-floor glazed civic entrance & porte-cochere on south-west face
box("entrance_glass", 24.0, 7.0, 3.0, (-6.0, 3.5, 22.0), GLASS, rot=(0, math.radians(-32), 0))
box("entrance_canopy", 28.0, 1.0, 8.0, (-8.0, 7.6, 25.0), CONCRETE, rot=(0, math.radians(-32), 0))
for i in (-1, 0, 1):
    box(f"canopy_col_{i}", 0.9, 7.2, 0.9, (-8.0 + i * 9.0, 3.6, 27.5 - i * 5.0), CONCRETE)

# ── Main 14-storey municipal tower (y = 14.5 .. 60.0 m) ───────────────────────
extrude_poly("tower_glass", TOWER_PTS, 14.5, 59.5, GLASS)

# Horizontal concrete spandrel bands every 4.5 m
for fy in range(18, 60, 4):
    extrude_poly(f"spandrel_{fy}", [(x * 0.82, z * 0.82) for x, z in PODIUM_PTS], fy, fy + 1.1, SPANDREL)

# Vertical structural corner piers at each footprint vertex
for idx, (vx, vz) in enumerate(TOWER_PTS):
    box(f"pier_{idx}", 2.6, 46.5, 2.6, (vx, 37.5, vz), CONCRETE)

# Civic green accent fascia at top of tower
extrude_poly("civic_band", [(x * 0.83, z * 0.83) for x, z in PODIUM_PTS], 59.5, 61.5, ACCENT)
extrude_poly("roof_cap", [(x * 0.84, z * 0.84) for x, z in PODIUM_PTS], 61.5, 62.6, CONCRETE)

# Rooftop mechanical penthouse (y = 62.6 .. 66.0)
box("penthouse", 26.0, 3.4, 24.0, (2.0, 64.3, -10.0), DARK)
box("penthouse_cap", 27.2, 0.6, 25.2, (2.0, 66.2, -10.0), ROOF)

dncc = join("dncc", list(bpy.context.scene.objects))
meta(dncc, landmark="dncc")
export(out_path(), [dncc])
