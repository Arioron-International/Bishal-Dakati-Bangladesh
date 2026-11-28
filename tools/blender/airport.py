"""Hazrat Shahjalal International Airport, Terminals 1 and 2 (Kurmitola, Dhaka), opened 1980.

Fitted to the OpenStreetMap footprints of the original terminal complex: the long main terminal
(its 250 x 104 m landside hall and the 575 m airside concourse with its gate pods), the Domestic
Terminal to the south and the International Terminal annex to the north.

Local frame: origin at world (1270, -11500), between the terminals. The airport is laid out on the
runway grid, so the model is built square to it: local -z runs along the terminal (NNW) and local
+x points to the landside forecourt (ENE). The game turns it by yaw 0.635 (src/world/landmark-defs/
airport.ts), which maps local (x, z) to world (x cos + z sin, -x sin + z cos) + origin.

What makes it read as Dhaka's old terminal: a long white roofline of repeated shallow concrete
barrel vaults whose arched ends line the landside facade like a row of canopies, glass walls below,
and the elevated departures drive with its ramps running along the forecourt.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_concrete", 0xeeece6, 0.6)
GREY = mat("grey_concrete", 0xb9b6ae, 0.8)
GLASS = mat("glass_wall", 0x4a6272, 0.25, 0.1)
ROAD = mat("road_deck", 0x55585c, 0.9)
BRIDGE = mat("jet_bridge", 0xc8ccd0, 0.5, 0.1)


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


def extrude(name, pts, y0, y1, m):
    """Vertical extrusion of a (possibly concave) footprint given as local (x, z) points."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new(G(x, y0, z)) for x, z in pts]
    face = bm.faces.new(vs)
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


def arc(W, rise, seg=10):
    """Segmental arc across a chord W with the given rise: list of (s, dy) from -W/2 to W/2."""
    R = (W * W / 4 + rise * rise) / (2 * rise)
    return [(s, math.sqrt(R * R - s * s) - (R - rise)) for s in (-W / 2 + W * i / seg for i in range(seg + 1))]


def vault(name, axis, a0, a1, c, W, y0, rise, t=0.45):
    """Thin concrete barrel-vault shell springing at y0. axis 'x': runs a0..a1 in x, centred at z=c."""
    pts = arc(W, rise)
    prof = [(s, y0 + dy) for s, dy in pts] + [(s, y0 + dy - t) for s, dy in reversed(pts)]
    ob = flat(prism(name, prof, axis, a1 - a0, WHITE))
    m = (a0 + a1) / 2
    ob.location = G(m, 0, c) if axis == "x" else G(c, 0, m)
    return ob


def lunette(name, axis, a, c, W, y0, rise):
    """Glass infill under a vault end, at position a along the vault axis."""
    pts = arc(W * 0.96, rise * 0.92)
    prof = [(s, y0 + dy - 0.5) for s, dy in pts]
    ob = flat(prism(name, prof, axis, 0.25, GLASS))
    ob.location = G(a, 0, c) if axis == "x" else G(c, 0, a)
    return ob


parts = []

# ---- main terminal: 250 m landside hall under 20 barrel vaults -----------------------------------
HX0, HX1, HZ0, HZ1 = -82.0, 21.0, -96.0, 152.0
HH = 11.0  # vault springing
parts.append(span("hall_glass", HX0 + 0.3, HX1 - 0.6, 0, HH - 1.2, HZ0 + 0.3, HZ1 - 0.3, GLASS))
parts.append(span("hall_slab", HX0, HX1 + 0.2, HH - 1.2, HH, HZ0, HZ1, WHITE))
parts.append(span("hall_mezz", HX1 - 0.7, HX1 - 0.4, 4.6, 5.2, HZ0, HZ1, WHITE))  # departures floor line
N = 20
W = (HZ1 - HZ0) / N
for k in range(N + 1):
    z = HZ0 + k * W
    parts.append(span("hall_pier", HX1 - 0.9, HX1 + 0.5, 0, HH, z - 0.6, z + 0.6, WHITE))
    parts.append(span("hall_pier_w", HX0 - 0.4, HX0 + 0.8, 0, HH, z - 0.6, z + 0.6, WHITE))
    parts.append(span("gutter", HX0 - 1, HX1 + 6, HH, HH + 0.6, z - 0.5, z + 0.5, WHITE))
for k in range(N):
    zc = HZ0 + (k + 0.5) * W
    parts.append(vault("vault", "x", HX0 - 1, HX1 + 6, zc, W, HH, 4.2))  # overhangs the forecourt by 5 m
    parts.append(lunette("lunette", "x", HX1 - 0.6, zc, W, HH, 4.2))
    parts.append(lunette("lunette_w", "x", HX0 + 0.3, zc, W, HH, 4.2))
# the vaults' arched ends carry a deep fascia beam along the forecourt
parts.append(span("fascia", HX1 + 5.6, HX1 + 6.2, HH - 0.6, HH, HZ0, HZ1, WHITE))

# landside entrance porch (the footprint's 18 m bump)
parts.append(span("porch", HX1, 39.5, 7.0, 8.0, 26.0, 44.0, WHITE))
for z in (26.5, 43.5):
    for x in (30.0, 39.0):
        parts.append(cyl("porch_col", 0.5, 7.0, (x, 3.5, z), "y", WHITE, verts=10))

# ---- airside concourse: 575 m long, 46 small vaults, gate pods and jet bridges -----------------------
CX0, CX1, CZ0, CZ1 = -104.0, -80.0, -330.0, 243.0
CH = 8.0
parts.append(span("conc_glass", CX0 + 4.3, CX1 - 0.3, 0, CH - 1, CZ0 + 0.3, CZ1 - 0.3, GLASS))
parts.append(span("conc_slab", CX0 + 4, CX1, CH - 1, CH, CZ0, CZ1, WHITE))
NC = 46
WC = (CZ1 - CZ0) / NC
for k in range(NC):
    zc = CZ0 + (k + 0.5) * WC
    parts.append(vault("cvault", "x", CX0 + 3, CX1 + 1, zc, WC, CH, 2.6, 0.35))
    parts.append(lunette("clunette", "x", CX0 + 4.4, zc, WC, CH, 2.6))
    if k % 2 == 0:  # gate pods stepping out to the apron, as in the notched footprint
        parts.append(span("pod", CX0, CX0 + 4.4, 0, CH - 1.5, zc - WC / 2 + 0.5, zc + WC / 2 - 0.5, WHITE))
        parts.append(span("pod_glass", CX0 - 0.15, CX0 + 0.5, 1.0, CH - 2.6, zc - WC / 2 + 1.5, zc + WC / 2 - 1.5, GLASS))
for k in range(NC + 1):
    z = CZ0 + k * WC
    parts.append(span("conc_pier", CX0 + 3.6, CX0 + 4.6, 0, CH, z - 0.4, z + 0.4, WHITE))


def jet_bridge(zc):
    x = CX0 - 0.2
    out = [
        cyl("rotunda", 2.4, 6.6, (x - 6, 3.3, zc), "y", BRIDGE, verts=14),
        span("link", x - 6, x, 3.8, 6.6, zc - 1.4, zc + 1.4, BRIDGE),
        span("tunnel", x - 32, x - 6, 3.6, 6.4, zc - 1.6, zc + 1.6, BRIDGE),
        span("tunnel_band", x - 32, x - 6, 3.4, 3.7, zc - 1.7, zc + 1.7, GREY),
        span("cab", x - 36, x - 31.5, 3.3, 6.6, zc - 2.0, zc + 2.0, BRIDGE),
        span("leg", x - 29, x - 28, 0, 3.4, zc - 1.8, zc - 1.0, GREY),
        span("leg", x - 29, x - 28, 0, 3.4, zc + 1.0, zc + 1.8, GREY),
        span("bogie", x - 30, x - 27, 0, 0.8, zc - 2.2, zc + 2.2, GREY),
    ]
    return out


for k in range(1, NC, 6):
    parts += jet_bridge(CZ0 + (k + 0.5) * WC)

# ---- Domestic Terminal (south) --------------------------------------------------------------------
DOM = [(-47.9, 157.4), (-48.2, 217.5), (-63.8, 217.3), (-63.7, 204.5), (-73.7, 204.3), (-73.9, 240.1),
       (-48.6, 240.4), (-48.6, 236.4), (8.0, 237.0), (8.0, 176.7), (8.3, 163.7), (8.4, 158.1)]
parts.append(extrude("dom_glass", DOM, 0, 9.0, GLASS))
parts.append(extrude("dom_slab", DOM, 9.0, 10.0, WHITE))
ND = 7
WD = (236.5 - 158.0) / ND
for k in range(ND):
    zc = 158.0 + (k + 0.5) * WD
    parts.append(vault("dvault", "x", -48.0, 12.0, zc, WD, 10.0, 3.6))
    parts.append(lunette("dlunette", "x", 7.9, zc, WD, 10.0, 3.6))
for k in range(ND + 1):
    z = 158.0 + k * WD
    parts.append(span("dom_pier", 7.6, 8.9, 0, 10.0, z - 0.6, z + 0.6, WHITE))
    parts.append(span("dgutter", -48.5, 12.0, 10.0, 10.5, z - 0.45, z + 0.45, WHITE))
parts.append(span("dom_fascia", 11.5, 12.1, 9.4, 10.0, 158.0, 236.5, WHITE))

# ---- International Terminal annex (north) ----------------------------------------------------------
INTL = [(4.4, -135.4), (4.6, -148.9), (27.7, -149.2), (38.0, -163.2), (63.1, -185.5), (90.7, -189.0),
        (111.6, -186.4), (144.1, -158.3), (145.5, -131.5)]
parts.append(extrude("intl_glass", INTL, 0, 10.0, GLASS))
parts.append(extrude("intl_slab", INTL, 10.0, 11.0, WHITE))
NI = 9
WI = (140.0 - 30.0) / NI
for k in range(NI):
    xc = 30.0 + (k + 0.5) * WI
    parts.append(vault("ivault", "z", -151.0, -129.0, xc, WI, 11.0, 3.8))
    parts.append(lunette("ilunette", "z", -132.0, xc, WI, 11.0, 3.8))
for k in range(NI + 1):
    x = 30.0 + k * WI
    parts.append(span("intl_pier", x - 0.6, x + 0.6, 0, 11.0, -133.0, -131.6, WHITE))
    parts.append(span("igutter", x - 0.45, x + 0.45, 11.0, 11.5, -151.0, -129.0, WHITE))

# ---- elevated departures drive along the forecourt -------------------------------------------------
DX0, DX1 = 25.0, 57.0
DY = 7.0  # deck top
DZ0, DZ1 = -76.0, 104.0
parts.append(span("deck", DX0, DX1, DY - 1.0, DY, DZ0, DZ1, ROAD))
parts.append(span("deck_edge", DX0 - 0.1, DX1 + 0.1, DY - 1.4, DY - 0.9, DZ0, DZ1, WHITE))
parts.append(span("kerb", DX0, DX0 + 4.0, DY, DY + 0.2, DZ0, DZ1, GREY))  # drop-off kerb
parts.append(span("parapet", DX1 - 0.4, DX1, DY, DY + 1.1, DZ0, DZ1, WHITE))
parts.append(span("walk", HX1 + 0.5, DX0, DY - 0.6, DY + 0.2, HZ0 + 4, HZ1 - 4, GREY))  # deck to the doors
for z in range(int(DZ0) + 8, int(DZ1), 15):
    for x in (DX0 + 5, DX1 - 5):
        parts.append(cyl("deck_col", 0.8, DY - 1.0, (x, (DY - 1.0) / 2, z), "y", WHITE, verts=12))
    parts.append(span("deck_beam", DX0 + 2, DX1 - 2, DY - 2.2, DY - 1.0, z - 0.6, z + 0.6, WHITE))


def ramp(z_hi, z_lo):
    """Sloped carriageway from the deck (at z_hi) to the ground (at z_lo)."""
    def ring(z, y):
        return [(DX0, y, z), (DX1, y, z), (DX1, y - 0.8, z), (DX0, y - 0.8, z)]
    deck = flat(loft("ramp", [ring(z_hi, DY), ring(z_lo, 0.8)], ROAD, smooth=False))
    out = [deck]
    for x in (DX0, DX1 - 0.4):
        wall = [(x, DY + 1.1, z_hi), (x + 0.4, DY + 1.1, z_hi), (x + 0.4, 0.8, z_lo), (x, 0.8, z_lo)]
        low = [(p[0], p[1] - 1.1, p[2]) for p in wall]
        out.append(flat(loft("ramp_wall", [wall, low], WHITE, smooth=False)))
    return out


parts += ramp(DZ0, -126.0)
parts += ramp(DZ1, 160.0)

airport = join("airport", parts)
meta(airport, landmark="airport")
export(out_path(), [airport])
