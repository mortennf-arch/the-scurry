"""Shared helpers for the model recipes (Blender Python, runs headless).

A model is a list of *pieces*. A piece is a lump of one material: one or more blobs, fused into a
single handmade-looking surface (voxel remesh + smooth), made a little uneven, and given bone
weights. `finish()` joins the pieces into one mesh, adds UVs and (for a figure) the skeleton, and
`export_glb()` writes the .glb the game loads.

Coordinates in the recipes are "side view" ones: x = forward (the way the figure faces), y = up,
z = towards the camera. `P()` turns them into Blender's (x, -z, y), and the glTF export turns that
back, so three.js sees exactly the numbers written in the recipe.
"""
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, noise


def P(x, y, z=0.0):
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _obj_from_bm(bm, name='tmp'):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _bake(ob):
    """Apply the object's modifiers and return it with the resulting mesh."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def add_blob(bm, c, r, rot=(0, 0, 0), sub=3):
    """An ellipsoid: centre c and radii r in side-view coordinates, rot = Euler in the same axes."""
    rx, ry, rz = rot
    m = Matrix.Translation(P(*c)) @ Matrix.Rotation(rz, 4, 'Y').inverted() @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((r[0], r[2], r[1], 1))
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0, matrix=m)


def add_box(bm, c, size, rot_z=0.0):
    m = Matrix.Translation(P(*c)) @ Matrix.Rotation(rot_z, 4, 'Y').inverted() @ Matrix.Diagonal((size[0], size[2], size[1], 1))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)


def add_cyl(bm, a, b, r0, r1=None, seg=10):
    """A capped cylinder (or cone) from point a to point b."""
    a, b = P(*a), P(*b)
    d = b - a
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    m = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0, radius2=r0 if r1 is None else r1, depth=d.length, matrix=m)


class Piece:
    def __init__(self, name, mat, bm, weights, smooth=True):
        self.name, self.mat, self.weights, self.smooth = name, mat, weights, smooth
        self.ob = _obj_from_bm(bm, name)

    def fuse(self, voxel=0.014, relax=6, faces=None):
        """Melt the blobs into one lump, like clay pressed together."""
        m = self.ob.modifiers.new('remesh', 'REMESH')
        m.mode = 'VOXEL'
        m.voxel_size = voxel
        _bake(self.ob)
        if relax:
            m = self.ob.modifiers.new('smooth', 'SMOOTH')
            m.factor = 0.6
            m.iterations = relax
            _bake(self.ob)
        if faces:
            n = len(self.ob.data.polygons)
            m = self.ob.modifiers.new('dec', 'DECIMATE')
            m.ratio = min(1.0, faces / max(1, n * 2))  # remesh gives quads; the target is triangles
            _bake(self.ob)
        return self

    def lump(self, amp=0.008, freq=7.0, seed=0.0):
        """Thumb marks: push the surface in and out a little along its normals."""
        me = self.ob.data
        for v in me.vertices:
            k = noise.noise(v.co * freq + Vector((seed, seed * 1.7, -seed)))
            v.co += v.normal * (k * amp)
        return self


def finish(name, pieces, materials, bones=None, origin=None):
    """Join the pieces into one mesh object (with the skeleton, when `bones` is given)."""
    verts, faces, mat_idx, smooth, wts = [], [], [], [], []
    mats = list(materials.keys())
    for p in pieces:
        me = p.ob.data
        base = len(verts)
        for v in me.vertices:
            verts.append(v.co.copy())
            w = p.weights(v.co) if callable(p.weights) else {p.weights: 1.0}
            wts.append(w)
        for f in me.polygons:
            faces.append([base + i for i in f.vertices])
            mat_idx.append(mats.index(p.mat))
            smooth.append(p.smooth)
        bpy.data.objects.remove(p.ob)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set('material_index', mat_idx)
    me.polygons.foreach_set('use_smooth', smooth)
    for mname, (rgb, rough, metal) in materials.items():
        m = bpy.data.materials.get(mname)
        if not m:
            m = bpy.data.materials.new(mname)
            m.use_nodes = True
            b = m.node_tree.nodes.get('Principled BSDF')
            b.inputs['Base Color'].default_value = (*rgb, 1)
            b.inputs['Roughness'].default_value = rough
            b.inputs['Metallic'].default_value = metal
        me.materials.append(m)
    # Box-projected UVs: enough for the fibre texture the game lays over everything.
    uv = me.uv_layers.new(name='UVMap')
    for f in me.polygons:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in f.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u, v = [(co.y, co.z), (co.x, co.z), (co.x, co.y)][ax]
            uv.data[li].uv = (u * 2.0, v * 2.0)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if origin is not None:
        # The object turns about this point in the game (a hinge).
        o = P(*origin)
        me.transform(Matrix.Translation(-o))
        ob.location = o
    if bones:
        arm = bpy.data.armatures.new(name + 'Rig')
        rig = bpy.data.objects.new(name + 'Rig', arm)
        bpy.context.scene.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for bname, head, tail, parent in bones:
            eb = arm.edit_bones.new(bname)
            eb.head, eb.tail = P(*head), P(*tail)
            if parent:
                eb.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        groups = {b[0]: ob.vertex_groups.new(name=b[0]) for b in bones}
        for i, w in enumerate(wts):
            tot = sum(w.values()) or 1.0
            for bname, val in w.items():
                if val > 0.001:
                    groups[bname].add([i], val / tot, 'REPLACE')
        ob.parent = rig
        mod = ob.modifiers.new('rig', 'ARMATURE')
        mod.object = rig
    return ob


def export_glb(path):
    for o in bpy.context.scene.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False,
                              export_skins=True, export_animations=False, export_normals=True, export_texcoords=True,
                              export_materials='EXPORT')


def ss(a, b, x):
    """Smoothstep from a to b."""
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def stats():
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.data.calc_loop_triangles()
            print(f'  {o.name}: {len(o.data.vertices)} verts, {len(o.data.loop_triangles)} tris')
