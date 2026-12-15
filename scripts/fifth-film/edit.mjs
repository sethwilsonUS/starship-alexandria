// Rebuild a full 450-frame cut or inspect only numbered frames.
import { path, stroke, spot, at, sparkle, swing } from '../lamplight-cast/brush.mjs';
import { root, quay, ease, sum, rect, svg, jpg, transit } from './boards.mjs';
import { pigments, tension, raise } from './cast.mjs';
import sharp from 'sharp';
import { once } from 'node:events';
const width = Number(process.env.WIDTH ?? 1920);
const height = (width * 9) / 16;
const raw = { width, height, channels: 4 };
const ratio = width / 960;
const [mode, ...takes] = process.argv.slice(2);
const normal = (path) => sharp(path).resize(width).ensureAlpha().raw().toBuffer();
const layers = new Map();
async function get(path) {
  if (!layers.has(path)) layers.set(path, await normal(path));
  return layers.get(path);
}
async function composite(base, overlays) {
  return sharp(base, { raw }).composite(overlays).raw().toBuffer();
}
function drawing(g) {
  return { input: svg(g, width) };
}
async function shadow(g, dx, dy, opacity, softness) {
  const small = Math.min(width, 640);
  const matte = await sharp(svg(pigments + at(dx, dy, g), small))
    .extractChannel('alpha')
    .blur((softness * small) / 960)
    .linear(opacity)
    .png()
    .toBuffer();
  const a = await sharp(matte).resize(width).greyscale().raw().toBuffer();
  return {
    input: await sharp({ create: { width, height, channels: 3, background: '#160d25' } })
      .joinChannel(a, { raw: { width, height, channels: 1 } })
      .raw()
      .toBuffer(),
    raw,
  };
}

async function binding(t) {
  const plate = await get(root + '/plates/binding/binding-0001.png');
  const { left, hand, p, cast, fiber } = tension(t);
  return composite(plate, [
    await shadow(left, 4, 2, 0.49, 4),
    await shadow(cast, 0, 0, 0.32, 3 + p * 2),
    drawing(pigments + left + fiber),
    await shadow(hand, 17 + p * 42, 11 + p * 35, 0.6 - 0.47 * p, 10 + p * 32),
    drawing(pigments + hand),
  ]);
}
function mix(a, b, f) {
  if (f === 0) return a;
  if (f === 1) return b;
  const out = Buffer.allocUnsafe(a.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.round(a[i] + f * (b[i] - a[i]));
  return out;
}
let light = 0;
function haze(x, y, d, h, inner, alpha) {
  const name = 'g' + (++light).toString(36);
  return (
    `<defs><radialGradient id="${name}"><stop offset="0" stop-color="${inner}" stop-opacity="${alpha}"/><stop offset="1" stop-color="${inner}" stop-opacity="0"/></radialGradient></defs>` +
    spot(x, y, d, 'url(#' + name + ')', h)
  );
}
let air;
async function ferry(t) {
  const { p, shade, cord, keeper } = raise(t);
  const dark = await get(root + '/plates/ferry/ferry-0001.png');
  const moon = await get(root + '/plates/ferry/ferry-0002.png');
  const room = mix(dark, moon, p);
  // View through the ferry glazing. Reserve the lamps for the reverse.
  const beyond = await get(quay + '/0.png');
  air ??= await sharp(beyond, { raw })
    .resize(width * 2)
    .extract({ left: 0, top: 0, width, height })
    .blur(2 * ratio)
    .linear(0.85, 2)
    .raw()
    .toBuffer();
  return composite(air, [
    { input: room, raw },
    drawing(haze(50, 132, 175, 198, '#ff9732', 0.35) + haze(160, 325, 126, 92, '#ff991d', 0.18)),
    await shadow(shade + cord, 7, 6, 0.45, 5),
    drawing(pigments + shade + cord),
    await shadow(keeper, 18, 15, 0.53, 12),
    drawing(pigments + keeper),
  ]);
}

let stars, roof;
function silhouette() {
  let seed = 5092;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky =
    '<defs><linearGradient id="air" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#060b1f"/><stop offset=".4" stop-color="#102440"/><stop offset=".7" stop-color="#1f4e6c"/><stop offset=".96" stop-color="#4e91a1"/><stop offset="1" stop-color="#a3aa95"/></linearGradient></defs>' +
    rect(0, 0, 960, 540, 'url(#air)') +
    sum(1174, () => {
      const x = r() * 960,
        y = r() * 466,
        sz = 0.19 + r() ** 4 * 0.85;
      return spot(x, y, sz, '#ffedc784') + (sz > 0.98 ? haze(x, y, 5, 5, '#a9d8ff', 0.52) : '');
    }) +
    sum(288, () => {
      const x = r() * 1100 - 70,
        y = 258 + 122 * Math.cos(x / 124) + r() * 146;
      return (
        haze(x, y, 38 + 157 * r(), 3 + r() * 33, '#07122a', 0.29) +
        haze(x, y + 9, 24 + 95 * r(), 1.8 + r() * 8, '#81c4db', 0.088)
      );
    });
  const sea =
    sum(3, (i) =>
      path(
        'M0 540' +
          sum(165, (x) => `L${x * 6} ${450 + i * 31 + 21 * Math.sin(x / 7 + i * 5) + r() * 5}`) +
          'V540Z',
        ['#35607a', '#20425b', '#061829'][i],
      ),
    ) +
    // The clock tower faces the island.
    at(
      321,
      465,
      rect(-13, 0, 26, 42, '#0a1d2c') +
        rect(-15, -2, 30, 6, '#0d253b') +
        path('M-12 0L-11 -8L-3 -33L3 -33L12 -8V0Z', '#102b38') +
        stroke('M0 -35V-43', '#0c1b2d', 3) +
        spot(0, 17, 7, '#a5bbc6') +
        stroke('M-3 14L0 17L5 14', '#0b1826', 2),
    ) +
    rect(0, 506, 960, 34, '#0c2437') +
    sum(170, () => rect(770 * r(), 508 + 32 * r(), 6 + r() * 37, 1.15, '#7cd3d632'));
  const pine = sum(4, (i) => {
    const h = [48, 150, 278, 343][i];
    const bark = ['#061326', '#08172a', '#081526', '#091627'][i];
    return at(
      23 + i * 32,
      h,
      path('M0 -12L12 495H-14Z', bark) +
        sum(89, (j) => {
          const dir = j % 2 ? 1 : -1,
            span = Math.sqrt(j) * (5 + r() * 7);
          return path(
            `M0 ${j * 5.7}q${dir * span * 0.6} 37 ${dir * span} ${39 + r() * 24}
        l${-dir * span * 0.25} -9l${dir * 3} 9l${-dir * span * 0.33} -16l${dir * 2} 10L0 ${j * 5.7 + 22}Z`,
            bark,
          );
        }),
    );
  });
  const eaves =
    path('M386 540L678 459L960 291V540Z', '#030c19') +
    path('M704 453L960 346V540L673 540Z', '#131c27') +
    path('M736 495L971 396V469L734 544Z', '#502f26') +
    stroke('M702 451L960 335M713 484L960 370', '#020714', 11) +
    stroke('M716 492L960 382', '#593627', 4) +
    sum(12, (j) => stroke(`M${731 + j * 21} ${487 - j * 9.5}v62`, '#201524', 1.5)) +
    // Under the eave, looking straight up past the school bell.
    at(
      716,
      412,
      path('M-48 52V-34H-35V49H25V-37H38V44Z', '#0b1726') +
        path('M-61 -23L-10 -84L66 -55L79 -20L57 -22L-5 -33Z', '#06111f') +
        path('M-53 -29L-10 -84L35 -34L-8 -39Z', '#162f40') +
        stroke('M-11 -85V-118', '#04111e', 4) +
        path('M-11 -117L-67 -109L-11 -98Z', '#8c303c') +
        path('M-14 -34H9L14 -11L22 1L-28 2L-18 -9Z', '#302331') +
        stroke('M-22 0L18 -1', '#7f5538', 3) +
        spot(-4, 6, 5, '#111b2b'),
    ) +
    path('M385 540L696 449L971 287L971 334L687 477L436 540Z', '#0c1c2b') +
    stroke('M408 536L695 451L960 296', '#759bb4', 3) +
    stroke('M441 539L683 465L960 316', '#263b4c', 4) +
    path('M810 487L916 443V543H810Z', '#040916') +
    path('M819 490L911 455V540H819Z', '#143148') +
    stroke('M862 473V545M810 527L914 488', '#221620', 6);
  return { sky, foreground: sea + pine + eaves };
}

async function crossing(t) {
  if (!stars) {
    const { sky, foreground } = silhouette();
    stars = await normal(svg(sky, width));
    roof = await normal(svg(foreground, width));
  }
  const x = 128 + t * 177,
    y = 282 - 35 * t - 12 * Math.sin(0.8 * t);
  const lamp = 1 - 0.985 * ease(1.12, 2, t) * ease(2.98, 2.15, t);
  const model = await transit(t, 896);
  const bearing = -5 - 3.15 * t;
  const afterglow =
    haze(-93, 11 - t * 5.5, 63, 12, '#5cdeff', 0.72) + haze(-96, 11 - t * 5.5, 30, 5, '#c0ffff', 0.82);
  const aircraft = at(
    x,
    y,
    swing(
      0,
      0,
      bearing,
      afterglow +
        jpg(model, -128, -48, 256, 96) +
        haze(0, 14, 144, 108, '#f6b459', 0.41 * lamp) +
        haze(0, 14, 66, 63, '#ffca68', 0.84 * lamp) +
        haze(0, 14, 156, 3.5, '#fffcde', 0.72 * lamp) +
        haze(0, 14, 21, 20, '#ffedd6', lamp) +
        sparkle(0, 14, 25 * lamp, '#fffddf') +
        spot(0, 14, 8 * lamp, '#fffef1', 6 * lamp),
    ),
  );
  return composite(stars, [
    drawing(aircraft),
    { input: roof, raw },
    drawing(haze(873, 533, 142, 101, '#ff991f', 0.1)),
  ]);
}
async function answer(f) {
  let plate;
  if (f < 24) plate = mix(await get(quay + '/0.png'), await get(quay + '/4.png'), ease(0, 23, f));
  else if (f < 54) plate = await get(quay + '/4.png');
  else if (f < 108) plate = await normal(quay + '/arrival/' + String(f - 54).padStart(3, '0') + '.png');
  else plate = await get(quay + '/5.png');
  const out = Buffer.from(plate);
  // A fractional, subpixel chop. Pin below the wall to avoid duplicate reflections.
  for (let y = Math.floor(320 * ratio); y < height; y++) {
    const v = y / ratio;
    const chop =
      0.39 * ratio * ease(319, 370, v) * Math.sin(0.166 * v - 0.09 * f) * Math.sin(0.67 * v + 0.033 * f);
    const alpha = Math.min(1, Math.abs(chop));
    for (let i = 4 * (y * width + 1); i < 4 * ((y + 1) * width - 1); i++) {
      out[i] = Math.round(plate[i] * (1 - alpha) + plate[i + Math.sign(chop) * 4] * alpha);
    }
  }
  if (f > 130) {
    const a = ease(149, 130, f);
    for (let i = 0; i < out.length; i += 4)
      for (let j = 0; j < 3; j++) out[i + j] = Math.round(out[i + j] * a + (1 - a) * [5, 10, 20][j]);
  }
  return out;
}

// Stationary tooth for the cel layers and sky. The island already has it.
const grain = new Int8Array(width * height);
const vignette = new Float32Array(width * height);
for (let i = 0, seed = 37; i < grain.length; i++) {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  grain[i] = Math.round(7 * ((seed & 255) / 255 + (seed >>> 24) / 255 - 1));
  const x = (i % width) / width - 0.5,
    y = Math.floor(i / width) / height - 0.5;
  vignette[i] = 1 - 0.98 * (x * x + y * y) ** 1.55;
}
async function frame(f) {
  const t = f / 30;
  if (t >= 10) return answer(f - 300);
  const data = await (t < 3 ? binding(t) : t < 6 ? ferry(t - 3) : crossing(t - 6));
  const pixels = new Uint8ClampedArray(data.buffer, data.byteOffset, data.length);
  for (let i = 0, j = 0; i < pixels.length; i += 4, j++) {
    const v = vignette[j];
    pixels[i] = pixels[i] * v + grain[j];
    pixels[i + 1] = pixels[i + 1] * v + grain[j];
    pixels[i + 2] = pixels[i + 2] * v + grain[j] + (1 - v) * 26;
  }
  return data;
}
if (mode === '--still') {
  for (const f of takes.map(Number)) {
    const pic = await frame(f);
    await sharp(pic, { raw })
      .resize(Math.min(960, width))
      .png()
      .toFile(root + '/check-' + f + '.png');
  }
} else {
  for (let f = 0; f < 450; f++) {
    const pic = await frame(f);
    if (!process.stdout.write(pic)) await once(process.stdout, 'drain');
    if (f % 15 === 0) console.error(f, new Date().toISOString());
  }
}
