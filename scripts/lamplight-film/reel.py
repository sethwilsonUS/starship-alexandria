"""Keep That Light On. Cycles shots, Blender 5.3.0, optical bench & frame delivery."""

import argparse
import gzip
import json
from math import cos, sin, pi, tau
from pathlib import Path
import random
import shutil
import subprocess
import tempfile
import time

import bpy
import numpy as np
from mathutils import Vector
from blender_device_setup import configure_cycles_gpu, parse_cf_args


def obj(name, data=None, xyz=(0, 0, 0)):
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.location = xyz
    return o


def light(name, xyz, energy, color, width, aim=None, kind="AREA"):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = color
    lamp = obj(name, data, xyz)
    if kind == "SUN":
        data.angle = width
    elif kind == "AREA":
        data.shape = "DISK"
        data.size = width
    elif kind == "POINT":
        data.shadow_soft_size = width
    if aim is not None:
        lamp.rotation_euler = (Vector(xyz) - Vector(aim)).to_track_quat("Z", "Y").to_euler()
    return lamp


def key(o, frame, *paths):
    for path in paths:
        o.keyframe_insert(data_path=path, frame=frame)


def point(frame, xyz, look, roll, lens, focus=None):
    cam.location = xyz
    eye = Vector(xyz)
    q = (Vector(look) - eye).to_track_quat("-Z", "Y")
    cam.rotation_euler = q.to_euler()
    cam.rotation_euler.rotate_axis("Z", roll)
    key(cam, frame, "location", "rotation_euler")
    cam.data.lens = lens
    key(cam.data, frame, "lens")
    if focus is not None:
        cam.data.dof.focus_distance = (Vector(focus) - eye).length
        key(cam.data.dof, frame, "focus_distance")


def glow(strength, size, threshold):
    tree = bpy.data.node_groups.new("Ground glass", "CompositorNodeTree")
    scene.compositing_node_group = tree
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    passes = tree.nodes.new("CompositorNodeRLayers")
    glare = tree.nodes.new("CompositorNodeGlare")
    for k, value in (
        ("Type", "Fog Glow"),
        ("Quality", "High"),
        ("Strength", strength),
        ("Threshold", threshold),
        ("Size", size),
    ):
        glare.inputs[k].default_value = value
    out = tree.nodes.new("NodeGroupOutput")
    passes.location = -400, 0
    out.location = 300, 0
    tree.links.new(passes.outputs["Image"], glare.inputs["Image"])
    tree.links.new(glare.outputs["Image"], out.inputs["Image"])


def dawn(inputs, *, hull_edit=None, wake=None):
    # Per-corner normals keep the lofted observatory ribs round. Winding in
    # the original renderer was free because Metal shaded both sides.
    with gzip.open(inputs / "hull.bin.gz", "rb") as f:
        a = np.frombuffer(f.read(), "<f4").reshape(-1, 3, 12)
    if hull_edit is not None:
        a = hull_edit(a)
    p = a[:, :, [0, 2, 1]].copy()
    n = a[:, :, [3, 5, 4]].copy()
    p[:, :, 1] *= -1
    n[:, :, 1] *= -1
    # The Metal loft normals are smooth around the circle but flat across
    # each glazed tier. Follow the ellipsoid through all fifteen tiers, so
    # the sunrise reflection travels continuously across each observatory.
    for x, z, radius in [(0, 2.28 + 1.18 + 0.23, 3.17), (-13.61, 2.18 + 0.92 + 0.23, 2.37)]:
        local = p - np.array([x, 0, z], dtype="f4")
        gradient = local.copy()
        gradient[:, :, 2] /= 0.68**2
        dist = np.sum(local * gradient, axis=2)
        dome = np.all((np.abs(dist - radius**2) < 0.0001) & (local[:, :, 2] >= -0.0001), axis=1)
        if int(sum(dome)) != 1920:
            raise ValueError("Observatory geometry changed. Recheck dome normals.")
        smooth = gradient[dome]
        n[dome] = smooth / np.linalg.norm(smooth, axis=2, keepdims=True)
    geometric = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    ok = np.linalg.norm(geometric, axis=1) > 1e-10
    reverse = np.sum(geometric * n[:, 0], axis=1) < 0
    for arr in [p, n]:
        arr[reverse] = arr[reverse, ::-1]
    me = bpy.data.meshes.new("Twin observatories · original lofts")
    me.vertices.add(3 * int(sum(ok)))
    me.vertices.foreach_set("co", np.ascontiguousarray(p[ok]).ravel())
    me.loops.add(len(me.vertices))
    me.loops.foreach_set("vertex_index", np.arange(len(me.vertices), dtype=np.int32))
    me.polygons.add(int(sum(ok)))
    me.polygons.foreach_set("loop_start", np.arange(0, len(me.vertices), 3, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
    me.update()
    me.normals_split_custom_set(n[ok].reshape(-1, 3).tolist())
    for label, index in [("Enamel", 6), ("Response", 9)]:
        attr = me.attributes.new(label, "FLOAT_VECTOR", "FACE")
        attr.data.foreach_set("vector", np.ascontiguousarray(a[ok, 0, index : index + 3]).ravel())
    obj("Alexandria", me)
    mat = bpy.data.materials.new("Observatory brass and glass")
    me.materials.append(mat)
    mat.use_nodes = True
    tree = mat.node_tree
    node, link = tree.nodes.new, tree.links.new
    bsdf = tree.nodes.get("Principled BSDF")
    color = node("ShaderNodeAttribute")
    color.attribute_name = "Enamel"
    surface = node("ShaderNodeAttribute")
    surface.attribute_name = "Response"
    split = node("ShaderNodeSeparateXYZ")
    link(surface.outputs["Vector"], split.inputs[0])
    link(color.outputs["Color"], bsdf.inputs["Base Color"])
    link(color.outputs["Color"], bsdf.inputs["Emission Color"])
    for i, socket in enumerate(["Roughness", "Metallic", "Emission Strength"]):
        link(split.outputs[i], bsdf.inputs[socket])
    bsdf.inputs["Coat Weight"].default_value = 0.15
    bsdf.inputs["Coat Roughness"].default_value = 0.19
    color.location, surface.location, split.location = (-600, 240), (-820, -100), (-560, -100)

    # The same cyclones as the beam shot light the underside and make
    # independently moving reflections between dome ribs and polished panels.
    with gzip.open(inputs / "skylight.f16.gz", "rb") as f:
        texels = np.frombuffer(f.read(), "<f2").reshape(2048, 4096, 4)
    image = bpy.data.images.new("Earth · light probe", width=4096, height=2048, float_buffer=True)
    image.pixels.foreach_set(texels[::-1].astype("f4").ravel())
    image.update()
    image.pack()
    tree = scene.world.node_tree
    dome = tree.nodes.new("ShaderNodeTexEnvironment")
    dome.image = image
    dome.location = -650, 150
    bg = tree.nodes["Background"]
    tree.links.new(dome.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 1.35
    # A shadow edge travels along the archive from the far cupola forward.
    sunlight = (-0.53, 0.83, 0.16)
    light("Solar disc", sunlight, 16, (1, 0.62, 0.27), 0.034, (0, 0, 0), "SUN")
    light("Aurora", (-16, -6, 13), 950, (0.36, 0.61, 1), 12, (0, 0, 0))
    light("Earthshine", (8, -9, -15), 2500, (0.14, 0.44, 1), 19, (0, 0, 0))
    light("First light", (14, -8, 20), 1900, (1, 0.67, 0.36), 11, (0, 0, 0))
    glint = light("First light · reflected by capsule", (20, -31, 8), 4200, (1, 0.67, 0.33), 8, (0, 0, 0))
    glint.data.shape = "RECTANGLE"
    glint.data.size_y = 4
    for f, x, watts in [(1, 20, 0), (38, 15, 1500), (99, 0, 4600), (168, -22, 3200)]:
        glint.location.x = x
        glint.rotation_euler = glint.location.to_track_quat("Z", "Y").to_euler()
        glint.data.energy = watts
        key(glint, f, "rotation_euler", "location")
        key(glint.data, f, "energy")
    for y, z, radius in [(0, 0, 1.85), (-4.06, -0.76, 0.9), (4.06, -0.76, 0.9)]:
        light("Engine", (-21.9, y, z), 110 * radius, (0.16, 0.53, 1), 1.2, kind="POINT")
        # Tapered transparent shells, independent of camera angle.
        for r, l, c, power in wake or [
            (0.7, 9, (0.44, 0.89, 1), 5.8),
            (1.48, 13, (0.11, 0.47, 1), 1.8),
            (2.36, 17, (0.065, 0.36, 1), 0.21),
        ]:
            bpy.ops.mesh.primitive_cone_add(
                vertices=32,
                radius1=r * radius,
                radius2=r * radius * 0.65,
                end_fill_type="NOTHING",
                depth=l * radius,
                rotation=(0, -pi / 2, 0),
                location=(-20.85 - l * radius / 2, y, z),
            )
            plume = bpy.context.object
            plume.name = "Ion wake"
            for poly in plume.data.polygons:
                poly.use_smooth = True
            plume.visible_shadow = False
            engine = bpy.data.materials.new("Blue exhaust")
            engine.use_nodes = True
            engine.cycles.emission_sampling = "NONE"
            plume.data.materials.append(engine)
            tree = engine.node_tree
            tree.nodes.clear()
            node, link = tree.nodes.new, tree.links.new
            zc = node("ShaderNodeSeparateXYZ")
            link(node("ShaderNodeTexCoord").outputs["Generated"], zc.inputs[0])
            fade = node("ShaderNodeMapRange")
            fade.inputs["To Min"].default_value = power
            fade.inputs["To Max"].default_value = 0
            fade.interpolation_type = "SMOOTHSTEP"
            link(zc.outputs["Z"], fade.inputs[0])
            emit = node("ShaderNodeEmission")
            emit.inputs["Color"].default_value = (*c, 1)
            falloff = node("ShaderNodeMath")
            falloff.operation = "POWER"
            falloff.inputs[1].default_value = 3
            facing = node("ShaderNodeMath")
            facing.operation = "SUBTRACT"
            facing.inputs[0].default_value = 1
            link(node("ShaderNodeLayerWeight").outputs["Facing"], facing.inputs[1])
            link(facing.outputs[0], falloff.inputs[0])
            fold = node("ShaderNodeMath")
            fold.operation = "MULTIPLY"
            # Feather both ends. Seen from the bow, an unmasked near edge
            # draws a thin crescent across the sky above the engine.
            rim = node("ShaderNodeMapRange")
            rim.inputs["From Max"].default_value = 0.115
            rim.interpolation_type = "SMOOTHSTEP"
            link(zc.outputs["Z"], rim.inputs[0])
            plume_profile = node("ShaderNodeMath")
            plume_profile.operation = "MULTIPLY"
            link(fade.outputs[0], plume_profile.inputs[0])
            link(rim.outputs[0], plume_profile.inputs[1])
            link(plume_profile.outputs[0], fold.inputs[0])
            link(falloff.outputs[0], fold.inputs[1])
            link(fold.outputs[0], emit.inputs["Strength"])
            mix = node("ShaderNodeAddShader")
            link(node("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[0])
            link(emit.outputs[0], mix.inputs[1])
            link(mix.outputs[0], node("ShaderNodeOutputMaterial").inputs[0])
    bpy.ops.mesh.primitive_cube_add(size=1)
    limb = bpy.context.object
    limb.name = "Moving penumbra · shadow rays only"
    limb.scale = (110, 1, 65)
    limb.visible_camera = limb.visible_diffuse = limb.visible_glossy = limb.visible_transmission = False
    for f, x in [(1, 55 - 26 - 19), (113, 55 + 27 - 19)]:
        limb.location = x, 30, 6
        key(limb, f, "location")

    for f in range(scene.frame_end + 2):
        t = (f - 1) / (scene.frame_end - 1)
        point(
            f,
            (56 - 39 * t, -44 + 26 * t, 15 - 9 * t),
            (2.3 - 3 * t, 0.3, 0.63 + 2.33 * t * t),
            0.074 - 0.11 * t,
            35 + 6 * t,
        )
    glow(0.46, 0.62, 1.35)


def rgb(code):
    return tuple((int(code[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def surface(name, color, rough=0.55, metal=0, emit=0, grain=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bs = tree.nodes["Principled BSDF"]
    c = (*rgb(color), 1)
    bs.inputs["Base Color"].default_value = c
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    if emit:
        bs.inputs["Emission Color"].default_value = c
        bs.inputs["Emission Strength"].default_value = emit
    if grain:
        light_tone, size, strength = grain
        make, link = tree.nodes.new, tree.links.new
        coord = make("ShaderNodeTexCoord")
        noise = make("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = size
        noise.inputs["Detail"].default_value = 5
        noise.inputs["Roughness"].default_value = 0.63
        ramp = make("ShaderNodeValToRGB")
        for el, pos, value in zip(ramp.color_ramp.elements, (0.28, 0.72), (color, light_tone)):
            el.position = pos
            el.color = (*rgb(value), 1)
        bump = make("ShaderNodeBump")
        bump.inputs["Strength"].default_value = strength
        bump.inputs["Distance"].default_value = 0.08
        link(coord.outputs["Object"], noise.inputs[0])
        link(noise.outputs[0], ramp.inputs[0])
        link(ramp.outputs[0], bs.inputs["Base Color"])
        link(noise.outputs[0], bump.inputs["Height"])
        link(bump.outputs[0], bs.inputs["Normal"])
        coord.location, noise.location = (-1150, 0), (-940, 0)
        ramp.location, bump.location = (-660, 150), (-660, -160)
    return m


class Workshop:
    """Group fittings, with one mesh per movable assembly and bevel."""

    def __init__(self):
        self.parts = {}

    def form(self, p, faces, material, bevel=0):
        points, polygons, materials = self.parts.setdefault(bevel, ([], [], []))
        start = len(points)
        points.extend(p)
        for f in faces:
            polygons.append(tuple(i + start for i in f))
            materials.append(material)

    def join(self, a, b, material, bevel=0):
        n = len(a)
        faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
        faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        self.form(a + b, faces, material, bevel)

    def box(self, x, y, z, w, d, h, material, bevel=0, yaw=0, roll=0, tilt=0):
        from mathutils import Euler

        mat = Euler((tilt, roll, yaw)).to_matrix()

        def end(k):
            return [
                Vector((x, y, z)) + mat @ Vector((i * w / 2, j * d / 2, k * h / 2))
                for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))
            ]

        self.join(end(-1), end(1), material, bevel)

    def rod(self, start, end, radius, mat, last=None, n=12):
        p, q = Vector(start), Vector(end)
        axis = (q - p).normalized()
        v = axis.orthogonal().normalized()
        u = axis.cross(v)
        ring = [v * cos(i * tau / n) + u * sin(i * tau / n) for i in range(n)]
        self.join(
            [p + radius * a for a in ring], [q + (radius if last is None else last) * a for a in ring], mat
        )

    def cyl(self, x, y, z, r, h, mat, last=None, n=32):
        self.rod((x, y, z), (x, y, z + h), r, mat, last, n)

    def finish(self, name, parent=None):
        for bevel, (points, polygons, materials) in self.parts.items():
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(points, [], polygons)
            indices = {m: i for i, m in enumerate(dict.fromkeys(materials))}
            for mat in indices:
                mesh.materials.append(mat)
            mesh.polygons.foreach_set("material_index", [indices[m] for m in materials])
            mesh.update()
            part = obj(name, mesh)
            part.parent = parent
            if bevel:
                mod = part.modifiers.new("Edge highlights", "BEVEL")
                mod.width = bevel
                mod.segments = 3
                mod.harden_normals = True
        self.parts.clear()


def fog(name, xyz, extent, density, noise_scale=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    make, link = tree.nodes.new, tree.links.new
    shader = make("ShaderNodeVolumeScatter")
    shader.inputs["Color"].default_value = (0.49, 0.74, 1, 1)
    shader.inputs["Anisotropy"].default_value = 0.38
    shader.inputs["Density"].default_value = density
    out = make("ShaderNodeOutputMaterial")
    out.location = (240, 0)
    link(shader.outputs[0], out.inputs["Volume"])
    if noise_scale:
        # Cloud banks have physical depth with a soft edge on all six faces.
        tex = make("ShaderNodeTexCoord")
        noise = make("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = noise_scale
        noise.inputs["Detail"].default_value = 4
        noise.inputs["Roughness"].default_value = 0.6
        link(tex.outputs["Generated"], noise.inputs["Vector"])
        ball = make("ShaderNodeVectorMath")
        ball.operation = "DISTANCE"
        ball.inputs[1].default_value = (0.5, 0.5, 0.5)
        link(tex.outputs["Generated"], ball.inputs[0])
        f = make("ShaderNodeMath")
        f.operation = "SUBTRACT"
        link(noise.outputs["Fac"], f.inputs[0])
        link(ball.outputs["Value"], f.inputs[1])
        remap = make("ShaderNodeMapRange")
        remap.inputs["From Min"].default_value = 0.17
        remap.inputs["From Max"].default_value = 0.51
        remap.inputs["To Max"].default_value = density
        remap.interpolation_type = "SMOOTHSTEP"
        link(f.outputs[0], remap.inputs[0])
        link(remap.outputs[0], shader.inputs["Density"])
        tex.location, noise.location, ball.location = (-960, 0), (-740, 250), (-740, -200)
        f.location, remap.location = (-540, 0), (-320, 0)
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    bank = bpy.context.object
    bank.scale = extent
    bank.name = name
    bank.data.materials.append(m)
    bank.display_type = "WIRE"
    return bank


def sound(inputs):
    """Nell's lantern. The missing lens makes half a beam on the Drowned Quay."""
    # Ray marching resolves the wispy banks more cleanly than null scattering
    # at short animation sample counts. Keep the light in front of the ferry.
    scene.cycles.volume_biased = True
    scene.cycles.volume_step_rate = 1.95
    scene.cycles.volume_max_steps = 35
    scene.view_settings.look = "AgX - Very High Contrast"
    scene.cycles.max_bounces = 3
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.11, 0.29, 0.58, 1)
    bg.inputs[1].default_value = 0.56
    light("Low sun", (20, 32, 11), 5.9, (1, 0.63, 0.34), 0.09, (0, 0, 0), "SUN")
    light("Cloud break", (-11, -12, 33), 7200, (0.41, 0.73, 1), 24, (0, 0, 0))
    pick, U = random.choice, random.uniform
    wharf = Workshop()
    box, rod, cyl = wharf.box, wharf.rod, wharf.cyl
    brick = [
        surface("Storm-worn facade", c, grain=(d, 1.8, 0.31))
        for c, d in [
            ("42404c", "a08571"),
            ("434650", "8a9496"),
            ("754c49", "c79364"),
            ("514c5a", "dbb994"),
            ("786251", "d6b291"),
        ]
    ]
    lead = surface("Lead", "263748", 0.35, 0.44)
    roof = surface("Verdigris", "184451", 0.45, 0.26, grain=("5b988a", 2, 0.29))
    brass = surface("Tarnished brass", "b7722b", 0.27, 0.73, grain=("efb055", 4, 0.15))
    pane = surface("Unlit windows", "182332", 0.23, 0.4)
    plaster = surface("Band of red", "77272a", grain=("c2472f", 2, 0.3))
    white = surface("Salt and lime", "927f72", grain=("f0ddbd", 2, 0.36))
    rock = surface("Wet boulders", "141e29", 0.26, grain=("61574b", 1.5, 0.4))
    wood = surface("Pitch pine", "231d24", 0.37, grain=("765843", 1.4, 0.3))
    warm = surface("Safety light", "ff8e33", 0.28, 0.15, 5)
    flame = surface("Kerosene", "ffad44", 0.28, 0.05, 32)
    sea = surface("Rain on the sound", "153645", 0.16, 0.37)
    st = sea.node_tree
    scale = st.nodes.new("ShaderNodeVectorMath")
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = (0.46, 2.3, 1)
    st.links.new(st.nodes.new("ShaderNodeTexCoord").outputs["Object"], scale.inputs[0])
    surf = st.nodes["Principled BSDF"]
    surf.inputs["IOR"].default_value = 1.33
    normal = None
    for i, freq in enumerate([0.53, 2.1]):
        noise = st.nodes.new("ShaderNodeTexNoise")
        noise.noise_dimensions = "4D"
        noise.inputs["Scale"].default_value = freq
        noise.inputs["Detail"].default_value = 4
        noise.inputs["Roughness"].default_value = 0.55
        st.links.new(scale.outputs[0], noise.inputs[0])
        for f, v in [(1, 0), (scene.frame_end, 0.48 + i * 0.75)]:
            noise.inputs["W"].default_value = v
            key(noise.inputs["W"], f, "default_value")
        ripples = st.nodes.new("ShaderNodeBump")
        ripples.inputs["Strength"].default_value = 0.43 if i == 0 else 0.27
        ripples.inputs["Distance"].default_value = 0.23 if i == 0 else 0.06
        st.links.new(noise.outputs[0], ripples.inputs["Height"])
        if normal is not None:
            st.links.new(normal, ripples.inputs["Normal"])
        normal = ripples.outputs[0]
    st.links.new(normal, surf.inputs["Normal"])
    box(0, 71, -1, 520, 420, 2, sea)
    wharf.finish("Estuary")

    # Distant spires, empty casements, sagging warehouse roofs; decreasing
    # detail toward the islands. The middle lane is the old ferry channel.
    for row, y in enumerate([26, 43, 62, 86, 115, 145]):
        for x in range(-95, 91, 11):
            if abs(x - 8) < 11 and row < 3 or x == 15 and row == 1 or random.random() < 0.17:
                continue
            px, py = x + U(-1, 1), y + U(-2, 2)
            stories = random.randint(1, 5 + row)
            w, d, h = U(7, 10), U(7, 11), stories * 3.5
            skin = pick(brick)
            box(px, py, h / 2 - 1, w, d, h + 1.8, skin, 0.08)
            if row < 3:
                for k in range(stories):
                    z = h - k * 3.5
                    box(px, py, z - 0.27, w + 0.35, d + 0.25, 0.33, lead)
                    for j in [-1, 0, 1]:
                        xx = px + j * w * 0.298
                        box(xx, py - d / 2 - 0.04, z - 1.99, w * 0.16, 0.12, 2, pane)
                        box(xx, py - d / 2 - 0.14, z - 1.95, 0.076, 0.095, 2, brick[1])
                        box(xx, py - d / 2 - 0.15, z - 1.53, w * 0.16, 0.096, 0.09, brick[1])
                        box(px + w / 2, py + j * d * 0.29, z - 2, 0.14, d * 0.17, 2, pane)
            else:
                for k in range(stories):
                    box(px, py, h - k * 3.5 - 0.8, w + 0.11, d + 0.15, 0.62, lead)
                    if row < 5:
                        for j in (-1, 0, 1):
                            if (x + k + j) % 7:
                                box(
                                    px + j * w * 0.29,
                                    py - d / 2 - 0.04,
                                    h - k * 3.5 - 2.17,
                                    w * 0.14,
                                    0.12,
                                    1.82,
                                    pane,
                                )
            if random.random() < 0.46:
                # Distinct roof failures. Rafters continue past missing metal.
                height = U(1.5, 4.8)
                for j in range(-4, 5):
                    xx = px + j * w / 9
                    for s in (-1, 1):
                        rod((xx, py, h + height), (xx, py + s * d * 0.54, h - 0.06), 0.11, wood, n=5)
                        if random.random() < 0.69:
                            box(
                                xx,
                                py + s * d * 0.27,
                                h + height / 2,
                                w / 9 + 0.02,
                                ((d * 0.54) ** 2 + height**2) ** 0.5,
                                0.12,
                                pick([roof, lead]),
                                tilt=-s * np.arctan(height / (d * 0.54)),
                            )
            elif random.random() < 0.5:
                cyl(px, py, h - 0.2, w * 0.41, 0.61, lead)
                cyl(px, py, h + 0.4, w * 0.41, U(2, 7), roof, 0.15, 8)
            else:
                for j in range(7):
                    box(
                        px + U(-w * 0.42, w * 0.42),
                        py - d * 0.4,
                        h,
                        U(0.35, 1.5),
                        0.7,
                        U(0.5, 3.6),
                        skin,
                        roll=U(-0.3, 0.3),
                    )
    wharf.finish("The flooded city")

    # The flood has stopped the station clock. Two remaining hands
    # still mark the dial, the eastern steeple is shorn through above it.
    tower = obj("Clock house", xyz=(18, 36, 0))
    tower.rotation_euler = (0.016, 0.13, -0.22)
    for z, w, h, m in [
        (8, 6.5, 24, brick[1]),
        (20, 7.4, 0.6, brick[3]),
        (24, 7.12, 7.64, brick[0]),
        (28, 7.6, 0.55, brick[3]),
        (28.5, 8.2, 0.43, roof),
    ]:
        box(0, 0, z, w, w, h, m, 0.1)
    for j in (-1, 1):
        box(3.52 * j, -3.53, 24, 0.49, 0.6, 8.33, brick[3], 0.06)
        for k in (-1, 1):
            box(j * 3.15, k * 3.15, 9, 0.94, 0.96, 23, brick[2], 0.12)
            cyl(j * 3.15, k * 3.15, 28.65, 0.51, 2.82, roof, 0.13, 8)
    for i in (-1, 0, 1):
        box(i * 1.34, -3.37, 11, 0.68, 0.25, 15, pane, 0.05)
        box(i * 1.34, -3.52, 11, 0.13, 0.12, 15, lead)
    for y0, r0, m in [(-3.56, 3.13, brass), (-3.65, 2.89, lead), (-3.72, 2.63, white)]:
        rod((0, y0, 24), (0, y0 - 0.14, 24), r0, m, n=48)
    for i in range(12):
        a = tau * i / 12
        box(2.21 * cos(a), -3.94, 24 + 2.21 * sin(a), 0.48, 0.08, 0.14, lead, roll=-a)
    for a, r in [(0.55, 1.98), (-1.71, 1.26)]:
        rod((0, -4, 24), (cos(a) * r, -4, 24 + sin(a) * r), 0.15, lead, 0.05)
    for i in range(20):
        a = tau * i / 20
        b = tau * (i + 1) / 20
        r = 3.74
        p, q = (r * cos(a), r * sin(a), 28.55), (r * cos(b), r * sin(b), 28.55)
        tip = (-0.6, 0, 39)
        if i not in (8, 9, 12, 13, 14, 15, 16, 17, 18):
            wharf.form([p, q, tip], [(0, 1, 2)], roof)
        if i not in (8, 9, 14, 15, 16):
            rod(p, tip, 0.083, brass)
        else:
            rod(p, (p[0] - 0.63, p[1] + 0.73, U(30, 34)), 0.14, wood)
    rod((-0.6, 0, 39), (-0.6, 0, 42), 0.18, lead, 0.04)
    wharf.finish("Station · the last tide", tower)

    light("Blue hour", (2, -7, 18), 1250, (0.46, 0.73, 1), 19, (5, 0, 0))
    light("Aboard the ferry", (10, -8, 2.1), 390, (1, 0.45, 0.14), 1.4, kind="POINT")
    # A ruined railway viaduct, its catenary hanging in the air.
    for j in range(-5, 7):
        x = j * 11 - 3
        if j in (0, 1):
            continue
        y = 18
        box(x, y, 3.4, 2.1, 3.4, 8, brick[3], 0.12)
        box(x, y, 6.7, 3.1, 4.1, 0.69, brick[1], 0.1)
        box(x, y, 7.3, 4, 4.2, 0.68, lead, 0.1)
        for dx in [-0.83, 0.83]:
            rod((x + dx, 16.26, 0), (x + dx, 16.26, 6.91), 0.21, brick[0])
        if j not in (-1, 6):
            box(x + 5.5, y, 7.47, 11, 3.91, 0.65, brick[2], 0.08)
            for i in range(17):
                a = pi * (i + 0.5) / 17
                box(
                    x + 5.5 + 4.6 * cos(a),
                    y,
                    3.9 + 3.06 * sin(a),
                    1,
                    3.93,
                    1.34,
                    pick([brick[1], brick[3]]),
                    roll=a - pi / 2,
                )
            for side in (-1, 1):
                box(x + 5.5, y + side, 7.93, 11, 0.14, 0.24, lead)
        if j == -1 or j == 2:
            s = 1 if j == -1 else -1
            length = 8 if j == -1 else 5
            box(x + s * 2.9, y, 5, length, 3.81, 0.93, brick[1], 0.04, roll=s * 0.74)
            for side in (-1, 1):
                rod((x, y + side, 8), (x + s * 6.4, y + side, 3.8), 0.09, lead)
        rod((x, y + 0.4, 7.9), (x, y + 0.4, 12.8), 0.097, lead)
        box(x, y + 0.28, 12.57, 0.22, 3.2, 0.19, lead)
        if j == 6:
            continue
        width = 33 if j == -1 else 11
        sag = 8 if j == -1 else 1.15

        def loc(t):
            return x + width * t, 17.61, 12.54 - sag * 4 * t * (1 - t)

        for k in range(25):
            rod(loc(k / 25), loc((k + 1) / 25), 0.046, lead, n=5)
    wharf.finish("The break in the causeway")

    # The broken lantern and the lighthouse chimney.
    x, y = -4.0, 0.0
    for i in range(88):
        a = tau * i / 88
        r = U(3, 6.2)
        box(
            x + r * cos(a),
            y + r * sin(a),
            0.2,
            U(0.8, 2.2),
            U(0.8, 2.7),
            U(1, 3.3),
            rock,
            0.12,
            yaw=a,
            roll=U(-0.9, 0.9),
            tilt=U(-0.34, 0.34),
        )
    cyl(x, y, -1, 4.5, 3, brick[1], 3.7)
    cyl(x, y, 2, 3.6, 0.29, lead)
    for i in range(5):
        z = 2.26 + i * 2.7
        r = 3.29 - i * 0.265
        cyl(x, y, z, r, 2.72, white if i % 2 == 0 else plaster, r - 0.265, 48)
        a = -1.37 + 0.67 * (i % 3)
        u, v = cos(a), sin(a)
        box(x + u * (r - 0.09), y + v * (r - 0.09), z + 1.24, 0.68, 0.21, 1.41, lead, 0.03, a + pi / 2)
        box(x + u * (r + 0.03), y + v * (r + 0.03), z + 1.24, 0.45, 0.05, 1.18, warm, 0.018, a + pi / 2)
        box(x + u * (r + 0.07), y + v * (r + 0.07), z + 1.38, 0.48, 0.08, 0.073, brass, 0.018, a + pi / 2)
        box(x + u * (r + 0.09), y + v * (r + 0.09), z + 1.22, 0.041, 0.08, 1.21, brass, 0.008, a + pi / 2)
        cyl(x, y, z, r + 0.025, 0.075, brick[1], r + 0.015)
    for z, r, h, m, last in [
        (15.65, 1.97, 0.43, lead, 2.52),
        (16.08, 2.53, 0.18, brass, 2.73),
        (16.26, 2.85, 0.23, lead, 2.85),
        (16.49, 1.97, 0.58, roof, 1.89),
        (17.07, 1.95, 0.12, brass, 1.95),
        (19.27, 2.03, 0.17, lead, 2.1),
        (19.44, 2.23, 0.11, brass, 2.23),
        (19.55, 2.22, 1.31, roof, 0.44),
        (20.86, 0.45, 0.33, brass, 0.2),
        (21.19, 0.13, 1.7, lead, 0.05),
    ]:
        cyl(x, y, z, r, h, m, last, 48)
    for j in range(16):
        a = tau * j / 16

        def radial(z, r, k=0):
            return x + cos(a + k) * r, y + sin(a + k) * r, z

        rod(radial(19.54, 2.22), radial(20.9, 0.38), 0.041, brass)
        if j % 2 == 0:
            rod(radial(17, 1.8), radial(19.3, 1.8), 0.088, lead)
        if j not in (13, 14):
            rod(radial(16.5, 2.66), radial(17.39, 2.66), 0.046, lead)
        if j not in (12, 13, 14):
            for z in (16.89, 17.4):
                rod(radial(z, 2.66), radial(z, 2.66, pi / 8), 0.041, brass)
        if j == 12:
            rod(radial(17.4, 2.66), radial(16.64, 3.35, pi / 7), 0.044, brass)
    cyl(x, y, 17.14, 0.7, 0.57, brass, 0.36)
    cyl(x, y, 17.71, 0.21, 0.26, flame, 0.4)
    cyl(x, y, 17.97, 0.4, 0.47, flame, 0.36)
    cyl(x, y, 18.44, 0.36, 0.33, flame, 0.12)
    for j in range(13):
        for i in range(13):
            a = -0.13 + pi * i / 13
            z = 17.38 + j * 0.135
            r = 1.14 + 0.25 * sin(pi * j / 12)
            rod(
                (x + r * cos(a), y + r * sin(a), z),
                (x + r * cos(a + pi / 13), y + r * sin(a + pi / 13), z),
                0.056,
                brass,
                n=5,
            )
    # The caller has brought the first sack of volumes upstairs.
    for sx, sy in [(1.6, -1.38), (-1.28, -1.7)]:
        for j in range(5):
            box(
                x + sx,
                y + sy,
                16.55 + j * 0.105,
                0.55,
                0.42,
                0.102,
                pick([plaster, roof, wood]),
                0.011,
                yaw=U(-0.31, 0.28),
            )
    wharf.finish("Nell's lantern · broken Fresnel lens")
    light("The light left on", (x, y, 18.26), 1090, (1, 0.33, 0.035), 0.77, kind="POINT")
    light("Stairwell", (x + 3, -3, 10), 150, (1, 0.37, 0.11), 2, (x, 0, 11))
    # Sweep through the break in the Fresnel assembly. The source sits just
    # clear of the flame and stays inside both the lens and its steel cage.
    beam = light("Hand crank", (x, y, 18.25), 145000, (1, 0.50, 0.12), 0.46, kind="SPOT")
    beam.data.spot_size = 0.25
    beam.data.spot_blend = 0.68
    for f, a in [(1, -0.59), (73, -0.31), (126, -0.56)]:
        beam.location = (x + 0.46 * cos(a), y + 0.46 * sin(a), 18.25 - 0.46 * 0.24)
        key(beam, f, "location")
        beam.rotation_euler = Vector((cos(a), sin(a), -0.24)).to_track_quat("-Z", "Y").to_euler()
        key(beam, f, "rotation_euler")

    # The last ferry is still tied to what remains of the pier.
    for i in range(37):
        x0 = 1.1 + i * 0.45
        if i in (4, 9, 17, 18, 19, 31):
            continue
        box(x0, -0.81, 1.44 + U(-0.046, 0.046), 0.44, 2.81, 0.15, wood, 0.019, roll=U(-0.04, 0.04))
        if i % 5 == 0:
            for dy in (-2.06, 0.41):
                cyl(x0, dy, -0.4, 0.19, 2.57, wood)
                cyl(x0, dy, 2.17, 0.2, 0.18, lead)
        if i % 6 == 0:
            box(x0, -0.69, 2, 0.89, 0.89, 0.98, wood, 0.035)
    for s in (-2.03, 0.4):
        box(9, s, 1.24, 16.6, 0.27, 0.31, wood)
    # Ripples breaking around the reef and driftwood still caught on the quay.
    foam = surface("Sea foam", "a6d7d3", 0.34)
    for ox, oy in ((-4, 0), (10, -5.6)):
        for j in range(125):
            r = U(6.7, 9.4)
            a = U(0, tau)
            d = 1 if ox < 0 else 0.5
            rod(
                (ox + r * cos(a), oy + r * d * sin(a), 0.027),
                (ox + r * cos(a + 0.065), oy + r * d * sin(a + 0.065), 0.024),
                U(0.018, 0.052),
                foam,
                0.006,
                n=5,
            )
    for j in range(39):
        box(U(-2, 14), U(-16, -3), 0.025, U(0.3, 1.8), U(0.14, 0.28), 0.16, wood, 0.04, yaw=U(-0.37, 1.8))
    wharf.finish("The lending pier")
    ferry = obj("School ferry", xyz=(10, -5.65, 0.25))
    ferry.rotation_euler = (0.07, 0.06, -0.14)
    top = [(-7, 0), (-4, -2.4), (5.4, -2.4), (6.3, -1.84), (6.3, 1.84), (5.4, 2.4), (-4, 2.4)]
    for z, h, r, k, mat in [
        (-1.1, 1.7, 0.84, 1, roof),
        (0.6, 0.25, 1, 1.01, white),
        (0.85, 0.23, 1.01, 1.04, plaster),
    ]:
        wharf.join([(x * r, y * r, z) for x, y in top], [(x * k, y * k, z + h) for x, y in top], mat, 0.05)
    box(0.5, 0, 2.19, 8.55, 3.86, 2.21, white, 0.08)
    for i in range(7):
        xx = -2.94 + i * 1.14
        box(xx, -1.94, 2.39, 0.91, 0.09, 1.14, warm if i == 3 else pane, 0.06)
        box(xx, -2, 2.4, 0.045, 0.06, 1.12, wood)
    box(0.5, 0, 3.39, 9.37, 4.38, 0.21, lead, 0.08)
    box(-1.27, 0, 4.13, 2.97, 3, 1.4, white, 0.08)
    box(-1.27, 0, 4.91, 3.33, 3.41, 0.22, roof, 0.07)
    box(-1.27, -1.52, 4.24, 2.44, 0.09, 0.76, pane)
    for j in [-1, 0, 1]:
        box(-1.27 + j * 0.68, -1.57, 4.24, 0.068, 0.09, 0.78, brass)
    for z, h, r, m in [(3.49, 1.4, 0.76, plaster), (4.89, 0.45, 0.76, white), (5.34, 0.31, 0.84, lead)]:
        cyl(2, 0, z, r, h, m)
    rod((-2, 0, 5), (-2, 0, 8.1), 0.087, wood)
    rod((-2, 0, 8.1), (-4, 0, 1.1), 0.038, lead)
    rod((-2, 0, 8.1), (4, 0, 3.5), 0.038, lead)
    wharf.finish("The reading room", ferry)
    for f, z in [(1, 0.21), (68, 0.34), (126, 0.23)]:
        ferry.location.z = z
        ferry.rotation_euler.x = 0.04 + 0.1 * (z - 0.21)
        key(ferry, f, "location", "rotation_euler")

    fog("Salt in the air", (0, 64, 22), (490, 340, 58), 0.0057)
    for p, density, size in [
        ((33, 32, 7), 0.083, (58, 22, 15)),
        ((-62, 49, 17), 0.12, (130, 50, 25)),
        ((-26, -12, 24), 0.17, (46, 27, 12)),
        ((13, -32, 27), 0.14, (36, 17, 14)),
        ((3, 73, 12), 0.12, (148, 54, 45)),
    ]:
        fog("Low cloud", p, size, 1.8 * density, 5)
    for f in range(scene.frame_end + 2):
        t = (f - 1) / (scene.frame_end - 1)
        point(
            f, (6 - 12 * t, -53 + 23 * t, 28 - 9 * t), (2.4, 3, 10.4 + 5.5 * t), 0.074 - 0.093 * t, 30 + 6 * t
        )
    glow(0.74, 0.76, 0.94)


def bind(inputs):
    """The bird returns. The Dickinson plate can be recognized at arm's length."""
    U, pick = random.uniform, random.choice
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.12, 0.23, 0.39, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.47
    scene.cycles.max_bounces = 4
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = 0.42
    cam.data.dof.aperture_blades = 8
    s = Workshop()
    box, cyl, rod = s.box, s.cyl, s.rod
    oak = surface("Burl walnut", "281620", 0.35, grain=("915437", 2, 0.29))
    ebony = surface("Ebony", "1b1521", 0.3, grain=("4b2020", 1.8, 0.37))
    gold = surface("Gold leaf", "ffcb73", 0.23, 0.77, grain=("ffda8b", 5, 0.1))
    brass = surface("Warm brass", "ab652c", 0.31, 0.61)
    pages = surface("Vellum", "fbdfaf", 0.47, grain=("c79754", 6, 0.16))
    thread = surface("Linen thread", "eac793")
    gilt = surface("Gauffered edges", "eaad54", 0.34, 0.46)
    red = surface("Vermilion silk", "b3171a", 0.38, 0.22)
    amber = surface("Lantern hand glass", "ffa333", 0.31, 0.12, 7)
    white = surface("Lantern wick", "fff0c2", 0.31, 0.12, 13)
    teal = surface("Teal calfskin", "073947", 0.43, grain=("12818a", 15, 0.22))
    gem = surface("Aquamarine", "40c9bb", 0.17, 0.55, 1.7)
    spark = surface("Gold dust", "ffcc63", 0.37, 0.13, 6)
    shade = surface("Engraved enamel", "0c2433", 0.32, 0.47)
    shades = [
        surface("Bindings", c, 0.4, grain=(d, 2.4, 0.2))
        for c, d in [
            ("271320", "62283d"),
            ("17334a", "295879"),
            ("462721", "935034"),
            ("731a28", "a94828"),
            ("076160", "124250"),
            ("31214a", "64464a"),
            ("624222", "a27030"),
            ("421811", "632822"),
            ("5c2b33", "7e3832"),
        ]
    ]

    binding = obj("Poems by Emily Dickinson")
    # Frontispiece, paired boards, individual signatures, arched back and
    # gilt raised bands. The loaded wren is the player's own facing page.
    for sign in (-1, 1):
        box(0, 0.181 * sign, 0, 1.46, 0.067, 2, teal, 0.023)
    box(0, 0, 0, 1.376, 0.3, 1.933, pages, 0.021)
    for j in range(18):
        y = (j - 8.5) * 0.0161
        box(0.687, y, 0, 0.008, 0.012, 1.91, gilt if j % 3 == 0 else pages)
        box(0, y, 0.966, 1.36, 0.013, 0.007, gilt if j % 3 == 0 else pages)
    # Fold the bookmark upward against the page block so the binding can
    # settle flush on its shelf.
    box(0.39, 0, 0.977, 0.088, 0.29, 0.006, red, 0.001)
    box(0.39, 0.143, 0.80, 0.088, 0.008, 0.35, red, 0.001)
    cyl(-0.677, 0, -1, 0.211, 2, teal, n=48)
    for h, w in [
        (-0.91, 0.028),
        (-0.83, 0.05),
        (-0.51, 0.056),
        (-0.39, 0.018),
        (0.31, 0.023),
        (0.41, 0.036),
        (0.81, 0.046),
        (0.89, 0.019),
    ]:
        cyl(-0.677, 0, h, 0.222, w, gold, n=48)
    # Embossed nameplate and compass in the same place the ship's tiny
    # transfer binding carries its gold star.
    for z in (-0.68, 0.597):
        box(-0.893, 0, z, 0.017, 0.18, 0.15, brass, 0.008)
        box(-0.91, 0, z, 0.018, 0.106, 0.106, gem, 0.006, tilt=pi / 4)
    for k in range(4):
        a = pi * k / 2
        origin = (-0.898, 0, 0)
        s.form(
            [
                origin,
                (-0.9, 0.063 * cos(a - pi / 4), 0.11 * sin(a - pi / 4)),
                (-0.9, 0.158 * cos(a), 0.26 * sin(a)),
                (-0.9, 0.063 * cos(a + pi / 4), 0.11 * sin(a + pi / 4)),
            ],
            [(0, 1, 2), (0, 2, 3)],
            gold,
        )
    rod((-0.899, 0, 0), (-0.916, 0, 0), 0.043, gem)
    for x in (-0.562, -0.528, 0.656, 0.624):
        box(x, -0.22, 0, 0.012, 0.008, 1.86 if abs(x + 0.562) < 0.01 or x > 0.65 else 1.79, gold, 0.002)
    for side in (-1, 1):
        for z, w in ((0.93, 1.237), (0.898, 1.166)):
            box(0.046, -0.22, z * side, w, 0.008, 0.012, gold, 0.002)
        for edge in (-1, 1):
            x = 0.05 + edge * 0.56
            box(x, -0.225, 0.84 * side, 0.119, 0.014, 0.119, gold, 0.004, roll=pi / 4)
            box(x, -0.234, 0.84 * side, 0.081, 0.012, 0.081, teal, 0.003, roll=pi / 4)
            box(x, -0.241, 0.84 * side, 0.036, 0.012, 0.036, gem, 0.002, roll=pi / 4)
            for i in range(7):
                box(x - edge * 0.03 * i, -0.229, 0.841 * side, 0.018, 0.011, 0.013, gold, 0.002)
    for i in range(48):
        box(-0.483 + i * 0.022, -0.217, 0.801, 0.013, 0.007, 0.01, thread)
        box(-0.483 + i * 0.022, -0.217, -0.801, 0.013, 0.007, 0.01, thread)
    s.finish("Silk, boards and round back", binding)
    cover = bpy.data.meshes.new("Wren")
    cover.from_pydata(
        [(-0.5, -0.216, -0.729), (0.598, -0.216, -0.729), (0.598, -0.216, 0.729), (-0.5, -0.216, 0.729)],
        [],
        [(0, 1, 2, 3)],
    )
    uv = cover.uv_layers.new()
    for i, coord in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = coord
    cover.update()
    plate = surface("Dickinson plate", "fff7ce", 0.41, 0.08)
    cover.materials.append(plate)
    illustration = obj("Hope · original wren", cover)
    illustration.parent = binding
    tree = plate.node_tree
    img = tree.nodes.new("ShaderNodeTexImage")
    img.location = (-640, 0)
    img.image = bpy.data.images.load(str(inputs / "wren.png"))
    img.image.pack()
    tree.links.new(img.outputs[0], tree.nodes["Principled BSDF"].inputs["Base Color"])
    tree.links.new(img.outputs[1], tree.nodes["Principled BSDF"].inputs["Alpha"])
    tree.links.new(img.outputs[0], tree.nodes["Principled BSDF"].inputs["Emission Color"])
    tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.28

    # The closest bay has a book-sized aperture, left clear all the way
    # through the fitting sweep. The others are staggered in colour and depth.
    def bay(seed, hero=False):
        random.seed(seed)
        box(0, 1.97, 3.57, 6.6, 0.14, 7.39, ebony)
        for x in (-3.32, 3.32):
            box(x, 0.91, 3.55, 0.24, 2.15, 7.4, oak, 0.055)
            box(x, -0.195, 3.55, 0.16, 0.085, 7.43, brass, 0.021)
            for z in [0.04, 2.36, 4.72, 7.10]:
                box(x, -0.21, z, 0.28, 0.12, 0.29, gold, 0.019)
                box(x, -0.29, z, 0.13, 0.05, 0.13, gem, 0.011, roll=pi / 4)
        for j in range(4):
            z = j * 2.36
            box(0, 0.92, z - 0.114, 6.55, 2.09, 0.228, oak, 0.043)
            box(0, -0.144, z - 0.122, 6.51, 0.039, 0.042, gold, 0.009)
            if j == 3:
                continue
            for side in (-1, 1):
                x = 0.335 if j == 0 and hero else 0.013
                while x < 2.97:
                    w = min(U(0.22, 0.49), 3.1 - x)
                    h = U(1.47, 2.05)
                    u = side * (x + w / 2)
                    d = U(1.17, 1.64)
                    y = U(0.04, 0.33)
                    mat = pick(shades)
                    box(u, y + d / 2, z + h / 2, w, d, h, mat, 0.036)
                    box(u, y + d / 2 + 0.025, z + h - 0.017, w - 0.054, d - 0.16, 0.025, pages)
                    for ht in [0.087, 0.152, 0.765, 0.907]:
                        if random.random() > 0.14:
                            box(
                                u,
                                y - 0.009,
                                z + ht * h,
                                w - 0.027,
                                0.032,
                                U(0.018, 0.059),
                                pick([gilt, brass]),
                                0.009,
                            )
                    if random.random() < 0.73:
                        box(u, y - 0.016, z + 0.59 * h, w * 0.82, 0.026, 0.36, brass, 0.014)
                        box(
                            u,
                            y - 0.035,
                            z + 0.59 * h,
                            w * 0.72,
                            0.023,
                            0.31,
                            pick([shade, mat, ebony]),
                            0.013,
                        )
                        for hz in (-1, 0, 1):
                            box(
                                u, y - 0.054, z + 0.59 * h + 0.061 * hz, w * U(0.29, 0.58), 0.016, 0.013, gilt
                            )
                    if hero and j == 0:
                        box(u, y - 0.029, z + 0.31 * h, 0.123, 0.035, 0.123, brass, 0.013, roll=pi / 4)
                        box(u, y - 0.05, z + 0.31 * h, 0.07, 0.021, 0.07, gold, 0.009, roll=pi / 4)
                    x += w + 0.025

    base = 2.36
    bay(836, True)
    shelve = obj("A place for Hope", xyz=(0, 0, base))
    s.finish("The reading room", shelve)

    # Repeat three independent cabinets as linked meshes, varying every row
    # of the end wall and the mezzanines along the central aisle.
    stacks = []
    for index in range(3):
        bay(index + 11)
        source = obj("Gallery source", xyz=((index - 1) * 6.66, 0, base + 7.08))
        s.finish("Gallery", source)
        stacks.append([child.data for child in source.children])

    def library(i, p, a):
        for me in stacks[i % len(stacks)]:
            bookcase = obj("Library", me, p)
            bookcase.rotation_euler.z = a

    for i in (-1, 1):
        library(i, (i * 6.66, 0, base), 0)
        for j in range(4):
            for k in range(2):
                library(j + k + i, (i * 10.02, -3.27 - 6.66 * j, base + k * 7.08), -i * pi / 2)
    for i in range(46):
        x = -10.125 + i * 0.45
        for j in range(4):
            box(x, 1 - 7 * j - 3.5, -0.067, 0.447, 6.98, 0.131, pick([oak, oak, ebony]), 0.018)
    for x in [-9.81, -3.34, 3.34, 9.81]:
        for z, r, h, m, last in [
            (0.02, 0.63, 0.26, brass, 0.53),
            (0.26, 0.51, 0.42, oak, 0.4),
            (0.69, 0.47, 0.1, gold, 0.47),
            (0.79, 0.36, 14.97, oak, 0.32),
            (15.76, 0.39, 0.42, brass, 0.71),
        ]:
            cyl(x, -0.39, z, r, h, m, last)
        for z in (1.1, 2.12, 2.23, 8.76, 9.31, 9.39, 15.49):
            cyl(x, -0.39, z, 0.46, 0.08, gold)
    for z in [1.1, 9.29, 16.44]:
        box(0, 0.83, z, 20.25, 2.5, 1.85 if z < 2 else 0.26, ebony, 0.051)
        for sign in (-1, 1):
            box(9.88 * sign, -13, z, 2.48, 26, 1.85 if z < 2 else 0.26, oak, 0.043)
    box(0, 0.91, 2.12, 20, 2.1, 0.44, oak, 0.046)
    for x in range(-9, 10):
        box(x, -0.46, 1.08, 0.91, 0.12, 1.71, oak, 0.061)
        box(x, -0.53, 1.13, 0.71, 0.08, 1.37, ebony, 0.039)
        box(x, -0.57, 1.16, 0.26, 0.06, 0.26, brass, 0.03, roll=pi / 4)
    for side in (-1, 1):
        for j in range(4):
            y = -2.7 - j * 6.65
            cyl(side * 8.67, y, 0, 0.22, 16.4, brass, n=12)
            for z in (3.6, 9.62, 15.56):
                cyl(side * 8.67, y, z, 0.26, 0.12, gold)
            for z in (9.91, 10.32):
                box(side * 8.74, -12.84, z, 0.081, 25.4, 0.081, brass)
            for x in range(13):
                cyl(side * 8.74, -j * 6.65 - 0.53 * x, 9.43, 0.041, 0.93, brass, n=8)
            # Stylized flying ribs – repeated brass stars in the crown.
            for i in range(16):

                def pt(k):
                    a = (k / 16) * pi / 2
                    return side * 8.66 * cos(a), y, 12.1 + 5.11 * sin(a)

                rod(pt(i), pt(i + 1), 0.15, oak)
                rod(
                    Vector(pt(i)) - Vector((0, 0, 0.15)),
                    Vector(pt(i + 1)) - Vector((0, 0, 0.15)),
                    0.052,
                    brass,
                )
        for y in (-3.5, -10.4, -17.1):
            x = side * 6.77
            cyl(x, y, 7.12, 0.042, 10.21, brass)
            cyl(x, y, 6.98, 0.32, 0.89, amber, n=8)
            for z in (6.88, 7.9):
                cyl(x, y, z, 0.43, 0.13, gold, n=8)
            for j in range(8):
                a = tau * j / 8
                cyl(x + 0.34 * cos(a), y + 0.34 * sin(a), 6.91, 0.031, 1.08, brass, n=6)
            cyl(x, y, 6.95, 0.089, 0.96, white)
            light("Reading light", (x, y, 7.33), 325, (1, 0.43, 0.13), 0.68, kind="POINT")
    rod((-10, -2.31, 9.44), (10, -2.31, 9.44), 0.066, gold)
    # A rolling ladder hangs on the right, with brass wheels at top and foot.
    for x in (4.58, 5.74):
        rod((x, -3.39, 0.21), (x, -2.31, 9.4), 0.101, brass)
        for z, y in ((0.23, -3.39), (9.45, -2.31)):
            rod((x - 0.09, y, z), (x + 0.09, y, z), 0.235, ebony, n=24)
            rod((x - 0.095, y, z), (x + 0.095, y, z), 0.157, gold, n=24)
    for j in range(17):
        box(5.16, -3.39 + 0.063 * j, 0.44 + 0.53 * j, 1.17, 0.37, 0.104, oak, 0.015)
    # Fixed tracks for the wheeled ladder and an actual walkway around the
    # central nave. The top light looks on to the same blue planet as the deck.
    box(0, -1.12, 9.29, 20.39, 2.18, 0.19, oak, 0.061)
    for x in range(-9, 10):
        cyl(x, -2.18, 9.32, 0.048, 0.91, brass, n=8)
        cyl(x, -2.18, 10.23, 0.066, 0.13, gold, n=8)
    for z in (9.91, 10.32):
        rod((-10, -2.18, z), (10, -2.18, z), 0.055, brass)
    box(0, -12, 17.17, 0.17, 31, 0.16, brass)
    for y in (-3, -9.6, -16.2, -22.8):
        # Crown pendants suspended from the keystone, no free-floating lamps.
        cyl(0, y, 13.85, 0.088, 3.26, brass)
        cyl(0, y, 13.72, 0.49, 0.16, gold)
        cyl(0, y, 12.92, 0.37, 0.8, amber, n=12)
        cyl(0, y, 12.81, 0.49, 0.13, brass)
        cyl(0, y, 12.49, 0.18, 0.32, gold, 0.08)
        for j in range(8):
            a = tau * j / 8
            x, b = cos(a), sin(a)
            rod((x * 0.3, y + b * 0.3, 13.32), (x * 1.68, y + b * 1.68, 13.11), 0.052, brass)
            cyl(x * 1.68, y + b * 1.68, 13.03, 0.19, 0.17, brass)
            cyl(x * 1.68, y + b * 1.68, 13.21, 0.12, 0.38, amber, n=8)
            rod((x * 0.36, y + b * 0.36, 14.12), (x * 1.68, y + b * 1.68, 13.14), 0.026, gold)
        light("Chandelier", (0, y, 12.19), 420, (1, 0.39, 0.16), 0.66, kind="POINT")
    for sign in (-1, 1):
        # The raised floor inlay continues down the nave to the archive door.
        for x, width in [(3.23, 0.09), (3.41, 0.04), (3.58, 0.045)]:
            box(x * sign, -12, 0.009, width, 26, 0.017, brass)
        for i in range(15):
            box(sign * 3.41, -i * 1.7, 0.021, 0.15, 0.15, 0.022, gold, 0.005, yaw=pi / 4)
    for radius in (2.43, 2.62, 2.77):
        for j in range(96):
            a, b = tau * j / 96, tau * (j + 1) / 96
            rod(
                (radius * cos(a), -7.12 + radius * sin(a), 0.022),
                (radius * cos(b), -7.12 + radius * sin(b), 0.022),
                0.033,
                brass,
            )
    for j in range(8):
        a = j * pi / 4
        extent = 2.82 if j % 2 == 0 else 1.81
        for sign, mat in [(-1, gold), (1, brass)]:
            b = a + sign * pi / 4
            s.form(
                [
                    (0, -7.12, 0.028),
                    (0.47 * cos(b), -7.12 + 0.47 * sin(b), 0.028),
                    (extent * cos(a), -7.12 + extent * sin(a), 0.028),
                ],
                [(0, 1, 2)],
                mat,
            )
    cyl(0, -7.12, 0.034, 0.52, 0.019, brass, n=48)
    cyl(0, -7.12, 0.054, 0.34, 0.012, gold, n=48)
    cyl(0, -7.12, 0.067, 0.24, 0.014, gem, n=48)
    for x in (-5.9, 5.9):
        box(x, -12, 17.33, 7.8, 32, 0.21, ebony)
    skylight = surface("Daylight", "6bccff", 0.35, 0.11, 2.26)
    box(0, -12, 17.61, 5.98, 32, 0.29, skylight)
    for y in range(-26, 1):
        box(0, y, 17.37, 5.98, 0.09, 0.07, brass)

    s.finish("Library balconies, gallery lamps and ladder")

    # Light lands in the opening. The travelling reflection continues into
    # the binding just as the shuttle sparks from the game reach the shelf.
    light("Reading lamp", (-2, -3.7, 6.72), 480, (1, 0.565, 0.26), 1.3, (0, 0, 3))
    light("Planet light", (4, -4, 7.6), 620, (0.25, 0.62, 1), 3.5, (0, 0, 4.4))
    light("Floor light", (0, -8, 10), 960, (0.3, 0.63, 1), 5.2, (0, -7, 0))
    light("High window", (-5, -9, 14.1), 3880, (0.34, 0.62, 1), 4.65, (1, 0, 11))
    rim = light("Afterglow", (1.5, -3.3, 4.67), 115, (1, 0.41, 0.075), 0.67, kind="POINT")
    for f, x, y, w in [
        (1, -1.8, -3.46, 60),
        (37, 0.97, -3.44, 72),
        (62, 0.05, -1.7, 42),
        (85, 0, -0.49, 46),
        (120, 0, -0.49, 14),
    ]:
        rim.location = (x, y, 4.12)
        rim.data.energy = w
        key(rim, f, "location")
        key(rim.data, f, "energy")
    for j in range(140):
        x, y, z = (U(-3.3, 3.3), U(-4, 0.1), U(2.37, 5.86))
        r = U(0.004, 0.022)
        s.box(x, y, z, r, 0.007, r, spark, yaw=U(-1, 1), roll=pi / 4)
    dust = obj("Settling light")
    s.finish("Dust", dust)
    for f, z in [(1, 0.58), (120, -0.62)]:
        dust.location.z = z
        key(dust, f, "location")

    for f, x, y, z, tilt, roll, yaw in [
        (1, 0.12, -3.1, 3.81, -0.06, -0.12, -0.18),
        (28, 0.03, -2.94, 3.94, 0.08, 0.025, 0.065),
        (52, 0.21, -2.32, 3.86, -0.046, 0.024, 0.97),
        (68, 0, -1.39, 3.52, 0, 0, pi / 2),
        (83, 0, 0.954, 3.37, 0, 0, pi / 2),
        (88, 0, 0.927, 3.36, 0, 0, pi / 2),
        (120, 0, 0.927, 3.36, 0, 0, pi / 2),
    ]:
        binding.location = x, y, z
        binding.rotation_euler = tilt, roll, yaw
        key(binding, f, "location", "rotation_euler")
    for f, xyz, look, roll, lens in [
        (1, (-1.01, -6.8, 4.21), (0.12, -3.2, 3.85), -0.094, 59),
        (27, (0.49, -8.61, 4.48), (0.04, -3.2, 3.88), -0.031, 56),
        (54, (1.71, -9.13, 4.62), (0.17, -2.75, 3.79), 0.029, 55),
        (76, (0.75, -9.71, 4.21), (0.06, -0.27, 3.72), 0.021, 52),
        (95, (-0.24, -12.3, 3.77), (0, 0, 4.16), 0.01, 41),
        (116, (-1.25, -20.4, 4.62), (0, 0, 5.97), 0, 31),
        (144, (0.16, -25.2, 6.61), (0, 0, 7.74), 0, 20.6),
    ]:
        point(f, xyz, look, roll, lens, look)
    glow(0.53, 0.62, 1.63)


def garden(inputs):
    """Descend through the breached dome to the keeper's lamp."""
    with bpy.data.libraries.load(str(inputs / "orangery.blend"), link=False) as (source, dest):
        dest.objects = [name for name in source.objects if name != "Survey"]
    for item in dest.objects:
        scene.collection.objects.link(item)
    scene.cycles.max_bounces = 6
    scene.cycles.transmission_bounces = 4
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.06, 0.19, 0.38, 1)
    bg.inputs[1].default_value = 0.43
    s = Workshop()
    water = bpy.data.materials["Brackish water"]
    s.box(0, 1, -0.113, 60, 50, 0.215, water)
    # Late light flickers in the shallows. Water and wind share the camera's
    # frame range but remain free of its motion.
    for node in water.node_tree.nodes:
        if node.bl_idname == "ShaderNodeTexNoise":
            node.noise_dimensions = "4D"
            for frame, w in [(1, 0), (scene.frame_end, 0.41)]:
                node.inputs["W"].default_value = w
                key(node.inputs["W"], frame, "default_value")
    s.finish("Water beyond the greenhouse")

    U, pick = random.uniform, random.choice
    blue = surface("Mercury blue", "0e2031", 0.26, grain=("274e61", 1.5, 0.25))
    fern = surface("Moonlit leaves", "113738", 0.4, grain=("387563", 2, 0.1))
    stone = surface("Flooded column", "314356", 0.21, grain=("aab4ad", 3, 0.26))
    copper = surface("Oxidized ornaments", "388685", 0.32, 0.46)
    for i in range(37):
        a = U(-0.33, pi + 0.33)
        x, y = cos(a) * U(4.1, 6.7), sin(a) * U(3.01, 6.77)
        tall = U(1, 5)
        s.box(x, y, tall / 2 - 0.15, 0.79, 0.9, tall, blue, 0.04, yaw=a)
        for j in range(15):
            s.box(
                x + U(-0.4, 0.4),
                y + U(-0.3, 0.4),
                tall + U(-0.3, 0.18),
                U(0.09, 0.5),
                U(0.12, 0.34),
                U(0.1, 0.3),
                pick([blue, fern]),
                yaw=U(-pi, pi),
                roll=U(-0.61, 0.61),
            )
    for side in (-1, 1):
        for i in range(5):
            x, y = side * 3.46, -2 + i * 1.06
            h = U(0.65, 2.81)
            s.cyl(x, y, -0.04, 0.42, 0.26, blue)
            s.cyl(x, y, 0.22, 0.34, 0.081, copper)
            s.cyl(x, y, 0.3, 0.29, h, stone, 0.18, 12)
            if i % 3 == 0:
                s.cyl(x, y, 0.3 + h, 0.28, 0.18, copper)
            else:
                s.rod((x, y, 0.24), (x + side * U(0.1, 0.5), y - 0.61, 0.36), 0.21, stone)
    for j in range(68):
        x, y = U(-4.6, 4.6), U(-3.88, -1.3)
        if abs(x) < 0.5:
            continue
        r = U(0.05, 0.23)
        s.cyl(x, y, 0.008, r, 0.012, fern, n=11)
        if j % 7 == 0:
            for i in range(8):
                a = i * tau / 8
                s.rod(
                    (x, y, 0.019),
                    (x + r * 0.58 * cos(a), y + r * 0.58 * sin(a), r * 0.38),
                    r * 0.177,
                    stone,
                    0.004,
                    n=5,
                )
    s.finish("Silted gardens")
    flecks = surface("Motes", "ffb555", emit=3.1)
    dust = obj("Motes above the water")
    for j in range(74):
        r = U(0.002, 0.009)
        s.box(U(-2, 2), U(-2.87, -1.36), U(0.1, 1.91), r, r, r, flecks, roll=pi / 4)
    s.finish("Motes", dust)
    for f, z in [(1, 0), (scene.frame_end, 0.32)]:
        dust.location.z = z
        key(dust, f, "location")
    for f in range(scene.frame_end + 2):
        t = (f - 1) / (scene.frame_end - 1)
        point(
            f,
            (-2.7 + 3.14 * t, -6 + 1.69 * t, 6.5 - 5.81 * t),
            (0, -1.31, 2.03 - 1.01 * t),
            -0.047 + 0.053 * t,
            25 + 16 * t,
        )
    glow(0.47, 0.71, 1.14)


# A camera grazing a tall cylinder should still see the same falloff
# across it. Project both vectors into the transverse plane first.
def column(name, color, strength, power):
    shell = bpy.data.materials.new(name)
    shell.use_nodes = True
    tree = shell.node_tree
    tree.nodes.clear()
    make, link = tree.nodes.new, tree.links.new
    geo = make("ShaderNodeNewGeometry")
    facing = make("ShaderNodeVectorMath")
    facing.operation = "DOT_PRODUCT"
    for n, field in enumerate(["Position", "Incoming"]):
        mask = make("ShaderNodeVectorMath")
        mask.operation = "MULTIPLY"
        mask.inputs[1].default_value = (1, 1, 0)
        link(geo.outputs[field], mask.inputs[0])
        norm = make("ShaderNodeVectorMath")
        norm.operation = "NORMALIZE"
        link(mask.outputs[0], norm.inputs[0])
        link(norm.outputs[0], facing.inputs[n])
    radial = make("ShaderNodeMath")
    radial.operation = "POWER"
    radial.inputs[1].default_value = power
    positive = make("ShaderNodeMath")
    positive.operation = "MAXIMUM"
    positive.inputs[1].default_value = 0
    link(facing.outputs["Value"], positive.inputs[0])
    link(positive.outputs[0], radial.inputs[0])
    energy = make("ShaderNodeMath")
    energy.operation = "MULTIPLY"
    energy.inputs[1].default_value = strength
    link(radial.outputs[0], energy.inputs[0])
    add = make("ShaderNodeAddShader")
    fill = make("ShaderNodeEmission")
    fill.inputs["Color"].default_value = (*color, 1)
    link(energy.outputs[0], fill.inputs["Strength"])
    link(fill.outputs[0], add.inputs[1])
    link(make("ShaderNodeBsdfTransparent").outputs[0], add.inputs[0])
    link(add.outputs[0], make("ShaderNodeOutputMaterial").inputs[0])
    return shell


def plunge(inputs):
    """Follow the blue ribbon from the orbital frames into the rain."""
    scene.cycles.volume_biased = True
    scene.cycles.volume_step_rate = 2.2
    scene.view_settings.exposure = -0.7
    scene.cycles.volume_max_steps = 22
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.volume_bounces = 1
    scene.cycles.sample_clamp_indirect = 7
    scene.view_settings.look = "AgX - Very High Contrast"
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.086, 0.25, 0.68, 1)
    bg.inputs[1].default_value = 0.53
    light("Light through the storm", (42, 30, 29), 10, (1, 0.68, 0.31), 0.087, (0, 0, 0), "SUN")
    light("Cloud tops", (10, -3, 90), 8800, (0.21, 0.55, 1), 38, (0, 0, 0))
    sea = Workshop()
    water = surface("Sound", "0a3067", 0.18, 0.31, grain=("135285", 0.5, 0.19))
    land = surface("Flood plains", "132835", 0.73, 0.17, grain=("16514b", 0.12, 0.17))
    shore = surface("Reefs", "3164a3", 0.36, 0.48)
    lamp = surface("Breakwater lanterns", "ff7743", 0.32, 0, 8)
    sea.box(0, 0, -1.03, 1200, 1200, 2, water)
    U = random.uniform
    for j in range(71):
        x, y = U(-152, 157), U(-54, 267)
        if abs(x) < 16:
            continue
        for k in range(11):
            x += U(-9, 9)
            y += U(-3, 3)
            r = U(1.7, 7.3)
            sea.cyl(x, y, -0.36, r, 0.51, shore, 0.6 * r, 9)
            sea.cyl(x, y, -0.17, r * 0.86, U(0.42, 2.7), land, 0.34 * r, 9)
            if k % 7 == 0:
                sea.rod((x, y, 1.13), (x + 2, y, 1.16), 0.063, lamp)
    sea.finish("The shallows")
    fog("Upper air", (0, 62, 17), (420, 420, 98), 0.0027)
    # High, broken cloud cover. Keep an open corridor through the centre.
    for xyz, extent, density in [
        ((32, 63, 49), (92, 112, 44), 0.56),
        ((-39, 56, 42), (96, 146, 63), 0.29),
        ((-28, 6, 55), (52, 71, 48), 0.79),
        ((23, -2, 56), (44, 71, 49), 0.62),
        ((-18, -8, 27), (45, 36, 26), 0.74),
        ((12, -1, 31), (23, 47, 31), 0.53),
        ((1, 21, 24), (83, 31, 21), 0.39),
        ((-6, -3, 14), (16, 20, 9), 0.54),
        ((5, -2, 12), (12, 14, 11), 0.7),
        ((0, 0, 4), (48, 41, 7), 0.49),
    ]:
        fog("Cold front", xyz, extent, density, 7.3)
    ice = surface("Ice blue filament", "0cc6ff", emit=5)
    amber = surface("Copper sparks", "ff812c", emit=5)

    def shaft(name, color, strength, power, radius):
        shell = column(name, color, strength, power)
        sea.cyl(0, 0, -1, 0.006 * radius, 151, shell, radius, n=64)

    shaft("Ionized air", (0.002, 0.52, 1), 2.67, 9, 13)
    shaft("White core", (0.24, 0.93, 1), 9.8, 4.8, 3.65)
    sea.finish("Transport column")
    spin = obj("Filaments")
    for j in range(3):
        for k in range(116):

            def vortex(n):
                z = n * 0.86 + 1
                a = j * 2.4 + z * (0.15 + 0.11 * (j % 2))
                r = (0.154 + z * 0.069) * (0.73 + 0.26 * cos(z * 0.43 + j))
                return (r * cos(a), r * sin(a), z)

            sea.rod(vortex(k), vortex(k + 1), 0.004 + 0.00021 * k, amber if j == 2 else ice, n=5)
    for z in [3, 9, 18, 32, 49, 68]:
        for i in range(60):
            a, b = tau * i / 60, tau * (i + 1) / 60
            r = 0.154 + z * 0.088
            sea.rod((r * cos(a), r * sin(a), z), (r * cos(b), r * sin(b), z), r * 0.008, ice, n=5)
    sea.finish("Rings", spin)
    for f, a in [(0, -0.4), (scene.frame_end + 1, 3.2)]:
        spin.rotation_euler.z = a
        key(spin, f, "rotation_euler")
    for z, power in [(5, 1400), (17, 2700), (33, 6800), (56, 12000)]:
        light("Cloud light", (0, -1, z), power * 0.45, (0.04, 0.55, 1), 1.7, kind="POINT")
    for f in range(0, scene.frame_end + 2):
        t = (f - 1) / (scene.frame_end - 1)
        z = 5 + 74 * (1 - t)
        d = 1.3 + z * (0.39 - 0.15 * t)
        a = 0.35 * sin(pi * t * 1.06)
        point(f, (d * sin(a), -d * cos(a), z), (0, 0, z * (0.57 - 0.26 * t)), 0.14 - 0.16 * t, 29 - 5 * t)
    glow(0.89, 0.84, 0.77)


SHOTS = {
    "plunge": (plunge, 42),
    "dawn": (dawn, 168),
    "sound": (sound, 126),
    "bind": (bind, 144),
    "garden": (garden, 106),
}


def render(args, inputs, out):
    global scene, cam
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    backend = configure_cycles_gpu(scene, samples=args.samples)
    if backend["backend"] == "OPTIX":
        scene.cycles.denoising_use_gpu = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.transparent_max_bounces = 24
    scene.cycles.glossy_bounces = 3
    scene.cycles.volume_bounces = 1
    scene.cycles.sample_clamp_indirect = 5
    scene.cycles.adaptive_threshold = 0.014
    scene.cycles.seed = 1138
    scene.cycles.use_animated_seed = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.world = bpy.data.worlds.new("Night")
    scene.world.use_nodes = True
    cam = obj("Camera", bpy.data.cameras.new("35 mm"))
    scene.camera = cam
    r = scene.render
    r.resolution_percentage = 100
    r.resolution_x, r.resolution_y = args.width, args.width * 9 // 16
    r.fps = 30
    r.use_persistent_data = True
    r.use_motion_blur = True
    r.motion_blur_shutter = 0.46
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"
    r.image_settings.compression = 15
    build, count = SHOTS[args.shot]
    scene.frame_start, scene.frame_end = 1, count
    random.seed(1862)
    build(inputs)
    for mesh in bpy.data.meshes:
        if mesh.validate(verbose=True) or mesh.validate_material_indices():
            raise ValueError(f"{mesh.name}: invalid source geometry")
    print(f"{len(bpy.data.meshes)} validated meshes", flush=True)
    scene.frame_set((count + 1) // 2)
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(out / (args.shot + ".blend")), compress=True)
    if args.no_render:
        return
    frames = list(range(args.start, (args.end or count) + 1))
    if args.frames:
        frames = [int(f) for f in args.frames.split(",")]
    if not frames or min(frames) < 1 or max(frames) > count:
        raise ValueError("Frame range outside shot")
    deliver = getattr(args, "delivery", None) or args.width
    run = {"device": backend, "width": args.width, "frames": {}, "samples": args.samples, "delivery": deliver}
    with tempfile.TemporaryDirectory() as temp:
        target = out if args.frames or not shutil.which("ffmpeg") else Path(temp)
        for f in frames:
            t = time.perf_counter()
            scene.frame_set(f)
            r.filepath = str(target / f"{args.shot}-{f:04d}.png")
            bpy.ops.render.render(write_still=True)
            elapsed = time.perf_counter() - t
            run["frames"][f] = round(elapsed, 3)
            print(f"{args.shot} {f}/{frames[-1]} {elapsed:.3f} s", flush=True)
        if target != out:
            stem = args.shot if len(frames) == count else f"{args.shot}-{frames[0]}-{frames[-1]}"
            subprocess.run(
                [
                    "ffmpeg",
                    "-nostdin",
                    "-v",
                    "error",
                    "-y",
                    "-framerate",
                    "30",
                    "-start_number",
                    str(frames[0]),
                    "-i",
                    str(target / (args.shot + "-%04d.png")),
                    "-vf",
                    f"scale={deliver}:-2:flags=lanczos:out_color_matrix=bt709,format=yuv420p",
                    "-colorspace",
                    "bt709",
                    "-color_trc",
                    "bt709",
                    "-color_primaries",
                    "bt709",
                    "-c:v",
                    "libx264",
                    "-crf",
                    "13",
                    "-preset",
                    "fast",
                    str(out / (stem + ".mp4")),
                ],
                check=True,
            )
        (out / f"{args.shot}-{frames[0]}-{frames[-1]}.json").write_text(json.dumps(run, indent=2) + "\n")


if __name__ == "__main__":
    cf, extra = parse_cf_args()
    parser = argparse.ArgumentParser()
    parser.add_argument("shot", choices=SHOTS)
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--frames")
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int)
    parser.add_argument("--blend", action="store_true")
    parser.add_argument("--no-render", action="store_true")
    out = Path(cf.out).resolve()
    out.mkdir(exist_ok=True, parents=True)
    render(parser.parse_args(extra), Path(cf.inputs).resolve(), out)
