"""Rose Garden Palace (Tikatuli, Old Dhaka), built 1931 for the zamindar Hrishikesh Das.

Fitted to its OpenStreetMap footprint: a 15 x 15 m central block with 6 m wings either side,
27 m end to end. Local +x runs along the 27 m facade (about south), local +z faces west to the
pond and the garden; the game rotates it onto the footprint (see src/world/landmark-defs/).

What makes it read as the Rose Garden: a cream two-storey Palladian villa whose central bay is
an open portico of Corinthian columns on both floors, crowned by a stuccoed pediment, with
balustrades on the first-floor gallery and the roof line, urns on the parapet, tall arched
windows on the wings, and a formal garden with a tiered fountain on the axis in front.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CREAM = mat("cream_plaster", 0xeee2c4, 0.8)
TRIM = mat("white_stucco", 0xf8f4ea, 0.6)
RECESS = mat("loggia", 0x8d8170, 0.9)
GLASS = mat("window_dark", 0x2b3034, 0.3, 0.2)
SHUTTER = mat("green_shutter", 0x4f6b4c, 0.7)
STONE = mat("steps", 0xd8cdb8, 0.85)
LAWN = mat("garden_lawn", 0x5f8a3e, 0.95)
PATH = mat("garden_path", 0xc9b99a, 0.95)
HEDGE = mat("hedge", 0x3f6630, 0.95)
WATER = mat("fountain_water", 0x4f7f8c, 0.08, 0.3)

CW, CD = 15.0, 14.8  # central block
WX, WD = 6.0, 7.8  # each wing: width beyond the centre block, depth
GF, FF, TOP = 1.0, 6.2, 11.4  # plinth top, first floor, roof
FRONT = CD / 2  # portico face (z)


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


def column(x, z, y0, h, r, m=TRIM):
    """Corinthian column: square base, shaft, bell capital and abacus."""
    out = [box("col_base", r * 2.6, 0.3, r * 2.6, (x, y0 + 0.15, z), m)]
    out.append(cyl("col_shaft", r, h - 0.85, (x, y0 + 0.3 + (h - 0.85) / 2, z), "y", m, verts=10))
    out.append(cyl("col_cap", r, 0.45, (x, y0 + h - 0.55 + 0.225, z), "y", m, verts=10, r2=r * 1.55))
    out.append(box("col_abacus", r * 3.4, 0.1, r * 3.4, (x, y0 + h - 0.05, z), m))
    return out


def balustrade(x0, x1, z, y, along="x", h=1.0, step=0.42):
    """Rails with square balusters from x0 to x1 (or z0 to z1 when along='z')."""
    L = abs(x1 - x0)
    mid = (x0 + x1) / 2
    out = []
    for yy, t in ((y + 0.1, 0.2), (y + h - 0.08, 0.16)):
        out.append(box("rail", L, t, 0.32, (mid, yy, z), TRIM) if along == "x"
                   else box("rail", 0.32, t, L, (z, yy, mid), TRIM))
    n = max(1, int(L / step))
    for i in range(n):
        a = min(x0, x1) + (i + 0.5) * L / n
        out.append(box("baluster", 0.14, h - 0.3, 0.14, (a, y + h / 2, z) if along == "x" else (z, y + h / 2, a), TRIM))
    return out


def window_cuts(axis, face, xs, base, top, w, depth=0.8):
    out = []
    for a in xs:
        p = prism("win", arch_pts(w, base, top, seg=10), axis, depth * 2, GLASS)
        at(p, a, 0, face) if axis == "z" else at(p, face, 0, a)
        out.append(p)
    return out


parts = []

# ---- plinth and the massing ----------------------------------------------------
parts.append(box("plinth", CW + 2 * WX + 1.2, GF, WD + 1.2, (0, GF / 2, 0), STONE))
parts.append(box("plinth_c", CW + 1.2, GF, CD + 1.2, (0, GF / 2, 0), STONE))

# central block: rooms behind a 3.2 m deep two-storey portico
LOG = 3.2
centre = box("centre", CW, TOP - GF, CD - LOG, (0, (TOP + GF) / 2, -LOG / 2), CREAM)
cuts = []
xs_c = (-5.2, -2.6, 0, 2.6, 5.2)
cuts += window_cuts("z", -CD / 2, xs_c, GF + 1.0, GF + 4.2, 1.3)  # back
cuts += window_cuts("z", -CD / 2, xs_c, FF + 1.0, FF + 4.0, 1.3)
cuts += window_cuts("z", FRONT - LOG, (-4.5, 0, 4.5), GF, GF + 3.8, 1.8, 0.5)  # doors onto the portico
cuts += window_cuts("z", FRONT - LOG, (-4.5, 0, 4.5), FF, FF + 3.6, 1.6, 0.5)
cut_t(centre, cuts)
parts.append(centre)
# portico floor and first-floor gallery
parts.append(box("portico_floor", CW, 0.1, LOG, (0, GF + 0.05, FRONT - LOG / 2), STONE))
parts.append(box("gallery_floor", CW, 0.45, LOG, (0, FF - 0.22, FRONT - LOG / 2), CREAM))
parts.append(box("gallery_ceiling", CW, 0.45, LOG, (0, TOP - 0.22, FRONT - LOG / 2), CREAM))
for sx in (-1, 1):  # side walls of the portico, with an arched opening each floor
    w = box("portico_side", 0.6, TOP - GF, LOG, (sx * (CW / 2 - 0.3), (TOP + GF) / 2, FRONT - LOG / 2), CREAM)
    cut_t(w, window_cuts("x", sx * (CW / 2 - 0.3), (FRONT - LOG / 2,), GF + 0.4, GF + 4.0, 1.8, 1.0)
        + window_cuts("x", sx * (CW / 2 - 0.3), (FRONT - LOG / 2,), FF + 0.6, FF + 4.0, 1.6, 1.0))
    parts.append(w)

# columns: paired at the ends, singles between, both floors
col_x = (-6.9, -6.0, -3.0, 0.0, 3.0, 6.0, 6.9)
for x in col_x:
    parts += column(x, FRONT - 0.45, GF, FF - 0.45 - GF, 0.3)
    parts += column(x, FRONT - 0.45, FF, TOP - 0.45 - FF, 0.27)
# entablatures and the gallery balustrade between the columns
parts.append(box("entab_1", CW + 0.4, 0.55, 0.9, (0, FF - 0.2, FRONT - 0.45), TRIM))
parts.append(box("entab_2", CW + 0.6, 0.75, 1.0, (0, TOP - 0.1, FRONT - 0.45), TRIM))
for a, b in zip(col_x, col_x[1:]):
    if b - a > 1.5:
        parts += balustrade(a + 0.4, b - 0.4, FRONT - 0.45, FF + 0.05, h=0.95)

# pediment over the portico with a stucco cartouche and acroteria
PH = 3.0
ped = prism("pediment", [(-CW / 2 - 0.3, 0), (CW / 2 + 0.3, 0), (0, PH)], "z", 1.0, CREAM)
parts.append(at(ped, 0, TOP + 0.27, FRONT - 0.45))
for sx in (-1, 1):  # raking cornices
    ang = math.atan2(PH, CW / 2 + 0.3)
    L = math.hypot(PH, CW / 2 + 0.3) + 0.4
    parts.append(box("rake", L, 0.3, 1.2, (sx * (CW / 4 + 0.15), TOP + 0.27 + PH / 2 + 0.12, FRONT - 0.4), TRIM,
                     rot=(0, 0, -sx * ang)))
parts.append(box("ped_base", CW + 0.9, 0.3, 1.2, (0, TOP + 0.35, FRONT - 0.4), TRIM))
parts.append(cyl("cartouche", 0.9, 0.3, (0, TOP + 1.5, FRONT + 0.1), "z", TRIM, verts=16))
parts.append(sphere("acroterion", 0.4, (0, TOP + PH + 0.6, FRONT - 0.45), TRIM, segs=8))
for sx in (-1, 1):
    parts.append(sphere("acroterion", 0.35, (sx * (CW / 2 + 0.1), TOP + 0.9, FRONT - 0.45), TRIM, segs=8))

# ---- wings -------------------------------------------------------------------------
for sx in (-1, 1):
    cx = sx * (CW / 2 + WX / 2)
    wing = box("wing", WX, TOP - GF - 0.6, WD, (cx, (TOP - 0.6 + GF) / 2, 0), CREAM)
    wc = []
    for y0, y1 in ((GF + 0.9, GF + 4.3), (FF + 0.9, FF + 4.0)):
        wc += window_cuts("z", WD / 2, (cx - 1.5, cx + 1.5), y0, y1, 1.2)
        wc += window_cuts("z", -WD / 2, (cx - 1.5, cx + 1.5), y0, y1, 1.2)
        wc += window_cuts("x", sx * (CW / 2 + WX), (-1.8, 1.8), y0, y1, 1.2)
    cut_t(wing, wc)
    parts.append(wing)
    # shutters beside every wing window (front and end faces)
    for y0 in (GF + 0.9, FF + 0.9):
        for wx in (cx - 1.5, cx + 1.5):
            for s in (-1, 1):
                parts.append(box("shutter", 0.5, 3.0, 0.08, (wx + s * 0.9, y0 + 1.6, WD / 2 + 0.05), SHUTTER))
        # window hoods
        for wx in (cx - 1.5, cx + 1.5):
            parts.append(box("hood", 1.8, 0.18, 0.4, (wx, y0 + 3.5, WD / 2 + 0.15), TRIM))
    # corner pilasters
    for ex in (sx * (CW / 2 + 0.25), sx * (CW / 2 + WX - 0.25)):
        for z in (-WD / 2, WD / 2):
            parts.append(box("pilaster", 0.55, TOP - 0.6 - GF, 0.3, (ex, (TOP - 0.6 + GF) / 2, z + (0.1 if z > 0 else -0.1)), TRIM))
    # roof balustrade and urns on the wings
    y_top = TOP - 0.6
    parts.append(box("wing_cornice", WX + 0.6, 0.4, WD + 0.6, (cx, y_top - 0.1, 0), TRIM))
    for z in (-WD / 2, WD / 2):
        parts += balustrade(cx - WX / 2 + 0.2, cx + WX / 2 - 0.2, z, y_top + 0.1)
    parts += balustrade(-WD / 2 + 0.2, WD / 2 - 0.2, sx * (CW / 2 + WX - 0.1), y_top + 0.1, along="z")
    for z in (-WD / 2, WD / 2):
        for ex in (sx * (CW / 2 + 0.25), sx * (CW / 2 + WX - 0.25)):
            parts.append(box("urn_pedestal", 0.55, 1.1, 0.55, (ex, y_top + 0.65, z), TRIM))
            parts.append(sphere("urn", 0.3, (ex, y_top + 1.45, z), TRIM, scale=(1, 1.3, 1), segs=8))

# string course and cornice round the whole house
parts.append(box("string_c", CW + 0.4, 0.3, CD - LOG + 0.4, (0, FF, -LOG / 2), TRIM))
parts.append(box("string_w", CW + 2 * WX + 0.4, 0.3, WD + 0.4, (0, FF, 0), TRIM))
parts.append(box("cornice_c", CW + 0.6, 0.45, CD - LOG + 0.6, (0, TOP - 0.1, -LOG / 2), TRIM))
# central block roof balustrade behind the pediment
for z in (-CD / 2,):
    parts += balustrade(-CW / 2 + 0.2, CW / 2 - 0.2, z, TOP + 0.1)
for sx in (-1, 1):
    parts += balustrade(-CD / 2 + 0.2, FRONT - 1.0, sx * (CW / 2 - 0.1), TOP + 0.1, along="z")
# a low attic drum on the roof, a nod to the rooftop pavilion
parts.append(box("attic", 6.0, 1.6, 5.0, (0, TOP + 0.8, -3.0), CREAM))
parts.append(box("attic_cap", 6.4, 0.25, 5.4, (0, TOP + 1.7, -3.0), TRIM))

# ---- steps down to the garden --------------------------------------------------------
for i in range(4):
    h = GF - i * GF / 4
    parts.append(box("step", 9.0 + i * 0.8, h, 0.5, (0, h / 2, FRONT + 0.25 + i * 0.5), STONE))

# ---- the garden: lawn, axial path, hedged beds and the tiered fountain -------------------
GZ0, GZ1 = FRONT + 2.2, FRONT + 26.0
parts.append(box("lawn", 34.0, 0.06, GZ1 - GZ0, (0, 0.03, (GZ0 + GZ1) / 2), LAWN))
parts.append(box("path_axis", 3.0, 0.08, GZ1 - GZ0, (0, 0.04, (GZ0 + GZ1) / 2), PATH))
FZ = FRONT + 14.0
parts.append(cyl("path_ring", 6.2, 0.08, (0, 0.045, FZ), "y", PATH, verts=28))
parts.append(box("path_cross", 30.0, 0.08, 2.4, (0, 0.04, FZ), PATH))
for sx in (-1, 1):
    for z0, z1 in ((GZ0 + 1.0, FZ - 7.5), (FZ + 7.5, GZ1 - 1.0)):
        parts.append(box("hedge", 0.7, 0.8, z1 - z0, (sx * 2.2, 0.4, (z0 + z1) / 2), HEDGE))
    parts.append(box("hedge_back", 30.0, 0.9, 0.7, (0, 0.45, GZ1 - 0.4), HEDGE))
# fountain: basin, rim, two tiers and a finial
parts.append(cyl("basin", 4.0, 0.7, (0, 0.35, FZ), "y", STONE, verts=24))
parts.append(cyl("basin_water", 3.6, 0.05, (0, 0.68, FZ), "y", WATER, verts=24))
parts.append(cyl("stem", 0.45, 1.6, (0, 1.5, FZ), "y", TRIM, verts=10))
parts.append(cyl("tier1", 1.6, 0.35, (0, 2.3, FZ), "y", TRIM, verts=16, r2=2.0))
parts.append(cyl("stem2", 0.25, 1.1, (0, 3.0, FZ), "y", TRIM, verts=8))
parts.append(cyl("tier2", 0.8, 0.25, (0, 3.6, FZ), "y", TRIM, verts=12, r2=1.0))
parts.append(sphere("finial", 0.3, (0, 4.0, FZ), TRIM, segs=8))
# statues on pedestals at the ring (simplified figures)
for a in (45, 135, 225, 315):
    x, z = 6.6 * math.cos(math.radians(a)), FZ + 6.6 * math.sin(math.radians(a))
    parts.append(box("statue_ped", 0.8, 1.2, 0.8, (x, 0.6, z), STONE))
    parts.append(cyl("statue", 0.28, 1.5, (x, 1.95, z), "y", TRIM, verts=8, r2=0.2))
    parts.append(sphere("statue_head", 0.2, (x, 2.85, z), TRIM, segs=8))

rose = join("rosegarden", parts)
meta(rose, landmark="rosegarden")
export(out_path(), [rose])
