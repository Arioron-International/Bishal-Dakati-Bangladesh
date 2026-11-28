"""Dhaka "microbus": a white 1990s-2000s Japanese-style one-box van, the city's hire car.

Generic: no real make, badge or model name. Short sloped nose, tall glasshouse, sliding
side door on the left, roof rails, chrome-ish bumpers, tinted glass, mud flaps and a
fictional Bangla rental sticker.

Matches SPECS.microbus in src/physics/vehicle.ts: half extents (0.92, 0.7, 2.3),
wheel radius 0.36, suspension rest 0.35, wheels from quad(0.92, 2.3, 0.1, 0.55)
-> x = +-0.82, z = +-1.75, hub at y = -0.95. Ground sits at y=-1.31 in chassis-local space.
Right-hand drive: the driver sits on the right (+x).

The sticker text needs a Bengali font (Noto Sans Bengali); without one the sticker is left blank.
Blender does no Indic shaping, so the wording avoids conjuncts and pre-base vowel signs.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

import bpy  # noqa: E402

reset()
GY = -1.31  # ground
R = 0.36  # wheel radius
WX, WZ, WY = 0.82, 1.75, GY + R  # wheel centres
BELT = GY + 1.05  # waist line: below it the sides are vertical, above it they lean in
ROOF = GY + 1.99

# ---- materials -------------------------------------------------------------
PAINT = mat("paint_white", 0xf1f1ec, 0.3, 0.1)
TRIM = mat("trim_black", 0x1a1a1c, 0.6)
GASKET = mat("gasket", 0x0c0c0d, 0.8)
CHROME = mat("chrome", 0xc9cdd1, 0.2, 0.9)
RUBBER = mat("rubber", 0x141414, 0.92)
GLASS = mat("glass_tint", 0x18222a, 0.05, 0.3, alpha=0.62)
STRIPE = mat("stripe_blue", 0x2a5d9c, 0.4, 0.1)
SEAT = mat("seat_vinyl", 0x3b3f46, 0.55)  # recoloured per vehicle
DASH = mat("dash_grey", 0x2c2d30, 0.7)
FLOOR = mat("floor_mat", 0x232323, 0.9)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.4)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
STICKER = mat("sticker_white", 0xfafafa, 0.5)
STICKER_R = mat("sticker_red", 0xc4161c, 0.5)
INK_R = mat("ink_red", 0xc4161c, 0.5)
INK_Y = mat("ink_yellow", 0xffd21f, 0.45)

parts = []
add = parts.append


def sx(y):
    """Outer side-wall x of the full-height body at height y (vertical to the belt, then tumblehome)."""
    if y <= BELT:
        return 0.92
    t = min(1.0, (y - BELT) / (ROOF - 0.16 - BELT))
    return 0.92 - 0.07 * t


# ---- body shell -------------------------------------------------------------
def ring(z, bot, top, hw, n=4):
    """Van cross-section at z: rounded corners, vertical lower sides, leaning glasshouse."""
    tall = top > BELT + 0.3
    hwt = hw - (0.07 if tall else 0.015)
    rt = 0.16 if tall else 0.12
    rb = 0.08
    belt = max(bot + rb + 0.02, min(BELT, top - rt - 0.02))
    pts = []
    for i in range(n + 1):  # bottom right
        a = math.radians(-90 + 90 * i / n)
        pts.append((hw - rb + math.cos(a) * rb, bot + rb + math.sin(a) * rb, z))
    pts.append((hw, belt, z))
    for i in range(n + 1):  # top right
        a = math.radians(90 * i / n)
        pts.append((hwt - rt + math.cos(a) * rt, top - rt + math.sin(a) * rt, z))
    for i in range(n + 1):  # top left
        a = math.radians(90 + 90 * i / n)
        pts.append((-hwt + rt + math.cos(a) * rt, top - rt + math.sin(a) * rt, z))
    pts.append((-hw, belt, z))
    for i in range(n + 1):  # bottom left
        a = math.radians(180 + 90 * i / n)
        pts.append((-hw + rb + math.cos(a) * rb, bot + rb + math.sin(a) * rb, z))
    return pts


PROFILE = [  # z, bottom, top (above ground), half width
    (-2.27, 0.44, 0.86, 0.80),
    (-2.24, 0.38, 0.95, 0.88),
    (-2.14, 0.35, 1.03, 0.91),
    (-2.00, 0.34, 1.10, 0.92),  # cowl: windscreen base
    (-1.80, 0.34, 1.50, 0.92),
    (-1.62, 0.34, 1.86, 0.92),  # windscreen header
    (-1.48, 0.34, 1.96, 0.92),
    (-1.20, 0.34, 1.99, 0.92),
    (1.95, 0.34, 1.99, 0.92),
    (2.14, 0.35, 1.96, 0.92),
    (2.23, 0.38, 1.91, 0.89),
    (2.28, 0.45, 1.83, 0.85),
]
shell = loft("shell", [ring(z, GY + b, GY + t, hw) for z, b, t, hw in PROFILE], PAINT)
try:
    select_only(shell)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
except Exception:
    pass
sol = shell.modifiers.new("solid", "SOLIDIFY")
sol.thickness = 0.03
sol.offset = -1
select_only(shell)
bpy.ops.object.modifier_apply(modifier="solid")

# windscreen line: (z, y) from the cowl to the header
WS0, WS1 = (-2.0, GY + 1.10), (-1.62, GY + 1.86)
WS_ANG = math.atan2(WS1[0] - WS0[0], WS1[1] - WS0[1])  # lean back from vertical


def ws(t, inset=0.0):
    """Point on the windscreen slope at fraction t, pushed `inset` m into the body."""
    z = WS0[0] + (WS1[0] - WS0[0]) * t
    y = WS0[1] + (WS1[1] - WS0[1]) * t
    return z + inset * math.cos(WS_ANG), y - inset * math.sin(WS_ANG)


# side windows (z, y outlines); one prism cuts both sides
WB, WT = GY + 1.14, GY + 1.78
WINDOWS = [
    [(-1.90, WB), (-1.0, WB), (-1.0, WT), (-1.58, WT)],  # front doors
    [(-0.82, WB), (0.12, WB), (0.12, WT), (-0.82, WT)],  # sliding door / right middle
    [(0.24, WB), (1.16, WB), (1.16, WT), (0.24, WT)],
    [(1.28, WB), (2.02, WB), (2.02, WT), (1.28, WT)],  # rear quarter
]
cutters = [prism("win", w, "x", 2.4, GASKET) for w in WINDOWS]
wz, wy = ws(0.5)
cutters.append(box("ws_cut", 1.44, 0.66, 0.3, (0, wy, wz), GASKET, rot=(WS_ANG, 0, 0)))
cutters.append(box("rear_cut", 1.36, 0.6, 0.4, (0, GY + 1.45, 2.3), GASKET))
# wheel arches: reach inboard to |x| 0.55 so the steered front wheels clear
for s in (-1, 1):
    for z in (-WZ, WZ):
        cutters.append(cyl("arch_cut", 0.49, 0.6, (s * 0.85, GY + 0.40, z), "x", GASKET, verts=32))
cut(shell, cutters)
add(shell)

# ---- glass --------------------------------------------------------------------
def quad(name, a, b, c, d, m):
    """One-sided quad a-b (first edge) to d-c (second edge)."""
    return loft(name, [[a, b], [d, c]], m, closed=False, caps=False, smooth=False)


for s in (-1, 1):
    for w in WINDOWS:
        (z0, y0), (z1, _), (z2, y2), (z3, _) = w
        g = [(z0 - 0.01, y0 - 0.01), (z1 + 0.01, y0 - 0.01), (z2 + 0.01, y2 + 0.01), (z3 - 0.01, y2 + 0.01)]
        p = [(s * (sx(y) - 0.015), y, z) for z, y in g]
        add(quad("side_glass", p[0], p[3], p[2], p[1], GLASS))
        # rubber gasket around the opening
        ring_pts = [(s * (sx(y) + 0.002), y, z) for z, y in w]
        add(pipe("gasket", ring_pts + [ring_pts[0]], 0.012, GASKET))

# windscreen (slightly larger than the hole, inside the shell)
c = [ws(t, 0.015) for t in (0.1, 0.9)]
add(quad("windscreen", (-0.73, c[0][1], c[0][0]), (-0.73, c[1][1], c[1][0]), (0.73, c[1][1], c[1][0]),
         (0.73, c[0][1], c[0][0]), GLASS))
e = [ws(t, -0.002) for t in (0.112, 0.888)]
fr = [(-0.72, e[0][1], e[0][0]), (-0.72, e[1][1], e[1][0]), (0.72, e[1][1], e[1][0]), (0.72, e[0][1], e[0][0])]
add(pipe("ws_gasket", fr + [fr[0]], 0.014, GASKET))
add(plane("rear_glass", 1.38, 0.62, (0, GY + 1.45, 2.265), GLASS, "+z"))
rg = [(-0.68, GY + 1.15, 2.282), (-0.68, GY + 1.75, 2.282), (0.68, GY + 1.75, 2.282), (0.68, GY + 1.15, 2.282)]
add(pipe("rear_gasket", rg + [rg[0]], 0.012, GASKET))

# wipers and cowl vent
add(box("cowl", 1.5, 0.02, 0.08, (0, GY + 1.105, -1.99), TRIM))
for x0 in (-0.55, 0.15):
    a, b = ws(0.06, -0.01), ws(0.42, -0.01)
    add(pipe("wiper", [(x0, a[1], a[0]), (x0 + 0.3, b[1], b[0])], 0.007, TRIM))
add(pipe("rear_wiper", [(0.0, GY + 1.17, 2.29), (-0.4, GY + 1.5, 2.29)], 0.007, TRIM))

# ---- body trim ------------------------------------------------------------------
# side pinstripe band, broken by the arches
for s in (-1, 1):
    for z0, z1 in ((-2.10, -1.30), (-1.20, 1.20), (1.30, 2.18)):
        add(box("stripe", 0.01, 0.06, z1 - z0, (s * 0.922, GY + 0.95, (z0 + z1) / 2), STRIPE))
    add(box("rub_strip", 0.02, 0.05, 2.3, (s * 0.925, GY + 0.62, 0.0), TRIM, bevel=0.008))

# arch lips
for s in (-1, 1):
    for zc in (-WZ, WZ):
        lip = [(s * 0.928, GY + 0.40 + math.sin(math.radians(a)) * 0.50, zc + math.cos(math.radians(a)) * 0.50)
               for a in range(0, 181, 15)]
        add(pipe("arch_lip", lip, 0.02, TRIM, smooth_pts=True))
        # dark wheel-well liner
        liner = []
        for a in range(-5, 186, 15):
            t = math.radians(a)
            y, z = GY + 0.40 + math.sin(t) * 0.48, zc + math.cos(t) * 0.48
            liner.append([(s * 0.56, y, z), (s * 0.90, y, z)])
        add(loft("liner", liner, GASKET, closed=False, caps=False))
        # mud flap behind each wheel
        add(box("mudflap", 0.24, 0.26, 0.012, (s * WX, GY + 0.30, zc + 0.52), RUBBER))
        add(box("mudflap_bar", 0.24, 0.02, 0.02, (s * WX, GY + 0.43, zc + 0.52), TRIM))


def seam(s, z, y0, y1):
    ys = [y0, min(y1, BELT), y1] if y1 > BELT else [y0, y1]
    return pipe("seam", [(s * (sx(y) + 0.004), y, z) for y in ys], 0.005, GASKET)


for s in (-1, 1):
    add(seam(s, -0.95, GY + 0.40, GY + 1.90))  # front door rear edge
    add(seam(s, -1.98, GY + 0.80, GY + 1.10))  # front door front edge
    add(box("door_handle", 0.02, 0.035, 0.16, (s * 0.93, GY + 1.0, -1.08), CHROME, bevel=0.006))
    # door mirrors
    add(pipe("mirror_stalk", [(s * 0.92, GY + 1.14, -1.86), (s * 1.02, GY + 1.24, -1.86)], 0.014, TRIM))
    add(box("mirror", 0.07, 0.17, 0.11, (s * 1.06, GY + 1.27, -1.84), TRIM, bevel=0.015))
    add(box("mirror_glass", 0.005, 0.14, 0.08, (s * 1.06, GY + 1.27, -1.78), CHROME))
    add(box("side_ind", 0.02, 0.03, 0.07, (s * 0.925, GY + 0.86, -1.95), AMBER, bevel=0.006))
# sliding door (left side): seams, rail, handle, step
add(seam(-1, -0.86, GY + 0.40, GY + 1.90))
add(seam(-1, 0.18, GY + 0.40, GY + 1.90))
add(pipe("slide_seam_bot", [(-0.924, GY + 0.40, -0.86), (-0.924, GY + 0.40, 0.18)], 0.005, GASKET))
add(box("slide_rail", 0.018, 0.035, 1.05, (-0.925, GY + 1.08, 0.76), TRIM))
add(box("slide_handle", 0.025, 0.04, 0.2, (-0.93, GY + 1.0, 0.06), CHROME, bevel=0.006))
add(box("step", 0.16, 0.04, 0.92, (-0.84, GY + 0.30, -0.34), TRIM))
# rear hatch handle
add(box("hatch_handle", 0.34, 0.05, 0.02, (0, GY + 1.08, 2.285), CHROME, bevel=0.008))

# roof rails
for s in (-1, 1):
    x = s * 0.64
    add(pipe("roof_rail", [(x, ROOF - 0.01, -1.18), (x, ROOF + 0.08, -1.05), (x, ROOF + 0.08, 1.80),
                           (x, ROOF - 0.01, 1.92)], 0.018, CHROME, smooth_pts=True))
    add(box("rail_foot", 0.06, 0.08, 0.08, (x, ROOF + 0.03, 0.38), TRIM))
for z in (-0.5, 1.1):
    add(pipe("cross_bar", [(-0.64, ROOF + 0.09, z), (0.64, ROOF + 0.09, z)], 0.014, TRIM))

# ---- front ------------------------------------------------------------------------
FZ = -2.27
for s in (-1, 1):
    add(box("head_bezel", 0.40, 0.22, 0.02, (s * 0.52, GY + 0.72, FZ - 0.004), CHROME, bevel=0.01))
    add(box("head_lens", 0.36, 0.18, 0.02, (s * 0.52, GY + 0.72, FZ - 0.012), HEAD, bevel=0.008))
    add(box("front_ind", 0.16, 0.07, 0.02, (s * 0.60, GY + 0.55, FZ - 0.006), AMBER, bevel=0.006))
add(box("grille", 0.6, 0.17, 0.02, (0, GY + 0.71, FZ - 0.006), TRIM, bevel=0.006))
for i in range(3):
    add(box("grille_bar", 0.58, 0.018, 0.012, (0, GY + 0.65 + i * 0.055, FZ - 0.018), CHROME))
add(box("bumper_f", 1.86, 0.17, 0.14, (0, GY + 0.42, -2.30), CHROME, bevel=0.03, segs=3))
add(box("bumper_f_lip", 1.7, 0.04, 0.1, (0, GY + 0.33, -2.28), TRIM))
add(box("plate_f", 0.44, 0.13, 0.01, (0, GY + 0.42, -2.376), PLATE))

# ---- rear ---------------------------------------------------------------------------
RZ = 2.28
for s in (-1, 1):
    add(box("tail_light", 0.12, 0.26, 0.03, (s * 0.72, GY + 0.92, RZ + 0.008), BRAKE, bevel=0.008))
    add(box("tail_ind", 0.12, 0.09, 0.03, (s * 0.72, GY + 0.74, RZ + 0.008), AMBER, bevel=0.008))
    add(box("reverse", 0.12, 0.05, 0.03, (s * 0.72, GY + 0.665, RZ + 0.008), mat("reverse", 0xeeeeee, 0.2)))
add(box("plate_r", 0.44, 0.13, 0.01, (0, GY + 0.62, RZ + 0.006), PLATE))
add(box("plate_lamp", 0.16, 0.03, 0.04, (0, GY + 0.71, RZ + 0.01), CHROME))
add(box("bumper_r", 1.86, 0.17, 0.14, (0, GY + 0.42, 2.30), CHROME, bevel=0.03, segs=3))
add(pipe("exhaust", [(0.45, GY + 0.28, 1.0), (0.5, GY + 0.26, 2.2), (0.5, GY + 0.26, 2.36)], 0.03,
         mat("exhaust", 0x3a3530, 0.6, 0.7)))

# ---- interior -------------------------------------------------------------------------
add(box("floor", 1.1, 0.04, 4.3, (0, GY + 0.5, 0.0), FLOOR))
for s in (-1, 1):
    add(box("floor_side", 0.34, 0.04, 2.5, (s * 0.72, GY + 0.5, 0.0), FLOOR))
add(box("dash", 1.76, 0.2, 0.34, (0, GY + 1.0, -1.86), DASH, bevel=0.03))
add(box("binnacle", 0.36, 0.08, 0.14, (0.42, GY + 1.13, -1.80), DASH, bevel=0.02))
add(torus("steering", 0.19, 0.018, (0.42, GY + 1.24, -1.62), "z", TRIM, major=24, minor=6))
add(pipe("steer_col", [(0.42, GY + 1.24, -1.62), (0.42, GY + 1.05, -1.80)], 0.03, TRIM))
# front row: driver (right) and a two-seat bench (left)
SEAT_Z = -1.22
for x, w in ((0.44, 0.52), (-0.36, 0.76)):
    add(box("seat_base", w - 0.1, 0.36, 0.40, (x, GY + 0.70, SEAT_Z), DASH))
    add(box("seat", w, 0.12, 0.50, (x, GY + 0.92, SEAT_Z), SEAT, bevel=0.04, segs=3))
    add(box("seat_back", w, 0.62, 0.1, (x, GY + 1.27, SEAT_Z + 0.27), SEAT, bevel=0.04, segs=3, rot=(-0.12, 0, 0)))
    add(box("headrest", 0.26, 0.14, 0.08, (x, GY + 1.66, SEAT_Z + 0.32), SEAT, bevel=0.03))
# passenger rows
for z in (-0.25, 0.65, 1.55):
    add(box("bench", 1.6, 0.12, 0.48, (0, GY + 0.92, z), SEAT, bevel=0.04, segs=3))
    add(box("bench_base", 1.5, 0.36, 0.36, (0, GY + 0.70, z), DASH))
    add(box("bench_back", 1.6, 0.55, 0.1, (0, GY + 1.24, z + 0.27), SEAT, bevel=0.04, segs=3, rot=(-0.1, 0, 0)))


# ---- fictional rental sticker (Bangla) ------------------------------------------------
def bn_font():
    for p in ("/run/host/fonts/truetype/noto/NotoSansBengali-Bold.ttf",
              "/run/host/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf",
              "/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf",
              "/usr/share/fonts/noto/NotoSansBengali-Bold.ttf"):
        if os.path.exists(p):
            return bpy.data.fonts.load(p)
    print("WARNING: no Bengali font found; rental sticker left blank")
    return None


FONT = bn_font()


def label(text, size, at, facing, m):
    """Flat text mesh; facing '+z' (rear) or '-x' (left side)."""
    if FONT is None:
        return
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = text
    cu.font = FONT
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.resolution_u = 2
    ob = bpy.data.objects.new("txt", cu)
    bpy.context.scene.collection.objects.link(ob)
    select_only(ob)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    ob.rotation_euler = (math.pi / 2, 0, 0) if facing == "+z" else (math.pi / 2, 0, -math.pi / 2)
    ob.location = G(*at)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.data.materials.clear()
    ob.data.materials.append(m)
    add(ob)


RENT = "ভাড়া পাওয়া যায়"  # bhara paowa jay: "for hire"
NAME = "সাথী কার"  # Sathi Car (fictional)
PHONE = "০১৭০০-০০০০০০"  # 01700-000000 (dummy)

# rear glass: red banner across the top, white company sticker lower right
add(box("rear_banner", 1.2, 0.13, 0.004, (0, GY + 1.665, 2.268), STICKER_R))
label(RENT, 0.085, (0, GY + 1.668, 2.272), "+z", INK_Y)
add(box("rear_sticker", 0.44, 0.2, 0.004, (0.38, GY + 1.30, 2.268), STICKER))
label(NAME, 0.07, (0.38, GY + 1.345, 2.272), "+z", INK_R)
label(PHONE, 0.045, (0.38, GY + 1.25, 2.272), "+z", INK_R)
# left rear-quarter glass
xs = -(sx(GY + 1.32) + 0.01)
add(box("side_sticker", 0.004, 0.2, 0.46, (xs, GY + 1.32, 1.62), STICKER))
label(NAME, 0.07, (xs - 0.004, GY + 1.365, 1.62), "-x", INK_R)
label(PHONE, 0.045, (xs - 0.004, GY + 1.27, 1.62), "-x", INK_R)

body = join("body", parts)
# driver anchor: the "sit" pose puts hips 0.52 m above this point, on the seat cushion (top at GY+0.98)
meta(body, seat=[0.44, round(GY + 0.98 - 0.52, 3), SEAT_Z], exit=[1.55, 0.0, -1.2], pose="sit")

# ---- wheel template (origin at hub, axle along x, symmetric so it works on both sides) ----
w = []
w.append(torus("tyre", R - 0.085, 0.085, (0, 0, 0), "x", RUBBER, major=36, minor=10))
w[-1].scale.x = 1.15
for i in range(30):  # shallow road tread
    a = 2 * math.pi * i / 30
    w.append(box("lug", 0.15, 0.012, 0.035, (0, math.sin(a) * (R - 0.01), math.cos(a) * (R - 0.01)), RUBBER, rot=(a, 0, 0)))
w.append(cyl("rim", 0.205, 0.17, (0, 0, 0), "x", mat("rim_steel", 0x3c3f42, 0.4, 0.7), verts=28))
w.append(cyl("hubcap", 0.12, 0.19, (0, 0, 0), "x", CHROME, verts=24))
for i in range(6):
    a = 2 * math.pi * i / 6
    w.append(cyl("nut", 0.013, 0.2, (0, math.sin(a) * 0.08, math.cos(a) * 0.08), "x", CHROME, verts=6))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
