"""Red's workshop and the book cart with a switchable squeak."""

import argparse
import sys
from math import cos, sin, tau
from pathlib import Path

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
bootstrap = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
bootstrap.add_argument("--inputs", type=Path, default=Path(__file__).resolve().parent)
sys.path.insert(0, str(bootstrap.parse_known_args(argv)[0].inputs))
import rooms as r
from rooms import d
from deck import (
    box,
    brass,
    bronze,
    case,
    cone,
    front,
    gold,
    lamp,
    metal,
    orb,
    ring,
    rot,
    teal,
    tube,
    vermilion,
)

wall = 4.661
oxide = d.material("Red ochre", "a53c27", 0.398, 0.374, 0, (15, 19, 42))
steel = d.material("Cast iron", "344053", 0.649, 0.316, 0, (22, 11, 16))
silver = d.material("Stainless steel", "a0b0b9", 0.759, 0.206)
tyre = d.material("Silent rubber", "161928", 0, 0.636)
brake = d.material("Emergency stop", "df2314", 0.19, 0.248, 0.208)
light = d.material("Signal", "83e6fc", 0.083, 0.235, 1.6)
cart_blue = d.material("Cart", "1e7287", 0.395, 0.296)
pale = d.material("Porcelain", "ffe9ba", 0.135, 0.334, 0.22)
dark = d.material("Parts box", "102536", 0.268, 0.353)
cat = d.material("Paw", "2a1b28", 0.091, 0.364)
paper = d.material("Blue print", "245798", 0, 0.611)


def pipe(coords, rad, mat):
    tube(coords, rad, mat)
    for pt in coords[1:-1]:
        orb(pt, rad * 1.086, mat, n=16)


def service_wall():
    r.glass(wall + 0.094, 2.605, posts=range(-15, 16, 3))
    box((0, wall + 0.076, 1.613), (32, 0.17, 3.226), dark, 0.005)
    for j in range(-10, 11):
        x = j * 1.523
        for i in range(2):
            z = 0.874 + i * 1.518
            r.panel(x, wall - 0.106, z, 1.462, 0.124, 1.455, 0.081, steel)
            for s in (-1, 1):
                for t in (-1, 1):
                    cone((x + 0.646 * s, wall - 0.128, z + 0.646 * t), 0.043, 0.06, brass, front, n=6)
    for height, depth, h, mat in [
        (0.124, 0.41, 0.238, oxide),
        (0.257, 0.417, 0.043, brass),
        (3.164, 0.398, 0.205, oxide),
        (3.291, 0.413, 0.049, brass),
    ]:
        box((0, wall - 0.076, height), (32, depth, h), mat, 0.023)
    for x in range(-15, 16, 3):
        r.pilaster(x, wall - 0.088, 3.314, 10.456)
        for s in (-1, 1):
            tube([(x, wall - 0.142, 3.344), (x + s * 1.50, wall - 0.142, 5.042)], 0.054, metal)
            tube([(x, wall - 0.202, 3.368), (x + s * 1.50, wall - 0.202, 5.066)], 0.019, brass)
    for x in [-9, -7, 0.17, 5.636, 7.704, 9.293]:
        for j, radius in enumerate([0.113, 0.078]):
            u = x + j * 0.287
            pipe(
                [
                    (u, wall - 0.376, 0),
                    (u, wall - 0.376, 3.984),
                    (u + 0.168, wall - 0.376, 4.162),
                    (u + 0.866, wall - 0.376, 4.162),
                    (u + 1.035, wall - 0.376, 4.348),
                    (u + 1.035, wall - 0.376, 10.426),
                ],
                radius,
                brass if j else oxide,
            )
            for z in (0.39, 1.492, 2.873):
                cone((u, wall - 0.376, z), radius + 0.041, 0.114, bronze, n=16)
                cone((u, wall - 0.376, z + 0.053), radius + 0.051, 0.036, gold, n=16)
    for x in [-4.449, 3.203]:
        z = 3.443
        box((x, wall - 0.389, z), (2.746, 0.563, 0.251), steel, 0.061)
        box((x, wall - 0.599, z - 0.062), (2.411, 0.192, 0.131), light, 0.06)
        lamp((x, wall - 0.722, z - 0.181), (0.401, 0.728, 1), 49, 1.459, (x, wall - 1.272, 0.021))


def pinion(x, y, z, size, teeth, mat):
    cone((x, y + 0.093, z), size * 0.133, 0.22, bronze, front, n=12)
    cone((x, y, z), size * 0.894, size * 0.22, mat, front, n=64)
    for i in range(teeth):
        a = i * tau / teeth
        box(
            (x + size * 0.915 * cos(a), y, z + size * 0.915 * sin(a)),
            (size * 0.196, size * 0.225, size * 2.647 / teeth),
            mat,
            0.012,
            rot(y=-a),
        )
    cone((x, y - size * 0.114, z), size * 0.703, 0.021, dark, front, n=48)
    for i in range(5):
        a = i * tau / 5
        box(
            (x + size * 0.397 * cos(a), y - size * 0.134, z + size * 0.397 * sin(a)),
            (size * 0.69, 0.042, size * 0.099),
            mat,
            0.012,
            rot(y=-a),
        )
    cone((x, y - size * 0.177, z), size * 0.243, 0.105, mat, front, n=24)
    cone((x, y - size * 0.211, z), size * 0.103, 0.096, bronze, front, n=6)


def instrument(x, y, z, size, angle):
    cone((x, y + 0.119, z), size * 0.773, 0.161, metal, front, n=24)
    cone((x, y, z), size, 0.175, brass, front, n=48)
    cone((x, y - 0.097, z), size * 0.889, 0.04, pale, front, n=48)
    ring((x, y - 0.114, z), size * 0.749, 0.019, brake, front, angle=0.261, span=0.64)
    for i in range(11):
        a = 0.32 + i * 0.25
        tube([(x + t * size * cos(a), y - 0.131, z + t * size * sin(a)) for t in (0.571, 0.712)], 0.012, metal)
    tube(
        [(x + t * size * cos(angle), y - 0.146, z + t * size * sin(angle)) for t in (-0.132, 0.653)],
        0.023,
        tyre,
    )
    orb((x, y - 0.137, z), 0.049, bronze)


def console():
    x, y = -3.249, 3.28
    r.panel(x, wall - 0.237, 1.984, 4.84, 0.133, 1.992, 0.236, oxide)
    r.panel(x, wall - 0.276, 1.984, 4.661, 0.051, 1.845, 0.184, dark)
    for j in range(21):
        for i in range(8):
            orb((x + (j - 10) * 0.211, wall - 0.279, 1.262 + i * 0.202), 0.025, steel, n=6)
    pinion(x - 0.709, wall - 0.391, 2.163, 0.71, 16, brass)
    pinion(x + 0.284, wall - 0.401, 1.844, 0.409, 10, silver)
    pinion(x + 0.477, wall - 0.408, 2.524, 0.344, 9, oxide)
    instrument(x + 1.502, wall - 0.407, 2.177, 0.589, 1.119)
    instrument(x - 1.841, wall - 0.379, 2.171, 0.322, 2.138)
    box((x, y, 0.436), (4.644, 1.192, 0.872), metal, 0.041)
    box((x, y, 0.078), (4.722, 1.199, 0.156), dark, 0.027)
    for j in range(-2, 3):
        u = x + j * 0.908
        r.panel(u, y - 0.632, 0.533, 0.821, 0.083, 0.682, 0.055, oxide)
        for i in range(2):
            r.panel(u, y - 0.662, 0.366 + i * 0.342, 0.767, 0.061, 0.271, 0.047, steel)
            box((u, y - 0.711, 0.378 + i * 0.342), (0.336, 0.093, 0.073), silver, 0.014)
    box((x, y, 0.971), (4.858, 1.476, 0.198), case, 0.047)
    for height, h, mat in [(1.057, 0.056, brass), (1.091, 0.052, metal)]:
        box((x, y, height), (4.873, 1.498, h), mat, 0.015)
    schematic(x + 0.103, y - 0.063, 1.117)
    for u in (x - 1.906, x + 1.336, x + 1.991):
        cone((u, y, 1.222), 0.205, 0.21, brass, n=16)
        ring((u, y, 1.303), 0.202, 0.015, gold)
        for j in range(6):
            a = j * tau / 6
            cone((u + 0.127 * cos(a), y + 0.127 * sin(a), 1.392), 0.047, 0.131, silver, n=6)
    d.desk_lamp(x - 1.52, y + 0.259, 1.117, 0.715)
    lamp((x, y - 1.523, 2.442), (1, 0.715, 0.425), 94, 2.414, (x, wall, 1.216))


def schematic(x, y, z):
    # The tray is small enough for Red to reach from the maintenance duct.
    box((x, y, z + 0.013), (1.753, 0.92, 0.026), paper, 0.009)
    for j in (-1, 1):
        ring((x + 0.422 * j, y, z + 0.032), 0.261, 0.014, pale)
        ring((x + 0.422 * j, y, z + 0.033), 0.174, 0.009, light)
        box((x + 0.811 * j, y, z + 0.036), (0.021, 0.827, 0.008), pale, 0)
        orb((x + 0.741 * j, y - 0.321, z + 0.046), 0.034, brass)
    box((x, y, z + 0.033), (1.40, 0.034, 0.009), pale, 0)


def grille(x):
    y = wall - 0.571
    r.panel(x, y, 1.131, 2.23, 0.572, 2.262, 0.224, oxide)
    r.panel(x, y - 0.057, 1.152, 2.021, 0.112, 2.026, 0.16, dark)
    for i in range(6):
        box((x, y - 0.123, 0.412 + i * 0.293), (1.892, 0.224, 0.069), metal, 0.026)
        box((x, y - 0.242, 0.413 + i * 0.293), (1.876, 0.017, 0.022), silver, 0.007)
    for s in (-1, 1):
        for t in (-1, 1):
            cone((x + s * 0.971, y - 0.095, 1.145 + t * 0.947), 0.057, 0.091, brass, front, n=6)
    # Someone is listening for the squeak. Four toes match the switch.
    tube(
        [(x + 0.472, y - 0.081, 1.148), (x + 0.383, y - 0.438, 1.148), (x + 0.336, y - 0.558, 1.069)],
        0.103,
        tyre,
    )
    orb((x + 0.328, y - 0.558, 1.063), 0.174, pale, 0.952)
    orb((x + 0.327, y - 0.723, 1.126), 0.076, vermilion, 0.799)
    for i in (-1.5, -0.5, 0.5, 1.5):
        t = (x + 0.33 + i * 0.082, y - 0.61, 0.944 + 0.035 * abs(i))
        orb(t, 0.068, pale, 1.189)
        orb((t[0], t[1] - 0.06, t[2] + 0.011), 0.035, vermilion, 1.11)
    lamp((x + 0.24, y - 0.939, 1.426), (1, 0.603, 0.342), 1.5, 0.471, (x + 0.421, y - 0.242, 1.059))


def caster(x, y, raised):
    base = 0.171 if raised else 0
    z = base + 0.211
    cone((x, y, z), 0.211, 0.133, tyre, front, n=48)
    for offset, radius, mat in [(0.073, 0.141, silver), (0.114, 0.073, brass), (0.136, 0.041, dark)]:
        cone((x, y - offset, z), radius, 0.064, mat, front, n=24)
    box((x, y + 0.079, (0.544 + z) / 2), (0.098, 0.106, 0.544 - z), brass, 0.017)
    tube([(x - 0.145, y, z), (x + 0.145, y, z)], 0.011, metal)


def paw_switch(x, y, z):
    # A dark paw pad with four round toes. The lever is within reach of a pincer.
    r.panel(x, y, z, 0.584, 0.136, 0.482, 0.085, brass)
    r.panel(x, y - 0.016, z, 0.537, 0.05, 0.429, 0.062, pale)
    for dx, dz in [(-0.142, 0.026), (-0.049, 0.109), (0.049, 0.109), (0.142, 0.026)]:
        orb((x + dx, y - 0.048, z + dz), 0.046, cat, 1.113)
    for dx, dz, rad in [(-0.058, -0.074, 0.056), (0.058, -0.074, 0.056), (0, -0.049, 0.079)]:
        orb((x + dx, y - 0.051, z + dz), rad, cat)
    r.panel(x + 0.433, y, z, 0.276, 0.106, 0.461, 0.061, brass)
    r.panel(x + 0.433, y - 0.042, z, 0.201, 0.063, 0.353, 0.05, tyre)
    tube([(x + 0.433, y - 0.059, z - 0.044), (x + 0.453, y - 0.243, z + 0.102)], 0.039, silver)
    orb((x + 0.453, y - 0.251, z + 0.095), 0.076, brake)


def cart():
    x, y = 2.592, 2.764
    for s in (-1, 1):
        for t in (-1, 1):
            caster(x + 1.057 * s, y + t * 0.444, s == -1 and t == -1)
        for t in (-1, 1):
            cone((x + 1.239 * s, y + t * 0.476, 1.269), 0.062, 1.48, brass, n=16)
            orb((x + 1.239 * s, y + t * 0.476, 2.009), 0.065, gold)
        tube([(x + 1.239 * s, y + u * 0.468, 2.009) for u in (-1, 1)], 0.062, brass)
    for z in (0.609, 1.574):
        box((x, y, z), (2.598, 1.075, 0.159), cart_blue, 0.038)
        box((x, y - 0.531, z - 0.047), (2.58, 0.046, 0.028), brass, 0.007)
        for sign in (-1, 1):
            box((x + sign * 1.236, y, z + 0.199), (0.111, 1.044, 0.37), cart_blue, 0.027)
        box((x, y + 0.487, z + 0.217), (2.482, 0.084, 0.326), cart_blue, 0.012)
    # A screw jack bears the weight while one rubber wheel hangs clear.
    u = x - 0.716
    box((u, y - 0.066, 0.034), (0.471, 0.614, 0.068), dark, 0.019)
    cone((u, y - 0.066, 0.183), 0.16, 0.244, oxide, n=12)
    cone((u, y - 0.066, 0.39), 0.079, 0.279, silver, n=12)
    cone((u, y - 0.066, 0.498), 0.15, 0.065, brass, n=12)
    for j in range(7):
        ring((u, y - 0.066, 0.291 + j * 0.021), 0.08, 0.007, bronze, n=12)
    paw_switch(x - 0.25, y - 0.671, 0.486)
    for i in range(13):
        u = x - 1.067 + i * 0.178
        h = [0.669, 0.603, 0.776, 0.721, 0.578, 0.656][i % 6]
        mat = [d.velvet, teal, case, oxide, metal, d.navy][i % 6]
        box((u, y, 0.689 + h / 2), (0.159, 0.652, h), mat, 0.019)
        for offset in (0.097, 0.151, h - 0.079):
            box((u, y - 0.331, 0.689 + offset), (0.14, 0.019, 0.019), gold, 0.006)
    d.books(x - 0.654, y, 1.654, 3, 1.308)
    d.books(x + 0.331, y - 0.032, 1.654, 2, 1.372)
    lamp((x - 0.292, y - 1.787, 1.644), (1, 0.849, 0.594), 33, 0.843, (x, y, 0.596))


def build():
    r.floorboards(wall, seed=32)
    service_wall()
    console()
    grille(-7.18)
    cart()
    r.way_out(1, (5.211, -2.294), turn_degrees=71, length=10.125, destination="lending")
    for y in (1.931, -3.639):
        box((0, y, 0.006), (32, 0.184, 0.012), steel, 0.004)
        for j in range(-37, 38):
            box((j * 0.423, y, 0.013), (0.218, 0.102, 0.003), brass, 0, rot(z=0.367))
    lamp((2.478, 1.634, 3.671), (0.533, 0.778, 1), 128, 1.603, (2.392, 2.646, 0.813))


if __name__ == "__main__":
    r.interior("workshop", build)
