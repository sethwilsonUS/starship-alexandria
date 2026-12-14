"""Alexandria · the late watch. Three continuous lens moves for the opening and coda."""

import argparse
import itertools
import sys
from math import cos, exp, log, pi, sin, tau
from pathlib import Path
from random import Random

import bpy
import numpy as np
from blender_device_setup import parse_cf_args


def smooth(start, end, t):
    x = max(0, min(1, (t - start) / (end - start)))
    return x * x * (3 - 2 * x)


def arc(b, x, y, z, rad, thickness, depth, mat, start=0, span=pi, n=40):
    # Extruded moulding in the vertical plane of the archive windows.
    p, faces = [], []
    for j in range(n + 1):
        a = start + span * j / n
        for u, dy in ((0, 0), (0, depth), (thickness, depth), (thickness, 0)):
            p.append((x + cos(a) * (rad + u), y + dy, z + sin(a) * (rad + u)))
        i = j * 4
        if j:
            for k in range(4):
                l = (k + 1) % 4
                faces.append((i - 4 + k, i - 4 + l, i + l, i + k))
    faces.extend([(3, 2, 1, 0), (i, i + 1, i + 2, i + 3)])
    b.form(p, faces, mat)


def glass():
    # Only the reflection is tinted. A thick transmission pane makes the
    # room invisible at grazing incidence and hides the little brass lamp.
    m = bpy.data.materials.new("Pressure glass · polished outside")
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    make, link = tree.nodes.new, tree.links.new
    coat = make("ShaderNodeBsdfAnisotropic")
    coat.inputs["Color"].default_value = (0.64, 0.84, 1, 1)
    coat.inputs["Roughness"].default_value = 0.04
    angle = make("ShaderNodeFresnel")
    angle.inputs["IOR"].default_value = 1.39
    mix = make("ShaderNodeMixShader")
    link(angle.outputs[0], mix.inputs[0])
    link(make("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[1])
    link(coat.outputs[0], mix.inputs[2])
    link(mix.outputs[0], make("ShaderNodeOutputMaterial").inputs[0])
    return m


def globe(b, x, y, z, layers, n=40):
    for (h, rad, mat), (end, top, _) in itertools.pairwise(layers):
        b.cyl(x, y, z + h, rad, end - h, mat, top, n=n)


def table(b, brass, gold, oak, blue):
    # For the reader who had to get up to answer the radio.
    page = r.surface("Laid paper", "E6CBA3", grain=("FFE8B7", 420, 0.003))
    ink = r.surface("Ink", "543A32")
    silk = r.surface("Ribbon", "B1332D")
    green = r.surface("Blotter", "224046", grain=("396260", 110, 0.005))
    glaze = r.surface("Glazed stoneware", "359A9B", 0.18)
    coffee = r.surface("Tea", "653528", 0.07)
    opal = r.surface("Reading glass", "FFBD71", 0.3, emit=5)
    core = r.surface("Lamp · wick", "FFDFAD", 0.28, emit=11)
    for x in (-0.368, 0.368):
        for y in (-2.97, -3.218):
            globe(
                b,
                x,
                y,
                -0.84,
                [
                    (0, 0.029, brass),
                    (0.031, 0.029, oak),
                    (0.235, 0.041, brass),
                    (0.251, 0.041, oak),
                    (0.276, 0.041, oak),
                    (0.382, 0.055, None),
                ],
                n=16,
            )
    b.box(0, -3.105, -0.477, 0.822, 0.324, 0.09, oak, 0.005)
    for x in (-0.172, 0.172):
        b.box(x, -3.266, -0.474, 0.33, 0.012, 0.062, blue, 0.003)
        b.rod((x, -3.271, -0.47), (x, -3.285, -0.47), 0.009, gold, 0.014)
    b.box(0, -3.105, -0.427, 0.874, 0.351, 0.035, oak, 0.007)
    b.box(0, -3.105, -0.433, 0.88, 0.353, 0.005, brass)
    b.box(0.044, -3.114, -0.408, 0.386, 0.282, 0.004, green, 0.001)
    # The book has a curved profile right through the binding. Taper the
    # ruled lines at both edges and let the light rake across facing pages.
    book = r.obj("Open folio · morning watch", xyz=(0.046, -3.119, -0.406))
    book.rotation_euler.z = -0.18
    p = r.Workshop()
    p.box(0, 0, 0.004, 0.335, 0.225, 0.008, silk, 0.002)
    for sign in (-1, 1):

        def curve(t, sign=sign):
            return sign * (0.002 + t * 0.156), 0.026 + 0.021 * sin(pi * t**0.6) - 0.002 * t

        pts = [(0, 0.009), (0.161 * sign, 0.009)]
        pts.extend(curve(j / 34) for j in range(34, -1, -1))
        p.join(*[[(x, y, z) for x, z in pts] for y in (-0.108, 0.108)], page)
        for i in range(16):
            y = -0.078 + i * 0.01
            if sign < 0 and i in (1, 8, 9):
                continue
            end = 0.84 if i not in (2, 6) else 0.49
            for j in range(8):
                x0, z0 = curve(0.14 + (end - 0.14) * j / 8)
                x1, z1 = curve(0.14 + (end - 0.14) * (j + 1) / 8)
                p.form(
                    [
                        (x0, y, z0 + 0.0004),
                        (x1, y, z1 + 0.0004),
                        (x1, y + 0.0021, z1 + 0.0004),
                        (x0, y + 0.0021, z0 + 0.0004),
                    ],
                    [(0, 1, 2, 3)],
                    ink,
                )
    p.box(0, -0.004, 0.029, 0.011, 0.217, 0.002, silk)
    p.box(0, -0.12, 0.012, 0.011, 0.038, 0.002, silk, tilt=1.12)
    # Dark barrel, gold cap and nib, with the underside just resting on
    # the crown of the paper instead of cutting across its curved profile.
    p.rod((0.087, -0.056, 0.0487), (0.064, 0.076, 0.0524), 0.0065, blue)
    p.rod((0.091, -0.078, 0.0481), (0.087, -0.056, 0.0487), 0.0009, gold, 0.0068)
    p.rod((0.069, 0.043, 0.0516), (0.063, 0.078, 0.0524), 0.0075, brass)
    p.rod((0.073, 0.026, 0.059), (0.066, 0.069, 0.059), 0.0015, gold)
    p.finish("The day's entry", book)
    x, y, z = 0.326, -3.11, -0.4095
    # Hollow cup and thin matching saucer.
    b.cyl(x, y, z, 0.077, 0.01, glaze, 0.085)
    b.cyl(x, y, z + 0.01, 0.036, 0.064, glaze, 0.048)
    b.cyl(x, y, z + 0.074, 0.048, 0.0018, coffee)
    for i in range(48):
        p = [
            (x + rad * cos(t), y + rad * sin(t), z + h)
            for h, rad in ((0.071, 0.047), (0.092, 0.054), (0.092, 0.049), (0.073, 0.044))
            for t in (i * tau / 48, (i + 1) * tau / 48)
        ]
        b.form(p, [(0, 1, 3, 2), (4, 5, 7, 6)], glaze)
        b.form(p, [(2, 3, 5, 4)], gold)
    arc(b, x + 0.046, y - 0.008, z + 0.055, 0.023, 0.009, 0.014, glaze, -pi / 2)
    b.cyl(x, y, z + 0.064, 0.047, 0.005, brass)
    b.cyl(x, y, z + 0.014, 0.039, 0.008, brass)
    for a in range(8):
        u = pi * a / 4
        d = 0.014 if a % 2 == 0 else 0.007
        b.form(
            [
                (x + dx, y - 0.0425 - dz * 0.19, z + 0.041 + dz)
                for dx, dz in (
                    (0.003 * sin(u), -0.003 * cos(u)),
                    (d * cos(u), d * sin(u)),
                    (-0.003 * sin(u), 0.003 * cos(u)),
                )
            ],
            [(0, 1, 2)],
            gold,
        )
    x, y = -0.251, -3.106
    globe(
        b,
        x,
        y,
        z,
        [
            (0, 0.096, brass),
            (0.014, 0.096, gold),
            (0.024, 0.072, blue),
            (0.039, 0.057, brass),
            (0.043, 0.063, gold),
            (0.052, 0.039, blue),
            (0.082, 0.024, brass),
            (0.117, 0.016, gold),
            (0.125, 0.026, brass),
            (0.135, 0.016, brass),
            (0.213, 0.016, blue),
            (0.22, 0.029, gold),
            (0.226, 0.03, brass),
            (0.239, 0.022, gold),
            (0.247, 0.035, brass),
            (0.258, 0.033, core),
            (0.291, 0.046, core),
            (0.321, 0.047, opal),
            (0.344, 0.034, opal),
            (0.388, 0.028, brass),
            (0.391, 0.032, brass),
            (0.395, 0.032, None),
        ],
    )
    # Fluted shade and rolled rims.
    for a in range(32):
        x0, x1 = [tau * j / 32 for j in (a, a + 1)]
        p = [
            (x + rad * cos(t), y + rad * sin(t), z + h)
            for rad, h in ((0.137, 0.314), (0.076, 0.412))
            for t in (x0, x1)
        ]
        b.form(p, [(0, 1, 3, 2)], opal)
        if a % 4 == 0:
            b.rod(p[0], p[2], 0.0023, brass)
    for rad, h in [(0.137, 0.314), (0.076, 0.412)]:
        b.cyl(x, y, z + h - 0.0036, rad + 0.0025, 0.007, brass)
    b.cyl(x, y, z + 0.412, 0.075, 0.017, blue, 0.027)
    b.cyl(x, y, z + 0.429, 0.019, 0.025, brass, 0.005)
    r.light("Lamp · direct", (x, y, z + 0.285), 2.03, (1, 0.53, 0.23), 0.129, (0, -3.126, z))
    r.light("Lamp · shade", (x + 0.11, y, z + 0.317), 0.49, (1, 0.36, 0.1), 0.103, kind="POINT")
    r.light("Lamp · bounce", (-0.089, -3.427, -0.131), 0.89, (1, 0.663, 0.398), 0.396, (0.198, -3.118, -0.38))
    r.light(
        "Window · Earthlight", (0.31, -3.376, -0.101), 0.68, (0.225, 0.54, 1), 0.613, (0.268, -2.659, -0.391)
    )
    b.finish("Someone was here")


def gallery(home):
    rng = Random(492)
    b = r.Workshop()
    blue = r.surface("Midnight enamel", "192D4B", 0.27, 0.39)
    brass = r.surface("Drawn brass", "B37B47", 0.295, 0.83, grain=("E6BC80", 64, 0.007))
    gold = r.surface("Leaf gold", "F6CA80", 0.22, 0.8)
    glass_mat = glass()
    oak = r.surface("Rosewood", "472326", 0.47, grain=("934934", 63, 0.007))
    nut = r.surface("Walnut", "3B2226", 0.5)
    steel = r.surface("Recessed steel", "152335", 0.37, 0.54)
    relay = r.surface("Courtesy lamps", "FFD799", 0.32, emit=4.5)
    jackets = [
        r.surface("Cloth", c, 0.61)
        for c in [
            "521F21",
            "963835",
            "174346",
            "302F43",
            "786045",
            "1D4F5A",
            "4D2D36",
            "B07746",
            "954C2E",
            "E1BC85",
            "38515B",
            "472B33",
        ]
    ]
    silk = r.surface("Lantern screen · after hours", "FFBB73", emit=1.98, grain=("FFCD82", 37, 0.009))
    b.box(0, -2.117, -0.09, 6.25, 0.393, 2.71, nut)
    b.box(0, -2.701, -1.144, 6.28, 1.142, 0.614, blue, 0.012)
    b.box(0, -2.701, 1.177, 6.28, 1.065, 0.216, blue, 0.012)
    for z in (-1.142, 1.157):
        b.box(0, -2.966, z, 6.35, 0.54, 0.538 if z < 0 else 0.19, blue, 0.01)
    for j in range(-2, 3):
        x = j * 3.04 * 0.376
        rad = 0.435
        z = 0.614 if j == 0 else 0.441
        bottom = -0.857
        b.box(x, -3.038, bottom - 0.02, 1.142, 0.653, 0.039, brass, 0.009)
        b.box(x, -3.13, bottom - 0.081, 1.098, 0.314, 0.083, steel, 0.007)
        b.box(x, -3.13, bottom - 0.149, 1.126, 0.29, 0.026, gold, 0.004)
        b.box(x, -3.13, 1.103, 1.141, 0.279, 2 * (1.106 - z - rad), blue, 0.005)
        # Vault the exterior and the interior reveals around the same opening.
        for side in (-1, 1):
            b.box(x + side * 0.503, -3.004, 0.106, 0.137, 0.532, 2.016, blue)
            for i in range(20):
                a0, a1 = [k * pi / 40 for k in (i, i + 1)]
                edge = [(x + side * rad * sin(a), z + rad * cos(a)) for a in (a0, a1)]
                edge.extend([(u, z + rad + 0.001) for u, _ in reversed(edge)])
                b.join(*[[(u, y, v) for u, v in edge] for y in (-3.262, -2.755)], blue)
        for radius, thick, y, d, mat in (
            (rad, 0.052, -3.293, 0.315, brass),
            (rad + 0.002, 0.011, -3.314, 0.031, gold),
            (rad + 0.052, 0.014, -3.282, 0.033, steel),
            (rad + 0.066, 0.017, -3.294, 0.041, brass),
            (rad - 0.012, 0.017, -3.236, 0.045, gold),
        ):
            arc(b, x, y, z, radius, thick, d, mat)
            for side in (-1, 1):
                b.box(x + side * (radius + thick / 2), y + d / 2, (z + bottom) / 2, thick, d, z - bottom, mat)
        for y in (-3.307, -3.231):
            b.box(x, y, z - 0.008, 0.94, 0.033, 0.027, brass, 0.004)
        for i in range(9):
            a = pi * (i + 1) / 10
            b.rod(
                (x + 0.102 * cos(a), -3.307, z + 0.102 * sin(a)),
                (x + rad * cos(a), -3.307, z + rad * sin(a)),
                0.007,
                brass,
                0.012,
            )
        arc(b, x, -3.312, z, 0.093, 0.023, 0.015, gold)
        for a in (0.211, 0.357):
            arc(b, x, -3.311, z, a, 0.011, 0.014, brass)
        for s in (-1, 1):
            b.box(x + s * 0.382, -3.324, (z + bottom) / 2, 0.016, 0.019, z - bottom, brass)
            b.box(x + s * 0.43, -3.293, z - 0.002, 0.151, 0.076, 0.052, gold, 0.005)
        # Glazing is a thin sheet clear of the interior furnishings.
        b.form(
            [(x + u, -3.305, v) for u, v in ((-rad, bottom), (rad, bottom), (rad, z + rad), (-rad, z + rad))],
            [(0, 1, 2, 3)],
            glass_mat,
        )
        if home:
            # Roll down the silk night screens on the return. From this
            # reverse angle the lamps must still be visible across the ship.
            b.box(x, -3.102, (bottom + z + rad) / 2, 0.875, 0.013, z + rad - bottom, silk)
            for side in (-1, 1):
                b.box(x + side * 0.184, -3.116, (bottom + z) / 2, 0.017, 0.023, z - bottom, brass)
        b.finish(f"Arcade · window {j + 3}")
        # The central bay remains a working desk even when all the lights
        # in the archive come on. Adjacent bays acquire more filled shelves.
        lit = home or j in (-1, 0, 2)
        b.box(x, -2.77, -0.034, 1.042, 0.054, 1.64, nut)
        first = 3 if not j else 0
        if not j:
            b.box(x, -2.853, -0.534, 0.966, 0.137, 0.596, oak, 0.004)
            b.box(x, -2.923, -0.315, 0.921, 0.013, 0.108, nut, 0.003)
        for k in range(first, 8):
            floor = -0.813 + 0.196 * k
            b.box(x, -2.845, floor - 0.017, 1.03, 0.145, 0.031, oak, 0.003)
            b.box(x, -2.919, floor - 0.011, 1.03, 0.009, 0.005, brass)
            u = -0.485
            while u < 0.436:
                h, w = rng.uniform(0.096, 0.146), rng.uniform(0.021, 0.049)
                gap = abs(j) != 0 and not home and -0.25 < u + sin(k + j) * 0.2 < 0.11
                if j == 0 and k in (4, 6) and 0.143 < u < 0.395:
                    if u < 0.184:
                        ht = 0
                        for layer in range(4):
                            h2 = rng.uniform(0.019, 0.04)
                            b.box(
                                x + 0.266 + 0.016 * cos(layer),
                                -2.852,
                                floor + ht + h2 / 2,
                                rng.uniform(0.151, 0.195),
                                0.101,
                                h2,
                                rng.choice(jackets),
                                0.0015,
                            )
                            ht += h2
                    u = 0.405
                    continue
                if not gap:
                    book = rng.choice(jackets)
                    b.box(x + u + w / 2, -2.853, floor + h / 2, w, 0.098, h, book, 0.0013)
                    for dz in (0.023, h - 0.026):
                        b.box(x + u + w / 2, -2.903, floor + dz, w * 0.92, 0.003, 0.004, brass)
                u += w + 0.002
        for dx in (-0.472, 0.472):
            b.box(x + dx, -2.852, -0.048, 0.064, 0.214, 1.646, oak, 0.006)
        b.box(x, -2.929, 0.542, 0.928, 0.021, 0.142, blue)
        if j in (-1, 2):
            rail = 0.182 * j / abs(j)
            b.rod((x - 0.5, -2.944, 0.49), (x + 0.5, -2.944, 0.49), 0.014, brass)
            for sign in (-1, 1):
                b.rod(
                    (x + rail + sign * 0.089, -3.225, -0.838),
                    (x + rail + sign * 0.089, -2.95, 0.489),
                    0.013,
                    oak,
                )
            for i in range(12):
                t = (i + 0.42) / 12
                b.box(x + rail, -3.225 + 0.275 * t, -0.838 + 1.327 * t, 0.182, 0.03, 0.015, brass)
        b.box(x, -3.002, z + 0.357, 0.086, 0.114, 0.487, brass, 0.006)
        b.box(x, -3.002, z + 0.122, 0.461, 0.149, 0.094, oak, 0.007)
        b.box(x, -3.002, z + 0.073, 0.489, 0.154, 0.019, brass, 0.004)
        if lit:
            b.box(x, -3.002, z + 0.051, 0.426, 0.121, 0.039, relay, 0.008)
            r.light(
                f"Gallery {j + 3}",
                (x, -3.076, z + 0.013),
                4.01 if j else 0.99,
                (1, 0.51, 0.215),
                0.584,
                (x, -2.842, -0.246),
            )
        b.finish(f"Night stacks · {j + 3}")
    for j in range(6):
        x = (j - 2.5) * 3.04 * 0.376
        globe(
            b,
            x,
            -3.237,
            -1.32,
            [
                (0, 0.073, brass),
                (0.33, 0.073, gold),
                (0.413, 0.052, blue),
                (0.465, 0.05, brass),
                (0.478, 0.043, brass),
                (1.998, 0.044, blue),
                (2.017, 0.059, gold),
                (2.11, 0.059, brass),
                (2.43, 0.071, gold),
                (2.649, 0.067, None),
            ],
            n=16,
        )
        b.box(x, -3.007, 0, 0.075, 0.468, 2.35, blue)
        b.rod((x, -3.233, -1.311), (x, -2.626, -1.853), 0.067, brass)
    for sign in (-1, 1):
        b.box(sign * 3.015, -2.59, -0.065, 0.311, 1.023, 2.635, steel, 0.009)
    b.finish("Cast uprights and flying brackets")
    table(b, brass, gold, oak, blue)
    for o in r.scene.objects:
        if o.name.startswith(("Lamp · ", "Gallery ", "Window · Earthlight")):
            o.visible_glossy = False
        if o.name.startswith(("Night stacks", "Someone was here", "Open folio", "Lamp · ", "Gallery ")):
            o.location.y += 0.433


def open_gallery(a):
    # Retain every visible rib of the original ship. The forward starboard
    # colonnade in ship.h is a solid box with five simulated windows.
    block = np.abs(a[111332:111344, :, :3] - [0, -0.09, 2.68])
    if len(a) != 173612 or not np.allclose(block, [3.17, 1.355, 0.445]):
        raise ValueError("Hull changed. Recheck arcade and its window trims.")
    a = np.concatenate((a[:111332], a[111344:112016], a[120756:]))
    # Clip the longitudinal loft behind that box where it crosses the
    # reading room. A real aisle between glazing and drawers gives enough
    # room for someone to sit and slide across to the neighbouring stacks.
    wall = (
        (np.arange(len(a)) >= 8616)
        & (np.arange(len(a)) <= 12219)
        & np.any((a[:, :, 2] > 1.9) & (np.abs(a[:, :, 1]) < 1.21), axis=1)
        & (np.min(a[:, :, 0], axis=1) < 3.05)
        & (np.max(a[:, :, 0], axis=1) > -3.05)
    )
    edges = []
    for tri in a[wall]:
        for sign in (-1, 1):
            part = []
            for i, point in enumerate(tri):
                prev = tri[i - 1]
                inside = point[0] * sign >= 3.05
                if inside != (prev[0] * sign >= 3.05):
                    t = (3.05 * sign - point[0]) / (prev[0] - point[0])
                    part.append(point + t * (prev - point))
                if inside:
                    part.append(point)
            for k in range(2, len(part)):
                edges.append((part[0], part[k - 1], part[k]))
    return np.concatenate((a[~wall], np.asarray(edges, dtype=a.dtype)))


def orbit(inputs, home=False):
    r.dawn(
        inputs,
        hull_edit=open_gallery,
        wake=[
            (0.66, 6.9, (0.42, 0.93, 1.0), 4.9),
            (1.38, 9.1, (0.04, 0.63, 1), 1.94),
            (2.27, 14.7, (0.03, 0.46, 1), 0.45),
            (3.38, 17.1, (0.025, 0.38, 1), 0.124),
        ],
    )
    r.cam.animation_data_clear()
    r.cam.data.animation_data_clear()
    r.cam.data.clip_start = 0.03
    gallery(home)


def watch(inputs):
    orbit(inputs)
    r.cam.data.dof.use_dof = True
    r.cam.data.dof.aperture_fstop = 2.1
    r.cam.data.dof.aperture_blades = 7
    for f in range(r.scene.frame_end + 2):
        t = (f - 1) / (r.scene.frame_end - 1)
        # Move in exponentially. Keep a little lateral drift over
        # the lamp to hand the motion off to the lighthouse keeper.
        v = smooth(0.146, 0.94, t) * 0.695 + t * 0.305
        distance = 62.9 * exp(log(1.58 / 62.9) * v)
        sweep = smooth(-0.08, 0.938, t)
        angle = 0.901 * (1 - sweep) + 0.029 - 0.124 * smooth(0.73, 1.089, t)
        y = -2.683 + 2.921 * (1 - sweep)
        z = -0.226 + 1.008 * (1 - sweep)
        x = 2.84 * (1 - sweep) - 0.123 * sweep
        h = 0.209 - 0.044 * sin(pi * t) + 0.052 * sweep
        eye = (x + distance * sin(angle), y - distance * cos(angle), z + distance * h)
        r.point(f, eye, (x, y, z), 0.086 * (1 - sweep) - 0.048 * sin(pi * t), 36 + 6 * sweep, focus=(x, y, z))


def sky(angle):
    # Turn the sky and key together. The coda sees the
    # returning ship bank toward the line of dawn instead of away from it.
    tree = r.scene.world.node_tree
    dome = next(n for n in tree.nodes if n.type == "TEX_ENVIRONMENT")
    coord = tree.nodes.new("ShaderNodeTexCoord")
    turn = tree.nodes.new("ShaderNodeVectorRotate")
    turn.rotation_type = "Z_AXIS"
    turn.inputs["Angle"].default_value = angle
    tree.links.new(coord.outputs["Generated"], turn.inputs[0])
    tree.links.new(turn.outputs[0], dome.inputs[0])
    coord.location, turn.location = (-1120, 90), (-880, 90)
    sun = bpy.data.objects["Solar disc"]
    from mathutils import Matrix

    sun.rotation_euler = (Matrix.Rotation(-angle, 3, "Z") @ sun.rotation_euler.to_matrix()).to_euler()


def evening(inputs):
    orbit(inputs, home=True)
    sky(1.673)
    glow = r.scene.compositing_node_group
    next(n for n in glow.nodes if n.type == "GLARE").inputs["Strength"].default_value = 0.65
    for f in range(r.scene.frame_end + 2):
        t = (f - 1) / 77
        u = smooth(0, 1.24, t)
        distance = 24.0 + 58.6 * t
        a = -0.732 - 0.253 * t
        x, y, z = (-1.4 - 1.19 * t, -2.53 + 2.14 * u, 1.16 - 0.38 * t)
        eye = (x + distance * sin(a), y - distance * cos(a), z + distance * (0.257 + 0.041 * t))
        r.point(f, eye, (x, y, z), -0.04 + 0.096 * t, 37 - 2 * t)


def transport():
    point = r.light("Lens · radiance", (0, 0, -4.02), 0, (0.062, 0.612, 1), 1.07, kind="POINT")
    halo = r.obj("Transport lens", xyz=(0, 0, -3.668))
    b = r.Workshop()
    for rad, power, color in [(1.31, 2.65, (0.087, 0.667, 1)), (2.44, 1.34, (0.018, 0.427, 1))]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=rad)
        sphere = bpy.context.object
        sphere.name = "Transport lens · soft corona"
        sphere.parent = halo
        sphere.scale.z = 0.659
        sphere.visible_shadow = False
        sphere.visible_diffuse = False
        sphere.visible_glossy = False
        for poly in sphere.data.polygons:
            poly.use_smooth = True
        mat = bpy.data.materials.new("Transmitted light")
        mat.use_nodes = True
        mat.cycles.emission_sampling = "NONE"
        sphere.data.materials.append(mat)
        tree = mat.node_tree
        tree.nodes.clear()
        make, link = tree.nodes.new, tree.links.new
        facing = make("ShaderNodeLayerWeight")
        fall = make("ShaderNodeMath")
        fall.operation = "SUBTRACT"
        fall.inputs[0].default_value = 1
        link(facing.outputs["Facing"], fall.inputs[1])
        feather = make("ShaderNodeMath")
        feather.operation = "POWER"
        feather.inputs[1].default_value = 2.66
        link(fall.outputs[0], feather.inputs[0])
        fill = make("ShaderNodeEmission")
        fill.inputs["Color"].default_value = (*[power * c for c in color], 1)
        link(feather.outputs[0], fill.inputs["Strength"])
        layer = make("ShaderNodeAddShader")
        link(fill.outputs[0], layer.inputs[1])
        link(make("ShaderNodeBsdfTransparent").outputs[0], layer.inputs[0])
        link(layer.outputs[0], make("ShaderNodeOutputMaterial").inputs[0])
    shaft = r.obj("Enter the atmosphere", xyz=(0, 0, -3.622))
    for name, color, power, feather, radius in (
        ("Core", (0.28, 0.948, 1), 12.5, 3.9, 0.855),
        ("Blue mantle", (0.001, 0.574, 1), 3.62, 5, 1.767),
        ("Ionized gases", (0.001, 0.396, 1), 0.798, 7.1, 3.65),
    ):
        shell = r.column(name, color, power, feather)
        shell.cycles.emission_sampling = "NONE"
        # One continuous transparent surface. Taper the head instead
        # of showing the flat end of a cylinder on the first exposure.
        points, faces = [], []
        for z, width in ((-144, 0.002), (-101, 1.59), (0, 1)):
            for i in range(72):
                a = tau * i / 72
                points.append((radius * width * cos(a), radius * width * sin(a), z))
        for k in (0, 72):
            for i in range(72):
                j = (i + 1) % 72
                faces.append((k + i, k + j, k + j + 72, k + i + 72))
        b.form(points, faces, shell)
    b.finish("Light to the ground", shaft)
    gold = r.surface("Gold embroidery", "FFAE67", emit=7.1)
    sky = r.surface("Cold air", "43ECFF", emit=5.6)
    ice = r.surface("Rain", "A9F7FF", emit=6)
    for m in (gold, sky, ice):
        m.cycles.emission_sampling = "NONE"
    spin = r.obj("Threads")
    spin.parent = shaft
    for j, (phase, mat, clock) in enumerate(((1.123, sky, 1), (2.627, ice, -1), (4.508, gold, 1))):

        def ribbon(n, phase=phase, clock=clock, j=j):
            d = 0.247 * n
            a = phase + clock * d * (0.658 - j * 0.109)
            rad = (0.864 + 1.649 * smooth(0, 5, d)) * (0.807 + 0.219 * sin(0.492 * d + phase))
            return (rad * cos(a), rad * sin(a), -d)

        for i in range(472):
            b.rod(ribbon(i), ribbon(i + 1), 0.018 if j != 2 else 0.015, mat, n=6)
    b.finish("Twist", spin)
    rings = []
    for i in range(6):
        parent = r.obj("Wavefront", xyz=(0, 0, -3.625))
        rings.append(parent)
        for k in range(96):
            a, d = tau * k / 96, tau * (k + 1) / 96
            b.rod(
                (2.788 * cos(a), 2.788 * sin(a), 0),
                (2.788 * cos(d), 2.788 * sin(d), 0),
                0.021 if i % 2 else 0.018,
                sky,
                n=6,
            )
        b.finish("Compression ring", parent)
    for f in range(r.scene.frame_end + 2):
        charge = smooth(32, 77, f)
        burst = exp(-(((f - 80) / 4.3) ** 2))
        point.data.energy = 41 + 546 * charge + 588 * burst
        r.key(point.data, f, "energy")
        halo.scale = (0.22 + 0.599 * charge + 0.242 * burst,) * 3
        r.key(halo, f, "scale")
        radius = 0.00005 + smooth(76, 80, f) * (1 + 0.128 * burst)
        length = 0.00005 + smooth(76, 88, f)
        shaft.scale = radius, radius, length
        r.key(shaft, f, "scale")
        spin.rotation_euler.z = pi * (f - 74) / 31.2
        r.key(spin, f, "rotation_euler")
        for i, ring in enumerate(rings):
            a = max(f - (77 + i * 9), 0)
            ring.scale = (0.00001 + smooth(0, 4, a),) * 3
            ring.location.z = -3.625 - a * (0.495 + 0.0175 * a)
            r.key(ring, f, "scale", "location")


def signal(inputs):
    orbit(inputs)
    sky(0.612)
    transport()
    glow = r.scene.compositing_node_group
    next(n for n in glow.nodes if n.type == "GLARE").inputs["Strength"].default_value = 0.825
    for f in range(r.scene.frame_end + 2):
        t = (f - 1) / (r.scene.frame_end - 1)
        dive = smooth(0.683, 1.083, t)
        turn = smooth(0.321, 1.035, t)
        d = 63.4 - 21.84 * t - 26.28 * dive
        a = 0.527 - 0.497 * t
        head = -1.904 - 1.86 * t - 37.91 * dive * dive
        incline = 0.313 - 0.069 * t - 1.193 * dive * dive
        eye = (d * sin(a), -d * cos(a), head - d * incline)
        r.point(f, eye, (0, 0, head), -0.024 + 0.05 * t + 0.129 * dive, 40.95 - 11.35 * turn)


if __name__ == "__main__":
    cf, extra = parse_cf_args()
    inputs = Path(cf.inputs).resolve()
    sys.path.insert(0, str(inputs))
    import reel as r

    r.SHOTS = {"watch": (watch, 168), "evening": (evening, 78), "signal": (signal, 125)}
    parser = argparse.ArgumentParser()
    parser.add_argument("shot", choices=r.SHOTS)
    parser.add_argument("--width", type=int, default=3200)
    parser.add_argument("--delivery", type=int, default=1920)
    parser.add_argument("--samples", type=int, default=64)
    parser.add_argument("--frames")
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int)
    parser.add_argument("--blend", action="store_true")
    parser.add_argument("--no-render", action="store_true")
    args = parser.parse_args(extra)
    out = Path(cf.out).resolve()
    out.mkdir(exist_ok=True, parents=True)
    r.render(args, inputs, out)
