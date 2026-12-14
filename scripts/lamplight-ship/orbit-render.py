"""Render the projected cloud and aurora loops for the orbital library."""
import argparse
import ctypes
import hashlib
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from time import perf_counter


def check(error):
    if error:
        raise RuntimeError(error.decode())


def paint(args, source, lib):
    gpu = not args.cpu
    device = ctypes.create_string_buffer(256)
    if gpu:
        lib.device.restype = ctypes.c_char_p
        check(lib.device(device))
    name = device.value.decode() if gpu else 'CPU proof'
    print(name, flush=True)
    metrics = {
        'source_sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'device': name,
        'backend': 'CUDA' if gpu else 'CPU',
        'samples': args.ss ** 2,
        'passes': {},
    }
    lib.render.restype = ctypes.c_char_p
    for effect, (key, h, count, steps) in enumerate([
        ('storm', 160, 16, 30),
        ('aurora', 164, 24, 112),
    ]):
        w = 832
        steps = steps if not args.draft else (8 if not effect else 36)
        dest = args.out / key
        dest.mkdir(exist_ok=True)
        meta = {'width': w, 'height': h, 'frames': count, 'steps': steps, 'times': {}}
        metrics['passes'][key] = meta
        for i in range(0, count, args.stride):
            data = ctypes.create_string_buffer(3 * w * h)
            start = perf_counter()
            check(lib.render(data, w, h, effect, ctypes.c_float(i / count), args.ss, steps))
            elapsed = round(perf_counter() - start, 5)
            if max(data.raw) < 12:
                raise RuntimeError('Empty frame')
            meta['times'][i] = elapsed
            (dest / f'{i:02}.rgb').write_bytes(data.raw)
            print(f'{key} {i+1}/{count}: {elapsed:.3f}s', flush=True)
    (args.out / 'orbit-render.json').write_text(json.dumps(metrics, indent=2) + '\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--inputs', default=Path(__file__).parent, type=Path)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--ss', type=int, default=4)
    parser.add_argument('--stride', type=int, default=1)
    parser.add_argument('--cpu', action='store_true', help='Local proofs only')
    parser.add_argument('--draft', action='store_true', help='Use fewer ray steps')
    args = parser.parse_args()
    if args.cpu and os.environ.get('COLAB_FORCE_TARGET') == 'colab':
        raise RuntimeError('Refusing a CPU bake on a Colab GPU.')
    source = args.inputs / 'orbit-volume.cu'
    args.out.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as tmp:
        lib = Path(tmp) / 'bake.so'
        compiler = ['c++', '-x', 'c++', '-fPIC'] if args.cpu else [
            'nvcc', '-arch=native', '-Xcompiler', '-fPIC'
        ]
        subprocess.run(compiler + ['-O3', '-shared', '-std=c++17', str(source), '-o', str(lib)], check=True)
        paint(args, source, ctypes.CDLL(str(lib)))


if __name__ == '__main__':
    main()
