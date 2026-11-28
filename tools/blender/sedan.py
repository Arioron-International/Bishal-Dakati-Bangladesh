"""Dhaka private car: a generic early-2000s Japanese-style compact four-door sedan (no make, no badges).

Matches SPECS.sedan in src/physics/vehicle.ts: half extents (0.9, 0.4, 2.1), wheel radius 0.35,
suspension rest 0.35 and the default quad() wheel layout: x = +-0.8, z = +-1.6.
Wheel hubs rest at y = -0.4 + 0.1 - 0.35 = -0.65, so the ground sits at y = -1.0 in chassis-local space.
Right-hand drive: the driver sits on the right (+x).

The paint material is named `paint` so a vehicle can recolour it through MaterialSlots.recolour.
"""
import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403
from lib import G  # noqa: E402

reset()
GY = -1.0  # ground
R = 0.35  # wheel radius
WX, WZ = 0.8, 1.6  # wheel positions (quad() defaults for this spec)
HUB = GY + R

# ---- materials -------------------------------------------------------------
PAINT = mat("paint", 0xd0d3d6, 0.28, 0.55)  # recoloured per vehicle
TRIM = mat("trim_black", 0x161718, 0.55, 0.2)  # window frames, rub strips, grille
PLASTIC = mat("plastic_grey", 0x2a2c2e, 0.75)
CHROME = mat("chrome", 0xd8dcde, 0.15, 1.0)
GLASS = mat("glass_tint", 0x10161a, 0.05, 0.4, alpha=0.62)
MIRROR = mat("mirror_glass", 0x9aa4aa, 0.05, 1.0)
INTERIOR = mat("interior", 0x2b2a28, 0.85)
SEAT = mat("seat_fabric", 0x4a4640, 0.9)
RUBBER = mat("rubber", 0x141414, 0.92)
AMBER = mat("amber", 0xff9800, 0.3, emit=0.3)
HEAD = mat("headlight", 0xfff6dc, 0.1, emit=1.0)
BRAKE = mat("brakelight", 0xb00000, 0.3, emit=0.6)
PLATE = mat("plate", 0xffffff, 0.5)
REVERSE = mat("lens_clear", 0xe8e8e8, 0.1, 0.2)
EXHAUST = mat("exhaust", 0x3a3530, 0.6, 0.7)

parts = []
add = parts.append


def skin(name, sections, mats, mat_of, cap_mat=0):
    """Loft closed rings (equal point counts) with a material per face: mat_of(span, segment) -> index."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = [[bm.verts.new(G(*p)) for p in ring] for ring in sections]
    n = len(sections[0])
    for j, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(n):
            k = (i + 1) % n
            f = bm.faces.new((a[i], a[k], b[k], b[i]))
            f.material_index = mat_of(j, i)
            f.smooth = True
    for ring in (rings[0], list(reversed(rings[-1]))):
        f = bm.faces.new(list(reversed(ring)) if ring is rings[0] else ring)
        f.material_index = cap_mat
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for m in mats:
        ob.data.materials.append(m)
    return ob


# ---- lower body: one smooth shell from front fascia to rear panel -------------
# (z, half width, bottom y, top y): bumper nose, hood rising to the cowl, beltline, boot, rear panel
LOWER = [
    (-2.15, 0.76, 0.30, 0.70),
    (-2.11, 0.83, 0.25, 0.75),
    (-1.98, 0.86, 0.23, 0.79),
    (-1.70, 0.87, 0.22, 0.83),
    (-1.30, 0.875, 0.22, 0.87),
    (-0.86, 0.88, 0.22, 0.91),
    (-0.40, 0.885, 0.22, 0.92),
    (0.40, 0.885, 0.22, 0.93),
    (1.20, 0.88, 0.22, 0.94),
    (1.55, 0.875, 0.23, 0.95),
    (1.85, 0.865, 0.25, 0.945),
    (2.04, 0.85, 0.28, 0.93),
    (2.12, 0.82, 0.30, 0.90),
    (2.15, 0.76, 0.33, 0.86),
]
NP = 32  # ring points


def body_ring(z, w, y0, y1, crown=0.025):
    """Rounded, slightly tumblehomed cross-section of the lower body."""
    yc, h = (y0 + y1) / 2, (y1 - y0) / 2
    pts = []
    for i in range(NP):
        t = 2 * math.pi * i / NP
        c, s = math.cos(t), math.sin(t)
        x = math.copysign(abs(c) ** 0.22, c)
        y = math.copysign(abs(s) ** 0.3, s)
        # tuck the sill in and the shoulder in, fullest just above the middle
        x *= w * (1 - 0.06 * (y - 0.15) ** 2)
        yy = yc + y * h + (crown * (1 - (x / w) ** 2) if y > 0 else 0)
        pts.append((x, GY + yy, z))
    return pts


lower = skin("lower", [body_ring(z, w, y0, y1) for z, w, y0, y1 in LOWER], [PAINT], lambda j, i: 0)

# wheel arches cut through the shell
cutters = [cyl("arch_cut", R + 0.07, 2.2, (0, HUB, s * WZ), "x", TRIM, verts=40) for s in (-1, 1)]
cut(lower, cutters)
add(lower)


def lower_w(z):
    for (za, wa, *_), (zb, wb, *_) in zip(LOWER, LOWER[1:]):
        if za <= z <= zb:
            return wa + (wb - wa) * (z - za) / (zb - za)
    return LOWER[-1][1]


def lower_top(z):
    for (za, _, _, ya), (zb, _, _, yb) in zip(LOWER, LOWER[1:]):
        if za <= z <= zb:
            return GY + ya + (yb - ya) * (z - za) / (zb - za) + 0.025
    return GY + LOWER[-1][3]


for s in (-1, 1):
    for wz in (-WZ, WZ):
        # dark wheel-well liner (open tube) and inner wall, so the arch doesn't show the body inside
        add(cyl("well", R + 0.065, 0.36, (s * 0.71, HUB, wz), "x", PLASTIC, verts=32, cap=False))
        add(cyl("well_wall", R + 0.07, 0.01, (s * 0.53, HUB, wz), "x", PLASTIC, verts=32))
        # slim arch lip
        arc = [(s * 0.885, HUB + math.sin(math.radians(a)) * (R + 0.075), wz + math.cos(math.radians(a)) * (R + 0.075))
               for a in range(8, 173, 12)]
        add(pipe("arch_lip", arc, 0.012, PAINT, smooth_pts=True))
        
# ---- greenhouse: windscreen, roof, rear window, pillars, side glass ---------------
# (z, top y above ground, top half width, zone) - zone 0 windscreen, 1 roof, 2 rear window
GH = [
    (-0.86, 0.945, 0.80, 0),
    (-0.62, 1.12, 0.74, 0),
    (-0.38, 1.29, 0.69, 0),
    (-0.14, 1.41, 0.665, 1),
    (0.02, 1.445, 0.66, 1),
    (0.22, 1.45, 0.66, 1),
    (0.32, 1.45, 0.66, 1),
    (0.62, 1.435, 0.655, 1),
    (0.76, 1.415, 0.65, 2),
    (1.00, 1.28, 0.66, 2),
    (1.22, 1.10, 0.70, 2),
    (1.42, 0.975, 0.76, 2),
]


def gh_ring(z, yt, wt):
    yb = lower_top(z) - 0.035
    wb = lower_w(z) - 0.035
    yt = GY + yt
    rc = min(0.07, max(0.005, (yt - yb) * 0.5))
    pts = [(-wb, yb, z), (-wt, yt - rc, z)]
    for k in (1, 2):
        a = math.radians(180 - 30 * k)
        pts.append((-wt + rc + math.cos(a) * rc, yt - rc + math.sin(a) * rc, z))
    pts += [(-wt + rc, yt, z), (0, yt + 0.02, z), (wt - rc, yt, z)]
    for k in (1, 2):
        a = math.radians(90 - 30 * k)
        pts.append((wt - rc + math.cos(a) * rc, yt - rc + math.sin(a) * rc, z))
    pts += [(wt, yt - rc, z), (wb, yb, z)]
    return pts


# segment classes for the 11-point ring: 0 side L, 1-3 corner L, 4-5 top, 6-8 corner R, 9 side R, 10 bottom
SEG = {0: "side", 1: "corner", 2: "corner", 3: "corner", 4: "top", 5: "top", 6: "corner", 7: "corner", 8: "corner",
       9: "side", 10: "bottom"}
GM = [PAINT, GLASS, TRIM, INTERIOR]


def gh_mat(j, i):
    seg = SEG.get(i, "bottom")
    z0, z1 = GH[j][0], GH[j + 1][0]
    zone = GH[j][3]
    if seg == "bottom":
        return 3
    if seg == "top":
        return 1 if zone in (0, 2) else 0
    if seg == "corner":
        return 0  # body-colour A-pillars, roof rails and C-pillars
    # side windows
    if z0 >= 0.21 and z1 <= 0.33:
        return 2  # B-pillar
    if z0 >= 0.62:
        return 0  # C-pillar
    return 1


gh = [gh_ring(z, yt, wt) for z, yt, wt, _ in GH]
assert len(gh[0]) == len(SEG)
add(skin("greenhouse", gh, GM, gh_mat, cap_mat=0))

# black window-frame strips and the chrome beltline under the side glass
for s in (-1, 1):
    belt = [(s * (lower_w(z) - 0.02), lower_top(z) - 0.012, z) for z in (-0.84, -0.4, 0.0, 0.4, 0.7)]
    add(pipe("belt_chrome", belt, 0.011, CHROME, smooth_pts=True))
    # drip rail along the roof edge
    rail = [(s * (wt + 0.005), GY + yt - 0.065, z) for z, yt, wt, _ in GH[2:9]]
    add(pipe("drip_rail", rail, 0.01, TRIM, smooth_pts=True))

# ---- interior visible through the tint -----------------------------------------------
add(box("cabin_floor", 1.6, 0.01, 2.2, (0, GY + 0.92, 0.25), INTERIOR))
add(box("dash", 1.56, 0.12, 0.34, (0, GY + 0.97, -0.68), INTERIOR, bevel=0.03))
add(box("dash_top", 1.4, 0.03, 0.1, (0, GY + 1.03, -0.78), PLASTIC))
# steering wheel on the right (RHD), tilted toward the driver
SWX, SWY, SWZ = 0.38, GY + 1.0, -0.5
add(torus("steering", 0.17, 0.016, (SWX, SWY, SWZ), "z", PLASTIC, major=24, minor=6))
select_only(parts[-1])
parts[-1].rotation_euler.x += math.radians(-25)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
add(pipe("steer_col", [(SWX, SWY, SWZ), (SWX, GY + 0.92, -0.72)], 0.025, PLASTIC))
add(box("gauges", 0.34, 0.08, 0.06, (SWX, GY + 1.06, -0.7), TRIM))
for s, sx in ((1, 0.38), (-1, -0.38)):
    # front seats: back + headrest show above the belt
    add(box("seat_back", 0.5, 0.6, 0.1, (sx, GY + 0.92, 0.32), SEAT, bevel=0.04, segs=3, rot=(-0.18, 0, 0)))
    add(box("headrest", 0.26, 0.17, 0.09, (sx, GY + 1.3, 0.37), SEAT, bevel=0.035, segs=3))
add(box("rear_bench_back", 1.36, 0.42, 0.12, (0, GY + 0.9, 1.02), SEAT, bevel=0.05, segs=3, rot=(-0.25, 0, 0)))
add(box("parcel_shelf", 1.4, 0.02, 0.28, (0, GY + 0.985, 1.32), INTERIOR))
add(box("rear_mirror", 0.2, 0.06, 0.02, (0, GY + 1.33, -0.32), PLASTIC, bevel=0.01))

# ---- doors: panel gaps, handles, rub strips, mirrors ---------------------------------------
for s in (-1, 1):
    for z in (-0.84, 0.27, 1.2):
        h = 0.62 if z < 1.0 else 0.5
        add(box("door_gap", 0.012, h, 0.008, (s * (lower_w(z) - 0.004), GY + 0.25 + h / 2 + (0.08 if z > 1 else 0), z), TRIM))
    add(box("door_gap_low", 0.012, 0.008, 2.04, (s * 0.865, GY + 0.27, 0.18), TRIM))
    for z in (-0.12, 0.98):
        add(box("handle", 0.03, 0.035, 0.16, (s * (lower_w(z) + 0.004), GY + 0.83, z), CHROME, bevel=0.012))
        add(box("handle_cup", 0.01, 0.05, 0.19, (s * (lower_w(z) - 0.002), GY + 0.83, z), TRIM))
    # body-side rub strip: black with a chrome insert
    add(box("rub_strip", 0.022, 0.045, 2.6, (s * 0.89, GY + 0.53, 0.18), TRIM, bevel=0.01))
    add(box("rub_chrome", 0.006, 0.01, 2.56, (s * 0.902, GY + 0.53, 0.18), CHROME))
    # door mirror: black base on the door, body-colour shell
    add(box("mirror_base", 0.06, 0.1, 0.16, (s * 0.88, GY + 1.0, -0.76), TRIM, bevel=0.01))
    add(box("mirror_shell", 0.2, 0.12, 0.1, (s * 0.99, GY + 1.03, -0.74), PAINT, bevel=0.035, segs=3))
    add(box("mirror_face", 0.17, 0.095, 0.005, (s * 0.995, GY + 1.03, -0.687), MIRROR))
    # side indicator repeater on the front wing
    add(box("repeater", 0.006, 0.025, 0.06, (s * (lower_w(-1.45) + 0.004), GY + 0.72, -1.45), AMBER))

# ---- front: grille, headlights, bumper, plate ---------------------------------------------
add(box("grille", 0.62, 0.11, 0.03, (0, GY + 0.61, -2.15), TRIM, bevel=0.01))
for y in (GY + 0.585, GY + 0.635):
    add(box("grille_bar", 0.58, 0.012, 0.012, (0, y, -2.168), CHROME))
add(pipe("grille_surround", [(-0.32, GY + 0.555, -2.164), (-0.32, GY + 0.668, -2.164), (0.32, GY + 0.668, -2.164),
                             (0.32, GY + 0.555, -2.164)], 0.008, CHROME, closed=True))
for s in (-1, 1):
    add(box("headlamp", 0.36, 0.12, 0.06, (s * 0.54, GY + 0.62, -2.13), HEAD, bevel=0.02, rot=(0, s * 0.12, 0)))
    add(box("headlamp_bezel", 0.385, 0.14, 0.05, (s * 0.54, GY + 0.62, -2.118), CHROME, bevel=0.02, rot=(0, s * 0.12, 0)))
    add(box("front_ind", 0.1, 0.06, 0.05, (s * 0.76, GY + 0.62, -2.065), AMBER, bevel=0.015, rot=(0, s * 0.55, 0)))
    add(cyl("fog", 0.035, 0.03, (s * 0.6, GY + 0.36, -2.235), "z", REVERSE, verts=16))
add(box("bumper_f", 1.7, 0.2, 0.14, (0, GY + 0.4, -2.17), PAINT, bevel=0.05, segs=3))
add(box("bumper_f_lip", 1.5, 0.05, 0.1, (0, GY + 0.28, -2.18), PLASTIC, bevel=0.015))
add(box("bumper_f_strip", 1.62, 0.03, 0.02, (0, GY + 0.47, -2.24), TRIM, bevel=0.008))
add(box("air_dam", 0.7, 0.06, 0.02, (0, GY + 0.34, -2.242), TRIM, bevel=0.01))
add(box("plate_f_frame", 0.52, 0.2, 0.012, (0, GY + 0.4, -2.244), TRIM, bevel=0.004))
add(plane("plate_f", 0.48, 0.18, (0, GY + 0.4, -2.252), PLATE, "-z"))
# wipers parked at the windscreen base
for x0 in (-0.55, 0.1):
    add(pipe("wiper", [(x0, GY + 0.965, -0.84), (x0 + 0.5, GY + 0.975, -0.80)], 0.007, TRIM))
add(box("cowl", 1.4, 0.01, 0.06, (0, GY + 0.94, -0.9), TRIM))

# ---- rear: tail lamps, boot garnish, bumper, plate, exhaust -----------------------------------
for s in (-1, 1):
    add(box("tail_lamp", 0.36, 0.13, 0.05, (s * 0.55, GY + 0.8, 2.135), BRAKE, bevel=0.02, rot=(0, -s * 0.12, 0)))
    add(box("tail_ind", 0.12, 0.05, 0.04, (s * 0.62, GY + 0.71, 2.13), AMBER, bevel=0.01, rot=(0, -s * 0.12, 0)))
    add(box("reverse", 0.08, 0.05, 0.04, (s * 0.44, GY + 0.71, 2.135), REVERSE, bevel=0.01))
add(box("boot_garnish", 0.66, 0.04, 0.02, (0, GY + 0.84, 2.16), CHROME, bevel=0.008))
add(box("boot_gap", 1.3, 0.008, 0.012, (0, GY + 0.95, 1.5), TRIM))
add(box("plate_r_recess", 0.54, 0.22, 0.012, (0, GY + 0.68, 2.152), TRIM, bevel=0.004))
add(plane("plate_r", 0.48, 0.18, (0, GY + 0.68, 2.16), PLATE, "+z"))
add(box("bumper_r", 1.7, 0.2, 0.14, (0, GY + 0.43, 2.17), PAINT, bevel=0.05, segs=3))
add(box("bumper_r_strip", 1.62, 0.03, 0.02, (0, GY + 0.49, 2.24), TRIM, bevel=0.008))
add(box("bumper_r_lip", 1.5, 0.05, 0.1, (0, GY + 0.31, 2.18), PLASTIC, bevel=0.015))
add(pipe("exhaust", [(-0.5, GY + 0.25, 1.4), (-0.55, GY + 0.24, 2.0), (-0.56, GY + 0.25, 2.26)], 0.03, EXHAUST))
add(box("underbody", 1.5, 0.05, 3.9, (0, GY + 0.235, 0), PLASTIC))

# Dhaka traffic: a scuffed rear corner and a bumper-to-bumper dent
add(box("scuff", 0.006, 0.05, 0.22, (0.902, GY + 0.43, 2.0), PLASTIC, rot=(0, -0.5, 0.1)))

body = join("body", parts)
# driver anchor: the "sit" pose puts hips ~0.55 m above this point; hips ~0.31 m above the ground so the head clears the roof
meta(body, seat=[0.38, GY - 0.24, 0.15], exit=[1.5, 0.0, 0.1], pose="sit")

# ---- wheel template (origin at hub, axle along x) -----------------------------------
w = []
TW = 0.2
w.append(torus("tyre", R - 0.07, 0.075, (0, 0, 0), "x", RUBBER, major=40, minor=12))
w[-1].scale.x = TW / 0.15
select_only(w[-1])
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
for i in range(30):
    a = 2 * math.pi * i / 30
    w.append(box("tread", TW * 0.9, 0.018, 0.035, (0, math.sin(a) * (R - 0.006), math.cos(a) * (R - 0.006)), RUBBER, rot=(a, 0, 0)))
w.append(cyl("rim", 0.2, 0.16, (0, 0, 0), "x", mat("rim_steel", 0x2b2d30, 0.5, 0.6), verts=28))
# plastic wheel cover, typical of the era
w.append(cyl("wheel_cover", 0.215, 0.02, (0.085, 0, 0), "x", mat("wheel_cover", 0xb8bcbf, 0.35, 0.7), verts=28, bevel=0.006))
w.append(cyl("wheel_cover_i", 0.215, 0.02, (-0.085, 0, 0), "x", mat("wheel_cover", 0xb8bcbf, 0.35, 0.7), verts=28, bevel=0.006))
for i in range(8):
    a = 2 * math.pi * i / 8
    for sx in (0.097, -0.097):
        w.append(box("vent", 0.006, 0.03, 0.07, (sx, math.sin(a) * 0.14, math.cos(a) * 0.14), TRIM, rot=(a, 0, 0)))
for sx in (0.1, -0.1):
    w.append(cyl("hub_centre", 0.045, 0.01, (sx, 0, 0), "x", CHROME, verts=18))
wheel = join("wheel", w)

export(out_path(), [body, wheel])
