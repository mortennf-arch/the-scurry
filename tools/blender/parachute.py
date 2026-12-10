"""Paper parachute (B-021): a folded paper canopy, strings, and the bundle it comes out of.

Same units as the squirrel (its feet at the origin). Three objects the game shows and hides:
`pack` (on the back while walking), `canopy` and `lines` (open, while gliding). The Silk parachute
uses the same shape with another colour.
"""
import math
import bmesh
from mathutils import Vector, noise
from lib import P, Piece, add_blob, add_box, add_cyl, finish

MATERIALS = {'paper': ((0.86, 0.81, 0.68), 1.0, 0), 'string': ((0.2, 0.13, 0.08), 1.0, 0)}
CY, R, H, GORES = 1.36, 0.62, 0.5, 8
HANDS = [(0.07, 1.06, 0.2), (0.07, 1.06, -0.2)]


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

    # lines: from every seam down to the two hands
    bm = bmesh.new()
    for g in range(GORES):
        phi = g / GORES * math.tau
        a = rim(phi, 1.0)
        b = HANDS[0] if a[2] >= 0 else HANDS[1]
        add_cyl(bm, a, b, 0.006, seg=5)
    finish('lines', [Piece('lines', 'string', bm, None)], MATERIALS)

    # pack: the folded bundle on the back, tied with string
    bm = bmesh.new()
    add_box(bm, (-0.215, 0.47, 0), (0.09, 0.2, 0.2), rot_z=0.12)
    add_box(bm, (-0.27, 0.48, 0), (0.05, 0.15, 0.16), rot_z=0.12)
    paper = Piece('packPaper', 'paper', bm, None, smooth=False)
    bm = bmesh.new()
    add_box(bm, (-0.23, 0.47, 0), (0.15, 0.02, 0.212), rot_z=0.12)
    add_box(bm, (-0.23, 0.47, 0), (0.15, 0.212, 0.02), rot_z=0.12)
    string = Piece('packString', 'string', bm, None, smooth=False)
    finish('pack', [paper, string], MATERIALS)
    return canopy
