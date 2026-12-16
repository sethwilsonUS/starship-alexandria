"""Once more around the block. Four sets of hand-built neighborhood miniatures.

The north walls are section cuts. One Blender unit projects to 64 pixels,
except on vertical faces, where the projection halves the height. Only the
two RGBA sheets and their anchors go to the browser.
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
if "layout" in modes:
    sys.argv += ["--layout"]

from bake import (
    scene,
    stamp,
    pieces,
    detail_pass,
    batches,
    atlas,
    U,
    R,
    pick,
    material,
    box,
    wall,
    slab,
    rod,
    disc,
    ring,
    stroke,
    growth,
    leaf,
    vine,
    flower,
    bookpile,
    manuscript,
    rubble,
    light,
    bronze,
    gold,
    chain,
    oak,
    burl,
    walnut,
    leather,
    iron,
    page,
    ink,
    scarlet,
    moss,
    carpet,
    clay,
    dark,
    teal,
    glass,
    wick,
    flame,
    glint,
    base,
    solid,
    slate,
)

# The same invitation to return, ink blots, carpet and brass lamp appear
# throughout the archives. Keep the original deterministic pieces for film.
if "inlay" in modes:
    inlay = {name: pieces[name] for name in (
        "return", "runner", "rug0", "shards0", "shards1", "shards2", "folio0", "folio1", "folio2", "lamp"
    )}
pieces.clear()
cream = material("Sun-bleached paint", "fff6e0", "c0ad96", freq=11)
steel = material("Brushed steel", "a3bac8", metal=0.58, gloss=0.28)
coral = material("Gym orange", "fa663f", "a02f16", gloss=0.41)
red = material("Letter jacket", "d63135", "941727", freq=12)
sky = material("School blue", "278eaa", "0f5160", gloss=0.45)
pool = material("Poolside", "51efe6", "158eaa", gloss=0.2)
green = material("Rolling stock", "28705d", "143432", metal=0.35, gloss=0.33)
jade = material("Reading glass", "38f7ac", emit=1.6)
mint = material("Daylight", "97ffff", emit=2.6)
egg = material("Afternoon", "ffbd6c", emit=3)
copper = material("Terra cotta", "c46d49", "77291d", freq=6)
chalk = material("Chalk", "fffbd7", emit=0.64)
blackboard = material("Chalkboard", "448177", "143e43", freq=5)
pine = material("Pine", "f2b46d", "965334", freq=5)
golden = material("Yellow slicker", "ffbf2b", "e4851d", freq=3)
rubber = material("Gum rubber", "343845", "171428")
blue = material("Indigo", "397fac", "152947")
news = [golden, cream, red, blue, pool, teal, coral]


rust = material("Weathered enamel", "8a5136", "3a2c29", freq=8)
ochre = material("Maple leaf", "ef9236", "984320", freq=10)


def flaking(x, y, z, w, h, m=rust):
    for i in range(6):
        a = x + U(-w / 2, w / 2)
        b = z - h * U(0.13, 0.88)
        for _ in range(7):
            u = a + U(-5, 5)
            v = b + U(-8, 8)
            wall([(u, v), (u + U(2, 6), v + U(-3, 2)), (u + U(-4, 4), v - U(3, 14))], y, 0.5, m)


def maple_leaf(x, y, z, r):
    # Five-point leaf with serrated lobes and a rolled edge.
    a = U(0, tau)

    def pt(dx, dy):
        return (x + r * (cos(a) * dx - sin(a) * dy), y + r * (cos(a) * dy + sin(a) * dx))

    m = pick([ochre, ochre, copper, golden, red])
    stem = pt(0, 0.93)
    center = pt(0, 0.32)
    rod((*stem, z), (*center, z + 0.5), 0.65, bronze)
    half = [
        (0, -1),
        (0.17, -0.53),
        (0.38, -0.68),
        (0.29, -0.15),
        (0.76, -0.5),
        (0.72, -0.24),
        (0.97, -0.32),
        (0.69, 0.05),
        (0.82, 0.18),
        (0.34, 0.37),
        (0.45, 0.64),
        (0, 0.32),
    ]
    for side in (-1, 1):
        pts = [pt(i * side, j) for i, j in half]
        slab(pts, z, 0.5, m)
        rod((*center, z + 0.65), (*pts[4], z + 0.65), 0.34, burl)


def maple_drift():
    for _ in range(22):
        x = U(-63, 63)
        maple_leaf(x, x * 0.28 + U(-16, 16), U(0.2, 2), U(5, 14))


def creepers():
    for x in [-56, 14, 42]:
        vine(x, -9, 144, R(72, 123))
        growth(x, -18, 0.8, 142, 31)
    for x in range(-61, 61, 9):
        rod((x, -20, 144), (x + 8, -20, 144), 1.4, oak)
        leaf(x, -21, 144, U(6, 16), U(0, tau))


def orb(x, y, z, r, m, h=1, sides=24):
    for i in range(12):
        a, b = i * pi / 12, (i + 1) * pi / 12
        disc(
            x,
            y,
            z - h * r * cos(a),
            max(0.05, r * sin(a)),
            (cos(a) - cos(b)) * h * r,
            m,
            sides,
            max(0.05, r * sin(b)),
        )


def front(x, y, z, r, m):
    # Face-on roundel, corrected for the camera.
    wall([(x + r * cos(i * tau / 48), z + 2 * r * sin(i * tau / 48)) for i in range(48)], y, 1, m)


def dial(x, y, z, r):
    front(x, y, z, r + 4, iron)
    front(x, y + 1, z, r + 2, gold)
    front(x, y + 2, z, r, chalk)
    for i in range(12):
        a = tau * i / 12
        rod(
            (x + r * cos(a) * 0.8, y + 3, z + 1.6 * r * sin(a)),
            (x + r * cos(a), y + 3, z + 2 * r * sin(a)),
            1.15,
            iron,
        )
    for dx, dz in [(0.72, 0.55), (-0.51, 0.48)]:
        rod((x, y + 4, z), (x + r * dx, y + 4, z + 2 * r * dz), 1.6, ink)
    front(x, y + 4, z, 2, red)


def plant(x, y, z, s=1):
    disc(x, y, z, 11 * s, 22 * s, clay, 16, 15 * s)
    disc(x, y, z + 19 * s, 17 * s, 5 * s, copper)
    disc(x, y, z + 23 * s, 14 * s, 1.2, ink)
    growth(x, y, s * 0.71, z + 22 * s, 22)
    for i in range(3):
        flower(x + U(-8, 8), y + U(-8, 8), z + 24 * s, U(12, 30) * s, pick([cream, red, golden]))


def cart(x, y, w, d, m):
    box(x, y, 12, w, d, 6, m, 1.2)
    for side in (-1, 1):
        for pos in (-1, 1):
            a = x + side * (w / 2 - 5)
            b = y + pos * (d / 2 - 4)
            rod((a, b - 3, 5), (a, b + 3, 5), 5, rubber, 16)
            rod((a, b - 4, 5), (a, b + 4, 5), 2, steel)
            disc(a, b, 11, 2, 40, steel)
        rod((a, y - d / 2 + 4, 51), (a, y + d / 2 - 4, 51), 2, steel)


def bench(x, y, z, w, d, h, m):
    for a in (x - w * 0.42, x + w * 0.42):
        for b in (y - d * 0.38, y + d * 0.38):
            disc(a, b, z, 2, h, iron)
        box(a, y, z + h - 5, 5, d, 5, steel)
    box(x, y, z + h, w, d, 6, m, 1.4)


def rim(x, y, w, m):
    # Broken wall crest above an intact baseboard.
    box(x, y - 16, 28, w, 28, 56, m, 1)
    box(x, y - 1, 8, w, 4, 7, iron, 0.6)
    box(x, y - 1, 51, w, 4, 3, cream)
    box(x, y - 15, 57, w + 1, 33, 5, slate[1], 1)
    box(x, y - 4, 61, w, 5, 4, m, 0.7)
    for j in [-30, 25]:
        disc(x + j, y - 16, 60, 2, 3, steel)
    box(x + 4, y - 8, 61, 25, 2, 1, iron, 0, 0.4)
    flaking(x, y + 1.1, 48, 69, 31)
    for _ in range(8):
        rubble(U(-30, 30), U(-44, -31), U(3, 8))


def windows(x, y, w, h, m, c):
    box(x, y - 14, h / 2, w, 23, h, iron)
    box(x, y - 2, h / 2, w - 8, 4, h - 8, m)
    for j in range(5):
        box(x + w * (j / 4 - 0.5), y + 1, h / 2, 3, 6, h, c)
    for j in range(4):
        box(x, y + 1, j * h / 3, w, 6, 4, c)
    box(x, y + 2, 4, w + 1, 18, 7, c, 1)
    vine(x + 24, y + 5, h, 91)
    growth(x + 7, y - 15, 0.9, h, 29)
    # A pane weathered out of its frame.
    u = x - w / 2 + w / 4 * R(0, 3)
    wall(
        [(u + 2, 6), (u + w / 4 - 2, 6), (u + w / 4 - 2, h / 3 - 3), (u + 2, h / 3 - 3)],
        y,
        1,
        dark,
    )
    wall([(u + 2, 7), (u + 2, h / 3 - 4), (u + w / 7, h / 3 - 4)], y + 1, 1, m)


# Maple Street. A pirate chart is still up behind the teacher's desk.
def solar_system(x, y):
    # A mobile made of painted beads. A lone torch tucked into the shelf
    # casts a tiny sun onto the inside of a half-open door.
    box(x, y - 10, 141, 35, 9, 4, steel)
    box(x, y - 2, 143, 29, 4, 3, egg)
    for j in range(13):
        front(x + U(-16, 15), y - 13, U(35, 133), U(0.6, 1.4), chalk)
    box(x, y - 4, 26, 37, 18, 4, oak)
    for i, m in enumerate([coral, cream, blue, golden]):
        box(x - 9 + i * 5, y - 2, 14, 4, 15, 21, m)
    for dx, z, r, m in [
        (-10, 116, 5, pool),
        (0, 83, 10, ochre),
        (10, 55, 5, glass),
        (-11, 44, 3, red),
    ]:
        disc(x + dx, y - 3, z, 0.45, 140 - z, cream, 6)
        orb(x + dx, y - 3, z, r, m)
    stroke(
        [
            (x + 16 * cos(a * 0.1), y - 3 + 5.5 * sin(a * 0.1), 83 + 11 * cos(a * 0.1))
            for a in range(64)
        ],
        1.2,
        chalk,
    )
    stroke(
        [
            (x + 13 * cos(a * 0.1), y - 3 + 5 * sin(a * 0.1), 83 + 9 * cos(a * 0.1))
            for a in range(64)
        ],
        0.72,
        golden,
    )
    box(x + 22, y + 8, 86, 36, 4, 172, sky, 1, -1.24, 0.045)
    for h in (16, 22, 28, 141, 147, 153):
        box(x + 24, y + 9, h, 22, 3, 2, iron, 0, -1.24)
    light(x - 4, y + 4, 110, 5, "ffbd63", 6)


def lockers(count, x, y, damaged=False):
    box(x, y - 27, 90, count * 39.5, 28, 180, iron, 1)
    for i in range(count):
        px = x + (i - (count - 1) / 2) * 39.5
        color = pick([sky, sky, sky, teal])
        if damaged and i == 1 and count == 2:
            solar_system(px, y)
            continue
        if damaged and i == 1:
            box(px, y - 11, 124, 36, 8, 3, cream)
            box(px, y - 11, 32, 36, 8, 4, steel)
            box(px, y - 6, 51, 12, 12, 28, red, 2)
            box(px + 9, y - 6, 53, 5, 11, 37, cream)
            box(px + 20, y + 5, 86, 35, 5, 172, color, 1, -0.7, 0.15)
            continue
        box(px, y - 10, 90, 37, 9, 172, color, 1)
        for j in range(3):
            for p in (18, 142):
                box(px, y - 5, p + j * 7, 21, 2, 3, dark)
                box(px, y - 4, p + j * 7 + 2, 22, 3, 1.5, steel)
        box(px + 11, y - 4, 84, 6, 3, 21, steel, 0.8)
        box(px + 11, y - 1, 88, 5, 4, 5, iron)
        box(px, y - 4, 169, 12, 2, 5, cream, 0.4)
        flaking(px, y - 5, 59, 23, 44)
        if R(0, 2) == 0:
            box(px - 4, y - 4, 103, 16, 1, 22, pick([cream, golden, pool]), 0, 0, U(-0.28, 0.28))
    box(x, y - 25, 182, count * 40, 40, 6, sky, 1)
    for i in range(count):
        px = x + (i - (count - 1) / 2) * 39.5
        box(px - 19, y - 25, 185, 1, 39, 1, iron)
        for j in range(3):
            box(px, y - 31 + j * 5, 185, 22, 2, 1, steel)
    if count == 4:
        box(x - 26, y - 24, 187, 21, 25, 4, cream, 1, -0.2)
        box(x - 17, y - 20, 191, 24, 28, 3, red, 1, 0.1)
        if damaged:
            vine(x + 44, y - 2, 182, 108)


def blackboard_set():
    for side in [-1, 1]:
        lockers(2, side * 156, -16, side < 0)
        box(side * 114, -38, 100, 8, 40, 200, pine, 1)
    box(0, -43, 100, 224, 14, 191, oak, 2)
    box(0, -34, 103, 210, 7, 171, blackboard, 1)
    box(0, -25, 20, 222, 15, 6, pine, 1)
    box(-20, -24, 26, 18, 6, 4, chalk, 1)
    box(47, -24, 27, 32, 8, 6, walnut, 1)
    dial(0, -36, 230, 18)

    def draw(points, m=chalk, r=1.3):
        stroke([(x, -29, z) for x, z in points], r, m)

    # The brig, a string of soundings and the island with the X.
    draw([(-90, 83), (-41, 83), (-48, 64), (-81, 64), (-90, 83)])
    draw([(-70, 85), (-70, 157), (-62, 150), (-70, 144)])
    draw([(-75, 131), (-91, 94), (-75, 94), (-75, 131)])
    draw([(-64, 94), (-64, 137), (-44, 94), (-64, 94)])
    draw([(-93 + i * 3, 56 + 4 * sin(i * 1.3)) for i in range(19)])
    draw(
        [
            (33, 55),
            (19, 77),
            (37, 96),
            (33, 141),
            (61, 153),
            (88, 137),
            (75, 98),
            (91, 76),
            (72, 47),
            (33, 55),
        ],
        golden,
        1.9,
    )
    draw([(47, 128), (65, 90)], coral, 3)
    draw([(47, 90), (65, 128)], coral, 3)
    for i in range(9):
        draw(
            [
                (-37 + i * 9 + k, 80 + i * 4 + k * 0.7 + 23 * sin(i * 0.88 + k * 0.08))
                for k in range(5)
            ],
            chalk,
            1.5,
        )
    # Paper garland along the front trim.
    for i in range(22):
        a = 9 * i - 97
        b = 191 - (10000 - a * a) * 0.002
        wall([(a - 4, -1 + b), (a + 4, 1 + b), (a, b - 15)], -28, 1, pick(news))
    for side in [-1, 1]:
        x = side * 126
        box(x, -33, 199, 56, 17, 8, iron)
        box(x, -24, 193, 51, 5, 6, egg)
        light(x, -4, 167, 49, "ffbb66", 19)
    product = bookpile(-149, -14, 0, 4)
    box(-147, -11, product + 4, 13, 13, 8, red, 2)
    plant(129, -16, 0, 0.83)
    vine(-177, -12, 185, 91)
    for pos in [146, 161, 178]:
        vine(pos, -16, 187, R(42, 119))
        growth(pos, -29, 0.73, 186, 31)
    for i in range(19):
        maple_leaf(U(-96, 69), U(-25, -14), 24 + U(0, 1), U(5, 11))
        maple_leaf(U(-174, -126), U(-49, -25), 187 + U(0, 1), U(5, 11))


def pupil_desk():
    bench(0, -5, 0, 66, 39, 43, pine)
    bench(0, 24, 0, 32, 17, 25, sky)
    box(0, 30, 41, 33, 4, 18, sky, 1.5)
    manuscript(-6, -6, 48, 0.4)
    box(22, -4, 47, 2, 21, 2, golden, 0.3, 0.16)
    box(21, -14, 47, 2, 3, 2, coral)


def turn_piece(angle):
    # Transform the whole stamp, including the braces, so the raw normals
    # and the tabletop shadows follow the rotated footprint.
    for verts, _, _ in batches.values():
        verts[:] = [
            (x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), z)
            for x, y, z in verts
        ]


def crooked_desk():
    bench(0, -6, 0, 66, 39, 43, pine)
    bench(10, 24, 0, 32, 17, 25, sky)
    box(10, 30, 41, 33, 4, 18, sky, 1.5)
    disc(-17, -8, 46, 11, 0.42, copper)
    ring(-17, -8, 46, 11, 0.73, oak)
    box(8, -3, 47, 2, 30, 2, golden, 0.4, 0.41)
    box(14, -16, 47, 2, 4, 2, coral, 0.2, 0.41)
    turn_piece(-0.42)


def overturned_desk():
    # Upturned pine desk. The four rubber ferrules and cross braces give
    # the exposed underside a different silhouette from an empty tabletop.
    box(-7, -9, 3, 66, 39, 6, pine, 1.4)
    box(-7, -9, 7, 42, 26, 2, burl, 0.5)
    for x in (-34, 20):
        box(x, -9, 9, 6, 38, 6, iron, 1)
        for y in (-24, 6):
            disc(x, y, 10, 2.8, 34, steel)
            disc(x, y, 43, 3.5, 4, rubber)
            disc(x, y, 47, 2.4, 0.5, bronze)
        rod((x, -24, 25), (x, 6, 25), 1.6, iron)
    for x, y in [(-25, -6), (8, -13)]:
        disc(x, y, 8, 2, 1, steel)
    # Bentwood seat resting on its back.
    box(15, 28, 2, 33, 17, 4, sky, 1.2)
    box(15, 18, 14, 32, 4, 23, sky, 1.3)
    for x in (2, 28):
        for z in (7, 21):
            rod((x, 18, z), (x, 40, z), 1.8, iron)
    turn_piece(0.28)


def damp_papers():
    # School ruled paper. The wet ink has bled across a torn corner.
    for i, (x, y) in enumerate([(-19, 4), (2, -8), (15, 10)]):
        z = i * 1.8
        slab([(x - 13, y - 17), (x + 13, y - 17), (x + 13, y + 17),
              (x - 6, y + 17), (x - 13, y + 12)], z, 0.65, page if i == 0 else cream)
        for line in range(7):
            box(x, y - 12 + line * 4, z + 0.8, 22, 0.6, 0.18, sky)
        box(x - 9, y, z + 0.8, 0.6, 26, 0.16, copper)
        for _ in range(6):
            disc(x + U(2, 9), y + U(-4, 10), z + 1, U(1, 3.8), 0.13, pick([blue, teal, sky]))
    turn_piece(-0.32)


def backpack():
    for x in [-12, 12]:
        ring(x, 2, 15, 14, 2, blue, True)
    box(0, 0, 26, 41, 30, 49, red, 6)
    box(0, 16, 16, 34, 7, 24, golden, 2)
    box(0, 20, 22, 32, 2, 3, cream)
    ring(0, 0, 51, 7, 2, ink, True)
    for x in [-12, 12]:
        box(x, 13, 38, 4, 5, 25, cream, 1)
    disc(-23, 6, 5, 6, 29, pool)
    disc(-23, 6, 35, 4, 5, steel)


def globe():
    disc(0, 0, 0, 22, 6, walnut, 24, 18)
    disc(0, 0, 6, 6, 14, bronze)
    ring(0, 0, 44, 30, 2.2, gold, True)
    orb(0, 0, 44, 25, blue)
    # Fictitious coastlines on an axis tilted toward the desk.
    for i in range(27):
        a = U(-0.8, 0.8)
        b = pick([U(-1.5, -0.2), U(0.6, 1.7)]) + 0.6 * a
        orb(
            23 * sin(b) * cos(a),
            23 * cos(b) * cos(a),
            44 + 23 * sin(a),
            U(3, 8),
            pick(moss),
            1,
            8,
        )
    rod((-18, 0, 14), (18, 0, 74), 2, chain)
    ring(0, 0, 43, 25, 1, cream)


def science_fair():
    # Baking-soda volcano mounted on a warped plywood square.
    box(0, 0, 3, 83, 49, 6, pine, 1.2, 0.09)
    box(0, 0, 7, 75, 43, 3, moss[2], 0.9, 0.09)
    disc(-5, 0, 8, 25, 49, copper, 10, 9)
    disc(-5, 0, 57, 7, 1, ink)
    ring(-5, 0, 58, 8.5, 2, coral)
    for i in range(7):
        a = tau * i / 7
        stroke(
            [(-5 + r * cos(a), r * sin(a), 59 - (r - 9) * 2.8) for r in range(9, R(14, 26))],
            1.6,
            coral,
        )
    for x in [22, 31]:
        disc(x, 7, 9, 5, 20, glass, 12, 4)
        disc(x, 7, 29, 3, 4, cream)
    for i in range(4):
        disc(-31 + i * 4, -8, 8, 5, R(12, 23), moss[0], 7, 0.1)
    box(0, 18, 10, 26, 6, 2, cream)


# East Branch. Tall glass in the middle of a wall of paperback spines.
def paperbacks(x, y, z, w, h=27):
    u = x - w * 0.5
    while u < x + w * 0.5 - 5:
        size = U(4.5, 8)
        if u + size > x + w * 0.5:
            break
        a = u + size / 2
        rise = U(0.63, 1) * h
        m = pick(news + leather)
        box(a, y, z + rise / 2, size - 0.35, 14, rise, m, 0.55)
        box(a, y + 7, z + 4, size - 0.7, 1, 3, cream)
        box(a, y + 7, z + rise - 5, size - 0.7, 1, R(1, 4), pick([gold, dark, cream]))
        u += size


def bookcase(x, y, count, damaged=False):
    w = count * 39
    box(x, y - 23, 92, w, 7, 182, walnut)
    for a in [x - w / 2 + 2, x + w / 2 - 2]:
        box(a, y - 10, 92, 6, 30, 184, oak, 1)
        box(a, y + 5, 92, 3, 2, 182, bronze)
    for j in range(6):
        z = 4 + 36 * j
        if damaged and j in [1, 2]:
            box(x, y - 6, z, w, 22, 4, burl, 0.5, 0, 0.15)
            continue
        box(x, y - 11, z, w + 1, 31, 5, oak, 0.7)
        box(x, y + 4, z, w + 1, 2, 2, pine)
        if j < 5:
            paperbacks(x, y - 5, z + 3, w - 11, 31)
    if damaged:
        bookpile(x - 11, y + 5, 0, 4)
        vine(x + 30, y + 6, 184, 126)
    if count == 4:
        box(x, y - 9, 93, 7, 32, 182, walnut, 0.7)
        plant(x - 34, y - 12, 187, 0.85)


def green_lamp(x, y, z):
    disc(x, y, z, 13, 4, bronze, 24, 10)
    disc(x, y, z + 4, 2.4, 34, gold)
    for side in (-1, 1):
        rod((x, y, z + 17), (x + side * 13, y, z + 32), 1.75, gold)
    box(x, y, z + 33, 31, 11, 6, wick, 1.4)
    box(x, y, z + 41, 34, 17, 11, jade, 4)
    box(x, y, z + 36, 36, 19, 3, gold, 0.6)
    light(x, y + 6, z + 27, 32, "ffb96e", 8)


def branch_set():
    for side in [-1, 1]:
        bookcase(136 * side, -22, 3)
        vine(175 * side, -16, 188, 112)
        plant(side * 115, -21, 185, 0.91)
    # Amber fanlight with a metal sunburst and bent ribs.
    box(0, -43, 68, 156, 14, 136, egg)
    for i in range(12):
        a = i * pi / 12
        b = (i + 1) * pi / 12

        def arch(u, r=80):
            return (r * cos(u), 136 + 1.32 * r * sin(u))

        wall([(0, 136), arch(a), arch(b)], -49, 12, egg if i % 2 else glint)
        wall([arch(a), arch(b), arch(b, 89), arch(a, 89)], -54, 28, walnut, 1)
        rod((0, -35, 136), (arch(a)[0], -35, arch(a)[1]), 1.65, bronze)
        rod((arch(a)[0], -33, arch(a)[1]), (arch(b)[0], -33, arch(b)[1]), 2.2, oak)
    front(0, -34, 136, 13, wick)
    for x in [-61, -47, -31, 27]:
        vine(x, -26, 136 + int(1.25 * (80**2 - x**2) ** 0.5), R(50, 97))
        growth(x, -42, 0.72, 136 + int(1.25 * (80**2 - x**2) ** 0.5), 43)
    for x in range(-80, 81, 20):
        side = abs(x) == 80
        box(x, -38, 68, 8 if side else 2.5, 23 if side else 6, 137, oak if side else bronze)
    for z in (94, 134):
        box(0, -34, z, 166, 11, 5, walnut, 0.8)
    box(0, -24, 28, 193, 27, 56, green, 1.6)
    box(0, -22, 57, 205, 41, 6, pine, 1.3)
    for x in [-82, -42, 0, 42, 82]:
        box(x, -10, 26, 3, 4, 46, gold)
    for side in [-1, 1]:
        green_lamp(74 * side, -17, 60)
        bookpile(132 * side, -13, 0, 3)
        growth(165 * side, -28, 0.96, 186, 42)
        flaking(58 * side, -9, 46, 17, 25, ochre)
    manuscript(-4, -19, 64, 0.55)
    bookpile(43, -25, 60, 2)
    plant(-45, -20, 60, 0.8)
    light(-22, -10, 127, 84, "ffbe66", 38)


def book_truck():
    cart(0, 0, 72, 30, green)
    for z in (14, 43):
        box(0, 0, z, 68, 28, 3, green, 0.65)
        paperbacks(0, 2, z + 2, 55, 25)
    for x in [-31, 31]:
        box(x, 0, 37, 4, 28, 46, green, 1)


def returned_volume(x, y, z, w, d, h, angle, cloth, spine, gilt=False):
    # The home videos and the in-game pet camera both see the fore edges.
    # Folded signatures sit between thicker boards. Alternate which side of
    # the books faces us, so ribbons and the raised bands are both visible.
    def part(u, v, k, a, b, c, mat, bevel=0):
        box(x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle),
            z + k, a, b, c, mat, bevel, angle)
    for edge in (0.7, h - 0.7):
        part(0, 0, edge, w, d, 1.4, cloth, 0.48)
    part(0, -spine * 0.2, h / 2, w - 2.2, d - 2.5, h - 2.6, page, 0.45)
    # Milled spine with a pair of raised brass rules at each end.
    part(0, spine * (d / 2 - 0.8), h / 2, w - 0.1, 2.1, h - 0.6, cloth, 0.9)
    for side in (-1, 1):
        for inset in (3.2, 4.6):
            part(side * (w / 2 - inset), spine * (d / 2 + 0.24), h / 2,
                 0.56, 0.32, h - 2.8, chain, 0.1)
        for k in (h * 0.34, h * 0.59):
            part(side * (w / 2 - 1.1), 0, k, 0.16, d - 3.6, 0.32, burl)
    for k in (h * 0.38, h * 0.66):
        part(0, -spine * (d / 2 - 1.05), k, w - 3, 0.2, 0.36, burl)
    if gilt:
        for side in (-1, 1):
            part(0, side * (d / 2 - 2.7), h, w - 5.9, 0.5, 0.14, chain)
            part(side * (w / 2 - 2.7), 0, h, 0.5, d - 5, 0.14, chain)
            for end in (-1, 1):
                part(side * (w / 2 - 4), end * (d / 2 - 4), h, 1.45, 1.45, 0.26, gold, 0.12)


def return_cart():
    # A low enamel sill with four rubber casters. Keep the front pair
    # visible below the tray and the pale handles outside the two stacks.
    box(0, 0, 16, 84, 38, 6, blue, 1.3)
    box(0, 0, 25, 78, 35, 14, blue, 1.4)
    box(0, 0, 32, 80, 36, 2, iron, 0.65)
    box(0, 18.1, 32.5, 80, 1.3, 3, blue, 0.48)
    box(0, 18.76, 33.25, 77, 0.38, 0.64, chain)
    for side in (-1, 1):
        a = side * 36
        for b in (-15, 15):
            rod((a, b - 2.2, 6), (a, b + 2.2, 6), 6, rubber, 32)
            rod((a, b + 2.2, 6), (a, b + 2.7, 6), 3.6, steel, 32)
            rod((a, b + 2.7, 6), (a, b + 3, 6), 1.65, gold, 16)
            disc(a, b, 9, 2, 42, steel, 24)
        rod((a, -15, 51), (a, 15, 51), 2, steel, 24)
        rod((a, -8, 51), (a, 8, 51), 2.45, walnut, 24)
        for b in (-9, 8):
            rod((a, b, 51), (a, b + 1, 51), 2.55, chain, 24)
        for u in (22, 33):
            rod((side * u, 17.25, 25), (side * u, 17.9, 25), 1.4, bronze, 16)
    # Library card holder and a small indigo index mark.
    box(0, 17.65, 25, 31, 1.5, 9.4, bronze, 0.6)
    box(0, 18.5, 25.2, 27, 0.4, 6.6, page)
    box(-8, 18.8, 25.2, 4, 0.2, 4.2, teal)
    for n, length in enumerate((12, 8)):
        box(-2 + length / 2, 18.8, 26.5 - n * 2.6, length, 0.2, 0.95, iron)
    # Two level stacks form Haven's perch. Projected paws sit 23 units
    # above the axle line, well inside both top boards.
    jade_cloth = material("Evergreen linen", "3b9682", "176657", freq=11)
    maroon = material("Oxblood calfskin", "a83c30", "702321", freq=8)
    returned_volume(-16.9, -1, 33, 30, 33, 12, 0.07, teal, 1)
    returned_volume(-16.9, -1.5, 45, 29, 35, 11, 0.115, golden, -1)
    returned_volume(-16.8, 1, 56, 29.8, 35, 13, -0.088, jade_cloth, -1, True)
    returned_volume(16.8, -1, 33, 29.5, 31, 11, -0.09, maroon, -1)
    returned_volume(16.8, 0.5, 44, 28.5, 32, 12, 0.11, leather[5], -1)
    returned_volume(16.8, 0, 56, 30, 34, 13, 0.065, maroon, 1, True)
    # A bookmark curling forward from the green book.
    ribbon = [(15, 62), (21, 62), (22.5, 60), (23.2, 56), (23.5, 51)]
    for a, b in zip(ribbon, ribbon[1:]):
        solid([(u, v, k) for v, k in (a, b) for u in (-12, -8)], [(0, 1, 3, 2)], scarlet)
    for a in (-12, -8):
        solid([(a, 23.5, 51), (a, 23.7, 47), (-10, 23.5, 51)], [(0, 1, 2)], scarlet)


def armchair():
    box(0, 2, 17, 51, 49, 21, carpet, 4)
    box(0, -18, 38, 57, 16, 55, carpet, 5)
    box(0, 6, 30, 43, 35, 11, red, 4)
    for x in (-24, 24):
        box(x, 3, 33, 12, 43, 23, carpet, 4)
        for y in (-19, 17):
            disc(x, y, 0, 4, 11, walnut)
    manuscript(-1, 5, 39, 0.41)


def receipt_printer(x):
    # A warm lid just wide enough for the assistant branch manager.
    box(x, -3, 46, 38, 29, 14, green, 1.8)
    box(x, -5, 55, 38, 25, 8, cream, 2)
    box(x, 9, 53, 27, 5, 3, dark, 0.6)
    disc(x + 15, 7, 53, 1.6, 1, glint)
    for k in range(3):
        box(x - 15 + k * 2.2, -5, 59, 1, 12, 0.4, iron)
    # The ink pad for the due-date stamp was within paw's reach.
    toes = [(-6, 0, 1.8), (-2.5, -3, 2), (2.5, -3, 2), (6, 0, 1.8)]
    pad = [(-2.1, 5, 2.4), (2.1, 5, 2.4), (0, 3.4, 3)]
    for dx, dy, r in toes + pad:
        disc(x + 2 + dx, dy - 7, 59, r, 0.3, blue)
    light(x - 8, -3, 78, 2.6, "ffbf68", 15)

    # The last receipt bows over the front of the counter and curls back up.
    # Each row gives the paper center and the length of the next line of ink.
    strip = [
        (0, 9, 53, 0), (0, 14, 53, 10), (0, 18, 52, 7), (0, 21, 49, 0),
        (0, 23, 44, 9), (-1, 24, 37, 7), (-3, 24, 29, 10), (-6, 25, 22, 0),
        (-8, 27, 19, 9), (-9, 30, 19, 0), (-9, 33, 23, 0), (-8, 34, 29, 0),
    ]
    edges = [(x + u + side, y, z) for u, y, z, _ in strip for side in (-7, 7)]
    solid(edges, [(i, i + 2, i + 3, i + 1) for i in range(0, len(edges) - 2, 2)], chalk)
    for u, y, z, width in strip:
        if width:
            a = x + u - 5
            rod((a, y, z), (a + width, y, z), 0.7, ink)


def terminal(checkout=False):
    bench(0, 0, 0, 92 if checkout else 79, 42, 36, oak)
    x = 21 if checkout else 0
    box(x, -4, 43, 42, 25, 7, cream, 0.75)
    box(x, -5, 63, 39, 27, 32, cream, 1.3)
    box(x, 9, 63, 33, 3, 24, dark, 0.6)
    for i in range(4):
        box(x - 3, 11, 71 - i * 4, U(7, 22), 1, 1, jade)
    box(x, 16, 41, 35, 8, 3, cream, 0.75)
    for i in range(13):
        box(x - 15 + i * 2.5, 16, 43, 1.7, 6, 1, iron)
    light(x, 16, 55, 9, "65ffcf", 9)
    if checkout:
        receipt_printer(-22)


# East Branch. The staff still wash both crocks and shake out the old tea towel.
def haven_bowls():
    glaze = material("Milk glaze", "ffefca", gloss=0.25)
    water = material("Window in the water", "58acc3", "296581", gloss=0.16, freq=5)
    kibble = [burl, oak, copper, ochre]
    box(0, 0, 0.6, 80, 43, 1.2, teal, 0.5)
    for side in (-1, 1):
        for x, w in [(33, 1), (36, 2)]:
            box(x * side, 0, 1.25, w, 42, 0.2, cream)
        for y in range(-19, 20, 3):
            rod((40 * side, y, 0.7), (side * U(41, 44), y + U(-1, 1), 0.4), 0.4, cream)
    for x, y in [(-6, 16), (-2, 18), (-3, 14)]:
        disc(x, y, 1.2, 1.5, 1.9, ochre, 6)
    for x, y, paint in [(-17, 2, copper), (17, -2, blue)]:
        disc(x, y, 1.2, 12, 10, paint, 40, 15)
        ring(x, y, 6, 13.5, 0.8, glaze)
        ring(x, y, 11, 14, 2, glaze)
        if x < 0:
            disc(x, y, 11.2, 12.5, 0.3, walnut, 32)
            for count, radius in [(13, 9.7), (8, 5.9), (3, 2.1)]:
                for i in range(count):
                    a = i * tau / count + U(-0.08, 0.08)
                    disc(x + radius * cos(a), y + radius * sin(a), 11.4, U(1.6, 2.4),
                         U(1, 3), pick(kibble), 6)
        else:
            disc(x, y, 11.2, 12.5, 0.4, water, 40)
            # Two broken strokes of reflected window mullion.
            for dx, length in [(-6, 9), (-2, 6)]:
                rod((x + dx, y + 4, 11.65), (x + dx + 3, y + 4 - length, 11.65), 0.68, cream)


def haven_tray():
    enamel = material("Sage enamel", "71a49d", "2b635d", freq=5, gloss=0.32)
    grit = material("Clean litter", "ead5af", "a48866", freq=53)
    # Tapered pan with rounded corners and a rolled lip. The middle of the
    # near side drops low enough to step through.
    def rim(w, d, z):
        return [(sx * (w - 9) + 9 * cos(a), sy * (d - 9) + 9 * sin(a), z)
                for corner, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
                for a in [(corner + i / 6) * pi / 2 for i in range(7)]]
    slab([(x, y) for x, y, _ in rim(33, 22, 0)], 0, 7, enamel)
    low, high = rim(33, 22, 6), rim(37, 26, 19)
    low[7:7] = [(x, 22, 6) for x in [18, 12, -12, -18]]
    high[7:7] = [(x, 26, z) for x, z in [(18, 19), (12, 12), (-12, 12), (-18, 19)]]
    n = len(low)
    solid(low + high, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], enamel)
    stroke(high + high[:1], 2.2, enamel)
    slab([(x, y) for x, y, _ in rim(33, 22, 0)], 7, 2, grit)
    for _ in range(135):
        disc(U(-30, 30), U(-19, 19), 9, U(0.4, 1.15), U(0.2, 0.9), pick([cream, grit, burl]), 5)
    # A slotted scoop rests across the right rim.
    for x in range(15, 32, 4):
        box(x, 7, 10.5, 2, 15, 2, cream, 0.6)
    for y in [0, 14]:
        box(23, y, 11, 18, 2, 3, cream, 0.5)
    rod((23, 0, 11), (32, -31, 24), 2.3, cream, 12)
    rod((29, -20, 20), (33, -33, 25), 3.2, blue, 12)


def haven_mouse():
    # A felt mouse pieced from a worn red book cover. The seam and pale
    # ears distinguish it from a live mouse even at the ordinary play zoom.
    stroke([(-7, 1, 2), (-16, 5, 1), (-24, 4, 1), (-28, -2, 1), (-25, -9, 1),
            (-18, -11, 1), (-16, -16, 1)], 1.15, cream)
    orb(-3, 0, 10, 11, red, 0.91)
    rod((0, 0, 10), (16, 5, 8), 10, red, 20, 2.3)
    for y in [-5, 8]:
        orb(4, y, 18, 5, cream, 0.69)
        orb(5, y, 20, 3.4, copper, 0.54)
    for x in [-10, -6, -2]:
        z = 10 + 0.91 * (121 - (x + 3) ** 2) ** 0.5
        rod((x, 0, z), (x + 1.5, 0, z + 0.3), 0.8, cream)
    orb(10, 7, 12, 1.5, ink)
    orb(16, 5, 8, 2.5, ink)


def haven_ball():
    wool = material("Darning wool", "ffca69", "c0712d", freq=17)
    stroke([(2, 3, 6), (8, 7, 1.4), (14, 10, 1.4), (20, 10, 1.4), (25, 7, 1.4),
            (26, 2, 1.4), (23, -2, 1.4), (17, -4, 1.4), (15, -8, 1.4), (18, -12, 1.4)],
           1.4, wool)
    orb(-6, 0, 12, 11.6, copper)
    # Three overlapping bands of yarn pulled across the crown.
    for j, angle in enumerate([0.69, -0.86, 0.54]):
        for i in range(3):
            offset = (j - 1) * 6 + (i - 1) * 2.4
            r = (144 - offset ** 2) ** 0.5
            strand = []
            for k in range(19):
                a = pi * k / 18
                u = r * cos(a)
                strand.append((-6 + u * cos(angle) - offset * sin(angle),
                               u * sin(angle) + offset * cos(angle), 12 + r * sin(a)))
            stroke(strand, 1.42, cream if i == 1 else wool)



# Riverside. The scoreboard was left at a one-point game.
def basketball(x, y, z, r):
    orb(x, y, z, r, coral)
    ring(x, y, z, r + 0.2, 0.78, ink, True)
    ring(x, y, z, r + 0.2, 0.72, ink)
    for side in [-1, 1]:
        ring(x + side * 0.56 * r, y, z, r * 0.84, 0.66, ink)


def bleachers(x, y, damaged=False):
    for tier in range(3):
        a = y - 11 - tier * 20
        b = 22 + tier * 35
        box(x, a, b / 2, 152, 20, b, teal)
        box(x, a, b, 154, 20, 6, pine, 1.1)
        box(x, a + 9, b - 12, 152, 4, 4, coral)
        for pos in range(-3, 4):
            u = x + pos * 21
            if damaged and 1 <= pos <= 2:
                continue
            box(u, a, b + 5, 19, 18, 4, sky, 1.2)
            box(u, a - 8, b + 17, 19, 4, 22, sky, 1.3)
    if damaged:
        box(35, y - 29, 82, 32, 56, 7, iron, 1, 0.29, -0.35, 0.73)
        bookpile(x - 41, y - 7, 29, 3)
    else:
        basketball(x - 48, y - 8, 44, 14)


def number(x, y, z, digit):
    # Segments run clockwise from the top. Last is the crossbar.
    lit = {2: "abdeg", 3: "abcdg", 4: "bcfg"}
    for i, (u, v) in enumerate(
        [(0, 25), (10, 13), (10, -13), (0, -25), (-10, -13), (-10, 13), (0, 0)]
    ):
        box(
            x + u,
            y,
            z + v,
            4 if u else 18,
            2,
            22 if u else 6,
            flame if "abcdefg"[i] in lit[digit] else walnut,
            0.6,
        )


def gym_set():
    for side in (-1, 1):
        x = side * 151
        box(x, -49, 89, 88, 10, 177, sky, 1)
        box(x, -43, 147, 77, 4, 46, cream)
        for k in (-1, 0, 1):
            u = x + k * 25
            wall(
                [(u - 11, 173), (u + 11, 173), (u + 11, 100), (u, 72), (u - 11, 100)],
                -41,
                3,
                coral if k else golden,
            )
            for j in [133, 149]:
                box(u, -36, j, 20, 2, 6, cream)
        box(x, -14, 24, 89, 24, 48, teal)
        box(x, -14, 49, 91, 25, 5, pine, 1)
        bookpile(x, -17, 52, 3)
        box(x, -35, 185, 83, 9, 9, mint, 1)
        light(x, -9, 161, 38, "5eefff", 19)
    box(0, -52, 112, 214, 14, 224, blue, 1)
    box(0, -42, 126, 203, 10, 175, cream, 1)
    box(0, -35, 163, 198, 5, 87, coral, 1)
    box(0, -31, 163, 191, 4, 77, dark, 1)
    for x, digit in [(-71, 4), (-43, 3), (43, 4), (71, 2)]:
        number(x, -27, 163, digit)
    for z in [159, 180]:
        front(0, -28, z, 3, egg)
    box(0, -27, 84, 116, 7, 77, coral, 1)
    box(0, -23, 84, 109, 5, 68, cream)
    box(0, -20, 81, 49, 3, 41, coral)
    box(0, -17, 81, 43, 3, 33, cream)
    # Five interlocking loops of salvaged cord hang from the rim.
    for j in range(12):
        a = j * tau / 12

        def weave(offset, r, z):
            t = a + offset * pi / 12
            return (r * cos(t), -13 + r * 0.58 * sin(t), z)

        for side in [-1, 1]:
            stroke([weave(0, 18, 61), weave(side, 15, 41), weave(2 * side, 12, 21)], 0.8, chalk)
    ring(0, -13, 62, 18, 2.7, coral, ratio=0.59)
    light(0, 1, 103, 26, "ff9e5b", 12)
    basketball(96, -15, 14, 14)
    vine(97, -28, 205, 125)
    for x in (-73, -48, -22, 76):
        growth(x, -41, 1, 216, 35)
    for x in [-97, -93]:
        vine(x, -28, 206, R(34, 112))
    for side in (-1, 1):
        flaking(side * 145, -1, 42, 68, 31)
        flaking(side * 74, -33, 97, 13, 51)
    for x in (-100, 100):
        box(x, -38, 36, 12, 26, 72, iron, 0.6)


def ping_pong():
    bench(0, 0, 0, 91, 53, 45, sky)
    for y in (-25, 0, 25):
        box(0, y, 48, 90, 1.6, 1, cream)
    for x in (-44, 44):
        box(x, 0, 48, 1.7, 51, 1, cream)
    for y in range(-26, 27, 3):
        disc(0, y, 48, 0.85, 11, dark)
    box(0, 0, 59, 2, 55, 3, cream)
    disc(-21, 8, 48, 8, 2, scarlet, 20)
    box(-32, 8, 49, 11, 4, 2, pine)
    orb(21, -11, 52, 4, chalk)


def ball_cart():
    cart(0, 0, 82, 45, coral)
    for z in [18, 32, 46]:
        for y in [-21, 21]:
            box(0, y, z, 80, 2, 2, steel)
        for x in [-39, 39]:
            box(x, 0, z, 2, 42, 2, steel)
    for x in range(-36, 37, 9):
        for y in (-21, 21):
            disc(x, y, 13, 0.74, 35, iron)
    for x in (-24, 0, 24):
        for y in (-10, 10):
            orb(x, y, 24, 10, pick(news))
    for x, y in [(-21, -6), (2, 6), (24, -8)]:
        basketball(x, y, 46, 14)


def towel_rack():
    for x in (-27, 27):
        box(x, 0, 3, 9, 38, 6, iron, 1)
        disc(x, 0, 3, 2, 62, steel)
    box(0, 0, 65, 59, 4, 4, steel)
    for x, m in [(-13, coral), (11, pool)]:
        box(x, 0, 48, 21, 14, 38, m, 3)
        for v in [34, 41]:
            box(x, 0, v, 22, 15, 3, cream)


def drying_shelf():
    # Bisque-fired bowls, glazed vases and two rings of dried slip.
    box(0, -36, 82, 155, 8, 164, oak, 1)
    for x in [-75, 75]:
        box(x, -23, 82, 6, 33, 165, iron, 0.6)
    for j in range(4):
        z = 8 + j * 51
        box(0, -21, z, 153, 30, 6, pine, 0.5)
        ring(U(-51, 51), -19, z + 3, 11, 1.7, chalk)
        if j == 3:
            continue
        for k in range(4):
            x = k * 36 - 54
            m = pick([teal, cream, copper, ochre, green, sky])
            if (j + k) % 3:
                disc(x, -19, z + 3, 6, 16, m, 18, 15)
                disc(x, -19, z + 19, 15, 14, m, 18, 8)
                disc(x, -19, z + 33, 8, 4, m, 18, 10)
                ring(x, -19, z + 19, 14.5, 1.6, cream)
                disc(x, -19, z + 37, 7, 0.6, ink)
            else:
                disc(x, -19, z + 3, 8, 16, copper, 20, 16)
                ring(x, -19, z + 19, 15, 1.4, cream)
                disc(x, -19, z + 19, 13, 0.6, m)
    vine(-63, -4, 165, 105)


def pottery_wheel():
    disc(0, 0, 0, 26, 32, teal, 24, 19)
    disc(0, 0, 32, 32, 6, steel, 32)
    disc(0, 0, 38, 24, 3, iron, 32)
    for z, r, h, end in [(41, 10, 12, 17), (53, 17, 14, 11), (67, 11, 4, 13)]:
        disc(0, 0, z, r, h, copper, 24, end)
    disc(0, 0, 71, 10, 1, ink)
    ring(0, 0, 71, 12, 1.2, cream)
    box(21, 11, 41, 5, 17, 3, pine, 0.5, 0.26)


# Union Station. A railcar at the platform and an engine at the buffer stop.
def rail(x, y, w):
    for u in range(int(-w / 2) + 5, int(w / 2), 16):
        box(x + u, y, 3, 9, 68, 6, walnut, 0.5)
    for d in (-21, 21):
        box(x, y + d, 8, w, 4, 4, steel, 0.6)


def wheel(x, y, z, r):
    front(x, y, z, r, rubber)
    front(x, y + 1, z, r - 3, red)
    ring(x, y + 3, z, r - 7, 1.4, bronze, True, 32, 2)
    for i in range(12):
        a = i * tau / 12
        rod((x, y + 3, z), (x + 0.82 * r * cos(a), y + 3, z + 1.64 * r * sin(a)), 1.6, iron)
    front(x, y + 3, z, 5, steel)


def passenger():
    rail(0, -37, 160)
    for x in (-60, 60):
        wheel(x, -18, 32, 14)
    box(0, -42, 92, 160, 44, 93, green, 2)
    for z in (67, 125):
        box(0, -19, z, 159, 4, 3, gold)
    for x in [-60, -20, 20, 60]:
        box(x, -18, 97, 31, 8, 46, walnut, 2)
        box(x, -13, 97, 24, 3, 36, egg, 1)
        box(x, -11, 101, 24, 2, 3, bronze)
    box(0, -45, 146, 160, 61, 17, iron, 6)
    box(0, -14, 141, 160, 4, 6, steel)
    light(32, -3, 96, 20, "ffbe6b")
    growth(35, -42, 1, 155, 32)
    vine(46, -10, 147, 86)
    flaking(-16, -18, 77, 71, 20)
    for x in (-54, 0, 54):
        box(x, -47, 155, 32, 32, 4, slate[1], 0.9)
        for k in range(-2, 3):
            box(x, -47 + 5 * k, 158, 26, 2, 2, steel)
    for x in (-73, 73):
        box(x, -15, 76, 3, 8, 96, steel)


def locomotive():
    rail(0, -43, 394)
    # Wheels and running board.
    box(-4, -49, 75, 350, 48, 15, rubber, 2)
    box(-9, -21, 75, 347, 9, 8, red, 1)
    for x in [-151, 83, 120]:
        wheel(x, -21, 38, 17)
    for x in [-93, -28, 37]:
        wheel(x, -12, 69, 30)
    for x in [-93, -28, 37]:
        front(x + 6, -6, 49, 5, chain)
    rod((-91, -5, 49), (82, -5, 49), 4, steel)
    box(102, -19, 57, 51, 20, 26, iron, 3)
    box(101, -8, 56, 41, 4, 4, gold)
    # Cab, maroon roof and lit windows at the left end.
    box(-129, -49, 126, 91, 64, 111, green, 2)
    box(-129, -49, 184, 105, 78, 11, carpet, 3)
    for x in [-150, -111]:
        box(x, -16, 139, 32, 3, 59, gold, 1)
        box(x, -13, 139, 26, 5, 51, egg, 0.7)
        box(x, -9, 139, 3, 3, 52, bronze)
    box(-130, -16, 90, 89, 4, 5, gold)
    box(-132, -46, 191, 50, 34, 5, iron, 2)
    for i in range(-3, 4):
        box(-132, -46 + i * 4, 194, 42, 1.5, 2, steel)
    vine(-160, -10, 177, 122)
    flaking(-168, -13, 155, 9, 49)
    for x in (-72, 55, 108):
        flaking(x, -18, 146, 21, 31)
    for x in (-151, -165, 1):
        growth(x, -19, 0.73, 188 if x < 0 else 157, 33)
    for x in (-173, -144, -23):
        vine(x, -16, 166, R(25, 91))
    for i in range(7):
        growth(U(-179, -103), -13, 0.55, 5, 11)
    light(-129, -3, 118, 46, "ffe0a1", 15)

    # Streamlined boiler, bands, whistle, dome and flared stack.
    def barrel(a, b, r, m):
        rod((a, -55, 131), (b, -55, 131), r, m, 36)

    barrel(-88, 141, 36, green)
    for x in [-79, -29, 22, 73, 124]:
        barrel(x - 2, x + 2, 37, gold)
    barrel(134, 148, 39, iron)
    barrel(148, 154, 34, bronze)
    for x in [-43, 13]:
        disc(x, -54, 155, 15, 21, bronze, 24, 13)
        orb(x, -54, 176, 13, gold, 0.68)
    disc(-68, -36, 157, 5, 37, chain)
    disc(-68, -36, 193, 7, 7, gold)
    disc(97, -55, 160, 17, 26, iron, 24, 15)
    disc(97, -55, 186, 15, 22, rubber, 24, 24)
    disc(97, -55, 208, 24, 4, bronze, 24)
    disc(97, -55, 212, 20, 1, dark, 24)
    for z in (113, 151):
        box(24, -21, z, 198, 5, 4, chain, 1)
    box(32, -18, 131, 48, 4, 21, red, 1)
    for y in [-28, -55, -74]:
        box(160, y, 44, 11, 4, 54, rubber, 1)
        rod((160, y, 62), (192, y, 8), 3, iron)
    box(176, -51, 9, 35, 57, 7, red, 0.8)
    # Headlight faces toward the player's end of the curve.
    box(156, -33, 114, 25, 22, 48, iron, 2)
    front(158, -22, 118, 13, gold)
    front(158, -20, 118, 10, wick)
    light(160, -9, 118, 72, "ffd274", 10)


def station_bench():
    for x in (-32, 32):
        for y in (-15, 15):
            disc(x, y, 0, 2.5, 30, iron)
        box(x, -16, 32, 5, 4, 62, iron)
        box(x, 0, 24, 6, 41, 6, iron, 1)
    for j in range(4):
        box(0, -12 + j * 9, 28, 87, 8, 5, burl, 0.7)
    for j in range(3):
        box(0, -13, 39 + j * 10, 87, 5, 9, oak, 0.7)
    for x in (-42, 42):
        rod((x, -14, 43), (x, 14, 43), 2, bronze)
        disc(x, 14, 22, 2, 21, bronze)


def luggage(x, y, z, w, d, h, m):
    box(x, y, z + h / 2, w, d, h, m, 3)
    for side in [-1, 1]:
        box(x + w * 0.32 * side, y, z + h / 2, 4, d + 1, h + 1, walnut, 0.8)
        box(x + w * 0.32 * side, y + d / 2, z + h * 0.6, 6, 2, 6, gold, 0.5)
    ring(x, y, z + h, 7, 1.5, bronze, True)
    box(x + 10, y + 3, z + h + 1, 9, 13, 1, cream, 0, 0.28)


def baggage_cart():
    cart(0, 0, 91, 43, green)
    luggage(-7, 0, 16, 60, 36, 21, red)
    luggage(-14, 0, 38, 46, 30, 24, blue)
    luggage(25, 0, 16, 23, 31, 52, golden)


def news_rack():
    for x in (-29, 29):
        box(x, 0, 4, 6, 36, 8, iron, 1)
        box(x, -12, 36, 5, 6, 72, iron)
    for i in range(3):
        y = 11 - 9 * i
        z = 16 + 23 * i
        box(0, y, z, 59, 12, 8, green, 1)
        for j in range(4):
            x = -21 + 14 * j
            box(x, y - 2, z + 9, 13, 6, 20, pick(news), 0.3, 0, 0, -0.25)
            box(x, y + 2, z + 14, 10, 1.5, 3, cream)
        box(0, y + 5, z + 4, 61, 3, 3, gold)


def kiosk():
    box(0, -47, 80, 156, 19, 157, teal, 1)
    for x in (-49, 49):
        box(x, -33, 87, 48, 12, 93, egg)
        for a in range(-2, 3):
            box(x + a * 9, -25, 87, 3, 3, 95, bronze)
        box(x, -15, 42, 58, 22, 7, oak, 1)
    for z in (18, 144):
        box(0, -35, z, 157, 14, 8, gold, 1)
    box(0, -43, 166, 158, 40, 6, iron, 1)
    dial(0, -19, 115, 24)
    light(-44, -13, 95, 24, "ff9d32")


# Tileable underfoot surfaces. Dirt, chips, joint seams and three colorways
# for the original linoleum, parquet, gym maple, terrazzo and pool tile.
linoleum = [
    material("Speckled linoleum", a, b, freq=11)
    for a, b in [("c7c2a6", "979987"), ("909589", "749599"), ("dfbe78", "af723d")]
]
terrazzo = [
    material("Aggregate", a, b, freq=9)
    for a, b in [("99a6b6", "4a5265"), ("b3b8c0", "545867"), ("456572", "1b263f")]
]
maple = [
    material("Maple", a, b, freq=2.5)
    for a, b in [("f6dca2", "ba814f"), ("f6c674", "b57540"), ("cca365", "a26438")]
]
shallow = material("Ripple", "4bbbc0", "20738d", metal=0.22, gloss=0.15, freq=3)


def chestnut(vertical, lighter):
    # The grain turns at each join. Keep the stain consistent so a run of
    # floorboards never looks like the outline of a shelf or a loose page.
    stain = ("a2694a", "7e513a") if lighter else ("9b6244", "774934")
    wood = material("Waxed chestnut", *stain, gloss=0.76, freq=3)
    nodes, links = wood.node_tree.nodes, wood.node_tree.links
    grain = nodes["Noise Texture"].inputs["Vector"]
    stretch = nodes.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (4, 0.55, 1) if vertical else (0.55, 4, 1)
    links.new(grain.links[0].from_socket, stretch.inputs[0])
    links.new(stretch.outputs[0], grain)
    nodes["Bump"].inputs["Strength"].default_value = 0.08
    return wood


parquet = {
    vertical: [chestnut(vertical, lighter) for lighter in (True, False)]
    for vertical in (True, False)
}


def ground(family, variation):
    base()
    if family == "Maple":
        for j in range(6):
            n = R(-27, 29)
            for a, b in [(-44, n), (n, 44)]:
                box(-33.33 + j * 13.33, (b + a) / 2, -3, 13.05, b - a - 0.37, 6, pick(maple), 0.3)
    elif family == "Parquet":
        stave = 40 / 3
        for x in (-20, 20):
            for y in (-20, 20):
                vertical = x == y
                for j in (-stave, 0, stave):
                    box(
                        x + (j if vertical else 0),
                        y + (0 if vertical else j),
                        -3,
                        (stave if vertical else 40) - 0.14,
                        (40 if vertical else stave) - 0.14,
                        6,
                        pick(parquet[vertical]),
                        0.12,
                    )
        return  # Leave the fine grain visible in place of the usual scattered chips.
    elif family == "Clay":
        # Unglazed quarry tiles. Imprints of a bucket and splashed slip
        # distinguish the wet work area from the adjacent swimming pool.
        for x in (-20, 20):
            for y in (-20, 20):
                box(x, y, -3, 39, 39, 6, pick([copper, burl, copper]), 0.5)
        if variation:
            color = cream if variation == 1 else teal
            ring(-7, 6, 0.2, 16, 0.76, color)
            for _ in range(12):
                disc(U(5, 30), U(-26, 12), 0.2, U(0.3, 2.2), 0.18, color)
    elif family == "Pool":
        for x in range(-35, 36, 10):
            for y in range(-35, 36, 10):
                m = pick([blue, sky, pool]) if variation < 2 else pick([cream, cream, pool])
                box(x, y, -3, 9.5, 9.5, 6, m, 0.25)
        if variation < 2:
            # Caustic streaks crossing the submerged grouting.
            for _ in range(23):
                x, y = U(-37, 37), U(-37, 37)
                box(x, y, 0.1, U(3, 17), 0.8, 0.1, shallow, 0, U(-0.34, 0.34))
    else:
        colors = terrazzo if family == "Station" else linoleum
        for x in (-20, 20):
            for y in (-20, 20):
                m = colors[variation if variation == 2 or x == y else 1 - variation]
                box(x, y, -3, 39.35, 39.35, 6, m, 0.28)
        for _ in range(52):
            box(
                U(-40, 40),
                U(-40, 40),
                0.1,
                U(0.3, 2.1),
                1,
                0.15,
                pick([slate[0], iron, cream]),
                0,
                U(0, pi),
            )
    for _ in range(7):
        box(U(-34, 34), U(-34, 34), 0.2, U(3, 13), 0.7, 0.4, slate[0], 0, U(-1.3, 1.3))


# The bags, notes, wet footprints and odd things people have left behind.
def swap():
    # Milk crate with open lattice sides.
    box(0, 0, 3, 59, 42, 6, red, 0.8)
    for y in [-20, 20]:
        for x in range(-28, 29, 7):
            disc(x, y, 3, 1.7, 25, red)
        for z in (14, 29):
            box(0, y, z, 58, 3, 3, red)
    for x in (-28, 28):
        box(x, 0, 14, 3, 41, 28, red)
    paperbacks(0, -8, 6, 51, 32)
    paperbacks(0, 8, 6, 51, 30)


def paper_plane():
    for d in [-1, 1]:
        solid([(30, -19, 3), (-21, 19 + d * 17, 6), (-8, 7, 9)], [(0, 1, 2)], cream)
        solid([(30, -19, 3), (-15, 17, 0), (-8, 7, 9)], [(0, 1, 2)], page)
        rod((29, -18, 4), (-8, 8, 9), 0.65, red)
    for i in range(4):
        box(-35 + i * 4, -6 + i * 4, 1, 2, 21, 2, pick(news), 0.35, 0.36)


def holds():
    for j in range(4):
        x, y = U(-38, 30), U(-16, 14)
        a = U(-0.32, 0.32)
        box(x, y, j * 2, 29, 38, 1, cream, 0, a)
        # Rotate the writing and the stamped date with the paper.
        for k, length in enumerate((11, 18, 17, 13, 19)):
            u, v = (length - 19) / 2, -11 + k * 4
            box(x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a),
                j * 2 + 0.6, length, 0.9, 0.2, blue, 0, a)
        box(x + 6 * cos(a) - 11 * sin(a), y + 6 * sin(a) + 11 * cos(a), j * 2 + 0.7, 8, 4, 0.35, red, 0, a)


def specs():
    for x in (-12, 12):
        ring(x, 0, 7, 11, 1.6, gold)
        rod((x * 1.8, 0, 7), (x * 0.24, -33, 0), 1.4, iron)
    box(0, 0, 7, 7, 3, 3, bronze)


def game():
    for x in (-16, 14):
        disc(x, 0, 3, 14, 3, red if x < 0 else blue, 24)
        box(x + 5, 15, 4, 7, 14, 4, pine, 1, -0.32)
    orb(31, -11, 6, 6, cream)


def pot_shards():
    for _ in range(23):
        x, y = U(-43, 43), U(-24, 24)
        r = U(4, 14)
        slab([(x, y), (x + r, y + 3), (x, y + r)], 1, U(0.5, 4), pick([clay, copper, teal]), 0.45)
    ring(0, -3, 4, 14, 2, clay)


def tickets():
    # The stubby tooth marks of an old ticket punch.
    for i in range(6):
        x, y = U(-45, 45), U(-27, 27)
        z = 1 + 1.5 * i
        box(x, y, z, 33, 16, 1, pick([cream, golden, cream]), 0.25)
        box(x - 11, y, z + 0.65, 1, 15, 0.3, red)
        for j in range(3):
            box(x + 3, y - 4 + 4 * j, z + 0.65, U(9, 18), 1, 0.3, walnut)
        for j in range(5):
            disc(x - 15, y - 6 + 3 * j, z + 0.5, 1, 0.34, ink)


def scarf():
    for i in range(27):
        y = 8 * sin(i / 3.7)
        box(-38 + i * 3, y, 1.8, 3.3, 22, 3, red if i % 7 else cream, 0.4)
    for x in [-42, 42]:
        for i in range(9):
            box(x, i * 2.5 - 10 + 8 * sin((x + 38) / 11), 1, 8, 1, 2, carpet)


def track():
    box(0, 0, -8, 84, 84, 7, dark)
    for j in range(51):
        box(U(-39, 39), U(-39, 39), -1, U(5, 13), U(4, 8), 8, pick(slate), 1.2, U(0, 3))
    for y in [-30, -10, 10, 30]:
        box(0, y, 5, 65, 8, 5, walnut, 0.5)
        for x in [-21, 21]:
            box(x, y, 10, 12, 6, 5, iron, 0.45)
    for x in [-21, 21]:
        box(x, 0, 15, 5, 82, 6, steel, 0.5)
        box(x - 2, 0, 18, 1, 82, 1, cream)


def tactile_strip():
    box(0, 0, 0, 14, 80, 2, golden)
    for x in [-4, 4]:
        for y in range(-36, 37, 8):
            disc(x, y, 1, 2, 1.5, page)


def half_court():
    # Painted directly on the parquet of the gym, anchored to the baseline.
    box(0, 84, 0, 206, 167, 1, coral)
    for x in (-107, 107):
        box(x, 84, 1, 5, 168, 2, cream)
        for y in [24, 37, 69, 98, 127]:
            box(x * 1.05, y, 1, 16, 4, 2, cream)
    box(0, 167, 1, 213, 6, 2, cream)
    ring(0, 167, 1, 74, 2.1, cream, ratio=0.86)
    for x in (-166, 166):
        box(x, 0, 1, 122, 4, 2, cream)
    for _ in range(92):
        box(U(-98, 98), U(11, 143), 1.8, U(2, 21), U(0.5, 3), 1, pick(maple), 0, U(-0.8, 0.8))


def loose_scores():
    # Supersized staff and notes on the rehearsal-room wall.
    box(0, -31, 77, 157, 12, 149, blackboard, 1)
    for z in [10, 148]:
        box(0, -27, z, 159, 22, 8, pine, 1)
    for j in range(5):
        box(0, -21, 47 + j * 16, 136, 2, 2, cream)
    for j, z in enumerate([47, 79, 87, 55, 75, 95]):
        x = -56 + j * 21
        front(x, -20, z, 5, chalk)
        box(x + 4, -19, z + 18, 2, 2, 36, chalk)
    bookpile(-34, -14, 2, 2)
    bookpile(31, -14, 2, 4)


def clock_post():
    box(0, -12, 52, 11, 14, 100, green, 2)
    box(0, -9, 7, 41, 27, 13, iron, 1)
    box(0, -11, 17, 25, 24, 9, gold, 1)
    dial(0, -2, 114, 25)
    light(-4, 2, 174, 16, "ffca63", 15)


# Booked Solid. Hand-bent lettering above a run of empty cases. Coordinates
# on a 7 by 10 grid, starting at the baseline. Double vertical lengths to
# compensate for the perspective of the orthographic camera.
neon = {
    "B": [
        [(0, 0), (0, 10), (5, 10), (7, 8), (7, 6), (5, 5), (0, 5)],
        [(5, 5), (7, 4), (7, 2), (5, 0), (0, 0)],
    ],
    "O": [[(2, 0), (0, 2), (0, 8), (2, 10), (5, 10), (7, 8), (7, 2), (5, 0), (2, 0)]],
    "K": [[(0, 0), (0, 10)], [(7, 10), (0, 4)], [(2, 6), (7, 0)]],
    "E": [[(7, 10), (0, 10), (0, 0), (7, 0)], [(0, 5), (6, 5)]],
    "D": [[(0, 0), (0, 10), (4, 10), (7, 7), (7, 3), (4, 0), (0, 0)]],
    "S": [[(7, 9), (5, 10), (2, 10), (0, 8), (0, 6), (7, 4), (7, 2), (5, 0), (2, 0), (0, 1)]],
    "L": [[(0, 10), (0, 0), (7, 0)]],
    "I": [[(3.5, 10), (3.5, 0)], [(1, 10), (6, 10)], [(1, 0), (6, 0)]],
}


def sale_tag(x, y, z, length):
    # Bent adhesive strips with a faded orange header and a curled tip.
    box(x, y, z - length / 2, 13, 1.3, length, cream)
    box(x, y + 1, z - 3, 13, 1, 5, coral)
    for k in range(7, length - 3, 4):
        box(x, y + 1, z - k, 8, 0.6, 1, iron)
    box(x, y + 2, z - length, 13, 5, 1, cream, 0.2, 0, 0, -0.28)


def shop_bay(broken):
    # Two bays of abandoned chain-store shelving. The bolt holes, shadows
    # and labels remain after all the books have been sold.
    box(0, -41, 87, 151, 8, 173, walnut)
    for x in (-75, 0, 75):
        box(x, -28, 87, 6, 32, 174, oak, 0.9)
        for z in range(15, 168, 11):
            box(x, -11, z, 2, 2, 3, iron)
    for side in (-1, 1):
        for tier in range(6):
            x, z = 38 * side, tier * 33 + 7
            if side == 1 and tier in (1, 2) and broken:
                if tier == 2:
                    box(x, -26, z - 20, 73, 29, 4, burl, 0.6, 0, -0.38)
                continue
            box(x, -26, z, 72, 29, 4, burl, 0.6)
            box(x, -11, z, 72, 3, 2, pine)
            for _ in range(8):
                disc(U(x - 26, x + 26), U(-32, -16), z + 2, U(0.4, 1.9), 0.13, pick([rust, cream]))
            if (tier + side + broken) % 4 == 1 and tier > 0:
                sale_tag(x + U(-24, 24), -9, z, R(13, 24))
    if broken:
        vine(57, -9, 176, 98)
        for _ in range(5):
            rubble(U(-65, 62), -7, U(3, 9))


def stripped_rack(broken):
    for x in (-29, 29):
        box(x, 0, 4, 6, 36, 8, iron, 1)
        box(x, -12, 36, 5, 6, 72, iron)
    for i in range(3):
        y, z = 11 - 9 * i, 16 + 23 * i
        box(0, y, z, 59, 12, 6, green, 0.6, 0, -0.15 if broken and i == 1 else 0)
        rod((-30, y + 5, z + 7), (30, y + 5, z + 7), 1.3, gold)
        for x in [-25, 0, 25]:
            rod((x, y + 5, z), (x, y + 5, z + 7), 1.3, gold)
    sale_tag(-18 if broken else 16, -1, 69, 19)
    if broken:
        rod((1, 4, 4), (12, 4, 4), 4, cream)
        box(7, 15, 0.5, 11, 25, 1, cream)
        for y in range(9, 26, 4):
            box(7, y, 1.1, 8, 1, 0.3, ink)
        turn_piece(-0.34)


def shop_sign():
    box(0, -32, 198, 360, 22, 84, teal, 1.3)
    box(0, -20, 198, 347, 5, 72, dark, 0.8)
    for z in [162, 234]:
        box(0, -16, z, 349, 6, 5, gold, 0.6)
    for j, letter in enumerate("BOOKED SOLID"):
        if letter == " ":
            continue
        for line in neon[letter]:
            tubing = [((j - 5.5) * 26 + (x - 3.5) * 2.36, -14, 172 + y * 5.2) for x, y in line]
            stroke(tubing, 2.35, egg if j < 6 else mint, 10)
    for x in [-122, -28, 65, 151]:
        light(x, 4, 171, 25, "ffc685" if x < 0 else "84fffa", 20)
    for side in [-1, 1]:
        x = side * 184
        box(x, -36, 110, 18, 28, 217, green, 1)
        box(x, -20, 110, 5, 5, 202, gold, 0.7)
        box(x, -32, 14, 22, 35, 22, teal, 1)
        box(x, -36, 220, 21, 33, 21, teal, 1)
        box(x, -36, 236, 23, 33, 9, bronze, 1)
        for _ in range(3):
            growth(x - side * U(0, 65), -29, 0.8, 239, 34)
        vine(173 * side, -14, 228, 139)
    # The damaged end bay is listing toward the floor.
    for i in range(4):
        x = (i - 1.5) * 87
        box(x, -41, 72, 87, 12, 143, walnut)
        box(x - 41, -30, 72, 4, 27, 140, oak, 1)
        for tier in range(5):
            z = 9 + tier * 34
            if i == 2 and tier in [1, 2]:
                box(x, -23, z - 6, 83, 20, 4, oak, 0.75, 0, -0.25)
                continue
            box(x, -28, z, 86, 27, 4, oak, 0.7)
            box(x, -14, z, 85, 4, 2, pine)
            # Two solitary paperbacks, as counted by the clerk in the receipt.
            if (i, tier) in [(0, 1), (3, 2)]:
                box(x - 21, -22, z + 15, 15, 8, 26, red if i == 0 else blue, 0.6)
                box(x - 21, -17, z + 22, 12, 1, 4, cream)
            if i == 1 and tier == 3:
                sale_tag(x + 14, -11, z, 21)
    vine(47, -15, 145, 125)
    for i in range(18):
        rubble(U(-77, 148), -16, U(3, 9))


def cashbox():
    box(0, 0, 15, 81, 40, 29, green, 2)
    box(0, 20, 24, 81, 3, 3, gold)
    box(0, 0, 32, 90, 45, 6, oak, 1)
    box(-6, 3, 41, 58, 27, 12, red, 1.1)
    box(-6, -10, 58, 58, 4, 29, red, 1)
    box(-6, -7, 59, 51, 2, 21, carpet, 0.5)
    box(-6, 3, 47, 53, 22, 2, dark, 0.7)
    for x in [-19, -6, 7]:
        box(x, 3, 48, 2, 22, 3, steel)
    for x in [-25, -13, 1, 13]:
        for y in [-1, 7]:
            if R(0, 3) == 0:
                disc(x, y, 49, 4, 1, gold, 12)
    box(-6, 17, 42, 10, 1, 6, gold, 0.35)
    # A length of paper trails off the receipt roll.
    rod((28, -7, 39), (40, -7, 39), 6, cream, 16)
    box(34, 8, 36, 11, 26, 1, cream)
    box(34, 21, 22, 11, 2, 29, cream)
    for y in range(1, 21, 4):
        box(34, y, 37, 8, 1, 0.3, ink)
    light(-4, 8, 71, 8, "ffcd87", 12)


stamp("bookedSolid", shop_sign)
stamp("cashbox", cashbox)
stamp("crookedDesk", crooked_desk)
stamp("overturnedDesk", overturned_desk)
stamp("dampPapers", damp_papers)
stamp("dryingShelf", drying_shelf)
for i in range(2):
    stamp("shopBay" + str(i), lambda: shop_bay(i))
    stamp("strippedRack" + str(i), lambda: stripped_rack(i))


stamp("mapleDrift", maple_drift)
stamp("ivyCurtain", creepers)
stamp("tileTrack", track, tile=True)
stamp("platformEdge", tactile_strip)
stamp("freeThrow", half_court)
stamp("bandScores", loose_scores)
stamp("stationClock", clock_post)
for name, draw in [
    ("chalkMap", blackboard_set),
    ("branchWindow", branch_set),
    ("scoreboard", gym_set),
    ("locomotive", locomotive),
    ("pupilDesk", pupil_desk),
    ("backpack", backpack),
    ("globe", globe),
    ("scienceFair", science_fair),
    ("bookTruck", book_truck),
    ("armchair", armchair),
    ("terminal", terminal),
    ("checkoutTerminal", lambda: terminal(checkout=True)),
    ("returnCart", return_cart),
    ("havenBowls", haven_bowls),
    ("havenTray", haven_tray),
    ("havenMouse", haven_mouse),
    ("havenBall", haven_ball),
    ("pingPong", ping_pong),
    ("towelRack", towel_rack),
    ("potteryWheel", pottery_wheel),
    ("ballCart", ball_cart),
    ("stationBench", station_bench),
    ("suitcase", lambda: luggage(0, 0, 1, 57, 35, 42, red)),
    ("newsRack", news_rack),
    ("baggageCart", baggage_cart),
    ("swapCrate", swap),
    ("paperPlane", paper_plane),
    ("holdSlips", holds),
    ("spectacles", specs),
    ("paddles", game),
    ("potsherds", pot_shards),
    ("tickets", tickets),
    ("winterScarf", scarf),
    ("carriage", passenger),
    ("ticketWindow", kiosk),
]:
    stamp(name, draw)
    if name == "returnCart":
        # Preserve the original projected anchor and its full two-pixel gutter.
        w, h, ox, oy, *rest = pieces[name]
        assert ox <= 44 and oy <= 59 and w - ox <= 44 and h - oy <= 20, pieces[name][:4]
        pieces[name] = (88, 79, 44, 59, *rest)

for i in range(2):
    stamp("lockers" + str(i), lambda: lockers(4, 0, -19, i))
    stamp("stacks" + str(i), lambda: bookcase(0, -23, 4, i))
    stamp("stands" + str(i), lambda: bleachers(0, -3, i))

for i, m in enumerate([sky, green, coral, iron]):
    stamp("rim" + str(i), lambda: rim(0, 0, 80, m))
    stamp("sash" + str(i), lambda: windows(0, -15, 76, 169, [egg, egg, mint, glass][i], m))

for family in ("Maple", "Parquet", "Pool", "Station", "School", "Clay"):
    for n in range(3):
        stamp("tile" + family + str(n), lambda: ground(family, n), tile=True)

gpu = configure_cycles_gpu(samples=4 if preview else 128, require_gpu=not preview)
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 3
scene.cycles.adaptive_threshold = 0.012
scene.render.use_persistent_data = False
start = time.perf_counter()
if "inlay" in modes:
    pieces.update(inlay)
    detail_pass([*inlay, "holdSlips"], 624, 2 if preview else 7, preview)
elif "cart" in modes:
    detail_pass(["returnCart"], 144, 8 if preview else 16, preview)
elif "closeups" in modes:
    detail_pass(["armchair", "terminal", "checkoutTerminal", "bookTruck", "scienceFair", "ballCart",
                 "baggageCart", "tileParquet0", "tileParquet1", "tileParquet2"], 544, 4 if preview else 8, preview)
else:
    atlas(
        "neighborhoods",
        "neighborhoods",
        supersample=1 if preview else 2,
        save_master=not preview,
        last_row=("checkoutTerminal", "havenBowls", "havenTray", "havenMouse", "havenBall"),
    )
(Path(cf.out) / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - start, 3)), indent=2)
)
