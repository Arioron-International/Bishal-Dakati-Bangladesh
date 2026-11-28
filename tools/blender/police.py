"""Dhaka police patrol pickup: a generic double-cab with an open bed, benches, roll bar and light bar.

Matches SPECS.police in src/physics/vehicle.ts: half extents (0.95, 0.5, 2.6), wheel radius 0.4,
suspension rest 0.35, wheels from quad(0.95, 2.6, 0.1, 0.65) -> x = +-0.85, z = +-1.95.
Wheel hubs sit at y = -0.5 + 0.1 - 0.35 = -0.75, so the ground is at y = -1.15 in chassis-local space.
No real make, badge or force crest: plain lettering only.
The light-bar lenses use materials `siren_red` / `siren_blue`, which src/entities/vehicles.ts
swaps for per-vehicle flashing materials.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()
GY = -1.15  # ground
R = 0.4
WX, WZ = 0.85, 1.95  # wheel x / z
HUB = GY + R
TOP = GY + 1.9  # roof
BELT = GY + 1.12  # beltline / hood / bed rail height

# ---- materials -------------------------------------------------------------
NAVY = mat("paint_navy", 0x13235a, 0.32, 0.45)
NAVY_D = mat("paint_navy_dark", 0x0c1638, 0.5, 0.3)
SKY = mat("band_lightblue", 0x5fb4e8, 0.4, 0.2)
WHITE = mat("paint_white", 0xf2f2f2, 0.4)
STEEL = mat("steel_black", 0x1a1a1a, 0.55, 0.6)
CHROME = mat("chrome", 0xd8dcde, 0.18, 1.0)
RUBBER = mat("rubber", 0x141414, 0.92)
GLASS = mat("glass", 0x1b2732, 0.05, 0.4, alpha=0.45)
PLASTIC = mat("plastic_black", 0x202020, 0.7)
SEATM = mat("seat_fabric", 0x2b2b2e, 0.85)
BENCH = mat("bench_wood", 0x6b4a2e, 0.8)
BEDLINER = mat("bedliner", 0x232323, 0.95)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.4)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
RED = mat("siren_red", 0xff1010, 0.25, emit=0.3)
BLUE = mat("siren_blue", 0x2244ff, 0.25, emit=0.3)
LENS = mat("lens_clear", 0xe8eef2, 0.1, 0.2)
EXH = mat("exhaust", 0x3a3530, 0.6, 0.7)

parts = []
add = parts.append


def rrect(w, y0, y1, r, z, n=3):
    """Rounded-rectangle ring (game coords) in the plane z, from y0 to y1."""
    pts = []
    cx = [(w / 2 - r, y1 - r, 0), (-w / 2 + r, y1 - r, 90), (-w / 2 + r, y0 + r, 180), (w / 2 - r, y0 + r, 270)]
    for x, y, a0 in cx:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((x + math.cos(a) * r, y + math.sin(a) * r, z))
    return pts


def trap(wb, wt, y0, y1, r, z, n=3):
    """Greenhouse section: wide at the beltline, narrower at the roof (tumblehome), rounded top corners."""
    pts = [(wb / 2, y0, z)]
    for x, a0 in ((wt / 2 - r, 0), (-wt / 2 + r, 90)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((x + math.cos(a) * r, y1 - r + math.sin(a) * r, z))
    pts.append((-wb / 2, y0, z))
    return pts


# ---- font lettering (plain, no crest) ---------------------------------------------
def _font(names):
    for d in ("/usr/share/fonts/truetype/noto", "/run/host/fonts/truetype/noto", "/usr/share/fonts/noto",
              "/run/host/fonts/noto", "/usr/share/fonts/google-noto", "/run/host/fonts/google-noto"):
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p):
                return bpy.data.fonts.load(p)
    return None


BN_FONT = _font(["NotoSansBengali-Bold.ttf", "NotoSansBengaliUI-Bold.ttf", "NotoSerifBengali-Bold.ttf"])


def text(name, s, size, at, facing, m, font=None):
    """Flat lettering centred on game point `at`, readable from outside the face `facing` ('+x','-x','+z','-z')."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = s
    if font is not None:
        cu.font = font
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.resolution_u = 3
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    select_only(ob)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    right = {"+x": (0, 0, -1), "-x": (0, 0, 1), "+z": (1, 0, 0), "-z": (-1, 0, 0)}[facing]
    for v in ob.data.vertices:
        u, w = v.co.x, v.co.y
        p = (at[0] + right[0] * u, at[1] + w, at[2] + right[2] * u)
        v.co = G(*p)
    # face outward
    nrm = {"+x": (1, 0, 0), "-x": (-1, 0, 0), "+z": (0, 0, 1), "-z": (0, 0, -1)}[facing]
    want = G(*nrm)
    me = ob.data
    me.update()
    if me.polygons and me.polygons[0].normal.dot(want) < 0:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    me.materials.clear()
    me.materials.append(m)
    return ob


# Blender's text engine does no Indic shaping, so the pre-base vowel sign of পুলিশ goes first:
# visual order প ু ি ল শ renders the word correctly.
BN_POLICE = "পুিলশ"

# ---- lower body tub (nose to tailgate), wheel arches and the bed are cut from it ----------
tub = [
    rrect(1.62, GY + 0.52, BELT - 0.12, 0.14, -2.64),
    rrect(1.80, GY + 0.46, BELT - 0.04, 0.13, -2.56),
    rrect(1.88, GY + 0.43, BELT, 0.11, -2.38),
    rrect(1.90, GY + 0.42, BELT, 0.1, -1.6),
    rrect(1.90, GY + 0.42, BELT, 0.1, 2.5),
    rrect(1.86, GY + 0.44, BELT - 0.01, 0.09, 2.6),
]
lower = loft("tub", tub, NAVY)
cutters = []
for sx in (-1, 1):
    for sz in (-1, 1):
        cutters.append(cyl("arch_cut", R + 0.09, 0.5, (sx * 0.98, HUB, sz * WZ), "x", NAVY_D, verts=28))
cutters.append(box("bed_cut", 1.72, 0.6, 2.3, (0, GY + 0.74 + 0.3 + 0.001, 1.39), BEDLINER))
cut(lower, cutters)
add(lower)

# black flared arch trims
for sx in (-1, 1):
    for sz in (-1, 1):
        pts = [(sx * 0.955, HUB + math.sin(math.radians(a)) * (R + 0.11), sz * WZ + math.cos(math.radians(a)) * (R + 0.11))
               for a in range(0, 181, 15)]
        add(pipe("arch_flare", pts, 0.035, PLASTIC))
        # inner wheel well liner
        add(cyl("well", R + 0.08, 0.06, (sx * 0.7, HUB, sz * WZ), "x", PLASTIC, verts=24))

# side sills / running boards between the arches
for sx in (-1, 1):
    add(box("step", 0.16, 0.04, 2.6, (sx * 1.0, GY + 0.44, 0.0), STEEL, bevel=0.01))
    for z in (-0.9, 0.0, 0.9):
        add(box("step_bracket", 0.12, 0.08, 0.05, (sx * 0.92, GY + 0.48, z), STEEL))

# livery: light-blue band with white pinstripes full length, both sides
for sx in (-1, 1):
    x = sx * 0.952
    for (z0, z1) in ((-2.4, -WZ - 0.5), (-WZ + 0.5, WZ - 0.5), (WZ + 0.5, 2.55)):
        zc, zl = (z0 + z1) / 2, z1 - z0
        add(box("band", 0.01, 0.14, zl, (x, GY + 0.86, zc), SKY))
        add(box("pin_hi", 0.01, 0.02, zl, (x, GY + 0.95, zc), WHITE))
        add(box("pin_lo", 0.01, 0.02, zl, (x, GY + 0.77, zc), WHITE))
# band across the tailgate and the nose
add(box("band_r", 1.6, 0.14, 0.01, (0, GY + 0.86, 2.605), SKY))
add(box("band_f", 1.3, 0.06, 0.01, (0, GY + 0.66, -2.645), SKY))

# door seams + handles (double cab: front and rear doors)
for sx in (-1, 1):
    x = sx * 0.953
    for z in (-1.42, -0.42, 0.16):
        add(box("seam", 0.008, BELT - (GY + 0.5), 0.008, (x, (BELT + GY + 0.5) / 2, z), NAVY_D))
    add(box("seam_belt", 0.008, 0.008, 1.58, (x, BELT - 0.01, -0.63), NAVY_D))
    for z in (-0.6, 0.0):
        add(box("handle", 0.025, 0.035, 0.14, (x + sx * 0.008, BELT - 0.08, z), CHROME, bevel=0.008))
# lettering: POLICE on the front doors, পুলিশ on the bed sides, both in white
for sx in (-1, 1):
    f = "+x" if sx > 0 else "-x"
    add(text("txt_police_door", "POLICE", 0.2, (sx * 0.958, GY + 1.04, -0.9), f, WHITE))
    if BN_FONT is not None:
        add(text("txt_bn_bed", BN_POLICE, 0.34, (sx * 0.958, GY + 1.06, 1.35), f, WHITE, BN_FONT))
    else:
        add(text("txt_police_bed", "POLICE", 0.24, (sx * 0.958, GY + 1.04, 1.35), f, WHITE))
add(text("txt_police_tail", "POLICE", 0.16, (0, GY + 1.03, 2.608), "+z", WHITE))
if BN_FONT is not None:
    add(text("txt_bn_hood", BN_POLICE, 0.16, (0, BELT - 0.13, -2.646), "-z", WHITE, BN_FONT))

# hood: raised centre bulge and seam lines
add(box("hood_bulge", 1.0, 0.03, 1.0, (0, BELT + 0.01, -2.0), NAVY, bevel=0.012))
for sx in (-1, 1):
    add(box("hood_seam", 0.008, 0.006, 1.15, (sx * 0.86, BELT + 0.002, -2.0), NAVY_D))

# ---- cab greenhouse (tinted glass) with painted pillars and roof --------------------
WS0, WS1 = -1.4, -0.66  # windscreen base / top z
CABR = 0.16  # rear of cab
gh = []
for t in (0.0, 0.25, 0.5, 0.75, 1.0):
    z = WS0 + (WS1 - WS0) * t
    yt = BELT + 0.03 + (TOP - 0.05 - BELT - 0.03) * t
    gh.append(trap(1.84, 1.84 - 0.32 * (yt - BELT) / (TOP - BELT), BELT - 0.01, yt, min(0.1, (yt - BELT) * 0.4 + 0.01), z))
gh.append(trap(1.84, 1.52, BELT - 0.01, TOP - 0.05, 0.1, CABR - 0.04))
gh.append(trap(1.80, 1.48, BELT - 0.01, TOP - 0.07, 0.1, CABR))
add(loft("greenhouse", gh, GLASS))
# roof panel
add(loft("roof", [rrect(1.44, TOP - 0.08, TOP - 0.02, 0.03, WS1 - 0.02),
                  rrect(1.54, TOP - 0.08, TOP, 0.04, WS1 + 0.06),
                  rrect(1.54, TOP - 0.08, TOP, 0.04, CABR - 0.02),
                  rrect(1.48, TOP - 0.09, TOP - 0.02, 0.04, CABR + 0.02)], NAVY))
# rear cab wall with a small sliding window
add(box("cab_back", 1.78, TOP - BELT - 0.08, 0.04, (0, (TOP + BELT) / 2 - 0.05, CABR + 0.01), NAVY))
add(box("back_glass", 1.1, 0.32, 0.01, (0, BELT + 0.4, CABR + 0.035), GLASS))
# pillars (A along the windscreen edges, B and C between the side windows)
for sx in (-1, 1):
    add(pipe("a_pillar", [(sx * 0.92, BELT, WS0), (sx * 0.77, TOP - 0.05, WS1)], 0.04, NAVY))
    for z, w in ((-0.42, 0.09), (CABR - 0.04, 0.12)):
        add(pipe("bc_pillar", [(sx * 0.925, BELT, z), (sx * 0.765, TOP - 0.05, z)], 0.035, NAVY))
        add(box("pillar_fill", 0.03, TOP - BELT - 0.1, w, (sx * 0.86, (TOP + BELT) / 2 - 0.02, z), NAVY, rot=(0, 0, -sx * 0.2)))
    # window belt trim and door window frames
    add(box("belt_trim", 0.03, 0.025, 1.56, (sx * 0.925, BELT + 0.01, -0.62), STEEL))
    add(pipe("roof_rail", [(sx * 0.73, TOP + 0.01, WS1 + 0.15), (sx * 0.73, TOP + 0.01, CABR - 0.06)], 0.015, STEEL))
# windscreen lower cowl + wipers
add(box("cowl", 1.7, 0.03, 0.12, (0, BELT + 0.02, WS0 + 0.02), PLASTIC))
for x in (-0.4, 0.3):
    add(pipe("wiper", [(x, BELT + 0.05, WS0 + 0.03), (x - 0.35, BELT + 0.28, WS0 + 0.26)], 0.007, STEEL))

# mirrors
for sx in (-1, 1):
    add(box("mirror_arm", 0.14, 0.04, 0.05, (sx * 0.99, BELT + 0.1, -1.3), PLASTIC))
    add(box("mirror", 0.07, 0.17, 0.24, (sx * 1.07, BELT + 0.16, -1.28), NAVY, bevel=0.02, rot=(0, -sx * 0.25, 0)))
    add(box("mirror_glass", 0.012, 0.13, 0.2, (sx * 1.07 + 0.0, BELT + 0.16, -1.155), CHROME, rot=(0, math.pi / 2 - sx * 0.25, 0)))

# ---- light bar on the cab roof ------------------------------------------------------
LBZ, LBY = -0.32, TOP + 0.04
for sx in (-1, 1):
    add(box("lb_foot", 0.08, 0.05, 0.22, (sx * 0.55, TOP + 0.015, LBZ), STEEL))
add(box("lb_base", 1.36, 0.05, 0.3, (0, LBY + 0.02, LBZ), STEEL, bevel=0.015))
add(box("lb_lens_red", 0.56, 0.11, 0.27, (-0.37, LBY + 0.1, LBZ), RED, bevel=0.035, segs=3))
add(box("lb_lens_blue", 0.56, 0.11, 0.27, (0.37, LBY + 0.1, LBZ), BLUE, bevel=0.035, segs=3))
add(box("lb_centre", 0.16, 0.1, 0.25, (0, LBY + 0.095, LBZ), LENS, bevel=0.02))
add(box("lb_speaker", 0.12, 0.07, 0.06, (0, LBY + 0.08, LBZ - 0.16), STEEL, bevel=0.01))
for x in (-0.55, -0.37, -0.19, 0.19, 0.37, 0.55):
    add(box("lb_rib", 0.012, 0.115, 0.275, (x, LBY + 0.1, LBZ), STEEL))
add(pipe("antenna", [(-0.6, TOP, 0.05), (-0.6, TOP + 0.75, 0.12)], 0.005, STEEL))

# pillar spotlight on the driver's (right) A-pillar
add(pipe("spot_arm", [(0.95, BELT + 0.28, WS0 + 0.22), (1.03, BELT + 0.32, WS0 + 0.2)], 0.012, CHROME))
add(cyl("spot_pillar", 0.065, 0.11, (1.05, BELT + 0.33, WS0 + 0.12), "z", CHROME, verts=18, bevel=0.01))
add(cyl("spot_pillar_lens", 0.055, 0.01, (1.05, BELT + 0.33, WS0 + 0.06), "z", HEAD, verts=18))

# ---- front end ------------------------------------------------------------------------
FZ = -2.645
add(box("grille", 0.86, 0.26, 0.03, (0, GY + 0.86, FZ), STEEL, bevel=0.01))
for i in range(4):
    add(box("grille_bar", 0.82, 0.018, 0.012, (0, GY + 0.76 + i * 0.065, FZ - 0.018), CHROME))
for sx in (-1, 1):
    add(box("head_housing", 0.34, 0.17, 0.05, (sx * 0.62, GY + 0.88, FZ + 0.03), STEEL, bevel=0.02))
    add(box("head_lens", 0.3, 0.13, 0.02, (sx * 0.62, GY + 0.88, FZ - 0.005), HEAD, bevel=0.01))
    add(box("indicator_f", 0.12, 0.05, 0.03, (sx * 0.7, GY + 0.66, FZ + 0.02), AMBER))
    add(cyl("fog", 0.05, 0.03, (sx * 0.62, GY + 0.56, FZ - 0.03), "z", HEAD, verts=16))
add(box("bumper_f", 1.76, 0.18, 0.12, (0, GY + 0.56, FZ), NAVY_D, bevel=0.03))
add(box("skid", 1.0, 0.04, 0.4, (0, GY + 0.4, -2.45), STEEL))
add(box("plate_f", 0.5, 0.12, 0.012, (0, GY + 0.58, FZ - 0.065), PLATE))
# bull bar: black tube hoop with uprights, cross rails and two spotlights on top
BZ = -2.78
for sx in (-1, 1):
    add(pipe("bb_upright", [(sx * 0.42, GY + 0.45, BZ + 0.08), (sx * 0.42, GY + 0.5, BZ), (sx * 0.42, GY + 1.06, BZ),
                            (sx * 0.3, GY + 1.12, BZ + 0.02)], 0.035, STEEL, smooth_pts=True))
    add(pipe("bb_wing", [(sx * 0.42, GY + 0.62, BZ), (sx * 0.72, GY + 0.6, BZ + 0.06), (sx * 0.84, GY + 0.55, BZ + 0.18)],
             0.03, STEEL, smooth_pts=True))
    add(pipe("bb_mount", [(sx * 0.42, GY + 0.5, BZ), (sx * 0.42, GY + 0.5, FZ + 0.05)], 0.03, STEEL))
    add(cyl("bb_spot", 0.085, 0.11, (sx * 0.4, GY + 1.22, BZ + 0.02), "z", STEEL, verts=20, bevel=0.01))
    add(cyl("bb_spot_lens", 0.072, 0.012, (sx * 0.4, GY + 1.22, BZ - 0.04), "z", HEAD, verts=20))
    add(box("bb_spot_stem", 0.03, 0.08, 0.03, (sx * 0.4, GY + 1.13, BZ + 0.02), STEEL))
add(pipe("bb_top", [(-0.3, GY + 1.12, BZ + 0.02), (0.3, GY + 1.12, BZ + 0.02)], 0.035, STEEL))
for y in (GY + 0.72, GY + 0.9):
    add(pipe("bb_rail", [(-0.42, y, BZ), (0.42, y, BZ)], 0.022, STEEL))

# ---- interior (visible through the tinted glass); right-hand drive ---------------------
add(box("dash", 1.7, 0.2, 0.36, (0, BELT + 0.05, WS0 + 0.25), PLASTIC, bevel=0.03))
add(box("cluster", 0.4, 0.1, 0.06, (0.42, BELT + 0.17, WS0 + 0.35), STEEL, bevel=0.01))
add(torus("steering", 0.18, 0.018, (0.42, BELT + 0.12, -1.0), "z", PLASTIC, major=20, minor=6))
add(pipe("steer_col", [(0.42, BELT + 0.12, -1.0), (0.42, BELT + 0.03, -1.18)], 0.03, PLASTIC))
add(box("console", 0.22, 0.25, 0.9, (0, GY + 0.92, -0.75), PLASTIC, bevel=0.02))
add(box("radio", 0.18, 0.08, 0.12, (0, GY + 1.12, -1.0), STEEL))
for sx in (-1, 1):
    add(box("seat_cushion", 0.48, 0.12, 0.5, (sx * 0.42, GY + 0.92, -0.5), SEATM, bevel=0.04, segs=3))
    add(box("seat_back", 0.48, 0.6, 0.12, (sx * 0.42, GY + 1.28, -0.22), SEATM, bevel=0.04, segs=3, rot=(-0.15, 0, 0)))
    add(box("headrest", 0.26, 0.16, 0.1, (sx * 0.42, GY + 1.66, -0.17), SEATM, bevel=0.03))
add(box("rear_cushion", 1.6, 0.12, 0.46, (0, GY + 0.94, -0.05), SEATM, bevel=0.04, segs=3))
add(box("rear_back", 1.6, 0.55, 0.1, (0, GY + 1.3, 0.12), SEATM, bevel=0.04, segs=3))
add(box("cab_floor", 1.76, 0.04, 2.0, (0, GY + 0.62, -0.6), BEDLINER))

# ---- open cargo bed -----------------------------------------------------------------
BF = GY + 0.74  # bed floor
add(box("bed_floor", 1.72, 0.03, 2.3, (0, BF + 0.015, 1.39), BEDLINER))
for i in range(7):
    add(box("bed_rib", 0.04, 0.012, 2.25, (-0.72 + i * 0.24, BF + 0.035, 1.39), BEDLINER))
# wheel tubs intruding into the bed
for sx in (-1, 1):
    add(box("wheel_tub", 0.24, 0.24, 0.92, (sx * 0.74, BF + 0.12, WZ), BEDLINER, bevel=0.06, segs=3))
# bed rail caps
for sx in (-1, 1):
    add(box("rail_cap", 0.1, 0.03, 2.4, (sx * 0.9, BELT + 0.015, 1.39), PLASTIC))
add(box("rail_cap_r", 1.86, 0.03, 0.08, (0, BELT + 0.015, 2.56), PLASTIC))
add(box("rail_cap_f", 1.86, 0.03, 0.06, (0, BELT + 0.015, CABR + 0.06), PLASTIC))
# benches along both sides, officers sit facing inward
for sx in (-1, 1):
    x = sx * 0.66
    add(box("bench", 0.3, 0.05, 1.5, (x, BF + 0.42, 1.12), BENCH, bevel=0.01))
    for z in (0.5, 1.12, 1.74):
        if abs(z - WZ) > 0.5:
            add(box("bench_leg", 0.04, 0.4, 0.04, (x - sx * 0.08, BF + 0.2, z), STEEL))
    add(box("bench_back", 0.04, 0.18, 1.5, (sx * 0.83, BF + 0.66, 1.12), BENCH, bevel=0.008))
    for z in (0.5, 1.12, 1.74):
        add(box("bench_back_post", 0.03, 0.3, 0.03, (sx * 0.845, BF + 0.55, z), STEEL))
    add(pipe("grab_rail", [(sx * 0.86, BELT + 0.03, 0.4), (sx * 0.86, BELT + 0.28, 0.5), (sx * 0.86, BELT + 0.28, 2.3),
                           (sx * 0.86, BELT + 0.03, 2.4)], 0.02, CHROME))
# roll bar hoop right behind the cab, with braces to the bed rails
RBZ = 0.42
add(pipe("roll_bar", [(-0.86, BELT + 0.03, RBZ), (-0.82, TOP + 0.02, RBZ), (0.82, TOP + 0.02, RBZ), (0.86, BELT + 0.03, RBZ)],
         0.04, STEEL))
for sx in (-1, 1):
    add(pipe("roll_brace", [(sx * 0.84, TOP - 0.04, RBZ), (sx * 0.86, BELT + 0.03, 1.15)], 0.03, STEEL))
add(pipe("roll_cross", [(-0.83, TOP - 0.2, RBZ), (0.83, TOP - 0.2, RBZ)], 0.025, STEEL))
# rear-facing work lights on the roll bar
for sx in (-1, 1):
    add(box("work_light", 0.16, 0.1, 0.08, (sx * 0.45, TOP + 0.1, RBZ), STEEL, bevel=0.01))
    add(box("work_lens", 0.13, 0.07, 0.01, (sx * 0.45, TOP + 0.1, RBZ - 0.045), LENS))

# tailgate detail
add(box("tg_seam", 1.7, 0.008, 0.008, (0, BELT - 0.6, 2.603), NAVY_D))
add(box("tg_handle", 0.22, 0.06, 0.02, (0, BELT - 0.1, 2.61), STEEL, bevel=0.008))
for sx in (-1, 1):
    add(box("tail_light", 0.12, 0.4, 0.04, (sx * 0.86, GY + 0.92, 2.6), BRAKE, bevel=0.012))
    add(box("tail_ind", 0.1, 0.08, 0.03, (sx * 0.86, GY + 0.68, 2.61), AMBER))
add(box("bumper_r", 1.84, 0.12, 0.16, (0, GY + 0.5, 2.62), STEEL, bevel=0.02))
add(box("step_r", 0.5, 0.03, 0.18, (0, GY + 0.57, 2.66), CHROME))
add(box("plate_r", 0.5, 0.14, 0.012, (0, GY + 0.66, 2.613), PLATE))
add(box("tow_hitch", 0.08, 0.08, 0.18, (0, GY + 0.42, 2.72), STEEL))

# ---- underside -------------------------------------------------------------------------
for sx in (-1, 1):
    add(box("frame_rail", 0.08, 0.16, 4.8, (sx * 0.5, GY + 0.36, 0.0), STEEL))
add(cyl("rear_axle", 0.05, 1.6, (0, HUB, WZ), "x", STEEL, verts=10))
add(sphere("diff", 0.14, (0, HUB, WZ), STEEL, scale=(1, 0.9, 0.8), segs=12))
add(cyl("front_axle", 0.04, 1.6, (0, HUB, -WZ), "x", STEEL, verts=10))
add(box("fuel_tank", 0.5, 0.24, 0.8, (-0.55, GY + 0.38, 0.9), STEEL, bevel=0.03))
add(pipe("exhaust", [(0.3, GY + 0.33, -1.2), (0.32, GY + 0.3, 1.2), (0.7, GY + 0.3, 2.3), (0.7, GY + 0.3, 2.62)], 0.03, EXH))
for sx in (-1, 1):
    for sz in (-1, 1):
        add(box("mudflap", 0.26, 0.22, 0.012, (sx * 0.85, GY + 0.16, sz * WZ + 0.52), RUBBER))

body = join("body", parts)
# driver anchor (right-hand drive): the "sit" pose puts hips ~0.52 m above this point, on the cushion
meta(body, seat=[0.42, round(GY + 0.98 - 0.52, 3), -0.5], exit=[1.6, 0.0, -0.6], pose="sit")

# ---- wheel template (origin at hub, axle along x) -----------------------------------------
w = []
w.append(torus("tyre", R - 0.12, 0.12, (0, 0, 0), "x", RUBBER, major=36, minor=12))
w[-1].scale.x = 1.05
w.append(cyl("tread", R - 0.005, 0.2, (0, 0, 0), "x", RUBBER, verts=36))
for i in range(28):
    a = 2 * math.pi * i / 28
    w.append(box("lug", 0.08, 0.03, 0.06, (0.06 if i % 2 else -0.06, math.sin(a) * (R - 0.005), math.cos(a) * (R - 0.005)),
                 RUBBER, rot=(a, 0, 0)))
RIM = mat("rim_silver", 0xa9aeb3, 0.3, 0.85)
w.append(cyl("rim", 0.24, 0.2, (0, 0, 0), "x", RIM, verts=28))
w.append(cyl("rim_dish", 0.2, 0.22, (0, 0, 0), "x", mat("rim_dark", 0x3a3d40, 0.4, 0.7), verts=24))
for i in range(6):
    a = 2 * math.pi * i / 6
    w.append(box("spoke", 0.23, 0.05, 0.12, (0, math.sin(a) * 0.13, math.cos(a) * 0.13), RIM, rot=(a, 0, 0)))
    w.append(cyl("nut", 0.014, 0.24, (0, math.sin(a + 0.5) * 0.06, math.cos(a + 0.5) * 0.06), "x", CHROME, verts=6))
w.append(cyl("hubcap", 0.045, 0.25, (0, 0, 0), "x", CHROME, verts=16))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
