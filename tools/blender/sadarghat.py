"""Sadarghat River Terminal, Old Dhaka (Buriganga riverfront).

Broad covered river-launch terminal on its OpenStreetMap footprint
(centroid 1588.12, 4047.20; 105 m along the Buriganga, yaw -0.6456).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("sg_concrete", 0xc8c2b8, 0.9)
WALL = mat("sg_wall", 0xe8e0d0, 0.85)
TEAL_ROOF = mat("sg_teal_roof", 0x2b6e78, 0.55, 0.2)
RED_ROOF = mat("sg_red_roof", 0x9e3f32, 0.6, 0.15)
STEEL = mat("sg_steel", 0x454d54, 0.45, 0.6)
GLASS = mat("sg_glass", 0x294352, 0.18, 0.2)
DARK = mat("sg_dark", 0x1e2226, 0.9)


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

# Broad riverside quay / concrete deck matching the OSM footprint
deck_pts = [
    (-63.5, -12.3),
    (-27.8, -25.1),
    (9.5, -33.3),
    (35.2, -33.9),
    (53.0, -29.9),
    (52.3, 27.9),
    (-52.7, 27.9),
    (-58.6, 8.2),
]
extrude_poly("quay_deck", deck_pts, 0.0, 2.0, CONCRETE)

# Riverside safety railing & mooring bollards along z = +27.5
box("river_rail_top", 104.0, 0.12, 0.12, (0, 3.0, 27.4), STEEL)
for x in range(-50, 51, 5):
    box(f"rail_post_{x}", 0.1, 1.0, 0.1, (x, 2.5, 27.4), STEEL)
for x in range(-45, 46, 15):
    cyl(f"bollard_{x}", 0.25, 0.6, (x, 2.3, 27.7), "y", DARK, verts=10)

# Two parallel covered terminal sheds (pitched roofs, open concourse bays)
def shed(name, cx, cz, length, width, y0, wall_h, roof_h, roof_mat):
    # Open steel columns along both long sides
    n_bays = int(length // 8)
    for i in range(n_bays + 1):
        px = cx - length / 2 + i * (length / n_bays)
        box(f"{name}_c1_{i}", 0.5, wall_h, 0.5, (px, y0 + wall_h / 2, cz - width / 2 + 0.5), CONCRETE)
        box(f"{name}_c2_{i}", 0.5, wall_h, 0.5, (px, y0 + wall_h / 2, cz + width / 2 - 0.5), CONCRETE)
    # Pitched roof slopes
    slope_w = math.hypot(width / 2 + 1.2, roof_h)
    ang = math.atan2(roof_h, width / 2)
    box(f"{name}_roof_n", length + 2.0, 0.35, slope_w, (cx, y0 + wall_h + roof_h / 2, cz - width / 4), roof_mat, rot=(ang, 0, 0))
    box(f"{name}_roof_s", length + 2.0, 0.35, slope_w, (cx, y0 + wall_h + roof_h / 2, cz + width / 4), roof_mat, rot=(-ang, 0, 0))
    # Ridge vent
    box(f"{name}_ridge", length + 0.5, 0.7, 1.4, (cx, y0 + wall_h + roof_h + 0.2, cz), STEEL)

shed("shed_river", 0.0, 12.5, 98.0, 18.0, 2.0, 5.2, 3.0, TEAL_ROOF)
shed("shed_land", 4.0, -9.0, 88.0, 16.0, 2.0, 5.8, 2.8, RED_ROOF)

# Landward masonry ticket hall & terminal offices (-z side)
box("ticket_hall", 74.0, 6.2, 10.0, (6.0, 5.1, -21.5), WALL)
box("ticket_glazing", 64.0, 2.6, 10.2, (6.0, 4.6, -21.5), GLASS)
box("ticket_canopy", 76.0, 0.5, 3.5, (6.0, 6.6, -27.5), CONCRETE)

# Connecting concourse canopy between the two sheds
box("concourse_roof", 84.0, 0.3, 6.0, (2.0, 6.9, 1.8), STEEL)

sadarghat = join("sadarghat", list(bpy.context.scene.objects))
meta(sadarghat, landmark="sadarghat")
export(out_path(), [sadarghat])
