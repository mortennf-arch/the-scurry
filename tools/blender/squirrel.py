"""The squirrel, Clay & felt style (B-021). Run: python3 tools/blender/build.py

About 1.0 high to the top of the head, feet at y = 0, facing +x. Upright, tail in an S with the
tip curling away from the head (Morten 10.12.2026). The skeleton is driven from code in the game
(src/view/squirrelModel.ts) and can take keyframed clips for cutscenes later.
"""
import math
from mathutils import Vector
import bmesh
from lib import P, Piece, add_blob, add_box, add_cyl, finish, ss

FUR, FUR_DARK, CREAM, PINK, DARK = 'fur', 'furDark', 'cream', 'pink', 'dark'
MATERIALS = {
    # name: (rgb linear-ish, roughness, metallic). The game restyles them by name (felt sheen, fibres).
    FUR: ((0.48, 0.13, 0.03), 1.0, 0), FUR_DARK: ((0.27, 0.07, 0.02), 1.0, 0), CREAM: ((0.84, 0.66, 0.44), 1.0, 0),
    PINK: ((0.68, 0.25, 0.19), 1.0, 0), DARK: ((0.012, 0.008, 0.007), 1.0, 0),
    'bead': ((0.004, 0.003, 0.003), 0.08, 0), 'white': ((0.95, 0.95, 0.92), 0.3, 0), 'tooth': ((0.98, 0.95, 0.82), 0.5, 0),
    'thread': ((0.16, 0.07, 0.03), 1.0, 0),
}

# The tail's centre line (x, y, radius). Bones and puffs both follow it.
TAIL = [(-0.16, 0.2, 0.065), (-0.33, 0.26, 0.115), (-0.44, 0.45, 0.16), (-0.42, 0.71, 0.185), (-0.46, 0.95, 0.175), (-0.61, 1.08, 0.125)]
TAIL_BONES = 7


def catmull(pts, u):
    n = len(pts) - 1
    f = min(n - 1e-6, max(0.0, u * n))
    i = int(f)
    t = f - i
    p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n, i + 2)]
    return tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in range(3))


TAIL_SAMPLES = [catmull(TAIL, i / 60) for i in range(61)]


def tail_weights(co):
    # co is in Blender coordinates: side view x = co.x, y = co.z
    best, bi = 1e9, 0
    for i, s in enumerate(TAIL_SAMPLES):
        d = (co.x - s[0]) ** 2 + (co.z - s[1]) ** 2
        if d < best:
            best, bi = d, i
    f = bi / 60 * TAIL_BONES - 0.5  # bone k owns the stretch [k, k+1] / TAIL_BONES; blend at the joints
    k = max(0, min(TAIL_BONES - 1, int(math.floor(f))))
    t = ss(0.25, 0.75, f - k)
    if f <= 0:
        return {'tail_1': 1.0}
    w = {f'tail_{k + 1}': 1 - t}
    if k + 2 <= TAIL_BONES:
        w[f'tail_{k + 2}'] = t
    else:
        w[f'tail_{k + 1}'] = 1.0
    return w


def torso_weights(co):
    t = ss(0.27, 0.5, co.z)
    return {'hips': 1 - t, 'spine': t}


def arm_weights(side):
    sh, el = Vector(P(0.07, 0.5, side * 0.165)), Vector(P(0.14, 0.39, side * 0.2))
    axis = (el - sh)
    def w(co):
        t = (co - sh).dot(axis) / axis.length_squared
        k = ss(0.75, 1.25, t)
        return {f'upperarm_{"L" if side > 0 else "R"}': 1 - k, f'forearm_{"L" if side > 0 else "R"}': k}
    return w


def build():
    pieces = []
    def piece(name, mat, weights, fn, fuse=None, lump=0.006, smooth=True):
        bm = bmesh.new()
        fn(bm)
        p = Piece(name, mat, bm, weights, smooth)
        if fuse:
            p.fuse(**fuse)
        if lump:
            p.lump(lump, 6.0, len(pieces) * 3.1)
        pieces.append(p)

    # --- body: a pear of pressed clay
    def torso(bm):
        add_blob(bm, (-0.01, 0.33, 0), (0.205, 0.215, 0.19), sub=4)
        add_blob(bm, (0.025, 0.49, 0), (0.165, 0.17, 0.155), sub=4)
        add_blob(bm, (-0.06, 0.25, 0), (0.185, 0.17, 0.18), sub=4)
    piece('torso', FUR, torso_weights, torso, fuse=dict(voxel=0.014, faces=1300), lump=0.008)
    # felt belly patch, sewn on
    piece('belly', CREAM, torso_weights, lambda bm: add_blob(bm, (0.085, 0.345, 0), (0.135, 0.185, 0.132), sub=3), lump=0.004)

    # --- head: skull, cheek fluff and the base of the snout in one lump
    def head(bm):
        add_blob(bm, (0.07, 0.8, 0), (0.2, 0.185, 0.2), sub=4)
        for s in (-1, 1):
            add_blob(bm, (0.09, 0.725, s * 0.125), (0.095, 0.085, 0.085), sub=3)
            add_blob(bm, (0.13, 0.88, s * 0.11), (0.07, 0.05, 0.06), sub=3)  # brow bump
        add_blob(bm, (0.19, 0.755, 0), (0.09, 0.075, 0.09), sub=3)
    piece('head', FUR, 'head', head, fuse=dict(voxel=0.013, faces=1500), lump=0.007)
    def muzzle(bm):
        for s in (-1, 1):
            add_blob(bm, (0.245, 0.722, s * 0.045), (0.062, 0.052, 0.058), sub=3)
            add_blob(bm, (0.15, 0.705, s * 0.15), (0.06, 0.055, 0.045), sub=3)  # cheek patches
        add_blob(bm, (0.215, 0.683, 0), (0.05, 0.035, 0.05), sub=3)
    piece('muzzle', CREAM, 'head', muzzle, fuse=dict(voxel=0.009, faces=700), lump=0.003)
    piece('nose', DARK, 'head', lambda bm: add_blob(bm, (0.305, 0.752, 0), (0.03, 0.026, 0.036), sub=2), lump=0)
    def teeth(bm):
        for s in (-1, 1):
            add_box(bm, (0.277, 0.662, s * 0.016), (0.016, 0.05, 0.029))
    piece('teeth', 'tooth', 'head', teeth, lump=0, smooth=False)
    piece('mouth', DARK, 'mouth', lambda bm: add_blob(bm, (0.245, 0.668, 0), (0.035, 0.014, 0.04), sub=2), lump=0)

    # --- face parts on their own bones, so the face can act
    for s, sn in ((1, 'L'), (-1, 'R')):
        e = Vector((0.205, 0.838, s * 0.134))
        n = Vector((0.66, 0.2, s * 0.72)).normalized()
        yaw = -s * math.atan2(n.z * s, n.x)  # turn the eye parts to sit flat on the skull
        piece(f'white_{sn}', 'white', f'white_{sn}', lambda bm: add_blob(bm, tuple(e - n * 0.034), (0.048, 0.054, 0.048), sub=3), lump=0)
        piece(f'eye_{sn}', 'bead', f'eye_{sn}', lambda bm: add_blob(bm, tuple(e), (0.042, 0.048, 0.042), sub=3), lump=0)
        piece(f'glint_{sn}', 'white', f'eye_{sn}', lambda bm: add_blob(bm, tuple(e + n * 0.034 + Vector((0.004, 0.02, 0))), (0.01, 0.01, 0.01), sub=1), lump=0)
        piece(f'lid_{sn}', FUR, f'lid_{sn}', lambda bm: add_blob(bm, tuple(e + n * 0.004), (0.05, 0.056, 0.05), sub=3), lump=0)
        b = e + Vector((0.0, 0.078, -s * 0.012)) + n * 0.02
        piece(f'brow_{sn}', FUR_DARK, f'brow_{sn}', lambda bm: add_blob(bm, tuple(b), (0.02, 0.013, 0.05), rot=(0, yaw * 0.6, 0), sub=2), lump=0)

        # ear: felt leaf, pink lining, dark tuft
        def ear(bm):
            add_blob(bm, (0.02, 1.0, s * 0.125), (0.06, 0.1, 0.036), rot=(s * -0.3, 0, 0), sub=3)
        piece(f'ear_{sn}', FUR, f'ear_{sn}', ear, lump=0.004)
        piece(f'earIn_{sn}', PINK, f'ear_{sn}', lambda bm: add_blob(bm, (0.04, 0.995, s * 0.132), (0.036, 0.068, 0.026), rot=(s * -0.3, 0, 0), sub=2), lump=0)
        piece(f'tuft_{sn}', FUR_DARK, f'ear_{sn}', lambda bm: add_blob(bm, (0.012, 1.105, s * 0.15), (0.02, 0.055, 0.02), rot=(s * -0.3, 0, 0), sub=2), lump=0)

        # arm: a rolled sausage of clay with a darker mitten
        def arm(bm):
            pts = [(0.07, 0.5, 0.165), (0.105, 0.445, 0.185), (0.14, 0.39, 0.2), (0.185, 0.365, 0.195), (0.225, 0.35, 0.185)]
            for i, q in enumerate(pts):
                add_blob(bm, (q[0], q[1], s * q[2]), (0.05 - i * 0.003,) * 3, sub=3)
        piece(f'arm_{sn}', FUR, arm_weights(s), arm, fuse=dict(voxel=0.011, faces=320), lump=0.003)
        piece(f'hand_{sn}', FUR_DARK, f'forearm_{sn}', lambda bm: add_blob(bm, (0.25, 0.343, s * 0.18), (0.045, 0.04, 0.045), sub=2), lump=0.002)

        # leg: round haunch and a long flat foot
        piece(f'haunch_{sn}', FUR, f'thigh_{sn}', lambda bm: add_blob(bm, (-0.03, 0.165, s * 0.15), (0.12, 0.145, 0.088), sub=3), lump=0.005)
        piece(f'foot_{sn}', FUR_DARK, f'foot_{sn}', lambda bm: add_blob(bm, (0.075, 0.036, s * 0.155), (0.125, 0.036, 0.06), sub=3), lump=0.003)

    # --- tail: fluffy puffs along the S, melted together
    def tail(bm):
        for i in range(19):
            x, y, r = catmull(TAIL, i / 18)
            add_blob(bm, (x, y, 0), (r, r, r * 0.8), sub=3)
        # loose tufts, so the outline is not a tube
        for i, (u, ang, k) in enumerate([(0.3, 2.4, 0.6), (0.42, -0.4, 0.55), (0.55, 2.9, 0.62), (0.66, -0.3, 0.6), (0.78, 2.7, 0.62), (0.88, 0.2, 0.55), (0.96, 1.6, 0.6)]):
            x, y, r = catmull(TAIL, u)
            add_blob(bm, (x + math.cos(ang) * r * 0.85, y + math.sin(ang) * r * 0.85, (i % 2 - 0.5) * r * 0.5), (r * k,) * 3, sub=2)
    piece('tail', FUR, tail_weights, tail, fuse=dict(voxel=0.016, relax=5, faces=2000), lump=0.012)
    def tip(bm):
        x, y, r = catmull(TAIL, 1.0)
        add_blob(bm, (x - 0.035, y + 0.035, 0), (r * 0.9, r * 0.9, r * 0.74), sub=3)
    piece('tailTip', CREAM, f'tail_{TAIL_BONES}', tip, lump=0.006)

    # --- blanket stitches round the belly patch
    def stitches(bm):
        c, r = Vector((0.085, 0.345, 0)), Vector((0.135, 0.185, 0.132))
        for i in range(18):
            a = i / 18 * math.tau
            # ring on the patch where it meets the body, and a point just outside it on the body
            p = c + Vector((0.42 * r.x, math.sin(a) * 0.9 * r.y, math.cos(a) * 0.9 * r.z))
            q = c + Vector((0.2 * r.x, math.sin(a) * 1.06 * r.y, math.cos(a) * 1.06 * r.z))
            add_cyl(bm, tuple(p + Vector((0.012, 0, 0))), tuple(q + Vector((0.03, 0, 0))), 0.0045, seg=5)
    piece('stitches', 'thread', torso_weights, stitches, lump=0)

    # --- skeleton
    bones = [
        ('root', (0, 0, 0), (0, 0.1, 0), None),
        ('hips', (-0.02, 0.2, 0), (-0.01, 0.36, 0), 'root'),
        ('spine', (-0.01, 0.36, 0), (0.03, 0.58, 0), 'hips'),
        ('head', (0.04, 0.62, 0), (0.07, 0.9, 0), 'spine'),
        ('mouth', (0.245, 0.668, 0), (0.245, 0.7, 0), 'head'),
        ('socket_head', (0.06, 0.985, 0), (0.06, 1.05, 0), 'head'),
        ('socket_back', (-0.17, 0.46, 0), (-0.17, 0.52, 0), 'spine'),
    ]
    for s, sn in ((1, 'L'), (-1, 'R')):
        e = (0.205, 0.838, s * 0.134)
        up = lambda p, d=0.03: (p[0], p[1] + d, p[2])
        bones += [
            (f'ear_{sn}', (0.02, 0.93, s * 0.11), (0.02, 1.02, s * 0.13), 'head'),
            (f'eye_{sn}', e, up(e), 'head'), (f'white_{sn}', e, up(e), 'head'), (f'lid_{sn}', e, up(e), 'head'),
            (f'brow_{sn}', (e[0], e[1] + 0.078, e[2]), (e[0], e[1] + 0.108, e[2]), 'head'),
            (f'upperarm_{sn}', (0.07, 0.5, s * 0.165), (0.14, 0.39, s * 0.2), 'spine'),
            (f'forearm_{sn}', (0.14, 0.39, s * 0.2), (0.225, 0.35, s * 0.185), f'upperarm_{sn}'),
            (f'socket_hand_{sn}', (0.25, 0.343, s * 0.18), (0.25, 0.4, s * 0.18), f'forearm_{sn}'),
            (f'thigh_{sn}', (-0.03, 0.2, s * 0.15), (0.0, 0.06, s * 0.155), 'root'),
            (f'foot_{sn}', (0.0, 0.05, s * 0.155), (0.15, 0.03, s * 0.155), f'thigh_{sn}'),
        ]
    prev = 'root'
    for k in range(TAIL_BONES):
        a, b = catmull(TAIL, k / TAIL_BONES), catmull(TAIL, (k + 1) / TAIL_BONES)
        bones.append((f'tail_{k + 1}', (a[0], a[1], 0), (b[0], b[1], 0), prev))
        prev = f'tail_{k + 1}'
    return finish('Squirrel', pieces, MATERIALS, bones)
