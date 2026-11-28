"""Bangabandhu Memorial Museum (the house on old Road 32, now Road 11, Dhanmondi, Dhaka).

Fitted to its OpenStreetMap footprint: a 16 x 27 m rectangle about 14.5 deg off the grid. Origin =
footprint centroid at ground level. Local axes: -z toward the road to the south (the front). The
game rotates it by `yaw` (see src/world/landmark-defs/bangabandhumuseum.ts).

Kept plain and respectful: a modest three-storey white 1960s house with a flat roof, thin
horizontal sun-shade ledges over the windows, cantilevered balconies with plain railings, and a
small front lawn behind a low boundary wall and gate.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_plaster", 0xefece4, 0.7)
TRIM = mat("grey_trim", 0xc9c5bb, 0.75)
GLASS = mat("window_dark", 0x22292e, 0.3, 0.2)
RAIL = mat("railing", 0x3b3f3c, 0.5, 0.6)
LAWN = mat("lawn", 0x5b8a3c, 0.95)
PATH = mat("path_paving", 0xbdb6a8, 0.95)

# footprint in local metres (world minus centroid -1686.6, -852.3, rotated by -yaw)
X0, X1, Z0, Z1 = -8.0, 8.0, -13.4, 13.5
FL = 3.4  # storey height
H = 3 * FL
P = 0.5  # plinth


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


parts = []

# ---- the house -----------------------------------------------------------------------------
parts.append(span("plinth", X0 - 0.2, X1 + 0.2, 0, P, Z0 - 0.2, Z1 + 0.2, TRIM))
parts.append(span("front_block", X0, X1, P, P + H, Z0 + 1.2, 2.0, WHITE))  # main house, set back for balconies
parts.append(span("rear_block", X0 + 1.0, X1, P, P + H - 0.4, 2.0, Z1, WHITE))  # later rear extension
parts.append(span("parapet", X0 - 0.1, X1 + 0.1, P + H, P + H + 0.9, Z0 + 1.1, 2.1, WHITE))
parts.append(span("roof_ledge", X0 - 0.5, X1 + 0.5, P + H - 0.15, P + H + 0.05, Z0 + 0.7, 2.5, TRIM))
parts.append(span("stair_head", 2.5, 6.5, P + H, P + H + 2.6, -3.0, 1.5, WHITE))  # roof stair cabin

FZ = Z0 + 1.2  # front wall line
for f in range(3):
    y = P + f * FL
    # windows across the front and the long sides, each under a thin sun-shade ledge
    for x in (-5.6, -2.2):
        parts.append(span("win", x - 1.2, x + 1.2, y + 0.9, y + 2.5, FZ - 0.06, FZ + 0.05, GLASS))
        parts.append(span("chajja", x - 1.6, x + 1.6, y + 2.6, y + 2.72, FZ - 0.7, FZ, WHITE))
    for z in (-9.0, -4.0, 0.0, 5.0, 9.5):
        for (a, b, s) in ((X0 - 0.06, X0 + 0.05, -1), (X1 - 0.05, X1 + 0.06, 1)):
            if z > 2.0 and s < 0:
                a, b = a + 1.0, b + 1.0  # rear extension's west wall sits 1 m in
            parts.append(span("win_side", a, b, y + 0.9, y + 2.4, z - 0.9, z + 0.9, GLASS))
            ledge = (b, b + 0.6) if s > 0 else (a - 0.6, a)
            parts.append(span("chajja_side", ledge[0], ledge[1], y + 2.5, y + 2.62, z - 1.2, z + 1.2, WHITE))
    # continuous horizontal ledge at each floor level across the front
    parts.append(span("floor_ledge", X0 - 0.3, X1 + 0.3, y + FL - 0.12, y + FL, FZ - 0.4, FZ, TRIM))

    # balcony on the east half of the front (upper floors); a porch below on the ground floor
    if f:
        parts.append(span("balcony", 0.4, X1 + 0.1, y - 0.15, y, Z0 - 0.1, FZ, WHITE))
        parts.append(span("rail_top", 0.4, X1 + 0.1, y + 1.0, y + 1.06, Z0 - 0.1, Z0 - 0.04, RAIL))
        parts.append(span("rail_mid", 0.4, X1 + 0.1, y + 0.5, y + 0.54, Z0 - 0.1, Z0 - 0.06, RAIL))
        for k in range(15):
            x = 0.5 + k * (X1 - 0.5) / 14
            parts.append(span("baluster", x - 0.025, x + 0.025, y, y + 1.0, Z0 - 0.1, Z0 - 0.05, RAIL))
        for x in (0.45, X1 + 0.05):
            parts.append(span("rail_end", x - 0.03, x + 0.03, y + 1.0, y + 1.06, Z0 - 0.1, FZ, RAIL))
    parts.append(span("door", 2.0, 4.6, y + 0.02, y + 2.5, FZ - 0.06, FZ + 0.05, GLASS))
    parts.append(span("door_win", 5.2, 7.2, y + 0.9, y + 2.5, FZ - 0.06, FZ + 0.05, GLASS))
    parts.append(span("balcony_shade", 0.2, X1 + 0.3, y + FL - 0.12, y + FL, Z0 - 0.4, FZ, WHITE))

# porch posts carrying the first-floor balcony
for x in (0.6, X1 - 0.2):
    parts.append(span("porch_post", x - 0.15, x + 0.15, P, P + FL - 0.15, Z0 - 0.05, Z0 + 0.25, WHITE))
for i in range(2):  # entrance steps up to the plinth
    parts.append(span("step", 1.6, 5.0, 0, (i + 1) * P / 2, Z0 - 1.4 + i * 0.6, Z0, TRIM))

# ---- front lawn, path, boundary wall and gate -----------------------------------------------
LZ = Z0 - 5.3  # boundary wall line, short of the road
parts.append(span("lawn", X0 - 1.0, X1 + 1.0, 0, 0.06, LZ, Z0 - 0.2, LAWN))
parts.append(span("path", 1.8, 4.8, 0, 0.09, LZ, Z0 - 1.4, PATH))
for (x0, x1) in ((X0 - 1.0, 1.4), (5.2, X1 + 1.0)):
    parts.append(span("wall_front", x0, x1, 0, 1.4, LZ - 0.25, LZ, WHITE))
    parts.append(span("wall_cap", x0 - 0.05, x1 + 0.05, 1.4, 1.5, LZ - 0.3, LZ + 0.05, TRIM))
for x in (X0 - 1.0, X1 + 0.75):
    parts.append(span("wall_side", x, x + 0.25, 0, 1.4, LZ, Z0 - 0.2, WHITE))
for x in (1.15, 5.2):
    parts.append(span("gate_pier", x, x + 0.5, 0, 2.0, LZ - 0.4, LZ + 0.15, WHITE))
parts.append(span("gate_top", 1.65, 5.2, 1.55, 1.62, LZ - 0.16, LZ - 0.1, RAIL))
parts.append(span("gate_bot", 1.65, 5.2, 0.15, 0.22, LZ - 0.16, LZ - 0.1, RAIL))
for k in range(13):
    x = 1.75 + k * (5.1 - 1.75) / 12
    parts.append(span("gate_bar", x - 0.025, x + 0.025, 0.1, 1.65, LZ - 0.16, LZ - 0.1, RAIL))

house = join("bangabandhumuseum", parts)
flat(house)
meta(house, landmark="bangabandhumuseum")
export(out_path(), [house])
