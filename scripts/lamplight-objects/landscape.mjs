// All destination vistas painted in the same 800 by 350 frame.
// Seeded brush scatter is independent from the site's procedural gameplay seed.
import {
  ink,
  cream,
  gold,
  brass,
  snow,
  brown,
  mint,
  rep,
  g,
  at,
  spin,
  p,
  l,
  cut,
  r,
  disk,
  gleam,
  url,
  gradient,
  artboard,
} from './brush.mjs';

const ruby = '#d4464b',
  jade = '#41d6b7',
  marine = '#163357',
  night = '#080f27',
  sea = '#287b86';
const fade = (art, opacity) => g('translate(0)', art, opacity);
const flip = (art) => g('translate(800 0) scale(-1 1)', art);
const pair = (art) => art + flip(art);
const transform = (x, y, s, art) => g('translate(' + x + ' ' + y + ') scale(' + s + ')', art);
const color = (x, y, w, h, c, opacity = 1) => fade(disk(x, y, w, url(c), h), opacity);
const flare = (x, y, size, opacity = 1) => color(x, y, size, size, 'lamp', opacity);
const horizon = (y, colors) => gradient('sky', colors, false, 'x1="0" y1="0" x2="0" y2="' + y / 350 + '"');
const definitions =
  gradient('lamp', ['#ffffe5', '#ffbe57/.76', '#e25712/.29', '#e44a00/0'], true) +
  gradient('moon', ['#ffffff', '#8cfff1/.49', '#5896ff/.3', '#181556/0'], true) +
  gradient('purple', ['#fffaff', '#fac3ff/.56', '#bb6bff/.29', '#744cff/0'], true) +
  gradient('falloff', ['#060b23/0', '#060b23/0', '#060b23/.05', '#060b23/.18', '#060b23/.48'], true) +
  gradient('wood', ['#d27e43', '#845045', '#352138', '#271838']) +
  gradient('glass', ['#b8ffe0', '#50c7bb', '#227f87', '#163c61']);
function brush(seed) {
  let n = seed;
  const rand = (v = 1) => {
    n = (n * 16807) % 2147483647;
    return (n * v) / 2147483647;
  };
  const pick = (list) => list[Math.floor(rand(list.length))];
  const sky = (n = 140) =>
    r(0, 0, 800, 350, url('sky')) +
    rep(n, (i) => {
      const x = rand(800),
        y = rand(210);
      return i % 15 === 1
        ? gleam(x, y, rand(5) + 2.2)
        : fade(disk(x, y, rand(1.2) + 0.24, snow), 0.4 + rand(0.56));
    });
  const motes = (n, cs = [snow, cream, gold]) =>
    rep(n, (i) => {
      const x = rand(800),
        y = rand(350),
        s = rand(1.5) + 0.28,
        c = pick(cs);
      return i % 11 === 7 ? gleam(x, y, rand(4.7) + 1.7, c) : fade(disk(x, y, s, c), rand(0.75) + 0.19);
    });
  const ridge = (y, h, c, segments = 45) =>
    p(
      'M-5 350L' +
        rep(
          segments + 1,
          (i) => (i * 810) / segments - 5 + ',' + (y + Math.sin(i * 0.56) * h * 0.45 - rand(h)) + ' ',
        ) +
        'L805 350Z',
      c,
    );
  const foliage = (x, y, s, n, palette, angle = 0) =>
    transform(
      x,
      y,
      s,
      spin(
        angle,
        0,
        0,
        rep(n, () => {
          const a = rand(360),
            d = rand(30),
            k = rand(0.7) + 0.3;
          return spin(a, 0, 0, transform(0, -d, k, p('M0 6Q-10-6 0-19Q10-5 0 6', pick(palette))));
        }),
      ),
    );
  const ivy = (x, y, s, height, palette) =>
    transform(
      x,
      y,
      s,
      l('M0 0Q12 ' + height * 0.4 + ' -5 ' + height, '#132b36', 2) +
        rep(Math.floor(height / 9), (i) =>
          spin(
            (i % 2 ? -1 : 1) * (33 + rand(28)),
            1,
            9 * i + 4,
            transform(
              4 * Math.sin(i * 0.3),
              9 * i + 4,
              rand(0.52) + 0.65,
              p('M0 1Q-10-3-8 7Q-5 11-4 18Q11 9 0 1', pick(palette)),
            ),
          ),
        ),
    );
  const woods = (base, n, colors) =>
    rep(n, () => foliage(rand(800), base - rand(32), rand(0.86) + 0.2, 20, colors));
  const birds = (x, y, s) =>
    rep(5, (i) =>
      transform(
        x + i * 27 * s,
        y + rand(35),
        s * (rand(0.9) + 0.3),
        p('M-14-4Q-4-5 0 0Q4-7 13-8Q1-3 0 5Q-5-2-14-4Z', night),
      ),
    );
  return { rand, pick, sky, motes, ridge, foliage, ivy, woods, birds };
}
const pine = ['#081127', '#0c2233', '#162d3b', '#214856'];
const herb = ['#153b38', '#195a4a', '#31856a', '#2d6359', '#589454'];
const rust = ['#98452d', '#b3662a', '#e68839', '#673044', '#54223f'];
const moss = ['#143638', '#195350', '#20606b', '#38826b', '#448160'];
const rails = (x, y, n, span, h, base, trim) =>
  at(
    x,
    y,
    rep(n + 1, (i) =>
      at(i * span, 0, r(-3, 0, 6, h, base) + r(-1, 2, 1.1, h - 4, trim) + disk(0, 0, 3.4, trim)),
    ) +
      r(-4, -3, n * span + 8, 4, base) +
      r(-4, -5, n * span + 8, 1.9, trim) +
      r(-4, h - 3, n * span + 8, 6, base),
  );
function candle(x, y, s) {
  return transform(
    x,
    y,
    s,
    // A brass socket and sliver of shadow locate each flame on the tabletop.
    fade(disk(3, 25, 13, night, 2.2), 0.64) +
      disk(0, 23.4, 8.5, brown, 2.5, ink, 1) +
      r(-5, 0, 10, 23, '#ca7955', 2, brown, 0.8) +
      p('M-4 0H3V6Q0 3-1 9L-3 18H-4Z', '#fff6b0') +
      disk(0, 0, 5, '#fff0a4', 1.6) +
      r(-6.5, 20, 13, 3, brass, 0.5, brown, 1) +
      l('M-6 20H5', gold, 0.85) +
      flare(0, -8, 41, 0.52) +
      l('M0 0L-.7-5', brown, 0.92) +
      p('M0 -2C-7 -6 0 -12 1 -19Q9 -3 0 -2Z', '#ffad39') +
      p('M0 -2C-5 -4 -1 -10 1 -15Q6 -3 0 -2Z', snow),
  );
}
function lantern(x, y, s) {
  return transform(
    x,
    y,
    s,
    l('M0-1000V-36', night, 3.4) +
      l('M2-1000V-39', '#99543a', 1.2) +
      disk(0, -35, 6, 'none', 7, brass, 3) +
      cut('M-20-19L-5-32H5L20-19L14 17L0 27L-14 17Z', '#693638', 2.8) +
      p('M-16-20L-5-30H0L-5-20Z', gold) +
      l('M-13 18H13', gold, 1.45) +
      disk(0, 26, 2.9, gold, 3, ink, 1) +
      p('M-16-16H16L12 14H-12Z', '#ffb941') +
      p('M-5-16H5L4 15H-4Z', snow) +
      l('M-19-17H19M-13 16H13M-6-17L-5 15M6-17L5 15', brown, 3.2) +
      flare(0, 0, 64, 0.46) +
      gleam(0, 0, 8, snow),
  );
}
function shelves(b, x, y, w, rows, seed) {
  const { pick, rand } = b;
  const h = rows * 44;
  const covers = [
    '#9e4035',
    '#633943',
    '#184c53',
    '#275564',
    '#213753',
    '#863531',
    '#cd7641',
    '#622d37',
    '#7b524d',
    '#3e4664',
  ];
  const spine = () =>
    rep(rows, (j) => {
      let line = '',
        offset = 10;
      while (offset < w - 16) {
        const size = Math.min(w - offset - 9, 6 + rand(8)),
          height = rand(11) + 27;
        line += at(
          offset,
          42 + 44 * j - height,
          r(0, 0, size, height, pick(covers), 0.8, night, 0.8) +
            r(1, 0, 1.25, height, '#ffdf854d') +
            r(1, 3, size - 2, 1.3, '#eaab6d') +
            r(1, height - 6, size - 2, 1.1, '#e59161') +
            (rand() > 0.43
              ? r(2, height * 0.23, size - 4, 6, pick(['#ce8e54', '#411937', '#efbb68']), 0.8)
              : ''),
        );
        offset += size + rand(1.8);
      }
      return line + r(0, 42 + 44 * j, w, 5, brown) + r(1, 42 + 44 * j, w - 2, 1.6, '#bd6638');
    });
  return g(
    'matrix(1 ' + seed + ' 0 1 ' + x + ' ' + y + ')',
    r(0, 0, w, h + 12, '#201027', 4, night, 4) +
      spine() +
      rep(2, (i) =>
        at(
          i * (w - 9),
          0,
          r(0, 0, 10, h + 10, '#3c1b28') +
            r(7, 1, 3, h + 9, '#c16940') +
            rep(3, (j) => r(-2, j * h * 0.5, 13, 5, brass, 1)),
        ),
      ) +
      r(-5, -5, w + 10, 12, url('wood'), 1.5, night, 2.3) +
      l('M-6-4H' + (w + 5), '#ffb56e', 1.5),
  );
}
function sepiaPage(x, y, angle, s) {
  return transform(
    x,
    y,
    s,
    spin(
      angle,
      0,
      0,
      cut('M-22-8Q0-21 23-8Q0 5 3 17Q-8 9-30 13Z', '#f7d995', 1.3) +
        p('M-22-8Q0-21 23-8L11 0Q1-12-22-8Z', cream) +
        l('M-17-5Q1-10 10-2M-19 0Q-5-3 6 1M-21 5Q-7 3 3 6', '#ab4f32', 1.5),
    ),
  );
}
function masonry(outline, dark, edge, thickness = 8) {
  return l(outline, ink, thickness + 4) + l(outline, dark, thickness) + at(-1.3, 2, l(outline, edge, 1.5));
}
function rubble(x, y, w, h, seed, stone, lit) {
  const { rand } = brush(seed);
  return at(
    x,
    y,
    fade(disk(0, 4, w * 0.55, night, h * 0.66), 0.78) +
      rep(21, (i) => {
        const x = rand(w) - w * 0.5,
          y = rand(h) - h * 0.5;
        const scale = (0.13 + rand(0.65)) * (1 - Math.abs(x / w) * 0.76);
        return transform(
          x,
          y,
          scale,
          spin(
            rand(70) - 29,
            0,
            0,
            cut('M-22 4L-15-8L7-11L19-5L24 3L2 13L-13 11Z', stone, 3) +
              p('M-21 4L-15-8L7-11L18-6L-6 6Z', lit) +
              l('M-6 6L-6 11', ink, 1.6),
          ),
        );
      }),
  );
}
function fracture(path, shade = night, highlight = '#fff5c5') {
  return fade(at(1, 1.35, l(path, highlight, 1.35)), 0.63) + l(path, shade, 2.1);
}
function snappedBeam(x, y, angle, length, thickness = 13) {
  return at(
    x,
    y,
    spin(
      angle,
      0,
      0,
      g(
        'scale(' + length / 100 + ' ' + thickness / 13 + ')',
        cut('M0 0H91L94 2L100 2L88 7L98 8L90 9L94 13H0Z', brown, 1.7) +
          p('M0 1H91L96 2L85 5H0Z', '#c77b51') +
          l('M7 9L68 8M75 8L85 7', night, 1.2) +
          r(13, 0, 6, 13, ink) +
          disk(16, 5, 1.9, brass),
      ),
    ),
  );
}

export {
  ruby,
  jade,
  marine,
  night,
  sea,
  fade,
  flip,
  pair,
  transform,
  color,
  flare,
  horizon,
  definitions,
  brush,
  pine,
  herb,
  rust,
  moss,
  rails,
  candle,
  lantern,
  shelves,
  sepiaPage,
  masonry,
  rubble,
  fracture,
  snappedBeam,
};
