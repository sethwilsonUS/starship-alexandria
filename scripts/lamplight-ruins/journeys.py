"""Four further landfalls for Starship Alexandria.

Independent models, same orthographic camera, materials and raw normals as
the original ruins. Use Blender in background mode, see README.md for flags.
"""

import sys
from pathlib import Path
from math import cos, sin, pi, tau, sqrt

# Blender loads this as a script without the sibling directory on sys.path.
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from bake import (  # noqa: E402
    pieces,
    atlas,
    stamp,
    U,
    pick,
    R,
    material,
    solid,
    join,
    box,
    rod,
    disc,
    stroke,
    ring,
    slab,
    wall,
    light,
    compass,
    rubble,
    growth,
    bookpile,
    manuscript,
    chip,
    base,
    slate,
    rock,
    trim,
    dark,
    oak,
    walnut,
    burl,
    bronze,
    gold,
    chain,
    iron,
    ink,
    page,
    scarlet,
    teal,
    marble,
    moss,
    leather,
    flame,
    glyph,
    glint,
    glass,
    plum,
)

pieces.clear()


def variations(name, n, draw, tile=False):
    for i in range(n):
        stamp(name + str(i), lambda: draw(i), tile=tile)


def catenary(a, b, sag, r, m, n=15):
    x, y, z = a
    u, v, w = b
    pts = []
    for k in range(n + 1):
        t = k / n
        pts.append((x + (u - x) * t, y + (v - y) * t, z + (w - z) * t - sag * 4 * t * (1 - t)))
    stroke(pts, r, m)


def spool(x, y, z, r, m, n=3):
    for i in range(n):
        ring(x, y, z + 2 * i, r + sin(i) * 0.7, 1.35, m, n=20, ratio=0.88)


def lantern(x, y, z, m=flame):
    disc(x, y, z, 7, 3, iron)
    disc(x, y, z + 3, 5.5, 17, m, 8)
    for k in range(4):
        a = k * pi / 2 + pi / 4
        disc(x + cos(a) * 5, y + sin(a) * 5, z, 0.95, 21, bronze)
    disc(x, y, z + 20, 8, 6, bronze, 8, 2)
    ring(x, y, z + 28, 3.5, 0.9, chain, True, 14)


# SALT AND TAR. Build waves with a constant waterline on the perimeter.
# The boardwalk spans a single cell. Water and planks meet at rope fenders.
sea = material("North Sea", "19728d", "0b4164", 0.23, 0.23, freq=2.3)
swell = material("Surf", "228ca0", "276880", 0.22, 0.27)
foam = material("Spume", "b2e5d9", "64afc3")
drift = [material("Driftwood", c, "423936", freq=6) for c in ("a8704c", "a57e56", "b28b62", "806850")]
hemp = material("Hemp", "d7ad67", "896541", freq=9)
white = material("Whitewash", "fff6db", "b4ad9c", freq=5)
red = material("Red paint", "ea4831", "831f21")
enamel = material("Enamel", "268da7", "173848", 0.4, 0.32)
barnacle = material("Kelp", "436855", "19493e")


def sea_tile(i):
    base(sea)
    v, f = [], []
    for b in range(15):
        for a in range(8):
            x, y = a * 12 - 42, b * 6 - 42
            w = sin(pi * a / 7) * sin(pi * b / 14)
            v.append(
                (
                    x + U(-3, 3) * w,
                    y + U(-1.5, 1.5) * w,
                    w * (2.7 * sin(i * pi / 2 + b * 1.5 + 0.35 * a) + U(-1.3, 1.3)),
                )
            )
            if a and b:
                j = len(v) - 1
                f.extend([(j - 9, j - 1, j), (j - 9, j, j - 8)])
    solid(v, f, sea)
    for _ in range(6):
        x, y, s = U(-30, 30), U(-35, 35), U(3, 13)
        slab(
            [(x - s, y), (x + 0.4 * s, y - 1), (x + s, y + 0.4), (x, y + U(1, 2))],
            1.6,
            0.25,
            pick([swell, swell, sea, foam]),
        )


def dock_tile(i):
    base(dark)
    for a in range(5):
        y = 16 * a - 32
        left, right = -39.7, 39.7
        if i == a and i != 0:
            left += 1.8
        box((left + right) / 2, y, -4, right - left, U(14.5, 15.6), 8, pick(drift), 0.8)
        for x in [-31, 31]:
            if R(0, 9):
                disc(x + U(-1.1, 1.1), y, 0, U(0.75, 1.45), 0.5, bronze)
        for _ in range(7):
            x, py = U(-31, 31), y + U(-5.8, 5.8)
            slab(
                [(x - U(1, 8), py), (x + U(1, 9), py - 0.38), (x, py + U(0.24, 0.8))],
                0.2,
                0.2,
                pick([walnut, hemp, *drift]),
            )


def mooring(x=0, y=0, h=55, lit=False):
    disc(x, y, 0, 9.5, h, walnut)
    disc(x, y, h - 5, 10, 5.5, bronze)
    disc(x, y, h, 8, 1, drift[0])
    spool(x, y, h - 18, 10.2, hemp, 5)
    if lit:
        lantern(x, y, h + 1)
        light(x, y, h + 19, 11, "ff9132", 14)


def ropes(i):
    mooring(-29, 0, 50, i == 0)
    mooring(30, -2, 43)
    catenary((-29, 0, 37), (30, -2, 30), 14, 2.0, hemp)
    if i:
        for j in range(-3, 4):
            catenary((j * 7, 1, 22 + 9 * (j / 3) ** 2), (j * 7 + 2, 4, 4), 2, 0.8, hemp, 4)
        for j in range(2):
            catenary((-22, 1, 26 - 9 * j), (23, 1, 23 - 9 * j), 9, 0.65, hemp)


def basket():
    disc(0, 0, 0, 21, 27, walnut, 16, 26)
    for i in range(9):
        ring(0, 0, i * 3 + 3, 21 + i * 0.7, 1.4, hemp, n=16)
    for j in range(14):
        a = j * tau / 14
        rod((22 * cos(a), 22 * sin(a), 0), (27 * cos(a), 27 * sin(a), 30), 1.6, burl)
    spool(-4, -2, 29, 18, hemp)
    spool(-5, -2, 29, 14, hemp, 5)
    for x, y in [(-5, -4), (10, 7)]:
        disc(x, y, 29, 6, 13, red, 10, 5)
        disc(x, y, 35, 6.2, 3, white)
        disc(x, y, 42, 3.5, 5, walnut)


def reef(x, y, r):
    for i in range(9):
        a = i * tau / 9
        u, v = x + r * cos(a), y + r * 0.65 * sin(a)
        disc(u, v, 1, U(0.3, 0.65) * r, U(0.3, 1.05) * r, pick(slate + [barnacle]), 6, 0.24 * r)
        stroke(
            [
                (u + 0.41 * r * cos(a), v + 0.32 * r * sin(a), 2),
                (u + 0.56 * r * cos(a) + 6, v + 0.47 * r * sin(a) + 3, 2),
                (u + 0.51 * r * cos(a) + 13, v + 0.48 * r * sin(a), 2),
            ],
            U(0.5, 1.5),
            foam,
        )


def lighthouse():
    # Granite breakwater, a washed-out ramp, striped tower and Fresnel lantern.
    reef(0, 0, 53)
    for side in [-1, 1]:
        reef(side * 80, U(0, 10), 25)
    disc(0, 0, 0, 63, 42, rock[2], 16, 51)
    disc(0, 0, 40, 55, 8, trim, 16)
    for j in range(4):
        z = 48 + 47 * j
        disc(0, 0, z, 46 - j * 4, 47, white if j % 2 == 0 else red, 36, 42 - j * 4)
        for side in [-1, 1]:
            x = (13 if j % 2 else 23) * side
            y = sqrt((44 - j * 4) ** 2 - x**2)
            box(x, y, z + 20, 10, 8, 26, iron, 1.5)
            box(x, y + 4, z + 20, 6, 2, 18, glint if side == 1 and j >= 2 else glass)
    for k in range(7):
        box(0, 62 - 4 * k, 3 + k * 3, 30, 9, 6 + k * 6, pick(rock), 1)
    box(0, 45, 69, 24, 10, 46, bronze, 2)
    box(0, 49, 68, 17, 5, 42, teal, 1)
    for z, r, h, m, r2 in [
        (236, 30, 16, iron, 44),
        (252, 45, 6, trim, 45),
        (258, 31, 6, iron, 31),
        (264, 27, 51, flame, 27),
        (315, 36, 7, bronze, 36),
        (322, 37, 39, red, 4),
        (361, 6, 9, gold, 4),
        (370, 2, 13, iron, 1),
    ]:
        disc(0, 0, z, r, h, m, 24, r2)
    for j in range(14):
        a = j * tau / 14
        disc(43 * cos(a), 43 * sin(a), 258, 1.35, 25, iron)
        if j % 2:
            disc(28 * cos(a), 28 * sin(a), 264, 1.85, 52, bronze)
            rod((37 * cos(a), 37 * sin(a), 322), (0, 0, 365), 1.6, bronze)
    ring(0, 0, 282, 43, 1.8, iron)
    ring(0, 0, 294, 28, 1.4, bronze)
    light(0, 32, 288, 42, "ffb845", 22)


def cutter(i):
    # Hand-faired hull with a broken mast or a canvas patched in ochre.
    def plank(r, z, bulge):
        return [
            (r * cos(tau * k / 22), bulge * sin(tau * k / 22), z + 14 * cos(tau * k / 22) ** 4)
            for k in range(22)
        ]

    join(plank(58, 0, 16), plank(71, 24, 25), red if i else enamel, 1.4)
    edge = plank(71, 24, 25)
    stroke(edge + edge[:1], 3.2, white)
    join(plank(67, 23, 22), plank(67, 25, 22), walnut)
    for j in range(-4, 5):
        x = j * 13
        box(x, 0, 26 + 13 * (x / 67) ** 4, 10, 37 - j**2, 3, pick(drift), 1)
    rod((-53, 1, 37), (70, 0, 33), 2.1, hemp)
    spool(32, 5, 32, 10, hemp)
    if i:
        rod((0, 0, 21), (-9, -4, 178), 3.1, walnut, 10, 1.3)
        catenary((-66, 0, 39), (-9, -4, 169), 5, 1.1, hemp)
        wall([(-62, 51), (-12, 151), (-7, 55)], -1, 2, white)
        wall([(-2, 64), (-5, 145), (57, 54), (31, 61)], -2, 2, hemp)
        wall([(-7, 178), (25, 174), (-7, 162)], -4, 2, red)
        lantern(50, 7, 34)
    else:
        rod((-55, -8, 39), (29, 31, 47), 2.3, oak)
        rod((-45, -22, 37), (46, 26, 43), 2.2, oak)
        box(4, -4, 43, 29, 33, 28, drift[2], 1.8)
        box(4, -4, 57, 33, 38, 5, red, 1)
    for j in range(16):
        x = U(-63, 63)
        y = pick([-1, 1]) * (27 - 9 * (x / 65) ** 2) + U(-3, 3)
        rod((x - 4, y, 0.6), (x + U(3, 11), y + 1.5, 1), 0.9, foam)


variations("tileSea", 4, sea_tile, True)
variations("tileDock", 4, dock_tile, True)
variations("ropes", 2, ropes)
variations("cutter", 2, cutter)
stamp("net", basket)
stamp("mooring", lambda: mooring(lit=True))
stamp("reef", lambda: reef(0, 0, 22))
stamp("beacon", lighthouse)


# THE AUDITORIUM. Carved plasterwork, frayed velvet and the orbiting scenery
# of the final production, with a break in the left proscenium.
velvet = material("Velvet", "bf1127", "720c24", freq=8)
damask = material("Damask", "8e1b35", "530f24", freq=12)
gilt = material("Gold leaf", "ffe187", "bc752e", 0.4, 0.31)
umber = material("Rococo oak", "813e29", "371c29")
orchid = material("Silk", "b42b52", "631e51")
backdrop = material("Painted midnight", "263865", "0c122c")
moon = material("Footlit vellum", "ffdc8a", emit=1.7)
mist = material("Stage flats", "5480a7", "334662")
spruce = [
    material("Stage", c, d, freq=5)
    for c, d in (
        ("9a6a47", "6a372d"),
        ("a26a4c", "73392c"),
        ("af7651", "733e2e"),
        ("a65a4e", "754234"),
        ("985e46", "6e4136"),
    )
]


def parquet(i):
    base(ink)
    for r in range(2):
        for c in range(2):
            horizontal = (r + c) % 2
            for k in range(4):
                t = k * 10 - 15
                x, y = c * 40 - 20, r * 40 - 20
                if horizontal:
                    box(x, y + t, -3.5, 39.4, 9.5, 7, pick(spruce), 0.6)
                else:
                    box(x + t, y, -3.5, 9.5, 39.4, 7, pick(spruce), 0.6)
    if i == 1:
        for _ in range(14):
            x, y, d = U(-30, 31), U(-28, 32), U(3, 9)
            slab([(x, y), (x - d, y - d * 0.5), (x - 2, y)], 0.2, 0.2, walnut)


def aisle(i):
    base(damask)
    for side in [-1, 1]:
        for pos, w, m in [(37, 4, velvet), (32, 2, gilt), (22, 1.5, bronze)]:
            box(pos * side, 0, 0, w, 92, 1, m)
        for j in range(4):
            x, y = 27 * side, j * 20 - 30
            box(x, y, 0.3, 5.5, 5.5, 1, gilt if j % 2 else umber, yaw=pi / 4)
    ring(0, 0, 0.4, 16, 0.85, bronze, n=24)
    if i == 1:
        compass(0, 0, 1, 14, gilt, bronze)


def drape(cx, y, z, w, h, side, color):
    # Double gathered curtains with irregular folds, a tied waist, and a
    # torn, gilt-stitched hem. Keep each vertical pleat continuous at the tie.
    cols = 30
    verts, faces = [], []
    for j in range(26):
        t = j / 25
        gathered = (1 - abs(t - 0.66)) ** 5
        for k in range(cols + 1):
            u = k / cols
            x = cx + side * w * ((u - 0.5) * (1 - 0.7 * gathered) + 0.36 * gathered)
            v = sin(u * 12 * pi + 0.6 * cos(t * 2 * pi))
            y1 = y + (1 - 0.65 * gathered) * (v * 5.5 + 2 * sin(2 * pi * t) + 5 * u)
            z1 = z + h * (1 - t) + t**7 * (v * 4 + 8 * u)
            p = (x, y1, z1)
            verts.append(p)
            a = len(verts) - 1
            if j and k:
                faces.append((a - cols - 2, a - 1, a, a - cols - 1))
    solid(verts, faces, color)
    for j in (1, 24):
        stroke(verts[j * (cols + 1) : (j + 1) * (cols + 1)], 1.3, gilt)
    stroke(verts[:: cols + 1], 1.35, gold)
    # Braided cord with a tassel
    tx = cx + side * w * 0.33
    ring(tx, y + 2, z + h * 0.34, w * 0.24, 2.8, chain, n=18, ratio=0.44)
    catenary((tx, y + 8, z + h * 0.34), (tx - side * 17, y + 9, z + h * 0.26), 2, 1.3, gilt)
    disc(tx - side * 17, y + 9, z + h * 0.26 - 24, 5, 25, gilt, 9, 1.8)


def swag(cx, y, z, w, sag, color):
    count = 26
    for j in range(3):
        top, bottom = [], []
        for k in range(count + 1):
            u = k / count
            d = 4 * u * (1 - u)
            x = cx + (u - 0.5) * w
            v = y + d * (4 + 4 * j) + sin(u * 12 * pi) * 2.0
            top.append((x, v - 4, z - d * (sag * 0.33 * j - 4)))
            bottom.append((x, v, z - d * (sag * 0.33 * (j + 1)) - 9))
        join(top, bottom, color)
        stroke(bottom, 1.0 if j < 2 else 2, bronze if j < 2 else gilt)


def pilaster(x, y, z, h):
    box(x, y, z + h / 2, 22, 23, h, umber, 3)
    for dx in [-8, 0, 8]:
        disc(x + dx, y + 10, z + 17, 4, h - 38, gold, 10, 3.2)
    for at, w, m in [
        (6, 31, umber),
        (12, 29, gilt),
        (25, 24, gold),
        (h - 32, 24, gilt),
        (h - 21, 28, bronze),
        (h - 12, 33, gilt),
        (h - 4, 36, umber),
    ]:
        box(x, y, z + at, w, w * 0.9, 8, m, 1.5)


def ramp(x, y, z, w, n):
    box(x, y, z + 4, w, 15, 8, umber, 1.5)
    box(x, y + 7, z + 7, w, 3, 3, gold, 0.8)
    for k in range(n):
        a = x + w * ((k + 0.5) / n - 0.5)
        disc(a, y, z + 8, 6, 6, bronze, 10, 4)
        disc(a, y, z + 13, 4.5, 8, flame, 10, 2.4)


def stage():
    box(0, 0, 11, 386, 78, 22, umber, 4)
    for j in range(6):
        box(0, j * 12 - 30, 23, 384, 11.2, 5, pick(spruce), 1)
    box(0, -34, 127, 350, 8, 214, backdrop, 3)
    for _ in range(41):
        x, z = U(-115, 115), U(62, 224)
        if R(0, 4):
            box(x, -29, z, 2.1, 2, 4, moon, roll=0.65)
        else:
            compass(x, -28, z, U(6, 11), glint, moon, True)
    # Wooden moon and three rows of shifting mountain flats.
    rod((32, -28, 126), (32, -25, 126), 34, moon, 40)
    rod((42, -24, 134), (42, -23, 134), 30, backdrop, 40)
    ring(33, -22, 126, 40, 1, bronze, True)
    for i, m in enumerate([mist, marble, dark]):
        pts = [(-140, 20)]
        for j in range(15):
            pts.append((j * 20 - 140, 40 + (U(27, 54) if j % 2 else 23) - i * 18))
        pts.append((140, 20))
        wall(pts, -21 + 4 * i, 3, m)
        stroke([(x, -18 + 4 * i, z) for x, z in pts], 1.5, bronze)
    for side in [-1, 1]:
        pilaster(171 * side, -6, 20, 218)
        drape(110 * side, 3, 24, 84, 205, side, velvet)
        lantern(171 * side, 13, 70)
        light(149 * side, 30, 104, 15, "ff9438", 16)
        ramp(105 * side, 35, 26, 164, 6)
    box(0, -12, 241, 382, 34, 16, umber, 3)
    box(0, 3, 247, 388, 8, 8, gilt, 2)
    for j in range(-1, 2):
        swag(j * 116, 3, 233, 122, 41 if j else 36, velvet)
    for x in [-174, -58, 58, 174]:
        disc(x, 7, 232, 11, 20, gold, 9, 4)
        rod((x, 7, 229), (x, 18, 229), 8.5, chain)
    light(0, 15, 148, 11, "ed8044", 16)
    light(0, 37, 54, 22, "ffe093", 22)


def chair(x=0, y=0, broken=False):
    for side in [-1, 1]:
        box(x + 17 * side, y, 17, 4.5, 32, 36, umber, 1)
        box(x + 17 * side, y, 34, 6, 37, 5, gold, 1.2)
    box(x, y, 15, 31, 35, 11, velvet, 3)
    box(x, y + 15, 12, 26, 4, 4, bronze, 0.8)
    if broken:
        box(x + 4, y + 4, 25, 25, 38, 6, damask, 2, yaw=0.4)
        return
    box(x, y - 17, 40, 37, 9, 50, gold, 3.7)
    box(x, y - 13, 42, 32, 8, 43, damask, 3.7)
    for dx in [-7, 0, 7]:
        box(x + dx, y - 8, 48, 2.4, 1.8, 3, gilt)


def note_stand():
    for i in range(3):
        a = i * tau / 3
        rod((0, 0, 16), (cos(a) * 22, sin(a) * 22, 0), 2.5, bronze)
    disc(0, 0, 8, 2.6, 74, iron)
    box(0, 0, 76, 49, 31, 4, walnut, 1, tilt=-0.51)
    box(0, 14, 71, 51, 3, 10, gold, 1)
    for x in [-11, 11]:
        box(x, 0, 80, 20, 28, 1, page, tilt=-0.51)
        for k in range(-4, 5):
            box(x, k * 2.3, 81.4 - k * 1.3, 16, 0.65, 0.3, ink)
            box(x + U(-7, 7), k * 2.3, 81.8 - k * 1.3, 2, 2, 0.4, ink)


def harp():
    p = [(-18, 0, 14), (-23, 0, 128), (-14, 0, 137), (13, 0, 111), (32, 0, 134)]
    for j in range(10):
        rod((-17 + 5 * j, 1, 19 + j * 10), (-17 + 5 * j, 1, 122 - 7 * sin(j / 3)), 0.57, gilt)
    stroke(p, 5.5, gold)
    stroke([(x, y + 5, z) for x, y, z in p], 1.7, gilt)
    rod((-18, 0, 14), (32, 0, 134), 12, burl, 12, 5)
    for z in [12, 101, 119]:
        disc(-21, 0, z, 8, 7, gilt)
    box(-8, 0, 7, 47, 34, 13, umber, 3)


def gallery(i):
    box(0, -21, 78, 81, 16, 158, damask if i else umber)
    for j in [-1, 1]:
        pilaster(j * 36, -4, 0, 153)
    swag(0, -5, 153, 68, 48, velvet)
    box(0, -3, 153, 81, 32, 9, gold, 1.5)
    for j in range(5):
        disc(j * 11 - 22, 12, 5, 3.3, 53, bronze, 8, 2.3)
    for z in (6, 53):
        box(0, 10, z, 80, 11, 10, umber, 2)
        box(0, 10, z + 5, 80, 14, 4, gold, 1)
    if i:
        lantern(0, 11, 64)
        light(0, 6, 88, 18, "ff952f", 20)


variations("tileStage", 3, parquet, True)
variations("tileAisle", 2, aisle, True)
variations("gallery", 2, gallery)
variations("stalls", 3, lambda i: [chair(d * 20, 0, i == 2 + d) for d in [-1, 1]])
variations("wings", 2, lambda i: drape(0, 0, 0, 72, 185, 1 - 2 * i, velvet if i else damask))
stamp("stage", stage)
stamp("footlights", lambda: ramp(0, 0, 0, 80, 3))
stamp("score", note_stand)
stamp("harp", harp)
stamp("seat", chair)


# THE AURORA LINE. An equatorial refractor pokes out of a shuttered and
# heavily iced drum. Both roof halves are ruled in copper meridians.
frost = material("Hoarfrost", "effbff", "c5dbeb", freq=3.1)
snow = material("Snowdrift", "fffefd", "eaf2ff", freq=3.7)
quartz = material("Blue ice", "83d5fa", "4a8ebc", 0.27, 0.29)
pale = material("Thin ice", "c2f2fe", "9cd6e8", 0.17, 0.35)
teak = material("Frozen teak", "8ba2b6", "3e506e")
aurora = material("Old copper", "42ada2", "195967", 0.36, 0.45)
verde = material("Patina", "397c84", "19354a", 0.38, 0.36)
alpine = material("Fir", "347383", "0d3d4a")
glacier = material("Crevasse", "235275", "122334", 0.2, 0.4)
lenses = material("Optics", "38c9d7", "16618e", 0.43, 0.18)
rim = material("Green limb", "77ffda", emit=1.4)


def wind_tile(i, m, shades):
    base(m)
    for j in range(16):
        x, y = U(-29, 31), U(-36, 36)
        s = U(1.5, 7) if j % 3 else U(7, 24)
        slant = U(-0.3, -0.18)
        pts = [
            (x - s, y - s * slant),
            (x - s / 3, y - s * slant / 3 - 1.8),
            (x + s, y + s * slant),
            (x, y + U(1, 3)),
        ]
        slab(pts, -1.6 + j * 0.08, 0.18, pick(shades))


def ice_tile(i):
    base(quartz)
    for _ in range(3):
        x, y = U(-40, 40), U(-40, 40)
        pts = [(x, y, 0)]
        for k in range(R(2, 6)):
            x, y = x + U(-1, 12), y + U(-9, 4)
            pts.append((max(-42, min(42, x)), max(-42, min(42, y)), 0))
        stroke(pts, U(0.4, 1.1), pale if i else frost)
    if i == 1:
        for j in range(9):
            x, y = U(-28, 28), U(-35, 35)
            slab([(x - 4, y + 1), (x + 5, y - 3), (x + 1, y + 2)], 0.4, 0.5, pale)


def star_tile(i):
    base(iron)
    chip(0, 0, 79, 79, [teak, teak, verde, marble][i], False)
    for s in (-1, 1):
        box(s * 33, 0, 0, 1.2, 78, 1, bronze)
        box(0, s * 33, 0, 78, 1.2, 1, bronze)
        for t in (-1, 1):
            disc(s * 33, t * 33, 0.3, 2, 1, chain)
    if i == 3:
        compass(0, 0, 0.5, 27, gold, frost)
        ring(0, 0, 1, 20, 1, bronze, n=24, ratio=0.88)


def snowcap(x, y, z, r):
    pts = []
    a = U(0, 6)
    for j in range(9):
        px = r * cos(a + j * tau / 9)
        py = r * 0.82 * sin(a + j * tau / 9)
        pts.append((x + px, y + py, z + U(-0.12, 0.05) * r))
    join(
        pts,
        [(x + 0.71 * (u - x), y + 0.68 * (v - y), w + 0.27 * r) for u, v, w in pts],
        snow,
        min(2, r / 10),
    )


def berg(i):
    for j in range(6):
        x, y, r = U(-23, 23), U(-16, 16), U(12, 24)
        h = U(9, 30 + i * 19)
        disc(x, y, 0, r, h, pick(slate + [glacier, quartz]), 7, r * 0.74)
        snowcap(x, y, h, r * 0.85)
        if j % 2:
            for k in range(4):
                disc(x + U(-6, 6), y + 0.78 * r, h, 1.9, -U(7, 17), pale, 6, 0.25)


def fir(i):
    h = 125 + 53 * i
    disc(0, 0, 0, 7, h, walnut, 8, 1.5)
    for j in range(5):
        z, size = h * (0.2 + j * 0.17), (40 - 6 * j) * (1 + 0.16 * i)
        for k in range(9):
            a = (k + U(0, 0.3)) * tau / 9 + j * 2
            r = size * U(0.78, 1.12)
            x, y = r * cos(a), r * sin(a) * 0.88
            edge = [
                (x, y, z - r * 0.39),
                (x * 0.65 - y * 0.37, y * 0.65 + x * 0.37, z),
                (0, 0, z + size),
                (x * 0.65 + y * 0.37, y * 0.65 - x * 0.37, z),
            ]
            join(edge, [(u, v, w - 6) for u, v, w in edge], alpine)
            if R(0, 5):
                cap = [(u * 0.88, v * 0.88, w + 14) for u, v, w in edge]
                solid(cap, [(0, 1, 2), (0, 2, 3)], pick([snow, frost]))
    disc(0, 0, h - 10, 8, 32, frost, 9, 1)
    snowcap(-4, 2, 7, 16)


def baluster(i):
    for x in [-30, 30]:
        disc(x, 0, 0, 8, 54, iron, 8, 5)
        disc(x, 0, 6, 9, 8, bronze)
        disc(x, 0, 47, 8, 6, bronze)
        if i and x == -30:
            lantern(x, 0, 54, glyph)
            light(x, 0, 69, 9, "5ee3ff", 12)
        else:
            snowcap(x, 0, 54, 10)
    for x in range(-20, 23, 10):
        disc(x, 0, 8, 1.4, 33, iron)
    for z in [9, 41]:
        box(0, 0, z, 80, 8, 5, bronze, 1)
    box(0, 0, 45, 80, 10, 4, frost, 1.9)
    for _ in range(7):
        disc(U(-24, 24), 5, 44, 2, -U(6, 24), pale, 6, 0.25)


def dome():
    # Octagonal heated base with turquoise windows and iced-over ledges.
    disc(0, 0, 0, 120, 23, iron, 24, 109)
    disc(0, 0, 23, 109, 82, teak, 24)
    for k in range(24):
        a = tau * (k + 0.5) / 24
        x, y = cos(a), sin(a)
        box(107 * x, 107 * y, 59, 26, 8, 66, marble, 2, yaw=a - pi / 2)
        box(111 * x, 111 * y, 61, 18, 4, 41, glyph if k % 4 else glass, 1, yaw=a - pi / 2)
        for z in (42, 60, 80):
            box(113 * x, 113 * y, z, 22, 4, 3.5, bronze, yaw=a - pi / 2)
        box(113 * x, 113 * y, 60, 3, 4, 44, iron, yaw=a - pi / 2)
    for z, r, h, m in [
        (22, 117, 6, frost),
        (90, 116, 8, gold),
        (98, 120, 7, frost),
        (105, 112, 11, iron),
        (116, 116, 5, bronze),
    ]:
        disc(0, 0, z, r, h, m, 48)
    for k in range(25):
        a = U(0.1, pi - 0.1)
        disc(118 * cos(a), 118 * sin(a), 100, U(1.2, 3), -U(6, 23), pale, 6, 0.25)

    # Split dome on a diagonal track. A quadrant is withdrawn over the drum.
    def meridian(a, r=111):
        return [
            (r * cos(a) * cos(j * pi / 24), r * sin(a) * cos(j * pi / 24), 121 + r * sin(j * pi / 24))
            for j in range(13)
        ]

    for k in range(24):
        a = tau * k / 24
        if k in (0, 1, 2, 3, 4):
            continue
        u, v = meridian(a), meridian(a + tau / 24)
        solid(
            u + v, [(i, i + 1, i + 14, i + 13) for i in range(12)], [aurora, verde, aurora, verde][k % 4]
        )
        stroke(u, 1.8, bronze)
        if 6 < k < 18:
            stroke(u[0:8], 2.4, frost)
    stroke(meridian(0), 4, gold)
    stroke(meridian(tau * 5 / 24), 4, frost)
    disc(0, 0, 231, 20, 8, bronze)
    snowcap(-2, 0, 238, 19)
    disc(0, 0, 239, 3.8, 44, iron, 10, 1.4)
    disc(0, 0, 279, 5, 6, glint)

    # Long barrel and multi-coated lens with a glint just inside the hood.
    def axis(t):
        return (t * 0.93, t * 0.55, 133 + t * 0.72)

    rod(axis(0), axis(183), 24, marble, 24, 29)
    for t, h, r, m in [
        (45, 9, 26, chain),
        (90, 8, 30, gold),
        (110, 37, 29, aurora),
        (145, 8, 32, gold),
        (162, 18, 33, iron),
        (180, 6, 35, chain),
        (186, 1, 31, dark),
        (187, 1, 26, lenses),
        (188, 1, 21, marble),
    ]:
        rod(axis(t), axis(t + h), r, m, 28)
    x, y, z = axis(189)
    rod((x - 3, y + 10, z + 6), (x - 2, y + 11, z + 7), 5, rim, 14)
    for i in range(5):
        box(0, 128 - 5 * i, i * 4 + 2, 55, 10, 8 * i + 5, teak, 1)
    for side in [-1, 1]:
        lantern(side * 34, 114, 17, glyph)
    light(0, 120, 59, 25, "54fff5", 24)


def stove():
    for x in [-15, 15]:
        for y in [-10, 10]:
            disc(x, y, 0, 3, 11, iron)
    box(0, 0, 31, 41, 34, 47, iron, 4)
    box(0, 19, 31, 31, 4, 29, bronze, 2)
    box(0, 22, 31, 23, 3, 18, flame)
    for k in range(-2, 3):
        box(k * 4, 24, 31, 1, 1.5, 21, iron)
    box(0, 0, 55, 47, 39, 5, bronze, 2)
    disc(8, -7, 54, 7, 46, iron, 12)
    disc(8, -7, 96, 10, 5, bronze)
    light(0, 25, 31, 11, "ff792b", 16)


def glass_rack():
    box(0, 0, 9, 63, 29, 18, teak, 2)
    for y in [-12, 12]:
        box(0, y, 22, 68, 5, 8, bronze, 1)
    for j in range(8):
        x = j * 7 - 26
        box(x, 0, 36, 3.5, 27, U(32, 46), pick([lenses, pale, frost]), 1, roll=0.13)


variations("tileSnow", 4, lambda i: wind_tile(i, frost, [snow, frost, pale]), True)
variations("tileIce", 3, ice_tile, True)
variations("tileStar", 4, star_tile, True)
variations("berg", 3, berg)
variations("fir", 2, fir)
variations("iceRail", 2, baluster)
stamp("dome", dome)
stamp("stove", stove)
stamp("glassRack", glass_rack)


# THE CARAVANSERAI. A court of tiled drinking fountains, canvas shades,
# manuscripts and coils of kelim fragments almost overtaken by drifting sand.
sand = material("Sand", "f3cb82", "d59a5f", freq=2)
dune = material("Dune", "f7d7a1", "dfb379", freq=4)
clay = material("Adobe", "e8ac6b", "9c4e37", freq=4)
ochre = material("Oasis plaster", "efbe80", "c78652")
brick = material("Brick", "bb6239", "81402c")
terra = material("Terracotta", "f79f58", "b85126")
cobalt = material("Indigo", "1c60be", "123776", 0.18, 0.29)
aqua = material("Frit", "1dbfb3", "117984", 0.2, 0.32)
saffron = material("Saffron", "ffb836", "e47926")
madder = material("Madder", "f45234", "af2741")
date = [material("Dates", c, "31573d") for c in ("799644", "80ac57", "b0bf54", "609553")]
dyes = [madder, cobalt, saffron, orchid, aqua]
pitchers = [terra, ochre, cobalt, aqua]


def zellige(i):
    base(brick)
    for j in range(4):
        x, y = (j % 2) * 40 - 20, (j // 2) * 40 - 20
        box(x, y, -4, 39.2, 39.2, 8, pick([ochre, clay, ochre]), 0.8)
        if i > 1:
            for k in range(2):
                box(x, y, 0.51, 19, 19, 0.64, cobalt if i == 2 else aqua, yaw=k * pi / 4)
            box(x, y, 1, 9, 9, 0.7, white, yaw=pi / 4)
            box(x, y, 1.4, 4, 4, 0.2, gold)
        if R(0, 7):
            for a in [-1, 1]:
                for b in [-1, 1]:
                    u, v = x + a * 19, y + b * 19
                    slab([(u, v), (u - 8 * a, v), (u, v - 8 * b)], 0.5, 0.5, cobalt if i % 2 else brick)


def pot(x, y, z, s, m, liquid=None):
    for h, r, t, end, c in [
        (0, 10, 6, 15, m),
        (6, 15, 23, 19, m),
        (14, 17, 4, 17.5, gold),
        (27, 19, 12, 9, m),
        (39, 9, 7, 10, m),
        (46, 11, 3, 11, bronze),
        (49, 8, 0.6, 8, liquid or ink),
    ]:
        disc(x, y, z + h * s, r * s, s * t, c, 18, end * s)
    for side in [-1, 1]:
        ring(x + side * 14 * s, y, z + 35 * s, 7 * s, 2.1 * s, m, True, 12, 1.3)


def vats():
    for x, y, color in [(-16, -7, cobalt), (16, 9, madder)]:
        disc(x, y, 0, 15, 28, clay, 14, 19)
        ring(x, y, 27, 18, 2.5, terra, n=18)
        disc(x, y, 28, 16.5, 0.5, color, 16)
        rod((x + 3, y, 25), (x + 8, y + 7, 59), 1.6, walnut)
        box(x - 14, y + 1, 21, 4, 15, 23, color, 1.5, roll=0.37)


def rugs(x=0, y=0, z=0):
    for j in range(4):
        u, v = x + 9 * (1 if j % 2 else -1), y + 9 * (1 if j > 1 else -1)
        h = U(44, 74)
        disc(u, v, z + 3, 9, h, dyes[j], 14)
        for k in [5, h * 0.65, h - 7]:
            disc(u, v, z + k, 9.6, 2.5, gold)
        disc(u, v, z + 3 + h, 7.5, 2, page)
        spool(u, v, z + 5 + h, 4, dyes[j], 1)


def palm(i):
    x, y = (-24 if i else 18), U(-12, 0)
    h = 128 + i * 56
    for j in range(14):
        u, v = j / 14, (j + 1) / 14
        rod(
            (x * u * u, y * u, h * u),
            (x * v * v, y * v, h * v + 1),
            8.6 - u,
            pick([clay, brick, walnut]),
            9,
            10 - u,
        )
    for j in range(18):
        a = j * 2.4
        c, t = cos(a), sin(a)
        size = U(38, 65) if j < 9 else U(22, 47)
        rise = U(-29, -8) if j < 9 else U(5, 32)
        m = pick(date)
        midrib = []
        for k in range(13):
            u = k / 12
            d = size * u
            z = h + 76 * u * (1 - u) + rise * u
            p = (x + c * d, y + t * d * 0.8, z)
            midrib.append(p)
            for side in [-1, 1]:
                width = side * (sin(u * pi) * 11 + 1)
                q = (p[0] + c * 9 - t * width, p[1] + t * 9 + c * width, z - U(5, 14))
                tip = (p[0] + c * 5, p[1] + t * 5, z - 2)
                solid([p, tip, q], [(0, 1, 2)], m)
        stroke(midrib, 2.1, m)
    growth(0, 0, 0.86, 0, 42)
    for _ in range(12):
        disc(x + U(-12, 12), y + U(-9, 9), h - U(6, 25), U(2, 5), 7, terra, 7)


def well():
    # Glazed front arcade. The octagonal basin is layered into the same
    # composition so its water appears to spill from the carved spout.
    for side in [-1, 1]:
        x = side * 131
        box(x, -28, 92, 99, 57, 184, clay, 2)
        box(x, -25, 186, 106, 63, 12, ochre, 2.3)
        for k in range(4):
            if side == -1 and k == 2:
                continue
            u = x + k * 27 - 40
            box(u, -27, 205, 19, 49, 31, ochre, 2.3)
            box(u, -27, 222, 14, 45, 7, clay, 2)
        for k in range(7):
            u = x + k * 14 - 42
            box(u, 2, 139, 12.5, 5, 23, aqua if k % 2 else cobalt, 0.5)
            box(u, 6, 139, 6.5, 2, 9, white, roll=pi / 4)
        box(x, 2, 67, 47, 5, 79, walnut, 1)
        for k in range(-3, 4):
            box(x + k * 5, 6, 66, 3, 3, 74, burl)
        lantern(x, 11, 67)
        light(x, 20, 90, 11, "ffaa47", 14)
    box(0, -30, 127, 188, 63, 254, ochre, 3)
    box(0, -26, 254, 201, 74, 15, clay, 3)
    box(0, -26, 265, 211, 81, 11, ochre, 2)
    # The star mosaic on the parapet survives beneath a veil of blown sand.
    for k in range(2):
        box(0, -26, 271, 46, 46, 2, aqua if k else cobalt, yaw=k * pi / 4)
    compass(0, -26, 272, 25, gold, page)
    for side in [-1, 1]:
        for k in range(5):
            x = side * (39 + k * 13)
            if side == -1 and k > 2:
                continue
            box(x, -26, 271, 10, 10, 2, cobalt if k % 2 else aqua, yaw=pi / 4)
    for j in range(19):
        x, y = U(-100, -58), U(-54, -4)
        box(x, y, 273, U(3, 13), U(4, 11), U(3, 7), pick([clay, brick, ochre]), 1, yaw=U(-0.8, 0.8))
    for k in range(-6, 7):
        box(k * 15, 8, 227, 14, 12, 21, cobalt if k % 2 else aqua)
        box(k * 15, 15, 227, 8, 2, 9, gold, roll=pi / 4)
    for side in [-1, 1]:
        disc(side * 74, 19, 5, 11, 143, terra, 12)
        for z in [10, 21, 125, 139]:
            disc(side * 74, 19, z, 14, 8, gold if z == 21 else ochre)
    # Recessed turquoise niche within the pointed horseshoe arch.
    curve = [
        (-64, 112),
        (-66, 145),
        (-54, 173),
        (-39, 186),
        (0, 214),
        (39, 186),
        (54, 173),
        (66, 145),
        (64, 112),
    ]
    for k, m in enumerate([aqua, cobalt, teal]):
        s = 1 - k * 0.13
        pts = [(-58 * s, 0)] + [(x * s, 121 + (z - 121) * s) for x, z in curve] + [(58 * s, 0)]
        wall(pts, k * 3 + 5, 4, m, 1)
        stroke([(x, k * 3 + 10, z) for x, z in pts], 2.3, gold if k else white)
    for j in range(-2, 3):
        for k in range(4):
            box(j * 15, 17, 66 + k * 25, 9, 2, 13, aqua, roll=pi / 4)
    ring(0, 18, 128, 25, 2.5, gold, True)
    compass(0, 19, 128, 27, gold, chain, True)
    for j in range(-1, 2):
        x = j * 33
        rod((x, 13, 85), (x, 31, 85), 6, bronze)
        points = [(x, 31 + 30 * t / 10, 85 - 54 * (t / 10) ** 2) for t in range(11)]
        stroke(points, 2.7, pale)
    for z, r, h, m in [(0, 77, 9, clay), (9, 72, 16, cobalt), (25, 75, 5, white), (30, 69, 1, aqua)]:
        disc(0, 58, z, r, h, m, 10)
    for x in [-33, 0, 33]:
        ring(x, 62, 32, 11, 1.3, pale, n=20, ratio=0.59)
    for side in [-1, 1]:
        pot(91 * side, 44, 0, 1.3, terra)
        growth(91 * side, 44, 61 / 80, 61, 36)
        for i in range(8):
            if side < 0:
                rubble(side * U(127, 169), U(19, 52), U(4, 15))


def mudwall(i):
    for k in range(3):
        for j in [-1, 1]:
            if i and j > 0 and k >= 1:
                continue
            box(j * 20, 0, k * 25 + 13, 39.5, 39, 25, pick([ochre, clay]), 2)
    if not i:
        box(0, 0, 78, 81, 46, 12, ochre, 2)
        box(0, 21, 61, 80, 4, 13, aqua, 1)
        for k in range(7):
            box(k * 12 - 36, 24, 61, 6, 3, 8, cobalt, roll=pi / 4)
    else:
        for _ in range(7):
            rubble(U(-5, 26), U(-14, 20), U(6, 16))
        growth(21, -3, 0.76)


def awning(x, y, z, w, d, col, secondary):
    # Striped canvas bowed by use. The hems vary in length at each pole.
    for j in range(9):
        u = j / 9
        material = col if j % 2 == 0 else secondary
        a = x - w / 2 + u * w
        b = a + w / 9
        panels = []
        for k in range(9):
            t = k / 8
            h = z + 19 * (1 - t) - sin(t * pi) * 9 - sin(u * pi) * 7
            panels.extend([(a, y + t * d, h), (b, y + t * d, h)])
        solid(panels, [(i, i + 1, i + 3, i + 2) for i in range(0, 16, 2)], material)
        h = panels[-1][2]
        wall([(a, h + 1), (b, h + 1), (b, h - 9), ((a + b) / 2, h - 16), (a, h - 9)], y + d, 2, material)
        disc((a + b) / 2, y + d, h - 18, 1.5, 4, gilt)


def stall(i):
    for x in [-72, 72]:
        disc(x, -29, 0, 4.5, 147, walnut)
        disc(x, 4, 0, 3.5, 134, burl)
        for z in [3, 69, 119, 132]:
            disc(x, 4, z, 5.5, 5, gold)
    box(0, -30, 62, 140, 8, 124, plum if i else teal, 1.5)
    box(0, 13, 19, 142, 39, 38, oak, 2)
    box(0, 13, 37, 150, 46, 6, burl, 1.7)
    box(0, 32, 20, 128, 6, 28, [aqua, madder, orchid][i])
    for x in range(-55, 60, 10):
        box(x, 36, 21, 6, 1.5, 9, gold if x % 20 > 10 else page, roll=pi / 4)
    awning(0, -43, 127, 162, 48, [aqua, madder, cobalt][i], [cobalt, saffron, orchid][i])
    if i == 0:
        bookpile(-42, 15, 39, 4)
        manuscript(1, 13, 43, 0.56)
        bookpile(46, 12, 39, 3)
    elif i == 1:
        for j in range(5):
            pot(-48 + j * 24, U(5, 17), 40, U(0.58, 0.84), pick(pitchers))
    else:
        rugs(-39, 12, 41)
        for j in range(4):
            box(22, 12, 46 + j * 9, 64 - j * 5, 27, 9, dyes[j], 2, yaw=U(-0.13, 0.13))
    lantern(64, 17, 40)
    light(57, 26, 67, 8, "ff9a36", 14)


variations("tileSand", 4, lambda i: wind_tile(i, sand, [sand, dune, dune]), True)
variations("tileCourt", 4, zellige, True)
variations("palm", 2, palm)
variations("adobe", 2, mudwall)
variations("stall", 3, stall)
stamp("cistern", well)
stamp("dyeVat", vats)
stamp("kelims", rugs)
stamp("waterJar", lambda: pot(0, 0, 0, 1.2, terra))


# Each place needed a reason for the books to have come there. The fittings
# below put the same bindings in very different hands, at a human scale.
def shelf_row(x, y, z, n, bindings=leather):
    for i in range(n):
        u = x + (i - (n - 1) / 2) * 7.5
        h = U(26, 41)
        m = pick(bindings)
        box(u, y, z + h / 2, 7, 15, h, m, 0.6)
        box(u, y, z + h - 0.3, 5.3, 13, 1, page)
        for off in [4, h - 8]:
            box(u, y + 7.5, z + off, 6.1, 1, 1.9, chain)
        if i % 3:
            box(u, y + 7.5, z + h * 0.53, 4.8, 1, 5.4, page)


def book_box(x=0, y=0, z=0):
    box(x, y, z + 3, 76, 43, 6, oak, 1.5)
    for side in [-1, 1]:
        box(x + side * 35, y, z + 24, 6, 45, 46, burl, 1)
        box(x, y - 20 * side, z + 15, 74, 5, 26, drift[0], 1)
        box(x + side * 30, y, z + 27, 6, 48, 4, bronze, 1)
    shelf_row(x, y - 8, z + 7, 8)
    shelf_row(x, y + 9, z + 8, 8)
    box(x, y + 23, z + 17, 23, 1.5, 12, page, 0.5)
    for i in range(3):
        box(x, y + 24, z + 12 + 3 * i, 13 - 2 * i, 0.65, 0.8, ink)


def barge():
    join(
        [(-112, -18, 0), (97, -18, 0), (119, 0, 0), (97, 24, 0), (-112, 24, 0)],
        [(-122, -28, 33), (104, -28, 33), (135, 0, 33), (104, 38, 33), (-122, 38, 33)],
        enamel,
        2,
    )
    for y in range(-23, 35, 10):
        box(-6, y, 34, 227, 9, 3, pick(drift), 0.9)
    box(-9, 39, 21, 225, 4, 6, white, 1.1)
    box(-8, 39, 33, 228, 5, 6, red, 1.3)
    for x in [-89, -23, 68]:
        ring(x, 42, 23, 12, 3.3, red, True)
        for side in [-1, 1]:
            box(x + side * 12, 43, 23, 6, 6, 7, white)
    box(-13, -22, 83, 155, 6, 100, walnut, 1)
    for z in [36, 84, 130]:
        box(-13, -13, z, 149, 28, 5, burl, 1)
        if z < 130:
            shelf_row(-13, -8, z + 3, 18)
    for x in [-86, 60]:
        box(x, -11, 83, 6, 28, 100, walnut, 1)
        disc(x, 18, 36, 3, 121, drift[2])
        lantern(x, 18, 99)
        light(x, 30, 116, 12, "ff9045", 13)
    awning(-13, -35, 152, 166, 53, enamel, white)
    box(-13, 17, 53, 122, 22, 35, walnut, 2)
    manuscript(-19, 20, 73, 0.53)
    bookpile(32, 19, 71, 2)
    spool(90, 0, 38, 16, hemp, 6)
    mooring(99, 17, 74)
    disc(-103, 0, 36, 4, 174, oak)
    wall([(-104, 208), (-137, 200), (-111, 183)], 0, 1, red)
    for side in [-1, 1]:
        stroke([(x, 32 * side + 11 + U(-4, 4), 2) for x in range(-110, 119, 10)], 1.7, foam)


def retreat(i):
    # A timber-lined reading room or a dressing room with a rail for costumes.
    wood = teak if i == 0 else umber
    lining = verde if i == 0 else damask
    box(0, -27, 78, 159, 9, 154, wood)
    box(0, -20, 75, 143, 9, 129, lining)
    for side in [-1, 1]:
        box(76 * side, -5, 78, 8, 49, 154, wood, 1.4)
        box(76 * side, 20, 78, 5, 5, 149, bronze, 1)
    box(0, 0, 5, 154, 49, 10, wood)
    box(37, 0, 72, 6, 40, 129, wood)
    box(-5, -1, 72, 6, 40, 129, wood)
    for z in [14, 56, 101]:
        box(15, 0, z, 39, 41, 4, burl)
        shelf_row(15, 9, z + 3, 4)
    for z in [144, 152]:
        box(0, -5, z, 165, 46, 6, wood if z == 144 else bronze, 1.8)
    box(55, 10, 24, 31, 36, 29, walnut, 1)
    lantern(55, 14, 40)
    light(55, 18, 64, 11, "ffa64b", 16)
    if i:
        rod((-74, 0, 131), (-6, 0, 131), 2.5, gilt)
        for j in range(4):
            x, m = -65 + j * 16, [teal, plum, velvet, saffron][j]
            box(x, 0, 77, 11, 24, 85, m, 4, roll=0.03)
            box(x, 0, 113, 12, 29, 11, gilt, 3)
            disc(x, 2, 119, 2, 13, bronze)
        bookpile(-50, 17, 11, 3)
        drape(-68, 18, 10, 26, 129, -1, velvet)
    else:
        box(0, -6, 157, 169, 46, 9, frost, 4)
        box(-39, -4, 92, 51, 8, 82, glass)
        for x in [-64, -39, -14]:
            box(x, 1, 94, 4, 4, 88, bronze)
        for z in [54, 95, 134]:
            box(-39, 1, z, 54, 5, 5, bronze)
        box(-38, 9, 35, 69, 44, 9, oak, 1.5)
        manuscript(-38, 13, 42, 0.62)
        for _ in range(11):
            disc(U(-75, 75), 17, 157, U(1.6, 3), -U(8, 22), pale, 6, 0.5)


def tatters(i):
    u = ([hemp, white, red], [madder, aqua, saffron, orchid])[i]
    catenary((-81, 0, 43), (80, 0, 38), 19, 1.2, hemp)
    for j in range(10):
        if R(0, 7) == 0:
            continue
        x = j * 16 - 72
        z = 22 + 19 * (x / 81) ** 2 - 0.03 * x
        wall([(x - 7, z), (x + 7, z), (x + U(-8, 0), z - U(13, 23))], 0, 1, pick(u))


stamp("barge", barge)
stamp("bookBox", book_box)
stamp("lodge", lambda: retreat(0))
stamp("wardrobe", lambda: retreat(1))
variations("flags", 2, tatters)


# Weathered transitions and damaged sections. In particular, the desert and
# snow spread over the paved floor instead of ending at a straight tile edge.
def blowover(i, whiteout):
    m = frost if whiteout else sand
    tones = [snow, frost, pale] if whiteout else [sand, dune, ochre]
    for j in range(4):
        x, y = U(-44, 44), U(-18, 18)
        r, d = U(35, 78), U(9, 28)
        pts = []
        for k in range(16):
            a = k * tau / 16
            dx = r * U(0.86, 1.1) * cos(a)
            dy = d * U(0.67, 1.2) * sin(a) - 0.24 * dx
            pts.append((x + dx, y + dy))
        slab(pts, j * 0.4, 0.75, m)
    for j in range(75):
        x = U(-100, 100)
        y = U(-37, 37) - 0.22 * x
        d = U(2, 19)
        pts = [(x - d, y + 0.23 * d), (x + d, y - 0.27 * d), (x + d * 0.24, y + U(1, 3.4))]
        slab(pts, 3, 0.28, pick(tones))


def fray(i):
    # Displaced planks and a coil of line trailing off the end of the dock.
    for k in range(7):
        x, y, d = U(-50, 52), U(-24, 25), U(9, 52)
        box(x, y, 3 + 2 * k, d, U(6, 15), 4, pick(drift), 0.9, U(-0.81, 0.37))
        rod((x, y, 7 + 2 * k), (x + 2, y, 11 + 2 * k), 0.8, iron)
    if i:
        spool(-31, 4, 20, 17, hemp, 4)
        spool(-31, 4, 20, 11, hemp, 3)
        pts = [(-30 + j * 8, 9 + 14 * sin(j * 0.72), 27 - j * 1.2) for j in range(12)]
        stroke(pts, 1.65, hemp)
    else:
        for _ in range(12):
            rubble(U(-51, 56), U(-22, 22), U(2, 10))


def sail_loft():
    for x in [-65, 65]:
        mooring(x, -5, 156)
    for k in range(11):
        box(k * 13 - 65, -21, 69, 12.2, 6, 127, pick(drift), 0.9)
    for z in [38, 99]:
        box(0, -16, z, 143, 6, 9, walnut, 1)
    box(0, -3, 19, 162, 50, 29, oak, 2)
    for k in range(12):
        box(k * 13 - 71, 0, 124, 12, 58, 8, pick([teak, verde, iron]), 1, tilt=-0.36)
    box(0, 28, 115, 164, 6, 9, bronze)
    catenary((-64, 21, 100), (66, 21, 99), 21, 1.7, hemp)
    for j in range(12):
        x = j * 8 - 38
        z = 77 + 20 * (x / 64) ** 2
        rod((x, 21, z), (x + 15, 22, z - 41), 0.9, hemp)
    for j in range(5):
        catenary((-38 + j * 3, 21, 83 - j * 8), (51 + j * 3, 21, 89 - j * 8), 9, 0.8, hemp)
    book_box(-36, 18, 35)
    lantern(-55, 21, 81)
    light(-53, 28, 96, 9, "ff9447", 12)
    ring(43, 14, 74, 23, 6, red, True)
    for j in range(4):
        a = j * tau / 4
        box(43 + cos(a) * 23, 14, 74 + sin(a) * 23, 13, 13, 13, white, 2)


def organ():
    box(0, -23, 86, 155, 10, 164, walnut, 2)
    box(0, 0, 33, 149, 51, 66, umber, 2)
    for side in [-1, 1]:
        pilaster(65 * side, 1, 0, 183)
        for j in range(5):
            x = (5 + 10.4 * j) * side
            h = 51 + j * 17 + U(-6, 6)
            if j == 3 and side == 1:
                h = 48
            disc(x, 0, 56, 4.9, h, gold)
            disc(x, 0, 56 + h, 4, 0.5, ink)
            for z in [73, 86]:
                disc(x, 0, z, 5.2, 3.4, chain)
    box(0, 9, 57, 109, 17, 7, gold, 1)
    box(0, 26, 42, 108, 31, 7, walnut, 1)
    for i in range(21):
        box(i * 5 - 50, 32, 47, 4.5, 17, 3, page, 0.7)
        if i % 7 not in (2, 6):
            box(i * 5 - 47.5, 29, 50, 3, 13, 4, ink, 0.7)
    box(0, -9, 179, 165, 34, 13, umber, 2)
    box(0, 6, 183, 167, 8, 6, gold, 1)


def chandelier():
    # The chandelier has fallen flat on the stage, pulling down its chain.
    ring(0, 0, 12, 49, 4.5, bronze)
    ring(0, 0, 14, 36, 3, gilt)
    for k in range(12):
        a = k * tau / 12
        x, y = 59 * cos(a), 59 * sin(a)
        rod((0, 0, 21), (x, y, 10), 1.7, gold)
        disc(x, y, 7, 5, 11, bronze, 8, 7)
        if k not in [2, 5, 8]:
            disc(x, y, 18, 3.4, U(6, 17), page)
        for j in range(6):
            px = x + U(-17, 17)
            py = y + U(-13, 13)
            disc(px, py, 1, U(1.7, 2.9), 6.5, pick([pale, white, chain]), 5, 0.5)
    disc(0, 0, 0, 13, 35, gold, 10, 5)
    for k in range(14):
        ring(6 * k, -4 * k + 9 * sin(k * 0.5), 35 - 2 * k, 6, 1.5, bronze, k % 2 == 0, 12, 0.6)


def rose_petals():
    for _ in range(37):
        x, y = U(-69, 69), U(-23, 23)
        m = pick([madder, velvet, velvet, plum, damask, orchid])
        slab([(x, y), (x + 5, y + 3), (x + 3, y + 6), (x - 3, y + 5)], 0, 0.8, m)
    for _ in range(2):
        x, y = U(-40, 40), U(-19, 19)
        rod((x, y, 1), (x - 20, y + 3, 1), 1.3, moss[1])
        disc(x, y, 1, 5.2, 9, velvet, 7, 7)
        disc(x, y, 10, 4.3, 4, scarlet, 7, 3.1)


def broken_gallery():
    box(0, -14, 57, 81, 20, 112, umber, 2)
    pilaster(-28, 0, 0, 146)
    for k in range(5):
        x, y = U(-16, 29), U(0, 17)
        disc(x, y, 6, 8, U(14, 41), bronze)
        for _ in range(3):
            rubble(x + U(-12, 10), y + U(-7, 11), U(4, 11))
    box(4, 3, 116, 86, 13, 9, gilt, roll=0.34)
    drape(-6, 12, 18, 47, 104, -1, damask)
    box(18, 12, 29, 53, 8, 12, umber, roll=-0.4)


def vellum(i):
    for k in range(4):
        angle = U(-0.98, 1.02)
        x, y = U(-32, 32), U(-18, 18)
        box(x, y, 1 + k * 2, 22, 29, 0.8, page, yaw=angle)
        for j in range(7):
            dy = j * 3 - 9
            box(
                x - sin(angle) * dy,
                y + cos(angle) * dy,
                1.6 + k * 2,
                U(7, 16),
                1.1,
                0.3,
                ink if j else scarlet,
                yaw=angle,
            )


def sundial():
    disc(0, 0, 0, 41, 15, brick, 12, 32)
    disc(0, 0, 15, 33, 5, ochre, 12)
    disc(0, 0, 20, 21, 31, terra, 12, 17)
    disc(0, 0, 51, 30, 8, cobalt, 16, 37)
    disc(0, 0, 59, 37, 4, aqua, 16)
    for k in range(24):
        a = k * tau / 24
        rod((22 * cos(a), 22 * sin(a), 65), (33 * cos(a), 33 * sin(a), 65), 1.2, gold)
    wall([(-25, 65), (20, 65), (20, 111)], 0, 3, bronze, 1)


variations("dune", 3, lambda i: blowover(i, False))
variations("powder", 3, lambda i: blowover(i, True))
variations("flotsam", 2, fray)
variations("vellum", 2, vellum)
stamp("loft", sail_loft)
stamp("organ", organ)
stamp("chandelier", chandelier)
stamp("petals", rose_petals)
stamp("shattered", broken_gallery)
stamp("sundial", sundial)

atlas("journeys", "journeys")
