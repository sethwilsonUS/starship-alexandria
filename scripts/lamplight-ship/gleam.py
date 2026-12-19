"""Only the moving reflection from the port observation glass.
Use the Meridian set so the runner, bookstand and every plank really
occlude or catch the light. The camera, aperture and coatings must match.
"""

import argparse
import sys
import json
from math import sin, cos, tau
from pathlib import Path

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
bootstrap = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
bootstrap.add_argument("--inputs", type=Path, default=Path(__file__).resolve().parent)
sys.path.insert(0, str(bootstrap.parse_known_args(argv)[0].inputs))
from mathutils import Vector
from deck import B, bg, scene, args, report, render_pass

for obj in B.objects:
    if obj.type == "LIGHT":
        obj.hide_render = True
for m in B.materials:
    if m.node_tree:
        for node in m.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                node.inputs["Emission Strength"].default_value = 0
bg.inputs[1].default_value = 0
scene.render.use_persistent_data = True
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.adaptive_threshold = 0.014
scene.frame_start = 0
scene.frame_end = 24
scene.render.fps = 1
# The leading limb and a sliver of light just below the weather front.
for index, (height, width, thickness, power, color) in enumerate(
    [
        (3.54, 2.846, 0.142, 62, (0.235, 0.677, 1)),
        (3.18, 1.926, 0.073, 35, (0.377, 0.881, 1)),
        (3.04, 0.683, 0.022, 16, (0.591, 0.924, 1)),
    ]
):
    data = B.lights.new("Earth rim", "AREA")
    data.shape = "RECTANGLE"
    data.size = width
    data.size_y = thickness
    data.color = color
    obj = B.objects.new(data.name, data)
    scene.collection.objects.link(obj)
    for k in range(25):
        angle = tau * k / 24
        obj.location = (-5.173 + 0.91 * sin(angle + index * 0.39), 3.419, height + 0.284 * cos(angle))
        obj.rotation_euler = (Vector((-3.817, -1.17, 0)) - obj.location).to_track_quat("-Z", "Y").to_euler()
        obj.rotation_euler.rotate_axis("Z", 0.231 * sin(angle + index * 0.31) - 0.185)
        data.energy = power * (0.713 + 0.287 * cos(angle - index * 0.479))
        obj.keyframe_insert("location", frame=k)
        obj.keyframe_insert("rotation_euler", frame=k)
        data.keyframe_insert("energy", frame=k)

passes = {}
for frame in range(25) if args.passes is None else map(int, args.passes):
    scene.frame_set(frame)
    name = f"rim-{frame:02d}"
    if args.blend and not passes:
        args.passes = [name]
    passes[name] = render_pass(name, ["Reading room"], (112, 508, 416, 336), None)
report.update(passes=passes, scale=args.scale)
(args.out / "gleam.json").write_text(json.dumps(report, indent=2))
