"""Khan Mohammad Mridha Mosque, Lalbagh, Old Dhaka (1706).

On the OSM footprint "Khan Mohammad Mridha Mosque", a 40 x 38 m quadrilateral turned ~3.4 deg off
north-south (the def's yaw = -0.06 lines this model's +x up with its north edge). Origin = footprint
centroid (world -898.6, 2554.4); local axes match the game (-z north, +x east).

  - a tall 5.2 m platform with vaulted rooms behind the arches of its base on every side
  - a broad straight stair up its east side, between low parapet walls
  - the three-domed prayer hall on the platform's west end, three pointed arches facing east
  - octagonal corner turrets with little domes on the platform and on the mosque
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

PLASTER = mat("lime_plaster", 0xe8e1d0, 0.8)
BASE = mat("platform_plaster", 0xd9cdb4, 0.85)
DARK = mat("recess", 0x2a2420, 0.9)
STONE = mat("stair_stone", 0xb7aa96, 0.9)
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


def turret(x, z, r, y0, h, m, dome_h):
    """Octagonal corner turret from y0 up h, with a moulded ring and a little onion dome."""
    out = [flat(cyl("turret", r, h, (x, y0 + h / 2, z), "y", m, verts=8))]
    out.append(flat(cyl("turret_ring", r * 1.15, 0.25, (x, y0 + h - 0.6, z), "y", m, verts=8)))
    out.append(onion("turret_dome", r * 1.05, y0 + h, dome_h, x, z, m, seg=10))
    out.append(cyl("turret_finial", 0.05, 0.6, (x, y0 + h + dome_h + 0.25, z), "y", GOLD, verts=6))
    return out


parts = []

# ---- the platform ------------------------------------------------------------------------
PX0, PX1, PZ0, PZ1 = -18.5, 12.5, -16.0, 16.0
PH = 5.2
plat = box("platform", PX1 - PX0, PH, PZ1 - PZ0, ((PX0 + PX1) / 2, PH / 2, 0), BASE)
SW, ST = 2.0, 3.6  # cell arch width and height


def row(a0, a1, n):
    return [a0 + (k + 0.5) * (a1 - a0) / n for k in range(n)]


def cells(axis, face, out, positions):
    """Dark arched doorways of the rooms in the platform's base, set just proud of the wall face."""
    res = []
    for a in positions:
        c = prism("cell", pointed(SW, 0.3, 0.3 + ST), axis, 0.12, DARK)
        if axis == "z":
            at(c, a, 0, face + out * 0.04)
        else:
            at(c, face + out * 0.04, 0, a)
        res.append(c)
        # a raised plaster frame round each doorway
        fr = prism("cell_frame", pointed(SW + 0.5, 0.3, 0.55 + ST), axis, 0.08, BASE)
        if axis == "z":
            at(fr, a, 0, face + out * 0.02)
        else:
            at(fr, face + out * 0.02, 0, a)
        res.append(fr)
    return res


parts.append(plat)
parts += cells("z", PZ0, -1, row(PX0 + 1.5, PX1 - 1.5, 9))  # north face
parts += cells("z", PZ1, 1, row(PX0 + 1.5, PX1 - 1.5, 9))  # south face
parts += cells("x", PX0, -1, row(PZ0 + 1.5, PZ1 - 1.5, 9))  # west face
parts += cells("x", PX1, 1, row(PZ0 + 1.5, -6.5, 3) + row(6.5, PZ1 - 1.5, 3))  # east, either side of the stair
# string course at the cells' springing and a cornice under the parapet
parts.append(box("plat_band", PX1 - PX0 + 0.2, 0.25, PZ1 - PZ0 + 0.2, ((PX0 + PX1) / 2, 0.15, 0), STONE))
parts.append(box("plat_cornice", PX1 - PX0 + 0.5, 0.35, PZ1 - PZ0 + 0.5, ((PX0 + PX1) / 2, PH - 0.15, 0), PLASTER))
# low parapet around the platform's edge, open where the stair arrives
for z in (PZ0 + 0.2, PZ1 - 0.2):
    parts.append(box("parapet", PX1 - PX0, 0.9, 0.4, ((PX0 + PX1) / 2, PH + 0.45, z), PLASTER))
parts.append(box("parapet", 0.4, 0.9, PZ1 - PZ0, (PX0 + 0.2, PH + 0.45, 0), PLASTER))
for z0, z1 in ((PZ0, -5.6), (5.6, PZ1)):
    parts.append(box("parapet", 0.4, 0.9, z1 - z0, (PX1 - 0.2, PH + 0.45, (z0 + z1) / 2), PLASTER))
k = PX0 + 0.6
while k < PX1:  # merlons along the long parapets
    for z in (PZ0 + 0.2, PZ1 - 0.2):
        parts.append(box("merlon", 0.4, 0.45, 0.4, (k, PH + 1.1, z), PLASTER))
    k += 1.2
for sx in (PX0, PX1):
    for sz in (PZ0, PZ1):
        parts += turret(sx, sz, 1.0, 0, PH + 2.6, PLASTER, 1.6)

# ---- the stair up the east side ----------------------------------------------------------
SX0, SX1 = PX1, 19.0
SWD = 11.0
n = 16
rise, run = PH / n, (SX1 - SX0) / n
for k in range(n):  # step k's nosing sits at xf, solid back to the platform
    xf = SX1 - k * run
    parts.append(box("step", xf - SX0, rise * (k + 1), SWD, ((SX0 + xf) / 2, rise * (k + 1) / 2, 0), STONE))
for z in (-SWD / 2 - 0.3, SWD / 2 + 0.3):  # sloping side walls (stepped) with a newel post at the foot
    for k in range(4):
        x0 = SX0 + k * (SX1 - SX0) / 4
        h = PH + 0.9 - k * (PH / 4)
        parts.append(box("stair_wall", (SX1 - SX0) / 4, h, 0.6, (x0 + (SX1 - SX0) / 8, h / 2, z), PLASTER))
    parts.append(flat(cyl("newel", 0.45, 2.2, (SX1, 1.1, z), "y", PLASTER, verts=8)))
    parts.append(onion("newel_cap", 0.45, 2.2, 0.7, SX1, z, PLASTER, seg=8))

# ---- the three-domed prayer hall on the platform's west end ------------------------------
MX0, MX1, MZ0, MZ1 = -17.0, -7.5, -9.0, 9.0
MH = 7.0
Y0 = PH
mosque = box("mosque", MX1 - MX0, MH, MZ1 - MZ0, ((MX0 + MX1) / 2, Y0 + MH / 2, 0), PLASTER)
mc = []
for z, w, top in ((-5.8, 2.2, 4.4), (0, 3.0, 5.4), (5.8, 2.2, 4.4)):
    c = prism("m_arch", pointed(w, Y0, Y0 + top), "x", 3.0, DARK)
    at(c, MX1, 0, z)
    mc.append(c)
for x in ((MX0 + MX1) / 2,):
    for z in (MZ0, MZ1):  # an arched doorway in each end wall
        c = prism("m_side", pointed(1.8, Y0, Y0 + 3.6), "z", 2.0, DARK)
        at(c, x, 0, z)
        mc.append(c)
cut(mosque, mc)
parts.append(mosque)
# recessed frames (pishtaq) around the arches, slightly proud of the wall
for z, w, top in ((-5.8, 3.4, 5.4), (0, 4.4, 6.4), (5.8, 3.4, 5.4)):
    for dz in (-w / 2, w / 2):
        parts.append(box("frame", 0.25, top, 0.3, (MX1 + 0.1, Y0 + top / 2, z + dz), PLASTER))
    parts.append(box("frame_top", 0.25, 0.3, w + 0.3, (MX1 + 0.1, Y0 + top, z), PLASTER))
parts.append(box("mihrab", 1.6, MH - 1.0, 3.6, (MX0 - 0.8, Y0 + (MH - 1.0) / 2, 0), PLASTER))
parts.append(box("m_cornice", MX1 - MX0 + 0.4, 0.3, MZ1 - MZ0 + 0.4, ((MX0 + MX1) / 2, Y0 + MH - 0.2, 0), PLASTER))
parts.append(box("m_parapet", MX1 - MX0 + 0.2, 0.7, MZ1 - MZ0 + 0.2, ((MX0 + MX1) / 2, Y0 + MH + 0.35, 0), PLASTER))
k = MZ0 + 0.4
while k < MZ1:  # merlons on the east and west parapets
    for x in (MX0, MX1):
        parts.append(box("m_merlon", 0.3, 0.5, 0.4, (x, Y0 + MH + 0.95, k), PLASTER))
    k += 0.8
k = MX0 + 0.4
while k < MX1:
    for z in (MZ0, MZ1):
        parts.append(box("m_merlon", 0.4, 0.5, 0.3, (k, Y0 + MH + 0.95, z), PLASTER))
    k += 0.8
DCX = (MX0 + MX1) / 2
for dz, r in ((-5.9, 2.4), (0, 3.2), (5.9, 2.4)):
    y = Y0 + MH + 0.7
    dh = 0.6 + 0.15 * r
    parts.append(cyl("drum", r * 1.02, dh, (DCX, y + dh / 2, dz), "y", PLASTER, verts=20))
    h = r * 1.8
    parts.append(onion("dome", r, y + dh, h, DCX, dz, PLASTER, seg=22))
    parts.append(sphere("finial_ball", 0.15 + 0.04 * r, (DCX, y + dh + h + 0.1, dz), PLASTER, segs=10))
    parts.append(cyl("finial", 0.06, 0.8 + 0.2 * r, (DCX, y + dh + h + 0.5 + 0.1 * r, dz), "y", GOLD, verts=6))
for sx in (MX0, MX1):
    for sz in (MZ0, MZ1):
        parts += turret(sx, sz, 0.65, Y0, MH + 3.2, PLASTER, 1.3)
for z in (-2.95, 2.95):  # slender pinnacles flanking the central arch
    parts += turret(MX1 + 0.1, z, 0.3, Y0, MH + 1.8, PLASTER, 0.7)

# paving on the open terrace in front of the prayer hall
parts.append(box("terrace", PX1 - MX1 - 0.4, 0.05, PZ1 - PZ0 - 0.8, ((MX1 + PX1) / 2, PH + 0.025, 0), STONE))

mridha = join("mridhamosque", parts)
meta(mridha, landmark="mridhamosque")
export(out_path(), [mridha])
