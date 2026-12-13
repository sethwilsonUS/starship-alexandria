// Artwork uses a 96-unit field. The sole line is y=86 and remains fixed through a cycle.
const ink = '#101729',
  rim = '#fff3cf',
  brass = '#ffc865',
  light = '#ffedac',
  pink = '#f18a57';
const path = (d, c, s = 'none', w = 0) =>
  '<path d="' + d + '" fill="' + c + '" stroke="' + s + '" stroke-width="' + w + '"/>';
const stroke = (d, c = ink, w = 1.5) => path(d, 'none', c, w);
const shape = (d, c, s = ink, w = 1.5) => path(d, c, s, w);
const spot = (x, y, r, c, h = r, s = 'none', w = 0) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  r +
  '" ry="' +
  h +
  '" fill="' +
  c +
  '" stroke="' +
  s +
  '" stroke-width="' +
  w +
  '"/>';
const group = (a, b) => '<g transform="' + a + '">' + b + '</g>';
const at = (x, y, o) => group('translate(' + x + ' ' + y + ')', o);
const sparkle = (x, y, r, c = light) =>
  group(
    'translate(' + x + ' ' + y + ') scale(' + r + ')',
    path('M0-1 Q.1-.13 .84 0 Q.1.13 0 1 Q-.1.13-.84 0 Q-.1-.13 0-1Z', c)
  );
let outer = false;
const cut = (d, c, w = 1.5) =>
  outer ? shape(d, outer, outer, outer === ink ? 5.6 : 3.8) : shape(d, c, ink, w);
function shoes(sw = 1) {
  return [1, -1]
    .map((s) =>
      group(
        'translate(' + (48 + s * 8.5 * sw) + ' 86) scale(' + s + ' 1)',
        cut('M-5-13H4L5-7Q11-5 8-1Q3 .7-5-.4L-6-3Z', '#352331') +
          path('M-4-8L4-9L4-6Q1-6-3-4Z', '#99604a') +
          stroke('M-3-1.6Q2-.8 7-2', '#996349', 1) +
          stroke('M3-5L6-4', '#ffc372', 1.3)
      )
    )
    .join('');
}
function martha(a) {
  const silver = '#4b2841',
    ice = '#fff7e1',
    low = '#21162c',
    mid = '#361b30',
    shadow = '#632d2f',
    golden = '#ce7852',
    skin = '#a2523d';
  const robe =
    shoes(1.15) +
    cut('M33 59Q23 62 20 76Q46 86 77 76Q74 65 63 59Z', '#39204c') +
    path('M32 62Q28 66 24 75L37 78L44 60ZM54 61L57 78L69 76Q68 67 60 62Z', '#803d78') +
    path('M27 74L38 65L33 76ZM60 64L66 75L70 74Z', '#be659d') +
    stroke('M23 75Q47 84 74 75', brass, 1.4) +
    cut('M35 40Q14 41 16 62Q19 69 29 64L38 48L62 50L69 70L79 68Q79 43 60 40Z', '#432052') +
    path('M18 59Q19 41 35 43L27 55Z M67 44Q76 48 77 62L72 60Z', '#aa528c') +
    cut('M34 40Q42 36 60 40Q64 41 67 46C77 57 64 58 61 62Q51 67 34 62C32 59 18 57 27 46Z', '#531d51') +
    path('M32 42Q40 38 58 41L63 44Q75 54 62 57Q53 59 47 54C42 59 26 59 25 52Q24 47 32 42Z', '#a14781') +
    path('M26 51Q28 42 38 43L34 47L37 47L28 53Z M54 46L61 44L67 50L61 48Z', '#ed87a5') +
    shape('M33 40L47 54L61 40L57 38H38Z', skin, ink, 1) +
    stroke('M31 42L47 53L63 41', brass, 1.75) +
    shape('M44 52L47 50L50 52L47 56Z', brass, ink, 0.7) +
    spot(47, 52.8, 1.5, '#54ded4') +
    shape('M33 59Q48 63 63 59L62 63Q47 68 33 63Z', '#211833', ink, 1) +
    stroke('M34 62L47 64L62 62', brass, 1.3) +
    shape('M42 62L47 58L52 62L47 67Z', brass, ink, 1) +
    spot(47, 62.3, 2.4, '#139d9a', 2.7) +
    sparkle(47, 61.5, 1.4) +
    cut('M26 33Q28 31 30 34L27 39C30 37 32 41 27 44L24 49L16 48L16 40L19 36Z', skin) +
    path('M17 40Q20 36 28 33L25 38L20 43L18 44Z', golden) +
    stroke('M20 40L24 37 M22 42L25 40', shadow, 1.1) +
    cut('M14 46L25 46L28 61Q16 68 13 59Z', '#722a63') +
    stroke('M15 48L24 48', brass, 2.1);
  const hair =
    cut('M31 25Q26 15 32 11Q39 4 51 8Q63 11 61 23L53 28Z', mid) +
    path('M32 19Q32 9 44 8Q34 12 36 17Q49 8 53 12L47 15L40 20Z', '#91425a') +
    path('M48 16Q59 14 52 9Q60 10 60 18L58 23Z', low) +
    cut('M36 21L24 8L26 7L42 20Z', brass, 1.2) +
    shape('M24 5L29 7L29 12L22 11L21 7Z', brass, ink, 1.15) +
    spot(25, 8.7, 2.3, '#38bdb0') +
    stroke('M32 18Q45 13 58 16', '#311b44', 4) +
    stroke('M32 18Q45 13 58 16', brass, 1.9) +
    cut('M23 38Q22 30 26 26Q28 19 39 17Q49 11 61 18Q72 23 72 37L71 46Q66 54 61 52L35 51Q24 52 23 38Z', low) +
    path('M24 39L29 31L26 38Q33 35 34 28Q31 33 24 35Z', silver) +
    path('M64 26Q73 31 70 43L67 47L64 45Z', mid);
  const spectacles = (x) =>
    at(
      x,
      38,
      spot(0, 0, 8.8, 'none', 8.3, ink, 2.95) +
        spot(0, 0, 8.8, 'none', 8.3, brass, 1.4) +
        stroke('M-7-4Q-4-8 1-8', ice, 1.3) +
        stroke('M5.6-4L3.9-1 M6.4-2L5.2 .4', ice, 0.9) +
        eye(a, -0.25, 0.6, 2.35, 3.9)
    );
  const face =
    cut(
      'M30 35Q24 33 25 40Q26 44 31 44Q35 53 47 53Q62 54 66 44Q73 43 71 37Q70 34 66 36Q62 21 50 20Q35 19 30 35Z',
      skin,
      1.4
    ) +
    path(
      'M32 32Q42 25 49 23L61 25L66 36Q70 34 70 39L65 42Q63 52 49 52L41 50Q47 50 50 48Q60 45 55 42Q50 39 40 44Q32 45 31 40Z',
      golden
    ) +
    path(
      'M29 39Q29 43 34 43Q35 49 43 50Q38 51 32 44L28 43Q26 40 27 38Z M36 31Q41 29 51 23L63 32L65 36L48 31L36 35Z',
      shadow
    ) +
    spot(33.4, 43, 3.8, '#c96a55', 1.9) +
    spot(62, 43.5, 3.9, '#d27856', 1.9) +
    stroke('M44 46Q48 49 52 45.7Q49 51 44 46Z', '#801039', 1.25) +
    stroke('M34 31Q37 28 41 29M55 29Q59 27 62 31', silver, 2.3) +
    stroke('M45 38Q48 35 51 38 M25 36L30 37 M66 36L71 35', ink, 3.2) +
    stroke('M45 38Q48 35 51 38 M25 36L30 37 M66 36L71 35', brass, 1.4) +
    spectacles(38.1) +
    spectacles(57.9) +
    stroke('M34 36Q38 32 41 36M55 36Q59 32 62 36', ink, 1.4) +
    spot(27.6, 45.7, 2.55, brass, 2.75, ink, 1.1) +
    spot(68.2, 45.5, 2.55, brass, 2.75, ink, 1.15) +
    spot(27, 45, 0.85, ice) +
    spot(67.7, 44.8, 0.85, ice) +
    cut(
      'M24 35Q21 28 30 20Q36 16 45 16Q54 12 64 19Q74 24 71 35Q69 30 61 29Q55 28 52 22Q49 29 38 31Q32 32 31 30Q28 36 24 35Z',
      silver,
      1.1
    ) +
    path(
      'M25 34Q32 26 39 26Q34 29 31 29Q44 28 51 21Q48 29 33 31L31 29L28 34Z M53 19Q59 25 66 25L61 21L69 26L71 32L65 29Q55 28 53 19Z',
      mid
    ) +
    path(
      'M26 29Q27 19 39 18L32 25Q41 17 49 17L43 21L45 21Q40 24 32 24Z M50 17Q62 14 66 23L56 18Z',
      '#a75056'
    ) +
    stroke('M63 27L68 30', '#ffd79e', 1.3);
  const book = group(
    'rotate(17 67 61)',
    cut('M59 49Q58 46 62 46H78V71H61Q59 71 59 69Z', '#942b45', 1.6) +
      path('M61 47L77 47L77 50H61Z', ice) +
      stroke('M61 50H78M63 51V70', ink, 1) +
      stroke('M65 53H76V68H65Z', brass, 0.95) +
      path('M67 47H70V55L68 53L67 55Z', '#4cddce') +
      sparkle(70, 60, 3.4 + a.pulse * 0.4) +
      cut('M75 60Q80 60 80 65Q81 71 73 71L69 69Q66 65 71 65Q70 61 75 60Z', golden, 1.3) +
      path('M79 64Q80 70 73 70L70 68L76 67Z', skin) +
      stroke('M70 66L74 65', '#682635', 1)
  );
  const curl =
    cut('M62 17C87 24 65 47 77 48Q71 48 70 46Q67 52 75 55Q61 57 61 37Z', mid) +
    path('M67 21Q76 31 68 41Q69 33 67 21Z', '#994158');
  return (
    robe +
    group('translate(6 -1) scale(.86)', head(a, curl + hair + face, -2.7)) +
    at(0, a.breath * 0.65, swing(68, 64, a.sway * 1.6, book))
  );
}
function eli(a) {
  const coat = '#276484',
    sky = '#469cb1',
    deep = '#1f3458',
    orange = '#ea6133',
    gold = '#ffb153',
    peach = '#ffbf7f',
    skin = '#dd8650',
    shadow = '#a84a38',
    hair = '#4e2a2d',
    boot = '#66333a';
  const load = group(
    'rotate(-10 21 50)',
    cut('M14 48L13 31L25 31L27 53Z', '#8e3330') +
      shape('M16 34L22 34L24 43L16 45Z', rim, ink, 0.9) +
      cut('M24 48L25 27L37 29L36 49Z', '#178c8d') +
      shape('M28 31L35 32L33 42L27 40Z', rim, ink, 0.9) +
      cut('M13 43Q7 43 8 52L9 70Q16 76 33 72L39 45Z', '#754037') +
      path('M12 52L29 49L26 64L12 69Z', '#a75b39') +
      shape('M9 45Q18 39 32 42L31 53L23 58L10 54Z', '#d7813e', ink, 1.2) +
      stroke('M10 47L27 45', brass, 2) +
      shape('M17 43L23 42L24 63L19 66Z', boot, ink, 1.2) +
      shape('M17 53L24 52L25 58L18 59Z', brass, ink, 1) +
      stroke('M20 55L23 55', hair, 1.35)
  );
  const clothes =
    shoes(1.34) +
    at(0, a.sway * 0.6, load) +
    cut('M33 50L59 47Q73 48 77 64L68 69L69 76Q48 81 24 75L28 64L22 60Q23 52 33 50Z', deep) +
    path('M34 51Q28 56 26 59L33 65L28 74L50 76L48 57L59 55L60 76L65 75L63 58Z', coat) +
    path(
      'M36 51L27 57L31 59L34 58L32 62L39 58L39 72L47 73L46 55Z M61 51L67 54L72 62L66 66L65 61L61 61Z',
      sky
    ) +
    shape('M43 51L55 49L60 77L46 78Z', '#f9d399', ink, 1) +
    stroke('M46 59L53 59M47 64L54 64', shadow, 1.65) +
    shape('M33 67L62 68L63 73L31 72Z', boot, ink, 1) +
    shape('M47 67L54 67L54 73L47 73Z', brass, ink, 0.8) +
    stroke('M49 70H52', hair, 1.6) +
    shape('M31 51Q36 55 31 68L38 69Q42 61 38 52Z', '#965338', ink, 1.2) +
    stroke('M33 54L34 59', '#ffbf71', 1.5) +
    cut('M24 58Q25 69 33 70Q39 70 39 65L34 62L35 57Z', coat, 1.3) +
    stroke('M26 62L31 66', brass, 1.65) +
    cut('M33 56Q39 53 40 58L43 62Q42 67 37 66L32 64L31 60Z', skin, 1.35) +
    path('M38 56L40 59L35 61L33 59Z', peach) +
    stroke('M38 58L36 59', shadow, 1.3) +
    shape('M33 47L64 47L64 54L55 62L44 56L35 54Z', orange, ink, 1.4) +
    path('M36 48L57 52L63 50L60 55L53 58L44 54Z', '#ae3829') +
    stroke('M41 54L54 57L59 55', gold, 1.65);
  const face =
    cut('M29 26Q40 15 62 21Q78 24 72 42Q69 47 62 49L34 50Q25 51 24 44L28 43Q19 41 23 31Z', hair) +
    cut('M32 33Q24 33 26 39Q25 45 34 44Q39 53 54 53Q71 53 71 39Q71 26 61 23L38 25Z', skin, 1.5) +
    path('M36 35Q53 35 63 29L69 30Q72 41 66 47Q58 54 43 49L37 43Z', peach) +
    path(
      'M28 39Q27 34 34 36L36 42L32 41L31 38Z M33 34L41 28L67 24L70 33Q61 30 55 34L46 37L42 35L37 39Z',
      shadow
    ) +
    spot(41, 44, 4, '#ed8553', 2) +
    spot(66, 42, 3.5, '#ed8553', 1.7) +
    [42.5, 61.7].map((x) => eye(a, x, x > 50 ? 38 : 39.3, 2.7, 4.15)).join('') +
    stroke('M39 33Q42 31 46 33M58 32Q60 29 64 30', hair, 1.75) +
    stroke('M51 47Q56 49 59 45', '#75342d', 1.45) +
    spot(47, 44, 0.75, shadow) +
    spot(44, 45.5, 0.7, shadow) +
    spot(62, 44, 0.76, shadow) +
    shape('M25 26Q24 31 28 34L32 35L32 39Q38 39 39 32Q47 34 52 27Q55 30 59 31L57 23L41 21Z', hair, ink, 1.2) +
    path('M28 30L33 36L35 32L38 30L39 31L45 29Z', '#87422e');
  const hat =
    cut('M22 30Q18 21 28 15Q31 10 42 10Q56 4 66 15L72 23Q48 34 22 30Z', orange, 1.65) +
    path('M23 27Q21 20 31 15L42 11Q34 16 35 23L43 16L52 14L52 24L31 27Z', '#fa8737') +
    path('M23 28Q34 24 48 24L46 28L24 30Z M54 10Q66 10 71 24L64 25Q61 15 54 10Z', '#ae372c') +
    path('M24 22Q29 13 46 11Q37 13 33 16L31 19Z M43 13Q51 8 59 13L51 13L41 18Z', '#ffce73') +
    stroke('M43 12Q37 16 38 23 M53 11Q60 15 59 22', '#b2392d', 1.1) +
    cut('M40 10Q41 7 44 7L48 8L48 10Z', gold, 1.35) +
    cut('M40 25Q64 17 79 20Q84 21 80 24Q71 31 44 30L38 28Z', boot, 1.4) +
    path('M39 26Q61 19 79 21Q60 26 44 29Z', orange) +
    stroke('M42 27Q58 21 77 21', gold, 1.8) +
    shape('M44 17L48 14L54 16L54 22L46 24L43 20Z', light, '#883628', 1.25) +
    stroke('M46 19L49 20L52 17', shadow, 1.5);
  const tin = group(
    'translate(74 58) rotate(12)',
    cut('M-10-8Q0-12 10-8V8Q1 12-10 8Z', brass, 1.4) +
      path('M-9-7L8-8L9 8L-9 8Z', rim) +
      path('M-9-6L-5-5L-5 8L-9 7Z', '#cc8148') +
      spot(0, -7.5, 10, midMetal, 2.55, ink, 1.35) +
      stroke('M-6-7Q-3-9 4-8', rim, 1.25) +
      stroke('M-9 7Q0 10 9 7', ink, 1.3) +
      shape('M0 .1Q-4-3-5 1Q-6 5 1 7Q7 4 5 1Q4-2 0 .1Z', '#fa7033', '#ae3d24', 0.95) +
      path('M0-1Q-1-4 5-4Q4-1 0-1Z', '#227450') +
      spot(-2.2, 1.6, 1, '#ffeb79') +
      cut('M-9 7Q-12-1-7 0L-4 5Q1 4 1 8Q4 13-4 13Q-13 12-9 7Z', skin, 1.3) +
      path('M-8 1L-5 6L-1 6L-1 9L-7 9Z', peach) +
      stroke('M-7 10L-3 10', shadow, 1)
  );
  return clothes + head(a, face + hat, 1.45) + at(0, a.breath * 0.6, swing(65, 64, a.sway * 5, tin));
}
const midMetal = '#9abac4';

const swing = (x, y, angle, art) => group('rotate(' + angle + ' ' + x + ' ' + y + ')', art);
const head = (a, art, tilt = 1.2) => at(a.sway * 0.36, a.breath, swing(48, 52, tilt * a.sway, art));
const eye = (a, x, y, w = 2.62, h = 4.12) => {
  if (!a.lid) return at(x, y, stroke('M-2.65 1Q0 2.3 2.65 1', ink, 1.6));
  return at(
    x,
    y + (1 - a.lid) * 1.4,
    group('scale(1 ' + a.lid + ')', spot(0, 0, w, ink, h) + spot(-0.57, -1.42, 0.98, rim))
  );
};
const smile = (x = 48, y = 47) => at(x, y, stroke('M-3.2-.7 Q-.2 2.3 3.2-.7', '#652e33', 1.35));
const mitten = (x, y, normal, shade, facing = 1, scale = 1) =>
  at(
    x,
    y,
    group(
      'scale(' + scale * facing + ' ' + scale + ')',
      cut('M-4-4Q1-6 3-4L4-3Q6-.4 5 2Q2 6-3 5Q-6 5-6 2L-5-.5Q-7-1-6-3Q-5-5-4-4Z', normal, 1.4) +
        path('M-4 3Q.5 3 1 1L1-4Q6-2 4 2Q3 4 0 4Q-4 5-4 3Z', shade) +
        stroke('M-4-2 Q-3.4-1-3.7 0', shade, 1.05)
    )
  );
const leaf = (x, y, scale, angle, fill = '#87c751', shade = '#277855') =>
  at(
    x,
    y,
    group(
      'rotate(' + angle + ') scale(' + scale + ')',
      cut('M0 0Q-9-2-7-13Q5-11 0 0Z', fill, 1.2) + path('M-6-11L-.3-1Q2-9-6-11Z', shade)
    )
  );

// Imani conducts the last bar of an absent choir. Her gold comb echoes its notes.
function imani(a) {
  const gum = '#573044',
    gold = '#e68c4e',
    skin = '#ae5e4b',
    blush = '#954340',
    ochre = '#faae5e',
    dark = '#25203b',
    curl = '#513148',
    coral = '#e65147',
    wine = '#6a203d',
    ruby = '#ad2e43',
    ivory = '#fff1c2',
    satin = '#edb46d';
  const wreath =
    cut(
      'M26 54Q13 59 12 50Q7 47 12 39Q8 34 14 29Q11 19 20 17Q20 10 29 11Q36 3 43 9Q52 2 59 9Q68 6 72 15Q80 15 80 24Q87 30 83 37Q89 46 81 50Q82 59 73 60L68 59L28 54Z',
      dark
    ) +
    path('M15 42Q8 36 16 30Q15 20 23 19Q21 11 31 14Q37 5 43 11Q53 3 58 11Q67 8 70 17L59 21L34 25Z', curl) +
    path(
      'M19 36Q16 28 22 28Q21 21 28 20Q28 13 37 16Q37 11 43 13L40 15L41 19L33 21L28 27L23 29Z M56 14Q64 10 66 16L61 15L59 18Z M14 44L20 45L17 49Z',
      '#77404d'
    ) +
    stroke('M20 22Q18 24 19 27 M29 15L32 16L34 13 M73 19Q78 19 78 24 M79 42Q82 39 79 36', ochre, 1.35);
  const face =
    cut('M27 36Q25 31 29 26L61 19Q71 24 68 35Q74 33 72 40Q72 44 66 45Q60 55 44 53Q28 51 27 36Z', gum) +
    path('M28 35Q30 25 45 26Q60 20 63 27L67 36L70 36Q72 42 66 42L60 47Q55 51 42 51Q29 48 28 35Z', skin) +
    path('M29 33L42 27L58 24L62 29L55 28L46 33L40 32L33 36Z M68 40Q66 37 70 37L69 41Z', blush) +
    path('M29 36L32 31L31 41L35 46L31 43Z M54 50L59 48L61 45L63 46L60 49Z', ochre) +
    spot(34, 43, 3.7, '#d86a51', 1.8) +
    spot(58, 43, 4, '#d86a51', 2) +
    eye(a, 36.5, 38.6) +
    eye(a, 55.3, 38.9) +
    stroke('M33 33Q34 31 39 32M52 32Q56 30 59 33', dark, 1.7) +
    spot(46, 46.5, 2.2, gum, 1.15 - a.turn * 0.5) +
    stroke('M44 47Q46 48.3 47.6 47', pink, 1) +
    cut(
      'M22 33Q19 25 30 23Q27 18 36 18Q38 12 46 15Q53 10 58 15Q66 13 68 21Q77 23 71 32L66 38L62 33Q53 32 52 24Q47 29 41 27Q38 32 33 29Q29 36 22 33Z',
      dark
    ) +
    path(
      'M23 31Q21 27 31 24Q28 18 38 20Q40 13 46 17Q54 11 57 18L52 17L47 23L45 20Q41 27 37 24L34 28L31 26L30 30Z M56 22Q57 17 66 20L61 21Q66 26 63 29Q58 29 56 22Z',
      curl
    ) +
    stroke('M34 21Q35 20 38 21L41 18M47 17L50 16', gold, 1.2) +
    group(
      'rotate(16 68 20)',
      shape('M62 24L62 14L73 10L73 20L71 20L71 15L64 17L64 24Z', brass, ink, 1.1) +
        spot(61.5, 24.2, 3.2, brass, 2.55, ink, 0.85) +
        spot(70.7, 20.9, 3.1, brass, 2.45, ink, 0.85) +
        stroke('M64 15L71 12.8', ivory, 0.9)
    ) +
    swing(
      68,
      44,
      6 * a.sway,
      spot(68.7, 45, 1.85, light, 1.9, ink, 1) +
        shape('M68.6 46L71.8 50L68.7 54L65.6 50Z', brass, ink, 1) +
        sparkle(68.7, 49.5, 1.7, ivory)
    );
  const robe =
    cut('M23 55Q27 45 50 46L67 49L77 61L71 68L68 67L71 79Q44 84 23 77L28 61Z', wine) +
    path('M41 55L65 53L69 75L61 66L59 78L50 78L49 68L43 78L34 75Z', ruby) +
    path('M64 52L74 60L69 65L66 60L66 56L54 57L58 54Z M48 65L45 74L41 76Z', coral) +
    stroke('M26 76Q44 80 68 78', brass, 1.45) +
    shape('M34 48L30 74L39 77L48 53L56 56L57 77L66 76L61 47Z', ivory, ink, 1.25) +
    path('M61 53L65 75L57 76L61 72L58 54Z M35 53L34 74L38 75L43 57Z', satin) +
    shape('M34 50Q46 55 61 50L49 63Z', wine, ink, 1.2) +
    shape('M44 54L48 53L52 54L49 59Z', brass, ink, 0.9) +
    sparkle(61, 70, 3.8, wine);
  const score =
    cut('M28 55Q35 52 45 57Q52 52 59 55L57 70Q49 69 45 74Q40 70 29 70Z', dark) +
    shape('M45 59Q36 55 30 56L32 68Q38 66 45 71Q49 67 56 68L57 56Q52 55 45 59Z', ivory, ink, 0.8) +
    stroke('M45 59V70 M33 59L42 61M33 61L42 63M47 61L54 59M47 63L54 61', '#a96c45', 0.83) +
    spot(36, 62, 1.4, dark, 1) +
    spot(41, 64, 1.35, dark, 1) +
    spot(51, 62, 1.45, dark, 1) +
    stroke('M37 62V59M42 64L42 61M52 62L52 58', dark, 1) +
    cut('M27 57Q20 66 29 72L36 68L30 60Z', ruby) +
    mitten(33, 66, skin, gum, 1, 0.84);
  const hand =
    cut('M64 60Q65 71 75 69L82 61L75 55L69 61Z', wine) +
    path('M66 61L71 64L76 59L79 63Q71 72 66 65Z', coral) +
    shape('M73 58L76 54L84 58L81 63Z', ivory, ink, 1.1) +
    cut('M78 52L84 26Q85 24 85.6 26L81 53Z', ivory, 1.05) +
    shape('M77 49L82 49L80 57L75 56Z', brass, ink, 1.15) +
    cut('M74 52Q72 49 76 48L78 50L81 46Q86 45 86 49Q87 55 81 58L76 56Z', skin, 1.35) +
    path('M81 47Q87 46 85 51L82 56L82 52L83 50Z', ochre) +
    stroke('M77 50L79 52M81 49L84 50M80 51L83 52', gum, 1.05);
  return (
    head(a, wreath, -1.75) +
    shoes(1.12) +
    robe +
    head(a, face, -1.75) +
    at(0, a.breath * 0.55, score) +
    swing(66, 61, a.pulse * 4.5, hand)
  );
}

// Anselm turns a salvaged fragment of stained glass under his conservation brush.
function anselm(a) {
  const blue = '#36446b',
    mid = '#517295',
    sky = '#80b8ce',
    night = '#292241',
    skin = '#db8a5e',
    warm = '#ffcc89',
    ear = '#b5634a',
    white = '#fff1c8',
    ash = '#c2d5d2',
    iron = '#6f8295';
  const robe =
    cut('M23 47Q36 35 65 44Q81 54 77 69L68 71L73 79Q44 84 24 79L26 70L15 66Q13 52 23 47Z', night) +
    path('M29 51L60 48L66 55L67 77L54 79L53 66L50 71L47 79L27 77L31 67L26 57Z', blue) +
    path('M28 55L32 59L40 61L35 66L34 76L30 77Z M57 67L61 63L65 76L60 76Z', mid) +
    stroke('M29 77L67 78M32 63Q48 67 64 63', brass, 1.35) +
    shape('M57 63Q60 67 60 74L55 73L54 64Z', warm, ink, 1.1) +
    spot(57, 65, 2, brass, 2.1, ink, 1) +
    cut('M18 51Q26 20 40 13L46 7Q49 5 54 10Q73 22 77 44Q82 51 75 56L69 54L59 61L36 60Q17 57 18 51Z', blue) +
    path(
      'M20 48Q28 17 47 10L52 10L47 14L53 14L62 20L36 34L24 49L31 55Q24 54 20 48Z M65 24Q76 37 74 48L61 56L63 51L69 47Z',
      mid
    ) +
    path('M24 35L29 23L45 12L39 18L36 23L31 25Z M51 10L65 21L57 18Z', sky) +
    shape('M23 44L32 24L46 17Q49 15 54 19L67 30L72 44L56 56L41 58L27 52Z', night, ink, 1.3) +
    stroke('M24 43Q35 18 49 16Q62 21 71 41', brass, 1.3);
  const face =
    cut(
      'M31 39Q30 22 47 22Q67 20 65 39Q69 35 71 40Q72 46 66 47L54 54L39 52L31 46Q25 46 26 39Q27 36 31 39Z',
      skin
    ) +
    path('M33 41Q31 31 40 26L51 23Q66 23 64 36L63 45L46 47L39 44L33 45Z', warm) +
    path('M31 44L27 41L29 39L31 40Z M66 45L67 39L70 40Z M32 38Q31 25 47 24L37 29L40 30L35 34L35 39Z', ear) +
    spot(48, 27, 7, white, 1.6) +
    cut('M31 36Q29 33 33 29L36 26L39 29L34 34L33 43L30 46Z', ash, 1.1) +
    cut('M60 27Q68 29 66 42L63 47L62 34L57 30Z', ash, 1.1) +
    spot(38, 43, 3.4, '#f59267', 1.75) +
    spot(60, 43, 3.4, '#f59267', 1.7) +
    eye(a, 39.2, 39, 2.43, 3.55) +
    eye(a, 56.6, 39, 2.43, 3.55) +
    shape('M34 34Q38 31 43 31L43 34L35 36Z', white, ink, 1) +
    shape('M53 31L59 32L62 35L54 34Z', white, ink, 1) +
    cut('M31 41L38 48L48 44L59 47L65 40L65 51L61 50L59 56L56 55L48 63L38 57L36 58L32 51L30 52Z', iron, 1.4) +
    path('M32 44L39 48L51 45L60 48L63 45L61 50L57 53L57 51L48 60L48 55L45 57L36 51L35 54Z', ash) +
    path('M49 52L54 51L48 57L48 55L44 54L41 52Z', white) +
    spot(48, 49, 4, '#734149', 1.9) +
    shape('M48 44Q44 40 38 46L34 46Q38 53 48 47Q58 52 62 45L57 46Q52 41 48 44Z', white, '#503343', 1.15) +
    path('M44 43Q48 46 53 43Q52 40 49 40Z', skin) +
    stroke('M45 43Q48 45 51 43', ear, 1.1);
  const glass =
    cut('M17 61L11 44Q12 34 20 28Q31 35 32 44L26 62Z', brass, 1.4) +
    shape('M18 58L13 43Q16 33 20.5 31Q29 36 29 44L25 59Z', '#2276a2', ink, 1) +
    path('M14 43L17 36L20 42L27 39L29 45L17 54Z', '#52dac8') +
    path('M20 32L23 37L19 41L16 37Z M17 47L21 51L18 56Z M23 51L27 48L24 57Z', '#fd8252') +
    stroke('M13 44L20 40L29 43M14 48L22 51L28 48M21 51L22 58', ink, 1.1) +
    shape('M20 38L26 44L21 51L16 45Z', '#b04a60', ink, 1) +
    sparkle(21, 44.6, 5.3 + a.sway, white) +
    stroke('M13 40L17 34', white, 1.15);
  const left =
    cut('M28 52L34 61L26 71Q11 70 12 55L24 51Z', blue) +
    path('M15 60Q18 66 29 63L26 68L19 68Z', mid) +
    stroke('M13 59L25 62L30 56', brass, 1.6) +
    glass +
    mitten(20, 58, warm, ear, -1);
  const brush = group(
    'rotate(18 74 57)',
    cut('M73 48L74 70Q76 74 77 70L77 47Z', '#ae5143', 1.05) +
      cut('M72 43Q69 38 75 27Q75 31 79 36L78 44Z', warm, 1.15) +
      path('M75 31L76 40L72 39Z', white) +
      shape('M71 41L79 41L77 49L73 49Z', brass, ink, 1.1) +
      stroke('M72 44L78 44', ear, 0.95)
  );
  const right =
    cut('M67 55Q60 63 62 68L71 72Q84 68 79 57Z', blue) +
    path('M64 68L70 68L79 62Q77 68 71 70Z', mid) +
    stroke('M66 58L64 63L73 69', brass, 1.4) +
    swing(74, 57, a.sway * 10, brush) +
    mitten(75, 58, warm, ear);
  return (
    shoes(1.3) + robe + head(a, face, -1.5) + swing(24, 61, a.sway * 3, left) + at(0, a.pulse * 0.75, right)
  );
}

// A guide's pennant and hand-folded campus plan for Cora.
function cora(a) {
  const rust = '#94323a',
    shadow = '#54223c',
    copper = '#d24b29',
    hair = '#ff802f',
    sun = '#ffc354',
    maroon = '#842243',
    rose = '#c63751',
    scarlet = '#f36653',
    forest = '#125066',
    sea = '#168f87',
    mint = '#50d6b6',
    skin = '#ffd296',
    under = '#d07953',
    cream = '#fff1be';
  const tail = swing(
    34,
    18,
    -a.sway * 6,
    cut('M40 22Q31 7 21 12Q7 13 13 30Q18 38 10 45L15 45L11 49Q21 54 30 47Q36 43 29 37Q34 28 40 22Z', rust) +
      path('M31 25L25 30Q22 38 26 41L21 41L23 44Q18 46 14 44Q19 39 15 31Q8 12 28 13L33 17Z', copper) +
      path('M14 26Q11 14 25 14L30 17L26 16Q17 21 19 30L22 39L18 36Z', hair) +
      stroke('M15 22Q14 17 22 15 M17 42L19 39', sun, 1.5) +
      cut('M30 16Q26 9 31 6L39 13L46 9L43 20L37 22L28 24L30 18Z', cream, 1.3) +
      path('M38 16L32 10L35 16L30 22L40 19L44 12Z', sun)
  );
  const jacket =
    cut('M24 51L55 45Q73 48 75 61L65 68L68 76L30 80L23 74L28 63L19 67Q18 58 24 51Z', shadow) +
    path('M26 56L34 49L53 50L67 53L71 63L63 67L65 74L53 77L51 68L48 65L45 77L26 74L32 63Z', maroon) +
    path('M36 50L53 50L60 70L52 66L46 71L30 67Z M63 51L70 55L73 60L66 62Z', rose) +
    stroke('M30 75L43 76M53 75L65 73', brass, 1.35) +
    shape('M41 54L52 53L56 63L49 77L39 74Z', forest, ink, 1.2) +
    path('M46 62L52 55L51 69L46 72Z', sea) +
    cut('M21 54Q11 58 12 65L26 71L36 64L32 58L25 60Z', maroon) +
    path('M14 64L18 58L20 60L25 64L32 61L33 65L26 68Z', scarlet) +
    cut('M60 56L69 51L75 56L76 67Q63 71 59 64Z', maroon) +
    path('M62 59L67 63L74 59L73 65L64 66Z', rose) +
    shape('M30 48L64 44L62 55L49 61L32 57Z', sun, ink, 1.4) +
    path('M32 52L56 52L60 50L59 55L49 58L35 56Z', cream) +
    stroke('M39 51L41 56M45 52L47 57M53 52L55 56', rust, 1.7) +
    swing(
      54,
      56,
      a.pulse * 4,
      shape('M49 59L58 54L66 72L56 75Z', sun, ink, 1.3) +
        path('M52 61L57 58L61 67L57 70Z', cream) +
        stroke('M53 65L60 62M55 70L62 67', maroon, 2.1)
    );
  const face =
    cut(
      'M26 43Q20 39 24 26Q22 16 36 13Q45 7 58 12Q71 14 71 23Q76 26 74 35L75 42L70 40L69 49L33 51Z',
      shadow
    ) +
    cut('M35 27L66 25Q78 46 59 51Q36 57 31 45Q24 46 24 39Q24 34 29 36Z', under, 1.5) +
    path('M29 38L27 37L27 40L31 43Z M34 36Q48 33 65 27Q69 32 68 42Q65 51 53 51L45 50L38 46Z', skin) +
    path('M39 30L68 26L69 33L63 31L54 34L46 37L44 34L35 40Z', '#f6955e') +
    spot(40, 44, 4, '#f88857', 1.65) +
    spot(64, 42, 3.8, '#f88857', 1.65) +
    eye(a, 40.7, 38.5) +
    eye(a, 60.7, 37.3) +
    stroke('M37 34L43 32M57 31Q60 27 64 30', rust, 1.7) +
    stroke('M48 46Q52 48 56 44L58 45', rust, 1.45) +
    path('M40 43H42V44H40Z M44 45H46V46.2H44Z M61 43H63V44H61Z M64 41H65V42.5H64Z', rust) +
    cut(
      'M28 33Q16 27 33 17Q36 12 45 13Q49 7 58 12Q73 13 73 33L67 30Q60 29 57 23Q53 32 40 35L43 29Q38 34 33 34L34 44L30 42Z',
      rust,
      1.4
    ) +
    path(
      'M26 28Q22 20 39 16Q46 13 53 14L58 12L68 19L70 25L64 23L58 19L52 25L46 30L46 26L33 31L31 35L31 32Z',
      copper
    ) +
    path(
      'M25 25Q28 14 49 15Q50 9 59 14L54 15Q59 15 63 20L58 17L56 20L55 18Q50 21 45 27L47 22Q38 30 29 29L34 26L27 27Z',
      hair
    ) +
    path('M28 23L34 18L46 16L39 21L35 21L37 19Z M49 14L54 12L58 14L52 14L50 17Z', sun) +
    stroke('M26 25L34 31M29 22L36 28', mint, 1.55) +
    spot(27.8, 44.3, 1.8, brass, 1.7, ink, 0.85);
  const plan = swing(
    29,
    59,
    a.pulse * 3,
    cut('M14 51L21 49L29 52L36 50L40 64L33 67L24 65L18 68Z', cream, 1.25) +
      path('M22 50L29 53L32 66L25 64Z', '#e79d55') +
      stroke('M17 56L22 54L30 60L35 56 M18 60L21 59L29 62', forest, 1) +
      spot(34, 58, 1.4, rose) +
      sparkle(23, 57, 2.5, rust) +
      mitten(19, 63, skin, under, 1, 0.94)
  );
  const banner = swing(
    72,
    58,
    -2.25 + 2.55 * a.sway,
    cut('M70 72L75 13L78 13L74 72Z', '#ba6c44', 1.2) +
      stroke('M76 40L73 68', brass, 1) +
      cut('M77 16L91 27L75 38Z', forest, 1.25) +
      path('M78 19L88 27L77 34L79 27Z', mint) +
      shape('M76 21L86 27L76 32Z', sea, ink, 0.8) +
      sparkle(80, 27, 3.8, cream) +
      cut('M74 13L77 9L80 13L77 17Z', brass, 1.12) +
      mitten(73, 58, skin, under)
  );
  return head(a, tail) + shoes(1.13) + jacket + head(a, face, 1.8) + plan + banner;
}

// Rowan carries a pocket terminal. Activity on its little screen catches the eye.
function rowan(a) {
  const skin = '#c67351',
    warm = '#f9a96b',
    shade = '#854043',
    cheek = '#d2604a',
    ice = '#d6eaeb',
    white = '#fff5d6',
    gray = '#8aa0b8',
    blue = '#424973',
    navy = '#22203d',
    dark = '#30233b',
    mint = '#53edce',
    aqua = '#0c7786',
    berry = '#b63953',
    hair = '#56334a';
  const coat =
    cut('M23 50L39 45L58 47L73 53L74 66L63 69L62 80L33 79L32 69L19 69L17 60Z', navy) +
    path('M38 51L53 51L58 76L49 74L47 78L37 77Z', blue) +
    shape('M31 61H57V67H34Z', navy, ink, 1.1) +
    shape('M40 61L48 61V67H40Z', brass, ink, 0.9) +
    stroke('M43 64L47 64', shade, 1.35) +
    cut('M34 46L44 52L40 68L36 79L17 77L20 67Q11 65 16 56Q18 50 34 46Z', gray) +
    path('M36 49L40 54L34 76L20 75L24 65L20 65L18 57L23 52Z', ice) +
    shape('M34 46L26 54L32 56L27 59L38 67L44 52Z', white, ink, 1.1) +
    cut('M52 48L61 46Q69 46 75 52L82 65L71 70L72 78L52 80L50 66Z', ice) +
    path('M60 48L71 50L77 60L68 60L67 76L57 78Z', white) +
    path('M65 58L72 54L68 62L70 77L59 77L64 73L63 65Z', gray) +
    shape('M52 49L62 46L67 53L62 55L65 59L51 68Z', white, ink, 1.15) +
    cut('M27 54Q34 54 41 65L36 71Q27 71 20 66Z', ice, 1.35) +
    path('M24 63L31 68L37 69L36 65Z', gray) +
    shape('M49 46L55 49L58 67L54 70L50 67Z', berry, ink, 1.2) +
    shape('M52 63H59V71H52Z', '#ffb643', ink, 0.95) +
    stroke('M54 65H57M54 67H56', ink, 0.75);
  const lens = (x, h) =>
    at(
      x,
      h,
      shape('M-9-5L8-5L8 3L6 6H-5L-8 4Z', warm, navy, 1.9) +
        path('M-7-4L7-4L6-2L-7 1Z', '#ffcb84') +
        eye(a, -0.6, 0.4, 2.25, 3.7) +
        stroke('M4-3L3 0M6-2L5.3-.5', white, 0.98) +
        stroke('M-8 1L-7 4L-5 5H5', '#6a4760', 1)
    );
  const face =
    cut(
      'M22 42L19 30L21 24L15 25Q17 18 25 14L23 9L33 10Q44 3 54 10Q66 6 72 14L68 14Q78 21 73 37Q78 47 68 51L66 46L56 49L31 46Z',
      dark
    ) +
    cut('M25 30Q24 43 29 46Q38 55 53 52Q58 51 64 45Q73 46 71 38Q70 33 65 36L63 22L33 20Z', skin) +
    path('M27 35L31 29L45 26L59 28L61 41L53 49Q43 55 32 46Z', warm) +
    path('M27 30Q37 31 51 23L61 24L65 34L58 36L49 29L41 33L36 32L29 35Z M65 40Q68 35 69 39L66 42Z', shade) +
    path('M60 41L61 46L53 50L56 47Z M39 51L50 50L46 52Z', hair) +
    spot(34, 44, 4, cheek, 2) +
    spot(58, 43, 3.7, cheek, 1.9) +
    stroke('M39 46Q43 48 47 46', shade, 1.4) +
    stroke('M41 37Q44 34 48 37 M60 34L67 33 M25 34L28 35', navy, 2.2) +
    lens(34, 38) +
    lens(54.1, 38.3) +
    stroke('M29 31L37 32 M50 31L55 29L59 30', dark, 1.85) +
    shape(
      'M22 30L19 24L15 25Q22 16 29 15L24 11L36 12Q42 6 50 9L57 13L55 9Q72 10 70 22L68 21L69 31L65 38L61 35L58 24L53 28L53 24Q48 29 39 29L42 26L31 29L29 26Z',
      dark,
      ink,
      1.35
    ) +
    path(
      'M19 23L31 16L29 13L38 14Q41 8 50 12L52 14L48 17L38 17L42 18L35 22L32 20L25 25L26 22Z M56 12L63 13L68 17L64 17L67 23L61 20L57 16Z',
      hair
    ) +
    path(
      'M19 23Q27 13 42 12L39 14Q45 11 55 16Q48 16 44 21L46 20Q42 26 33 27L34 24L25 28L28 22Z M62 26L67 23L64 35Z',
      gray
    ) +
    path('M20 22L32 16L44 14L38 17L49 15L40 20L42 19L32 23L35 20L28 23L31 19Z', ice) +
    stroke('M26 20L34 17 M66 18L68 20', white, 1.22) +
    spot(65.7, 44.4, 1.6, brass, 1.8, ink, 0.95);
  const terminal = group(
    'rotate(-10 27 59)',
    cut('M14 45H36L39 47V68L37 70H14L11 68V48Z', blue, 1.5) +
      shape('M14 48H36V63H14Z', navy, ink, 1.15) +
      stroke('M16 57H19L23 52L27 60L31 55H34', aqua, 1.4) +
      [18, 23, 27, 32]
        .map((x, i) => spot(x, [57, 52, 60, 55][i], 1.45 + 0.47 * Math.sin(i + Math.PI * a.pulse), mint))
        .join('') +
      stroke('M15 66H23', gray, 1.3) +
      spot(28, 66, 1.2, mint) +
      spot(33, 66, 1.1, brass) +
      mitten(34, 65, warm, skin)
  );
  const elbow =
    cut('M72 55L80 52L84 55Q85 69 75 69L66 64Z', white, 1.35) +
    path('M69 64L76 65L82 60Q80 71 69 64Z', gray) +
    shape('M69 54L80 50L83 53L72 60Z', blue, ink, 1.2) +
    cut('M68 51L58 43Q57 41 60 40L68 45L71 44Q75 44 77 49L77 53L72 56Z', skin, 1.3) +
    path('M60 42L69 47L71 45L74 47L72 53L62 45Z', warm) +
    stroke('M69 46L73 49M67 49L70 51', shade, 1);
  return (
    shoes(1.2) +
    coat +
    head(a, face, -1.18) +
    swing(32, 64, 3 * a.sway, terminal) +
    at(0, a.breath * 0.82, swing(78, 60, -3 * a.turn, elbow))
  );
}

// A new germination from the pavilion. The leaves lag behind the pot.
function noor(a) {
  const skin = '#9e4836',
    warm = '#ca6d44',
    hold = '#603140',
    gold = '#ffb83e',
    violet = '#6f3d7c',
    royal = '#3b2559',
    lilac = '#b25e98',
    orchid = '#e486a5',
    coat = '#be562e',
    saffron = '#f59033',
    bright = '#ffe36b',
    deep = '#164357',
    green = '#278467',
    mint = '#7bdd83',
    pot = '#c75139';
  const robe =
    cut('M29 48L60 42Q80 47 79 67L69 69L75 78Q57 84 26 79L28 66L22 61Z', coat) +
    path('M63 51Q76 52 77 65L67 65L71 72L62 77L36 78L34 64Z', saffron) +
    path('M62 54L71 52L75 59L68 58L62 61L67 65L65 72L59 75L55 68Z', gold) +
    cut('M38 54L50 57L64 79L38 80Z', deep) +
    path('M41 59L48 63L55 74L46 72L49 77L41 78Z', green) +
    stroke('M32 77Q60 82 71 76M58 67L64 76', bright, 1.3) +
    swing(
      69,
      52,
      -a.pulse * 5,
      cut('M64 42L74 48Q73 60 88 62L84 73Q64 70 64 42Z', royal) +
        path('M68 49L73 50Q73 59 86 63L85 69L81 64L79 67L72 61Z', lilac) +
        stroke('M84 63L81 70', gold, 1.6)
    ) +
    cut('M27 47Q50 51 65 38L72 48Q65 63 39 65L29 60Z', royal) +
    path('M36 51L67 45L69 48Q60 59 45 60L51 57L34 59Z', violet) +
    path('M36 51Q52 54 65 46Q59 55 39 57Z', lilac) +
    stroke('M40 62Q60 60 69 49', brass, 1.55) +
    shape('M55 57L61 53L64 57L60 62Z', brass, ink, 1.15) +
    spot(59.8, 57.5, 1.85, mint, 2, deep, 0.9);
  const scarf =
    cut('M28 44Q23 33 25 25L29 25Q32 10 45 10Q61 4 68 17Q76 22 74 35L77 45Q60 60 35 52Z', royal) +
    path('M27 32L31 22L34 25Q37 10 56 10Q66 12 70 22L65 21L69 32L73 32L74 43L61 49Z', violet) +
    path(
      'M31 25L34 20Q39 10 52 12Q49 14 51 15L58 10L67 17L59 15L63 18L46 18L43 23L36 25Z M67 22L73 27L71 38Z',
      lilac
    ) +
    stroke('M38 17Q42 13 47 14 M61 11L65 14 M69 23L71 27', orchid, 1.45) +
    cut('M28 36Q29 23 43 21Q58 18 65 32L64 39Q60 53 44 52Q28 49 28 36Z', skin) +
    path('M29 36L36 32L44 26L59 29L61 37L58 46L50 50L39 49L31 44Z', warm) +
    path('M29 34L34 28L50 24L60 30L58 35L54 31L50 33L45 31L39 34L38 32Z', skin) +
    spot(34, 43, 3.85, '#d95647', 1.75) +
    spot(55.5, 43.55, 4.4, '#da604d', 1.9) +
    eye(a, 35.7, 38) +
    eye(a, 54, 39) +
    stroke('M32 32Q36 30 39 32M51 33Q55 31 58 34', hold, 1.6) +
    smile(44, 46) +
    spot(46, 42, 0.95, bright, 1) +
    cut(
      'M24 34Q25 26 37 22L32 21L47 15Q54 13 66 19L61 19Q68 21 67 32L62 38Q56 32 51 31Q42 30 40 26L33 30L31 35L27 31Z',
      royal,
      1.3
    ) +
    path('M27 29L34 24L41 24L35 21L48 17L58 17L54 20L61 20L65 29L62 33L55 28L50 28L41 23Z', violet) +
    path('M29 27L43 21L57 18L50 21L57 23L46 23L58 28L47 26L41 24L35 26Z', lilac) +
    stroke('M26 34L30 28L41 24Q45 29 57 30L61 35', brass, 1.15);
  const flower = swing(
    68,
    28,
    6 * a.sway,
    leaf(67, 29, 0.84, 93) +
      leaf(68, 26, 0.86, 55) +
      [0, 72, 144, 216, 288]
        .map((angle) =>
          swing(
            66,
            26,
            angle,
            cut('M64 27Q59 20 65 18Q71 19 68 26Z', bright, 0.94) + path('M65 21L65 25L67 26Z', gold)
          )
        )
        .join('') +
      spot(66, 26, 3, coat, 3.1, ink, 0.95) +
      spot(65, 25, 1.25, light)
  );
  const sample = at(
    -0.8,
    1 + 0.75 * a.breath,
    swing(
      29,
      63,
      2 * a.sway,
      swing(
        25,
        48,
        -5 * a.pulse,
        stroke('M25 53Q25 42 17 39L20 33', ink, 3.65) +
          stroke('M25 53Q25 42 17 39L20 33', green, 1.6) +
          leaf(20, 40, 0.94, -36, mint, green) +
          leaf(20, 37, 1.25, 34, '#d5ec6a', '#53ae59') +
          leaf(23, 47, 0.73, 68) +
          leaf(23, 47, 1, -57, '#9ae968', green)
      ) +
        cut('M13 52L35 51L31 69L17 69Z', '#863441') +
        path('M15 56L33 54L30 67L21 66Z', pot) +
        path('M17 57L21 57L22 65L20 65Z', saffron) +
        cut('M11 49L36 48L37 54L12 55Z', saffron) +
        stroke('M14 51L32 50', gold, 1.2) +
        shape('M24 55L29 55L30 63L24 64Z', rim, ink, 1) +
        stroke('M26 57L27 61', coat, 1)
    )
  );
  const sleeves =
    cut('M66 60L75 60Q77 75 44 74L38 64Q58 68 66 60Z', coat) +
    path('M46 66L61 64L73 62L64 68L54 70L45 69Z', gold) +
    shape('M44 63L47 62L51 73L45 75L40 67Z', saffron, ink, 1.1) +
    stroke('M44 65L47 71', bright, 1.6) +
    mitten(40, 68, warm, skin, -1, 1.2);
  return (
    shoes(1.24) +
    robe +
    head(a, scarf + flower, -1.6) +
    sample +
    at(0, 0.6 * a.breath, mitten(17, 66, warm, skin) + sleeves)
  );
}

// Theo's battered watering can is still usable. The conservatory has claimed his hat.
function theo(a) {
  const boot = '#372742',
    moss = '#185552',
    fern = '#388350',
    lime = '#89b951',
    gold = '#ffb43f',
    sunny = '#ffe67f',
    rust = '#ad4b2d',
    clay = '#d26d32',
    skin = '#dc7d4c',
    warm = '#ffaf68',
    beard = '#71313a',
    shade = '#482333',
    cream = '#ffefbd',
    metal = '#235675',
    tin = '#3aa6b5',
    ice = '#89eded';
  const boots = [-1, 1]
    .map((side) =>
      group(
        'translate(' + (46 + side * 11) + ' 86) scale(' + side + ' 1)',
        cut('M-6-17H6V-8Q12-8 11-1Q7 1-6 0Z', boot) +
          path('M-5-14H4V-8L8-6L2-4H-4Z', fern) +
          path('M3-7L8-6L4-4L-1-5Z', lime) +
          stroke('M-4-1H8', gold, 1.15)
      )
    )
    .join('');
  const body =
    cut('M23 52Q26 44 51 45Q72 44 79 55L70 67L64 64L66 74L48 77L29 75L27 64L18 62Z', moss) +
    path('M28 51L64 50L73 54L69 62L62 59L64 72L49 74L34 73Z', fern) +
    path('M26 55L45 46L70 51L77 59L68 63L58 55L36 59L29 66Z', cream) +
    stroke('M27 60L36 52 M62 52L73 59', clay, 2.1) +
    shape('M31 49L39 47L40 59L54 60L58 49L64 50L60 62L64 73L31 75L34 65Z', moss, ink, 1.1) +
    path('M33 51L36 50L39 61L57 61L59 51L62 50L58 62L61 71L34 72L37 62Z', fern) +
    shape('M40 63H55L54 70L48 72L41 70Z', lime, moss, 1) +
    stroke('M41 65H54', sunny, 1) +
    spot(36, 59, 1.8, gold, 1.8, ink, 0.9) +
    spot(59, 59, 1.8, gold, 1.8, ink, 0.9) +
    cut('M23 50L30 52Q25 60 34 65L28 73Q12 64 17 57Z', warm) +
    path('M19 57L23 60L30 67L27 70L20 65Z', skin) +
    shape('M19 48L31 52L27 60L16 56Z', cream, ink, 1.35) +
    stroke('M19 55L26 58', gold, 1.45) +
    cut('M66 56L76 53L79 61Q81 70 68 68Z', skin);
  const face =
    cut('M22 27Q17 35 22 41Q18 46 26 51L29 49L37 54L56 55L65 51L69 45L71 47L72 32L67 25Z', shade) +
    cut('M29 31Q44 22 62 27L64 36Q71 33 71 40Q70 44 65 44L61 48L33 49L27 43Q22 43 22 39Q22 35 27 36Z', skin) +
    path('M28 34L43 31L62 33L64 42L55 46L39 47L31 43Z', warm) +
    path('M28 34L32 31L58 28L63 34L57 32L55 35L46 33L38 34L34 32Z M65 42Q65 37 69 38L67 41Z', rust) +
    spot(32, 44, 3.5, '#f6804d', 1.82) +
    spot(57, 44, 3.8, '#f6804d', 1.95) +
    eye(a, 35, 39.4, 2.65, 3.55) +
    eye(a, 54.5, 39.4, 2.65, 3.55) +
    stroke('M31 35Q33 32 39 34M51 34Q56 32 58 35', shade, 1.8) +
    cut(
      'M25 36L30 40L31 45L36 44L44 47L53 44L58 45L62 38L65 35L65 47L62 46L63 51L58 50Q54 58 49 55L44 58L38 56L32 56L31 53L26 53L28 50L24 49Z',
      beard,
      1.45
    ) +
    path(
      'M31 47L37 47L41 51L46 50L52 51L58 46L61 41L59 49L56 48L50 54L47 52L44 55L39 54L40 52L35 53Z',
      rust
    ) +
    stroke('M34 47L35 50M55 48L52 51', clay, 1.22) +
    shape('M38 47L51 47Q50 51 44 51Q40 51 38 47Z', cream, shade, 1.05) +
    path('M33 43L54 43L53 46L38 47Z', warm) +
    spot(44, 43, 2.45, skin, 1.25);
  const vine = swing(
    61,
    19,
    a.pulse * 7,
    stroke('M60 21Q59 11 70 12Q78 11 82 20', ink, 3.65) +
      stroke('M60 21Q59 11 70 12Q78 11 82 20', fern, 1.75) +
      leaf(63, 17, 0.77, 4, lime, fern) +
      leaf(68, 14, 0.88, 97, '#91d940', fern) +
      leaf(77, 14, 0.82, 157, lime, moss)
  );
  const hat =
    cut('M20 27L28 12Q36 6 57 9L63 12L70 25Z', clay, 1.5) +
    path('M23 25L29 13Q40 7 56 11L60 14L64 24Z', gold) +
    path('M30 22L34 13L45 11L40 14L51 13L39 18L38 22Z', sunny) +
    shape('M22 21Q49 16 68 20L69 27L21 28Z', moss, ink, 1.3) +
    path('M24 22L49 20L46 24L22 26Z', fern) +
    shape('M35 20L41 19L42 25L35 25Z', cream, rust, 1.1) +
    cut('M8 33Q15 24 38 24Q69 19 85 30Q81 36 65 33Q45 29 28 34Q12 38 8 33Z', rust, 1.55) +
    path('M10 33Q21 23 44 25Q65 20 83 30L72 30L56 28L29 31L24 32Z', gold) +
    path('M13 31Q22 26 44 26L40 28L47 28L23 30Z M57 25L66 24L73 27Z', sunny) +
    vine;
  const handle =
    stroke('M34 61Q38 54 51 58Q60 56 62 65', ink, 4.9) + stroke('M34 61Q38 54 51 58Q60 56 62 65', tin, 2);
  const can = group(
    'rotate(-5 46 66)',
    cut('M55 69L63 69L78 52L84 58L66 76L55 76Z', metal, 1.3) +
      path('M60 71L64 70L78 54L81 56L64 73L60 73Z', tin) +
      cut('M75 53L80 47Q86 48 89 55L83 60Z', gold, 1.3) +
      path('M77 53L80 49L84 51L81 54Z', sunny) +
      stroke('M80 49L86 55', rust, 1.3) +
      cut('M32 64Q25 58 22 65Q17 76 35 77L37 73Q24 72 28 68L34 69Z', metal, 1.45) +
      cut('M30 64Q44 59 59 64L61 77Q47 83 31 78Z', metal, 1.5) +
      path('M32 65L54 64L55 76L35 77Z', tin) +
      path('M35 65L40 64L40 76L37 76Z', ice) +
      spot(44.5, 63.5, 14.7, '#15546b', 2.85, ink, 1.2) +
      stroke('M33 63Q42 66 56 63', ice, 1.1) +
      stroke('M34 77Q42 79 58 76', gold, 1.3) +
      sparkle(47, 71, 4.8, sunny)
  );
  const arm =
    mitten(28, 66, warm, skin, -1) +
    cut('M58 56L69 50L74 56L59 64Z', cream) +
    stroke('M60 61L71 55', gold, 1.55) +
    mitten(58, 57, warm, skin);
  return (
    boots +
    body +
    head(a, face + swing(45, 29, a.pulse * 0.72, hat), 1.7) +
    at(0, a.breath * 0.44, swing(43, 59, 3 * a.sway, handle + can + arm))
  );
}

// The clear margin follows the complete pose, including its prop and hair.
const painters = { martha, eli, imani, anselm, cora, rowan, noor, theo };
export const survivorIds = Object.keys(painters);
export function survivor(id, frame = 0) {
  const t = (frame * Math.PI) / 12;
  const a = {
    breath: -1.22 * Math.sin(t),
    sway: Math.sin(t) * Math.cos(t) * 1.1 + Math.sin(t) * 0.65 + (Math.cos(t) - 1) * 0.15,
    pulse: Math.sin(t * 2),
    turn: Math.cos(t) - 1,
    lid: frame === 16 ? 0 : frame === 15 ? 0.66 : 1,
  };
  let result = '';
  for (outer of [ink, rim, false]) result += painters[id](a);
  return result;
}
