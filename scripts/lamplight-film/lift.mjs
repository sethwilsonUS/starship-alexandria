// Plate and lens for the continuous take from the beam to the library.
// Usage: node lift.mjs WORK [GLIDE_DIRECTORY [OUTPUT_DIRECTORY]]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import sharp from 'sharp';

if (!process.argv[2]) throw new Error('Usage: node lift.mjs WORK [GLIDE_DIRECTORY [OUTPUT_DIRECTORY]]');
const w = resolve(process.argv[2]);
const prop = process.argv[3] || join(w, 'glide'),
  dest = process.argv[4] || join(w, 'rushes');
const metrics = JSON.parse(readFileSync(join(prop, 'framing.json')));
const src = join(w, 'rushes/home');
// Catch a changed return cue before the small in-game travelling book leaks
// into the film. The deck appears on frame 55. The first 19 frames are clear.
const events = JSON.parse(readFileSync(join(w, 'rushes/home.json')));
if (events.find((event) => !event.status.player)?.frame !== 55)
  throw new Error('Transporter timing changed. Inspect the return before compositing.');
const plates = createHash('sha256');
for (let i = 57; i <= 73; i++) plates.update(readFileSync(join(src, String(i).padStart(4, '0') + '.jpg')));
plates.update(readFileSync(join(src, '0139.jpg')));
const plateDigest = plates.digest('hex');
const temp = mkdtempSync(join(tmpdir(), 'wren-'));
const file = (name, t) => join(temp, name + '-' + t + '.png');
const W = 1920,
  H = 1080,
  first = 2096,
  last = 2160;
mkdirSync(dest, { recursive: true });
const ff = (...args) =>
  execFileSync(
    'ffmpeg',
    ['-nostdin', '-y', '-v', 'error', '-filter_threads', '3', '-filter_complex_threads', '3', ...args],
    { stdio: 'inherit' },
  );
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));

function deck() {
  // The outbound pad fades into the same moving column of light. Use the
  // returning traveller and a clean deck from the very same take. We leave
  // out the game's small transfer sprite, including its second landing.
  // The lens starts on the outgoing ring. Its first push gives the book
  // room between Felix's pencil and the Archivist's hood. Then follow it up
  // to the taller shelves while the focus shifts from the actor to the wren.
  const move = (start, duration) => `(0.5-0.5*cos(PI*clip((on-${start})/${duration},0,1)))`;
  const push = move(4, 41);
  const rise = move(20, 32);
  const width = `688-338*${push}-22*${rise}`;
  const center = `1090-25*${move(4, 24)}+12*${move(29, 10)}-135*${move(38, 32)}`;
  const left = `${center}-0.5*(${width})`;
  const y = `388-19*${push}-134*${rise}`;
  const right = left + '+(' + width + ')',
    bottom = y + '+0.5625*(' + width + ')';
  const corners = [left, y, right, y, left, bottom, right, bottom].map((v) => "'" + v + "'").join(':');
  const frames = last - first + 1;
  const fade = '(0.5-0.5*cos(PI*clip((N-15)/9,0,1)))';
  // The focal plane follows the back of the pad. Keep Felix's whole figure
  // on the far side of it, including the ledger and pencil on the left.
  const hood = 'clip((0.068-abs(X/W-0.757))*24,0,1)';
  const behind = `clip((0.638-Y/H-0.068*${hood})*28,0,1)`;
  const filters = [
    '[0:v]trim=end_frame=17,tpad=stop_mode=clone:stop=48[beam]',
    // The moving light remains crisp as focus settles on the Archivist.
    '[1:v]trim=end_frame=1,split[sharp][far]',
    '[far]gblur=sigma=1.8:steps=3[soft]',
    `[sharp][soft]blend=all_expr='A+(B-A)*${behind}',tpad=stop_mode=clone:stop=64[clear]`,
    `[beam][clear]blend=all_expr='A*(1-${fade})+B*${fade}',` +
      `perspective=${corners}:eval=frame:interpolation=cubic,` +
      'scale=1920:1080:in_range=full:in_color_matrix=bt601:flags=lanczos,format=rgb24',
  ].join(';');
  ff(
    '-framerate',
    '30',
    '-start_number',
    '57',
    '-i',
    join(src, '%04d.jpg'),
    '-framerate',
    '30',
    '-i',
    join(src, '0139.jpg'),
    '-filter_complex',
    filters,
    '-frames:v',
    String(frames),
    '-start_number',
    String(first),
    '-threads',
    '3',
    file('deck', '%04d'),
  );
}
function glints(t) {
  // Only the spill from the beam and the few points thrown off the gilt.
  // Distance, not random per-frame jitter, drives their fall and defocus.
  const marks = [];
  const opacity = ease((t - 2118) / 6) * (1 - ease((t - 2130) / 16));
  if (!opacity) return null;
  const gleam = (x, y, r, v, kind) =>
    marks.push(`<circle cx="${x}" cy="${y}" r="${r}" opacity="${v}" fill="url(#${kind})"/>`);
  const p = metrics[Math.max(t, 2123)];
  const x = W * p.x,
    y = H * p.y;
  gleam(x, y, 155 + 110 * ease((t - 2122) / 11), 0.44 * opacity, 'spill');
  for (let i = 0; i < 31; i++) {
    const birth = 2119 + ((i * 7) % 17),
      u = (t - birth) / 14;
    if (u < 0 || u >= 1) continue;
    const phase = i * 2.399963;
    const point = metrics[Math.max(birth, 2123)];
    const dx = (point.x + 0.14 * point.width) * W + Math.cos(phase) * 47 + (66 + 55 * Math.sin(phase)) * u;
    const dy =
      (point.y + 0.47 * point.width) * H + Math.sin(phase) * 34 + (116 + 78 * Math.cos(phase)) * u * u;
    const r = (4 + (i % 6)) * (1 + u * u * 1.7);
    gleam(dx, dy, r * 2.8, 0.91 * opacity * Math.sin(Math.PI * u), 'spark');
  }
  return Buffer.from(`<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="spill"><stop stop-color="#ffdb7a"/><stop offset=".4" stop-color="#ffb636" stop-opacity=".6"/><stop offset="1" stop-color="#ffb636" stop-opacity="0"/></radialGradient>
    <radialGradient id="spark"><stop stop-color="#fffcec"/><stop offset=".18" stop-color="#ffdf85" stop-opacity=".9"/><stop offset=".36" stop-color="#ffb333" stop-opacity=".25"/><stop offset="1" stop-color="#ffb333" stop-opacity="0"/></radialGradient></defs>${marks.join('')}</svg>`);
}
async function expose(t) {
  let plate = sharp(file('deck', t));
  const defocus = ease((t - 2124) / 16);
  if (defocus > 0.02) {
    // Let the bright brass plaque recede as the lens follows the wren.
    // Finish the exposure on the deck before adding the book and its glints.
    const background = await plate
      .blur(1 + 23 * defocus)
      .linear(1 - 0.22 * defocus, 3 * defocus)
      .png({ compressionLevel: 1 })
      .toBuffer();
    plate = sharp(background);
  }
  const layers = [];
  const dust = glints(t);
  if (dust) layers.push({ input: dust, blend: 'screen' });
  if (t >= 2123) {
    const opacity = ease((t - 2122) / 6);
    const volume = await sharp(join(prop, 'glide-' + t + '.png'))
      .resize(W, H)
      .modulate({ saturation: 0.92 })
      .linear([1, 1, 1, opacity], [0, 0, 0, 0])
      .png()
      .toBuffer();
    layers.push({ input: volume });
  }
  // The book is exposed through exactly the same animated camera in both
  // passes. Bring in the moving shelves while the reader follows the bird.
  // Finish the focus pull on the wide side of the turn, before the gap opens.
  const progress = ease((t - 2139) / 14);
  const result = file('take', t);
  if (progress === 0) {
    await plate.composite(layers).png({ compressionLevel: 1 }).toFile(result);
    return;
  }
  const room = sharp(join(w, 'approach', 'approach-' + t + '.png'))
    .resize(W, H)
    .modulate({ saturation: 0.92 })
    .linear(0.984, 3);
  if (t >= 2153) {
    await room.png({ compressionLevel: 1 }).toFile(result);
    return;
  }
  const rack = ease((t - 2141) / 12);
  if (rack < 0.98) room.blur(1 + (1 - rack) * 15);
  // Keep the opaque foreground separate while focus shifts behind it.
  const backing = await sharp(await room.png().toBuffer())
    .ensureAlpha(progress)
    .png()
    .toBuffer();
  await plate
    .composite([{ input: backing }, ...layers])
    .png({ compressionLevel: 1 })
    .toFile(result);
}

try {
  deck();
  for (let t = first; t <= last; t += 3)
    await Promise.all([t, t + 1, t + 2].filter((i) => i <= last).map(expose));
  ff(
    '-framerate',
    '30',
    '-start_number',
    String(first),
    '-i',
    file('take', '%04d'),
    '-vf',
    'scale=out_color_matrix=bt709:flags=lanczos,format=yuv420p',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-crf',
    '11',
    '-preset',
    'fast',
    '-colorspace',
    'bt709',
    '-color_trc',
    'bt709',
    '-color_primaries',
    'bt709',
    join(dest, 'lift.mp4'),
  );
  writeFileSync(
    join(dest, 'lift.json'),
    JSON.stringify({ first, last, origin: 2144, match: 2159, plateDigest }, null, 2) + '\n',
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
