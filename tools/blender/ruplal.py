"""Ruplal House (Farashganj, Old Dhaka, on the Buriganga), 1840s, bought and rebuilt by Ruplal Das.

Fitted to the two unnamed OpenStreetMap footprints under the Ruplal House point: together a
53 x 21 m block on the river road. Local +x runs along the river (about north-west to
south-east), local +z faces the Buriganga; the game rotates it onto the footprints.

What makes it read as Ruplal House: a long, faded ochre two-storey neo-classical mansion whose
whole river front is a deep verandah carried on paired Corinthian columns on both floors, a
central projecting block crowned by a pediment, end pavilions with tall shuttered windows,
white cornices and a balustraded roof line.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

OCHRE = mat("ochre_plaster", 0xd9bd7c, 0.88)
TRIM = mat("white_trim", 0xefe7d4, 0.65)
RECESS = mat("verandah", 0x7d6a4b, 0.9)
GLASS = mat("window_dark", 0x2a2b2e, 0.3, 0.2)
SHUTTER = mat("green_shutter", 0x4a6248, 0.75)
STONE = mat("plinth", 0xb9ab92, 0.9)

L, D = 52.8, 21.0  # overall length along the river, depth
HL = L / 2
GF, FF, TOP = 1.2, 7.4, 13.4
FRONT = D / 2
VER = 4.0  # verandah depth
CB = 6.5  # half-width of the central block
PAV = 4.6  # width of each end pavilion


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


def column(x, z, y0, h, r):
    """Corinthian column: base, shaft, bell capital, abacus."""
    return [
        box("col_base", r * 2.6, 0.3, r * 2.6, (x, y0 + 0.15, z), TRIM),
        cyl("col_shaft", r, h - 0.85, (x, y0 + 0.3 + (h - 0.85) / 2, z), "y", TRIM, verts=10),
        cyl("col_cap", r, 0.45, (x, y0 + h - 0.325, z), "y", TRIM, verts=10, r2=r * 1.55),
        box("col_abacus", r * 3.4, 0.1, r * 3.4, (x, y0 + h - 0.05, z), TRIM),
    ]


def balustrade(a0, a1, c, y, along="x", h=1.0, step=0.45):
    L_ = abs(a1 - a0)
    mid = (a0 + a1) / 2
    out = []
    for yy, t in ((y + 0.1, 0.2), (y + h - 0.08, 0.16)):
        out.append(box("rail", L_, t, 0.32, (mid, yy, c), TRIM) if along == "x" else box("rail", 0.32, t, L_, (c, yy, mid), TRIM))
    n = max(1, int(L_ / step))
    for i in range(n):
        a = min(a0, a1) + (i + 0.5) * L_ / n
        out.append(box("baluster", 0.14, h - 0.3, 0.14, (a, y + h / 2, c) if along == "x" else (c, y + h / 2, a), TRIM))
    return out


def openings(axis, face, xs, base, top, w, depth, m):
    out = []
    for a in xs:
        p = prism("opening", arch_pts(w, base, top, seg=10), axis, depth * 2, m)
        at(p, a, 0, face) if axis == "z" else at(p, face, 0, a)
        out.append(p)
    return out


def rect(axis, face, xs, base, top, w, depth, m):
    out = []
    for a in xs:
        p = prism("opening", [(-w / 2, base), (w / 2, base), (w / 2, top), (-w / 2, top)], axis, depth * 2, m)
        at(p, a, 0, face) if axis == "z" else at(p, face, 0, a)
        out.append(p)
    return out


parts = []
parts.append(box("plinth", L + 0.8, GF, D + 0.8, (0, GF / 2, 0), STONE))

# ---- main range: rooms behind, verandah on both floors along the river ----------------
WING = HL - CB - PAV  # length of each colonnaded range
back = box("rooms", L, TOP - GF, D - VER, (0, (TOP + GF) / 2, -VER / 2), OCHRE)
cuts = []
xs_back = [-HL + 2.0 + i * 3.4 for i in range(int((L - 4) / 3.4) + 1)]
for y0 in (GF + 1.0, FF + 1.0):
    cuts += rect("z", -D / 2, xs_back, y0, y0 + 3.4, 1.3, 0.6, GLASS)
# tall doors from the rooms onto the verandahs
xs_door = []
for s in (-1, 1):
    xs_door += [s * (CB + 1.9 + i * 3.6) for i in range(int((WING - 2) / 3.6) + 1)]
for y0, h in ((GF, 4.2), (FF, 4.0)):
    cuts += openings("z", FRONT - VER, xs_door, y0, y0 + h, 1.5, 0.4, GLASS)
cut_t(back, cuts)
parts.append(back)
for x in xs_back:  # shutters on the street side
    for y0 in (GF + 1.0, FF + 1.0):
        for s in (-1, 1):
            parts.append(box("shutter", 0.6, 3.4, 0.08, (x + s * 0.95, y0 + 1.7, -D / 2 - 0.05), SHUTTER))

# verandah floor, gallery floor, ceiling and the paired columns
for s in (-1, 1):
    cx = s * (CB + WING / 2)
    parts.append(box("ver_floor", WING, 0.12, VER, (cx, GF + 0.06, FRONT - VER / 2), STONE))
    parts.append(box("gallery", WING, 0.5, VER, (cx, FF - 0.25, FRONT - VER / 2), OCHRE))
    parts.append(box("ver_roof", WING, 0.6, VER, (cx, TOP - 0.3, FRONT - VER / 2), OCHRE))
    parts.append(box("entab_1", WING, 0.6, 0.9, (cx, FF - 0.2, FRONT - 0.45), TRIM))
    parts.append(box("entab_2", WING, 0.75, 1.0, (cx, TOP - 0.2, FRONT - 0.45), TRIM))
    n = 6
    pitch = WING / n
    pairs = [s * (CB + pitch * (i + 0.5)) for i in range(n)]
    for px in pairs:
        for dx in (-0.42, 0.42):
            parts += column(px + dx, FRONT - 0.45, GF, FF - 0.5 - GF, 0.26)
            parts += column(px + dx, FRONT - 0.45, FF, TOP - 0.55 - FF, 0.24)
    for a, b in zip(pairs, pairs[1:]):
        lo, hi = min(a, b), max(a, b)
        parts += balustrade(lo + 0.8, hi - 0.8, FRONT - 0.45, FF + 0.05, h=0.95)

# ---- central projecting block with a pediment ----------------------------------------
CP = 1.6  # projection beyond the colonnade
centre = box("centre", 2 * CB, TOP - GF + 0.8, D + CP, (0, (TOP + 0.8 + GF) / 2, CP / 2), OCHRE)
cc = []
for y0, h in ((GF, 4.8), (FF, 4.4)):
    cc += openings("z", FRONT + CP, (-3.2, 0, 3.2), y0 + (0.0 if y0 == GF else 0.4), y0 + h, 2.2, 1.4, RECESS)
cut_t(centre, cc)
parts.append(centre)
for x in (-CB + 0.35, -1.6, 1.6, CB - 0.35):  # engaged pilasters
    parts.append(box("pilaster", 0.7, TOP + 0.8 - GF, 0.35, (x, (TOP + 0.8 + GF) / 2, FRONT + CP + 0.1), TRIM))
parts.append(box("c_string", 2 * CB + 0.4, 0.35, D + CP + 0.4, (0, FF, CP / 2), TRIM))
parts.append(box("c_cornice", 2 * CB + 0.8, 0.5, D + CP + 0.6, (0, TOP + 0.75, CP / 2), TRIM))
PH = 3.2
ped = prism("pediment", [(-CB - 0.3, 0), (CB + 0.3, 0), (0, PH)], "z", 1.0, OCHRE)
parts.append(at(ped, 0, TOP + 1.0, FRONT + CP - 0.3))
ang = math.atan2(PH, CB + 0.3)
for s in (-1, 1):
    parts.append(box("rake", math.hypot(PH, CB + 0.3) + 0.4, 0.3, 1.2, (s * (CB + 0.3) / 2, TOP + 1.0 + PH / 2 + 0.12, FRONT + CP - 0.25),
                     TRIM, rot=(0, 0, -s * ang)))
parts.append(cyl("oculus", 0.8, 0.3, (0, TOP + 2.1, FRONT + CP + 0.15), "z", TRIM, verts=16))
parts.append(sphere("acroterion", 0.4, (0, TOP + 1.0 + PH + 0.5, FRONT + CP - 0.3), TRIM, segs=8))
# porch steps down to the river road
for i in range(4):
    h = GF - i * GF / 4
    parts.append(box("step", 8.0 + i * 0.6, h, 0.5, (0, h / 2, FRONT + CP + 0.25 + i * 0.5), STONE))

# ---- end pavilions: solid, tall shuttered windows, slightly proud of the colonnade ---------
for s in (-1, 1):
    cx = s * (HL - PAV / 2)
    pav = box("pavilion", PAV, TOP - GF + 0.4, D + 0.6, (cx, (TOP + 0.4 + GF) / 2, 0.3), OCHRE)
    pc = []
    for y0 in (GF + 0.9, FF + 0.9):
        pc += openings("z", FRONT + 0.6, (cx,), y0, y0 + 3.8, 1.6, 0.5, GLASS)
        pc += openings("x", s * HL, (-7.0, -3.0, 1.0, 5.0), y0, y0 + 3.6, 1.3, 0.5, GLASS)
    cut_t(pav, pc)
    parts.append(pav)
    for y0 in (GF + 0.9, FF + 0.9):
        for d in (-1, 1):
            parts.append(box("shutter", 0.75, 3.8, 0.08, (cx + d * 1.2, y0 + 1.9, FRONT + 0.65), SHUTTER))
        parts.append(box("hood", 2.4, 0.2, 0.45, (cx, y0 + 4.1, FRONT + 0.8), TRIM))
    for ex in (cx - PAV / 2 + 0.3, cx + PAV / 2 - 0.3):
        parts.append(box("quoin", 0.6, TOP + 0.4 - GF, 0.3, (ex, (TOP + 0.4 + GF) / 2, FRONT + 0.7), TRIM))
    parts.append(box("p_cornice", PAV + 0.6, 0.45, D + 1.2, (cx, TOP + 0.35, 0.3), TRIM))
    parts.append(box("p_string", PAV + 0.3, 0.3, D + 0.9, (cx, FF, 0.3), TRIM))

# ---- roof line: cornice, balustrade along the river and urns over the column pairs ---------
parts.append(box("cornice", L + 0.4, 0.45, D - VER + 0.4, (0, TOP + 0.05, -VER / 2), TRIM))
for s in (-1, 1):
    a0, a1 = s * CB, s * (HL - PAV)
    parts += balustrade(a0 + 0.3 * s, a1 - 0.3 * s, FRONT - 0.45, TOP + 0.17)
    parts += balustrade(a0 + 0.3 * s, a1 - 0.3 * s, -D / 2 + 0.2, TOP + 0.27)
    for i in range(7):
        x = s * (CB + (WING) * i / 6)
        parts.append(box("urn_ped", 0.5, 1.0, 0.5, (x, TOP + 0.7, FRONT - 0.45), TRIM))
        parts.append(sphere("urn", 0.28, (x, TOP + 1.45, FRONT - 0.45), TRIM, scale=(1, 1.3, 1), segs=8))
for s in (-1, 1):
    cx = s * (HL - PAV / 2)
    parts += balustrade(-D / 2 + 0.6, FRONT + 0.4, cx, TOP + 0.6, along="z")

ruplal = join("ruplal", parts)
meta(ruplal, landmark="ruplal")
export(out_path(), [ruplal])
