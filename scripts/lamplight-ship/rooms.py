"""Joinery, optics and neutral lighting for the rooms off the glass passage."""

import json
import random
from math import cos, pi, radians, sin

from mathutils import Vector

import passage as p
from passage import d
from deck import add, box, brass, bronze, cone, front, gold, honey, ink, lamp, metal, rot, sea, tube


def floorboards(back, width=16, seed=1908):
    rng = random.Random(seed)
    box((0, (back - 8) / 2, -0.172), (2 * width, back + 8, 0.206), ink, 0)
    row = 0
    while (y := back - 0.191 - row * 0.382) > -8:
        for col in range(-5, 6):
            x = (col + (row % 3 - 1) / 3) * 3.825
            left, right = max(-width, x - 1.908), min(width, x + 1.908)
            if right - left > 0.06:
                box(((left + right) / 2, y, -0.044), (right - left, 0.375, 0.088), rng.choice(d.floor), 0.006)
        row += 1


def relief(shape, y, depth, mat, bevel=0.006):
    """Extrude an anticlockwise profile from the front plane y to y + depth, away from the camera."""
    n = len(shape)
    corners = [(x, plane, z) for plane in (y, y + depth) for x, z in shape]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, i + n, j + n, j))
    add(corners, faces, mat, bevel)


def panel(x, y, z, w, depth, h, r, mat):
    shape = []
    for i, (sx, sz) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for j in range(9):
            angle = (i + j / 8) * pi / 2
            shape.append((x + sx * (w / 2 - r) + r * cos(angle), z + sz * (h / 2 - r) + r * sin(angle)))
    relief(shape, y, depth, mat, 0.007)


def glass(back, bottom, width=16, posts=()):
    # Leave the sky transparent and the glass very lightly reflective.
    add(
        [(x, back, z) for x, z in [(-width, bottom), (width, bottom), (width, 10.5), (-width, 10.5)]],
        [(0, 1, 2, 3)],
        d.pane,
    )
    for x in posts:
        h = 10.46 - bottom
        box((x, back - 0.033, bottom + h / 2), (0.191, 0.2, h), metal, 0.034)
        for side in (-1, 1):
            box((x + side * 0.102, back - 0.121, bottom + h / 2), (0.023, 0.038, h), brass, 0.009)


def pilaster(x, y, base, top):
    cone((x, y, (top + base) / 2), 0.124, top - base, metal, n=12, top=0.116)
    for z0, sign in [(base, 1), (top, -1)]:
        for z, radius, height, mat in [
            (0.021, 0.212, 0.04, brass),
            (0.093, 0.176, 0.114, bronze),
            (0.173, 0.195, 0.047, gold),
            (0.243, 0.159, 0.091, brass),
        ]:
            cone((x, y, z0 + z * sign), radius, height, mat, n=16)
    for dx in (-0.066, 0, 0.066):
        tube([(x + dx, y - 0.114, z) for z in (base + 0.262, top - 0.262)], 0.009, brass)


def way_out(side, center, turn_degrees=66, length=5.2, destination="archive"):
    # A wren points to the archive. An open book marks the way to lending.
    turn = rot(z=-side * radians(turn_degrees))

    def at(x, y, z):
        return Vector((*center, 0)) + turn @ Vector((x, y, z))

    def arch(y, r):
        coords = [at(r, y, 0.016)]
        for j in range(53):
            a = pi * j / 52
            coords.append(at(r * cos(a), y, 1.425 + r * sin(a)))
        return coords + [at(-r, y, 0.016)]

    # The painted threshold ends just outside the walkable rectangle.
    box(at(0, length / 2, 0.016), (2.169, length + 0.326, 0.032), brass, 0.01, turn)
    box(at(0, length / 2, 0.036), (2.056, length + 0.282, 0.016), ink, 0.006, turn)
    for j in range(int(length * 4)):
        box(at(0, j * 0.25, 0.048), (1.812, 0.032, 0.007), sea if not j % 3 else p.teal, 0, turn)
    for j in range(6):
        y = length * j / 5
        tube(arch(y, 1.015), 0.107, metal)
        tube(arch(y - 0.095, 1.056), 0.027, brass)
        tube(arch(y - 0.096, 0.968), 0.025, sea if not j else p.arc)
        for sign in (-1, 1):
            for z, h, w, mat in [
                (0.21, 0.418, 0.362, bronze),
                (0.463, 0.094, 0.371, brass),
                (1.406, 0.057, 0.306, gold),
            ]:
                box(at(sign * 1.016, y, z), (w, w, h), mat, 0.014, turn)
    near, far = arch(0, 1.033), arch(length, 1.033)
    for i in range(len(near) - 1):
        add([near[i], near[i + 1], far[i + 1], far[i]], [(0, 1, 2, 3)], d.crystal)
        if i in (1, 14, 27, 40, 53):
            tube([near[i], far[i]], 0.031, brass)
    for sign in (-1, 1):
        box(at(sign, length / 2, 0.362), (0.108, length, 0.716), d.slate, 0.016, turn)
        tube([at(sign, y, 0.771) for y in (0, length)], 0.045, brass)
    p.crest(lambda x, y, z: at(x, y - 0.124, z - 0.774), turn @ front, 1 if destination == "archive" else -1)
    lamp(at(0, -0.964, 2.853), (1, 0.696, 0.336), 21, 0.674, at(0, 0, 2.512))
    lamp(at(0, 0.698, 1.511), (0.153, 0.788, 1), 34, 0.641, at(0, -0.68, 0.04))
    for j in range(3):
        y = -0.62 - j * 0.211
        tube([at(x, y - abs(x) * 0.723, 0.031) for x in (-0.252, 0, 0.252)], 0.021, honey)


def interior(name, build, inserts=None):
    # The lamps are on day and night. The four live orbital skies share the
    # same shadows. Avoid a second scattering volume on these enclosed sets.
    inserts = inserts or {}
    d.args.plan = name
    passes = d.args.passes or ["interior", *inserts]
    d.args.passes = passes
    d.scene.cycles.max_bounces = 7
    d.scene.cycles.diffuse_bounces = 3
    d.scene.cycles.glossy_bounces = 3
    d.scene.cycles.adaptive_threshold = 0.016
    d.bg.inputs[1].default_value = 0.278
    for light, power in zip(d.earth_lights, (733, 362, 377, 296)):
        light.energy = power
    if "interior" in passes:
        lamp((0, -2.27, 6.632), (1.0, 0.742, 0.431), 688, 5.7, (0, 2.124, 1.392))
        lamp((0, 4.11, 7.426), (0.456, 0.759, 1), 697, 5.8, (0, -3.92, 0.031))
        build()
        d.finish_layer("interior")
    for item, (_, fn) in inserts.items():
        if item in passes:
            fn()
            d.finish_layer(item)
    report = {}
    for item in passes:
        rect = d.deck_rect if item == "interior" else inserts[item][0]
        report[item] = d.render_pass(item, [item], rect, None)
    d.report.update(room=name, scale=d.args.scale, passes=report)
    (d.args.out / "room.json").write_text(json.dumps(d.report, indent=2))
