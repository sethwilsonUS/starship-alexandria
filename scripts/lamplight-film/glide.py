"""Photograph the actual binding throughout the lift. Render an RGBA foreground
to lay over the returning traveller before rejoining the existing gallery take."""

import argparse
import itertools
import json
import time
from pathlib import Path

import bpy
from blender_device_setup import configure_cycles_gpu, parse_cf_args
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

FIRST = 2123
LAST = 2168
ORIGIN = 2144
MATCH = 2159
WREN = Vector((-0.009, -0.216, 0.075))


def curve(f, pts):
    if f <= pts[0][0]:
        return pts[0][1]
    for (lo, a, da), (hi, b, db) in itertools.pairwise(pts):
        if f <= hi:
            u = (f - lo) / (hi - lo)
            return a + (b - a) * u * u * (3 - 2 * u) + (hi - lo) * u * (1 - u) * ((1 - u) * da - u * db)
    return pts[-1][1]


def projection(scene, cam, book):
    def p(v):
        pt = world_to_camera_view(scene, cam, book.matrix_world @ v)
        return (pt.x, 1 - pt.y)

    x, y = p(WREN)
    corners = [p(Vector((u, -0.216, v))) for u in (-0.88, 0.73) for v in (-1, 1)]
    w = max(c[0] for c in corners) - min(c[0] for c in corners)
    return x, y, w


def take(scene, cam, book):
    # Save the original tracks, including their exact velocities across the join.
    samples = {}
    for t in range(FIRST - 1, LAST + 2):
        scene.frame_set(t - ORIGIN)
        samples[t] = (
            cam.location.copy(),
            cam.rotation_euler.copy(),
            cam.data.lens,
            cam.data.dof.focus_distance,
            book.location.copy(),
            book.rotation_euler.copy(),
            projection(scene, cam, book),
        )

    def knot(i):
        return (MATCH, samples[MATCH][6][i], (samples[MATCH + 1][6][i] - samples[MATCH - 1][6][i]) / 2)

    for track in [cam, cam.data, book]:
        track.animation_data_clear()
    metrics = {}
    for t, (eye, rot, lens, focus, loc, turn, uv) in samples.items():
        f = t - ORIGIN
        scene.frame_set(f)
        if t < MATCH:
            # The volume banks gently and then rights itself in the gallery light.
            turn.y += curve(
                t, [(2122, -0.045, -0.010), (2133, -0.162, 0), (2145, -0.076, 0.010), (2159, 0, 0)]
            )
            turn.z += curve(t, [(2122, 0.31, -0.012), (2136, 0.092, -0.012), (2159, 0, 0)])
            turn.x += curve(t, [(2122, 0.192, -0.006), (2140, 0.025, -0.004), (2159, 0, 0)])
        book.location = loc
        book.rotation_euler = turn
        cam.location = eye
        cam.rotation_euler = rot
        cam.data.shift_x = cam.data.shift_y = 0
        cam.data.lens = lens
        cam.data.dof.focus_distance = focus
        bpy.context.view_layer.update()
        if t < MATCH:
            # Continuous optical push. Never chase the book past its apex.
            x = curve(t, [(2122, 0.424, -0.0006), (2130, 0.419, 0), (2147, 0.453, 0), knot(0)])
            y = curve(t, [(2122, 0.582, -0.008), (2133, 0.493, -0.006), (2148, 0.455, 0), knot(1)])
            w = curve(
                t,
                [
                    (2122, 0.055, 0.0036),
                    (2130, 0.128, 0.016),
                    (2141, 0.486, 0.042),
                    (2152, 0.760, 0),
                    knot(2),
                ],
            )
            # Maintain full scale geometry. Split lens change and camera travel.
            # The dolly always looks down its own optical axis at the front board.
            along = rot.to_matrix() @ Vector((0, 0, 1))
            retreat = curve(t, [(2122, 8.4, -0.44), (2134, 3.52, -0.37), (2146, 0.32, -0.095), (2159, 0, 0)])
            cam.location = eye + along * retreat
            cam.data.dof.focus_distance = focus + retreat
            bpy.context.view_layer.update()
            cam.data.lens = lens * w / projection(scene, cam, book)[2]
            px, py, _ = projection(scene, cam, book)
            cam.data.shift_x = px - x
            cam.data.shift_y = (y - py) * 9 / 16
        for track, attrs in [
            (book, ("location", "rotation_euler")),
            (cam, ("location", "rotation_euler")),
            (cam.data, ("lens", "shift_x", "shift_y", "dof.focus_distance")),
        ]:
            for attr in attrs:
                track.keyframe_insert(data_path=attr, frame=f)
        bpy.context.view_layer.update()
        v = projection(scene, cam, book)
        if t >= MATCH and max(abs(a - b) for a, b in zip(v, uv)) > 0.00001:
            raise ValueError("Camera drift at handoff")
        if t < MATCH and max(abs(a - b) for a, b in zip(v, (x, y, w))) > 0.00005:
            raise ValueError(f"Reprojection {t}: {v} aimed {(x, y, w)}")
        metrics[t] = {"x": v[0], "y": v[1], "width": v[2], "lens": cam.data.lens, "rotation": turn[:]}
    return metrics


def shoot(args, inputs, out):
    bpy.ops.wm.open_mainfile(filepath=str(inputs / "bind.blend"), load_ui=False)
    scene = bpy.context.scene
    cam = scene.camera
    book = bpy.data.objects["Poems by Emily Dickinson"]
    device = configure_cycles_gpu(scene, samples=args.samples)
    if args.width >= 1920 and (not device["gpu_active"] or device["backend"] != "OPTIX"):
        raise RuntimeError("Final take requires OptiX")
    scene.cycles.denoising_use_gpu = device["backend"] == "OPTIX"
    for mesh in bpy.data.meshes:
        if mesh.validate(verbose=True) or mesh.validate_material_indices():
            raise RuntimeError(mesh.name + " invalid")
    for ob in scene.objects:
        if ob.type == "MESH" and ob.parent != book:
            # Keep the room in glossy, diffuse and shadow rays.
            ob.visible_camera = False
    metrics = take(scene, cam, book)
    scene.frame_start = FIRST - ORIGIN
    scene.frame_end = LAST - ORIGIN
    r = scene.render
    r.use_persistent_data = True
    r.film_transparent = True
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"
    r.image_settings.color_depth = "8"
    r.image_settings.compression = 35
    r.resolution_percentage = 100
    r.resolution_x = args.width
    r.resolution_y = args.width * 9 // 16
    out.mkdir(exist_ok=True, parents=True)
    (out / "framing.json").write_text(json.dumps(metrics, indent=2))
    scene.frame_set(5)
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "glide.blend"), compress=True)
    run = {"device": device, "width": args.width, "frames": {}}
    frames = [int(x) for x in args.frames.split(",")] if args.frames else list(range(FIRST, LAST + 1))
    for t in frames:
        start = time.perf_counter()
        scene.frame_set(t - ORIGIN)
        r.filepath = str(out / f"glide-{t:04d}.png")
        bpy.ops.render.render(write_still=True)
        run["frames"][t] = round(time.perf_counter() - start, 3)
        print("Glide", t, run["frames"][t], flush=True)
    (out / "glide.json").write_text(json.dumps(run, indent=2) + "\n")


if __name__ == "__main__":
    cf, opts = parse_cf_args()
    ap = argparse.ArgumentParser()
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--samples", type=int, default=32)
    ap.add_argument("--frames")
    shoot(ap.parse_args(opts), Path(cf.inputs).resolve(), Path(cf.out).resolve())
