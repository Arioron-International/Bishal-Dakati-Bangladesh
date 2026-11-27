"""Ganabhaban (Sher-e-Bangla Nagar), the official residence north of the Parliament.

Fitted to its OpenStreetMap footprint: a 55 x 32 m main block with a 73 x 15 m range along its
north side running out to the east, the whole turned about 10.3 degrees off east (the yaw in
src/world/landmark-defs/ganabhaban.ts). Origin = area centroid of the footprint at ground level;
local +x runs along the north-west edge, -z is north. Exterior only.

What makes it read as Ganabhaban: a long, low, two-storey white house whose walls sit back
behind deep verandahs on both floors, with slender columns, thin flat roof slabs that overhang
the verandahs, an arcade of round arches across the ground floor of the main (south) front,
a projecting arched entrance porch, and lawns all round.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_plaster", 0xf4f2ec, 0.55)
SHADE = mat("verandah_wall", 0xe2ddd2, 0.7)
DARK = mat("window_dark", 0x263038, 0.3, 0.2)
STONE = mat("plinth_stone", 0xc9c1b2, 0.85)
ROOF = mat("roof", 0xbdb8ad, 0.9)
LAWN = mat("lawn", 0x5d8a3e, 0.95)
PATH = mat("drive", 0xc2b9a6, 0.95)

# footprint, local metres; counter-clockwise seen from above with -z north
OUT = [(-35.4, -10.8), (-35.3, 20.9), (20.1, 20.9), (20.1, -2.4), (47.4, -2.4), (47.4, -17.8), (-25.4, -17.9), (-25.3, -10.8)]
RECTS = [(-35.4, 20.1, -10.8, 20.9), (-25.4, 47.4, -17.9, -2.4)]  # union = footprint
V = 3.0  # verandah depth
P = 0.9  # plinth
F1, F2 = P + 4.2, P + 8.4  # first-floor and roof levels
SL = 0.45  # slab thickness


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


parts = []

# ---- lawns, drive, plinth ------------------------------------------------------------------
parts.append(span("lawn", -48, 58, 0, 0.06, -28, 34, LAWN))
parts.append(span("drive", -12, -2, 0, 0.09, 20.9, 34, PATH))
for x0, x1, z0, z1 in RECTS:
    parts.append(span("plinth", x0, x1, 0, P, z0, z1, STONE))

# ---- walls behind the verandahs (rectangles inset by the verandah depth) ---------------------
for x0, x1, z0, z1 in RECTS:
    parts.append(span("core", x0 + V, x1 - V, P, F2, z0 + V, z1 - V, SHADE))


def edges(poly):
    for i in range(len(poly)):
        yield poly[i], poly[(i + 1) % len(poly)]


def outward(a, b):
    """Outward normal of edge a->b for this (clockwise in x/z) outline."""
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = (dx * dx + dz * dz) ** 0.5
    return (-dz / L, dx / L), L


# windows/doors on the inset walls, both storeys
INSET = [(-32.4, -7.8), (-32.4, 17.9), (17.1, 17.9), (17.1, -5.4), (44.4, -5.4), (44.4, -14.9), (-22.4, -14.9), (-22.4, -7.8)]
for a, b in edges(INSET):
    (nx, nz), L = outward(a, b)
    n = max(1, int(L / 4.0))
    for k in range(n):
        t = (k + 0.5) / n
        x, z = a[0] + (b[0] - a[0]) * t + nx * 0.05, a[1] + (b[1] - a[1]) * t + nz * 0.05
        w = 1.6
        sx, sz = (w, 0.12) if abs(nz) > 0.5 else (0.12, w)
        parts.append(box("door", sx, 2.8, sz, (x, P + 1.4, z), DARK))
        parts.append(box("win", sx, 2.0, sz, (x, F1 + 1.6, z), DARK))

# ---- floor and roof slabs overhanging the verandahs ------------------------------------------
for x0, x1, z0, z1 in RECTS:
    parts.append(span("floor1", x0, x1, F1, F1 + SL, z0, z1, WHITE))
    parts.append(span("roof", x0 - 0.8, x1 + 0.8, F2, F2 + SL, z0 - 0.8, z1 + 0.8, WHITE))
    parts.append(span("parapet_top", x0 - 0.5, x1 + 0.5, F2 + SL, F2 + SL + 0.05, z0 - 0.5, z1 + 0.5, ROOF))
    parts.append(span("fascia", x0 - 0.85, x1 + 0.85, F2 + SL, F2 + SL + 0.6, z0 - 0.85, z0 - 0.55, WHITE))
    parts.append(span("fascia", x0 - 0.85, x1 + 0.85, F2 + SL, F2 + SL + 0.6, z1 + 0.55, z1 + 0.85, WHITE))
    parts.append(span("fascia", x0 - 0.85, x0 - 0.55, F2 + SL, F2 + SL + 0.6, z0 - 0.85, z1 + 0.85, WHITE))
    parts.append(span("fascia", x1 + 0.55, x1 + 0.85, F2 + SL, F2 + SL + 0.6, z0 - 0.85, z1 + 0.85, WHITE))
# a raised central block over the main hall
parts.append(span("hall", -16, 4, F2 + SL, F2 + 3.6, -6, 12, WHITE))
parts.append(span("hall_cap", -16.6, 4.6, F2 + 3.6, F2 + 4.0, -6.6, 12.6, WHITE))
parts.append(span("hall_win", -16.1, 4.1, F2 + 1.6, F2 + 2.6, -6.1, 12.1, DARK))

# ---- verandah columns and first-floor railings round the outline -----------------------------
SOUTH = ((-35.3, 20.9), (20.1, 20.9))  # the arcaded main front
for a, b in edges(OUT):
    (nx, nz), L = outward(a, b)
    n = max(1, round(L / 3.6))
    ix, iz = -nx * 0.35, -nz * 0.35
    x0, x1 = sorted((a[0] + ix, b[0] + ix))
    z0, z1 = sorted((a[1] + iz, b[1] + iz))
    if abs(nz) > 0.5:
        parts.append(span("rail", x0, x1, F1 + SL, F1 + SL + 1.0, z0 - 0.12, z0 + 0.12, WHITE))
    else:
        parts.append(span("rail", x0 - 0.12, x0 + 0.12, F1 + SL, F1 + SL + 1.0, z0, z1, WHITE))
    ground = (a, b) != SOUTH
    for k in range(n + 1):
        t = k / n
        x, z = a[0] + (b[0] - a[0]) * t + ix, a[1] + (b[1] - a[1]) * t + iz
        parts.append(box("col1", 0.45, F2 - F1 - SL, 0.45, (x, F1 + SL + (F2 - F1 - SL) / 2, z), WHITE))
        if ground:
            parts.append(box("col0", 0.55, F1 - P, 0.55, (x, P + (F1 - P) / 2, z), WHITE))

# ground-floor arcade across the south front
ZS = 20.9 - 0.45
arcade = span("arcade", -35.3, 20.1, P, F1, ZS - 0.45, ZS + 0.45, WHITE)
NA = 15
bay = 55.4 / NA
cutters = []
for k in range(NA):
    c = prism("arch", arch_pts(bay - 0.9, P - 0.1, F1 - 0.55), "z", 3, DARK)
    c.location = G(-35.3 + bay * (k + 0.5), 0, ZS)
    cutters.append(c)
cut(arcade, cutters)
parts.append(arcade)

# projecting entrance porch with three arches and steps
PX0, PX1, PZ0, PZ1 = -14.5, 0.5, 20.9, 27.0
porch = span("porch", PX0, PX1, 0, F1 + 0.8, PZ0 - 0.5, PZ1, WHITE)
pc = []
for k in range(3):
    c = prism("parch", arch_pts(3.4, P, F1 - 0.4), "z", 9, DARK)
    c.location = G(PX0 + 2.5 + k * 5.0, 0, (PZ0 + PZ1) / 2 + 0.6)
    pc.append(c)
for zc in (PZ0 + 1.5, PZ1 - 2.0):
    c = prism("pside", arch_pts(3.0, P, F1 - 0.6), "x", 20, DARK)
    c.location = G((PX0 + PX1) / 2, 0, zc)
    pc.append(c)
pc.append(span("pfloor", PX0 + 0.8, PX1 - 0.8, P, F1 - 0.3, PZ0 - 1.0, PZ1 - 0.8, DARK))
cut(porch, pc)
parts.append(porch)
parts.append(span("porch_floor", PX0 + 0.1, PX1 - 0.1, 0, P, PZ0 - 0.4, PZ1 - 0.1, STONE))
parts.append(span("porch_cap", PX0 - 0.4, PX1 + 0.4, F1 + 0.8, F1 + 1.2, PZ0 - 0.5, PZ1 + 0.4, WHITE))
for i in range(3):
    parts.append(span("step", -11, -3, 0, P - i * 0.3, PZ1 + i * 0.5, PZ1 + (i + 1) * 0.5, STONE))

gana = join("ganabhaban", parts)
meta(gana, landmark="ganabhaban")
export(out_path(), [gana])
