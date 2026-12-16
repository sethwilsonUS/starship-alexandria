"""Broken bays, salvage, tide lines and impact trails for the eight landfalls."""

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
    stamp,
    pieces,
    detail_pass,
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
    vine,
    flower,
    leaf,
    bookpile,
    candle,
    lamp,
    arch,
    rubble,
    rock,
    trim,
    slate,
    iron,
    bronze,
    gold,
    chain,
    oak,
    burl,
    walnut,
    leather,
    page,
    ink,
    teal,
    turf,
    plum,
    scarlet,
    tarnish,
    moss,
    raspberry,
    rose,
    glass,
    periwinkle,
    amber,
    void,
    solid,
    compass,
    carpet,
    mahogany,
    clay,
    bottle,
    storm,
)

pieces.clear()
stain = material("Drowned paper", "b2b599", "675746", freq=6)
cinder = material("Charcoal", "312b2a", "070912", freq=7)
salt = material("Salt deposits", "e3eee2", "74abb5")
wet = material("Rain sheen", "477887", "18273c", metal=0.31, gloss=0.14, freq=2.6)
sand = material("Windblown sand", "edb766", "ac643c")
ochre = material("Glazed brick", "d38045", "764434")
snow = material("Firn", "efffff", "a1bbce", freq=2.2)
ice = material("Glacial ice", "b2f3ff", "4792d3", 0.16, 0.21)
lead = material("Oxidised lead", "61687b", "182034", 0.45, 0.46)
velvet = material("Torn velvet", "bb2b45", "46092d", freq=8)
colors = [rose, periwinkle, glass, amber]


def debris(x, y, r, count):
    for i in range(count):
        a = U(0, tau)
        d = U(0, r)
        rubble(x + d * cos(a), y + d * 0.61 * sin(a), U(2, 9))


def timber(a, b, r=5, m=oak):
    rod(a, b, r, m, 4, r * 0.91)
    x, y, z = a
    u, v, w = b
    rod((x, y, z + r * 0.79), (u, v, w + r * 0.74), 0.85, burl if m != cinder else walnut, 4)


def fracture(x, y, length, angle, r):
    # Tapering, branching fissures reveal dark earth between worn edges.
    p = (x, y, 1)
    for i in range(10):
        t = angle + U(-0.63, 0.63)
        q = p[0] + cos(t) * length * 0.1, p[1] + sin(t) * length * 0.1, 1
        width = r * (1 - i / 10)
        rod(p, q, width, void, 5, width * 0.88)
        if i in (2, 4, 7):
            j = t + pick([-1, 1]) * U(0.6, 1.4)
            d = length * U(0.08, 0.22)
            rod(q, (q[0] + d * cos(j), q[1] + d * sin(j), 1), width * 0.67, ink, 4, 0.15)
        p = q


def fault(i):
    for k in range(4 + i):
        fracture(0, 0, U(35, 74), k * tau / (4 + i) + U(-0.3, 0.3), U(1.8, 4))
    for j in range(8):
        a = j * tau / 8
        d = U(6, 15)
        slab(
            [(0, 0), (cos(a) * d, sin(a) * d), (cos(a + 0.84) * d, sin(a + 0.84) * d)],
            0.5,
            1,
            cinder,
        )
    debris(0, 0, 22, 9)


def tidemark(i):
    pts = []
    for k in range(39):
        a = tau * k / 39
        r = 1 + 0.23 * cos(3 * a + i) + 0.17 * cos(7 * a) + U(-0.08, 0.08)
        pts.append((r * 72 * cos(a), r * 39 * sin(a)))
    slab(pts, 0, 0.6, wet)
    for k in range(4):
        x, y = U(-35, 35), U(-21, 21)
        for r in (5, 10):
            a = U(0, tau)
            stroke(
                [
                    (x + cos(a + j * 0.23) * r, y + sin(a + j * 0.23) * r * 0.67, 1)
                    for j in range(15)
                ],
                0.55,
                salt,
            )
    for j in range(8):
        leaf(U(-46, 49), U(-22, 18), 0.88, U(4, 10), U(0, tau), pick([moss[2], bronze, tarnish]))
    if i == 0:
        for k in range(5):
            box(20 + k * 4, 8, 1.7, 4, 11, 1, stain, 0.2, U(0.2, 0.8))
    elif i == 1:
        for k in range(9):
            box(-16 + k * 3, -17, 1.5, 1.1, U(2, 14), 0.6, pick(colors), 0, 0.27)


def torn(x, y, z, w, h, m):
    # An attached textile, with ribs and a torn bias hem.
    low = []
    for i in range(19):
        v = x - w / 2 + w * i / 18
        t = v, y + sin(i * 1.8) * 3, z
        d = v + 5, y + 6 + sin(i * 1.8) * 6, z - h + U(0, 14) + i * 0.7
        if i:
            solid([prior, t, d, low[-1]], [(0, 1, 2), (2, 3, 0)], m)
            if i % 3:
                rod(
                    (low[-1][0], low[-1][1] + 1, low[-1][2] + 5),
                    (d[0], d[1] + 1, d[2] + 5),
                    0.86,
                    gold,
                )
        prior = t
        low.append(d)
    rod((x - w * 0.55, y, z), (x + w * 0.55, y, z), 3, bronze)


def stacks(i):
    # Lost books follow the buckled line of the shelves, never a random cloud.
    for side in (-1, 1):
        x = side * 64
        h = 165 if side == -1 else (76 if i == 0 else 115)
        box(x, -26, h / 2, 14, 49, h, mahogany, 1.4)
        for z in (8, h - 6):
            box(x, -26, z, 20, 54, 9, bronze, 1)
    for j in range(4):
        z = 14 + 37 * j
        end = 58 if j == 0 else (55 - 8 * j if i else 53 - 13 * j)
        slope = 0.075 * j
        timber((-61, -40, z), (end, -40, z - (end + 61) * slope), 8, walnut)
        timber((-61, -14, z), (end, -14, z - (end + 61) * slope), 6, oak)
        for k in range(R(6, 10)):
            x = -52 + k * 8
            if x > end - 5:
                break
            h = U(18, 30)
            base = z + 5 - (x + 61) * slope
            box(x, -28, base + h / 2, 7, 25, h, pick(leather), 0.6, 0, slope)
            box(x, -15, base + 5, 7, 1, 1.6, chain)
    timber((-61, -8, 158), (52, 3, 8), 8, cinder)
    for k in range(6):
        box(18 + k * 8, -6, 9, 13, 18, U(11, 18), pick(leather), 0.8, U(-0.6, 0.6), U(-0.55, 0.55))
    bookpile(-16, 0, 0, 2)
    for x in (-56, -35):
        vine(x, -9, 131, R(43, 89))
    if i:
        torn(-37, -9, 156, 36, 97, carpet)
    else:
        lamp(-64, -14, 165, 0.53)


def choir(i):
    # The split lancet bears only the surviving lead. The glass falls on
    # the same side as the missing masonry.
    for side in (-1, 1):
        for z in range(0, 120, 24):
            box(57 * side, -36, z + 12, 25, 39, 23, pick(rock), 1.3)
        for x in (53, 63):
            disc(x * side, -15, 0, 4.5, 125, trim, 10)
    arch(0, -35, 117, 50, 18, 27, True)
    for x in range(-42, 46, 14):
        h = R(5, 8) if x < 0 else R(0, 3)
        disc(x, -32, 0, 1.4, h * 21 + 12, lead)
        for z in range(h):
            wall(
                [(x, -1 + 21 * z), (x + 6, 9 + 21 * z), (x, 19 + 21 * z), (x - 6, 9 + 21 * z)],
                -33,
                3,
                pick(colors),
            )
    for x in (-46, 46):
        disc(x, -33, 0, 2, 122, lead)
    box(0, -31, 5, 142, 39, 10, slate[0], 1)
    debris(26, -16, 30, 15)
    if i:
        torn(-51, -9, 142, 27, 108, plum)
    else:
        vine(-54, -9, 153, 102)
    candle(6, -13, 10, 24)


def faculty(i):
    # Fractured stone entablature above the overgrown quadrangle.
    for x, h in [(-57, 154), (55, 67)]:
        for radius, z, t, m in [
            (19, 0, 12, rock[2]),
            (16, 12, 6, trim),
            (13, 18, h - 18, rock[1]),
            (16, h, 8, trim),
        ]:
            disc(x, -23, z, radius, t, m, 12)
        for a in range(10):
            disc(x + 12 * cos(a * pi / 5), -23 + 12 * sin(a * pi / 5), 18, 2, h - 18, trim, 6)
    for z, m, r in [(0, trim, 9), (10, rock[3], 10), (18, bronze, 3)]:
        rod((-65, -26, 168 + z), (61, -26, 80 + z), r, m, 6)
    for j in range(13):
        x = -43 + 7 * j
        rod((x, -25, 152 - j * 4.88), (x, -25, R(36, 72)), 2, iron)
    for x, y in [(-32, -25), (23, -28), (39, -16)]:
        rubble(x, y, 22)
        growth(x, y, 0.7, 16, 26)
    if i:
        compass(-58, -6, 106, 14, gold, bronze, True)
    else:
        for x in (-45, -26, -4, 10):
            vine(x, -13, int(149 - (x + 43) * 0.67), R(51, 91))
    debris(-9, -8, 31, 12)


def trellis(i):
    for side in (-1, 1):
        for x in (58, 64):
            disc(side * x, -41, 0, 2.8, 141 if side < 0 else 62, tarnish)
        # Crosspieces carry both sloping rails back to the paired posts.
        top = 138 if side < 0 else 57
        timber((side * 61, -63, top), (side * 61, -30, top), 4.3, tarnish)
        growth(side * 57, -33, 0.82, 2, 52)
    for y in (-61, -32):
        timber((-63, y, 140), (65, y, 54), 5, tarnish)
    for j in range(8):
        x = -56 + j * 16
        z = 135 - j * 10.75
        rod((x, -63, z), (x, -30, z), 2, bronze)
        if j < 3 or j == 6:
            solid(
                [(x, -62, z), (x, -31, z), (x + 16, -31, z - 11), (x + 16, -62, z - 11)],
                [(0, 1, 2, 3)],
                storm,
            )
        vine(x, -32, z, R(23, 46))
    for x in (-44, -20, 23):
        for j in range(8):
            leaf(x, -25, 2, U(10, 25), U(0, tau), pick(turf))
    if i:
        bookpile(-22, -8, 3, 2)
    else:
        growth(16, -14, 0.66, 1, 32)


def wreck(i):
    # Broken keel and ribs on a diagonal, weighted down at the starboard end.
    # The books lashed to the hatch are held together by a red oilskin.
    for j in range(7):
        x = -72 + 23 * j
        h = 53 - 5 * j
        y = sin(j * pi / 6) * 34
        for side in (-1, 1):
            rod((x, 0, 1), (x, side * y, h), 3.8, oak, 6)
        if j < 6:
            for side in (-1, 1):
                for z in range(2 if side == 1 and j in (3, 4) else 4):
                    t = 0.57 + z * 0.13
                    rod(
                        (x, y * side * t, h * t),
                        (x + 23, sin((j + 1) * pi / 6) * 34 * side * t, (h - 5) * t),
                        4.1,
                        teal if z == 1 else walnut,
                        5,
                    )
    rod((-49, 0, 6), (45, -42, 84), 4.5, burl, 8, 2.5)
    for u in (-35, -27, -19, 8, 19, 26, 37):
        box(u, 0, 14, 9, 30, 9, oak, 1)
    box(-25, 0, 25, 37, 28, 18, scarlet, 2)
    for x in (-37, -17):
        box(x, 0, 25, 3, 32, 20, stain, 0.3)
    for j in range(5):
        ring(47 + U(-6, 6), 8 + U(-6, 6), 8 + j * 2, 10, 1.4, stain, False, 23, 0.71)
    for j in range(26):
        side = pick([1, -1])
        x = U(-68, 68)
        box(
            x,
            side * (31 * sin(pi * (x + 70) / 140) + U(1, 9)),
            2,
            U(4, 15),
            1,
            1,
            salt,
            0,
            U(-0.4, 0.4),
        )
    if i:
        box(-49, 0, 20, 21, 19, 40, walnut, 1)
        lamp(-49, 0, 40, 0.54)
    else:
        solid(
            [(-44, 0, 11), (43, -41, 82), (51, -42, 33), (-9, -13, 34)],
            [(0, 1, 2), (0, 2, 3)],
            stain,
        )


def proscenium(i):
    # A suspended theatre box lost half its balustrade. Brass organ pipes
    # are visible through the gap under the remaining velvet.
    box(0, -43, 52, 144, 15, 105, walnut, 1)
    for k in range(13):
        h = 92 + 25 * cos(k * 0.4)
        disc(-61 + 10 * k, -29, 2, 4.5, h, bronze, 12)
        disc(-61 + 10 * k, -29, h - 4, 4.9, 5, chain)
        disc(-61 + 10 * k, -29, h + 1, 4.1, 1, ink)
    for side in (-1, 1):
        box(69 * side, -24, 64, 13, 34, 129, mahogany, 1)
        box(69 * side, -6, 64, 7, 4, 130, gold, 1)
    box(0, -23, 132, 155, 39, 13, bronze, 1)
    for x in (-60, 60):
        disc(x, -5, 132, 9, 17, chain, 12, 1)
    torn(-39 if i == 0 else 38, -1, 137, 59, 117, velvet)
    for x in range(-59, 24, 14):
        disc(x, -2, 0, 3.6, 46, bronze, 8)
        disc(x, -2, 14, 6, 8, gold, 8, 2)
    box(-24, -3, 46, 91, 13, 6, burl, 1)
    timber((22, -3, 47), (68, 11, 6), 5, bronze)
    for x in range(16, 72, 8):
        box(x, U(-8, 8), 4, 7, 19, 6, pick([oak, bronze, walnut]), 1, U(-1, 1))
    for k in range(14):
        leaf(U(-55, 38), U(-2, 16), 0, U(4, 8), U(0, tau), pick([raspberry, scarlet]))
    lamp(5 if i == 0 else -51, -4, 49, 0.51)


def avalanche(i):
    box(0, -43, 44, 126, 26, 94, nightwood, 1)
    for x in (-54, -12, 53):
        box(x, -22, 49, 10, 34, 104, walnut, 1)
    for x in range(-39, 44, 12):
        box(x, -25, 69, 10, 6, 47, glass if x < 0 else storm, 0.8)
    for j in range(8):
        x = -67 + j * 18
        h = 115 - abs(j - 2) * 13
        box(x, -25, h, 18, 59, 10, oak, 1)
        box(x, -26, h + 11, 19, 61, 15, snow, 3)
        if j % 2:
            rod((x, 3, h), (x, 3, h - U(17, 39)), 5, ice, 6, 0.2)
    for j in range(36):
        x = U(-72, 71)
        h = (x + 78) * 0.51 + U(3, 15)
        box(
            x,
            U(-25, 2),
            h * 0.5,
            U(19, 36),
            U(18, 31),
            h,
            pick([snow, snow, ice]),
            4,
            U(-0.6, 0.6),
            U(-0.41, 0.41),
        )
    if i:
        rod((-38, -6, 17), (25, -24, 116), 5, bronze, 8, 3)
        ring(25, -21, 115, 18, 2, gold, True, 40, 1.36)
    else:
        timber((-55, 0, 1), (-13, 0, 105), 6, walnut)
        box(-48, -11, 18, 27, 29, 36, oak, 1)
        lamp(-48, -11, 36, 0.64)


nightwood = material("Night wood", "1c344f")


def windfall(i):
    for side in (-1, 1):
        x = side * 57
        for k in range(7 if side < 0 else 4):
            box(x, -31, 11 + 20 * k, 35, 51, 19, pick([ochre, ochre, clay]), 1.7)
        for y in (-49, -14):
            rod((x, y, 4), (x, y, 147 if side < 0 else 89), 3, walnut)
    for j in range(9):
        x = -63 + j * 15
        h = 139 - j * 7
        box(x, -22, h, 16, 64, 5, teal if j % 2 else sand, 0.7, 0, 0.43)
        if j < 4 or j > 6:
            box(x, 9, h - 10, 15, 5, 21, teal if j % 2 else sand, 1, 0, 0.43)
    torn(-36, -9, 121, 33, 109, plum if i == 0 else carpet)
    for j in range(15):
        a = tau * j / 15
        rod((13, -5, 27), (13 + 26 * cos(a), -5, 27 + 26 * sin(a)), 1.8, bronze)
    ring(13, -5, 27, 26, 3.5, burl, True)
    for x in range(25, 76, 10):
        disc(x, -8, -2, 19, 10, sand, 12, 14)
    bookpile(43, 1, 6, 3)
    box(-53, -6, 6, 25, 26, 13, oak, 0.9)
    lamp(-53, -6, 13, 0.61)


def case(i):
    # A half-packed satchel. Little brass luggage tag and a folded letter.
    box(-4, 0, 7, 44, 29, 13, pick(leather), 2)
    box(-4, 0, 14, 45, 31, 5, walnut, 1)
    for x in (-18, 10):
        box(x, 0, 15, 4, 32, 5, burl, 0.7)
        box(x, 15, 11, 5, 4, 7, gold, 0.5)
    stroke([(-10, 15, 7), (-10, 21, 7), (2, 21, 7), (2, 15, 7)], 1.6, bronze)
    box(12, 9, 18, 8, 12, 1.6, page, 0, 0.42)
    if i:
        box(27, -9, 1, 22, 16, 2, page, 0, -0.53)
        disc(28, -8, 2, 3, 1, scarlet)
    else:
        for x, y in [(25, -7), (35, 6)]:
            box(x, y, 4, 8, 21, 7, burl, 2, 0.26)
            box(x, y + 5, 9, 8, 5, 4, walnut, 1, 0.26)


def shards(i):
    for k in range(32):
        a = U(0, tau)
        d = U(6, 53)
        x, y = cos(a) * d, sin(a) * d * 0.7
        slab(
            [(x, y), (x + U(2, 8), y - 5), (x + U(-8, 1), y - U(6, 14))],
            0.5,
            U(0.4, 1.6),
            pick(colors if i == 0 else [storm, bottle, glass]),
        )
    stroke([(61 * cos(0.26 * j), 48 * sin(0.26 * j), 2) for j in range(8)], 2, lead)


def spine(i):
    for j in range(7):
        box(-34 + j * 10, U(-17, 16), 3, 13, U(23, 33), 5, pick(leather), 0.7, U(-0.6, 0.61))
    for j in range(5):
        x, y = U(-39, 24), U(-19, 21)
        a = U(-1, 1)
        box(x, y, 6 + j, 24, 20, 0.8, stain if i else page, 0, a)
        for k in range(-7, 8, 4):
            box(x - sin(a) * k, y + cos(a) * k, 6.54 + j, U(9, 18), 0.8, 0.25, ink, 0, a)


def spar(i):
    for j in range(4):
        x = U(-51, -11)
        y = U(-22, 22)
        timber((x, y, 4), (x + U(32, 76), y + U(-21, 21), 4), U(2, 4), cinder if i else oak)
        for k in range(4):
            rod((x, y, 3), (x - U(4, 13), y + U(-4, 4), 2), 1.2, burl, 4, 0.3)
    debris(13, 5, 24, 8)


def drum(i):
    # Fallen fluted column sections. Each drum has a clean crossing seam
    # and a different broken face. The plinth at the east end is still upright.
    for j in range(3):
        x = -50 + j * 31
        dx = U(-4, 4)
        y = 12 - j * 10
        rod((x, y, 20), (x + 29, y - 10 + dx, 20), 19, rock[2], 12)
        for k in range(12):
            a = k * tau / 12
            u, v = 18 * cos(a), 18 * sin(a)
            rod((x, y + u, 20 + v), (x + 29, y - 10 + dx + u, 20 + v), 3, trim, 6)
    for z, w, h, m in [(0, 54, 9, slate[0]), (9, 48, 6, trim), (15, 43, 8, rock[2])]:
        box(60, -23, z + h / 2, w, w, h, m, 1.25)
    for x in (48, 64, 74):
        rubble(x, -10, 13)
    for k in range(9):
        a = k * tau / 9
        disc(60 + 14 * cos(a), -23 + 14 * sin(a), 23, 5, R(12, 42), pick(rock), 6)
    if i:
        growth(60, -23, 0.81, 38, 53)
    else:
        vine(43, -9, 40, 33)
    debris(-32, 26, 19, 8)


def flotsam(i):
    # Waterlogged joists braced with nails. The far ends are split lengthwise.
    for j in range(5):
        x = -37 + j * 18
        size = U(43, 81)
        for k in (-4, 4):
            length = size - U(0, 20)
            box(
                x + k,
                -36 + length / 2,
                3,
                7.5,
                length,
                5,
                pick([walnut, oak, mahogany]),
                0.6,
                0,
                0,
                -0.06,
            )
        disc(x + 3, -28, 7, 1.7, 1, lead)
    timber((-45, -30, 6), (47, -30, 6), 5)
    if i:
        for j in range(5):
            ring(17, 1, 7 + j * 2, 15, 1.7, stain, False, 28, 0.71)
    else:
        box(-17, -6, 9, 30, 18, 6, stain, 0.4, -0.45)
        box(-17, -6, 14, 34, 23, 4, teal, 0.4, -0.45)


# A distinct trace of the interrupted work at each site. A single building
# tile supports the heaviest object. Only papers, tracks and rubble spill out.
def press():
    # The printing screw and one remaining upright lean over a galley.
    for x in (-34, 32):
        box(x, 0, 9, 15, 72, 17, walnut, 2)
        h = 103 if x < 0 else 35
        box(x, 0, h / 2 + 13, 12, 18, h, oak, 1.4)
    box(0, 0, 23, 86, 54, 11, burl, 1)
    box(0, 0, 31, 61, 37, 6, iron)
    for x in range(-25, 26, 4):
        for y in range(-13, 16, 6):
            if U(0, 1) > 0.31:
                box(x, y, 35, 3, 5, 3, lead)
    timber((-38, 0, 112), (37, 5, 51), 10)
    disc(-9, 0, 52, 5, 65, bronze)
    for z in range(54, 113, 5):
        ring(-9, 0, z, 6, 1.4, gold, False, 12)
    rod((-27, 19, 113), (9, -19, 113), 3, burl)
    box(-9, 0, 52, 42, 32, 8, walnut, 1)
    for j in range(15):
        box(U(23, 57), U(8, 37), 3, 5, 6, 6, lead, 0.5, U(0, pi))
    bookpile(-33, 23, 31, 2)
    lamp(32, 18, 29, 0.56)


def bell():
    # A toppled bronze bell, flared mouth facing the aisle. The clapper and
    # snapped yoke still sit inside the arc of impact.
    p = (-17, -33, 34)
    q = (15, 24, 35)
    for a, b, r, t, m in [
        (0, 0.24, 9, 21, tarnish),
        (0.24, 0.69, 21, 25, bronze),
        (0.69, 0.89, 25, 30, bronze),
        (0.89, 1, 30, 35, gold),
    ]:
        rod(
            tuple(x + (y - x) * a for x, y in zip(p, q)),
            tuple(x + (y - x) * b for x, y in zip(p, q)),
            r,
            m,
            24,
            t,
        )
    for i in (0.22, 0.31, 0.72, 0.77, 0.91):
        u, v = 21 + max(0, i - 0.3) * 15, 22 + max(0, i - 0.3) * 15
        rod(
            tuple(x + (y - x) * i for x, y in zip(p, q)),
            tuple(x + (y - x) * (i + 0.032) for x, y in zip(p, q)),
            u,
            gold,
            24,
            v,
        )
    rod(q, (16, 26, 35), 30, void, 24)
    rod((16, 25, 35), (26, 41, 14), 3.8, lead)
    rod((25, 39, 16), (29, 47, 9), 8, iron)
    timber((-44, -19, 17), (29, -48, 19), 9)
    for j in range(5):
        ring(-22 - 4 * j, -37 + j * 10, 16 - j * 2, 6, 1.9, bronze, j % 2 == 0, 14, 1.3)
    debris(-31, 9, 29, 12)
    candle(-39, 19, 1, 22)
    candle(-48, 15, 1, 14)


def planetarium():
    # Collapsed armillary. Only one half of the meridian remains on its axis.
    for z, r, h, m, t in [
        (0, 44, 9, slate[0], 42),
        (9, 41, 4, gold, 41),
        (13, 39, 8, trim, 32),
        (21, 24, 8, tarnish, 19),
        (29, 17, 25, bronze, 13),
    ]:
        disc(0, 0, z, r, h, m, 16, t)
    for j in range(3):
        a = -0.4 + j * 1.67
        pts = []
        for k in range(44 - j * 6):
            t = tau * k / 47
            pts.append((cos(t) * 46, sin(t) * 42 * cos(a), 55 + sin(t) * 42 * sin(a)))
        stroke(pts, 2.7 if j else 4, gold if j else tarnish)
        for k in range(2, len(pts) - 2, 5):
            x, y, z = pts[k]
            disc(x, y, z - 2, 3, 5, chain)
    for j in range(13):
        a, b = pi * j / 13, pi * (j + 1) / 13
        disc(0, 0, 55 + 18 * cos(b), 18 * sin(b), 18 * (cos(a) - cos(b)), storm, 24, 18 * sin(a))
    rod((-29, 10, 9), (33, -12, 102), 2.7, bronze)
    growth(-24, 16, 0.84, 5, 35)
    bookpile(32, 28, 3, 2)


def wheelbarrow():
    for x in (-17, 17):
        timber((0, -38, 18), (x * 1.4, 51, 21), 3.2, burl)
        disc(x, 21, 0, 2.6, 17, iron)
    for x in range(-20, 21, 10):
        box(x, 0, 23, 10, 62, 6, oak, 1)
    for x in (-24, 24):
        box(x, 0, 35, 4, 62, 22, oak, 1, 0, x * -0.01)
    for y in (-30, 30):
        box(0, y, 35, 54, 4, 22, burl, 1)
    rod((-9, -36, 15), (9, -36, 15), 15, walnut, 16)
    box(0, 0, 41, 47, 51, 9, clay)
    growth(0, 0, 0.91, 44, 34)
    for i in range(14):
        flower(U(-19, 19), U(-25, 22), 45, U(11, 26), pick([raspberry, page]))
    for x, y in [(-31, 24), (35, -11)]:
        box(x, y, 3, 13, 19, 4, stain, 0.3, 0.23)
        leaf(x, y, 4, 10, 0.4, moss[1])


def school():
    # Three satchels and a salvaged life ring on top of a tidal book chest.
    box(0, 0, 19, 72, 53, 39, teal, 2)
    for x in (-32, 0, 32):
        for y in (-26, 26):
            box(x, y, 19, 4, 4, 42, bronze, 0.4)
    box(0, 0, 41, 78, 56, 6, burl, 1)
    lamp(-28, -9, 44, 0.56)
    ring(5, -5, 51, 22, 7.5, scarlet)
    for k in range(4):
        a = k * pi / 2
        rod(
            (5 + 22 * cos(a - 0.21), -5 + 22 * sin(a - 0.21), 51),
            (5 + 22 * cos(a + 0.21), -5 + 22 * sin(a + 0.21), 51),
            8,
            stain,
            12,
        )
    for j, m in enumerate((mahogany, burl, teal)):
        x = -27 + j * 26
        box(x, 33, 12, 24, 12, 25, m, 2)
        box(x, 39, 17, 25, 3, 13, m, 1)
        ring(x, 32, 25, 6, 1.7, walnut, True, 12)
        box(x, 40, 15, 5, 3, 6, chain)


def piano():
    # A wet upright, missing keys and broken soundboard. One sheet of the score
    # is held open by the brass clips, the rest lie at the player's feet.
    box(0, -15, 43, 98, 31, 86, walnut, 1.7)
    for x in (-46, 46):
        box(x, 9, 29, 8, 28, 59, mahogany, 1)
        for z in (6, 57):
            box(x, 9, z, 9, 31, 4, bronze)
    for x in range(-41, 42, 4):
        if x not in (-33, -9, 7, 11):
            box(x, 11, 47, 3.6, 23, 3, page)
        if (x + 41) // 4 % 7 in (0, 1, 3, 4, 5):
            box(x + 2, 6, 51, 2, 13, 4, cinder)
        disc(x, -2, 54, 1, 28, bronze)
    box(1, 0, 56, 85, 8, 5, burl, 1)
    box(-4, -18, 82, 108, 35, 8, oak, 1, 0, 0.13)
    candle(37, -14, 80, 16)
    for x in (-11, 10):
        box(x, 1, 69, 21, 2, 24, page, 0.3)
        box(x, 3, 65, 2, 2, 15, chain)
        for z in range(59, 80, 4):
            box(x, 2, z, 14, 1, 1, ink)
    for j in range(4):
        box(U(-21, 24), U(23, 40), j + 1, 24, 29, 0.7, stain, 0, U(-1, 1))


def chronometer():
    box(0, 0, 24, 56, 53, 49, nightwood, 2)
    for x in (-27, 27):
        for y in (-24, 24):
            disc(x, y, 0, 4, 55, bronze)
    for z in (4, 49):
        box(0, 0, z, 65, 62, 6, bronze, 1)
    disc(0, 0, 53, 24, 13, tarnish)
    rod((0, -21, 81), (0, 15, 81), 31, lead, 24)
    rod((0, 14, 81), (0, 17, 81), 29, page, 24)
    ring(0, 18, 81, 30, 3, gold, True)
    for k in range(12):
        a = k * pi / 6
        rod((23 * cos(a), 19, 81 + 23 * sin(a)), (26 * cos(a), 19, 81 + 26 * sin(a)), 1.6, ink)
    rod((0, 19, 81), (-13, 19, 90), 2, ink)
    rod((0, 20, 81), (19, 20, 92), 1.6, scarlet)
    for x in (-22, -12, 24):
        rod((x, 23, 62), (x, 23, U(31, 45)), 4, ice, 6, 0.3)
    for j in range(24):
        x, y = U(-35, 35), U(-23, 39)
        disc(x, y, 0, U(5, 14), U(6, 18), snow, 8, 3)


def spices():
    for x, y, m in [(-27, -9, plum), (15, -15, teal), (-5, 19, scarlet)]:
        for z, r, h, t, n in [
            (0, 14, 8, 20, ochre),
            (8, 20, 25, 21, ochre),
            (33, 21, 5, 18, bronze),
            (38, 17, 5, 16, m),
            (43, 16, 11, 2, m),
        ]:
            disc(x, y, z, r, h, n, 14, t)
        for j in range(25):
            a = U(0, tau)
            r = U(1, 17)
            disc(x + cos(a) * r, y + sin(a) * r, 52 - r * 0.65, 1.7, 2, pick([m, m, sand]), 6)
    for j in range(72):
        x, y = U(17, 51), U(16, 39)
        disc(x, y, 0, 2, U(2, 6), pick([sand, scarlet, ochre]), 6)
    bookpile(-38, 28, 0, 2)


for draw in [press, bell, planetarium, wheelbarrow, school, piano, chronometer, spices]:
    stamp(draw.__name__, draw)


# Each of these ground panels fits under a single arrival-room object.
# Leave a hole in the middle for contact shadow, soften the outer silhouette
# with progressively smaller material. Nothing here stands above ankle height.
def inkspill():
    # Oil-based ink escaped from the press tray. Leftward trail of proofs,
    # gradually going from black fingerprints to nearly clean paper.
    for j in range(77):
        x = U(-92, 81)
        y = 11 - x * 0.23 + U(-26, 28)
        r = U(1, 12) * (1.3 - abs(x) / 92)
        disc(x, y, U(0, 1), r, 0.5, ink, 9)
    for i in range(10):
        x = -83 + i * 17
        y = U(8, 55) if i < 5 else U(-56, 3)
        a = U(-1, 1)
        box(x, y, 2 + i * 0.4, 28, 32, 0.3, stain if i % 3 else page, 0, a)
        for k in range(-11, 13, 4):
            box(x - sin(a) * k, y + cos(a) * k, 2.3 + i * 0.4, U(9, 22), 1, 0.2, ink, 0, a)
    for j in range(6):
        timber((-95 + 2 * j, -15 + j * 3, 2), (-35, -8 + j * 2, 4), 1.8, walnut)


def impact():
    # Bell impact. One side of the marble pavement has lifted in a fan.
    for j in range(14):
        a = tau * j / 14
        r = U(63, 113)
        fracture(0, 0, r, a, U(1.9, 4.1))
        d, e = U(19, 32), U(42, 76)

        def point(r, b):
            return (r * cos(b), 0.76 * r * sin(b))

        slab(
            [point(d, a), point(e, a + 0.08), point(U(42, 64), a + 0.37), point(d, a + 0.41)],
            1,
            U(2, 6),
            pick(slate + [trim]),
            0.95,
        )
        debris(*point(e, a), 12, 4)
    for j in range(78):
        a = U(0, tau)
        x, y = U(36, 101) * cos(a), U(23, 69) * sin(a)
        slab([(x, y), (x + 3, y + U(5, 12)), (x + U(4, 11), y + 1)], 7, 0.6, pick(colors))


def astrolabe():
    # Broken enamel meridian mosaic beneath the armillary. Exposed dark
    # bedding mortar follows the gap in the tesserae.
    for k in range(3):
        r = 49 + k * 13
        for j in range(36):
            if (j in (4, 5, 6, 25, 26) and k >= 1) or U(0, 1) < 0.07:
                continue
            a = tau * j / 36
            m = pick([teal, tarnish, storm, storm]) if k == 1 else bronze if j % 3 else trim
            box(cos(a) * r, sin(a) * r, 1, r * 0.162, 10, 2, m, 0.6, a + pi / 2)
    for j in (4, 6, 26):
        a = tau * j / 36
        fracture(33 * cos(a), 33 * sin(a), 65, a, 3.3)
        debris(69 * cos(a), 69 * sin(a), 16, 6)
    for k in range(9):
        a = 0.29 * k
        leaf(82 * cos(a), 67 * sin(a), 3, U(3, 13), a + 1, pick(moss))


def seedtrail():
    # A clay pot burst on the path. Seeds have already germinated.
    for j in range(93):
        x = U(-103, 90)
        y = x * 0.3 + U(-24, 24) + 13
        disc(x, y, 0, U(1, 9), U(1, 4), pick([cinder, clay, moss[0]]), 7)
        if j % 3 == 0:
            leaf(x, y, 5, U(6, 18), U(0, tau), pick(moss))
        if j % 5 == 0:
            flower(x, y, 4, U(3, 12), pick([page, raspberry]))
    for j in range(12):
        x = U(-74, -37)
        y = U(-36, 17)
        slab([(x, y), (x + 13, y + 4), (x + U(-5, 11), y + 13)], 3, U(1, 5), ochre, 0.5)


def washout():
    # The sea is just visible through the fractured decking, along with
    # salt left on the ends of the rotten planks.
    for k in range(6):
        y = k * 16 - 40
        l = U(-104, -48)
        r = U(32, 84)
        box((l + r) * 0.5, y, 0, r - l, 16, 1, wet)
        for s, t in [(-1, l), (1, r)]:
            end = t - s * U(11, 48)
            for j in range(5):
                u = end + U(-8, 8)
                box(
                    (t + u) / 2, y + j * 3 - 6, 2, abs(t - u), 3, 3, pick([burl, walnut, oak]), 0.25
                )
                if j % 2:
                    box(u, y + j * 3 - 6, 4, 4, 2, 0.5, salt)
            disc(t - s * 4, y, 3, 1.6, 1, lead)
        for j in range(6):
            box(U(-26, 22), U(y - 6, y + 6), 1, U(1, 13), 0.9, 0.3, salt, 0, U(-0.38, 0.31))
    for x in [-41, 33]:
        timber((x, -49, 2), (x + 18, 52, 4), 5.5, walnut)


def velvetspill():
    # A fallen length of the gilt-trimmed stage curtain, lying in folds.
    prev = None
    for j in range(43):
        x = -105 + j * 5
        y = x * 0.33 + 12 * cos(x * 0.04)
        w = 39 + 7 * sin(j * 0.9) + U(-6, 6)
        z = 5 + 3.7 * cos(j * 1.7)
        cur = [(x, y - w, z), (x + 6, y + w, z)]
        if prev:
            solid(prev + cur, [(0, 1, 2), (1, 2, 3)], velvet)
            for k in (0, 1):
                rod(prev[k], cur[k], 1.2, gold)
        prev = cur
    timber((-103, 4, 7), (-51, -54, 8), 3.2, bronze)
    for j in range(27):
        leaf(U(-91, 105), U(-45, 40), 10, U(3, 10), U(0, tau), pick([rose, scarlet, raspberry]))


def frost():
    for j in range(6):
        a = tau * j / 6
        fracture(0, 0, U(70, 121), a, 3.1)
    for j in range(75):
        x = U(-95, 87)
        y = U(-38, 48) - 0.27 * x
        r = (1 - abs(x) * 0.009) * U(6, 29)
        disc(x, y, 0, r, U(2, 8), pick([snow, snow, ice]), 7, r * 0.48)
    for j in range(8):
        x = U(-95, 90)
        y = U(-43, 49)
        rod((x, y, 7), (x + U(5, 16), y - 21, 11), 5, ice, 6, 0.3)


def kelim():
    # Sand is eating the fringe of a rug. The weft comes loose at the tear.
    for j in range(31):
        x = j * 5 - 75
        y = x * 0.19
        r = U(34, 53) if j > 17 else U(46, 56)
        box(x, y, 1, 5, 2 * r, 2, carpet if j % 8 else plum, 0.3)
        for side in (-1, 1):
            rod((x, y + side * r, 1), (x + U(-5, 4), y + side * (r + U(3, 16)), 1), 1.2, stain)
            box(x, y + side * (r - 5), 2, 5, 2, 1, gold)
            box(x, y + side * (r - 12), 2, 5, 4 if j % 2 == 0 else 2, 1, teal)
    for j in range(91):
        x = U(-96, 97)
        y = 0.44 * x + U(-31, 17)
        disc(x, y, 3, U(1, 9), U(1, 3), sand if j % 5 else scarlet, 7)


for draw in [inkspill, impact, astrolabe, seedtrail, washout, velvetspill, frost, kelim]:
    stamp(draw.__name__, draw)


def variation(name, count, draw):
    for i in range(count):
        stamp(name + str(i), lambda: draw(i))


for name, draw in [
    ("buckled", stacks),
    ("lancet", choir),
    ("portico", faculty),
    ("trellis", trellis),
    ("wreck", wreck),
    ("boxSeat", proscenium),
    ("buried", avalanche),
    ("awning", windfall),
    ("satchel", case),
    ("prisms", shards),
    ("salvage", spine),
    ("spars", spar),
]:
    variation(name, 2, draw)
variation("drum", 2, drum)
variation("joist", 2, flotsam)
variation("fault", 5, fault)
variation("tidemark", 4, tidemark)

gpu = configure_cycles_gpu(samples=6 if preview else 128, require_gpu=True)
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 3
scene.cycles.adaptive_threshold = 0.015
scene.render.use_persistent_data = False
start = time.perf_counter()
if "closeups" in modes:
    detail_pass(["press", "bell", "planetarium", "wheelbarrow", "school", "piano", "chronometer", "spices"],
                616, 4, preview)
else:
    atlas("aftermath", "aftermath", supersample=1 if preview else 2, save_master=not preview)
(Path(cf.out) / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - start, 3)), indent=2)
)
