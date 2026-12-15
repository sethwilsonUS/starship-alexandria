"""Weather on the other side of the door.

Low-frequency, directional deposits to break up the grid. The pieces stay
under the rugs and tools, on dry, walkable terrain. Nothing here is a wall.
"""

import json
from math import cos, sin, pi, tau
from pathlib import Path
import sys
import time

from blender_device_setup import configure_cycles_gpu, parse_cf_args

cf, modes = parse_cf_args()
preview = "preview" in modes
sys.dont_write_bytecode = True
sys.path.insert(0, cf.inputs)
sys.argv = ["bake", "--", "--out", cf.out]
from bake import (
    scene,
    pieces,
    stamp,
    atlas,
    U,
    R,
    pick,
    material,
    iron,
    bronze,
    gold,
    chain,
    dark,
    void,
    trim,
    slate,
    rock,
    oak,
    walnut,
    burl,
    moss,
    turf,
    scarlet,
    carpet,
    page,
    leaf,
    growth,
    disc,
    rod,
    slab,
    box,
    solid,
    stroke,
)

pieces.clear()
frost = material("Wind crust", "e8f2f8", "8cb7d2", freq=1.6)
blue = material("Old ice", "a5d3e3", "366791", freq=3.5)
sun = material("Dune crest", "f7d49b", "d9a666", freq=2.1)
lee = material("Sandstone", "dfb477", "a76b47", freq=1.6)
soil = material("River silt", "36412e", "201c17")
grain = material("Driftwood", "8a694d", "4a423b", freq=3)
wash = material("Brine", "14506f", "092944", metal=0.19, gloss=0.27, freq=1.6)
patina = material("Eroded gold", "d59653", "553e38", metal=0.4, freq=4.2)


def drift(snow):
    # Sculpt the top and the shaded side of a ridge separately. Secondary
    # skims pick up its bearing but trail off on different ends.
    crest, flank = (frost, blue) if snow else (sun, lee)
    for j in range(16):
        y = j * 8 - 65
        x = U(-47, 42)
        w = U(48, 126) * (0.65 + 0.38 * cos(j * pi / 8 + pi))
        depth = U(10, 34) if j in [4, 5, 8, 11] else U(1.5, 10)
        height = U(2.3, 8.7)
        phase = U(0, tau)
        previous = None
        for i in range(29):
            a = i / 28
            t = x + (2 * a - 1) * w
            part = sin(a * pi)
            v = y + 6 * sin(a * 4 + phase) - 0.19 * t + U(-0.75, 0.75)
            d = part * depth * U(0.8, 1.17)
            z = part * height
            section = [(t, v - d * 0.71, 0), (t, v, z), (t, v + d * 0.29, 0)]
            if previous:
                for k, m in [(0, crest), (1, flank)]:
                    solid(previous[k : k + 2] + section[k : k + 2], [(0, 1, 3, 2)], m)
            previous = section
    for j in range(39):
        x, y = U(-138, 121), U(-50, 50)
        l = U(2, 20)
        rod((x, y, 0), (x + l, y - 0.21 * l, 0), U(0.3, 1.3), pick([crest, flank]), 5, 0.1)


def fissure(x, y, a, w, n, roots=False, seed=0):
    # The fault narrows at the tip. Veins on its exposed edge catch the
    # light. Use a 3D cross-section, so that a passing lantern can rake it.
    offset = U(-0.2, 0.2)
    for j in range(n):
        d = w * (1 - j / n)
        t = a + U(-0.69, 0.69) + offset
        length = U(5, 16)
        u, v = x + length * cos(t), y + length * sin(t)
        rod((x, y, 1), (u, v, 1), d, soil if roots else dark, 5, d * 0.83)
        rod(
            (x, y - d, 0.9),
            (u, v - d, 0.9),
            max(0.36, 0.38 * d),
            pick([oak, burl] if roots else [trim] + rock),
            6,
        )
        if j and not seed and j % 3 == 1:
            fissure(x, y, t + pick([-1.12, 1.12]), d * 0.57, R(2, 4), roots, 1)
        if d > 1.6 and R(0, 1):
            for _ in range(R(2, 6)):
                px, py = x + U(-16, 16), y + U(-11, 11)
                r = U(0.5, 1.7) * d
                slab(
                    [(px - r, py), (px, py - 0.45 * r), (px + 0.6 * r, py + 0.61 * r)],
                    0,
                    0.41 * r,
                    pick([soil, oak] if roots else rock + slate),
                )
        if roots and d > 1:
            leaf(x, y, 3, U(4, 17), U(0, tau))
        x, y = u, v


def subsidence(roots):
    for i in [-1, 1]:
        fissure(-20, 8, -0.23 + pi * (i == 1), 5, 12 if i == -1 else 10, roots)
    for x, y, t in [(-32, 11, 1.2), (16, 0, -1.16), (55, -10, 0.97), (-91, 22, -2.28)]:
        fissure(x, y, t, U(2, 3.8), 6, roots)
    if roots:
        for x, y in [(-72, 15), (-33, 28), (49, -10), (79, -19)]:
            growth(x, y, U(0.5, 0.86), 3, count=38)


def boardwalk(crosswise):
    for j in range(6 if crosswise else 8):
        width = 16 if crosswise else 20
        c = (j - (2.5 if crosswise else 3.5)) * width
        l = U(79, 183 if crosswise else 107)
        o = U(-31, 37)

        def p(t, a):
            return (o + t, c + a) if crosswise else (c + a, o + t)

        w = U(1.1, 6.1)
        pts = [
            p(-l / 2, -w),
            p(-l / 4, -w * 0.79),
            p(l * 0.17, -w * 1.1),
            p(l / 2, -w * 0.17),
            p(l * 0.23, w * 0.54),
            p(-l * 0.37, w),
        ]
        slab(pts, 0, 1, wash if crosswise else walnut)
        for side in [-1, 1]:
            rod(
                (*p(-l * 0.33, w * side), 1),
                (*p(l * 0.31, w * 0.57 * side), 2),
                1.5,
                pick([grain, bronze] if crosswise else [burl, oak]),
                5,
                0.3,
            )
        for k in range(6):
            t = U(-0.36, 0.45) * l
            v = U(-6, 7)
            slab(
                [p(t, v), p(t + U(6, 24), v + 0.61), p(t + 3, v + 1.71)],
                1,
                U(0.21, 1.5),
                pick([walnut, grain, iron] if crosswise else [burl, walnut, oak]),
            )
    for i in range(6):
        x, y = U(-76, 76), U(-45, 45)
        disc(x, y, 0, U(1.6, 2.7), 1.1, bronze, 7)


def rewild():
    # Two sinuous roots, lower foliage and tiny scraps of fallen blossom.
    for j in range(2):
        pts = []
        for i in range(23):
            t = i / 22
            x = -133 + 258 * t
            y = 38 - 76 * t + 12 * sin(t * 10 + j * 0.7) + 14 * j
            pts.append((x, y, 2))
            for k in range(10):
                d = sin(t * pi) * U(0.75, 1.37)
                u, v = x + U(-13, 13), y + d * U(-23, 23)
                leaf(u, v, 1, U(6, 16) * d + 1.4, U(0, tau), pick(turf + moss))
                if not R(0, 7):
                    disc(u + U(-16, 20), v + U(-16, 20), 6, U(1.4, 3.7), 0.9, page, 6)
        stroke(pts, 1.68, soil)
    for i in range(12):
        t = i / 12
        x, y = -87 + t * 178, 36 - t * 60
        for j in range(9):
            a = tau * j / 9
            leaf(x, y, 3, U(9, 20), a, pick(turf))


def footlights():
    # A scuffed and interrupted gold line along the front of the orchestra
    # pit, with two sections of foliate brass and fallen rose petals.
    for r, b, m in [(130, 2.5, patina), (139, 1.2, bronze), (151, 3.3, patina), (158, 0.85, gold)]:
        for start, end in [(-1.22, -0.76), (-0.73, -0.38), (-0.3, 0.52), (0.73, 1.18)]:
            pts = [
                (r * sin(t), 0.71 * r * cos(t) - 64, 2)
                for t in (start + (end - start) * j / 18 for j in range(19))
            ]
            stroke(pts, b, m, 5)
    for i in range(13):
        t = -1.11 + i * 0.19
        if i in [4, 9]:
            continue
        x, y = 145 * sin(t), 102 * cos(t) - 64
        box(x, y, 2, 7, 7, 1.7, bronze, 0.41, pi / 4 - t)
        disc(x, y, 3, 1.8, 0.6, chain, 6)
    for i in range(38):
        x, y = U(-129, 92), U(-38, 51)
        leaf(x, y, 1, U(2, 8), U(0, tau), pick([scarlet, carpet]))


for name, draw in [
    ("grain", lambda: boardwalk(False)),
    ("crack", lambda: subsidence(False)),
    ("roots", lambda: subsidence(True)),
    ("bracken", rewild),
    ("salt", lambda: boardwalk(True)),
    ("foils", footlights),
    ("driven", lambda: drift(True)),
    ("ochre", lambda: drift(False)),
]:
    stamp(name, draw)

gpu = configure_cycles_gpu(samples=6 if preview else 96, require_gpu=True)
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.adaptive_threshold = 0.015
scene.render.use_persistent_data = False
start = time.perf_counter()
atlas("weathering", "weathering", supersample=1 if preview else 2, save_master=not preview)
(Path(cf.out) / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - start, 3)), indent=2)
)
