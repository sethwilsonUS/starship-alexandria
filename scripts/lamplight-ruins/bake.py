"""Lamplight • four ruined archives in a single orthographic material library.

Run with Blender 5.3 in background mode. All meshes and materials live here.
Coordinates are projected floor pixels. A point at (x, y, z) projects to
(x, y - z/2) at the shared 60 degree camera elevation. One bay is 80 px.
The original Scriptorium bake-off provided the starting furniture and
modelling primitives. This script reworks them as independent building pieces.
"""

import sys
import json
import random
import argparse
from pathlib import Path
from math import cos, sin, pi, tau, sqrt, floor, ceil
from collections import defaultdict
import bpy
import bmesh
from mathutils import Vector, Euler

parser = argparse.ArgumentParser()
parser.add_argument(
    "--out", type=Path, default=Path(__file__).resolve().parents[2] / "public/lamplight/ruins"
)
parser.add_argument("--samples", type=int, default=32)
parser.add_argument("--preview", action="store_true")
parser.add_argument("--layout", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
args.out.mkdir(parents=True, exist_ok=True)
random.seed(1508)
U, pick, R = random.uniform, random.choice, random.randint
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
D = sin(pi / 3)
scene.render.engine = "CYCLES"
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.render.dither_intensity = 0
scene.world = bpy.data.worlds.new("North skylight")
scene.world.use_nodes = True
sky = scene.world.node_tree.nodes.get("Background")
sky.inputs[0].default_value = (0.52, 0.68, 0.95, 1)
sky.inputs[1].default_value = 0.61
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.cycles.max_bounces = 3
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.sample_clamp_indirect = 3
scene.cycles.adaptive_threshold = 0.012
scene.cycles.seed = 1508
scene.cycles.samples = args.samples
scene.cycles.use_denoising = args.samples > 1
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.render.use_persistent_data = True
scene.render.filter_size = 1.1
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"

camera = bpy.data.cameras.new("Floor plan")
camera.type = "ORTHO"
cam = bpy.data.objects.new("Survey", camera)
scene.collection.objects.link(cam)
cam.location = (0, -25, 50 * D)
cam.rotation_euler = (pi / 6, 0, 0)
scene.camera = cam
W = 2048


def world(x, y, z):
    return ((x - W / 2) / 64, (H / 2 - y) / (64 * D), z / 64)


# Each stamp captures its own vertices in a local coordinate system. The packer
# computes bounds in camera space before baking any texture or lights.
pieces = {}
batches = defaultdict(lambda: ([], [], []))
local_lights = []


def stamp(name, draw, x=0, y=0, s=1.0, tile=False):
    if name in pieces:
        raise ValueError(name)
    random.seed("lamplight:" + name)
    draw()
    vertices = [
        ((a - x) * s, (b - y - c * 0.5) * s) for verts, _, _ in batches.values() for a, b, c in verts
    ]
    if tile:
        left, t, r, b = -40, -40, 40, 40
    else:
        xs, ys = zip(*vertices)
        left, t, r, b = floor(min(xs)) - 2, floor(min(ys)) - 2, ceil(max(xs)) + 2, ceil(max(ys)) + 2
    pieces[name] = (r - left, b - t, -left, -t, s, x, y, dict(batches), list(local_lights))
    batches.clear()
    local_lights.clear()


def rgba(c):
    return tuple((int(c[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def material(name, color, other=None, metal=0, gloss=0.64, emit=0, freq=4):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    add, link = t.nodes.new, t.links.new
    b = t.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = rgba(color)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = gloss
    b.inputs["Emission Strength"].default_value = emit
    if emit:
        b.inputs["Emission Color"].default_value = rgba(color)
    if other:
        noise = add("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = freq
        noise.inputs["Detail"].default_value = 5
        noise.inputs["Roughness"].default_value = 0.73
        noise.inputs["Distortion"].default_value = 0.25
        link(add("ShaderNodeTexCoord").outputs["Object"], noise.inputs[0])
        ramp = add("ShaderNodeValToRGB")
        for el, loc, c in zip(ramp.color_ramp.elements, (0.31, 0.69), (other, color)):
            el.position = loc
            el.color = rgba(c)
        link(noise.outputs[0], ramp.inputs[0])
        link(ramp.outputs[0], b.inputs["Base Color"])
        bump = add("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.52
        bump.inputs["Distance"].default_value = 0.042
        link(noise.outputs[0], bump.inputs["Height"])
        link(bump.outputs[0], b.inputs["Normal"])
    return m


flag = [
    material("Fossil limestone", c, d, freq=2.2)
    for c, d in [
        ("b2b09d", "657175"),
        ("959486", "575c57"),
        ("aba99c", "657071"),
        ("8e9d97", "5a666b"),
        ("c7c2ab", "6e7476"),
    ]
]
slate = [material("Basalt", c, "283540", freq=3.5) for c in ["626972", "4d5966", "6d7675", "66747c"]]
rock = [
    material("Weathered ashlar", c, "373c47", freq=3.8)
    for c in ["888783", "b1ab9e", "828281", "a4a098", "999389"]
]
trim = material("Cut stone", "ccbe9c", "736d6a")
dark = material("Bedrock", "142133", "080c17")
void = material("Mortar", "333538", "121925")
oak = material("Oak", "87462a", "331923", freq=6)
walnut = material("Black oak", "4b251a", "21141a", freq=8)
burl = material("Oak heart", "c87537", "663320", freq=6)
bronze = material("Verdigris", "a87235", "4d4235", 0.64, 0.41)
gold = material("Tarnished gilding", "ffca56", "af6a22", 0.56, 0.32)
chain = material("Burnished brass", "ffdb76", metal=0.6, gloss=0.26)
iron = material("Blued steel", "334653", metal=0.58, gloss=0.37)
ink = material("Iron gall", "30202a")
page = material("Vellum", "fff2ce", "c79b5e")
scarlet = material("Silk ribbon", "a82321")
carpet = material("Loom", "9f3533", "511624", freq=16)
teal = material("Cerulean", "23706f", "0b273e")
marble = material("Lapis", "15465d", "122134", 0.25, 0.35)
moss = [
    material("Ivy", c) for c in ("2b543e", "72934c", "445f33", "789955", "30705b", "9aab50", "486933")
]
leather = [
    material("Calfskin", c)
    for c in (
        "912e1e",
        "2f6054",
        "bc7030",
        "893f25",
        "602021",
        "335268",
        "48242d",
        "8c582c",
        "c18c46",
        "205552",
        "6d303c",
    )
]
flame = material("Lantern heart", "ffae34", emit=7)
wick = material("Wick", "fff7c7", emit=9)
glyph = material("Vault light", "61edfc", emit=3)
glint = material("Constellation", "ffc052", emit=1.9)
glass = material("Clerestory", "48a4de", emit=1.3)


def solid(v, f, m, b=0):
    verts, faces, mats = batches[b]
    k = len(verts)
    verts.extend(v)
    faces.extend(tuple(j + k for j in face) for face in f)
    mats.extend([m] * len(f))


def join(a, b, m, bevel=0):
    n = len(a)
    solid(
        a + b,
        [tuple(range(n)), tuple(range(n, 2 * n))]
        + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)],
        m,
        bevel,
    )


def slab(pts, z, h, m, b=0):
    join([(x, y, z) for x, y in pts], [(x, y, z + h) for x, y in pts], m, b)


def wall(pts, y, d, m, b=0):
    join([(x, y, z) for x, z in pts], [(x, y + d, z) for x, z in pts], m, b)


def box(x, y, z, w, d, h, m, b=0, yaw=0, roll=0, tilt=0):
    rot = Euler((tilt, roll, yaw)).to_matrix() if yaw or roll or tilt else None

    def face(k):
        vertices = []
        for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            a, c, e = (w * i * 0.5, d * j * 0.5, h * k * 0.5)
            if rot:
                a, c, e = rot @ Vector((a, c, e))
            vertices.append((x + a, y + c, z + e))
        return vertices

    join(face(-1), face(1), m, b)


def rod(a, b, r, m, n=8, end=None):
    p, q = Vector(a), Vector(b)
    t = (p - q).normalized()
    v = t.orthogonal().normalized()
    w = t.cross(v)
    section = [cos(tau * i / n) * v + sin(tau * i / n) * w for i in range(n)]
    join([p + r * s for s in section], [q + (end if end is not None else r) * s for s in section], m)


def disc(x, y, z, r, h, m, n=12, r2=None):
    rod((x, y, z), (x, y, z + h), r, m, n, r2)


def stroke(pts, r, m, n=6):
    for a, b in zip(pts, pts[1:]):
        rod(a, b, r, m, n)


def ring(x, y, z, r, b, m, vertical=False, n=48, ratio=1):
    pts = [
        (x + r * cos(tau * i / n), y, z + r * sin(tau * i / n) * ratio)
        if vertical
        else (x + r * cos(tau * i / n), y + r * sin(tau * i / n) * ratio, z)
        for i in range(n + 1)
    ]
    stroke(pts, b, m)


def light(x, y, z, power, color, r=24):
    local_lights.append((x, y, z, power, color, r))


def compass(x, y, z, r, m, hi, vert=False):
    def vertex(a, f):
        u, v = cos(a) * f * r, sin(a) * f * r
        return (x + u, z + v) if vert else (x + u, y + v * D)

    for i in range(8):
        a = i * pi / 4
        tip = vertex(a, 1 if i % 2 == 0 else 0.62)
        for j, c in ((-1, m), (1, hi)):
            pts = [tip, vertex(a + pi * j / 4, 0.19), (x, z) if vert else (x, y)]
            if vert:
                wall(pts, y, 1, c)
            else:
                slab(pts, z, 0.45, c)


def rubble(x, y, r):
    sides = R(4, 7)
    t = U(0, 6)
    pts = [
        (x + U(0.62, 1) * r * cos(t + tau * i / sides), y + U(0.6, 1) * r * sin(t + tau * i / sides))
        for i in range(sides)
    ]
    slab(pts, 0, U(0.4, 1.1) * r, pick(rock + slate), 0.9 if r > 4 else 0)


def leaf(x, y, z, s, a, m=None):
    dx, dy = s * cos(a), s * sin(a)
    k = U(0.3, 1) * s
    v = [
        (x, y, z),
        (x + dx * 0.4 - dy * 0.42, y + dy * 0.4 + dx * 0.42, z + k * 0.76),
        (x + dx, y + dy, z + k),
        (x + dx * 0.4 + dy * 0.42, y + dy * 0.4 - dx * 0.42, z + k * 0.59),
        (x + dx * 0.45, y + dy * 0.45, z + k * 0.95),
    ]
    solid(v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], m or pick(moss))


def growth(x, y, size=1, z=0, count=65):
    for _ in range(count):
        leaf(x + U(-22, 22) * size, y + U(-13, 13) * size, z + U(1, 5), U(4, 16) * size, U(0, tau))


def vine(x, y, z, h):
    a = U(0, 6)
    prev = (x, y, z)
    for i in range(0, h, 7):
        p = (x + 7 * sin(i / 30 + a), y + i * 0.071, z - i)
        rod(prev, p, 1.3, moss[0], 5)
        for sign in (-1, 1):
            leaf(*p, U(6, 12), U(0.45, 1.1) if sign > 0 else U(2.2, 2.7))
        prev = p


def plinth(x, y, z, w):
    for i, (k, h, m) in enumerate(
        [(1, 12, rock[0]), (0.92, 7, trim), (0.81, 9, rock[2]), (0.73, 6, rock[1])]
    ):
        box(x, y, z + h / 2, w * k, w * k * 0.86, h, m, 2)
        z += h


def pier(x, y, w, h):
    plinth(x, y, 0, w)
    for z in range(34, h - 10, 41):
        disc(x, y, z, 0.36 * w, min(40, h - z), pick(rock), 8)
    for a in [pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4]:
        disc(x + 0.255 * w * cos(a), y + 0.25 * w * sin(a), 34, 0.116 * w, h - 34, rock[3], 9)
    for z, r, k, m in [(h - 16, 0.4, 9, trim), (h - 8, 0.42, 15, rock[1]), (h + 7, 0.51, 8, trim)]:
        disc(x, y, z, r * w, k, m, 8)
    box(x, y, h + 20, w, w * 0.92, 12, pick(rock), 2)


def arch(x, y, z, r, thick, depth, broken=False):
    """Two centred lancet. Each voussoir is an individually bevelled block."""
    for s in [-1, 1]:
        for i in range(10 if not broken else (6 if s < 0 else 3)):
            a = pi * i / 30 + 0.003
            b = pi * (i + 1) / 30 - 0.003
            for extra, t, dy, m in [
                (0, thick, 0, pick(rock)),
                (-6, 6, 4, trim),
                (thick - 5, 6, 5, trim),
            ]:

                def pt(t0, k):
                    return (x + s * ((r * 2 + k) * cos(t0) - r), z + (r * 2 + k) * sin(t0))

                pts = [pt(a, extra), pt(a, extra + t), pt(b, extra + t), pt(b, extra)]
                wall(pts, y - depth * 0.5, depth + dy, m, 1.2)


def bookpile(x, y, z, num):
    for j in range(num):
        angle = U(-0.48, 0.48)
        w, d, h = U(30, 46), U(22, 31), U(6, 12)
        binding = pick(leather)
        box(x, y, z + h / 2, w - 3, d - 2, h - 1, page, 0.6, angle)
        for a in (0, h):
            box(x, y, z + a, w, d, 2, binding, 0.5, angle)
        box(
            x + sin(angle) * d * 0.47, y - cos(angle) * d * 0.47, z + h / 2, w, 3, h, binding, 0.6, angle
        )
        z += h + 1
    return z


def candle(x, y, z, h):
    disc(x, y, z, 8, 5, bronze)
    disc(x, y, z + 5, 5, h, page)
    disc(x, y, z + h + 5, 3, 9, wick, 7, 0.2)
    light(x + 4, y + 3, z + h + 10, 12, "ff9a34", 6)


def shelf(x):
    box(x, 208, 117, 138, 15, 228, walnut, 2)
    for u in [-68, 68]:
        box(x + u, 227, 113, 11, 54, 226, oak, 1.6)
        box(x + u, 257, 113, 6, 6, 220, burl, 0.8)
        for z in [13, 119, 211]:
            box(x + u, 258, z, 13, 7, 14, bronze, 0.65)
            rod((x + u, 260, z), (x + u, 265, z), 3, chain, 8, 2)
    for z, w, h in [
        (8, 149, 15),
        (62, 134, 6),
        (115, 134, 6),
        (168, 134, 6),
        (221, 147, 9),
        (231, 155, 13),
    ]:
        box(x, 230, z, w, 55, h, oak if z != 231 else walnut, 1.6)
        box(x, 258, z, w, 5, 3, burl, 0.55)
        if z == 231 or z == 8:
            box(x, 261, z + 2, w, 3, 2, gold)
    for row in range(4):
        z = row * 53 + 15
        u = -61
        while u < 53:
            w, h = U(5.3, 11), U(31, 46)
            if R(0, 8) == 0:
                u += U(13, 23)
                continue
            lean = U(-0.32, -0.17) if R(0, 5) == 0 and u < 29 else U(-0.034, 0.034)
            if lean < -0.1:
                u += abs(lean) * h
            if u + w > 63:
                break
            tx, ty = x + u + w * 0.5 + lean * h * 0.5, 254 + U(-3, 2)
            cover = pick(leather)
            box(tx, ty - 15, z + h / 2, w - 0.55, 30, h, cover, 0.72, 0, lean)
            for k in (4, h - 5, h - 9):
                box(
                    tx + lean * (k - h / 2),
                    ty + 0.4,
                    z + k,
                    w - 0.5,
                    1.6,
                    1.5,
                    gold if R(0, 3) else bronze,
                    0,
                    0,
                    lean,
                )
            if w > 7:
                box(tx, ty + 1, z + h / 2, w * 0.6, 1.5, 6, bronze, 0.4, 0, lean)
            u += w
    for j in range(26):
        f = j / 25
        px = x - 67 + 134 * f
        pz = 142 - 160 * f * (1 - f)
        ring(px, 266 + j % 2, pz, 3.85, 1.06, chain if j % 2 else bronze, True, 8, 0.74)
    box(x, 271, 94, 17, 10, 23, gold, 1.4)
    box(x, 277, 96, 4, 2, 9, ink)
    for _ in range(3):
        vine(x + pick([-62, 60]) + U(-6, 6), 266, 236, R(30, 90))


def manuscript(x, y, z, s):
    # Ink lines on two pitched illuminated leaves and red silk marker.
    for side in [-1, 1]:
        for t, w, h, m in [(0, 43, 6, carpet), (5, 40, 8, page), (10, 40, 1, page)]:
            box(
                x + s * side * w / 2,
                y,
                z + t * s,
                w * s,
                s * (65 if t == 0 else 60),
                h * s,
                m,
                0.55,
                0,
                -side * 0.067,
                -0.22,
            )
        for j in range(12):
            w = U(16, 30)
            yy = -22 + j * 4
            box(
                x + s * side * (5 + w * 0.5),
                y + yy * s,
                z + (11.3 - yy * 0.22) * s,
                w * s,
                1 * s,
                1.1 * s,
                ink if j % 4 else scarlet,
                0,
                0,
                -side * 0.067,
                -0.22,
            )
        box(x + side * 36 * s, y, z + 12 * s, 1.3 * s, 53 * s, 0.85 * s, gold, 0, 0, 0, -0.22)
    box(x - 1, y + 8 * s, z + 10 * s, 3 * s, 82 * s, 2 * s, scarlet, 0, 0, 0, -0.22)
    box(x - 25 * s, y - 17 * s, z + 16 * s, 10 * s, 12 * s, 1 * s, scarlet, 0.5, 0, 0, -0.22)
    disc(x - 25 * s, y - 17 * s, z + 17 * s, 3 * s, 1.5, gold, 6)


def lamp(x, y, z, s):
    for h, r, k, m, t in [
        (0, 15, 4, bronze, 15),
        (4, 14, 7, gold, 9),
        (11, 9, 5, bronze, 13),
        (16, 10, 30, flame, 10),
        (46, 15, 5, gold, 14),
        (51, 14, 12, bronze, 4),
        (63, 5, 3, chain, 5),
    ]:
        disc(x, y, z + h * s, r * s, k * s, m, 8, t * s)
    for i in range(5):
        disc(
            x + 11 * s * cos(i * tau / 5),
            y + 11 * s * sin(i * tau / 5),
            z + 16 * s,
            1.4 * s,
            30 * s,
            bronze,
            6,
        )
    ring(x, y, z + 72 * s, 7 * s, 1 * s, chain, True, 12)
    light(x + 12 * s, y + 12 * s, z + 40 * s, 46 * s, "ff9b31", 15)


# Floor materials. The grass and dirt surfaces overrun their crop boxes, so
# material noise is continuous right up to the edges. The masonry and plank
# crops include the mortar beneath the raised edges of the tiles.
chalk = [
    material("Pearl marble", a, b, freq=1.7)
    for a, b in [("c7bfb4", "736c7e"), ("aeaabe", "666379"), ("938ca3", "575976"), ("bdb5af", "737384")]
]
basalt = [
    material("Blue marble", a, b, freq=1.35)
    for a, b in [("8487a8", "514963"), ("837f9e", "424058"), ("8988a0", "54506a")]
]
board = [
    material("Floorboard", a, b, freq=5.5)
    for a, b in [
        ("ad7348", "694632"),
        ("c28654", "6d3e29"),
        ("af7351", "613523"),
        ("ad815a", "694f38"),
        ("bc895d", "654933"),
        ("af784f", "754e34"),
    ]
]
greenstone = [
    material("Moss on travertine", a, b, freq=3)
    for a, b in [("a6a47c", "416551"), ("879865", "49684c"), ("929678", "497362"), ("a8a684", "58694f")]
]
musk = material("Lawn", "59814f", "43745b", freq=4.8)
grassdark = material("Fresh growth", "5c804d", "44735d", freq=4)
clay = material("Sunken path", "b68e61", "685748", freq=4)
water = material("Pool", "43c4c7", "204870", 0.04, 0.28, freq=2.2)
turquoise = material("Inlaid faience", "39bbb5", "11556a")
plum = material("Cassock", "73254d", "36223d", freq=13)
vermilion = material("Autumn", "ef6330", "a53227")
raspberry = material("Wild berries", "ef5b82")
lavender = material("Wisteria", "907ce1")
skyblue = material("Forget-me-not", "88d7ee")
petals = [raspberry, page, glint, lavender, vermilion, skyblue]
honeysuckle = material("Bellflower", "f7a750")
bark = material("Cherrywood", "714126", "281c26")
mahogany = material("Professor", "602831", "2e1423")
tarnish = material("Green copper", "3f8c79", "174653", 0.39, 0.46)
whitestone = material("Alabaster", "c8cabb", "999680")
rose = material("Stained crimson", "ed4883", emit=2)
periwinkle = material("Stained blue", "647cfb", emit=2)
amber = material("Stained citrine", "ffc04c", emit=2)
bottle = material("Copper sulphate", "35bbbf", "126482", 0.3, 0.3)
storm = material("Sheet of rain", "38708c", "355772", 0.2, 0.32)
palest = material("Dust", "d3c29c", "9b7f5c")
turf = [
    material("Grass blade", c)
    for c in ["668845", "608357", "459068", "778b51", "4e784b", "70a95e", "70b58a"]
]


def chip(x, y, w, d, m, chipped=True):
    pts = [
        (x - w / 2, y - d / 2),
        (x + w / 2, y - d / 2),
        (x + w / 2, y + d / 2),
        (x - w / 2, y + d / 2),
    ]
    if chipped and R(0, 4):
        k = R(0, 3)
        a, c = pts[k]
        dx = U(3, 12) * (1 if k in (0, 3) else -1)
        dy = U(3, 12) * (1 if k in (0, 1) else -1)
        pts[k : k + 1] = [(a, c + dy), (a + dx, c)] if k % 2 == 0 else [(a + dx, c), (a, c + dy)]
    slab(pts, -12, 12, m, 1.5)


def base(color=void):
    box(0, 0, -7, 94, 94, 10, color)


def flagstone(m, n):
    base()
    if n == 3:
        chip(-20, 0, 38.8, 78.8, m)
        chip(20, 0, 38.8, 78.8, m)
    else:
        chip(0, 0, 78.8, 78.8, m)
    if n in (1, 4):
        dx = U(-25, 15)
        stroke([(dx + U(-5, 5) + i * 1.25, -40 + i * 6, 0.1) for i in range(R(6, 12))], 0.53, void, 4)
    for i in range(14):
        x, y = U(-38, 38), U(-38, 38)
        box(x, y, 0.1, U(0.5, 1.9), U(0.4, 1.1), 0.2, pick(slate), 0, U(0, 3))


def tiled(m, n):
    base()
    chip(0, 0, 78.9, 78.9, m, n == 2)
    for sign in [-1, 1]:
        box(35 * sign, 0, 0.24, 1, 71, 0.4, bronze)
        box(0, 35 * sign, 0.24, 71, 1, 0.4, bronze)
        for sy in [-1, 1]:
            box(35 * sign, 35 * sy, 0.5, 6, 6, 0.65, bronze, 0, pi / 4)
            box(35 * sign, 35 * sy, 0.85, 3, 3, 0.8, gold, 0, pi / 4)


def timber(n):
    base(walnut)
    for i in range(4):
        x = -30 + i * 20
        m = pick(board)
        cut = U(-16, 24) if i == n % 4 else 41
        box(x, (-40 + cut) * 0.5, -6, 19.4, cut + 39, 12, m, 1.2)
        if cut < 41:
            box(x, (40 + cut) * 0.5, -6, 19.4, 39.6 - cut, 12, pick(board), 1.2)
        for _ in range(4):
            u = x + U(-8, 8)
            y = U(-36, 36)
            rod((u, y, 0), (u + U(-0.6, 0.6), min(y + U(8, 56), 39), 0.1), U(0.16, 0.4), bronze, 4)
        if i == n % 4:
            for s in [-1, 1]:
                disc(x + 5 * s, cut + 4, 0, 0.95, 0.6, iron, 6)


def meadow(n, dirt=False):
    base(clay if dirt else musk if n < 2 else grassdark)
    for i in range(27):
        x, y = U(-42, 42), U(-41, 41)
        if dirt:
            disc(x, y, -2.4, U(0.4, 2.4), 1, pick(rock + greenstone), 5)
        else:
            for j in range(4):
                leaf(x + U(-7, 7), y + U(-7, 7), -2, U(1, 5), U(0, tau), pick(turf))
    if not dirt:
        return
    if n in (2, 3):
        _ = U(-0.2, 0.2)
        for i in range(2):
            box(U(-17, 17), -19 + i * 37, -4, U(26, 40), U(19, 28), 8, pick(greenstone), 2, U(-0.5, 0.5))


def flood(n):
    base(water)
    for i in range(15):
        x, y = U(-38, 38), U(-38, 38)
        box(
            x, y, -1.8, U(2, 15), U(0.45, 1.25), 0.5, pick([turquoise, glass, skyblue]), 0, U(-0.27, 0.2)
        )
    for k in range(n):
        x, y = U(-26, 26), U(-26, 26)
        disc(x, y, -1.5, 10, 1.8, pick(moss[1:]), 12)
        if R(0, 1) == 1:
            for i in range(8):
                leaf(x, y, 0.5, 5, tau * i / 8, page)
            disc(x, y, 1.1, 1.5, 3, glint)


for i in range(6):
    stamp("flag" + str(i), lambda: flagstone(flag[i % 5], i), tile=True)
    stamp("plank" + str(i), lambda: timber(i), tile=True)
for i in range(4):
    stamp("pearl" + str(i), lambda: tiled(chalk[i], i), tile=True)
    stamp("lapis" + str(i), lambda: tiled(basalt[i % 3], i), tile=True)
    stamp("moss" + str(i), lambda: flagstone(greenstone[i], i), tile=True)
    stamp("lawn" + str(i), lambda: meadow(i), tile=True)
    stamp("dirt" + str(i), lambda: meadow(i, True), tile=True)
    stamp("pool" + str(i), lambda: flood(i), tile=True)


# North-facing wall cutaways. All full-height structures terminate on the Y=0
# line. Broken sidewalls use short capstones so they never conceal exits.
def battlement(kind):
    if kind == "edge":
        box(0, -29, 15, 79.5, 49, 30, pick(slate), 2.8)
        box(0, -29, 34, 80, 50, 12, pick(rock), 2)
        for i in range(2):
            growth(U(-29, 30), -24, 0.63, 42, 20)
    elif kind == "pier":
        box(0, -34, 38, 79.5, 64, 76, pick(slate), 2)
        box(0, -34, 89, 80, 66, 29, pick(rock), 1.8)
        box(0, -34, 107, 80, 69, 11, trim, 1)
        for i in range(5):
            growth(U(-28, 29), -43, 0.64, 114, 24)
        for i in range(3):
            vine(U(-32, 35), 1, 104, R(31, 101))
    elif kind == "garden":
        for i in range(16):
            x, y = U(-32, 32), U(-56, -15)
            box(
                x,
                y,
                16,
                U(16, 42),
                U(12, 42),
                U(12, 47),
                pick(rock + slate),
                1.5,
                U(-1, 1),
                U(-0.25, 0.25),
            )
        for i in range(7):
            growth(U(-35, 32), U(-64, -16), 0.83, 32, 39)
    else:
        for j in range(4):
            box(0, -24, 18 + j * 37, 80, 44, 36, pick(rock), 2)
        box(0, -25, 4, 80, 56, 9, slate[1], 1)
        box(0, -22, 149, 81, 53, 16, trim, 1.1)
        box(0, -25, 160, 80, 58, 11, pick(rock), 2)
        for j in range(R(1, 4)):
            growth(U(-27, 27), -23, 0.64, 166, 24)
            vine(U(-25, 25), 2, 151, R(46, 134))


def silk(x, y, z, m):
    rod((x - 25, y, z), (x + 25, y, z), 2.5, gold)
    wall([(x - 19, z - 2), (x + 19, z - 2), (x + 19, z - 81), (x, z - 112), (x - 19, z - 81)], y, 2, m)
    stroke(
        [
            (x - 17, y + 4, z - 2),
            (x - 17, y + 4, z - 79),
            (x, y + 4, z - 106),
            (x + 17, y + 4, z - 79),
            (x + 17, y + 4, z - 2),
        ],
        1.5,
        gold,
    )
    compass(x, y + 5, z - 50, 15, chain, gold, True)
    for side in [-24, 24]:
        disc(x + side, y, z - 4, 4, 8, bronze)


def arcade(n):
    pier(0, -36, 72, 198 if n < 3 else 95)
    for i in range(4):
        vine(U(-24, 24), -2, 220 if n < 3 else 110, R(44, 130 if n < 3 else 80))
    growth(0, -34, 0.95, 225 if n < 3 else 122)
    if n < 3:
        silk(0, 1, 174, [teal, plum, mahogany][n])


def column_leg(x, y, z, w, n):
    plinth(x, y, 0, w)
    h = z - 21
    for k in range(n):
        a = tau * k / n
        disc(
            x + w * 0.215 * cos(a),
            y + w * 0.21 * sin(a),
            33,
            w * 0.107,
            h - 33,
            rock[3] if k % 2 else trim,
            8,
            w * 0.082,
        )
    for k, rad, m in [
        (h, 0.33, bronze),
        (h + 6, 0.37, trim),
        (h + 11, 0.42, rock[2]),
        (h + 17, 0.5, trim),
    ]:
        disc(x, y, k, w * rad, 6, m, 8)


def glass_lancet(kind):
    # A pair of tall Gothic windows and an interrupted arch. The window plane
    # is tessellated in colored glass, separated by real stone and brass ribs.
    broken = kind == "ruin"
    for x in [-38, 38]:
        threshold = 171
        for u in range(-3, 3):
            left = x + u * 9
            for k in range(5):
                bot = 48 + 30 * k
                m = pick([periwinkle, rose, amber, glyph] if kind == "rose" else [glass, storm, glass])
                box(left + 4.5, -27, bot + 14, 8.6, 3, 29, m, 0.3)
        for u in [-25, 25]:
            box(x + u, -19, threshold / 2, 7, 14, threshold, trim, 1)
        for u in [-9, 10]:
            box(x + u, -24, 119, 2.5, 4, 141, bronze, 0.5)
        for k in range(4):
            z = 51 + k * 33
            stroke([(x - 23, -21, z + 2), (x, -21, z + 25), (x + 23, -21, z + 2)], 1.5, marble)
            disc(x, -21, z + 20, 3, 7, gold, 5, 1)
        wall([(x - 25, 190), (x, 227), (x + 25, 190)], -27, 3, glyph if kind == "rose" else glass)
        for r, w, m in [(16, 2.5, trim), (13.5, 1.3, bronze)]:
            ring(x, -15, 181, r, w, m, True, 24, 1.23)
        compass(x, -11, 181, 11, gold, glint, True)
        arch(x, -16, threshold, 25, 12, 23, broken and x > 0)
    box(0, -21, 19, 160, 38, 38, pick(rock), 2)
    box(0, -21, 43, 160, 43, 11, trim, 1)
    for x in [-73, 0, 73]:
        column_leg(x, -21, 167, 21, 6)
    for x in [-71, 64] if not broken else [74, 31, 5, -64]:
        growth(x, -28, 0.52, 173, 19)
        vine(x, -6, 168, R(49, 130))
    light(0, -10, 158, 24, "82cfff", 24)


def rose_window():
    # A wheel of twelve trefoils. Projection compensates for the viewing angle.
    z = 205

    def p(r, a):
        return (r * cos(a), z + 2 * r * sin(a))

    def bead(r, a, d, color, y=-17):
        x, h = p(r, a)
        ring(x, y, h, d, 1.75, bronze, True, 12, 2)
        ring(x, y + 1, h, d * 0.66, 2, color, True, 12, 2)

    for x in range(-110, 119, 20):
        h = 195 + 2 * sqrt(max(0, 120**2 - x * x))
        box(x, -57, h / 2, 19.5, 60, h, pick(slate), 2)
    for k in range(24):
        a, b = k * tau / 24, (k + 1) * tau / 24
        for r1, r2, m in [
            (0, 23, amber),
            (23, 65, periwinkle if k % 4 < 2 else rose),
            (65, 83, rose if k % 4 < 2 else periwinkle),
            (83, 96, glyph if k % 3 == 0 else amber),
        ]:
            wall(
                [p(r1, a) if r1 else (0, z), p(r2, a), p(r2, b)] + ([p(r1, b)] if r1 else []), -26, 7, m
            )
        rod((p(23, a)[0], -16, p(23, a)[1]), (p(96, a)[0], -16, p(96, a)[1]), 1.55, bronze, 6)
        bead(89, (a + b) * 0.5, 5, pick([periwinkle, rose]))
    for k in range(12):
        a = (k + 0.5) * tau / 12
        bead(63, a, 14, amber)
        bead(63, a, 8, periwinkle)
        bead(33, a, 6, glyph)
        x, h = p(68, a)
        stroke(
            [
                (p(27, a - 0.16)[0], -11, p(27, a - 0.16)[1]),
                (x, -11, h),
                (p(27, a + 0.16)[0], -11, p(27, a + 0.16)[1]),
            ],
            1.3,
            iron,
        )
    for r, w, m in [
        (19, 4, marble),
        (23, 2, bronze),
        (25, 2, trim),
        (81, 3, bronze),
        (96, 4, trim),
        (102, 3, gold),
        (106, 3, trim),
    ]:
        ring(0, -14, z, r, w, m, True, 96, 2)
    for k in range(26):
        a, b = k * pi / 26 + 0.005, (k + 1) * pi / 26 - 0.005
        wall([p(106, a), p(119, a), p(119, b), p(106, b)], -24, 18, pick(rock), 1)
    for x in [-110, 110]:
        column_leg(x, -21, 207, 37, 6)
        vine(x, -4, 198, 107)
    for side in [-1, 1]:
        for j in range(3):
            x = side * (73 + j * 9)
            growth(x, -27, 0.57, 371 - j * 17, 13)
            vine(x, -4, 360 - j * 22, R(43, 75))
    compass(0, -10, z, 16, gold, wick, True)
    box(0, -18, 9, 224, 42, 20, rock[1], 2)
    for x in [-68, 74]:
        for i in range(3):
            candle(x + i * 12, -9, 21, R(12, 39))
    light(0, -4, z, 44, "da57fe", 26)


def glasshouse():
    for x in [-80, 0, 80]:
        for i in range(4):
            for j in range(3):
                c = pick([storm, storm, glass, bottle])
                if R(0, 12) > 0:
                    box(x - 28.5 + i * 19, -41, 64 + j * 42, 18, 5, 40, c, 0.7)
        for i in range(-2, 3):
            rod((x + 19 * i, -36, 34), (x + 19 * i, -36, 175), 2, tarnish)
            rod((x + 19 * i, -36, 175), (x + 19 * i, -80, 226), 2.2, gold if i % 2 == 0 else bronze)
        for j in range(4):
            rod((x - 38, -36, 42 + j * 42), (x + 38, -36, 42 + j * 42), 2, tarnish)
        for k in [-1, 1]:
            rod((x, -36, 169), (x + k * 38, -36, 93), 2, tarnish)
        for i in range(4):
            box(x - 28.5 + i * 19, -58, 200, 18, 64, 4, storm if R(0, 2) else glass, 0.8, 0, 0, -0.86)
        box(x, -37, 26, 80, 32, 48, tarnish, 2)
        box(x, -37, 51, 80, 36, 7, gold, 1)
        for j in range(6):
            growth(x + U(-28, 28), -18, 0.6, 5, 22)
        vine(x - 19, -32, 212, R(76, 185))
    for x in [-115, -39, 39, 115]:
        box(x, -33, 83, 9, 12, 158, tarnish, 1)
        box(x, -24, 83, 4, 4, 158, gold, 0.3)
        disc(x, -34, 160, 11, 16, tarnish)
        growth(x, -44, 0.5, 175, 25)
    for i in range(18):
        growth(U(-105, 105), -79, 0.84, 232, 27)
    ring(0, -10, 170, 30, 4, bronze, True, 48, 1.54)
    compass(0, -5, 170, 27, glint, gold, True)
    for x in [-92, 72]:
        lamp(x, -5, 5, 0.71)
        for i in range(4):
            vine(x + U(-23, 23), -26, 229, R(43, 139))


def college():
    for x in [-40, 40]:
        for i in range(5):
            box(x, -54, 20 + 40 * i, 80, 34, 39, pick(rock), 2)
        box(x, -51, 203, 80, 44, 11, trim, 1.5)
        for u in [-15, 15]:
            box(x + u, -34, 102, 30, 6, 145, pick([glass, storm]), 0.4)
            for dx in [-14, 14]:
                box(x + u + dx, -28, 102, 2, 6, 145, bronze)
        for z in range(30, 179, 24):
            box(x, -25, z, 63, 4, 3, bronze)
        box(x, -24, 31, 76, 13, 7, trim, 0.8)
        wall([(x - 32, 170), (x + 32, 170), (x, 217)], -38, 14, burl)
        for side in [-1, 1]:
            rod((x + 36 * side, -27, 170), (x, -27, 216), 3, trim)
        ring(x, -21, 188, 8, 1.5, gold, True, 12, 1.39)
    for x in [-74, 1, 74]:
        column_leg(x, -15, 202, 20, 6)
    for x in [-71, -41, 62]:
        vine(x, -11, 210, R(65, 183))
        growth(x, -38, 0.66, 212, 38)


for i in range(3):
    for key in ["edge", "pier", "garden", "bay"]:
        stamp(key + str(i), lambda: battlement(key))
for i in range(4):
    stamp("column" + str(i), lambda: arcade(i))
for mode in ["rose", "ruin", "abbey"]:
    stamp(mode, lambda: glass_lancet(mode))
stamp("wheel", rose_window)
stamp("glasshouse", glasshouse)
stamp("college", college)
for i in range(2):

    def spines():
        shelf(0)
        if i:
            for x in [-57, -42, -24]:
                candle(x, 230, 236, R(26, 44))
            bookpile(42, 235, 237, 3)
        else:
            for x in [-55, -7, 44]:
                bookpile(x, 219, 237, R(1, 3))
        light(0, 293, 148, 56, "ffad59", 29)

    stamp("stack" + str(i), spines, y=261)


# Floors carry compass points, brass inlay and cardinal bands. The return
# medallion leaves space at its centre for the interactive transport glyph.
def medallion():
    for r, b, m in [
        (125, 2, bronze),
        (121, 1, gold),
        (107, 1.6, bronze),
        (89, 1, bronze),
        (63, 1.1, gold),
        (58, 1, bronze),
        (29, 2, gold),
    ]:
        ring(0, 0, 1, r, b, m, False, 88, D)
    for i in range(48):
        a = i * tau / 48
        rod(
            (cos(a) * (105 if i % 3 == 0 else 112), D * sin(a) * (105 if i % 3 == 0 else 112), 1),
            (cos(a) * 120, D * sin(a) * 120, 1),
            1.15,
            gold if i % 3 == 0 else bronze,
        )
        if i % 6 == 0:
            box(100 * cos(a), 100 * D * sin(a), 1.6, 10, 10, 2, bronze, 0.45, pi / 4)
            box(100 * cos(a), 100 * D * sin(a), 2.7, 5, 5, 1, gold, 0, pi / 4)
    compass(0, 0, 1.45, 93, bronze, gold)
    disc(0, 0, 2, 26, 1, bronze, 24)
    disc(0, 0, 3, 21, 1, marble, 24)
    compass(0, 0, 4.2, 20, gold, chain)


def carpet_panel(m, runner=False):
    width = 142 if runner else 184
    depth = 82 if runner else 165
    w = width * 0.5 - 4
    d = depth * 0.5 - 3
    box(0, 0, 0.5, width, depth, 1, m)
    for f, c in [(0, gold), (5, bronze), (14, gold)]:
        for s in [-1, 1]:
            box(s * (w - f), 0, 1.3, 1.5, depth if runner else 2 * d - 2 * f, 0.6, c)
            if not runner:
                box(0, s * (d - f), 1.3, 2 * w - 2 * f, 1.75, 0.6, c)
    for side in [-1, 1]:
        for i in range(-4, 5):
            if runner:
                if abs(i) < 4:
                    box(side * (w - 9), i * 12, 1.5, 5, 5, 1, bronze, 0, pi / 4)
            else:
                box(i * 18, side * (d - 9), 1.4, 6, 6, 1, bronze, 0, pi / 4)
                for k in range(-1, 2):
                    box(i * 18 + k * 6, side * (d + 6), 1, 2.6, 10, 1, palest)
    pts = [(-w + 20, 0, 1.5), (0, -d + 21, 1.5), (w - 20, 0, 1.5), (0, d - 21, 1.5), (-w + 20, 0, 1.5)]
    stroke(pts, 1.1, bronze)
    compass(0, 0, 1.6, 14 if runner else 38, bronze, gold)
    if not runner:
        disc(0, 0, 2.2, 8, 1, gold, 12)
        disc(0, 0, 3.3, 5, 1, teal, 12)
        for radius in [47, 50]:
            ring(0, 0, 1.7, radius, 1, gold, False, 48, D)


def writing():
    for x in [-72, 72]:
        for y in [-33, 33]:
            box(x, y, 39, 15, 15, 78, walnut, 2)
            box(x, y, 9, 20, 19, 9, bronze, 1)
    box(0, 34, 60, 170, 9, 23, burl, 2)
    for z, w, h, m in [(72, 187, 12, oak), (81, 191, 7, burl), (87, 183, 6, oak)]:
        box(0, 0, z, w, 92, h, m, 1.7, 0, 0, -0.22)
    box(0, 44, 80, 191, 7, 10, burl, 0.8)
    manuscript(0, 1, 92, 1.22)
    lamp(-71, -21, 97, 1.15)
    disc(72, 13, 89, 10, 15, gold, 10, 6)
    disc(72, 13, 104, 5, 1, ink)
    rod((72, 13, 104), (93, -15, 145), 1.3, chain)
    solid([(78, 4, 116), (81, -15, 143), (97, -19, 151), (92, -3, 130)], [(0, 1, 2, 3)], page)
    light(-3, 25, 154, 41, "ffcb76", 25)


def bottle_on(x, y, z, h, r, color):
    disc(x, y, z, r * 0.8, 5, iron, 10, r)
    disc(x, y, z + 5, r, h * 0.5, color, 12, r * 0.91)
    disc(x, y, z + h * 0.5 + 5, r * 0.91, h * 0.17, color, 12, r * 0.43)
    disc(x, y, z + h * 0.67 + 5, r * 0.43, h * 0.2, color, 12)
    disc(x, y, z + h * 0.87 + 5, r * 0.48, 3, gold, 12)
    disc(x, y, z + h * 0.87 + 8, r * 0.28, 5, oak, 12)


def laboratory():
    for x in [-65, 0, 65]:
        box(x, -33, 58, 9, 10, 116, mahogany, 1)
        for y in [-24, 20]:
            box(x, y, 35, 8, 10, 66, tarnish, 1)
            box(x, y, 5, 15, 15, 8, gold, 1)
    for z, d in [(30, 57), (68, 62), (115, 15)]:
        y = -30 if z == 115 else -1
        box(0, y, z, 146, d, 11, mahogany, 1.7)
        box(0, y + d * 0.5, z, 146, 3, 4, gold)
    for i in range(9):
        bottle_on(i * 14 - 56, -30, 122, U(18, 33), 6, pick([bottle, tarnish, rose, teal, amber]))
    for i in range(3):
        bottle_on(28 + 14 * i, 10, 73, U(22, 51), 8, pick([bottle, rose, teal]))
    bottle_on(-40, -4, 73, 57, 14, glyph)
    for i in range(5):
        disc(-40, 8, 76 + i * 10, 14, 2, bronze, 12)
    stroke(
        [(-40, -4, 112), (-40, -4, 164), (-32, -4, 172), (-8, -4, 172), (1, -4, 158), (1, 3, 107)],
        2,
        gold,
    )
    bottle_on(1, 4, 73, 35, 9, amber)
    rod((-28, -13, 75), (-28, -13, 163), 3, bronze, 8)
    bookpile(0, 23, 31, 3)
    light(-39, 10, 131, 16, "7fdbff", 13)


def stand():
    for z, r, h, m in [
        (0, 25, 6, iron),
        (6, 21, 5, gold),
        (11, 15, 7, bronze),
        (18, 9, 73, tarnish),
        (91, 15, 8, gold),
        (99, 27, 5, bronze),
    ]:
        disc(0, 0, z, r, h, m, 10)
    for i in range(6):
        candle(17 * cos(tau * i / 6), 17 * D * sin(tau * i / 6), 103, R(32, 67))
    candle(0, 0, 104, 78)


def pew():
    for x in [-44, 44]:
        box(x, 0, 28, 9, 40, 52, oak, 1.4)
        box(x, -14, 42, 11, 9, 84, burl, 1)
        box(x, -14, 84, 15, 14, 7, gold, 1)
    box(0, 0, 36, 90, 35, 9, burl, 2)
    box(0, 1, 44, 82, 26, 6, plum, 1)
    for x in [-34, -22, -10, 2, 14, 26, 36]:
        box(x, -13, 55, 8, 7, 39, oak, 1.2, 0, U(-0.14, 0.1))
    box(22, -14, 73, 38, 9, 9, burl, 1)
    box(-14, -14, 73, 32, 10, 11, burl, 1, 0, 0.12)
    bookpile(20, 10, 46, 1)


def orrery():
    # A brass ring sphere, with an ocean globe mounted on a turned base.
    for z, r, h, m in [
        (0, 40, 9, mahogany),
        (9, 36, 4, gold),
        (13, 24, 10, bronze),
        (23, 13, 36, teal),
        (59, 19, 6, gold),
        (65, 27, 9, bronze),
    ]:
        disc(0, 0, z, r, h, m, 16)
    z = 132
    for i in range(-5, 5):
        a = i * pi / 10
        b = (i + 1) * pi / 10
        disc(
            0,
            0,
            z + 34 * sin(a),
            34 * cos(a),
            34 * (sin(b) - sin(a)),
            pick([teal, bottle]),
            32,
            34 * cos(b),
        )
    for i in range(3):
        angle = i * 0.51 + 1.18
        line = [
            (44 * cos(a), 44 * sin(a) * cos(angle), z + 44 * sin(a) * sin(angle))
            for a in [k * tau / 56 for k in range(57)]
        ]
        stroke(line, 1.4, gold)
    for angle in [0.41, 1.25]:
        line = [
            (56 * cos(a) * cos(angle), 56 * cos(a) * sin(angle), z + 56 * sin(a))
            for a in [k * tau / 64 for k in range(65)]
        ]
        stroke(line, 2.3, chain)
    ring(0, 0, z, 62, 3.5, bronze, False, 64, D)
    for i in range(36):
        a = tau * i / 36
        rod((58 * cos(a), 58 * D * sin(a), z), (66 * cos(a), 66 * D * sin(a), z), 1.2, gold)
    disc(0, 0, z + 56, 4, 16, gold)
    disc(0, 0, z + 72, 5, 7, amber, 8, 1)


def crate():
    box(0, 0, 11, 66, 46, 21, walnut, 1)
    for k in range(3):
        for s in [-1, 1]:
            box(0, s * 23, 8 + 12 * k, 69, 4, 9, burl, 1)
            box(s * 32, 0, 8 + 12 * k, 4, 45, 9, oak, 1)
    for s in [-1, 1]:
        for t in [-1, 1]:
            box(s * 28, t * 23, 19, 7, 7, 38, bronze, 1)
    for x in [-20, 0, 20]:
        box(x, 0, 24, 16, 36, 12, clay, 2)
        growth(x, 0, 0.57, 33, 22)
        box(x, -4, 47, 12, 3, 22, palest, 0.3, 0, 0.17)


def planter():
    for z, r, h, m, t in [
        (0, 19, 8, tarnish, 23),
        (8, 23, 35, burl, 31),
        (43, 35, 9, bronze, 35),
        (52, 30, 0.8, clay, 30),
    ]:
        disc(0, 0, z, r, h, m, 12, t)
    growth(0, 0, 1.03, 52, 66)
    for i in range(5):
        x, y = U(-20, 20), U(-17, 17)
        flower(x, y, 52, R(21, 47), pick(petals[:3]))
    for x in [-13, 11]:
        vine(x, 30, 54, R(30, 51))


def flower(x, y, z, h, m):
    rod((x, y, z), (x, y, z + h), 0.8, turf[3])
    for j in range(6):
        leaf(x, y, z + h, 7, tau * j / 6, m)
    disc(x, y, z + h + 4, 2.9, 3, glint, 8)


def bouquet(color):
    for i in range(55):
        x, y = U(-32, 32), U(-16, 16)
        leaf(x, y, 2, U(4, 18), U(0, tau), pick(turf))
    for i in range(10):
        flower(U(-29, 29), U(-11, 11), 2, U(7, 24), pick([color, color, color, page]))


def canopy(s):
    # Branch and blossom silhouettes break up the otherwise rectangular edge of the gardens.
    for i in range(6):
        a = tau * i / 6
        ex, ey = U(34, 58) * cos(a), U(29, 49) * sin(a)
        rod((0, 0, 0), (ex, ey, 0), 9, bark, 7, 1.2)
    rod((0, 0, 1), (0, -8, 93), 18, bark, 8, 7)
    for i in range(9):
        a = tau * i / 9
        x, y = U(19, 53) * cos(a), U(14, 43) * sin(a) - 6
        h = U(82, 131)
        rod((0, -5, 47), (x, y, h), 5, bark, 7, 1.4)
        for j in range(45):
            leaf(
                x + U(-19, 19),
                y + U(-16, 16),
                h + U(-7, 11),
                U(6, 23),
                U(0, tau),
                pick(
                    [moss[2], turf[2], *moss]
                    if s == 0
                    else [raspberry, lavender, page, moss[4], moss[3], turf[1]]
                ),
            )
        if i < 4:
            vine(x, y, h, R(31, 113))
            if s:
                flower(x, y, h, 20, pick([lavender, raspberry]))
    growth(0, 4, 1.18, 3, 69)


def statue():
    # An owl, wings folded around a stone book, one chipped ear.
    plinth(0, 0, 0, 82)
    disc(0, 0, 34, 31, 12, rock[2])
    disc(0, 0, 46, 27, 48, whitestone, 12, 32)
    disc(0, 0, 94, 32, 31, trim, 12, 26)
    for side in [-1, 1]:
        disc(21 * side, -3, 113, 10, 14 if side < 0 else 29, whitestone, 6, 2)
        for i in range(4):
            disc((23 + i * 2) * side, 6 - i * 5, 52 + i * 7, 7, 38 - i * 6, rock[1], 8, 12)
        for r, m, dy in [(14, whitestone, 0), (8, slate[0], 2), (3, trim, 3)]:
            rod((side * 14, 20, 109), (side * 14, 28 + dy, 109), r, m, 12)
    disc(0, 30, 88, 0.2, 16, gold, 5, 7)
    box(0, 30, 60, 49, 16, 32, rock[1], 2)
    box(0, 39, 60, 42, 3, 24, whitestone, 0.6)
    box(0, 42, 60, 3, 2, 27, trim)
    for i in [-24, 18]:
        vine(i, 23, 98, 70)
    growth(0, 15, 0.7, 0, 33)


def scatter(kind):
    if kind == "books":
        bookpile(0, 0, 2, R(1, 4))
        bookpile(27, 10, 0, R(1, 3))
    if kind == "folio":
        for i in range(3):
            x, y = U(-28, 28), U(-22, 22)
            a = U(-1, 1)
            box(x, y, 1.4 + i * 1.1, 23, 32, 0.67, page, 0, a)
            for k in range(-9, 11, 3):
                box(x - sin(a) * k, y + cos(a) * k, 1.95 + i * 1.1, U(7, 16), 0.86, 0.24, oak, 0, a)
    if kind == "shards":
        for i in range(14):
            rubble(U(-30, 30), U(-17, 18), U(2, 12))
    if kind == "fallen":
        for i in range(12):
            x, y = U(-29, 29), U(-17, 18)
            box(
                x,
                y,
                10 + U(0, 11),
                U(13, 31),
                U(11, 26),
                U(13, 26),
                pick(rock),
                1.6,
                U(-1, 1),
                U(-0.3, 0.3),
            )
        growth(0, 0, 0.89, 27, 25)
    if kind == "leaves":
        for i in range(13):
            leaf(
                U(-35, 34), U(-33, 34), 0.4, U(3, 10), U(0, tau), pick([bronze, moss[3], burl, turf[1]])
            )
    if kind == "candles":
        for x, y, h in [(-14, -6, 32), (7, -13, 43), (19, 4, 25)]:
            candle(x, y, 0, h)
    if kind == "vines":
        for i in range(3):
            growth(U(-22, 22), U(-11, 12), U(0.5, 0.9), 1, 27)


stamp("return", medallion)
for i, m in enumerate([carpet, teal, plum]):
    stamp("rug" + str(i), lambda: carpet_panel(m))
stamp("runner", lambda: carpet_panel(plum, True))
stamp("desk", writing)
stamp("lab", laboratory)
stamp("stand", stand)
stamp("pew", pew)
stamp("sphere", orrery)
stamp("crate", crate)
stamp("urn", planter)
stamp("owl", statue)
stamp("lamp", lambda: lamp(0, 0, 0, 0.83))
for i in range(2):
    stamp("canopy" + str(i), lambda: canopy(i))
for i in range(3):
    stamp("flowers" + str(i), lambda: bouquet(petals[i * 2]))
for item in ["shards", "fallen", "candles", "folio", "books", "vines", "leaves"]:
    for i in range(1 if item == "candles" else 3):
        stamp(item + str(i), lambda: scatter(item))


# Ornamental threshold borders. Pairs and mirrored lines echo the portico,
# orrery and rose window even in broad open rooms far from a wall.
def ribbon(vertical=False, metal=False):
    for i in [-1, 1]:
        for k, w, m in [(6, 2, gold if metal else trim), (10, 1, bronze)]:
            if vertical:
                box(i * k, 0, 0.6, w, 82, 1, m)
            else:
                box(0, i * k, 0.6, 82, w, 1, m)
    box(0, 0, 1.2, 9, 9, 1, bronze, 0.33, pi / 4)
    box(0, 0, 1.7, 5, 5, 1, gold if metal else turquoise, 0, pi / 4)


def small_astro():
    # Mosaic circular bands around the quadrangle gnomon.
    for r, b, m in [(171, 2, bronze), (165, 1.8, gold), (159, 1, bronze), (142, 1, bronze)]:
        ring(0, 0, 1, r, b, m, False, 96, D)
    for i in range(48):
        a = (i + 0.5) * tau / 48
        r1 = 143 if i % 2 == 0 else 151
        rod((r1 * cos(a), r1 * D * sin(a), 1), (160 * cos(a), 160 * D * sin(a), 1), 1.4, gold, 6)
        if i % 6 == 0:
            box(168 * cos(a), 168 * D * sin(a), 2, 11, 11, 2, bronze, 0.7, pi / 4)
            disc(168 * cos(a), 168 * D * sin(a), 3, 5, 1, turquoise, 8)


def astrolabe():
    # A speaking instrument of brass, telescope and tracked star chart.
    for i in range(3):
        a = tau * i / 3 + 0.49
        x, y = 35 * cos(a), 35 * sin(a)
        rod((x, y, 1), (0, 0, 96), 5, mahogany, 8, 3)
        disc(x, y, 0, 6, 7, gold)
    disc(0, 0, 95, 13, 11, bronze)
    for a, b, r, m in [
        (0, 1, 10, tarnish),
        (0.42, 1.2, 15, bronze),
        (0.45, 1.14, 15.2, teal),
        (0.78, 1.65, 19, tarnish),
        (0.84, 1.57, 20, bronze),
        (1.5, 1.68, 22, gold),
        (1.65, 1.7, 18, glass),
        (-0.3, 0.02, 7, gold),
    ]:
        rod((-38 + 62 * a, 15 - 22 * a, 86 + a * 41), (-38 + 62 * b, 15 - 22 * b, 86 + b * 41), r, m, 16)
    bookpile(-53, -12, 2, 4)


def beam_arch():
    for side in [-1, 1]:
        x = side * 94
        column_leg(x, -17, 151, 46, 8)
        for y in [-10, -17]:
            vine(x + U(-15, 15), y, 159, R(51, 132))
    arch(0, -19, 152, 89, 18, 38, True)
    for x in [-78, 84]:
        growth(x, -17, 0.64, 202, 36)


def seed_bench():
    box(0, 0, 29, 151, 55, 52, oak, 2)
    for x in range(-70, 71, 12):
        box(x, 27, 25, 9, 3, 51, burl)
    for z in [5, 46]:
        box(0, 30, z, 152, 4, 7, bronze, 1)
    box(0, 0, 56, 154, 58, 8, walnut, 1)
    for i in range(12):
        x = i * 11 - 58
        bottle_on(x, -15, 59, U(21, 55), 5, pick([tarnish, bottle, rose, amber]))
        if i % 3 == 0:
            flower(x, -15, 106, 17, pick([page, lavender, raspberry]))
    for x in [-58, 0, 42]:
        growth(x, 10, 0.7, 62, 31)
    for x in [-51, 14]:
        vine(x, 32, 61, 51)


def ferns():
    for i in range(9):
        a = i * tau / 9
        length = U(29, 52)
        dz = U(7, 46)
        prev = (0, 0, 1)
        for j in range(1, 10):
            k = j / 9
            x, y, z = length * k * cos(a), length * k * sin(a), dz * k + sin(k * pi) * 16
            rod(prev, (x, y, z), 0.72, turf[3], 5)
            for s in [-1, 1]:
                leaf(x, y, z, 13 - 9 * k, a + s * 1.2, pick(turf))
            prev = (x, y, z)


stamp("border", lambda: ribbon(False, True))
stamp("vertical", lambda: ribbon(True, True))
stamp("sky", small_astro)
stamp("telescope", astrolabe)
stamp("portal", beam_arch)
stamp("seedbank", seed_bench)
stamp("ferns", ferns)


# A second set of natural borders and low, fractured remnants. These have no
# rectangular ground plane. They overhang the joins in lawns, pools and paths.
def floral_border(n, vertical):
    for i in range(79):
        u, v = U(-39, 39), U(-6, 6)
        x, y = (v, u) if vertical else (u, v)
        a = U(0, tau)
        m = pick(turf if n == 0 else turf + moss)
        leaf(x, y, U(1, 3), U(2, 11), a, m)
    for i in range(7 if n == 1 else 3):
        u, v = U(-36, 36), U(-2, 2)
        x, y = (v, u) if vertical else (u, v)
        flower(x, y, 0, 4, pick([page, skyblue, glint]))


def pool_piece(n):
    pts = []
    for i in range(23):
        a = tau * i / 23
        radius = U(33, 42)
        x, y = cos(a) * radius * 1.11, sin(a) * radius * 0.98
        pts.append((x, y))
        if i % 3 == 0:
            rubble(x, y, U(2, 5))
            for j in range(4):
                leaf(x + U(-3, 3), y + U(-3, 3), U(0, 2), U(3, 9), U(0, tau), pick(turf))
    slab(pts, -2, 2, water, 0.9)
    for i in range(17):
        u = U(0, tau)
        x, y = cos(u) * U(2, 27), sin(u) * U(2, 28)
        box(x, y, 0.7, U(2, 9), U(0.55, 1.75), 0.7, pick([turquoise, glass, skyblue]), 0, U(-0.18, 0.18))
    for i in range(n + 1):
        a = tau * (i + 0.3) / (n + 1)
        x, y = cos(a) * 21, sin(a) * 18
        disc(x, y, 0.45, U(7, 10), 1.8, pick(moss[1:]), 12)
        if i == n:
            for j in range(8):
                leaf(x, y, 2, 5, tau * j / 8, page)
            disc(x, y, 3, 1.5, 3, glint)


def hanging_fall():
    for x in [-43, -18, 8, 28]:
        growth(x, -11, 0.56, 0, 32)
        vine(x, 0, 0, R(40, 112))


def balustrade():
    # Low southern sill with a row of arches. The sculpted architrave
    # continues through adjacent bays, to break up the block seams.
    box(0, -44, 5, 81, 23, 10, slate[0], 1.3)
    for x in [-27, 0, 27]:
        for z, r, h, m, r2 in [(10, 8, 6, trim, 7), (16, 6, 17, rock[1], 2.7), (33, 3, 10, rock[1], 7)]:
            disc(x, -44, z, r, h, m, 8, r2)
    box(0, -44, 45, 81, 20, 7, slate[2], 1.3)
    box(0, -44, 51, 82, 23, 7, trim, 1)
    box(0, -44, 54, 82, 9, 2, bronze, 0.7)


def ficus():
    for a in [0, 1.8, 3.8]:
        x, y = 29 * cos(a), 21 * sin(a)
        rod((0, 0, 30), (x, y, 90), 4, bark, 8, 2)
        for j in range(120):
            dx = U(-31, 31)
            dy = U(-30, 30)
            z = 109 - (dx * dx + dy * dy) * 0.024 + U(-7, 12)
            leaf(x + dx, y + dy, z, U(6, 16), U(0, tau), pick(turf + moss[:4]))
    for i in range(12):
        flower(U(-26, 26), U(-21, 21), 99, 8, pick([glint, vermilion, raspberry]))
    disc(0, 0, 0, 24, 5, bronze)
    disc(0, 0, 5, 21, 23, tarnish, 10, 30)
    disc(0, 0, 28, 32, 5, gold)
    disc(0, 0, 33, 26, 2, clay)
    growth(0, 0, 0.75, 32, 27)


def candle_rail():
    for x in [-72, -26, 27, 73]:
        box(x, -23, 39, 9, 31, 70, walnut, 1)
        disc(x, -14, 70, 6, 12, gold, 7, 2)
    box(0, -18, 56, 157, 38, 11, burl, 1)
    box(0, 3, 58, 158, 5, 4, bronze, 0.7)
    box(0, 3, 59, 157, 2, 1.8, chain)
    box(0, -16, 23, 157, 34, 7, mahogany)
    for x in [-62, -39, -17, 7, 35, 55]:
        candle(x, -22, 64, R(19, 52))
        box(x, -19, 37, 17, 27, 22, pick(leather), 0.6)
    for x in [-34, -11, 18, 52]:
        candle(x, -5, 64, R(8, 29))
    for j in range(6):
        growth(U(-72, 72), -13, 0.54, 3, 25)


def monastic_shelf():
    for x in [-60, -20, 20, 60]:
        box(x, -21, 68, 10, 44, 134, walnut, 1)
    for z in [8, 44, 84, 124]:
        box(0, -21, z, 153, 48, 7, oak, 1)
        box(0, 3, z, 153, 3, 2, gold, 1)
    for x in [-60, -23, 23, 60]:
        for z in [13, 48, 88]:
            bookpile(x, -13, z, R(1, 3))
    for x in [-54, -32, -4, 22, 51]:
        box(x, -22, 146, 21, 25, U(28, 40), pick(leather), 0.9)
        box(x, -6, 148, 20, 6, 4, gold)
    vine(49, 5, 127, 91)
    vine(-27, 4, 125, 65)


def aisle_pier():
    # Remnants of a stone choir screen and its fallen drum, embedded in the floor.
    plinth(0, 0, 0, 78)
    for i in range(10):
        x, y = 18 * cos(i * tau / 10), 18 * sin(i * tau / 10)
        disc(x, y, 27, 6, R(33, 65), pick([rock[1], rock[2], trim]), 8, 5)
    for i in range(13):
        rubble(U(-41, 49), U(-36, 44), U(3, 13))
    growth(-12, 15, 0.86, 5, 53)
    for x in [17, 30]:
        candle(x, 17, 36, R(9, 27))


for i in range(2):
    stamp("fringe" + str(i), lambda: floral_border(i, False))
    stamp("bank" + str(i), lambda: floral_border(i, True))
for i in range(4):
    stamp("water" + str(i), lambda: pool_piece(i))
stamp("creeper", hanging_fall)
stamp("rail", balustrade)
stamp("orchard", ficus)
stamp("votives", candle_rail)
stamp("cabinet", monastic_shelf)
stamp("broken", aisle_pier)


def detail_pass(names, width, density, preview):
    """Render a few small pieces at close-up scale, including world normals."""
    global W
    W = width
    for name in list(pieces):
        if name not in names:
            del pieces[name]
    assert set(names) == set(pieces)
    atlas("detail", "detail", density=density, save_master=not preview)


def atlas(file="archive", metadata="frames", *, supersample=1, save_master=False, last_row=(), density=1):
    # Bin pack by descending height with generous gutters for accurate per-asset
    # bounce and extra space under tall arches for their shadow.
    global H
    rows = []
    records = {}
    # A late addition can grow the final row without moving the old sprites
    # through their world-space woodgrain, plaster and stone materials.
    order = sorted(pieces, key=lambda name: (name in last_row, -pieces[name][1]))
    for key in order:
        w, h, ox, oy, s, x, y, data, lum = pieces[key]
        candidates = rows[-1:] if key in last_row else rows
        row = next((r for r in candidates if r["x"] + w + 16 <= W), None)
        if not row:
            row = {"x": 24, "y": sum(r["h"] + 46 for r in rows) + 24, "h": h}
            rows.append(row)
        row["h"] = max(row["h"], h)
        records[key] = dict(left=row["x"], top=row["y"], w=w, h=h, ox=ox, oy=oy)
        row["x"] += w + 40
    H = (sum(r["h"] + 46 for r in rows) + 63) // 64 * 64
    print(f"Packed {len(records)} forms onto {W} x {H}", flush=True)
    if H > W:
        raise ValueError("Atlas too high")
    camera.ortho_scale = W / 64
    scene.render.resolution_x, scene.render.resolution_y = W * density, H * density
    (args.out / f"{metadata}.json").write_text(json.dumps(records, separators=(",", ":")) + "\n")
    if args.layout:
        return
    for key, (w, h, ox, oy, s, x, y, data, lum) in pieces.items():
        dest = records[key]
        dx, dy = dest["left"] + ox - x * s, dest["top"] + oy - y * s
        # Move different shelves along the viewing ray to keep most of their
        # shadows from overlapping. It leaves projected coordinates unchanged.
        retreat = (H - dest["top"]) * 0.45
        # Raise all ground samples together along the orthographic viewing
        # ray. No neighboring tree or pier can cast a shadow on a repeat tile.
        if key.startswith(
            (
                "tile",
                "flag",
                "plank",
                "pearl",
                "lapis",
                "lawn",
                "dirt",
                "pool",
                "moss",
                "runner",
                "border",
                "vertical",
                "sky",
                "return",
                "rug",
            )
        ):
            retreat = 1630
        if density > 1 and len(pieces) == 1:
            # A single close-up model has no neighbors to cast shadows.
            # Keep its local ground at Z=0 for inspection in Blender.
            retreat = 0

        def to_world(a, b, c):
            return world(a * s + dx, b * s + dy + retreat * 0.5, c * s + retreat)

        for thickness, (v, f, m) in data.items():
            verts, faces, mats = batches[round(thickness * s, 2)]
            base = len(verts)
            verts.extend(to_world(*p) for p in v)
            faces.extend(tuple(base + i for i in face) for face in f)
            mats.extend(m)
        for a, b, c, power, color, rad in lum:
            light_data = bpy.data.lights.new("Wick", "POINT")
            light_data.energy = power * s * s
            light_data.color = rgba(color)[:3]
            light_data.shadow_soft_size = rad * s / 64
            ob = bpy.data.objects.new("Wick", light_data)
            scene.collection.objects.link(ob)
            ob.location = to_world(a, b, c)
    pieces.clear()

    for name, color, energy, angle, direction in [
        ("Clerestory", "d3e4ff", 2.0, 0.28, (-0.47, 0.46, 1.15)),
        ("Bounce", "fff1d5", 1.2, 0.47, (0.21, -1.24, 0.69)),
    ]:
        sun = bpy.data.lights.new(name, "SUN")
        sun.energy = energy
        sun.color = rgba(color)[:3]
        sun.angle = angle
        ob = bpy.data.objects.new(name, sun)
        scene.collection.objects.link(ob)
        ob.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()

    for bevel, (verts, faces, mats) in batches.items():
        me = bpy.data.meshes.new("Masonry and fittings")
        me.from_pydata(verts, [], faces)
        indices = {m: i for i, m in enumerate(dict.fromkeys(mats))}
        for m in indices:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", [indices[m] for m in mats])
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(me)
        bm.free()
        me.update()
        obj = bpy.data.objects.new("Lamplight", me)
        scene.collection.objects.link(obj)
        if bevel:
            modifier = obj.modifiers.new("Worn edges", "BEVEL")
            modifier.width = bevel / 64
            modifier.segments = 2
            modifier.use_clamp_overlap = False

    scene.render.resolution_percentage = 100 * supersample
    scene.render.filepath = str(args.out / f"{file}.png")
    if save_master:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out / f"{file}.blend"), compress=True)
    bpy.ops.render.render(write_still=True)
    if args.preview:
        return
    # World axes +X east, +Y north and +Z up match Phaser's normal sampler.
    # The still floor therefore encodes exactly as (128, 128, 255).
    normal = bpy.data.materials.new("Surface normals")
    normal.use_nodes = True
    nodes = normal.node_tree.nodes
    links = normal.node_tree.links
    nodes.clear()
    geom = nodes.new("ShaderNodeNewGeometry")
    encode = nodes.new("ShaderNodeVectorMath")
    encode.operation = "MULTIPLY_ADD"
    encode.inputs[1].default_value = (0.5, 0.5, 0.5)
    encode.inputs[2].default_value = (0.5, 0.5, 0.5)
    emit = nodes.new("ShaderNodeEmission")
    output = nodes.new("ShaderNodeOutputMaterial")
    links.new(geom.outputs["Normal"], encode.inputs[0])
    links.new(encode.outputs[0], emit.inputs[0])
    links.new(emit.outputs[0], output.inputs["Surface"])
    bpy.context.view_layer.material_override = normal
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 0
    scene.cycles.use_denoising = False
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(args.out / f"{file}-normal.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    atlas()
