"""The ruined ferry quarter and the old mountaintop railway.

World-coordinate relief plates for the distant edges of two outdoor maps.
Camera and asset units match the walkable terrain. The unpainted middle
of each picture is reserved for the expedition proper.
"""

import json
from math import cos, sin, pi, tau
from pathlib import Path
import random
import sys
import time

import bmesh
import bpy
from mathutils import Vector
from blender_device_setup import configure_cycles_gpu, parse_cf_args

cf, modes = parse_cf_args()
preview = "preview" in modes
quay = "quay" in modes
name = "quay" if quay else "summit"
out = Path(cf.out)
sys.dont_write_bytecode = True
sys.path.insert(0, cf.inputs)
sys.argv = ["bake", "--", "--out", cf.out]
from bake import (
    scene,
    camera,
    cam,
    D,
    sky,
    rgba,
    box,
    wall,
    rod,
    batches,
    pieces,
    disc,
    material,
    stroke,
    pick,
    U,
    R,
    solid,
    rock,
    trim,
    slate,
    iron,
    bronze,
    dark,
    void,
    oak,
    walnut,
    burl,
    vine,
    gold,
)

pieces.clear()
random.seed("Alexandria / night / " + name)
gpu = configure_cycles_gpu(samples=7 if preview else 144, require_gpu=True)
started = time.perf_counter()
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 3
scene.cycles.volume_bounces = 1
scene.cycles.adaptive_threshold = 0.014
scene.cycles.sample_clamp_direct = 12
scene.render.use_persistent_data = False
scene.render.resolution_x = 1024 if preview else 4096
scene.render.resolution_y = 576 if preview else 2304
camera.ortho_scale = 32
cam.location = (0, -25, 50 * D)
sky.inputs[0].default_value = (0.25, 0.42, 0.74, 1)
sky.inputs[1].default_value = 0.48

foam = material("White water", "aad9d3", "44899a", freq=4)
sea = material("Strait", "1c6c83", "112947", metal=0.35, gloss=0.19, freq=1.1)
oxidised = material("Lost copper", "538482", "1a3e55", metal=0.41, gloss=0.41, freq=3)
bricks = material("High-fired brick", "a76558", "533b3a", freq=5)
tile = [material("Roofing", c, "1d293c", freq=5) for c in ("4e7083", "415d74", "537683")]
ash = material("Weathered limestone", "ac9c80", "464c52", freq=3.6)
light = material("Old enamel clock", "efe2bd", "767d77", freq=5)
ice = material("Permanent frost", "84bcdf", "2f5372", freq=2.4)
snow = material("Snow", "e0eefc", "8fafc8", freq=4)
tundra = material("High forest", "326675", "0a253a", freq=5)
cliff = material("Gneiss", "67869b", "263952", freq=2.3)
shale = [material("Glacier face", c, "183247", freq=3.2) for c in ("568aa9", "6c8fb6", "344b62")]
berg = material("Glacier", "60869f", "244760", metal=0.24, gloss=0.32, freq=1.1)


def world(x, y, z):
    return (x / 64, -y / (64 * D), z / 64)


def sunlight(name, color, strength, direction, angle):
    data = bpy.data.lights.new(name, "SUN")
    data.energy = strength
    data.color = rgba(color)[:3]
    data.angle = angle
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()


def haze():
    # Shallow local mist. Its upper limit lets the crowns of larger
    # structures emerge without a second copy of the silhouette.
    mat = bpy.data.materials.new("Sea fog" if quay else "Cloud in the pass")
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    node = tree.nodes.new("ShaderNodeVolumePrincipled")
    node.inputs["Density"].default_value = 0.075 if quay else 0.093
    node.inputs["Color"].default_value = (0.43, 0.72, 1, 1)
    node.inputs["Anisotropy"].default_value = 0.24
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(node.outputs[0], out.inputs["Volume"])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.12))
    o = bpy.context.object
    o.name = "Weather front"
    o.scale = (36, 28, 3.4)
    o.data.materials.append(mat)


def water():
    width, height, step = 2100, 1200, 4
    nx, ny = width // step + 1, height // step + 1
    v, f = [], []
    for j in range(ny):
        y = j * step - height / 2
        for i in range(nx):
            x = i * step - width / 2
            z = (
                0.86 * cos(y * 0.24 + 2.5 * sin(x * 0.041))
                + 0.67 * sin(x * 0.12 + y * 0.17)
                + 1.16 * cos(y * 0.062 - x * 0.025)
                + 0.55 * sin(y * 0.47 - x * 0.24)
                + U(-0.16, 0.16)
            )
            v.append((x, y, z))
            k = len(v) - 1
            if i and j:
                f.append((k, k - nx, k - nx - 1, k - 1))
    solid(v, f, sea)
    for _ in range(1180):
        x, y = U(-1030, 1030), U(-575, 575)
        if abs(x) < 458 and -317 < y < 384:
            continue
        d = U(2, 24)
        rod((x, y, 2), (x + d, y + U(-2, 5), 2), U(0.28, 1.15), foam, 4, 0.23)


def whitecaps(x, y, rx, ry):
    for i in range(104):
        a, d = U(0, tau), U(0.86, 1.29)
        u, v = x + d * rx * cos(a), y + d * ry * sin(a)
        rod((u, v, 1.4), (u + U(2, 13), v + U(-2, 5), 1.5), U(0.6, 2.4), pick([foam, sea]), 5, 0.4)


def arcade(x, y, z, r, d, broken=False):
    for side in [-1, 1]:
        for i in range((6 if side < 0 else 3) if broken else 11):
            a, b = i * pi / 22, (i + 1) * pi / 22 - 0.008

            def pt(t, k):
                return x + side * k * cos(t), z + k * sin(t)

            wall([pt(a, r), pt(a, r + 16), pt(b, r + 16), pt(b, r)], y - d / 2, d, pick(rock), 0.85)
            if not broken:
                wall(
                    [
                        pt(a, r + 16),
                        pt(b, r + 16),
                        (pt(b, r + 16)[0], z + r + 19),
                        (pt(a, r + 16)[0], z + r + 19),
                    ],
                    y + 2 - d / 2,
                    d - 4,
                    slate[1],
                )


def chimney(x, y, z):
    box(x, y, z, 14, 16, 72, bricks, 1.4)
    box(x, y, z + 31, 18, 20, 6, ash, 0.78)
    box(x, y, z + 35, 10, 12, 1, void)


def gable(x, y, z, w, d, broken=False):
    # Many courses of slate, an open section of roof and exposed rafters.
    box(x, y, z / 2 - 3, w - 6, d - 6, z + 4, ash, 1.7)
    for s in [-1, 1]:
        wall(
            [(x - w / 2 + 4, z - 4), (x, z + w * 0.39), (x + w / 2 - 4, z - 4)],
            y + s * (d / 2 - 7),
            5,
            bricks,
            0.8,
        )
        for j in range(7):
            u = y - d * 0.5 + d * j / 6
            rod((x, u, z + w * 0.37), (x + s * w * 0.5, u, z), 2.5, oak, 5)
        for j in range(7):
            a = j / 7
            for k in range(7):
                if broken and s < 0 and j < 6 and 0 < k < 5 and R(0, 7) > 0:
                    continue
                box(
                    x + s * w * (a + 0.5 / 7) * 0.5,
                    y + d * (k - 3) / 7,
                    z + w * (1 - a) * 0.395,
                    w * 0.095,
                    d / 7 + 0.65,
                    3.5,
                    pick(tile),
                    0.4,
                    roll=s * 0.68,
                )
    box(x, y, z + w * 0.398, 7, d + 6, 7, oxidised, 0.95)
    for i in [-1, 1]:
        u = x + i * w * 0.23
        box(u, y + d / 2, z * 0.59, w * 0.21, 3, z * 0.6, dark, 0.6)
        box(u, y + d / 2 + 1, z * 0.59, 2.5, 4, z * 0.6, trim)
    chimney(x + w * 0.24, y - d * 0.3, z + 18)
    for i in range(3):
        vine(x - w * 0.45 + i * 8, y + d / 2 + 3, int(z * 0.82), int(z * 0.72))
    whitecaps(x, y, w * 0.56, d * 0.5)


def belfry(x, y, h):
    box(x, y, h * 0.5 - 5, 83, 79, h + 12, ash, 1.6)
    for j in [0.38, 0.44, 0.97, 1.01]:
        box(x, y, h * j, 96, 87, 6, trim, 0.96)
    for i in [-1, 1]:
        for k in [-1, 1]:
            box(x + i * 40, y + k * 41, h / 2, 9, 10, h, rock[2], 1.1)
            box(x + i * 41, y + k * 40, h + 14, 11, 10, 17, trim, 0.81)
            disc(x + i * 41, y + k * 40, h + 22, 6.2, 26, oxidised, 5, 0.81)
    for u in [-21, 0, 21]:
        box(x + u, y + 40, h * 0.19, 13, 4, h * 0.32, dark, 0.7)
        box(x + u, y + 43, h * 0.19, 2, 2, h * 0.31, iron)
    # The hands stopped at 10:08. Mount the clock on the quay-facing wall.
    for d, r, m in [(41, 32, slate[3]), (44, 29, bronze), (46, 25, light)]:
        rod((x, y + d, h * 0.71), (x, y + d + 4, h * 0.71), r, m, 32)
    for i in range(12):
        a = tau * i / 12
        rod(
            (x + 18 * cos(a), y + 51, h * 0.71 + 18 * sin(a)),
            (x + 24 * cos(a), y + 51, h * 0.71 + 24 * sin(a)),
            1.2,
            iron,
        )
    for dx, dz in [(-11, 7), (16, 14)]:
        rod((x, y + 52, h * 0.71), (x + dx, y + 52, h * 0.71 + dz), 1.85, dark)
    disc(x, y, h + 7, 39, 19, oxidised, 8)
    disc(x, y, h + 26, 39, 73, oxidised, 8, 8)
    for i in range(8):
        a = i * pi / 4
        rod(
            (x + 39 * cos(a), y + 39 * sin(a), h + 26),
            (x + 8 * cos(a), y + 8 * sin(a), h + 98),
            1.7,
            bronze,
            5,
        )
    disc(x, y, h + 98, 9, 14, bronze, 12, 4)
    disc(x, y, h + 111, 3.7, 24, gold, 6, 0.8)
    whitecaps(x, y, 52, 57)


def quarter():
    water()
    # An inundated cloister reaches the last surviving tower.
    for j in range(5):
        x = -966 + j * 114
        box(x, -51, 20, 31, 42, 62, ash, 1)
        box(x, -51, 53, 38, 50, 10, trim, 1.2)
        arcade(x + 57, -51, 58, 42, 38, j in (1, 4))
        if j not in (1, 4):
            box(x + 57, -51, 124, 112, 48, 11, trim, 0.64)
        whitecaps(x, -51, 23, 28)
    # Carry the parapet along the arcade. It ends in torn rails at the gap.
    for x in (-965, -716, -608):
        for k in range(6):
            box(x + 7 + k * 18, -34, 136, 4, 4, 17, iron)
        box(x + 49, -34, 144, 101, 5, 2, bronze)
    for i in range(4):
        box(-505 + i * 9, -40, 123 + i, 9, 23, 9, rock[2], 1, yaw=i * 0.26)
    belfry(-624, -48, 184)
    for x, y, z, w, d, broken in [
        (-886, 159, 87, 115, 138, True),
        (-763, 195, 64, 117, 139, False),
        (-591, 236, 34, 102, 147, True),
        (-559, -306, 27, 107, 123, False),
        (600, -153, 66, 105, 156, True),
        (716, -194, 39, 118, 142, False),
        (848, -154, 32, 98, 172, True),
        (623, 182, 18, 141, 153, False),
        (909, 233, 115, 126, 151, True),
        (926, -387, 77, 130, 122, False),
    ]:
        gable(x, y, z, w, d, broken)
    # A few greenhouse ribs remain, the rest of the ferry hall has gone.
    for i in range(6):
        x = 536 + 51 * i
        for s in [-1, 1]:
            box(x, 16 + s * 34, 18, 7, 8, 42, iron, 0.7)
        if i not in (1, 4):
            stroke(
                [(x, 16 - 34 * cos(j * pi / 13), 37 + 39 * sin(j * pi / 13)) for j in range(14)],
                3.1,
                oxidised,
                7,
            )
        whitecaps(x, 15, 12, 41)
    for y in [-18, 50]:
        box(663, y, 41, 261, 8, 7, oxidised, 0.7)
    rod((537, 19, 77), (659, 16, 17), 3, oxidised)
    rod((613, -4, 2), (788, 16, 77), 3, oxidised)
    for i in range(41):
        x, y = pick([-1, 1]) * U(535, 992), U(-450, 458)
        box(x, y, 2, U(11, 63), U(3, 8), 4, pick([oak, walnut, burl]), 0.7, U(-2, 2))


def pine(x, y, z, s):
    disc(x, y, z - 9, 4 * s, 86 * s, walnut, 7, 2 * s)
    for i in range(4):
        w = s * (26 - i * 3.5)
        for k in range(2):
            a = U(-0.3, 0.3)
            points = []
            for j in range(16):
                r = w * (1 if j % 2 else 0.65) * (0.94 if k else 1)
                points.append(
                    (
                        x + r * cos(a + tau * j / 16),
                        y + r * sin(a + tau * j / 16),
                        z + s * (10 + i * 21 + 6 * k + U(-4, 3)),
                    )
                )
            points.append((x, y, z + s * (55 + i * 21 + 5 * k)))
            solid(points, [(j, (j + 1) % 16, 16) for j in range(16)], snow if k else tundra)


def peak(x, y, r, h, s):
    # A windward shoulder of exposed rock under a broken cornice of ice.
    n = R(8, 13)
    a = U(0, pi)
    profile = [
        (cos(a + k * tau / n) * U(0.69, 1.16), sin(a + k * tau / n) * U(0.65, 1.13))
        for k in range(n)
    ]

    def ring_at(d, z):
        return [
            (x + u * r * d + z * h * s, y + v * r * d * 0.74, z * h + U(-0.11, 0.12) * h)
            for u, v in profile
        ]

    previous = ring_at(1.28, -0.16)
    for rad, z in [(0.76, 0.39), (0.48, 0.61), (0.23, 0.95), (0.02, 1.1)]:
        points = ring_at(rad, z)
        for j, p in enumerate(points):
            i = (j + 1) % n
            face = [previous[j], previous[i], points[i], p]
            m = pick(shale) if z < 0.93 else pick([snow, snow, ice])
            solid(face, [(0, 1, 2), (0, 2, 3)], m)
        previous = points
    solid(previous, [tuple(range(n))], snow)


def mountain():
    box(0, 0, -10, 2140, 1240, 18, berg)
    for side in [-1, 1]:
        for j in range(23):
            peak(
                side * U(270 if j < 14 else 690, 1010),
                U(-491, -210) if j < 14 else U(142, 515),
                U(64, 128),
                U(78, 260),
                side * -0.18,
            )
        for j in range(9):
            peak(side * U(326, 809), U(-240, -161), U(36, 88), U(45, 127), side * 0.17)
    # Narrow-gauge service viaduct. Raise its arch spring above the mist
    # and leave real gaps under the track rather than a horizontal bar.
    facing = material("Exposed granite", "a8b7be", "5a687c", freq=4)
    zinc = material("Weathered zinc", "a6c2ce", "5c8198", metal=0.25, gloss=0.35)
    cabin = material("Railway red enamel", "cf563d", "79312a", metal=0.21, gloss=0.46)
    for j in range(7):
        x, y = -957 + j * 99, -76
        box(x, y, 75, 26, 38, 158, cliff, 1.1)
        box(x, y, 19, 39, 54, 46, slate[2], 1.4)
        box(x, y, 45, 36, 48, 8, ice, 1)
        box(x, y, 118, 32, 44, 8, facing, 1.2)
        box(x, y, 154, 32, 41, 13, facing, 1.2)
        for s in [-1, 1]:
            box(x + s * 10, y + 19, 106, 5, 7, 104, facing, 0.9)
        arcade(x + 49.5, y, 159, 35, 35, j == 4)
        if j != 4:
            for side in [-1, 1]:
                stroke(
                    [
                        (
                            x + 49.5 + side * 39 * cos(t * pi / 24),
                            y + 19,
                            159 + 39 * sin(t * pi / 24),
                        )
                        for t in range(13)
                    ],
                    3,
                    ice,
                )
            box(x + 49.5, y, 214, 100, 39, 7, slate[0], 1)
            box(x + 49.5, y, 219, 99, 35, 5, facing, 1)
            for i in range(9):
                box(x + 6 + i * 11, y, 222, 4, 23, 2, iron)
            for k in [-1, 1]:
                box(x + 49.5, y + k * 7, 224, 99, 2, 3, iron)
                for i in range(5):
                    box(x + 5 + i * 21, y + k * 17, 227, 2, 2, 16, iron)
                box(x + 49.5, y + k * 17, 235, 100, 2.3, 2.4, zinc)
        else:
            for k in [-1, 1]:
                rod((x, y + k * 7, 224), (x + 51, y + k * 7, 181), 1.9, iron)
    peak(-1007, -81, 98, 271, 0.14)
    peak(-219, -78, 99, 261, 0.03)
    for s in [-1, 1]:
        for j in range(22):
            pine(s * U(592, 945), U(10, 227), 0, U(0.44, 1.27))
    # The towers are seen from high above. Keep their pulley yokes open
    # so snow collects on the two wheels without hiding the steelwork.
    for j in range(3):
        x, y = 415 + j * 242, -170 + j * 79

        def leg(s, z):
            return (x + s * (37 - 29 * (z / 226)), y, z)

        for s in [-1, 1]:
            box(x + s * 35, y, 10, 21, 25, 26, slate[1], 2.5)
            box(x + s * 35, y, 22, 22, 26, 5, ice, 1.3)
            rod(leg(s, 20), leg(s, 226), 5.5, zinc, 7, 3.8)
            rod((x + s * 30, y + 8, 20), leg(s, 168), 3.5, iron)
        for k in range(4):
            z = 24 + 48 * k
            for s in [-1, 1]:
                rod(leg(s, z), leg(-s, z + 48), 2.4, zinc if s == 1 else cabin)
            rod(leg(-1, z), leg(1, z), 2.8, iron)
        for s in [-1, 1]:
            rod((x + s * 8, y - 31, 227), (x + s * 8, y + 31, 227), 3.2, zinc)
            rod(leg(s, 172), (x + s * 8, y - 29, 226), 3, iron)
            rod(leg(s, 172), (x + s * 8, y + 29, 226), 3, zinc)
            rod((x - 9, y + s * 29, 227), (x + 9, y + s * 29, 227), 2.5, iron)
            for k in [-1, 1]:
                disc(x + k * 7, y + s * 29, 229, 6.8, 5.2, iron, 14)
                disc(x + k * 7, y + s * 29, 234, 5.9, 1.2, ice, 14)
                disc(x + k * 7, y + s * 29, 235, 2.7, 1.4, bronze, 12)
        if j < 2:
            for s in [-1, 1]:
                stroke(
                    [
                        (x + k * 24.2, y + s * 29 + k * 7.9, 230 - 21 * sin(pi * k / 10))
                        for k in range(11)
                    ],
                    2.2,
                    iron,
                )
            cx, cy = x + 121, y + 68.5
            rod((cx, cy, 209), (cx, cy, 171), 3, iron)
            for s in [-1, 1]:
                rod((cx, cy, 199), (cx + s * 15, cy, 170), 2.1, zinc)
            box(cx, cy, 137, 58, 39, 56, cabin, 5)
            box(cx, cy, 144, 60, 40, 25, dark, 3)
            for u in [-23, -8, 8, 23]:
                box(cx + u, cy + 20, 144, 3, 3, 25, zinc)
            box(cx, cy, 162, 63, 43, 7, iron, 2.3)
            box(cx, cy, 166, 59, 40, 5, cabin, 2.3)
            box(cx, cy + 20, 121, 54, 2, 6, bronze, 1)
            for u in [-18, -10, 10, 18]:
                box(cx + u, cy, 169, 3, 40, 2, ice, 0.5)
            # A single zinc saddle on the ridge keeps the hanger attached
            # through the snow without stacking coplanar strips on the roof.
            box(cx, cy, 170, 36, 6, 5, zinc, 0.9)


sunlight("High cloud", "cbdfff", 2.13, (-0.61, 0.62, 0.82), 0.24)
sunlight("Rim", "94fff3", 1.18, (0.84, -0.51, 0.48), 0.41)
if quay:
    quarter()
else:
    sunlight("Glacial bounce", "9bd7ff", 1.7, (-0.17, -0.98, 0.35), 0.29)
    mountain()

for bevel, (vertices, faces, materials) in batches.items():
    me = bpy.data.meshes.new("The flooded quarter" if quay else "The mountain rail")
    me.from_pydata([world(*v) for v in vertices], [], faces)
    indices = {m: i for i, m in enumerate(dict.fromkeys(materials))}
    for m in indices:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", [indices[m] for m in materials])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.update()
    obj = bpy.data.objects.new(me.name, me)
    scene.collection.objects.link(obj)
    if bevel:
        mod = obj.modifiers.new("Wear", "BEVEL")
        mod.width = bevel / 64
        mod.segments = 2
        mod.use_clamp_overlap = False
haze()
scene.render.filepath = str(out / f"{name}.png")
if not preview:
    bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{name}.blend"), compress=True)
bpy.ops.render.render(write_still=True)
(out / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - started, 3)), indent=2)
)
