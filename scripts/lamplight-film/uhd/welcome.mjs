// Rebuild the original 92-frame tea toast directly at UHD.
// node scripts/lamplight-film/uhd/welcome.mjs /path/to/Fortune/Take-notes/welcome [--proof]
// Preserve the paper camera's 1920 × 1080 space. Expose its lens and all
// vector artwork on a double-resolution film plane before compositing.
import sharp from 'sharp';
import { mkdirSync, readFileSync, renameSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';

const root = resolve(process.argv[2]);
const out = resolve('.scratch/uhd');
mkdirSync(out, { recursive: true });
const source = (file) => pathToFileURL(join(root, 'scripts/lamplight-cast', file)).href;
const { acknowledge } = await import(source('reply.mjs'));
const { bookbinder } = await import(source('offer.mjs'));
const work = resolve(root, '../../work');
const prop = join(work, 'glide');
const metrics = JSON.parse(readFileSync(join(prop, 'framing.json')));
const W = 1920,
  H = 1080,
  scale = 2;
const width = W * scale,
  height = H * scale;
sharp.cache(false);
sharp.concurrency(2);
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
const xml = (str) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${W} ${H}" stroke-linejoin="round" stroke-linecap="round">${str}</svg>`,
  );
const file = (n) => n.toString().padStart(4, '0') + '.jpg';
const pixels = async (image) => {
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  return { input: data, raw: info };
};
const frame = ({ input, raw }) => sharp(input, { raw });
const flatten = async (image) => frame(await pixels(image));

function lens(t) {
  const e = (a, b) => ease((t - a) / (b - a));
  const zoom = e(2311, 2357),
    fly = e(2355, 2392);
  const width = 734 * Math.exp(-0.54 * zoom - 0.32 * fly);
  const cx = 1054 - 52 * e(2313, 2352) + 23 * e(2351, 2385);
  const cy = 564 - 48 * e(2313, 2357) - 122 * e(2357, 2391);
  const z = W / width;
  return { z, cx, cy, x: (X) => W / 2 + (X - cx) * z, y: (Y) => H / 2 + (Y - cy) * z };
}

// The garden plates have one source pixel per world unit. The beam
// and clean deck have two. Crop with a guard band for subpixel motion.
async function plate(path, cx, cy, zoom, ratio) {
  const x = (cx - W / (2 * zoom)) * ratio,
    y = (cy - H / (2 * zoom)) * ratio;
  const left = Math.floor(x) - 9,
    top = Math.floor(y) - 9;
  const z = (zoom * scale) / ratio;
  const crop = sharp(path).extract({
    left,
    top,
    width: Math.ceil(width / z) + 20,
    height: Math.ceil(height / z) + 20,
  });
  const projected = await flatten(
    crop.affine([z, 0, 0, z], {
      odx: (left - x) * z + 12,
      ody: (top - y) * z + 12,
      interpolator: sharp.interpolators.bicubic,
    }),
  );
  return projected.extract({ top: 12, left: 12, width, height });
}

function garden(t) {
  const p = ease((t - 2302) / 21);
  return plate(
    join(work, 'rushes/home', file(t - 2290)),
    720 - 51 * p,
    412 - 18 * p,
    W / (1216 - 420 * p),
    1,
  );
}

async function paint(t) {
  if (t <= 2314) return garden(t);
  const { x, y, z, cx, cy } = lens(t);
  const e = (a, b) => ease((t - a) / (b - a));
  const deck = (dir, n) => plate(join(root, dir, 'rushes/home', file(n)), cx, cy, z, 2);
  const fade = e(2325, 2332);
  let bg;
  if (fade < 1) {
    bg = await deck('plates', Math.min(74, 62 + t - 2314));
    if (fade > 0) {
      const empty = await deck('plates', 139);
      bg = await flatten(bg.composite([await pixels(empty.ensureAlpha(fade))]));
    }
  } else {
    bg = await deck('clear', 139);
  }
  const blur = (0.4 + 1.88 * e(2319, 2347)) * scale;
  const background = await flatten(bg.blur(blur).linear(0.969, 2));
  // A nod following her toast. Keep his boots, both saucers and the light anchored.
  const gaze = e(2331, 2341) * (1 - e(2361, 2378));
  const nod = e(2347, 2353) * (1 - e(2353, 2361));
  const shut = t === 2353 || t === 2354 ? 1 : t === 2352 || t === 2355 ? 0.53 : 0;
  const arch = acknowledge(gaze, nod, shut, (t - 2331) / 3.5);
  let step = 17 * clamp((t - 2321) / 28);
  if (step > 3.5 && step < 5.5) step = Math.round(step);
  const kit = bookbinder(24 + step, true);
  const hero = (X, Y, size, art, opacity = 1) =>
    '<g opacity="' +
    opacity +
    '" transform="translate(' +
    x(X - 0.5 * size) +
    ' ' +
    y(Y - (86 * size) / 96) +
    ') scale(' +
    (size * z) / 96 +
    ')">' +
    art +
    '</g>';
  const kx = 919,
    ky = 547;
  const shade = (X, Y, rx, ry, opacity) =>
    '<ellipse cx="' +
    x(X) +
    '" cy="' +
    y(Y) +
    '" rx="' +
    z * rx +
    '" ry="' +
    z * ry +
    '" fill="url(#contact)" opacity="' +
    opacity +
    '"/>';
  const blue = 0.2 * (1 - e(2321, 2337));
  const art = xml(`<defs>
 <radialGradient id="contact"><stop stop-color="#070313"/><stop offset=".36" stop-color="#070313" stop-opacity=".73"/><stop offset="1" stop-color="#070313" stop-opacity="0"/></radialGradient>
 <radialGradient id="fall" cx=".5" cy=".51" r=".68"><stop offset=".37" stop-color="#081121" stop-opacity="0"/><stop offset="1" stop-color="#071022" stop-opacity=".42"/></radialGradient>
 <radialGradient id="gold"><stop stop-color="#ffbc63" stop-opacity=".15"/><stop offset="1" stop-color="#ffc351" stop-opacity="0"/></radialGradient>
 <radialGradient id="light"><stop stop-color="#85edff" stop-opacity="${blue}"/><stop offset="1" stop-color="#90cdff" stop-opacity="0"/></radialGradient>
 </defs>
 <circle fill="url(#gold)" cx="${x(855)}" cy="${y(399)}" r="${z * 208}"/>
 ${shade(kx, ky + 1, 60, 12, 0.86)}${shade(kx - 10, ky + 1, 37, 6, 1)}${shade(kx + 46, ky + 2, 17, 4, 0.8)}
 ${hero(kx, ky, 130, kit)}
 ${fade > 0 ? hero(1090, 605, 134, arch, fade) : ''}
 <ellipse fill="url(#light)" cx="${x(1090)}" cy="${y(518)}" rx="${266 * z}" ry="${355 * z}"/>
 <rect width="1920" height="1080" fill="url(#fall)"/>`);

  const composed = await flatten(background.composite([{ input: art }]));
  if (t < 2323) {
    const p = e(2314, 2323);
    const light =
      xml(`<defs><radialGradient id="bridge"><stop stop-color="#e1ffff" stop-opacity=".96"/><stop offset=".29" stop-color="#acf7ff" stop-opacity=".62"/><stop offset="1" stop-color="#7deeff" stop-opacity="0"/></radialGradient></defs>
        <ellipse cx="${x(1090)}" cy="${y(578)}" rx="643" ry="700" fill="url(#bridge)" opacity="${0.48 * Math.sin(p * Math.PI)}"/>`);

    const into = await pixels(composed.linear([1, 1, 1, p], [0, 0, 0, 0]));
    const earth = await garden(t);
    return earth.composite([into, { input: light, blend: 'screen' }]);
  }
  return t >= 2358 ? expose(t - 240, composed) : composed;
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
  return Buffer.from(`<svg width="${width}" height="${height}" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="spill"><stop stop-color="#ffdb7a"/><stop offset=".4" stop-color="#ffb636" stop-opacity=".6"/><stop offset="1" stop-color="#ffb636" stop-opacity="0"/></radialGradient>
    <radialGradient id="spark"><stop stop-color="#fffcec"/><stop offset=".18" stop-color="#ffdf85" stop-opacity=".9"/><stop offset=".36" stop-color="#ffb333" stop-opacity=".25"/><stop offset="1" stop-color="#ffb333" stop-opacity="0"/></radialGradient></defs>${marks.join('')}</svg>`);
}

async function expose(t, image) {
  const room = () =>
    sharp(join(work, 'approach', 'approach-' + t + '.png'))
      .resize(width, height)
      .modulate({ saturation: 0.92 })
      .linear(0.984, 3);
  if (t >= 2153) return room();
  const defocus = ease((t - 2124) / 16);
  if (defocus > 0.02)
    image = await flatten(image.blur(scale * (1 + 23 * defocus)).linear(1 - 0.22 * defocus, 3 * defocus));

  const layers = [];
  const progress = ease((t - 2139) / 14);
  if (progress > 0) {
    const rack = ease((t - 2141) / 12);
    const shelves = room();
    if (rack < 0.98) shelves.blur(scale * (1 + (1 - rack) * 15));
    layers.push(await pixels((await flatten(shelves)).ensureAlpha(progress)));
  }

  // Let the book and its glints pass clear of the rim of Kit's cup.
  const offset = Math.round((1 - ease((t - 2122) / 18)) * width * 0.152);
  const translate = async (input) => {
    const plate = await flatten(input);
    if (!offset) return pixels(plate);
    return pixels(plate.affine([1, 0, 0, 1], { odx: offset, background: '#00000000' }));
  };
  const dust = glints(t);
  if (dust) layers.push({ ...(await translate(sharp(dust))), blend: 'screen' });
  if (t >= 2123) {
    const book = sharp(join(prop, 'glide-' + t + '.png'))
      .resize(width, height)
      .modulate({ saturation: 0.92 })
      .linear([1, 1, 1, ease((t - 2122) / 6)], [0, 0, 0, 0]);
    layers.push(await translate(book));
  }
  return layers.length ? image.composite(layers) : image;
}

const proof = process.argv.includes('--proof');
const scout = [2303, 2316, 2321, 2335, 2353, 2368, 2380, 2394];
const temp = join(out, 'welcome.partial.mp4');
const encoder = proof
  ? null
  : spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-filter_threads',
        '2',
        '-f',
        'rawvideo',
        '-s',
        width + 'x' + height,
        '-pix_fmt',
        'rgba',
        '-framerate',
        '30',
        '-i',
        'pipe:0',
        '-vf',
        'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
        '-c:v',
        'libx264',
        '-crf',
        '12',
        '-preset',
        'veryfast',
        '-threads',
        '3',
        '-colorspace',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_primaries',
        'bt709',
        temp,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
const done = encoder && once(encoder, 'close');
try {
  for (let t = 2303; t <= 2394; t++) {
    const sample = scout.includes(t);
    if (proof && !sample) continue;
    const result = await paint(t);
    const data = await pixels(result.ensureAlpha());
    if (data.raw.width !== width || data.raw.height !== height || data.raw.channels !== 4)
      throw Error('Bad frame ' + t + ' ' + JSON.stringify(data.raw));
    if (sample) {
      console.log(t, data.raw.width, data.raw.height);
      await frame(data)
        .resize(640)
        .jpeg({ quality: 93 })
        .toFile(join(out, 'welcome-' + t + '.jpg'));
    }
    if (encoder && !encoder.stdin.write(data.input)) await once(encoder.stdin, 'drain');
  }
} finally {
  if (encoder) {
    encoder.stdin.end();
    if ((await done)[0]) throw Error('Encoding failed');
  }
}
if (encoder) {
  const [v] = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', temp]),
  ).streams;
  if (
    v.width !== width ||
    v.height !== height ||
    v.nb_read_frames !== '92' ||
    v.avg_frame_rate !== '30/1' ||
    v.color_space !== 'bt709' ||
    v.color_primaries !== 'bt709' ||
    v.color_transfer !== 'bt709' ||
    v.color_range !== 'tv'
  )
    throw Error('Unexpected frame count, dimensions or color tagging');
  renameSync(temp, join(out, 'welcome.mp4'));
}
