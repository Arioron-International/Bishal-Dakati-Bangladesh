"""Bangladesh Bank 2nd Annex / High-Rise Tower, Motijheel.

30-storey modernist tower (137 m) and 3-storey podium on the OpenStreetMap
footprints "Bangladesh Bank, 2nd Annex building" (tower centroid 3090.36, 1940.69).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("bbhq_concrete", 0xd8d4cc, 0.72)
SPANDREL = mat("bbhq_spandrel", 0xb8bec4, 0.65)
GLASS = mat("bbhq_glass", 0x264b68, 0.14, 0.35)
PODIUM = mat("bbhq_podium", 0xc4beb4, 0.85)
DARK = mat("bbhq_dark", 0x1b2026, 0.9)
ROOF = mat("bbhq_roof", 0x8a8782, 0.95)
METAL = mat("bbhq_metal", 0x8f969e, 0.35, 0.7)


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

# 3-storey podium matching OSM podium footprint (relative to tower centroid 3090.36, 1940.69)
podium_pts = [
    (-19.4, 58.8),
    (15.9, 59.8),
    (26.8, 15.9),
    (37.6, -20.7),
    (-16.4, -23.2),
    (-19.2, 51.4),
]
extrude_poly("podium", podium_pts, 0.0, 12.4, PODIUM)
extrude_poly("podium_cap", podium_pts, 12.4, 13.0, CONCRETE)
# Podium glazed ground-floor arcade
box("podium_lobby_s", 31.0, 5.0, 1.6, (-1.5, 2.5, 58.5), GLASS)
box("podium_canopy_s", 16.0, 0.7, 4.5, (-1.5, 5.4, 60.2), CONCRETE)
box("podium_lobby_n", 42.0, 5.0, 1.6, (10.0, 2.5, -22.2), GLASS)

# Main 30-storey tower (46 x 26 m, y = 13.0 .. 133.0)
# Core glass shaft
box("tower_glass", 44.8, 120.0, 25.0, (0, 73.0, 0), GLASS)

# Structural corner piers & central vertical ribs
for sx in (-1, 1):
    for sz in (-1, 1):
        box(f"pier_c_{sx}_{sz}", 3.4, 121.0, 3.2, (sx * 21.6, 73.5, sz * 11.8), CONCRETE)
for x in (-12.0, 0.0, 12.0):
    for sz in (-1, 1):
        box(f"rib_{sz}_{x}", 1.6, 120.4, 1.4, (x, 73.2, sz * 12.4), CONCRETE)

# Horizontal spandrel floor bands (every 4.0 m)
for fy in range(16, 133, 4):
    box(f"spandrel_{fy}", 45.8, 1.15, 26.0, (0, fy, 0), SPANDREL)

# Mechanical crown & rooftop penthouse (y = 133 .. 140)
box("crown_base", 46.4, 1.6, 26.6, (0, 133.8, 0), CONCRETE)
box("crown_louvers", 36.0, 4.8, 18.0, (0, 137.0, 0), DARK)
box("crown_cap", 37.2, 0.9, 19.2, (0, 139.8, 0), CONCRETE)
box("roof_pad", 35.0, 0.3, 17.0, (0, 140.4, 0), ROOF)
cyl("mast", 0.25, 9.0, (0, 145.0, 0), "y", METAL, verts=8)

bbhq = join("bbhq", list(bpy.context.scene.objects))
meta(bbhq, landmark="bbhq")
export(out_path(), [bbhq])
