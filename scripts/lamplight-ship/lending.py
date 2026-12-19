"""Alexandria's unfinished lending dome. The card carries a pair of friends."""

import argparse
import sys
from math import cos, pi, sin, tau
from pathlib import Path

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
bootstrap = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
bootstrap.add_argument("--inputs", type=Path, default=Path(__file__).resolve().parent)
sys.path.insert(0, str(bootstrap.parse_known_args(argv)[0].inputs))
import rooms as r
from rooms import d
from deck import (
    add,
    arc,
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
    navy,
    oak,
    orb,
    paper,
    ring,
    rot,
    sea,
    star,
    teal,
    tube,
    vermilion,
)

wall = 4.891
mustard = d.material("Kitchen saffron", "be7029", 0.451, 0.336)
fir = d.material("Chased shield", "206456", 0.419, 0.217)
oxide = d.material("Foundry door", "90342a", 0.367, 0.237)
weave = d.material("Peacock carpet", "245258", 0, 0.823, 0, (47, 51, 46))
cream = r.p.pearl


def icon(kind, x, y, z):
    def pt(u, v, offset=0):
        return (x + u, y - offset, z + v)

    if kind == "pantry":
        # A steaming bowl of soup.
        add(
            [pt(0.356 * cos(a), 0.226 * sin(a) - 0.041) for a in (pi + pi * j / 48 for j in range(49))],
            [tuple(range(49))],
            cream,
        )
        tube([pt(-0.387, -0.035), pt(0.387, -0.035)], 0.031, gold)
        tube([pt(-0.157, -0.269), pt(0.157, -0.269)], 0.03, gold)
        for u in (-0.154, 0, 0.154):
            tube([pt(u + 0.027 * sin(vi * tau / 20), 0.048 + vi * 0.013) for vi in range(21)], 0.023, cream)
    elif kind == "armory":
        # Two rivets and a star on a small heater shield.
        edge = [
            pt(u, v)
            for u, v in [
                (0, 0.351),
                (-0.303, 0.221),
                (-0.273, -0.092),
                (0, -0.371),
                (0.273, -0.092),
                (0.303, 0.221),
            ]
        ]
        tube(edge, 0.031, cream, True)
        star(pt(0, 0.018), 0.179, gold, front, 0.42)
    elif kind == "workshop":
        # Red's pinion with one dark axle.
        for j in range(9):
            a = tau * j / 9
            box(pt(0.313 * cos(a), 0.313 * sin(a)), (0.162, 0.043, 0.092), cream, 0.009, rot(y=-a))
        ring(pt(0, 0), 0.212, 0.074, cream, front)
        orb(pt(0, 0, 0.025), 0.062, honey)
    else:
        # Double arrows between two rails on the lift cage.
        for side in (-1, 1):
            u = 0.179 * side
            tube([pt(u, -0.289), pt(u, 0.289)], 0.028, cream)
            tube([pt(u + j * 0.137, side * (0.275 - abs(j) * 0.148)) for j in (-1, 0, 1)], 0.032, cream)


def door(kind, x, mat):
    y = 4.331
    lift = kind == "lift"
    arch = kind in ("pantry", "lift")
    # Recess each working hatch behind a metal reveal.
    r.panel(x, y, 1.632, 2.328, 0.318, 3.258, 0.206, bronze)
    r.panel(x, y - 0.059, 1.635, 2.211, 0.1, 3.201, 0.191, brass)
    r.panel(x, y - 0.127, 1.573, 2.082, 0.123, 3.07, 0.164, ink)
    if arch:
        for j, (rad, m) in enumerate([(1.164, bronze), (1.104, brass), (1.002, metal)]):
            cone((x, y + 0.082 - j * 0.061, 2.84), rad, 0.186, m, front, n=64)
        for j in range(9):
            a = pi * (j + 0.5) / 9
            tube([(x + dist * cos(a), y - 0.141, 2.84 + dist * sin(a)) for dist in (0.36, 0.934)], 0.023, gold)
            orb((x + 0.81 * cos(a), y - 0.156, 2.84 + 0.81 * sin(a)), 0.052, honey if not lift else sea)
    for side in (-1, 1):
        xx = x + side * 0.482
        r.panel(xx, y - 0.154, 1.442, 0.943, 0.084, 2.706, 0.059, mat)
        for z, h in [(0.554, 0.7), (1.838, 1.346)]:
            r.panel(xx, y - 0.181, z, 0.773, 0.047, h, 0.083, brass)
            r.panel(xx, y - 0.208, z, 0.695, 0.043, h - 0.084, 0.081, ink if lift else mat)
        for z in (0.284, 1.049, 2.502):
            box((x + side * 0.931, y - 0.26, z), (0.173, 0.138, 0.107), gold, 0.016)
        if not lift:
            for z in (0.465, 0.572, 0.679):
                box((xx, y - 0.255, z), (0.451, 0.081, 0.039), bronze, 0.009)
            if kind == "workshop":
                for i in range(7):
                    box((xx, y - 0.251, 1.344 + i * 0.17), (0.63, 0.066, 0.091), bronze, 0.011)
            if kind == "pantry":
                for i in range(3):
                    box((xx - 0.171 + i * 0.171, y - 0.257, 1.821), (0.103, 0.044, 1.057), honey, 0.019)
            if kind == "armory":
                for i in (-1, 1):
                    tube(
                        [
                            (xx - 0.257, y - 0.263, 1.864 + i * 0.497),
                            (xx + 0.257, y - 0.263, 1.864 - i * 0.497),
                        ],
                        0.039,
                        brass,
                    )
                orb((xx, y - 0.259, 1.864), 0.091, gold)
            tube([(x + side * 0.157, y - 0.299, z) for z in (1.001, 1.356)], 0.033, brass)
            for z in (1.001, 1.356):
                orb((x + side * 0.157, y - 0.283, z), 0.073, gold)
        else:
            for i in range(4):
                box((xx - 0.268 + i * 0.176, y - 0.252, 1.48), (0.022, 0.112, 2.466), arc, 0.007)
            for direction in (-1, 1):
                points = [(xx + direction * 0.389 * (-1) ** i, y - 0.337, 0.274 + i * 0.472) for i in range(6)]
                tube(points, 0.027, gold)
                for a, b, c in points:
                    orb((a, b, c), 0.055, gold)
    for h, radius, m in [(0.24, 0.63, metal), (0.34, 0.571, brass), (0.418, 0.495, mat)]:
        cone((x, y - h, 2.905), radius, 0.143, m, front, 48)
    icon(kind, x, y - 0.505, 2.905)
    for z, dpt, m in [(0.023, 0.497, metal), (0.063, 0.451, bronze), (0.105, 0.305, brass)]:
        box((x, y - 0.298, z), (2.168, dpt, 0.046), m, 0.013)
    box((x, y - 0.549, 0.064), (1.766, 0.023, 0.027), honey if not lift else sea, 0.006)
    lamp((x, 2.652, 3.435), (1, 0.652, 0.305), 43, 1.074, (x, y, 2.461))


def frame():
    # Leave the timber wall by the folding table bare.
    for x, width, height in [(0, 5.839, 3.789), (-9.48, 13.12, 2.735), (9.48, 13.12, 2.735)]:
        box((x, wall - 0.155, height / 2), (width, 0.317, height), case, 0.04)
        for z, h, mat, depth in [
            (0.129, 0.25, bronze, 0.535),
            (0.251, 0.041, gold, 0.59),
            (height, 0.152, bronze, 0.47),
            (height + 0.102, 0.057, brass, 0.532),
        ]:
            box((x, wall - 0.207, z), (width, depth, h), mat, 0.013)
    boards = [
        d.material("Wall lath " + c, c, 0.06, 0.49, 0, (27, 23, 2.6))
        for c in ["754129", "7b482e", "764129", "804c34"]
    ]
    for i in range(-5, 6):
        box((i * 0.491, 4.497, 2.025), (0.487, 0.153, 3.514), boards[i % 4], 0.012)
    # A glazed clerestory framed by the four door surrounds.
    r.glass(wall, 2.715, posts=(-14, -11.12, -8.34, -5.571, -2.81, 2.81, 5.571, 8.34, 11.12, 14))
    for x in (-11.12, -8.34, -5.571, -2.81, 2.81, 5.571, 8.34, 11.12):
        r.pilaster(x, 4.042, 0.017, 4.847)
        for j in range(-1, 2):
            sign = -1 if x < 0 else 1
            xx = x + sign * j * 0.028
            tube(
                [(xx, 4.042 - t * 3.774, 4.791 + 4.123 * (2 * t - t * t)) for t in [i / 48 for i in range(49)]],
                0.072 if not j else 0.031,
                brass if j else metal,
            )
        cone((x, 4.042, 4.862), 0.199, 0.064, gold)
        if abs(x) < 3:
            d.fixture(x, 3.823, 3.412)
        else:
            orb((x, 3.913, 3.821), 0.139, honey, 1.643)
            lamp((x, 3.443, 3.795), (1, 0.439, 0.128), 17, 0.187)
    for left, right in [
        (-14, -11.12),
        (-11.12, -8.34),
        (-8.34, -5.571),
        (-5.571, -2.81),
        (-2.81, 2.81),
        (2.81, 5.571),
        (5.571, 8.34),
        (8.34, 11.12),
        (11.12, 14),
    ]:
        center = (left + right) / 2
        span = right - left
        for m, radius, shift in [(metal, 0.09, 0), (brass, 0.035, -0.086), (gold, 0.012, -0.218)]:
            points = [
                (center + (span / 2 + shift) * cos(a), 4.091, 4.851 + (1.827 + shift) * sin(a))
                for a in (pi * k / 72 for k in range(73))
            ]
            tube(points, radius, m)
    # The side bays wait for projects, with no projects or books installed.
    for sign in (-1, 1):
        for i in range(2):
            x = sign * (9.732 + 2.817 * i)
            r.panel(x, 4.362, 1.477, 2.303, 0.216, 2.08, 0.04, bronze)
            r.panel(x, 4.248, 1.477, 2.144, 0.148, 1.934, 0.055, ink)
            for k in (0.715, 1.28, 1.829):
                box((x, 4.197, k), (2.12, 0.518, 0.098), oak, 0.012)
        d.pot(sign * 8.451, 2.398, 0.001, 1.462, metal)


def rug():
    # Embroider the fringe of the woven roundel around the folding table.
    x, y = 0, -0.711
    cone((x, y, 0.011), 2.739, 0.022, weave, n=144, bevel=0.009)
    for radius, size, mat in [
        (2.713, 0.008, brass),
        (2.624, 0.051, ink),
        (2.538, 0.014, gold),
        (2.264, 0.011, brass),
        (2.184, 0.019, bronze),
        (1.742, 0.012, ink),
    ]:
        ring((x, y, 0.029), radius, size, mat, n=176)
    for j in range(48):
        a = tau * j / 48
        leaf = []
        for k in range(23):
            t = k / 22
            distance = 2.33 + 0.171 * sin(pi * t)
            angle = a + 0.123 * t
            leaf.append((distance * cos(angle), y + distance * sin(angle), 0.03))
        tube(leaf, 0.012, brass)
        star((2.353 * cos(a), y + 2.353 * sin(a), 0.039), 0.054, gold, tilt=a)


def table():
    # Each half closes on a central hinge. Leave enough clearance for the
    # archivist's boots to be visible even on the far side of the table.
    y = -0.518
    for sign in (-1, 1):
        x = sign * 1.026
        for delta in (-1, 1):
            dx = x - 0.056 * delta
            tube([(dx, y + delta * 0.629, 0.073), (dx, y - delta * 0.626, 0.675)], 0.061, bronze)
            cone((dx, y + delta * 0.629, 0.089), 0.095, 0.128, brass, n=16)
            tube([(dx, y - delta * 0.626, 0.661), (0, y - delta * 0.626, 0.661)], 0.055, brass)
        cone((x, y, 0.39), 0.104, 0.271, brass, rot(0, pi / 2))
        box((x, y, 0.669), (0.394, 1.391, 0.094), bronze, 0.019)
    for sign in (-1, 1):
        tube([(sign * 1.031, y - 0.634, 0.136), (-sign * 0.798, y - 0.634, 0.669)], 0.028, brass)
    cone((0, y - 0.681, 0.422), 0.079, 0.098, gold, front, n=16)
    for sign in (-1, 1):
        dx = sign * 0.692
        box((dx, y, 0.724), (1.365, 1.474, 0.139), case, 0.043)
        box((dx, y, 0.797), (1.365, 1.462, 0.044), brass, 0.018)
        box((dx, y, 0.837), (1.373, 1.483, 0.064), oak, 0.031)
        box((dx, y, 0.866), (1.263, 1.358, 0.013), d.leather[4], 0.005)
        for side in (-1, 1):
            x = dx + side * 0.557
            for dy in (-1, 1):
                star((x, y + dy * 0.604, 0.876), 0.043, gold)
    for j in range(7):
        cone((0, y + (j - 3) * 0.194, 0.873), 0.022, 0.166, brass, rot(pi / 2), n=12)
    for i in range(4):
        box((-0.667, y - 0.053, 0.884 + i * 0.012), (0.842, 0.635, 0.011), paper, 0.003, rot(z=0.072 * (i - 2)))
    cone((-0.936, y + 0.071, 0.963), 0.14, 0.061, brass, top=0.126)
    star((-0.936, y + 0.071, 0.997), 0.115, navy)
    for i, color in enumerate((teal, mustard, vermilion)):
        angle = 0.277 - i * 0.062
        axis = rot(0, pi / 2, angle)
        for pos, r1, r2, h, mat in [
            (0, 0.039, 0.039, 0.704, color),
            (-0.279, 0.04, 0.04, 0.044, gold),
            (0.408, 0.039, 0.012, 0.114, d.parchment),
            (0.481, 0.012, 0.002, 0.037, color),
        ]:
            x = 0.593 + i * 0.051
            v = y + 0.137 - 0.145 * i
            cone((x + pos * cos(angle), v + pos * sin(angle), 0.909), r1, h, mat, axis, 8, 0.002, r2)
    lamp((0.24, -1.382, 3.118), (1, 0.679, 0.286), 83, 1.707, (0, -0.47, 0.866))


def build():
    r.floorboards(5.121)
    frame()
    for kind, x, mat in [
        ("pantry", -6.982, mustard),
        ("armory", -4.126, fir),
        ("workshop", 4.126, oxide),
        ("lift", 6.982, navy),
    ]:
        door(kind, x, mat)
    rug()
    table()
    trim_floor()
    r.way_out(1, (6.419, -2.17))


def trim_floor():
    for y in (1.755, -3.355):
        for side in (-1, 1):
            for delta in (-0.039, 0.039):
                box((side * 6.759, y + delta, 0.005), (9.646, 0.026, 0.01), brass, 0.002)
            for i in range(11):
                star((side * (2.125 + i * 0.636), y, 0.014), 0.059, gold, inner=0.39)
            tube(
                [
                    (side * 1.925, y - 0.042, 0.006),
                    (side * 2.036, y, 0.019),
                    (side * 1.925, y + 0.042, 0.006),
                    (side * 1.824, y, 0.019),
                ],
                0.015,
                gold,
                True,
            )
    for x in (-6.982, -4.126, 4.126, 6.982):
        for i in (-1, 1):
            tube(
                [
                    (x + i * 0.882, 3.793, 0.014),
                    (x + i * 0.852, 3.527, 0.014),
                    (x + i * 0.721, 3.389, 0.014),
                    (x + i * 0.119, 3.389, 0.014),
                ],
                0.013,
                brass,
            )
        star((x, 3.389, 0.016), 0.106, gold)
    r.p.near_rail()


def drawing(x, sign, size, z):
    # Two dogs, one large and one small, nose to nose on a reader's card.
    def pt(u, v):
        return (x + sign * size * u, 3.82, z + size * v)

    def stroke(coords, width=0.02, mat=ink):
        tube([pt(u, v) for u, v in coords], width, mat)

    stroke([(-0.289, 0.079), (-0.381, 0.211), (-0.467, 0.211), (-0.401, 0.046), (-0.312, -0.037)])
    stroke(
        [
            (-0.29, 0.028),
            (-0.283, -0.185),
            (-0.209, -0.185),
            (-0.156, -0.063),
            (0.072, -0.073),
            (0.104, -0.198),
            (0.205, -0.198),
            (0.191, 0.027),
            (0.358, 0.037),
            (0.412, 0.119),
            (0.38, 0.163),
            (0.296, 0.173),
            (0.222, 0.304),
            (0.041, 0.31),
            (-0.033, 0.144),
            (-0.263, 0.123),
            (-0.306, 0.038),
        ]
    )
    stroke([(0.025, 0.278), (-0.042, 0.184), (0.014, 0.055), (0.082, 0.189), (0.025, 0.278)])
    stroke([(-0.042, 0.097), (0.147, -0.032)], 0.031, vermilion if sign > 0 else teal)
    orb(pt(0.186, 0.213), 0.032, ink)
    orb(pt(0.403, 0.126), 0.038, ink)


def sample_card(oak_frame):
    r.panel(0, 3.858, 2.135, 1.962, 0.033, 0.921, 0.048, paper)
    for side in (-1, 1):
        box((side * 0.89, 3.843, 2.138), (0.019, 0.014, 0.719), d.parchment, 0.004)
    drawing(-0.425, 1, 0.851, 2.069)
    drawing(0.332, -1, 0.721, 2.044)
    if oak_frame:
        tube([(-0.577, 3.848, 2.532), (0, 3.849, 2.967), (0.577, 3.848, 2.532)], 0.018, cream)
        for x in (-0.577, 0.577):
            orb((x, 3.83, 2.528), 0.029, brass)
    else:
        star((0, 3.766, 2.612), 0.235, honey, front, 0.489)
        star((0, 3.754, 2.612), 0.175, gold, front, 0.483)
        orb((0, 3.735, 2.612), 0.043, paper)
    lamp((-0.896, 1.374, 4.371), (1, 0.735, 0.436), 122, 2.456, (0, 4.14, 2.414))
    lamp((1.185, 2.279, 3.119), (0.631, 0.834, 1), 36, 1.865, (0, 4.22, 2.124))


def oak_board():
    def shape(width, low, peak):
        profile = [(-width, low + 0.124), (-width + 0.124, low), (width - 0.124, low), (width, low + 0.124)]
        # Ten rounded cuts in the cornice and a deeper centre arch.
        for i in range(101):
            u = i / 100
            profile.append(
                (width * (1 - 2 * u), peak + 0.11 * abs(sin(10 * u * pi)) + 0.132 * sin(pi * u) ** 4)
            )
        return profile

    r.relief(shape(2.086, 1.207, 3.027), 4.212, 0.176, case, 0.019)
    r.relief(shape(2.016, 1.266, 2.965), 4.147, 0.098, oak, 0.014)
    for profile in (shape(2.053, 1.234, 3.003), shape(1.933, 1.32, 2.908)):
        tube([(u, 4.119, v) for u, v in profile], 0.018, brass, True)
    for z in (1.579, 2.871):
        for i in range(-3, 4):
            x = i * 0.536
            cone((x, 4.021, z), 0.056, 0.24, case, front, n=12)
            cone((x, 3.883, z), 0.083, 0.067, gold, front, n=12)
            orb((x, 3.852, z), 0.056, bronze)
    for side in (-1, 1):
        for i in range(4):
            star((side * (1.188 + i * 0.143), 4.098, 2.041 + 0.136 * sin(i * 2.255)), 0.079, gold, front)
    sample_card(True)


def orbital_board():
    for width, height, y, mat in [
        (4.184, 2.006, 4.218, bronze),
        (4.128, 1.962, 4.153, brass),
        (4.007, 1.865, 4.087, navy),
    ]:
        r.panel(0, y, 2.254, width, 0.143, height, 0.281, mat)
    for radius, height, thick, mat in [(1.842, 0.843, 0.047, gold), (1.712, 0.755, 0.013, honey)]:
        tube(
            [(radius * cos(tau * k / 96), 4.023, 2.251 + height * sin(tau * k / 96)) for k in range(96)],
            thick,
            mat,
            True,
        )
    for i in range(10):
        a = tau * (i + 0.135) / 10
        size = 0.061 if i % 3 else 0.114
        orb((1.842 * cos(a), 4.008, 2.251 + 0.843 * sin(a)), size, [teal, honey, cream][i % 3], n=22)
    for side in (-1, 1):
        star((side * 1.428, 4.018, 2.314), 0.144, gold, front, 0.39)
        star((side * 1.204, 4.018, 2.459), 0.071, paper, front)
    sample_card(False)


if __name__ == "__main__":
    bounds = (528, 164, 384, 192)
    r.interior("lending", build, {"board-oak": (bounds, oak_board), "board-orbits": (bounds, orbital_board)})
