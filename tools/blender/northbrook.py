"""Northbrook Hall, the Lalkuthi (Farashganj, Old Dhaka), 1880, built as the town hall.

Fitted to its OpenStreetMap footprint "Lalkuthi": a 19 x 13 m hall with an 11 x 6 m entrance
bay projecting towards the Buriganga. Local +x runs along the hall, local +z faces the river
(south-south-west); the game rotates it onto the footprint.

What makes it read as the Lalkuthi ("red house"): brick-red plaster all over, a blend of
Mughal and European, with rows of horseshoe arches on both storeys, a tall central horseshoe
entrance arch in the projecting bay, slender octagonal corner turrets like minarets topped by
little domes, crenellated parapets, and pale string courses picking out the floors.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

RED = mat("red_plaster", 0xa8442f, 0.85)
TRIM = mat("cream_trim", 0xe6d6b8, 0.7)
RECESS = mat("arch_recess", 0x4a1e16, 0.9)
GLASS = mat("window_dark", 0x26211f, 0.35, 0.2)
DOME = mat("turret_dome", 0xb04a33, 0.6)
STONE = mat("plinth", 0x8c7a68, 0.9)

HX, Z0, Z1 = 9.6, -10.9, 1.8  # main hall: x -HX..HX, z Z0..Z1
BX, BZ = 5.45, 7.6  # entrance bay: x -BX..BX, z Z1..BZ
GF, FF, TOP = 0.9, 5.9, 11.0
BTOP = 12.6
ZC = (Z0 + Z1) / 2


def at(ob, x, y, z):
    ob.location = G(x, y, z)
    return ob


def cut_t(target, cutters):
    """lib.cut, but the cut faces keep the cutter's material (Blender 5 defaults to the target's)."""
    c = join("cutter", cutters) if len(cutters) > 1 else cutters[0]
    mod = target.modifiers.new("cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.use_self = True
    mod.use_hole_tolerant = True
    mod.material_mode = "TRANSFER"
    mod.object = c
    select_only(target)
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(c, do_unlink=True)
    return target


def horseshoe(w, base, top, seg=14):
    """Horseshoe arch: jambs, then a circle wider than the opening that closes in below its centre."""
    r = w / 2
    R = r / math.cos(math.radians(30))
    c = top - R
    pts = [(-r, base)]
    for i in range(seg + 1):
        a = math.radians(-30 + 240 * i / seg)
        pts.append((R * math.cos(a), c + R * math.sin(a)))
    pts[1] = (r, base)  # first arc point sits on the jamb; drop it to the sill
    pts.insert(2, (r, c - R * 0.5))
    return pts


def arches(axis, face, xs, base, top, w, depth, m):
    out = []
    for a in xs:
        p = prism("arch", horseshoe(w, base, top), axis, depth * 2, m)
        at(p, a, 0, face) if axis == "z" else at(p, face, 0, a)
        out.append(p)
    return out


def merlons(a0, a1, c, y, along="x", pitch=1.0):
    """Crenellation: square merlons along a parapet top."""
    L = abs(a1 - a0)
    n = max(1, int(L / pitch))
    out = []
    for i in range(n):
        a = min(a0, a1) + (i + 0.5) * L / n
        if along == "x":
            out.append(box("merlon", 0.5, 0.6, 0.45, (a, y + 0.3, c), RED))
        else:
            out.append(box("merlon", 0.45, 0.6, 0.5, (c, y + 0.3, a), RED))
    return out


def turret(x, z, y0, y1, r):
    """Slender octagonal minaret-turret with a balcony ring and a small dome and finial."""
    out = [flat(cyl("turret", r, y1 - y0, (x, (y0 + y1) / 2, z), "y", RED, verts=8))]
    for y in (FF, TOP - 0.2):
        if y0 < y < y1:
            out.append(flat(cyl("t_band", r + 0.12, 0.3, (x, y, z), "y", TRIM, verts=8)))
    out.append(flat(cyl("t_gallery", r + 0.3, 0.35, (x, y1 + 0.17, z), "y", TRIM, verts=8)))
    out.append(flat(cyl("t_drum", r * 0.8, 1.2, (x, y1 + 0.95, z), "y", RED, verts=8)))
    prof = [(1.0, 0), (1.12, 0.2), (1.05, 0.42), (0.8, 0.64), (0.45, 0.84), (0.08, 1.0)]
    seg = 12
    h = r * 2.0
    b = y1 + 1.55
    rings = [[(x + r * 0.85 * f * math.cos(2 * math.pi * k / seg), b + h * t, z + r * 0.85 * f * math.sin(2 * math.pi * k / seg))
              for k in range(seg)] for f, t in prof]
    out.append(loft("t_dome", rings, DOME))
    out.append(cyl("t_finial", 0.06, 1.0, (x, b + h + 0.45, z), "y", TRIM, verts=6))
    return out


parts = []

# ---- main hall --------------------------------------------------------------------------
parts.append(box("plinth", 2 * HX + 0.8, GF, Z1 - Z0 + 0.8, (0, GF / 2, ZC), STONE))
hall = box("hall", 2 * HX, TOP - GF, Z1 - Z0, (0, (TOP + GF) / 2, ZC), RED)
hc = []
side_z = [Z0 + 1.9 + i * 2.25 for i in range(5)]
front_x = (-8.0, -6.5, 6.5, 8.0)
back_x = [-7.5 + i * 2.5 for i in range(7)]
for y0, y1 in ((GF + 0.6, GF + 4.0), (FF + 0.6, FF + 4.0)):
    hc += arches("x", -HX, side_z, y0, y1, 1.3, 0.7, GLASS)
    hc += arches("x", HX, side_z, y0, y1, 1.3, 0.7, GLASS)
    hc += arches("z", Z0, back_x, y0, y1, 1.3, 0.7, GLASS)
    hc += arches("z", Z1, front_x, y0, y1, 1.1, 0.7, GLASS)
cut_t(hall, hc)
parts.append(hall)

# string courses, cornice and the crenellated parapet
parts.append(box("string", 2 * HX + 0.3, 0.3, Z1 - Z0 + 0.3, (0, FF, ZC), TRIM))
parts.append(box("cornice", 2 * HX + 0.5, 0.4, Z1 - Z0 + 0.5, (0, TOP, ZC), TRIM))
for (w, d, x, z) in ((2 * HX, 0.45, 0, Z0 + 0.22), (2 * HX, 0.45, 0, Z1 - 0.22), (0.45, Z1 - Z0, -HX + 0.22, ZC), (0.45, Z1 - Z0, HX - 0.22, ZC)):
    parts.append(box("parapet", w, 0.8, d, (x, TOP + 0.6, z), RED))
parts += merlons(-HX + 1, HX - 1, Z0 + 0.22, TOP + 1.0)
parts += merlons(-HX + 1, -BX - 0.6, Z1 - 0.22, TOP + 1.0)
parts += merlons(BX + 0.6, HX - 1, Z1 - 0.22, TOP + 1.0)
for x in (-HX + 0.22, HX - 0.22):
    parts += merlons(Z0 + 1, Z1 - 1, x, TOP + 1.0, along="z")
# a raised clerestory over the hall with a band of small horseshoe lights
cl = box("clerestory", 8.0, 2.2, 6.5, (0, TOP + 1.1, ZC - 0.5), RED)
cut_t(cl, arches("z", ZC - 0.5 + 3.25, (-2.4, -0.8, 0.8, 2.4), TOP + 0.4, TOP + 1.8, 0.8, 0.4, GLASS)
      + arches("z", ZC - 0.5 - 3.25, (-2.4, -0.8, 0.8, 2.4), TOP + 0.4, TOP + 1.8, 0.8, 0.4, GLASS))
parts.append(cl)
parts.append(box("cl_cap", 8.4, 0.3, 6.9, (0, TOP + 2.35, ZC - 0.5), TRIM))
parts += merlons(-3.8, 3.8, ZC - 0.5 + 3.3, TOP + 2.5, pitch=0.95)
parts += merlons(-3.8, 3.8, ZC - 0.5 - 3.3, TOP + 2.5, pitch=0.95)

# ---- entrance bay ----------------------------------------------------------------------------
BD = BZ - Z1
parts.append(box("bay_plinth", 2 * BX + 0.8, GF, BD + 0.4, (0, GF / 2, Z1 + BD / 2 + 0.2), STONE))
bay = box("bay", 2 * BX, BTOP - GF, BD + 0.4, (0, (BTOP + GF) / 2, Z1 + BD / 2 - 0.2), RED)
bc = arches("z", BZ, (0,), GF, GF + 8.2, 3.6, 2.6, RECESS)  # the great entrance arch
for y0, y1 in ((GF + 0.4, GF + 4.0), (FF + 0.6, FF + 4.2)):
    bc += arches("z", BZ, (-3.4, 3.4), y0, y1, 1.6, 0.8, RECESS)
    bc += arches("x", -BX, (Z1 + BD / 2 + 0.3,), y0, y1, 1.4, 0.7, RECESS)
    bc += arches("x", BX, (Z1 + BD / 2 + 0.3,), y0, y1, 1.4, 0.7, RECESS)
cut_t(bay, bc)
parts.append(bay)
parts.append(box("door", 2.4, 3.6, 0.1, (0, GF + 1.8, BZ - 2.55), GLASS))
# cream outline round the great arch: a horseshoe frame proud of the wall
frame = prism("arch_frame", horseshoe(4.6, GF, GF + 8.9), "z", 0.2, TRIM)
at(frame, 0, 0, BZ + 0.05)
cut_t(frame, [at(prism("arch_hole", horseshoe(3.6, GF - 0.1, GF + 8.2), "z", 1.0, TRIM), 0, 0, BZ)])
parts.append(frame)
parts.append(box("bay_string", 2 * BX + 0.3, 0.3, BD + 0.7, (0, FF, Z1 + BD / 2 - 0.05), TRIM))
parts.append(box("bay_cornice", 2 * BX + 0.5, 0.4, BD + 0.9, (0, BTOP, Z1 + BD / 2 - 0.05), TRIM))
for (w, d, x, z) in ((2 * BX, 0.45, 0, BZ - 0.22), (0.45, BD, -BX + 0.22, Z1 + BD / 2), (0.45, BD, BX - 0.22, Z1 + BD / 2)):
    parts.append(box("bay_parapet", w, 0.8, d, (x, BTOP + 0.6, z), RED))
parts += merlons(-BX + 1, BX - 1, BZ - 0.22, BTOP + 1.0, pitch=0.95)
# a small pointed gable panel over the entrance carrying a roundel
gable = prism("gable", [(-2.2, 0), (2.2, 0), (2.2, 1.2), (0, 2.6), (-2.2, 1.2)], "z", 0.5, RED)
parts.append(at(gable, 0, BTOP + 1.0, BZ - 0.22))
parts.append(cyl("roundel", 0.55, 0.2, (0, BTOP + 2.1, BZ + 0.1), "z", TRIM, verts=14))

# ---- turrets: four at the hall corners, two flanking the entrance bay ------------------------
for x, z in ((-HX, Z0), (HX, Z0), (-HX, Z1), (HX, Z1)):
    parts += turret(x, z, GF, TOP + 2.2, 0.7)
for x in (-BX, BX):
    parts += turret(x, BZ, GF, BTOP + 2.4, 0.75)

# steps up to the entrance
for i in range(3):
    h = GF - i * GF / 3
    parts.append(box("step", 4.8 + i * 0.8, h, 0.55, (0, h / 2, BZ + 0.27 + i * 0.55), STONE))

hall_ob = join("northbrook", parts)
meta(hall_ob, landmark="northbrook")
export(out_path(), [hall_ob])
