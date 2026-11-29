"""Lalbagh Fort (Fort Aurangabad), Old Dhaka, begun 1678 and never finished.

The whole Mughal group on its OpenStreetMap footprints, as one model. Origin = centroid of
Pari Bibi's tomb (world -549.0, 2783.8); local axes match the game (-z north, +x east).

  - Pari Bibi's tomb, centre: 22 x 20 m, marble and black basalt, four octagonal corner
    towers with little domed kiosks, a false octagonal dome sheathed in brass
  - the Lalbagh Fort Mosque, 67 m west: three domes in a row, facade of three arches facing east
  - the Diwan-i-Aam, 110 m east: two-storey audience hall with the hammam wing on its west side
  - water channels with fountains joining them across the garden
  - the south rampart with its tall gatehouse, octagonal bastions and crenellations, in red brick
  - the fortification wall around the whole 18-acre enclosure, on its OpenStreetMap line: five
    octagonal bastions along the south side, corner bastions, the North Gate on the garden's axis,
    and the low inner wall that closes off the mosque court on the west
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
GATE_K = ((-538.8 + 549.0) - WX0) / ux  # distance along the rampart to the South Gate's centre
for k0, k1 in ((0.0, GATE_K - 7.0), (GATE_K + 7.0, WL)):  # the rampart either side of the gatehouse
    parts.append(box("south_wall", k1 - k0, WH, 5.5, (WX0 + ux * (k0 + k1) / 2, WH / 2, WZ0 + uz * (k0 + k1) / 2), BRICK, rot=(0, wyaw, 0)))
k = 1.0
while k < WL - 0.5:  # crenellations along both edges
    if abs(k - GATE_K) < 7.0:
        k += 1.8
        continue
    for off in (-2.5, 2.5):
        x = WX0 + ux * k - uz * off
        z = WZ0 + uz * k + ux * off
        parts.append(box("merlon", 0.9, 1.1, 0.5, (x, WH + 0.55, z), BRICK, rot=(0, wyaw, 0)))
    k += 1.8
k = 4.0
while k < WL - 4:  # blind arcade panels on the outer (south) face
    if abs(k - GATE_K) < 9.5:
        k += 4.2
        continue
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

# ---- the enclosure wall, on the OSM barrier=wall line (way 624160147) ----------------------
# OSM puts Lalbagh Road, Shaista Khan Road and Kazi Riaz Uddin Road almost on the wall itself, so the line is
# densified and each point nudged towards the fort until the wall and bastions clear the carriageways.
OX, OZ = -549.0, 2783.8
ENCLOSURE = [(-648.6, 2678.6), (-643.2, 2678.4), (-637.9, 2678.3), (-632.5, 2678.1), (-627.1, 2677.9), (-621.7, 2677.7), (-616.4, 2677.6), (-611, 2677.4), (-605.3, 2677.2), (-599.6, 2677), (-593.9, 2676.8), (-588.2, 2676.6), (-582.5, 2676.4), (-576.8, 2676.2), (-571.1, 2676), (-565.4, 2675.8), (-559.7, 2675.6), (-554, 2675.4), (-548.3, 2675.2), (-542.3, 2675.3), (-536.3, 2675.4), (-530.4, 2675.5), (-524.4, 2675.6), (-518.3, 2676.1), (-512.2, 2676.7), (-506.1, 2677.3), (-500.2, 2677.6), (-494.3, 2678.3), (-488.5, 2678.7), (-482.6, 2679.3), (-476.9, 2679.7), (-471.2, 2680.2), (-465.5, 2680.7), (-459.8, 2681.3), (-454.1, 2681.6), (-448.2, 2681.6), (-442.3, 2681.9), (-436.4, 2682), (-430.4, 2682.3), (-424.5, 2682.6), (-418.7, 2683.2), (-413.3, 2683.1), (-407.8, 2683), (-402.7, 2683.3), (-397.4, 2683.4), (-392.2, 2683.4), (-386.9, 2683.5), (-381.7, 2683.6), (-376.5, 2683.6), (-371.2, 2683.6), (-366, 2683.7), (-360.6, 2683.6), (-354.9, 2683.4), (-350.2, 2684.1), (-345.5, 2684.7), (-340.3, 2684.1), (-335.1, 2683.6), (-330.7, 2683.5), (-329.9, 2685.7), (-328.2, 2691), (-326.4, 2696.1), (-324.5, 2701.3), (-322.6, 2706.5), (-320.9, 2711.7), (-319, 2716.9), (-317.6, 2722.3), (-315.9, 2727.5), (-314.4, 2732.9), (-312.8, 2738.3), (-311.3, 2743.9), (-310.1, 2749.5), (-308.9, 2755.1), (-308.4, 2760.9), (-308, 2766.6), (-308, 2772.3), (-309.5, 2777.4), (-310.8, 2782.6), (-312.1, 2787.8), (-313.6, 2793), (-315.2, 2798.2), (-316.8, 2803.2), (-318.4, 2808.3), (-319.7, 2813.3), (-321.6, 2818.7), (-323.2, 2824.2), (-324.8, 2829.6), (-326.4, 2835.1), (-328.2, 2840.5), (-329.8, 2845.9), (-331.3, 2851.4), (-332.9, 2856.9), (-333.7, 2859.3), (-336.4, 2860.8), (-341.2, 2861.2), (-346, 2861.6), (-346.1, 2865.3), (-346.2, 2869.1), (-351.5, 2869.4), (-356.7, 2869.7), (-362, 2870), (-367.6, 2870.3), (-373.2, 2870.6), (-378.7, 2870.9), (-384.3, 2871.3), (-389.9, 2871.6), (-395.5, 2871.9), (-401, 2872.2), (-406.6, 2872.5), (-412.2, 2872.8), (-417.8, 2873.2), (-423.3, 2873.5), (-428.9, 2873.8), (-434.5, 2874.1), (-440.3, 2874.4), (-446.1, 2874.7), (-451.9, 2875), (-457.7, 2875.3), (-463.5, 2875.6), (-469.2, 2875.9), (-475, 2876.2), (-480.8, 2876.5), (-486.6, 2876.8), (-492.4, 2877.1), (-498.2, 2877.4), (-503.8, 2877.7), (-509.5, 2878), (-515.1, 2878.3), (-520.8, 2878.7), (-526.4, 2879), (-532.1, 2879.3), (-537.7, 2879.6), (-543.4, 2879.9), (-549, 2880.2), (-554.7, 2880.6), (-560.3, 2880.9), (-566, 2881.2), (-570.4, 2880.2), (-575, 2879), (-579.3, 2877.7), (-583.7, 2876.7), (-588.8, 2876.4), (-594.3, 2876.5), (-599.8, 2876.6), (-605.2, 2876.7), (-611.7, 2877.5), (-618.2, 2878.3), (-631.1, 2883.5), (-637.5, 2884), (-637.8, 2878.1), (-638.1, 2872.1), (-638.5, 2866.2), (-638.8, 2860.2), (-639.1, 2854.3), (-639.5, 2848.3), (-639.8, 2842.4), (-640.1, 2836.5), (-640.4, 2830.5), (-640.8, 2824.6), (-641.1, 2818.6), (-641.4, 2812.7), (-641.7, 2806.9), (-642, 2801), (-642.3, 2795.2), (-642.7, 2789.4), (-643, 2783.5), (-643.3, 2777.7), (-643.6, 2771.9), (-643.9, 2766.1), (-644.2, 2760.2), (-644.5, 2754.4), (-644.8, 2748.6), (-645.2, 2742.7), (-645.5, 2736.9), (-645.8, 2731.1), (-646.1, 2725.2), (-646.4, 2719.4), (-646.7, 2713.6), (-647, 2707.8), (-647.3, 2701.9), (-647.7, 2696.1), (-648, 2690.3), (-648.3, 2684.4), (-648.6, 2678.6)]
INNER_WEST = [(-641.4, 2812.7), (-593.3, 2810.7), (-595.1, 2768.3), (-607.2, 2768.8), (-611.0, 2677.4)]
# the OSM wall loops out round each bastion; these are the loops' centres, plus the corners
BASTIONS = [(-362, 2873.5), (-434.6, 2875.6), (-498.2, 2879.6), (-567.3, 2877.9), (-631.1, 2879.9), (-648.6, 2678.6), (-332.6, 2687.5), (-335.8, 2855.4), (-645, 2748)]
NORTH_GATE_X = -553.0  # on the drive OSM maps through the north wall
# openings in the enclosure wall: (world x, world z, half-width) — the North Gate, the way out of the
# South Gate through the outer wall, and the service entrance in the north-west corner
GAPS = [(NORTH_GATE_X, 2675.4, 5.5), (-538.8, 2880.6, 4.0), (-617.0, 2677.6, 3.0)]


def open_runs(pts, gaps):
    """Split a wall line into the stretches that keep clear of the gaps."""
    runs, cur = [], [pts[0]]
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(bx - ax, bz - az) / 0.5))
        for i in range(1, n + 1):
            x, z = ax + (bx - ax) * i / n, az + (bz - az) * i / n
            if any(math.hypot(x - gx, z - gz) < r for gx, gz, r in gaps):
                if len(cur) > 1:
                    runs.append(cur)
                cur = []
            elif not cur or i == n:
                cur.append((x, z))
        if cur and cur[-1] != (bx, bz) and not any(math.hypot(bx - gx, bz - gz) < r for gx, gz, r in gaps):
            cur.append((bx, bz))
    if len(cur) > 1:
        runs.append(cur)
    return runs


def wall_run(name, pts, h, t, step=2.0):
    """A brick curtain wall along world points: a slab per stretch, a coping, merlons along both edges."""
    out = []
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        ax, az, bx, bz = ax - OX, az - OZ, bx - OX, bz - OZ
        L = math.hypot(bx - ax, bz - az)
        yaw = math.atan2(-(bz - az), bx - ax)
        ux, uz = (bx - ax) / L, (bz - az) / L
        cx, cz = (ax + bx) / 2, (az + bz) / 2
        out.append(box(name, L + t, h, t, (cx, h / 2, cz), BRICK, rot=(0, yaw, 0)))
        out.append(box(name + "_coping", L + t, 0.25, t + 0.3, (cx, h + 0.12, cz), BRICK, rot=(0, yaw, 0)))
        k = step / 2
        while k < L:
            for off in (-t / 2 + 0.25, t / 2 - 0.25):
                out.append(box(name + "_merlon", 0.9, 0.9, 0.45, (ax + ux * k - uz * off, h + 0.7, az + uz * k + ux * off), BRICK, rot=(0, yaw, 0)))
            k += step
    return out


for run in open_runs(ENCLOSURE, GAPS):
    parts += wall_run("enclosure_wall", run, 6.2, 2.2)
for gx, gz, r in GAPS[1:]:  # plain brick gate piers either side of the lesser openings
    for side in (-1, 1):
        parts.append(box("gate_pier", 1.6, 7.4, 2.6, (gx - OX + side * (r + 0.6), 3.7, gz - OZ), BRICK))
parts += wall_run("inner_west_wall", INNER_WEST, 4.0, 1.2, step=2.4)
for (x, z) in BASTIONS:
    x, z = x - OX, z - OZ
    parts.append(flat(cyl("bastion", 4.0, 8.0, (x, 4.0, z), "y", BRICK, verts=8)))
    parts.append(flat(cyl("bastion_band", 4.15, 0.3, (x, 6.6, z), "y", BRICK, verts=8)))
    parts += kiosk(x, z, 8.0, 1.5, BRICK, BRICK)

# the North Gate: a smaller two-storey gateway in the north wall, its arch on the garden's axis
NGX = NORTH_GATE_X - OX
NGZ = 2675.4 - OZ
NW_, ND_, NH_ = 11.0, 7.0, 11.0
ngate = box("north_gate", NW_, NH_, ND_, (NGX, NH_ / 2, NGZ), BRICK)
narch = prism("north_gate_arch", pointed(4.2, 0, 7.6), "z", ND_ + 4, DARK)
at(narch, NGX, 0, NGZ)
ncuts = [narch]
for dx in (-3.4, 3.4):
    w = prism("north_gate_win", pointed(1.3, 7.2, 9.6), "z", ND_ + 4, DARK)
    at(w, NGX + dx, 0, NGZ)
    ncuts.append(w)
cut(ngate, ncuts)
parts.append(ngate)
for y in (4.6, NH_ - 0.3):
    parts.append(box("north_gate_band", NW_ + 0.3, 0.3, ND_ + 0.3, (NGX, y, NGZ), BRICK))
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = NGX + sx * NW_ / 2, NGZ + sz * ND_ / 2
        parts.append(flat(cyl("north_gate_turret", 0.75, NH_ + 2.4, (x, (NH_ + 2.4) / 2, z), "y", BRICK, verts=8)))
        parts.append(onion("north_gate_turret_dome", 0.8, NH_ + 2.4, 1.4, x, z, BRICK, seg=8))
parts.append(channel(0, -TD / 2 - 2.5, 0, NGZ + ND_ / 2 + 1.5)[0])  # paved walk on to the gate

lalbagh = join("lalbagh", parts)
meta(lalbagh, landmark="lalbagh")
export(out_path(), [lalbagh])
