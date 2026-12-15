"""For inspection, remove the lamp and mat, retaining the hinge and supports."""

import sys
from pathlib import Path

import bpy

out = Path(sys.argv[-1])
bpy.context.preferences.filepaths.save_version = 0
for obj in list(bpy.context.scene.objects):
    if obj.parent is None and obj.name != "Keepsake":
        bpy.data.objects.remove(obj, do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
