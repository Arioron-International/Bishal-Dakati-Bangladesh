"""Shared helpers for the Bishal Dakati asset scripts (run inside Blender).

All positions are given in GAME-LOCAL metres: x = right, y = up, z = backward
(the game's vehicles face -z). The helpers convert to Blender's Z-up axes, and
the glTF exporter converts back, so numbers here match the TypeScript specs.

Material names are a contract with src/world/models.ts:
  headlight, brakelight, plate, rickshaw_art -> replaced at runtime
  everything else is kept as authored.
"""
import math
import sys

import bpy
import bmesh
from mathutils import Vector


def G(x, y, z):
    """Game-local (x, up, back) -> Blender (x, forward, up)."""
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


_mats = {}


def mat(name, color, rough=0.5, metal=0.0, emit=None, alpha=1.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    p = m.node_tree.nodes.get("Principled BSDF")
    r, g, b = [((color >> s) & 255) / 255 for s in (16, 8, 0)]
    # sRGB -> linear so authored hex colours look right in glTF
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    p.inputs["Base Color"].default_value = (lin(r), lin(g), lin(b), alpha)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if emit is not None:
        p.inputs["Emission Color"].default_value = (lin(r), lin(g), lin(b), 1)
        p.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            m.blend_method = "BLEND"
    _mats[name] = m
    return m


def _finish(ob, m, bevel=0.0, segs=2, smooth=False):
    if m is not None:
        ob.data.materials.append(m)
    if bevel > 0:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segs
        mod.limit_method = "ANGLE"
    if smooth:
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def _deselect():
    for o in bpy.context.selected_objects:
        o.select_set(False)


def box(name, w, h, d, at, m, bevel=0.0, segs=2, rot=(0, 0, 0)):
    """Box w (x) * h (up) * d (back), centred at game point `at`. rot = game (x, y, z) radians."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=G(*at))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (w, d, h)
    ob.rotation_euler = (rot[0], -rot[2], rot[1])
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(ob, m, bevel, segs)


def cyl(name, r, length, at, axis, m, verts=24, bevel=0.0, cap=True, r2=None):
    """Cylinder (or cone when r2 is set) along a game axis: 'x', 'y' or 'z'."""
    fill = "NGON" if cap else "NOTHING"
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=length, location=G(*at), end_fill_type=fill)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=length, location=G(*at),
                                        end_fill_type=fill)
    ob = bpy.context.object
    ob.name = name
    if axis == "x":
        ob.rotation_euler = (0, math.pi / 2, 0)
    elif axis == "z":
        ob.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(ob, m, bevel, smooth=True)


def sphere(name, r, at, m, scale=(1, 1, 1), segs=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=max(4, segs // 2), radius=r, location=G(*at))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (scale[0], scale[2], scale[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(ob, m, smooth=True)


def torus(name, R, r, at, axis, m, major=32, minor=8):
    bpy.ops.mesh.primitive_torus_add(major_segments=major, minor_segments=minor, major_radius=R, minor_radius=r,
                                     location=G(*at))
    ob = bpy.context.object
    ob.name = name
    if axis == "x":
        ob.rotation_euler = (0, math.pi / 2, 0)
    elif axis == "z":
        ob.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(ob, m, smooth=True)


def pipe(name, pts, r, m, res=6, closed=False, smooth_pts=False):
    """Steel tube through game-local points (frames, grills, rails)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = max(0, res // 4)
    cu.use_fill_caps = True
    if smooth_pts:
        sp = cu.splines.new("BEZIER")
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = G(*p)
            bp.handle_left_type = bp.handle_right_type = "AUTO"
        cu.resolution_u = 5
    else:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for pt, p in zip(sp.points, pts):
            v = G(*p)
            pt.co = (v.x, v.y, v.z, 1)
    sp.use_cyclic_u = closed
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    _deselect()
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


_FACING = {
    "+z": (math.pi / 2, 0, math.pi),
    "-z": (math.pi / 2, 0, 0),
    "+x": (math.pi / 2, 0, -math.pi / 2),
    "-x": (math.pi / 2, 0, math.pi / 2),
    "+y": (0, 0, 0),
}


def plane(name, w, h, at, m, facing="-z"):
    """Flat quad w x h facing a game direction ('-z' front, '+z' back, '+x', '-x', '+y' up)."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (w, h, 1)
    ob.rotation_euler = _FACING[facing]
    ob.location = G(*at)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(ob, m)


def loft(name, sections, m, closed=True, caps=True, smooth=True):
    """Skin rings of game-local points (equal counts) into one mesh."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = [[bm.verts.new(G(*p)) for p in ring] for ring in sections]
    n = len(sections[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps and closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return _finish(ob, m, smooth=smooth)


def mirror_x(ob):
    """Copy an object mirrored across game x = 0 (applies modifiers first)."""
    _deselect()
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    for mod in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    c = ob.copy()
    c.data = ob.data.copy()
    c.name = ob.name + "_m"
    bpy.context.scene.collection.objects.link(c)
    bm = bmesh.new()
    bm.from_mesh(c.data)
    for v in bm.verts:
        v.co.x = -v.co.x
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(c.data)
    bm.free()
    return c


def join(name, obs):
    """Apply modifiers and merge objects into one mesh (fewer draw calls)."""
    _deselect()
    for o in obs:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        for mod in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    _deselect()
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    ob.data.name = name
    return ob


def meta(ob, **kw):
    """Custom properties exported as glTF extras (read by src/world/models.ts)."""
    for k, v in kw.items():
        ob[k] = v


def tri_count(obs):
    return sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs if o.type == "MESH")


def export(path, obs):
    _deselect()
    for o in obs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_texcoords=True, export_normals=True,
                              export_materials="EXPORT", export_extras=True, export_cameras=False, export_lights=False)
    print(f"EXPORTED {path} tris={tri_count(obs)}")


def out_path():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not argv:
        raise SystemExit("usage: blender -b --python script.py -- <out.glb>")
    return argv[0]
