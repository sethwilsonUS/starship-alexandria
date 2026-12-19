"""The glass passage. Render with the archive's camera, materials and phase clock."""

import json
import random
import argparse
import sys
from math import cos, pi, radians, sin, sqrt, tau
from pathlib import Path

from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
bootstrap = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
bootstrap.add_argument("--inputs", type=Path, default=Path(__file__).resolve().parent)
sys.path.insert(0, str(bootstrap.parse_known_args(argv)[0].inputs))

import deck as d
from deck import (
    add,
    arc,
    box,
    brass,
    bronze,
    cone,
    crystal,
    front,
    gold,
    honey,
    ink,
    ivory,
    lamp,
    lemon,
    metal,
    navy,
    orb,
    pane,
    ring,
    rot,
    rug,
    sea,
    slate,
    star,
    teal,
    tube,
)

# Keep the loge for both sets. The glass passage needs the phase clock
# and Earth lights. The fleet uses its own independent studio lighting.
studio = d.args.passes == ["fleet"]
for name, layer in list(d.layers.items()):
    if not studio:
        if name == "Reflected sun":
            continue
        for obj in layer.objects:
            if obj.type == "LIGHT" and obj.data in d.earth_lights and obj.name not in d.scene.collection.objects:
                d.scene.collection.objects.link(obj)
    d.scene.collection.children.unlink(layer)
    del d.layers[name]

rng = random.Random(3660)
width = 14.72
wall = 1.914
blue_enamel = d.material("Ultramarine enamel", "12354b", 0.38, 0.254)
copper = d.material("Hatch", "aa5f35", 0.56, 0.28, 0.07)
pearl = d.material("Porcelain", "ebd99e", 0.12, 0.31, 0.4)


def decking():
    # A transverse stretch of the archive's floor, seam by seam.
    box((0, -3.1, -0.193), (width * 2, 10.2, 0.164), ink, 0)
    for row in range(27):
        y = wall - 0.19 - row * 0.38
        for col in range(-5, 6):
            x = col * 3.72 + (row % 3 - 1) * 1.24
            left, right = max(-width, x - 1.855), min(width, x + 1.855)
            if right - left > 0.01:
                box(((left + right) / 2, y, -0.056), (right - left, 0.373, 0.112), rng.choice(d.floor), 0.006)
    # A narrow runner across the gallery. Repeated brass tacks hold the
    # embroidered edges in place and the middle stays quiet under the feet.
    box((0, -0.935, 0.014), (width * 2, 1.902, 0.026), rug, 0.007)
    for side in (-1, 1):
        for edge, size in [(0.74, 0.01), (0.79, 0.016), (0.923, 0.018), (2.464, 0.032)]:
            y = -0.935 + side * edge
            box((0, y, 0.03 if edge < 1 else 0.004), (width * 2, size, 0.006), brass, 0)
        for j in range(-25, 26):
            x = j * 0.48
            y = -0.935 + side * 0.853
            star((x, y, 0.031), 0.068, gold, inner=0.34)
            box((x + 0.24, y, 0.031), (0.274, 0.011, 0.002), gold, 0)
        # The doors have the same three chevrons as the archive mouth.
        for j in range(3):
            x = side * (4.97 - j * 0.206)
            tube([(x - side * abs(t) * 0.83, -0.934 + t, 0.038) for t in (-0.285, 0, 0.285)], 0.019, honey)
    # The window stop has its own small brass star sight, distinct from a pad.
    for side in (-1, 1):
        box((side * 0.488, 0.883, 0.01), (0.639, 0.025, 0.015), brass, 0)
        tube(
            [(side * 0.76, 0.876, 0.018), (side * 0.87, 0.937, 0.018), (side * 0.87, 1.446, 0.018)], 0.014, gold
        )
        for x in (0.241, 0.582):
            star((side * x, 0.888, 0.02), 0.068, gold)
    star((0, 0.883, 0.018), 0.196, honey)
    star((0, 0.883, 0.019), 0.14, gold, tilt=pi / 4)


def observation_rail():
    # This enamel strip is the backdrop for the turning object at eye level.
    for z, y, thick, h, mat in [
        (0.61, wall, 0.234, 1.22, metal),
        (0.129, wall - 0.018, 0.316, 0.214, ink),
        (0.222, wall - 0.059, 0.296, 0.052, brass),
        (1.106, wall - 0.068, 0.245, 0.069, brass),
        (1.174, wall - 0.076, 0.314, 0.112, d.case),
        (1.254, wall - 0.066, 0.341, 0.063, brass),
        (1.292, wall - 0.076, 0.272, 0.02, gold),
    ]:
        box((0, y, z), (width * 2, thick, h), mat, 0.008)
    for i in range(-5, 6):
        x = i * 2.94
        box((x, wall - 0.127, 0.671), (2.871, 0.032, 0.765), blue_enamel, 0.009)
        for side in (-1, 1):
            box((x + side * 1.399, wall - 0.184, 0.665), (0.033, 0.091, 0.748), brass, 0.008)
            if not i:
                continue
            coords = []
            for k in range(81):
                a = k / 80
                coords.append((x + side * (0.165 + 1.116 * a), wall - 0.156, 0.652 + 0.236 * sin(a * pi * 2)))
            tube(coords, 0.012, gold)
        if i:
            star((x, wall - 0.168, 0.657), 0.241, brass, front)
            orb((x, wall - 0.181, 0.657), 0.057, honey)
    # One uninterrupted sheet of glass with a dark return at each join.
    add(
        [(x, wall, z) for x, z in [(-width, 1.297), (width, 1.297), (width, 9.52), (-width, 9.52)]],
        [(0, 1, 2, 3)],
        pane,
    )
    for x in (-11.7, -7.8, -3.9, 3.9, 7.8, 11.7):
        box((x, wall - 0.07, 5.312), (0.156, 0.187, 8.01), metal, 0.021)
        for dx in (-0.082, 0.082):
            box((x + dx, wall - 0.167, 5.312), (0.028, 0.042, 8.01), brass, 0.009)
        for z, r, h, mat, t in [
            (1.377, 0.274, 0.155, bronze, 0.238),
            (1.47, 0.235, 0.043, gold, 0.235),
            (1.624, 0.215, 0.287, metal, 0.187),
            (1.814, 0.174, 0.151, brass, 0.086),
        ]:
            cone((x, wall - 0.116, z), r, h, mat, n=12, top=t)


def canopy():
    # The barrel of the walkway runs left to right. Only its front edge is
    # absent, as on the other open sets. A brass spine ties the ribs together.
    for x in (-11.7, -7.8, -3.9, 3.9, 7.8, 11.7):
        for dx, r, radius, mat in [
            (0, 3.595, 0.108, metal),
            (-0.092, 3.531, 0.029, brass),
            (0.092, 3.531, 0.029, brass),
            (0, 3.482, 0.013, arc),
        ]:
            ring((x + dx, -1.754, 5.478), r, radius, mat, rot(0, pi / 2), 92, angle=pi / 2, span=pi / 2)
    box((0, -1.754, 9.057), (width * 2, 0.361, 0.3), metal, 0.05)
    box((0, -1.794, 8.87), (width * 2, 0.156, 0.104), brass, 0.028)
    # Across the upper window, two shallow arcs meet the side posts.
    for radius, thick, mat in [(4.045, 0.094, metal), (3.953, 0.047, brass), (3.831, 0.018, brass)]:
        arc_top = [
            (radius * cos(a), wall - 0.212, 2.995 + 0.719 * radius * sin(a))
            for a in (pi * k / 100 for k in range(101))
        ]
        tube(arc_top, thick, mat)
    # A remembered sequence of lunar phases, cut into a brass strip over the sight.
    for i in range(-4, 5):
        x = i * 0.434
        z = 5.644 - 0.11 * x * x
        ring((x, wall - 0.247, z), 0.111, 0.015, brass, front, 34)
        tube([(x, wall - 0.247, z + 0.107), (x, wall - 0.223, z + 0.227)], 0.013, brass)
        cone((x, wall - 0.25, z), 0.104, 0.032, metal, front)
        # Draw each illuminated portion as two curved edges meeting at the horns.
        phase = abs(i) / 4.0
        for k in range(32):
            vertices = []
            for j, f in ((k, 1), (k + 1, 1), (k + 1, 2 * phase - 1), (k, 2 * phase - 1)):
                u = j / 16 - 1
                span = f * 0.095 * sqrt(max(0, 1 - u * u))
                vertices.append((x + (span if i > 0 else -span), wall - 0.274, z + 0.095 * u))
            if phase < 1.0:
                add(vertices, [(0, 1, 2, 3)], lemon if i == 0 else honey)
        if i < 4:
            star((x + 0.217, wall - 0.245, 5.644 - 0.11 * (x + 0.217) ** 2), 0.048, honey, front)
    for side in (-1, 1):
        # Each suspension bracket is shaped like a curled fern.
        box((3.926 * side, wall - 0.195, 2.982), (0.341, 0.254, 0.094), brass, 0.013)
        x = side * 3.605
        for sign in (-1, 1):
            path = []
            for i in range(73):
                a = 1.34 * pi * i / 72
                r = 0.243 - i * 0.0023
                path.append((x + sign * (0.243 - r * cos(a)), 1.178, 4.774 + r * sin(a)))
            tube(path, 0.022, gold)
            orb(path[-1], 0.045, honey)
        d.fixture(x, 1.179, 3.816)
        lamp((x, -0.216, 3.857), (1, 0.59, 0.245), 32, 0.7, (x, 1.235, 3.7))


def crest(point, face, side):
    # The book and star sit over the lending route. Stack spines and a
    # clockwork bird distinguish the way back even without the colour cues.
    center = point(0, -0.316, 3.231)
    cone(center, 0.429, 0.147, teal if side < 0 else navy, face, 64)
    ring(point(0, -0.398, 3.231), 0.418, 0.047, brass, face)
    ring(point(0, -0.415, 3.231), 0.382, 0.008, honey, face)
    if side < 0:
        star(point(0, -0.415, 3.384), 0.151, honey, face)
        for sign in (-1, 1):
            coords = [
                point(sign * x, -0.417, z)
                for x, z in [
                    (0, 3.151),
                    (0.101, 3.243),
                    (0.269, 3.267),
                    (0.269, 3.054),
                    (0.135, 3.041),
                    (0, 2.959),
                ]
            ]
            add(coords, [tuple(range(6))], pearl)
            tube(coords, 0.012, gold, True)
    else:
        for i in range(3):
            z = 3.025 + i * 0.058
            tube(
                [point(-0.164 + i * 0.017, -0.415, z), point(0.157 + i * 0.024, -0.415, z)],
                0.024,
                pearl if i != 1 else honey,
            )
        orb(point(0.041, -0.43, 3.27), 0.118, gold, 0.892, 24)
        orb(point(0.129, -0.437, 3.387), 0.083, pearl, 1.05, 20)
        orb(point(0.131, -0.509, 3.406), 0.023, ink)
        add(
            [point(x, -0.459, z) for x, z in [(0.192, 3.402), (0.286, 3.363), (0.19, 3.355)]],
            [(0, 1, 2)],
            honey,
        )
        for i in range(3):
            tube([point(-0.029, -0.424, 3.259), point(-0.208, -0.424, 3.381 - i * 0.046)], 0.017, gold)
        for x in (-0.019, 0.089):
            tube([point(x, -0.438, 3.226), point(x - 0.016, -0.438, 3.151)], 0.012, gold)


def doorway(side):
    turn = rot(z=-side * radians(60))
    base = Vector((side * 6.147, 0, 0))

    def p(x, y, z):
        return base + turn @ Vector((x, y, z))

    def arch(r, y):
        coords = [p(r, y, 0)]
        for i in range(65):
            angle = pi * i / 64
            coords.append(p(r * cos(angle), y, 1.964 + r * sin(angle)))
        return coords + [p(-r, y, 0)]

    face = turn @ front
    # A double door with a luminous seam and a pair of portholes.
    outline = arch(1.16, 0.119)
    add(outline, [tuple(range(len(outline)))], blue_enamel if side > 0 else teal)
    for r, y, thickness, mat in [
        (1.201, 0.176, 0.209, metal),
        (1.369, -0.012, 0.049, brass),
        (1.252, -0.061, 0.068, copper),
        (1.156, -0.07, 0.047, metal),
        (1.099, -0.043, 0.023, sea),
        (1.022, 0.089, 0.013, gold),
    ]:
        tube(arch(r, y), thickness, mat)
    for sign in (-1, 1):
        x = 0.512 * sign
        for r, y, mat in [(0.329, 0.063, bronze), (0.293, 0.017, gold), (0.25, -0.016, metal)]:
            cone(p(x, y, 1.851), r, 0.054, mat, face, 48)
        cone(p(x, -0.057, 1.851), 0.216, 0.016, lemon, face, 48)
        ring(p(x, -0.08, 1.851), 0.192, 0.026, brass, face)
        for i in range(6):
            a = tau * i / 6
            orb(p(x + 0.271 * cos(a), -0.039, 1.851 + 0.271 * sin(a)), 0.019, gold)
        box(p(x, 0.088, 0.663), (0.822, 0.046, 1.069), metal, 0.019, turn)
        box(p(x, 0.046, 0.663), (0.688, 0.053, 0.944), slate, 0.015, turn)
        star(p(x, 0.016, 0.663), 0.18, brass, face)
        for z, h, size, mat in [
            (0.37, 0.72, 0.354, bronze),
            (0.72, 0.078, 0.432, brass),
            (2.055, 0.096, 0.446, brass),
        ]:
            box(p(1.224 * sign, 0, z), (size, size, h), mat, 0.028, turn)
    box(p(0, 0.086, 1.561), (0.066, 0.073, 3.122), bronze, 0.012, turn)
    box(p(0, 0.04, 1.454), (0.031, 0.03, 2.909), sea, 0.005, turn)
    for j in range(3):
        box(p(0, -0.118 - j * 0.105, 0.046), (2.136, 0.078, 0.029), brass if j != 1 else sea, 0.006, turn)
    # Continue the hatch through the pressure sleeve, with glass side panes
    # and a matching handrail all the way back to the next pressure rib.
    reach = 4.98
    a, b = arch(1.252, 0.12), arch(1.252, reach)
    for index in range(len(a) - 1):
        add([a[index], a[index + 1], b[index + 1], b[index]], [(0, 1, 2, 3)], crystal)
        if index in (0, 1, 17, 33, 49, 65):
            tube([a[index], b[index]], 0.042, brass)
    for index in range(1, 6):
        depth = reach * index / 5
        tube(arch(1.252, depth), 0.123, metal)
        tube(arch(1.298, depth - 0.106), 0.033, brass)
        tube(arch(1.284, depth + 0.099), 0.021, arc)
    for sign in (-1, 1):
        box(p(sign * 1.24, reach / 2, 0.364), (0.172, reach, 0.764), metal, 0.018, turn)
        box(p(sign * 1.24, reach / 2, 0.835), (0.196, reach, 0.111), brass, 0.017, turn)
    lamp(p(0, 0.58, 1.814), (1, 0.457, 0.107), 72, 0.418)
    crest(p, face, side)
    lamp(p(0, -1.777, 3.435), (1, 0.665, 0.339), 42, 0.815, p(0, 0, 2.158))
    lamp(p(0, -0.23, 1.941), (1, 0.458, 0.141), 12, 0.355)


def near_rail():
    # A second glazed rail and paired beacon lights frame the wider field.
    y = -5.808
    box((0, y, 0.592), (width * 2, 0.032, 1.184), pane, 0.006)
    for z, diameter, mat in [
        (0.122, 0.088, metal),
        (0.285, 0.027, brass),
        (0.881, 0.034, brass),
        (1.112, 0.082, bronze),
        (1.186, 0.026, gold),
    ]:
        tube([(-width, y, z), (width, y, z)], diameter, mat)
    for i in (-4, -3, -2, -1, 1, 2, 3, 4):
        x = (1 if i > 0 else -1) * (abs(i) * 1.826 + 0.165)
        cone((x, y, 0.61), 0.083, 1.218, metal)
        for z, radius, height, mat in [
            (0.79, 0.1, 0.076, brass),
            (1.07, 0.132, 0.143, brass),
            (1.205, 0.152, 0.107, metal),
            (1.275, 0.117, 0.051, gold),
        ]:
            cone((x, y, z), radius, height, mat)
        if abs(i) == 3:
            orb((x, y, 1.448), 0.135, sea, 1.43, n=20)
            ring((x, y, 1.451), 0.133, 0.021, brass)
            cone((x, y, 1.62), 0.139, 0.082, brass, top=0.04)
            lamp((x, y + 0.152, 1.531), (0.163, 0.911, 1), 19, 0.253)


def passage():
    decking()
    observation_rail()
    canopy()
    near_rail()
    for side in (-1, 1):
        doorway(side)
        d.pot(side * 7.622, -2.043, 0.004, 1.797, metal)
        lamp((side * 7.796, -2.282, 2.76), (0.461, 0.708, 1), 61, 0.58, (side * 7.42, -2.414, 0.71))
    d.finish_layer("Glass passage")


# The three silhouettes share an orthographic camera. Their bows point
# right, right and left. Only the vessels move in front of the Earth.
silver = d.material("Pearl hull", "d5e4d9", 0.31, 0.262)
school_gold = d.material("Saffron", "ee9c29", 0.35, 0.21)
parcel = d.material("Sealing wax", "ce4f36", 0.29, 0.376)
beacon = d.material("Pilot light", "ff4626", 0.16, 0.316, 4.9)
tug_blue = d.material("Reef blue", "16a8ac", 0.446, 0.241, 0.13)
across = rot(0, pi / 2)


def shell(x, z, profile, mat):
    # A loft through elliptical sections, with independently profiled
    # shoulders, keel and bow. Frame origins are at their centre of mass.
    n = 32
    vertices, faces = [], []
    for j, (dx, width, height, lift) in enumerate(profile):
        for k in range(n):
            angle = tau * k / n
            vertices.append((x + dx, width * cos(angle), z + lift + height * sin(angle)))
            if j > 0:
                i = (j - 1) * n + k
                next_i = (j - 1) * n + (k + 1) % n
                faces.append((i, next_i, next_i + n, i + n))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(len(vertices) - n, len(vertices))))
    add(vertices, faces, mat, smooth=True)


def drive(x, y, z, scale, facing):
    for dx, radius, length, mat in [
        (0, 0.184, 0.492, slate),
        (0.074, 0.194, 0.046, gold),
        (-0.167, 0.205, 0.133, bronze),
        (-0.253, 0.185, 0.079, metal),
        (-0.309, 0.167, 0.057, arc),
        (-0.348, 0.125, 0.036, sea),
    ]:
        cone((x + dx * scale * facing, y, z), radius * scale, length * scale, mat, across, n=24)
    for side in (-1, 1):
        line = [(x + dx * scale * facing, y + side * 0.188 * scale, z) for dx in (-0.107, 0.209)]
        tube(line, 0.013 * scale, brass)
    lamp((x - 0.43 * scale * facing, y, z), (0.15, 0.911, 1), 2.4 * scale, 0.133)


def classroom():
    # Beneath each lookout, warm lamplight comes through a bank of five
    # classroom windows. A single running light sits dark in its brass socket.
    x = -4.48
    shell(
        x,
        -0.08,
        [
            (-1.64, 0.236, 0.176, 0.043),
            (-1.244, 0.454, 0.316, 0.012),
            (-0.975, 0.537, 0.385, 0),
            (0.871, 0.528, 0.385, 0),
            (1.181, 0.432, 0.362, 0.052),
            (1.54, 0.36, 0.296, 0.124),
            (1.787, 0.23, 0.195, 0.158),
            (1.83, 0.131, 0.096, 0.164),
        ],
        school_gold,
    )
    for dx in (-0.982, 0.847):
        for offset, mat in [(0, gold), (0.043, navy)]:
            tube(
                [
                    (x + dx + offset, 0.538 * cos(a), -0.08 + 0.386 * sin(a))
                    for a in [tau * j / 52 for j in range(52)]
                ],
                0.029,
                mat,
                True,
            )
    box((x - 0.069, 0, 0.155), (2.144, 0.901, 0.482), navy, 0.125)
    for h, w, mat in [(0.023, 2.278, brass), (0.324, 2.249, gold), (0.397, 2.092, silver)]:
        box((x - 0.069, 0, h), (w, 0.924, 0.069), mat, 0.028)
    for start in (-0.943, 0.019):
        for i in range(5):
            box((x + start + i * 0.173, -0.454, 0.179), (0.105, 0.032, 0.171), lemon, 0.015)
    for dx in (-0.649, 0.519):
        cone((x + dx, 0, 0.465), 0.262, 0.113, brass, top=0.261)
        orb((x + dx, 0, 0.507), 0.237, slate, 0.827, 32)
        for i in range(4):
            ring((x + dx, 0, 0.475), 0.243, 0.013, gold, rot(pi / 2, 0, pi * i / 4), 26, 0, pi)
        ring((x + dx, 0, 0.535), 0.248, 0.011, gold)
    box((x, -0.539, -0.128), (1.901, 0.077, 0.088), gold, 0.012)
    for i in range(7):
        star((x - 0.842 + i * 0.263, -0.492, -0.264), 0.059, navy, front)
    for dx in (-1.0, -0.064, 0.878):
        box((x + dx, -0.467, 0.18), (0.055, 0.036, 0.282), gold, 0.009)
    for dx in (-0.904, 0.819):
        orb((x + dx, -0.578, -0.128), 0.033, bronze)
    for dx in (1.083, 1.322):
        cone((x + dx, -0.412 + (dx - 1.083) * 0.253, 0.091), 0.112, 0.1, bronze, front)
        cone((x + dx, -0.472 + (dx - 1.083) * 0.253, 0.091), 0.072, 0.031, sea, front)
    for dx, mat in [(-1.307, beacon), (1.485, ink)]:
        cone((x + dx, 0, 0.356), 0.091, 0.262, bronze, n=12)
        ring((x + dx, 0, 0.489), 0.075, 0.023, gold)
        orb((x + dx, 0, 0.554), 0.069, mat, 1.16)
    for y in (-0.285, 0.285):
        drive(x - 1.574, y, -0.047, 1.154, 1)
    box((x - 0.128, 0, -0.463), (1.674, 0.473, 0.163), navy, 0.059)
    for i in range(4):
        box((x - 0.618 + 0.315 * i, 0, -0.538), (0.116, 0.322, 0.091), brass, 0.015)


def carrier():
    # The aft hold still has a little space for another parcel. One bundle
    # on the lower rack is tied with a ribbon the colour of Kit's thread.
    shell(
        0,
        -0.237,
        [
            (-1.683, 0.246, 0.185, 0.103),
            (-1.454, 0.323, 0.248, 0.041),
            (0.924, 0.344, 0.212, 0),
            (1.608, 0.428, 0.262, 0.097),
            (1.983, 0.222, 0.082, 0.183),
        ],
        silver,
    )
    box((-0.287, 0, 0.001), (2.751, 0.837, 0.104), metal, 0.023)
    box((-0.287, 0, -0.107), (2.653, 0.803, 0.115), brass, 0.027)
    for dx in (-1.402, -1.19, -0.978, -0.766, -0.554, -0.342, -0.13, 0.082, 0.294, 0.506):
        box((dx, -0.347, -0.264), (0.115, 0.056, 0.134), ink, 0.021)
    for k in range(5):
        dx = -1.554 + k * 0.604
        h = 0.344 if k == 4 else 0.654
        box((dx, -0.426, h * 0.5 + 0.046), (0.027, 0.068, h), metal, 0.005)
    for row, count in ((0, 4), (1, 3)):
        for i in range(count):
            x, z = -1.248 + i * 0.604, 0.193 + row * 0.304
            box((x, 0, z), (0.574, 0.776, 0.269), [parcel, copper, parcel, ivory][i], 0.014)
            for j in range(5):
                box((x - 0.18 + 0.09 * j, -0.393, z), (0.028, 0.034, 0.204), bronze, 0.004)
            for side in (-1, 1):
                strap = d.vermilion if i == 3 else brass
                box((x + side * 0.221, 0, z), (0.037, 0.849, 0.296), strap, 0.009)
    for i in range(3):
        x = 1.363 - 0.061 * i
        box(
            (x, 0, 0.079 + i * 0.171),
            (0.922 - i * 0.151, 0.727 - i * 0.046, 0.163),
            metal if i == 1 else silver,
            0.039,
        )
    for dx in (1.059, 1.217, 1.375, 1.533):
        box((dx, -0.346, 0.254), (0.103, 0.047, 0.091), lemon, 0.012)
    tube([(0.919, -0.366, -0.16), (1.511, -0.442, -0.11), (1.903, -0.287, -0.062)], 0.035, navy)
    for dx, height in [(1.037, 0.216), (1.196, 0.127)]:
        cone((dx, 0, 0.486 + height / 2), 0.021, height, gold, n=12)
        orb((dx, 0, 0.486 + height), 0.029, beacon)
    for y in (-0.248, 0.248):
        drive(-1.673, y, -0.063, 1.095, 1)
    for dx in (-1.192, 0.607):
        box((dx, 0, -0.492), (0.395, 0.631, 0.181), metal, 0.052)
        box((dx, 0, -0.592), (0.277, 0.498, 0.067), arc, 0.012)


def tug():
    shell(
        4.48,
        -0.094,
        [
            (-1.595, 0.081, 0.072, 0.019),
            (-1.394, 0.358, 0.217, 0.057),
            (-0.78, 0.485, 0.391, 0.104),
            (-0.219, 0.566, 0.427, 0.051),
            (0.564, 0.488, 0.291, -0.026),
            (1.192, 0.182, 0.159, -0.082),
        ],
        tug_blue,
    )
    x = 4.48
    orb((x - 0.698, 0, 0.223), 0.462, ink, 0.661, 36)
    ring((x - 0.697, 0, 0.284), 0.436, 0.031, gold)
    for a in (-0.714, 0.101, 0.976):
        tube(
            [
                (x - 0.698 + 0.45 * cos(t) * cos(a), 0.45 * cos(t) * sin(a), 0.244 + 0.294 * sin(t))
                for t in (pi * i / 32 for i in range(33))
            ],
            0.018,
            brass,
        )
    for dx in (-0.861, -0.63):
        box((x + dx, -0.426, 0.365), (0.158, 0.056, 0.101), lemon, 0.021)
    for sign in (-1, 1):
        # Twin folded fins, edged in brass foil.
        coords = [
            (x + dx, sign * y, z)
            for dx, y, z in [
                (-0.218, 0.339, 0.097),
                (0.952, 1.038, 0.53),
                (1.718, 1.213, 0.552),
                (1.02, 0.726, 0.088),
                (0.373, 0.359, -0.183),
            ]
        ]
        add(coords, [tuple(range(5))], tug_blue)
        tube(coords, 0.041, gold, True)
        for fraction in (0.23, 0.49, 0.75):
            root = Vector(coords[4]).lerp(Vector(coords[3]), fraction)
            tip = Vector(coords[1]).lerp(Vector(coords[2]), fraction)
            tube([root, tip], 0.015, brass)
        box((x + 0.623, sign * 0.391, -0.133), (0.663, 0.176, 0.13), metal, 0.017)
        drive(x + 1.102, sign * 0.437, -0.146, 1.543, -1)
        tube(
            [
                (x - 0.811, sign * 0.31, -0.209),
                (x - 1.405, sign * 0.493, -0.376),
                (x - 1.831, sign * 0.42, -0.303),
                (x - 1.819, sign * 0.348, -0.111),
            ],
            0.067,
            metal,
        )
        for dx, y, z in [(-1.405, 0.493, -0.376), (-1.83, 0.42, -0.303)]:
            orb((x + dx, sign * y, z), 0.105, gold)
        orb((x - 1.812, sign * 0.346, -0.091), 0.063, honey)
    for i in range(4):
        box((x - 0.201 + i * 0.126, -0.534, -0.051), (0.049, 0.094, 0.173), navy, 0.011)
    star((x - 0.583, -0.546, -0.096), 0.153, gold, front)


def fleet():
    classroom()
    carrier()
    tug()
    lamp((-2, -9, 8), (1.0, 0.813, 0.61), 1538, 5.0, (0, 0, 0))
    lamp((0, 5, 4), (0.41, 0.768, 1.0), 1521, 5.0, (0, 0, 0))
    lamp((1, -4, -2), (0.339, 0.566, 1.0), 181, 4.0, (0, 0, 0))
    d.finish_layer("Fleet")
    d.camera.type = "ORTHO"
    d.camera.ortho_scale = d.width_px / 100
    d.cam.location = (0, -24, 5.436)
    d.cam.rotation_euler = (-d.cam.location).to_track_quat("-Z", "Y").to_euler()


def render():
    # Fleet and corridor use different cameras and separate scene files.
    d.args.passes = d.args.passes or d.phases
    if studio:
        d.args.plan = "fleet"
        fleet()
        result = {"fleet": d.render_pass("fleet", ["Fleet"], (48, 336, 1344, 192), None)}
    else:
        d.args.plan = "passage"
        passage()
        result = {}
        for name in d.args.passes:
            if name not in d.phases:
                raise ValueError(name)
            result[name] = d.render_pass(name, ["Glass passage", "Reflected sun"], d.deck_rect, name)
    d.report.update(passes=result, scale=d.args.scale)
    (d.args.out / "passage.json").write_text(json.dumps(d.report, indent=2))


if __name__ == "__main__":
    render()
