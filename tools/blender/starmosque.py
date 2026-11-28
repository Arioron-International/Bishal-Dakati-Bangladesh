"""Star Mosque (Tara Masjid), Armanitola, Old Dhaka: early 18th century, refaced with chini-tikri.

On the OSM footprint "Tara Mosque": 12.3 m east-west by 20.2 m north-south, axis-aligned. Origin =
footprint centroid (world 872.1, 3132.0); local axes match the game (-z north, +x east).

  - white prayer hall on the west side under five domes in a row, the central one larger
  - the domes and walls dressed in blue stars on white (chini-tikri mosaic), as raised star tiles
  - an arched verandah along the east front, five pointed arches
  - crenellated (merlon) parapet, four corner turrets with little domes
"""
import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_plaster", 0xf2f0ea, 0.55)
BLUE = mat("star_tile_blue", 0x2a55a8, 0.3)
PALE = mat("mosaic_pale_blue", 0xb9cde8, 0.4)
DARK = mat("recess", 0x26303a, 0.9)
STONE = mat("paving", 0xc4bcae, 0.9)
GOLD = mat("finial_gold", 0xc9a24a, 0.35, 0.7)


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


PROF = [(1.0, 0), (1.12, 0.18), (1.1, 0.38), (0.92, 0.58), (0.62, 0.78), (0.3, 0.92), (0.06, 1.0)]


def onion(name, r, base, h, cx, cz, m, seg=20):
    """Bulbous Mughal dome on a ring of radius r at height base."""
    rings = [[(cx + r * f * math.cos(2 * math.pi * k / seg), base + h * y, cz + r * f * math.sin(2 * math.pi * k / seg))
              for k in range(seg)] for f, y in PROF]
    return loft(name, rings, m)


def stars(name, pts, m):
    """Six-pointed star tiles: each (centre, outward normal, size) becomes a flat star just above the surface."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    for (c, n, s) in pts:
        nx, ny, nz = n
        L = math.sqrt(nx * nx + ny * ny + nz * nz)
        nx, ny, nz = nx / L, ny / L, nz / L
        # tangent frame: u horizontal around the dome, v up the surface
        ux, uy, uz = -nz, 0.0, nx
        lu = math.hypot(ux, uz) or 1.0
        ux, uz = ux / lu, uz / lu
        vx, vy, vz = ny * uz - nz * uy, nz * ux - nx * uz, nx * uy - ny * ux
        cx, cy, cz = c[0] + nx * 0.03, c[1] + ny * 0.03, c[2] + nz * 0.03
        ring = []
        for k in range(12):
            a = math.pi * k / 6
            rr = s if k % 2 == 0 else s * 0.55
            du, dv = rr * math.cos(a), rr * math.sin(a)
            ring.append(bm.verts.new(G(cx + ux * du + vx * dv, cy + uy * du + vy * dv, cz + uz * du + vz * dv)))
        mid = bm.verts.new(G(cx, cy, cz))
        for k in range(12):
            f = bm.faces.new((mid, ring[k], ring[(k + 1) % 12]))
            # face the normal outward
            f.normal_update()
            out = G(nx, ny, nz)
            if f.normal.dot(out) < 0:
                f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    return flat(ob)


def dome_stars(r, base, h, cx, cz, rows, size):
    """Star tiles scattered over an onion dome, a staggered row between each pair of profile rings."""
    out = []
    for i in range(len(PROF) - 1):
        if i >= rows:
            break
        f = (PROF[i][0] + PROF[i + 1][0]) / 2
        y = base + h * (PROF[i][1] + PROF[i + 1][1]) / 2
        df = PROF[i + 1][0] - PROF[i][0]
        dy = (PROF[i + 1][1] - PROF[i][1]) * h
        rr = r * f
        n = max(5, int(2 * math.pi * rr / (size * 3.2)))
        for k in range(n):
            a = 2 * math.pi * (k + 0.5 * (i % 2)) / n
            ca, sa = math.cos(a), math.sin(a)
            # outward normal from the profile slope
            nrm = (ca * dy, -df * r, sa * dy)
            out.append(((cx + rr * ca, y, cz + rr * sa), nrm, size * (1 - 0.12 * i)))
    return out


parts = []
star_pts = []

X0, X1, Z0, Z1 = -6.1, 6.2, -10.1, 10.1  # footprint, local
HX0, HX1 = X0, 1.2  # prayer hall on the west, verandah to the east
PL = 0.7  # plinth
HH = 7.2  # prayer hall wall height above the plinth
VH = 5.8  # verandah roof

parts.append(box("plinth", X1 - X0 + 0.6, PL, Z1 - Z0 + 0.6, ((X0 + X1) / 2, PL / 2, 0), STONE))
parts.append(box("steps", 1.4, PL / 2, 4.0, (X1 + 0.9, PL / 4, 0), STONE))

hall = box("hall", HX1 - HX0, HH, Z1 - Z0, ((HX0 + HX1) / 2, PL + HH / 2, 0), WHITE)
parts.append(hall)

# east verandah: a deep block with five pointed arches cut into it, leaving the hall wall behind
ver = box("verandah", X1 - HX1, VH, Z1 - Z0, ((HX1 + X1) / 2, PL + VH / 2, 0), WHITE)
vc = []
AZ = [-7.6, -3.8, 0.0, 3.8, 7.6]
for z in AZ:
    w, top = (2.6, 4.6) if z == 0 else (2.2, 4.0)
    c = prism("v_arch", pointed(w, PL, PL + top), "x", 5.6, DARK)
    at(c, X1, 0, z)
    vc.append(c)
for z in (Z0, Z1):  # the verandah's end arches
    c = prism("v_end", pointed(2.4, PL, PL + 3.8), "z", 2.0, DARK)
    at(c, (HX1 + X1) / 2 + 0.3, 0, z)
    vc.append(c)
cut(ver, vc)
parts.append(ver)

# blind arches on the hall's three other faces, with blue star panels inside
for z in AZ:
    parts.append(prism("w_blind", pointed(1.8, PL + 1.0, PL + 4.6), "x", 0.1, PALE))
    at(parts[-1], HX0 - 0.03, 0, z)
for x in (-3.6, -0.6):
    for z in (Z0 - 0.03, Z1 + 0.03):
        parts.append(prism("s_blind", pointed(1.8, PL + 1.0, PL + 4.6), "z", 0.1, PALE))
        at(parts[-1], x, 0, z)
# stars on the west wall and the verandah's east face spandrels
for z in [-9.0, -5.7, -1.9, 1.9, 5.7, 9.0]:
    for y in (PL + 5.0, PL + 6.2):
        star_pts.append(((HX0 - 0.05, y, z), (-1, 0, 0), 0.32))
    star_pts.append(((X1 + 0.05, PL + 5.1, z), (1, 0, 0), 0.3))
for z in AZ:
    star_pts.append(((HX0 - 0.1, PL + 2.6, z), (-1, 0, 0), 0.35))

# mosaic bands: blue frieze under the parapets
parts.append(box("hall_frieze", HX1 - HX0 + 0.12, 0.35, Z1 - Z0 + 0.12, ((HX0 + HX1) / 2, PL + HH - 0.6, 0), BLUE))
parts.append(box("ver_frieze", X1 - HX1 + 0.12, 0.3, Z1 - Z0 + 0.12, ((HX1 + X1) / 2, PL + VH - 0.5, 0), BLUE))


def merlons(x0, x1, z0, z1, y, step=0.8):
    out = []
    k = x0 + step / 2
    while k < x1:
        for z in (z0, z1):
            out.append(box("merlon", 0.45, 0.6, 0.3, (k, y + 0.3, z), WHITE))
        k += step
    k = z0 + step / 2
    while k < z1:
        for x in (x0, x1):
            out.append(box("merlon", 0.3, 0.6, 0.45, (x, y + 0.3, k), WHITE))
        k += step
    return out


parts += merlons(HX0, HX1, Z0, Z1, PL + HH)
parts += merlons(HX1, X1, Z0, Z1, PL + VH)

# five domes in a row along the hall, the central one larger, white with blue star tiles
DCX = (HX0 + HX1) / 2
for dz, r in ((-8.7, 1.25), (-5.2, 1.85), (0.0, 2.75), (5.2, 1.85), (8.7, 1.25)):
    y = PL + HH
    dh = 0.5 + 0.2 * r
    parts.append(cyl("drum", r * 1.02, dh, (DCX, y + dh / 2, dz), "y", WHITE, verts=20))
    parts.append(cyl("drum_band", r * 1.04, 0.22, (DCX, y + dh - 0.2, dz), "y", BLUE, verts=20))
    h = r * 1.75
    parts.append(onion("dome", r, y + dh, h, DCX, dz, WHITE, seg=24))
    star_pts += dome_stars(r, y + dh, h, DCX, dz, 5, 0.16 + 0.05 * r)
    # blue banding at the dome's foot and a lotus finial
    parts.append(cyl("dome_band", r * 1.13, 0.2, (DCX, y + dh + 0.18 * h, dz), "y", BLUE, verts=24))
    parts.append(sphere("finial_lotus", 0.12 + 0.05 * r, (DCX, y + dh + h + 0.05, dz), WHITE, segs=10))
    parts.append(cyl("finial", 0.05 + 0.01 * r, 0.6 + 0.25 * r, (DCX, y + dh + h + 0.3 + 0.12 * r, dz), "y", GOLD, verts=6))

# four corner turrets, octagonal, rising above the parapet with small domes
for sx, x in ((-1, X0), (1, X1)):
    for z in (Z0, Z1):
        th = PL + (HH if sx < 0 else VH) + 2.4
        parts.append(flat(cyl("turret", 0.55, th, (x, th / 2, z), "y", WHITE, verts=8)))
        for y in (PL + 2.0, th - 1.2):
            parts.append(flat(cyl("turret_ring", 0.62, 0.18, (x, y, z), "y", BLUE, verts=8)))
        parts.append(onion("turret_dome", 0.6, th, 1.1, x, z, WHITE, seg=10))
        parts.append(cyl("turret_finial", 0.04, 0.5, (x, th + 1.3, z), "y", GOLD, verts=6))
        star_pts.append(((x + 0.56 * sx, th - 0.6, z), (sx, 0, 0), 0.18))
# the slender turrets flanking the central arch of the verandah
for z in (-1.9, 1.9):
    th = PL + VH + 1.8
    parts.append(flat(cyl("pinnacle", 0.32, th, (X1, th / 2, z), "y", WHITE, verts=8)))
    parts.append(onion("pinnacle_dome", 0.36, th, 0.7, X1, z, WHITE, seg=8))

parts.append(stars("star_tiles", star_pts, BLUE))

mosque = join("starmosque", parts)
meta(mosque, landmark="starmosque")
export(out_path(), [mosque])
