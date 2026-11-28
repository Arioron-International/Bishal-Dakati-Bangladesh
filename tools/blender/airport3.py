"""Hazrat Shahjalal International Airport, Terminal 3 (Kurmitola, Dhaka), opened 2023.

Fitted to its OpenStreetMap footprint (45 points, about 730 x 290 m): a 390 m long central hall
facing the landside forecourt, with two broad end wings reaching out to the apron as piers.

Local frame: origin = footprint centroid (1857.1, -10973.4). The terminal sits on the runway grid,
so the model is built square to it: local -z runs along the building (NNW), local +x points to the
landside forecourt (ENE). The game turns it by yaw 0.632 (src/world/landmark-defs/airport3.ts).

What makes it read as Terminal 3: a vast light-silver roof rolling in long waves along the hall,
cantilevering far out over the forecourt; glass walls all round; the elevated departures road
along the landside, with ramps at both ends; jet bridges along the airside and pier ends.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

# no environment map in game: keep metalness low so the roof stays bright
ROOF = mat("silver_roof", 0xd8dce0, 0.4, 0.12)
SOFFIT = mat("roof_soffit", 0xeef0f1, 0.6)
GLASS = mat("glass_wall", 0x4a6272, 0.25, 0.1)
MULL = mat("mullion", 0xc4c9ce, 0.45, 0.1)
WHITE = mat("white_panel", 0xeceae4, 0.6)
GREY = mat("grey_concrete", 0xb9b6ae, 0.8)
ROAD = mat("road_deck", 0x55585c, 0.9)
BRIDGE = mat("jet_bridge", 0xc8ccd0, 0.5, 0.1)

# the OSM outline in local metres (x landside, z along the hall), simplified at the corners
OUTLINE = [
    (87.8, 201.7), (88.4, 215.2), (75.2, 215.5), (60.4, 228.9), (59.7, 384.5), (-106.8, 383.9),
    (-106.2, 329.4), (-94.0, 329.3), (-78.9, 312.4), (-78.0, 300.0), (-64.1, 299.3), (-50.5, 285.1),
    (-50.7, -245.2), (-64.8, -260.4), (-77.4, -260.8), (-77.8, -274.3), (-85.4, -286.5),
    (-105.7, -288.5), (-105.9, -343.6), (61.3, -343.3), (60.5, -189.7), (75.0, -176.4),
    (88.4, -176.2), (88.4, -162.5), (103.0, -148.4), (130.9, -147.3), (132.1, -175.8),
    (185.7, -175.7), (183.4, 215.5), (131.2, 215.0), (130.3, 185.5), (102.6, 185.1),
]
HX0, HX1, HZ0, HZ1 = -50.6, 185.7, -175.7, 215.5  # the full-height central hall
PODIUM = 13.0  # glass podium (arrivals + departures levels) under the whole outline


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


def extrude(name, pts, y0, y1, m):
    """Vertical extrusion of a (possibly concave) footprint given as local (x, z) points."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new(G(x, y0, z)) for x, z in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    top = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, y1 - y0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    return flat(ob)


def surface(name, x0, x1, z0, z1, nx, nz, height, m, thick):
    """Roof shell over x0..x1, z0..z1 following height(x, z), given depth by a solidify modifier."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    grid = [[bm.verts.new(G(x0 + (x1 - x0) * i / nx, height(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz),
                            z0 + (z1 - z0) * j / nz)) for j in range(nz + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for j in range(nz):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:  # face up
        if f.normal.z < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    ob.data.materials.append(SOFFIT)
    sol = ob.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = thick
    sol.offset = -1
    sol.material_offset = 1  # underside reads as a pale soffit
    sol.material_offset_rim = 0
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


parts = []

# ---- glass podium under the whole outline, a white slab edge on top ---------------------------------
parts.append(extrude("podium", OUTLINE, 0, PODIUM - 1.0, GLASS))
parts.append(extrude("podium_slab", OUTLINE, PODIUM - 1.0, PODIUM, WHITE))

# ---- the central hall: a tall glass box under the wave roof ---------------------------------------------
HALL_TOP = 21.5  # stays under the roof's lowest trough
parts.append(span("hall_glass", HX0 + 6, HX1 - 0.4, PODIUM, HALL_TOP, HZ0 + 0.4, HZ1 - 0.4, GLASS))
# landside curtain wall: full-height mullions every 9 m and floor lines
z = HZ0
while z <= HZ1 + 0.1:
    parts.append(span("mullion", HX1 - 0.6, HX1 + 0.3, 0, HALL_TOP, z - 0.35, z + 0.35, MULL))
    z += (HZ1 - HZ0) / 44
for y in (6.5, PODIUM - 0.5, 18.5):
    parts.append(span("floor_line", HX1 - 0.5, HX1 + 0.2, y - 0.3, y, HZ0, HZ1, MULL))
# airside wall of the hall above the podium
z = HZ0
while z <= HZ1 + 0.1:
    parts.append(span("mullion_a", HX0 + 5.6, HX0 + 6.4, PODIUM, HALL_TOP, z - 0.35, z + 0.35, MULL))
    z += (HZ1 - HZ0) / 22

# ---- the wave roof --------------------------------------------------------------------------------------------
RX0, RX1 = HX0 - 8.0, HX1 + 24.0  # deep cantilever over the departures road
RZ0, RZ1 = HZ0 - 14.0, HZ1 + 14.0
WAVES = 5.0


def hall_roof(x, z):
    t = (z - RZ0) / (RZ1 - RZ0)
    u = (x - RX0) / (RX1 - RX0)
    wave = 4.0 * math.sin(2 * math.pi * WAVES * t)
    crown = 5.0 * math.sin(math.pi * min(1.0, u * 1.25))  # rises from the airside, peaks inland
    lip = -4.0 * max(0.0, (u - 0.8) / 0.2) ** 2  # dips towards the forecourt edge
    return 29.0 + wave * (0.55 + 0.45 * u) + crown + lip


parts.append(surface("roof", RX0, RX1, RZ0, RZ1, 30, 90, hall_roof, ROOF, 1.6))
# roof edge fascia over the forecourt, following the wave
pts = [(RX1, hall_roof(RX1, RZ0 + (RZ1 - RZ0) * j / 90), RZ0 + (RZ1 - RZ0) * j / 90) for j in range(91)]
fascia = [[(x - 0.1, y + 0.3, z), (x + 0.5, y + 0.3, z), (x + 0.5, y - 2.4, z), (x - 0.1, y - 2.4, z)] for x, y, z in pts]
parts.append(flat(loft("fascia", fascia, ROOF, smooth=False)))
# tree-like columns carrying the cantilever over the road
for k in range(9):
    z = HZ0 + 20 + k * (HZ1 - HZ0 - 40) / 8
    top = hall_roof(HX1 + 12, z) - 1.6
    parts.append(cyl("roof_col", 0.9, top, (HX1 + 12, top / 2, z), "y", MULL, verts=12))
    parts.append(cyl("roof_col_head", 0.9, 4.0, (HX1 + 12, top - 2.0, z), "y", MULL, verts=12, r2=2.4))

# ---- end wings / piers: lower wave roofs ---------------------------------------------------------------------
for (z0, z1) in ((-343.6, -175.7), (215.5, 384.5)):
    wx0, wx1 = -112.0, 66.0
    wz0, wz1 = z0 - (6 if z0 < 0 else 0), z1 + (6 if z1 > 0 else 0)

    def wing_roof(x, z, wz0=wz0, wz1=wz1, wx0=wx0, wx1=wx1):
        t = (z - wz0) / (wz1 - wz0)
        u = (x - wx0) / (wx1 - wx0)
        return PODIUM + 4.0 + 2.5 * math.sin(2 * math.pi * 2 * t) * (0.4 + 0.6 * u) + 3.0 * math.sin(math.pi * u)

    parts.append(surface("wing_roof", wx0, wx1, wz0, wz1, 14, 24, wing_roof, ROOF, 1.2))
    parts.append(span("wing_glass", -100.0, 54.0, PODIUM, PODIUM + 1.8, z0 + 6, z1 - 6, GLASS))

# ---- elevated departures road (multi-level forecourt) --------------------------------------------------------
DX0, DX1 = 188.0, 216.0
DY = 9.0  # deck top: departures level
DZ0, DZ1 = -156.0, 216.0
parts.append(span("deck", DX0, DX1, DY - 1.2, DY, DZ0, DZ1, ROAD))
parts.append(span("deck_edge", DX0 - 0.1, DX1 + 0.1, DY - 1.6, DY - 1.1, DZ0, DZ1, WHITE))
parts.append(span("kerb", DX0, DX0 + 5.0, DY, DY + 0.2, DZ0, DZ1, GREY))
parts.append(span("parapet", DX1 - 0.4, DX1, DY, DY + 1.1, DZ0, DZ1, WHITE))
parts.append(span("bridge_slab", HX1 + 0.3, DX0, DY - 0.6, DY + 0.2, HZ0 + 10, HZ1 - 10, GREY))
for z in range(int(DZ0) + 8, int(DZ1), 16):
    for x in (DX0 + 5, DX1 - 5):
        parts.append(cyl("deck_col", 0.9, DY - 1.2, (x, (DY - 1.2) / 2, z), "y", WHITE, verts=12))
    parts.append(span("deck_beam", DX0 + 2, DX1 - 2, DY - 2.6, DY - 1.2, z - 0.7, z + 0.7, WHITE))
# arrivals kerb canopy at ground level, under the deck's outer edge
parts.append(span("arr_kerb", DX1 + 0.5, DX1 + 6.0, 0, 0.25, DZ0 + 10, DZ1 - 10, GREY))


def ramp(z_hi, z_lo):
    def ring(z, y):
        return [(DX0, y, z), (DX1, y, z), (DX1, y - 0.9, z), (DX0, y - 0.9, z)]
    out = [flat(loft("ramp", [ring(z_hi, DY), ring(z_lo, 0.9)], ROAD, smooth=False))]
    for x in (DX0, DX1 - 0.4):
        wall = [(x, DY + 1.1, z_hi), (x + 0.4, DY + 1.1, z_hi), (x + 0.4, 0.9, z_lo), (x, 0.9, z_lo)]
        low = [(p[0], p[1] - 1.2, p[2]) for p in wall]
        out.append(flat(loft("ramp_wall", [wall, low], WHITE, smooth=False)))
    return out


parts += ramp(DZ0, DZ0 - 80.0)
parts += ramp(DZ1, DZ1 + 80.0)

# ---- jet bridges along the airside and off the pier ends -------------------------------------------------
def jet_bridge(x, zc, dirx=-1.0):
    """Rotunda by the wall at x, telescoping tunnel running out along dirx (+1/-1 in x)."""
    def sx(a, b):
        return (min(x + dirx * a, x + dirx * b), max(x + dirx * a, x + dirx * b))
    out = [cyl("rotunda", 2.6, 7.4, (x + dirx * 7, 3.7, zc), "y", BRIDGE, verts=14)]
    for name, (a, b), (y0, y1), hw, m in (
        ("link", (0, 7), (4.4, 7.4), 1.5, BRIDGE),
        ("tunnel", (7, 36), (4.2, 7.2), 1.7, BRIDGE),
        ("tunnel_band", (7, 36), (4.0, 4.3), 1.8, MULL),
        ("cab", (35.5, 40), (3.9, 7.4), 2.1, BRIDGE),
    ):
        x0, x1 = sx(a, b)
        out.append(span(name, x0, x1, y0, y1, zc - hw, zc + hw, m))
    x0, x1 = sx(32, 33)
    out.append(span("leg", x0, x1, 0, 4.0, zc - 1.9, zc + 1.9, GREY))
    out.append(span("bogie", x0 - 1, x1 + 1, 0, 0.9, zc - 2.4, zc + 2.4, GREY))
    return out


for k in range(10):
    parts += jet_bridge(HX0, -225.0 + k * 54.0)
for zc in (-330.0, -305.0, 343.0, 370.0):
    parts += jet_bridge(-106.0, zc)

t3 = join("airport3", parts)
meta(t3, landmark="airport3")
export(out_path(), [t3])
