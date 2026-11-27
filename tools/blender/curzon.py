"""Curzon Hall, University of Dhaka, 1904.

The red-brick Indo-Saracenic hall on its OpenStreetMap footprint "Curzon Hall" (centroid
world 908.7, 1837.9; about 94 x 48 m). Local axes match the game (-z north, +x east).

  - a two-storey main range with arcaded verandahs of cusped and horseshoe Mughal arches
    on both long faces, and taller end pavilions with jharokha windows
  - the polygonal central hall projecting north under a dome
  - the projecting south porch with its tall cusped entrance arch
  - chhatri kiosks on the pavilion corners and the porch, white stone trim throughout
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

BRICK = mat("curzon_brick", 0x8c3220, 0.9)
TRIM = mat("cream_stone", 0xe8dcc0, 0.7)
DARK = mat("recess", 0x2a1d1a, 0.9)
DOME = mat("dome_plaster", 0xd9ccb0, 0.6)
STONE = mat("plinth", 0xb9ab95, 0.9)
METAL = mat("finial", 0x9c7b45, 0.35, 0.7)
ROOF = mat("lime_terrace", 0x948a7c, 0.95)


def cut(target, cutters):
    """lib.cut, but the recess faces keep the cutter's dark material (Boolean TRANSFER mode)."""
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


def ring(name, xc, zc, w, d, y, t, m, edge=0.6):
    """Hollow rectangular band (a parapet coping) so the flat roof inside stays visible."""
    return [box(name, w, t, edge, (xc, y, zc - d / 2 + edge / 2), m), box(name, w, t, edge, (xc, y, zc + d / 2 - edge / 2), m),
            box(name, edge, t, d, (xc - w / 2 + edge / 2, y, zc), m), box(name, edge, t, d, (xc + w / 2 - edge / 2, y, zc), m)]


def at(ob, x, y, z, yaw=0.0):
    ob.location = G(x, y, z)
    ob.rotation_euler = (0, 0, yaw)
    return ob


def horseshoe(w, base, top, cusps=0, seg=18):
    """Mughal horseshoe arch (the arc runs past the semicircle), optionally cusped (scalloped)."""
    th = math.radians(22)
    R = (w / 2) / math.cos(th)
    cy = top - R
    spring = cy - R * math.sin(th)
    pts = [(-w / 2, base), (w / 2, base), (w / 2, spring)]
    a0, a1 = -th, math.pi + th
    for i in range(1, seg):
        t = i / seg
        a = a0 + (a1 - a0) * t
        r = R
        if cusps:
            r = R * (0.9 + 0.1 * abs(math.sin(cusps * math.pi * t)))
        pts.append((r * math.cos(a), cy + r * math.sin(a)))
    pts.append((-w / 2, spring))
    return pts


def onion(name, r, base, h, cx, cz, m, seg=20):
    """Bulbous dome on a ring of radius r at height base."""
    prof = [(1.0, 0), (1.12, 0.18), (1.1, 0.38), (0.92, 0.58), (0.62, 0.78), (0.3, 0.92), (0.06, 1.0)]
    rings = [[(cx + r * f * math.cos(2 * math.pi * k / seg), base + h * y, cz + r * f * math.sin(2 * math.pi * k / seg))
              for k in range(seg)] for f, y in prof]
    return loft(name, rings, m)


def kiosk(x, z, y0, r):
    """Chhatri: cream posts, a deep eave and a little onion dome with a finial."""
    out = [flat(cyl("chhatri_base", r, 0.5, (x, y0 + 0.25, z), "y", TRIM, verts=8))]
    for k in range(8):
        a = 2 * math.pi * k / 8
        out.append(box("post", 0.22, 1.8, 0.22, (x + math.cos(a) * r * 0.8, y0 + 1.4, z + math.sin(a) * r * 0.8), TRIM))
    out.append(flat(cyl("eave", r * 1.25, 0.25, (x, y0 + 2.4, z), "y", TRIM, verts=8)))
    out.append(onion("chhatri_dome", r * 0.9, y0 + 2.5, r * 1.5, x, z, DOME, seg=12))
    out.append(cyl("finial", 0.06, 0.8, (x, y0 + 2.5 + r * 1.5 + 0.35, z), "y", METAL, verts=6))
    return out


def arcade(x0, x1, face, n, y0, h, w, cusps, depth=1.8, axis="z"):
    """n arch cutters evenly spaced along a face (axis 'z': face is a z plane, run along x)."""
    out = []
    for k in range(n):
        t = x0 + (k + 0.5) * (x1 - x0) / n
        c = prism("arch", horseshoe(w, y0, y0 + h, cusps), axis, depth, DARK)
        if axis == "z":
            at(c, t, 0, face)
        else:
            at(c, face, 0, t)
        out.append(c)
    return out


def pilasters(x0, x1, face, n, y0, h, axis="z", sgn=1):
    """Cream piers between the arches, standing slightly proud of the brick."""
    out = []
    for k in range(n + 1):
        t = x0 + k * (x1 - x0) / n
        if axis == "z":
            out.append(box("pier", 0.45, h, 0.3, (t, y0 + h / 2, face + sgn * 0.12), TRIM))
        else:
            out.append(box("pier", 0.3, h, 0.45, (face + sgn * 0.12, y0 + h / 2, t), TRIM))
    return out


parts = []
P = 0.9  # plinth height
F1 = P + 5.4  # first-floor line
H = P + 11.0  # main eaves
HP = P + 13.0  # pavilion eaves

# ---- footprint pieces (local metres from the OSM centroid) ------------------------------
MX0, MX1, MZ0, MZ1 = -35.1, 37.0, -5.6, 16.9  # main range
WX0, WX1 = -45.3, -35.1  # west pavilion
EX0, EX1 = 37.0, 48.4  # east pavilion
PZ0, PZ1 = -9.2, 16.9  # pavilion north/south faces
SX0, SX1, SZ1 = -13.9, 14.2, 23.1  # south porch
CX0, CX1, CZ0 = -16.4, 13.7, -14.0  # central hall block (north)
CX = (CX0 + CX1) / 2

parts.append(box("plinth", EX1 - WX0 + 1.2, P, PZ1 - PZ0 + 1.2, ((WX0 + EX1) / 2, P / 2, (PZ0 + PZ1) / 2), STONE))

# main range with two arcaded storeys on both long faces
main = box("main", MX1 - MX0, H - P, MZ1 - MZ0, ((MX0 + MX1) / 2, P + (H - P) / 2, (MZ0 + MZ1) / 2), BRICK)
mc = []
for (a, b) in ((MX0, CX0), (CX1, MX1)):
    n = max(3, round((b - a) / 3.8))
    mc += arcade(a, b, MZ0, n, P, 4.3, 2.6, 3)
    mc += arcade(a, b, MZ0, n, F1 + 0.3, 3.8, 2.4, 0)
    parts += pilasters(a, b, MZ0, n, P, H - P, sgn=-1)
for (a, b) in ((MX0, SX0), (SX1, MX1)):
    n = max(3, round((b - a) / 3.8))
    mc += arcade(a, b, MZ1, n, P, 4.3, 2.6, 3)
    mc += arcade(a, b, MZ1, n, F1 + 0.3, 3.8, 2.4, 0)
    parts += pilasters(a, b, MZ1, n, P, H - P, sgn=1)
cut(main, mc)
parts.append(main)
parts.append(box("floor_band", MX1 - MX0, 0.45, MZ1 - MZ0 + 0.5, ((MX0 + MX1) / 2, F1, (MZ0 + MZ1) / 2), TRIM))
parts.append(box("chhajja", MX1 - MX0, 0.25, MZ1 - MZ0 + 2.2, ((MX0 + MX1) / 2, H - 0.2, (MZ0 + MZ1) / 2), TRIM))
parts.append(box("parapet", MX1 - MX0, 1.0, MZ1 - MZ0 + 0.3, ((MX0 + MX1) / 2, H + 0.5, (MZ0 + MZ1) / 2), BRICK))
parts.append(plane("roof", MX1 - MX0 - 0.2, MZ1 - MZ0, ((MX0 + MX1) / 2, H + 1.02, (MZ0 + MZ1) / 2), ROOF, "+y"))
parts += ring("parapet_cap", (MX0 + MX1) / 2, (MZ0 + MZ1) / 2, MX1 - MX0, MZ1 - MZ0 + 0.5, H + 1.1, 0.2, TRIM)
k = MX0 + 1.5
while k < MX1 - 1:  # little cream pinnacles along the parapet
    for z in (MZ0, MZ1):
        if not (CX0 - 1 < k < CX1 + 1 and z == MZ0) and not (SX0 - 1 < k < SX1 + 1 and z == MZ1):
            parts.append(box("pinnacle", 0.35, 0.9, 0.35, (k, H + 1.6, z), TRIM))
    k += 3.8

# end pavilions: taller, with jharokha windows and chhatris on the corners
for (x0, x1) in ((WX0, WX1), (EX0, EX1)):
    xc, w = (x0 + x1) / 2, x1 - x0
    zc, d = (PZ0 + PZ1) / 2, PZ1 - PZ0
    pav = box("pavilion", w, HP - P, d, (xc, P + (HP - P) / 2, zc), BRICK)
    pc = []
    for face in (PZ0, PZ1):  # big cusped arch below, horseshoe window above
        c = prism("p_arch", horseshoe(4.4, P, P + 5.2, 5), "z", 1.8, DARK)
        pc.append(at(c, xc, 0, face))
        c = prism("p_win", horseshoe(2.4, F1 + 1.2, F1 + 4.6, 0), "z", 1.8, DARK)
        pc.append(at(c, xc, 0, face))
    outer = x0 if x0 < 0 else x1
    pc += arcade(PZ0 + 2, PZ1 - 2, outer, 5, P, 4.3, 2.6, 3, axis="x")
    pc += arcade(PZ0 + 2, PZ1 - 2, outer, 5, F1 + 0.3, 3.8, 2.4, 0, axis="x")
    cut(pav, pc)
    parts.append(pav)
    sgn = -1 if x0 < 0 else 1
    parts += pilasters(PZ0 + 2, PZ1 - 2, outer, 5, P, HP - P, axis="x", sgn=sgn)
    for (xx, zz) in ((x0, PZ0), (x1, PZ0), (x0, PZ1), (x1, PZ1)):  # corner quoins in cream
        parts.append(box("quoin", 0.7, HP - P, 0.7, (xx, P + (HP - P) / 2, zz), TRIM))
    parts.append(box("p_band", w + 0.4, 0.45, d + 0.4, (xc, F1, zc), TRIM))
    parts.append(box("p_chhajja", w + 2.0, 0.25, d + 2.0, (xc, HP - 0.2, zc), TRIM))
    parts.append(box("p_parapet", w + 0.3, 1.0, d + 0.3, (xc, HP + 0.5, zc), BRICK))
    parts.append(plane("p_roof", w, d, (xc, HP + 1.02, zc), ROOF, "+y"))
    parts += ring("p_cap", xc, zc, w + 0.5, d + 0.5, HP + 1.1, 0.2, TRIM)
    for face, s in ((PZ0, -1), (PZ1, 1)):  # jharokha: corbelled balcony with a curved hood
        jz = face + s * 0.9
        parts.append(box("jharokha_base", 3.2, 0.4, 1.8, (xc, F1 + 0.9, jz), TRIM))
        for dx in (-1.4, 1.4):
            parts.append(box("jharokha_post", 0.25, 3.0, 0.25, (xc + dx, F1 + 2.6, jz + s * 0.7), TRIM))
        parts.append(box("jharokha_hood", 3.6, 0.35, 2.0, (xc, F1 + 4.2, jz), TRIM))
        parts.append(onion("jharokha_dome", 0.9, F1 + 4.35, 1.2, xc, jz, DOME, seg=10))
    for (xx, zz) in ((x0 + 0.8, PZ0 + 0.8), (x1 - 0.8, PZ0 + 0.8), (x0 + 0.8, PZ1 - 0.8), (x1 - 0.8, PZ1 - 0.8)):
        parts += kiosk(xx, zz, HP + 1.2, 1.1)

# ---- the central hall, projecting north as a half-octagon under a dome -------------------
CH = P + 12.5
hall_pts = [(CX0, -5.0), (CX0, CZ0), (-3.1, -24.4), (1.2, -24.4), (CX1, -13.5), (CX1, -5.0)]
verts = [(x, z) for x, z in hall_pts]
rings = [[(x, y, z) for x, z in verts] for y in (P, CH)]
hall = flat(loft("hall", rings, BRICK, smooth=False))
hc = []
for i in range(1, len(hall_pts) - 2):  # one big cusped arch per outer face, window above
    (ax, az), (bx, bz) = hall_pts[i], hall_pts[i + 1]
    L = math.hypot(bx - ax, bz - az)
    if L < 3:
        continue
    yaw = math.atan2(-(bz - az), bx - ax)
    mx, mz = (ax + bx) / 2, (az + bz) / 2
    nw = 1 if L < 10 else 2
    for j in range(nw):
        f = (j + 0.5) / nw
        px, pz = ax + (bx - ax) * f, az + (bz - az) * f
        c = prism("h_arch", horseshoe(min(4.0, L / nw - 1.6), P, P + 5.0, 5), "z", 2.0, DARK)
        hc.append(at(c, px, 0, pz, yaw))
        c = prism("h_win", horseshoe(min(2.4, L / nw - 2.0), F1 + 1.0, F1 + 4.8, 0), "z", 2.0, DARK)
        hc.append(at(c, px, 0, pz, yaw))
for (x, z) in ((CX0, -9.5), (CX1, -9.5)):  # side windows of the hall block
    for y0, hh in ((P, 4.3), (F1 + 0.3, 3.8)):
        c = prism("h_side", horseshoe(2.4, y0, y0 + hh, 0), "x", 2.0, DARK)
        hc.append(at(c, x, 0, z))
cut(hall, hc)
parts.append(hall)
band = lambda y, t, grow: [[(x * (1 + grow / 30), yy, z + (z + 5) * grow / 20) for x, z in verts] for yy in (y, y + t)]
for y, t, g, m in ((F1 - 0.2, 0.45, 0.4, TRIM), (CH - 0.2, 0.3, 1.2, TRIM), (CH, 1.1, 0.2, BRICK), (CH + 1.1, 0.2, 0.4, ROOF)):
    parts.append(flat(loft("hall_band", band(y, t, g), m, smooth=False)))
for (x, z) in hall_pts[1:-1]:  # cream corner shafts carrying small kiosks
    parts.append(flat(cyl("shaft", 0.55, CH - P + 1.6, (x, P + (CH - P + 1.6) / 2, z), "y", TRIM, verts=8)))
    parts += kiosk(x, z, CH + 1.6, 0.8)
DZ = -12.5
parts.append(flat(cyl("drum", 5.0, 2.6, (CX, CH + 1.3, DZ), "y", BRICK, verts=16)))
dc = []
for k in range(8):
    a = 2 * math.pi * (k + 0.5) / 8
    c = prism("drum_win", horseshoe(1.2, CH + 0.4, CH + 2.2, 0), "z", 2.0, DARK)
    dc.append(at(c, CX + 5.0 * math.cos(a), 0, DZ + 5.0 * math.sin(a), math.pi / 2 - a))
drum = parts[-1]
cut(drum, dc)
parts.append(flat(cyl("drum_cap", 5.3, 0.3, (CX, CH + 2.75, DZ), "y", TRIM, verts=16)))
parts.append(onion("hall_dome", 4.7, CH + 2.9, 6.5, CX, DZ, DOME, seg=20))
parts.append(cyl("hall_finial", 0.12, 2.0, (CX, CH + 9.9, DZ), "y", METAL, verts=8))
parts.append(sphere("hall_finial_ball", 0.3, (CX, CH + 9.5, DZ), METAL, segs=10))

# ---- the south porch with its tall entrance arch ---------------------------------------
SH = P + 14.0
sxc, sw = (SX0 + SX1) / 2, SX1 - SX0
szc, sd = (MZ1 - 1 + SZ1) / 2, SZ1 - MZ1 + 1
porch = box("porch", sw, SH - P, sd, (sxc, P + (SH - P) / 2, szc), BRICK)
sc = [at(prism("entrance", horseshoe(7.0, P, P + 10.5, 7), "z", 3.0, DARK), sxc, 0, SZ1)]
for dx in (-9.2, 9.2):
    sc.append(at(prism("s_arch", horseshoe(2.8, P, P + 4.5, 3), "z", 1.8, DARK), sxc + dx, 0, SZ1))
    sc.append(at(prism("s_win", horseshoe(2.2, F1 + 0.5, F1 + 4.2, 0), "z", 1.8, DARK), sxc + dx, 0, SZ1))
for x in (SX0, SX1):
    sc.append(at(prism("s_side", horseshoe(2.6, P, P + 4.3, 3), "x", 1.8, DARK), x, 0, MZ1 + 3.1))
cut(porch, sc)
parts.append(porch)
parts.append(box("entrance_frame_l", 0.8, 11.5, 0.5, (sxc - 4.3, P + 5.75, SZ1 + 0.2), TRIM))
parts.append(box("entrance_frame_r", 0.8, 11.5, 0.5, (sxc + 4.3, P + 5.75, SZ1 + 0.2), TRIM))
parts.append(box("entrance_lintel", 9.4, 0.7, 0.5, (sxc, P + 11.6, SZ1 + 0.2), TRIM))
for y, t, g in ((F1, 0.45, 0.4), (SH - 0.2, 0.25, 2.0)):
    parts.append(box("s_band", sw + g, t, sd + g, (sxc, y, szc), TRIM))
parts.append(box("s_parapet", sw + 0.3, 1.2, sd + 0.3, (sxc, SH + 0.6, szc), BRICK))
parts.append(plane("s_roof", sw, sd, (sxc, SH + 1.22, szc), ROOF, "+y"))
parts += ring("s_cap", sxc, szc, sw + 0.5, sd + 0.5, SH + 1.3, 0.2, TRIM)
for x in (SX0, SX1):  # flanking minaret-shafts with chhatris over the porch
    parts.append(flat(cyl("s_shaft", 0.8, SH - P + 2.5, (x, P + (SH - P + 2.5) / 2, SZ1), "y", TRIM, verts=8)))
    parts += kiosk(x, SZ1, SH + 2.5, 1.2)
for dx in (-4.5, 4.5):  # pair of small domes over the entrance bay
    parts += kiosk(sxc + dx, szc, SH + 1.4, 1.5)
parts.append(box("steps", 9.0, P, 3.0, (sxc, P / 2, SZ1 + 1.5), STONE))

curzon = join("curzon", parts)
meta(curzon, landmark="curzon")
export(out_path(), [curzon])
