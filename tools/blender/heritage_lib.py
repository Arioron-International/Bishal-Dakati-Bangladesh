"""Type-based builders for the small heritage landmarks (monuments, memorials, Shaheed Minars, gates,
zoo cages, forts, tombs, museums, manors...). Each generated tools/blender/<id>.py calls
`build(model, seed, w, d)` and joins the returned parts.

These are type models placed at the real OSM position, not replicas of each building: dimensions
vary by `seed` so neighbours of the same type don't look identical. No signage, logos or emblems.
Game-local axes: x across, y up, z back (see lib.G).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa


def _palette():
    return dict(
        stone=mat("h_stone", 0xcfc8b8, 0.85),
        white=mat("h_white", 0xefeae0, 0.7),
        dark=mat("h_dark", 0x4a4a4e, 0.8),
        brick=mat("h_brick", 0xa5513f, 0.85),
        roof=mat("h_roof", 0x8a4b3a, 0.8),
        dome=mat("h_dome", 0xdcd8cc, 0.45, 0.15),
        green=mat("h_green", 0x5e8c4e, 0.95),
        metal=mat("h_metal", 0x3a3d42, 0.6, 0.4),
        glass=mat("h_glass", 0x7ba3b8, 0.14, 0.2),
    )


def _steps(parts, P, w, d, n=3, step=0.25, grow=0.9):
    """Stacked plinth tiers from the ground up; returns the top height."""
    y = 0.0
    for i in range(n):
        tw, td = w + (n - 1 - i) * grow * 2, d + (n - 1 - i) * grow * 2
        parts.append(box(f"tier{i}", tw, step, td, (0, y + step / 2, 0), P["stone"]))
        y += step
    return y


def shaheed_minar(r, P):
    parts = [box("plat", 12.0, 0.5, 7.0, (0, 0.25, 0), P["stone"]), box("step", 14.0, 0.25, 9.0, (0, 0.125, 0), P["stone"])]
    hs = [3.6, 5.2, 7.6, 5.2, 3.6]
    scale = r.uniform(0.8, 1.3)
    for i, h in enumerate(hs):
        x = (i - 2) * 1.9 * scale
        parts.append(box(f"panel{i}", 1.2 * scale, h * scale, 0.5, (x, 0.5 + h * scale / 2, 0), P["white"]))
    parts.append(box("base_wall", 11.0 * scale, 0.5, 0.8, (0, 0.75, 1.6), P["stone"]))
    return parts


def monument(r, P):
    parts = []
    top = _steps(parts, P, 3.0, 3.0)
    h = r.uniform(6.0, 13.0)
    if r.random() < 0.5:
        parts.append(box("column", 1.2, h, 1.2, (0, top + h / 2, 0), P["stone"]))
        parts.append(box("cap", 1.7, 0.45, 1.7, (0, top + h + 0.22, 0), P["white"]))
        parts.append(cyl("finial", 0.55, 1.4, (0, top + h + 1.2, 0), "y", P["stone"], verts=4, r2=0.05))
    else:
        parts.append(cyl("column", 0.7, h, (0, top + h / 2, 0), "y", P["white"], verts=16))
        parts.append(sphere("ball", 0.95, (0, top + h + 0.7, 0), P["dome"]))
    return parts


def memorial(r, P, small=False):
    R = 2.6 if small else r.uniform(4.0, 6.0)
    parts = [cyl("plat", R, 0.4, (0, 0.2, 0), "y", P["stone"], verts=28), cyl("plat2", R * 0.7, 0.3, (0, 0.55, 0), "y", P["white"], verts=24)]
    h = 2.6 if small else r.uniform(3.2, 5.0)
    parts.append(box("stele", 1.1, h, 0.5, (0, 0.7 + h / 2, 0), P["white"]))
    if not small:
        for s in (-1, 1):
            parts.append(box(f"wing{s}", 0.4, h * 0.55, 3.0, (s * R * 0.55, 0.4 + h * 0.275, 0.4), P["stone"]))
    return parts


def cage(r, P):
    W, D = r.uniform(5.0, 9.0), r.uniform(4.0, 7.0)
    parts = [box("base", W, 0.3, D, (0, 0.15, 0), P["stone"])]
    # fence posts and rails round the perimeter
    for x in [-W / 2 + i * W / 4 for i in range(5)]:
        for z in (-D / 2, D / 2):
            parts.append(cyl(f"pa{x:.1f}{z:.1f}", 0.07, 2.6, (x, 1.6, z), "y", P["metal"], verts=6))
    for z in [-D / 2 + i * D / 3 for i in range(1, 3)]:
        for x in (-W / 2, W / 2):
            parts.append(cyl(f"pb{x:.1f}{z:.1f}", 0.07, 2.6, (x, 1.6, z), "y", P["metal"], verts=6))
    for y in (0.5, 1.6, 2.8):
        parts.append(box(f"rf{y}", W, 0.06, 0.06, (0, y, D / 2), P["metal"]))
        parts.append(box(f"rb{y}", W, 0.06, 0.06, (0, y, -D / 2), P["metal"]))
        parts.append(box(f"rl{y}", 0.06, 0.06, D, (-W / 2, y, 0), P["metal"]))
        parts.append(box(f"rr{y}", 0.06, 0.06, D, (W / 2, y, 0), P["metal"]))
    parts.append(box("shelter", W * 0.4, 1.8, D * 0.35, (W * 0.25, 1.2, -D * 0.28), P["stone"]))
    parts.append(box("shelter_roof", W * 0.45, 0.2, D * 0.4, (W * 0.25, 2.2, -D * 0.28), P["roof"]))
    return parts


def museum(r, P, w=None, d=None):
    w = w or r.uniform(16.0, 24.0)
    d = d or r.uniform(10.0, 15.0)
    parts = [box("block", w, 6.5, d, (0, 3.25, 0), P["white"]), box("cornice", w + 0.8, 0.5, d + 0.8, (0, 6.75, 0), P["stone"])]
    n = 6
    for i in range(n):
        x = -w * 0.3 + i * (w * 0.6 / (n - 1))
        parts.append(cyl(f"col{i}", 0.35, 5.8, (x, 2.9, -d / 2 - 1.3), "y", P["white"], verts=12))
    parts.append(box("portico", w * 0.65, 0.6, 3.0, (0, 6.0, -d / 2 - 1.3), P["stone"]))
    parts.append(box("steps", w * 0.7, 0.4, 2.4, (0, 0.2, -d / 2 - 1.8), P["stone"]))
    for i in range(3):
        parts.append(box(f"win{i}", w * 0.7, 1.2, 0.2, (0, 2.0 + i * 1.6, d / 2 + 0.1), P["glass"]))
    if r.random() < 0.5:
        parts.append(sphere("dome", min(w, d) * 0.22, (0, 7.0, 0), P["dome"], scale=(1, 0.7, 1)))
    return parts


def fort(r, P, w=None, d=None, katra=False):
    w = w or r.uniform(20.0, 30.0)
    d = d or r.uniform(20.0, 30.0)
    H = 6.0 if not katra else 5.0
    t = 1.4
    parts = [box("wall_b", w, H, t, (0, H / 2, d / 2), P["brick"]), box("wall_l", t, H, d, (-w / 2, H / 2, 0), P["brick"]),
             box("wall_r", t, H, d, (w / 2, H / 2, 0), P["brick"])]
    gap = 5.0
    sw = (w - gap) / 2
    parts += [box("wall_f1", sw, H, t, (-w / 2 + sw / 2, H / 2, -d / 2), P["brick"]), box("wall_f2", sw, H, t, (w / 2 - sw / 2, H / 2, -d / 2), P["brick"]),
              box("gate_lintel", gap + 1.0, 1.5, t + 0.6, (0, H - 0.5, -d / 2), P["stone"])]
    for sx in (-1, 1):
        for sz in (-1, 1):
            parts.append(cyl(f"tower{sx}{sz}", 2.2, H + 2.5, (sx * w / 2, (H + 2.5) / 2, sz * d / 2), "y", P["brick"], verts=14))
            parts.append(cyl(f"cap{sx}{sz}", 2.5, 1.2, (sx * w / 2, H + 3.1, sz * d / 2), "y", P["dome"], verts=14, r2=0.3))
    parts.append(box("hall", w * 0.4, 4.0, d * 0.3, (0, 2.0, d * 0.2), P["stone"]))
    return parts


def gate(r, P):
    span = r.uniform(6.0, 9.0)
    H = r.uniform(5.0, 7.5)
    parts = []
    for s in (-1, 1):
        parts.append(box(f"pillar{s}", 1.4, H, 1.4, (s * span / 2, H / 2, 0), P["stone"]))
        parts.append(box(f"pcap{s}", 1.9, 0.5, 1.9, (s * span / 2, H + 0.25, 0), P["white"]))
        parts.append(box(f"wing{s}", 4.0, 2.4, 0.6, (s * (span / 2 + 2.9), 1.2, 0), P["stone"]))
    parts.append(box("lintel", span + 1.8, 1.0, 1.6, (0, H + 0.5, 0), P["white"]))
    parts.append(box("crown", span * 0.4, 1.2, 1.2, (0, H + 1.6, 0), P["stone"]))
    return parts


def tomb(r, P):
    parts = [box("base", 10.0, 0.8, 10.0, (0, 0.4, 0), P["stone"]), box("base2", 8.4, 0.6, 8.4, (0, 1.1, 0), P["white"]),
             box("body", 6.0, 4.0, 6.0, (0, 3.4, 0), P["white"]), cyl("drum", 2.6, 1.2, (0, 6.0, 0), "y", P["white"], verts=20),
             sphere("dome", 2.8, (0, 6.6, 0), P["dome"], scale=(1, 0.85, 1))]
    for sx in (-1, 1):
        for sz in (-1, 1):
            parts.append(cyl(f"pil{sx}{sz}", 0.35, 5.0, (sx * 3.4, 3.3, sz * 3.4), "y", P["stone"], verts=10))
    return parts


def viewpoint(r, P):
    parts = [box("plat", 5.0, 0.3, 5.0, (0, 7.0, 0), P["stone"]), box("roof", 5.8, 0.3, 5.8, (0, 9.6, 0), P["roof"])]
    for sx in (-1, 1):
        for sz in (-1, 1):
            parts.append(box(f"leg{sx}{sz}", 0.35, 7.0, 0.35, (sx * 2.3, 3.5, sz * 2.3), P["metal"]))
            parts.append(box(f"post{sx}{sz}", 0.25, 2.6, 0.25, (sx * 2.5, 8.3, sz * 2.5), P["metal"]))
    parts.append(box("rail_f", 5.0, 0.08, 0.08, (0, 7.9, 2.5), P["metal"]))
    return parts


def shrine(r, P):
    return [box("base", 3.2, 0.4, 3.2, (0, 0.2, 0), P["stone"]), box("hut", 2.4, 2.0, 2.4, (0, 1.4, 0), P["white"]),
            cyl("roof", 2.1, 1.3, (0, 3.05, 0), "y", P["roof"], verts=4, r2=0.1)]


def manor(r, P, w=None, d=None):
    w = w or r.uniform(18.0, 24.0)
    d = d or r.uniform(11.0, 15.0)
    parts = [box("ground", w, 4.0, d, (0, 2.0, 0), P["white"]), box("upper", w - 1.0, 3.6, d - 1.0, (0, 5.8, 0), P["stone"]),
             box("parapet", w + 0.6, 0.6, d + 0.6, (0, 7.9, 0), P["white"])]
    for i in range(7):
        x = -w * 0.4 + i * (w * 0.8 / 6)
        parts.append(cyl(f"col{i}", 0.3, 3.8, (x, 1.9, -d / 2 - 1.2), "y", P["white"], verts=10))
        parts.append(box(f"win{i}", 1.0, 1.6, 0.2, (x, 5.8, -d / 2 + 0.4), P["glass"]))
    parts.append(box("veranda", w * 0.85, 0.4, 2.6, (0, 4.0, -d / 2 - 1.0), P["stone"]))
    return parts


def pavilion(r, P):
    parts = [box("floor", 6.0, 0.3, 6.0, (0, 0.15, 0), P["stone"]), box("roof", 7.0, 0.35, 7.0, (0, 3.6, 0), P["roof"])]
    for sx in (-1, 1):
        for sz in (-1, 1):
            parts.append(cyl(f"c{sx}{sz}", 0.25, 3.3, (sx * 2.7, 1.95, sz * 2.7), "y", P["white"], verts=10))
    return parts


def roundabout(r, P):
    return [cyl("ring", 7.0, 0.5, (0, 0.25, 0), "y", P["stone"], verts=32), cyl("garden", 5.8, 0.55, (0, 0.3, 0), "y", P["green"], verts=32),
            cyl("pillar", 0.6, 4.0, (0, 2.5, 0), "y", P["white"], verts=12), sphere("top", 0.9, (0, 4.9, 0), P["dome"])]


def block(r, P, w=None, d=None):
    w = w or r.uniform(18.0, 26.0)
    d = d or r.uniform(10.0, 14.0)
    parts = [box("block", w, 9.0, d, (0, 4.5, 0), P["stone"]), box("cap", w + 0.8, 0.6, d + 0.8, (0, 9.3, 0), P["dark"])]
    for i in range(3):
        parts.append(box(f"band{i}", w - 3.0, 1.6, 0.2, (0, 2.2 + i * 2.8, -d / 2 - 0.1), P["glass"]))
    return parts


def build(model, seed, w=None, d=None):
    """Return the parts for one heritage model type. Call after reset()."""
    P = _palette()
    r = random.Random(seed)
    if model == "shaheed_minar":
        return shaheed_minar(r, P)
    if model == "monument":
        return monument(r, P)
    if model == "memorial":
        return memorial(r, P)
    if model == "memorial_small":
        return memorial(r, P, small=True)
    if model == "cage":
        return cage(r, P)
    if model == "museum":
        return museum(r, P, w, d)
    if model == "fort":
        return fort(r, P, w, d)
    if model == "katra":
        return fort(r, P, w, d, katra=True)
    if model == "gate":
        return gate(r, P)
    if model == "tomb":
        return tomb(r, P)
    if model == "viewpoint":
        return viewpoint(r, P)
    if model == "shrine":
        return shrine(r, P)
    if model == "manor":
        return manor(r, P, w, d)
    if model == "pavilion":
        return pavilion(r, P)
    if model == "roundabout":
        return roundabout(r, P)
    if model == "block":
        return block(r, P, w, d)
    raise ValueError(f"unknown heritage model {model}")
