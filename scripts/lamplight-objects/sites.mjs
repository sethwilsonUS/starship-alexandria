// Four destination vistas painted in the same 800 by 350 frame.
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

function scriptorium() {
  const b = brush(12651),
    { sky, ridge, birds, ivy, foliage, motes } = b;
  const defs =
    horizon(225, ['#27336a', '#4b6097', '#87aace', '#e7cef3', '#ffd395']) +
    gradient('storm', ['#19294e', '#3a5593', '#a1d7ed', '#384564']) +
    gradient('rainshaft', ['#a4e3ff/.48', '#3274a7/.08']) +
    gradient('floor', ['#df8f54', '#9b5238', '#402135']) +
    gradient('lightshaft', ['#fffbd9/.6', '#fff2a2/0']);
  const dusk =
    sky() +
    color(389, 151, 167, 167, 'lamp', 0.55) +
    disk(390, 139, 29, '#fffdea') +
    ridge(194, 47, '#765583') +
    ridge(208, 33, '#3f4373') +
    birds(307, 71, 0.94);
  const ruins = pair(
    cut('M0 0H194L200 20L236 17L230 38L259 31L245 82L295 69L287 94L327 111V204H0Z', '#544263', 1.5) +
      l('M12 115L218 101L249 99L279 75L317 102L334 103', '#ba8581', 6) +
      rep(3, (i) =>
        at(
          184 + i * 48,
          105,
          cut('M0 86V24Q0 6 16-2Q32 6 32 24V86Z', marine, 1.8) +
            p('M2 87V23Q2 8 15 1V87Z', '#a47480') +
            l('M14 3V87', '#554467', 3) +
            r(-8, -4, 7, 102, '#9c7377'),
        ),
      ) +
      at(299, 98, r(0, 0, 8, 108, '#c98273') + r(1, 0, 2, 107, gold)) +
      foliage(256, 117, 0.6, 17, herb) +
      ivy(270, 105, 0.6, 110, herb),
  );
  const arch = pair(
    p('M0 0H400V37Q334 48 334 137V221H0Z', '#17223f') +
      l('M328 180V118Q325 57 400 27', '#70536a', 22) +
      l('M332 205V118Q332 53 400 33', '#e7a075', 5) +
      at(
        332,
        0,
        r(-15, 110, 28, 112, '#633650') +
          r(-8, 115, 13, 110, '#926768') +
          r(4, 112, 6, 112, gold) +
          rep(3, (i) =>
            at(0, i * 46, r(-19, 107, 38, 9, '#422d44', 1, ink, 2) + l('M-18 108H18', '#d98e54', 2)),
          ),
      ) +
      l('M400 39Q374 61 374 90V200M400 91Q388 93 374 111M374 111Q367 82 342 77M400 134H343', '#6a4257', 4.9),
  );
  const rear = () =>
    shelves(b, 125, 27, 160, 5, 0.16) +
    at(308, 0, r(-12, 0, 25, 221, '#39263c') + r(2, 0, 8, 221, '#864546') + l('M12 14V211', brass, 2)) +
    rep(6, (i) => ivy(187 + 28 * i, -3, 0.7, 37 + 60 * b.rand(), moss)) +
    rails(280, 180, 8, 15, 30, ink, brass);
  const windows =
    arch +
    cut('M391 26L400 21L409 26L405 40H395Z', brass, 1.4) +
    l('M400 40V207', '#663d52', 4.2) +
    disk(400, 82, 11, '#9c5262', 11, '#663d52', 2) +
    gleam(400, 82, 9, cream) +
    rear() +
    flip(rear());
  const paving =
    r(0, 209, 800, 160, url('floor')) +
    rep(4, (i) => r(0, 211 + Math.pow(1.85, i) * 6, 800, i + 1, '#27183188')) +
    rep(9, (i) => l('M' + (337 + i * 16) + ' 210L' + (-240 + i * 160) + ' 350', '#190c2999', 2)) +
    p('M370 208H432L543 350H268Z', '#6c2335') +
    p('M374 211H430L494 350H325Z', '#b6402d') +
    l('M369 209L306 350M431 209L512 350', gold, 1.7);
  const bay = () =>
    shelves(b, -44, 35, 211, 7, 0.16) +
    shelves(b, 178, 119, 92, 3, 0.28) +
    r(156, 0, 17, 309, '#2b1a2e') +
    r(171, 0, 5, 305, '#824a32') +
    rep(5, (i) => at(149, i * 65 + 12, r(0, 0, 32, 8, '#43252e', 2, ink, 2) + l('M2 1H31', brass, 2)));
  const ladder =
    l('M93 73L154 315M127 70L191 308', night, 12) +
    l('M94 71L154 315M128 68L191 308', brass, 3) +
    rep(7, (i) =>
      at(99 + i * 7.8, 95 + i * 31, l('M0 0L35-2', '#372235', 8) + l('M0-2L35-4', '#ac5c33', 2)),
    ) +
    disk(93, 73, 5, gold, 5, brown, 1.7) +
    disk(127, 70, 5, gold, 5, brown, 1.7);
  const fringe = () =>
    foliage(109, 8, 1.3, 40, moss) +
    rep(4, (i) => ivy(67 + i * 23, -16, 1.2, b.rand(76) + 22, herb)) +
    foliage(77, 275, 1.7, 55, pine) +
    foliage(179, 288, 0.75, 22, herb);
  const library =
    bay() +
    flip(bay()) +
    spin(-38, 130, 199, ladder) +
    // The right rail carries a library pennant instead of a second ladder.
    cut('M608 86H650L651 154L628 171L608 154Z', '#1d4150', 2.4) +
    l('M613 92V151L628 163L646 151V92', gold, 1.9) +
    l('M629 46V84', brown, 3.2) +
    disk(629, 47, 4, gold, 4, brown, 1.4) +
    l('M604 86H654', brown, 6) +
    l('M604 84H654', gold, 2.2) +
    disk(629, 125, 12, 'none', 12, gold, 1) +
    gleam(629, 125, 18, gold) +
    fringe() +
    flip(fringe()) +
    lantern(211, 80, 0.87);
  const light =
    fade(p('M345 86L413 41L548 326H365Z', url('lightshaft')), 0.45) +
    p('M417 47L428 57L534 283L508 293Z', url('lightshaft')) +
    color(395, 203, 137, 137, 'lamp', 0.36);
  const lectern =
    cut('M0 277L143 251L603 263L802 317V353H0Z', url('wood'), 3) +
    p('M0 319L800 340V352H0Z', '#4b2131') +
    cut(
      'M205 306L276 255Q351 245 410 266Q460 249 525 255L615 320Q457 308 401 329Q338 303 205 306Z',
      brown,
      4,
    ) +
    cut(
      'M215 301L280 250Q363 245 406 265Q470 250 529 252L596 311Q465 298 405 324Q358 300 215 301Z',
      '#daa064',
    ) +
    cut(
      'M229 293L285 244Q353 238 406 262Q455 237 524 247L581 302Q449 284 406 317Q356 286 229 293Z',
      cream,
      1.5,
    ) +
    p('M233 291L291 245Q344 240 404 263L403 310Q340 281 233 291Z', snow) +
    rep(6, (i) =>
      at(
        0,
        252 + i * 6,
        l(
          'M' + (i < 4 ? 333 : 298 - i * 6) + ' 0Q354-3 384 10M425 9Q457-2 ' + (504 + i * 7) + ' 1',
          '#a45b36',
          1.45,
        ),
      ),
    ) +
    cut('M295 249Q317 247 328 251L321 272L278 271Z', '#a02d2c', 1.2) +
    l('M312 251L290 267M312 251L314 267M299 261H314', gold, 3) +
    gleam(286, 257, 4, cream) +
    p('M400 261L409 261L412 339L405 334L397 341Z', ruby) +
    at(
      177,
      265,
      cut('M-27 21L-22 2L-8-4V-14H11V-4L22 2L27 21L12 30H-15Z', ink) +
        l('M-8-9H10M-20 4L-24 14M-14 24H17', brass, 3) +
        spin(
          -17,
          0,
          0,
          cut('M0-10Q-4-88 55-128Q47-85 32-76L38-76Q34-45 7-40L1-9Z', cream, 2) +
            l('M-2-6Q10-68 43-111', brass, 2.1),
        ),
    ) +
    candle(606, 246, 1.87) +
    candle(643, 223, 2.8) +
    candle(678, 269, 1.6) +
    flare(627, 221, 99, 0.13);
  const leaves =
    sepiaPage(506, 123, 22, 0.78) +
    sepiaPage(488, 164, 17, 0.42) +
    color(398, 251, 147, 68, 'lamp', 0.42) +
    gleam(402, 245, 22, snow) +
    gleam(372, 221, 9, snow) +
    gleam(429, 229, 7, cream);
  const ivyFrame = () => foliage(8, 327, 2.1, 65, pine) + foliage(84, 340, 0.92, 26, moss);
  const fore = ivyFrame() + flip(ivyFrame()) + lantern(752, 118, 1.46);
  // A gap above the western stacks. The lectern is still dry under the arch.
  const cutline =
    'M-5 199L32 201L29 180L76 183L72 150L114 142L100 131L135 113L119 87L157 80L152 63L182 61L174 20L201 19L199-13';
  const breachSky =
    p(cutline + 'H-12Z', url('storm')) +
    disk(61, 55, 57, url('moon'), 48) +
    cut(
      'M-4 173L22 133L34 133V95H40V77L47 100H55V89H61V115H75L93 145L95 146V94L104 102L115 121L96 139L74 165L-4 184Z',
      '#505b82',
      1.8,
    ) +
    p('M-5 142L54 156L69 131L77 147L104 145L67 150L69 184L28 181L21 198H-4Z', '#283351') +
    snappedBeam(-19, 29, 18, 102, 17) +
    snappedBeam(101, -15, 62, 61, 10);
  const { rand } = brush(311);
  const rain = rep(60, () => {
    const x = rand(174) + 11,
      y = rand(192);
    return fade(at(x, y, l('M0 0l-7 17', '#c1ebff', rand(1.1) + 0.5)), 0.26 + rand(0.45));
  });
  const wreck =
    masonry(cutline, '#4c2533', '#d58c67', 6) +
    snappedBeam(193, -9, 132, 86, 13) +
    snappedBeam(146, 69, 161, 66, 10) +
    snappedBeam(-8, 140, 17, 85, 13) +
    snappedBeam(95, 96, 113, 84, 7) +
    ivy(168, 59, 0.84, 119, herb) +
    ivy(171, 71, 0.66, 98, moss) +
    ivy(62, 174, 0.71, 62, herb) +
    at(
      17,
      183,
      spin(
        -9,
        0,
        0,
        r(-16, -3, 51, 11, ink, 2) +
          r(-13, -1, 45, 5, '#e2c58d') +
          cut('M0-3L-6-37H5L13-4Z', '#893c46', 2) +
          l('M0-27L7-29', gold, 2),
      ),
    ) +
    fracture('M197 16L226 44L217 62L235 85L230 103M225 44L253 38') +
    fracture('M520 14L504 54L509 72L486 96') +
    rubble(103, 239, 189, 14, 2911, '#352236', '#796580') +
    snappedBeam(-10, 227, -19, 122, 13) +
    ivy(530, 40, 1.1, 86, herb) +
    ivy(534, 44, 0.66, 150, moss) +
    foliage(744, 238, 1.47, 62, moss);
  const remains =
    ruins +
    windows +
    paving +
    library +
    breachSky +
    wreck +
    fade(rain, 0.76) +
    fade(p('M4-4H140L61 248H0Z', url('rainshaft')), 0.47) +
    fade(disk(93, 249, 79, '#9ddaec', 8), 0.34) +
    l('M18 249H88M97 245H135M131 250H159', '#9cdff4', 1.4);
  const brokenBook = at(
    134,
    282,
    spin(
      -19,
      0,
      0,
      cut('M-52 4L-37-13L26-10L22 7Z', '#7a3842', 2) +
        r(-48, 6, 70, 8, cream, 2, brown, 1.4) +
        l('M-48 16H23', brown, 4) +
        p('M-42 8L5 9L-39 12Z', '#c79658') +
        l('M-46 0H21M-17-11L-20 4', gold, 1.4),
    ),
  );
  const wornDesk =
    fracture('M10 276L85 298L69 304L153 324M69 304L54 338', '#24142a', '#ad6637') +
    rubble(76, 311, 125, 9, 1946, '#362033', '#884a41') +
    brokenBook +
    fracture('M717 350L687 335L713 329L673 313', '#24142a', '#ad6637') +
    p('M274 251L261 279L239 282L232 273L222 287L212 278L226 255Z', cream, ink, 1.2) +
    l('M229 262L252 270M225 266L249 275', brass, 1.3);
  return [defs, dusk + remains + light + lectern + wornDesk + leaves + fore + motes(120)];
}
export const vistas = { scriptorium, cathedral, university, gardens };
export function siteArt(id) {
  const [defs, art] = vistas[id]();
  return artboard(800, 350, definitions + defs, art + r(0, 0, 800, 350, url('falloff')));
}

function lancet(x, y, s, glass) {
  return transform(
    x,
    y,
    s,
    p('M-22 124V25Q-22 3 0-10Q22 3 22 25V124Z', glass, night, 6) +
      l('M-20 123V25Q-20 3 0-8Q20 3 20 25V123Z', '#9993c5', 1.7) +
      l('M0 123V-9M-22 43L0 19L22 43M-22 77L0 99L22 77', marine, 3) +
      disk(0, 56, 10, cream, 10, marine, 3) +
      gleam(0, 56, 9, '#ffad84'),
  );
}
function rose(x, y, s) {
  return transform(
    x,
    y,
    s,
    disk(0, 0, 78, '#26234a', 78, '#ab91c0', 4) +
      disk(0, 0, 72, '#471c64', 72, '#0b1641', 4) +
      rep(12, (i) =>
        spin(
          i * 30,
          0,
          0,
          p('M0-71L18-66L15-43L0-39L-15-43L-18-66Z', i % 2 ? '#f776ba' : '#6aaafa', night, 1.7) +
            p('M0-70L10-63L6-50H-6L-10-63Z', i % 2 ? '#ffa689' : '#75f6ee', ink, 1.6) +
            disk(0, -62, 4, snow, 4, '#4c3277', 1.5) +
            p('M0-10Q-27-30 0-55Q27-30 0-10Z', i % 2 ? '#c8a7ff' : '#fc8bd2', night, 3) +
            p('M0-15Q-16-32 0-48Q16-32 0-15Z', i % 2 ? '#91e2ff' : '#ffd0a0', cream, 1.2) +
            p('M0-23L-4-33L0-43L4-33Z', i % 2 ? '#6757e3' : '#db469f') +
            disk(0, -78, 2.4, gold),
        ),
      ) +
      disk(0, 0, 20, '#514890', 20, night, 2.2) +
      rep(8, (i) => spin(i * 45, 0, 0, p('M0 1L-5-8L0-21L5-8Z', i % 2 ? cream : '#ff8dd0', ink, 1))) +
      disk(0, 0, 9, snow, 9, '#ff9c47', 2) +
      color(0, 0, 72, 72, 'purple', 0.42) +
      gleam(0, 0, 18),
  );
}
function pillar(x, y, scale, h) {
  return transform(
    x,
    y,
    scale,
    r(-27, -h, 54, h, '#202141') +
      rep(4, (i) =>
        at(
          -27 + 13 * i,
          0,
          r(0, -h, 11, h, i > 1 ? '#4b4a76' : '#303056') +
            r(8, -h, 2.5, h, i === 3 ? '#da92ae' : '#63648a') +
            rep(5, (j) => l('M1-' + (15 + 53 * j) + 'H10', ink, 1)),
        ),
      ) +
      rep(2, (i) =>
        at(
          0,
          -12 - i * 124,
          cut('M-35-5L-29-13H27L36-6V4H-35Z', '#53527e', 2) +
            l('M-34-6H33', '#8380a7', 3) +
            l('M-30 0H33', '#282647', 4),
        ),
      ) +
      cut('M-39-2L-30-10H30L39-2V8H-39Z', '#39345c', 2) +
      l('M-36-2H37', '#7b6688', 2.3),
  );
}
function cathedral() {
  const b = brush(731),
    { sky, ridge, ivy, foliage, motes, rand } = b;
  const defs =
    horizon(205, ['#151653', '#6749ad', '#eb88bc', '#ffd69a']) +
    gradient('pavement', ['#6b679f', '#383968', '#101739']) +
    gradient('stained', ['#fffafe', '#c1ebff', '#a897ea', '#6c4b9b']) +
    gradient('veil', ['#ffe4ff/.26', '#cca2ff/.08']);
  const distant =
    sky() +
    ridge(226, 64, '#674c89') +
    ridge(249, 68, '#454569') +
    rep(8, (i) => lancet(260 + 40 * i, 120, 0.85, url('stained')));
  const apse = pair(
    cut(
      'M0 247V0H166L195 22L226 17L240 35L251 30L256 54L268 58V32L285 27L292 57L297 59L306 20L342 29L351 18V4H363L376-10H411V177H311V239Z',
      '#374168',
      2.5,
    ) +
      cut('M300 118Q318 11 400-7L400 18Q312 47 320 145Z', '#574576', 4) +
      l('M400-6Q281 33 298 166', '#b183ae', 2.5) +
      rep(3, (i) => lancet(207 + 39 * i, 132 - i * 12, 0.9, url('stained'))) +
      l('M183 139Q248 57 302 98', '#272c58', 17) +
      l('M182 132Q245 48 302 92', '#9c718e', 4) +
      pillar(310, 245, 0.56, 440) +
      pillar(193, 252, 0.78, 382),
  );
  const glass =
    rose(400, 91, 0.95) +
    color(400, 94, 180, 167, 'purple', 0.1) +
    color(399, 192, 190, 130, 'moon', 0.32) +
    pair(
      rails(240, 202, 10, 16, 26, ink, '#9084ba') +
        r(318, 163, 82, 8, ink) +
        r(316, 161, 84, 3, '#8b7896') +
        rep(3, (i) => lancet(333 + 26.4 * i, 177, 0.49, url('stained'))),
    );
  const ground =
    r(0, 227, 800, 140, url('pavement')) +
    rep(11, (i) => l('M' + (304 + i * 18) + ' 227L' + (-151 + i * 110) + ' 350', '#13152f', 2)) +
    rep(7, (i) => l('M0 ' + (224 + i * i * 3.3) + 'H800', '#11112f', 2)) +
    p('M350 228H450L558 350H242Z', '#512b63') +
    l('M355 228L258 350M445 228L542 350', '#d99583', 3) +
    color(400, 299, 177, 38, 'purple', 0.43) +
    g('translate(400 304) scale(1 -.32)', fade(rose(0, 0, 1.4), 0.45)) +
    pair(
      rep(5, (i) =>
        at(
          250 - i * 24,
          227 + i * 6,
          cut('M0 6L24 0H' + (153 + i * 24) + 'V8H0Z', '#5b5887', 1) +
            l('M4 5H' + (153 + i * 24), '#aea0ca', 2.2),
        ),
      ),
    ) +
    cut('M349 226V213H361V205H438V213H451V226Z', '#4a4869', 1.5) +
    l('M350 214H449M362 206H437M360 222H438', '#e3ad87', 1.4) +
    disk(400, 215, 8, marine, 8, brass, 1.4) +
    gleam(400, 215, 7, gold) +
    rep(5, (i) => candle(369 + 15 * i, 195 - Math.abs(i - 2) * 4, 0.42 + Math.abs(i - 2) * 0.16));
  const arcade = (left) =>
    cut('M0 0H359Q212 74 204 163H232Q247 66 382 0Z', '#232647', 3) +
    l('M233 143Q272 35 383-2', '#856e95', 4) +
    l('M209 137Q230 54 335 0', '#514b78', 7) +
    p('M0 243V0H223V242Z', '#121933') +
    rep(3, (i) => lancet(17 + i * 60, 63 + i * 9, 1.2, url('stained'))) +
    pillar(223, 259, 0.84, 338) +
    pillar(112, 292, 1.15, 308) +
    lantern(170, 117, 0.76) +
    rep(3, (i) => ivy(198 - i * 23, -16, 0.7, rand(127), moss)) +
    rep(4, (i) =>
      transform(
        273 - 43 * i,
        249 + i * 19,
        1 + i * 0.28,
        cut('M0 0L67 1L62 8H57V23H44L42 10H0Z', '#261c32', 2) +
          l('M0 0H66', '#855a6b', 2) +
          l('M0 4H63', '#663557', 2),
      ),
    ) +
    foliage(191, 258, 0.7, 24, moss) +
    (left
      ? candle(242, 247, 0.93) + candle(217, 264, 1.05) + candle(264, 249, 0.81)
      : candle(235, 259, 1.28)) +
    cut('M0 0H112L74 32L62 218L121 318H0Z', '#0d1026', 2) +
    rep(9, (i) => ivy(5 + i * 12, -10, 1.4, rand(100), moss)) +
    foliage(49, 328, 1.9, 43, pine) +
    lantern(65, 106, 1.72);
  const nave = arcade(true) + flip(arcade(false));
  const collapse =
    ivy(503, -10, 0.82, 129, moss) +
    ivy(518, -5, 0.8, 112, moss) +
    ivy(534, -4, 0.79, 69, moss) +
    ivy(246, -9, 0.63, 94, moss) +
    cut('M640 316L704 245L729 272L717 318L670 340L584 323Z', '#322e51', 3) +
    cut('M640 316L704 245L713 260L683 310L671 300L653 318Z', '#735478', 2) +
    rep(11, (i) =>
      transform(
        553 + rand(156),
        315 + rand(43),
        0.31 + rand(0.6),
        spin(
          rand(40) - 20,
          0,
          0,
          cut('M-41 0L-15-29L24-20L40 6L4 18Z', '#383153', 2) + p('M-41 0L-15-29L24-20L4-2Z', '#765683'),
        ),
      ),
    ) +
    rep(4, (i) => foliage(672 + i * 21, 319 + rand(33), 1.13, 42, moss)) +
    foliage(571, 331, 0.88, 25, moss) +
    // Glass fragments lie flat on the aisle and catch the rose's reflected light.
    rep(13, (i) => {
      const y = 302 + rand(41);
      return at(
        491 + (y - 302) * 1.1 + rand(49),
        y,
        spin(
          rand(43) - 24,
          0,
          0,
          cut('M-5-1L4-1L1 2L-7 2Z', b.pick([mint, '#ff7fb2', '#ffe066', '#8c96ec']), 0.85),
        ),
      );
    }) +
    gleam(512, 313, 5, snow) +
    gleam(559, 332, 4, cream);
  const dust =
    p('M346 95L445 62L513 327L360 347Z', url('veil')) +
    p('M285 95L303 96L386 303L364 311Z', url('veil')) +
    color(384, 126, 125, 189, 'purple', 0.06) +
    motes(172, [cream, '#d7d5ff', '#ffadd2']);
  // The western aisle is open to dusk. A section of the high vault rests on the pews.
  const opening =
    'M470-5L477 18L506 29L500 51L521 69L533 57L550 74L572 71L583 98L566 121L584 127L590 145L620 158L617 204L663 202L666 183L715 192L686 165L695 143L683 112L696 99L670 63L679 28L649 26L663-9';
  const ruin =
    p(opening + 'Z', url('apse-sky')) +
    p(
      'M572 73L576 51L581 80V92H587L590 72L599 106V133H631V105L645 80L660 100V130L673 118L683 157L684 176L620 177L610 151L585 132L579 110Z',
      '#594a79',
    ) +
    l('M576 54V42M646 82V65', '#51406a', 2.4) +
    cut('M612 172L614 139L631 138L641 101L645 139L677 134L684 185L619 200Z', '#353358', 2) +
    r(646, 145, 4, 11, '#965e66') +
    r(655, 143, 4, 11, '#965e66') +
    masonry(opening, '#514670', '#d19ab0', 7) +
    fracture(
      'M495 22L476 28L465 13L454 25M560 74L553 88L567 111M682 120L705 132L699 152',
      '#120f29',
      '#967ba3',
    ) +
    l('M613 204L616 168L659 171V201Z', ink, 6) +
    r(615, 169, 51, 32, '#383658', 1, ink, 2) +
    l('M619 171H664M621 177V198M658 177V198', '#8375a6', 2.5) +
    at(
      667,
      209,
      spin(
        39,
        0,
        0,
        cut('M-26-9L-12-19L0-9L13-17L27-11V142H-26Z', '#3b385d', 3) +
          p('M-25-9L-13-19V137H-25Z', '#756396') +
          l('M-11-15V135M1-9V137M15-10V140M-22 58H22', ink, 2.6) +
          r(-35, 110, 69, 13, '#615682', 2, ink, 2.5) +
          l('M-32 113H29', '#be8aab', 2.5),
      ),
    ) +
    rubble(645, 315, 233, 38, 719, '#3a385d', '#766994') +
    rubble(570, 303, 62, 13, 713, '#383352', '#866b93') +
    ivy(522, 64, 0.71, 128, moss) +
    ivy(543, 65, 0.83, 135, moss) +
    ivy(694, 111, 0.9, 117, herb) +
    ivy(675, 43, 0.78, 73, moss) +
    fracture('M691 183L705 213L687 223L710 240M705 213L718 184', '#17122d', '#81759c');
  // A few lead cames still cross the missing glass.
  const missing =
    'M345 45L359 52L354 62L374 64L386 81L375 91L367 91L358 108L342 105L333 132L323 112L334 99L332 84L319 68L334 71Z';
  const glassLoss =
    cut(missing, '#151635', 2.7) +
    p('M328 79L342 75L354 62L375 65L369 86L346 99L332 122L330 115Z', '#212456') +
    l('M331 69L346 76L354 62M346 76L356 88L377 91M354 88L340 100L328 98', '#080f2d', 2.5) +
    l('M343 47L358 53L355 61M337 107L357 110L370 91M343 65L332 73', mint, 1.35) +
    gleam(344, 82, 3.6, cream) +
    gleam(360, 70, 2.2, snow) +
    fracture('M334 128L326 143L331 153L316 172L331 182M330 151L357 145', '#140f2d', '#cfa0d8') +
    // Reflected gap lies on the same side, inverted vertically.
    fade(g('translate(400 304) scale(1.47 -.473) translate(-400 -91)', p(missing, night)), 0.42) +
    rubble(239, 335, 128, 14, 255, '#31253e', '#80617e') +
    rep(15, () =>
      at(
        225 + rand(104),
        307 + rand(33),
        spin(rand(43) - 21, 0, 0, cut('M-6-1L4-2L5 1L-3 3Z', b.pick([mint, '#ffd194', '#dc83c5']), 0.8)),
      ),
    ) +
    snappedBeam(147, 329, -21, 95, 14);
  return [
    defs + gradient('apse-sky', ['#111e4e', '#586bab', '#d390b2', '#e8c99c']),
    distant + apse + glass + ground + nave + collapse + ruin + glassLoss + dust,
  ];
}

function campusWing(x, y, s) {
  const roof = '#344362',
    brick = '#913e43',
    shadow = '#342138';
  return transform(
    x,
    y,
    s,
    cut('M-9-4H-68V-35H-55V-52H-48V-35H-35V-55H-22V-37H0Z', shadow, 2) +
      cut('M-28 0L14-53H246L283 0Z', roof, 3) +
      p('M14-53H246L261-29H4Z', '#595774') +
      l('M14-53H246M-20-5H276', gold, 3) +
      cut('M-23 1H270V139H-23Z', brick, 2) +
      r(-16, 9, 282, 7, shadow) +
      rep(6, (i) =>
        at(
          6 + i * 45,
          0,
          cut('M-11-10V-25L0-39L11-25V-10Z', '#63404a') +
            p('M-5-15V-24L0-30L5-24V-15Z', i % 2 ? gold : marine) +
            l('M-13-24L0-39L13-24', cream, 1.6) +
            cut('M-12 57V32Q-12 21 0 21Q12 21 12 32V57Z', i % 3 ? gold : marine, 2.1) +
            p('M-10 33Q-10 22 0 23Q10 22 10 33Z', '#df6c40') +
            l('M0 24V58M-12 33H12M-12 47H12', shadow, 2) +
            cut('M-17 138V92Q-17 73 0 73Q17 73 17 92V138Z', shadow, 2) +
            l('M-17 132V92Q-17 73 0 73Q17 73 17 92V132', '#ed9254', 2) +
            r(-24, -3, 6, 140, '#ab5444') +
            r(-20, -3, 2, 140, '#e17b4d') +
            (i % 3 ? flare(0, 33, 39, 0.4) : ''),
        ),
      ) +
      rails(-25, 2, 26, 11, 6, shadow, '#df784c') +
      r(-21, 61, 290, 9, shadow) +
      r(-21, 61, 290, 3, '#f89b56') +
      rep(3, (i) =>
        at(28 + i * 90, 65, cut('M-10 0H10V42L0 55L-10 42Z', '#61377b') + gleam(0, 21, 10, gold)),
      ) +
      r(-25, 128, 299, 9, '#542d38') +
      r(-25, 128, 299, 3, '#cf925f'),
  );
}
function observatory() {
  const dark = '#281f37',
    copper = '#155362',
    light = '#ffd78b';
  return at(
    451,
    156,
    cut('M-87 105V0H86V105Z', '#944b42', 3) +
      r(-82, 8, 168, 8, '#663247') +
      rep(7, (i) =>
        at(
          -66 + 22 * i,
          0,
          cut('M-6 50V28Q0 16 6 28V50Z', i % 3 ? gold : '#59304d', 2) +
            l('M0 26V50M-6 32H6', brown, 1.8) +
            r(-13, 4, 4, 57, '#ee8651') +
            r(8, 4, 2, 55, '#5a2b36') +
            r(-7, 49, 14, 3, cream),
        ),
      ) +
      cut('M-85 1Q-80-81 0-84Q79-81 85 1Z', url('patina'), 3) +
      rep(7, (i) => l('M0-84 Q' + (i - 3) * 22 + '-76 ' + (i - 3) * 24 + ' 1', i > 2 ? copper : light, 2.4)) +
      l('M-83-19Q0-30 83-19M-71-48Q0-60 71-48', copper, 3) +
      cut('M0-82Q24-65 16 0H74Q66-73 0-82Z', night, 1.9) +
      l('M4-78Q25-56 16-6M16-76Q61-61 72-4', '#62bcc4', 2.3) +
      // The rotating fork is anchored in the drum behind the balustrade.
      cut('M26-5L40-13L46-41H57L65-11L72-5Z', '#5b3544', 2.4) +
      l('M42-13L48-40M35-9H63', light, 2.35) +
      cut('M-11-77V-92H11V-77Z', dark, 2) +
      r(-16, -97, 32, 6, '#d58445', 2, ink, 2) +
      l('M0-96V-129', dark, 3) +
      disk(0, -127, 5, gold, 5, ink, 2) +
      p('M0-118Q19-122 34-115L23-111L29-105Q13-108 0-104Z', ruby) +
      spin(
        -29,
        51,
        -38,
        at(
          51,
          -38,
          cut('M-21-8L26-11H56L112-18V18L56 12L-21 8Z', url('metal'), 3) +
            r(-28, -12, 10, 24, dark, 1, ink, 2) +
            r(-33, -5, 7, 10, brass, 1, ink, 1.5) +
            rep(3, (i) => r(9 + i * 38, -13 - 3 * i, 7, 26 + 6 * i, brass, 2, ink, 2)) +
            r(104, -20, 15, 40, dark, 2, ink, 2) +
            r(115, -22, 7, 44, '#eda355', 2, ink, 2) +
            disk(122, 0, 5, mint, 20, ink, 2) +
            l('M122-14V-4', snow, 2.35) +
            l('M-11-5L104-12', snow, 2) +
            gleam(122, -15, 11),
        ),
      ) +
      cut('M39-5L45-35L57-35L63-5Z', '#71433c', 2.1) +
      l('M45-6L49-31M56-30L59-6', gold, 1.7) +
      disk(51, -38, 11, brass, 11, ink, 2.3) +
      disk(51, -38, 7, gold, 7, ink, 1.45) +
      disk(51, -38, 3, night) +
      disk(50, -39, 1.5, snow) +
      r(36, -11, 30, 6, brass, 1, ink, 1.45) +
      rails(-89, -5, 18, 10, 10, dark, light) +
      cut('M-102 0H102L92 11H-92Z', '#99544a', 2) +
      r(-102, 1, 203, 3, light) +
      cut('M-71 105V66L-80 60L0 27L80 60L71 66V105Z', '#8d3e40', 2.4) +
      p('M-63 60L0 35L63 60Z', '#553042') +
      l('M-81 59L0 27L81 59M-72 64H71', light, 3) +
      disk(0, 49, 9, gold, 9, ink, 2) +
      gleam(0, 49, 8, brown) +
      r(-62, 67, 124, 43, dark) +
      r(-20, 69, 40, 45, '#a93f32', 2, ink, 2) +
      r(-15, 70, 30, 42, gold) +
      l('M0 70V114M-16 86H16', brown, 2.2) +
      flare(2, 89, 52, 0.59) +
      rep(6, (i) =>
        at(
          -61 + (i > 2 ? 38 : 0) + i * 17,
          65,
          r(-4, 0, 8, 45, '#c89069', 0, ink, 2) +
            r(-3, 2, 3, 39, cream) +
            r(-7, 0, 14, 4, '#efb271', 1, ink, 1.5),
        ),
      ) +
      rep(5, (i) =>
        at(
          0,
          105 + i * 5,
          r(-79 - i * 11, 0, 158 + i * 22, 6, '#753340') + r(-79 - i * 11, 0, 158 + i * 22, 2, '#ef9358'),
        ),
      ),
  );
}
function armillary(x, y, s) {
  // Front and rear halves are painted on opposite sides of the sun.
  const orbit = (angle, rx, ry, hue, near) => {
    const d = 'M' + -rx + ' 0A' + rx + ' ' + ry + ' 0 0 ' + (near ? 0 : 1) + ' ' + rx + ' 0';
    return spin(angle, 0, 0, l(d, ink, 8.6) + l(d, hue, 4.75));
  };
  const orbits = (near) =>
    orbit(-24, 23, 60, '#f5bb59', near) +
    orbit(21, 72, 24, '#ffca6a', near) +
    orbit(-26, 67, 14, '#ca6c38', near);
  return transform(
    x,
    y,
    s,
    cut('M-15 58H15L21 87L62 94L73 108H-73L-62 94L-21 87Z', url('wood'), 3) +
      l('M-49 94H50M-17 82H17M-67 104H67', gold, 3) +
      disk(0, 0, 63, 'none', 63, ink, 8.8) +
      disk(0, 0, 63, 'none', 63, '#c68142', 4.8) +
      orbits(false) +
      l('M-33-76L26 63', ink, 7) +
      l('M-33-76L26 63', gold, 3) +
      disk(-33, -76, 7, gold, 7, ink, 2) +
      flare(0, 0, 57, 0.96) +
      disk(0, 0, 20, gold, 20, ink, 2) +
      disk(-4, -4, 16, snow) +
      orbits(true) +
      rep(12, (i) => spin(i * 30 + 4, 0, 0, disk(0, 63, 3.4, snow, 3.4, brown, 1.1))) +
      disk(-49, -38, 7, '#ce562c', 7, ink, 2) +
      disk(53, 40, 8, jade, 8, ink, 3) +
      gleam(56, -27, 17),
  );
}
function university() {
  const { sky, ridge, foliage, birds, motes, woods, rand, pick } = brush(525);
  const defs =
    gradient(
      'sky',
      ['#625587', '#d97773', '#ffb769', '#ffea96'],
      false,
      'gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="227"',
    ) +
    gradient('patina', ['#59bcc1', '#327385', '#144462']) +
    gradient('metal', ['#704137', '#ec9e39', '#ffdc7d', '#a54927', '#402034']) +
    gradient('courtyard', ['#f79246', '#9b534b', '#44253a', '#090e27']);
  const sunset =
    sky(79) +
    color(282, 90, 185, 166, 'lamp', 0.87) +
    disk(282, 90, 49, '#fffbd5') +
    rep(19, (i) =>
      fade(
        disk(rand(820), rand(170), rand(101) + 42, i % 2 ? '#ffe68c' : '#fca687', rand(4.2) + 0.8),
        rand(0.42),
      ),
    ) +
    ridge(179, 31, '#c76868') +
    ridge(190, 31, '#99475c') +
    ridge(213, 54, '#693952') +
    birds(211, 49, 0.96) +
    woods(213, 62, rust);
  const campus =
    campusWing(-19, 149, 0.94) +
    campusWing(226, 171, 0.7) +
    campusWing(495, 157, 0.87) +
    observatory() +
    color(329, 167, 187, 161, 'lamp', 0.29);
  const quad =
    r(0, 284, 800, 70, url('courtyard')) +
    rep(7, (i) => l('M' + (331 + i * 43) + ' 285L' + (77 + i * 134) + ' 350', '#251c3299', 2.5)) +
    rep(4, (i) => r(0, 285 + Math.pow(i, 2.6) * 3, 800, i + 1, '#391e2c99')) +
    rep(13, (i) => foliage(i * 26, 286 + rand(12), 0.91, 38, rust)) +
    flip(rep(12, (i) => foliage(i * 27, 286 + rand(12), 0.81, 38, rust))) +
    pair(
      cut('M0 300H312L298 326H0Z', '#371e32', 3) +
        l('M0 299H312L298 326H0', '#fda855', 3) +
        r(0, 305, 297, 11, '#653039') +
        l('M0 305H295M0 321H297', '#a0573c', 2) +
        rep(8, (i) => l('M' + (17 + i * 37) + ' 305v13', '#241831', 1.9)),
    ) +
    armillary(213, 221, 1.12);
  const tree = () =>
    cut('M0 0H63L104 42L192 24L103 66L69 156L86 277L179 350H0Z', night, 3) +
    p('M76 286L54 166L81 87L68 169L89 273L142 317Z', '#893834') +
    rep(14, (i) => foliage(10 + i * 9, rand(24), 1.48, 52, rust)) +
    rep(8, (i) => foliage(rand(132), rand(54), 2, 52, ['#301b34', '#3a1f38', '#541f34', '#692541'])) +
    rep(6, (i) => foliage(i * 33, 340 + rand(18), 1.5, 52, pine));
  const frame =
    tree() +
    flip(tree()) +
    lantern(679, 135, 1.36) +
    rep(27, (i) =>
      transform(
        i % 2 ? rand(174) : 625 + rand(175),
        rand(350),
        rand(0.51) + 0.36,
        spin(
          rand(315),
          0,
          0,
          p('M0 7L-11 2L-7 0L-8-6L-3-4L0-12L4-3L9-6L7 1L11 2Z', pick([...rust, gold])) +
            l('M0-5V11', '#883329', 1),
        ),
      ),
    ) +
    motes(95);
  const breach =
    'M305 134L304 143L285 146L286 151L300 150L305 182L324 180L323 163L342 167L342 146L352 147L356 128L363 126L365 113L379 107L385 98L395 101L391 89L402 85L410 88L413 79';
  const domeDamage =
    p(breach + 'L402 82L384 92L366 109L355 133Z', url('sky')) +
    p('M286 148L310 148L334 144L342 143L333 159L320 181H308L300 149H286Z', '#754258') +
    masonry(breach, '#573748', '#e3a172', 3.4) +
    // Storm light comes through the broken ribs of the western shutter.
    cut(
      'M329 199L343 149L380 136L388 152L402 158L395 187L399 213L377 207V239L340 268L346 216Z',
      '#211a35',
      2.7,
    ) +
    p('M345 193V166H362V193Z', '#593146') +
    r(349, 170, 8, 16, '#332038') +
    r(378, 149, 7, 38, '#804343') +
    l('M371 135L391 162L378 161L355 170L351 196L334 210M367 213L373 193L393 193', '#c07153', 3.2) +
    l('M405 81Q371 90 357 127M352 135L348 173M419 78Q383 103 397 146', ink, 7) +
    l('M405 80Q370 89 356 127M352 135L348 173M419 77Q383 103 397 146', '#78c9b5', 2.5) +
    snappedBeam(399, 153, 144, 74, 8) +
    snappedBeam(324, 167, 35, 64, 8) +
    snappedBeam(329, 218, -33, 71, 11) +
    rubble(355, 266, 68, 14, 1189, '#4a263c', '#ba6859') +
    fracture('M402 157L427 170L424 184L445 198M426 170L441 163', ink, '#e98b53') +
    rubble(338, 268, 129, 27, 912, '#54263a', '#b5534c') +
    rubble(370, 288, 108, 16, 1473, '#49233a', '#b6694a') +
    // A fallen length of the dentil cornice.
    at(
      280,
      277,
      spin(
        -20,
        0,
        0,
        cut('M-12 0L-2-9H91L126 2L114 14H5Z', '#66313a', 2.5) +
          l('M-3-7H88L107-1M-4 3H115', '#e9995d', 2) +
          rep(11, (i) => r(i * 9, 5, 4, 6, '#341831')),
      ),
    ) +
    snappedBeam(365, 242, 126, 70, 12);
  const east =
    'M560 110L565 122L581 124L585 148L611 154L609 182L641 184L637 148L653 145L655 122L673 123L673 111';
  const eastDamage =
    p(east + 'Z', url('sky')) +
    masonry(east, '#5b2f39', '#faad57', 3.5) +
    p('M574 132L602 143L606 132L643 168L631 185L608 176Z', '#643049') +
    snappedBeam(662, 121, 151, 53, 9) +
    snappedBeam(582, 134, 48, 57, 8) +
    fracture('M609 172L633 193L620 209L629 226L615 237M622 207L594 203') +
    rubble(608, 272, 100, 20, 323, '#5f2f35', '#a64c38') +
    snappedBeam(608, 264, -74, 86, 11) +
    snappedBeam(565, 241, -21, 64, 9);
  const plaza =
    fracture('M524 350L495 330L509 322L471 307L463 288M495 330L451 328L430 336', '#160f28', '#9b554d') +
    rubble(536, 328, 80, 8, 415, '#301934', '#764042') +
    snappedBeam(653, 343, -17, 114, 10) +
    rubble(341, 304, 83, 9, 2831, '#3c2131', '#943c3d') +
    rubble(592, 291, 104, 13, 187, '#3c2131', '#984339') +
    fracture('M369 321L411 307L402 302L431 283M404 313L412 326', '#32182d', '#ba634a');
  return [defs, sunset + campus + eastDamage + domeDamage + quad + plaza + frame];
}

function pavilion(x, y, s) {
  return transform(
    x,
    y,
    s,
    cut('M-91 0Q-96-84 0-116Q96-84 91 0Z', url('glass'), 3.5) +
      rep(
        9,
        (i) =>
          l('M0-115Q' + (i - 4) * 24 + '-75 ' + (i - 4) * 23 + ' 0', '#163d55', 3.5) +
          l(
            'M-1-115Q' + ((i - 4) * 24 - 2) + '-75 ' + ((i - 4) * 23 - 2) + ' 0',
            i > 4 ? '#6c9d86' : cream,
            1.45,
          ),
      ) +
      l('M-78-57Q0-71 78-57M-89-20Q0-34 89-20M-50-89Q0-99 50-89', marine, 3.4) +
      l('M-78-59Q0-73 78-59M-89-22Q0-36 89-22M-50-91Q0-101 50-91', cream, 1.5) +
      cut('M-11-108L-14-116L-8-120L0-139L8-120L14-116L11-108Z', gold, 2.5) +
      disk(0, -139, 5.5, gold, 5.5, ink, 1.6) +
      l('M0-139V-156', cream, 1.8) +
      gleam(0, -157, 9) +
      r(-95, -6, 190, 69, marine, 2, ink, 2) +
      rep(8, (i) =>
        at(
          -82 + i * 23.5,
          -2,
          cut('M-10 58V12Q-10 2 0 0Q10 2 10 12V58Z', url('orchid'), 1.8) +
            p('M-10 58V43Q3 37-5 19Q9 30 4 46L10 35V58Z', sea) +
            l('M0 58V0M-10 23H10', marine, 2) +
            r(-13, 0, 3, 56, '#e99547') +
            disk(-11, 18, 3, cream),
        ),
      ) +
      rails(-94, -14, 16, 11.7, 11, marine, brass) +
      cut('M-101-8H101L96 0H-96Z', '#57414b', 2) +
      r(-101, -8, 202, 2, gold) +
      cut('M-26 55V4Q-26-20 0-33Q26-20 26 4V55Z', night, 3) +
      l('M-23 55V6Q-23-20 0-30Q23-20 23 6V55', gold, 2) +
      cut('M-17 55V7Q-17-10 0-19Q17-10 17 7V55Z', url('orchid'), 2) +
      l('M0 55V-19M-17 23H17M-17 5H17', marine, 2.7) +
      r(-102, 53, 204, 6, marine, 1, ink, 1.5) +
      r(-102, 52, 204, 2, gold) +
      rep(2, (i) => at(i * 90 - 45, 16, flare(0, 0, 42, 0.64) + disk(0, 0, 4, snow, 5))) +
      flare(1, 23, 68, 0.57),
  );
}
// A botanical reading room. Project evenly spaced ribs, oculi and paired columns
// onto parallel circles so they crowd at the curved edges of the drum.
function rotunda(x, floor) {
  const stone = '#e5b783',
    lit = '#fff2c7',
    shade = '#81595b';
  const angle = (i) => (Math.PI * i) / 8;
  const arc = (r, i) => r * Math.sin(angle(i));
  const height = (i) => 4 * (1 - Math.cos(angle(i)));
  const opening = at(
    0,
    -170,
    l('M0-34V-27', gold, 1.7) +
      gleam(0, -35, 5.3, snow) +
      cut('M-10-15Q-9-22 0-27Q9-22 10-15Z', sea, 1.6) +
      l('M-8-16Q-6-23 0-26M0-26V-16', cream, 1.2) +
      r(-9, -15, 18, 16, shade, 1, ink, 1.5) +
      rep(3, (i) => at((i - 1) * 6, 0, cut('M-2-2V-10Q0-15 2-10V-2Z', cream, 1.1))) +
      r(-12, -16, 24, 3, stone, 1, ink, 1.2) +
      r(-13, -2, 26, 4, stone, 1, ink, 1.3) +
      flare(-2, -7, 22, 0.54),
  );
  const canopy =
    cut('M-85-96C-85-143-40-172 0-171C42-172 85-143 85-96L72-86H-72Z', url('glass'), 2.8) +
    p('M-80-100Q-72-152-14-168Q-63-136-60-94Z', '#9cedd45a') +
    p('M6-170C43-167 83-139 84-96L20-97Q38-135 6-170Z', '#092e52a6') +
    rep(8, (j) => {
      const ratio = Math.sin(angle(j - 3.5));
      const curve =
        'M' + ratio * 5 + ' -170C' + ratio * 48 + ' -168 ' + ratio * 84 + ' -140 ' + ratio * 84 + ' -92';
      return l(curve, marine, 4) + at(-0.7, 0, l(curve, j > 4 ? '#6fada8' : lit, 1.25));
    }) +
    l('M-70-137Q0-131 70-137M-83-111Q0-104 83-111', marine, 3.5) +
    l('M-70-138Q0-132 70-138M-83-112Q0-105 83-112', mint, 1) +
    rep(5, (j) => {
      const i = j - 2,
        depth = Math.cos(angle(i));
      return at(
        arc(78, i),
        -121 - height(i),
        disk(0, 0, 8.4 * depth, stone, 9, ink, 1.5) +
          disk(0, 0, 5.45 * depth, marine, 6, ink, 1) +
          rep(3, (k) => r(-4 * depth, (k - 1) * 2.6 - 1, 8 * depth, 1.2, '#96d0c1')),
      );
    }) +
    opening;
  const gallery =
    cut('M-94-88Q0-79 94-88V-5Q0 5-94-5Z', url('stone'), 2.6) +
    cut('M-94-31Q0-21 94-31V-4Q0 6-94-4Z', shade, 1.8) +
    l('M-94-23Q0-13 94-23M-94-11Q0-1 94-11', '#eeb883', 1.5) +
    rep(7, (j) => {
      const i = j - 3;
      return g(
        'translate(' + arc(92, i) + ' ' + -height(i) + ') scale(' + Math.cos(angle(i)) + ' 1)',
        cut('M-12-22V-56Q-12-69 0-69Q12-69 12-56V-22Z', url('orchid'), 2.2) +
          p('M-11-23V-31Q-5-28-8-44Q2-36 1-30L9-38V-23Z', '#15333f') +
          l('M-11-54H11M-11-35H11M0-67V-22', marine, 1.55) +
          l('M-12-59Q-6-77 9-67', lit, 1.7) +
          r(-14, -24, 28, 4, lit, 1, ink, 1.3) +
          (Math.abs(i) < 3 ? flare(0, -49, 21, 0.25) : ''),
      );
    }) +
    rep(8, (j) => {
      const i = j - 3.5;
      return g(
        'translate(' +
          arc(95, i) +
          ' ' +
          -height(i) +
          ') scale(' +
          Math.max(0.55, Math.cos(angle(i))) +
          ' 1)',
        rep(2, (k) =>
          at(
            (k - 0.5) * 7,
            0,
            r(-2.7, -73, 5.4, 54, stone, 1, ink, 1.2) +
              l('M-1-70V-20', lit, 1.55) +
              r(-3.6, -74, 7.2, 5, lit, 0.6, ink, 1) +
              r(-3.5, -21, 7, 4, lit, 0.6, ink, 1),
          ),
        ) +
          r(-8, -78, 16, 4, stone, 0.5, ink, 1.3) +
          r(-8, -18, 16, 17, stone, 0.5, ink, 1) +
          r(-6, -16, 12, 12, shade) +
          disk(0, -10, 2.5, gold),
      );
    });
  const balcony =
    cut('M-98-95Q0-85 98-95V-85Q0-76-98-85Z', shade, 1.8) +
    rep(33, (j) => {
      const i = (j - 16) / 4;
      return at(
        arc(96, i),
        -height(i),
        j % 4 === 0
          ? r(-3.5, -102, 7, 15, stone, 1, ink, 1.4) + disk(0, -104, 2.5, cream, 2.5, brown, 1)
          : r(-1.5, -100, 3, 11, stone, 0.5, ink, 0.8) + disk(0, -95, 2, lit),
      );
    }) +
    l('M-97-104Q0-94 97-104M-100-92Q0-82 100-92M-95-86Q0-76 95-86', ink, 5) +
    l('M-97-105Q0-95 97-105M-100-93Q0-83 100-93M-95-87Q0-77 95-87', lit, 2.4);
  const entrance =
    cut('M-14-2V-41Q-14-55 0-55Q14-55 14-41V-2Z', url('orchid'), 2) +
    l('M-14-41H14M-14-16H14M0-54V-1', marine, 2.3) +
    l('M-12-41Q-12-54 0-54Q12-54 12-41M-12-41H12', gold, 2) +
    rep(2, (i) => at(7 * (2 * i - 1), -27, disk(0, 0, 2, cream))) +
    flare(0, -30, 39, 0.65) +
    rep(2, (i) =>
      at(
        27 * (2 * i - 1),
        -23,
        r(-2, -3, 4, 15, marine) + disk(0, -4, 4, cream, 5, ink, 1.5) + flare(0, -4, 20, 0.69),
      ),
    );
  return at(x, floor, canopy + gallery + balcony + entrance);
}

function lotus(x, y, s) {
  return transform(
    x,
    y,
    s,
    color(0, 4, 62, 19, 'purple', 0.74) +
      disk(0, 0, 30, '#277763', 7, '#99ecaf', 1.3) +
      rep(7, (i) =>
        spin((i - 3) * 24, 0, 0, cut('M0 1Q-13-7 0-24Q13-7 0 1Z', i % 2 ? '#e24088' : '#ff84ac', 1.15)),
      ) +
      rep(3, (i) => spin((i - 1) * 34, 0, 0, p('M0 2Q-11-5 0-14Q11-5 0 2Z', i % 2 ? '#ff85ac' : '#ffddd5'))) +
      flare(0, -5, 17, 0.6) +
      disk(0, -4, 3, cream, 2),
  );
}
function gardens() {
  const { sky, ridge, ivy, foliage, woods, motes, rand, pick } = brush(109);
  const defs =
    horizon(202, ['#14204b', '#22458e', '#5088b1', '#73ecce']) +
    gradient('orchid', ['#fff1b3', '#ff9959', '#b94865', '#3c304b']) +
    gradient(
      'stone',
      ['#60425a', '#cf9a73', '#ffdc9e', '#b77d63', '#624464'],
      false,
      'x1="0" y1="0" x2="1" y2="0"',
    ) +
    gradient('lagoon', ['#12495d', '#0b6179', '#0c3953', '#111b33']);
  const stars =
    sky(248) +
    color(294, 99, 191, 191, 'moon', 0.9) +
    disk(294, 99, 54, '#d7ffed') +
    disk(274, 93, 9, '#caefe9') +
    disk(282, 110, 5, '#caefe9') +
    disk(275, 74, 3, '#c5eae6') +
    rep(28, (i) =>
      fade(disk(rand(800), rand(89) + 57, rand(95) + 48, '#a6f0ed', rand(4.6) + 0.55), rand(0.36)),
    ) +
    ridge(189, 66, '#36659a') +
    ridge(192, 67, '#224a75') +
    ridge(225, 65, '#16324f') +
    woods(199, 53, moss);
  const palace =
    pavilion(287, 184, 0.59) +
    spin(29, 582, 196, pavilion(582, 197, 0.55)) +
    rotunda(441, 214) +
    rails(201, 209, 15, 14, 11, marine, brass) +
    rails(471, 209, 14, 14, 11, marine, brass) +
    rep(5, (i) => r(411 - 9 * i, 214 + 3 * i, 60 + i * 18, 3, i % 2 ? marine : '#c97935')) +
    ivy(517, 109, 0.74, 128, herb) +
    ivy(530, 112, 0.86, 65, moss) +
    ivy(358, 126, 0.78, 98, herb) +
    rep(14, (i) => foliage(i * 22, 221 + rand(12), 1.06, 35, herb)) +
    rep(12, (i) => foliage(541 + i * 22, 223 + rand(10), 0.92, 35, herb));
  const water =
    r(0, 229, 800, 150, url('lagoon')) +
    color(432, 239, 156, 53, 'lamp', 0.75) +
    color(290, 231, 93, 182, 'moon', 0.65) +
    rep(230, (i) => {
      const x = rand(760) + 20,
        y = rand(120) + 229;
      const tone =
        Math.abs(x - 286) < rand(72)
          ? '#c4fffa'
          : Math.abs(x - 434) < rand(111)
            ? pick([gold, '#ff9358'])
            : pick(['#52c7b7', '#14364d', '#154960', '#197589']);
      return fade(disk(x, y, rand(23) + 4, tone, 0.3 + rand(1.4)), rand(0.69) + 0.12);
    }) +
    rep(30, (i) => {
      const x = rand(780) + 10,
        y = rand(120) + 241,
        s = rand(1.1) + 0.3;
      const lily = pick(moss);
      if (Math.abs(x - 434) < 49 && y < 272) return '';
      return transform(x, y, s, disk(0, 0, 21, lily, 5, '#86cd8b', 1) + p('M0 0L22-4L23 1Z', '#183549'));
    }) +
    fade(l('M417 233H460M425 240H450M436 251H457M410 260H441M434 277H458', gold, 1.9), 0.67) +
    lotus(319, 259, 0.65) +
    lotus(464, 313, 0.68) +
    lotus(581, 287, 1.05) +
    lotus(235, 326, 1.42) +
    lotus(555, 263, 0.51);
  const tree = () =>
    cut(
      'M0 0H74Q114 42 222 21Q186 48 99 53Q56 121 110 218Q124 249 175 262L99 274L149 306L1 292Z',
      '#091128',
      2.8,
    ) +
    p('M20 0Q108 79 74 146L83 99Q83 225 125 249Q45 210 59 108Q54 59 20 0Z', '#194550') +
    p('M60 177Q95 246 155 264L87 248L114 267Q55 246 60 177Z', '#123146') +
    rep(8, (i) => ivy(98 + i * 17, -49, 1.41, rand(i > 4 ? 53 : 113) + 41, moss)) +
    rep(10, (i) => foliage(i * 23, rand(28) - 21, 1.69, 66, moss)) +
    rep(8, (i) => foliage(i * 26, rand(14) - 24, 1.49, 38, pine)) +
    rep(6, (i) => foliage(i * 26, 251 + rand(21), 1.31, 55, herb)) +
    foliage(6, 294, 2.53, 51, moss) +
    foliage(65, 339, 1.99, 43, pine) +
    foliage(133, 349, 1.32, 47, moss);
  const trees = tree() + flip(tree());
  const glow =
    lantern(145, 155, 1.1) +
    lantern(672, 105, 0.87) +
    rep(35, (i) => {
      const x = rand(800),
        y = rand(124) + 221;
      return color(x, y, 13, 13, 'moon', 0.79) + disk(x, y, rand(2) + 0.54, '#c9ff8d');
    }) +
    motes(123, [mint, jade, '#e9ff9a', snow]);
  const rightHouse =
    cut(
      'M541 167L550 141L561 141L556 123L569 117L575 129L587 124L592 123L603 128L616 132L627 133L637 142L646 142L654 140L664 181L643 204L582 181Z',
      night,
      1.8,
    ) +
    p('M548 178L610 119L645 185Z', '#275364') +
    p('M568 171L582 134L604 182Z', '#162439') +
    p('M576 124L601 132L624 132L603 146L594 148Z', '#23496b') +
    p('M549 149L574 146L572 176L567 164L561 170Z', '#388e84') +
    l('M544 162L559 144L558 122M572 150L588 124L606 132M600 144L620 175M621 132Q643 141 646 175', ink, 5.5) +
    l(
      'M544 160L559 142L558 122M572 148L588 122L606 130M600 142L620 173M621 130Q643 139 646 173',
      '#62c4ac',
      1.7,
    ) +
    l('M542 179L574 167L594 193L639 164L664 165', ink, 6) +
    l('M542 176L574 164L594 190L639 161L664 162', brass, 2.3) +
    foliage(571, 165, 0.86, 23, moss) +
    foliage(616, 174, 0.88, 32, herb) +
    foliage(648, 186, 0.86, 31, moss) +
    ivy(607, 145, 0.92, 116, herb) +
    ivy(621, 161, 0.86, 110, moss) +
    ivy(582, 155, 0.87, 89, herb) +
    rubble(564, 213, 83, 14, 841, '#324854', '#64796d') +
    snappedBeam(628, 195, -28, 54, 9);
  const cutline =
    'M457 52L469 59L462 64L467 72L486 67L486 79L510 81L506 97L491 94L486 109L453 105L458 95L448 86L453 76L448 64Z';
  const overgrowth =
    cut(cutline, '#0b2036', 2.5) +
    p('M458 65L474 90L493 84L474 106L450 101Z', '#196364') +
    l('M450 76L469 78L466 90L486 104M457 54L451 74M508 83L498 94M482 73L478 87', '#77d8da', 2.2) +
    fracture('M490 76L484 62L491 58M456 67L424 61L426 51M449 87L433 90L428 109', night, mint) +
    // The copper ribs have buckled outward under the weight of the tree.
    l('M456 93Q467 64 502 63M477 87Q499 68 528 84', ink, 5) +
    l('M456 92Q467 63 502 62M477 86Q499 67 528 83', '#6ba18d', 2) +
    foliage(477, 86, 0.37, 21, moss) +
    foliage(493, 79, 0.53, 29, herb) +
    ivy(471, 86, 0.85, 83, herb) +
    ivy(491, 84, 0.86, 129, moss) +
    fracture('M345 131L377 146L363 171L375 187L362 211M359 134L368 123', '#342b36', '#edc18f') +
    cut('M353 189L348 168L367 144L396 151L392 178L405 180L396 207H359Z', '#122136', 2.6) +
    p('M360 172L382 184L369 192L357 196Z', '#227070') +
    p('M378 158L385 172L391 155L389 180Z', '#e2834f') +
    l('M373 141V158L380 170M398 149L390 176L396 193M358 161L368 194', ink, 4.2) +
    at(
      354,
      195,
      spin(
        -27,
        0,
        0,
        r(-9, -48, 20, 60, '#af845f', 2, ink, 2.8) +
          r(-12, -49, 26, 9, cream, 1, ink, 2) +
          l('M-6-40V10M5-39V10', cream, 2),
      ),
    ) +
    rubble(351, 211, 128, 16, 242, '#25414c', '#a6896f') +
    foliage(387, 181, 0.69, 38, herb) +
    ivy(392, 165, 0.64, 99, herb) +
    ivy(372, 131, 0.6, 90, moss) +
    foliage(315, 196, 0.82, 44, moss);
  const lostWalkway =
    p('M516 232L590 229L631 236L592 243H505Z', '#123746') +
    cut('M511 236L551 216L558 220L547 237Z', '#976a5b', 1.4) +
    l('M513 236L550 218', cream, 1.8) +
    cut('M493 249L515 238L536 243L530 249Z', '#275552', 1.8) +
    l('M495 248L517 238L535 244', '#b7966b', 2) +
    l('M500 239H533M539 236H570M485 251H512M527 249H548', mint, 1.3);
  return [defs, stars + palace + rightHouse + overgrowth + water + lostWalkway + trees + glow];
}
