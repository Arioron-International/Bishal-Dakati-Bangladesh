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


# ---- architecture helpers (landmarks) -----------------------------------------

def prism(name, pts, axis, length, m):
    """Extrude a 2D outline through the origin along a game axis. pts are (x, y) for axis 'z', (z, y) for 'x'."""
    verts = []
    for side in (-length / 2, length / 2):
        for a, b in pts:
            verts.append(G(a, b, side) if axis == "z" else G(side, b, a))
    n = len(pts)
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


def circle_pts(r, cy, seg=40):
    return [(r * math.cos(2 * math.pi * i / seg), cy + r * math.sin(2 * math.pi * i / seg)) for i in range(seg)]


def tri_pts(s, cy):
    h = s * math.sqrt(3) / 2
    return [(-s / 2, cy - h / 3), (s / 2, cy - h / 3), (0, cy + 2 * h / 3)]


def arch_pts(w, base, top, seg=16):
    """Rectangle from y=base up to a semicircular head peaking at y=top."""
    r = w / 2
    spring = top - r
    pts = [(-r, base), (r, base)]
    for i in range(seg + 1):
        a = math.pi * i / seg
        pts.append((r * math.cos(a), spring + r * math.sin(a)))
    return pts


def select_only(ob):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def cut(target, cutters):
    """Boolean-subtract cutters from target; cut faces take the cutter's (dark) material."""
    c = join("cutter", cutters) if len(cutters) > 1 else cutters[0]
    mod = target.modifiers.new("cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.use_self = True  # bands overlap the walls inside the joined mesh
    mod.use_hole_tolerant = True
    mod.object = c
    select_only(target)
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(c, do_unlink=True)
    return target


def place(ob, x, z, yaw):
    """Rotate about the block's own vertical axis, then move it to (x, z). Origins may sit mid-height."""
    select_only(ob)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.rotation_euler = (0, 0, yaw)
    ob.location = G(x, 0, z)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


def flat(ob):
    ob.data.polygons.foreach_set("use_smooth", [False] * len(ob.data.polygons))
    return ob


# ---- Kit: many parts in one mesh, for big footprint-fitted landmarks ----------------------------
# Parts are added straight into vertex/face lists (no bpy operator per part), so a building with a few
# thousand windows builds in seconds. All coordinates are game-local metres (x right, y up, z back);
# a footprint `pts` is a list of (x, z) corners, as tools read them off the OSM outline.

def _pip(pts, x, z):
    c = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, zi = pts[i]
        xj, zj = pts[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            c = not c
        j = i
    return c


def edges_out(pts, min_len=0.0):
    """Each footprint edge as (a, b, length, unit direction, outward normal), skipping short ones."""
    out = []
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz)
        if L < max(min_len, 1e-6):
            continue
        ex, ez = dx / L, dz / L
        nx, nz = ez, -ex
        mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if _pip(pts, mx + nx * 0.3, mz + nz * 0.3):
            nx, nz = -nx, -nz
        out.append((a, b, L, (ex, ez), (nx, nz)))
    return out


class Kit:
    def __init__(self):
        self.mats = []
        self.v = []
        self.f = []

    def _mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def _add(self, m, verts, faces):
        base = len(self.v)
        mi = self._mi(m)
        self.v.extend(G(*p) for p in verts)
        self.f.extend(([base + i for i in face], mi) for face in faces)

    def hexa(self, m, c):
        """Eight corners: bottom four then top four, each ring in order."""
        self._add(m, c, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])

    def obox(self, m, cx, cz, y0, y1, w, d, ex=1.0, ez=0.0):
        """Box w along direction (ex, ez), d across it, from y0 to y1."""
        nx, nz = ez, -ex
        ring = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
        c = [(cx + u * ex + s * nx, y, cz + u * ez + s * nz) for y in (y0, y1) for (u, s) in ring]
        self.hexa(m, c)

    def box(self, m, x0, x1, y0, y1, z0, z1):
        self.obox(m, (x0 + x1) / 2, (z0 + z1) / 2, y0, y1, x1 - x0, z1 - z0)

    def seg(self, m, a, b, y0, y1, t, off=0.0, n=None, ext=0.0):
        """Wall from a to b, t thick, its centre `off` metres along normal n (default: left of a->b)."""
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz)
        if L < 1e-6:
            return
        ex, ez = dx / L, dz / L
        nx, nz = n if n else (ez, -ex)
        cx, cz = (a[0] + b[0]) / 2 + nx * off, (a[1] + b[1]) / 2 + nz * off
        # obox's "across" axis is (ez, -ex); keep the wall on the requested side either way
        self.obox(m, cx, cz, y0, y1, L + 2 * ext, t, ex, ez)

    def prism(self, m, pts, y0, y1):
        """Extrude a footprint between two heights (concave outlines are fine)."""
        n = len(pts)
        verts = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
        faces = [list(range(n - 1, -1, -1)), list(range(n, 2 * n))]
        faces += [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        self._add(m, verts, faces)

    def cyl(self, m, cx, cz, r, y0, y1, n=16, r2=None):
        r2 = r if r2 is None else r2
        verts = [(cx + r * math.cos(2 * math.pi * i / n), y0, cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        verts += [(cx + r2 * math.cos(2 * math.pi * i / n), y1, cz + r2 * math.sin(2 * math.pi * i / n)) for i in range(n)]
        faces = [list(range(n - 1, -1, -1)), list(range(n, 2 * n))] if r2 > 0 else [list(range(n - 1, -1, -1))]
        faces += [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        self._add(m, verts, faces)

    def dome(self, m, cx, cy, cz, r, h=None, n=16, rings=6, onion=0.0, tip=0.0):
        """Dome on a circle of radius r at height cy; h = rise (default r). onion > 0 bulges it out."""
        h = r if h is None else h
        verts, faces = [], []
        for j in range(rings + 1):
            t = j / rings
            rr = r * (math.cos(t * math.pi / 2) + onion * math.sin(t * math.pi) * 0.6)
            y = cy + h * math.sin(t * math.pi / 2)
            for i in range(n):
                a = 2 * math.pi * i / n
                verts.append((cx + rr * math.cos(a), y, cz + rr * math.sin(a)))
        for j in range(rings):
            for i in range(n):
                k0, k1 = j * n + i, j * n + (i + 1) % n
                faces.append([k0, k1, k1 + n, k0 + n])
        faces.append(list(range(n - 1, -1, -1)))
        self._add(m, verts, faces)
        if tip > 0:
            self.cyl(m, cx, cz, 0.04 * r + 0.05, cy + h, cy + h + tip, n=6, r2=0.01)

    def pyramid(self, m, cx, cz, y0, y1, w, d, ex=1.0, ez=0.0, ridge=0.0):
        """Hipped roof over a w x d rectangle (ridge > 0 leaves a ridge that long along w)."""
        nx, nz = ez, -ex
        P = lambda u, s, y: (cx + u * ex + s * nx, y, cz + u * ez + s * nz)
        b = [P(-w / 2, -d / 2, y0), P(w / 2, -d / 2, y0), P(w / 2, d / 2, y0), P(-w / 2, d / 2, y0)]
        t = [P(-ridge / 2, 0, y1), P(ridge / 2, 0, y1)]
        self._add(m, b + t, [[3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4]])

    def vault(self, m, a, b, y0, rise, span, n=10):
        """Barrel roof along a->b, `span` wide, springing at y0 and rising `rise`."""
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz)
        ex, ez = dx / L, dz / L
        nx, nz = ez, -ex
        verts = []
        for end in (a, b):
            for i in range(n + 1):
                t = math.pi * i / n
                s, y = -math.cos(t) * span / 2, y0 + math.sin(t) * rise
                verts.append((end[0] + s * nx, y, end[1] + s * nz))
        k = n + 1
        faces = [[i, i + 1, k + i + 1, k + i] for i in range(n)]
        faces += [list(range(n, -1, -1)), list(range(k, 2 * k))]
        self._add(m, verts, faces)

    def profile(self, m, pts, cx, cy, cz, ex, ez, t):
        """A flat shape (pts = (u, y)) standing up along direction (ex, ez), t thick: arches, gables."""
        nx, nz = ez, -ex
        n = len(pts)
        verts = [(cx + u * ex + s * nx, cy + y, cz + u * ez + s * nz) for s in (-t / 2, t / 2) for (u, y) in pts]
        faces = [list(range(n - 1, -1, -1)), list(range(n, 2 * n))]
        faces += [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        self._add(m, verts, faces)

    def windows(self, m, pts, y0, y1, storey, w=1.4, h=1.7, pitch=3.4, sill=0.9, proud=0.08, min_edge=4.0,
                arch=False, frame=None):
        """A window on every storey and every `pitch` metres along each outer wall of a footprint."""
        for a, b, L, (ex, ez), (nx, nz) in edges_out(pts, min_edge):
            k = int((L - 1.0) // pitch)
            if k < 1:
                continue
            start = (L - (k - 1) * pitch) / 2
            y = y0
            while y + sill + h <= y1 + 1e-6:
                for i in range(k):
                    u = start + i * pitch
                    cx, cz = a[0] + ex * u + nx * proud / 2, a[1] + ez * u + nz * proud / 2
                    if arch:
                        self.profile(m, arch_pts(w, 0, h, seg=8), cx, y + sill, cz, ex, ez, proud)
                    else:
                        self.obox(m, cx, cz, y + sill, y + sill + h, w, proud, ex, ez)
                    if frame is not None:
                        self.obox(frame, cx + nx * proud / 2, cz + nz * proud / 2, y + sill - 0.12, y + sill, w + 0.3, proud + 0.1, ex, ez)
                y += storey

    def bands(self, m, pts, ys, h=0.25, proud=0.12, min_edge=0.5):
        """Horizontal string courses / slab edges round a footprint at each height in ys."""
        for a, b, L, (ex, ez), (nx, nz) in edges_out(pts, min_edge):
            for y in ys:
                self.seg(m, a, b, y, y + h, proud, off=proud / 2, n=(nx, nz), ext=proud)

    def parapet(self, m, pts, y, h=1.0, t=0.3):
        for a, b, L, (ex, ez), (nx, nz) in edges_out(pts, 0.3):
            self.seg(m, a, b, y, y + h, t, off=-t / 2, n=(nx, nz), ext=t / 2)

    def columns(self, m, a, b, y0, y1, pitch, r=0.3, off=0.0, n=(0, 0), square=False):
        """Columns every `pitch` metres along a->b, `off` metres out along n."""
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz)
        k = max(1, int(L // pitch))
        for i in range(k + 1):
            t = i / k
            cx, cz = a[0] + dx * t + n[0] * off, a[1] + dz * t + n[1] * off
            if square:
                self.obox(m, cx, cz, y0, y1, 2 * r, 2 * r, dx / L, dz / L)
            else:
                self.cyl(m, cx, cz, r, y0, y1, n=8)

    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in self.v], [], [f for f, _ in self.f])
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", [mi for _, mi in self.f])
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        return ob

    def ring(self, m, pts, y0, y1, depth, min_edge=0.3):
        """Wings `depth` deep inside each outer wall, leaving a courtyard in the middle."""
        for a, b, L, (ex, ez), (nx, nz) in edges_out(pts, min_edge):
            d = min(depth, max(L, 2.0)) if L < depth else depth
            self.seg(m, a, b, y0, y1, d, off=-d / 2, n=(nx, nz))

    def arcade(self, m, a, b, y0, y1, pitch, depth, n, pier=0.5, arch=None, back=None):
        """Arched verandah along a->b, `depth` deep on the side n points to: piers, arch heads, roof slab."""
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz)
        ex, ez = dx / L, dz / L
        k = max(1, int(round(L / pitch)))
        p = L / k
        ox, oz = n[0] * depth, n[1] * depth
        for i in range(k + 1):
            u = i * p
            self.obox(m, a[0] + ex * u + ox, a[1] + ez * u + oz, y0, y1, pier, pier, ex, ez)
        # spandrel band with arch openings cut out, drawn as solid arch-shaped fills between the piers
        self.seg(m, (a[0] + ox, a[1] + oz), (b[0] + ox, b[1] + oz), y1 - 0.6, y1, pier, ext=pier / 2)
        if arch is not None:
            # the spandrel above each opening: between the band and a flattened arch springing at rise below it
            r, Y = (p - pier) / 2, y1 - 0.6 - y0
            rise = min(r * 0.8, Y * 0.35)
            curve = [(-math.cos(math.pi * j / 10) * r, Y - rise + math.sin(math.pi * j / 10) * rise) for j in range(11)]
            spandrel = [(-r, Y)] + curve + [(r, Y)]
            for i in range(k):
                u = (i + 0.5) * p
                self.profile(arch, spandrel, a[0] + ex * u + ox, y0, a[1] + ez * u + oz, ex, ez, pier * 0.8)
        self.seg(m, a, b, y1 - 0.15, y1 + 0.1, depth + pier / 2, off=depth / 2, n=n)  # verandah roof slab
        if back is not None:
            self.seg(back, a, b, y0, y1 - 0.6, 0.06, off=0.03, n=n)  # shaded back wall of the verandah

    def beam(self, m, p, q, t, t2=None):
        """Square-section member from 3D point p to q (game-local), t thick (t2 deep if given)."""
        t2 = t if t2 is None else t2
        d = Vector((q[0] - p[0], q[1] - p[1], q[2] - p[2]))
        if d.length < 1e-6:
            return
        d.normalize()
        up = Vector((0, 1, 0)) if abs(d.y) < 0.95 else Vector((1, 0, 0))
        u = d.cross(up).normalized() * (t / 2)
        v = u.cross(d).normalized() * (t2 / 2)
        ring = [-u - v, u - v, u + v, -u + v]
        c = [(e[0] + r.x, e[1] + r.y, e[2] + r.z) for e in (p, q) for r in ring]
        self.hexa(m, c)

    def blob(self, m, cx, cy, cz, r, squash=0.8, n=10):
        """A rounded lump (tree crown, bush): two half-domes back to back."""
        self.dome(m, cx, cy, cz, r, h=r * squash, n=n, rings=4)
        self.dome(m, cx, cy, cz, r, h=-r * squash * 0.7, n=n, rings=3)
