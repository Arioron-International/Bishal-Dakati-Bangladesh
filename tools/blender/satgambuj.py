"""Seven Domed Mosque (Sat Gambuj Masjid), Mohammadpur, Dhaka, c. 1680.

On the OSM footprint "Seven Domed Mosque" (32 points, 16 x 23 m overall): an 8 x 15 m prayer hall,
long side north-south, with a round tower at each corner. Origin = footprint centroid (world
-3467.6, -1515.6); local axes match the game (-z north, +x east).

  - white plastered prayer hall under three onion domes in a row, the central one larger
  - four hollow octagonal corner towers, open in arched windows at two levels, each with a dome:
    seven domes in all
  - three pointed arches in the east front, merlon parapet, a low plinth with steps on the east
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_plaster", 0xf0ece2, 0.6)
DARK = mat("recess", 0x2a2622, 0.9)
STONE = mat("plinth_stone", 0xbdb3a2, 0.9)
GOLD = mat("finial_gold", 0xb8964e, 0.4, 0.6)


def at(ob, x, y, z):
    ob.location = G(x, y, z)
    return ob


def pointed(w, base, top, seg=10):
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


def onion(name, r, base, h, cx, cz, m, seg=20):
    """Bulbous Mughal dome on a ring of radius r at height base."""
    prof = [(1.0, 0), (1.12, 0.18), (1.1, 0.38), (0.92, 0.58), (0.62, 0.78), (0.3, 0.92), (0.06, 1.0)]
    rings = [[(cx + r * f * math.cos(2 * math.pi * k / seg), base + h * y, cz + r * f * math.sin(2 * math.pi * k / seg))
              for k in range(seg)] for f, y in prof]
    return loft(name, rings, m)


def panel(axis, face, out, a, w, y0, y1, m, depth=0.1):
    """A flat arch-shaped panel just proud of a wall face (doorways read dark, blind arches pale)."""
    c = prism("panel", pointed(w, y0, y1), axis, depth, m)
    if axis == "z":
        at(c, a, 0, face + out * depth / 2)
    else:
        at(c, face + out * depth / 2, 0, a)
    return c


parts = []

X0, X1, Z0, Z1 = -4.0, 4.0, -7.6, 7.6  # prayer hall, local
PL = 0.8  # plinth
HH = 7.0  # hall walls above the plinth

parts.append(box("plinth", X1 - X0 + 2.4, PL, Z1 - Z0 + 2.0, (0.3, PL / 2, 0), STONE))
parts.append(box("steps", 1.2, PL / 2, 4.0, (X1 + 2.1, PL / 4, 0), STONE))
hall = box("hall", X1 - X0, HH, Z1 - Z0, (0, PL + HH / 2, 0), WHITE)
hc = []
for z, w, top in ((-4.4, 1.9, 3.8), (0, 2.6, 4.8), (4.4, 1.9, 3.8)):  # the three east arches
    c = prism("arch", pointed(w, PL, PL + top), "x", 2.2, DARK)
    at(c, X1, 0, z)
    hc.append(c)
cut(hall, hc)
parts.append(hall)
# shallow pishtaq frames round the arches and the cornice band
for z, w, top in ((-4.4, 2.7, 4.6), (0, 3.5, 5.8), (4.4, 2.7, 4.6)):
    for dz in (-w / 2, w / 2):
        parts.append(box("frame", 0.2, top, 0.25, (X1 + 0.08, PL + top / 2, z + dz), WHITE))
    parts.append(box("frame_top", 0.2, 0.25, w + 0.25, (X1 + 0.08, PL + top, z), WHITE))
for z in (-4.4, 0, 4.4):  # blind arches on the west (qibla) wall
    parts.append(panel("x", X0, -1, z, 1.9, PL + 0.8, PL + 4.8, WHITE, 0.12))
for x in (-1.6, 1.6):  # and on the end walls
    for face, out in ((Z0, -1), (Z1, 1)):
        parts.append(panel("z", face, out, x, 1.6, PL + 0.8, PL + 4.2, WHITE, 0.12))
parts.append(box("mihrab", 0.9, HH - 1.6, 2.6, (X0 - 0.45, PL + (HH - 1.6) / 2, 0), WHITE))
parts.append(box("cornice", X1 - X0 + 0.35, 0.3, Z1 - Z0 + 0.35, (0, PL + HH - 0.2, 0), WHITE))
parts.append(box("parapet", X1 - X0 + 0.15, 0.6, Z1 - Z0 + 0.15, (0, PL + HH + 0.3, 0), WHITE))
k = Z0 + 0.4
while k < Z1:
    for x in (X0, X1):
        parts.append(box("merlon", 0.25, 0.45, 0.35, (x, PL + HH + 0.82, k), WHITE))
    k += 0.75
k = X0 + 0.4
while k < X1:
    for z in (Z0, Z1):
        parts.append(box("merlon", 0.35, 0.45, 0.25, (k, PL + HH + 0.82, z), WHITE))
    k += 0.75

# three onion domes in a row on the hall, the central one larger
for dz, r in ((-5.0, 2.35), (0, 2.85), (5.0, 2.35)):
    y = PL + HH + 0.6
    dh = 0.7
    parts.append(cyl("drum", r * 1.02, dh, (0, y + dh / 2, dz), "y", WHITE, verts=20))
    parts.append(cyl("drum_lip", r * 1.08, 0.2, (0, y + dh, dz), "y", WHITE, verts=20))
    h = r * 1.85
    parts.append(onion("dome", r, y + dh, h, 0, dz, WHITE, seg=22))
    parts.append(sphere("finial_ball", 0.12 + 0.05 * r, (0, y + dh + h + 0.1, dz), WHITE, segs=10))
    parts.append(cyl("finial", 0.05, 0.6 + 0.25 * r, (0, y + dh + h + 0.45 + 0.12 * r, dz), "y", GOLD, verts=6))

# four hollow octagonal corner towers, each crowned with a dome (the other four of the seven)


def octagon(name, R, y0, y1, x, z, m):
    """Octagonal prism with flat faces towards the four axes (R = corner radius)."""
    rings = [[(x + R * math.cos((k + 0.5) * math.pi / 4), y, z + R * math.sin((k + 0.5) * math.pi / 4)) for k in range(8)]
             for y in (y0, y1)]
    return flat(loft(name, rings, m, smooth=False))


TR, TH = 1.9, PL + HH + 3.6
AP = TR * math.cos(math.pi / 8)  # apothem: distance to a flat face
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * 4.5, sz * 8.2
        parts.append(octagon("tower", TR, 0, TH, x, z, WHITE))
        for y0, y1, y_ring in ((PL + 1.0, PL + 3.6, PL + 4.4), (PL + 5.2, PL + 7.6, TH - 0.3)):
            parts.append(octagon("t_ring", TR * 1.08, y_ring - 0.15, y_ring + 0.15, x, z, WHITE))
            # the towers are hollow: an arched opening on each outward face, dark inside
            parts.append(panel("x", x + sx * AP, sx, z, 0.9, y0, y1, DARK, 0.06))
            parts.append(panel("z", z + sz * AP, sz, x, 0.9, y0, y1, DARK, 0.06))
        for k in range(8):  # little merlons on the tower top
            a = 2 * math.pi * (k + 0.5) / 8
            parts.append(box("t_merlon", 0.3, 0.4, 0.3, (x + math.cos(a) * TR * 0.85, TH + 0.2, z + math.sin(a) * TR * 0.85), WHITE))
        parts.append(flat(cyl("t_drum", TR * 0.72, 0.5, (x, TH + 0.25, z), "y", WHITE, verts=12)))
        parts.append(onion("t_dome", TR * 0.72, TH + 0.5, TR * 1.4, x, z, WHITE, seg=14))
        parts.append(cyl("t_finial", 0.05, 0.6, (x, TH + 0.5 + TR * 1.4 + 0.25, z), "y", GOLD, verts=6))

satgambuj = join("satgambuj", parts)
meta(satgambuj, landmark="satgambuj")
export(out_path(), [satgambuj])
