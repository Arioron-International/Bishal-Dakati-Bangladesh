"""Rajdhani Super Market — large Jatrabari shopping block.

OSM: 'Rajdhani Super Market রাজধানী সুপার মার্কেট' in t/7_7.json, h=41.6, about 13,100 m².
Modelled on the real 24-point outline (the def places the origin at its area centroid, world
x 2842.4, z 2968.6, yaw 0), so it fills its own block and nothing hangs over the streets round it:
shopfronts 3 m back under an arcade at street level, banded concrete floors with ribbon glazing above,
a parapet, and plant rooms and water tanks on the roof. No signage or logos.
"""
import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa

reset()

# OSM outline, metres from the centroid (+x east, +z south)
OUTLINE = [(-48.48, -76.03), (8.42, -74.93), (24.12, -45.43), (23.22, -37.33), (23.52, -20.83), (24.32, -16.83),
           (44.52, -14.33), (59.72, 7.57), (68.42, 25.57), (69.92, 41.57), (62.12, 64.57), (60.22, 64.97),
           (58.92, 96.57), (55.12, 95.77), (55.82, 64.67), (43.92, 63.67), (41.82, 56.57), (25.22, 56.47),
           (24.92, 83.37), (-11.78, 60.67), (-46.68, 21.17), (-57.68, -2.13), (-60.48, -15.73), (-63.58, -34.13)]
# without the 4 m-wide strip running north off the east wing (OSM vertices 11-14), too thin to model
OUTLINE = OUTLINE[:11] + OUTLINE[15:]
# OSM draws the block right up to the kerbs, so at street level the shopfronts and piers stand 3 m back
# under an arcade, and only the floors overhead (from 5 m up) reach out to the outline
ARCADE = 3.0

CONC = mat("rj_conc", 0xd2cdc2, 0.8)
FIN = mat("rj_fin", 0xf2efe6, 0.65)
GLASS = mat("rj_glass", 0x6c9eb4, 0.12, 0.2)
SHOP = mat("rj_shop", 0x2f3a40, 0.3, 0.1)
DARK = mat("rj_dark", 0x3c3f45, 0.85)
ORANGE = mat("rj_orange", 0xc9743c, 0.7)


def area(pts):
    return 0.5 * sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))


SIGN = 1.0 if area(OUTLINE) > 0 else -1.0


def inset(pts, d):
    """Move every edge of the outline d metres inward (mitred, capped so sharp corners don't shoot off)."""
    n = len(pts)

    def nrm(a, b):
        ex, ez = b[0] - a[0], b[1] - a[1]
        L = math.hypot(ex, ez) or 1.0
        return (-ez / L * SIGN, ex / L * SIGN)  # inward for this winding

    out = []
    for i in range(n):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % n]
        n0, n1 = nrm(p0, p1), nrm(p1, p2)
        bx, bz = n0[0] + n1[0], n0[1] + n1[1]
        bl = math.hypot(bx, bz) or 1.0
        bx, bz = bx / bl, bz / bl
        k = d / max(0.35, bx * n1[0] + bz * n1[1])
        out.append((p1[0] + bx * k, p1[1] + bz * k))
    return out


def slab(name, pts, y0, y1, m):
    """The outline (x, z) extruded from height y0 up to y1."""
    n = len(pts)
    verts = [tuple(G(x, y0, z)) for x, z in pts] + [tuple(G(x, y1, z)) for x, z in pts]
    faces = [list(range(n - 1, -1, -1)), list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method="EAR_CLIP")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


parts = []
FLOOR = 4.2
LEVELS = 8
TOP = 5.0 + (LEVELS - 1) * FLOOR  # roof slab level, ~34.4 m

# street level: shopfronts under the arcade, a pier at each of its corners
parts.append(slab("plinth", OUTLINE, 0.0, 0.3, DARK))
parts.append(slab("shops", inset(OUTLINE, ARCADE), 0.3, 5.0, SHOP))
for i, (x, z) in enumerate(inset(OUTLINE, ARCADE + 0.4)):
    parts.append(box(f"pier{i}", 0.8, 4.7, 0.8, (x, 2.65, z), CONC))

# upper floors: glazed core 0.5 m behind the slab edges, a concrete band at every floor
parts.append(slab("core", inset(OUTLINE, 0.5), 5.0, TOP, GLASS))
for k in range(LEVELS):
    y = 5.0 + k * FLOOR
    parts.append(slab(f"band{k}", OUTLINE, y, y + 1.3, CONC))
parts.append(slab("parapet", OUTLINE, TOP, TOP + 1.4, FIN))
parts.append(slab("roof", inset(OUTLINE, 1.0), TOP, TOP + 0.4, DARK))

# vertical fins at every corner of the outline
for i, (x, z) in enumerate(inset(OUTLINE, 0.25)):
    parts.append(box(f"fin{i}", 0.6, TOP - 5.0, 0.6, (x, 5.0 + (TOP - 5.0) / 2, z), FIN))

# roof: plant rooms, a stair head and water tanks, all well inside the parapet
for i, (x, z, w, d) in enumerate([(-25.0, -40.0, 18.0, 12.0), (5.0, 0.0, 22.0, 14.0), (40.0, 35.0, 16.0, 10.0)]):
    parts.append(box(f"plant{i}", w, 4.5, d, (x, TOP + 2.25, z), CONC))
    parts.append(box(f"plantcap{i}", w + 0.6, 0.4, d + 0.6, (x, TOP + 4.7, z), ORANGE))
for i, (x, z) in enumerate([(-35.0, -15.0), (-20.0, 20.0), (25.0, -5.0)]):
    parts.append(cyl(f"tank{i}", 2.6, 3.6, (x, TOP + 2.2, z), "y", FIN, verts=14))
parts.append(box("stairhead", 6.0, 6.5, 6.0, (-5.0, TOP + 3.25, 30.0), CONC))

ob = join("rajdhani", parts)
meta(ob, landmark="rajdhani")
export(out_path(), [ob])
