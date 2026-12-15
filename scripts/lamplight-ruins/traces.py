"""Broken thresholds and small lives left behind.

The largest items are ground reliefs. Perspective, the bearing of the light
and one floor bay = 80 projected pixels are inherited from the eight ruins.
No facades, vertical equipment or alternate collision tiles live here.
"""

import json
from math import sin, cos, pi, tau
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
    stamp,
    pieces,
    atlas,
    U,
    pick,
    R,
    material,
    solid,
    slab,
    box,
    rod,
    ring,
    disc,
    stroke,
    leaf,
    growth,
    ink,
    oak,
    walnut,
    burl,
    rock,
    iron,
    bronze,
    gold,
    chain,
    trim,
    slate,
    page,
    leather,
    teal,
    moss,
    scarlet,
    rubble,
    carpet,
    void,
    dark,
    manuscript,
    marble,
)

pieces.clear()
weathered = material("Oak bleached by the tide", "b49a73", "4e4641", freq=7)
rope = material("Hemp", "be9158", "654020", freq=13)
rust = material("Oxide", "ad603a", "46201e", freq=4)
glacier = material("Ice", "8accdb", "234575", 0.24, 0.17, freq=3)
snow = material("Snow melt", "e4f4ff", "9dc5d1", freq=4)
silt = material("Sand", "edbd7f", "99603b", freq=2.2)
kaolin = material("Unfired kaolin", "ded6b4", "ae9f77", freq=3)
earth = material("Soil", "3b3328", "1f1916")
tawny = material("Parched ochre", "e39e4d", "91392b", freq=4)
storm = material("Lost glass", "3d7c97", "1b2945", 0.44, 0.14)
salt = material("Milk glass", "e5e4d8", metal=0.17, gloss=0.24)
wine = material("Old velvet", "b32342", "4d1422", freq=8)
lilac = material("Delphinium", "c8a7fc")
reeds = material("Bracken", "9ba247", "486638", freq=2)
rainbow = [
    material("Enamel", c, metal=0.26, gloss=0.19, emit=0.28)
    for c in ("d16962", "f7bf66", "75d7d7", "4d71c8", "9675d5")
]
shale = [
    material("Granite", c, "343438", freq=3.5) for c in ("837c74", "bca98c", "8f877a", "baae8e")
]


def scar(x, y, a, length, width, m=void, branch=1):
    """Paired edges narrow over the last thirds of the fault."""
    start = (x, y)
    n = max(4, round(length / 12))
    for i in range(n):
        k = width * (1 - i / n)
        a += U(-0.6, 0.6)
        l = length / n * U(0.74, 1.14)
        x += l * cos(a)
        y += l * sin(a)
        rod((*start, 1), (x, y, 1), k, m, 5, max(0.17, k * 0.81))
        if i == n // 2 and branch:
            scar(x, y, a + pick((-1.1, 1.1)), length * 0.38, width * 0.4, m, branch - 1)
        start = (x, y)


def mound(x, y, rx, ry, h, m, jitter=0.17):
    n = 31
    edge = []
    for i in range(n):
        a, r = tau * i / n, U(1 - jitter, 1 + jitter)
        edge.append((x + rx * r * cos(a), y + ry * r * sin(a), 0))
    v = (
        edge
        + [(x * 0.37 + a * 0.63, y * 0.37 + b * 0.63, h * U(0.56, 0.93)) for a, b, _ in edge]
        + [(x, y, h)]
    )
    f = []
    for i in range(n):
        j = (i + 1) % n
        f.extend([(i, j, n + j, n + i), (i + n, j + n, 2 * n)])
    solid(v, f, m)


def grain(x, y, rx, ry, count, radius, palette, z=0):
    for i in range(count):
        a, r = U(0, tau), U(0.31, 1.15)
        d = U(0.19, 1.05) * radius * (1.42 - 0.92 * r)
        u, v = x + rx * r * cos(a), y + ry * r * sin(a)
        n = R(3, 6)
        pts = [
            (
                u + d * cos(a + tau * j / n) * U(0.58, 1.27),
                v + d * sin(a + tau * j / n) * U(0.45, 0.97),
            )
            for j in range(n)
        ]
        slab(pts, z, max(0.28, d * U(0.22, 0.79)), pick(palette))


def arc(x, y, z, r, a, length, b, m, ratio=1, n=32):
    stroke(
        [
            (x + r * cos(a + length * j / n), y + r * sin(a + length * j / n) * ratio, z)
            for j in range(n + 1)
        ],
        b,
        m,
        7,
    )


def thorn(x, y, z, r, a, m):
    slab(
        [
            (x, y),
            (x + r * cos(a), y + r * sin(a)),
            (x + r * 0.54 * cos(a + 0.85), y + r * 0.54 * sin(a + 0.85)),
        ],
        z,
        1.4,
        m,
    )


def splinter(x, y, z, l, w, a, m, cut=burl):
    def point(u, v):
        return x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)

    shape = [(-l / 2, -w / 2), (l / 2, -w / 2)]
    for j in range(1, 8):
        shape.append((l / 2 - (U(0.1, 0.34) if j % 2 else U(0, 0.1)) * l, w * (j / 7 - 0.5)))
    shape.append((-l / 2, w / 2))
    slab([point(u, v) for u, v in shape], z, w * 0.42, m, 0.3)
    for j in range(3):
        v = U(-0.41, 0.41) * w
        rod(
            (*point(U(-0.4, 0) * l, v), z + w * 0.42),
            (*point(U(0.07, 0.28) * l, v), z + w * 0.42),
            0.55,
            cut,
            4,
        )


def lunettes(x, y, z):
    for side in [-1, 1]:
        ring(x + 6.4 * side, y, z, 5.8, 0.81, chain, ratio=0.78)
        disc(x + 6.4 * side, y, z - 0.55, 4.6, 0.8, storm, 18)
        rod((x + 12 * side, y, z), (x + 2 * side, y - 13, z + 1), 0.79, gold)
    rod((x - 2, y, z), (x + 2, y, z), 0.86, chain)


def fallen_stack():
    # A cabinet fell on its face. Its loose catalogue drawers have skated
    # past a jumble of books. The archivist's spectacles are among the tabs.
    grain(-10, -4, 125, 57, 116, 5, [walnut, oak, burl, leather[1]])
    splinter(-12, 1, 1, 171, 18, -0.37, oak)
    splinter(-29, -20, 1, 166, 11, -0.32, walnut)
    splinter(73, 2, 0, 92, 9, 0.25, burl)
    for i in range(13):
        x, y = -84 + i * 9.8, 7 - 3.6 * i
        z, w = U(2, 5), U(6, 9)
        a = -0.34 + U(-0.22, 0.12)
        m = pick(leather)
        box(x, y, z + 7, w, 30, 10, m, 0.73, a)
        box(x, y, z + 12, w - 2, 26, 1, m, 0.23, a)
        for j in [9, 13]:
            box(x - j * sin(a), y + j * cos(a), z + 13, w * 0.9, 1, 1.1, gold, 0.22, a)
    for x, y, a in [(-20, 19, -0.25), (25, 9, 0.03), (63, 25, -0.46)]:
        box(x, y, 3, 38, 26, 6, oak, 1, a)
        for j in (-12, 12):
            box(x - j * sin(a), y + j * cos(a), 9, 40, 3, 9, burl, 0.55, a)
        for j in (-18, 18):
            box(x + j * cos(a), y + j * sin(a), 9, 3, 25, 9, walnut, 0.45, a)
        box(x - 12 * sin(a), y + 12 * cos(a), 13, 12, 4, 3, gold, 0.7, a)
        for j in range(4):
            box(x, y, 7 + j, 25, 15, 1, kaolin, 0.2, a + U(-0.2, 0.2))
    for j in range(9):
        x, y, a = U(-40, 32), U(37, 60), U(-1, 1)
        box(x, y, j + 1, 20, 12, 0.9, kaolin, 0, a)
        box(x, y, j + 1.55, 11, 1.7, 0.6, ink, 0, a)
    lunettes(27, 10, 13)
    growth(-104, 20, 0.74, count=47)
    growth(-78, 38, 0.4, count=24)


def shattered_rose():
    # The rose still reads from the remaining seven lobes. Missing lead
    # and coloured splinters make the centre of the impact directional.
    x, y = -18, -3
    for k in range(7):
        scar(x, y, tau * k / 7, U(78, 116), U(1.2, 3.5))
    grain(x, y, 114, 74, 146, 8, slate + rock)
    for r, b, m in [(60, 8, slate[2]), (59, 4.5, trim), (53, 1, gold), (66, 2.4, rock[3])]:
        arc(x, y, 4, r, 1.22, 4.46, b, m, n=48)
    for r, m in [(18, iron), (15, gold), (8, bronze)]:
        ring(x, y, 7, r, 2.1, m)
    for i in range(10):
        a = 1.52 + i * tau / 10
        u, v = x + 36 * cos(a), y + 36 * sin(a)
        if i >= 7:
            continue
        ring(u, v, 7, 11.6, 1.7, iron, n=22)
        disc(u, v, 2, 10, 2.5, rainbow[i % 5], 16)
        ring(u, v, 7, 9.8, 0.9, gold, n=22)
        rod((x + 18 * cos(a), y + 18 * sin(a), 6), (u, v, 6), 1.4, bronze)
        rod((u, v, 6), (x + 54 * cos(a), y + 54 * sin(a), 6), 1.4, bronze)
        if i < 6:
            b = a + pi / 10
            rod(
                (x + 35 * cos(b), y + 35 * sin(b), 6),
                (x + 51 * cos(b), y + 51 * sin(b), 6),
                2.15,
                trim,
            )
    for i in range(44):
        a, r = U(-0.51, 1.1), U(21, 118)
        thorn(x + r * cos(a), y + r * sin(a) * 0.7, U(1, 5), U(4, 17), a, pick(rainbow + [iron]))
    arc(1, 7, 6, 68, 0, 0.55, 6, rock[3])
    arc(2, 8, 6, 60, 0, 0.47, 1.7, gold)
    arc(13, 18, 5, 55, 0.6, 0.32, 5, trim)


def frieze():
    # Broken ionic cornice flattened to a shallow ruin across the flagstones.
    for a in [0.3, 1.7, 3.5, 4.2]:
        scar(-32, 0, a, U(70, 124), 3)
    grain(0, -3, 134, 70, 248, 11, shale + slate)
    for x, y, a, l in [(-55, 9, 0.15, 79), (24, 14, -0.13, 58), (84, -9, -0.6, 46)]:

        def beam(v, z, w, h, m):
            box(x - v * sin(a), y + v * cos(a), z, l, w, h, m, 1, a)

        beam(0, 5, 40, 9, shale[0])
        beam(-18, 8, 7, 12, shale[3])
        beam(14, 10, 10, 12, shale[2])
        beam(8, 12, 3, 7, trim)
        beam(4, 12, 2, 5, bronze)
        for k in range(int(l / 9)):
            t = 4 - l * 0.5 + k * 9
            box(x + t * cos(a) + 5 * sin(a), y + t * sin(a) - 5 * cos(a), 11, 6, 14, 6, trim, 1, a)
    for x, y, s in [(-60, -28, 1), (-11, -32, -1)]:
        for j in range(17):
            d, a = 23 - j, j * 0.54
            box(x + s * d * cos(a), y + d * sin(a), 8, 8, 7, 11, pick(shale), 0.86, s * a)
        disc(x, y, 1, 6, 13, bronze)
    for x, y, s in [(-95, -16, 0.8), (-75, 35, 0.94), (-45, 45, 0.63), (85, 25, 0.6)]:
        growth(x, y, s, count=50)
    for i in range(29):
        rubble(U(-36, 63), U(-51, -19), U(2, 10))


def blossom(x, y, z, r, m=lilac):
    for i in range(5):
        a = tau * i / 5
        disc(x + 0.42 * r * cos(a), y + 0.42 * r * sin(a), z, r * 0.31, 1.3, m, 7)
    disc(x, y, z + 1, r * 0.23, 1.4, gold, 8)


def arbor():
    # A lattice torn out of the conservatory and put to use by the vines.
    grain(0, 1, 122, 67, 144, 6, [earth, moss[0], reeds])
    for x, y in [(-63, 23), (-20, -21), (56, 5)]:
        mound(x, y, 49, 30, 4, earth, 0.38)
    for r, b, m in [(64, 4, iron), (60, 1.5, bronze), (47, 2, iron)]:
        arc(24, 16, 6, r, -pi, pi, b, m, ratio=1.15)
    for i in range(11):
        a = pi * i / 10
        rod((24, 16, 6), (24 + 62 * cos(a), 16 - 72 * sin(a), 6), 1.21, bronze)
    rod((-48, 18, 6), (100, 18, 6), 4, iron)
    rod((-104, 26, 6), (-40, 17, 6), 4, iron)
    arc(-85, 35, 5, 21, pi, pi, 2, bronze)
    for x, y, s in [
        (-90, 17, 0.86),
        (-52, -7, 1.04),
        (-32, -34, 0.74),
        (-28, 27, 1.07),
        (59, 21, 1.23),
        (97, -3, 0.86),
        (110, -16, 0.5),
    ]:
        growth(x, y, s, 5, count=68)
        for _ in range(5):
            blossom(x + U(-12, 12), y + U(-9, 9), U(14, 18), U(3, 8), pick([salt, lilac]))
    for i in range(5):
        a = U(-2, 1)
        for j in range(5):
            leaf(-69 + i * 6, 33, 3, U(11, 26), a + j * 0.6, reeds)
    for i in range(19):
        thorn(U(-5, 49), U(-35, 30), U(2, 7), U(5, 18), U(-pi, pi), storm)


def fishing_net():
    # Storm-torn sections of a pier and an unclaimed seine. The float line
    # forms a soft curve against the angular timbers.
    grain(0, 3, 129, 64, 115, 6, [weathered, walnut, iron])
    for i in range(6):
        x, y = -96 + U(-5, 35), -38 + i * 12
        splinter(x + 35, y, 0, U(70, 121), 11, U(-0.05, 0.07), walnut, weathered)
    splinter(-32, -7, 3, 153, 12, 0.47, weathered, walnut)
    splinter(-39, 16, 5, 130, 13, -0.62, oak, weathered)
    splinter(78, -17, 0, 86, 8, 2.8, weathered, walnut)

    def knot(i, j):
        return (
            i * 9 + j * 4 + 10 * sin(j * 0.53) - 29,
            j * 8 - 36 + 14 * sin(i * 0.47 + j * 0.16),
            9 + 3 * sin((i + j) * 0.67) + 2 * sin(j),
        )

    for i in range(14):
        for j in range(8):
            if i + j >= 18 or (4 <= i <= 7 and j <= 3):
                continue
            rod(knot(i, j), knot(i + 1, j), 0.68, rope)
            rod(knot(i, j), knot(i, j + 1), 0.68, rope)
    for i in range(15):
        rod(knot(i, 0), knot(i + 1, 0), 1.55, rope)
        if i % 2 == 0:
            x, y, z = knot(i, 0)
            disc(x, y, z, 5.2, 4, salt if i % 4 else scarlet, 14, 3.8)
    for i in range(4):
        ring(65, 37, 2 + i, 16 + i * 2.8, 1.9, rope, ratio=0.81)
    stroke([(55, 25, 3), (29, 15, 8), (-12, 32, 8), (-52, 30, 3)], 2, rope)
    for j in range(8):
        ring(-89 + j * 6, 34 + 9 * sin(j * 0.52), 4, 4, 1.25, rust, ratio=0.7)


def fan():
    # A torn sunset flat. The proscenium's gold sunburst survives as rays
    # of a fan, its red silk disintegrating along the fracture.
    grain(0, 3, 129, 66, 137, 7, [wine, carpet, walnut, iron])
    for a in [0.46, 1.38, 3.02, 4.3, 5.8]:
        scar(4, 3, a, 88, 2.5, walnut)
    splinter(-43, 0, 0, 112, 10, 0.4, walnut)
    splinter(67, 14, 0, 114, 9, -0.32, bronze)
    x, y = -7, 29
    for j in range(18):
        if j in [5, 13, 15]:
            continue
        a, b = -0.96 * pi + j * 0.157, -0.96 * pi + (j + 1) * 0.157
        r = U(74, 88) if j not in [4, 6, 14, 16] else U(31, 57)

        def point(t, d, z):
            return x + cos(t) * d * 1.28, y + sin(t) * d, z

        rod((x, y, 5), point(a, r, 6), 1.8, gold)
        for t, end, z, z2 in [(a, (a + b) * 0.5, 5, 10), ((a + b) * 0.5, b, 10, 5)]:
            solid(
                [point(t, 14, 5), point(end, 14, 5), point(end, r, z2), point(t, r, z)],
                [(0, 1, 2, 3)],
                wine,
            )
            for d in [0.43, 0.83, 0.95]:
                rod(point(t, r * d, z), point(end, r * d, z2), 0.9, chain)
        if j % 3 == 0:
            disc(*point((a + b) / 2, r * 0.64, 10), 3.5, 1.3, gold, 12)
    for r, m in [(19, bronze), (15, gold), (12, carpet), (8, gold)]:
        disc(x, y, 13 - r * 0.36, r, 5, m, 24)
    for j in range(13):
        ring(x + 4 + j * 6, y + 12 + 4.5 * sin(0.57 * j), 4, 3.9, 1.25, bronze, ratio=0.7)
    for i in range(32):
        thorn(U(41, 105), U(-44, 20), 2, U(3, 14), U(-pi, pi), pick([carpet, wine, gold]))


def gnomon():
    # A broken bronze sundial just visible through fractured ice.
    grain(0, -1, 142, 71, 186, 7, [glacier, snow, storm])
    for a in [0.1, 0.93, 1.95, 3.17, 3.75, 4.18, 5.26]:
        scar(-14, -5, a, U(74, 132), U(1.6, 4), dark)
    for r, b, m in [
        (70, 4, iron),
        (68, 2.1, bronze),
        (62, 1.4, gold),
        (45, 2, iron),
        (41, 1, bronze),
    ]:
        arc(-14, -4, 4, r, 0.61, 4.84, b, m, ratio=0.8, n=52)
    for i in range(37):
        a = 0.61 + i / 36 * 4.84

        def point(d, z):
            return -14 + d * cos(a), -4 + d * sin(a) * 0.8, z

        rod(point(46 if i % 3 == 0 else 54, 3), point(68, 4), 1.4, bronze)
        if i % 3 == 0:
            disc(*point(48, 4), 2.35, 2, chain)
    for j in range(21):
        thorn(
            U(-10, 75), U(-50, 34), U(1, 5), U(10, 31), U(-pi, pi), pick([glacier, storm, glacier])
        )
    rod((-17, -3, 8), (86, -22, 8), 5, bronze, 10, 1.1)
    disc(-14, -4, 2, 17, 7, iron, 24)
    disc(-14, -4, 9, 10, 4, bronze)
    for x, y, r in [(-80, 23, 42), (-29, 45, 33), (99, -22, 31), (75, 0, 18)]:
        mound(x, y, r, r * 0.65, 11, snow)
        grain(x, y, r * 1.32, r, 48, 5, [glacier, snow])


def potters():
    # An inlaid star of the old cistern under a drift. Two jars are broken,
    # but the rims still point the way to the water.
    grain(2, -4, 128, 62, 177, 6, [silt, kaolin, rust])
    for a in [0.47, 1.6, 3.46, 4.78]:
        scar(12, 0, a, U(70, 111), 2, tawny)
    for i in range(12):
        a, b = i * tau / 12, (i + 1) * tau / 12

        def vertex(t, r):
            return 68 * r * cos(t), 56 * r * sin(t)

        if i != 2:
            slab(
                [vertex(a, 1), vertex((a + b) / 2, 0.63), (0, 0), vertex(a - pi / 12, 0.63)],
                0,
                2.6,
                teal if i % 2 else marble,
            )
            slab([vertex(a, 1), vertex((a + b) / 2, 0.63), vertex(b, 1)], 0, 2, kaolin)
            rod((*vertex(a, 1), 2), (*vertex(b, 1), 2), 2.1, bronze)
    for r, m in [(24, bronze), (19, tawny), (14, teal)]:
        disc(0, 0, 4 - r * 0.1, r, 2, m, 12)
    for x, y, r in [(-71, -11, 42), (-34, 34, 48), (41, -31, 40), (92, 17, 36)]:
        mound(x, y, r, r * 0.51, 7, silt)
    for x, y, s in [(-71, 8, 1.2), (58, 21, 0.88)]:
        for j in range(19):
            a, r = U(0, tau), U(18, 52) * s
            thorn(x + r * cos(a), y + r * sin(a) * 0.61, 5, U(6, 18), a, pick([tawny, rust, teal]))
        for r, z, m in [(18, 10, tawny), (15, 12, bronze), (12, 13, teal)]:
            arc(x, y, z, r * s, 1, 4.8, 2.5, m, 0.74)


for name, draw in [
    ("index", fallen_stack),
    ("tracery", shattered_rose),
    ("pediment", frieze),
    ("lattice", arbor),
    ("seine", fishing_net),
    ("sunburst", fan),
    ("iceDial", gnomon),
    ("inlay", potters),
]:
    stamp(name, draw)


def letter():
    # Seal broken on a folded letter, with the recipient's pen beside it.
    box(-11, 0, 1, 46, 33, 1.4, kaolin, 0.33, -0.24)
    for j in range(5):
        box(-10 + j, -8 + j * 4, 2, U(16, 28), 1.4, 0.45, ink, 0, -0.24)
    disc(4, 8, 2, 5, 1.3, scarlet)
    rod((24, 16, 1), (13, -18, 1), 1.7, weathered, 6, 1.1)
    rod((24, 16, 1), (26, 22, 1), 1.6, bronze, 7, 0.2)
    for j in range(9):
        leaf(19 - j, -4 - j * 3, 1, U(9, 14), -1.5 + 0.46 * (-1) ** j, salt)


def beads():
    p = []
    for j in range(21):
        a = tau * j / 21
        x, y = 23 * cos(a) + 4 * sin(a * 2) - 6, 12 * sin(a) + 4 * sin(a * 3)
        disc(x, y, 0, 3, 3, pick([gold, iron, bronze]), 9, 2)
        p.append((x, y, 2))
    stroke(p + [p[0]], 0.95, iron)
    rod((17, 0, 2), (25, 3, 2), 1.1, gold)
    disc(28, 4, 0, 8, 4, bronze, 10)
    disc(28, 4, 4, 5, 1, rainbow[2], 10)
    for i in range(6):
        thorn(U(-33, 0), U(15, 25), 1, U(3, 8), U(0, tau), pick(rainbow))


def proofs():
    manuscript(-7, 0, 4, 0.55)
    for y in (-18, -14, -10):
        box(-6, y, 2, 28, 15, 1, kaolin, 0, y * 0.03)
    for i in [-1, 1]:
        rod((28, -12, 2), (24 + i * 7, 15, 2), 1.1, bronze)
    disc(28, -12, 1, 3.2, 3, gold)
    lunettes(-6, -5, 13)


def shears():
    for j in range(6):
        leaf(-16, 10, 1, U(11, 31), U(2.8, 4.9))
    for i in [-1, 1]:
        ring(18 + 6 * i, 12, 2, 5, 1.6, rust, n=15)
        rod((18 + 6 * i, 8, 2), (-6 * i, -23, 2), 2.4, iron, 7, 0.33)
    disc(12, -1, 2, 2.6, 2, bronze)
    for j in range(9):
        blossom(U(-31, -6), U(-16, 12), 7, U(4, 8), pick([lilac, salt]))


def life_ring():
    ring(-9, 0, 5, 17, 5, scarlet)
    ring(-9, 0, 5, 23, 1.4, rope)
    for j in range(4):
        arc(-9, 0, 5, 17, pi / 2 * j + 0.2, 0.51, 5.4, kaolin, n=6)
    stroke([(13, 5, 4), (22, 12, 1), (36, 7, 1), (33, -2, 1), (26, -9, 1)], 1.5, rope)


def violin():
    for x, r in [(-21, 11), (-8, 8)]:
        disc(x, 0, 0, r, 5, oak, 17)
        disc(x, 0, 5, r - 1.1, 1, burl, 17)
    box(11, 0, 5, 36, 5, 3, walnut, 0.4)
    for y in [-4, 4]:
        box(24, y, 6, 8, 3, 3, bronze, 0.46)
    for y in [-1, 1]:
        rod((-24, y, 7), (28, y, 7), 0.55, kaolin, 5)
    rod((-31, 13, 1), (28, 19, 1), 1, oak)
    rod((-29, 11, 1), (26, 17, 1), 0.7, kaolin)


def star_chart():
    box(-7, 0, 1, 39, 31, 1.6, kaolin, 0.4, 0.24)
    for r in [6, 11]:
        ring(-7, 0, 2, r, 0.71, iron, n=23)
    for i in range(11):
        disc(U(-19, 3), U(-8, 8), 2, 1.4, 0.7, iron, 6)
    rod((15, 17, 5), (27, -14, 5), 5, iron, 11, 3)
    rod((15, 17, 5), (16, 14, 5), 6, bronze, 11)
    mound(-23, 8, 10, 9, 4, snow)


def slipper():
    for x, y, a, m in [(-17, 1, 0.4, teal), (8, -1, -0.26, wine)]:
        for j, r in [(-8, 9), (1, 7), (8, 6)]:
            u, v = x - j * sin(a), y + j * cos(a)
            disc(u, v, 0, r, 3, m, 14)
            if j == -8:
                disc(u, v, 3, 2, 1, gold)
            if j == 8:
                disc(u, v, 3, 4, 0.5, leather[2])
        box(x, y - 2, 4, 15, 2, 1, gold, 0, a)
    grain(1, 0, 30, 18, 38, 3.6, [silt, tawny])


for name, draw in [
    ("letter", letter),
    ("beads", beads),
    ("proofs", proofs),
    ("shears", shears),
    ("lifeRing", life_ring),
    ("violin", violin),
    ("starChart", star_chart),
    ("slippers", slipper),
]:
    stamp(name, draw)


gpu = configure_cycles_gpu(samples=6 if preview else 160, require_gpu=True)
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 3
scene.cycles.adaptive_threshold = 0.013
scene.render.use_persistent_data = False
start = time.perf_counter()
atlas("traces", "traces", supersample=1 if preview else 3, save_master=not preview)
(Path(cf.out) / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - start, 3)), indent=2)
)
