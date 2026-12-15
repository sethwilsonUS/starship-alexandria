"""Kit's desk, with eight studies under the green lamp. Blender 5.3.0."""

import itertools
import json
from math import cos, pi, sin, tau
from pathlib import Path
from time import perf_counter

import bpy
from blender_device_setup import configure_cycles_gpu, parse_cf_args
from mathutils import Quaternion, Vector

cf, modes = parse_cf_args()
out = Path(cf.out)
preview = "preview" in modes
items = [
    "locket",
    "music-box",
    "pocket-watch",
    "glasses",
    "letter",
    "drawing",
    "pressed-flower",
    "chess-piece",
]
chosen = [name for name in items if name in modes] or items
log = []
scene = bpy.context.scene
gpu = configure_cycles_gpu(samples=10 if preview else 128, require_gpu=True)
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.sample_clamp_indirect = 5
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.016
scene.cycles.seed = 347
scene.render.resolution_percentage = 100
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.compression = 20
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
bpy.context.preferences.filepaths.save_version = 0


def rgb(h):
    return tuple((int(h[i : i + 2], 16) / 255) ** 2.2 for i in [0, 2, 4]) + (1,)


def mat(name, base, metal=0, rough=0.4, grain=None, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    bs = nodes.get("Principled BSDF").inputs
    link = m.node_tree.links.new
    bs["Base Color"].default_value = rgb(base)
    bs["Metallic"].default_value = metal
    bs["Roughness"].default_value = rough
    m.diffuse_color = rgb(base)
    if grain:
        other, scale, depth = grain
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 5
        if scale < 14:
            tex = nodes.new("ShaderNodeTexCoord")
            mult = nodes.new("ShaderNodeVectorMath")
            mult.operation = "MULTIPLY"
            mult.inputs[1].default_value = (1, 10, 7)
            link(tex.outputs["Generated"], mult.inputs[0])
            link(mult.outputs[0], noise.inputs[0])
        ramp = nodes.new("ShaderNodeValToRGB")
        for i, colour in enumerate([base, other]):
            e = ramp.color_ramp.elements[i]
            e.color = rgb(colour)
            e.position = [0.34, 0.68][i]
        link(noise.outputs[0], ramp.inputs[0])
        link(ramp.outputs[0], bs["Base Color"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.24
        bump.inputs["Distance"].default_value = depth
        link(noise.outputs[0], bump.inputs["Height"])
        link(bump.outputs[0], bs["Normal"])
    if image:
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(next(Path(cf.inputs).rglob(image + ".png"))))
        tex.image.pack()
        link(tex.outputs[0], bs["Base Color"])
    return m


brass = mat("Gilt brass", "97542b", 0.76, 0.24, ("ffca62", 87, 0.001))
gold = mat("Bright edges", "ffdc8d", 0.8, 0.21)
silver = mat("Sterling", "e9fff8", 0.85, 0.22)
old = mat("Salt on silver", "4b9c91", 0.68, 0.32, ("d4ebdc", 17, 0.008))
verdigris = mat("Enamel", "004552", 0.38, 0.18, ("0f917f", 16, 0.001))
oak = mat("Oak", "3f170e", 0, 0.37, ("b96432", 3, 0.025))
walnut = mat("Oiled walnut", "310f10", 0, 0.29, ("853621", 4, 0.015))
felt = mat("Worn baize", "092328", 0, 0.87, ("245854", 470, 0.009))
navy = mat("Velvet", "091326", 0, 0.95, ("16365a", 81, 0.01))
ink = mat("Iron gall", "241616", 0.1, 0.53)
red = mat("Vermilion", "a71229", 0.1, 0.29)
paper = mat("Writing stock", "e6c794", 0, 0.77, ("fff4cb", 18, 0.002))
ivory = mat("Ivory", "d99e60", 0, 0.34, ("f9e2a9", 6, 0.005))
blue = mat("Blued steel", "10273f", 0.64, 0.19)
parent = None


def place(name, data, xyz, m=None, bevel=0, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.location = xyz
    o.parent = parent
    o.rotation_euler = rot
    if m:
        data.materials.append(m)
    if bevel:
        b = o.modifiers.new("Worn edges", "BEVEL")
        b.width = bevel
        b.segments = 3
        b.harden_normals = True
    return o


def mesh(name, verts, faces, xyz, m, b=0, rot=(0, 0, 0)):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    return place(name, data, xyz, m, b, rot)


def box(x, y, z, w, h, d, m, b=0.012, rot=(0, 0, 0)):
    verts = [(u * w / 2, v * h / 2, t * d / 2) for t in [-1, 1] for v in [-1, 1] for u in [-1, 1]]
    return mesh(
        "Block",
        verts,
        [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (1, 3, 7, 5), (2, 6, 7, 3), (0, 4, 6, 2)],
        (x, y, z),
        m,
        b,
        rot,
    )


def lathe(x, y, z, profile, m, ratio=1, rot=(0, 0, 0), n=80):
    verts = [(r * cos(t * tau / n), ratio * r * sin(t * tau / n), h) for r, h in profile for t in range(n)]
    faces = []
    for k in range(len(profile) - 1):
        for j in range(n):
            a = k * n + j
            b = k * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    o = mesh("Turned " + m.name, verts, faces, (x, y, z), m, 0, rot)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def disc(x, y, z, r, d, m, ratio=1, rot=(0, 0, 0), n=64):
    a = min(d * 0.19, r * 0.052)
    k = d * 0.5
    return lathe(
        x, y, z, [(0, -k), (r - a, -k), (r, -k + a), (r, k - a), (r - a, k), (0, k)], m, ratio, rot, n
    )


def ring(x, y, z, r, t, m, ratio=1, rot=(0, 0, 0), n=80):
    return lathe(
        x, y, z, [(r + t * cos(i * tau / 10), t * sin(i * tau / 10)) for i in range(11)], m, ratio, rot, n
    )


def curve(points, r, m):
    data = bpy.data.curves.new("Filament", "CURVE")
    data.dimensions = "3D"
    s = data.splines.new("POLY")
    s.points.add(len(points) - 1)
    for p, pt in zip(s.points, points):
        p.co = (*pt, 1)
    data.bevel_depth = r
    data.bevel_resolution = 2
    data.use_fill_caps = True
    return place(m.name, data, (0, 0, 0), m)


def words(x, y, z, s, size, m, rot=(0, 0, 0)):
    data = bpy.data.curves.new("Inscription", "FONT")
    data.body = s
    data.align_x = "CENTER"
    data.align_y = "CENTER"
    data.size = size
    data.extrude = 0.002
    return place(s, data, (x, y, z), m, 0, rot)


def photograph(x, y, z, w, h, image, oval=True):
    if oval:
        uv = [(0.5 + 0.5 * cos(t * tau / 100), 0.5 + 0.5 * sin(t * tau / 100)) for t in range(100)]
    else:
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
    verts = [((u - 0.5) * w, (v - 0.5) * h, 0) for u, v in uv]
    obj = mesh(image, verts, [tuple(range(len(uv)))], (x, y, z), mat(image, "ffffee", 0, 0.56, image=image))
    coords = obj.data.uv_layers.new()
    for i, p in enumerate(uv):
        coords.data[i].uv = p


def star(x, y, z, r, m):
    q = [
        (r * cos(i * pi / 4) * (0.27 if i % 2 else 0.77), r * sin(i * pi / 4) * (0.27 if i % 2 else 1), 0)
        for i in range(8)
    ]
    return mesh("Compass rose", q, [tuple(range(8))], (x, y, z), m)


def lamp(xyz, aim, size, power, c):
    data = bpy.data.lights.new("Lamp", "AREA")
    data.energy = power
    data.color = rgb(c)[:3]
    data.shape = "DISK"
    data.size = size
    o = place("Lamp", data, xyz)
    o.rotation_euler = (Vector(aim) - Vector(xyz)).to_track_quat("-Z", "Y").to_euler()


def desk():
    global parent
    parent = None
    for o in list(scene.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene.world = bpy.data.worlds.new("Window")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = rgb("b5d2ff")
    bg.inputs[1].default_value = 0.38
    camera = bpy.data.cameras.new("Macro")
    camera.lens = 55
    scene.camera = place("Macro", camera, (0, -3.85, 7.7))
    scene.camera.rotation_euler = (
        (Vector((0, 0, 0.26)) - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    )
    for i in range(-3, 4):
        box(0, i * 1.4, -0.113, 10, 1.399, 0.16, oak, 0.018)
    box(0, 0, -0.022, 4.67, 3.92, 0.044, felt, 0.025)
    for x in [-2.27, 2.27]:
        box(x, 0, 0.001, 0.016, 3.84, 0.003, brass, 0.001)
        box(x * 0.983, 0, 0.001, 0.006, 3.84, 0.003, brass, 0.001)
        for y in [-1.68, 1.68]:
            star(x * 0.946, y, 0.003, 0.082, gold)
    # The lamp base, stem, emerald shade and brass rolled lip are real
    # geometry, off the upper left edge of the close-up.
    x, y = -2.8, 1.43
    disc(x, y, 0.024, 0.46, 0.115, walnut)
    disc(x, y, 0.106, 0.41, 0.066, brass)
    ring(x, y, 0.143, 0.36, 0.027, gold)
    lathe(
        x,
        y,
        0.12,
        [
            (0.29, 0),
            (0.22, 0.055),
            (0.08, 0.16),
            (0.044, 0.3),
            (0.044, 1.34),
            (0.1, 1.36),
            (0.1, 1.52),
            (0, 1.56),
        ],
        brass,
    )
    arm = [(x + 0.54 * (1 - cos(i * pi / 32)), y, 1.49 + 0.41 * sin(i * pi / 32)) for i in range(33)]
    curve(arm, 0.036, brass)
    sx = x + 1.08
    lathe(
        sx,
        y,
        1.02,
        [(0.47, 0), (0.48, 0.012), (0.3, 0.416), (0.21, 0.463), (0.13, 0.475), (0, 0.48)],
        verdigris,
    )
    ring(sx, y, 1.03, 0.478, 0.026, brass)
    ring(sx, y, 1.089, 0.45, 0.009, gold)
    disc(sx, y, 1.51, 0.113, 0.045, brass)
    lamp((sx, y, 0.985), (-0.3, 0, 0), 0.72, 52, "ffdfac")
    lamp((-0.84, -1.36, 3.8), (0, 0, 0), 2.92, 86, "ffe6c0")
    lamp((3.6, 1.7, 3.15), (0, 0, 0), 2.45, 122, "aed9ff")
    lamp((1.05, -3, 0.88), (0, 0, 0.38), 1.5, 24, "ffbc82")
    # A spool of red binding thread and a bone folder on the bench.
    disc(2.59, 1.29, 0.136, 0.261, 0.337, red)
    for z in [0.011, 0.321]:
        disc(2.59, 1.29, z, 0.289, 0.072, ivory)
    disc(2.59, 1.29, 0.362, 0.086, 0.02, ink)
    curve(
        [
            (2.59 + 0.259 * cos(j * 0.36), 1.29 + 0.259 * sin(j * 0.36), 0.047 + j * 0.0011)
            for j in range(214)
        ],
        0.009,
        red,
    )
    curve(
        [
            (2.346, 1.23, 0.11),
            (2.247, 0.98, 0.024),
            (2.175, 0.74, 0.014),
            (2.192, 0.53, 0.012),
            (2.29, 0.31, 0.011),
            (2.51, 0.06, -0.022),
            (2.51, -0.235, -0.021),
        ],
        0.011,
        red,
    )
    box(-2.59, -0.54, 0.007, 0.22, 2.28, 0.083, ivory, 0.041, (0, 0, -0.19))
    parent = place("Keepsake", None, (0, 0, 0))


def render(label, motion=False):
    if "lid-only" in modes and not motion:
        return
    if "middle" in modes and label not in ("lid-08", "lid-10", "lid-12"):
        return
    res = 640 if preview else 960 if motion else 1760
    scene.render.resolution_x = res
    scene.render.resolution_y = res * 5 // 8
    scene.cycles.samples = 10 if preview else 26 if motion else 128
    scene.render.filepath = str(out / (label + ".png"))
    if not preview and not motion:
        bpy.ops.wm.save_as_mainfile(filepath=str(out / (label + ".blend")), compress=True)
    start = perf_counter()
    bpy.ops.render.render(write_still=True)
    log.append({"label": label, "seconds": round(perf_counter() - start, 3), "samples": scene.cycles.samples})
    print("BENCH", log[-1], flush=True)
    (out / "cycles.json").write_text(json.dumps(dict(gpu, frames=log), indent=2))


def locket():
    global parent
    desk()
    root = parent
    links = place("Chain", None, (0, 0, 0))
    parent = links
    chain = [
        (1.09, 1.386, 0.093),
        (1.26, 1.51, 0.063),
        (1.61, 1.59, 0.057),
        (1.924, 1.62, 0.059),
        (2.079, 1.47, 0.056),
        (2.097, 1.04, 0.057),
        (2.074, 0.71, 0.059),
        (2.03, 0.47, 0.056),
    ]
    for a, b in itertools.pairwise(chain):
        v = Vector(b) - Vector(a)
        n = round(v.length / 0.108)
        for i in range(n):
            pt = Vector(a) + v * i / n
            ring(*pt, 0.072, 0.014, silver, 0.68, (i % 2 * 1.02, 0, v.xy.angle_signed(Vector((1, 0)))), 20)
    ring(2.028, 0.432, 0.043, 0.053, 0.018, brass)
    parent = root
    # Both halves share a physical knuckle. The lid rotates about the pin.
    disc(0, 0, 0.248, 0.055, 0.89, brass, 1, (pi / 2, 0, 0))
    for i in range(-2, 3):
        disc(0, i * 0.16, 0.248, 0.091, 0.146, old if i % 2 else gold, 1, (pi / 2, 0, 0))
    box(0.99, 1.184, 0.114, 0.16, 0.22, 0.128, old)
    ring(0.99, 1.342, 0.115, 0.118, 0.047, silver)
    root = parent
    hinge = place("Knuckle", None, (0, 0, 0.248))
    for sign in (1, -1):
        lid = sign < 0
        parent = hinge if lid else root
        x, y, z = sign * 0.98, 0, -0.248 if lid else 0
        disc(x, y, z + 0.092, 0.954, 0.184, old, 1.23)
        ring(x, y, z + 0.116, 0.935, 0.023, silver, 1.23)
        ring(x, y, z + 0.178, 0.889, 0.043, silver, 1.23)
        disc(x, y, z + 0.183, 0.818, 0.028, verdigris, 1.23)
        ring(x, y, z + 0.19, 0.757, 0.027, gold, 1.25)
        photograph(x, y, z + 0.203, 1.497, 1.884, "left" if lid else "right")
        for i in range(44):
            t = i * tau / 44
            disc(x + 0.825 * cos(t), 1.016 * sin(t), z + 0.19, 0.018, 0.026, old if i % 4 else gold, 1, n=10)
        # The exterior is always built, even under the open locket.
        for r in [0.88, 0.829]:
            ring(x, 0, z + 0.004, r, 0.009, gold, 1.23)
        star(x, 0, z - 0.003, 0.496 if lid else 0.16, gold)
        if lid:
            disc(x, 0, z - 0.005, 0.107, 0.013, verdigris)
            for i in range(8):
                t = i * tau / 8
                ring(x + 0.59 * cos(t), 0.714 * sin(t), z - 0.002, 0.051, 0.012, brass)
        else:
            # Viewed through a half-turn about Y, the inscription reads left to right.
            words(x, 0.303, z - 0.004, "Until the", 0.283, ink, (0, pi, 0))
            words(x, -0.315, z - 0.004, "stars go out.", 0.252, ink, (0, pi, 0))
    parent = root
    hinge.rotation_euler.y = 0
    render("locket-open")
    hinge.rotation_euler.y = pi
    root.location.x = -0.98
    render("locket-front")
    links.scale.z = -1
    links.location.z = 0.498
    # Only the first links rise off the mat to meet the bow on the reverse.
    for o in links.children:
        o.location.z += 0.275 * max(0, 1 - (o.location.x - 1.09) / 0.41)
    root.rotation_euler.y = pi
    root.location = (0.98, 0, 0.498)
    render("locket-reverse")
    if "motion" in modes:
        links.scale.z = 1
        links.location.z = 0
        for o in links.children:
            o.location.z -= 0.275 * max(0, 1 - (o.location.x - 1.09) / 0.41)
        root.rotation_euler.y = 0
        for i in range(21):
            t = (1 + cos(pi * i / 20)) * 0.5
            root.location = (-0.98 * t, 0, 0)
            hinge.rotation_euler.y = pi * t
            # Pull up slightly for the edge-on pose to keep the whole lid in frame.
            rise = sin(pi * i / 20) ** 2
            scene.camera.data.shift_y = 0.045 * rise
            scene.camera.data.lens = 55 - 5 * rise
            render(f"lid-{i:02d}", True)


if "locket" in chosen:
    locket()


def winding_key():
    axis = (0, pi / 2, 0)
    disc(1.86, -0.34, 0.645, 0.063, 0.78, brass, 1, axis)
    for x in [1.79, 2.14]:
        disc(x, -0.34, 0.645, 0.134, 0.1, gold, 1, axis)
    box(2.27, -0.34, 0.645, 0.204, 0.105, 0.107, brass, 0.025)
    for sign in [-1, 1]:
        ring(2.4, -0.34 + sign * 0.19, 0.645, 0.176, 0.054, brass, 1.17, n=40)


def music():
    global parent
    desk()
    root = parent
    root.scale = (0.727, 0.727, 0.727)
    root.location = (-0.11, -0.546, 0.008)
    root.rotation_euler.z = 0.097
    axis = (0, pi / 2, 0)
    for x in [-1.412, 1.412]:
        for y in [-0.77, 0.77]:
            disc(x, y, 0.075, 0.138, 0.15, walnut)
            ring(x, y, 0.08, 0.129, 0.014, brass)
    box(0, 0, 0.217, 3.4, 2, 0.2, walnut, 0.055)
    box(0, 0, 0.318, 3.15, 1.825, 0.02, navy, 0.02)
    for sign in [-1, 1]:
        box(0, 0.943 * sign, 0.672, 3.375, 0.119, 0.914, walnut, 0.023)
        box(0, 0.943 * sign, 1.116, 3.415, 0.125, 0.055, brass)
        box(0, 0.995 * sign, 0.287, 3.361, 0.027, 0.027, brass, 0.005)
        box(1.636 * sign, 0, 0.672, 0.121, 1.827, 0.914, walnut, 0.023)
        box(1.636 * sign, 0, 1.116, 0.13, 1.84, 0.055, brass)
        for side in [-1, 1]:
            box(1.609 * sign, 0.961 * side, 0.647, 0.143, 0.129, 0.936, brass, 0.03)
            for z in [0.294, 0.941]:
                disc(1.609 * sign, 1.031 * side, z, 0.039, 0.024, gold, 1, (pi / 2, 0, 0), 20)
        disc(1.19 * sign, 0.983, 1.153, 0.064, 0.368, brass, 1, axis)
    box(0, -1.02, 0.928, 0.472, 0.077, 0.281, brass, 0.021)
    disc(0, -1.061, 0.956, 0.072, 0.018, ink, 1, (pi / 2, 0, 0))
    box(0, -1.069, 0.903, 0.052, 0.021, 0.107, ink, 0.004)
    # Pinned cylinder, journals and bronze bearing blocks
    cy, cz = 0.269, 0.738
    disc(-0.27, cy, cz, 0.066, 2.577, silver, 1, axis)
    for x in [-1.42, 0.806]:
        box(x, cy, 0.529, 0.123, 0.509, 0.424, brass, 0.048)
        disc(x, cy, cz, 0.246, 0.132, brass, 1, axis)
        disc(x, cy, cz, 0.117, 0.179, blue, 1, axis)
        box(x, cy, 0.352, 0.198, 0.666, 0.046, brass)
    # Visible spiral mainspring underneath a ratchet.
    disc(1.212, 0.23, 0.416, 0.31, 0.14, brass)
    disc(1.212, 0.23, 0.489, 0.276, 0.026, blue)
    curve(
        [
            (
                1.212 + (0.03 + i * 0.00049) * cos(i * 0.086),
                0.23 + (0.03 + i * 0.00049) * sin(i * 0.086),
                0.518,
            )
            for i in range(463)
        ],
        0.009,
        silver,
    )
    disc(1.212, 0.23, 0.532, 0.058, 0.077, gold)
    for i in range(23):
        t = tau * i / 23
        box(1.212 + 0.296 * cos(t), 0.23 + 0.296 * sin(t), 0.493, 0.065, 0.042, 0.072, gold, 0.004, (0, 0, t))
    # The key drives the visible spring through a small pinion.
    disc(1.146, -0.344, 0.647, 0.047, 0.942, brass, 1, axis)
    disc(1.212, -0.196, 0.64, 0.124, 0.291, brass, 1, (pi / 2, 0, 0))
    box(1.254, -0.338, 0.474, 0.43, 0.276, 0.169, blue, 0.02)
    ring(1.29, -0.34, 0.648, 0.108, 0.017, gold, rot=axis)
    winding_key()
    # Each tooth projects to the nearest point of the drum. The tuned comb
    # answers the basin with the seven notes in src/game/audio/resonance.ts.
    box(-0.305, -0.63, 0.473, 2.015, 0.342, 0.26, brass, 0.026)
    box(-0.305, -0.65, 0.657, 2.056, 0.29, 0.148, blue, 0.027)
    for x in [-1.179, -0.31, 0.569]:
        disc(x, -0.637, 0.748, 0.082, 0.05, brass)
        box(x, -0.637, 0.773, 0.118, 0.018, 0.011, ink, 0.002, (0, 0, x))
    notes = [(0, 0), (0.5, 7), (0.75, 10), (1.5, 5), (2, 3), (2.25, -2), (3, 0)]

    def column(note):
        return -0.311 + note * 0.108

    teeth = []
    for i in range(-8, 9):
        teeth.append((i, box(column(i), -0.282, 0.727, 0.088, 0.472, 0.049, silver, 0.009)))
    barrel = place("Pinned cylinder", None, (-0.311, cy, cz))
    parent = barrel
    disc(0, 0, 0, 0.294, 1.995, brass, 1, axis)
    for x in [-0.982, 0.982]:
        disc(x, 0, 0, 0.324, 0.059, gold, 1, axis)
        disc(x * 0.967, 0, 0, 0.303, 0.017, blue, 1, axis)
    for i in range(-8, 9):
        ring(0.108 * i, 0, 0, 0.294, 0.0025, gold, 1, axis, 48)
    for t, note in notes:
        # A positive X rotation carries a pin down past the near tooth.
        a = pi - t * tau / 4
        disc(
            column(note - 4) + 0.311,
            0.316 * cos(a),
            0.316 * sin(a),
            0.026,
            0.068,
            silver,
            1,
            (a - pi / 2, 0, 0),
            14,
        )
    parent = root
    lid = place("Walnut lid", None, (0, 0.975, 1.152))
    parent = lid
    box(0, -0.968, 0.085, 3.415, 2.01, 0.171, walnut, 0.051)
    box(0, -0.966, -0.007, 3.115, 1.736, 0.03, navy, 0.011)
    for sign in [-1, 1]:
        for x in [1.516, 1.347]:
            box(sign * x, -0.962, -0.032, 0.022, 1.645 if x > 1.5 else 1.301, 0.014, gold, 0.003)
        for y in [0.821, 0.65]:
            box(0, -0.963 + y * sign, -0.031, 3.036 if y > 0.7 else 2.685, 0.021, 0.014, gold, 0.003)
        ring(sign * 0.952, -0.963, -0.03, 0.163, 0.015, brass)
        star(sign * 0.952, -0.963, -0.038, 0.11, gold)
    ring(0, -0.961, -0.04, 0.451, 0.017, brass)
    star(0, -0.961, -0.042, 0.55, gold)
    disc(0, -0.961, -0.055, 0.086, 0.03, verdigris)
    for x in [-1.61, 1.61]:
        box(x, -0.966, 0.173, 0.032, 1.828, 0.02, gold, 0.005)
    for y in [-0.064, -1.873]:
        box(0, y, 0.173, 3.242, 0.027, 0.02, gold, 0.005)
    star(0, -0.965, 0.175, 0.723, brass)
    ring(0, -0.965, 0.17, 0.539, 0.02, gold)
    disc(0, -0.965, 0.186, 0.163, 0.04, verdigris)
    lid.rotation_euler.x = -1.61
    render("music-box-front")
    lid.rotation_euler.x = 0
    root.location.y = -0.167
    root.rotation_euler.z = pi + 0.14
    render("music-box-reverse")
    if "motion" in modes:
        root.location.y = -0.546
        root.rotation_euler.z = 0.097
        lid.rotation_euler.x = -1.61
        for frame in range(64):
            time = frame / 16
            barrel.rotation_euler.x = time * tau / 4
            for i, tooth in teeth:
                lift = sum(max(0, 1 - abs(time - t) / 0.115) for t, n in notes if n - 4 == i)
                tooth.rotation_euler.x = -0.17 * lift
                tooth.location.z = 0.727 - 0.038 * lift
            render(f"comb-{frame:02d}", True)


if "music-box" in chosen:
    music()


def watch():
    global parent
    desk()
    parent.location.y = -0.176
    parent.rotation_euler.z = 0.047
    root = parent
    ring(0, 1.574, 0.156, 0.221, 0.059, brass)
    disc(0, 1.35, 0.163, 0.146, 0.195, brass, 1, (pi / 2, 0, 0))
    for i in range(24):
        t = i * tau / 24
        disc(0.149 * cos(t), 1.357, 0.163 + 0.149 * sin(t), 0.013, 0.121, gold, 1, (pi / 2, 0, 0), 8)
    disc(0, 0, 0.145, 1.274, 0.258, brass)
    for z in [0.039, 0.191, 0.281]:
        ring(0, 0, z, 1.217, 0.039, gold)
    disc(0, 0, 0.266, 1.164, 0.046, ink)
    ring(0, 0, 0.292, 1.128, 0.025, brass)
    disc(0, 0, 0.302, 1.094, 0.048, mat("Ivory dial", "fff3d0", 0, 0.54, ("fadaae", 38, 0.002)))
    ring(0, 0, 0.328, 0.768, 0.006, brass)
    ring(0, 0, 0.328, 0.985, 0.012, brass)
    romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
    for i in range(60):
        a = tau * i / 60
        box(
            1.023 * sin(a),
            1.023 * cos(a),
            0.334,
            0.017,
            0.095 if i % 5 == 0 else 0.046,
            0.009,
            ink,
            0.003,
            (0, 0, -a),
        )
        if not i % 5:
            words(0.882 * sin(a), 0.882 * cos(a), 0.336, romans[i // 5], 0.145, ink)
    star(0, 0, 0.336, 0.68, ivory)
    star(0, -0.486, 0.342, 0.112, verdigris)
    # Minutes and hours share the same arbor. 47 minutes advances the hour hand, too.
    for minute, length, w, z, m in [
        (47, 0.998, 0.049, 0.37, blue),
        ((3 + 47 / 60) * 5, 0.656, 0.084, 0.4, ink),
    ]:
        a = minute * tau / 60
        parent = place("Hand", None, (0, 0, z), rot=(0, 0, -a))
        mesh(
            "Arrow",
            [
                (-w * 0.47, -0.194, 0),
                (w * 0.47, -0.194, 0),
                (w, length * 0.72, 0),
                (0, length, 0),
                (-w, length * 0.72, 0),
            ],
            [(0, 1, 2, 3, 4)],
            (0, 0, 0),
            m,
        )
        box(0, length * 0.439, 0.007, 0.021, length * 0.643, 0.009, gold, 0.002)
        parent = root
    disc(0, 0, 0.403, 0.118, 0.066, brass)
    disc(0, 0, 0.439, 0.058, 0.016, verdigris)
    # A thin polished crystal spans both hands.
    crystal = mat("Crystal", "d5ffff", 0, 0.09)
    b = crystal.node_tree.nodes.get("Principled BSDF").inputs
    b["Transmission Weight"].default_value = 1
    b["IOR"].default_value = 1.26
    disc(0, 0, 0.465, 1.145, 0.015, crystal)
    lathe(0, 0, 0.295, [(1.164, 0), (1.167, 0.157), (1.133, 0.189), (1.115, 0.182), (1.115, 0.16)], brass)
    for r in [0.47, 0.51, 0.966, 1.059]:
        ring(0, 0, 0.021, r, 0.012, brass)
    for i in range(6):
        a = i * tau / 6
        star(0.738 * cos(a), 0.738 * sin(a), 0.011, 0.17, gold)
    star(0, 0, 0.014, 0.375, blue)
    render("pocket-watch-front")
    root.rotation_euler.y = pi
    root.location.z = 0.487
    render("pocket-watch-reverse")


def king():
    desk()
    root = parent
    profile = [
        (0.0, 0),
        (0.713, 0),
        (0.745, 0.061),
        (0.747, 0.289),
        (0.683, 0.361),
        (0.684, 0.441),
        (0.599, 0.503),
        (0.576, 0.596),
        (0.411, 0.763),
        (0.312, 1.023),
        (0.267, 1.339),
        (0.312, 1.517),
        (0.494, 1.58),
        (0.511, 1.686),
        (0.351, 1.744),
        (0.427, 1.985),
        (0.552, 2.119),
        (0.545, 2.196),
        (0.175, 2.238),
        (0, 2.238),
    ]
    lathe(0, 0, 0, profile, ivory)
    for z, r, m in [
        (0.074, 0.746, walnut),
        (0.311, 0.714, walnut),
        (0.418, 0.672, verdigris),
        (0.479, 0.625, verdigris),
        (1.585, 0.494, brass),
        (1.728, 0.416, walnut),
        (2.119, 0.54, brass),
    ]:
        ring(0, 0, z, r, 0.036, m)
    box(0, 0, 2.491, 0.144, 0.171, 0.626, ivory, 0.026)
    box(0, 0, 2.578, 0.568, 0.178, 0.133, ivory, 0.026)
    words(0, -0.745, 0.192, "J.M.", 0.174, walnut, (pi / 2, 0, 0))
    disc(0, 0, -0.004, 0.631, 0.018, felt)
    ring(0, 0, -0.024, 0.552, 0.013, verdigris)
    root.location = (-1.23, -0.574, 0.774)
    root.rotation_euler = (-pi / 2 - 0.104, 0, -1.134)
    render("chess-piece-front")
    root.location = (1.15, -0.494, 0.774)
    root.rotation_euler = (-pi / 2 - 0.104, 0, 1.14)
    reverse = root.rotation_euler.to_quaternion() @ Quaternion((0, 0, 1), pi)
    root.rotation_mode = "QUATERNION"
    root.rotation_quaternion = reverse
    render("chess-piece-reverse")


def glasses():
    global parent
    desk()
    root = parent
    root.rotation_euler.z = 0.098
    root.location = (0, -0.51, 0)
    box(0, 0, 0.153, 3.694, 1.438, 0.287, walnut, 0.124)
    box(0, 0, 0.288, 3.564, 1.315, 0.109, brass, 0.043)
    box(0, 0, 0.316, 3.466, 1.267, 0.123, navy, 0.061)
    box(0, -0.723, 0.254, 0.451, 0.094, 0.201, brass, 0.04)
    for side in [-1, 1]:
        disc(1.329 * side, 0.681, 0.374, 0.08, 0.348, brass, 1, (0, pi / 2, 0))
    lid = place("Hinged half", None, (0, 0.67, 0.396))
    parent = lid
    box(0, -0.668, 0.14, 3.681, 1.398, 0.273, walnut, 0.117)
    box(0, -0.667, 0.005, 3.502, 1.231, 0.059, verdigris, 0.022)
    box(0, -0.667, -0.038, 2.24, 0.674, 0.021, paper, 0.009)
    for s, y in [("PROPERTY OF THE", -0.861), ("HEAD LIBRARIAN", -0.52)]:
        words(0, y, -0.063, s, 0.188, ink, (pi, 0, 0))
    for x in [-1.387, 1.387]:
        star(x, -0.667, -0.042, 0.187, gold)
    ring(0, -0.667, 0.28, 0.28, 0.024, brass)
    star(0, -0.667, 0.28, 0.351, gold)
    parent = root
    lens = mat("Ground glass", "69a9ae", 0.18, 0.22)
    b = lens.node_tree.nodes.get("Principled BSDF").inputs
    b["Transmission Weight"].default_value = 0.63
    b["IOR"].default_value = 1.47
    for sign in [-1, 1]:
        x = 0.808 * sign
        ring(x, -0.047, 0.534, 0.657, 0.031, gold, 0.853)
        disc(x, -0.047, 0.534, 0.648, 0.049, lens, 0.85)
        disc(1.527 * sign, 0.016, 0.511, 0.059, 0.221, brass)
        curve(
            [
                (1.437 * sign, 0.043, 0.531),
                (1.52 * sign, 0.021, 0.526),
                (1.534 * sign, 0.21, 0.424),
                (1.349 * sign, 0.352, 0.425),
                (-1.032 * sign, 0.332, 0.444),
                (-1.286 * sign, 0.211, 0.444),
            ],
            0.024,
            brass,
        )
    curve(
        [(0.163 * cos(t * pi / 24), 0.064 + 0.108 * sin(t * pi / 24), 0.534) for t in range(25)], 0.031, brass
    )
    for points in [
        [(0.245, -0.267), (0.494, -0.123), (0.717, -0.143), (0.751, 0.12), (0.951, 0.286), (0.969, 0.492)],
        [(0.717, -0.143), (0.928, -0.328), (1.129, -0.319), (1.249, -0.452)],
        [(0.751, 0.12), (0.638, 0.256), (0.439, 0.303), (0.411, 0.393)],
    ]:
        curve([(x, y, 0.562) for x, y in points], 0.011, silver)
    lid.rotation_euler.x = -1.991
    render("glasses-front")
    # The temples fold into the case. The reverse shows the closed clasp.
    root.rotation_euler.z = pi + 0.13
    root.location = (0, 0, 0)
    lid.rotation_euler.x = 0
    lid.location.z = 0.685
    for sign in (-1, 1):
        box(0, sign * 0.663, 0.486, 3.608, 0.094, 0.304, walnut, 0.03)
        box(sign * 1.781, 0, 0.486, 0.092, 1.365, 0.304, walnut, 0.03)
        disc(sign * 1.329, 0.681, 0.619, 0.08, 0.348, brass, 1, (pi / 2, 0, 0))
    box(0, 0, 0.631, 3.649, 1.416, 0.051, brass)
    render("glasses-reverse")


for name, make in [("pocket-watch", watch), ("chess-piece", king), ("glasses", glasses)]:
    if name in chosen:
        make()


def paper_study(name):
    global parent
    desk()
    root = parent
    root.rotation_euler.z = 0.084
    fold = mat("Paper edges", "c6a56f", 0, 0.72, ("f9e9c2", 46, 0.004))
    faded = mat("Fade", "ae7746", 0, 0.85)
    if name == "drawing":
        box(0, 0, 0.012, 2.747, 2.917, 0.024, paper, 0.008)
        photograph(0, 0, 0.025, 2.645, 2.807, "ship", False)
        mesh(
            "Dog ear",
            [(0.862, -1.456, 0), (1.373, -1.456, 0), (1.373, -0.947, 0)],
            [(0, 1, 2)],
            (0, 0, 0.026),
            paper,
        )
        mesh(
            "Folded corner",
            [(0.862, -1.456, 0), (1.373, -0.947, 0), (0.864, -0.955, 0)],
            [(0, 1, 2)],
            (0, 0, 0.028),
            fold,
        )
        curve([(0.862, -1.455, 0.034), (0.865, -0.955, 0.034), (1.373, -0.947, 0.034)], 0.009, faded)
        parent = place("Crayon", None, (-1.792, -0.156, 0.091), rot=(0, -0.019, -0.344))
        disc(0, 0, 0, 0.091, 1.46, red, 1, (pi / 2, 0, 0))
        disc(0, -0.041, 0, 0.094, 1.06, mat("Wrapper", "f18956"), 1, (pi / 2, 0, 0))
        for y in [-0.48, 0.384]:
            ring(0, y, 0, 0.093, 0.011, red, 1, (pi / 2, 0, 0))
        lathe(0, 0.73, 0, [(0.091, 0), (0.018, 0.148), (0, 0.15)], red, rot=(-pi / 2, 0, 0))
        parent = root
        render("drawing-front")
        root.rotation_euler.y = pi
        root.location.z = 0.028
        # The crayon stays to the left as the paper is turned.
        for child in root.children:
            if child.name.startswith("Crayon"):
                child.location.x *= -1
                child.location.z = -0.063
        curve([(-1.373, 0.027, -0.003), (-0.08, 0.033, -0.003), (1.373, 0.05, -0.003)], 0.008, fold)
        curve([(0.127, -1.456, -0.003), (0.124, 0.02, -0.003), (0.118, 1.456, -0.003)], 0.008, fold)
        for j in range(6):
            curve(
                [(-1.08 + 0.051 * j, -1.23, -0.004), (-1.18 + 0.051 * j, -0.912 + 0.043 * sin(j), -0.004)],
                0.014,
                red,
            )
    elif name == "letter":
        box(0, 0, 0.025, 3.52, 2.476, 0.05, paper)
        for y in [-0.406, 0.406]:
            box(0, y, 0.053, 3.49, 0.019, 0.006, fold, 0.002)
            box(0, y + 0.017, 0.054, 3.49, 0.005, 0.006, faded, 0.002)
        lines = [
            "Dear Michael,",
            "I know you said not to wait,",
            "but I am waiting anyway.",
            "The evacuation ships",
            "are leaving tomorrow.",
            "I saved you a seat.",
            "Please come home.",
        ]
        for j, line in enumerate(lines):
            o = words(-1.423, 1.02 - 0.281 * j, 0.056, line, 0.209, ink)
            o.data.align_x = "LEFT"
            o.data.shear = 0.18
        words(1.013, -0.988, 0.056, "—R", 0.247, ink)
        render("letter-front")
        root.rotation_euler.z = -0.11
        box(0, 0, 0.102, 3.561, 2.494, 0.056, fold)
        for side in [-1, 1]:
            curve([(side * 1.76, -1.201, 0.135), (0, 0.252, 0.135)], 0.008, faded)
        mesh("Flap", [(-1.78, 1.244, 0), (0, -0.372, 0), (1.78, 1.244, 0)], [(0, 1, 2)], (0, 0, 0.142), paper)
        curve([(-1.774, 1.241, 0.148), (0, -0.367, 0.148), (1.774, 1.241, 0.148)], 0.012, faded)
        for x in [-0.11, 0.106]:
            box(x, -0.622, 0.161, 0.159, 1.06, 0.018, verdigris, 0.004, (0, 0, x * 0.62))
        disc(0, -0.254, 0.194, 0.382, 0.062, red)
        ring(0, -0.254, 0.223, 0.329, 0.034, red)
        star(0, -0.254, 0.232, 0.272, gold)
    else:
        box(0, 0, 0.016, 2.945, 2.987, 0.032, paper)
        box(0, 0, 0.033, 2.828, 2.901, 0.006, fold, 0.002)
        lavender = mat("Lavender", "825888", 0, 0.65, ("e9bfe4", 33, 0.004))
        stem = mat("Sage", "2a583a", 0, 0.76, ("9eac6f", 13, 0.006))
        centre = mat("Stamen", "c06d2d", 0, 0.72)
        cx, cy = -0.227, 0.347
        curve(
            [(cx, cy, 0.085), (-0.122, -0.212, 0.085), (0.151, -0.682, 0.085), (0.811, -1.103, 0.085)],
            0.034,
            stem,
        )

        def petal(x, y, z, length, radius, a, m):
            verts = []
            faces = []
            for i in range(23):
                t = i / 22
                for j in range(9):
                    u = (j - 4) / 4
                    verts.append(
                        (length * t, radius * sin(t * pi) ** 0.71 * u, 0.021 * u * u + 0.009 * cos(t * 21))
                    )
                    if i * j:
                        q = i * 9 + j
                        faces.append((q - 10, q - 1, q, q - 9))
            mesh("Pressed petal", verts, faces, (x, y, z), m, 0, (0, 0, a))

        petal(0.26, -0.708, 0.074, 1.348, 0.26, 0.84, stem)
        petal(0.21, -0.731, 0.071, 1.367, 0.278, 3.012, stem)
        for i in range(9):
            petal(cx, cy, 0.115 + 0.008 * i, 1.024 + 0.048 * cos(i * 3), 0.319, tau * i / 9, lavender)
        disc(cx, cy, 0.199, 0.237, 0.047, centre)
        for i in range(16):
            a = tau * i / 16
            disc(cx + 0.201 * cos(a), cy + 0.201 * sin(a), 0.218, 0.048, 0.047, ivory, 1, n=12)
        box(0.565, -0.966, 0.135, 0.739, 0.161, 0.008, ivory, 0.002, (0, 0, 0.711))
        wax = mat("Wax paper", "f5ead5", 0, 0.44)
        wax.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.058
        box(0, 0, 0.258, 2.838, 2.922, 0.003, wax, 0.001)
        render("pressed-flower-front")
        # Lift the pressed plant from the backing and look through the other leaf.
        for child in list(root.children)[:2]:
            child.hide_render = True
        root.rotation_euler.y = pi
        root.location.z = 0.302
        box(0, 0, 0.286, 2.945, 2.986, 0.032, paper)
        curve([(0.254, -0.71, 0.043), (0.606, -0.324, 0.043), (1.121, 0.24, 0.043)], 0.011, stem)
        curve([(0.212, -0.733, 0.043), (-0.46, -0.644, 0.043), (-1.069, -0.562, 0.043)], 0.011, stem)
        box(0, 0, 0.033, 2.838, 2.922, 0.004, wax, 0.001)
    render(name + "-reverse")


for item in ["drawing", "letter", "pressed-flower"]:
    if item in chosen:
        paper_study(item)
