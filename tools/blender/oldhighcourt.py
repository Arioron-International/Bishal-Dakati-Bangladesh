"""Old High Court Building (Ramna, Dhaka), 1905, built as the residence of the Lieutenant Governor.

Fitted to its 36-point OpenStreetMap footprint (about 121 x 92 m). The footprint is turned 30 deg:
model +x runs along its long front (world direction 30 deg north of east), model +z runs back from
the front, and the game rotates it by yaw = pi/6 (see src/world/landmark-defs/oldhighcourt.ts).
Origin = vertex centroid of the footprint (world 936.8, 1598.6), ground at y = 0.

What makes it read as the Old High Court: a symmetrical cream two-storey palace in the European
manner with Mughal touches. Deep colonnaded verandahs of round arches on both storeys, a white
balustraded parapet, a taller central entrance block with a portico, crowned by a big ribbed dome
on an arcaded drum with a lantern, and small domes on the corners and the end pavilions.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

CREAM = mat("cream_plaster", 0xe6d3a6, 0.8)
OCHRE = mat("ochre_trim", 0xc8a060, 0.75)
WHITE = mat("white_trim", 0xf1ebdd, 0.6)
DARK = mat("verandah_shadow", 0x2e2a25, 0.9)
STONE = mat("plinth_stone", 0xb9ad98, 0.9)
DOME = mat("dome_plaster", 0xeee4cc, 0.55)
ROOF = mat("flat_roof", 0x9f968a, 0.95)

P = 1.0  # plinth
F1 = 8.0  # first-floor line
H = 15.0  # top of the walls
HC = 18.5  # central entrance block


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


def arcade(cuts, axis, face, a0, a1, top=H, bay=4.2, depth=5.0):
    """Two storeys of round-arched verandah openings along one face (axis 'z': face at z, runs in x)."""
    L = a1 - a0
    n = max(1, int(L / bay))
    for k in range(n):
        a = a0 + (k + 0.5) * L / n
        w = min(2.8, L / n - 1.0)
        for y0, y1 in ((P + 0.4, F1 - 1.2), (F1 + 0.6, top - 1.6)):
            c = prism("arch", arch_pts(w, y0, y1, seg=8), axis, depth, DARK)
            c.location = G(a, 0, face) if axis == "z" else G(face, 0, a)
            cuts.append(c)


def shade_recesses(ob, x0, x1, z0, z1, y0, y1, e=0.05):
    """Paint every face the arches cut (anything not lying on the block's outer skin) dark."""
    if DARK.name not in [m.name for m in ob.data.materials]:
        ob.data.materials.append(DARK)
    k = [m.name for m in ob.data.materials].index(DARK.name)
    mw = ob.matrix_world
    for p in ob.data.polygons:
        c = mw @ p.center  # Blender axes: x, -z, y
        x, z, y = c.x, -c.y, c.z
        if x0 + e < x < x1 - e and z0 + e < z < z1 - e and y0 + e < y < y1 - e:
            p.material_index = k


def block(name, x0, x1, z0, z1, faces, top=H):
    """A two-storey range: walls, string course, cornice and balustraded parapet."""
    b = span(name, x0, x1, P, top, z0, z1, CREAM)
    cuts = []
    for f in faces:
        if f == "-z":
            arcade(cuts, "z", z0, x0, x1, top)
        elif f == "+z":
            arcade(cuts, "z", z1, x0, x1, top)
        elif f == "-x":
            arcade(cuts, "x", x0, z0, z1, top)
        elif f == "+x":
            arcade(cuts, "x", x1, z0, z1, top)
    if cuts:
        cut(b, cuts)
        shade_recesses(b, x0, x1, z0, z1, P, top)
    out = [b, span(name + "_plinth", x0 - 0.6, x1 + 0.6, 0, P, z0 - 0.6, z1 + 0.6, STONE),
           span(name + "_roof", x0 + 0.4, x1 - 0.4, top, top + 0.05, z0 + 0.4, z1 - 0.4, ROOF)]
    o = 0.25
    out.append(span(name + "_string", x0 - o, x1 + o, F1 - 0.5, F1, z0 - o, z1 + o, OCHRE))
    out.append(span(name + "_cornice", x0 - 0.5, x1 + 0.5, top - 0.4, top + 0.15, z0 - 0.5, z1 + 0.5, WHITE))
    out += balustrade(x0, x1, z0, z1, top + 0.15)
    return out


def balustrade(x0, x1, z0, z1, y):
    """Parapet: base, rail and piers in white, the balusters read as a darker band between."""
    out = []
    for (a0, a1, b0, b1) in ((x0, x1, z0, z0 + 0.35), (x0, x1, z1 - 0.35, z1), (x0, x0 + 0.35, z0, z1), (x1 - 0.35, x1, z0, z1)):
        out.append(span("bal_base", a0, a1, y, y + 0.25, b0, b1, WHITE))
        out.append(span("bal_body", a0 + 0.02, a1 - 0.02, y + 0.25, y + 0.95, b0 + 0.08, b1 - 0.08, OCHRE))
        out.append(span("bal_rail", a0, a1, y + 0.95, y + 1.2, b0 - 0.05, b1 + 0.05, WHITE))
    for (a0, a1, zz) in ((x0, x1, z0), (x0, x1, z1)):
        n = max(1, int((a1 - a0) / 4.2))
        for k in range(n + 1):
            out.append(box("bal_pier", 0.5, 1.35, 0.5, (a0 + k * (a1 - a0) / n, y + 0.67, zz + (0.17 if zz == z0 else -0.17)), WHITE))
    return out


def dome(name, cx, cz, r, base, rise, m, seg=24, ribs=True):
    """Slightly raised Renaissance dome with ribs, a lantern and a finial."""
    prof = [(1.0, 0), (0.98, 0.2), (0.92, 0.4), (0.8, 0.6), (0.62, 0.77), (0.4, 0.9), (0.15, 0.98), (0.02, 1.0)]
    rings = [[(cx + r * f * math.cos(2 * math.pi * k / seg), base + rise * y, cz + r * f * math.sin(2 * math.pi * k / seg))
              for k in range(seg)] for f, y in prof]
    out = [loft(name, rings, m)]
    if ribs:
        for k in range(8):
            a = 2 * math.pi * k / 8
            pts = [(cx + (r + 0.08) * f * math.cos(a), base + rise * y + 0.05, cz + (r + 0.08) * f * math.sin(a)) for f, y in prof[:-1]]
            out.append(pipe(name + "_rib", pts, 0.16 * r / 6, WHITE, res=4))
    lr = max(0.5, r * 0.18)
    top = base + rise
    out.append(flat(cyl(name + "_lantern", lr, lr * 2.2, (cx, top + lr * 1.0, cz), "y", WHITE, verts=8)))
    out.append(flat(cyl(name + "_lantern_cap", lr * 1.25, 0.2, (cx, top + lr * 2.2, cz), "y", WHITE, verts=8)))
    out.append(sphere(name + "_lantern_dome", lr, (cx, top + lr * 2.3, cz), DOME, scale=(1, 0.8, 1), segs=8))
    out.append(cyl(name + "_finial", lr * 0.12, lr * 2.0, (cx, top + lr * 3.4, cz), "y", OCHRE, verts=6))
    return out


def drum(name, cx, cz, r, y0, h, windows):
    """Round drum with a ring of pilasters, dark arched windows and a cornice."""
    out = [cyl(name, r, h, (cx, y0 + h / 2, cz), "y", CREAM, verts=24),
           flat(cyl(name + "_base", r + 0.4, 0.6, (cx, y0 + 0.3, cz), "y", WHITE, verts=24)),
           flat(cyl(name + "_cornice", r + 0.5, 0.45, (cx, y0 + h - 0.2, cz), "y", WHITE, verts=24))]
    for k in range(windows):
        a = 2 * math.pi * (k + 0.5) / windows
        out.append(box(name + "_win", 0.12, h * 0.55, 2 * math.pi * r / windows * 0.42,
                       (cx + (r + 0.02) * math.cos(a), y0 + h * 0.48, cz - (r + 0.02) * math.sin(a)), DARK, rot=(0, a, 0)))
        b = 2 * math.pi * k / windows
        out.append(box(name + "_pilaster", 0.5, h - 1.0, 0.5,
                       (cx + (r + 0.1) * math.cos(b), y0 + h / 2, cz - (r + 0.1) * math.sin(b)), WHITE, rot=(0, b, 0)))
    return out


parts = []

# ---- footprint ranges (local metres, x along the front, z back from it) --------------------
# front range with the central entrance block
parts += block("front_w", -25.7, -9.5, -37.1, -14.5, ["-z", "-x"])
parts += block("front_e", 7.5, 23.7, -37.1, -14.5, ["-z", "+x"])
# connecting arms to the end pavilions
parts += block("arm_w", -43.1, -25.7, -21.2, -14.0, ["-z", "+z"])
parts += block("arm_e", 23.7, 42.7, -21.0, -14.5, ["-z", "+z"])
# end pavilions
parts += block("pav_w", -60.5, -43.1, -25.4, -10.7, ["-z", "-x", "+z"])
parts += block("pav_e", 42.7, 60.2, -25.3, -9.8, ["-z", "+x", "+z"])
# deep rear block, verandahs on both long sides and the back
parts += block("rear", -23.5, 24.2, -14.5, 38.8, ["-x", "+x", "+z"])
parts += block("rear_bay", 24.2, 25.3, 17.9, 38.7, [])
parts += block("back_bay", -7.5, 9.1, 38.8, 43.5, ["+z"])

# ---- central entrance block, portico and the big dome ---------------------------------------
CX, CZ0, CZ1 = -1.0, -38.7, -14.5
entry = span("entry", -9.5, 7.5, P, HC, CZ0, CZ1, CREAM)
ec = []
door = prism("entry_arch", arch_pts(6.0, P + 0.3, P + 10.5, seg=12), "z", 6.0, DARK)
door.location = G(CX, 0, CZ0)
ec.append(door)
for dx in (-5.6, 5.6):
    for y0, y1 in ((P + 0.6, F1 - 1.2), (F1 + 1.0, HC - 3.4)):
        c = prism("entry_win", arch_pts(2.2, y0, y1, seg=8), "z", 5.0, DARK)
        c.location = G(CX + dx, 0, CZ0)
        ec.append(c)
cut(entry, ec)
shade_recesses(entry, -9.5, 7.5, CZ0, CZ1, P, HC)
parts.append(entry)
parts.append(span("entry_plinth", -10.1, 8.1, 0, P, CZ0 - 0.6, CZ1, STONE))
parts.append(span("entry_string", -9.8, 7.8, F1 - 0.5, F1, CZ0 - 0.3, CZ1, OCHRE))
parts.append(span("entry_cornice", -10.0, 8.0, HC - 0.4, HC + 0.2, CZ0 - 0.5, CZ1, WHITE))
parts += balustrade(-9.5, 7.5, CZ0, CZ1, HC + 0.2)
# pilasters framing the entrance
for dx in (-8.6, -2.9 - 1.0, 2.9 - 1.0 + 2.0, 6.6):
    parts.append(box("entry_pilaster", 0.9, HC - P - 0.5, 0.5, (dx, P + (HC - P) / 2, CZ0 - 0.2), WHITE))
# triangular pediment over the entrance bay
ped = prism("pediment", [(-5.0, 0), (5.0, 0), (0, 2.6)], "z", 0.8, WHITE)
ped.location = G(CX, HC + 0.2, CZ0 - 0.1)
parts.append(ped)
# projecting portico: paired columns carrying a balustraded terrace
PZ0 = CZ0 - 7.0
for dx in (-4.6, -3.4, 3.4, 4.6):
    for z in (PZ0 + 0.6, CZ0 - 0.8):
        parts.append(flat(cyl("portico_col", 0.38, F1 - P - 0.6, (CX + dx, P + (F1 - P - 0.6) / 2, z), "y", WHITE, verts=10)))
parts.append(span("portico_floor", CX - 6, CX + 6, 0, P, PZ0, CZ0, STONE))
parts.append(span("portico_slab", CX - 5.4, CX + 5.4, F1 - 0.6, F1 + 0.2, PZ0, CZ0, WHITE))
parts += balustrade(CX - 5.4, CX + 5.4, PZ0, CZ0 - 0.4, F1 + 0.2)
for i in range(4):  # steps down to the carriage drive
    parts.append(span("portico_step", CX - 5 + i * 0.3, CX + 5 - i * 0.3, 0, P - i * 0.25, PZ0 - 1.6 + i * 0.4, PZ0, STONE))

# dome over the entrance block on a square base, an arcaded drum and a lantern
DZ = -26.5
parts.append(span("dome_base", CX - 7.5, CX + 7.5, HC, HC + 1.6, DZ - 7.5, DZ + 7.5, CREAM))
parts.append(span("dome_base_cornice", CX - 7.8, CX + 7.8, HC + 1.6, HC + 1.9, DZ - 7.8, DZ + 7.8, WHITE))
parts += drum("drum", CX, DZ, 6.4, HC + 1.9, 5.0, 12)
parts += dome("dome", CX, DZ, 6.9, HC + 6.9, 7.8, DOME)

# ---- corner domes -------------------------------------------------------------------------------
for (x, z) in ((-25.7 + 2.2, -37.1 + 2.2), (23.7 - 2.2, -37.1 + 2.2), (-23.5 + 2.2, 38.8 - 2.2), (24.2 - 2.2, 38.8 - 2.2)):
    parts.append(span("corner_base", x - 2.2, x + 2.2, H, H + 1.6, z - 2.2, z + 2.2, CREAM))
    parts += drum("corner_drum", x, z, 1.8, H + 1.6, 1.8, 6)
    parts += dome("corner_dome", x, z, 2.0, H + 3.4, 2.6, DOME, seg=12, ribs=False)
for (x, z) in ((-51.8, -18.0), (51.45, -17.5)):  # end pavilions
    parts.append(span("pav_base", x - 3.4, x + 3.4, H, H + 1.4, z - 3.4, z + 3.4, CREAM))
    parts += drum("pav_drum", x, z, 2.8, H + 1.4, 2.4, 8)
    parts += dome("pav_dome", x, z, 3.1, H + 3.8, 3.8, DOME, seg=16, ribs=False)

# ---- porte-cochere at the back ------------------------------------------------------------------
QX0, QX1, QZ0, QZ1 = -3.2, 4.8, 43.5, 53.2
for x in (QX0 + 0.6, QX1 - 0.6):
    for z in (QZ0 + 0.8, (QZ0 + QZ1) / 2, QZ1 - 0.6):
        parts.append(span("coch_pier", x - 0.5, x + 0.5, 0, 6.8, z - 0.5, z + 0.5, CREAM))
parts.append(span("coch_slab", QX0, QX1, 6.8, 7.6, QZ0, QZ1, WHITE))
parts += balustrade(QX0, QX1, QZ0, QZ1, 7.6)

court = join("oldhighcourt", parts)
meta(court, landmark="oldhighcourt")
export(out_path(), [court])
