"""The street beyond the broken screen. Blender 5.3 + Lamplight's masonry tools.

The frustum is 880 x 320 game units. Positive Y points down the drowned
street. The top and both sides dissolve into unexplored ink in pack.mjs.
"""

import json
import random
import sys
import time
from math import cos, pi, sin, tau
from pathlib import Path

import bmesh
import bpy
from blender_device_setup import configure_cycles_gpu, parse_cf_args
from mathutils import Vector

cf, modes = parse_cf_args()
preview = "preview" in modes
low = "sill" in modes
out = Path(cf.out)
sys.dont_write_bytecode = True
sys.path.insert(0, cf.inputs)
sys.argv = ["bake", "--", "--out", cf.out]
from bake import (
    R,
    U,
    batches,
    box,
    bronze,
    cam,
    camera,
    dark,
    disc,
    gold,
    iron,
    material,
    moss,
    oak,
    pick,
    pieces,
    rgba,
    ring,
    rock,
    rod,
    scene,
    sky,
    slate,
    solid,
    stroke,
    trim,
    void,
    wall,
    walnut,
)

pieces.clear()
random.seed("the nave leaks in B-flat")
gpu = configure_cycles_gpu(samples=9 if preview else 192, require_gpu=True)
scene.cycles.seed = 119
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 3
scene.cycles.volume_bounces = 1
scene.cycles.adaptive_threshold = 0.014
scene.cycles.sample_clamp_direct = 12
scene.render.film_transparent = False
scene.render.use_persistent_data = False
scene.render.resolution_x = 880 if preview else 2640
scene.render.resolution_y = 320 if preview else 960
camera.type = "PERSP"
camera.lens = 40
camera.clip_end = 350
cam.location = (0, -16, 3.45)
cam.rotation_euler = (pi / 2 - 0.050, 0, 0)
sky.inputs[0].default_value = (0.34, 0.56, 0.88, 1)
sky.inputs[1].default_value = 0.65
scene.view_settings.exposure = -0.12
started = time.perf_counter()


def mesh(name):
    for bevel, (vertices, faces, materials) in batches.items():
        me = bpy.data.meshes.new(name)
        me.from_pydata(vertices, [], faces)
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
            mod = obj.modifiers.new("Weathering", "BEVEL")
            mod.width = bevel
            mod.segments = 2
            mod.use_clamp_overlap = False
    batches.clear()


def light(name, location, color, power, size, kind="POINT"):
    lamp = bpy.data.lights.new(name, kind)
    lamp.color = rgba(color)[:3]
    lamp.energy = power
    o = bpy.data.objects.new(name, lamp)
    scene.collection.objects.link(o)
    o.location = location
    if kind == "SUN":
        lamp.angle = size
        o.rotation_euler = Vector(location).to_track_quat("Z", "Y").to_euler()
    else:
        lamp.shadow_soft_size = size


def haze():
    mat = bpy.data.materials.new("Veil of rain")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    vol = nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = (0.44, 0.64, 0.94, 1)
    vol.inputs["Density"].default_value = 0.018
    vol.inputs["Anisotropy"].default_value = 0.22
    mat.node_tree.links.new(vol.outputs[0], nodes.get("Material Output").inputs["Volume"])
    nodes.remove(nodes.get("Principled BSDF"))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 92, 8))
    fog = bpy.context.object
    fog.scale = (160, 170, 20)
    fog.name = "Rain over the canals"
    fog.data.materials.append(mat)


river = material("A street, four fathoms down", "34728a", metal=0.57, gloss=0.08)
brick = material("Brick", "b5866f", "4d3a45", freq=3)
pot = material("Salt glaze", "c28051", "6d4240", freq=4)
white = material("Water-stained stucco", "bab5ac", "625d64", freq=1.6)
roof = [
    material("Welsh slate", c, "1c2433", gloss=0.31, freq=2.6)
    for c in ("527490", "5f7385", "485772", "3a5975")
]
lighted = material("Oil behind glass", "ffb769", emit=4)
cloth = [material("Linen", c) for c in ("fff7dc", "ad4140", "faebcf")]
copper = material("Hammered copper", "dc6c34", "7a3014", metal=0.65, gloss=0.28, freq=2.4)
lip = material("Burnished edge", "fd9e56", metal=0.71, gloss=0.2)
rain = material("Collected rain", "5890b2", metal=0.69, gloss=0.12)
damp = material("Wet coping stone", "afb2aa", "485565", metal=0.23, gloss=0.2, freq=3.7)
glass = [
    material("Lead lights", c, emit=2.1) for c in ("a286f1", "f26497", "398de8", "ffc572", "3653aa")
]


def water():
    verts, faces = [], []
    nx, ny = 224, 242
    for j in range(ny):
        y = j * 0.17
        for i in range(nx):
            x = (i - nx / 2) * 0.149
            z = (
                -0.78
                + 0.009 * sin(y * 11 + sin(x * 2.5))
                + 0.006 * sin(x * 4 - y * 7)
                + U(-0.004, 0.004)
            )
            k = len(verts)
            if i and j:
                faces.append((k - nx - 1, k - nx, k, k - 1))
            verts.append((x, y, z))
    solid(verts, faces, river)
    box(0, 114.9, -0.82, 180, 148, 0.08, river)
    mesh("Broken waterline")


def chimney(x, y, z, h):
    box(x, y, z + h / 2, 0.82, 0.74, h, brick, 0.018)
    for dz in (0, 0.13):
        box(x, y, z + h - dz, 0.93, 0.84, 0.09, pot, 0.008)
    for i in (-1, 1):
        disc(x + i * 0.22, y, z + h, 0.169, 0.41, pot, 12, 0.13)
        disc(x + i * 0.22, y, z + h + 0.4, 0.165, 0.09, pot)
        disc(x + i * 0.22, y, z + h + 0.492, 0.12, 0.01, dark)


def house(x, y, z, w, d, h, home=False):
    # Chimney stacks break out of the slates; some eaves disappear entirely.
    box(x, y, (-2 + z) / 2, w, d, z + 2, pick([white, brick]))
    wall([(x - w / 2, z), (x, z + h), (x + w / 2, z)], y - d / 2, d, brick)
    sections = 8 if y < 31 else 1
    for side in [-1, 1]:
        for i in range(sections):
            u, v = i / sections, (i + 1.11) / sections
            a, b = x + side * w / 2 * u, x + side * w / 2 * v
            t, k = z + h * (1 - u), z + h * (1 - v)
            wall(
                [(a, t + 0.17), (b, k + 0.17), (b, k + 0.04), (a, t + 0.01)],
                y - d / 2 - 0.24,
                d + 0.48,
                pick(roof),
            )
        rod(
            (x, y - d / 2 - 0.26, z + h + 0.14),
            (x + side * w * 0.525, y - d / 2 - 0.26, z - 0.09),
            0.1,
            trim,
        )
    rod((x, y - d / 2 - 0.32, z + h + 0.18), (x, y + d / 2 + 0.32, z + h + 0.18), 0.136, pot)
    chimney(x + w * 0.3, y - d * 0.25, z + h * 0.24, h * (0.625 if home else U(0.52, 1.06)))
    if z + h > 0.95:
        fy = y - d / 2
        hz = z + h * 0.41
        box(x, fy, hz, 1.54, 0.12, 1.64, trim)
        box(x, fy - 0.08, hz, 1.32, 0.07, 1.48, lighted if home else dark)
        box(x, fy - 0.142, hz, 1.38, 0.09, 0.088, walnut)
        box(x, fy - 0.139, hz, 0.096, 0.1, 1.5, walnut)
        box(x, fy - 0.13, hz - 0.86, 1.82, 0.35, 0.145, slate[1])
        if home:
            for s in (-1, 1):
                box(x + s * 1.07, fy - 0.12, hz, 0.55, 0.12, 1.65, teal)
            light("Warm attic", (x, fy - 0.35, hz), "ff974b", 32, 0.34)


teal = material("Shutter paint", "325865")


def washing(x, y, z):
    def line(t):
        return (x + t * 3.94, y - 0.35 * t, z - 0.41 * sin(pi * t) + 0.16 * t)

    stroke([line(i / 20) for i in range(21)], 0.025, walnut)
    rod((x, y, -1), (x, y, z + 0.17), 0.054, oak)
    rod((x + 3.94, y - 0.35, -1), (x + 3.94, y - 0.35, z + 0.31), 0.054, oak)
    for t, w, h, i in [(0.23, 0.96, 0.94, 0), (0.47, 0.63, 0.83, 1), (0.74, 1.12, 1.22, 2)]:
        # Each piece is attached at its top corners. The lower hem curls
        # forward off the brickwork and pulls towards the canal.
        for u in [-0.44, 0.44]:
            a, b, c = line(t + u * w / 3.94)
            box(a, b, c, 0.042, 0.068, 0.14, oak)
        verts, faces = [], []
        for j in range(7):
            for k in range(13):
                u, v = k / 12, j / 6
                a, b, c = line(t + (u - 0.5) * w / 3.94)
                verts.append(
                    (
                        a + v * v * 0.18,
                        b - 0.27 * v * v + 0.08 * sin(15 * u + v),
                        c - h * v + 0.06 * sin(u * 8) * v,
                    )
                )
                m = len(verts) - 1
                if k and j:
                    faces.append((m - 14, m - 13, m, m - 1))
        solid(verts, faces, cloth[i])


def street():
    for side in (-1, 1):
        y = 26 if side == 1 else 31
        while y < 145:
            w, d = U(5.6, 9.3), U(6, 10)
            x = side * (w / 2 + 3.9) + (y - 13) * 0.05
            z = U(-0.95, 1.25)
            house(x, y + d / 2, z, w, d, U(2.8, 5.1))
            if y > 33:
                house(x + side * 10, y + d / 2, U(0.5, 3.6), 9, d, U(2, 4))
            y += d + U(1.7, 4.1)
    house(-6.94, 23, 0.42, 8.3, 7, 4, True)
    washing(-8.32, 18.92, 1.49)
    house(7.3, 21, -1.05, 7.7, 8, 3.22)
    chimney(3.88, 12.35, -2, 1.53)
    chimney(2.55, 14.2, -2, 1.41)
    # A receding line of lamps marks the old embankment.
    for i in range(5):
        x = 1.41 + 0.087 * i
        y = 22 + 12.7 * i
        rod((x, y, -0.88), (x, y, 0.48), 0.055, iron, 6)
        disc(x, y, 0.44, 0.19, 0.46, lighted, 6, 0.17)
        disc(x, y, 0.39, 0.223, 0.1, iron, 6)
        for sign in [-1, 1]:
            rod((x + sign * 0.155, y - 0.09, 0.42), (x + sign * 0.143, y - 0.09, 0.96), 0.025, iron)
        disc(x, y, 0.91, 0.235, 0.21, iron, 6, 0.04)
    # Crow steps and stacked slates. The stack and the wet ridge share
    # a line, visible once from the room and again, torn, in its reflection.
    for side in [-1, 1]:
        for j in range(9):
            x = -6.94 + side * (j + 0.5) * 0.456
            z = 4.81 - j * 0.44
            box(x, 19.32, z - 0.368, 0.45, 0.36, 0.73, brick, 0.01)
            box(x, 19.32, z, 0.455, 0.4, 0.087, white, 0.014)
    for i in range(2):
        x = -6.94 + (i - 0.5) * 0.88
        box(x, 19.01, 1.26, 0.65, 0.47, 0.34, brick, 0.015, yaw=(i - 0.5) * 0.1)
        for j in range(21):
            a = j * tau / 21
            rod(
                (x, 19, 1.4),
                (x + 0.37 * cos(a), 19 + 0.22 * sin(a), 1.57 + 0.15 * sin(9 * a)),
                0.052,
                pick(moss),
                6,
                0.017,
            )
    # Empty spire at the bend.
    x, y = 0.5, 147
    box(x, y, 2.91, 3.58, 4, 7.84, white)
    box(x, y, 6.73, 3.95, 4.51, 0.38, slate[1])
    disc(x, y, 6.89, 2.31, 3.5, brick, 8)
    for j in range(8):
        a = j * tau / 8
        box(x + 2.12 * cos(a), y + 2.12 * sin(a), 8.49, 0.24, 0.93, 2.42, dark, yaw=a)
    disc(x, y, 10.37, 2.43, 3.21, roof[1], 8, 0.22)
    rod((x, y, 13.18), (x, y, 14.46), 0.081, bronze)
    mesh("The east embankment")


def court():
    box(0, 0.56, 0.265, 16, 1.07, 0.53, void)
    for k in range(15):
        x = (k - 7) * 1.03
        box(x, 0.55, 0.28, 1.021, 1.2, 0.54, pick(rock), 0.015)
        box(x, 0.55, 0.635, 1.024, 1.33, 0.17, damp, 0.019)
        box(x, -0.073, 0.512, 1.025, 0.12, 0.043, trim, 0.007)
        box(x, -0.056, 0.19, 1.025, 0.091, 0.035, bronze, 0.005)
        if k in (2, 5, 9, 12):
            for side in (-1, 1):
                rod((x, -0.066, 0.26), (x + side * 0.096, -0.066, 0.356), 0.017, gold)
                rod((x, -0.066, 0.45), (x + side * 0.096, -0.066, 0.356), 0.017, gold)
    for k in range(18):
        u = U(-4.6, 4.4)
        v = U(0.013, 0.915)
        disc(u, v, 0.722, U(0.02, 0.074), U(0.008, 0.032), pick(slate), 6)
    mesh("Continuous sill")


def bowl():
    x, y, z = 3.66, 0.44, 0.72
    disc(x, y, z, 0.35, 0.08, copper, 40, 0.32)
    for j in range(6):
        r = 0.32 + j * 0.042
        disc(x, y, z + 0.08 + j * 0.075, r, 0.076, copper, 48, r + 0.042)
    ring(x, y, z + 0.524, 0.569, 0.035, lip, n=48)
    disc(x, y, z + 0.532, 0.53, 0.006, rain, 48)
    for side in (-1, 1):
        ring(x + side * 0.59, y, z + 0.39, 0.136, 0.025, lip, True, n=20)
    for i in range(36):
        u = i * tau / 36
        rod(
            (x + 0.385 * cos(u), y + 0.385 * sin(u), z + 0.19),
            (x + 0.538 * cos(u), y + 0.538 * sin(u), z + 0.47),
            0.011,
            lip,
        )
    light("Amber from the aisle", (x - 0.52, -0.46, z + 0.83), "ff994e", 44, 0.56)
    mesh("Copper basin")


def curve(t, s):
    return s * 4.56 * (1 - t**2.25), 2.12 + 2.72 * t


def arch():
    for s in (-1, 1):
        x = s * 4.99
        box(x, 0.68, 1.46, 0.88, 1.03, 2.92, pick(rock), 0.044)
        for dx in (-0.31, 0, 0.31):
            disc(x + dx, 0.125, 0.48, 0.161, 1.65, pick(rock), 12)
            for z in (0.45, 1.99):
                disc(x + dx, 0.125, z, 0.19, 0.138, trim, 12)
        if low:
            continue
        box(4.73 * s, 1.42, 1.07, 0.67, 0.53, 2.14, pick(slate), 0.022)
        for i in range(14):
            u, v = i / 14, (i + 1) / 14

            def p(t, d, s=s):
                a, b = curve(t, s)
                return a + s * d * (1 - t), b + d * t

            # The outer band survives. One broken fillet has fallen to the ledge.
            wall([p(u, 0), p(v, 0), p(v, 0.81), p(u, 0.81)], 0.19, 1.08, pick(rock), 0.013)
            # A second order recedes behind the gold moulding.
            wall(
                [p(u, -0.025), p(v, -0.025), p(v, 0.45), p(u, 0.45)], 1.19, 0.53, pick(slate), 0.019
            )
            a, b = p(u, -0.013)
            c, d = p(v, -0.013)
            rod((a, 1.18, b), (c, 1.18, d), 0.036, trim, 9)
            if s == 1 or i not in (3, 4, 5, 6):
                for offset, r, mat in (
                    (0.08, 0.099, trim),
                    (0.23, 0.023, gold),
                    (0.35, 0.066, slate[1]),
                ):
                    a, b = p(u, offset)
                    c, d = p(v, offset)
                    rod((a, 0.126, b), (c, 0.126, d), r, mat, 9)
            if i not in (1, 3, 6) or s > 0:
                a, b = p((u + v) * 0.5, 0.614)
                ring(a, 0.176, b, 0.082, 0.012, bronze, True, n=12)
                rod((a, 0.172, b), (a, 0.203, b), 0.068, pick([teal, slate[2]]), 8)
            if i < (7 if s > 0 else 6):
                wall(
                    [p(u, 0.76), p(v, 0.76), (s * 5.36, p(v, 0.76)[1]), (s * 5.36, p(u, 0.76)[1])],
                    0.47,
                    0.67,
                    pick(slate),
                )
        if s == 1:
            # A damaged drip channel at the joint directly above the bowl.
            rod((3.6, 0.8, 3.84), (3.66, 0.44, 3.47), 0.071, copper)
            rod((3.66, 0.44, 3.47), (3.66, 0.44, 3.22), 0.081, copper)
            ring(3.66, 0.44, 3.22, 0.079, 0.018, lip)
        if s == -1:
            for i in range(8):
                box(
                    -4.5 + 0.28 * i,
                    0.67,
                    0.81,
                    0.32,
                    0.34,
                    0.16,
                    pick(rock),
                    0.02,
                    yaw=U(-0.22, 0.35),
                    roll=U(-0.28, 0.3),
                )
        for i in range(13):
            # A bronze line carried by recessed grey voussoirs.
            u, v = i / 13, (i + 1) / 13
            a, b = p(u, 0.52)
            c, d = p(v, 0.52)
            rod((a, 0.16, b), (c, 0.16, d), 0.022, bronze, 8)
        for i in range(3):
            for side in (-1, 1):
                disc(x + side * 0.31, 0.11, 1.76 + i * 0.074, 0.174, 0.028, bronze)
        # Ivy grows in the joints and trails down the left pier.
        if s < 0:
            for i in range(3):
                x0 = -4.84 - 0.22 * i
                length = R(9, 18)
                pts = [
                    (x0 + 0.09 * sin(j * 0.47 + i), -0.09, 2.64 - j * 0.079) for j in range(length)
                ]
                stroke(pts, 0.018, moss[0])
                for index, (a, b, c) in enumerate(pts):
                    size = U(0.068, 0.124)
                    wing = 1 if index % 2 == 0 else -1
                    rod((a, b, c), (a + 0.08 * wing, b - 0.04, c - 0.051), 0.008, moss[0], 5)
                    wall(
                        [
                            (a + 0.03 * wing, c - 0.023),
                            (a + wing * size * 1.44, c - 0.046),
                            (a + wing * size, c - size * 1.33),
                            (a + 0.012 * wing, c - size),
                        ],
                        b - 0.067,
                        0.008,
                        pick(moss),
                    )
    mesh("Broken archivolt")


def lancets():
    for s in (-1, 1):
        x = 6.07 * s
        for side in [-1, 1]:
            box(x + side * 0.82, 0.72, 2, 0.42, 1, 4, pick(rock), 0.031)
            for j in range(7):
                box(x + side * 0.82, 0.14, j * 0.53 + 0.44, 0.46, 0.19, 0.5, pick(slate), 0.019)
        for i in range(-2, 3):
            for j in range(7):
                u = x + 0.278 * i
                v = 0.79 + 0.435 * j + 0.217 * (i % 2)
                if v > 3.49 - abs(i) * 0.32 or v < 0.76 or (s < 0 and j > 3 and i < 1):
                    continue
                edges = [(u - 0.139, v), (u, v + 0.217), (u + 0.139, v), (u, v - 0.217)]
                wall(edges, 0.52, 0.038, glass[(2 * i + j + j // 2) % 5], 0.005)
                stroke([(a, 0.515, b) for a, b in edges + [edges[0]]], 0.019, iron)
        for side in (-1, 1):
            rod((x + side * 0.66, 0.26, 0.54), (x + side * 0.66, 0.26, 2.36), 0.079, trim, 10)
            stroke(
                [
                    (x + side * 0.66 * (1 - (i / 12) ** 2), 0.26, 2.36 + 1.31 * i / 12)
                    for i in range(13)
                ],
                0.085,
                trim,
                10,
            )
        for z in (1.34, 2.22, 2.98):
            box(x, 0.47, z, 1.37, 0.039, 0.032, iron)
        for i in range(3):
            a = i * tau / 3 + pi / 2
            ring(x + 0.159 * cos(a), 0.275, 3.13 + 0.159 * sin(a), 0.15, 0.023, gold, True, n=24)
        for side in (-1, 1):
            rod((x + side * 0.49, 0.235, 3.03), (x + side * 0.24, 0.26, 3.09), 0.025, bronze)
            rod((x + side * 0.27, 0.258, 3.08), (x + side * 0.31, 0.47, 2.97), 0.021, bronze)
            box(x + side * 0.806, 0.64, 4.01, 0.558, 1.2, 0.184, trim, 0.036)
            box(x + side * 0.806, 0.64, 4.16, 0.403, 0.84, 0.153, pick(rock), 0.031)
            for i in range(8):
                u, v = i / 8, (i + 1) / 8

                def shoulder(t, d, side=side, x=x):
                    return x + side * (0.66 + d) * (1 - t * t), 2.36 + (1.31 + d) * t

                wall(
                    [shoulder(u, 0.044), shoulder(v, 0.044), shoulder(v, 0.32), shoulder(u, 0.32)],
                    0.26,
                    0.53,
                    pick(rock),
                    0.011,
                )
        for i in range(7):
            box(
                x + U(-0.5, 0.5),
                U(0.12, 0.41),
                0.74,
                0.149,
                0.142,
                0.03,
                pick(glass),
                0.004,
                yaw=U(-1, 1),
            )
        light("Lancet", (x, -0.14, 1.88), "ab86ff" if s == 1 else "927efe", 58, 0.66)
    mesh("Two leaded windows")


light("Daybreak", (-0.54, 0.77, 1.04), "ffe7cb", 2.45, 0.23, "SUN")
light("Vaulted bounce", (0.81, -0.69, 0.57), "a69bff", 1.22, 0.4, "SUN")
water()
street()
haze()
light("Haze to the east", (-12, 53, 13), "ffead2", 6300, 11)
light("Through the fractured lead", (-5.08, -0.4, 1.88), "ff8ac5", 43, 0.72)
light("Lost blue", (-2.31, -2.2, 2.1), "8284fb", 63, 0.82)
light("Last red pane", (5.42, -0.31, 1.55), "f060cf", 61, 0.92)
court()
bowl()
arch()
lancets()
scene.render.filepath = str(out / "screen.png")
if not preview:
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "canticle.blend"), compress=True)
bpy.ops.render.render(write_still=True)

# In a separate, unlit ID pass red denotes the distant street and rain,
# green the disturbed water, blue opaque masonry. The same lens, sampling
# grid and geometry keep the live rain behind the broken moulding.
scene.view_settings.view_transform = "Raw"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0
scene.cycles.use_denoising = False
scene.cycles.samples = 4


def mask(label, rgb):
    m = bpy.data.materials.new(label)
    m.use_nodes = True
    n = m.node_tree.nodes
    emit = n.new("ShaderNodeEmission")
    emit.inputs[0].default_value = (*rgb, 1)
    m.node_tree.links.new(emit.outputs[0], n.get("Material Output").inputs["Surface"])
    return m


holdout = mask("Screen", (0, 0, 1))
city = mask("Attics", (1, 0, 0))
wet = mask("Water", (0, 1, 0))
for o in scene.objects:
    if o.type == "LIGHT" or o.name.startswith("Rain over"):
        o.hide_render = True
    if o.type == "MESH" and not o.hide_render:
        m = (
            wet
            if o.name.startswith("Broken waterline")
            else city
            if o.name.startswith("The east")
            else holdout
        )
        for slot in o.material_slots:
            slot.material = m
sky.inputs[0].default_value = (1, 0, 0, 1)
sky.inputs[1].default_value = 1
scene.render.filepath = str(out / "masks.png")
bpy.ops.render.render(write_still=True)
(out / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - started, 3)), indent=2)
)
