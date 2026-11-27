"""Render a quick 2x2 turnaround of a GLB for review.

blender -b --factory-startup --python tools/blender/preview.py -- in.glb out.png
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
src, out = argv[0], argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obs = [o for o in bpy.context.scene.objects if o.type == "MESH"]

# lay wheels out where a vehicle would have them if a hint file is given
lo = Vector((min(v[0] for o in obs for v in o.bound_box), min(v[1] for o in obs for v in o.bound_box), min(v[2] for o in obs for v in o.bound_box)))
hi = Vector((max(v[0] for o in obs for v in o.bound_box), max(v[1] for o in obs for v in o.bound_box), max(v[2] for o in obs for v in o.bound_box)))
if len(argv) > 2:
    import json
    hint = json.loads(argv[2])
    wheel = bpy.data.objects.get("wheel")
    if wheel:
        for i, (x, y, z) in enumerate(hint):
            c = wheel if i == 0 else wheel.copy()
            if i:
                bpy.context.scene.collection.objects.link(c)
            c.location = (x, -z, y)

centre = (lo + hi) / 2
size = (hi - lo).length

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
scene.render.resolution_x = 900
scene.render.resolution_y = 700
scene.render.film_transparent = False
world = bpy.data.worlds.new("w")
scene.world = world
world.color = (0.55, 0.6, 0.68)
try:
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.6, 0.68, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.8
except Exception:
    pass

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.5
sun.rotation_euler = (math.radians(50), 0, math.radians(35))
scene.collection.objects.link(sun)

bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, lo.z))
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.lens = 50
scene.collection.objects.link(cam)
scene.camera = cam

views = [(-35, 18), (145, 18), (90, 8), (-90, 60)]
paths = []
for i, (yaw, pitch) in enumerate(views):
    d = size * 1.45
    a, p = math.radians(yaw), math.radians(pitch)
    cam.location = centre + Vector((math.cos(a) * math.cos(p), math.sin(a) * math.cos(p), math.sin(p))) * d
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    path = f"{out}.{i}.png"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    paths.append(path)

# stitch 2x2 with Blender's image API
imgs = [bpy.data.images.load(p) for p in paths]
W, H = imgs[0].size
sheet = bpy.data.images.new("sheet", W * 2, H * 2)
px = [0.0] * (W * 2 * H * 2 * 4)
for k, im in enumerate(imgs):
    ox, oy = (k % 2) * W, (1 - k // 2) * H
    src_px = list(im.pixels)
    for y in range(H):
        row = src_px[y * W * 4:(y + 1) * W * 4]
        start = ((oy + y) * W * 2 + ox) * 4
        px[start:start + W * 4] = row
sheet.pixels = px
sheet.filepath_raw = out
sheet.file_format = "PNG"
sheet.save()
for p in paths:
    os.remove(p)
print("PREVIEW", out)
