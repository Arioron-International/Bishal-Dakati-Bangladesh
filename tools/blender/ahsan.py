"""Ahsan Manzil (the Pink Palace, Kumartoli, on the Buriganga), Rangmahal block, 1872.

Fitted to its OpenStreetMap footprint: about 54 x 30 m. Local +z faces south to the river;
the game rotates it onto the footprint (see src/world/landmarks.ts).

What makes it read as Ahsan Manzil: a salmon-pink two-storey palace with deep arched
verandahs on both floors, white cornices and pilasters, a projecting south portico with
the grand open staircase down to the riverside garden, and the lotus-bud dome on an
octagonal drum whose tip is about 27 m above the ground.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

PINK = mat("pink_plaster", 0xdf8f8a, 0.82)
TRIM = mat("white_trim", 0xf1ebe0, 0.6)
RECESS = mat("verandah", 0x8f5652, 0.9)
GLASS = mat("window_dark", 0x26262b, 0.3, 0.2)
DOME = mat("dome_pink", 0xd27f7a, 0.55)
STONE = mat("steps", 0xd9cbb7, 0.85)

W, D = 54.0, 30.0
GF, FF, TOP = 1.2, 8.2, 15.2  # ground floor, first floor, roof level
S = D / 2  # south facade z


def at(ob, x, y, z):
    ob.location = G(x, y, z)
    return ob


def arcade(axis, face_pos, xs, base, top, width, depth, m):
    """Arched openings along a facade; xs are positions along it."""
    out = []
    for a in xs:
        p = prism("arch", arch_pts(width, base, top), axis, depth * 2, m)
        if axis == "z":
            at(p, a, 0, face_pos)
        else:
            at(p, face_pos, 0, a)
        out.append(p)
    return out


def spaced(span, n, skip=None):
    step = span / n
    xs = [-span / 2 + step * (i + 0.5) for i in range(n)]
    return [x for x in xs if skip is None or abs(x) > skip]


parts = []

# ---- main block -------------------------------------------------------------
body = box("body", W, TOP - GF, D, (0, (TOP + GF) / 2, 0), PINK)
cutters = []
# south: deep two-storey verandahs either side of the portico
south = spaced(W - 2, 13, skip=7.5)
cutters += arcade("z", S, south, GF, GF + 6.0, 3.0, 3.2, RECESS)
cutters += arcade("z", S, south, FF, FF + 5.8, 3.0, 3.2, RECESS)
# north: arched windows
north = spaced(W - 2, 13)
cutters += arcade("z", -S, north, GF + 1.6, GF + 5.6, 1.8, 0.9, GLASS)
cutters += arcade("z", -S, north, FF + 1.4, FF + 5.4, 1.8, 0.9, GLASS)
# east and west ends: verandahs
ends = spaced(D - 2, 7)
for side in (-1, 1):
    cutters += arcade("x", side * W / 2, ends, GF, GF + 6.0, 2.8, 3.0, RECESS)
    cutters += arcade("x", side * W / 2, ends, FF, FF + 5.8, 2.8, 3.0, RECESS)
cut(body, cutters)
parts.append(body)

# doors at the back of the verandahs
for x in south:
    for y0 in (GF, FF):
        parts.append(box("door", 1.4, 3.4, 0.1, (x, y0 + 1.7, S - 3.15), GLASS))

# plinth, cornices and pilasters
parts.append(box("plinth", W + 1.6, GF, D + 1.6, (0, GF / 2, 0), TRIM))
for y in (FF - 0.2, TOP - 0.2):
    parts.append(box("cornice", W + 0.6, 0.45, D + 0.6, (0, y, 0), TRIM))
step = (W - 2) / 13
for i in range(14):
    x = -(W - 2) / 2 + step * i
    if abs(x) < 7.5:
        continue
    parts.append(box("pilaster", 0.55, TOP - GF, 0.3, (x, (TOP + GF) / 2, S + 0.1), TRIM))

# parapet with little finials
for (w, d, x, z) in ((W, 0.5, 0, -S + 0.25), (W, 0.5, 0, S - 0.25), (0.5, D, -W / 2 + 0.25, 0), (0.5, D, W / 2 - 0.25, 0)):
    parts.append(box("parapet", w, 1.3, d, (x, TOP + 0.65, z), PINK))
    parts.append(box("coping", w + 0.2, 0.18, d + 0.2, (x, TOP + 1.35, z), TRIM))
for i in range(13):
    x = -W / 2 + 0.3 + i * (W - 0.6) / 12
    for z in (-S + 0.25, S - 0.25):
        parts.append(cyl("finial", 0.22, 1.0, (x, TOP + 1.9, z), "y", TRIM, verts=8, r2=0.02))

# corner kiosks (chhatri) on the roof
for sx in (-1, 1):
    for sz in (-1, 1):
        kx, kz = sx * (W / 2 - 2), sz * (S - 2)
        parts.append(cyl("kiosk", 1.4, 2.4, (kx, TOP + 1.2, kz), "y", PINK, verts=12))
        parts.append(sphere("kiosk_dome", 1.5, (kx, TOP + 2.4, kz), DOME, scale=(1, 1, 1.2), segs=12))

# ---- south portico + grand staircase ----------------------------------------
PW, PD = 15.0, 7.0
porch = box("portico", PW, TOP - GF, PD, (0, (TOP + GF) / 2, S + PD / 2), PINK)
pc = []
for y0, h in ((GF, 6.2), (FF, 5.8)):
    pc += arcade("z", S + PD / 2, (-4.6, 0, 4.6), y0, y0 + h, 3.4, PD + 2, RECESS)
    pc += arcade("x", 0, (S + PD / 2,), y0, y0 + h, 3.2, PW + 2, RECESS)
cut(porch, pc)
parts.append(porch)
parts.append(box("porch_cornice", PW + 0.6, 0.45, PD + 0.3, (0, FF - 0.2, S + PD / 2), TRIM))
parts.append(box("porch_parapet", PW + 0.6, 1.6, 0.6, (0, TOP + 0.8, S + PD - 0.3), PINK))
parts.append(prism("pediment", [(-PW / 2, 0), (PW / 2, 0), (0, 2.6)], "z", 0.6, TRIM))
at(parts[-1], 0, TOP + 1.6, S + PD - 0.3)
for x in (-PW / 2, -2.3, 2.3, PW / 2):
    parts.append(box("column", 0.9, TOP - GF, 0.9, (x, (TOP + GF) / 2, S + PD - 0.2), TRIM))

# open staircase from the first-floor portico down to the river garden
steps = 16
for i in range(steps):
    h = FF - (i + 0.5) * (FF / steps)
    w = 13 + i * 0.6
    parts.append(box("step", w, h, 0.95, (0, h / 2, S + PD + 0.475 + i * 0.95), STONE))
for sx in (-1, 1):  # balustrades down the sides
    pts = [(sx * (6.6 + i * 0.3), FF - i * (FF / steps) + 0.9, S + PD + i * 0.95) for i in range(steps + 1)]
    parts.append(pipe("balustrade", pts, 0.18, TRIM))

# ---- dome ---------------------------------------------------------------------
parts.append(box("dome_base", 14, 3, 14, (0, TOP + 1.5, -1), PINK))
parts.append(box("dome_base_cornice", 14.6, 0.4, 14.6, (0, TOP + 3.0, -1), TRIM))
parts.append(flat(cyl("drum", 6.4, 3.0, (0, TOP + 4.7, -1), "y", PINK, verts=8)))
parts.append(flat(cyl("drum_cornice", 6.8, 0.35, (0, TOP + 6.2, -1), "y", TRIM, verts=8)))
profile = [(6.5, 21.4), (6.9, 22.3), (6.8, 23.3), (6.2, 24.3), (5.2, 25.2), (3.7, 26.0), (2.0, 26.6), (0.7, 27.0), (0.05, 27.15)]
seg = 24
rings = [[(r * math.cos(2 * math.pi * k / seg), y, -1 + r * math.sin(2 * math.pi * k / seg)) for k in range(seg)] for r, y in profile]
parts.append(loft("dome", rings, DOME))
parts.append(cyl("finial_rod", 0.12, 2.2, (0, 28.2, -1), "y", TRIM, verts=8))
parts.append(sphere("finial_ball", 0.35, (0, 27.7, -1), TRIM, segs=10))

ahsan = join("ahsan", parts)
meta(ahsan, landmark="ahsan")
export(out_path(), [ahsan])
