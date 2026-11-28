"""Central Shaheed Minar (Dhaka University / Dhaka Medical College), Hamidur Rahman, 1963.

OSM has the monument as a node (game 370.6, 1855.8) at the southern apex of the courtyard area
"শহীদ মিনার চত্ত্বর", a V that widens to the north. Origin = the node; local axes match the game
(-z north, +x east). The monument faces north, into the courtyard.

What makes it read as the Shaheed Minar: five white frames standing in a shallow semicircle on a
raised marble dais (the mother and her fallen sons). The tall central frame bends its head forward,
two shorter pairs flank it, each turned to face the forecourt, all filled with a fine black iron
grill. A big red sun disc stands behind the central frame. Steps lead down to a paved forecourt.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from lib import *  # noqa: E402,F401,F403

reset()

MARBLE = mat("white_marble", 0xf4f3ee, 0.3)
STEP = mat("step_marble", 0xe4e1da, 0.45)
PAVE = mat("forecourt_paving", 0xc9c2b4, 0.85)
JOINT = mat("paving_joint", 0x9b8f7e, 0.9)
IRON = mat("iron_grill", 0x1d1e21, 0.45, 0.6)
SUN = mat("red_sun", 0xc81f1c, 0.5, 0.0, emit=0.25)


def slab(name, poly, y0, y1, m):
    """Vertical extrusion of a (x, z) outline from y0 to y1."""
    # wind counter-clockwise seen from above (Blender x, y = -z) so the top faces up; recalc_face_normals
    # is unreliable on concave outlines and three.js culls back faces
    area = sum(x0 * -z1 - x1 * -z0 for (x0, z0), (x1, z1) in zip(poly, poly[1:] + poly[:1]))
    if area < 0:
        poly = list(reversed(poly))
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lo = [bm.verts.new(G(x, y0, z)) for x, z in poly]
    hi = [bm.verts.new(G(x, y1, z)) for x, z in poly]
    n = len(poly)
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method="EAR_CLIP")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


def trap(zb, hb, zf, hf, inset=0.0):
    """Trapezoid: back edge at zb (half-width hb), front edge at zf < zb (half-width hf)."""
    return [(-hb + inset, zb), (hb - inset, zb), (hf - inset, zf + inset), (-hf + inset, zf + inset)]


parts = []

# ---- forecourt: the OSM courtyard outline, paved ------------------------------------------
COURT = [(-0.9, 8.5), (-32.4, -25.3), (-23.8, -32.7), (-33.5, -56.4), (-26.0, -63.7), (-1.0, -64.2),
         (28.3, -61.0), (36.5, -51.2), (20.8, -31.5), (31.1, -19.9)]
cx = sum(p[0] for p in COURT) / len(COURT)
cz = sum(p[1] for p in COURT) / len(COURT)
court = [(cx + (x - cx) * 0.985, cz + (z - cz) * 0.985) for x, z in COURT]
parts.append(slab("forecourt", court, 0, 0.12, PAVE))
for k in range(1, 6):  # paving joints radiating from the monument's axis
    z = -18 - k * 7.5
    parts.append(box("joint", 34 - k * 0.6, 0.02, 0.25, (2, 0.13, z), JOINT))
parts.append(box("axis_path", 5.0, 0.03, 44, (0, 0.13, -42), STEP))

# ---- stepped dais -----------------------------------------------------------------------------
# lower tier: three steps along the front and the slanted sides
for i in range(3):
    parts.append(slab("lower_step", trap(1.5, 6.0, -20.0, 23.0, i * 0.55), 0.1, 0.4 + i * 0.3, STEP))
# upper dais under the frames, three more steps up from the front
for i in range(3):
    parts.append(slab("upper_step", trap(1.2, 5.0, -12.5 + 0.0, 15.0, i * 0.5), 1.0, 1.3 + i * 0.3, MARBLE))
D = 1.9  # top of the dais
parts.append(slab("dais_top", trap(1.2, 4.0, -11.0, 13.6), 1.85, D, MARBLE))


# ---- the frames --------------------------------------------------------------------------------
def segment(x, y, z, L, a, w, d, m, name="post"):
    """Bar of length L starting at (x, y, z), leaning forward (-z) by angle a from vertical."""
    c = (x, y + math.cos(a) * L / 2, z - math.sin(a) * L / 2)
    return box(name, w, L, d, c, m, rot=(-a, 0, 0))


def frame(w, h, post, bend=None):
    """A white frame on the dais, filled with iron grill; `bend` = (length, angle) of the bowed head."""
    out = []
    xi = w / 2 - post / 2
    inner = w - 2 * post
    for s in (-1, 1):
        out.append(box("post", post, h, post, (s * xi, h / 2, 0), MARBLE))
    out.append(box("sill", w, post * 0.6, post, (0, post * 0.3, 0), MARBLE))
    nb = max(3, int(inner / 0.32))
    bars = [-inner / 2 + (k + 0.5) * inner / nb for k in range(nb)]
    for x in bars:
        out.append(box("grill_v", 0.06, h - post * 0.6, 0.06, (x, post * 0.6 + (h - post * 0.6) / 2, 0), IRON))
    y = 1.2
    while y < h - 0.6:
        out.append(box("grill_h", inner, 0.06, 0.06, (0, y, 0), IRON))
        y += 1.2
    if bend is None:
        out.append(box("head", w, post, post, (0, h - post / 2, 0), MARBLE))
        return out
    L, a = bend
    out.append(box("knee", w, post * 0.8, post, (0, h, 0), MARBLE))
    for s in (-1, 1):
        out.append(segment(s * xi, h - post / 2, 0, L + post / 2, a, post, post, MARBLE))
    tip = (0, h - post / 2 + math.cos(a) * (L + post / 2), -math.sin(a) * (L + post / 2))
    out.append(box("head", w, post, post, (tip[0], tip[1] - post / 2 * math.cos(a), tip[2] + post / 2 * math.sin(a)),
                   MARBLE, rot=(-a, 0, 0)))
    for x in bars:
        out.append(segment(x, h, 0, L - post * 0.6, a, 0.06, 0.06, IRON, "grill_b"))
    t = 1.2
    while t < L - 0.5:
        out.append(box("grill_bh", inner, 0.06, 0.06, (0, h + math.cos(a) * t, -math.sin(a) * t), IRON, rot=(-a, 0, 0)))
        t += 1.2
    return out


ZC, R = -13.0, 10.0  # the frames stand on an arc whose centre is out in the forecourt


def stand(name, obs, theta):
    ob = join(name, obs)
    x, z = R * math.sin(theta), ZC + R * math.cos(theta)
    place(ob, x, z, theta)
    ob.location = ob.location + G(0, D, 0)
    select_only(ob)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


parts.append(stand("frame_c", frame(4.8, 14.0, 0.7, bend=(5.2, math.radians(38))), 0.0))
for s in (-1, 1):
    parts.append(stand("frame_i", frame(2.6, 11.0, 0.55), s * math.radians(27)))
    parts.append(stand("frame_o", frame(2.6, 8.6, 0.55), s * math.radians(50)))

# ---- the red sun behind the central frame ---------------------------------------------------------
parts.append(cyl("sun", 5.0, 0.35, (0, D + 9.2, -0.4), "z", SUN, verts=48))
parts.append(box("sun_stand", 0.5, 4.3, 0.4, (0, D + 2.15, -0.15), MARBLE))

minar = join("shaheedminar", parts)
flat(minar)
meta(minar, landmark="shaheedminar")
export(out_path(), [minar])
