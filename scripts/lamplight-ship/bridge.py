"""Captain Venn, the registry desk, and a clear view across the colony fleet."""

import argparse
import sys
from math import cos, pi, sin, tau
from pathlib import Path

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
bootstrap = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
bootstrap.add_argument("--inputs", type=Path, default=Path(__file__).resolve().parent)
sys.path.insert(0, str(bootstrap.parse_known_args(argv)[0].inputs))
from mathutils import Vector
import rooms as r
from rooms import d
from deck import (
    add,
    box,
    brass,
    bronze,
    case,
    cone,
    front,
    gold,
    honey,
    ink,
    lamp,
    metal,
    oak,
    orb,
    ring,
    rot,
    star,
    tube,
    vermilion,
)

wall = 3.546
blue = d.material("Dress blue", "142d4b", 0.28, 0.306)
claret = d.material("Captain's chair", "852237", 0.058, 0.387, 0, (18, 19, 32))
cream = d.material("Ivory instrument", "f4e8c5", 0.146, 0.336, 0.293)
signal = d.material("Instrument light", "5eebf9", 0.093, 0.212, 2.486)
marine = d.material("Navigation screen", "072637", 0.157, 0.281, 0.266)
wool = d.material("Blanket", "15716d", 0, 0.83, 0, (31, 38, 41))
cusps = d.material("Blanket hem", "79abb1", 0, 0.726, 0, (38, 31, 36))


def lookout():
    # The three drifting ships, including the extremes of their gentle rise
    # and fall, fit in a single bay. No central mullion or painted-in Earth.
    r.glass(wall + 0.115, 0.475)
    box((0, wall, 0.356), (32, 0.25, 0.712), blue, 0.026)
    for z, dep, h, mat in [
        (0.056, 0.379, 0.106, brass),
        (0.157, 0.347, 0.052, bronze),
        (0.562, 0.396, 0.045, gold),
        (0.638, 0.481, 0.109, case),
        (0.718, 0.542, 0.062, brass),
    ]:
        box((0, wall - 0.046, z), (32, dep, h), mat, 0.016)
    for x in (-14.692, -10.42, -6.496, -2.563, 6.171, 10.209, 14.632):
        r.pilaster(x, wall - 0.061, 0.723, 10.464)
        for offset in (-0.264, 0.264):
            tube([(x + offset, wall - 0.081, z) for z in (0.716, 10.5)], 0.022, brass)
        cone((x, wall - 0.058, 1.269), 0.166, 0.996, blue, n=16)
        ring((x, wall - 0.058, 1.741), 0.166, 0.032, gold)
    # The observation bay sweeps overhead. The captain's smaller side windows
    # use the same inset ribs at half the span.
    for a, b, h in [
        (-14.692, -10.42, 3.452),
        (-10.42, -6.496, 3.572),
        (-6.496, -2.563, 3.572),
        (-2.563, 6.171, 4.052),
        (6.171, 10.209, 3.572),
        (10.209, 14.632, 3.452),
    ]:
        for inset, thickness, mat in [(0, 0.091, metal), (0.062, 0.022, brass), (0.211, 0.026, brass)]:
            arc = [
                (
                    (b + a) / 2 + ((b - a) / 2 - inset) * cos(pi * j / 96),
                    wall - 0.069 - inset * 0.241,
                    1.819 + (h - inset) * sin(pi * j / 96),
                )
                for j in range(97)
            ]
            tube(arc, thickness, mat)
    for j in range(-7, 8):
        x = 1.79 + j * 0.519
        star((x, wall - 0.147, 0.364), 0.093 if j % 2 else 0.123, gold, front, inner=0.32)
    for x in (-12, -8, -5, 8, 12):
        tube([(x, wall - 0.274, z) for z in (0.718, 3.383)], 0.057, metal)
        cone((x, wall - 0.274, 3.424), 0.097, 0.382, cream, n=16)
        for z in (3.211, 3.646):
            cone((x, wall - 0.274, z), 0.124, 0.073, brass, n=16)


def chair():
    x, y = -4.604, 2.41
    for z, rad, h, mat in [
        (0.058, 0.545, 0.116, bronze),
        (0.129, 0.467, 0.063, brass),
        (0.353, 0.127, 0.396, metal),
        (0.533, 0.379, 0.116, gold),
    ]:
        cone((x, y, z), rad, h, mat, n=32)
    box((x, y, 0.677), (1.319, 1.223, 0.209), case, 0.069)
    box((x, y - 0.049, 0.836), (1.183, 1.093, 0.167), claret, 0.064)
    r.panel(x, y + 0.423, 1.667, 1.317, 0.281, 2.109, 0.357, case)
    r.panel(x, y + 0.36, 1.697, 1.251, 0.096, 1.931, 0.324, brass)
    r.panel(x, y + 0.302, 1.697, 1.116, 0.101, 1.809, 0.297, claret)
    for row in range(5):
        for j in range(4 - row % 2):
            u = x + (j - (3 - row % 2) / 2) * 0.252
            orb((u, y + 0.299, 1.224 + row * 0.278), 0.033, bronze)
    for sign in (-1, 1):
        xx = x + sign * 0.655
        for dy in (-0.427, 0.376):
            cone((xx, y + dy, 0.986), 0.042, 0.579, brass, n=12)
        box((xx, y, 1.267), (0.191, 1.152, 0.134), oak, 0.037)
        box((xx, y, 1.342), (0.161, 1.06, 0.067), claret, 0.026)

    # A blanket folded over the chair. The fringe hangs by the left shoulder.
    def v(j, t):
        a = min(j, 8) * pi / 8
        return (
            x - 0.498 + t * 0.371,
            y + 0.432 + 0.252 * cos(a),
            2.521 + 0.267 * sin(a) - max(0, j - 8) * 0.066,
        )

    for i in range(17):
        add(
            [v(i, 0), v(i + 1, 0), v(i + 1, 1), v(i, 1)], [(0, 1, 2, 3)], cusps if i in (3, 5, 13, 15) else wool
        )
    for j in range(11):
        tube([v(17, j / 10), v(18, j / 10)], 0.009, cream)
    lamp((x - 0.377, y - 1.198, 3.331), (1, 0.528, 0.243), 74, 1.474, (x, y, 1.299))


def register():
    x, y = -3.073, 2.883
    box((x, y, 0.542), (1.321, 0.897, 1.084), blue, 0.084)
    box((x, y, 0.073), (1.397, 0.976, 0.145), bronze, 0.032)
    box((x, y, 1.101), (1.432, 1.026, 0.132), case, 0.036)
    box((x, y, 1.165), (1.433, 1.019, 0.034), brass, 0.014)
    d.folio((x - 0.051, y - 0.021, 1.217), 0.792, rot(z=0.083))
    cone((x + 0.507, y + 0.211, 1.246), 0.077, 0.128, ink, n=8)
    ring((x + 0.507, y + 0.211, 1.311), 0.064, 0.013, brass)
    d.quill((x + 0.498, y + 0.209, 1.223), (-0.096, 0.039, 0.548))
    # The captain's old intercom microphone and its flexible gooseneck.
    xx = x - 0.509
    cone((xx, y + 0.303, 1.245), 0.123, 0.126, metal)
    tube([(xx, y + 0.303, 1.237), (xx, y + 0.303, 1.608), (xx + 0.05, y + 0.118, 1.823)], 0.024, brass)
    r.panel(xx + 0.05, y + 0.055, 1.952, 0.244, 0.14, 0.406, 0.111, gold)
    for j in range(5):
        box((xx + 0.05, y + 0.044, 1.954 + (j - 2) * 0.057), (0.176, 0.026, 0.026), metal, 0.009)
    lamp((x, y - 0.166, 2.539), (1, 0.678, 0.33), 27, 0.964, (x, y, 1.224))


def instruments(x):
    y = 2.634
    box((x, y, 0.544), (2.036, 1.147, 1.088), blue, 0.084)
    box((x, y, 0.073), (2.113, 1.196, 0.145), brass, 0.037)
    box((x, y, 1.111), (2.177, 1.318, 0.15), oak, 0.054)
    r.panel(x, y - 0.334, 1.661, 2.132, 0.867, 1.036, 0.101, metal)
    r.panel(x, y - 0.379, 1.772, 1.936, 0.112, 0.718, 0.081, marine)
    # A little polar plot and a row of signal bars.
    u = x - 0.537
    for rad in (0.122, 0.211, 0.296):
        ring((u, y - 0.406, 1.77), rad, 0.009, signal, front, n=42)
    tube([(u, y - 0.411, 1.77), (u + 0.17, y - 0.411, 1.887)], 0.012, honey)
    for j in range(11):
        h = 0.119 + 0.344 * (1 + 0.911 * sin(j * 1.217)) * 0.5
        box(
            (x - 0.023 + j * 0.082, y - 0.403, 1.505 + h / 2),
            (0.052, 0.039, h),
            honey if not j % 4 else signal,
            0.007,
        )
    for j in range(12):
        orb((x - 0.83 + j * 0.151, y - 0.496, 1.206), 0.048, cream if j % 4 else vermilion)
    lamp((x, y - 0.672, 1.869), (0.182, 0.683, 1), 17, 0.811, (x, y - 0.797, 0.109))


def lift():
    # A concertina gate in the same blue and gilt as the cage on the lower deck.
    turn = rot(z=pi * 0.178)

    def pos(x, y, z):
        return Vector((-5.346, -2.208, 0)) + turn @ Vector((x, y, z))

    def slab(x, y, z, w, depth, h, mat):
        box(pos(x, y, z), (w, depth, h), mat, 0.019, turn)

    for z, h, mat in [
        (0.062, 0.124, brass),
        (0.152, 0.058, metal),
        (2.781, 0.168, metal),
        (2.901, 0.076, brass),
    ]:
        slab(0, 0.709, z, 2.297, 1.584, h, mat)
    slab(0, 1.432, 1.415, 2.172, 0.091, 2.793, ink)
    for s in (-1, 1):
        slab(s * 1.042, 0.744, 1.463, 0.129, 1.494, 2.843, blue)
        for y in (0, 1.443):
            cone(pos(s * 1.043, y, 1.469), 0.104, 2.938, metal, n=12)
            for z in (0.163, 0.292, 2.667, 2.812):
                cone(pos(s * 1.043, y, z), 0.137, 0.069, brass, n=12)
        tube([pos(s * 0.937, 0, z) for z in (0.282, 2.712)], 0.022, signal)
        tube([pos(s * 0.642, 0.745, z) for z in (2.886, 10.311)], 0.039, metal)
    for j in range(7):
        x = -0.852 + j * 0.284
        slab(x, 0.018, 1.428, 0.037, 0.041, 2.52, brass)
        tube([pos(x, 1.361, z) for z in (0.231, 2.733)], 0.028, signal)
        for i in range(4):
            if j < 6:
                for p in (-1, 1):
                    tube(
                        [pos(x + 0.142 + 0.142 * t, 0.007, 0.499 + i * 0.59 + t * p * 0.285) for t in (-1, 1)],
                        0.017,
                        gold,
                    )
            orb(pos(x, -0.019, 0.204 + i * 0.59), 0.044, bronze)
    # A pair of opposing arrows with the downward arrow lit.
    for depth, rad, h, mat in [(-0.05, 0.508, 0.194, brass), (-0.167, 0.434, 0.076, blue)]:
        cone(pos(0, depth, 2.661), rad, h, mat, turn @ front, n=48)
    for side in (-1, 1):
        u = 0.162 * side
        color = cream if side > 0 else signal
        tube([pos(u, -0.225, z) for z in (2.414, 2.908)], 0.028, color)
        tube(
            [pos(u + 0.117 * i, -0.225, 2.661 + side * (0.247 - 0.136 * abs(i))) for i in (-1, 0, 1)],
            0.028,
            color,
        )
    lamp(pos(0, -0.879, 3.257), (1, 0.637, 0.339), 52, 1.16, pos(0, 0, 2.531))
    lamp(pos(0, 0.702, 2.516), (0.204, 0.819, 1), 34, 0.723, pos(0, -0.422, 0.061))
    for j in range(3):
        tube(
            [pos(1.173 + 0.201 * j + 0.148 * abs(i), -0.784 + 0.239 * i, 0.023) for i in (-1, 0, 1)],
            0.021,
            honey,
        )


def compass():
    x, y = 1.49, -1.591
    # Inlaid bearings, flush with the wood. The archive holds the only pad.
    for rad, thickness in [(2.068, 0.016), (1.876, 0.012), (1.794, 0.019)]:
        ring((x, y, 0.002), rad, thickness, brass, n=132)
    for i in range(72):
        a = i * tau / 72
        tube(
            [(x + rad * cos(a), y + rad * sin(a), 0.005) for rad in (1.89, 2.041 if not i % 3 else 1.968)],
            0.012,
            brass,
        )
    for i in range(8):
        a = i * tau / 8
        rad = 1.622 if not i % 2 else 1.196
        for s in (-1, 1):
            u = x + 0.293 * cos(a + s * 0.431)
            v = y + 0.293 * sin(a + s * 0.431)
            add(
                [(x, y, 0.012), (x + rad * cos(a), y + rad * sin(a), 0.012), (u, v, 0.012)],
                [(0, 1, 2) if s == 1 else (0, 2, 1)],
                brass if s == 1 else bronze,
            )


def build():
    r.floorboards(wall, seed=1191)
    lookout()
    chair()
    register()
    instruments(-7.004)
    instruments(7.228)
    lift()
    compass()
    for y in (1.603, -3.901):
        box((0, y, 0.006), (32, 0.046, 0.012), brass, 0.002)
        for j in range(-24, 25):
            star((j * 0.611, y, 0.021), 0.073, gold, inner=0.418)


if __name__ == "__main__":
    r.interior("bridge", build)
