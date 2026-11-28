"""Mausoleum of Three Leaders (Teen Netar Mazar), Shahbag, Dhaka, 1963.

Fitted to its OpenStreetMap footprint, a 33 x 59.5 m rectangle turned 13.2 deg: model +x runs
along the short side, +z along the long side, and the game rotates it by yaw = 0.2299 (see
src/world/landmark-defs/threeleaders.ts). Origin = centroid of the footprint (world 705.2, 1646.3).

What makes it read as the Teen Netar Mazar: a tall, slender white concrete canopy whose four faces
are pointed parabolic arches, the shells meeting overhead in groins like a vault cut open on every
side, standing on a black marble platform over the three graves, ringed by a still pool with
steps and causeways across it.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

WHITE = mat("white_concrete", 0xf4f2ec, 0.6)
BLACK = mat("black_marble", 0x1c1d20, 0.25)
GREY = mat("grey_marble", 0x7c7f84, 0.35)
PAVING = mat("paving", 0xc9c3b6, 0.9)
WATER = mat("pool_water", 0x3c6670, 0.08, 0.3)
LAWN = mat("lawn", 0x5b7f3a, 0.95)

HX, HZ = 16.45, 29.75  # half sizes of the footprint


def span(name, x0, x1, y0, y1, z0, z1, m):
    return box(name, x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m)


def pointed(w, h, y0=0.0, p=1.8, seg=16):
    """Pointed parabolic arch outline: vertical at the springing, meeting in a point at the apex."""
    right = [(w * (1 - (i / seg) ** p), y0 + h * i / seg) for i in range(seg)]
    left = [(-x, y) for x, y in reversed(right)]
    return right + [(0.0, y0 + h)] + left


def boolean(target, other, op):
    mod = target.modifiers.new("b", "BOOLEAN")
    mod.operation = op
    mod.solver = "EXACT"
    mod.object = other
    select_only(target)
    bpy.ops.object.modifier_apply(modifier="b")
    bpy.data.objects.remove(other, do_unlink=True)
    return target


def vault(name, w, h, t, y0, m):
    """Groin vault of two crossing pointed barrels, hollowed so every face is an open arch."""
    a = prism(name, pointed(w, h, y0), "z", 2 * w, m)
    boolean(a, prism(name + "_x", pointed(w, h, y0), "x", 2 * w, m), "UNION")
    inner = prism(name + "_in", pointed(w - t, h - t * 1.6, y0 - 0.5), "z", 2 * w + 4, m)
    boolean(inner, prism(name + "_inx", pointed(w - t, h - t * 1.6, y0 - 0.5), "x", 2 * w + 4, m), "UNION")
    boolean(a, inner, "DIFFERENCE")
    return flat(a)


parts = []

# ---- grounds: lawn edges, paving, and the pool ring --------------------------------------------
parts.append(span("lawn", -HX, HX, 0, 0.15, -HZ, HZ, LAWN))
parts.append(span("paving", -HX + 2.0, HX - 2.0, 0.15, 0.3, -HZ + 2.0, HZ - 2.0, PAVING))
PX, PZ = 12.0, 22.5  # pool half sizes
parts.append(span("pool_kerb", -PX - 0.5, PX + 0.5, 0.3, 0.6, -PZ - 0.5, PZ + 0.5, GREY))
parts.append(span("pool", -PX, PX, 0.6, 0.64, -PZ, PZ, WATER))
# causeways across the pool on the long axis, each ending in a flight of steps
for s in (-1, 1):
    parts.append(span("causeway", -2.5, 2.5, 0.3, 0.9, min(s * 9.5, s * (PZ + 0.5)), max(s * 9.5, s * (PZ + 0.5)), GREY))
    for i in range(3):
        z = s * (PZ + 0.5 + i * 0.6)
        parts.append(span("causeway_step", -3.0, 3.0, 0.3, 0.9 - (i + 1) * 0.2, min(z, z + s * 0.6), max(z, z + s * 0.6), GREY))

# ---- the raised platform with its steps -------------------------------------------------------
PL = 9.5  # platform half size
for i, (hw, y1) in enumerate(((PL + 1.2, 0.9), (PL + 0.6, 1.5), (PL, 2.1))):
    parts.append(span("platform_step", -hw, hw, 0.3, y1, -hw, hw, GREY if i < 2 else BLACK))
parts.append(span("platform_edge", -PL - 0.05, PL + 0.05, 2.1, 2.2, -PL - 0.05, PL + 0.05, GREY))

# the three graves on a low black dais, laid side by side
parts.append(span("dais", -4.6, 4.6, 2.2, 2.6, -2.6, 2.6, BLACK))
for x in (-3.0, 0.0, 3.0):
    parts.append(span("grave_base", x - 0.85, x + 0.85, 2.6, 2.85, -1.6, 1.6, GREY))
    parts.append(span("grave", x - 0.6, x + 0.6, 2.85, 3.55, -1.35, 1.35, BLACK))
    parts.append(span("grave_top", x - 0.45, x + 0.45, 3.55, 3.75, -1.2, 1.2, BLACK))

# ---- the canopy: tall pointed parabolic arches meeting overhead ---------------------------------
parts.append(vault("canopy", 8.6, 21.0, 1.1, 2.2, WHITE))
parts.append(cyl("canopy_spire", 0.28, 3.0, (0, 2.2 + 21.0 + 0.6, 0), "y", WHITE, verts=8, r2=0.02))
for sx in (-1, 1):  # footings where the arch legs meet the platform
    for sz in (-1, 1):
        parts.append(span("footing", sx * 8.6 - (1.6 if sx > 0 else 0), sx * 8.6 + (0 if sx > 0 else 1.6), 2.2, 2.5,
                          sz * 8.6 - (1.6 if sz > 0 else 0), sz * 8.6 + (0 if sz > 0 else 1.6), GREY))

mazar = join("threeleaders", parts)
meta(mazar, landmark="threeleaders")
export(out_path(), [mazar])
