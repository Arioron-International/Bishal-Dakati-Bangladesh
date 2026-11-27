"""Jatiya Sangsad Bhaban (National Parliament House, Sher-e-Bangla Nagar), Louis Kahn, 1982.

Real-scale approximation fitted to its OpenStreetMap footprint (about 140 x 150 m, axes
north-south). Origin = footprint centroid at ground level; -z is north. The game places it
at the OSM centroid (see src/world/landmarks.ts) and hides the plain extruded footprint.

What makes it read as Sangsad: a tall central octagon (the assembly chamber) ringed by
hollow, open-topped concrete blocks whose faces are cut by huge circles, triangles and
arches, with thin white marble bands set into the concrete at every storey. The prayer
hall to the south has four round corner towers.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CONCRETE = mat("concrete", 0xa59f95, 0.92)
MARBLE = mat("marble", 0xf2eee6, 0.4)
SHADOW = mat("recess", 0x2b2826, 0.95)
CORE = mat("concrete_core", 0x857f77, 0.9)
GLASS = mat("window_dark", 0x1b2024, 0.25, 0.3)
PAVING = mat("paving", 0xc9c2b4, 0.95)

T = 2.4  # outer screen-wall thickness
BAND = 3.2  # storey height for the marble bands


def prism(name, pts, axis, length, m):
    """Extrude a 2D outline through the origin along a game axis. pts are (x, y) for axis 'z', (z, y) for 'x'."""
    verts = []
    for side in (-length / 2, length / 2):
        for a, b in pts:
            verts.append(G(a, b, side) if axis == "z" else G(side, b, a))
    n = len(pts)
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


def circle_pts(r, cy, seg=40):
    return [(r * math.cos(2 * math.pi * i / seg), cy + r * math.sin(2 * math.pi * i / seg)) for i in range(seg)]


def tri_pts(s, cy):
    h = s * math.sqrt(3) / 2
    return [(-s / 2, cy - h / 3), (s / 2, cy - h / 3), (0, cy + 2 * h / 3)]


def arch_pts(w, base, top, seg=16):
    """Rectangle from y=base up to a semicircular head peaking at y=top."""
    r = w / 2
    spring = top - r
    pts = [(-r, base), (r, base)]
    for i in range(seg + 1):
        a = math.pi * i / seg
        pts.append((r * math.cos(a), spring + r * math.sin(a)))
    return pts


def select_only(ob):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def cut(target, cutters):
    """Boolean-subtract cutters from target; cut faces take the cutter's (dark) material."""
    c = join("cutter", cutters) if len(cutters) > 1 else cutters[0]
    mod = target.modifiers.new("cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.use_self = True  # bands overlap the walls inside the joined mesh
    mod.use_hole_tolerant = True
    mod.object = c
    select_only(target)
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(c, do_unlink=True)
    return target


def place(ob, x, z, yaw):
    """Rotate about the block's own vertical axis, then move it to (x, z). Origins may sit mid-height."""
    select_only(ob)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.rotation_euler = (0, 0, yaw)
    ob.location = G(x, 0, z)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


def bands(w, d, h):
    out = []
    y = BAND
    while y < h - 0.5:
        out.append(box("band", w + 0.1, 0.2, d + 0.1, (0, y, 0), MARBLE))
        y += BAND
    return out


def block(name, x, z, w, d, h, yaw, pattern):
    """Hollow, open-topped screen block with giant cut-outs and an inner building core."""
    shell = join(name, [box(name, w, h, d, (0, h / 2, 0), CONCRETE)] + bands(w, d, h))
    cut(shell, [box("inner", w - 2 * T, h, d - 2 * T, (0, h / 2 + 1.2, 0), SHADOW)])  # open top, floor at 1.2 m

    cy = h * 0.52
    cutters = []
    for axis, span, face in (("z", d, w), ("x", w, d)):
        L = span + 4
        if pattern == "circle":
            cutters.append(prism("c", circle_pts(min(face, h) * 0.34, cy), axis, L, SHADOW))
        elif pattern == "tri":
            cutters.append(prism("t", tri_pts(min(face * 0.8, h * 0.85), cy), axis, L, SHADOW))
        elif pattern == "rect":
            sw = face / 7
            for i in range(3):
                a = -face / 2 + sw * (2 * i + 1.5)
                cutters.append(prism("r", [(a - sw / 2, 3), (a + sw / 2, 3), (a + sw / 2, h - 4), (a - sw / 2, h - 4)], axis, L, SHADOW))
        elif pattern == "arch":
            cutters.append(prism("a", arch_pts(face * 0.42, 1.2, h * 0.78), axis, L, SHADOW))
    cut(shell, cutters)

    # the building inside the screen walls: storeys of dark glass behind the cut-outs
    cw, cd, ch = w - 2 * T - 5, d - 2 * T - 5, h - 4
    core = [box(name + "_core", cw, ch, cd, (0, ch / 2, 0), CORE)]
    y = 2.2
    while y < ch - 1:
        core.append(box("win", cw + 0.1, 1.3, cd + 0.1, (0, y + 0.8, 0), GLASS))
        y += BAND
    return [place(shell, x, z, yaw), place(join(name + "_c", core), x, z, yaw)]


def flat(ob):
    ob.data.polygons.foreach_set("use_smooth", [False] * len(ob.data.polygons))
    return ob


parts = []

# plinth the complex stands on
plinth = cyl("plinth", 92, 0.6, (0, 0.3, 0), "y", PAVING, verts=8)
parts.append(flat(plinth))

# central assembly chamber: tall octagon, marble-banded, with deep vertical slots
OR, OH = 31, 47
ob = [cyl("assembly", OR, OH, (0, OH / 2, 0), "y", CONCRETE, verts=8)]
y = BAND
while y < OH - 0.5:
    ob.append(cyl("oband", OR + 0.1, 0.2, (0, y, 0), "y", MARBLE, verts=8))
    y += BAND
octo = join("assembly", ob)
apothem = OR * math.cos(math.pi / 8)
slots = []
for k in range(8):
    a = k * math.pi / 4 + math.pi / 8  # face normals of an 8-gon whose vertex 0 is at +x
    fx, fz = math.cos(a) * apothem, -math.sin(a) * apothem
    slots.append(box("slot", 3.2, OH - 10, 4.0, (fx, (OH - 10) / 2 + 4, fz), SHADOW, rot=(0, a + math.pi / 2, 0)))
cut(octo, slots)
parts.append(flat(octo))
# roof: a raised drum and crown
parts.append(flat(cyl("drum", 20, 5, (0, OH + 2.5, 0), "y", CONCRETE, verts=8)))
parts.append(flat(cyl("crown", 12, 1.2, (0, OH + 5.6, 0), "y", MARBLE, verts=8)))

# ring of blocks
parts += block("north", 0, -60, 40, 24, 34, 0, "rect")  # members' entrance, faces North Plaza
parts += block("east", 60, 0, 24, 40, 34, 0, "circle")
parts += block("west", -60, 0, 24, 40, 34, 0, "circle")
for sx, sz in ((1, -1), (-1, -1), (1, 1), (-1, 1)):
    parts += block("diag", sx * 41, sz * 41, 32, 22, 31, math.atan2(-sz, sx) - math.pi / 2, "tri")

# prayer hall to the south, with four round corner towers
parts += block("prayer", 0, 63, 34, 34, 30, 0, "arch")
for sx, sz in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
    tx, tz = sx * 17, 63 + sz * 17
    tw = [cyl("tower", 5.2, 34, (tx, 17, tz), "y", CONCRETE, verts=28)]
    y = BAND
    while y < 33.5:
        tw.append(cyl("tband", 5.3, 0.2, (tx, y, tz), "y", MARBLE, verts=28))
        y += BAND
    t = join("tower", tw)
    cut(t, [box("slit", 2.0, 26, 4, (tx + sx * 4.6, 18, tz), SHADOW)])
    parts.append(t)

# bridges tying the ring to the chamber (the "streets" inside the building)
for k in range(8):
    a = k * math.pi / 4
    parts.append(box("bridge", 4, 3, 22, (math.cos(a) * 42, 18, -math.sin(a) * 42), CONCRETE, rot=(0, a + math.pi / 2, 0)))

sangsad = join("sangsad", parts)
meta(sangsad, landmark="sangsad")
export(out_path(), [sangsad])
