"""Lalbagh Fort (Fort Aurangabad), Old Dhaka, begun 1678 and never finished.

The whole Mughal group on its OpenStreetMap footprints, as one model. Origin = centroid of
Pari Bibi's tomb (world -549.0, 2783.8); local axes match the game (-z north, +x east).

  - Pari Bibi's tomb, centre: 22 x 20 m, marble and black basalt, four octagonal corner
    towers with little domed kiosks, a false octagonal dome sheathed in brass
  - the Lalbagh Fort Mosque, 67 m west: three domes in a row, facade of three arches facing east
  - the Diwan-i-Aam, 110 m east: two-storey audience hall with the hammam wing on its west side
  - water channels with fountains joining them across the garden
  - the south wall with its tall gatehouse, octagonal bastions and crenellations, in red brick
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

MARBLE = mat("marble", 0xeee8dc, 0.4)
BASALT = mat("black_basalt", 0x2b2a2a, 0.5)
BRASS = mat("brass_dome", 0x9c7b45, 0.35, 0.7)
PLASTER = mat("lime_plaster", 0xe6dcc6, 0.8)
BRICK = mat("mughal_brick", 0x9a4a32, 0.9)
DARK = mat("recess", 0x2a2220, 0.9)
STONE = mat("paving", 0xbfb3a0, 0.9)
WATER = mat("channel_water", 0x3d6b6e, 0.08, 0.3)


def at(ob, x, y, z):
    ob.location = G(x, y, z)
    return ob


def pointed(w, base, top, seg=10):
    """Mughal pointed arch: two arcs meeting at the apex, springing at 60% of the height."""
    r = w / 2
    spring = base + (top - base) * 0.6
    rise = top - spring
    pts = [(-r, base), (r, base)]
    for i in range(seg + 1):  # right side up to the apex
        t = i / seg
        pts.append((r * math.cos(t * math.pi / 2), spring + rise * math.sin(t * math.pi / 2)))
    for i in range(1, seg + 1):  # apex back down the left side
        t = 1 - i / seg
        pts.append((-r * math.cos(t * math.pi / 2), spring + rise * math.sin(t * math.pi / 2)))
    return pts


def onion(name, r, base, h, cx, cz, m, seg=20):
    """Bulbous Mughal dome on a ring of radius r at height base."""
    prof = [(1.0, 0), (1.12, 0.18), (1.1, 0.38), (0.92, 0.58), (0.62, 0.78), (0.3, 0.92), (0.06, 1.0)]
    rings = [[(cx + r * f * math.cos(2 * math.pi * k / seg), base + h * y, cz + r * f * math.sin(2 * math.pi * k / seg))
              for k in range(seg)] for f, y in prof]
    return loft(name, rings, m)


def kiosk(x, z, y0, r, m_body, m_dome):
    """Chhatri on a tower: posts, eave and a little onion dome with a finial."""
    out = [flat(cyl("chhatri_base", r, 0.4, (x, y0 + 0.2, z), "y", m_body, verts=8))]
    for k in range(8):
        a = 2 * math.pi * k / 8
        out.append(box("post", 0.25, 2.0, 0.25, (x + math.cos(a) * r * 0.8, y0 + 1.4, z + math.sin(a) * r * 0.8), m_body))
    out.append(flat(cyl("eave", r * 1.15, 0.3, (x, y0 + 2.5, z), "y", m_body, verts=8)))
    out.append(onion("chhatri_dome", r * 0.85, y0 + 2.6, r * 1.6, x, z, m_dome, seg=12))
    out.append(cyl("finial", 0.07, 0.9, (x, y0 + 2.6 + r * 1.6 + 0.4, z), "y", BRASS, verts=6))
    return out


parts = []

# ---- Pari Bibi's tomb -------------------------------------------------------------------
TW, TD, TH = 22.0, 20.3, 9.0
parts.append(box("tomb_plinth", TW + 4, 1.0, TD + 4, (0, 0.5, 0), STONE))
tomb = box("tomb", TW, TH, TD, (0, 1 + TH / 2, 0), MARBLE)
cuts = []
for axis, face, span in (("z", TD / 2, TW), ("x", TW / 2, TD)):
    for s in (-1, 1):
        for a, w, top in ((-span / 3.4, 2.4, 6.0), (0, 3.4, 7.6), (span / 3.4, 2.4, 6.0)):
            c = prism("arch", pointed(w, 1.0, 1.0 + top), axis, 1.6, DARK)
            if axis == "z":
                at(c, a, 0, s * face)
            else:
                at(c, s * face, 0, a)
            cuts.append(c)
cut(tomb, cuts)
parts.append(tomb)
for y in (1.2, 1 + TH - 0.6):  # black basalt bands, the tomb's signature contrast
    parts.append(box("basalt_band", TW + 0.1, 0.35, TD + 0.1, (0, y, 0), BASALT))
parts.append(box("tomb_parapet", TW + 0.4, 1.2, TD + 0.4, (0, 1 + TH + 0.6, 0), MARBLE))
for sx in (-1, 1):  # octagonal corner towers rising above the parapet, each with a kiosk
    for sz in (-1, 1):
        x, z = sx * (TW / 2 - 0.4), sz * (TD / 2 - 0.4)
        parts.append(flat(cyl("tower", 1.5, TH + 2.6, (x, 1 + (TH + 2.6) / 2, z), "y", MARBLE, verts=8)))
        parts += kiosk(x, z, 1 + TH + 2.6, 1.3, MARBLE, MARBLE)
# octagonal drum and the brass-sheathed false dome
parts.append(flat(cyl("drum", 6.0, 3.0, (0, 1 + TH + 1.5, 0), "y", MARBLE, verts=8)))
parts.append(flat(cyl("drum_band", 6.15, 0.3, (0, 1 + TH + 2.9, 0), "y", BASALT, verts=8)))
prof = [(6.0, 0), (5.9, 1.2), (5.3, 2.6), (4.2, 3.9), (2.7, 4.9), (1.1, 5.6), (0.1, 5.9)]
base = 1 + TH + 3.0
rings = [[(r * math.cos(2 * math.pi * k / 8 + math.pi / 8), base + y, r * math.sin(2 * math.pi * k / 8 + math.pi / 8)) for k in range(8)]
         for r, y in prof]
parts.append(flat(loft("tomb_dome", rings, BRASS, smooth=False)))
parts.append(cyl("tomb_finial", 0.12, 2.2, (0, base + 6.8, 0), "y", BRASS, verts=8))
parts.append(sphere("tomb_finial_ball", 0.3, (0, base + 6.2, 0), BRASS, segs=10))

# ---- the mosque to the west -------------------------------------------------------------
MX, MZ = -66.7, 5.4
MW, MD, MH = 8.3, 18.2, 7.0  # long side runs north-south; the facade faces east
mosque = box("mosque", MW, MH, MD, (MX, 0.6 + MH / 2, MZ), PLASTER)
mc = []
for a, w, top in ((-6.0, 2.2, 4.6), (0, 3.0, 5.6), (6.0, 2.2, 4.6)):
    c = prism("m_arch", pointed(w, 0.6, 0.6 + top), "x", 2.4, DARK)
    at(c, MX + MW / 2, 0, MZ + a)
    mc.append(c)
cut(mosque, mc)
parts.append(mosque)
parts.append(box("mosque_plinth", MW + 6, 0.6, MD + 3, (MX + 2.5, 0.3, MZ), STONE))
parts.append(box("mosque_parapet", MW + 0.3, 0.9, MD + 0.3, (MX, 0.6 + MH + 0.45, MZ), PLASTER))
for dz, r in ((-6.0, 2.5), (0, 3.2), (6.0, 2.5)):
    y = 0.6 + MH + 0.9
    parts.append(cyl("m_drum", r, 0.8, (MX, y + 0.4, MZ + dz), "y", PLASTER, verts=16))
    parts.append(onion("m_dome", r, y + 0.8, r * 1.9, MX, MZ + dz, PLASTER))
    parts.append(cyl("m_finial", 0.08, 1.2, (MX, y + 0.8 + r * 1.9 + 0.5, MZ + dz), "y", BRASS, verts=6))
for sz in (-1, 1):  # slender octagonal turrets at the four corners
    for sx in (-1, 1):
        x, z = MX + sx * MW / 2, MZ + sz * MD / 2
        parts.append(flat(cyl("m_turret", 0.7, MH + 4.0, (x, 0.6 + (MH + 4.0) / 2, z), "y", PLASTER, verts=8)))
        parts.append(onion("m_turret_dome", 0.75, 0.6 + MH + 4.0, 1.3, x, z, PLASTER, seg=8))

# ---- Diwan-i-Aam to the east --------------------------------------------------------------
DX0, DX1, DZ0, DZ1 = 110.9, 121.7, -21.4, 7.4  # two-storey hall, long side north-south
DH = 11.0
diwan = box("diwan", DX1 - DX0, DH, DZ1 - DZ0, ((DX0 + DX1) / 2, DH / 2, (DZ0 + DZ1) / 2), PLASTER)
dc = []
n = 7
for k in range(n):
    z = DZ0 + (k + 0.5) * (DZ1 - DZ0) / n
    for y0, h in ((0.4, 4.2), (5.8, 3.8)):
        for face in (DX0, DX1):
            c = prism("d_arch", pointed(2.4, y0, y0 + h), "x", 2.6, DARK)
            at(c, face, 0, z)
            dc.append(c)
cut(diwan, dc)
parts.append(diwan)
parts.append(box("diwan_floor_line", DX1 - DX0 + 0.4, 0.4, DZ1 - DZ0 + 0.4, ((DX0 + DX1) / 2, 5.3, (DZ0 + DZ1) / 2), PLASTER))
parts.append(box("diwan_parapet", DX1 - DX0 + 0.4, 1.0, DZ1 - DZ0 + 0.4, ((DX0 + DX1) / 2, DH + 0.5, (DZ0 + DZ1) / 2), PLASTER))
for sx in (DX0, DX1):
    for sz in (DZ0, DZ1):
        parts += kiosk(sx, sz, DH + 1.0, 1.0, PLASTER, PLASTER)
# hammam wing to the west: single storey with small domes over the bath chambers
HX0, HX1, HZ0, HZ1 = 99.5, 111.4, -12.5, 1.5
parts.append(box("hammam", HX1 - HX0, 5.5, HZ1 - HZ0, ((HX0 + HX1) / 2, 2.75, (HZ0 + HZ1) / 2), PLASTER))
for dz in (-8.5, -2.0):
    parts.append(onion("hammam_dome", 2.2, 5.5, 2.8, (HX0 + HX1) / 2, dz, PLASTER, seg=14))


# ---- garden water channels with fountains ------------------------------------------------
def channel(x0, z0, x1, z1, w=2.2):
    L = math.hypot(x1 - x0, z1 - z0)
    yaw = math.atan2(-(z1 - z0), x1 - x0)
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    out = [box("ch_edge", L, 0.35, w + 1.0, (cx, 0.17, cz), STONE, rot=(0, yaw, 0)),
           box("ch_water", L, 0.05, w, (cx, 0.36, cz), WATER, rot=(0, yaw, 0))]
    n = int(L / 14)
    for k in range(1, n):
        f = k / n
        out.append(cyl("fountain", 0.35, 0.6, (x0 + (x1 - x0) * f, 0.6, z0 + (z1 - z0) * f), "y", STONE, verts=10))
    return out


parts += channel(TW / 2 + 2.5, 0, HX0 - 1, 0)  # tomb to the Diwan
parts += channel(-TW / 2 - 2.5, 0, MX + MW / 2 + 5.5, 0)  # tomb to the mosque
parts += channel(0, TD / 2 + 2.5, 0, 60)  # tomb to the south gate
parts += channel(0, -TD / 2 - 2.5, 0, -60)  # and north

# ---- south wall, bastions and the South Gate --------------------------------------------
# OSM wall centre line from (-605.4, 2854.6) to (-480.4, 2849.75) world
WX0, WZ0 = -605.4 + 549.0, 2854.6 - 2783.8
WX1, WZ1 = -480.4 + 549.0, 2849.75 - 2783.8
WL = math.hypot(WX1 - WX0, WZ1 - WZ0)
wyaw = math.atan2(-(WZ1 - WZ0), WX1 - WX0)
ux, uz = (WX1 - WX0) / WL, (WZ1 - WZ0) / WL
WH = 7.5
parts.append(box("south_wall", WL, WH, 5.5, ((WX0 + WX1) / 2, WH / 2, (WZ0 + WZ1) / 2), BRICK, rot=(0, wyaw, 0)))
k = 1.0
while k < WL - 0.5:  # crenellations along both edges
    for off in (-2.5, 2.5):
        x = WX0 + ux * k - uz * off
        z = WZ0 + uz * k + ux * off
        parts.append(box("merlon", 0.9, 1.1, 0.5, (x, WH + 0.55, z), BRICK, rot=(0, wyaw, 0)))
    k += 1.8
k = 4.0
while k < WL - 4:  # blind arcade panels on the outer (south) face
    x = WX0 + ux * k - uz * 2.8
    z = WZ0 + uz * k + ux * 2.8
    parts.append(box("panel", 2.4, 3.8, 0.12, (x, 3.0, z), DARK, rot=(0, wyaw, 0)))
    k += 4.2
for (x, z) in ((WX0, WZ0), (WX1, WZ1)):  # octagonal bastions at both ends
    parts.append(flat(cyl("bastion", 4.2, WH + 1.5, (x, (WH + 1.5) / 2, z), "y", BRICK, verts=8)))
    parts += kiosk(x, z, WH + 1.5, 1.6, BRICK, BRICK)
# the South Gate: a tall three-storey gatehouse with slender corner turrets
GX = -538.8 + 549.0
GZ = WZ0 + (GX - WX0) / (WX1 - WX0) * (WZ1 - WZ0) + 1.2
GW, GD, GH = 14.0, 9.0, 15.5
gate = box("gate", GW, GH, GD, (GX, GH / 2, GZ), BRICK, rot=(0, wyaw, 0))
arch = prism("gate_arch", pointed(5.0, 0, 9.5), "z", GD + 4, DARK)
at(arch, GX, 0, GZ)
gc = [arch]
for dx in (-4.4, 4.4):  # upper-storey arched windows
    for y0 in (6.0, 10.6):
        w = prism("gate_win", pointed(1.6, y0, y0 + 3.0), "z", GD + 4, DARK)
        at(w, GX + dx, 0, GZ)
        gc.append(w)
cut(gate, gc)
parts.append(gate)
for y in (5.2, 10.0, GH - 0.3):
    parts.append(box("gate_band", GW + 0.3, 0.35, GD + 0.3, (GX, y, GZ), BRICK, rot=(0, wyaw, 0)))
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = GX + sx * GW / 2, GZ + sz * GD / 2
        parts.append(flat(cyl("gate_turret", 0.9, GH + 3.0, (x, (GH + 3.0) / 2, z), "y", BRICK, verts=8)))
        parts.append(onion("gate_turret_dome", 0.95, GH + 3.0, 1.6, x, z, BRICK, seg=8))
k = -GW / 2 + 0.8
while k < GW / 2:
    parts.append(box("gate_merlon", 0.8, 1.2, GD, (GX + k, GH + 0.6, GZ), BRICK, rot=(0, wyaw, 0)))
    k += 1.6

lalbagh = join("lalbagh", parts)
meta(lalbagh, landmark="lalbagh")
export(out_path(), [lalbagh])
