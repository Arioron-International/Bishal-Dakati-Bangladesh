"""Kamalapur Railway Station, Dhaka: the terminus of the country's railways (Daniel Dunham and
Robert Boughey, Berger Consultants, opened 1969).

Built on the station's OpenStreetMap outline (way 429426172), not the office block north of it:

  - the concourse across the head of the tracks, 86 x 84 m, under the station's signature roof: a 6 x 6
    grid of thin concrete "umbrella" shells, each rising from columns at its corners to a pointed crown,
    so every facade reads as a row of scalloped arches
  - a glazed ticket hall under the middle of the roof, the open colonnade round it
  - the forecourt on the west, facing the Outer Circular Road
  - the platform canopies running north between the tracks, on the gaps between the OSM rail lines, and
    the shed over the two westernmost tracks

Origin = centre of the concourse (world x=3386, z=1330), yaw 0; local +x east, +z south.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403
from mathutils import Matrix, Vector  # noqa: E402

reset()

CONCRETE = mat("kami_concrete", 0xd4cfc8, 0.80)
GLASS    = mat("kami_glass",    0x1e3040, 0.14, 0.20)
DARK     = mat("kami_dark",     0x18191c, 0.95)
ROOF     = mat("kami_roof",     0xc9c2b8, 0.75)
TRIM     = mat("kami_trim",     0xa09890, 0.85)
PAVING   = mat("kami_paving",   0x9e9892, 0.92)
SHED     = mat("kami_shed",     0x6f7478, 0.6, 0.3)
SIGN     = mat("kami_sign",     0x1f6b3a, 0.5)

W = 86.0   # concourse, east-west
D = 84.0   # concourse, north-south

# ── Concourse floor, forecourt and the south apron ───────────────────────────
box("concourse_floor", W + 2, 0.5, D + 2, (0, 0.25, 0), PAVING)
box("forecourt", 26.0, 0.12, D + 20, (-W / 2 - 14, 0.06, 4), PAVING)
box("south_apron", W + 2, 0.12, 10.0, (0, 0.06, D / 2 + 6), PAVING)

NX, NZ = 6, 6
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
# slim columns where four shells meet, carrying the corners down to the floor
for bi in range(NX + 1):
    for bj in range(NZ + 1):
        box(f"column_{bi}_{bj}", 0.9, TENT_Y0, 0.9, (-W / 2 + bi * UX, TENT_Y0 / 2, -D / 2 + bj * UZ), CONCRETE)

# ── Glazed ticket hall under the middle four-by-four bays, open colonnade round it ──
HW, HD, HH = 4 * UX - 2, 4 * UZ - 2, 6.6
box("hall_glass", HW, HH, HD, (0, 0.5 + HH / 2, 0), GLASS)
box("hall_head", HW + 0.4, 0.6, HD + 0.4, (0, 0.5 + HH + 0.3, 0), CONCRETE)
for sx in (-1, 1):  # mullions on the long faces
    for k in range(-8, 9):
        box("mullion", 0.15, HH, 0.3, (k * HW / 17, 0.5 + HH / 2, sx * HD / 2), TRIM)
        box("mullion", 0.3, HH, 0.15, (sx * HW / 2, 0.5 + HH / 2, k * HD / 17), TRIM)
for k in range(-3, 4):  # booking counters along the west side of the hall
    box("counter", 3.2, 1.2, 1.0, (-HW / 2 + 3, 1.1, k * 5.0), CONCRETE)
# name board over the west entrance, facing the forecourt: the station's name in Bangla over English
box("name_board", 0.4, 3.0, 24.0, (-W / 2 - 0.6, TENT_Y0 + 1.0, 0), SIGN)
LETTER = mat("kami_letter", 0xf4f1e8, 0.5)
FONTS = {"bn": "NotoSansBengali-Bold.ttf", "en": "NotoSans-Bold.ttf"}
FONT_DIRS = ["/run/host/fonts/truetype/noto", "/usr/share/fonts/truetype/noto", "/usr/share/fonts/noto"]


def font(name):
    for d in FONT_DIRS:
        if os.path.exists(os.path.join(d, name)):
            return bpy.data.fonts.load(os.path.join(d, name))
    print(f"WARNING: {name} not found, Kamalapur name board left blank")
    return None


def lettering(s, f, at, w, h):
    """Flat lettering on the board's west face, fitted inside w x h m, read by someone facing it."""
    if f is None:
        return
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body, cu.font, cu.align_x, cu.align_y, cu.resolution_u = s, f, "CENTER", "CENTER", 2
    ob = bpy.data.objects.new("txt", cu)
    bpy.context.scene.collection.objects.link(ob)
    select_only(ob)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    bb = [Vector(c) for c in ob.bound_box]
    c = sum(bb, Vector()) / 8
    k = min(w / ob.dimensions.x, h / ob.dimensions.y)
    for v in ob.data.vertices:
        v.co = (v.co - c) * k
    ob.data.materials.append(LETTER)
    # Blender text lies in XY facing +Z: turn it to face game -x, reading towards game +z
    n, r = Vector(G(-1, 0, 0)), Vector(G(0, 0, 1))
    m = Matrix((r, n.cross(r), n)).transposed().to_4x4()
    m.translation = Vector(G(*at))
    ob.matrix_world = m
    select_only(ob)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


BX = -W / 2 - 0.82
lettering("কমলাপুর", font(FONTS["bn"]), (BX, TENT_Y0 + 1.75, 0), 12.0, 1.3)  # no conjuncts: needs no shaping
lettering("KAMALAPUR RAILWAY STATION", font(FONTS["en"]), (BX, TENT_Y0 + 0.2, 0), 21.0, 0.75)

# ── Platform canopies north of the concourse, between the tracks ─────────────
# platform centres from the gaps between the OSM rail lines (world x 3366, 3392, 3419, 3447)
Z0, Z1 = -D / 2, 1100 - 1330
for px in (3366 - 3386, 3392 - 3386, 3419 - 3386, 3447 - 3386):
    L = Z0 - Z1
    box("platform", 6.0, 0.9, L, (px, 0.45, (Z0 + Z1) / 2), PAVING)
    box("canopy", 7.0, 0.35, L, (px, 5.6, (Z0 + Z1) / 2), SHED)
    box("canopy_fascia", 7.2, 0.6, 0.2, (px, 5.4, Z1), TRIM)
    z = Z0 - 4
    while z > Z1 + 2:
        box("canopy_post", 0.4, 5.4, 0.4, (px, 2.7, z), CONCRETE)
        box("canopy_arm", 6.4, 0.3, 0.3, (px, 5.25, z), CONCRETE)
        z -= 9.0
# the shed over the two westernmost tracks (world x 3346 and 3357), to the concourse's north-west corner
SX0, SX1, SZ0, SZ1 = 3339 - 3386, 3362 - 3386, 1222 - 1330, -D / 2
box("shed_roof", SX1 - SX0 + 1, 0.35, SZ1 - SZ0, ((SX0 + SX1) / 2, 7.0, (SZ0 + SZ1) / 2), SHED)
for x in (SX0, SX1):
    z = SZ1 - 3
    while z > SZ0 + 1:
        box("shed_post", 0.5, 7.0, 0.5, (x, 3.5, z), CONCRETE)
        z -= 8.0

kamalapur = join("kamalapur", list(bpy.context.scene.objects))
meta(kamalapur, landmark="kamalapur")
export(out_path(), [kamalapur])
