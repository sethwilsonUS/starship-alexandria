"""The broken fanlight reflected in a shallow, rain-fed mirror.

Blender 5.3. Keep the ripples as editable relative shape keys. The 97th
render is an audit frame, never part of the 8-second, 12 fps texture.
"""

import json
from math import pi, tau, sqrt
from pathlib import Path
import time

import bpy
import numpy as np
from blender_device_setup import configure_cycles_gpu, parse_cf_args

cf, modes = parse_cf_args()
preview = "preview" in modes
out = Path(cf.out)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
gpu = configure_cycles_gpu(samples=8 if preview else 48, require_gpu=True, use_denoising=False)
start = time.perf_counter()
W, H, N, D = 192, 96, 96, sqrt(3) / 2
scene.render.resolution_x = W * (2 if preview else 4)
scene.render.resolution_y = H * (2 if preview else 4)
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.dither_intensity = 0
scene.render.fps = 12
scene.render.image_settings.color_mode = "RGBA"
scene.render.use_persistent_data = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.cycles.max_bounces = 3
scene.cycles.seed = 1508
scene.cycles.use_denoising = False
scene.cycles.use_adaptive_sampling = False
scene.world = bpy.data.worlds.new("Open sky")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.19, 0.32, 0.48, 1)
scene.frame_start, scene.frame_end = 1, N

lens = bpy.data.cameras.new("60 degrees over the spill")
lens.type = "ORTHO"
lens.ortho_scale = W / 64
cam = bpy.data.objects.new("Quay", lens)
scene.collection.objects.link(cam)
cam.location = (0, -5, 10 * D)
cam.rotation_euler = (pi / 6, 0, 0)
scene.camera = cam


def mesh(name, vertices, faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


# A collapsed run of glazed roof. An orthographic camera sees the sky
# through the water, with the north edge of each pane missing different
# teeth. These are actual reflecting surfaces outside the camera frustum.
def glass(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = 1
    return m


storm = glass("Incoming storm", (0.019, 0.06, 0.092))
pearl = glass("Clear", (1.78, 2.5, 2.8))
gold = glass("Amber transom", (3.7, 1.53, 0.4))
blue = glass("Ice", (0.35, 0.66, 0.91))
lead = glass("Lead", (0.021, 0.023, 0.067))


def pane(x, y, z, w, h, m):
    verts = [
        ((x + a + 0.28 * (y + b)) / 64, ((y + b) / D + 74) / 64, z / 64)
        for a, b in ((0, 0), (w, 0), (w, h), (0, h))
    ]
    p = mesh("Glazing", verts, [(0, 1, 2, 3)])
    p.data.materials.append(m)
    p.visible_camera = False
    p.visible_shadow = False


pane(-230, -195, 131, 460, 390, storm)
for k in range(-4, 4):
    x = k * 23 - 4
    for j in range(-4, 3):
        if (k, j) in [(-2, 1), (-2, 0), (2, -1), (-3, 1), (-1, -2), (1, -2)]:
            continue
        color = blue if (k + 2 * j) % 3 else pearl
        pane(x, j * 22, 128, 20, 20, color if k in (-2, -1, 0, 1) else blue)
    pane(x, 24, 127, 19, 5, gold)
    pane(x, -33, 127, 19, 3, gold)
for k in (-3, 0, 2):
    pane(k * 23 - 7, -100, 125, 5, 200, lead)

# Build a tight irregular shoreline with one fixed mesh topology, including
# the projecting fingers of water in the seams between the floor boards.
density = 2
nx, ny = W * density, H * density
yy, xx = np.mgrid[0 : ny + 1, 0 : nx + 1] / density
xx, yy = xx - W / 2, yy - H / 2
u = xx + 5 * np.sin(yy * 0.17)
v = yy + 4 * np.sin(xx * 0.09) - 0.05 * xx
distance = (u / 77) ** 2 + (v / 32) ** 2
field = (
    distance
    + 0.11 * np.cos(0.44 * v) * np.sin(0.41 * u)
    + 0.13 * np.cos(0.25 * u + v * 0.25)
    + 0.057 * np.cos(1.66 * yy + xx * 0.051)
    + 0.038 * np.sin(1.37 * xx) * np.sin(1.07 * yy)
)
grid = np.arange(xx.size).reshape(xx.shape)
base = grid[:-1, :-1][field[:-1, :-1] < 0.92]
faces = np.array([base, base + nx + 1, base + nx + 2, base + 1]).T
idx, faces = np.unique(faces, return_inverse=True)
x, y = xx.ravel()[idx], yy.ravel()[idx]
xyz = np.array([x, -y / D, np.zeros_like(x)]).T / 64
water = mesh("Roof water", xyz.tolist(), faces.reshape((-1, 4)).tolist())
water.data.polygons.foreach_set("use_smooth", np.ones(len(water.data.polygons), dtype=bool))
m = bpy.data.materials.new("Rain over basalt")
m.use_nodes = True
b = m.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.14, 0.22, 0.28, 1)
b.inputs["Metallic"].default_value = 0.83
b.inputs["Roughness"].default_value = 0.085
water.data.materials.append(m)
water.shape_key_add(name="Still")
fade = np.clip((1.02 - field.ravel()[idx]) * 3, 0, 1)
# Offsets and phases correspond to drawRunoff in journeyWeather.ts. Each
# impact has a short leading crest and a longer, decaying secondary train.
drips = [(-12, -6, 6, 487), (3, 5, 9, 0), (22, 1, 4, 212), (-43, 5, 3, 1033)]
for i in range(N):
    t = i / N
    height = 0.077 * np.cos(0.155 * x + 0.31 * y + tau * t * 3)
    height += 0.043 * np.cos(0.04 * x - 0.43 * y + tau * t * 2)
    height += 0.031 * np.sin(-0.26 * x + 0.13 * y - tau * t * 5)
    for a, c, count, delay in drips:
        period = 8 / count
        age = (8 * t + (delay - 285) / 1000) % period
        r = np.hypot(x - a, (y - c) / D)
        for dt in (age, age + period):
            l = r - 33 * dt
            height += 0.49 * np.sin(0.84 * l) * np.exp(-(l**2) / 35 - 2.2 * dt) * min(1, dt * 16)
    key = water.shape_key_add(name=f"Ripple {i:02}", from_mix=False)
    xyz[:, 2] = height * fade / 64
    key.data.foreach_set("co", np.ascontiguousarray(xyz, dtype=np.float32).ravel())
    for f, value in [(i, 0), (i + 1, 1), (i + 2, 0)]:
        key.value = value
        key.keyframe_insert("value", frame=f)
    if i == 0:
        for f, value in [(N, 0), (N + 1, 1)]:
            key.value = value
            key.keyframe_insert("value", frame=f)

scene.frame_set(1)
if not preview:
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "rainpool.blend"), compress=True)
indices = [0, 1, 2, 3, 24, 40, 95, 96] if preview and "loop" not in modes else range(N + 1)
for i in indices:
    scene.frame_set(i + 1)
    scene.render.filepath = str(out / f"rainpool-{i:02}.png")
    bpy.ops.render.render(write_still=True)
(out / "cycles.json").write_text(
    json.dumps(dict(gpu, seconds=round(time.perf_counter() - start, 3)), indent=2)
)
