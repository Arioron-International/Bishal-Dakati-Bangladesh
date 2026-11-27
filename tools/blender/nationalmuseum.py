"""Bangladesh National Museum (Shahbag, Dhaka), Syed Mainul Hossain, 1983.

Fitted to its OpenStreetMap footprint: a near-square 97 x 95 m block whose four corners are
stepped back in small bastion-like notches. Origin = area centroid of that footprint (151.2,
719.9); local axes match the game (-z north, +x east). The game places it at the centroid (see
src/world/landmark-defs/nationalmuseum.ts) and hides the plain extruded footprint.

What makes it read as the National Museum: a heavy four-storey block of red-brown brick and
exposed concrete, wrapped in deep horizontal concrete bands and ranks of tall brick fins, its
upper storeys cantilevered out over a shaded, glazed ground floor on pilotis. Solid brick corner
towers rise above the roof line. On the north side, facing Shahbag Road, a broad flight of steps
climbs to a deep two-storey glazed entrance recess under a concrete canopy.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403
import bmesh  # noqa: E402

reset()

BRICK = mat("red_brick", 0x8c4a34, 0.9)
BRICK_DK = mat("brick_shadow", 0x6e3a2a, 0.92)
CONCRETE = mat("exposed_concrete", 0xb3aa9c, 0.9)
GLASS = mat("glazing", 0x1c2830, 0.2, 0.4)
DARK = mat("window_recess", 0x231f1d, 0.6)
STONE = mat("step_stone", 0xc4bcae, 0.85)

# OSM footprint, local metres (world minus area centroid 151.2, 719.9), counter-clockwise in x-z
FP = [
    (46.4, -40.4), (46.4, -32.6), (42.8, -32.6), (42.8, -29.2), (48.4, -29.2), (48.4, 29.0), (41.7, 29.0),
    (41.7, 31.4), (45.6, 31.4), (45.6, 38.4), (40.6, 38.4), (40.6, 42.9), (32.3, 42.9), (32.3, 39.2),
    (29.9, 39.2), (29.9, 47.9), (-30.3, 47.9), (-30.3, 37.5), (-32.8, 37.5), (-32.8, 42.8), (-40.8, 42.8),
    (-40.8, 38.5), (-44.2, 38.5), (-44.2, 30.4), (-40.4, 30.4), (-40.4, 29.0), (-48.9, 29.0), (-48.9, -30.3),
    (-39.8, -30.3), (-39.8, -32.9), (-44.0, -32.9), (-44.0, -40.9), (-40.7, -40.9), (-40.7, -43.7),
    (-32.1, -43.7), (-32.1, -39.9), (-29.8, -39.9), (-29.8, -47.2), (29.8, -47.2), (29.8, -39.2),
    (32.9, -39.2), (32.9, -43.8), (41.5, -43.8), (41.5, -40.4),
]
NZ, SZ, EX, WX = -47.2, 47.9, 48.4, -48.9  # the four main facades

G1 = 5.0  # underside of the cantilevered upper storeys
STOREY = 4.4
ROOF = G1 + 3 * STOREY  # 18.2
TOWER = ROOF + 5.0


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


def extrude(name, pts, y0, y1, m):
    """Vertical prism of a horizontal (x, z) outline from y0 to y1."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lo = [bm.verts.new(G(x, y0, z)) for x, z in pts]
    hi = [bm.verts.new(G(x, y1, z)) for x, z in pts]
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


def along(name, a, b, out0, out1, y0, y1, m, ext=0.0):
    """Box lying along footprint edge a->b, from out0 to out1 metres outside it."""
    (x0, z0), (x1, z1) = a, b
    dx, dz = x1 - x0, z1 - z0
    L = (dx * dx + dz * dz) ** 0.5
    ux, uz = dx / L, dz / L
    nx, nz = uz, -ux  # outward normal (footprint is counter-clockwise)
    cx = (x0 + x1) / 2 + nx * (out0 + out1) / 2
    cz = (z0 + z1) / 2 + nz * (out0 + out1) / 2
    w = abs(ux) * (L + 2 * ext) + abs(nx) * (out1 - out0)
    d = abs(uz) * (L + 2 * ext) + abs(nz) * (out1 - out0)
    return box(name, w, y1 - y0, d, (cx, (y0 + y1) / 2, cz), m)


def at_edge(a, b, t, off):
    (x0, z0), (x1, z1) = a, b
    dx, dz = x1 - x0, z1 - z0
    L = (dx * dx + dz * dz) ** 0.5
    return x0 + dx * t + dz / L * off, z0 + dz * t - dx / L * off


def entrance_edge(a, b):
    return abs(a[1] - NZ) < 0.1 and abs(b[1] - NZ) < 0.1


parts = []

# ---- ground floor: glazed and shaded, set back under the cantilever -------------------------
ground = extrude("ground", FP, 0, G1, BRICK_DK)
REC = 3.4
cut(ground, [
    span("rec_n", -29.6, 29.6, -1, G1 + 1, NZ - 1, NZ + REC, GLASS),
    span("rec_s", -30.1, 29.7, -1, G1 + 1, SZ - REC, SZ + 1, GLASS),
    span("rec_e", EX - REC, EX + 1, -1, G1 + 1, -29.0, 28.8, GLASS),
    span("rec_w", WX - 1, WX + REC, -1, G1 + 1, -30.1, 28.8, GLASS),
])
parts.append(ground)
for k in range(9):  # pilotis under the cantilevered facades, and mullions in the glazing
    t = -26 + k * 6.5
    for (x, z) in ((t, NZ + 1.4), (t, SZ - 1.4), (EX - 1.4, t), (WX + 1.4, t)):
        if abs(z - NZ) < 2 and abs(x) < 13:
            continue  # the entrance steps go here
        parts.append(span("pilotis", x - 0.45, x + 0.45, 0, G1, z - 0.45, z + 0.45, CONCRETE))

# ---- upper storeys: brick block on the full footprint ----------------------------------------
upper = extrude("upper", FP, G1, ROOF, BRICK)
EW, ED, EH = 13.0, 7.0, G1 + 2 * STOREY  # entrance recess half-width, depth, top
cut(upper, [span("entry", -EW, EW, G1 - 0.01, EH, NZ - 1, NZ + ED, GLASS)])
parts.append(upper)
parts.append(span("entry_floor", -EW, EW, G1 - 0.35, G1 + 0.02, NZ - 0.2, NZ + ED, STONE))
for k in range(9):  # glazing mullions at the back of the recess
    x = -EW + 1.3 + k * (2 * EW - 2.6) / 8
    parts.append(span("mullion", x - 0.12, x + 0.12, G1, EH, NZ + ED - 0.4, NZ + ED - 0.1, CONCRETE))
parts.append(span("transom", -EW, EW, G1 + STOREY - 0.15, G1 + STOREY + 0.15, NZ + ED - 0.5, NZ + ED - 0.1, CONCRETE))
for x in (-EW + 4.5, EW - 4.5):  # two big piers stand in the recess mouth
    parts.append(span("entry_pier", x - 0.9, x + 0.9, G1, EH, NZ + 0.6, NZ + 2.4, CONCRETE))
parts.append(span("canopy", -EW - 1.5, EW + 1.5, EH - 0.1, EH + 1.1, NZ - 3.2, NZ + 1.0, CONCRETE))

# deep concrete soffit/floor bands and the roof coping, wrapping every edge of the footprint
n = len(FP)
for i in range(n):
    a, b = FP[i], FP[(i + 1) % n]
    parts.append(along("soffit", a, b, -0.3, 0.9, G1 - 0.9, G1 + 0.2, CONCRETE, ext=0.9))
    parts.append(along("coping", a, b, -0.3, 0.9, ROOF - 0.5, ROOF + 1.1, CONCRETE, ext=0.9))
    for s in (1, 2):
        y = G1 + s * STOREY
        if entrance_edge(a, b):
            for (x0, x1) in ((-30.7, -EW - 0.2), (EW + 0.2, 30.7)):  # broken by the entrance recess
                parts.append(span("band", x0, x1, y - 0.35, y + 0.35, NZ - 0.9, NZ + 0.3, CONCRETE))
        else:
            parts.append(along("band", a, b, -0.3, 0.9, y - 0.35, y + 0.35, CONCRETE, ext=0.9))

    # tall brick fins with slit windows between them, on the long facades only
    L = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
    if L < 20:
        continue
    bays = int(L / 3.0)
    for k in range(bays + 1):
        t = (k + 0.0) / bays
        fx, fz = at_edge(a, b, t, 0.0)
        if entrance_edge(a, b) and abs(fx) < EW + 0.5:
            continue
        cx, cz = at_edge(a, b, t, 0.55)
        horiz = abs(a[1] - b[1]) < 0.1
        w, d = (0.5, 1.3) if horiz else (1.3, 0.5)
        parts.append(box("fin", w, ROOF - G1 - 0.4, d, (cx, (G1 + ROOF) / 2, cz), BRICK))
    for k in range(bays):
        t = (k + 0.5) / bays
        fx, fz = at_edge(a, b, t, 0.0)
        if entrance_edge(a, b) and abs(fx) < EW + 2:
            continue
        cx, cz = at_edge(a, b, t, 0.04)
        horiz = abs(a[1] - b[1]) < 0.1
        for s in range(3):
            y0 = G1 + s * STOREY + 0.9
            h = STOREY - 2.0 if s < 2 else STOREY - 2.6  # top storey: shorter clerestory slits
            w, d = (0.9, 0.12) if horiz else (0.12, 0.9)
            parts.append(box("slit", w, h, d, (cx, y0 + h / 2, cz), DARK))

# ---- solid brick corner towers rising above the roof -----------------------------------------
for sx in (1, -1):
    for sz in (1, -1):
        x0, x1 = sorted((sx * 31.0, sx * 42.0))
        z0, z1 = sorted((sz * 31.5, sz * 40.5))
        parts.append(span("tower", x0, x1, ROOF, TOWER, z0, z1, BRICK))
        parts.append(span("tower_cap", x0 - 0.4, x1 + 0.4, TOWER, TOWER + 0.6, z0 - 0.4, z1 + 0.4, CONCRETE))

# ---- roof: central cross-shaped clerestory over the galleries' top-lit hall -------------------
parts.append(extrude("roof", FP, ROOF - 0.1, ROOF + 0.25, CONCRETE))
for (x0, x1, z0, z1) in ((-30, 29.5, -7, 7.6), (-12, 14.5, -19, 19.8)):
    parts.append(span("clere", x0, x1, ROOF, ROOF + 3.2, z0, z1, BRICK_DK))
    parts.append(span("clere_glass", x0 - 0.05, x1 + 0.05, ROOF + 1.0, ROOF + 2.4, z0 - 0.05, z1 + 0.05, GLASS))
    parts.append(span("clere_cap", x0 - 0.5, x1 + 0.5, ROOF + 3.2, ROOF + 3.7, z0 - 0.5, z1 + 0.5, CONCRETE))

# ---- the broad flight of steps up from Shahbag Road (north) ----------------------------------
RISE, RUN = 0.4167, 0.8
NST = round(G1 / RISE)
SW = EW - 1.0
for i in range(NST):
    zf = NZ - (NST - i) * RUN  # front edge of tread i
    parts.append(span("step", -SW, SW, 0, (i + 1) * RISE, zf, NZ + 0.4, STONE))
for x in (-SW - 1.2, SW):  # cheek walls
    parts.append(prism("cheek", [(NZ - NST * RUN - 0.3, 0), (NZ + 0.4, 0), (NZ + 0.4, G1 + 1.1),
                                 (NZ - 0.3, G1 + 1.1), (NZ - NST * RUN - 0.3, 1.1)], "x", 1.2, CONCRETE))
    parts[-1].location = G(x + 0.6, 0, 0)
parts.append(span("forecourt", -36, 36, 0, 0.12, NZ - NST * RUN - 4, NZ, STONE))

museum = join("nationalmuseum", parts)
flat(museum)
meta(museum, landmark="nationalmuseum")
export(out_path(), [museum])
