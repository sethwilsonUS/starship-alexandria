"""Two locked cameras and three light passes for Red Silk. Blender 5.3."""

import argparse
import sys
from math import atan2, cos, pi, sin, tau
from pathlib import Path
from random import Random

from blender_device_setup import parse_cf_args


def palette():
    global brass, gold, felt, paper, oak, dark, ink, silk, enamel, teak
    brass = r.surface("Fittings", "ad6236", 0.26, 0.72, grain=("db9751", 155, 0.0008))
    gold = r.surface("Fire gilt", "f8bf63", 0.22, 0.78)
    felt = r.surface("Blotter", "143c40", 0.8, grain=("256066", 620, 0.007))
    paper = r.surface("Sized rag", "c5ad87", 0.73, grain=("fff4d7", 290, 0.0036))
    oak = r.surface("Oak", "773424", 0.34, grain=("c16a3c", 20, 0.004))
    dark = r.surface("Walnut", "280d11", 0.36, grain=("66352c", 33, 0.002))
    teak = r.surface("Teak", "4b231b", 0.31, grain=("bf7146", 14, 0.007))
    ink = r.surface("Iron gall", "3a2a25", 0.52, grain=("826245", 396, 0.002))
    silk = r.surface("Vermilion", "b2081b", 0.3, 0.09, grain=("ff2738", 320, 0.002))
    enamel = r.surface("Atlantic enamel", "0e2737", 0.29, 0.19, grain=("224b5e", 3, 0.004))


def paper_block(location, angle, stitched):
    # The same folio form as the open book at the observatory window. The
    # sheet's edges, letters, foxing and cracks all follow the swell of the page.
    rng = Random(54)
    weak = r.surface("Brittle edges", "95643a", 0.7, grain=("efd398", 90, 0.005))
    stain = r.surface("Foxing", "996039", 0.77, grain=("d09f6a", 190, 0.004))
    seam = r.surface("Stitch holes", "280d0e", 0.94)
    parent = r.obj("Fold", xyz=location)
    parent.rotation_euler.z = angle
    leaves = r.Workshop()
    leaves.box(0, 0, 0.004, 0.342, 0.26, 0.008, dark if stitched else silk, 0.002)

    def warp(x, y):
        u = abs(x) / 0.163
        return 0.024 + 0.020 * sin(pi * u**0.58) - 0.002 * u + 0.0006 * u * sin(63 * y + 28 * x)

    def strip(side, a, b, y, width, mat, z=0.00042, n=2):
        for j in range(n):
            x0, x1 = (side * (a + (b - a) * s / n) for s in (j, j + 1))
            leaves.form(
                [(x, v, warp(x, v) + z) for x, v in [(x0, y), (x1, y), (x1, y + width), (x0, y + width)]],
                [(0, 1, 2, 3)],
                mat,
            )

    for side in [-1, 1]:

        def sheet(y, offset=0, length=0.163, side=side):
            return [
                (side * x, y, warp(x, y) + offset) for x in (length * (i / 60) ** 1.55 for i in range(61))
            ]

        # Solid stack with a deckle and thin individual leaves projecting from it.
        ends = []
        for y in [-0.126, 0.126]:
            ends.append([(0, y, 0.008), (0.162 * side, y, 0.008)] + list(reversed(sheet(y, -0.001, 0.162))))
        leaves.join(*ends, weak)
        for j in range(16):
            y0, y1 = -0.126 + j * 0.01575, -0.126 + (j + 1) * 0.01575
            a, b = sheet(y0), sheet(y1)
            for k in range(len(a) - 1):
                leaves.form([a[k], a[k + 1], b[k + 1], b[k]], [(0, 1, 2, 3)], paper)
        for j in range(12):
            y = 0.126 + rng.uniform(0.0002, 0.0015)
            x = side * rng.uniform(0.1621, 0.1645)
            z = 0.009 + j * 0.00102
            leaves.box(x * 0.5, 0, z, abs(x), y * 2, 0.00039, paper if j % 4 else weak)
        # Broken lines of ink. No visible cover or quotation identifies the book.
        for j in range(24):
            if j in (0, 1, 2, 9, 19) or (side == 1 and j < 7):
                continue
            y = 0.097 - j * 0.00845
            start = 0.026 + (0.012 if j in (3, 10, 20) else 0)
            end = rng.uniform(0.088, 0.135) if j in (8, 18, 23) else rng.uniform(0.134, 0.142)
            while start < end:
                stop = min(start + rng.uniform(0.006, 0.021), end)
                x = start
                while x < stop - 0.0003:
                    j1 = min(stop, x + rng.uniform(0.00083, 0.0021))
                    strip(
                        side,
                        x,
                        j1,
                        y + rng.uniform(-0.00036, 0),
                        rng.uniform(0.001, 0.0032),
                        ink,
                        z=0.00052,
                        n=1,
                    )
                    x = j1 + rng.uniform(0.0002, 0.00076)
                start = stop + 0.003
        # The fleuron sits in the open space on the page.
        for s in [-1, 1]:
            for j in range(22):
                q = j / 22
                x = 0.084 + s * (0.005 + 0.023 * q)
                y = 0.085 + 0.0018 * sin(q * tau)
                strip(side, x, x + s * 0.0012, y, 0.00051, ink, n=1)
                if j in (4, 9, 17):
                    strip(side, x, x + s * 0.0027, y + 0.0003, 0.0017, ink, n=1)
        for j in range(51):
            x = 0.084 + 0.005 * cos(j * tau / 51)
            y = 0.085 + 0.0034 * sin(j * tau / 51)
            strip(side, x, x + 0.0005, y, 0.00065, ink, n=1)
        for _ in range(145):
            x = side * (0.162 - rng.random() ** 3 * 0.15)
            y = rng.uniform(-0.125, 0.125)
            radius = rng.uniform(0.00017, 0.0014)
            leaves.form(
                [
                    (u, v, warp(u, v) + 0.00017)
                    for u, v in [
                        (x + radius * cos(j * tau / 7), y + radius * 0.85 * sin(j * tau / 7))
                        for j in range(7)
                    ]
                ],
                [tuple(range(7))],
                stain,
            )
    if stitched:
        # Graded shadows over the six eyelets are recessed at the fold.
        for i in range(6):
            y = (2.5 - i) * 0.04049691346

            def rim(radius, rise, k, y=y):
                u = radius * cos(k * tau / 32)
                v = y + radius * 1.12 * sin(k * tau / 32)
                return u, v, warp(u, v) + rise

            for j, mat in enumerate([weak, stain, ink, seam, seam, seam, seam]):
                radius = 0.00405 - j * 0.00057
                rise = 0.00048 + sin(j * pi / 5) * 0.00028
                for k in range(32):
                    leaves.form(
                        [
                            rim(radius, rise, k),
                            rim(radius, rise, k + 1),
                            rim(radius - 0.00057, rise, k + 1),
                            rim(radius - 0.00057, rise, k),
                        ],
                        [(0, 1, 2, 3)],
                        mat,
                    )
    else:
        leaves.box(0, -0.013, 0.0272, 0.007, 0.233, 0.001, silk)
        leaves.box(0, -0.143, 0.0149, 0.007, 0.04, 0.001, silk, tilt=0.72)
    leaves.finish("Handmade paper", parent)


def binding(_):
    palette()
    r.scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.03, 0.09, 0.24, 1)
    stand = r.Workshop()
    stand.box(0, 0, -0.042, 1, 0.8, 0.08, oak, 0.002)
    stand.box(0, 0, -0.001, 0.66, 0.401, 0.002, felt, 0.0007, yaw=0.13)

    # Silk bobbin and needles. The gauge on Kit's bench catches the light.
    def bobbin(pos):
        return -0.209 + 0.923 * pos, 0.102 - 0.385 * pos, 0.023

    for pos in [-0.026, 0.026]:
        stand.rod(bobbin(pos - 0.002), bobbin(pos + 0.002), 0.023, teak, n=64)
        stand.rod(bobbin(pos - 0.0007), bobbin(pos + 0.0007), 0.0232, brass, n=64)
    stand.rod(bobbin(-0.025), bobbin(0.025), 0.017, silk, n=64)
    for j in range(80):
        f = -0.024 + j * 0.0006
        stand.rod(bobbin(f), bobbin(f + 0.00068), 0.017 + 0.00063 * sin(j * 3.01) ** 2, silk, n=64)
    for j in range(4):
        a = (-0.226 + j * 0.005, -0.004, 0.001)
        b = (a[0] + 0.020, 0.063, 0.001)
        stand.rod(a, b, 0.00009, gold, 0.00084)
    stand.box(0.222, 0.079, 0.002, 0.043, 0.253, 0.004, brass, 0.001, yaw=0.079)
    for j in range(74):
        stand.box(
            0.206 + j * 0.000217,
            0.166 - j * 0.00275,
            0.00401,
            0.007 if j % 5 else 0.014,
            0.0002,
            0.00005,
            ink,
            yaw=0.079,
        )
    stand.finish("Quarterdeck")
    paper_block((0.014, -0.0035, 0), atan2(28, 76), True)
    r.cam.data.type = "ORTHO"
    r.cam.data.ortho_scale = 0.48
    r.cam.location = (0, 0, 0.55)
    r.cam.rotation_euler = (0, 0, 0)
    r.light("Bench", (-0.21, 0.07, 0.228), 1.05, (1, 0.51, 0.25), 0.113, (0, 0, 0))
    r.light("Long window", (0.31, 0.14, 0.19), 0.79, (0.21, 0.51, 1), 0.17, (0, 0, 0))
    r.glow(0.14, 0.8, 1)


def reading_room(_):
    # The deckhouse has the sill height, mullions and window spacing of reel.sound.
    palette()
    scene = r.scene
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.019, 0.044, 0.114, 1)
    r.cam.data.lens = 36 * 705 / 960
    r.cam.location = (0, -2.66, 1.23)
    r.cam.rotation_euler = (pi / 2 - 0.229, 0, 0)
    painted = r.surface("Old white paint", "736953", 0.35, grain=("edddad", 4, 0.007))
    reeds = r.surface("Broom straw", "b56d2a", 0.77, grain=("ebca80", 20, 0.03))
    light = r.surface("Reading lamp", "ffba58", 0.34, emit=6)
    blue = r.surface("Dial glass", "a1f8ea", 0.27, emit=2)
    b = r.Workshop()
    b.box(0, 0.1, 0.367, 6, 0.2, 0.734, enamel, 0.005)
    b.box(0, 0.1, 2.038, 6, 0.2, 0.33, painted, 0.005)
    b.box(0, -0.027, 0.707, 6, 0.09, 0.071, oak, 0.008)
    b.box(0, -0.042, 0.685, 6, 0.069, 0.018, brass, 0.003)
    b.box(0, -0.012, 0.052, 6, 0.033, 0.1, dark, 0.005)
    for i in range(-16, 16):
        b.box(i * 0.143, -0.017, 0.368, 0.139, 0.034, 0.57, enamel, 0.006)
        b.box(i * 0.126, -1.5, -0.026, 0.124, 3, 0.052, teak, 0.003)
    for i in range(-2, 3):
        x = -0.813 + i * 1.14 + 0.455
        b.box(x + 0.57, 0.09, 1.3, 0.23, 0.18, 1.14, enamel, 0.018)
        b.box(x, 0.037, 1.3, 0.044, 0.083, 1.14, oak, 0.004)
        b.box(x, -0.007, 1.3, 0.006, 0.006, 1.14, brass, 0.003)
        for side in [-1, 1]:
            xx = x + side * 0.458
            b.box(xx, 0.007, 1.3, 0.052, 0.065, 1.14, teak, 0.01)
            b.box(xx - 0.021 * side, -0.025, 1.3, 0.017, 0.021, 1.14, brass, 0.004)
            for j in range(8):
                z = 0.779 + j * 0.15
                b.rod((xx, -0.025, z), (xx, -0.033, z), 0.009, gold, 0.005)
        b.box(x, -0.032, 0.752, 0.991, 0.098, 0.041, teak, 0.009)
        b.box(x, -0.072, 0.744, 1, 0.024, 0.012, gold, 0.003)
    b.box(-1.83, -1.45, 1.1, 0.23, 3, 2.2, enamel)
    b.box(1.83, -1.45, 1.1, 0.23, 3, 2.2, enamel)
    b.box(0, -1.45, 2.23, 3.7, 3, 0.08, painted)
    b.finish("Cabin, sills and swept deck")
    # Sweeping finished, the broom has been propped up against the wall.
    b.rod((0.32, -0.27, 0.09), (0.37, -0.041, 1.443), 0.017, oak, 0.014)
    rng = Random(6320)
    for j in range(174):
        x = 0.295 + rng.uniform(-0.112, 0.112)
        y = -0.28 + rng.uniform(-0.047, 0.047)
        b.rod((x, y, 0.002), (0.32 + (x - 0.295) * 0.44, -0.27 + (y + 0.28) * 0.36, 0.172), 0.004, reeds, n=5)
    for j in range(8):
        b.rod((0.26, -0.299, 0.115 + j * 0.006), (0.381, -0.299, 0.115 + j * 0.006), 0.006, silk)
    b.finish("Broom")
    # Table and the set that carried the call.
    b.box(-0.437, -1.879, 0.75, 0.84, 0.57, 0.068, teak, 0.014)
    b.box(-0.437, -1.879, 0.749, 0.845, 0.573, 0.014, brass, 0.003)
    for x in [-0.774, -0.102]:
        for y in [-1.68, -2.078]:
            b.cyl(x, y, 0, 0.035, 0.727, oak, 0.041)
    b.box(-0.293, -1.915, 0.786, 0.445, 0.363, 0.004, felt, 0.001)
    b.box(-0.466, -1.68, 0.902, 0.31, 0.139, 0.23, dark, 0.018)
    b.box(-0.466, -1.751, 0.902, 0.287, 0.025, 0.209, brass, 0.008)
    b.box(-0.466, -1.761, 0.902, 0.277, 0.018, 0.193, enamel, 0.008)
    for j in range(10):
        x = -0.589 + j * 0.011
        b.box(x, -1.773, 0.904, 0.006, 0.011, 0.146, brass, 0.002)
    b.box(-0.406, -1.773, 0.956, 0.119, 0.011, 0.054, light, 0.002)
    for j in range(19):
        b.box(-0.46 + j * 0.006, -1.779, 0.944, 0.001, 0.003, 0.022 if j % 3 else 0.047, dark)
    b.box(-0.387, -1.782, 0.956, 0.003, 0.003, 0.053, silk)
    for x in [-0.447, -0.371]:
        b.rod((x, -1.775, 0.87), (x, -1.80, 0.87), 0.028, brass)
        b.rod((x, -1.80, 0.87), (x, -1.81, 0.87), 0.024, enamel)
        b.box(x, -1.811, 0.88, 0.003, 0.002, 0.019, gold)
    for j in range(3):
        b.rod(
            (-0.464 + j * 0.015, -1.775, 0.826),
            (-0.464 + j * 0.015, -1.78, 0.826),
            0.004,
            blue if j == 0 else brass,
        )
    b.rod((-0.533, -1.68, 1.017), (-0.433, -1.68, 1.424), 0.004, brass, 0.0017)
    x, y = -0.226, -1.709
    b.cyl(x, y, 0.784, 0.061, 0.012, brass, 0.052)
    b.cyl(x, y, 0.796, 0.023, 0.083, oak, 0.011)
    b.cyl(x, y, 0.879, 0.033, 0.009, gold)
    b.box(x, y, 0.945, 0.087, 0.056, 0.136, brass, 0.02)
    b.box(x, y - 0.024, 0.945, 0.077, 0.018, 0.121, enamel, 0.005)
    for j in range(8):
        b.box(x, y - 0.035, 0.9 + j * 0.013, 0.072, 0.007, 0.005, gold, 0.002)
    b.box(x, y - 0.039, 0.945, 0.009, 0.007, 0.109, brass, 0.002)
    b.finish("Ferry band")
    paper_block((-0.268, -1.931, 0.788), -0.127, False)
    # An oil lamp hangs to the left of the blind and lights the desk.
    x, y = -1.174, -0.686
    b.cyl(x, y, 1.005, 0.116, 0.034, enamel, 0.123)
    b.cyl(x, y, 1.039, 0.109, 0.016, brass, 0.086)
    b.cyl(x, y, 1.055, 0.084, 0.208, light, 0.073)
    for j in range(7):
        b.cyl(x, y, 1.071 + j * 0.028, 0.088, 0.005, brass)
    b.cyl(x, y, 1.263, 0.119, 0.086, enamel, 0.067)
    b.cyl(x, y, 1.305, 0.101, 0.011, brass, 0.095)
    b.cyl(x, y, 1.349, 0.049, 0.04, brass)
    b.cyl(x, y, 1.389, 0.012, 0.83, brass)
    for j in range(6):
        a = j * pi / 3
        b.cyl(x + 0.097 * cos(a), y + 0.097 * sin(a), 1.033, 0.007, 0.251, brass)
    b.finish("The light on the ferry")
    r.light("Mantle", (x + 0.1, y - 0.078, 1.191), 18, (1, 0.437, 0.133), 0.14, kind="POINT")
    r.light("Table pool", (-0.68, -1.78, 1.52), 7.2, (1, 0.567, 0.236), 0.52, (-0.28, -1.948, 0.788))
    r.light("Ceiling bounce", (0.84, -1, 2.14), 22, (1, 0.565, 0.256), 0.74, (0, 0, 0))
    window = r.light(
        "Moon through the blind", (-0.12, 0.47, 1.87), 0, (0.24, 0.64, 1), 1.04, (-0.08, -1, 0.5)
    )
    window.visible_camera = False
    for f, e in [(1, 0), (2, 91)]:
        window.data.energy = e
        r.key(window.data, f, "energy")


if __name__ == "__main__":
    cf, extra = parse_cf_args()
    inputs = Path(cf.inputs).resolve()
    sys.path.insert(0, str(inputs))
    import reel as r

    r.SHOTS = {"binding": (binding, 1), "ferry": (reading_room, 2)}
    parser = argparse.ArgumentParser()
    parser.add_argument("shot", choices=r.SHOTS)
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--samples", type=int, default=128)
    parser.add_argument("--frames")
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int)
    parser.add_argument("--no-render", action="store_true")
    args = parser.parse_args(extra)
    args.blend = True
    args.frames = args.frames or ("1" if args.shot == "binding" else "1,2")
    out = Path(cf.out).resolve()
    out.mkdir(exist_ok=True, parents=True)
    r.render(args, inputs, out)
