"""Snap trap (B-021): a plank with two toothed steel jaws, a spring and an acorn for bait.

In metres, as the game draws it (a cell is 0.4 wide). The jaws are separate objects hinged at the
middle: `a` lies towards +x and `b` towards -x; the game turns them up to shut the trap.
"""
import math
import bmesh
from lib import P, Piece, add_blob, add_box, add_cyl, finish

MATERIALS = {
    'wood': ((0.30, 0.17, 0.08), 1.0, 0), 'woodDark': ((0.16, 0.085, 0.04), 1.0, 0),
    'metal': ((0.52, 0.55, 0.6), 0.4, 1.0), 'acorn': ((0.55, 0.33, 0.1), 1.0, 0),
}
W, D = 0.37, 0.3  # along the path, and across it
HINGE_Y = 0.055


def jaw(sign):
    """A steel plate lying flat from the hinge out to the end, teeth up along its three free edges."""
    bm = bmesh.new()
    L = W / 2 - 0.012
    add_box(bm, (sign * (L / 2 + 0.012), HINGE_Y, 0), (L, 0.012, D - 0.04))
    n = 5
    for i in range(n):
        z = (i - (n - 1) / 2 + (0.25 if sign > 0 else -0.25)) * (D - 0.07) / n  # the two jaws' teeth mesh
        x = sign * (L + 0.004)
        add_cyl(bm, (x, HINGE_Y, z), (x, HINGE_Y + 0.06, z), 0.02, 0.0, seg=4)
    for s in (-1, 1):
        for k in (0.4, 0.75):
            add_cyl(bm, (sign * L * k, HINGE_Y, s * (D / 2 - 0.028)), (sign * L * k, HINGE_Y + 0.04, s * (D / 2 - 0.028)), 0.015, 0.0, seg=4)
    return Piece('jaw', 'metal', bm, None, smooth=False)


def build():
    # base: two rough planks and a darker crosspiece
    bm = bmesh.new()
    add_box(bm, (0, 0.02, 0.077), (W, 0.038, 0.146), rot_z=0.01)
    add_box(bm, (0.004, 0.018, -0.077), (W - 0.01, 0.036, 0.146), rot_z=-0.012)
    planks = Piece('planks', 'wood', bm, None, smooth=False)
    bm = bmesh.new()
    for x in (-0.13, 0.13):
        add_box(bm, (x, 0.008, 0), (0.035, 0.014, D + 0.02))
    cross = Piece('cross', 'woodDark', bm, None, smooth=False)
    # spring coil along the hinge, a trigger plate, and nails
    bm = bmesh.new()
    add_cyl(bm, (0, HINGE_Y, -D / 2 + 0.02), (0, HINGE_Y, D / 2 - 0.02), 0.014, seg=8)
    for i in range(9):
        z = (i - 4) * 0.03
        add_cyl(bm, (0, HINGE_Y, z - 0.006), (0, HINGE_Y, z + 0.006), 0.022, seg=10)
    for x in (-0.15, 0.15):
        for z in (-0.11, 0.11):
            add_cyl(bm, (x, 0.036, z), (x, 0.044, z), 0.01, seg=6)
    steel = Piece('steel', 'metal', bm, None, smooth=False)
    # the bait: an acorn, standing on the hinge
    bm = bmesh.new()
    add_blob(bm, (0, HINGE_Y + 0.05, 0), (0.032, 0.042, 0.032), sub=3)
    nut = Piece('nut', 'acorn', bm, None)
    bm = bmesh.new()
    add_blob(bm, (0, HINGE_Y + 0.078, 0), (0.036, 0.022, 0.036), sub=3)
    add_cyl(bm, (0, HINGE_Y + 0.09, 0), (0.006, HINGE_Y + 0.115, 0), 0.005, seg=5)
    cap = Piece('cap', 'woodDark', bm, None)
    finish('base', [planks, cross, steel, nut, cap], MATERIALS)
    finish('a', [jaw(1)], MATERIALS, origin=(0.012, HINGE_Y, 0))
    finish('b', [jaw(-1)], MATERIALS, origin=(-0.012, HINGE_Y, 0))
