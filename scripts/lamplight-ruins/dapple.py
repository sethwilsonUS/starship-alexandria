"""Morning passing beneath the broken iron conservatory rafters.

A reflected light pass, photographed on a matte white floor as the leaves
turn above the roof. The roofs and boughs cast real shadows while excluded
from the camera. Loop 100 frames in 16 seconds, then verify frame 101.
"""

import json
from math import sin, cos, pi, tau, sqrt
from pathlib import Path
import random
import time

import bpy
from mathutils import Vector
from blender_device_setup import configure_cycles_gpu, parse_cf_args

cf, modes = parse_cf_args()
preview = "preview" in modes
out = Path(cf.out)
random.seed("a long summer in the reading room")
U, pick = random.uniform, random.choice
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
gpu = configure_cycles_gpu(samples=8 if preview else 64, require_gpu=True, use_denoising=False)
start = time.perf_counter()
W, N = 160, 100
scene.render.resolution_x = scene.render.resolution_y = W * (1 if preview else 3)
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.dither_intensity = 0
scene.render.fps = 25
scene.render.fps_base = 4.0
scene.render.image_settings.color_mode = "RGB"
scene.render.use_persistent_data = True
scene.view_settings.view_transform = "Standard"
scene.cycles.max_bounces = 0
scene.cycles.seed = 1508
scene.cycles.use_denoising = False
scene.cycles.use_adaptive_sampling = False
scene.world = bpy.data.worlds.new("Dappled light")
scene.world.color = (0, 0, 0)
scene.frame_start, scene.frame_end = 1, N
lens = bpy.data.cameras.new("Matte receiver")
lens.type = "ORTHO"
lens.ortho_scale = 8
cam = bpy.data.objects.new("From above", lens)
scene.collection.objects.link(cam)
cam.location.z = 9
scene.camera = cam
sun = bpy.data.lights.new("Morning", "SUN")
sun.energy = 3.1
sun.color = (1.0, 0.8, 0.54)
sun.angle = 0.021
ob = bpy.data.objects.new("Morning", sun)
scene.collection.objects.link(ob)
ob.rotation_euler = Vector((-0.24, 0.31, 1)).to_track_quat("Z", "Y").to_euler()


def beam(x, y, z, w, d, a=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=(0, 0, a))
    obj = bpy.context.object
    obj.name = "Casting iron"
    obj.scale = (w, d, 0.08)
    obj.visible_camera = False
    return obj


floor = beam(0, 0, -0.04, 8.25, 8.25)
floor.name = "White plaster"
floor.visible_camera = True
mat = bpy.data.materials.new("Plaster")
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (1, 1, 1, 1)
bsdf.inputs["Roughness"].default_value = 1
floor.data.materials.append(mat)
# An off-axis roof opening. The mask is deliberately asymmetrical.
for side in (-1, 1):
    beam(-0.48 + side * 5.1, 0.62, 2, 5.6, 12)
    beam(-0.48, 0.62 + side * 5.0, 2, 12, 5.1)
for j in (-2, -1, 0, 1, 2):
    beam(-0.48 + j * 0.83, 0.62, 2, 0.11 if j else 0.21, 5.4)
beam(-0.48, 2.15, 2, 4.8, 0.11)
beam(-0.48, -0.71, 2, 4.8, 0.14)
beam(-1.97, -1.19, 2, 2.23, 0.28, -0.59)
beam(0.95, 2.05, 2, 2.25, 0.35, -0.8)
beam(-2.44, 2.24, 2, 2.1, 0.45, 0.77)
beam(1.24, -1.53, 2, 2.7, 0.62, 0.54)


def bough(index, a, size):
    verts, faces = [], []

    def blade(x, y, d, w, bearing, stem=False):
        n = len(verts)
        for u, v in (
            (0, -0.2),
            (0.28, -0.68),
            (0.7, -0.42),
            (1, 0),
            (0.75, 0.46),
            (0.35, 0.64),
            (0, 0.18),
        ):
            v = v * w if not stem else (0.5 if v > 0 else -0.5) * w
            verts.append(
                (
                    x + u * d * cos(bearing) - v * sin(bearing),
                    y + u * d * sin(bearing) + v * cos(bearing),
                    U(0, 0.05),
                )
            )
        faces.append(tuple(range(n, n + 7)))

    blade(0, 0, size, 0.06, a, True)
    for j in range(5):
        start = (j + 1) / 6 * size
        x, y = start * cos(a), start * sin(a)
        b, length = a + (-1) ** j * U(0.55, 1.2), U(0.42, 0.99)
        blade(x, y, length, 0.03, b, True)
        for k in range(7):
            r = (k + 2) / 8 * length
            blade(
                x + r * cos(b),
                y + r * sin(b),
                U(0.21, 0.51),
                U(0.11, 0.23),
                b + (-1) ** k * U(0.39, 1.17),
            )
    me = bpy.data.meshes.new("Bough")
    me.from_pydata(verts, [], faces)
    me.update()
    obj = bpy.data.objects.new("Bough", me)
    scene.collection.objects.link(obj)
    obj.visible_camera = False
    z = U(2.6, 3.5)
    obj.location = (-0.24 * z - 3.1 * cos(a), 0.31 * z - 3.1 * sin(a), z)
    for i in range(N + 1):
        t = tau * ((i % N) / N)
        gust = 0.7 + 0.3 * sin(t + a + 0.27)
        obj.rotation_euler = (
            0.25 * sin(2 * t + a),
            0.3 * cos(3 * t + index),
            0.18 * gust * sin(3 * t + a) + 0.06 * sin(5 * t + index),
        )
        obj.keyframe_insert("rotation_euler", frame=i + 1)


for i in range(14):
    bough(i, i * tau / 14 + U(-0.27, 0.27), U(1.55, 3.04))
scene.frame_set(1)
if not preview:
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "dapple.blend"), compress=True)
for i in range(N + 1):
    scene.frame_set(i + 1)
    scene.render.filepath = str(out / f"dapple-{i:03}.png")
    bpy.ops.render.render(write_still=True)
(out / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - start, 3)), indent=2)
)
