"""Baitul Mukarram National Mosque (Paltan, Dhaka), Abdulhusein Thariani, 1968.

Fitted to its OpenStreetMap footprint: a 76 x 83 m main block with a 31 x 38 m wing to the west
(the qibla side). Origin = area centroid of that footprint; local axes match the game (-z north,
+x east). The game places it at the centroid (see src/world/landmarks.ts).

What makes it read as Baitul Mukarram: a plain white cube, like the Kaaba, standing on a raised
plinth, its faces a strict grid of deep dark window recesses between white floor bands and piers.
No dome. Low two-storey colonnaded galleries wrap the courtyard to the east, entered through a tall
gateway, with a broad flight of steps up from the street.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_plaster", 0xf3f1ea, 0.55)
STONE = mat("plinth_stone", 0xcfc6b6, 0.85)
DARK = mat("window_recess", 0x1f2226, 0.5, 0.1)
FLOOR = mat("courtyard_marble", 0xe7e2d8, 0.35)
GOLD = mat("gold_trim", 0xc9a648, 0.35, 0.6)

# footprint in local metres (world minus area centroid 2006.3, 1604.6)
MX0, MX1, MZ0, MZ1 = -29.4, 46.3, -41.9, 41.5  # main block
WX0, WX1, WZ0, WZ1 = -61.0, -29.9, -17.6, 20.1  # west wing
P = 2.6  # plinth height


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


parts = []

# ---- plinth ---------------------------------------------------------------------------
parts.append(span("plinth", MX0, MX1, 0, P, MZ0, MZ1, STONE))
parts.append(span("plinth_w", WX0, WX1 + 0.6, 0, P, WZ0, WZ1, STONE))
parts.append(span("court", MX0 + 0.3, MX1 - 0.3, P - 0.05, P + 0.02, MZ0 + 0.3, MZ1 - 0.3, FLOOR))
for i in range(6):  # broad steps up from the east
    parts.append(span("step", MX1 + i * 0.8, MX1 + (i + 1) * 0.8, 0, P - i * (P / 6), -14, 14, STONE))

# ---- the cube ---------------------------------------------------------------------------
C = 44.0
CX0, CX1, CZ0, CZ1 = MX0 + 1, MX0 + 1 + C, -C / 2, C / 2
H = 30.0
STOREY = 3.75
T = 1.2  # depth of the white grid in front of the dark core
parts.append(span("cube_core", CX0 + T, CX1 - T, P, P + H, CZ0 + T, CZ1 - T, DARK))
for x in (CX0, CX1 - 2.4):
    for z in (CZ0, CZ1 - 2.4):
        parts.append(span("corner", x, x + 2.4, P, P + H + 1.8, z, z + 2.4, WHITE))
y = P
while y < P + H - 0.1:
    for (x0, x1, z0, z1) in ((CX0, CX1, CZ0, CZ0 + T), (CX0, CX1, CZ1 - T, CZ1), (CX0, CX0 + T, CZ0, CZ1), (CX1 - T, CX1, CZ0, CZ1)):
        parts.append(span("band", x0, x1, y, y + 0.7, z0, z1, WHITE))
    y += STOREY
BAYS = 11
mid = (CX0 + CX1) / 2
for k in range(1, BAYS):
    a = -C / 2 + k * C / BAYS
    parts.append(span("pier_n", mid + a - 0.45, mid + a + 0.45, P, P + H, CZ0, CZ0 + T, WHITE))
    parts.append(span("pier_s", mid + a - 0.45, mid + a + 0.45, P, P + H, CZ1 - T, CZ1, WHITE))
    parts.append(span("pier_w", CX0, CX0 + T, P, P + H, a - 0.45, a + 0.45, WHITE))
    parts.append(span("pier_e", CX1 - T, CX1, P, P + H, a - 0.45, a + 0.45, WHITE))
parts.append(span("crown", CX0, CX1, P + H, P + H + 1.8, CZ0, CZ1, WHITE))
parts.append(span("cornice", CX0 - 0.3, CX1 + 0.3, P + H - 0.2, P + H + 0.15, CZ0 - 0.3, CZ1 + 0.3, GOLD))

# ---- qibla wing to the west ---------------------------------------------------------------
WH = 13.0
parts.append(span("wing", WX0, WX1 + 1.5, P, P + WH, WZ0, WZ1, WHITE))
for (z0, z1) in ((WZ0 - 0.1, WZ0 + 0.6), (WZ1 - 0.6, WZ1 + 0.1)):
    for k in range(4):
        x = WX0 + 3 + k * 7
        parts.append(span("wing_win", x, x + 3.6, P + 2.5, P + WH - 2.5, z0, z1, DARK))
parts.append(span("wing_cornice", WX0 - 0.3, WX1 + 1.5, P + WH, P + WH + 0.5, WZ0 - 0.3, WZ1 + 0.3, WHITE))

# ---- galleries round the courtyard ---------------------------------------------------------
GD, GH, BAY = 6.0, 9.0, 4.2


def gallery_x(x0, x1, z_out, z_in):
    """North or south range: back wall on the outside, columns facing the court."""
    s = 1 if z_in > z_out else -1
    out = [
        span("g_roof", x0, x1, P + GH - 0.8, P + GH, min(z_out, z_in), max(z_out, z_in), WHITE),
        span("g_mid", x0, x1, P + GH / 2 - 0.35, P + GH / 2 + 0.35, min(z_out, z_in), max(z_out, z_in), WHITE),
        span("g_back", x0, x1, P, P + GH + 1.1, min(z_out, z_out + s * 0.8), max(z_out, z_out + s * 0.8), WHITE),
    ]
    n = int((x1 - x0) / BAY)
    for k in range(n + 1):
        out.append(box("g_col", 0.8, GH - 0.8, 0.8, (x0 + k * (x1 - x0) / n, P + (GH - 0.8) / 2, z_in - s * 0.5), WHITE))
    for k in range(n):  # windows in the street-side wall
        out.append(box("g_win", 1.4, 2.2, 0.12, (x0 + (k + 0.5) * (x1 - x0) / n, P + 2.6, z_out - s * 0.05), DARK))
        out.append(box("g_win", 1.4, 2.2, 0.12, (x0 + (k + 0.5) * (x1 - x0) / n, P + GH / 2 + 2.2, z_out - s * 0.05), DARK))
    return out


def gallery_e(z0, z1):
    x_out, x_in = MX1, MX1 - GD
    out = [
        span("g_roof", x_in, x_out, P + GH - 0.8, P + GH, z0, z1, WHITE),
        span("g_mid", x_in, x_out, P + GH / 2 - 0.35, P + GH / 2 + 0.35, z0, z1, WHITE),
        span("g_back", x_out - 0.8, x_out, P, P + GH + 1.1, z0, z1, WHITE),
    ]
    n = max(1, int((z1 - z0) / BAY))
    for k in range(n + 1):
        out.append(box("g_col", 0.8, GH - 0.8, 0.8, (x_in + 0.5, P + (GH - 0.8) / 2, z0 + k * (z1 - z0) / n), WHITE))
    return out


parts += gallery_x(MX0, MX1, MZ0, MZ0 + GD)  # north
parts += gallery_x(MX0, MX1, MZ1, MZ1 - GD)  # south
parts += gallery_e(MZ0 + GD, -7.5)
parts += gallery_e(7.5, MZ1 - GD)

# ---- the east gateway ---------------------------------------------------------------------------
GX0, GX1 = MX1 - GD - 1, MX1 + 0.5
gate = span("gate", GX0, GX1, P, P + 16, -7.5, 7.5, WHITE)
arch = prism("gate_arch", arch_pts(9.0, P, P + 12.5), "x", 20, DARK)
arch.location = G((GX0 + GX1) / 2, 0, 0)
cut(gate, [arch])
parts.append(gate)
parts.append(span("gate_crown", GX0 - 0.3, GX1 + 0.3, P + 16, P + 17, -8, 8, WHITE))
parts.append(span("gate_line", GX1 + 0.05, GX1 + 0.2, P + 14, P + 14.4, -6.5, 6.5, GOLD))

mukarram = join("mukarram", parts)
meta(mukarram, landmark="mukarram")
export(out_path(), [mukarram])
