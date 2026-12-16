// Record rendered game frames and the live DOM on the same 30 fps clock.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

export const dir = resolve('.scratch/uhd');
mkdirSync(dir, { recursive: true });
export const url = new URL(process.env.FILM_URL || 'http://127.0.0.1:33604');
if (url.hostname !== '127.0.0.1') throw Error('Use a local E2E build');
export const start = new Date('2026-01-01T03:00:00Z');

// A take is replaceable only after every frame arrived and the encoder
// closed successfully. A null argument list runs just the proof captures.
export async function encodeTake(id, length, args, errors, capture) {
  const check = () => {
    if (errors.length) throw Error(errors.join(' '));
  };
  check();
  if (!args) {
    await capture();
    check();
    return;
  }

  const temp = dir + '/' + id + '.' + process.pid + '.partial.mp4';
  const proc = spawn('ffmpeg', [...args, temp], { stdio: ['pipe', 'ignore', 'inherit'] });
  const closed = new Promise((resolve) => proc.once('close', resolve));
  const failed = (e) => errors.push(e.message);
  proc.on('error', failed);
  proc.stdin.on('error', failed);
  try {
    await capture(async (bytes) => {
      check();
      await new Promise((resolve, reject) => proc.stdin.write(bytes, (e) => e ? reject(e) : resolve()));
    });
    proc.stdin.end();
    const status = await closed;
    check();
    if (status !== 0) throw Error('Encoding failed for ' + id);
    const [video] = JSON.parse(
      execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', temp]),
    ).streams;
    if (
      video.width !== 3840 ||
      video.height !== 2160 ||
      Number(video.nb_frames) !== length ||
      video.avg_frame_rate !== '30/1' ||
      video.r_frame_rate !== '30/1' ||
      video.pix_fmt !== 'yuv420p' ||
      [video.color_space, video.color_primaries, video.color_transfer].some((tag) => tag !== 'bt709')
    ) throw Error('Invalid take ' + id);
    renameSync(temp, dir + '/' + id + '.mp4');
  } finally {
    // On a failed capture, preserve its exception even if ffmpeg got no frames.
    if (proc.exitCode === null && proc.signalCode === null) {
      proc.stdin.destroy();
      proc.kill();
    }
    await closed;
    rmSync(temp, { force: true });
  }
}

export async function record(page, id, length, errors, beforeFrame, first = 0) {
  const cdp = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize();
  const proof = process.env.PROOF === '1';
  const args = proof ? null : [
    '-v',
    'error',
    '-y',
    '-filter_threads',
    '2',
    '-f',
    'image2pipe',
    '-framerate',
    '30',
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-vf',
    [
      'sidedata=mode=delete:type=ICC_PROFILE',
      'scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=lanczos',
      'format=yuv420p',
      'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    ].join(','),
    '-c:v',
    'libx264',
    '-crf',
    '12',
    '-threads',
    '4',
    '-preset',
    'veryfast',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
  ];
  async function captureFrames(push) {
    for (let i = 0; i < length + first; i++) {
      if (errors.length) throw Error(errors.join(' '));
      await beforeFrame(i);
      await page.clock.runFor(Math.round(((i + 1) * 1000) / 30) - Math.round((i * 1000) / 30));
      if (i < first) continue;
      const sample = i === first || i === first + Math.floor(length / 2) || i === first + length - 1;
      if (proof && !sample) continue;
      // CDP defaults to CSS pixels on some hosts, despite deviceScaleFactor.
      const capture = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 100,
        clip: { x: 0, y: 0, width, height, scale: 3840 / width },
      });
      const bytes = Buffer.from(capture.data, 'base64');
      if (sample) {
        const image = sharp(bytes);
        const meta = await image.metadata();
        if (meta.width !== 3840 || meta.height !== 2160) throw Error('Unexpected frame size in ' + id);
        await image
          .resize(640)
          .jpeg({ quality: 93 })
          .toFile(dir + '/' + id + '-' + i + '.jpg');
      }
      if (push) await push(bytes);
    }
  }
  try {
    await encodeTake(id, length, args, errors, captureFrames);
  } finally {
    await cdp.detach();
  }
}
