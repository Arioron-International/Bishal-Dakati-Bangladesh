"""Bangabhaban, the presidential palace (Dilkusha, Dhaka), built 1905 and remodelled 1961-64.

Fitted to its OpenStreetMap footprint (26 points, ~129 x 87 m). Origin = area centroid of that
footprint (world 2562.25, 2288.21). The footprint runs 7.6 degrees off east-west, so the model is
authored in that frame (local +x along the long side, -z towards the north) and the game turns it
by yaw = -0.1326 (see src/world/landmark-defs/bangabhaban.ts).

What makes it read as Bangabhaban: a long white symmetrical three-storey palace whose every face
is a verandah screen of pointed arches, floor after floor; a projecting central block with one
tall arched entrance and a porte-cochere in front; a central dome; little domed chhatris along
balustraded parapets; and a formal lawn with a round fountain on the axis of the entrance.
Lower two-storey wings fill out the rest of the footprint.
"""
import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_plaster", 0xf4f2ec, 0.55)
CREAM = mat("verandah_wall", 0xa59d8e, 0.8)
DARK = mat("arch_shadow", 0x3a3833, 0.8)
WIN = mat("window", 0x2a2d31, 0.4, 0.1)
STONE = mat("plinth_stone", 0xcbc3b4, 0.85)
DOME = mat("dome_white", 0xefeee8, 0.45)
GOLD = mat("finial_gilt", 0xc9a648, 0.35, 0.6)
LAWN = mat("lawn", 0x5f8f3e, 0.95)
GRAVEL = mat("drive", 0xbdb3a0, 0.95)
WATER = mat("fountain_water", 0x4a7f8c, 0.08, 0.3)

# OSM footprint in the model frame (world minus centroid, turned by +7.6 degrees)
FOOT = [(-63.7, 7.3), (-51.9, 7.8), (-56.7, 35.0), (-34.4, 37.7), (-32.3, 24.2), (33.2, 24.7), (34.7, 39.9),
        (58.5, 36.7), (55.4, 15.8), (54.5, 4.0), (55.8, -9.9), (59.2, -22.2), (60.9, -32.9), (38.7, -36.1),
        (31.9, -9.5), (30.4, -10.1), (30.1, -22.9), (23.2, -23.4), (22.7, -28.2), (-18.4, -27.9),
        (-18.5, -19.6), (-28.7, -19.3), (-32.0, -39.0), (-55.2, -35.4), (-51.6, -8.9), (-62.6, -9.4)]

P = 0.6  # plinth
FL = 5.5  # storey height
X0, X1, Z0, Z1 = -32.0, 30.5, -28.4, 24.5  # the three-storey main block
H = P + 3 * FL  # main roof
VD = 3.2  # verandah depth


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


def at(ob, x, y, z):
    ob.location = G(x, y, z)
    return ob


def pointed(w, base, top, seg=6):
    """Pointed arch: two arcs meeting at the apex, springing at 60% of the height."""
    r = w / 2
    spring = base + (top - base) * 0.6
    rise = top - spring
    pts = [(-r, base), (r, base)]
    for i in range(seg + 1):
        t = i / seg
        pts.append((r * math.cos(t * math.pi / 2), spring + rise * math.sin(t * math.pi / 2)))
    for i in range(1, seg + 1):
        t = 1 - i / seg
        pts.append((-r * math.cos(t * math.pi / 2), spring + rise * math.sin(t * math.pi / 2)))
    return pts


def onion(name, r, base, h, cx, cz, m, seg=20, prof=None):
    prof = prof or [(1.0, 0), (1.12, 0.18), (1.1, 0.38), (0.92, 0.58), (0.62, 0.78), (0.3, 0.92), (0.06, 1.0)]
    rings = [[(cx + r * f * math.cos(2 * math.pi * k / seg), base + h * y, cz + r * f * math.sin(2 * math.pi * k / seg))
              for k in range(seg)] for f, y in prof]
    return loft(name, rings, m)


def kiosk(x, z, y0, r):
    """Chhatri on the parapet: posts, eave and a small dome with a finial."""
    out = [flat(cyl("chhatri_base", r, 0.4, (x, y0 + 0.2, z), "y", WHITE, verts=8))]
    for k in range(6):
        a = 2 * math.pi * k / 6
        out.append(box("post", 0.22, 1.8, 0.22, (x + math.cos(a) * r * 0.8, y0 + 1.3, z + math.sin(a) * r * 0.8), WHITE))
    out.append(flat(cyl("eave", r * 1.15, 0.25, (x, y0 + 2.3, z), "y", WHITE, verts=8)))
    out.append(onion("chhatri_dome", r * 0.85, y0 + 2.4, r * 1.4, x, z, DOME, seg=10))
    out.append(cyl("finial", 0.06, 0.7, (x, y0 + 2.4 + r * 1.4 + 0.3, z), "y", GOLD, verts=5))
    return out


def balustrade(x0, z0, x1, z1, y, step=0.8):
    """Rail, coping and balusters along a straight line at height y."""
    L = math.hypot(x1 - x0, z1 - z0)
    yaw = math.atan2(-(z1 - z0), x1 - x0)
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    out = [box("bal_base", L, 0.2, 0.45, (cx, y + 0.1, cz), WHITE, rot=(0, yaw, 0)),
           box("bal_rail", L, 0.18, 0.5, (cx, y + 1.0, cz), WHITE, rot=(0, yaw, 0))]
    n = max(1, int(L / step))
    for k in range(n + 1):
        f = k / n
        out.append(box("baluster", 0.2, 0.7, 0.2, (x0 + (x1 - x0) * f, y + 0.55, z0 + (z1 - z0) * f), WHITE))
    return out


parts = []

# ---- lower wings: the rest of the OSM footprint, two storeys ------------------------------
WH = P + 2 * FL - 0.4


def inside(x, z):
    c = False
    n = len(FOOT)
    for i in range(n):
        (xa, za), (xb, zb) = FOOT[i], FOOT[(i + 1) % n]
        if (za > z) != (zb > z) and x < xa + (z - za) * (xb - xa) / (zb - za):
            c = not c
    return c


me = bpy.data.meshes.new("wings")
bm = bmesh.new()
lo = [bm.verts.new(G(x, 0, z)) for x, z in FOOT]
hi = [bm.verts.new(G(x, WH, z)) for x, z in FOOT]
bm.faces.new(lo)
bm.faces.new(hi)
for i in range(len(FOOT)):
    j = (i + 1) % len(FOOT)
    bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(me)
bm.free()
wings = bpy.data.objects.new("wings", me)
bpy.context.scene.collection.objects.link(wings)
wings.data.materials.append(WHITE)
# hollow out where the main block stands so its verandahs read as open
cut(wings, [span("main_cut", X0 - 0.2, X1 + 0.2, -1, WH + 2, Z0 - 0.2, Z1 + 0.2, DARK)])
parts.append(wings)

for i in range(len(FOOT)):  # windows, a floor band and a parapet along every wall of the wings
    (xa, za), (xb, zb) = FOOT[i], FOOT[(i + 1) % len(FOOT)]
    L = math.hypot(xb - xa, zb - za)
    ux, uz = (xb - xa) / L, (zb - za) / L
    nx, nz = uz, -ux
    mx, mz = (xa + xb) / 2, (za + zb) / 2
    if X0 - 1 < mx < X1 + 1 and Z0 - 1 < mz < Z1 + 1:
        continue  # this wall is the main block's, which has its own facade
    if inside(mx + nx * 0.5, mz + nz * 0.5):
        nx, nz = -nx, -nz
    yaw = math.atan2(-uz, ux)
    parts.append(box("w_band", L, 0.4, 0.5, (mx, P + FL, mz), WHITE, rot=(0, yaw, 0)))
    parts.append(box("w_parapet", L, 1.1, 0.4, (mx, WH + 0.55, mz), WHITE, rot=(0, yaw, 0)))
    n = int((L - 1.5) / 3.6)
    for k in range(n):
        s = (k + 0.5) * L / n
        x, z = xa + ux * s + nx * 0.06, za + uz * s + nz * 0.06
        for y in (P + 1.0, P + FL + 1.0):
            parts.append(box("w_win", 1.3, 2.6, 0.2, (x, y + 1.3, z), WIN, rot=(0, yaw, 0)))
            parts.append(box("w_hood", 1.7, 0.25, 0.4, (x, y + 2.75, z), WHITE, rot=(0, yaw, 0)))

# ---- the main block: core, floors and verandah screens -----------------------------------
parts.append(span("plinth", X0 - 0.4, X1 + 0.4, 0, P, Z0 - 0.4, Z1 + 0.4, STONE))
parts.append(span("core", X0 + VD, X1 - VD, P, H, Z0 + VD, Z1 - VD, CREAM))
for k in range(1, 3):
    parts.append(span("floor", X0, X1, P + k * FL - 0.25, P + k * FL + 0.25, Z0, Z1, WHITE))
parts.append(span("roof", X0, X1, H - 0.5, H, Z0, Z1, WHITE))
parts.append(span("cornice", X0 - 0.35, X1 + 0.35, H - 0.2, H + 0.2, Z0 - 0.35, Z1 + 0.35, WHITE))

BAY = 4.4


def screen(axis, face, a0, a1, skip=None):
    """Arcaded verandah wall on one facade: a slab with a pointed arch per bay on every floor."""
    L = a1 - a0
    if axis == "z":
        s = span("screen", a0, a1, P, H - 0.5, face - 0.35, face + 0.35, WHITE)
    else:
        s = span("screen", face - 0.35, face + 0.35, P, H - 0.5, a0, a1, WHITE)
    n = round(L / BAY)
    cuts = []
    for k in range(n):
        a = a0 + (k + 0.5) * L / n
        if skip and skip[0] < a < skip[1]:
            continue
        for f in range(3):
            y0 = P + f * FL + 0.25
            c = prism("arch", pointed(2.9, y0, y0 + FL - 1.25), axis, 1.6, DARK)
            at(c, a, 0, face) if axis == "z" else at(c, face, 0, a)
            cuts.append(c)
    cut(s, cuts)
    return s


parts.append(screen("z", Z1, X0, X1, skip=(-10.5, 10.5)))  # south, behind the central block
parts.append(screen("z", Z0, X0, X1))
parts.append(screen("x", X0, Z0 + 0.35, Z1 - 0.35))
parts.append(screen("x", X1, Z0 + 0.35, Z1 - 0.35))
# pilasters between the bays on the long facades
for zf, s in ((Z1, 1), (Z0, -1)):
    n = round((X1 - X0) / BAY)
    for k in range(n + 1):
        x = X0 + k * (X1 - X0) / n
        if -10.5 < x < 10.5 and s > 0:
            continue
        parts.append(box("pilaster", 0.7, H - P - 0.5, 0.3, (x, (P + H - 0.5) / 2, zf + s * 0.45), WHITE))

# balustraded parapet and chhatris along the roofline
parts += balustrade(X0, Z1, X1, Z1, H)
parts += balustrade(X0, Z0, X1, Z0, H)
parts += balustrade(X0, Z0, X0, Z1, H)
parts += balustrade(X1, Z0, X1, Z1, H)
for x in (X0, X1):
    for z in (Z0, Z1):
        parts.append(span("corner_pier", x - 1.0, x + 1.0, H - 0.5, H + 1.3, z - 1.0, z + 1.0, WHITE))
        parts += kiosk(x, z, H + 1.3, 1.3)
for x in (-24.0, -16.0, 16.0, 23.0):
    for z in (Z0, Z1):
        parts.append(span("chhatri_pier", x - 0.7, x + 0.7, H - 0.5, H + 1.2, z - 0.7, z + 0.7, WHITE))
        parts += kiosk(x, z, H + 1.2, 0.9)

# ---- central dome -------------------------------------------------------------------------
DZ = -1.0
parts.append(span("dome_base", -8.5, 8.5, H, H + 2.2, DZ - 8.5, DZ + 8.5, WHITE))
parts += balustrade(-8.5, DZ + 8.5, 8.5, DZ + 8.5, H + 2.2)
parts += balustrade(-8.5, DZ - 8.5, 8.5, DZ - 8.5, H + 2.2)
parts += balustrade(-8.5, DZ - 8.5, -8.5, DZ + 8.5, H + 2.2)
parts += balustrade(8.5, DZ - 8.5, 8.5, DZ + 8.5, H + 2.2)
drum = flat(cyl("drum", 6.0, 4.0, (0, H + 4.2, DZ), "y", WHITE, verts=16))
dc = []
for k in range(8):
    a = 2 * math.pi * (k + 0.5) / 8
    c = prism("drum_win", pointed(1.3, H + 2.8, H + 5.4), "z", 3.0, DARK)
    c.rotation_euler = (0, 0, math.pi / 2 - a)  # turn the prism's z axis to point out of the drum
    c.location = G(math.cos(a) * 6.0, 0, DZ + math.sin(a) * 6.0)
    dc.append(c)
cut(drum, dc)
parts.append(drum)
parts.append(flat(cyl("drum_cornice", 6.4, 0.4, (0, H + 6.3, DZ), "y", WHITE, verts=16)))
prof = [(1.0, 0), (1.04, 0.2), (0.98, 0.42), (0.82, 0.62), (0.56, 0.8), (0.26, 0.93), (0.04, 1.0)]
parts.append(onion("dome", 6.0, H + 6.5, 7.5, 0, DZ, DOME, seg=24, prof=prof))
parts.append(cyl("dome_finial", 0.12, 2.0, (0, H + 6.5 + 7.5 + 0.8, DZ), "y", GOLD, verts=6))
parts.append(sphere("dome_finial_ball", 0.35, (0, H + 6.5 + 7.5 + 0.2, DZ), GOLD, segs=10))

# ---- projecting central block with the tall arched entrance -------------------------------
CX0, CX1, CZ1 = -10.0, 10.0, Z1 + 6.0
CH = H + 2.6
cb = span("centre", CX0, CX1, P, CH, Z1 - 1.0, CZ1, WHITE)
cc = [at(prism("entrance", pointed(7.0, P, P + 12.0, seg=10), "z", 4.0, DARK), 0, 0, CZ1)]
for x in (-6.8, 6.8):
    for f in range(3):
        y0 = P + f * FL + 0.25
        cc.append(at(prism("c_arch", pointed(2.6, y0, y0 + FL - 1.3), "z", 4.0, DARK), x, 0, CZ1))
for x in (CX0, CX1):  # side arches of the projection
    for f in range(3):
        y0 = P + f * FL + 0.25
        cc.append(at(prism("c_side", pointed(2.6, y0, y0 + FL - 1.3), "x", 4.0, DARK), x, 0, Z1 + 3.0))
cut(cb, cc)
parts.append(cb)
parts.append(span("entrance_back", -3.6, 3.6, P, P + 12.0, CZ1 - 3.0, CZ1 - 2.6, WIN))
parts.append(span("centre_window", -1.6, 1.6, P + 13.0, P + 15.6, CZ1 - 0.1, CZ1 + 0.1, WIN))
parts.append(span("centre_cornice", CX0 - 0.4, CX1 + 0.4, CH - 0.25, CH + 0.2, Z1 - 1.0, CZ1 + 0.4, WHITE))
for x in (CX0, -3.9, 3.9, CX1):  # paired pilasters framing the entrance
    parts.append(span("c_pilaster", x - 0.45, x + 0.45, P, CH - 0.2, CZ1, CZ1 + 0.35, WHITE))
parts += balustrade(CX0, CZ1, CX1, CZ1, CH)
parts.append(span("c_pediment", -4.5, 4.5, CH, CH + 2.2, CZ1 - 0.6, CZ1, WHITE))
parts.append(span("c_pediment_cap", -5.0, 5.0, CH + 2.2, CH + 2.5, CZ1 - 0.8, CZ1 + 0.2, WHITE))
for x in (CX0, CX1):
    parts.append(span("c_pier", x - 1.0, x + 1.0, CH - 0.25, CH + 1.2, CZ1 - 1.0, CZ1 + 0.4, WHITE))
    parts += kiosk(x, CZ1 - 0.3, CH + 1.2, 1.2)

# ---- porte-cochere ----------------------------------------------------------------------------
PX, PZ0, PZ1, PH = 6.5, CZ1, CZ1 + 10.0, 7.5
pc = span("porch", -PX, PX, 0, PH, PZ0, PZ1, WHITE)
pcc = [at(prism("porch_front", pointed(8.0, 0, PH - 1.6, seg=8), "z", 3.0, DARK), 0, 0, PZ1),
       at(prism("porch_drive", pointed(6.5, 0, PH - 1.8, seg=8), "x", 2 * PX + 4, DARK), 0, 0, (PZ0 + PZ1) / 2)]
pcc.append(span("porch_hollow", -PX + 1.2, PX - 1.2, -1, PH - 1.2, PZ0 - 0.5, PZ1 - 1.2, DARK))
cut(pc, pcc)
parts.append(pc)
parts.append(span("porch_cornice", -PX - 0.3, PX + 0.3, PH - 0.2, PH + 0.15, PZ0, PZ1 + 0.3, WHITE))
parts += balustrade(-PX, PZ1, PX, PZ1, PH)
parts += balustrade(-PX, PZ0, -PX, PZ1, PH)
parts += balustrade(PX, PZ0, PX, PZ1, PH)
for x in (-PX, PX):
    parts.append(span("porch_pier", x - 0.6, x + 0.6, PH, PH + 1.3, PZ1 - 0.6, PZ1 + 0.3, WHITE))
    parts.append(onion("porch_urn", 0.45, PH + 1.3, 0.9, x, PZ1 - 0.15, DOME, seg=8))
for i in range(3):  # steps up to the entrance
    parts.append(span("step", -5.0, 5.0, 0, P - i * 0.2, CZ1 - 0.2 + i * 0.9, CZ1 + 0.7 + i * 0.9, STONE))

# ---- forecourt: drive, lawn and fountain on the axis --------------------------------------
LZ0, LZ1 = PZ1 + 8.0, 84.0
LC = (LZ0 + LZ1) / 2
parts.append(span("drive", -34.0, 34.0, 0, 0.05, PZ0, LZ1 + 4.0, GRAVEL))
parts.append(span("lawn", -28.0, 28.0, 0, 0.09, LZ0, LZ1, LAWN))
parts.append(span("lawn_kerb", -28.4, 28.4, 0, 0.14, LZ0 - 0.4, LZ0, STONE))
parts.append(span("lawn_kerb", -28.4, 28.4, 0, 0.14, LZ1, LZ1 + 0.4, STONE))
parts.append(span("walk", -1.6, 1.6, 0, 0.1, LZ0, LZ1, GRAVEL))
parts.append(span("walk", -28.0, 28.0, 0, 0.1, LC - 1.6, LC + 1.6, GRAVEL))
parts.append(flat(cyl("basin_rim", 7.0, 0.7, (0, 0.35, LC), "y", STONE, verts=24)))
parts.append(flat(cyl("basin_water", 6.4, 0.1, (0, 0.62, LC), "y", WATER, verts=24)))
parts.append(flat(cyl("fountain_stem", 0.7, 1.8, (0, 1.4, LC), "y", STONE, verts=10)))
parts.append(flat(cyl("fountain_bowl", 2.0, 0.4, (0, 2.4, LC), "y", STONE, verts=16, r2=1.2)))
parts.append(flat(cyl("fountain_jet", 0.25, 1.6, (0, 3.3, LC), "y", WATER, verts=8)))

bangabhaban = join("bangabhaban", parts)
meta(bangabhaban, landmark="bangabhaban")
export(out_path(), [bangabhaban])
