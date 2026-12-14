// The sea, the lower cloud deck and the stars share the film's orbital palette.
// The high cloud layer and polar lights move separately in orbit-weather.mjs.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const out = process.argv[2] ?? fileURLToPath(new URL('../../public/lamplight/ship/', import.meta.url));
const clamp = (t) => Math.max(0, Math.min(t, 1));
const add = (a, b) => a.map((c, j) => c + b[j]);
const lerp = (a, b, t) => a.map((c, j) => c + (b[j] - c) * t);
const weight = (a, t) => a.map((c) => c * t);
const smooth = (t) => t * t * (3 - 2 * t);
let seed = 84073;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const table = Float32Array.from({ length: 1024 * 1024 }, () => 2 * random() - 1);
function noise(x, y) {
  const xx = Math.floor(x),
    yy = Math.floor(y);
  const u = smooth(x - xx),
    v = smooth(y - yy);
  const tl = table[((yy & 1023) << 10) + (xx & 1023)],
    tr = table[((yy & 1023) << 10) + ((xx + 1) & 1023)];
  const bl = table[(((yy + 1) & 1023) << 10) + (xx & 1023)],
    br = table[(((yy + 1) & 1023) << 10) + ((xx + 1) & 1023)];
  return (tl * (1 - u) + tr * u) * (1 - v) + (bl * (1 - u) + br * u) * v;
}
function fbm(x, y, n = 6, d = 0.56) {
  let f = 0,
    w = 0.53;
  for (let i = 0; i < n; ++i) {
    f += noise(x, y) * w;
    const nx = 1.792 * x - 1.093 * y + 654;
    y = x * 1.093 + 1.792 * y + 383;
    x = nx;
    w *= d;
  }
  return f;
}
const gauss = (x, s) => Math.exp((-x * x) / (s * s));
function earth(x, y, phase) {
  const evening = phase === 'sunset';
  const lowSun = evening || phase === 'sunrise';
  const r = 1530,
    sunX = evening ? 1129 : 311;
  const limb = Math.hypot(x - 736, y - r - 113);
  const depth = r - limb;
  const sdx = x - sunX,
    sdy = y - 157;
  const direction = lowSun ? gauss(sdx, 220) : 0;
  let c;
  if (depth < 0) {
    const stars = fbm(x * 0.008 + 35, y * 0.008 + 60);
    const milkyWay = gauss(y + 75 * Math.cos(x * 0.01) - 21, 92);
    const cloud = clamp(0.28 + stars);
    c = lerp([4, 9, 30], [32, 55, 99], milkyWay * cloud);
    c = add(c, weight([44, 13, 43], milkyWay * cloud * cloud));
    c = add(c, weight([8, 40, 104], Math.exp(depth / 52)));
    c = add(c, weight([46, 96, 149], Math.exp(depth / 12)));
    c = add(c, weight([118, 156, 186], Math.exp(depth / 3.6)));
    c = add(c, weight([130, 73, 28], Math.exp(depth / 54) * direction));
  } else {
    // Surface depth is foreshortened near the limb.
    let u = (x - 736) * (r / limb),
      v = r * Math.acos(limb / r);
    const day = phase === 'day' ? 0.92 : clamp(0.47 + v * 0.00012 + gauss(sdx, 360) * 0.31);
    const boundary = fbm(u * 0.004 + 36, v * 0.004 + 54, 7, 0.6) + 0.07 * fbm(u * 0.03, v * 0.03);
    const land = clamp((boundary - 0.075) * 42);
    const bathy = clamp((boundary + 0.06) * 8);
    const shallows = weight([20, 66, 80], bathy * (1 - land));
    const continent = lerp(
      [6, 40, 72],
      [36, 125, 118],
      clamp(0.24 + boundary + fbm(u * 0.018, v * 0.018)),
    );
    const seabed = lerp([4, 30, 91], [11, 68, 153], clamp(0.38 + fbm(u * 0.007 + 80, v * 0.007)));
    c = add(lerp(seabed, continent, land), shallows);
    // Two helical air masses overlaid on long, broken filaments.
    for (const [px, py, swirl, spread] of [
      [-390, 450, -1.13, 168],
      [247, 639, 3.3, 130],
      [-44, 350, 1.08, 149],
      [457, 353, -0.83, 115],
    ]) {
      let dx = u - px,
        dy = v - py;
      const angle = gauss(Math.hypot(dx, dy), spread) * swirl;
      u = px + dx * Math.cos(angle) - dy * Math.sin(angle);
      v = py + dx * Math.sin(angle) + dy * Math.cos(angle);
    }
    const du = fbm(0.016 * u, 0.016 * v, 4) * 11;
    const dv = fbm(0.007 * u + 41, 0.007 * v + 51, 5) * 27;
    const bank = fbm(0.017 * u + du * 0.045, 0.024 * v + dv * 0.048, 7, 0.63);
    const scale = fbm(0.005 * u + 12, 0.005 * v + 93);
    const spritz = fbm(0.09 * u, 0.08 * v, 4, 0.59);
    const cloud = clamp((bank + scale * 0.74 + spritz * 0.32 - 0.055) * 1.8);
    const haze = clamp((scale + bank + 0.48) * 0.28);
    const white = lerp([78, 129, 191], [212, 222, 245], clamp(0.13 + cloud * 0.84));
    const shadow = clamp(
      (fbm(0.017 * u + du * 0.045 + 0.19, 0.024 * v + dv * 0.048 - 0.21, 5, 0.63) + scale * 0.74 - 0.055) *
        1.9,
    );
    c = lerp(weight(c, 1 - 0.37 * shadow), [60, 147, 231], haze);
    c = lerp(c, white, cloud);
    c = lerp([3, 15, 40], c, day);
    c = lerp(c, [27, 101, 195], 0.62 * Math.exp(-depth / 92));
    c = lerp(c, [132, 213, 253], 0.76 * Math.exp(-depth / 14));
    c = add(c, weight([116, 68, 24], direction * Math.exp(-depth / 46)));
    c = add(c, weight([137, 121, 103], Math.exp(-depth / 3.4)));
  }
  if (phase === 'night') {
    // A low diffuse glow under the moving aurora.
    const polar = 24 + 29 * Math.sin(x * 0.0139) + 17 * Math.cos(x * 0.0271);
    const ray = fbm(x * 0.027 + y * 0.003, y * 0.0038, 5);
    const arc = depth + polar + 9 * ray;
    const veil = gauss(arc, 21) + 0.53 * gauss(arc + 49, 39);
    const glow = gauss(x - 831, 565) * clamp(ray + 0.52);
    c = depth < 0 ? weight(c, 0.54) : add([1, 6, 25], weight(c, 0.33));
    c = add(c, weight([10, 44, 103], gauss(depth, 6)));
    c = add(c, weight([6, 78, 83], veil * glow));
    return add(c, weight([67, 18, 91], gauss(arc + 43, 58) * glow));
  }
  if (phase === 'day') {
    const limbGlow = depth < 0 ? Math.exp(depth / 93) : Math.exp(-depth / 52);
    return add(c, weight([44, 86, 104], limbGlow));
  }
  if (evening) {
    const [red, green, blue] = c;
    const light = gauss(sdx, 550) * gauss(depth, 110);
    c = [red * 0.6 + blue * 0.13, green * 0.53, blue * 0.64];
    c = add(c, weight([123, 34, 11], light));
    c = add(c, weight([88, 58, 16], gauss(depth, 9)));
  }
  const distance = Math.hypot(sdx, sdy);
  const light = depth < 0 ? 1 : 0.34 + 0.66 * Math.exp(-depth / 26);
  c = add(c, weight([117, 57, 7], gauss(distance, 119) * light));
  c = add(c, weight([118, 97, 50], gauss(distance, 41) * light));
  c = add(c, weight([63, 44, 25], gauss(sdx, 228) * gauss(sdy, 1.35)));
  // Reserve the brightest values for the disc. This also leaves room for
  // high clouds and the deck's separate reflection on the glazing.
  const amber = gauss(distance, 134);
  const shoulder = [102, 108 - amber * 42, 117 - amber * 68];
  c = c.map((v, i) => (v < 125 ? v : 125 + shoulder[i] * (1 - Math.exp((125 - v) / shoulder[i]))));
  const limbLight = evening ? [26, 17, 29] : [14, 28, 49];
  c = add(c, weight(limbLight, gauss(depth, 3.75) * (1 - 0.48 * amber)));
  c = add(c, weight([38, 27, 21], gauss(distance, 17)));
  c = lerp(c, [255, 253, 223], smooth(clamp((12.5 - distance) / 4)));
  return c;
}
// Match the deck's extended windows plus the full orbital drift.
const width = 2496,
  height = 840,
  left = (width - 1440) / 2,
  top = 272;
const starSeed = seed;
for (const phase of ['sunrise', 'day', 'sunset', 'night']) {
  seed = starSeed;
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = earth(x - left, y - top, phase);
      const grain = (random() - 0.5) * 2.8;
      for (let k = 0; k < 3; ++k)
        pixels[(y * width + x) * 3 + k] = Math.round(Math.max(0, Math.min(255, c[k] + grain)));
    }
  const spikes = (x, y, size, color) =>
    '<path transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    size +
    ')" fill="' +
    color +
    '" d="M0 -1.5Q.06 -.06 1 0Q.06 .06 0 1.5Q-.06 .06 -1 0Q-.06 -.06 0 -1.5Z"/>';
  const shapes = [];
  for (let i = 0; i < 4790; i++) {
    const x = random() * width,
      y = random() * 780;
    const depth = Math.hypot(x - left - 736, y - top - 1643) - 1530;
    if (depth < 4) continue;
    const size = (0.3 + random() ** 7 * 1.15) * Math.min(1, depth / 60 + 0.15);
    const color = ['#ffe88f', '#fffdec', '#c4e6ff', '#ffc897', '#96c0ff'][i % 5];
    const opacity = (0.4 + 0.6 * random()) * (phase === 'day' ? 0.35 : 1);
    shapes.push(
      '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="' +
        size +
        '" fill="' +
        color +
        '" opacity="' +
        opacity +
        '"/>',
    );
    if (size > 1.22) {
      shapes.push('<circle cx="' + x + '" cy="' + y + '" r="' + size * 5 + '" fill="url(#halo)"/>');
      if (i % 2 === 0) shapes.push(spikes(x, y, size * 3.35, color));
    }
  }
  const stars = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '"><defs><radialGradient id="halo"><stop stop-color="#def4ff"/><stop offset=".3" stop-color="#9bd9ff" stop-opacity=".26"/><stop offset="1" stop-color="#719aff" stop-opacity="0"/></radialGradient></defs>' +
      shapes.join('') +
      '</svg>',
  );
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .composite([{ input: stars }])
    .webp({ quality: 94, effort: 6, smartSubsample: true })
    .toFile(path.join(out, 'orbit-' + phase + '.webp'));
}
