import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import sharp from 'sharp';

const target = 'public/fifth/bench/';
fs.mkdirSync(target, { recursive: true });
for (const job of process.argv.slice(2)) {
  const dir = '.asset-cache/fifth/bench/' + job + '/';
  const receipt = JSON.parse(fs.readFileSync(dir + 'manifest.json'));
  for (const entry of receipt.files) {
    const hash = createHash('sha256')
      .update(fs.readFileSync(dir + entry.path))
      .digest('hex');
    if (hash !== entry.sha256) throw new Error('Invalid receipt for ' + entry.path);
  }
  const { frames, gpu_active, backend, devices } = JSON.parse(fs.readFileSync(dir + 'cycles.json'));
  console.log(
    job,
    receipt.job_id,
    frames.length,
    'frames',
    receipt.file_count,
    'verified',
    backend,
    devices[0],
  );
  if (!gpu_active) throw new Error('An accelerated Cycles pass is required');
  for (const { label } of frames) {
    if (!/-(open|front|reverse)$/.test(label)) continue;
    await sharp(dir + label + '.png')
      .resize(1280)
      .webp({ quality: 91, effort: 6 })
      .toFile(target + label + '.webp');
  }
  for (const [stem, rate, length] of [
    ['lid', 20, 21],
    ['comb', 16, 64],
  ]) {
    if (!frames.some((f) => f.label.startsWith(stem + '-'))) continue;
    if (frames.filter((f) => f.label.startsWith(stem + '-')).length !== length)
      throw new Error('Incomplete sequence');
    for (let i = 0; i < length; i++) fs.accessSync(dir + stem + '-' + String(i).padStart(2, '0') + '.png');
    for (const [ext, ...args] of [
      ['mp4', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-movflags', '+faststart'],
      ['webm', '-c:v', 'libvpx-vp9', '-row-mt', '1', '-cpu-used', '2', '-b:v', '0', '-crf', '23'],
    ]) {
      execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-framerate',
        String(rate),
        '-i',
        dir + stem + '-%02d.png',
        '-pix_fmt',
        'yuv420p',
        '-an',
        ...args,
        target + stem + '.' + ext,
      ]);
    }
  }
}
