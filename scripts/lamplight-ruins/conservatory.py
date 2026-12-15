"""The Last Orangery. colab-force entry point for the A/B and beauty passes."""

import json
from pathlib import Path
import random
import sys
import time

import bpy
import bmesh
from mathutils import Vector
from blender_device_setup import configure_cycles_gpu, parse_cf_args

cf, modes = parse_cf_args()
out = Path(cf.out)
sys.dont_write_bytecode = True
sys.path.insert(0, cf.inputs)
sys.argv = ["bake", "--", "--out", str(out)]
import bake as b

scene = b.scene
# Dimensions in projected pixels. One gameplay bay = 80 px = 1.25 Blender units.
b.W, b.H = 448, 252
b.camera.ortho_scale = b.W / 64
scene.render.resolution_x = b.W
scene.render.resolution_y = b.H
scene.cycles.max_bounces = 7
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 5
scene.cycles.diffuse_bounces = 3
scene.cycles.volume_bounces = 1
scene.cycles.adaptive_threshold = 0.009
scene.render.image_settings.compression = 35


def xyz(x, y, z):
    return b.world(x + 224, y + 225, z)


def build(label):
    """Commit one assembly, preserving separately editable parts in the master."""
    for bevel, (verts, faces, mats) in b.batches.items():
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata([xyz(*v) for v in verts], [], faces)
        slots = {m: i for i, m in enumerate(dict.fromkeys(mats))}
        for m in slots:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", [slots[m] for m in mats])
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj = bpy.data.objects.new(label, mesh)
        scene.collection.objects.link(obj)
        if bevel:
            edge = obj.modifiers.new("Weathered arris", "BEVEL")
            edge.width, edge.segments = bevel / 64, 3
            edge.use_clamp_overlap = False
    b.batches.clear()
    for x, y, z, energy, color, size in b.local_lights:
        data = bpy.data.lights.new(label, "POINT")
        data.energy = energy
        data.color = b.rgba(color)[:3]
        data.shadow_soft_size = size / 64
        obj = bpy.data.objects.new(label, data)
        obj.location = xyz(x, y, z)
        scene.collection.objects.link(obj)
    b.local_lights.clear()


def sunlight(name, color, power, angle, direction):
    data = bpy.data.lights.new(name, "SUN")
    data.energy = power
    data.color = b.rgba(color)[:3]
    data.angle = angle
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()


def baseline():
    # Reassemble the shipped geometry without the original atlas gutters.
    for name, x, y in [
        ("glasshouse", 0, 0),
        ("garden0", -160, 0),
        ("garden1", 160, 0),
        ("canopy0", -166, -66),
        ("canopy1", 161, -68),
    ]:
        _, _, _, _, s, dx, dy, data, lights = b.pieces[name]
        for bevel, (v, f, m) in data.items():
            b.batches[bevel] = (
                [(x + (a - dx) * s, y + (c - dy) * s, z * s) for a, c, z in v],
                f,
                m,
            )
        b.local_lights.extend(lights)
        build(name)
    sunlight("Clerestory", "d3e4ff", 2, 0.28, (-0.47, 0.46, 1.15))
    sunlight("Bounce", "fff1d5", 1.2, 0.47, (0.21, -1.24, 0.69))


def render(name, scale, samples, *, fixed=False, save=False):
    device = configure_cycles_gpu(samples=samples, require_gpu=True)
    if sys.platform != "darwin":
        assert device["backend"] == "OPTIX", device
    scene.cycles.use_adaptive_sampling = not fixed
    scene.render.resolution_percentage = 100 * scale
    scene.render.filepath = str(out / (name + ".png"))
    if save:
        bpy.ops.wm.save_as_mainfile(filepath=str(out / (name + ".blend")), compress=True)
    start = time.perf_counter()
    bpy.ops.render.render(write_still=True)
    seconds = time.perf_counter() - start
    info = dict(
        device,
        seconds=round(seconds, 3),
        resolution=[448 * scale, 252 * scale],
        adaptive=not fixed,
        seed=scene.cycles.seed,
    )
    print(json.dumps(info), flush=True)
    (out / (name + ".json")).write_text(json.dumps(info, indent=2) + "\n")


random.seed(1508)
if "benchmark" in modes:
    baseline()
    render("glasshouse", 4, 64, fixed=True)
else:
    from orangery import assemble

    assemble(build, sunlight, xyz)
    if "preview" in modes:
        render("preview", 2, 8, save=True)
    else:
        render("orangery", 10, 256, save=True)
