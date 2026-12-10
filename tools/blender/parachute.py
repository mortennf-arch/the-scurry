"""Paper parachute (B-021): a folded paper canopy, strings, and the bundle it comes out of.

Same units as the squirrel (its feet at the origin). Three objects the game shows and hides:
`pack` (a rucksack on the back while walking), `canopy` and `lines` (open, while gliding), and
`harness` (straps round the chest, always worn). The Silk parachute
uses the same shape with another colour.
"""
import math
import bmesh
from mathutils import Vector, noise
from lib import P, Piece, add_blob, add_box, add_cyl, finish

MATERIALS = {'paper': ((0.86, 0.81, 0.68), 1.0, 0), 'string': ((0.2, 0.13, 0.08), 1.0, 0)}
CY, R, H, GORES = 1.62, 0.66, 0.5, 8
# The harness: straps over the shoulders, and a riser from each shoulder up to where the lines meet.
SHOULDERS = [(0.0, 0.66, 0.13), (0.0, 0.66, -0.13)]
MEET = [(-0.02, 1.22, 0.24), (-0.02, 1.22, -0.24)]


def rim(phi, k=1.0):
    """A point on the canopy: phi round it, k = 0 at the top, 1 at the rim."""
    th = k * math.radians(82)
    scallop = 1 + 0.1 * k * math.sin(GORES * phi / 2) ** 2 - 0.035 * k
    r = R * math.sin(th) * scallop
    y = CY + H * math.cos(th) - 0.09 * k * k * math.sin(GORES * phi / 2) ** 2
    return (r * math.cos(phi), y, r * math.sin(phi))


def build():
    # canopy: a thin dome with a fold along every seam
    bm = bmesh.new()
    seg, rings = GORES * 4, 7
    top = bm.verts.new(P(*rim(0, 0)))
    prev = None
    for j in range(1, rings + 1):
        ring = []
        for i in range(seg):
            phi = i / seg * math.tau
            p = Vector(rim(phi, j / rings))
            p += Vector((noise.noise(p * 5), noise.noise(p * 5 + Vector((7, 0, 0))), noise.noise(p * 5 + Vector((0, 9, 0))))) * 0.014  # crumpled
            ring.append(bm.verts.new(P(*p)))
        for i in range(seg):
            a, b = ring[i], ring[(i + 1) % seg]
            if prev is None:
                bm.faces.new((top, b, a))
            else:
                bm.faces.new((prev[i], prev[(i + 1) % seg], b, a))
        prev = ring
    canopy = finish('canopy', [Piece('canopy', 'paper', bm, None, smooth=False)], MATERIALS)

    # lines: from every seam down to where they meet over each shoulder, then one riser to the harness
    bm = bmesh.new()
    for g in range(GORES):
        phi = (g + 0.5) / GORES * math.tau
        a = rim(phi, 1.0)
        add_cyl(bm, a, MEET[0] if a[2] >= 0 else MEET[1], 0.006, seg=5)
    for k in (0, 1):
        add_cyl(bm, MEET[k], SHOULDERS[k], 0.011, seg=6)
    finish('lines', [Piece('lines', 'string', bm, None)], MATERIALS)

    # pack: a paper bundle worn as a rucksack, tied with string
    bm = bmesh.new()
    add_box(bm, (-0.2, 0.555, 0), (0.1, 0.2, 0.22), rot_z=0.22)
    add_box(bm, (-0.26, 0.56, 0), (0.05, 0.15, 0.17), rot_z=0.22)
    paper = Piece('packPaper', 'paper', bm, None, smooth=False)
    bm = bmesh.new()
    add_box(bm, (-0.215, 0.555, 0), (0.16, 0.022, 0.232), rot_z=0.22)
    add_box(bm, (-0.215, 0.555, 0), (0.16, 0.212, 0.022), rot_z=0.22)
    finish('pack', [paper, Piece('packString', 'string', bm, None, smooth=False)], MATERIALS)

    # harness: always worn. Straps follow the chest: over each shoulder, down the front, and one across.
    bm = bmesh.new()
    cx, cy, rx, ry = 0.025, 0.49, 0.142, 0.148
    def on_chest(deg, z):
        a = math.radians(deg)
        return (cx + math.cos(a) * rx, cy + math.sin(a) * ry, z)
    for s in (-1, 1):
        z = s * 0.1
        pts = [(-0.17, 0.63, z)] + [on_chest(d, z) for d in (150, 125, 100, 75, 50, 25, 0, -25, -50)] + [(-0.03, 0.36, s * 0.17), (-0.17, 0.47, z)]
        for p, q in zip(pts, pts[1:]):
            add_cyl(bm, p, q, 0.014, seg=6)
    add_cyl(bm, on_chest(10, -0.1), on_chest(10, 0.1), 0.014, seg=6)
    finish('harness', [Piece('harness', 'string', bm, None)], MATERIALS)
    return canopy
