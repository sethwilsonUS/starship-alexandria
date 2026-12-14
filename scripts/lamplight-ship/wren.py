"""Twelve o'clock. A little brass wren on the pin of the Meridian clock.
Coordinates are in the local frame of each articulated part. A complete
revolution returns to pose 0 on frame 96, which is not packed twice.
"""

import argparse
import json
import os
import sys
import time
from math import cos, pi, sin, radians as rad
from pathlib import Path

import bpy
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument("--inputs", type=Path)
parser.add_argument("--out", type=Path, required=True)
parser.add_argument("--size", type=int, default=672)
parser.add_argument("--samples", type=int, default=144)
parser.add_argument("--frames", nargs="+", type=int)
parser.add_argument("--blend", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])
args.out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
data = bpy.data
scene.world = data.worlds.new("In the alcove")
scene.world.use_nodes = True
world = scene.world.node_tree.nodes["Background"]
world.inputs[0].default_value = (0.16, 0.245, 0.436, 1)
world.inputs[1].default_value = 0.543
scene.render.engine = "CYCLES"
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_x = scene.render.resolution_y = args.size
scene.render.resolution_percentage = 100
scene.render.fps = 20
scene.render.filter_size = 1.22
scene.render.use_persistent_data = True
scene.cycles.max_bounces = 5
scene.cycles.glossy_bounces = 3
scene.cycles.samples = args.samples
scene.cycles.sample_clamp_indirect = 3
scene.cycles.adaptive_threshold = 0.013
scene.cycles.use_denoising = True
scene.cycles.seed = 374
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
report = {}
if args.inputs or os.getenv("COLAB_FORCE_REQUIRE_GPU"):
    from blender_device_setup import configure_cycles_gpu

    report = configure_cycles_gpu(scene, samples=args.samples)
    if sys.platform == "linux" and (not report["gpu_active"] or report["backend"] not in ("OPTIX", "CUDA")):
        raise RuntimeError("Wren production requires GPU")


def finish(name, hex, metal=0.72, rough=0.292, glow=0):
    m = data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    rgb = tuple((int(hex[i : i + 2], 16) / 255) ** 2.2 for i in [0, 2, 4]) + (1,)
    p.inputs["Base Color"].default_value = rgb
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = 0.24
    if glow:
        p.inputs["Emission Color"].default_value = rgb
        p.inputs["Emission Strength"].default_value = glow
    return m


brass = finish("Brush-polished brass", "dd802c")
gold = finish("Burnished edge", "ffce6b", 0.616, 0.251)
copper = finish("Rose copper", "a34c1e", 0.584)
blue = finish("Kingfisher enamel", "099fa9", 0.346)
tide = finish("Baked enamel", "1b5976", 0.317)
ink = finish("Blued pin", "0d1d32", 0.58)
jet = finish("Jet", "090d1c", 0.037, 0.104)
ivory = finish("Fired cream", "ffe1a0", 0.204)
white = finish("Watch light", "fff4c7", 0.131, 0.24, 2.4)
verm = finish("Garnet", "bb3622", 0.38)


def part(name, loc, parent=None):
    obj = data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.parent = parent
    obj.location = loc
    obj.empty_display_size = 0.056
    return obj


def skin(parent, material, loc, rot=(0, 0, 0)):
    obj = bpy.context.object
    obj.name = material.name
    obj.parent = parent
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(material)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def oval(parent, m, loc, scale, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=44, ring_count=22)
    obj = skin(parent, m, loc, rot)
    obj.scale = scale
    return obj


def rim(parent, m, loc, r, b, rot=(pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=b, major_segments=48, minor_segments=10)
    return skin(parent, m, loc, rot)


def hinge(parent, m, a, b, r, r2=None):
    d = Vector(b) - Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    obj = skin(parent, m, (Vector(a) + Vector(b)) / 2, d.to_track_quat("Z", "Y").to_euler())
    for face in obj.data.polygons:
        if len(face.vertices) > 4:
            face.use_smooth = False
    return obj


feet = part("Pivot", (0, 0, 0))
body = part("Bellows", (0.003, 0, 0.326), feet)
head = part("Crown", (-0.361, 0, 1.064), body)
tail = part("Fan", (0.448, 0, 0.537), body)
bill = part("Chirp", (-0.412, 0, -0.021), head)
eyes = []
wings = []
for side in [-1, 1]:
    # The solid shaft is part of the set. Only the split collars travel.
    y = 0.135 * side
    hinge(feet, brass, (-0.118, y, 0.014), (0.03, y, 0.35), 0.035, 0.046)
    hinge(feet, gold, (-0.055, y, 0.163), (0.1, y, 0.38), 0.027)
    for x in [-0.177, -0.091]:
        rim(feet, brass, (x, y, 0.022), 0.076, 0.023, (0, pi / 2, 0))
    oval(feet, gold, (-0.139, y, 0.082), (0.127, 0.052, 0.051))
    hinge(feet, gold, (-0.139, y, 0.07), (-0.133, 0, 0.07), 0.035)
# Five separate copper and petrol-blue rectrices.
for j in range(-2, 3):
    p = part("Quill " + str(j), (0, j * 0.043, 0), tail)
    p.rotation_euler = (0, rad(-42 - 7 * j), j * 0.094)
    length = 0.894 + 0.082 * (2 - abs(j))
    oval(p, brass, (length * 0.5, 0, 0), (length * 0.569, 0.07, 0.128))
    oval(p, tide if j % 2 else blue, (length * 0.53, -0.023, 0.012), (length * 0.485, 0.063, 0.091))
    oval(p, gold, (length * 0.929, -0.043, 0.009), (0.039, 0.03, 0.106))

oval(body, brass, (0.041, 0, 0.469), (0.691, 0.499, 0.624), (0, -0.3, 0))
oval(body, copper, (0.065, 0, 0.621), (0.63, 0.447, 0.528))
oval(body, ivory, (-0.166, -0.062, 0.421), (0.494, 0.431, 0.512), (0, -0.25, 0))
oval(body, brass, (-0.374, -0.023, 0.677), (0.322, 0.397, 0.321))
oval(body, verm, (-0.382, -0.053, 0.695), (0.32, 0.377, 0.282))

for side in (1, -1):
    wing = part("Wing " + str(side), (-0.132, 0.385 * side, 0.667), body)
    wings.append((side, wing))
    oval(wing, brass, (0.366, 0, -0.096), (0.53, 0.114, 0.37), (0, -0.157, 0))
    oval(wing, tide, (0.373, 0.057 * side, -0.081), (0.481, 0.109, 0.318), (0, -0.157, 0))
    for j in range(4):
        vane = part("Primary", (0, 0.079 * side, 0.066), wing)
        vane.rotation_euler = (0, rad(-9 + j * 11), 0)
        length = 1.045 - j * 0.083
        oval(vane, gold, (length * 0.58, 0.018 * side, 0), (length * 0.516, 0.055, 0.113))
        oval(
            vane,
            tide if j % 2 else blue,
            (length * 0.575, 0.044 * side, 0.003),
            (length * 0.443, 0.061, 0.082),
        )
    for j in range(3):
        theta = rad(26 * j - 9)
        oval(
            wing,
            gold,
            (0.317 * cos(theta), side * 0.184, 0.084 - 0.329 * sin(theta)),
            (0.267, 0.056, 0.124),
            (0, theta, 0),
        )
        oval(
            wing,
            blue,
            (0.301 * cos(theta), side * 0.203, 0.086 - 0.329 * sin(theta)),
            (0.245, 0.058, 0.097),
            (0, theta, 0),
        )
    # A rivet polished by many tiny movements.
    hinge(wing, brass, (0, 0, 0), (0, 0.248 * side, 0), 0.197, 0.162)
    rim(wing, gold, (0, 0.247 * side, 0), 0.158, 0.027)
    oval(wing, ink, (0, 0.258 * side, 0), (0.11, 0.039, 0.11))
    oval(wing, gold, (0, 0.295 * side, 0), (0.073, 0.019, 0.073))

oval(head, gold, (0, 0, 0.013), (0.476, 0.43, 0.472))
oval(head, ivory, (-0.132, -0.01, -0.107), (0.379, 0.414, 0.356))
oval(head, brass, (0.018, 0.011, 0.097), (0.473, 0.44, 0.39))
oval(head, tide, (0.089, 0.01, 0.176), (0.428, 0.427, 0.335), (0, 0.18, 0))
for j in range(3):
    angle = rad(-34 + j * 15)
    oval(head, gold, (0.22 + j * 0.068, 0, 0.426 - j * 0.081), (0.303, 0.091, 0.067), (0, angle, 0))
    oval(head, blue, (0.232 + j * 0.068, -0.026, 0.432 - j * 0.081), (0.262, 0.082, 0.043), (0, angle, 0))
for side in (-1, 1):
    oval(head, ivory, (0.078, 0.394 * side, 0.249), (0.33, 0.038, 0.079), (0, -0.163, 0))
    hinge(head, ink, (-0.139, 0.272 * side, 0.063), (-0.139, 0.426 * side, 0.063), 0.199, 0.176)
    rim(head, gold, (-0.139, 0.427 * side, 0.063), 0.167, 0.024)
    eye = part("Eyelid " + str(side), (-0.139, 0.441 * side, 0.063), head)
    eyes.append(eye)
    oval(eye, jet, (0, 0, 0), (0.14, 0.073, 0.14))
    oval(eye, white, (-0.046, 0.065 * side, 0.049), (0.037, 0.019, 0.037))
    oval(eye, ivory, (0.051, 0.067 * side, -0.057), (0.018, 0.016, 0.018))
hinge(head, gold, (-0.414, 0, 0.013), (-0.844, 0, -0.058), 0.123, 0.009)
hinge(bill, copper, (0, 0, -0.026), (-0.389, 0, -0.046), 0.086, 0.007)

cam = data.cameras.new("Clock face")
cam.type = "ORTHO"
cam.ortho_scale = 3.476
camera = data.objects.new("View from the runner", cam)
scene.collection.objects.link(camera)
target = Vector((0, 0, 1.098))
camera.location = target + Vector((-1.046, -10, 1.873))
camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = camera


def lamp(name, where, color, energy, diameter):
    d = data.lights.new(name, "AREA")
    d.shape = "DISK"
    d.size = diameter
    d.energy = energy
    d.color = color
    o = data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = where
    o.rotation_euler = (target - o.location).to_track_quat("-Z", "Y").to_euler()


lamp("Desk lamps", (-3, -3, 3.82), (1, 0.691, 0.397), 366, 3.1)
lamp("Horizon", (2.97, 2, 3.13), (0.32, 0.715, 1), 631, 2.41)
lamp("Return", (1.99, -2.3, 0.98), (0.89, 0.947, 1), 85, 3.1)
lamp("The clock", (-1, 0.927, 1.17), (1, 0.433, 0.085), 122, 1.83)


# The spring winds, the little head listens, then the bellows and wing
# pivots move in sequence. Pin every frame of the rebuildable 20 fps action.
def beat(t, at, width):
    u = (t - at) / width
    return 0.5 + 0.5 * cos(pi * u) if abs(u) < 1 else 0


scene.frame_start = 0
scene.frame_end = 96
for t in range(97):
    look = beat(t, 16, 14)
    bow = beat(t, 49, 9)
    lift = beat(t, 63, 8)
    chirp = beat(t, 62, 4) + beat(t, 71, 4)
    flick = beat(t, 35, 5) + beat(t, 80, 7)
    body.rotation_euler[1] = rad(4 * look - 15 * bow + 8 * lift)
    head.rotation_euler = (
        rad(9 * look - 9 * lift),
        rad(8 * lift + 3 * chirp - 13 * bow - 6 * look),
        rad(13 + 28 * look + 10 * lift),
    )
    tail.rotation_euler[1] = rad(1 + 7 * look - 14 * flick - 18 * bow + 9 * lift)
    bill.rotation_euler[1] = rad(-23 * chirp)
    for obj in [body, head, tail, bill]:
        obj.keyframe_insert(data_path="rotation_euler", frame=t)
    for eye in eyes:
        eye.scale.z = 1 - 0.937 * (beat(t, 27, 2.55) + beat(t, 50, 3.36) + beat(t, 82, 2.1))
        eye.keyframe_insert(data_path="scale", frame=t)
    for side, wing in wings:
        fan = beat(t, 61, 8) + 0.7 * beat(t, 73, 6)
        wing.rotation_euler = (rad(side * 13 * fan), rad(6 + 6 * bow - 39 * fan), rad(side * (12 * fan)))
        wing.keyframe_insert(data_path="rotation_euler", frame=t)

scene.frame_set(0)
if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=str(args.out / "Wren.blend"), compress=True)
start = time.perf_counter()
for frame in args.frames or range(97):
    scene.frame_set(frame)
    scene.render.filepath = str(args.out / f"wren-{frame:03d}.png")
    bpy.ops.render.render(write_still=True)
report.update(seconds=round(time.perf_counter() - start, 3), size=args.size, frames=args.frames or 97)
(args.out / "wren.json").write_text(json.dumps(report, indent=2))
