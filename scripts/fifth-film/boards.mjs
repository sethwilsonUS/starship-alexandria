// Camera rehearsal. Draw at one unit per half-resolution pixel.
import { path, shape, stroke, spot, at, sparkle, swing } from '../lamplight-cast/brush.mjs';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';

export const root = '.asset-cache/fifth/film';
export const quay = '.asset-cache/fifth/quay';
export const clamp = (x) => Math.min(1, Math.max(0, x));
export const ease = (a, b, t) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const sum = (n, cb) => Array.from({ length: n }, (_, i) => cb(i)).join('');
export const rect = (x, y, w, h, fill, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
export const svg = (g, w) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${(w * 9) / 16}" viewBox="0 0 960 540" stroke-linecap="round" stroke-linejoin="round">${g}</svg>`,
  );
export const jpg = (img, x, y, w, h) =>
  `<image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="data:image/png;base64,${img.toString('base64')}"/>`;

export function draw(t) {
  const pull = ease(0.35, 2.58, t),
    x = 550 + 62 * (1 - pull),
    y = 339 - 322 * pull;
  return (
    rect(0, 0, 960, 540, '#0d343a') +
    shape(
      'M100 150Q220 84 421 69Q570 -20 753 -20L898 439Q684 426 589 524Q455 501 267 617Z',
      '#d8aa6d',
      '#522732',
      8,
    ) +
    shape('M100 135Q220 69 421 54Q570 -35 753 -35L898 424Q684 411 589 509Q455 486 267 602Z', '#ffe6b6') +
    stroke('M421 54L589 509', '#ba854b', 13) +
    sum(6, (i) => spot(438 + i * 28, 87 + i * 76, 7, '#451d1d', 9)) +
    stroke('M438 87L466 163L494 239L522 315', '#bc0e27', 8) +
    shape(
      'M-20 200L166 198Q206 181 327 196L408 193Q456 203 413 237L329 257Q412 273 447 296Q475 340 434 347L310 325L192 352L-20 376Z',
      '#e79f63',
      '#3c1b2a',
      5,
    ) +
    shape('M-10 177L131 156L172 392L-10 421Z', '#fff0c6', '#3c1b2a', 6) +
    stroke(`M550 391Q${550 - 300 * (1 - pull)} ${(391 + y) / 2} ${x} ${y}`, '#dd163a', 9) +
    at(
      x,
      y,
      shape(
        'M10 8Q-42 6 -8 -42L96 -85L198 -63L339 -164L449 -19L188 27Q140 64 61 63L33 38Q-13 49 10 8Z',
        '#894c35',
        '#341728',
        6,
      ) +
        shape('M424 -229L188 -92L237 54L430 -15Z', '#119790', '#111728', 6) +
        stroke('M0 0Q16 -31 79 -41M29 38L95 1', '#3c1b2a', 7),
    )
  );
}
export function blind(t) {
  const pull = ease(0.25, 2.2, t),
    y = 144 + 219 * pull;
  return (
    rect(0, 0, 960, 540, '#183142') +
    rect(0, 381, 960, 160, '#925336') +
    sum(14, (i) => stroke(`M${100 * i - 300} 540L${68 * i - 80} 381`, '#4b2326', 3)) +
    rect(62, -30, 540, 369, '#bd8c4d', 47) +
    rect(84, -40, 496, 354, '#367e96', 38) +
    rect(84, -231 * pull - 5, 490, 286, '#f0c477') +
    stroke(`M550 -20V${y + 71}`, '#e42536', 9) +
    spot(550, y + 71, 13, '#fcc566') +
    shape('M747 206Q584 217 661 561H934L1005 238Z', '#fc972b') +
    shape(
      `M740 263Q705 306 660 ${y + 101}L553 ${y + 27}L577 ${y - 11}L717 ${y + 10}L798 257Z`,
      '#ffb52c',
      '#261629',
      6,
    ) +
    at(550, y, shape('M38 -17L-10 -39Q-55 -20 -17 20L39 31Z', '#165268', '#121a24', 6)) +
    spot(794, 154, 128, '#742337') +
    rect(607, 87, 382, 52, '#f9b22a', 22) +
    shape('M655 83Q664 -36 811 -29Q946 -26 945 94Z', '#ffb52c') +
    sum(4, (i) => spot(828, 238 + 49 * i, 44 - i * 4, '#9d3f2e', 42, '#3e2232', 4)) +
    rect(-10, 451, 457, 34, '#48242a') +
    rect(359, 471, 33, 79, '#371723') +
    shape(
      'M26 449L82 378Q161 365 228 393Q267 363 363 378L387 448Q286 422 221 452Q119 413 26 449Z',
      '#ffebb9',
      '#613237',
      4,
    ) +
    stroke('M228 393L221 452', '#aa7337', 5)
  );
}
export function passage(t, ship) {
  const x = 110 + t * 178,
    y = 272 - t * 31;
  const dip = ease(1.12, 2, t) * ease(2.98, 2.15, t);
  return (
    rect(0, 0, 960, 540, '#113454') +
    sum(200, (i) => spot(950 * ((i * 47.123) % 1), 440 * ((i * 25.957) % 1), (i % 4) * 0.37, '#fff7dc')) +
    at(
      x,
      y,
      swing(
        0,
        0,
        -9,
        jpg(ship, -102, -38.25, 204, 76.5) +
          spot(0, 12, 12 - 11 * dip, '#c5fffd') +
          sparkle(0, 12, 52 - 49 * dip),
      ),
    ) +
    path(
      'M-20 280L129 401L242 460L581 473L715 388L753 388L753 340L805 348L805 378L988 203V568H-20Z',
      '#081521',
    )
  );
}
function school(t) {
  const p = ease(1.8, 3.6, t);
  function lamp(x, y) {
    return (
      spot(x, y, 10, '#ffe59c', 14) +
      sum(9, (i) => stroke(`M${x - 11 + (i % 4) * 2} ${343 + 13 * i}h${21 - i}`, '#d58935', 4))
    );
  }
  return (
    rect(0, 0, 960, 540, '#143354') +
    rect(0, 320, 960, 230, '#071325') +
    rect(204, 170, 481, 150, '#201727') +
    path('M165 171L230 101H631L708 171Z', '#091021') +
    sum(5, (i) => rect(670 + i * 17, 260 + i * 11, 50, 60 - i * 11, '#472f32')) +
    sum(4, (i) => (t > 0.36 ? lamp(258 + i * 90, 246) : '')) +
    (p > 0 ? lamp(770 - 152 * p, 292 - 46 * ease(0, 0.7, p)) : '')
  );
}
export function transit(t, w = 512) {
  const dip = ease(1.12, 2, t) * ease(2.98, 2.15, t);
  const input = execFileSync(`${root}/transit`, [String(w), String(t / 4), String(1 - 0.99 * dip)], {
    maxBuffer: 16 << 20,
  });
  return sharp(input, { raw: { width: w, height: (w * 3) / 8, channels: 4 } })
    .png()
    .toBuffer();
}

if (process.argv[1]?.endsWith('/boards.mjs')) {
  const frames = [];
  for (let frame = 0; frame < 75; frame++) {
    const t = frame / 5;
    const body =
      t < 3
        ? draw(t)
        : t < 6
          ? blind(t - 3)
          : t < 10
            ? passage(t - 6, await transit(t - 6, 336))
            : school(t - 10);
    frames.push(await sharp(svg(body, 640)).resize(640).flatten().removeAlpha().raw().toBuffer());
  }
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-s',
      '640x360',
      '-pix_fmt',
      'rgb24',
      '-r',
      '5',
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-y',
      root + '/animatic.mp4',
    ],
    { input: Buffer.concat(frames) },
  );
}
