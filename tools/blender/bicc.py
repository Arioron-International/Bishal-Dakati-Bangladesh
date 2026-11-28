"""Bangabandhu International Conference Center (Agargaon, Sher-e-Bangla Nagar), opened 2001.

Built with Chinese assistance as the Bangladesh-China Friendship Conference Center; OSM still
carries that name. Fitted to its OpenStreetMap footprint, a rectangle of 120.2 x 137.6 m turned
about 4.9 degrees off north (the yaw in src/world/landmark-defs/bicc.ts). Origin = footprint
centroid at ground level; local +x runs along the footprint's north edge, -z is north.

What makes it read as the BICC: a broad, white, flat-roofed square hall on a raised plaza,
wrapped on every side by a colonnade of tall slender white columns that carry a deep
overhanging roof slab, with dark glazed walls set well back behind them and a lower raised
block over the main auditorium in the middle of the roof.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_concrete", 0xf1efe9, 0.5)
STONE = mat("plaza_stone", 0xcfc8ba, 0.85)
GLASS = mat("glass_dark", 0x26343d, 0.15, 0.4)
FRAME = mat("mullion", 0xd9dbdc, 0.4, 0.3)
ROOF = mat("roof_membrane", 0xb9b6ae, 0.9)

W, D = 120.2, 137.6  # footprint (x, z)
P = 1.6  # raised plaza
CH = 21.0  # column height above the plaza
SLAB = 2.6  # roof slab depth


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


parts = []

# ---- raised plaza, steps on all four sides --------------------------------------------
parts.append(span("plaza", -W / 2, W / 2, 0, P, -D / 2, D / 2, STONE))
for i in range(4):
    h = P - i * P / 4
    o = i * 0.8
    parts.append(span("steps_e", W / 2 + o, W / 2 + o + 0.8, 0, h, -22, 22, STONE))
    parts.append(span("steps_w", -W / 2 - o - 0.8, -W / 2 - o, 0, h, -22, 22, STONE))
    parts.append(span("steps_n", -18, 18, 0, h, -D / 2 - o - 0.8, -D / 2 - o, STONE))
    parts.append(span("steps_s", -18, 18, 0, h, D / 2 + o, D / 2 + o + 0.8, STONE))

# ---- glazed hall set back behind the colonnade -------------------------------------------
GX, GZ = W / 2 - 14, D / 2 - 14  # glass line half-extents
TOP = P + CH
parts.append(span("hall", -GX, GX, P, TOP, -GZ, GZ, GLASS))
y = P + 5.2
while y < TOP - 1:  # white floor bands
    parts.append(span("band", -GX - 0.3, GX + 0.3, y, y + 0.9, -GZ - 0.3, GZ + 0.3, WHITE))
    y += 5.2


def mullions(x0, z0, x1, z1):
    L = ((x1 - x0) ** 2 + (z1 - z0) ** 2) ** 0.5
    n = int(L / 3.6)
    for k in range(1, n):
        t = k / n
        x, z = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
        along_x = abs(x1 - x0) > abs(z1 - z0)
        parts.append(box("mull", 0.25 if along_x else 0.5, CH, 0.5 if along_x else 0.25, (x, P + CH / 2, z), FRAME))


mullions(-GX, -GZ, GX, -GZ)
mullions(-GX, GZ, GX, GZ)
mullions(-GX, -GZ, -GX, GZ)
mullions(GX, -GZ, GX, GZ)

# entrance halls: glazed double-height lobbies pushed out between the columns on east and west
for s in (-1, 1):
    x0, x1 = sorted((s * GX, s * (GX + 5)))
    parts.append(span("lobby", x0, x1, P, P + 10.4, -16, 16, GLASS))
    parts.append(span("lobby_roof", x0 - 0.3, x1 + 0.3, P + 10.4, P + 11.4, -16.5, 16.5, WHITE))

# ---- the colonnade ---------------------------------------------------------------------
CX, CZ = W / 2 - 4.5, D / 2 - 4.5
cols = []


def colrow(x0, z0, x1, z1, n):
    for k in range(n + 1):
        t = k / n
        cols.append(cyl("col", 0.55, CH, (x0 + (x1 - x0) * t, P + CH / 2, z0 + (z1 - z0) * t), "y", WHITE, verts=12))


NX, NZ = 20, 23  # about 5.6 m centres
colrow(-CX, -CZ, CX, -CZ, NX)
colrow(-CX, CZ, CX, CZ, NX)
colrow(-CX, -CZ + 2 * CZ / NZ, -CX, CZ - 2 * CZ / NZ, NZ - 2)
colrow(CX, -CZ + 2 * CZ / NZ, CX, CZ - 2 * CZ / NZ, NZ - 2)
parts += cols
for k in range(NX + 1):  # square column bases
    for zz in (-CZ, CZ):
        xx = -CX + 2 * CX * k / NX
        parts.append(box("base", 1.6, 0.5, 1.6, (xx, P + 0.25, zz), WHITE))
for k in range(1, NZ):
    for xx in (-CX, CX):
        zz = -CZ + 2 * CZ * k / NZ
        parts.append(box("base", 1.6, 0.5, 1.6, (xx, P + 0.25, zz), WHITE))

# ---- deep overhanging roof slab ---------------------------------------------------------
R0 = 1.0  # overhang beyond the columns, inside the footprint
parts.append(span("slab", -W / 2 + R0, W / 2 - R0, TOP, TOP + SLAB, -D / 2 + R0, D / 2 - R0, WHITE))
parts.append(span("soffit_beam", -CX - 0.6, CX + 0.6, TOP - 1.2, TOP, -CZ - 0.6, -CZ + 0.6, WHITE))
parts.append(span("soffit_beam", -CX - 0.6, CX + 0.6, TOP - 1.2, TOP, CZ - 0.6, CZ + 0.6, WHITE))
parts.append(span("soffit_beam", -CX - 0.6, -CX + 0.6, TOP - 1.2, TOP, -CZ, CZ, WHITE))
parts.append(span("soffit_beam", CX - 0.6, CX + 0.6, TOP - 1.2, TOP, -CZ, CZ, WHITE))
parts.append(span("roof_top", -W / 2 + 2.2, W / 2 - 2.2, TOP + SLAB - 0.3, TOP + SLAB + 0.05, -D / 2 + 2.2, D / 2 - 2.2, ROOF))

# ---- raised auditorium block on the roof -----------------------------------------------
AX, AZ = 26, 30
AY0 = TOP + SLAB
parts.append(span("aud", -AX, AX, AY0, AY0 + 6.5, -AZ, AZ, WHITE))
parts.append(span("aud_clere", -AX - 0.1, AX + 0.1, AY0 + 1.5, AY0 + 3.3, -AZ - 0.1, AZ + 0.1, GLASS))
parts.append(span("aud_cap", -AX - 1.2, AX + 1.2, AY0 + 6.5, AY0 + 7.6, -AZ - 1.2, AZ + 1.2, WHITE))
parts.append(span("aud_top", -AX + 0.5, AX - 0.5, AY0 + 7.6, AY0 + 7.7, -AZ + 0.5, AZ - 0.5, ROOF))

bicc = join("bicc", parts)
meta(bicc, landmark="bicc")
export(out_path(), [bicc])
