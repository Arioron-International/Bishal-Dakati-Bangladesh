"""Bangladeshi painted goods truck: a generic snub-nosed cab, a tall wooden cargo body with
the high painted "crown" board over the cab, folk-art panels everywhere (flowers, birds,
zigzag and diamond borders), mud flaps, a chrome bumper hung with tassels, and Bangla boards.

Matches SPECS.truck in src/physics/vehicle.ts: half extents (1.1, 0.9, 3.6), wheel radius 0.5,
suspension rest 0.4, wheels from quad(1.1, 3.6, 0.1, 0.9) -> x = +-1.0, z = +-2.7.
Wheel centres sit at y = -0.9 + 0.1 - 0.4 = -1.2, so the ground is at y = -1.7 in chassis space.
No real make, badge or logo anywhere.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

import bpy  # noqa: E402
import bmesh  # noqa: E402

reset()
GY = -1.7  # ground
R = 0.5
WX, WZ = 1.0, 2.7
WY = GY + R

# ---- materials -------------------------------------------------------------
CAB = mat("hood_vinyl", 0xc62828, 0.35, 0.15)      # cab paint, recoloured per truck at runtime
SEAT = mat("seat_vinyl", 0x6a1b1b, 0.5)            # recoloured per truck at runtime
CHROME = mat("chrome", 0xd8dcde, 0.15, 1.0)
STEEL = mat("steel_black", 0x1c1c1c, 0.55, 0.6)
RUBBER = mat("rubber", 0x121212, 0.92)
GLASS = mat("glass", 0x1f2c34, 0.05, 0.3, alpha=0.4)
WOOD = mat("wood", 0x8a5a33, 0.85)
WOOD_D = mat("wood_dark", 0x5b3a22, 0.9)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.4)
DASH = mat("dash_grey", 0x3a3d40, 0.6)
RUST = mat("chassis_red", 0x7a1f12, 0.7, 0.3)
# folk-art paint pots
P = {k: mat("art_" + k, c, 0.45) for k, c in {
    "red": 0xd62828, "yellow": 0xffc300, "green": 0x1b8a3a, "blue": 0x1f5fbf, "pink": 0xe5307a,
    "orange": 0xff7b00, "white": 0xf5f0e6, "sky": 0x29b6d6, "purple": 0x7b2d8e, "black": 0x161616,
}.items()}

parts = []
add = parts.append


# ---- local helpers -------------------------------------------------------------
def slab(name, pts, axis, c, t, m):
    """Flat polygon extruded thinly. axis 'x': pts are (z, y) at x = c; axis 'z': pts are (x, y) at z = c."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    n = len(pts)
    layers = []
    for off in (c - t / 2, c + t / 2):
        layers.append([bm.verts.new(G(off, b, a) if axis == "x" else G(a, b, off)) for a, b in pts])
    bm.faces.new(layers[0])
    bm.faces.new(list(reversed(layers[1])))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((layers[0][i], layers[0][j], layers[1][j], layers[1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    return flat(ob)


def ring(cu, cv, r, n=24, rot=0.0):
    return [(cu + r * math.cos(rot + 2 * math.pi * i / n), cv + r * math.sin(rot + 2 * math.pi * i / n)) for i in range(n)]


def rose(cu, cv, r, petals, n=32, rot=0.0):
    """Flower outline: petals bulge out of a round core."""
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 0.55 + 0.45 * abs(math.cos(petals * (a + rot) / 2))
        pts.append((cu + r * k * math.cos(a), cv + r * k * math.sin(a)))
    return pts


def flower(axis, c, s, u, v, r, cols):
    """Layered flower on a face: outer petals, inner petals, centre. s = outward sign of the face."""
    a, b, d = cols
    add(slab("petals", rose(u, v, r, 8), axis, c + s * 0.004, 0.006, P[a]))
    add(slab("petals_in", rose(u, v, r * 0.6, 6, 24, 0.3), axis, c + s * 0.009, 0.006, P[b]))
    add(slab("flower_eye", ring(u, v, r * 0.22, 14), axis, c + s * 0.014, 0.006, P[d]))


def leaf(axis, c, s, u, v, length, ang, col="green"):
    du, dv = math.cos(ang), math.sin(ang)
    pu, pv = -dv, du
    w = length * 0.28
    pts = [(u, v), (u + du * length * 0.5 + pu * w, v + dv * length * 0.5 + pv * w),
           (u + du * length, v + dv * length), (u + du * length * 0.5 - pu * w, v + dv * length * 0.5 - pv * w)]
    add(slab("leaf", pts, axis, c + s * 0.003, 0.005, P[col]))


BIRD = [(0.82, 0.30), (0.66, 0.40), (0.60, 0.50), (0.48, 0.56), (0.36, 0.50), (0.30, 0.38), (0.10, 0.30),
        (-0.20, 0.22), (-0.50, 0.12), (-0.98, 0.10), (-1.05, -0.02), (-0.95, -0.12), (-0.60, -0.12),
        (-0.30, -0.20), (0.0, -0.25), (0.25, -0.18), (0.45, -0.02), (0.58, 0.16), (0.70, 0.24)]
WING = [(0.28, 0.22), (-0.05, 0.42), (-0.50, 0.50), (-0.30, 0.22), (0.0, 0.04)]
TAIL = [(-0.55, 0.06), (-1.05, 0.30), (-1.20, 0.10), (-1.05, -0.12), (-0.60, -0.10)]


def bird(axis, c, s, u, v, size, face, body="green", wing="yellow"):
    """Parrot-like bird. face = +1/-1 flips which way along u it looks."""
    tr = lambda pts: [(u + face * x * size, v + y * size) for x, y in pts]
    add(slab("bird_tail", tr(TAIL), axis, c + s * 0.003, 0.005, P["blue"]))
    add(slab("bird", tr(BIRD), axis, c + s * 0.007, 0.006, P[body]))
    add(slab("bird_wing", tr(WING), axis, c + s * 0.012, 0.006, P[wing]))
    add(slab("bird_beak", tr([(0.80, 0.36), (0.98, 0.28), (0.80, 0.22)]), axis, c + s * 0.012, 0.006, P["red"]))
    ex, ey = tr([(0.55, 0.40)])[0]
    add(slab("bird_eye", ring(ex, ey, size * 0.05, 8), axis, c + s * 0.012, 0.006, P["black"]))


def zigzag(axis, c, s, u0, u1, v, h, cols, n=None):
    """Band of alternating up/down triangles between u0 and u1, base at v."""
    n = n or max(2, int(abs(u1 - u0) / h))
    w = (u1 - u0) / n
    for i in range(n):
        a = u0 + i * w
        add(slab("zig", [(a, v), (a + w, v), (a + w / 2, v + h)], axis, c + s * 0.006, 0.006, P[cols[0]]))
        add(slab("zag", [(a + w / 2, v + h), (a + w * 1.5, v + h), (a + w, v)] if i < n - 1 else
                 [(a + w / 2, v + h), (a + w, v + h), (a + w, v)], axis, c + s * 0.006, 0.006, P[cols[1]]))


def diamonds(axis, c, s, u0, u1, v, h, cols):
    n = max(2, int(abs(u1 - u0) / (h * 1.1)))
    w = (u1 - u0) / n
    for i in range(n):
        m = u0 + (i + 0.5) * w
        add(slab("diamond", [(m - w * 0.45, v), (m, v + h / 2), (m + w * 0.45, v), (m, v - h / 2)], axis,
                 c + s * 0.007, 0.006, P[cols[i % len(cols)]]))


def rect(axis, c, s, u0, u1, v0, v1, m, depth=0.004):
    add(slab("panel", [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], axis, c + s * depth, 0.006, m))


FONT_DIRS = ["/run/host/fonts/truetype/noto", "/usr/share/fonts/truetype/noto", "/run/host/usr/share/fonts/truetype/noto"]
_font = None


def bn_font():
    global _font
    if _font is None:
        _font = False
        for d in FONT_DIRS:
            p = os.path.join(d, "NotoSansBengali-Bold.ttf")
            if os.path.exists(p):
                _font = bpy.data.fonts.load(p)
                break
    return _font


def words(text, at, face, size, m):
    """Flat Bangla lettering on a face ('-z' front, '+z' back, '+x', '-x'). Skipped if the font is missing."""
    f = bn_font()
    if not f:
        return
    cu = bpy.data.curves.new("words", "FONT")
    cu.body = text
    cu.font = f
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.resolution_u = 3
    ob = bpy.data.objects.new("words", cu)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    rz = {"-z": math.pi, "+z": 0.0, "+x": math.pi / 2, "-x": -math.pi / 2}[face]
    ob.rotation_euler = (math.pi / 2, 0, rz)
    ob.location = G(*at)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    add(flat(ob))


# ---- cab: lower body (solid, with the front wheel arch) --------------------------
YB = GY + 1.72  # beltline
ZF, ZC = -3.6, -1.85  # cab front / back
arch = [(-WZ + 0.62 * math.cos(math.radians(a)), WY + 0.62 * math.sin(math.radians(a))) for a in range(30, 151, 10)]
prof = [(ZF + 0.02, GY + 0.86), (ZF, GY + 1.3), (ZF + 0.03, YB), (ZC, YB), (ZC, GY + 0.92)] + \
       [(z, y) for z, y in sorted(arch, key=lambda p: -p[0])]


def shrink(pts, k):
    cz = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    return [(cz + (z - cz) * k, cy + (y - cy) * k) for z, y in pts]


rings = []
for x, k in ((-1.1, 0.985), (-1.07, 1.0), (1.07, 1.0), (1.1, 0.985)):
    rings.append([(x, y, z) for z, y in (shrink(prof, k) if k < 1 else prof)])
add(loft("cab", rings, CAB, smooth=False))  # first part: origin at the chassis centre
# dark inner wheel tunnel so you cannot see through under the cab
add(box("wheel_tunnel", 1.5, 0.55, 1.15, (0, GY + 0.95, -WZ), STEEL))
add(box("engine_sump", 1.0, 0.4, 1.3, (0, GY + 0.75, -WZ + 0.05), STEEL))

# wheel-arch lips and the front mudguard flaps
for side in (-1, 1):
    lip = [(side * 1.105, y, z) for z, y in arch]
    add(pipe("arch_lip", lip, 0.03, STEEL))
    add(box("mudflap_f", 0.34, 0.42, 0.015, (side * WX, GY + 0.5, -WZ + 0.66), RUBBER))
    add(box("mudflap_f_art", 0.26, 0.08, 0.005, (side * WX, GY + 0.55, -WZ + 0.67), P["red"]))

# chrome-ish trim and painted stripes on the cab sides and front
for side in (-1, 1):
    x = side * 1.1
    add(box("belt_chrome", 0.02, 0.04, ZC - ZF - 0.05, (x, YB - 0.04, (ZF + ZC) / 2), CHROME))
    zigzag("x", x, side, ZF + 0.08, -3.3, YB - 0.24, 0.12, ("yellow", "white"), 2)
    diamonds("x", x, side, -2.08, ZC - 0.05, GY + 1.25, 0.12, ("yellow", "green", "white"))
    # door outline, handle, mirror
    door = [(x + side * 0.004, GY + 1.12, -3.0), (x + side * 0.004, YB - 0.08, -3.0),
            (x + side * 0.004, YB - 0.08, -2.12), (x + side * 0.004, GY + 1.12, -2.12)]
    add(pipe("door_seam", door + [door[0]], 0.007, STEEL))
    add(box("door_handle", 0.03, 0.03, 0.16, (x + side * 0.02, YB - 0.2, -2.3), CHROME))
    flower("x", x, side, -2.56, GY + 1.42, 0.17, ("pink", "yellow", "red"))
    leaf("x", x, side, -2.42, GY + 1.38, 0.2, 0.3)
    leaf("x", x, side, -2.7, GY + 1.38, 0.2, math.pi - 0.3)
    add(pipe("mirror_arm", [(x, YB + 0.35, -3.3), (x + side * 0.22, YB + 0.42, -3.38), (x + side * 0.26, YB + 0.25, -3.38)],
             0.012, CHROME))
    add(box("mirror", 0.04, 0.34, 0.2, (x + side * 0.27, YB + 0.32, -3.38), STEEL, bevel=0.01))
    # step behind the front wheel
    add(box("step", 0.3, 0.03, 0.2, (side * 1.0, GY + 0.78, -1.98), CHROME))
    add(box("step_hanger", 0.03, 0.2, 0.03, (side * 1.0, GY + 0.86, -1.98), STEEL))

# front face: grille, headlights, indicators
FZ = ZF - 0.005
rect("z", FZ, -1, -0.62, 0.62, GY + 1.0, GY + 1.5, STEEL)
for i in range(6):
    add(box("grille_bar", 1.2, 0.025, 0.03, (0, GY + 1.05 + i * 0.08, FZ - 0.02), CHROME))
add(pipe("grille_frame", [(-0.64, GY + 0.98, FZ - 0.02), (-0.64, GY + 1.52, FZ - 0.02), (0.64, GY + 1.52, FZ - 0.02),
                          (0.64, GY + 0.98, FZ - 0.02), (-0.64, GY + 0.98, FZ - 0.02)], 0.015, CHROME))
for side in (-1, 1):
    for dx in (0.78, 0.96):
        cx = side * dx
        add(cyl("head_bezel", 0.09, 0.06, (cx, GY + 1.2, FZ - 0.02), "z", CHROME, verts=20))
        add(cyl("head_lens", 0.075, 0.02, (cx, GY + 1.2, FZ - 0.05), "z", HEAD, verts=20))
    add(box("indicator", 0.16, 0.07, 0.04, (side * 0.87, GY + 1.38, FZ - 0.02), AMBER, bevel=0.01))
    add(box("marker", 0.1, 0.05, 0.03, (side * 0.87, GY + 1.05, FZ - 0.02), P["white"]))
# painted "eyebrow" border above the grille and stripes over the windscreen base
zigzag("z", FZ, -1, 1.05, -1.05, GY + 1.56, 0.1, ("yellow", "green"), 14)
add(box("visor_band", 2.18, 0.06, 0.02, (0, YB - 0.03, ZF + 0.01), CHROME))

# chrome-ish front bumper with the painted face and tassels
BZ = ZF - 0.12
add(box("bumper", 2.3, 0.26, 0.16, (0, GY + 0.78, BZ), CHROME, bevel=0.03))
for i, c in enumerate(("red", "white", "green", "white", "red")):
    add(box("bumper_stripe", 0.28, 0.2, 0.01, (-0.9 + i * 0.45 if i < 2 else 0.9 - (4 - i) * 0.45, GY + 0.78, BZ - 0.085),
            P[c]))
add(box("plate_f_back", 0.56, 0.18, 0.02, (0, GY + 0.78, BZ - 0.09), STEEL))
add(plane("plate_f", 0.52, 0.15, (0, GY + 0.78, BZ - 0.105), PLATE, "-z"))
add(pipe("tassel_cord", [(-1.1, GY + 0.66, BZ - 0.06), (0, GY + 0.62, BZ - 0.07), (1.1, GY + 0.66, BZ - 0.06)], 0.006,
         P["yellow"], smooth_pts=True))
tcols = ("red", "yellow", "green", "pink", "blue", "orange", "white")
for i in range(15):
    x = -1.05 + i * 0.15
    y = GY + 0.66 - 0.04 * (1 - (x / 1.1) ** 2)
    add(cyl("tassel", 0.028, 0.16, (x, y - 0.09, BZ - 0.065), "y", P[tcols[i % len(tcols)]], verts=6, r2=0.006))
    add(sphere("tassel_bead", 0.018, (x, y - 0.005, BZ - 0.065), P["yellow"], segs=6))
# tow hooks
for side in (-1, 1):
    add(torus("tow_hook", 0.05, 0.015, (side * 0.75, GY + 0.62, BZ - 0.04), "x", STEEL, major=10, minor=4))

# ---- cab: upper (glass, pillars, roof) -------------------------------------------
RY = GY + 2.5   # roof underside
WS_TOP_Z = -3.36
add(plane("windscreen", 2.04, math.hypot(RY - YB, WS_TOP_Z - (ZF + 0.03)), (0, (YB + RY) / 2, (ZF + 0.03 + WS_TOP_Z) / 2),
          GLASS, "-z"))
ws = parts[-1]
ws.rotation_euler = (math.atan2(WS_TOP_Z - (ZF + 0.03), RY - YB), 0, 0)
for o in bpy.context.selected_objects:
    o.select_set(False)
bpy.context.view_layer.objects.active = ws
ws.select_set(True)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
for side in (-1, 1):
    x = side * 1.06
    add(pipe("a_pillar", [(x, YB, ZF + 0.03), (x, RY, WS_TOP_Z)], 0.045, CAB))
    add(pipe("b_pillar", [(x, YB, -2.55), (x, RY, -2.55)], 0.04, CAB))
    add(pipe("c_pillar", [(x, YB, ZC + 0.03), (x, RY, ZC + 0.03)], 0.05, CAB))
    win = [(ZF + 0.08, YB + 0.02), (WS_TOP_Z + 0.05, RY - 0.03), (-2.6, RY - 0.03), (-2.6, YB + 0.02)]
    add(slab("side_window", win, "x", side * 1.075, 0.01, GLASS))
    add(slab("quarter_window", [(-2.5, YB + 0.02), (-2.5, RY - 0.03), (ZC - 0.05, RY - 0.03), (ZC - 0.05, YB + 0.02)],
             "x", side * 1.075, 0.01, GLASS))
    add(pipe("window_rail", [(x + side * 0.02, YB + 0.01, ZF + 0.05), (x + side * 0.02, YB + 0.01, ZC)], 0.015, CHROME))
add(pipe("ws_bottom", [(-1.06, YB, ZF + 0.03), (1.06, YB, ZF + 0.03)], 0.035, CAB))
add(pipe("ws_top", [(-1.06, RY, WS_TOP_Z), (1.06, RY, WS_TOP_Z)], 0.04, CAB))
add(box("rear_wall", 2.16, RY - YB, 0.05, (0, (RY + YB) / 2, ZC + 0.02), CAB))
add(box("roof", 2.2, 0.08, ZC - WS_TOP_Z + 0.08, (0, RY + 0.04, (ZC + WS_TOP_Z) / 2), CAB, bevel=0.03))
add(box("sun_visor", 2.1, 0.03, 0.22, (0, RY + 0.02, WS_TOP_Z - 0.12), CAB))
add(pipe("wiper_l", [(-0.1, YB + 0.04, ZF + 0.0), (-0.65, YB + 0.42, ZF + 0.1)], 0.008, STEEL))
add(pipe("wiper_r", [(0.85, YB + 0.04, ZF + 0.0), (0.3, YB + 0.42, ZF + 0.1)], 0.008, STEEL))
add(cyl("horn", 0.05, 0.22, (0.4, RY + 0.12, -3.0), "z", CHROME, verts=10, r2=0.02))
add(cyl("horn2", 0.05, 0.22, (0.55, RY + 0.12, -3.0), "z", CHROME, verts=10, r2=0.02))

# ---- cab interior (right-hand drive) ----------------------------------------------
DX = 0.52  # driver on the right
CUSH = GY + 1.38  # seat cushion top
add(box("dashboard", 2.08, 0.22, 0.4, (0, YB - 0.08, ZF + 0.28), DASH))
add(box("bench", 1.9, 0.14, 0.5, (0.05, CUSH - 0.07, -2.3), SEAT, bevel=0.04))
add(box("bench_back", 1.9, 0.6, 0.12, (0.05, CUSH + 0.3, -2.0), SEAT, bevel=0.04))
add(pipe("steer_col", [(DX, YB - 0.2, ZF + 0.35), (DX, YB + 0.08, -3.0)], 0.03, STEEL))
add(torus("steering_wheel", 0.22, 0.018, (DX, YB + 0.1, -2.97), "z", STEEL, major=20, minor=5))
ob = parts[-1]
ob.rotation_euler = (math.radians(-35), 0, 0)  # about Blender x: tilt the rim towards the driver
for o in bpy.context.selected_objects:
    o.select_set(False)
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
add(box("gear_stick", 0.025, 0.35, 0.025, (0.05, CUSH + 0.05, -2.75), STEEL))
add(sphere("gear_knob", 0.04, (0.05, CUSH + 0.23, -2.75), P["red"], segs=8))
# hanging garland behind the windscreen
add(pipe("garland", [(-0.9, RY - 0.05, -3.25), (0, RY - 0.25, -3.25), (0.9, RY - 0.05, -3.25)], 0.012, P["orange"],
         smooth_pts=True))

# ---- chassis --------------------------------------------------------------------
for side in (-1, 1):
    add(box("frame_rail", 0.14, 0.26, 6.9, (side * 0.5, GY + 0.86, 0.15), RUST))
    for z in (-WZ, WZ):
        for k in range(3):
            add(box("leaf_spring", 0.1, 0.03, 1.1 - k * 0.25, (side * 0.82, GY + 0.66 + k * 0.035, z), STEEL))
for z in (-1.6, -0.2, 1.2, 2.2, 3.3):
    add(box("cross_member", 1.0, 0.16, 0.1, (0, GY + 0.86, z), RUST))
add(cyl("rear_axle", 0.09, 1.7, (0, WY, WZ), "x", STEEL, verts=12))
add(sphere("diff", 0.24, (0, WY, WZ), STEEL, scale=(1, 0.9, 0.8), segs=12))
add(cyl("prop_shaft", 0.05, 4.6, (0, GY + 0.62, 0.2), "z", STEEL, verts=8))
add(box("front_axle", 1.7, 0.12, 0.12, (0, WY + 0.02, -WZ), STEEL))
add(cyl("fuel_tank", 0.26, 0.9, (-0.82, GY + 0.62, -0.9), "z", CHROME, verts=16))
add(box("battery_box", 0.42, 0.36, 0.55, (0.82, GY + 0.65, -0.9), STEEL))
add(pipe("exhaust", [(0.35, GY + 0.55, -2.4), (0.75, GY + 0.45, -1.4), (0.75, GY + 0.45, 0.8), (0.85, GY + 0.4, 1.2)],
         0.05, mat("exhaust", 0x3a3530, 0.6, 0.7)))
add(cyl("spare_wheel", 0.42, 0.28, (0, GY + 0.55, 1.6), "y", RUBBER, verts=16))

# ---- cargo body -----------------------------------------------------------------
X0 = 1.15            # outer face of the side walls
FLOOR = GY + 1.17    # floor top
TOP = GY + 2.45      # top of the side walls
Z0, Z1 = -1.75, 3.58  # front wall / tailgate outer faces
LEN = Z1 - Z0
add(box("bed_sill", 2.3, 0.14, LEN, (0, FLOOR - 0.08, (Z0 + Z1) / 2), WOOD_D))
add(box("floor", 2.2, 0.03, LEN - 0.1, (0, FLOOR - 0.005, (Z0 + Z1) / 2), WOOD))
for i in range(1, 8):
    add(box("floor_plank", 0.012, 0.005, LEN - 0.12, (-1.1 + i * 0.275, FLOOR + 0.012, (Z0 + Z1) / 2), WOOD_D))
for side in (-1, 1):
    add(box("side_wall", 0.06, TOP - FLOOR, LEN, (side * (X0 - 0.03), (TOP + FLOOR) / 2, (Z0 + Z1) / 2), WOOD))
add(box("front_wall", 2.3, TOP - FLOOR, 0.06, (0, (TOP + FLOOR) / 2, Z0 + 0.03), WOOD))
add(box("tailgate", 2.2, TOP - FLOOR, 0.06, (0, (TOP + FLOOR) / 2, Z1 - 0.03), WOOD))

# side walls: posts, rails, and painted bays
POSTS = [Z0 + 0.04, -0.55, 0.68, 1.9, Z1 - 0.04]
BAYS = [("sky", "flower"), ("yellow", "bird"), ("pink", "flower"), ("green", "bird")]
for side in (-1, 1):
    x = side * X0
    for z in POSTS:
        add(box("post", 0.05, TOP - FLOOR + 0.1, 0.09, (x + side * 0.02, (TOP + FLOOR) / 2 + 0.03, z), WOOD_D))
    add(box("top_rail", 0.07, 0.1, LEN + 0.04, (x, TOP + 0.03, (Z0 + Z1) / 2), WOOD_D))
    add(box("rub_rail", 0.05, 0.08, LEN, (x + side * 0.015, FLOOR - 0.08, (Z0 + Z1) / 2), CHROME))
    # upper diamond border and lower zigzag border along the whole wall
    rect("x", x, side, Z0 + 0.09, Z1 - 0.09, TOP - 0.2, TOP - 0.02, P["red"])
    diamonds("x", x, side, Z0 + 0.12, Z1 - 0.12, TOP - 0.11, 0.13, ("yellow", "white", "green", "white"))
    rect("x", x, side, Z0 + 0.09, Z1 - 0.09, FLOOR + 0.02, FLOOR + 0.16, P["blue"])
    zigzag("x", x, side, Z0 + 0.1, Z1 - 0.1, FLOOR + 0.03, 0.11, ("yellow", "white"))
    for i, (bg, kind) in enumerate(BAYS):
        za, zb = POSTS[i] + 0.08, POSTS[i + 1] - 0.08
        v0, v1 = FLOOR + 0.2, TOP - 0.24
        rect("x", x, side, za - 0.03, zb + 0.03, v0 - 0.03, v1 + 0.03, P["white"], 0.002)
        rect("x", x, side, za, zb, v0, v1, P[bg])
        zc, vc = (za + zb) / 2, (v0 + v1) / 2
        if kind == "flower":
            flower("x", x, side, zc, vc + 0.05, 0.3, ("red", "orange", "yellow"))
            for k in (-1, 1):
                flower("x", x, side, zc + k * 0.36, vc - 0.18, 0.13, ("purple", "pink", "yellow"))
                leaf("x", x, side, zc + k * 0.12, vc - 0.2, 0.28, math.pi / 2 + k * 0.9)
        else:
            bird("x", x, side, zc, vc + 0.02, 0.36, -side, "green" if bg != "green" else "red",
                 "orange" if bg != "yellow" else "pink")
            for k in (-1, 1):
                flower("x", x, side, zc + k * 0.42, vc - 0.24, 0.1, ("red", "white", "yellow"))
    # Bangla slogan board on the cab-end bay: "বাংলার বাঘ" (Tiger of Bengal)
    rect("x", x, side, -1.5, -0.66, TOP + 0.08, TOP + 0.36, P["black"], 0.003)
    add(box("slogan_board", 0.03, 0.32, 0.9, (x - side * 0.0, TOP + 0.22, -1.08), WOOD_D))
    words("বাংলার বাঘ", (x + side * 0.02, TOP + 0.22, -1.08), "+x" if side > 0 else "-x", 0.2, P["yellow"])
    # side skirt / under-run guard between the wheels, painted in stripes
    for k, c in enumerate(("red", "white", "red", "white", "red", "white")):
        za = -1.7 + k * 0.6
        add(box("skirt", 0.03, 0.18, 0.6, (side * 1.08, FLOOR - 0.3, za + 0.3), P[c]))
    # rear fender over the rear wheel
    fend = [(side * WX, WY + 0.6 * math.sin(math.radians(a)), WZ + 0.6 * math.cos(math.radians(a))) for a in range(15, 166, 15)]
    add(pipe("fender", fend, 0.035, STEEL))
    # big mud flap behind the rear wheel, painted
    add(box("mudflap_r", 0.4, 0.6, 0.02, (side * WX, GY + 0.45, WZ + 0.62), RUBBER))
    add(box("mudflap_r_art", 0.3, 0.14, 0.006, (side * WX, GY + 0.55, WZ + 0.635), P["red"]))
    add(cyl("mudflap_reflector", 0.04, 0.01, (side * WX, GY + 0.32, WZ + 0.635), "z", AMBER, verts=10))
    add(box("mudflap_hanger", 0.35, 0.04, 0.04, (side * WX, GY + 0.76, WZ + 0.62), STEEL))
    # rope cleats along the rub rail
    for z in (-1.2, 0.0, 1.2, 2.4):
        add(box("rope_hook", 0.05, 0.06, 0.06, (x + side * 0.04, FLOOR - 0.13, z), STEEL))

# ---- crown board over the cab -------------------------------------------------------
CB, CT = GY + 2.64, GY + 3.22  # crown bottom / top
CF = -3.38  # crown front at the bottom; leans forward at the top
crown = [(ZC + 0.12, CB), (CF, CB), (CF - 0.14, CT), (Z0, CT), (Z0, CB)]
crown_rings = [[(x, y, z) for z, y in crown] for x in (-1.15, 1.15)]
add(loft("crown", crown_rings, WOOD, smooth=False))
add(box("crown_front_wall", 2.3, CT - TOP, 0.06, (0, (CT + TOP) / 2, Z0 + 0.03), WOOD))
for side in (-1, 1):
    add(pipe("crown_strut", [(side * 0.9, RY + 0.08, -2.2), (side * 0.9, CB, -2.2)], 0.025, STEEL))
    add(pipe("crown_strut_f", [(side * 0.9, RY + 0.08, -3.1), (side * 0.9, CB, -3.2)], 0.025, STEEL))
    # crown side cheeks painted too
    rect("x", side * 1.15, side, CF + 0.02, Z0 - 0.02, CB + 0.04, CT - 0.04, P["purple"])
    zigzag("x", side * 1.15, side, CF + 0.05, Z0 - 0.05, CB + 0.05, 0.09, ("yellow", "white"))
    flower("x", side * 1.15, side, -2.55, CB + 0.36, 0.14, ("yellow", "red", "white"))
    for k in (-1, 1):
        flower("x", side * 1.15, side, -2.55 + k * 0.45, CB + 0.33, 0.09, ("pink", "white", "yellow"))
# the painted crown face (leaning plane): build motifs on a vertical plane just in front, then lean it
face_parts_start = len(parts)
FZc = 0.0  # motifs are built around z = 0 and then moved/leaned into place
rect("z", FZc, -1, -1.13, 1.13, 0.0, CT - CB, P["yellow"], 0.0)
rect("z", FZc, -1, -1.08, 1.08, 0.05, CT - CB - 0.05, P["red"], 0.003)
rect("z", FZc, -1, -0.62, 0.62, 0.1, CT - CB - 0.1, P["black"], 0.006)
words("ঢাকা রাজশাহী", (0, (CT - CB) / 2 - 0.01, FZc - 0.012), "-z", 0.24, P["yellow"])
for side in (-1, 1):
    flower("z", FZc - 0.003, -1, side * 0.87, (CT - CB) / 2, 0.2, ("white", "pink", "red"))
    leaf("z", FZc - 0.003, -1, side * 0.7, 0.18, 0.18, math.pi / 2 + side * 0.6)
crown_face = join("crown_face", parts[face_parts_start:])
del parts[face_parts_start:]
lean = math.atan2(0.14, CT - CB)
crown_face.rotation_euler = (-lean, 0, 0)  # top leans forward (Blender +y is game front)
crown_face.location = G(0, CB, CF - 0.005)
add(crown_face)
# scalloped crest along the top with a pointed centre arch
for i in range(-5, 6):
    x = i * 0.2
    pts = [(x - 0.1, CT)] + [(x + 0.1 * math.cos(math.pi - math.pi * k / 6), CT + 0.1 * math.sin(math.pi * k / 6))
                             for k in range(1, 6)] + [(x + 0.1, CT)]
    add(slab("crest", pts, "z", CF - 0.12, 0.04, P[("red", "yellow", "green")[i % 3]]))
arch_pts_ = [(-0.3, CT)] + [(-0.3 * math.cos(math.pi * k / 10) * (1 - 0.3 * math.sin(math.pi * k / 10)),
                             CT + 0.32 * math.sin(math.pi * k / 10) ** 0.8) for k in range(1, 10)] + [(0.3, CT)]
add(slab("crest_arch", arch_pts_, "z", CF - 0.1, 0.05, P["green"]))
add(slab("crest_arch_in", [(x * 0.6, CT + (y - CT) * 0.6 + 0.02) for x, y in arch_pts_], "z", CF - 0.13, 0.02, P["yellow"]))
add(sphere("crest_finial", 0.05, (0, CT + 0.37, CF - 0.1), CHROME, segs=8))
# small amber marker lamps along the crown's lower lip
for i in range(5):
    add(cyl("crown_lamp", 0.035, 0.03, (-0.8 + i * 0.4, CB + 0.02, CF - 0.03), "z", AMBER, verts=8))

# ---- rear: tailgate art, lights, plate, bumper ----------------------------------------
BZr = Z1
rect("z", BZr, 1, -1.08, 1.08, FLOOR + 0.04, TOP - 0.02, P["blue"])
rect("z", BZr, 1, -1.0, 1.0, FLOOR + 0.12, TOP - 0.1, P["white"], 0.006)
rect("z", BZr, 1, -0.94, 0.94, FLOOR + 0.18, TOP - 0.16, P["sky"], 0.009)
zigzag("z", BZr + 0.006, 1, -1.06, 1.06, FLOOR + 0.05, 0.07, ("red", "yellow"), 15)
diamonds("z", BZr + 0.006, 1, -1.04, 1.04, TOP - 0.06, 0.08, ("red", "yellow", "green"))
words("সাবধান", (0, FLOOR + 0.42, BZr + 0.02), "+z", 0.3, P["red"])
bird("z", BZr + 0.009, 1, -0.5, TOP - 0.5, 0.3, 1, "green", "yellow")
bird("z", BZr + 0.009, 1, 0.5, TOP - 0.5, 0.3, -1, "green", "yellow")
flower("z", BZr + 0.009, 1, 0, TOP - 0.48, 0.18, ("red", "yellow", "pink"))
for x in (-0.95, 0.95):
    add(box("tailgate_post", 0.08, TOP - FLOOR + 0.1, 0.06, (x * 1.16, (TOP + FLOOR) / 2 + 0.03, Z1 + 0.0), WOOD_D))
add(box("tailgate_rail", 2.32, 0.1, 0.08, (0, TOP + 0.03, Z1 - 0.02), WOOD_D))
for x in (-0.6, 0.6):
    add(cyl("tailgate_hinge", 0.025, 0.2, (x, FLOOR + 0.02, Z1 + 0.02), "x", STEEL, verts=8))
    add(pipe("tailgate_chain", [(x * 1.7, TOP - 0.05, Z1 + 0.02), (x * 1.7, TOP - 0.25, Z1 + 0.05),
                                (x * 1.75, TOP - 0.45, Z1 + 0.02)], 0.01, CHROME, smooth_pts=True))
RB = GY + 0.72
add(box("rear_bumper", 2.2, 0.16, 0.12, (0, RB, Z1 - 0.06), STEEL))
for i in range(8):
    add(box("rear_stripe", 0.275, 0.14, 0.01, (-0.96 + i * 0.275, RB, Z1 + 0.003), P["red" if i % 2 else "yellow"]))
for side in (-1, 1):
    add(box("tail_housing", 0.34, 0.16, 0.06, (side * 0.8, GY + 0.95, Z1 - 0.1), STEEL))
    add(box("tail_light", 0.14, 0.12, 0.03, (side * 0.88, GY + 0.95, Z1 - 0.06), BRAKE))
    add(box("tail_ind", 0.1, 0.12, 0.03, (side * 0.72, GY + 0.95, Z1 - 0.06), AMBER))
add(box("plate_r_back", 0.56, 0.2, 0.02, (0, GY + 0.97, Z1 - 0.08), STEEL))
add(plane("plate_r", 0.52, 0.16, (0, GY + 0.97, Z1 - 0.065), PLATE, "+z"))
# rear tassels hang from the tailgate rail
for i in range(11):
    x = -1.0 + i * 0.2
    add(cyl("tassel_r", 0.025, 0.14, (x, TOP - 0.06, Z1 + 0.06), "y", P[tcols[(i + 2) % len(tcols)]], verts=6, r2=0.006))

body = join("body", parts)

# driver anchor: the "sit" pose puts the hips ~0.52 m above this point, on the bench cushion
meta(body, seat=[DX, round(CUSH - 0.47, 3), -2.3], exit=[2.0, 0.0, -2.5], pose="sit")

# ---- wheel template (origin at hub, axle along x): steel disc wheel -------------------
w = []
w.append(torus("tyre", R - 0.12, 0.12, (0, 0, 0), "x", RUBBER, major=36, minor=10))
w[-1].scale.x = 1.3
for i in range(22):
    a = 2 * math.pi * i / 22
    w.append(box("lug", 0.28, 0.025, 0.06, (0, math.sin(a) * (R - 0.01), math.cos(a) * (R - 0.01)), RUBBER, rot=(a, 0, 0)))
w.append(cyl("rim", 0.3, 0.22, (0, 0, 0), "x", mat("rim_red", 0xa31515, 0.4, 0.5), verts=24))
w.append(cyl("rim_ring", 0.24, 0.235, (0, 0, 0), "x", mat("rim_white", 0xe6e6e6, 0.4, 0.4), verts=24))
w.append(cyl("hub", 0.12, 0.26, (0, 0, 0), "x", CHROME, verts=16))
for i in range(8):
    a = 2 * math.pi * i / 8
    w.append(cyl("nut", 0.016, 0.275, (0, math.sin(a) * 0.17, math.cos(a) * 0.17), "x", CHROME, verts=6))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
