"""The glazed rotunda above the flooded herbarium. All distances in survey pixels."""

from math import cos, sin, pi, tau
import bpy
from mathutils import Vector
from bake import (
    box,
    rod,
    slab,
    wall,
    disc,
    stroke,
    ring,
    solid,
    material,
    rgba,
    U,
    R,
    pick,
    light,
    leaf,
    lamp,
    bookpile,
    rubble,
    growth,
    vine,
    flower,
    chain,
    bronze,
    trim,
    rock,
    slate,
    iron,
    walnut,
    burl,
    gold,
    page,
    moss,
    bark,
    raspberry,
    lavender,
    sky,
    scene,
)

copper = material("Salt crust on copper", "67a59c", "153039", 0.63, 0.34, freq=2.8)
patina = material("Blue vitriol", "499995", "184150", 0.47, 0.38, freq=2)
lintel = material("Honey sandstone", "f4cc97", "91847b", freq=2.5)
floral = [material("Honeysuckle", c) for c in ("db543d", "ff9b48", "ee7179")]
fern = [material("Fern", c) for c in ("164442", "23625a", "3d805b", "6c973d", "9ab451")]
paper = material("Vitrine", "ff9e31", emit=0.37)
night = material("Night", "10354c", "061225")
panes = []
for i, c in enumerate(("208697", "3dbbba", "186875", "387e97", "398495")):
    m = material("Oxide glass", c, metal=0.18, gloss=0.16, emit=0.18)
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Transmission Weight"].default_value = 0.28
    shader.inputs["Coat Weight"].default_value = 0.6
    shader.inputs["Coat Roughness"].default_value = 0.1
    panes.append(m)


def dome():
    # The eastern quarter has given way. One rib remains cantilevered over
    # the breach. A few triangles of glass still cling to the glazing bars.
    sides = 24

    def point(i, j):
        a = i * tau / sides
        e = j * pi / 14
        return 108 * cos(a) * cos(e), -82 + 50 * sin(a) * cos(e), 115 + 108 * sin(e)

    for i in range(sides):
        start = {0: 3, 1: 5, 2: 6, 3: 3, 4: 1, 23: 2}.get(i, 0)
        for j in range(6):
            p, q, r, s = point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)
            if j >= start:
                if j == start and start > 0:
                    solid([q, r, s], [(0, 1, 2)], pick(panes))
                    rod(q, s, 0.6, chain)
                elif (i, j) not in ((18, 1), (7, 3), (7, 4), (6, 4), (5, 2), (10, 1)):
                    solid([p, q, r, s], [(0, 1, 2), (2, 3, 0)], pick(panes))
                rod(p, q, 1.35, copper)
            if j >= min(start, {1: 3, 2: 5, 3: 6, 4: 3}.get(i, 0)) or i in (2, 4):
                rod(p, s, 2.4 if i % 3 == 0 else 1.4, gold if not i % 3 else copper)
        rod(point(i, 6), point(i + 1, 6), 2.7, chain)
        if i not in (0, 1, 2):
            rod(point(i, 0), point(i + 1, 0), 5, patina)
            rod(point(i, 0.24), point(i + 1, 0.24), 1.5, gold)
    # The lantern. Its top finial echoes the Alexandrian compass.
    for z, radius, h, m, end in [
        (219, 25, 4, bronze, 22),
        (223, 21, 6, copper, 14),
        (229, 13, 13, panes[2], 13),
        (242, 17, 3, chain, 15),
        (245, 16, 17, patina, 2),
        (261, 3, 11, gold, 1),
    ]:
        disc(0, -82, z, radius, h, m, 20, end)
    for i in range(8):
        a = tau * i / 8
        disc(13 * cos(a), -82 + 13 * sin(a), 229, 1.4, 13, gold)
    # Copper thistles along the drip rail and a broken glazing bar.
    for i in range(4, 12):
        a = i * tau / sides
        x, y = 109 * cos(a), -82 + 51 * sin(a)
        disc(x, y, 116, 1, 14, bronze)
        disc(x, y, 130, 2.5, 6, chain, 6, 0.25)
    for a, b in [((90, -56, 121), (57, -37, 62)), ((58, -37, 64), (82, -16, 16))]:
        rod(a, b, 2.25, patina)
    # A crumpled section of cornice, still attached at its west end.
    for offset in (0, 7):
        stroke(
            [
                (96, -65, 117 + offset),
                (89, -43, 76 + offset),
                (62, -29, 61 + offset),
                (92, -15, 7 + offset),
            ],
            2.3,
            copper,
        )
    for i in range(6):
        rod(
            (93 - i * 5, -43 + i * 2.5, 79 - i * 3),
            (87 - i * 6, -22 + i * 1.2, 43 - i * 4),
            1.4,
            bronze,
        )


def doorway():
    # Set back the seed room behind a colonnade. The last open shutter
    # throws the only pool of firelight over three submerged steps.
    box(0, -84, 53, 187, 12, 104, night, 1)
    box(0, -76, 44, 45, 3, 84, paper)
    for x in (-16, -8, 0, 8, 16):
        box(x, -73, 49, 1.4, 4, 79, bronze)
    for z in (20, 44, 67):
        box(0, -72, z, 45, 4, 2, bronze)
    for side in (-1, 1):
        for i in range(4):
            x = side * (33 + i * 15)
            box(x, -72, 42, 12, 5, 65, panes[(i + 1) % 4])
            for z in (28, 53, 77):
                box(x, -67, z, 15, 6, 2, bronze)
        for x in (28, 64, 99):
            if side == 1 and x == 64:
                continue
            x *= side
            for z, rad, h, m, r2 in [
                (0, 14, 13, rock[2], 14),
                (13, 12, 7, lintel, 9),
                (20, 7, 76, trim, 6),
                (96, 8, 6, bronze, 11),
                (102, 12, 9, lintel, 13),
            ]:
                disc(x, -38, z, rad, h, m, 12, r2)
            for a in range(4):
                disc(x + 6 * cos(a * pi / 3), -38 + 6 * sin(a * pi / 3), 19, 1, 77, bronze)
        box(side * 61, -42, 107, 81, 15, 9, patina, 1)
        box(side * 61, -33, 109, 81, 4, 2, chain)
    for i in range(15):
        a, b = pi * i / 15 + 0.012, pi * (i + 1) / 15 - 0.012
        wall(
            [(r * cos(t), 66 + r * sin(t) * 1.6) for r, t in [(23, a), (23, b), (34, b), (34, a)]],
            -52,
            25,
            lintel if i % 2 else trim,
            0.55,
        )
    for z, w, y in [(0, 91, -20), (4, 80, -28), (9, 71, -35)]:
        box(0, y, z, w, 22, 7, lintel, 1)
    for side in (-1, 1):
        box(side * 18, -54, 36, 24, 6, 56, walnut, 1, side * 0.92)
        for z in (15, 56):
            box(side * 18, -54, z, 25, 7, 4, gold, 0.5, side * 0.92)
    ring(0, -24, 116, 17, 2, chain, True, 32, 1.6)
    for a in range(8):
        t = a * pi / 4
        r = 16 if a % 2 == 0 else 9
        rod((0, -23, 116), (r * cos(t), -23, 116 + r * sin(t) * 1.6), 3, gold, 6, 0.25)
    # A real hanging cage in front of the doors. Its hook is anchored
    # to the underside of the compass boss, clear of the open shutters.
    rod((0, -27, 106), (0, -15, 106), 2.5, bronze)
    rod((0, -15, 106), (0, -15, 84), 1.4, iron)
    ring(0, -15, 80, 5, 1.4, chain, True, 12)
    glass = material("Keeper's lamp", "ffb541", emit=12)
    for z, r, h, m, r2 in [
        (30, 10, 4, bronze, 13),
        (34, 13, 3, chain, 10),
        (37, 9, 26, glass, 9),
        (63, 14, 4, bronze, 13),
        (67, 13, 10, copper, 4),
        (77, 4, 2, chain, 4),
    ]:
        disc(0, -15, 77 + (z - 77) * 0.74, r * 0.72, h * 0.74, m, 8, r2 * 0.72)
    for i in range(6):
        a = tau * i / 6
        disc(7.3 * cos(a), -15 + 7.3 * sin(a), 47.4, 1.18, 19.24, bronze)
    # Spread the indirect source around the luminous cylinder.
    for side in (-1, 1):
        light(side * 8, -12, 56, 31, "ff9b31", 12)


def pool():
    # A shallow sunken basin, with a dark bottom visible through the surface.
    water = material("Brackish water", "114451", metal=0.24, gloss=0.16)
    tree = water.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["IOR"].default_value = 1.333
    bsdf.inputs["Transmission Weight"].default_value = 0.38
    bsdf.inputs["Coat Weight"].default_value = 0.65
    bsdf.inputs["Coat Roughness"].default_value = 0.11
    noise = tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 12
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 0.032
    mapping = tree.nodes.new("ShaderNodeVectorMath")
    mapping.operation = "MULTIPLY"
    mapping.inputs[1].default_value = (0.26, 1.6, 1)
    tree.links.new(tree.nodes.new("ShaderNodeTexCoord").outputs["Object"], mapping.inputs[0])
    tree.links.new(mapping.outputs[0], noise.inputs[0])
    tree.links.new(noise.outputs[0], bump.inputs["Height"])
    tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    pts = []
    for i in range(60):
        angle = i * tau / 60
        pts.append((198 * cos(angle) * U(0.97, 1), -56 + sin(angle) * U(64, 78)))
    slab(pts, -12, 3, night)
    slab(pts, -8, 8, water)
    for x, y, r in [
        (-80, 1, 9),
        (-69, -15, 14),
        (-40, 7, 5),
        (51, -3, 8),
        (69, -4, 9),
        (102, -10, 6),
        (133, -26, 11),
        (-126, -26, 7),
        (-49, -14, 7),
        (39, 2, 6),
        (118, -24, 6),
    ]:
        disc(x, y, 0.2, r, 0.9, pick(fern), 16)
        if r > 8:
            for k in range(11):
                leaf(x, y, 1.1, U(5, 9), k * tau / 11, pick([page, raspberry, lavender]))
            disc(x, y, 1, 2, 5, gold)
    for x, y in [(-23, 4), (85, -18), (-101, -22)]:
        for r in (5, 9, 15):
            ring(x, y, 0.18, r, 0.28, copper, False, 32, 0.64)


def wings():
    for side in (-1, 1):
        for row in range(4):
            for i in range(5):
                x = side * (111 + i * 21 + (row % 2) * 8)
                if i + row > (6 if side < 0 else 4):
                    continue
                box(x, -92, row * 26 + 11, 20, 32, 25, pick(rock), 0.9)
        # Fractured fanlight and stepped stacks of fallen masonry.
        for offset in (-43, 43) if side < 0 else (-43,):
            for level in range(3):
                box(side * (153 + offset), -77, 11 + level * 23, 20, 27, 22, pick(rock), 1)
        for i in range(11 if side < 0 else 4):
            a, b = i * pi / 11 + 0.008, (i + 1) * pi / 11 - 0.008
            wall(
                [
                    (side * (153 - 43 * cos(t) * r), 65 + 76 * sin(t) * r)
                    for r, t in [(1, a), (1, b), (1.2, b), (1.2, a)]
                ],
                -84,
                19,
                pick([trim, lintel]),
                0.7,
            )
        for i in range(23):
            x, y = side * U(110, 195), U(-78, -27)
            rubble(x, y, U(6, 21))
        for i in range(7):
            x, y = side * U(123, 187), U(-80, -31)
            growth(x, y, 0.82, 4, 28)
            for j in range(R(2, 6)):
                flower(x + U(-8, 8), y + U(-10, 10), 10, U(17, 37), pick(floral))
    # A shelf in the west wing remains intact, but the keeper has left
    # the last folios stacked by the lamp.
    for x in (-161, -106):
        box(x, -58, 48, 6, 24, 90, walnut, 1)
    for z in (8, 34, 60, 86):
        box(-134, -58, z, 59, 25, 5, burl, 1)
        if z < 86:
            for i in range(8):
                h = U(13, 21)
                box(
                    -155 + i * 6,
                    -58,
                    z + 2.5 + h / 2,
                    5.5,
                    16,
                    h,
                    pick([walnut, patina, burl, bronze]),
                    0.4,
                )
                box(-155 + i * 6, -49, z + 7, 5.5, 1.5, 1, chain)
    box(-113, -29, 10, 79, 36, 23, slate[1], 1)
    bookpile(-99, -29, 22, 3)
    lamp(-136, -31, 22, 0.85)
    # Two massive timbers have slid into the pond from the broken arch.
    for x, y in [(116, -21), (134, -13)]:
        rod((x, y, 2), (x + 36, y - 51, 103), 6, walnut, 5, 7)
        rod((x - 4, y, 5), (x + 32, y - 51, 103), 1.5, burl, 5)
    for t in (0.08, 0.39, 0.7):
        rod(
            (116 + 36 * t, -21 - 51 * t, 2 + 101 * t),
            (134 + 36 * t, -13 - 51 * t, 2 + 101 * t),
            3.5,
            burl,
            5,
        )
        disc(126 + 36 * t, -17 - 51 * t, 2 + 101 * t, 2, 4, bronze)
    for x, y, z in [
        (-167, -64, 151),
        (-117, -60, 113),
        (-89, -32, 117),
        (-71, -31, 113),
        (-57, -28, 109),
        (101, -31, 112),
        (154, -68, 47),
    ]:
        vine(x, y, z, R(34, z - 9))
        growth(x, y, 0.54, z - 3, 31)
    for i in range(13):
        x = -153 + i * 7
        z = 152 - max(0, abs(x + 153) - 12) * 0.83
        growth(x, -80, 0.48, z, 28)
    for i in range(24):
        x = U(47, 118)
        y = U(-44, -11)
        rubble(x, y, U(3, 14))
        slab([(x - 6, y - 8), (x + 8, y - 5), (x + 5, y + 7)], U(1, 3), 1.5, pick(panes))
    for x in (-174, -116, -81, 112, 141):
        growth(x, -29, 0.6, 6, 37)


def tree():
    # A wind-shaped tree rooted through the east gallery.
    stem = [(169, -60, 0), (178, -66, 41), (166, -77, 93), (172, -82, 145), (150, -84, 190)]
    for i, (a, b) in enumerate(zip(stem, stem[1:])):
        rod(a, b, 18 - i * 3, bark, 10, 15 - i * 3)
    for i in range(10):
        end = (U(116, 203), U(-101, -16), 0)
        rod(end, stem[1], 2, bark, 7, 10)
    for i, (x, y, z) in enumerate(
        [
            (128, -90, 204),
            (105, -81, 179),
            (178, -93, 198),
            (180, -65, 163),
            (194, -44, 139),
            (130, -59, 169),
            (85, -74, 195),
        ]
    ):
        rod(stem[3 if i != 4 else 2], (x, y, z), 7, bark, 8, 2)
        for j in range(9):
            tip = Vector((x + U(-18, 15), y + U(-13, 13), z + U(-9, 12)))
            rod((x, y, z), tip, 2, bark, 6, 0.6)
            for k in range(17):
                p = tip + Vector((U(-6, 6), U(-6, 6), U(-5, 5)))
                leaf(*p, U(5, 13), U(0, tau), pick(fern if j % 4 else moss))
        if i in (0, 1, 5, 6):
            vine(x, y, z, R(63, 119))


def assemble(build, sunlight, xyz):
    sky.inputs[0].default_value = (0.29, 0.51, 0.92, 1)
    sky.inputs[1].default_value = 0.41
    sunlight("Moonrise", "b9efff", 3.3, 0.07, (-0.91, 0.44, 1.15))
    sunlight("Earthshine", "a0c7ff", 0.7, 0.42, (0.5, -1, 0.4))
    for label, draw in [
        ("Lotus pool", pool),
        ("Lantern dome", dome),
        ("Last light", doorway),
        ("Herbarium", wings),
        ("Banyan", tree),
    ]:
        draw()
        build(label)
    for lamp_object in scene.objects:
        if lamp_object.type == "LIGHT" and lamp_object.data.type == "POINT":
            lamp_object.data.specular_factor = 0.22
            lamp_object.visible_glossy = False
    # Cool, localized scattering in the breach. Keep transparent film beyond
    # the walls clean so that the stamp can sit over different ground tiles.
    mist = bpy.data.materials.new("Condensation")
    mist.use_nodes = True
    t = mist.node_tree
    t.nodes.remove(t.nodes.get("Principled BSDF"))
    scatter = t.nodes.new("ShaderNodeVolumeScatter")
    scatter.inputs[0].default_value = rgba("aecffa")
    scatter.inputs["Density"].default_value = 0.094
    scatter.inputs["Anisotropy"].default_value = 0.27
    t.links.new(scatter.outputs[0], t.nodes.get("Material Output").inputs["Volume"])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=xyz(36, -49, 56))
    cloud = bpy.context.object
    cloud.name = "Mist in the footings"
    cloud.scale = (1.85, 0.76, 0.94)
    cloud.data.materials.append(mist)
