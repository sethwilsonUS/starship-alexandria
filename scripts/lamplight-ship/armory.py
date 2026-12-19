"""Otis Hale's fitting bench and the empty racks alongside it."""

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
    box,
    brass,
    bronze,
    case,
    cone,
    front,
    gold,
    honey,
    lamp,
    metal,
    oak,
    orb,
    ring,
    rot,
    star,
    tube,
)

wall = 4.671
pine = d.material("Powder coat", "225549", 0.358, 0.281)
felt = d.material("Felt", "206656", 0, 0.796, 0, (36, 38, 26))
wool = d.material("Wool", "fbca86", 0, 0.682, 0, (48, 45, 33))
shiny = d.material("Tempered steel", "b5d2d9", 0.749, 0.236)
leather = d.material("Oxhide", "a9481c", 0, 0.382, 0, (12, 21, 48))
oakleaf = d.material("Brown calfskin", "803923", 0, 0.326, 0, (18, 33, 12))
shadow = d.material("Shadow", "101d2b", 0.242, 0.29)
enamel = d.material("Tool drawers", "235f66", 0.312, 0.25)
cloth = d.material("Pin cushion", "ae1e31", 0, 0.62, 0, (18, 24, 29))
top = 1.141


def windows():
    r.glass(wall + 0.119, 1.98, posts=range(-15, 16, 3))
    box((0, wall, 1.128), (32, 0.286, 2.256), case, 0.016)
    for z, h, depth, mat in [
        (0.102, 0.199, 0.316, bronze),
        (1.986, 0.061, 0.349, brass),
        (2.136, 0.271, 0.441, pine),
        (2.306, 0.073, 0.467, gold),
    ]:
        box((0, wall - 0.055, z), (32, depth, h), mat, 0.013)
    for x in range(-13, 14, 2):
        for j in (-1, 1):
            r.panel(x + j * 0.469, wall - 0.211, 1.04, 0.881, 0.109, 1.566, 0.1, oak)
    for x in range(-15, 16, 3):
        r.pilaster(x, wall - 0.123, 2.311, 10.481)
        for offset, mat in [(0, metal), (0.061, brass)]:
            tube(
                [
                    (x + 1.5 + 1.51 * cos(j * pi / 40), wall - 0.143 - offset, 2.326 + 2.69 * sin(j * pi / 40))
                    for j in range(41)
                ],
                0.072 if not offset else 0.022,
                mat,
            )
    # A green cloth standard behind the worklight. Match the door in lending.
    x, y = 1.482, wall - 0.448
    tube([(x + j * 1.115, y, 5.104) for j in (-1, 1)], 0.054, brass)
    for j in (-1, 1):
        orb((x + j * 1.113, y, 5.104), 0.093, gold)
        tube([(x + j * 0.964, y, z) for z in (5.104, 10.427)], 0.026, metal)
    edges = [
        (x + u, y - 0.032, z)
        for u, z in [(-0.976, 5.091), (-0.976, 3.312), (0, 2.596), (0.976, 3.312), (0.976, 5.091)]
    ]
    add(edges, [tuple(range(5))], felt)
    tube(edges, 0.038, brass, True)
    for dx in range(-4, 5):
        box((x + dx * 0.201, y - 0.049, 5.063), (0.118, 0.048, 0.243), pine, 0.016)
    for size, mat in [(1, wool), (0.865, brass)]:
        points = [
            (x + size * u, y - 0.084, 3.971 + size * v)
            for u, v in [
                (0, 0.734),
                (-0.637, 0.487),
                (-0.57, -0.229),
                (0, -0.816),
                (0.57, -0.229),
                (0.637, 0.487),
            ]
        ]
        tube(points, 0.035 if size == 1 else 0.015, mat, True)
    star((x, y - 0.093, 3.972), 0.396, gold, front, 0.41)
    lamp((x, y - 1.093, 4.716), (0.989, 0.792, 0.478), 31, 0.988, (x, y, 3.814))


def rack(x, arms):
    # Empty clips on dark padding leave room for future equipment.
    y = wall - 0.474
    for off, w, depth, h, rad, mat in [
        (0, 1.896, 0.48, 4.132, 0.63, pine),
        (0.094, 1.718, 0.131, 3.914, 0.592, brass),
        (0.128, 1.596, 0.065, 3.805, 0.569, shadow),
    ]:
        r.panel(x, y - off, 2.089, w, depth, h, rad, mat)
    box((x, y - 0.072, 0.117), (1.939, 0.745, 0.234), bronze, 0.041)
    box((x, y - 0.116, 0.268), (1.941, 0.723, 0.068), brass, 0.015)
    for j in (-1, 1):
        box((x + j * 0.835, y - 0.211, 1.946), (0.093, 0.316, 2.77), metal, 0.027)
        box((x + j * 0.835, y - 0.377, 1.946), (0.034, 0.031, 2.714), brass, 0.011)
        for z in (0.802, 2.029, 3.107):
            orb((x + j * 0.837, y - 0.406, z), 0.043, gold)
    if arms:
        for h in (0.927, 2.783):
            box((x, y - 0.193, h), (1.505, 0.077, 0.159), oak, 0.023)
            for dx in (-0.415, 0, 0.415):
                tube(
                    [(x + dx, y - 0.302, h), (x + dx, y - 0.576, h), (x + dx, y - 0.635, h + 0.153)],
                    0.032,
                    brass,
                )
                orb((x + dx, y - 0.635, h + 0.153), 0.043, gold)
    else:
        for h in (1.032, 2.332):
            tube([(x + j * 0.654, y - 0.387, h - 0.186 * abs(j)) for j in (-1, 0, 1)], 0.053, oak)
            for j in (-1, 1):
                orb((x + j * 0.654, y - 0.392, h - 0.174), 0.084, brass)
            tube([(x, y - 0.382, h), (x, y - 0.382, h + 0.356)], 0.035, brass)
            tube([(x, y - t, h + 0.356) for t in (0.104, 0.405)], 0.047, metal)
    # Recessed lamps above the empty brackets.
    box((x, y - 0.425, 3.199), (1.483, 0.747, 0.151), bronze, 0.037)
    box((x, y - 0.776, 3.173), (1.342, 0.092, 0.054), honey, 0.014)
    star((x, y - 0.247, 3.562), 0.211, brass, front)
    lamp((x, y - 0.513, 3.047), (1, 0.667, 0.301), 24, 0.742, (x, y - 0.139, 1.022))


def sideboard(x):
    y = 3.506
    box((x, y, 0.687), (2.225, 1.221, 1.374), pine, 0.084)
    for z in (0.126, 1.351):
        box((x, y, z), (2.318, 1.386, 0.143), oak, 0.034)
        box((x, y, z + 0.07), (2.324, 1.393, 0.033), brass, 0.013)
    for i in range(4):
        for j in (-1, 1):
            xx = x + j * 0.506
            z = 0.353 + i * 0.262
            r.panel(xx, y - 0.679, z, 0.951, 0.121, 0.24, 0.042, enamel)
            r.panel(xx, y - 0.731, z, 0.354, 0.056, 0.104, 0.019, gold)
            box((xx, y - 0.796, z), (0.242, 0.116, 0.048), bronze, 0.014)
    return 1.437


def hides():
    x, y = 5.823, 3.676
    z = sideboard(x)
    for i, m in enumerate([leather, oakleaf, cloth, wool, pine]):
        u = x + (i - 2) * 0.401
        h = 1.471 + [0.182, 0.103, 0.347, 0.014, 0.262][i]
        cone((u, y, z + h / 2), 0.191, h, m, n=48)
        cone((u, y, z + h), 0.141, 0.006, case)
        ring((u, y, z + h + 0.016), 0.124, 0.022, m)
        for height in (0.351, 1.116):
            ring((u, y, z + height), 0.188, 0.018, brass)
    box((x, y - 0.659, z + 0.256), (2.289, 0.132, 0.091), brass, 0.015)


def bench():
    x, y = 1.486, 3.308
    for sign in (-1, 1):
        for dy in (-0.534, 0.534):
            xx = x + sign * 2.836
            cone((xx, y + dy, 0.511), 0.108, 1.022, pine, n=8, top=0.136)
            for z, radius, h in [(0.063, 0.167, 0.126), (0.229, 0.126, 0.047), (0.704, 0.151, 0.048)]:
                cone((xx, y + dy, z), radius, h, brass, n=8)
        box((x + sign * 2.838, y, 0.264), (0.093, 1.134, 0.132), metal)
    box((x, y, 0.257), (5.706, 0.132, 0.118), brass)
    box((x, y, 0.894), (5.871, 1.392, 0.254), case, 0.022)
    for j in range(5):
        dx = (j - 2) * 1.124
        box((x + dx, y - 0.714, 0.893), (1.089, 0.075, 0.198), oak, 0.029)
        tube(
            [
                (x + dx - 0.201, y - 0.803, 0.944),
                (x + dx, y - 0.861, 0.848),
                (x + dx + 0.201, y - 0.803, 0.944),
            ],
            0.023,
            brass,
        )
        for k in (-1, 1):
            orb((x + dx + k * 0.201, y - 0.788, 0.944), 0.041, bronze)
    box((x, y, top - 0.066), (6.124, 1.586, 0.132), oak, 0.036)
    box((x, y - 0.793, top - 0.077), (6.007, 0.026, 0.021), gold, 0.008)
    # Scored measuring rule along the front lip.
    for i in range(101):
        h = 0.121 if not i % 5 else 0.054
        box((x + (i - 50) * 0.058, y - 0.761 + h / 2, top + 0.004), (0.014, h, 0.004), brass, 0)
    box((x - 0.118, y + 0.021, top + 0.018), (3.196, 1.146, 0.036), felt, 0.013)
    for sign in (-1, 1):
        box((x - 0.118 + sign * 1.517, y + 0.021, top + 0.039), (0.014, 1.087, 0.003), gold, 0)


def clasp():
    x, y, z = 0.462, 3.175, top + 0.036
    box((x, y, z + 0.031), (1.044, 0.423, 0.062), leather, 0.019)
    for sign in (-1, 1):
        for j in range(17):
            box((x + (j - 8) * 0.057, y + sign * 0.165, z + 0.066), (0.03, 0.012, 0.006), wool, 0.002)
    box((x, y, z + 0.077), (0.401, 0.362, 0.023), d.rug, 0.006)
    box((x, y, z + 0.129), (0.294, 0.299, 0.089), brass, 0.019)
    star((x, y, z + 0.178), 0.12, honey, inner=0.441)
    for u in (-0.174, 0.174):
        cone((x + u, y, z + 0.138), 0.041, 0.311, gold, rot(pi / 2), n=16)


def spring():
    # A spare, with the loose end turned back over a hook.
    x, y, z = 1.641, 3.271, top + 0.047
    cone((x, y, z + 0.033), 0.407, 0.068, metal, n=48)
    ring((x, y, z + 0.064), 0.397, 0.016, gold)
    turns = []
    for j in range(173):
        a = j * 0.147
        radius = 0.033 + 0.00171 * j
        turns.append((x + radius * cos(a), y + radius * sin(a), z + 0.119))
    tube(turns, 0.023, gold)
    ring((x + 0.32, y + 0.068, z + 0.119), 0.036, 0.011, brass)


def single_pin():
    x, y, z = 2.553, 3.106, top + 0.036
    cone((x, y, z + 0.031), 0.214, 0.062, brass)
    orb((x, y, z + 0.079), 0.215, cloth, 0.56, n=32)
    ring((x, y, z + 0.078), 0.208, 0.012, wool)
    tube([(x, y, z + 0.147), (x + 0.163, y - 0.006, z + 0.559)], 0.013, shiny)
    orb((x + 0.163, y - 0.006, z + 0.559), 0.052, honey)


def loupe():
    x, y = -1.236, 3.714
    cone((x, y, top + 0.034), 0.284, 0.068, metal, n=32)
    ring((x, y, top + 0.063), 0.227, 0.017, brass)
    joints = [(x, y, top + 0.068), (x - 0.032, y, 2.451), (x + 0.779, y, 2.705), (x + 1.018, y, 2.328)]
    for off in (-0.045, 0.045):
        tube([(u + off, v, z) for u, v, z in joints], 0.026, brass)
    for point in joints:
        orb(point, 0.084, bronze)
    xx = x + 1.036
    ring((xx, y, 1.939), 0.394, 0.054, brass, front)
    ring((xx, y - 0.027, 1.939), 0.357, 0.023, gold, front)
    verts = [(xx + 0.363 * cos(i * tau / 48), y, 1.939 + 0.363 * sin(i * tau / 48)) for i in range(48)]
    add(verts, [tuple(range(48))], d.crystal)
    ring((xx, y - 0.023, 1.939), 0.281, 0.019, d.sea, front, angle=0.211, span=0.882)
    lamp((xx, y - 0.238, 2.377), (1, 0.903, 0.609), 27, 0.576, (0.554, 3.164, 1.361))


def build():
    r.floorboards(wall, seed=124)
    windows()
    rack(-4.69, True)
    rack(-2.714, False)
    hides()
    bench()
    loupe()
    clasp()
    spring()
    single_pin()
    d.desk_lamp(4.072, 3.582, top, 0.889)
    d.books(3.47, 3.283, top, 3, 1.075)
    for j in (-1, 1):
        z = sideboard(j * 8.749)
        d.pot(j * 8.894, 3.465, z, 1.261, pine)
    for y in (1.866, -3.719):
        for offset, thickness in [(-0.061, 0.019), (0.066, 0.023)]:
            box((0, y + offset, 0.007), (32, thickness, 0.014), brass, 0.005)
        for j in range(-34, 35):
            x = j * 0.454
            box((x, y, 0.008), (0.097, 0.097, 0.012), gold, 0.002, rot(z=pi / 4))
    r.way_out(-1, (-5.294, -1.316), turn_degrees=71, length=10.125, destination="lending")
    lamp((1.171, 1.83, 3.355), (1, 0.711, 0.468), 89, 2.441, (1.546, 3.472, 1.22))


if __name__ == "__main__":
    r.interior("armory", build)
