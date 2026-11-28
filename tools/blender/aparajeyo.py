"""Aparajeyo Bangla (Arts Faculty, University of Dhaka), Syed Abdullah Khalid, 1979.

The monument has no OSM footprint, only a point; the origin is that point, ground at y=0, and
the group faces local -z (the game turns it with yaw, see src/world/landmark-defs/aparajeyo.ts).

What makes it read as Aparajeyo Bangla: three dark bronze-grey freedom fighters standing
shoulder to shoulder on a stepped square concrete plinth. On the left a woman in a sari with a
first-aid bag on a strap, in the centre a man in trousers with a rifle slung over his shoulder,
holding the strap, and on the right a man in a lungi gripping a rifle across his body.

The stylised figure builder `figure()` is shared with tools/blender/raju.py, so the model is
only built when this file is run as the main script.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403
from mathutils import Vector  # noqa: E402

# ---- stylised standing figure ------------------------------------------------------------------
# Joint positions are for a 1.75 m person facing local -z; +x is the figure's right-hand side.
REF_H = 1.75
SHOULDER = {"L": (-0.2, 1.43, 0.0), "R": (0.2, 1.43, 0.0)}
HIP = {"L": (-0.1, 0.92, 0.0), "R": (0.1, 0.92, 0.0)}
ARM_DOWN = {"L": ((-0.25, 1.15, 0.0), (-0.27, 0.88, -0.02)), "R": ((0.25, 1.15, 0.0), (0.27, 0.88, -0.02))}


def _seg(name, a, b, ra, rb, m, n=8):
    """Tapered closed tube from point a to b (game coords)."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    ref = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))
    u = d.cross(ref).normalized()
    v = d.cross(u).normalized()
    rings = []
    for c, r in ((a, ra), (b, rb)):
        rings.append([tuple(c + r * (math.cos(2 * math.pi * i / n) * u + math.sin(2 * math.pi * i / n) * v))
                      for i in range(n)])
    return loft(name, rings, m)


def _ring(y, rx, rz, n=8, cz=0.0):
    return [(rx * math.cos(2 * math.pi * i / n), y, cz + rz * math.sin(2 * math.pi * i / n)) for i in range(n)]


def figure(x, z, yaw, h, m, base=0.0, dress="trousers", arms=None, stride=0.0, hair=False):
    """A solid, faceless human form standing at (x, base, z), `h` metres tall, facing local -z turned by yaw.

    dress: "trousers", "lungi" (tube skirt to the shins) or "sari" (to the ankles, with a drape).
    arms: {"L"/"R": (elbow, wrist)} in reference metres (figure frame); default hangs at the sides.
    stride: how far the left foot steps forward (reference metres).
    Returns (parts, T) where T maps a figure-frame reference point to game coords, for props.
    """
    s = h / REF_H
    cy, sy = math.cos(yaw), math.sin(yaw)

    def T(p):
        px, py, pz = p[0] * s, p[1] * s, p[2] * s
        return (x + px * cy + pz * sy, base + py, z - px * sy + pz * cy)

    def ring(y, rx, rz, cz=0.0):
        return [T(p) for p in _ring(y, rx, rz, cz=cz)]

    out = []
    # legs
    for side, sx in (("L", -1), ("R", 1)):
        fwd = -stride if side == "L" else stride * 0.3
        hip = HIP[side]
        knee = (sx * 0.1, 0.5, fwd * 0.5 - 0.02)
        ankle = (sx * 0.11, 0.08, fwd)
        out.append(_seg("thigh", T(hip), T(knee), 0.085 * s, 0.065 * s, m))
        out.append(_seg("shin", T(knee), T(ankle), 0.065 * s, 0.045 * s, m))
        out.append(_seg("foot", T((ankle[0], 0.04, ankle[2] + 0.04)), T((ankle[0], 0.04, ankle[2] - 0.2)),
                        0.05 * s, 0.04 * s, m))
    # torso, neck and head
    out.append(loft("torso", [ring(0.86, 0.17, 0.11), ring(1.02, 0.15, 0.1), ring(1.28, 0.18, 0.115),
                              ring(1.42, 0.21, 0.1), ring(1.47, 0.08, 0.06)], m))
    out.append(_seg("neck", T((0, 1.45, 0)), T((0, 1.55, 0.005)), 0.055 * s, 0.05 * s, m))
    out.append(sphere("head", 0.105 * s, T((0, 1.64, 0)), m, scale=(0.88, 1.12, 1.0), segs=10))
    if hair:
        out.append(sphere("bun", 0.06 * s, T((0, 1.62, 0.11)), m, segs=8))
    # dress
    if dress == "lungi":
        out.append(loft("lungi", [ring(1.0, 0.17, 0.115), ring(0.75, 0.2, 0.14), ring(0.3, 0.21, 0.15)], m))
    elif dress == "sari":
        out.append(loft("sari", [ring(1.0, 0.16, 0.11), ring(0.6, 0.21, 0.15), ring(0.06, 0.25, 0.18)], m))
        out.append(_seg("anchal", T((-0.17, 1.44, -0.03)), T((0.17, 0.98, -0.1)), 0.06 * s, 0.05 * s, m))
    # arms
    arms = dict(ARM_DOWN, **(arms or {}))
    for side in ("L", "R"):
        elbow, wrist = arms[side]
        sh = SHOULDER[side]
        out.append(sphere("shoulder", 0.065 * s, T(sh), m, segs=8))
        out.append(_seg("upper_arm", T(sh), T(elbow), 0.058 * s, 0.045 * s, m))
        out.append(_seg("forearm", T(elbow), T(wrist), 0.045 * s, 0.035 * s, m))
        out.append(sphere("hand", 0.048 * s, T(wrist), m, scale=(0.8, 1.2, 0.9), segs=8))
    return out, T


def rifle(T, butt, muzzle, s, m):
    """A rifle from butt to muzzle (figure-frame reference points)."""
    b, mz = Vector(T(butt)), Vector(T(muzzle))
    mid = b + (mz - b) * 0.45
    return [_seg("stock", tuple(b), tuple(mid), 0.05 * s, 0.035 * s, m),
            _seg("barrel", tuple(mid), tuple(mz), 0.02 * s, 0.016 * s, m)]


if __name__ == "__main__":
    reset()
    BRONZE = mat("bronze", 0x3e3a33, 0.55, 0.45)
    CONC = mat("plinth_concrete", 0xb9b5ab, 0.9)
    STEP = mat("plinth_steps", 0xd2cec4, 0.85)

    parts = []
    # ---- stepped square plinth ---------------------------------------------------------------
    for i, (w, y0, y1) in enumerate(((11.0, 0.0, 0.45), (9.8, 0.45, 0.9), (8.6, 0.9, 1.35))):
        parts.append(box("step", w, y1 - y0, w, (0, (y0 + y1) / 2, 0), STEP))
    parts.append(box("plinth", 6.4, 3.2, 5.0, (0, 1.35 + 1.6, 0), CONC))
    parts.append(box("plinth_cap", 7.0, 0.35, 5.6, (0, 4.55 + 0.175, 0), CONC))
    TOP = 4.9

    H = 6.0
    s = H / REF_H
    # left: the woman with a first-aid bag hanging from a strap over her right shoulder
    woman, Tw = figure(-1.85, 0.15, 0.12, H * 0.93, BRONZE, base=TOP, dress="sari", hair=True,
                       arms={"L": ((-0.26, 1.15, -0.06), (-0.22, 0.98, -0.16)),
                             "R": ((0.26, 1.16, 0.02), (0.2, 1.0, -0.12))})
    parts += woman
    parts.append(_seg("bag_strap", Tw((0.17, 1.44, -0.02)), Tw((-0.2, 0.92, -0.17)), 0.018 * s, 0.018 * s, BRONZE))
    parts.append(box("first_aid_bag", 0.32 * s, 0.24 * s, 0.14 * s, Tw((-0.27, 0.86, -0.2)), BRONZE, rot=(0, -0.12, 0)))
    # centre: a man in trousers, rifle slung over his right shoulder, hand gripping the strap
    man, Tm = figure(0.0, -0.25, 0.0, H, BRONZE, base=TOP, stride=0.12,
                     arms={"R": ((0.27, 1.2, -0.08), (0.17, 1.4, -0.12))})
    parts += man
    parts += rifle(Tm, (0.24, 0.95, 0.16), (0.21, 2.05, 0.1), s, BRONZE)
    parts.append(_seg("sling", Tm((0.17, 1.4, -0.1)), Tm((0.23, 1.05, 0.14)), 0.016 * s, 0.016 * s, BRONZE))
    # right: a man in a lungi holding his rifle across his body
    lungi, Tl = figure(1.85, 0.15, -0.12, H * 0.96, BRONZE, base=TOP, dress="lungi",
                       arms={"R": ((0.27, 1.12, -0.12), (0.12, 1.0, -0.3)),
                             "L": ((-0.22, 1.2, -0.12), (-0.12, 1.3, -0.32))})
    parts += lungi
    parts += rifle(Tl, (0.2, 0.95, -0.32), (-0.35, 1.75, -0.35), s, BRONZE)

    ob = join("aparajeyo", parts)
    meta(ob, landmark="aparajeyo")
    export(out_path(), [ob])
