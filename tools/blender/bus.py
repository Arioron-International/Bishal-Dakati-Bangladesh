"""Dhaka city "local bus": a battered, boxy single-decker of the (fictional) Bishal Paribahan line.

Matches SPECS.bus in src/physics/vehicle.ts: half extents (1.25, 1.1, 5.1), wheel radius 0.5,
suspension rest 0.4, wheels from quad(1.25, 5.1, 0.12, 1.4) -> x = +-1.13, z = +-3.7.
Wheel hubs sit at y = -1.1 + 0.1 - 0.4 = -1.4, so the ground is y = -1.9 in chassis-local space.
Right-hand drive (Bangladesh drives on the left); passenger doors on the left, both jammed open.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

reset()
GY = -1.9                 # ground
R = 0.5                   # wheel radius
HUB = GY + R              # -1.4
WX, WZ = 1.13, 3.7        # wheel positions
HW = 1.25                 # half width
FZ, RZ = -5.1, 5.1        # front / rear faces
SKIRT = GY + 0.42         # bottom edge of the side panels
FLOOR = GY + 1.2          # cabin floor (well above the arches)
SILL = GY + 1.8           # window sill
WTOP = GY + 2.55          # window head
EAVE = GY + 2.85          # roof edge
DOOR_TOP = EAVE - 0.08
ARCH = 0.64               # wheel arch radius
T = 0.05                  # panel thickness

# ---- materials -------------------------------------------------------------
GREEN = mat("bus_green", 0x1f8a3e, 0.55, 0.1)
CREAM = mat("bus_cream", 0xece3c8, 0.6, 0.05)
RED = mat("bus_red", 0xc4231f, 0.5, 0.1)
YELLOW = mat("bus_yellow", 0xf2b705, 0.5, 0.1)
BAND = mat("hood_vinyl", 0x1565c0, 0.5, 0.1)      # wide livery band, recoloured per bus at runtime
SEATS = mat("seat_vinyl", 0xb71c1c, 0.55)          # passenger seats, recoloured per bus at runtime
RUB = mat("rub_strip", 0x2a2a2a, 0.8, 0.2)
PRIMER = mat("primer_grey", 0x8b8d86, 0.85)
SCRAPE = mat("scrape_metal", 0xa8aaa6, 0.45, 0.8)
RUST = mat("rust", 0x6b3f22, 0.95, 0.1)
SOOT = mat("soot", 0x161412, 0.95)
STEEL = mat("steel_black", 0x1c1c1c, 0.55, 0.6)
CHROME = mat("chrome", 0xd8dcde, 0.18, 1.0)
RUBBER = mat("rubber", 0x141414, 0.92)
WELL = mat("wheel_well", 0x0d0d0d, 0.95)
GLASS = mat("glass", 0x223038, 0.05, 0.3, alpha=0.4)
FLOORM = mat("floor_rubber", 0x2f2b27, 0.9)
CEIL = mat("ceiling", 0xd9d4c4, 0.7)
DASH = mat("dash_black", 0x222222, 0.6)
BOARD = mat("route_board", 0x0c0c0c, 0.4)
LED = mat("route_led", 0xff8a00, 0.4, emit=1.2)
PAINT_TXT = mat("letter_yellow", 0xffd21f, 0.45)
SHADOW = mat("letter_shadow", 0x7a0d0d, 0.5)
WHITE_TXT = mat("letter_white", 0xf4f4f0, 0.5)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.4)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
CRACK = mat("glass_crack", 0xdfe6ea, 0.3)
SACK = mat("jute_sack", 0x9c7f4e, 0.95)
TARP = mat("tarp_blue", 0x1f4fa0, 0.8)

parts = []
add = parts.append

# ---- livery rows (y breakpoints of the lower side panels, bottom up) -----------------
ROWS = [(SKIRT, RUB), (GY + 0.58, YELLOW), (GY + 0.66, RED), (GY + 0.80, GREEN), (GY + 1.40, YELLOW),
        (GY + 1.48, BAND), (GY + 1.70, CREAM)]
ROW_TOP = SILL

# dents: (side, z, y, depth, radius); kept clear of the painted name
DENTS = [(-1, -4.55, GY + 0.75, 0.04, 0.38), (-1, 1.2, GY + 0.62, 0.03, 0.32), (-1, 4.75, GY + 1.3, 0.045, 0.42),
         (1, -4.6, GY + 1.0, 0.035, 0.35), (1, 2.6, GY + 0.65, 0.04, 0.4), (1, 4.6, GY + 0.7, 0.03, 0.3),
         (1, -0.2, GY + 1.6, 0.02, 0.3)]


def dent_at(side, z, y):
    d = 0.0
    for s, dz, dy, depth, rad in DENTS:
        if s == side:
            d += depth * math.exp(-((z - dz) ** 2 + (y - dy) ** 2) / (rad * rad / 2))
    return d


def to_mesh(ob):
    select_only(ob)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def side_slab(side, z0, z1, nz=36):
    """Lower side panel as a grid (so it can be dented), one livery band per row, then solidified inward."""
    me = bpy.data.meshes.new("side")
    bm = bmesh.new()
    ys = [r[0] for r in ROWS] + [ROW_TOP]
    mats = [r[1] for r in ROWS]
    # split tall rows so dents read
    rows = []
    for i in range(len(mats)):
        n = max(1, int(round((ys[i + 1] - ys[i]) / 0.14)))
        for k in range(n):
            rows.append((ys[i] + (ys[i + 1] - ys[i]) * k / n, ys[i] + (ys[i + 1] - ys[i]) * (k + 1) / n, i))
    yl = [rows[0][0]] + [r[1] for r in rows]
    zl = [z0 + (z1 - z0) * i / nz for i in range(nz + 1)]
    vs = [[bm.verts.new(G(side * (HW - dent_at(side, z, y)), y, z)) for z in zl] for y in yl]
    out = Vector(G(side, 0, 0))
    for j, (_, _, mi) in enumerate(rows):
        for i in range(nz):
            f = bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
            f.material_index = mi
            f.normal_update()
            if f.normal.dot(out) < 0:
                f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new("side_slab", me)
    bpy.context.scene.collection.objects.link(ob)
    sol = ob.modifiers.new("sol", "SOLIDIFY")
    sol.thickness = T
    sol.offset = -1
    select_only(ob)
    bpy.ops.object.modifier_apply(modifier="sol")
    return ob


def end_slab(z, y0, y1, outward, x0=-HW + 0.08, x1=HW - 0.08, nx=16):
    """Front / rear lower panel, same livery rows (rows above y1 are clipped)."""
    me = bpy.data.meshes.new("end")
    bm = bmesh.new()
    rows = []
    ys = [r[0] for r in ROWS] + [ROW_TOP, 99]
    for i, (yb, m) in enumerate(ROWS + [(ROW_TOP, CREAM)]):
        a, b = max(yb, y0), min(ys[i + 1], y1)
        if b > a + 1e-4:
            rows.append((a, b, m))
    xl = [x0 + (x1 - x0) * i / nx for i in range(nx + 1)]
    mats = []
    out = Vector(G(0, 0, outward))
    for a, b, m in rows:
        if m not in mats:
            mats.append(m)
        lo = [bm.verts.new(G(x, a, z)) for x in xl]
        hi = [bm.verts.new(G(x, b, z)) for x in xl]
        for i in range(nx):
            f = bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
            f.material_index = mats.index(m)
            f.normal_update()
            if f.normal.dot(out) < 0:
                f.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new("end_slab", me)
    bpy.context.scene.collection.objects.link(ob)
    sol = ob.modifiers.new("sol", "SOLIDIFY")
    sol.thickness = T
    sol.offset = -1
    select_only(ob)
    bpy.ops.object.modifier_apply(modifier="sol")
    return ob


def at_basis(ob, at, normal, right):
    """Place a flat object (built in Blender's XY plane, facing +Z) at a game point with game-space axes."""
    n, r = Vector(G(*normal)), Vector(G(*right))
    up = n.cross(r)
    m = Matrix((r, up, n)).transposed().to_4x4()
    m.translation = Vector(G(*at))
    ob.matrix_world = m
    select_only(ob)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


# ---- Bangla lettering ---------------------------------------------------------------
FONT_PATHS = [os.environ.get("BN_FONT", ""), "/run/host/fonts/truetype/noto/NotoSansBengali-Bold.ttf",
              "/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf",
              "/usr/share/fonts/noto/NotoSansBengali-Bold.ttf"]
FONT = next((bpy.data.fonts.load(p) for p in FONT_PATHS if p and os.path.exists(p)), None)
if FONT is None:
    print("WARNING: no Bengali font found, bus lettering skipped (set BN_FONT=/path/NotoSansBengali-Bold.ttf)")
PRE_BASE = "িেৈ"  # i-kar, e-kar, oi-kar are drawn before their consonant


def visual(s):
    """Blender's text objects don't shape Indic scripts: move pre-base vowel signs ahead of their consonant.
    Only simple syllables (no conjuncts, no split vowels) are used on this bus."""
    out = []
    for ch in s:
        if ch in PRE_BASE and out:
            out.insert(len(out) - 1, ch)
        else:
            out.append(ch)
    return "".join(out)


def text(s, at, normal, right, m, w, h, depth=0.0):
    """Lettering centred at `at`, fitted inside w x h metres, read left-to-right by someone facing it."""
    if FONT is None:
        return None
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = visual(s)
    cu.font = FONT
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.extrude = depth / 2
    cu.resolution_u = 2
    ob = bpy.data.objects.new("txt", cu)
    bpy.context.scene.collection.objects.link(ob)
    ob = to_mesh(ob)
    dx, dy = ob.dimensions.x, ob.dimensions.y
    k = min(w / dx, h / dy)
    # recentre on the glyphs' real bounds, then scale to fit
    bb = [Vector(c) for c in ob.bound_box]
    c = sum(bb, Vector()) / 8
    for v in ob.data.vertices:
        v.co = (v.co - c) * k
    ob.data.materials.clear()
    ob.data.materials.append(m)
    return at_basis(ob, at, normal, right)


def painted(s, side, z, y, w, h):
    """Yellow letters with a dark-red drop shadow on a side panel."""
    x = side * (HW + 0.003)
    right = (0, 0, 1) if side < 0 else (0, 0, -1)
    t = text(s, (x, y, z), (side, 0, 0), right, PAINT_TXT, w, h)
    if t:
        add(t)
        sh = text(s, (x - side * 0.001, y - 0.025, z + right[2] * 0.025), (side, 0, 0), right, SHADOW, w, h)
        add(sh)


# ---- lower body: side panels with wheel arches and door openings ----------------------
def arch_cutters(side):
    cs = []
    for z in (-WZ, WZ):
        cs.append(cyl("arch_cut", ARCH, 0.4, (side * HW, HUB, z), "x", WELL, verts=36))
        cs.append(box("arch_cut_lo", 0.4, 1.0, ARCH * 2, (side * HW, HUB - 0.5, z), WELL))
    return cs


FRONT_DOOR = (-2.95, -2.1)
REAR_DOOR = (2.1, 2.95)
for side in (-1, 1):
    slab = side_slab(side, FZ + 0.08, RZ - 0.08)
    cs = arch_cutters(side)
    if side < 0:
        for z0, z1 in (FRONT_DOOR, REAR_DOOR):
            cs.append(box("door_cut", 0.4, SILL - SKIRT + 0.4, z1 - z0, (side * HW, (SKIRT + SILL) / 2, (z0 + z1) / 2), WELL))
    add(cut(slab, cs))


def arch_span(z, y0, y1):
    """Half-width of the arch opening across a y range (0 if the range is above it)."""
    yc = min(max(HUB, y0), y1)
    return math.sqrt(max(0.0, ARCH * ARCH - (yc - HUB) ** 2)) if abs(yc - HUB) < ARCH else 0.0


# wheel tunnels and arch trims
for side in (-1, 1):
    for z in (-WZ, WZ):
        ring = lambda x: [(x, HUB + math.sin(math.radians(a)) * (ARCH - 0.01), z + math.cos(math.radians(a)) * (ARCH - 0.01))
                          for a in range(-12, 193, 12)]
        add(loft("tunnel", [ring(side * 0.84), ring(side * (HW - 0.03))], WELL, closed=False, caps=False, smooth=True))
        half = [(z + math.cos(math.radians(a)) * ARCH, HUB + math.sin(math.radians(a)) * ARCH) for a in range(0, 181, 12)]
        inner = prism("well_wall", half, "x", 0.02, WELL)
        inner.location.x = side * 0.84
        select_only(inner)
        bpy.ops.object.transform_apply(location=True)
        add(inner)
        add(pipe("arch_trim", [(side * (HW + 0.01), HUB + math.sin(math.radians(a)) * (ARCH + 0.01),
                                z + math.cos(math.radians(a)) * (ARCH + 0.01)) for a in range(-8, 189, 8)], 0.022, RUBBER))
        add(box("mudflap", 0.32, 0.36, 0.012, (side * 1.08, GY + 0.3, z + ARCH + 0.04), RUBBER))
        add(box("mudflap_logo", 0.2, 0.06, 0.004, (side * 1.08, GY + 0.36, z + ARCH + 0.05), CHROME))

# corner posts: rounded corners carrying the livery rows round the front and back
CR = 0.08
for cz in (FZ + CR, RZ - CR):
    for side in (-1, 1):
        ys = [r[0] for r in ROWS] + [ROW_TOP]
        for i, (_, m) in enumerate(ROWS):
            add(cyl("corner", CR, ys[i + 1] - ys[i], (side * (HW - CR), (ys[i] + ys[i + 1]) / 2, cz), "y", m, verts=16))
        add(cyl("corner_top", CR, EAVE - SILL, (side * (HW - CR), (SILL + EAVE) / 2, cz), "y", CREAM, verts=16))

# ---- front ---------------------------------------------------------------------
WS0 = GY + 1.3  # windscreen bottom
add(end_slab(FZ, SKIRT, WS0, -1))
add(box("ws_sill", 2.34, 0.06, 0.08, (0, WS0 + 0.01, FZ + 0.02), STEEL))
add(box("front_header", 2.34, EAVE - WTOP - 0.02, T, (0, (WTOP + 0.02 + EAVE) / 2, FZ + T / 2), CREAM))
add(box("front_header_stripe", 2.34, 0.06, 0.01, (0, WTOP + 0.05, FZ - 0.002), RED))
# split windscreen
for side in (-1, 1):
    add(plane("windscreen", 1.1, WTOP + 0.02 - WS0, (side * 0.585, (WS0 + WTOP + 0.02) / 2, FZ + 0.03), GLASS, "-z"))
add(box("ws_centre_pillar", 0.07, WTOP + 0.02 - WS0, 0.07, (0, (WS0 + WTOP) / 2, FZ + 0.02), STEEL))
add(box("ws_head", 2.34, 0.05, 0.07, (0, WTOP + 0.02, FZ + 0.02), STEEL))
# crack across the left pane (a stone, or a brick in a hartal)
cc = (-0.75, WS0 + 0.45, FZ + 0.025)
for dx, dy in ((0.35, 0.2), (-0.25, 0.32), (0.18, -0.3), (-0.3, -0.12), (0.42, -0.05)):
    add(pipe("crack", [cc, (cc[0] + dx * 0.5, cc[1] + dy * 0.6, cc[2]), (cc[0] + dx, cc[1] + dy, cc[2])], 0.003, CRACK))
# wipers parked on the sill
for x in (-0.55, 0.65):
    add(pipe("wiper", [(x, WS0 + 0.06, FZ - 0.01), (x - 0.5, WS0 + 0.12, FZ - 0.01)], 0.008, STEEL))
# route board above the windscreen
add(box("route_board", 2.0, 0.24, 0.06, (0, (WTOP + EAVE) / 2 + 0.01, FZ - 0.025), BOARD, bevel=0.01))
t = text("মতিঝিল - গাবতলী", (0, (WTOP + EAVE) / 2 + 0.01, FZ - 0.057), (0, 0, -1), (-1, 0, 0), LED, 1.85, 0.17)
if t:
    add(t)
# roof marker lamps
for side in (-1, 1):
    add(box("marker", 0.12, 0.05, 0.04, (side * 1.0, EAVE - 0.02, FZ - 0.02), AMBER, bevel=0.01))

# headlights: twin round lamps in black housings
HL = GY + 0.9
for side in (-1, 1):
    add(box("head_housing", 0.5, 0.2, 0.06, (side * 0.78, HL, FZ - 0.02), STEEL, bevel=0.02))
    for x in (0.65, 0.91):
        add(cyl("head_bezel", 0.082, 0.04, (side * x, HL, FZ - 0.05), "z", CHROME, verts=20))
        add(cyl("head_lens", 0.068, 0.02, (side * x, HL, FZ - 0.07), "z", HEAD, verts=20))
    add(box("indicator", 0.1, 0.1, 0.05, (side * 1.12, HL, FZ - 0.02), AMBER, bevel=0.01))
# grille
add(box("grille", 0.78, 0.3, 0.04, (0, HL + 0.02, FZ - 0.01), STEEL))
for i in range(5):
    add(box("grille_slat", 0.74, 0.02, 0.02, (0, HL - 0.1 + i * 0.05, FZ - 0.035), CHROME))
# twin air horns under the grille
for x in (-0.18, 0.18):
    add(cyl("horn", 0.05, 0.18, (x, GY + 0.66, FZ - 0.08), "z", CHROME, r2=0.018, verts=14))
# bumper, bent on the left corner from one scrape too many
add(box("bumper", 1.7, 0.2, 0.14, (0.35, GY + 0.5, FZ - 0.06), STEEL, bevel=0.02))
add(box("bumper_bent", 0.85, 0.2, 0.14, (-0.88, GY + 0.47, FZ - 0.02), STEEL, bevel=0.02, rot=(0, -0.12, 0.05)))
add(box("bumper_rub", 1.6, 0.04, 0.02, (0.35, GY + 0.5, FZ - 0.14), RUBBER))
add(plane("plate_f", 0.52, 0.14, (0.2, GY + 0.5, FZ - 0.135), PLATE, "-z"))
# mirrors on long bus stalks
for side in (-1, 1):
    st = [(side * 1.15, WTOP - 0.05, FZ + 0.06), (side * 1.42, WTOP - 0.02, FZ - 0.18), (side * 1.46, WTOP - 0.3, FZ - 0.3)]
    add(pipe("mirror_stalk", st, 0.016, STEEL, smooth_pts=True))
    add(box("mirror", 0.2, 0.36, 0.05, (side * 1.46, WTOP - 0.5, FZ - 0.31), STEEL, bevel=0.015))
    add(box("mirror_glass", 0.16, 0.32, 0.005, (side * 1.46, WTOP - 0.5, FZ - 0.34), CHROME))

# ---- rear ----------------------------------------------------------------------
RW0 = SILL + 0.1
add(end_slab(RZ, SKIRT, RW0, 1))
add(box("rear_header", 2.34, EAVE - WTOP, T, (0, (WTOP + EAVE) / 2, RZ - T / 2), CREAM))
add(box("rear_header_stripe", 2.34, 0.06, 0.01, (0, WTOP + 0.04, RZ + 0.002), RED))
for side in (-1, 1):
    add(plane("rear_window", 1.08, WTOP - RW0, (side * 0.58, (RW0 + WTOP) / 2, RZ - 0.03), GLASS, "+z"))
add(box("rw_pillar", 0.08, WTOP - RW0, 0.06, (0, (RW0 + WTOP) / 2, RZ - 0.02), STEEL))
add(box("rw_sill", 2.34, 0.05, 0.07, (0, RW0, RZ - 0.02), STEEL))
add(box("rw_head", 2.34, 0.05, 0.07, (0, WTOP, RZ - 0.02), STEEL))
t = text("বিশাল পরিবহন", (0, (WTOP + EAVE) / 2 + 0.01, RZ + 0.004), (0, 0, 1), (1, 0, 0), RED, 1.6, 0.17)
if t:
    add(t)
t = text("৭", (-0.55, (RW0 + WTOP) / 2, RZ - 0.035), (0, 0, 1), (1, 0, 0), PAINT_TXT, 0.5, 0.36)
if t:
    add(t)
for side in (-1, 1):
    add(box("tail_housing", 0.2, 0.46, 0.04, (side * 1.04, GY + 0.95, RZ + 0.02), STEEL, bevel=0.01))
    add(box("tail_light", 0.16, 0.18, 0.03, (side * 1.04, GY + 1.06, RZ + 0.04), BRAKE, bevel=0.008))
    add(box("tail_ind", 0.16, 0.1, 0.03, (side * 1.04, GY + 0.9, RZ + 0.04), AMBER, bevel=0.008))
    add(box("tail_rev", 0.16, 0.08, 0.03, (side * 1.04, GY + 0.79, RZ + 0.04), mat("reverse_white", 0xf0f0f0, 0.3)))
add(box("bumper_r", 2.4, 0.2, 0.14, (0, GY + 0.5, RZ + 0.06), STEEL, bevel=0.02))
add(plane("plate_r", 0.52, 0.14, (0, GY + 0.82, RZ + 0.004), PLATE, "+z"))
add(box("plate_r_frame", 0.58, 0.2, 0.01, (0, GY + 0.82, RZ + 0.001), STEEL))
# soot fan above the exhaust and rust runs
add(box("soot", 0.7, 0.35, 0.004, (-0.72, GY + 0.72, RZ + 0.003), SOOT))
add(pipe("exhaust", [(-0.7, GY + 0.45, 3.0), (-0.72, GY + 0.36, 4.6), (-0.72, GY + 0.36, RZ + 0.08)], 0.045,
         mat("exhaust", 0x3a3530, 0.6, 0.7)))
# ladder to the roof (luggage goes up here)
LX = 0.62
for x in (LX - 0.18, LX + 0.18):
    add(pipe("ladder_rail", [(x, RW0 - 0.3, RZ + 0.02), (x, RW0 - 0.3, RZ + 0.1), (x, EAVE + 0.3, RZ + 0.1), (x, EAVE + 0.3, RZ - 0.2)],
             0.016, STEEL))
y = RW0 - 0.2
while y < EAVE + 0.25:
    add(pipe("rung", [(LX - 0.18, y, RZ + 0.1), (LX + 0.18, y, RZ + 0.1)], 0.012, STEEL))
    y += 0.28

# ---- window band, doors, upper band ---------------------------------------------------
LEFT_WIN = [(FZ + 0.16, FRONT_DOOR[0] - 0.05), (FRONT_DOOR[1] + 0.05, REAR_DOOR[0] - 0.05), (REAR_DOOR[1] + 0.05, RZ - 0.16)]
RIGHT_WIN = [(FZ + 0.16, RZ - 0.16)]
MISSING = {(-1, 3), (1, 6)}      # panes long gone
SLID = {(-1, 1), (-1, 5), (1, 2), (1, 4), (1, 8)}  # slid half open
pane_no = {-1: 0, 1: 0}
for side, spans in ((-1, LEFT_WIN), (1, RIGHT_WIN)):
    x = side * (HW - T / 2)
    for z0, z1 in spans:
        n = max(1, round((z1 - z0) / 0.95))
        edges = [z0 + (z1 - z0) * i / n for i in range(n + 1)]
        for z in edges:
            add(box("pillar", T + 0.01, WTOP - SILL, 0.08, (x, (SILL + WTOP) / 2, z), CREAM))
        for a, b in zip(edges, edges[1:]):
            k = (side, pane_no[side])
            pane_no[side] += 1
            if k in MISSING:
                continue
            w = (b - a - 0.08)
            gx = side * (HW - 0.03)
            if k in SLID:  # two panes stacked on one half
                add(plane("glass", w / 2, WTOP - SILL - 0.04, (gx, (SILL + WTOP) / 2, (a + b) / 2 - w / 4), GLASS, "+x" if side > 0 else "-x"))
                add(plane("glass", w / 2, WTOP - SILL - 0.04, (gx - side * 0.012, (SILL + WTOP) / 2, (a + b) / 2 - w / 4 + 0.02), GLASS, "+x" if side > 0 else "-x"))
            else:
                add(plane("glass", w, WTOP - SILL - 0.04, (gx, (SILL + WTOP) / 2, (a + b) / 2), GLASS, "+x" if side > 0 else "-x"))
            add(box("mid_rail", 0.02, 0.025, w, (gx, SILL + 0.33, (a + b) / 2), STEEL))
        # anti-theft bars across the whole run
        for yb in (SILL + 0.16, SILL + 0.36, SILL + 0.56):
            add(pipe("bar", [(side * (HW + 0.02), yb, z0), (side * (HW + 0.02), yb, z1)], 0.011, STEEL))
        for z in edges:
            add(box("bar_bracket", 0.04, 0.5, 0.02, (side * (HW + 0.01), SILL + 0.36, z), STEEL))
    add(box("sill_rail", 0.04, 0.04, RZ - FZ - 0.3, (side * (HW + 0.005), SILL, 0), STEEL) if side > 0 else
        box("sill_rail", 0.04, 0.04, FRONT_DOOR[0] - FZ - 0.2, (side * (HW + 0.005), SILL, (FZ + 0.1 + FRONT_DOOR[0]) / 2), STEEL))
    if side < 0:
        add(box("sill_rail", 0.04, 0.04, REAR_DOOR[0] - FRONT_DOOR[1], (-HW - 0.005, SILL, sum(FRONT_DOOR[1:] + REAR_DOOR[:1]) / 2), STEEL))
        add(box("sill_rail", 0.04, 0.04, RZ - 0.1 - REAR_DOOR[1], (-HW - 0.005, SILL, (REAR_DOOR[1] + RZ - 0.1) / 2), STEEL))

    # upper band (red pinstripe + cream), broken above the doors on the left
    segs = [(FZ + 0.08, RZ - 0.08)] if side > 0 else [(FZ + 0.08, FRONT_DOOR[0]), (FRONT_DOOR[1], REAR_DOOR[0]), (REAR_DOOR[1], RZ - 0.08)]
    for a, b in segs:
        add(box("upper_band", T, EAVE - WTOP, b - a, (side * (HW - T / 2), (WTOP + EAVE) / 2, (a + b) / 2), CREAM))
        add(box("upper_stripe", 0.006, 0.07, b - a, (side * (HW + 0.001), WTOP + 0.06, (a + b) / 2), RED))
        add(box("window_head", 0.04, 0.04, b - a, (side * (HW + 0.005), WTOP, (a + b) / 2), STEEL))
    if side < 0:
        for a, b in (FRONT_DOOR, REAR_DOOR):
            add(box("door_header", T, EAVE - DOOR_TOP, b - a, (-HW + T / 2, (DOOR_TOP + EAVE) / 2, (a + b) / 2), CREAM))
            for z in (a, b):
                add(box("door_post", T + 0.02, DOOR_TOP - SKIRT, 0.07, (-HW + T / 2, (SKIRT + DOOR_TOP) / 2, z), CREAM))
            # steps up into the cabin
            for i, sy in enumerate((GY + 0.6, GY + 0.9)):
                add(box("step", 0.42 - i * 0.12, 0.05, b - a - 0.08, (-HW + 0.21 + i * 0.06 + 0.02, sy, (a + b) / 2), STEEL))
            add(box("step_riser", 0.04, FLOOR - SKIRT, b - a - 0.08, (-HW + 0.52, (SKIRT + FLOOR) / 2, (a + b) / 2), DASH))
            # grab poles the helpers swing from
            add(pipe("door_pole", [(-HW - 0.06, GY + 0.75, a + 0.06), (-HW - 0.06, DOOR_TOP - 0.1, a + 0.06)], 0.018, CHROME))
            add(pipe("door_pole_in", [(-HW + 0.15, FLOOR, b - 0.06), (-HW + 0.15, DOOR_TOP, b - 0.06)], 0.018, CHROME))
            for yy in (GY + 0.75, DOOR_TOP - 0.1):
                add(pipe("pole_bracket", [(-HW - 0.06, yy, a + 0.06), (-HW, yy, a + 0.06)], 0.012, CHROME))

# door leaves slid open along the outside (they never close)
for (a, b), shift in ((FRONT_DOOR, 0.86), (REAR_DOOR, -0.86)):
    z0, z1 = a + shift, b + shift
    zc = (z0 + z1) / 2
    x = -HW - 0.045
    add(box("door_leaf_lo", 0.03, SILL - (GY + 0.62), z1 - z0, (x, (GY + 0.62 + SILL) / 2, zc), GREEN))
    add(box("door_leaf_band", 0.032, 0.14, z1 - z0, (x, SILL - 0.1, zc), BAND))
    add(plane("door_glass", z1 - z0 - 0.1, DOOR_TOP - SILL - 0.12, (x - 0.002, (SILL + DOOR_TOP) / 2, zc), GLASS, "-x"))
    add(pipe("door_frame", [(x - 0.01, GY + 0.62, z0), (x - 0.01, DOOR_TOP - 0.04, z0), (x - 0.01, DOOR_TOP - 0.04, z1),
                            (x - 0.01, GY + 0.62, z1), (x - 0.01, GY + 0.62, z0)], 0.02, CREAM))
    add(pipe("door_rail", [(-HW - 0.01, DOOR_TOP - 0.02, z0 - 0.1), (-HW - 0.01, DOOR_TOP - 0.02, z1 + 0.1)], 0.015, STEEL))
    t = text("গেট লক", (x - 0.017, GY + 1.2, zc), (-1, 0, 0), (0, 0, 1), WHITE_TXT, z1 - z0 - 0.2, 0.16)
    if t:
        add(t)

# ---- operator name, the painted kind -----------------------------------------------------
for side in (-1, 1):
    painted("বিশাল পরিবহন", side, 0.0 if side < 0 else -0.1, GY + 1.1, 2.25 if side < 0 else 3.4, 0.42)

# ---- damage: scrapes, rust runs, a primer patch ----------------------------------------
def scrape(side, z0, y0, z1, y1, wid=0.025, m=SCRAPE):
    n = max(1, int(abs(z1 - z0) / 0.14))
    ang = math.atan2(y1 - y0, z1 - z0)
    for i in range(n):
        z = z0 + (z1 - z0) * (i + 0.5) / n
        y = y0 + (y1 - y0) * (i + 0.5) / n
        x = side * (HW + 0.002 - dent_at(side, z, y))
        seg = math.hypot(z1 - z0, y1 - y0) / n * 1.05
        add(box("scrape", 0.004, wid, seg, (x, y, z), m, rot=(ang, 0, 0)))


for side, z0, y0, z1, y1 in ((-1, -5.0, GY + 0.72, -4.0, GY + 0.8), (-1, -4.9, GY + 0.66, -4.2, GY + 0.7),
                             (-1, 4.1, GY + 1.33, 5.0, GY + 1.22), (-1, 0.6, GY + 0.56, 1.8, GY + 0.62),
                             (1, -5.0, GY + 1.02, -4.1, GY + 0.96), (1, 2.0, GY + 0.62, 3.0, GY + 0.7),
                             (1, 4.4, GY + 0.75, 5.0, GY + 0.66), (1, 0.8, GY + 1.6, 1.6, GY + 1.64)):
    scrape(side, z0, y0, z1, y1)
    scrape(side, z0 + 0.1, y0 - 0.03, z1 - 0.15, y1 - 0.03, 0.012)
for side in (-1, 1):
    for z in (-3.4, -0.8, 1.4, 4.3):
        if side < 0 and (FRONT_DOOR[0] - 0.1 < z < FRONT_DOOR[1] + 0.1 or REAR_DOOR[0] - 0.1 < z < REAR_DOOR[1] + 0.1):
            continue
        add(box("rust_run", 0.004, 0.32, 0.035, (side * (HW + 0.002 - dent_at(side, z, SILL - 0.2)), SILL - 0.18, z), RUST))
# replacement panel still in primer, riveted on
add(box("primer_patch", 0.008, 0.6, 0.75, (HW + 0.004, GY + 1.0, -2.55), PRIMER))
for z in (-2.88, -2.55, -2.22):
    for y in (GY + 0.74, GY + 1.26):
        add(cyl("rivet", 0.012, 0.012, (HW + 0.01, y, z), "x", CHROME, verts=6))

# ---- roof, luggage rail and luggage ---------------------------------------------------------
add(box("roof", 2.5, 0.14, RZ - FZ, (0, EAVE + 0.07, 0), CREAM, bevel=0.06, segs=3))
add(box("roof_crown", 2.1, 0.04, RZ - FZ - 0.3, (0, EAVE + 0.15, 0), CREAM, bevel=0.015))
add(box("ceiling", 2.4, 0.01, RZ - FZ - 0.1, (0, EAVE - 0.005, 0), CEIL))
RY = EAVE + 0.38
rx, rz0, rz1 = HW - 0.14, FZ + 0.5, RZ - 0.25
add(pipe("roof_rail", [(-rx, RY, rz0), (rx, RY, rz0), (rx, RY, rz1), (-rx, RY, rz1)], 0.022, STEEL, closed=True))
for i in range(9):
    z = rz0 + (rz1 - rz0) * i / 8
    for side in (-1, 1):
        add(pipe("rail_post", [(side * rx, EAVE + 0.14, z), (side * rx, RY, z)], 0.018, STEEL))
for z in (rz0 + 1.6, rz0 + 4.0, rz0 + 6.4):
    add(pipe("rail_cross", [(-rx, EAVE + 0.2, z), (rx, EAVE + 0.2, z)], 0.016, STEEL))
for at, sc in (((-0.6, EAVE + 0.32, 1.2), (0.38, 0.18, 0.55)), ((-0.15, EAVE + 0.3, 1.5), (0.32, 0.15, 0.5)),
               ((0.5, EAVE + 0.33, 3.0), (0.4, 0.19, 0.6))):
    add(sphere("sack", 1.0, at, SACK, scale=sc, segs=10))
add(box("tarp_bundle", 0.9, 0.3, 0.7, (0.3, EAVE + 0.32, -2.2), TARP, bevel=0.08, segs=2))
add(pipe("rope", [(-0.15, EAVE + 0.47, -2.2), (0.75, EAVE + 0.47, -2.2)], 0.012, SACK))

# ---- underbody ---------------------------------------------------------------------
add(box("chassis", 1.5, FLOOR - SKIRT - 0.05, RZ - FZ - 0.3, (0, (SKIRT + FLOOR) / 2 + 0.02, 0), DASH))
add(box("floor", 2.42, 0.05, RZ - FZ - 0.12, (0, FLOOR - 0.025, 0), FLOORM))
for z in (-WZ, WZ):
    add(cyl("axle", 0.07, 1.9, (0, HUB, z), "x", STEEL, verts=10))
add(sphere("diff", 0.2, (0, HUB, WZ), STEEL, scale=(1, 0.9, 1.1), segs=12))
add(cyl("fuel_tank", 0.22, 0.9, (-0.62, GY + 0.62, 0.6), "z", STEEL, verts=14))

# ---- interior -----------------------------------------------------------------------
SEAT_Y = FLOOR + 0.42
add(box("dash", 2.36, 0.4, 0.3, (0, FLOOR + 0.75, FZ + 0.2), DASH, bevel=0.02))
add(box("engine_hump", 0.6, 0.48, 1.0, (0.05, FLOOR + 0.24, FZ + 0.85), DASH, bevel=0.05))
# steering wheel (right-hand drive), raked
DSZ = -4.3
sw_c = Vector((0.72, FLOOR + 0.98, FZ + 0.55))
ring = []
for i in range(20):
    a = 2 * math.pi * i / 20
    ring.append((sw_c.x + math.cos(a) * 0.24, sw_c.y + math.sin(a) * 0.24 * 0.6, sw_c.z - math.sin(a) * 0.24 * 0.8))
add(pipe("steering", ring, 0.02, RUBBER, closed=True))
add(pipe("steer_col", [tuple(sw_c), (0.72, FLOOR + 0.6, FZ + 0.25)], 0.035, STEEL))
add(box("gear_stick", 0.03, 0.4, 0.03, (0.38, FLOOR + 0.4, DSZ - 0.25), STEEL, rot=(-0.3, 0, 0)))


def seat(x, z, w, m):
    add(box("seat", w, 0.1, 0.44, (x, SEAT_Y - 0.05, z), m))
    add(box("seat_back", w, 0.52, 0.08, (x, SEAT_Y + 0.27, z + 0.24), m, rot=(0.12, 0, 0)))
    add(box("seat_frame", 0.05, SEAT_Y - FLOOR - 0.1, 0.3, (x, (FLOOR + SEAT_Y - 0.1) / 2, z), STEEL))


seat(0.72, DSZ, 0.5, mat("vinyl_black", 0x1a1a1a, 0.45))            # driver
seat(-0.72, DSZ, 0.62, SEATS)                                        # front passenger (companions sit here)
z = -1.8
while z < 4.7:
    for side in (-1, 1):
        if side < 0 and REAR_DOOR[0] - 0.45 < z < REAR_DOOR[1] + 0.1:
            continue
        seat(side * 0.66, z, 0.86, SEATS)
    z += 0.72
for side in (-1, 1):
    add(pipe("ceiling_rail", [(side * 0.45, WTOP + 0.12, -3.5), (side * 0.45, WTOP + 0.12, 4.6)], 0.016, CHROME))

body = join("body", parts)
# driver anchor: the "sit" pose puts hips 0.52 m above this point, ~0.05 m above the cushion
meta(body, seat=[0.72, round(SEAT_Y - 0.47, 3), DSZ], exit=[-2.0, 0.0, -2.5], pose="sit")

# ---- wheel template (origin at hub, axle along x, symmetric in x) ----------------------------
w = []
w.append(torus("tyre", R - 0.13, 0.13, (0, 0, 0), "x", RUBBER, major=40, minor=10))
w[-1].scale.x = 1.15
for i in range(30):
    a = 2 * math.pi * i / 30
    w.append(box("lug", 0.28, 0.035, 0.05, (0, math.sin(a) * (R - 0.012), math.cos(a) * (R - 0.012)), RUBBER, rot=(a, 0, 0)))
RIM = mat("rim_red", 0xa3201c, 0.45, 0.4)
w.append(cyl("rim", 0.3, 0.24, (0, 0, 0), "x", mat("rim_steel", 0x6f7377, 0.4, 0.8), verts=28))
w.append(cyl("rim_paint", 0.25, 0.26, (0, 0, 0), "x", RIM, verts=28))
w.append(cyl("hub", 0.12, 0.32, (0, 0, 0), "x", mat("hub_grey", 0x55595c, 0.4, 0.8), verts=18))
w.append(cyl("hubcap", 0.06, 0.36, (0, 0, 0), "x", CHROME, verts=14))
for i in range(8):
    a = 2 * math.pi * i / 8
    w.append(cyl("nut", 0.016, 0.34, (0, math.sin(a) * 0.09, math.cos(a) * 0.09), "x", CHROME, verts=6))
    a2 = a + math.pi / 8
    w.append(cyl("vent", 0.03, 0.27, (0, math.sin(a2) * 0.19, math.cos(a2) * 0.19), "x", WELL, verts=8))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
