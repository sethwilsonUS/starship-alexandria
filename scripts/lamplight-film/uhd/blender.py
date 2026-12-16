"""Re-expose the original Blender camera moves at UHD. Pass one packed shot per job."""
from pathlib import Path
import json
import shutil
import subprocess
import tempfile
import time
import bpy
from blender_device_setup import configure_cycles_gpu, parse_cf_args

args, options = parse_cf_args()
out = Path(args.out)
source, = Path(args.inputs).glob('*.blend')
name, count = {
    'East-Branch': ('ad-printer', 96),
    'watch': ('watch', 168),
    'bind': ('bind', 144),
    'garden': ('garden', 106),
}[source.stem]
bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.context.scene
samples = 24 if name == 'ad-printer' or 'eevee' not in options else 8
device = configure_cycles_gpu(scene, samples=samples, require_gpu=True)
if 'eevee' in options:
    scene.render.engine = 'BLENDER_EEVEE'
    scene.eevee.taa_render_samples = samples
    scene.eevee.use_raytracing = True
else:
    if device['backend'] == 'OPTIX':
        scene.cycles.denoiser = 'OPTIX'
    scene.cycles.denoising_use_gpu = True
    scene.cycles.use_denoising = True
    scene.cycles.adaptive_threshold = .012
device['engine'] = scene.render.engine
scene.render.use_persistent_data = True
scene.render.resolution_x = 3840
scene.render.resolution_y = 2160
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.compression = 12
times = []
# Preserve the original camera keys and depth of field.
# For the described trailer the editor retimes the printer from 96 to 180 frames.
with tempfile.TemporaryDirectory(dir=out) as folder:
    frames = Path(folder) if shutil.which('ffmpeg') and 'test' not in options else out
    for frame in ([11, 47, 82] if 'test' in options else range(1, count + 1)):
        start = time.monotonic()
        scene.frame_set(frame)
        scene.render.filepath = str(frames / f'{frame:04}.png')
        bpy.ops.render.render(write_still=True)
        times.append(round(time.monotonic() - start, 3))
        print(name, frame, times[-1], flush=True)
    if frames != out:
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', '30',
                        '-start_number', '1', '-i', str(frames / '%04d.png'),
                        '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
                        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
                        '-c:v','libx264','-crf','12','-preset','veryfast','-threads','6',
                        str(out / (name + '.mp4'))], check=True)
(out / 'cycles.json').write_text(json.dumps(dict(device=device, seconds=times)))
