"""The Meridian • an original orbital reading room.
Run with Blender 5.3 in background mode. See README for recipes.
Geometry is built straight into shared bevel and spline batches.
"""

import os
import sys
import random
import argparse
import json
import time
from math import sin, cos, sqrt, pi, tau, radians as rad
from mathutils import Euler, Vector, Matrix
from pathlib import Path
from collections import defaultdict
import bpy

phases = ("sunrise", "day", "sunset", "night")
plans = ("hearth", "garden", "orrery", "rose")
parser = argparse.ArgumentParser()
parser.add_argument("--inputs", type=Path)
parser.add_argument("--out", type=Path, required=True)
parser.add_argument("--scale", type=int, default=200)
parser.add_argument("--samples", type=int, default=256)
parser.add_argument("--passes", nargs="+")
parser.add_argument("--plan", choices=plans, default="hearth")
parser.add_argument("--blend", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])
args.out.mkdir(parents=True, exist_ok=True)

stage = plans.index(args.plan)
rng = random.Random(73186)
U, choose = rng.uniform, rng.choice
bpy.ops.wm.read_factory_settings(use_empty=True)
B, scene = bpy.data, bpy.context.scene
scene.world = B.worlds.new("Near orbit")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.11, 0.21, 0.54, 1)
bg.inputs[1].default_value = 0.38
scene.render.engine = "CYCLES"
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
# Render the outer bays too. All anchors stay in coordinates of the
# original 1440 × 864 field, independent of the visible desktop crop.
width_px, height_px = 2336, 1312
deck_rect = ((1440 - width_px) // 2, (864 - height_px) // 2, width_px, height_px)
scene.render.resolution_x = width_px
scene.render.resolution_y = height_px
scene.render.resolution_percentage = args.scale
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 10
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 4
scene.cycles.volume_bounces = 1
scene.cycles.transparent_max_bounces = 8
scene.cycles.sample_clamp_indirect = 2.5
scene.cycles.adaptive_threshold = 0.009
scene.cycles.seed = 73186
# Rebuild evaluated meshes when changing the visible collections. Holding
# onto the previous render's geometry can crash Blender on the smaller crops.
scene.render.use_persistent_data = False
scene.render.filter_size = 1.12
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.dither_intensity = 0.55
report = {}
if args.inputs or os.getenv("COLAB_FORCE_REQUIRE_GPU"):
    from blender_device_setup import configure_cycles_gpu

    report = configure_cycles_gpu(scene, samples=args.samples)
    if sys.platform == "linux" and (not report["gpu_active"] or report["backend"] not in ("OPTIX", "CUDA")):
        raise RuntimeError("Production requires an NVIDIA GPU")
elif sys.platform == "darwin" and not os.getenv("SHIP_CPU"):
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "METAL"
    p.refresh_devices()
    for d in p.devices:
        d.use = d.type == "METAL"
    if any(d.use for d in p.devices):
        scene.cycles.device = "GPU"

# 1440 × 864, centre projected point (720, 607) on the decking.
F = 18.0
S, C = sin(rad(27)), cos(rad(27))
H = 1.75 / (C - 1.75 * S / F)
camera = B.cameras.new("Loge")
camera.lens = 36 * F * 100 / width_px
cam = B.objects.new("Gallery", camera)
scene.collection.objects.link(cam)
cam.location = (0, -C * F, H + S * F)
cam.rotation_euler = (rad(63), 0, 0)
scene.camera = cam


def screen(x, y, z):
    d = 100 * F / (F + y * C + (H - z) * S)
    return (720 + x * d, 432 - ((z - H) * C + y * S) * d)


def backproject(px, py, z=0):
    ratio = (432 - py) / 1800
    y = (ratio * F - (z - H) * (C + ratio * S)) / (S - ratio * C)
    x = (px - 720) * (F + y * C + (H - z) * S) / 1800
    return x, y, z


def tint(hex):
    return tuple((int(hex[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def material(name, c, metal=0, rough=0.56, emit=0, grain=None):
    m = B.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    n = nodes.get("Principled BSDF")
    n.inputs["Base Color"].default_value = tint(c)
    n.inputs["Roughness"].default_value = rough
    n.inputs["Metallic"].default_value = metal
    if emit:
        n.inputs["Emission Color"].default_value = tint(c)
        n.inputs["Emission Strength"].default_value = emit
    if grain:
        wires = m.node_tree.links
        tex = nodes.new("ShaderNodeTexCoord")
        mapping = nodes.new("ShaderNodeVectorMath")
        mapping.operation = "MULTIPLY"
        mapping.inputs[1].default_value = grain
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1
        noise.inputs["Detail"].default_value = 4
        noise.inputs["Roughness"].default_value = 0.59
        noise.inputs["Distortion"].default_value = 0.26
        ramp = nodes.new("ShaderNodeValToRGB")
        for stop, pos, dark in zip(ramp.color_ramp.elements, [0.27, 0.72], [0.42, 1.24]):
            stop.position = pos
            stop.color = tuple(v * dark for v in tint(c)[:3]) + (1,)
        wires.new(tex.outputs["Object"], mapping.inputs[0])
        wires.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        wires.new(noise.outputs["Fac"], ramp.inputs[0])
        wires.new(ramp.outputs[0], n.inputs["Base Color"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.085
        bump.inputs["Distance"].default_value = 0.032
        wires.new(noise.outputs["Fac"], bump.inputs["Height"])
        wires.new(bump.outputs[0], n.inputs["Normal"])
        lobes = nodes.new("ShaderNodeMapRange")
        lobes.inputs["To Min"].default_value = max(0.08, rough - 0.184)
        lobes.inputs["To Max"].default_value = min(1, rough + 0.211)
        wires.new(noise.outputs["Fac"], lobes.inputs["Value"])
        wires.new(lobes.outputs[0], n.inputs["Roughness"])
    return m


brass = material("Aged brass", "e09a51", 0.8, 0.263, 0, (14, 11, 21))
gold = material("Gilt", "ffc66e", 0.68, 0.25)
bronze = material("Bronzed", "774432", 0.75, 0.34)
metal = material("Blued steel", "273551", 0.62, 0.32)
slate = material("Lapis", "20557a", 0.5, 0.34)
ink = material("Night enamel", "0e182c", 0.33, 0.35)
teal = material("Aurora", "198d8b", 0.34, 0.3)
ivory = material("Ivory", "f2d89d", 0.1, 0.43)
sea = material("Sea glass", "87ffef", 0.2, 0.18, 2.6)
arc = material("Electric", "41c9db", 0.35, 0.28, 1.2)
blue = material("Lamp blue", "87ebff", 0.2, 0.3, 5)
lemon = material("Lamp", "ffbb55", 0.1, 0.38, 7)
honey = material("Amber inlay", "ffa43d", 0.3, 0.27, 1.4)
parchment = material("Vellum", "ddb37d", 0, 0.68, 0, (17, 32, 40))
paper = material("Open pages", "f7e3b1", 0, 0.74)
letter = material("Iron gall", "82604b")
case = material("Carved rosewood", "723821", 0, 0.38, 0, (1.5, 24, 17))
oak = material("Oiled walnut", "9a5532", 0, 0.4, 0, (1.6, 15, 21))
shade = material("Shelf backs", "331d1d", 0, 0.58)
rug = material("Midnight velvet", "143249", 0, 0.75, 0, (48, 57, 42))
velvet = material("Wine velvet", "7f2030", 0, 0.62, 0, (51, 36, 34))
floor = [
    material("Floor " + s, s, 0, 0.33, 0, (1.38, 42.0, 2.0))
    for s in ("683726", "875139", "94613e", "7d4530", "75412a")
]
for varnished in [case, oak, *floor]:
    shader = varnished.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Coat Weight"].default_value = 0.48
    shader.inputs["Coat Roughness"].default_value = 0.17
    shader.inputs["Coat IOR"].default_value = 1.52
leather = [
    material("Calfskin " + s, s, 0, 0.48, 0, (35, 26, 38))
    for s in (
        "97362c",
        "813832",
        "5d3047",
        "224965",
        "1c675f",
        "8a5a29",
        "3c385b",
        "62412b",
        "b76a39",
        "287070",
    )
]
leaf = [material("Leaf " + s, s, 0, 0.59) for s in ("33836a", "507f40", "1f715c", "478e63", "1c4d3a")]
for fabric in [rug, velvet]:
    velvet_shader = fabric.node_tree.nodes.get("Principled BSDF")
    velvet_shader.inputs["Sheen Weight"].default_value = 0.241
    velvet_shader.inputs["Sheen Tint"].default_value = tint("8095ac")
groups = defaultdict(lambda: ([], [], []))
curves = {}
ident = Matrix.Identity(3)
zaxis = Vector((0, 0, 1))


def rot(x=0, y=0, z=0):
    return Euler((x, y, z)).to_matrix()


def add(verts, faces, m, bevel=0, smooth=False):
    v, f, s = groups[(m, bevel)]
    start = len(v)
    v.extend(verts)
    f.extend(tuple(i + start for i in face) for face in faces)
    if smooth:
        s.extend(range(len(f) - len(faces), len(f)))


def box(pos, size, m, bevel=0.013, r=ident):
    point = Vector(pos)
    a, b, c = [x * 0.5 for x in size]
    corners = (
        (-a, -b, -c),
        (a, -b, -c),
        (a, b, -c),
        (-a, b, -c),
        (-a, -b, c),
        (a, -b, c),
        (a, b, c),
        (-a, b, c),
    )
    faces = ((0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7))
    add([point + r @ Vector(p) for p in corners], faces, m, bevel)


def cone(pos, radius, h, m, r=ident, n=48, bevel=0.006, top=None):
    center = Vector(pos)
    verts = []
    for z, section in ((-h / 2, radius), (h / 2, top if top is not None else radius)):
        for i in range(n):
            a = tau * i / n
            verts.append(center + r @ Vector((section * cos(a), section * sin(a), z)))
    faces = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    faces.extend([tuple(reversed(range(n))), tuple(range(n, 2 * n))])
    add(verts, faces, m, bevel)


def orb(pos, radius, m, squash=1, n=16):
    center = Vector(pos)
    verts = []
    lat = n // 2
    for j in range(lat + 1):
        b = pi * (j / lat - 0.5)
        for i in range(n):
            a = tau * i / n
            verts.append(center + radius * Vector((cos(a) * cos(b), sin(a) * cos(b), sin(b) * squash)))
    faces = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for j in range(lat)
        for i in range(n)
    ]
    add(verts, faces, m, smooth=True)


def tube(coords, radius, m, cycle=False):
    key = (m, radius)
    if key not in curves:
        d = B.curves.new(m.name + " fillet", "CURVE")
        d.dimensions = "3D"
        d.bevel_depth = radius
        d.bevel_resolution = 2 if radius > 0.02 else 1
        d.resolution_u = 1
        d.use_fill_caps = True
        d.materials.append(m)
        o = B.objects.new(d.name, d)
        scene.collection.objects.link(o)
        curves[key] = d
    path = curves[key].splines.new("POLY")
    path.points.add(len(coords) - 1)
    for pt, p in zip(path.points, coords):
        pt.co = (*p, 1.0)
    path.use_cyclic_u = cycle


def ring(pos, radius, width, m, r=ident, n=72, angle=0, span=tau):
    coords = []
    for i in range(n if span == tau else n + 1):
        a = angle + span * i / n
        coords.append(Vector(pos) + r @ Vector((radius * cos(a), radius * sin(a), 0)))
    tube(coords, width, m, span == tau)


def lamp(pos, color, power, radius, target=None):
    d = B.lights.new("Warm" if color[0] > 0.95 else "Cool", "POINT" if not target else "AREA")
    d.color = color
    d.energy = power
    if target:
        d.shape = "DISK"
        d.size = radius
    else:
        d.shadow_soft_size = radius
    o = B.objects.new(d.name, d)
    scene.collection.objects.link(o)
    o.location = pos
    if target:
        o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    return d


def star(pos, radius, m, r=ident, inner=0.24, tilt=0):
    center = Vector(pos)
    verts = []
    for i in range(8):
        a = tau * i / 8 + tilt
        verts.append(center + r @ Vector((cos(a), sin(a), 0)) * radius * (inner if i % 2 else 1.0))
    add(verts, [tuple(range(8))], m)


front = rot(pi / 2)


def mesh_batches():
    for (m, b), (v, f, s) in groups.items():
        geo = B.meshes.new(m.name)
        geo.from_pydata(v, [], f)
        geo.materials.append(m)
        geo.update()
        for i in s:
            geo.polygons[i].use_smooth = True
        o = B.objects.new(geo.name, geo)
        scene.collection.objects.link(o)
        if b:
            mod = o.modifiers.new("Edge glints", "BEVEL")
            mod.width = b
            mod.segments = 2
            mod.limit_method = "ANGLE"
            mod.angle_limit = rad(38)
            mod.use_clamp_overlap = False
            mod.harden_normals = True
            o.modifiers.new("Face weights", "WEIGHTED_NORMAL")


layers = {}


def finish_layer(name):
    """One toggleable Blender collection per stage, including its own lights."""
    mesh_batches()
    groups.clear()
    curves.clear()
    layer = B.collections.new(name)
    layers[name] = layer
    scene.collection.children.link(layer)
    for obj in list(scene.collection.objects):
        if obj != cam:
            layer.objects.link(obj)
            scene.collection.objects.unlink(obj)


def glazing(name, color, reflect):
    """Thin glazing. Transmission stays in the alpha channel for the moving view."""
    m = B.materials.new(name)
    m.use_nodes = True
    nodes, wires = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    mix = nodes.new("ShaderNodeMixShader")
    fresnel = nodes.new("ShaderNodeFresnel")
    fresnel.inputs["IOR"].default_value = reflect
    through = nodes.new("ShaderNodeBsdfTransparent")
    through.inputs["Color"].default_value = tint(color)
    surface = nodes.new("ShaderNodeBsdfAnisotropic")
    surface.inputs["Roughness"].default_value = 0.058
    wires.new(fresnel.outputs[0], mix.inputs[0])
    wires.new(through.outputs[0], mix.inputs[1])
    wires.new(surface.outputs[0], mix.inputs[2])
    wires.new(mix.outputs[0], out.inputs[0])
    return m


pane = glazing("Observation glass", "ffffff", 1.34)
crystal = glazing("Lead crystal", "f1fbff", 1.53)
cerulean = material("Enamel petals", "24758d", 0.47, 0.17, 0.34)
vermilion = material("Rubric", "bd3130", 0.13, 0.43)


# Cut the boards at the return walls. A rectangular floor would show
# through the glass at the extreme edges of a 32:9 desktop.
Y = 3.05
window_bays = [(3.85, 11), (3.32, 39), (3.05, 65), (3.25, 84)]


def deck_edge(y):
    x0, y0 = 3.07, Y
    for width, angle in window_bays:
        dx, dy = width * cos(rad(angle)), width * sin(rad(angle))
        if y0 - dy < y:
            return x0 + dx * max(0, y0 - y) / dy
        x0 += dx
        y0 -= dy
    return x0


for k in range(30):
    y = 3.6 - k * 0.37
    offset = (k % 3) * 1.18
    edge = deck_edge(y + 0.18)
    box((0, y, -0.16), (2 * edge, 0.37, 0.23), ink, 0)
    for j in range(-5, 5):
        center = j * 3.54 + offset
        left, right = max(-edge, center - 1.766), min(edge, center + 1.766)
        wood = choose(floor)
        if right - left > 0.02:
            box(((left + right) / 2, y, -0.055), (right - left, 0.362, 0.11), wood, 0.007)
for y in (-2.5, -2.6, 1.68, 1.79):
    box((0, y, 0.006), (2 * deck_edge(y), 0.023, 0.012), brass, 0.003)
for j in range(-14, 15):
    star((j * 0.48, -2.554, 0.012), 0.063, gold, inner=0.52)
# Carpet
box((0, -2.5, 0.01), (3.82, 10, 0.018), rug, 0.006)
for side in (-1, 1):
    for x, size in [(1.88, 0.017), (1.78, 0.024), (1.64, 0.01), (1.46, 0.008)]:
        box((x * side, -2.5, 0.022), (size, 10, 0.003), brass, 0)
    for i in range(-20, 7):
        y = i * 0.36
        tube(
            [(side * 1.53, y - 0.17, 0.022), (side * 1.72, y, 0.022), (side * 1.53, y + 0.17, 0.022)],
            0.007,
            brass,
        )
        star((side * 1.61, y, 0.023), 0.049, gold)
for radius in (1.31, 1.24, 1.04, 0.46, 0.39):
    ring((0, -0.13, 0.022), radius, 0.009, brass)
for i in range(24):
    a = tau * i / 24
    star((1.14 * cos(a), -0.13 + 1.14 * sin(a), 0.023), 0.076 if i % 3 == 0 else 0.039, gold, tilt=a)
star((0, -0.13, 0.022), 0.95, brass, inner=0.13)
star((0, -0.13, 0.023), 0.74, brass, inner=0.16, tilt=pi / 4)
star((0, -0.13, 0.024), 0.29, gold, inner=0.42)


# Ring of vertical panelled bays beneath the observation windows.
def visual_bay(x, y, zang, width):
    r = rot(z=zang)
    origin = Vector((x, y, 0))

    def p(x, y, z):
        return origin + r @ Vector((x, y, z))

    def trim(z, h, d, mat):
        box(p(0, -d / 2, z), (width + 0.02, d, h), mat, 0.017, r)

    box(p(0, 0.04, 1.14), (width, 0.12, 2.28), ink, 0.01, r)
    for z, h, d, m in [
        (0.12, 0.23, 0.54, metal),
        (0.24, 0.05, 0.56, brass),
        (0.31, 0.1, 0.49, oak),
        (1.91, 0.07, 0.44, brass),
        (2.015, 0.15, 0.5, case),
        (2.12, 0.065, 0.56, gold),
        (2.22, 0.13, 0.43, metal),
        (2.33, 0.06, 0.41, brass),
        (2.39, 0.045, 0.34, slate),
        (2.415, 0.017, 0.26, arc),
    ]:
        trim(z, h, d, m)
    box(p(0, -0.064, 1.11), (width - 0.15, 0.16, 1.5), slate, 0.012, r)
    box(p(0, -0.175, 1.11), (width - 0.34, 0.1, 1.3), metal, 0.012, r)
    for j in (0, 1, 2, 3, 4):
        z = 0.39 + j * 0.356
        box(p(0, -0.255, z), (width - 0.13, 0.32, 0.047), oak, 0.008, r)
        box(p(0, -0.425, z), (width - 0.13, 0.024, 0.023), brass, 0.004, r)
        if j == 4:
            continue
        xx = -width / 2 + 0.14
        while xx < width / 2 - 0.19:
            # Leave occasional runs free for a scroll canister, or a
            # conservation box. The box occupies this part of the shelf.
            if xx < width / 2 - 0.627 and U(0, 1) < (0.173 if stage == 0 else 0.064):
                length = U(0.309, 0.427)
                for h, height, depth, mat in (
                    (0.157, 0.26, 0.236, choose([case, slate, teal])),
                    (0.273, 0.041, 0.249, brass),
                    (0.154, 0.067, 0.251, parchment),
                ):
                    box(
                        p(xx + length / 2, -0.281, z + h),
                        (length - (0.155 if mat == parchment else 0.015), depth, height),
                        mat,
                        0.007,
                        r,
                    )
                xx += length + 0.009
                continue
            w = U(0.055, 0.116)
            h = U(0.21, 0.325)
            box(
                p(xx + w * 0.5, -0.27, z + 0.024 + h * 0.5),
                (w - 0.008, 0.218, h),
                choose(leather),
                0.006,
                r,
            )
            if U(0, 1) < 0.77:
                for zz in (0.064, h - 0.024):
                    box(
                        p(xx + w * 0.5, -0.384, z + zz),
                        (w - 0.015, 0.014, 0.015),
                        choose((brass, ivory)),
                        0.003,
                        r,
                    )
            xx += w
    # Fanlights with bronze mouldings
    add(
        [p(a * width / 2, 0, z) for a, z in [(-1, 2.39), (1, 2.39), (1, 8.35), (-1, 8.35)]],
        [(0, 1, 2, 3)],
        pane,
    )
    for dz, b, m in [(0, 0.115, metal), (-0.115, 0.023, brass), (-0.19, 0.015, gold), (0.14, 0.065, case)]:
        coords = []
        for i in range(41):
            a = pi * i / 40
            coords.append(p(width * 0.5 * cos(a), -0.2, 4.27 + dz + sin(a) * 1.16))
        tube(coords, b, m)
    for side in (-1, 1):
        x0 = side * width / 2
        for h, z, w, d, m in [
            (2.58, 1.29, 0.215, 0.89, case),
            (0.19, 2.32, 0.38, 1.0, brass),
            (0.15, 2.49, 0.21, 0.67, metal),
            (5.87, 5.48, 0.145, 0.37, metal),
            (5.87, 5.48, 0.059, 0.48, brass),
            (5.77, 5.48, 0.014, 0.495, gold),
        ]:
            box(p(x0, -0.15, z), (w, d, h), m, 0.012, r)
        tube([p(x0, -0.41, 0.35), p(x0, -0.41, 5.87)], 0.024, brass)
    # Diamond tucks under the window capitals
    for side in (-1, 1):
        x0 = side * (width * 0.5 - 0.115)
        coords = [
            p(side * (width / 2 - 0.05 - 0.6 * (i / 24) ** 2), -0.18, 3.88 + 0.99 * i / 24) for i in range(25)
        ]
        tube(coords, 0.024, brass)
        star(p(x0, -0.35, 4.1), 0.103, gold, r @ front, inner=0.45)

        # Thin leaves of champlevé enamel rise from the sill into cast tendrils.
        def petal(u, z):
            return p(side * (width / 2 - u), -0.254, z)

        for j, (span, height) in enumerate([(0.76, 0.38), (0.49, 0.71), (0.19, 0.92)]):
            spine = []
            for i in range(25):
                t = i / 24
                u = 0.04 + span * t
                z = 2.4 + height * (1.52 * t - 0.52 * t * t)
                spine.append((u, z))
            for sign in (-1, 1):
                coords = []
                for i, (u, z) in enumerate(spine):
                    petiole = sign * 0.064 * sin(pi * i / 24)
                    coords.append(petal(u + petiole * height, z - petiole * span))
                tube(coords, 0.009, gold)
                if j == 1:
                    inner = [petal(u, z) for u, z in spine]
                    add(coords + inner, [(i, i + 1, i + 26, i + 25) for i in range(24)], cerulean)
            orb(petal(*spine[-1]), 0.025, honey, n=10)
        # A vine winds back toward the capital under a pierced brass scroll.
        vine = [petal(0.064 + 0.73 * t * t, 3.08 + 1.669 * t) for t in (i / 40 for i in range(41))]
        for i in range(55):
            a = pi * 1.64 * i / 54
            radius = 0.224 - i * 0.0026
            vine.append(petal(0.97 + radius * cos(2.46 - a), 4.607 + radius * sin(2.46 - a)))
        tube(vine, 0.012, brass)
        orb(vine[-1], 0.04, gold)


# The bay behind the gallery rises into the overhead glazing.
add([(x, Y, z) for x, z in [(-3.07, 3.01), (3.07, 3.01), (3.07, 8.35), (-3.07, 8.35)]], [(0, 1, 2, 3)], pane)
for x in (-3, 3):
    box((x, Y - 0.072, 6.72), (0.054, 0.089, 3.4), brass)
    if x in (-3, 3):
        box((x, Y - 0.104, 6.72), (0.14, 0.14, 3.4), metal)
for side in (-1, 1):
    x0, y0 = side * 3.07, Y
    for bay_index, (width, angle) in enumerate(window_bays):
        a = -side * rad(angle)
        dx, dy = cos(a) * width * side, sin(a) * width * side
        if side < 0 and bay_index == 2:
            passage_center = Vector((x0 + dx / 2, y0 + dy / 2, 0))
        else:
            visual_bay(x0 + dx / 2, y0 + dy / 2, a, width)
        x0 += dx
        y0 += dy

# Projection dais. The starburst concentric geometry is a reference for the
# independently animated phase ring in the live view.
px, py, pz = backproject(1200, 610, 0.272)
P = Vector((px, py, pz))
for r, z, h, m in [
    (1.78, 0.045, 0.09, bronze),
    (1.73, 0.117, 0.07, brass),
    (1.68, 0.158, 0.06, metal),
    (1.59, 0.192, 0.055, bronze),
    (1.56, 0.226, 0.042, gold),
    (1.51, 0.248, 0.035, metal),
    (1.29, 0.265, 0.011, ink),
    (1.22, 0.264, 0.012, slate),
    (1.11, 0.274, 0.013, metal),
    (0.84, 0.278, 0.01, teal),
]:
    cone((px, py, z), r, h, m, n=132, bevel=0.004)
for r, z, b, m in [
    (1.752, 0.061, 0.023, brass),
    (1.7, 0.118, 0.014, arc),
    (1.62, 0.177, 0.032, brass),
    (1.565, 0.233, 0.012, gold),
    (1.465, 0.269, 0.009, brass),
    (1.35, 0.269, 0.009, gold),
    (1.29, 0.268, 0.013, arc),
    (1.17, 0.274, 0.013, gold),
    (1.12, 0.274, 0.014, arc),
    (0.86, 0.28, 0.018, brass),
    (0.79, 0.286, 0.011, sea),
    (0.6, 0.289, 0.004, arc),
]:
    ring((px, py, z), r, b, m, n=128)
for i in range(72):
    a = tau * i / 72
    v = Vector((cos(a), sin(a), 0))
    if i % 6 == 0:
        cone(P + v * 1.424, 0.105, 0.069, brass, n=12)
        cone(P + v * 1.424 + Vector((0, 0, 0.039)), 0.077, 0.041, ink, n=12)
        orb(P + v * 1.424 + Vector((0, 0, 0.07)), 0.048, sea, 0.6)
    else:
        box(P + v * 1.407, (0.09 if i % 2 else 0.05, 0.019, 0.008), choose((gold, brass)), 0.002, rot(z=a))
for i in range(8):
    a = tau * i / 8
    ring((px, py, 0.294), 1.018, 0.018, sea, n=24, angle=a + 0.124, span=0.54)
    star((px + 1.018 * cos(a), py + 1.018 * sin(a), 0.298), 0.094, arc, tilt=a)
star((px, py, 0.293), 0.759, brass, inner=0.31, tilt=pi / 4)
star((px, py, 0.296), 0.915, gold, inner=0.32)
star((px, py, 0.301), 0.687, arc, inner=0.25)
star((px, py, 0.304), 0.505, sea, inner=0.22)
lamp((px - 0.24, py, 0.75), (0.04, 0.65, 1.0), 11, 0.64, (px, py, 0.32))

# Recessed amber pilot lamps beneath the sill, out of direct view
for x in (-4.89, -2.12, 2.12, 4.89):
    lamp((x, 1.97, 1.64), (1, 0.475, 0.161), 11, 0.37, (x, 2.7, 1.38))
# Built-in light, orbital rim and key
earth_lights = [
    lamp((0, 4.48, 4.85), (0.32, 0.65, 1.0), 690, 6.0, (0, -1, 0)),
    lamp((-6, 3.2, 4.22), (0.2, 0.46, 1.0), 300, 2.8, (-4, -2, 0.16)),
    lamp((5, 3.2, 4.22), (0.2, 0.62, 1.0), 410, 3.0, (3, -2, 0.16)),
    lamp((1, -4, 5.9), (0.55, 0.68, 1), 295, 6, (0, 0, 0.4)),
]


# DRESSING
# Bespoke brass and milk-glass chandeliers in the outer window bays.
def fixture(x, y, z):
    def p(q):
        return (x, y, z + q)

    for i in range(39):
        ring(p(0.68 + i * 0.099), 0.056, 0.011, brass, rot(pi / 2, 0, i * pi / 2), 14)
    for q, r, h, m, r2 in [
        (0.6, 0.137, 0.18, brass, 0.065),
        (0.465, 0.284, 0.103, bronze, 0.124),
        (0.398, 0.31, 0.043, gold, 0.31),
        (0.315, 0.345, 0.11, metal, 0.248),
        (0.232, 0.368, 0.062, brass, 0.373),
        (-0.183, 0.246, 0.07, brass, 0.261),
        (-0.231, 0.159, 0.072, metal, 0.222),
        (-0.31, 0.062, 0.08, gold, 0.147),
    ]:
        cone(p(q), r, h, m, n=10, top=r2)
    orb(p(0.02), 0.24, lemon, 1.198, 24)
    for j in range(10):
        a = tau * j / 10
        tube(
            [
                (x + cos(a) * r, y + sin(a) * r, z + q)
                for r, q in [(0.32, 0.21), (0.284, 0.095), (0.257, -0.108), (0.221, -0.184)]
            ],
            0.012,
            bronze,
        )
        orb((x + 0.306 * cos(a), y + 0.306 * sin(a), z + 0.315), 0.016, gold, n=8)
    ring(p(0.243), 0.386, 0.012, brass)
    ring(p(-0.094), 0.263, 0.012, brass)
    orb(p(-0.41), 0.054, honey, 1.7)
    lamp(p(-0.25), (1, 0.408, 0.1), 38, 0.24)
    lamp((x, y - 0.075, z + 0.14), (1, 0.61, 0.24), 21, 0.34)


for side in (-1, 1):
    fixture(side * 5.99, 1.09, 4.65)


# An orrery containing a miniature of the world outside.
def orrery(x, y, z, s=1):
    def p(h):
        return (x, y, z + s * h)

    for h, r, d, c, r2 in [
        (0.05, 0.355, 0.1, bronze, 0.339),
        (0.115, 0.302, 0.06, brass, 0.255),
        (0.182, 0.201, 0.078, ink, 0.125),
        (0.276, 0.108, 0.132, brass, 0.072),
        (0.43, 0.057, 0.22, bronze, 0.057),
        (0.49, 0.093, 0.062, gold, 0.12),
    ]:
        cone(p(h), s * r, s * d, c, n=28, top=s * r2)
    for h in [0.246, 0.319, 0.357, 0.45]:
        ring(p(h), s * 0.094, s * 0.016, gold, n=24)
    center = Vector(p(1.13))
    gimbal = rot(rad(82), rad(8), rad(-15))
    planet = rot(rad(19), rad(-11))
    ring(center, 0.636 * s, 0.034 * s, brass, gimbal)
    ring(center, 0.552 * s, 0.021 * s, gold, rot(rad(96), 0.36, rad(38)))
    ring(center, 0.528 * s, 0.029 * s, brass, rot(-0.21, -0.41, 0.3))
    for j in range(24):
        a = tau * j / 24
        v = gimbal @ Vector((cos(a), sin(a), 0))
        tube([center + v * 0.609 * s, center + v * (0.54 if j % 3 == 0 else 0.584) * s], 0.008 * s, gold)
    axis = planet @ Vector((0, 0, 1))
    tube([center + 0.747 * s * axis, center - 0.587 * s * axis], 0.016 * s, gold)
    orb(center + 0.733 * s * axis, 0.047 * s, honey)
    orb(center, 0.287 * s, teal, n=44)
    for j in range(4):
        ring(center, s * 0.294, s * 0.006, brass, planet @ rot(pi / 2, 0, j * pi / 4))
    for j in range(-2, 3):
        ring(
            center + axis * 0.093 * s * j,
            s * sqrt(0.294**2 - (j * 0.093) ** 2),
            0.014 * s if j == 0 else 0.006 * s,
            gold,
            planet,
        )
    for angle in [0.0, 1.78, 4.3]:
        coord = center + rot(-0.21, -0.41, 0.3) @ Vector((0.528 * cos(angle), 0.528 * sin(angle), 0)) * s
        orb(coord, 0.068 * s, ivory)


# A folio glowing from its two-page spread, ruled by hand and tied with a ribbon.
def folio(origin, scale, r):
    def p(x, y, z):
        return Vector(origin) + r @ Vector((x, y, z)) * scale

    def b(pos, size, m, bev=0.006):
        box(p(*pos), tuple(a * scale for a in size), m, bev * scale, r)

    b((0, 0, 0), (1.24, 0.86, 0.076), velvet, 0.02)
    b((0, 0, 0.054), (1.17, 0.794, 0.112), parchment)
    b((0, -0.001, 0.009), (0.139, 0.862, 0.146), case, 0.021)
    b((0.396, -0.464, 0.105), (0.066, 0.284, 0.01), velvet, 0.002)
    for side in (-1, 1):

        def page(t, y, z):
            return p(t * side, y, 0.107 + 0.074 * sin((0.555 - t) * 3.46) + 0.046 * t + z)

        for i in range(16):
            a = i * 0.036
            add(
                [
                    page(a, -0.399, 0),
                    page(a + 0.036, -0.399, 0),
                    page(a + 0.036, 0.399, 0),
                    page(a, 0.399, 0),
                ],
                [(0, 1, 2, 3)],
                paper,
            )
        for y in (-0.328, 0.328):
            tube([page(t * 0.026 + 0.052, y, 0.004) for t in range(19)], 0.006 * scale, brass)
        for t in (0.056, 0.524):
            tube([page(t, -0.33, 0.004), page(t, 0.33, 0.004)], 0.005 * scale, brass)
        # Illuminated folio. One leaf carries a miniature of the blue planet,
        # with an orbital path drawn in gold and vermilion rubric below.
        if side < 0:
            for i in range(26):
                a = tau * i / 26
                b = tau * (i + 1) / 26

                def miniature(angle):
                    return page(0.29 + 0.177 * cos(angle), 0.117 + 0.167 * sin(angle), 0.011)

                add([page(0.29, 0.117, 0.011), miniature(a), miniature(b)], [(0, 1, 2)], slate)
            tube([miniature(tau * i / 60) for i in range(60)], 0.012 * scale, gold, True)
            for j in (-1, 1):
                tube(
                    [
                        page(0.29 + 0.16 * cos(a), 0.117 + 0.108 * sin(a) * j + 0.059 * cos(a), 0.019)
                        for a in (i * pi / 36 for i in range(37))
                    ],
                    0.007 * scale,
                    ivory,
                )
            star(page(0.29, 0.117, 0.022), 0.131 * scale, gold, r, inner=0.26)
        for k in range(6 if side < 0 else 0, 10):
            y = 0.268 - 0.059 * k
            limit = 0.432 if k in (3, 7, 9) else 0.48
            tube(
                [
                    page(
                        (0.206 if k < 2 else 0.086) + j * ((limit - (0.206 if k < 2 else 0.086)) / 10),
                        y,
                        0.006,
                    )
                    for j in range(11)
                ],
                0.008 * scale,
                vermilion if k in (0, 6) else letter,
            )
        if side > 0:
            star(page(0.144, 0.244, 0.009), 0.076 * scale, vermilion, r, inner=0.49)
            star(page(0.144, 0.244, 0.014), 0.046 * scale, gold, r, inner=0.38)
    lamp(p(0, 0, 0.511), (1, 0.642, 0.227), 6.4 * scale, 0.57, p(0, 0, 0.134))


def books(x, y, z0, n, scale=1):
    for j in range(n):
        width, depth, h = U(0.45, 0.595) * scale, U(0.31, 0.43) * scale, U(0.075, 0.113) * scale
        x += U(-0.033, 0.033) * scale
        ang = rot(z=U(-0.36, 0.36))
        cover = choose(leather)
        box((x, y, z0 + h * 0.5), (width - 0.031, depth - 0.028, h - 0.012), parchment, 0.006, ang)
        for offset in (0.008, h - 0.008):
            box((x, y, z0 + offset), (width, depth, 0.016), cover, 0.004, ang)
        box(
            Vector((x, y, z0 + h * 0.5)) + ang @ Vector((0, -depth / 2, 0)),
            (width, 0.029, h),
            cover,
            0.009,
            ang,
        )
        for side in (-1, 1):
            box(
                Vector((x, y, z0 + h * 0.5)) + ang @ Vector((side * width * 0.339, -depth / 2 - 0.018, 0)),
                (0.021, 0.012, h * 0.82),
                brass,
                0.003,
                ang,
            )
        z0 += h
    return z0


# Recessed library console with a real open book facing the player.
lx, ly, _ = backproject(228, 604)
lx -= 0.413
ly += 1.589
print("Terminal", lx, ly, screen(lx, ly, 1.02), screen(lx, ly - 0.68, 0), flush=True)
for side in (-1, 1):
    for dep in (-1, 1):
        x, y = lx + side * 1.328, ly + dep * 0.44
        cone((x, y, 0.478), 0.083, 0.92, case, n=8, top=0.118)
        for h, w, m in [
            (0.046, 0.102, brass),
            (0.124, 0.125, case),
            (0.19, 0.109, bronze),
            (0.685, 0.106, gold),
            (0.76, 0.133, oak),
        ]:
            cone((x, y, h), w, 0.049, m, n=12)
for h, w, d, b, m in [
    (0.806, 2.88, 1.047, 0.201, case),
    (0.917, 3.095, 1.215, 0.048, brass),
    (0.969, 3.14, 1.251, 0.094, oak),
    (1.027, 2.977, 1.126, 0.021, teal),
    (1.037, 2.893, 1.051, 0.016, rug),
]:
    box((lx, ly, h), (w, d, b), m, 0.012)
for j in range(-1, 2):
    xx = lx + j * 0.938
    box((xx, ly - 0.536, 0.803), (0.895, 0.055, 0.173), oak, 0.013)
    box((xx, ly - 0.566, 0.803), (0.781, 0.021, 0.112), case, 0.008)
    box((xx, ly - 0.581, 0.803), (0.23, 0.022, 0.073), brass, 0.007)
    orb((xx, ly - 0.624, 0.804), 0.038, gold)
for corner in (-1, 1):
    box((lx + corner * 1.489, ly, 0.979), (0.14, 1.27, 0.066), brass, 0.007)
    star((lx + corner * 1.422, ly - 0.456, 1.054), 0.08, gold)
box((lx, ly, 1.084), (1.812, 0.887, 0.105), bronze, 0.013)
box((lx, ly, 1.182), (1.765, 1.038, 0.076), case, 0.014, rot(0.32))
folio((lx, ly - 0.056, 1.312), 1.298, rot(0.32))
books(lx - 1.166, ly - 0.398, 1.046, 2, 0.593)
# Ink pot and quill
qx, qy = lx + 0.999, ly - 0.322
cone((qx, qy, 1.15), 0.114, 0.184, ink, n=8, top=0.116)
cone((qx, qy, 1.25), 0.082, 0.072, gold, n=12)


def quill(p0, vec):
    v = Vector(vec)

    def p(t):
        return Vector(p0) + v * t + Vector((0.055 * t * t, 0, 0.051 * sin(pi * t)))

    tube([p(j / 10) for j in range(11)], 0.009, gold)
    for j in range(16):
        t = 0.2 + 0.046 * j
        for side in (-1, 1):
            q = Vector((-0.075, 0.021, 0.058)) * sin(t * pi) * side
            add(
                [p(t), p(t + 0.047), p(t + 0.109) + q, p(t + 0.067) + q],
                [(0, 1, 2, 3)],
                ivory if side < 0 else paper,
            )


quill((qx, qy, 1.275), (0.306, -0.063, 0.612))


def desk_lamp(x, y, z, s=1):
    def p(h):
        return (x, y, z + h * s)

    for h, r, d, m, r2 in [
        (0.04, 0.225, 0.063, brass, 0.202),
        (0.095, 0.165, 0.074, metal, 0.069),
        (0.38, 0.034, 0.597, brass, 0.036),
        (0.68, 0.107, 0.08, gold, 0.066),
        (0.804, 0.245, 0.265, lemon, 0.172),
        (0.874, 0.351, 0.295, teal, 0.161),
        (0.717, 0.344, 0.037, gold, 0.346),
        (0.999, 0.198, 0.034, brass, 0.188),
    ]:
        cone(p(h), s * r, s * d, m, n=16, top=s * r2)
    for h in [0.221, 0.607, 0.652]:
        ring(p(h), s * 0.061, s * 0.014, bronze, n=20)
    ring(p(0.709), s * 0.337, s * 0.017, honey)
    orb(p(1.086), s * 0.054, gold, 1.48)
    lamp((x, y - 0.12, z + 0.584 * s), (1, 0.432, 0.092), 26 * s, 0.197 * s)
    orb((x, y, z + 0.687 * s), 0.279 * s, lemon, 0.549, n=20)
    ring((x, y, z + 0.721 * s), 0.346 * s, 0.014 * s, gold, n=16)
    ring((x, y, z + 0.971 * s), 0.204 * s, 0.009 * s, brass, n=16)


orrery(lx - 1.128, ly + 0.12, 1.046, 0.782)
desk_lamp(lx + 1.166, ly + 0.25, 1.057, 0.895)


# Greenhouse specimens with folded two-tone leaves, in inlaid brass pots.
def sprig(x, y, z, size, count, m=None):
    pos = Vector((x, y, z))
    for j in range(count):
        a = j * 2.401 + U(-0.25, 0.25)
        dv = Vector((cos(a), sin(a), 0))
        across = Vector((-sin(a), cos(a), 0))
        width = U(0.045, 0.118) * size
        reach = U(0.235, 0.49) * size
        height = U(0.367, 0.9) * size
        if j % 3 == 1:
            height *= 0.62
            reach *= 1.277

        def point(t):
            return pos + dv * (reach * t) + zaxis * height * (1.06 * t - 0.91 * t * t * t + 0.19 * t * t)

        c = choose(leaf) if not m else m
        tube([point(t / 12) for t in range(12)], 0.0048 * size, leaf[1])
        for i in range(16):
            a0, b0 = i / 16, (i + 1) / 16
            for side in (-1, 1):

                def edge(t):
                    return point(t) + width * (across * side + zaxis * 0.355) * sin(t * pi)

                add([point(a0), edge(a0), edge(b0), point(b0)], [(0, 1, 2, 3)], c)


def pot(x, y, z, s, m=slate):
    cone((x, y, z + 0.221 * s), 0.196 * s, 0.442 * s, m, n=14, top=0.304 * s)
    for h, r in ((0.03, 0.214), (0.32, 0.29), (0.407, 0.318)):
        ring((x, y, z + h * s), r * s, 0.018 * s, brass, n=14)
    sprig(x, y, z + s * 0.414, s * 1.34, 26)


# Each sill is only 34 cm deep. Keep the feet inside its brass lip.
pot(-6.356, 2.235, 2.426, 0.688, teal)
pot(6.142, 2.276, 2.426, 0.71, teal)
pot(7.612, 0.573, 0.003, 1.746, metal)


def readers_glasses(x, y, z):
    # Spectacles folded flat on the closed book.
    for sign in [-1, 1]:
        pos = (x + sign * 0.117, y, z + 0.027)
        ring(pos, 0.096, 0.009, gold, n=36)
        add(
            [
                Vector(pos) + Vector((0.092 * cos(i * pi / 14), 0.092 * sin(i * pi / 14), 0))
                for i in range(28)
            ],
            [tuple(range(28))],
            pane,
        )
        ring(pos, 0.078, 0.003, ivory, n=12, angle=0.691, span=1.053)
        tube(
            [
                (x + sign * 0.212, y, z + 0.027),
                (x + sign * 0.161, y + 0.041, z + 0.01),
                (x - sign * 0.085, y + 0.064, z + 0.009),
                (x - sign * 0.124, y + 0.039, z + 0.01),
            ],
            0.008,
            bronze,
        )
    ring((x, y, z + 0.025), 0.023, 0.007, brass, n=12, angle=0, span=pi)


def mending(x, y, z):
    # One loose red thread leads back to an unfinished gathering.
    folio((x, y, z + 0.025), 0.614, rot(z=0.194))
    for dx, dy, m in [(0.57, -0.145, vermilion), (0.806, 0.233, teal), (0.498, 0.296, ivory)]:
        for h, r, w, v in [(0.016, 0.124, 0.029, oak), (0.156, 0.093, 0.253, m), (0.297, 0.122, 0.034, oak)]:
            cone((x + dx, y + dy, z + h), r, w, v, n=28)
        for j in range(5):
            ring((x + dx, y + dy, z + 0.057 + j * 0.047), 0.093, 0.003, gold)
    tube(
        [
            (x + 0.57, y - 0.237, z + 0.079),
            (x + 0.559, y - 0.287, z + 0.011),
            (x + 0.52, y - 0.356, z + 0.009),
            (x + 0.411, y - 0.389, z + 0.009),
            (x + 0.189, y - 0.409, z + 0.01),
            (x - 0.067, y - 0.411, z + 0.017),
            (x - 0.173, y - 0.526, z + 0.01),
            (x - 0.161, y - 0.566, z - 0.151),
            (x - 0.181, y - 0.56, z - 0.197),
        ],
        0.01,
        vermilion,
    )


# Personal worktables flank the stacks. Leave the open runner clear from
# the landing pad to the splayed arch on the port side.
for side in (-1, 1):
    x, y = side * 2.913, 1.886
    for sx in (-1, 1):
        for sy in (-1, 1):
            leg = x + sx * 0.726, y + sy * 0.322
            # Seat the foot on the planking. Leave the larger upper collar
            # below the apron, clear of the taper and the drawer frame.
            cone((*leg, 0.398), 0.049, 0.796, case, n=10, top=0.104)
            cone((*leg, 0.023), 0.083, 0.046, brass, n=10)
            cone((*leg, 0.526), 0.103, 0.046, brass, n=10)
    box((x, y, 0.685), (1.654, 0.827, 0.235), case, 0.024)
    box((x, y, 0.794), (1.807, 0.984, 0.044), brass, 0.013)
    box((x, y, 0.842), (1.842, 1.006, 0.071), oak, 0.018)
    box((x, y, 0.883), (1.765, 0.937, 0.012), velvet if side < 0 else rug, 0.006)
    for j in (-1, 1):
        box((x + j * 0.407, y - 0.422, 0.683), (0.748, 0.03, 0.161), oak, 0.009)
        box((x + j * 0.407, y - 0.443, 0.683), (0.171, 0.017, 0.087), brass, 0.007)
        orb((x + j * 0.407, y - 0.47, 0.683), 0.031, bronze)
    lamp((x, y - 0.76, 1.722), (1, 0.581, 0.224), 12, 0.76, (x, y, 0.89))
    if side < 0:
        # A freshly cut thread trails over the edge of Kit’s last gathering.
        readers_glasses(x + 0.664, y - 0.215, books(x + 0.631, y - 0.187, 0.89, 2, 0.685))
        mending(x - 0.397, y - 0.008, 0.89)
    else:
        # One letter stayed aboard, folded under a brass sighting compass.
        pen = rot(z=0.28)
        center = Vector((x - 0.224, y - 0.027, 0.895))
        box(center, (1.02, 0.68, 0.009), parchment, 0.003, pen)
        for i in range(9):
            v = center + pen @ Vector((-0.09, -0.219 + i * 0.057, 0.009))
            box(v, (U(0.46, 0.68), 0.012, 0.005), letter, 0, pen)
        for i, m in enumerate((vermilion, gold)):
            cone((x + 0.133, y - 0.102, 0.908 + i * 0.007), 0.09 - i * 0.047, 0.008, m, n=16)
        for z, radius, m in [(0.926, 0.219, brass), (0.954, 0.187, ink)]:
            cone((x - 0.374, y - 0.048, z), radius, 0.047, m)
        ring((x - 0.374, y - 0.048, 0.976), 0.19, 0.01, gold)
        star((x - 0.374, y - 0.048, 0.98), 0.166, ivory, tilt=0.51)
        ring((x - 0.224, y + 0.097, 0.976), 0.054, 0.011, brass)
        books(x + 0.544, y - 0.149, 0.89, 3, 0.951)
        desk_lamp(x + 0.593, y + 0.251, 0.89, 0.656)


def archway():
    # Align the vestibule with the third window bay on the port side.
    # Its ribs, sill and two rails lead the eye out to the glass passage.
    turn = rot(z=rad(window_bays[2][1]))
    base = passage_center + turn @ Vector((0, -5.116, 0))

    def point(x, y, z):
        return base + turn @ Vector((x, y, z))

    def arch(radius, offset, width, mat):
        top = [
            point(radius * cos(a), offset, 1.412 + radius * sin(a)) for a in (pi * i / 52 for i in range(53))
        ]
        tube([point(radius, offset, 0.025), *top, point(-radius, offset, 0.025)], width, mat)

    # Continue the glazing over the hatch, leaving a real opening in the hull.
    for side in (-1, 1):
        box(point(1.282 * side, 5.08, 1.35), (0.484, 0.256, 2.7), metal, 0.026, turn)
        box(point(1.351 * side, 4.947, 1.295), (0.055, 0.04, 2.54), brass, 0.014, turn)
        box(point(1.482 * side, 5.032, 5.262), (0.112, 0.17, 6.613), metal, 0.02, turn)
    box(point(0, 5.088, 2.741), (3.05, 0.3, 0.36), metal, 0.023, turn)
    box(point(0, 4.924, 2.796), (3.05, 0.13, 0.075), brass, 0.012, turn)
    box(point(0, 4.944, 2.858), (3.05, 0.09, 0.021), sea, 0.006, turn)
    add(
        [point(x, 5.114, z) for x, z in [(-1.53, 2.88), (1.53, 2.88), (1.53, 8.36), (-1.53, 8.36)]],
        [(0, 1, 2, 3)],
        pane,
    )
    for offset in (0.0, 1.0, 2.0, 3.0, 4.0, 5.0):
        arch(1.023, offset, 0.126, metal)
        for dy in (-0.1, 0.1):
            arch(1.064, offset + dy, 0.034, brass)
            arch(0.962, offset + dy, 0.025, sea)
        for side in (-1, 1):
            for z, h, width, mat in [
                (0.24, 0.47, 0.362, bronze),
                (0.518, 0.11, 0.323, brass),
                (1.41, 0.058, 0.378, gold),
            ]:
                box(point(side * 1.028, offset, z), (width, width, h), mat, 0.024, turn)
    prev_x, prev_z = 1.036, 1.412
    for index in range(33):
        a = pi * index / 32
        x, z = 1.036 * cos(a), 1.412 + 1.036 * sin(a)
        if index:
            add(
                [
                    point(prev_x, 0.036, prev_z),
                    point(x, 0.036, z),
                    point(x, 5.087, z),
                    point(prev_x, 5.087, prev_z),
                ],
                [(0, 1, 2, 3)],
                crystal,
            )
        if index % 8 == 0:
            tube([point(x, 0, z), point(x, 5.12, z)], 0.033, brass)
        prev_x, prev_z = x, z
    for side in (-1, 1):
        tube([point(side, 0, 0.762), point(side, 5.12, 0.762)], 0.042, brass)
        box(point(side * 1.009, 2.555, 0.32), (0.114, 5.08, 0.568), slate, 0.021, turn)
        box(point(side * 0.954, 2.555, 0.115), (0.043, 5.08, 0.041), sea, 0.012, turn)
        box(point(side * 1.011, 2.555, 1.019), (0.012, 5.08, 0.865), crystal, 0.005, turn)
    # A gilt book under a shared star marks the way to the lending dome.
    sign = turn @ front
    center = point(0, -0.08, 2.441)
    cone(center, 0.318, 0.108, teal, sign, 48)
    ring(center, 0.322, 0.042, gold, sign)
    star(point(0, -0.15, 2.565), 0.116, honey, sign)
    for side in (-1, 1):
        coords = [
            point(side * x, -0.145, z)
            for x, z in [(0, 2.397), (0.09, 2.467), (0.207, 2.48), (0.207, 2.309), (0.115, 2.306), (0, 2.254)]
        ]
        add(coords, [tuple(range(6))], ivory)
        tube(coords, 0.01, gold, True)
    for radius, mat in [(1.11, brass), (0.955, ink)]:
        box(point(0, 2.485, 0.016 if mat == brass else 0.035), (radius * 2, 5.348, 0.026), mat, 0.01, turn)
    for k in range(22):
        box(point(0, k * 0.238, 0.049), (1.74, 0.028, 0.006), teal if k % 3 else sea, 0, turn)
    for j in range(3):
        d = -0.54 - j * 0.195
        tube([point(t, d - abs(t) * 0.676, 0.016) for t in (-0.236, 0, 0.236)], 0.019, honey)
    lamp(point(0, -1.349, 2.929), (1.0, 0.594, 0.269), 19, 0.35, point(0, 0.0, 2.4))
    lamp(point(0, 0.64, 1.674), (0.154, 0.935, 1.0), 45, 0.752, point(0, -0.416, 0.021))


archway()


def boarding_rail():
    # A low balustrade with twin beacon lamps marks the blind side of the pad.
    angle, span = -0.24, 2.395
    for z, r, m in [(0.237, 0.044, brass), (0.661, 0.04, bronze), (0.699, 0.017, sea), (0.743, 0.033, brass)]:
        ring((px, py, z), 1.964, r, m, angle=angle, span=span)
    for j in range(10):
        a = angle + j * span / 9
        x, y = px + 1.964 * cos(a), py + 1.964 * sin(a)
        end = j in (0, 9)
        cone((x, y, 0.375), 0.087 if end else 0.031, 0.75, metal, n=16)
        for h, size in [(0.094, 0.153), (0.237, 0.127), (0.69, 0.11), (0.769, 0.109)]:
            cone((x, y, h), size if end else size * 0.488, 0.071, brass, n=16)
        if end:
            orb((x, y, 0.969), 0.118, sea, 1.577)
            ring((x, y, 0.969), 0.129, 0.012, brass)
            cone((x, y, 1.154), 0.087, 0.063, gold, top=0.043)
            lamp((x, y - 0.141, 1.008), (0.114, 0.92, 1), 7, 0.204)


boarding_rail()


# Reading ledges continue around the turn of the hull, outside the
# walking area and just visible at the bottom corners of the frame.
for side in (-1, 1):
    x, y = side * 6.792, -6.276
    box((x, y, 0.52), (4.395, 1.322, 1.037), case, 0.062)
    box((x, y, 1.051), (4.502, 1.374, 0.073), brass, 0.022)
    box((x, y, 1.126), (4.61, 1.45, 0.108), oak, 0.029)
    box((x, y, 1.187), (4.402, 1.289, 0.021), rug, 0.007)
    desk_lamp(x - 1.783 * side, y + 0.15, 1.2, 1.032)
    pot(x + 0.759 * side, y - 0.217, 1.201, 1.173, metal)
    books(x - side, y - 0.17, 1.201, 3, 1.045)
    folio((x + 0.068, y + 0.03, 1.251), 0.813, rot(z=side * 0.183))


# The end wall of the film's bind() set, scaled into deck metres. Each tier
# has the same three bays and 2.36-unit pitch. The bottom centre is a working
# press with 7 × 3 sockets. Its middle volume is Hope's landing mark.
unit = 0.307
face = 2.53
shelf = face + 0.014
slots = []


def gallery_point(x, y, z):
    return (x * unit, face + y * unit, z * unit)


def timber(x, y, z, w, d, h, mat, bevel=0.028, tilt=0):
    box(gallery_point(x, y, z), (w * unit, d * unit, h * unit), mat, bevel * unit, rot(y=tilt))


def spindle(x, y, z, r, h, mat, top=None):
    cone(
        gallery_point(x, y, z + h / 2),
        r * unit,
        h * unit,
        mat,
        n=24,
        bevel=0.003,
        top=None if top is None else top * unit,
    )


def rail(a, b, r, mat):
    tube([gallery_point(*a), gallery_point(*b)], r * unit, mat)


def bookcase(cx, base, seed, working=False):
    # Match the distribution, gilt raised bands, title plates and inset
    # diamonds from the trailer, without animating the film's dolly shot.
    gen = random.Random(seed)
    uniform, pick = gen.uniform, gen.choice
    timber(cx, 1.97, base + 3.57, 6.6, 0.14, 7.39, shade)
    for side in (-1, 1):
        timber(cx + side * 3.32, 0.91, base + 3.55, 0.24, 2.15, 7.4, case)
    for row in range(4):
        z = base + row * 2.36
        if row or base == 2.36:
            timber(cx, 0.92, z - 0.114, 6.55, 2.09, 0.228, oak, 0.043)
            timber(cx, -0.144, z - 0.122, 6.51, 0.039, 0.042, gold, 0.009)
        if row == 3:
            continue
        if working:
            # Soft blue velvet at the back of the vacant slots, with seven
            # catches per shelf. Keep the bindings clear of the balcony shadow.
            timber(0, 0.66, z + 1.01, 4.38, 0.11, 2.04, ink)
            for index in (-3, -2, 2, 3, 0, -1, 1) if row == 0 else (0, -1, 1, -2, 2, -3, 3):
                x = index * 0.618
                slots.append((x * unit, z * unit))
                timber(x, 0.58, z + 0.98, 0.569, 0.065, 1.84, metal)
                timber(x, 0.535, z + 0.98, 0.514, 0.041, 1.765, ink, 0.017)
                star(gallery_point(x, 0.501, z + 0.96), 0.047, brass, front, 0.37)
                for side in (-1, 1):
                    timber(x + side * 0.278, 0.236, z + 0.053, 0.037, 0.68, 0.107, brass, 0.012)

        if not working and stage < 2 and ((cx > 0 and row == 1) or (cx < 0 and row == 2 and stage == 0)):
            for k in range(4):
                for h in range(2):
                    x = cx + (k - 1.5) * 1.48
                    zz = z + 0.48 + h * 0.976
                    timber(x, 0.91, zz, 1.449, 1.68, 0.944, oak, 0.046)
                    timber(x, 0.031, zz, 1.284, 0.079, 0.721, case, 0.027)
                    timber(x, -0.027, zz, 0.72, 0.042, 0.277, brass)
                    timber(x, -0.058, zz, 0.601, 0.019, 0.176, parchment)
                    hoop(x, -0.094, zz - 0.226, 0.115, 0.03, brass)
            continue
        for side in (-1, 1):
            x = 2.2 if working else 0.013
            while x < (1.59 if not working and stage == 0 and row == 0 and side < 0 else 2.97):
                width = min(uniform(0.22, 0.49), 3.1 - x)
                h = uniform(1.47, 2.05)
                u = cx + side * (x + width / 2)
                depth, y = uniform(1.17, 1.64), uniform(0.04, 0.33)
                mat = pick(leather)
                timber(u, y + depth / 2, z + h / 2, width, depth, h, mat, 0.036)
                timber(
                    u, y + depth / 2 + 0.025, z + h - 0.017, width - 0.054, depth - 0.16, 0.025, parchment, 0
                )
                for ht in (0.087, 0.152, 0.765, 0.907):
                    if gen.random() > 0.14:
                        timber(
                            u,
                            y - 0.009,
                            z + ht * h,
                            width - 0.027,
                            0.032,
                            uniform(0.018, 0.059),
                            pick([gold, brass]),
                            0.008,
                        )
                if gen.random() < 0.73:
                    timber(u, y - 0.016, z + 0.59 * h, width * 0.82, 0.026, 0.36, brass, 0.009)
                    timber(
                        u, y - 0.035, z + 0.59 * h, width * 0.72, 0.023, 0.31, pick([ink, mat, shade]), 0.009
                    )
                    for hz in (-1, 0, 1):
                        timber(
                            u,
                            y - 0.054,
                            z + 0.59 * h + 0.061 * hz,
                            width * uniform(0.29, 0.58),
                            0.016,
                            0.013,
                            gold,
                            0,
                        )
                if working and row == 0:
                    timber(u, y - 0.04, z + 0.31 * h, 0.123, 0.035, 0.123, gold, 0.012, pi / 4)
                x += width + 0.025


# A fixed counter and press, surrounded by removable gallery structures.
def col(x, y, bottom, top, wide=1):
    spindle(x, y, bottom, 0.33 * wide, top - bottom, case, 0.303 * wide)
    for z, r, m, h in (
        (bottom, 0.58, brass, 0.21),
        (bottom + 0.21, 0.46, oak, 0.3),
        (bottom + 0.52, 0.442, gold, 0.087),
        (bottom + 0.72, 0.381, bronze, 0.135),
        (top - 0.61, 0.397, brass, 0.19),
        (top - 0.4, 0.47, oak, 0.207),
        (top - 0.21, 0.55, gold, 0.209),
    ):
        spindle(x, y, z, r * wide, h, m)
    for j in range(7):
        a = j * pi / 6
        rail(
            (x + 0.33 * cos(a) * wide, y - 0.33 * sin(a) * wide, bottom + 0.88),
            (x + 0.307 * cos(a) * wide, y - 0.307 * sin(a) * wide, top - 0.62),
            0.018,
            brass,
        )


def cornice(x, y, z, width, depth=2):
    for dz, b, t, m in [
        (-0.224, 0, 0.28, case),
        (-0.07, 0.18, 0.083, brass),
        (0.066, 0.31, 0.15, oak),
        (0.182, 0.37, 0.081, gold),
        (0.281, 0.54, 0.16, metal),
    ]:
        timber(x, y, z + dz, width + b, depth + b, t, m)


def gallery_rail(a, b, y=-1.32, z=9.63):
    for h, r, m in ((0, 0.098, brass), (0.49, 0.033, gold), (1.21, 0.072, gold)):
        rail((a, y, z + h), (b, y, z + h), r, m)
    n = round((b - a) / 0.97)
    for i in range(n + 1):
        x = a + (b - a) * i / n
        spindle(x, y, z, 0.051, 1.21, brass)
        spindle(x, y, z + 1.21, 0.094, 0.147, gold)
        if i < n:
            ring(
                gallery_point(x + (b - a) / n * 0.5, y, z + 0.8),
                0.297 * unit,
                0.022 * unit,
                brass,
                front,
                n=24,
            )


def hoop(x, y, z, r, s, mat, a0=0, a1=tau):
    ring(gallery_point(x, y, z), r * unit, s * unit, mat, front, 96, a0, a1 - a0)


def nave(x, y, z, w, h, s, mat):
    tube(
        [gallery_point(x + w * cos(a * pi / 64), y, z + h * sin(a * pi / 64)) for a in range(65)],
        s * unit,
        mat,
    )


def lampion(x, y, z, reach, scale):
    spindle(x, y, z + 0.5 * scale, 0.037, reach - z - 0.5 * scale, brass)
    spindle(x, y, z - 0.57 * scale, 0.32 * scale, 1.14 * scale, lemon)
    for k in (-1, 1):
        spindle(x, y, z + k * 0.55 * scale - 0.082 * scale, 0.397 * scale, 0.164 * scale, brass)
    spindle(x, y, z + 0.62 * scale, 0.388 * scale, 0.34 * scale, metal, 0.104 * scale)
    for j in range(8):
        a = j * pi / 4
        spindle(
            x + 0.33 * scale * cos(a),
            y + 0.33 * scale * sin(a),
            z - 0.55 * scale,
            0.021 * scale,
            1.11 * scale,
            bronze,
        )
    orb(gallery_point(x, y, z - 0.78 * scale), 0.147 * scale * unit, gold)
    lamp(gallery_point(x, y, z), (1, 0.409, 0.104), 14 * scale * scale, 0.16 * scale)


def ladder(x, y=-1.29):
    for side in (-1, 1):
        dx = x + 0.58 * side
        rail((dx, y - 1.74, 0.195), (dx, y, 9.59), 0.102, brass)
        for h, t in ((0.21, y - 1.74), (9.54, y)):
            for radius, width, mat in ((0.214, 0.18, ink), (0.158, 0.2, brass)):
                cone(gallery_point(dx, t, h), radius * unit, width * unit, mat, rot(y=pi / 2), n=24)
    for j in range(15):
        z = 0.517 + j * 0.59
        yy = y - 1.74 + (z - 0.195) * 1.74 / 9.395
        timber(x, yy, z, 1.17, 0.37, 0.118, oak, 0.026)
        timber(x, yy - 0.197, z, 1.173, 0.035, 0.068, brass)
    for dx in (x - 0.58, x + 0.58):
        rail((dx, y, 9.48), (dx, y, 10.19), 0.072, brass)
        orb(gallery_point(dx, y, 10.22), 0.049, gold)


def stack(x, z, rows, width, seed):
    gen = random.Random(seed)
    timber(x, 1, z + rows * 0.976, width, 0.09, rows * 1.978, shade)
    for side in [-1, 1]:
        timber(x + (width - 0.166) * 0.5 * side, 0.33, z + rows * 0.978, 0.17, 1.92, rows * 1.978, oak)
    for row in range(rows + 1):
        dz = z + row * 1.96
        timber(x, 0.3, dz - 0.095, width, 1.87, 0.19, oak)
        timber(x, -0.647, dz - 0.071, width, 0.038, 0.047, brass)
        if row == rows:
            continue
        u = -0.5 * width + 0.18
        while u < 0.5 * width - 0.51:
            bw = min(gen.uniform(0.18, 0.43), 0.5 * width - u - 0.19)
            bh = gen.uniform(1.22, 1.73)
            bx = x + u + bw * 0.5
            by = gen.uniform(-0.534, -0.237)
            mat = gen.choice(leather)
            timber(bx, by + 0.65, dz + bh * 0.5, bw, 1.3, bh, mat)
            for h in (0.133, 0.7, 0.887):
                timber(
                    bx,
                    by - 0.01,
                    dz + h * bh,
                    bw - 0.025,
                    0.031,
                    gen.uniform(0.023, 0.047),
                    gen.choice([gold, brass]),
                )
            u += bw + 0.017


# The Meridian opens out like the leaves of a book. The perch is always
# present. The bronze dial is fitted around it when the clock is restored.
def trillium(x, y, z, r, mat):
    for j in range(5):
        a = j * tau / 5
        orb((x + 0.63 * r * cos(a), y + 0.25 * r * sin(a), z + 0.63 * r * sin(a)), 0.48 * r, mat, n=8)
    orb((x, y - 0.34 * r, z), r * 0.33, honey, n=8)


def vine(x, y, z, length, phase, flower):
    g = random.Random(phase)
    steps = int(length * 9)

    def tendril(t):
        return gallery_point(x + 0.23 * sin(t * 4 + phase), y - 0.15 * cos(phase + 5 * t), z - t)

    tube([tendril(i * length / steps) for i in range(steps + 1)], 0.011, leaf[1])
    for i in range(1, steps, 2):
        pos = Vector(tendril(i * length / steps))
        if flower and i % 6 == 3:
            trillium(*pos, 0.068, flower)
        else:
            a = phase + i * 1.75
            d = Vector((cos(a), sin(a), -0.7))
            w = Vector((-sin(a), cos(a), 0))
            size = g.uniform(0.085, 0.18)
            tip = pos + d * size - zaxis * 0.053
            mid = (pos + tip) * 0.5 + zaxis * 0.056
            m = g.choice(leaf)
            for sign in (-1, 1):
                add([pos, mid, tip, mid + w * sign * size * 0.45 - zaxis * 0.019], [(0, 1, 3), (1, 2, 3)], m)
    sprig(*tendril(length - 0.1), 0.199, 5)


def books_of_hours():
    # A twelve-petal leaded rose. Each piece of enamel and the separate
    # repoussé stops sit on the night side of the clock's brass mullions.
    azure = material("Cobalt ground", "144879", 0.16, 0.21, 0.78, (17, 8, 23))
    glazes = [
        material("Plique-à-jour " + color, color, 0.034, 0.63, 1.23, (24, 21, 24))
        for color in ["d32329", "ffaa2d", "007989", "123073", "177085", "701022"]
    ]

    # Transmitted sunlight through the thin enamel. The lead and brass
    # fillets remain opaque, even when a coloured pane is backlit.
    for pane, color in zip(
        [azure, *glazes], ["99c0ff", "ff4b27", "ffbb31", "22d1ea", "707cf2", "19d5cd", "f62451"]
    ):
        nodes = pane.node_tree.nodes
        links = pane.node_tree.links
        path = nodes.new("ShaderNodeLightPath")
        pigment = nodes.new("ShaderNodeBsdfTransparent")
        pigment.inputs["Color"].default_value = tint(color)
        choice = nodes.new("ShaderNodeMixShader")
        links.new(path.outputs["Is Shadow Ray"], choice.inputs[0])
        links.new(nodes.get("Principled BSDF").outputs[0], choice.inputs[1])
        links.new(pigment.outputs[0], choice.inputs[2])
        links.new(choice.outputs[0], nodes.get("Material Output").inputs["Surface"])

    def facet(points, m, radius=0.026):
        vertices = [gallery_point(x, 0.28, z + 13.73) for x, z in points]
        add(vertices, [tuple(range(len(vertices)))], m)
        tube(vertices, radius * unit, ink, True)

    for j in range(12):

        def radial(angle, r):
            a = (j + angle) * pi / 6
            return r * cos(a), r * sin(a)

        for sign in [-1, 1]:
            for p, q, k in [(1.45, 1.94, 2), (1.94, 2.63, 3), (2.63, 3.05, 4), (3.05, 3.46, 5)]:
                facet(
                    [radial(0, p), radial(sign * 0.5, p), radial(sign * 0.5, q), radial(0, q)],
                    glazes[k] if j % 3 or k != 3 else azure,
                )
            petals = [
                radial(a * sign, r)
                for a, r in [(0, 1.49), (0.26, 1.92), (0.31, 2.28), (0.22, 2.44), (0, 2.63)]
            ]
            verts = [gallery_point(x, 0.207, z + 13.73) for x, z in petals]
            add(verts, [(0, 1, 2, 3, 4)], glazes[(j + int(sign > 0)) % 2])
            tube(verts, 0.008, gold, True)
        x, z = radial(0.5, 2.945)
        star(gallery_point(x, 0.125, z + 13.73), 0.079, honey, front, 0.37)
        xx, hh = radial(0, 3.24)
        hoop(xx, 0.134, hh + 13.73, 0.172, 0.039, gold)
        orb(gallery_point(xx, 0.133, hh + 13.73), 0.033, sea, n=12)
        xx, hh = radial(0.5, 2.148)
        hoop(xx, 0.11, hh + 13.73, 0.262, 0.046, gold)
        orb(gallery_point(xx, 0.13, hh + 13.73), 0.054, glazes[4], n=12)
        for fraction in (0.2, 0.5, 0.8):
            x, z = radial(fraction, 3.259)
            star(gallery_point(x, 0.114, z + 13.73), 0.039, gold, front, 0.46)
    for radius, b, mat in [
        (3.759, 0.063, gold),
        (3.57, 0.135, metal),
        (3.48, 0.063, brass),
        (3.06, 0.06, brass),
        (2.66, 0.041, gold),
        (1.49, 0.073, brass),
    ]:
        hoop(0, 0.15, 13.73, radius, b, mat)


def free_clock():
    for k, b, mat in [
        (3.55, 0.12, metal),
        (3.46, 0.058, gold),
        (3.14, 0.043, brass),
        (2.88, 0.067, brass),
        (2.75, 0.019, honey),
        (1.49, 0.043, gold),
    ]:
        hoop(0, 0.15, 13.73, k, b, mat)
    for j in range(60):
        a = j * tau / 60

        def spoke(r):
            return (r * cos(a), 0.15, 13.73 + r * sin(a))

        rail(spoke(3.14), spoke(3.02 if j % 5 else 2.88), 0.026, gold)
        if not j % 5:
            rail(spoke(2.75), spoke(1.49), 0.038, brass)
            star(gallery_point(*spoke(3.31)), unit * 0.146, gold, front, 0.5)
            dx, depth, h = spoke(2.12)
            hoop(dx, depth, h, 0.54, 0.036, gold)
            hoop(dx, depth, h, 0.456, 0.017, brass)
    for i in (-1, 1):
        rail((i * 3.99, -0.87, 13.73), (i * 3.55, 0.15, 13.73), 0.142, brass)


# The three lower bays are the same height as the press in the film.
for column in (-1, 0, 1):
    bookcase(column * 6.66, 2.36, (13, 836, 12)[column + 1], column == 0)
timber(0, 0.83, 1.06, 20.25, 2.5, 2.12, shade)
timber(0, 0.91, 2.04, 20, 2.1, 0.23, oak)
for x in range(-9, 10):
    timber(x, -0.46, 1.08, 0.91, 0.12, 1.71, case, 0.052)
    timber(x, -0.53, 1.13, 0.71, 0.08, 1.37, shade)
    timber(x, -0.59, 1.16, 0.26, 0.06, 0.26, brass, 0.02, pi / 4)
for side in [-1, 1]:
    for x in [3.34, 9.81]:
        col(x * side, -0.39, 0, 9.31)
    lamp((side * 1.49, 0.2, 4.15), (0.67, 0.82, 1), 44, 2.3, (side * 1.64, 2.48, 3.85))
lamp((0, 0.92, 2.26), (1, 0.67, 0.38), 47, 1.65, (0, 2.49, 1.76))
cornice(0, 0.1, 9.33, 20.51, 2.58)

# A gimballed seat for the mechanical wren. Its feet turn on a cross-pin.
for s in [-1, 1]:
    rail((s * 1.61, 0.16, 9.65), (s * 0.59, 0.16, 12.26), 0.082, brass)
    spindle(s * 1.61, 0.16, 9.63, 0.27, 0.153, gold, 0.18)
    rail((s * 0.61, 0.16, 12.23), (s * 0.43, 0.03, 12.304), 0.081, brass)
for z, r1, r2, m, d in (
    (9.66, 0.765, 0.654, oak, 0.218),
    (9.884, 0.75, 0.75, gold, 0.13),
    (10.014, 0.56, 0.14, brass, 1.85),
    (11.855, 0.19, 0.452, gold, 0.28),
    (12.13, 0.528, 0.528, metal, 0.17),
):
    spindle(0, 0.03, z, r1, d, m, r2)
for radius, b, mat in [(1.53, 0.083, metal), (1.465, 0.048, gold), (1.382, 0.024, brass)]:
    hoop(0, 0.015, 13.73, radius, b, mat)
cone(gallery_point(0, 0.089, 13.73), 1.422 * unit, 0.019, ink, front, n=80)
rail((-0.66, -0.27, 12.686), (0.66, -0.27, 12.686), 0.088, gold)
for x in (-0.58, 0.58):
    rail((x, -0.27, 12.686), (x, 0.033, 12.41), 0.069, brass)
    orb(gallery_point(x, -0.27, 12.686), 0.032, brass)
print("Pin at", screen(*gallery_point(0, -0.27, 12.686)), flush=True)

if stage < 2:
    timber(0, -0.6, 27.19, 20.24, 0.33, 0.263, metal)
    # Even a dormant ship has a horizon. Leave the span clear of mullions.
    for b, z, m in [(0.26, 13.33, metal), (0.092, 13.09, gold), (0.069, 12.79, brass), (0.049, 13.59, gold)]:
        nave(0, -0.6, z, 9.87, 6.32, b, m)
    for side in (-1, 1):
        col(side * 9.8, -0.34, 9.6, 27.19)
        for j in range(11):
            a = 0.22 + j * 0.105
            x = side * 9.87 * cos(a)
            z = 13.09 + 6.32 * sin(a)
            if j in ((2, 6, 10) if stage else (4,)):
                lampion(
                    x,
                    -0.65,
                    z - (3.48 if j > 5 else 3.15),
                    z,
                    1.34 if not stage else (1.19 if j == 2 else 0.91),
                )
            if stage == 1 and j < 8:
                sprig(*gallery_point(x, -0.56, z), 0.63, 9)
            if stage == 1 and j in (1, 4):
                vine(x, -0.81, z, 2.86 if j == 1 else 1.64, j + 13 * side, ivory)
        for a in [0.19, 0.43, 0.67, 0.91]:
            dz = 13.09 + 6.32 * sin(a)
            rail(
                (side * 9.87 * cos(a), -0.6, dz),
                (side * (9.87 * cos(a) - 0.488 * (27.19 - dz)), -0.6, 27.19),
                0.051,
                brass,
            )
        if stage == 1:
            timber(side * 5.01, 0.09, 9.95, 8.11, 1.42, 0.566, teal)
            for k in range(8):
                x = (1.44 + 1.027 * k) * side
                sprig(*gallery_point(x, 0.07, 10.21), 0.682 + 0.056 * k, 15)
                if k in ([0, 2, 5, 6, 7] if side < 0 else [1, 4, 5, 7]):
                    pos = (x + side * 0.075, -0.329, 11.24 + 0.059 * k + 0.23 * sin(2.77 * k))
                    rail((x, 0.07, 10.19), pos, 0.035, leaf[1])
                    trillium(
                        *gallery_point(*pos), 0.067 + 0.025 * (k % 3), vermilion if (k + side) % 3 else ivory
                    )
            for k in [2, 5, 7] if side < 0 else [2, 6, 7]:
                center = (k + 1.63) * side
                rail(
                    (center, -0.22, 10.25), (center + 0.23 * sin(k + side * 25), -1.69, 10.75), 0.038, leaf[1]
                )
                vine(center, -1.55, 10.75, 1.26 + k * 0.15, k + side * 25, vermilion)
else:
    # Two high stacks flank a pierced brass clock. A later generation
    # of binders fits the clock with illuminated stained glass.
    if stage == 2:
        free_clock()
    else:
        books_of_hours()
    for b, z, m in [(0.141, 9.63, oak), (0.057, 9.79, gold), (0.063, 9.96, brass)]:
        nave(0, -1.45, z, 3.94, 8.58, b, m)
    for r, s, m in [(0.194, 0, brass), (0.08, 0.18, oak), (0.04, 0.35, gold)]:
        nave(0, -1.45, 19.74 + s, 10.06, 5.12, r, m)
    for side in (-1, 1):
        stack(6.88 * side, 9.67, 5, 5.93, 114 + side)
        for x in (3.97, 9.91):
            col(x * side, -0.94, 9.68, 19.63)
        cornice(6.91 * side, 0.11, 19.58, 6.22)
        lampion(6.62 * side, -1.49, 13.09, 19.55, 1.51)
        for i in (0, 1):
            x = side * (8.56 + i * 0.51)
            sprig(*gallery_point(x, -1.12, 10.13), 0.755, 12)
            rail(
                (x, -1.12, 10.07),
                (x + 0.23 * sin(35 + side * i), -1.53 - 0.15 * cos(35 + side * i), 10.67),
                0.034,
                leaf[1],
            )
            vine(x, -1.53, 10.67, 2.41 - i * 0.84, 35 + side * i, ivory)
        timber(side * 8.74, -1.12, 9.923, 1.35, 0.62, 0.373, teal)
        if stage >= 3:
            # The two lamp chains fasten to an arched walnut canopy.
            for i in range(11):
                theta = (i + 1) * pi / 12
                x, z = side * 6.94 + 2.966 * cos(theta), 13.51 + 4.35 * sin(theta)
                star(gallery_point(x, -1.51, z), 0.05, gold, front, 0.35, theta)
            for b, z, m in [(0.166, 13.51, metal), (0.078, 13.29, gold), (0.039, 13.01, brass)]:
                nave(side * 6.94, -1.32, z, 2.97, 4.35, b, m)
            # Fan vaults, held up by the outer frames of the observatory.
            for b, z, m in [(0.193, 14.04, case), (0.086, 13.82, brass), (0.041, 13.52, gold)]:
                nave(side * 14.98, -0.87, z, 5.06, 5.88, b, m)
            rail((side * 20.04, -0.87, 14.04), (side * 22.27, -1.08, 13.69), 0.193, case)
            for j in range(1, 6):
                a = j * pi / 13
                dx = (14.98 - 5.06 * cos(a)) * side
                h = 13.57 + 5.88 * sin(a)
                rail((dx, -0.87, h), (side * 9.89, -0.87, 13.58), 0.041, brass)
                if j == 3:
                    lampion(dx, -0.87, h - 4.17, h, 0.898)
            lamp((side * 1.685, 0.98, 4.734), (1, 0.489, 0.13), 16, 0.517, (side * 1.74, 2.39, 4.333))
    lamp((0, 1.317, 4.22), (0.937, 0.63, 0.314), 3.8, 1.11, (0, 2.39, 4.16))
if stage == 3:
    # Crown moulding and fanlights above the rose, for tall displays.
    for j in range(-6, 7):
        x = j * 0.556
        low = 9.86 + 8.54 * sqrt(1 - (x / 3.94) ** 2)
        high = 19.74 + 5.12 * sqrt(1 - (x / 10.06) ** 2)
        rail((x, -1.45, low), (x, -1.45, high), 0.067, brass)
        star(gallery_point(x, -1.546, low + 0.619), 0.066, honey, front, 0.44)
    for side in (-1, 1):
        for dx in (-1, 1):
            rail((side * 3.74, 0.15, 13.73 + dx * 0.6), (side * 4.022, -0.85, 13.73 + dx * 0.6), 0.079, brass)
    cornice(0, 0.126, 19.58, 7.614, 2.233)
    gallery_rail(-10, 10, -1.29, 19.86)
    for side in [-1, 1]:
        lamp((2.07 * side, 1.5, 6.58), (1, 0.32, 0.086), 34, 0.38, (2.058 * side, 2.531, 5.795))
# Kit points to the ladder on the first visit, before the garden grows.
gallery_rail(-10, 4.16)
gallery_rail(6.16, 10)
rail((-10, -1.57, 9.48), (10, -1.57, 9.48), 0.071, brass)
ladder(5.16, -1.59)


def place_book(x, z, j):
    # The bindings sit just forward of the slot backs. Size the bands so
    # the compass on the first teal spine still reads at actual play scale.
    center = z + 0.281
    coat = [leather[0], teal, leather[2], leather[5], slate, leather[9]][j % 6]
    box((x, shelf + 0.077, center), (0.154, 0.151, 0.56), coat, 0.017)
    cone((x, shelf, center), 0.077, 0.56, coat, n=24)
    for dy in (-0.25, -0.218, -0.126, 0.126, 0.218, 0.25):
        cone((x, shelf, center + dy), 0.081, 0.013, brass if abs(dy) == 0.25 else gold, n=24, bevel=0.003)
    for side in (-1, 1):
        box((x, shelf - 0.076, center + side * 0.179), (0.072, 0.016, 0.056), brass, 0.005)
        box(
            (x, shelf - 0.09, center + side * 0.179),
            (0.035, 0.009, 0.035),
            sea if j == 1 else gold,
            0.004,
            rot(y=pi / 4),
        )
    point = (x, shelf - 0.081, center)
    if j % 6 == 1:
        star(point, 0.084, ivory, front, 0.34)
        orb((x, shelf - 0.085, center), 0.018, sea, n=10)
    elif j % 3 == 0:
        ring(point, 0.044, 0.008, gold, front, n=18)
        orb(point, 0.017, honey, n=10)
    elif j % 3 == 1:
        for height in (center - 0.049, center + 0.049):
            star((x, shelf - 0.082, height), 0.039, ivory, front, 0.41)
    else:
        box(point, (0.07, 0.008, 0.07), brass, 0.003, rot(y=pi / 4))
        star((x, shelf - 0.088, center), 0.044, gold, front, 0.35)


# The brass reader's lamp and a fold-out monitor on the reference desk.
lamp((lx - 0.231, ly - 0.98, 1.683), (1, 0.483, 0.121), 11, 0.64, (lx, ly, 1.183))
# Circular inlay and subtle reflected phase light beneath the transporter.
for radius in (1.838, 1.89):
    ring((px, py, 0.009), radius, 0.008, brass, n=112)
for i in range(28):
    a = i * tau / 28
    star(
        (px + 1.865 * cos(a), py + 1.865 * sin(a), 0.013),
        0.068 if i % 7 == 0 else 0.036,
        brass,
        inner=0.52,
        tilt=a,
    )
    if i % 7 == 0:
        lamp((px + 1.74 * cos(a), py + 1.74 * sin(a), 0.136), (0.034, 0.555, 0.783), 0.86, 0.23)
# Gold keyline and cardinal markings at the foot of the reader's desk.
for side in (-1, 1):
    x = lx + side * 1.36
    tube(
        [(x, 1.011, 0.01), (x, 0.85, 0.01), (x - side * 0.14, 0.72, 0.01), (lx + 0.12 * side, 0.72, 0.01)],
        0.01,
        brass,
    )
    star((lx + 0.03 * side, 0.72, 0.011), 0.082, gold, inner=0.38)


# Embroidered acanthus on the runner. Keep the path itself unpatterned.
for side in (-1, 1):
    for j in range(-14, 5):
        y = 0.52 * j

        def stem(t, width=0):
            return (side * (1.716 + width + 0.058 * sin(t * tau)), y + t * 0.52, 0.025)

        tube([stem(i / 24) for i in range(25)], 0.008, gold)
        for t, s in [(0.18, -1), (0.66, 1)]:
            add(
                [
                    stem(t),
                    stem(t + 0.05, s * 0.097),
                    stem(t + 0.233, s * 0.112),
                    stem(t + 0.158, s * 0.028),
                ],
                [(0, 1, 2, 3)],
                brass,
            )
        star((side * 1.846, y, 0.026), 0.043, ivory, inner=0.35)

finish_layer("Reading room")
for i in range(-6, 7):
    box((1.47 * i, 3.51, 5.73), (0.274, 1.76, 1.072), bronze, 0.02)
box((0, 3.64, 6.31), (20, 2, 0.25), metal)
finish_layer("Clerestory baffles")
for obj in layers["Clerestory baffles"].objects:
    obj.visible_camera = False
    obj.visible_glossy = False

# A low density of dust catches the constellation of shadows. The camera
# stays outside the veil, preserving sharp edges on the books and woodwork.
atmosphere = B.materials.new("Air in the aperture")
atmosphere.use_nodes = True
nodes, links = atmosphere.node_tree.nodes, atmosphere.node_tree.links
nodes.remove(nodes.get("Principled BSDF"))
dust = nodes.new("ShaderNodeVolumeScatter")
dust.inputs["Anisotropy"].default_value = 0.595
links.new(dust.outputs[0], nodes.get("Material Output").inputs["Volume"])
box((0, -0.45, 3.1), (14.5, 6.02, 6.22), atmosphere, 0)
sun = B.lights.new("Orbital mirror", "SUN")
mirror = B.objects.new(sun.name, sun)
mirror.location = (0, 6, 7)
scene.collection.objects.link(mirror)
finish_layer("Reflected sun")


# Phase changes the direction and spectrum of the high solar mirror, the
# diffused Earth light through each bay and the light scattered inside.
def lighting(phase):
    direction, solar, watts, sky, blue, density = {
        "sunrise": ((0.325, -1, -0.811), "ffb255", 3.55, 0.29, (497, 194, 348, 191), 0.013),
        "day": ((0.119, -1, -0.973), "ffe4b5", 3.59, 0.44, (812, 331, 422, 311), 0.004),
        "sunset": ((-0.516, -1, -0.777), "ff7541", 5.97, 0.215, (308, 160, 205, 115), 0.015),
        "night": ((-0.412, -1, -0.652), "569dff", 1.24, 0.158, (195, 115, 123, 102), 0.003),
    }[phase]
    sun.angle = rad(3.2 if phase != "day" else 2.5)
    mirror.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    sun.color = tint(solar)[:3]
    sun.energy = watts
    bg.inputs[1].default_value = sky
    dust.inputs["Density"].default_value = density
    for light, power in zip(earth_lights, blue):
        light.energy = power


anchors = []
for i, (x, z) in enumerate(sorted(slots, key=lambda slot: -slot[1])):
    place_book(x, z, i)
    u, v = screen(x, shelf - 0.077, z + 0.281)
    anchors.append((round(u), round(v)))
finish_layer("Recovered books")


# A reliquary stands on the starboard sill. Its hand-restored book opens
# toward the reader. The glass, brass frame and amber spill are independent
# of the observation window and of the moving Earth behind it.
def reliquary():
    cx, cy = 4.28, 2.54
    for z, w, h, m in [
        (2.441, 1.295, 0.05, brass),
        (2.495, 1.25, 0.069, case),
        (2.544, 1.166, 0.042, gold),
        (2.59, 1.076, 0.061, velvet),
    ]:
        box((cx, cy, z), (w, 0.538, h), m, 0.014)
    for side in (-1, 1):
        x = cx + side * 0.571
        for y in (cy - 0.241, cy + 0.241):
            cone((x, y, 2.93), 0.021, 0.762, brass, n=12)
            for z in (2.611, 3.234):
                cone((x, y, z), 0.039, 0.05, gold, n=12)
            orb((x, y, 3.337), 0.032, gold, 1.6)
        add(
            [
                (x, y, z)
                for y, z in [(cy - 0.24, 2.61), (cy + 0.24, 2.61), (cy + 0.24, 3.28), (cy - 0.24, 3.28)]
            ],
            [(0, 1, 2, 3)],
            crystal,
        )
    add(
        [
            (x, cy - 0.24, z)
            for x, z in [(cx - 0.57, 2.61), (cx + 0.57, 2.61), (cx + 0.57, 3.28), (cx - 0.57, 3.28)]
        ],
        [(0, 1, 2, 3)],
        crystal,
    )
    for z, w, m in [(3.274, 1.204, brass), (3.31, 1.166, metal), (3.34, 1.126, gold)]:
        box((cx, cy, z), (w, 0.527, 0.038), m, 0.008)
    for side in (-1, 1):
        tube(
            [
                (cx + side * 0.55 * t, cy - 0.198, 3.361 + 0.084 * (1 - t * t))
                for t in (i / 18 for i in range(19))
            ],
            0.012,
            gold,
        )
    orb((cx, cy - 0.198, 3.442), 0.041, honey)
    box((cx, cy + 0.21, 2.927), (1.11, 0.035, 0.647), ink, 0.007)
    lamp((cx - 1.64, cy - 1.84, 4.23), (1, 0.673, 0.35), 73, 2, (cx, cy, 2.67))
    lamp((cx + 0.74, cy + 1.03, 4.79), (0.347, 0.677, 1.0), 88, 1.43, (cx, cy, 2.67))
    folio((cx, cy + 0.082, 2.924), 0.714, rot(1.22))
    for s in (-1, 1):
        box((cx + s * 0.307, cy - 0.051, 2.658), (0.064, 0.212, 0.118), brass, 0.012)


reliquary()
finish_layer("Conservation case")

# The new wings continue the dark blue enamel, fluted brass ribs, vaulted
# windows and watch lanterns of the ship's two domes. Only the side most
# recently fitted out needs a new sprite. Both wings share one exposure.
navy = material("Midnight cloisonné", "294571", 0.42, 0.286, 0.18)
lit = [
    material("Study lamp", s, 0.21, 0.41, v * 0.403)
    for s, v in [("ff9e3c", 1.71), ("ffdf87", 2.65), ("ffbe55", 1.04), ("ffc96a", 3.52)]
]
hull = material("Wing brass", "cd9658", 0.54, 0.33, 0.068)


def beacon(x, y, z, rad, length):
    cone((x, y, z + length / 2), rad, length, hull, top=0.004, n=16, bevel=0)
    for h, k in [(0, 1.167), (0.074, 0.91), (0.18, 0.68)]:
        ring((x, y, z + length * h), rad * k, 0.014, hull, n=20)
    orb((x, y, z + length * 0.437), rad * 0.95, lit[1], 1.37)


def cupola(x, y, z, r):
    # A drum of individual amber reading bays with a ribbed enamel dome.
    for h, rr, d, m, top in [
        (-0.87, 0.802, 0.203, navy, 1.097),
        (-0.748, 1.097, 0.056, hull, 1.097),
        (-0.671, 1.035, 0.104, navy, 1.018),
        (-0.594, 1.056, 0.063, hull, 1.056),
        (-0.337, 0.928, 0.465, ink, 0.928),
        (-0.088, 1.027, 0.054, hull, 1.027),
        (-0.029, 1.063, 0.096, navy, 1.054),
        (0.034, 1.07, 0.027, hull, 1.07),
    ]:
        cone((x, y, z + h * r), rr * r, d * r, m, n=48, top=top * r)
    for i in range(24):
        a = tau * i / 24
        d = Vector((sin(a), -cos(a), 0))
        base = Vector((x, y, z)) + d * 0.937 * r

        def p(u, w, h):
            return base + rot(z=a) @ Vector((u * r, w * r, h * r))

        box(p(0, -0.008, -0.34), (0.226 * r, 0.035, 0.424 * r), choose(lit), 0.008, rot(z=a))
        for dx in (-0.094, 0.094):
            box(p(dx, -0.074, -0.339), (0.023, 0.056, 0.45 * r), hull, 0.006, rot(z=a))
        for dx in (-0.053, 0, 0.053):
            box(p(dx, -0.027, -0.341), (0.012, 0.023, 0.426 * r), ink, 0.003, rot(z=a))
        for h in (-0.421, -0.242):
            box(p(0, -0.032, h), (0.223 * r, 0.031, 0.022), navy, 0.003, rot(z=a))
        tube(
            [p(0.098 * cos(t), -0.067, -0.221 + 0.089 * sin(t)) for t in (pi * j / 12 for j in range(13))],
            0.013,
            hull,
        )
    dome = Vector((x, y, z + 0.049 * r))

    # Only the upper hemisphere is clad. The clerestory must remain visible.
    def roof(a, b):
        return dome + Vector((cos(a) * cos(b), sin(a) * cos(b), 0.704 * sin(b))) * r

    for i in range(18):
        a = i * tau / 18
        tube([roof(a, pi * j / 48) for j in range(25)], 0.016, hull)
        for k in range(4):
            b = a + k * tau / 72
            c = b + tau / 72
            for j in range(16):
                u, v = pi * j / 32, pi * (j + 1) / 32
                add([roof(b, u), roof(c, u), roof(c, v), roof(b, v)], [(0, 1, 2, 3)], navy, smooth=True)
    for a in (0.085, 0.327, 0.703, 1.234):
        ring(dome + Vector((0, 0, 0.704 * r * sin(a))), r * cos(a), 0.013, hull, n=72)
    cone((x, y, z + 0.768 * r), 0.188 * r, 0.087 * r, hull, n=20, top=0.104 * r)
    beacon(x, y, z + 0.799 * r, 0.082 * r, 0.49 * r)


def gallery(start, end, width, n):
    a, b = Vector(start), Vector(end)
    v = b - a
    length = v.length
    r = v.to_track_quat("X", "Z").to_matrix()

    def p(x, y, z):
        return a + r @ Vector((x, y, z))

    for z, w, h, m in [
        (0, 0.78, 0.95, navy),
        (0.427, 1.01, 0.048, hull),
        (-0.39, 1.0, 0.086, hull),
        (0.352, 1.08, 0.057, hull),
        (-0.277, 1.086, 0.054, hull),
        (0.026, 0.97, 0.541, ink),
    ]:
        box(p(length / 2, 0, z), (length, w * width, h), m, 0.014, r)
    for i in range(n):
        x = length * (i + 0.5) / n
        bay = length / n
        box(p(x, -width * 0.483, 0.037), (bay * 0.812, 0.035, 0.435), choose(lit), 0.005, r)
        for z in (-0.054, 0.097):
            box(p(x, -width * 0.51, z), (bay * 0.864, 0.026, 0.012), ink, 0.002, r)
        for u in (-0.187, 0.187):
            box(p(x + u * bay, -width * 0.49, 0.03), (0.018, 0.072, 0.45), bronze, 0.003, r)
        for u in (-0.439, 0.439):
            box(p(x + u * bay, -width * 0.491, 0.03), (0.033, 0.124, 0.577), hull, 0.005, r)
        tube(
            [
                p(x + bay * 0.437 * cos(t), -width * 0.541, 0.149 + 0.124 * sin(t))
                for t in (pi * j / 10 for j in range(11))
            ],
            0.014,
            hull,
        )
        if i % 4 == 0:
            tube(
                [
                    p(x, -0.51 * width * cos(t), 0.378 + 0.288 * sin(t))
                    for t in (pi * j / 18 for j in range(19))
                ],
                0.032,
                hull,
            )
            beacon(*p(x, 0, 0.635), 0.051, 0.398)
    for i in range(14):
        t, u = pi * i / 14, pi * (i + 1) / 14

        def pt(x, t):
            return p(x, -0.51 * width * cos(t), 0.378 + 0.286 * sin(t))

        add([pt(0, t), pt(length, t), pt(length, u), pt(0, u)], [(0, 1, 2, 3)], navy)
    for side in (-1, 1):
        for y in (0.19, 0.437):
            tube(
                [p(x, side * y * width, 0.378 + 0.289 * sqrt(1 - (y / 0.51) ** 2)) for x in [0, length]],
                0.014,
                hull,
            )


def earthshine():
    lamp((-7, -2, 7), (0.61, 0.81, 1), 755, 8, (0, 9, 0))
    lamp((3, 10, 6), (1, 0.69, 0.28), 756, 7, (0, 9, 0))
    lamp((1, 1, 0), (1, 0.66, 0.27), 177, 7, (0, 9, 0))
    for side in [-1, 1]:
        lamp((side * 9.5, 12.3, 2.72), (0.253, 0.607, 1), 596, 3.2, (side * 7.7, 9.7, 1.12))
        lamp((side * 5.32, 6.22, 2.81), (0.254, 0.662, 1), 194, 2.31, (side * 7.7, 9.7, 1.12))


for side in (-1, 1):
    start = (side * 15.85, 2.84, 0.478)
    end = (side * 7.68, 9.7, 0.478)
    gallery(*((start, end) if side < 0 else (end, start)), 1.182, 20)
    cupola(side * 7.68, 9.7, 1.169, 0.904 if side < 0 else 0.968)
    cupola(side * 9.816, 8.227, 1.293, 0.492 if side < 0 else 0.437)
    cone((side * 9.816, 8.227, 0.815), 0.479, 0.263, navy, n=24)
    cone((side * 7.68, 9.7, -0.288), 0.591, 1.176, navy, top=0.91, n=36)
    for z in (-0.418, -0.101, 0.166):
        ring((side * 7.68, 9.7, z), 0.724 + (z + 0.418) * 0.285, 0.036, hull)
earthshine()
finish_layer("Outer galleries")

gallery((-7.39, 9.719, -0.37), (0, 10.42, -0.37), 0.973, 16)
gallery((0, 10.42, -0.37), (7.39, 9.719, -0.37), 0.973, 16)
for side in (-1, 1):
    tube(
        [
            (side * 7.24 * t, 10.016 - 0.682 * t, -0.751 - 0.211 * sin(pi * t))
            for t in (j / 36 for j in range(37))
        ],
        0.049,
        hull,
    )
earthshine()
finish_layer("Skybridge")

dome_x = -5.76
cupola(dome_x, 9.85, 0.648, 0.729)
cone((dome_x, 9.85, -0.345), 0.69, 0.754, navy, n=36)
for z in (-0.656, -0.372, -0.098):
    ring((dome_x, 9.85, z), 0.709, 0.037, hull, n=36)
cone((dome_x, 9.142, -0.174), 0.279, 0.144, navy, front, n=38)
ring((dome_x, 9.051, -0.174), 0.27, 0.028, hull, front, n=38)
star((dome_x, 9.033, -0.174), 0.229, lit[1], front)
earthshine()
finish_layer("Dome of the Index")


def render_pass(name, visible, bounds, phase="sunrise"):
    start = time.perf_counter()
    print(f"Meridian • {name} at {args.scale}% / {args.samples} samples", flush=True)
    for layer, collection in layers.items():
        collection.hide_render = collection.hide_viewport = layer not in visible
    if phase is not None:
        lighting(phase)
    left, top, width, height = bounds
    render = scene.render
    render.use_border = render.use_crop_to_border = bounds != deck_rect
    left -= deck_rect[0]
    top -= deck_rect[1]
    render.border_min_x = (left + 0.01) / width_px
    render.border_max_x = min(1, (left + width + 0.01) / width_px)
    render.border_min_y = 1 - (top + height - 0.01) / height_px
    render.border_max_y = min(1, 1 - (top - 0.01) / height_px)
    render.filepath = str(args.out / f"{name}.png")
    if args.blend and name == args.passes[0]:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out / f"Meridian-{args.plan}.blend"), compress=True)
    bpy.ops.render.render(write_still=True)
    return dict(phase=phase, rect=bounds, seconds=round(time.perf_counter() - start, 3))


if __name__ == "__main__":
    if args.passes is None:
        args.passes = [*phases, "full", "wings", "bridge", "crown", "case"]
    result = {}
    for name in args.passes:
        if name in phases:
            result[name] = render_pass(
                name, ["Reading room", "Clerestory baffles", "Reflected sun"], deck_rect, name
            )
        elif name == "full":
            result[name] = render_pass(
                name,
                ["Reading room", "Clerestory baffles", "Reflected sun", "Recovered books"],
                (624, 252, 192, 208),
            )
        elif name == "wings":
            result[name] = render_pass(name, ["Outer galleries"], (-448, 40, 2336, 420))
        elif name == "bridge":
            result[name] = render_pass(name, ["Skybridge"], (176, 156, 1088, 180))
        elif name == "crown":
            result[name] = render_pass(name, ["Dome of the Index"], (272, 124, 160, 196))
        elif name == "case":
            result[name] = render_pass(name, ["Conservation case"], (1008, 192, 176, 144))
        else:
            raise ValueError(name)
    report.update(passes=result, anchors=anchors, scale=args.scale, plan=args.plan)
    (args.out / "meridian.json").write_text(json.dumps(report, indent=2))
