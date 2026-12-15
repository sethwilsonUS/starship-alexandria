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

import {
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
} from './landscape.mjs';
// The brightest part of each landscape sits inside the crop on a short desktop display.
const stripe = (x, y, w, c, h = 1) => r(x, y, w, h, c, h / 2);
const row = (n, x, y, dx, draw) => rep(n, (i) => at(x + i * dx, y, draw(i)));

export function harbor() {
  const b = brush(4889),
    { sky, rand, pick, motes, ridge, birds } = b;
  const defs =
    horizon(217, ['#071937', '#25487b', '#629baf', '#f6b795']) +
    gradient('tide', ['#518dab', '#215573', '#133353', '#081629']) +
    gradient('cone', ['#fffacc/0', '#fff592/.24', '#ffffbe/.85'], false, 'x1="0" y1="0" x2="1" y2="0"') +
    gradient('beacon', ['#e3c296', '#cf9361', '#634259', '#2a2e48'], false, 'x1="0" y1="0" x2="1" y2="0"');
  const roof = (x, y, s, c) =>
    transform(
      x,
      y,
      s,
      p('M-30 64V0L0-26L30 0V64Z', c) +
        r(12, -28, 9, 19, c) +
        l('M-35 0L0-30L34 0', '#253d58', 6) +
        r(-6, -9, 12, 15, '#f1c171') +
        l('M0-9V6M-5-2H6', c, 2) +
        r(-16, 14, 9, 18, night) +
        r(7, 14, 9, 18, night),
    );
  const shore =
    sky(157) +
    color(208, 119, 137, 137, 'moon', 0.66) +
    disk(208, 119, 38, '#d2fff0') +
    rep(42, () => stripe(rand(800), rand(164), rand(171) + 12, '#aaccee2f', rand(6) + 1)) +
    ridge(194, 29, '#4b6a88') +
    rep(28, (i) => roof(i * 33, 186 + rand(35), rand(0.65) + 0.34, pick(['#375573', '#2d4865', '#314565']))) +
    birds(316, 102, 0.82);
  const tower = at(
    534,
    0,
    cut('M-37 228L-19 84H19L38 228Z', url('beacon'), 2.6) +
      cut('M-22 105L25 126L29 153L-25 129Z M-30 161L32 184L35 211L-33 186Z', '#9c3540', 1.2) +
      l('M-22 109L-12 113M-29 165L-20 169', '#fc8557', 4) +
      fracture('M20 122L4 138L9 148L-8 176L-4 186L-17 201M9 148L20 152') +
      cut('M-1 138L17 127L24 151L10 165L5 163Z', night) +
      rep(3, (i) => at(-11 - i * 2, 98 + i * 43, r(-3, -3, 8, 14, night, 3) + r(-1, -1, 4, 9, gold, 1))) +
      cut('M-33 72H33L22 92H-22Z', '#334059') +
      r(-24, 42, 48, 32, ink, 3, night, 2) +
      r(-20, 45, 40, 24, gold, 2) +
      cut('M-31 43Q-6 31 0 22L29 43Z', '#ad4840', 2.5) +
      l('M-28 42H28M0 27V12', gold, 2) +
      disk(0, 14, 3, gold) +
      p('M-6 52L-548 34V173L-6 64Z', url('cone')) +
      flare(-3, 58, 70, 0.86) +
      gleam(-2, 58, 29) +
      l('M-19 44V72M17 44V72', night, 3) +
      rails(-34, 68, 8, 8.5, 13, ink, gold) +
      roof(46, 195, 1.06, '#623e41') +
      rubble(10, 219, 209, 34, 2018, '#203148', '#547784'),
  );
  const seaLevel =
    r(0, 220, 800, 140, url('tide')) +
    rep(450, () =>
      stripe(
        rand(800),
        220 + rand(133),
        rand(39) + 3,
        pick(['#aed6da55', '#112f56ab', '#4a9bab77']),
        rand(2) + 0.4,
      ),
    ) +
    rep(115, (i) => {
      const y = rand(129);
      return stripe(
        (i % 3 ? 524 : 210) + (rand(2) - 1) * (25 + y * 0.6),
        221 + y,
        rand(36) + 2,
        i % 3 ? '#ffc8629c' : '#90fff59c',
        rand(2.5) + 0.3,
      );
    });
  const barge = at(
    310,
    242,
    disk(0, 23, 164, '#0515279e', 13) +
      l('M-134-19V-112L-72-63M-134-112Q-46-55 94-45M94-45V-67', night, 2) +
      p('M-135-112Q-149-116-170-106L-158-101L-170-95Q-150-104-135-100Z', ruby) +
      r(-104, -62, 202, 64, '#732e38', 3, night, 4) +
      r(-95, -56, 180, 51, gold, 2, ink, 2) +
      transform(-92, -52, 0.55, shelves(b, 0, 0, 310, 2, 0)) +
      cut('M-125-59L-88-84H70L116-59Z', '#1c797b', 3) +
      row(9, -91, -84, 19, () => l('M0 1L-16 24', '#6fb2a1', 1.7)) +
      l('M-121-58H114', gold, 3) +
      cut('M-162-17Q-18-6 156-19L124 20H-131Z', '#14485a', 3) +
      l('M-150-11Q-5 3 150-14', cream, 3) +
      l('M-133 13H124', ruby, 6) +
      rep(3, (i) =>
        at(
          -95 + 90 * i,
          0,
          disk(0, 0, 12, night, 12, ink, 3) + disk(0, 0, 6, '#23556b') + l('M-9-4Q-4-12 5-8', sea, 2),
        ),
      ) +
      cut('M-15-70Q-6-73 0-68Q8-74 15-70V-53Q6-56 0-51Q-6-56-15-53Z', cream, 2) +
      l('M0-66V-54', brass, 1.5) +
      l('M110-58V-43M98-58V-16', ink, 3) +
      flare(110, -36, 48, 0.75) +
      r(105, -46, 10, 18, cream, 2, brown, 2) +
      l('M-140 19H-59M-29 21H74M90 20H132', mint, 1.8),
  );
  const dock =
    at(
      0,
      0,
      p('M0 281L174 306L292 350H0Z M800 245L647 271L490 350H800Z', night) +
        rep(7, (i) => at(0, i * 11, l('M0 285L202 322M601 309L800 273', '#613f45', 7))) +
        rep(2, (i) =>
          at(
            i ? 644 : 78,
            i ? 292 : 321,
            r(-14, -92, 28, 114, url('wood'), 5, ink, 3) +
              disk(0, -90, 14, '#cd9b6e', 5, ink, 2) +
              rep(5, (j) => l('M-15 ' + (j * 5 - 74) + 'q16 6 31 -1', '#c18655', 4)) +
              l('M0-61Q-85 26-202-46M4-63Q192 36 349 72', night, 6) +
              l('M0-63Q-85 24-202-48M4-65Q192 34 349 70', '#995d42', 2),
          ),
        ),
    ) +
    snappedBeam(725, 293, -57, 114, 21) +
    snappedBeam(710, 288, -67, 80, 20) +
    p('M-10-10H196L102 19L76 41L48 66L36 350H0Z M810-8H600L716 36L774 100L763 350H800Z', night) +
    l('M24 240L52-50M770 190L749-50', brown, 8) +
    lantern(99, 111, 1.2) +
    l('M743-8Q718 119 630-7M746-7Q726 154 624-5', night, 4) +
    rep(8, (i) =>
      at(rand(130) + 655, rand(82) + 260, spin(rand(360), 0, 0, p('M-4 0L3-6L8 2Z', '#618885'))),
    ) +
    p('M47 103L68 71L51 164L39 200L41 167L33 226L34 132Z', '#101e33') +
    l('M35 125Q-12 139 28 209M34 131Q4 161 32 202M37 134L26 250', '#8a5a4a', 2) +
    sepiaPage(102, 322, -6, 1.13);
  return [defs, shore + tower + seaLevel + barge + dock + motes(63)];
}

export function theatre() {
  const b = brush(80997),
    { sky, motes, rand, ridge, ivy } = b;
  const defs =
    horizon(186, ['#31224a', '#eb6052', '#ffca75']) +
    gradient(
      'velvet',
      ['#370f27', '#b73b39', '#d84b38', '#982036', '#4e1127', '#300d20'],
      false,
      'x1="0" y1="0" x2="1" y2="0"',
    ) +
    gradient('boards', ['#f48846', '#a33b39', '#38132c', '#160e24']) +
    gradient('pool', ['#fffbc3', '#ffb05a', '#ec5944/.48', '#7f243e/0'], true) +
    gradient('shaft', ['#fff2ba/.37', '#ffe6b6/.05', '#fff2ba/.25']);
  const box = (x, y, s) =>
    transform(
      x,
      y,
      s,
      r(-106, -77, 212, 98, '#210d25', 14, ink, 3) +
        rep(3, (i) =>
          at(
            -74 + i * 71,
            1,
            p('M-30 0V-51Q0-96 30-51V0Z', '#491334', '#b95d32', 3) +
              p('M-22-3V-51Q-2-81 22-51V-3Z', '#110f21') +
              cut('M-27-57Q-7-41-24-4H-32Z M28-54Q6-29 22-9H30Z', url('velvet')) +
              r(-38, -61, 8, 62, brass, 2) +
              r(-38, -57, 2, 49, gold) +
              candle(3, -21, 0.49),
          ),
        ) +
        cut('M-120-11Q-8 4 121-11V23Q0 44-120 23Z', '#712133') +
        l('M-119-11Q-8 4 121-11M-114 18Q5 39 121 18', gold, 3) +
        rep(9, (i) =>
          at(
            -96 + i * 24,
            16 - Math.pow(i - 4, 2) * 0.46,
            p('M-10-4Q0 5 9-4Q1 10-10-4', gold) + disk(0, -5, 3, brass),
          ),
        ),
    );
  const curtain = at(
    205,
    0,
    rep(6, (i) =>
      spin(
        i * 2.1 - 3,
        20,
        130,
        at(
          17 * i - 11,
          0,
          p(
            'M-10-12H58Q61 55 8 134Q36 172 28 224L-22 231Q-34 194-6 133Q4 90-10-12Z',
            url('velvet'),
            '#420c22',
            1.35,
          ) +
            l('M0 2Q7 68-4 127M8 142Q32 195 20 213', '#d34c3b', 1.5) +
            l('M-18 214L28 211M-18 219L28 216', gold, 1.5),
        ),
      ),
    ) +
      cut('M-23 119Q38 140 107 123L103 134Q41 151-23 128Z', brass) +
      l('M-18 120Q44 139 105 122M85 130Q111 154 104 180', gold, 3) +
      p('M104 169L115 190L99 195Z', gold),
  );
  const stage =
    sky(110) +
    ridge(165, 39, '#c25b54') +
    ridge(193, 24, '#8a3a48') +
    disk(401, 108, 116, '#ffe5aa32') +
    p('M290 213V44H510V213Z', '#702038') +
    row(7, 288, 56, 33, () => r(0, 0, 37, 164, url('velvet'))) +
    p('M344 77L388 53L422 77L413 126L398 149L383 165L360 158Z', '#320e24') +
    l('M387 55L389 100L374 126M402 82L394 115M380 101L360 159', '#a6353a', 1.7) +
    r(0, 206, 800, 156, url('boards')) +
    rep(31, (i) => l('M' + (195 + i * 14) + ' 206L' + (-320 + i * 48) + ' 324', '#552038', 1.4)) +
    rep(10, (i) => stripe(114, 206 + i * i * 1.27, 590, '#32153088', 1.5)) +
    color(402, 229, 220, 52, 'pool') +
    pair(curtain) +
    pair(
      p('M0 0H181Q201 144 177 275L0 350Z', '#280f24') +
        box(68, 64, 1.14) +
        box(72, 196, 1.18) +
        r(185, 0, 21, 268, url('wood'), 2, ink, 3) +
        l('M187 0V265M201 0V263', gold, 2) +
        rep(4, (i) => r(180, 23 + i * 65, 32, 9, brass, 2, brown, 2)),
    ) +
    p(
      'M0 0H800V17L606 37L552 50L541 37L497 69L490 53L468 65L452 35L478 0H321L340 47L299 59L279 48L252 70L221 50L0 24Z',
      '#310e25',
    ) +
    l('M184 73Q239 19 309 38M492 42Q567 14 606 73', '#d88335', 6) +
    snappedBeam(563, 1, 142, 149, 14) +
    snappedBeam(234, 0, 31, 150, 19) +
    p('M370 0H466L512 229Q392 265 312 229Z', url('shaft')) +
    p('M350 0L395 0L307 227H281Z', '#fff3c42e') +
    ivy(482, 4, 0.65, 100, herb) +
    ivy(342, 21, 0.77, 75, herb);
  const chandelier = at(
    328,
    95,
    spin(
      18,
      0,
      0,
      l('M0-138V-14', night, 6) +
        l('M0-138V-14', brass, 2) +
        rep(5, (i) => {
          const x = i * 23 - 46,
            y = 15 - i * i * 0.5;
          return at(
            x,
            y,
            l('M0 5Q0 16 ' + -x + ' 5M0 7L' + -x + ' -44', gold, 1.75) +
              r(-4, -14, 8, 19, cream, 1, brass, 1.4) +
              r(-7, 2, 14, 4, gold, 1, ink, 1.2) +
              rep(4 + (i % 2), (j) => at(0, 13 + j * 6, disk(0, 0, 2.5, snow, 3, brass, 1))) +
              (i === 0 || i === 3 ? '' : gleam(0, -16, 9) + flare(0, -16, 24, 0.63)),
          );
        }) +
        l('M-45 23Q-21 64 1 23Q21 55 45 16', gold, 1.6) +
        rep(7, (i) =>
          at(-35 + i * 11, 30 + (i === 3 ? 6 : Math.sin(i * 1.3) * 6), p('M0 0L2 5L0 10L-2 5Z', cream)),
        ) +
        disk(0, -38, 12, gold, 6, brown, 2) +
        r(-4, -37, 8, 47, brass, 1, ink, 1) +
        disk(0, 10, 15, gold, 6, brass, 2) +
        cut('M0 18L9 38L0 55L-9 38Z', cream, 1.6) +
        gleam(-4, 35, 9),
    ),
  );
  const ghost = at(
    405,
    231,
    disk(0, 0, 27, '#56163477', 5) +
      r(-3, -60, 6, 59, night, 3) +
      l('M-11 0H12M0-7L-12 2M0-7L12 2', ink, 3) +
      r(-6, -65, 12, 12, brass, 2, ink, 2) +
      flare(0, -67, 77, 0.95) +
      disk(0, -68, 8, snow, 10) +
      gleam(0, -68, 21),
  );
  const seatRow = (n, y, scale, dx) =>
    row(n, -22 + dx, y, 51 * scale, (i) =>
      transform(
        0,
        Math.sin(i * 0.23) * 20,
        scale,
        cut('M-25 85L-23 4Q0-14 23 4L25 85Z', '#55132e', 3) +
          cut('M-21 65L-19 8Q0-7 19 8L21 64Z', '#2c1027', 1) +
          l('M-24 5Q0-13 24 5', '#de7751', 2) +
          disk(0, 5, 2, gold),
      ),
    );
  const wreck =
    crumble() +
    rubble(562, 225, 149, 22, 882, '#482136', '#c17a59') +
    snappedBeam(635, 212, 166, 142, 10) +
    snappedBeam(513, 246, -50, 88, 11) +
    rep(15, () => sepiaPage(180 + rand(441), 227 + rand(54), rand(360), rand(0.52) + 0.2)) +
    sepiaPage(350, 246, 23, 0.75) +
    sepiaPage(431, 258, -9, 0.8) +
    seatRow(23, 267, 0.92, 0) +
    seatRow(17, 306, 1.25, -29) +
    transform(45, 209, 0.76, shelves(b, 0, 0, 176, 3, 0.13)) +
    candle(105, 194, 0.97) +
    sepiaPage(126, 242, 29, 0.76) +
    sepiaPage(204, 297, -18, 0.99) +
    ivy(27, 0, 0.72, 149, herb) +
    p('M800 0H758L748 238L682 350H800Z', night) +
    snappedBeam(775, 230, 127, 131, 36) +
    p('M800 0H770L723 223L682 287L725 271L695 350H800Z', url('velvet')) +
    l('M779 0Q744 215 702 274M770 169L743 307', '#752039', 4) +
    ivy(639, 0, 0.75, 110, herb) +
    ivy(652, 0, 0.6, 70, herb) +
    color(418, 230, 178, 20, 'lamp', 0.39);
  function crumble() {
    return (
      rubble(259, 220, 134, 26, 57, '#412439', '#9b5442') +
      fracture('M601 48L591 64L604 82L584 119M596 101L608 116', night, brass)
    );
  }
  return [defs, stage + chandelier + ghost + wreck + motes(131, [cream, gold, '#ffa978'])];
}

export function summit() {
  const { sky, rand, pick, motes } = brush(9025);
  const defs =
    horizon(216, ['#111435', '#1e336c', '#5d72a0', '#9ca5c6']) +
    gradient('boreal', ['#5edbd7/0', '#36eacb/.07', '#27e9b8/.5', '#cbffff/.72', '#68ffff/0']) +
    gradient('ribbon', ['#813ac5/0', '#885df4/.18', '#c68cfd/.57', '#64ffd1/0']) +
    gradient('ice', ['#effbff', '#86d5ff', '#5662aa', '#251b59'], false, 'x1="0" y1="0" x2="1" y2=".15"') +
    gradient('drift', ['#aee8ff', '#68a7ec', '#393e81']);
  const aurora = (offset, xShift, strength, c) =>
    fade(
      rep(436, (i) => {
        const x = i * 2 - 64,
          y =
            offset +
            Math.sin((x + xShift) * 0.016) * 24 +
            Math.cos((x + xShift) * 0.007) * 30 +
            Math.sin(x * 0.045) * 3;
        return fade(p('M' + x + ' ' + y + 'l66 -146h10l-66 147Z', url(c)), 0.25 + rand(0.24));
      }),
      strength,
    );
  const peak = (x, y, s) =>
    transform(
      x,
      y,
      s,
      p('M-155 166L-78 93L-71 68L-36 53L0 0L15 28L31 32L43 54L81 85L110 146L144 165Z', '#24396a') +
        p('M-155 166L-78 93L-71 68L-36 53L0 0L-9 50L-40 97L-37 76L-74 128L-62 102Z', '#6291cf') +
        p(
          'M-69 67L-35 52L0 0L10 22L17 29L29 33L42 53L23 43L32 66L7 39L3 70L-4 49L-18 65L-10 36L-34 65L-57 88L-47 64Z',
          '#c6f5ff',
        ) +
        p(
          'M41 53L81 86L109 142L81 113L89 137L49 77L66 83Z M-36 135L-17 112L-15 85L12 66L-5 108L-24 127L-4 122L-27 141Z',
          '#4b6daa',
        ) +
        l('M-68 68L-37 54L-11 21M-77 92L-41 71M30 36L80 86', snow, 2),
    );
  const vista =
    sky(422) +
    aurora(96, 197, 0.86, 'ribbon') +
    aurora(120, 212, 0.95, 'boreal') +
    aurora(68, 395, 0.67, 'boreal') +
    color(310, 115, 122, 75, 'moon', 0.55) +
    rep(12, (i) => fade(peak(i * 77, 119 + rand(57), 0.84), 0.62)) +
    peak(148, 81, 1.28) +
    peak(660, 114, 0.92) +
    peak(731, 69, 1.33) +
    peak(292, 144, 0.73) +
    p('M-5 199L65 201L93 204L171 188L265 235L425 191L647 193L778 175L815 190V350H-5Z', '#314875') +
    p(
      'M-5 196L92 199L173 184L275 228L247 230L169 212L99 220L60 214L-5 230Z M515 220L677 185L781 170L800 183L687 208L659 227L662 204Z',
      '#91caf1',
    );
  const scope = at(
    449,
    126,
    spin(
      -57,
      0,
      0,
      r(-33, -23, 75, 46, '#51457a', 7, night, 4) +
        r(3, -15, 107, 31, '#416299', 4, ink, 3) +
        r(10, -11, 89, 8, '#cdeffa') +
        rep(4, (i) => at(12 + i * 29, 0, r(0, -18, 7, 36, brass, 1, ink, 2) + r(2, -15, 2, 12, gold))) +
        r(99, -21, 15, 42, '#3f4274', 3, ink, 3) +
        r(107, -20, 5, 40, cream, 2) +
        disk(114, 0, 6, marine, 20, night, 2) +
        disk(114, -3, 3, mint, 11) +
        color(120, 0, 29, 29, 'moon', 0.67),
    ),
  );
  const dome = at(
    415,
    0,
    cut('M-84 168A85 86 0 1 1 84 168V207H-84Z', '#1d2d4f', 3) +
      cut('M-86 164A87 89 0 0 1 41 87L-5 174H-85Z', url('ice'), 3) +
      rep(4, (i) => l('M' + (-76 + i * 19) + ' 162Q' + (-74 + i * 16) + ' 87 24 83', '#353562', 3)) +
      l('M-85 160A87 89 0 0 1 41 87L-2 166', '#ddfafd', 5) +
      fracture('M-70 117L-55 127L-41 114L-22 139L-8 138M-42 114L-42 102') +
      p('M-47 119L-53 139L-29 147L-39 120Z', night) +
      rep(4, (i) => p('M' + (-53 + 5 * i) + ' 137l4 1l-1 ' + (8 + rand(13)) + 'Z', '#c6fff7')) +
      l('M3 172L49 79', night, 8) +
      l('M3 166L52 74', gold, 2) +
      at(-415, 0, scope) +
      r(-82, 164, 166, 62, '#42577b', 1, night, 3) +
      r(-79, 169, 94, 51, '#749bc2') +
      r(-79, 186, 155, 7, '#233e5d') +
      r(-14, 182, 20, 42, ink, 2) +
      l('M-10 221V186H-1V221', gold, 3) +
      rep(8, (i) =>
        i === 3 || i === 4
          ? ''
          : at(
              -70 + 18 * i,
              182,
              r(0, 0, 11, 24, i === 1 || i === 6 ? marine : '#ffb15c', 2, ink, 2) +
                l('M5 1V22M1 10H10', brown, 1.4),
            ),
      ) +
      rails(-92, 151, 18, 10, 17, night, '#a4e1f6') +
      p(
        'M-92 162Q-49 151 6 161L46 159L89 164V170H-90Z M-91 170L-76 165L-83 193Z M70 166L78 166L75 189Z',
        snow,
      ) +
      l('M-68 119Q-42 79 26 83', '#e3ffff', 4),
  );
  const cabin = at(
    264,
    189,
    cut('M-51 69V11H46V66Z', '#583951', 3) +
      r(-50, 25, 91, 33, gold, 3, ink, 2) +
      transform(-48, 25, 0.39, shelves(brush(522), 0, 0, 215, 2, 0)) +
      r(-4, 24, 5, 37, ink) +
      r(24, -14, 14, 30, brown, 1, ink, 2) +
      cut('M-67 18L-36-10H34L59 17Z', '#5265a3', 3) +
      p('M-66 16L-36-13H31L56 12Q0 0-66 16Z', snow) +
      color(-7, 42, 74, 42, 'lamp', 0.49) +
      l('M-35-22Q-15-11 23-24Q-9-41 44-43', '#eeffff44', 6),
  );
  const slope =
    p('M0 263L122 242L181 261L342 205L538 212L580 232L649 222L800 201V350H0Z', url('drift')) +
    p(
      'M185 308L349 234L532 242L414 248L287 268L375 266L257 288Z M605 258L726 225L687 263L621 278L640 262Z',
      '#7499df',
    ) +
    dome +
    cabin +
    rubble(473, 225, 141, 13, 132, '#354273', '#d9faff') +
    p('M400 224Q288 261 398 286Q504 308 310 350H462Q531 294 426 272Q338 254 421 223Z', '#d1f5ff') +
    stripe(390, 224, 41, '#d9faff', 4) +
    color(412, 218, 49, 32, 'lamp', 0.84) +
    rep(15, (i) =>
      at(
        402 - 40 * Math.sin(i * 0.43) + (i % 2) * 9,
        228 + i * 5 + i * i * 0.22,
        spin(i * 14, 0, 0, disk(0, 0, 1 + i * 0.23, '#527ab0', 2 + i * 0.3)),
      ),
    ) +
    p('M0 240Q90 232 133 267L278 325L354 350H0Z M800 209L697 264L654 281L526 350H800Z', marine);
  const pines = (x, y, s) =>
    transform(
      x,
      y,
      s,
      rep(6, (i) =>
        at(
          0,
          i * 17,
          p('M0-136L' + (-10 - 5 * i) + '-101Q0-83 ' + (10 + 5 * i) + '-101Z', night) +
            p('M0-134L' + (-11 - 5 * i) + '-100L-6-107L-3-102L2-113Z', '#72a7db'),
        ),
      ),
    );
  const fore =
    rep(14, (i) => pines(i < 7 ? i * 28 : 817 - (i - 7) * 33, 225 + rand(116), rand(0.73) + 0.48)) +
    snappedBeam(0, 240, -20, 146, 21) +
    snappedBeam(24, 253, -50, 119, 21) +
    l('M1 236L119 193M21 246L92 162', snow, 5) +
    rails(540, 226, 8, 12, 15, '#1b325b', snow) +
    at(535, 238, spin(-33, 0, 0, rails(0, 0, 3, 12, 15, '#1b325b', snow))) +
    color(347, 204, 57, 36, 'lamp', 0.4) +
    motes(241, ['#fff', '#a9ffff', '#c8e5fa']);
  return [defs, vista + slope + fore];
}

// Beyond the walls of the caravanserai the last dunes are level with the roof.
export function caravan() {
  const b = brush(2133),
    { sky, pick, rand, ridge, birds, motes } = b;
  const defs =
    horizon(207, ['#302557', '#bd4b62', '#ff9464', '#ffde78']) +
    gradient('sunstone', ['#ffd271', '#dc7e41', '#913638', '#542337']) +
    gradient(
      'tiles',
      ['#62ede0', '#1aa89c', '#137080', '#19335a'],
      false,
      'x1="0" y1=".15" x2="1" y2=".38"',
    ) +
    gradient('dunes', ['#ffb54f', '#d46a38', '#633140']);
  const dome = (x, y, s) =>
    transform(
      x,
      y,
      s,
      cut('M-51 0Q-53-42 0-64Q53-42 51 0Z', url('tiles'), 2) +
        rep(7, (i) => l('M0-64Q' + (i * 16 - 48) + '-35 ' + (i * 16 - 48) + ' 0', '#174362', 1.6)) +
        l('M-46-13Q-39-40 0-64M0-64V-79', gold, 2) +
        disk(0, -73, 4, gold, 4, brown, 1) +
        r(-53, -5, 106, 10, '#743540', 2, ink, 2) +
        row(12, -45, -1, 8, () => p('M-4 0L0-4L4 0L0 4Z', gold)) +
        r(-45, 4, 90, 86, url('sunstone'), 2, brown, 2) +
        row(5, -32, 29, 16, () => cut('M-5 11V-6L0-13L5-6V11Z', ink, 1) + r(-2, -5, 4, 13, cream)),
    );
  const tower = (x, y, s) =>
    transform(
      x,
      y,
      s,
      cut('M-22 181L-15 9H15L22 181Z', url('sunstone')) +
        r(-22, -4, 44, 19, '#542741', 2, ink, 2) +
        rails(-20, 0, 5, 8, 16, ink, gold) +
        r(-15, -28, 30, 29, url('sunstone'), 2, ink, 2) +
        cut('M-17-27Q-18-47 0-54Q18-47 17-27Z', url('tiles')) +
        r(-6, -21, 12, 18, ink, 6) +
        r(-3, -18, 6, 16, cream, 2) +
        r(-17, 32, 34, 16, '#264561', 2, brown, 2) +
        row(4, -12, 40, 8, () => p('M-4 0L0-7L4 0L0 7Z', jade)) +
        fracture('M-12 59L-3 83L-11 95L3 113'),
    );
  const palm = (x, y, s) =>
    transform(
      x,
      y,
      s,
      p('M-8 7Q12-67-13-157Q22-73 9 8Z', night) +
        rep(9, (i) =>
          spin(
            -157 + i * 35,
            -13,
            -145,
            p(
              'M-13-145Q26-208 87-130L63-139L65-145L59-142L36-150L32-166L30-151L22-153L11-168L10-154Z',
              i % 2 ? '#1f3443' : '#102238',
            ),
          ),
        ),
    );
  const desert =
    sky(97) +
    color(407, 139, 176, 162, 'lamp') +
    disk(407, 146, 54, '#fff5af') +
    rep(26, () => stripe(rand(800), rand(157), rand(167) + 23, '#ffcd8844', 2 + rand(5))) +
    ridge(224, 36, '#ec8349') +
    ridge(239, 32, '#b14f4b') +
    birds(386, 136, 0.39) +
    tower(530, 98, 0.94) +
    tower(271, 136, 0.74) +
    dome(477, 181, 0.82) +
    dome(232, 166, 1.08) +
    palm(357, 217, 0.36) +
    palm(600, 190, 0.62) +
    p('M0 238Q138 171 328 226Q413 198 489 212L800 166V350H0Z', url('dunes')) +
    p('M0 257Q259 181 414 228Q473 251 339 280L603 286L800 235L800 350H0Z', '#6f3042') +
    p('M387 212Q548 240 395 270Q335 292 616 348H300Q200 315 368 265Q534 227 387 212Z', '#ffa955') +
    rep(54, (i) => stripe(254 + rand(265), 245 + rand(99), rand(46), '#ffcc7155', rand(3) + 1));
  const arch = (x, y, s) =>
    transform(
      x,
      y,
      s,
      cut('M-61 134V-14H61V134H38V59C66 24 14 13 0-5C-16 15-64 27-38 59V134Z', url('sunstone'), 3) +
        l('M-45 132V60Q-75 32 0-10Q75 32 45 60V132', '#382b52', 8) +
        l('M-45 132V60Q-75 32 0-10Q75 32 45 60V132', jade, 2) +
        rep(2, (i) =>
          at(
            i ? 46 : -46,
            0,
            r(-11, 60, 22, 72, url('sunstone'), 3, brown, 2) +
              r(-15, 59, 30, 7, brass, 2, brown, 2) +
              r(-14, 118, 28, 14, brown, 2, ink, 2),
          ),
        ) +
        r(-66, -24, 132, 13, '#22617b', 1, ink, 2) +
        row(14, -59, -18, 9, () => p('M-4 0L0-5L4 0L0 5Z', gold)),
    );
  const arcade =
    arch(401, 118, 0.93) +
    arch(303, 147, 0.73) +
    arch(511, 149, 0.76) +
    cut('M244 132L243 79L253 72L262 91L273 84L294 102L302 94L327 129Z', '#843642') +
    fracture('M350 100L363 110L357 126L371 137M455 118L434 141L446 159') +
    snappedBeam(261, 89, 33, 82, 11) +
    rubble(309, 242, 125, 24, 71, '#6f3444', '#db8259') +
    rubble(492, 241, 120, 19, 193, '#6b3940', '#e39448') +
    p('M336 189L339 203L366 207L371 235H348L349 210L331 207Z', '#652d3b') +
    palm(226, 245, 0.94);
  const rug = (x, y, s, c) =>
    transform(
      x,
      y,
      s,
      r(-23, 0, 46, 94, c, 1, ink, 2) +
        r(-20, 5, 40, 82, 'none', 1, gold, 2) +
        row(12, -22, 0, 4, () => l('M0 94V100', cream, 1)) +
        rep(3, (i) =>
          at(
            0,
            21 + i * 25,
            p('M-15 0L0-11L15 0L0 11Z', jade) + p('M-9 0L0-7L9 0L0 7Z', ink) + gleam(0, 0, 6, gold),
          ),
        ) +
        l('M-24 0H24', brass, 5),
    );
  const bazaar =
    pair(
      p('M0 0H189L174 146L152 219L179 350H0Z', '#1a1731') +
        l('M155 0L183 308M6 35L194 92', brown, 13) +
        r(141, 63, 16, 264, url('wood'), 2, night, 3),
    ) +
    l('M-30-44Q221 159 462-17M463-17Q513 104 868 3', night, 4) +
    rep(17, (i) => {
      const x = 94 + i * 19;
      const y = -44 + (406 * (x + 30)) / 492 - 379 * ((x + 30) / 492) ** 2;
      return at(x, y, p('M-8-2L9-2L-3 17Z', pick([ruby, brass, jade, gold])));
    }) +
    p('M-5-5H171Q197 110 294 146Q213 208 125 172L0 166Z', '#422464') +
    p('M117 0H147Q156 121 262 161Q202 180 179 178Z', '#7149ae') +
    p('M0 85Q161 208 291 146L289 158Q127 241 0 130Z', '#231e4a') +
    l('M-8 81Q147 206 290 146M-4 126Q133 241 289 158', gold, 3) +
    r(267, 159, 9, 161, brown, 1, ink, 2) +
    transform(61, 172, 0.94, shelves(b, 0, 0, 204, 3, 0.09)) +
    r(36, 307, 240, 49, url('wood'), 2, ink, 3) +
    l('M30 305H279', gold, 4) +
    sepiaPage(142, 302, 5, 1.2) +
    sepiaPage(101, 321, 1, 1.5) +
    candle(234, 283, 0.89) +
    at(203, 306, spin(-35, 0, 0, p('M0 0Q-36-47 10-67Q22-27 0 0', cream) + l('M10-62L0 8', brown, 2))) +
    p('M604 0H815V119Q690 170 518 100Q601 82 604 0Z', '#9f263f') +
    l('M512 104Q661 170 808 119M514 111Q650 176 808 132', gold, 4) +
    rug(625, 140, 1.21, '#73304a') +
    rug(721, 141, 1.69, '#282653') +
    lantern(121, 97, 1.04) +
    lantern(572, 166, 0.87) +
    snappedBeam(637, 325, -120, 107, 13) +
    rubble(626, 325, 174, 25, 774, '#402338', '#a5564b');
  return [defs, desert + arcade + bazaar + motes(153, [gold, cream, '#f69869'])];
}
