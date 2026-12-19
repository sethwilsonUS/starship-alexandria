"""Nessa's pantry. The clock belongs to the night shift."""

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
    ink,
    lamp,
    metal,
    oak,
    orb,
    ring,
    rot,
    star,
    teal,
    tube,
    vermilion,
)

wall = 4.924
copper = d.material("Stockpot", "d76b34", 0.649, 0.274, 0, (9, 9, 18))
cream = d.material("Clotted cream", "fadd9d", 0.059, 0.387)
ochre = d.material("Saffron", "bd611f", 0.079, 0.292)
cocoa = d.material("Treacle", "492718", 0.128, 0.296)
carrot = d.material("Carrot", "eb4e02", 0.05, 0.546, 0.04)
broth = d.material("Stock", "eaa939", 0.117, 0.19, 0.171)
batter = d.material("Batter", "e79d41", 0, 0.474, 0, (33, 37, 63))
biscuit = d.material("Toast", "b7571a", 0, 0.489, 0, (29, 35, 48))
chalk = d.material("Range", "336163", 0.112, 0.324)
green = d.material("Chives", "528b35", 0, 0.425, 0.093)
porcelain = r.p.pearl
worktop = 1.162


def kitchen_clock():
    x, y, z = -2.59, wall - 0.23, 3.074
    for off, rad, height, mat in [
        (0, 0.972, 0.262, case),
        (-0.148, 0.922, 0.085, brass),
        (-0.204, 0.863, 0.054, cream),
    ]:
        cone((x, y + off, z), rad, height, mat, front, n=88)
    ring((x, y - 0.225, z), 0.844, 0.024, gold, front)
    ring((x, y - 0.241, z), 0.621, 0.009, copper, front)
    for j in range(60):
        a = j * tau / 60
        sx, sz = sin(a), cos(a)
        if j % 5:
            orb((x + 0.761 * sx, y - 0.247, z + 0.761 * sz), 0.013, ochre, n=8)
        else:
            tube([(x + t * sx, y - 0.252, z + t * sz) for t in (0.657, 0.78)], 0.027, ink)
    # The real time is five to six. Captain Venn got here first.
    for minute, length, width, mat, off in [
        (30 + 5 / 12, 0.432, 0.036, ink, 0.274),
        (5, 0.622, 0.026, teal, 0.301),
    ]:
        a = minute * tau / 60
        tube([(x + t * sin(a), y - off, z + t * cos(a)) for t in (-0.105, length)], width, mat)
    orb((x, y - 0.311, z), 0.073, bronze)
    star((x, y - 0.26, z + 0.333), 0.154, copper, front)
    lamp((x, y - 1.2, z + 0.77), (1.0, 0.764, 0.401), 37, 0.9, (x, y, z))


def tilework():
    r.glass(wall + 0.12, 2.15, posts=range(-14, 15, 4))
    box((0, wall + 0.087, 1.634), (32, 0.168, 3.268), case)
    for j in range(-20, 21):
        x = j * 0.779
        for i in range(3):
            z = 1.218 + i * 0.779
            box((x, wall - 0.051, z), (0.767, 0.089, 0.767), chalk, 0.021)
            if i == 2:
                tube(
                    [
                        (x + u, wall - 0.098, z + v)
                        for u, v in ((-0.348, 0), (0, 0.348), (0.348, 0), (0, -0.348))
                    ],
                    0.008,
                    brass,
                    True,
                )
                star((x, wall - 0.105, z), 0.101, gold, front)
    for z, h, dep, mat in [(3.234, 0.157, 0.258, oak), (3.33, 0.048, 0.31, brass)]:
        box((0, wall - 0.069, z), (32, dep, h), mat)
    for x in [-14, -10, -6, 2, 6, 10, 14]:
        r.pilaster(x, wall - 0.123, 3.346, 10.48)
    for x in (-12, -8, -4, 0, 4, 8, 12):
        arch = [(x + 2 * cos(a * pi / 52), wall - 0.141, 3.36 + 2.111 * sin(a * pi / 52)) for a in range(53)]
        tube(arch, 0.056, metal)
        tube([(u, v - 0.051, w) for u, v, w in arch], 0.018, brass)


def cabinet(x, grille=False, wide=1.703):
    y = 3.522
    box((x, y, 0.547), (wide, 1.471, 1.094), case, 0.032)
    for z, depth, h, mat in [
        (0.048, 1.537, 0.094, bronze),
        (0.999, 1.521, 0.056, brass),
        (1.091, 1.669, 0.142, oak),
    ]:
        box((x, y, z), (wide + 0.006, depth, h), mat, 0.013)
    if grille:
        vent(x)
        return
    r.panel(x, y - 0.781, 0.531, wide - 0.139, 0.045, 0.736, 0.14, ochre)
    r.panel(x, y - 0.81, 0.531, wide - 0.245, 0.03, 0.633, 0.13, cocoa)
    r.panel(x, y - 0.823, 0.531, wide - 0.304, 0.029, 0.582, 0.107, case)
    for sx in (-1, 1):
        tube([(x + sx * 0.237, y - 0.812, 0.65), (x + sx * 0.237, y - 0.929, 0.65)], 0.037, bronze)
    tube([(x - 0.27, y - 0.929, 0.65), (x + 0.27, y - 0.929, 0.65)], 0.032, gold)


def pot():
    x, y, z = -0.221, 3.186, worktop
    # Lip level stays just above the soup, leaving the carrots visible even on a narrow screen.
    cone((x, y, z + 0.257), 0.528, 0.514, copper, n=64, top=0.694)
    for h, rad, t, mat in [
        (0.032, 0.551, 0.03, bronze),
        (0.084, 0.564, 0.011, gold),
        (0.425, 0.679, 0.011, brass),
        (0.519, 0.69, 0.031, gold),
    ]:
        ring((x, y, z + h), rad, t, mat)
    for s in (-1, 1):
        tube(
            [
                (x + s * (0.641 + 0.28 * sin(j * pi / 24)), y + 0.235 * cos(j * pi / 24), z + 0.413)
                for j in range(25)
            ],
            0.046,
            brass,
        )
    cone((x, y, z + 0.516), 0.66, 0.013, broth, n=64)
    for j, (u, v) in enumerate(
        [(-0.328, -0.179), (0.079, -0.349), (0.398, -0.072), (0.228, 0.301), (-0.241, 0.311), (-0.021, 0.018)]
    ):
        shape = []
        for i in range(10):
            a = i * tau / 10 + j * 0.966
            radius = 0.147 if not i % 2 else 0.069
            shape.append((x + u + radius * cos(a), y + v + radius * sin(a), z + 0.551))
        low = [(a, b, c - 0.038) for a, b, c in shape]
        add(
            low + shape,
            [tuple(range(10, 20)), tuple(reversed(range(10)))]
            + [(i, (i + 1) % 10, (i + 1) % 10 + 10, i + 10) for i in range(10)],
            carrot,
            0.004,
        )
    for j in range(11):
        a = j * 2.401
        l = [0.512, 0.417, 0.241, 0.555][j % 4]
        box((x + l * cos(a), y + l * sin(a), z + 0.531), (0.094, 0.041, 0.017), green, 0.005, rot(z=2 * a))
    for dx in (-0.24, 0.259):
        tube(
            [(x + dx + 0.045 * sin(j * 6.283 / 18), y + 0.053, z + 0.65 + j * 0.023) for j in range(20)],
            0.012,
            d.ivory,
        )
    lamp((x, y - 0.375, z + 1.284), (1, 0.857, 0.641), 14, 0.838, (x, y, z + 0.53))


def pancake():
    x, y, z = -4.458, 3.34, worktop
    box((x, y, z + 0.042), (1.779, 1.184, 0.084), metal, 0.041)
    box((x, y, z + 0.093), (1.682, 1.086, 0.026), ink, 0.01)
    for j in range(3):
        box(
            (x, y, z + 0.108 + j * 0.003),
            (1.484 - j * 0.108, 0.855 - j * 0.091, 0.004),
            metal if j % 2 == 0 else ink,
            0,
        )
    for s in (-1, 1):
        box((x + s * 0.931, y, z + 0.094), (0.13, 0.355, 0.059), brass, 0.019)
    # Two rings of batter turn up at the edge of the pan.
    prev = []
    for k in range(2):
        verts = []
        for j in range(8):
            t = (j + 1) / 8
            for i in range(64):
                a = i * tau / 64
                rad = (0.465 + 0.014 * sin(5 * a) + 0.011 * cos(7 * a)) * t
                curl = t**7 * (0.069 + 0.054 * cos(3 * a + 0.74))
                verts.append((x + 0.834 * rad * cos(a), y + rad * sin(a), z + 0.123 + curl + 0.059 * k))
        faces = [tuple(range(64))]
        for j in range(7):
            for i in range(64):
                p = j * 64 + i
                q = j * 64 + (i + 1) % 64
                faces.append((p, p + 64, q + 64, q))
        add(verts, faces, batter if k else biscuit, 0, True)
        if k:
            add(prev + verts[-64:], [(i, (i + 1) % 64, (i + 1) % 64 + 64, 64 + i) for i in range(64)], cream)
        prev = verts[-64:]
    cone((x, y, z + 0.184), 0.188, 0.012, biscuit)
    box((x - 0.02, y, z + 0.22), (0.178, 0.159, 0.057), cream, 0.016, rot(z=0.42))


def hanging_pans():
    y = wall - 0.391
    for x in (-1.17, 1.478):
        tube([(x, y, 3.102), (x, wall, 3.102)], 0.036, brass)
        orb((x, y, 3.102), 0.065, gold)
    tube([(x, y, 3.102) for x in (-1.17, 1.478)], 0.037, brass)
    for x, rad in [(-0.826, 0.331), (0.025, 0.396), (0.892, 0.354)]:
        z = 2.097
        ring((x, y, 3.084), 0.077, 0.016, brass, rot(0, pi / 2))
        box((x, y - 0.072, (3 + z) / 2), (0.109, 0.083, 3 - z), copper, 0.031)
        cone((x, y - 0.08, z), rad, 0.161, copper, front)
        cone((x, y - 0.153, z), rad * 0.733, 0.055, bronze, front)
        ring((x, y - 0.183, z), rad * 0.569, 0.009, brass, front)
        ring((x, y - 0.137, z), rad, 0.025, gold, front)
    lamp((0.11, y - 1.42, 3.241), (1, 0.621, 0.345), 41, 0.92, (0, y, 2.2))


def shelf(x, level, width):
    box((x, wall - 0.421, level), (width, 0.742, 0.092), case, 0.016)
    box((x, wall - 0.79, level), (width + 0.023, 0.065, 0.071), brass, 0.018)
    for j in (-1, 1):
        s = x + j * width * 0.344
        tube([(s, wall - 0.113, level - 0.41), (s, wall - 0.708, level)], 0.038, brass)


def jars():
    for x, count in [(4.033, 5), (-6.203, 3), (8.194, 6)]:
        shelf(x, 2.238, count * 0.52 + 0.231)
        for j in range(count):
            u = x + (j - (count - 1) / 2) * 0.524
            y = wall - 0.46
            h = [0.397, 0.611, 0.509][j % 3]
            mat = [cream, ochre, teal, vermilion][j % 4]
            cone((u, y, 2.284 + h / 2), 0.201, h, mat, n=24)
            cone((u, y, 2.306 + h), 0.216, 0.063, brass, n=24)
            orb((u, y, 2.348 + h), 0.058, copper)
            star((u, y - 0.206, 2.296 + h / 2), 0.112, ink if not j % 4 else gold, front, inner=0.49)


def vent(x):
    y, z = 2.705, 0.529
    r.panel(x, y - 0.05, z, 1.438, 0.086, 0.844, 0.17, brass)
    r.panel(x, y - 0.072, z, 1.337, 0.039, 0.741, 0.159, ink)
    for j in range(5):
        box((x, y - 0.125, z + (j - 2) * 0.133), (1.206, 0.123, 0.051), metal, 0.022)
    for u in (-0.593, 0.593):
        for v in (-0.309, 0.309):
            orb((x + u, y - 0.132, z + v), 0.034, gold)


def ladder():
    x = -6.478
    for s in (-1, 1):
        u = x + s * 0.539
        for t in (-1, 1):
            tube([(u, 1.811 + t * 0.821, 0.026), (u, 1.811 + t * 0.037, 2.143)], 0.067, oak)
            cone((u, 1.811 + t * 0.819, 0.041), 0.089, 0.082, bronze)
            orb((u, 1.811 + t * 0.031, 2.109), 0.088, brass)
    for j in range(1, 6):
        box((x, 0.984 + j * 0.157, j * 0.425), (1.166, 0.283 if j < 5 else 0.57, 0.078), oak, 0.021)


def tools():
    # Dad's cutter has the same points as the carrots in the soup.
    x, y, z = -1.692, 3.182, worktop
    for j in range(4):
        shape = []
        for i in range(10):
            a = i * tau / 10
            radius = 0.153 if not i % 2 else 0.075
            shape.append((x + radius * cos(a), y + radius * sin(a), z + 0.016 + j * 0.03))
        tube(shape, 0.017, gold if j == 3 else metal, True)
    for j in range(4):
        cone((x + 0.19 - 0.137 * j, y + 0.41 - 0.063 * j, z + 0.03), 0.098, 0.059, carrot)
    # Red returned a receipt for his edible gasket.
    x, y = 4.891, 3.271
    box((x, y, z + 0.01), (0.542, 0.843, 0.02), d.paper, 0.006)
    ring((x, y + 0.179, z + 0.023), 0.137, 0.014, vermilion)
    for j in range(4):
        box(
            (x - 0.031 * (j == 3), y - 0.063 - j * 0.068, z + 0.023),
            (0.362 - 0.062 * (j == 3), 0.012, 0.004),
            cocoa,
            0,
        )
    box((x + 0.475, y, z + 0.047), (0.067, 0.769, 0.079), teal, 0.008, rot(z=-0.394))


def build():
    r.floorboards(wall)
    tilework()
    kitchen_clock()
    hanging_pans()
    jars()
    for j in range(-4, 5):
        cabinet(0.141 + j * 1.708, grille=j == 2)
    pot()
    pancake()
    for j in range(6):
        z = worktop + 0.044 + j * 0.084
        cone((1.824, 3.427, z), 0.281, 0.081, porcelain, n=36, top=0.379)
        ring((1.824, 3.427, z + 0.043), 0.367, 0.014, teal)
    d.pot(3.262, 3.529, worktop, 0.968, teal)
    d.pot(-7.149, 3.461, worktop, 1.074, teal)
    tools()
    ladder()
    for y in (1.997, -3.681):
        box((0, y, 0.009), (32, 0.027, 0.015), brass, 0.004)
        for i in range(-28, 29):
            star((i * 0.529, y, 0.018), 0.067, gold, inner=0.506)
    r.way_out(1, (5.294, -1.316), turn_degrees=71, length=10.125, destination="lending")
    lamp((1.146, 1.49, 3.355), (1, 0.7, 0.478), 108, 2.162, (0, 3.462, 1.22))
    lamp((-4.296, 2.152, 2.719), (1, 0.779, 0.566), 44, 1.591, (-4.52, 3.357, 1.24))


if __name__ == "__main__":
    r.interior("pantry", build)
