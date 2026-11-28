"""Supreme Court of Bangladesh, Main Building (Ramna, Dhaka), completed in the 1960s.

Fitted to its OpenStreetMap footprint ("Supreme Court Main Building", ~122 x 136 m, 50 points),
rotated so its long edges are axis-aligned: the model's +x runs along the footprint's north edge,
which is turned 9.4 degrees from east (the def's yaw). Origin = area centroid of that footprint
(world 1009.5, 1430.8); ground at y = 0; -z is the footprint's north.

What makes it read as the Supreme Court: white/cream walls, a long front facade of tall slender
columns under pointed arches, a large white dome with a lantern rising from the central block,
flat roofs behind plain parapets, wings and corner pavilions around two courtyards, and a broad
flight of steps up to the main entrance (on the west, where the footprint bulges out). The
narrow unnamed footprint in front of that entrance is modelled as a colonnaded entrance gallery.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_plaster", 0xf1ede2, 0.6)
CREAM = mat("cream_trim", 0xe4d8bd, 0.7)
STONE = mat("plinth_stone", 0xcabfae, 0.85)
DARK = mat("window_recess", 0x24262a, 0.5, 0.1)
SHADE = mat("loggia_shade", 0x5d5a55, 0.8)
LAWN = mat("courtyard_lawn", 0x5f7f3d, 0.95)
PAVE = mat("courtyard_paving", 0xd8d0c2, 0.8)
GOLD = mat("finial_gold", 0xc9a648, 0.35, 0.6)

H = 16.0  # main roof (OSM gives 19.2 m including parapets and pavilions)
HP = 19.0  # corner pavilions
STOREY = 5.0


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


def at(ob, x, y, z):
    ob.location = G(x, y, z)
    return ob


def pointed(w, base, top, seg=8):
    """Mughal pointed arch: two arcs meeting at the apex, springing at 60% of the height."""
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


def parapet(x0, x1, z0, z1, y, h=1.1, t=0.45, m=WHITE):
    return [span("parapet", x0, x1, y, y + h, z0, z0 + t, m), span("parapet", x0, x1, y, y + h, z1 - t, z1, m),
            span("parapet", x0, x0 + t, y, y + h, z0, z1, m), span("parapet", x1 - t, x1, y, y + h, z0, z1, m),
            span("coping", x0 - 0.25, x1 + 0.25, y - 0.35, y, z0 - 0.25, z0 + 0.6, CREAM),
            span("coping", x0 - 0.25, x1 + 0.25, y - 0.35, y, z1 - 0.6, z1 + 0.25, CREAM),
            span("coping", x0 - 0.25, x0 + 0.6, y - 0.35, y, z0, z1, CREAM),
            span("coping", x1 - 0.6, x1 + 0.25, y - 0.35, y, z0, z1, CREAM)]


def block(x0, x1, z0, z1, h, name="wing"):
    """Plain white volume on a stone plinth band, with a parapet round its roof."""
    return [span(name, x0, x1, 0, h, z0, z1, WHITE), span("plinth", x0 - 0.3, x1 + 0.3, 0, 1.0, z0 - 0.3, z1 + 0.3, STONE)] + \
        parapet(x0, x1, z0, z1, h)


def windows(face, at_, a0, a1, h, out, pitch=4.2):
    """Windows on a facade: pointed-arch ground floor, rectangular above, string course per storey.
    face 'x' = facade in the plane x = at_ running along z; face 'z' = plane z = at_ along x.
    out = +1/-1, the outward direction of the facade."""
    res = []
    n = max(1, int((a1 - a0) / pitch))
    step = (a1 - a0) / n
    p = at_ + out * 0.06
    for k in range(n):
        a = a0 + (k + 0.5) * step
        ax = "x" if face == "x" else "z"
        w = prism("win_g", pointed(1.9, 1.4, 4.4, seg=3), ax, 0.2, DARK)
        res.append(at(w, p, 0, a) if face == "x" else at(w, a, 0, p))
        y = STOREY + 1.2
        while y + 2.6 < h - 0.8:
            if face == "x":
                res.append(box("win", 0.2, 2.6, 1.5, (p, y + 1.3, a), DARK))
            else:
                res.append(box("win", 1.5, 2.6, 0.2, (a, y + 1.3, p), DARK))
            y += STOREY
    y = STOREY
    while y < h - 1:
        if face == "x":
            res.append(span("course", at_ - 0.2, at_ + 0.2, y - 0.2, y + 0.2, a0, a1, CREAM))
        else:
            res.append(span("course", a0, a1, y - 0.2, y + 0.2, at_ - 0.2, at_ + 0.2, CREAM))
        y += STOREY
    return res


def colonnade(x_face, z0, z1, h, depth=2.0, pitch=3.4):
    """The front: a screen of tall slender columns under pointed arches, a shaded loggia behind.
    Screen in the plane x = x_face (facing -x), the building face set back by `depth`."""
    screen = span("screen", x_face, x_face + 0.9, 1.0, h, z0, z1, WHITE)
    n = int((z1 - z0) / pitch)
    step = (z1 - z0) / n
    cs = []
    for k in range(n):
        c = prism("col_arch", pointed(step - 0.8, 1.0, h - 2.6), "x", 3.0, SHADE)
        cs.append(at(c, x_face + 0.45, 0, z0 + (k + 0.5) * step))
    cut(screen, cs)
    out = [screen, span("loggia_floor", x_face, x_face + depth, 0, 1.0, z0, z1, STONE),
           span("loggia_back", x_face + depth - 0.1, x_face + depth, 1.0, h, z0, z1, SHADE)]
    for k in range(n):  # the column shafts get a cream base and capital band
        z = z0 + (k + 1) * step if k < n - 1 else None
        if z is not None:
            out.append(span("col_base", x_face - 0.15, x_face + 1.05, 1.0, 1.6, z - 0.55, z + 0.55, CREAM))
            out.append(span("col_cap", x_face - 0.1, x_face + 1.0, h - 4.4, h - 4.0, z - 0.5, z + 0.5, CREAM))
    for k in range(n):  # doors and windows in the loggia's back wall
        z = z0 + (k + 0.5) * step
        out.append(box("lg_door", 0.15, 3.4, 1.4, (x_face + depth - 0.15, 2.7, z), DARK))
        out.append(box("lg_win", 0.15, 2.4, 1.2, (x_face + depth - 0.15, 7.4, z), DARK))
    return out


parts = []

# ---- the wings round two courtyards (footprint in local metres) -------------------------
FX0 = -57.5  # west wing's face behind the front colonnade (the screen stands at -59)
parts += block(FX0, -44, -40, 43, H, "west_wing")
parts += block(-51, 57, -58, -43, H, "north_wing")
parts += block(-50, 56, 42.5, 57.5, H, "south_wing")
parts += block(42, 57, -43, 42.5, H, "east_wing")
parts += block(-30, 42, -10, 8, H - 3, "cross_block")
# corner pavilions, a storey taller, where the footprint steps out
parts += block(35, 58, -66, -43, HP, "pav_ne")
parts += block(-50, -26, -66.5, -43, HP, "pav_nw")
parts += block(36, 56, 42.5, 67.5, HP, "pav_se")
parts += block(-49.5, -17, 43, 67.5, HP, "pav_sw")
for (x, z, s) in ((-50, -66.5, 1), (-49.5, 67.5, -1)):  # rounded outer corners on the west pavilions
    parts.append(flat(cyl("pav_round", 4.5, HP, (x + 4.5, HP / 2, z + s * 4.5), "y", WHITE, verts=12)))

# courtyards: lawn with a paved cross path
for (z0, z1) in ((-43, -10), (8, 42.5)):
    parts.append(span("lawn", -44, 42, 0, 0.12, z0, z1, LAWN))
    parts.append(span("path", -44, 42, 0, 0.16, (z0 + z1) / 2 - 1.5, (z0 + z1) / 2 + 1.5, PAVE))
    parts.append(span("path", -2.5, 2.5, 0, 0.16, z0, z1, PAVE))
    parts.append(flat(cyl("fountain", 3.0, 0.8, (0, 0.4, (z0 + z1) / 2), "y", CREAM, verts=12)))

# ---- facades -----------------------------------------------------------------------------
parts += colonnade(-59, -40, -16, H)
parts += colonnade(-59, 12, 43, H)
parts += windows("z", -58, -26, 35, H, -1)  # north
parts += windows("z", -66, 35, 58, HP, -1, pitch=4.6)
parts += windows("z", -66.5, -45.5, -26, HP, -1, pitch=4.6)
parts += windows("z", 57.5, -17, 36, H, 1)  # south
parts += windows("z", 67.5, 36, 56, HP, 1, pitch=4.6)
parts += windows("z", 67.5, -45, -17, HP, 1, pitch=4.6)
parts += windows("x", 57, -43, 42.5, H, 1)  # east
parts += windows("x", 58, -66, -43, HP, 1, pitch=4.6)
parts += windows("x", 56, 42.5, 67.5, HP, 1, pitch=4.6)
parts += windows("x", -50, -62, -43, HP, -1, pitch=4.6)  # west faces of the pavilions
parts += windows("x", -49.5, 43, 63, HP, -1, pitch=4.6)
parts += windows("x", -51, -43, -40, H, -1, pitch=3)
# courtyard faces
parts += windows("z", -43, -44, 42, H, 1, pitch=5)
parts += windows("z", 42.5, -44, 42, H, -1, pitch=5)
parts += windows("z", -10, -30, 42, H - 3, -1, pitch=5)
parts += windows("z", 8, -30, 42, H - 3, 1, pitch=5)
parts += windows("x", 42, -43, -10, H, -1, pitch=5)
parts += windows("x", 42, 8, 42.5, H, -1, pitch=5)
parts += windows("x", -44, -40, -16, H, 1, pitch=5)
parts += windows("x", -44, 12, 42.5, H, 1, pitch=5)

# ---- the central domed block -----------------------------------------------------------
BX0, BX1, BZ0, BZ1 = -59, -29, -16, 12
BH = 19.0
parts += block(BX0, BX1, BZ0, BZ1, BH, "dome_block")
DX, DZ = (BX0 + BX1) / 2, (BZ0 + BZ1) / 2
parts += windows("z", BZ0, BX0 + 1, BX1 - 1, BH, -1, pitch=4.4)
parts += windows("z", BZ1, BX0 + 1, BX1 - 1, BH, 1, pitch=4.4)
# square base stepping up to the drum
parts.append(span("dome_base", DX - 11.5, DX + 11.5, BH, BH + 2.2, DZ - 11.5, DZ + 11.5, WHITE))
parts.append(span("dome_base_cap", DX - 12, DX + 12, BH + 2.2, BH + 2.6, DZ - 12, DZ + 12, CREAM))
R = 10.0
DB = BH + 2.6  # drum foot
DRUM = 4.5
drum = cyl("drum", R + 0.4, DRUM, (DX, DB + DRUM / 2, DZ), "y", WHITE, verts=32)
parts.append(flat(drum))
for k in range(16):  # small pointed windows round the drum
    a = 2 * math.pi * (k + 0.5) / 16
    w = prism("drum_win", pointed(1.3, DB + 0.9, DB + 3.4, seg=3), "z", 0.3, DARK)
    w.location = G(DX + math.cos(a) * (R + 0.42), 0, DZ + math.sin(a) * (R + 0.42))
    w.rotation_euler = (0, 0, -a + math.pi / 2)
    parts.append(w)
parts.append(flat(cyl("drum_cornice", R + 0.8, 0.5, (DX, DB + DRUM + 0.25, DZ), "y", CREAM, verts=32)))
# the great white dome, slightly pointed
DH = 11.5
D0 = DB + DRUM + 0.5
prof = [(1.0, 0), (0.995, 0.12), (0.97, 0.26), (0.91, 0.42), (0.81, 0.57), (0.66, 0.72), (0.47, 0.85), (0.27, 0.94),
        (0.1, 0.99)]
seg = 32
rings = [[(DX + R * f * math.cos(2 * math.pi * k / seg), D0 + DH * y, DZ + R * f * math.sin(2 * math.pi * k / seg))
          for k in range(seg)] for f, y in prof]
parts.append(loft("dome", rings, WHITE))
# lantern: a ring of slender posts under a little dome and a gilt finial
LY = D0 + DH * 0.97
parts.append(flat(cyl("lantern_base", 2.0, 0.6, (DX, LY + 0.3, DZ), "y", CREAM, verts=12)))
for k in range(8):
    a = 2 * math.pi * k / 8
    parts.append(box("lantern_post", 0.3, 2.6, 0.3, (DX + math.cos(a) * 1.6, LY + 1.9, DZ + math.sin(a) * 1.6), WHITE))
parts.append(flat(cyl("lantern_core", 1.2, 2.6, (DX, LY + 1.9, DZ), "y", SHADE, verts=8)))
parts.append(flat(cyl("lantern_eave", 2.2, 0.35, (DX, LY + 3.35, DZ), "y", CREAM, verts=12)))
lrings = [[(DX + 1.9 * f * math.cos(2 * math.pi * k / 12), LY + 3.5 + 2.2 * y, DZ + 1.9 * f * math.sin(2 * math.pi * k / 12))
           for k in range(12)] for f, y in ((1.0, 0), (0.95, 0.3), (0.75, 0.6), (0.4, 0.88), (0.08, 1.0))]
parts.append(loft("lantern_dome", lrings, WHITE))
parts.append(cyl("finial", 0.1, 2.4, (DX, LY + 6.8, DZ), "y", GOLD, verts=6))
parts.append(sphere("finial_ball", 0.3, (DX, LY + 6.1, DZ), GOLD, segs=8))
# small domed kiosks on the domed block's four corners
for sx in (BX0 + 1.5, BX1 - 1.5):
    for sz in (BZ0 + 1.5, BZ1 - 1.5):
        parts.append(flat(cyl("kiosk", 1.4, 2.6, (sx, BH + 2.4, sz), "y", WHITE, verts=8)))
        kr = [[(sx + 1.5 * f * math.cos(2 * math.pi * k / 8), BH + 3.7 + 1.8 * y, sz + 1.5 * f * math.sin(2 * math.pi * k / 8))
               for k in range(8)] for f, y in ((1.0, 0), (0.85, 0.45), (0.45, 0.85), (0.05, 1.0))]
        parts.append(loft("kiosk_dome", kr, WHITE))

# ---- the entrance porch with its tall columns, and the steps ---------------------------------
PX0, PX1, PZ0, PZ1 = -64.5, BX0, -16, 10
PH = 15.0
parts.append(span("porch_floor", PX0, PX1, 0, 1.6, PZ0, PZ1, STONE))
parts.append(span("porch_roof", PX0 - 0.4, PX1, PH - 1.6, PH, PZ0 - 0.4, PZ1 + 0.4, WHITE))
parts += parapet(PX0 - 0.4, PX1, PZ0 - 0.4, PZ1 + 0.4, PH, h=0.9)
for k in range(9):
    z = PZ0 + 0.8 + k * (PZ1 - PZ0 - 1.6) / 8
    parts.append(cyl("porch_col", 0.5, PH - 3.2, (PX0 + 0.8, 1.6 + (PH - 3.2) / 2, z), "y", WHITE, verts=12))
    parts.append(box("porch_cap", 1.3, 0.5, 1.3, (PX0 + 0.8, PH - 1.85, z), CREAM))
for z in (PZ0 + 0.8, PZ1 - 0.8):
    parts.append(cyl("porch_col", 0.5, PH - 3.2, (PX1 - 2.5, 1.6 + (PH - 3.2) / 2, z), "y", WHITE, verts=12))
door = prism("main_door", pointed(6.0, 1.6, 11.5), "x", 0.3, DARK)
parts.append(at(door, BX0 - 0.1, 0, DZ - 1))
for dz in (-7.5, 5.5):
    w = prism("side_door", pointed(2.8, 1.6, 7.5, seg=4), "x", 0.3, DARK)
    parts.append(at(w, BX0 - 0.1, 0, dz))
# two broad flights either side of the entrance gallery
for (z0, z1) in ((-15, -6.5), (0.5, 9)):
    for i in range(6):
        parts.append(span("step", PX0 - (i + 1) * 0.6, PX0 - i * 0.6, 0, 1.6 - i * 0.27, z0, z1, STONE))

# ---- colonnaded entrance gallery on the narrow unnamed footprint west of the porch ----------
GX0, GX1, GZ0, GZ1 = -87, PX0, -5.6, -0.8
GH = 9.0
parts.append(span("gallery_core", GX0 + 0.8, GX1, 0, GH - 1.0, GZ0 + 0.8, GZ1 - 0.8, SHADE))
parts.append(span("gallery_roof", GX0, GX1, GH - 1.4, GH, GZ0, GZ1, WHITE))
parts += parapet(GX0, GX1, GZ0, GZ1, GH, h=0.8)
parts.append(span("gallery_floor", GX0, GX1, 0, 0.5, GZ0, GZ1, STONE))
n = 8
for k in range(n + 1):
    x = GX0 + 0.4 + k * (GX1 - GX0 - 0.8) / n
    for z in (GZ0 + 0.4, GZ1 - 0.4):
        parts.append(cyl("gallery_col", 0.35, GH - 1.9, (x, 0.5 + (GH - 1.9) / 2, z), "y", WHITE, verts=8))

court = join("supremecourt", parts)
meta(court, landmark="supremecourt")
export(out_path(), [court])
