"""Expose the lit gallery through the same optics as the travelling cover."""

import argparse
import json
import time
from pathlib import Path

import bpy
from blender_device_setup import configure_cycles_gpu, parse_cf_args

cf, extra = parse_cf_args()
ap = argparse.ArgumentParser()
ap.add_argument("--width", type=int, default=1920)
ap.add_argument("--samples", type=int, default=32)
ap.add_argument("--frames", default="")
args = ap.parse_args(extra)
out = Path(cf.out).resolve()
out.mkdir(exist_ok=True, parents=True)
path = Path(cf.inputs).resolve() / "glide.blend"
bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)
scene = bpy.context.scene
device = configure_cycles_gpu(scene, samples=args.samples)
if args.width >= 1920 and (not device["gpu_active"] or device["backend"] != "OPTIX"):
    raise RuntimeError("Final take requires OptiX")
for ob in scene.objects:
    if ob.type == "MESH":
        ob.visible_camera = True
scene.cycles.denoising_use_gpu = device["backend"] == "OPTIX"
r = scene.render
r.resolution_x = args.width
r.resolution_y = args.width * 9 // 16
r.image_settings.color_mode = "RGB"
r.use_persistent_data = True
r.film_transparent = False
scene.frame_start = -5
scene.frame_end = 16
scene.frame_set(5)
bpy.ops.wm.save_as_mainfile(filepath=str(out / "approach.blend"), compress=True)
run = {"device": device, "width": args.width, "frames": {}}
frames = map(int, args.frames.split(",")) if args.frames else range(2139, 2161)
for t in frames:
    start = time.perf_counter()
    scene.frame_set(t - 2144)
    r.filepath = str(out / f"approach-{t:04d}.png")
    bpy.ops.render.render(write_still=True)
    run["frames"][t] = round(time.perf_counter() - start, 3)
    print("Gallery", t, run["frames"][t], flush=True)
(out / "approach.json").write_text(json.dumps(run, indent=2) + "\n")
