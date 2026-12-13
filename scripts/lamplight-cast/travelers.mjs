import {
  ink,
  rim,
  brass,
  light,
  path,
  stroke,
  shape,
  spot,
  at,
  sparkle,
  cut,
  shoes,
  swing,
  head,
  eye,
  smile,
  mitten,
} from './brush.mjs';

export const travelers = { nell, tomas, bea, lucien, yuna, ivo, zahra, samir };

// Nell tips a hand lamp. The light plays across the ridges of its Fresnel lens.
function nell(a) {
  const oil = '#ffb129',
    shine = '#ffed84',
    shade = '#ce5328',
    low = '#8b342c',
    sea = '#165268',
    teal = '#20999b',
    copper = '#b23d2d',
    flame = '#f27636',
    auburn = '#682534',
    skin = '#ffca99',
    blush = '#ed8358',
    cheek = '#f6a26c';
  const body =
    shoes(1.12) +
    cut('M35 45Q27 47 23 55L18 66L29 70L25 77Q47 83 70 77L67 67L77 60Q73 48 60 45Z', oil) +
    path(
      'M38 48L33 63L39 60L32 76L25 77L29 68L21 66L24 62L28 63L33 49Z M55 46L64 73L39 78Q52 81 69 76L66 66L76 60L65 53Z',
      shade
    ) +
    stroke('M30 67L32 61M64 63L67 70M50 55L54 78', low, 1.4) +
    path('M56 59L60 62L57 74L54 74Z', shine) +
    stroke('M30 75Q46 79 65 75', shine, 1.5) +
    [60, 67, 74].map((y) => spot(46, y, 1.65, sea)).join('') +
    shape('M30 48Q48 53 65 47L63 55L47 59L30 55Z', sea) +
    path('M31 50L56 53L44 56L33 54Z', teal);
  const braid = swing(
    29,
    44,
    a.sway * 4 + 1,
    cut('M27 36Q18 42 22 48Q17 51 22 56Q17 62 27 65Q32 61 31 56Q36 55 33 49L36 42Z', auburn) +
      path('M24 43L32 46L29 50L24 47Z M23 49L29 53L25 55L21 52Z M23 58L30 58L26 63Z', flame) +
      stroke('M22 56L31 57', teal, 2.4)
  );
  const face =
    cut('M24 26Q22 46 33 50L39 44L65 52Q76 48 72 28L45 19Z', auburn) +
    shape('M27 32Q26 50 45 52Q65 54 69 39L69 26L29 22Z', skin) +
    path('M29 32L28 40L33 45L32 47Q41 52 54 50L63 48Q45 57 31 47Q27 44 28 36Z', cheek) +
    path('M28 29L66 24L68 38L57 30L48 34L50 30L34 34L34 39L28 42Z', cheek) +
    shape('M24 28L57 17L70 26L68 39Q62 36 60 28Q52 32 43 32L47 28L31 36L30 42Q24 39 24 28Z', copper) +
    path('M25 30L57 22L40 29L44 26L28 35Z', flame) +
    stroke('M35 34L40 33 M55 32Q58 30 61 32', auburn, 1.65) +
    eye(a, 39, 39.4, 2.5, 3.65) +
    eye(a, 58, 38.2, 2.5, 3.65) +
    spot(34.6, 44, 3.6, blush, 1.55) +
    spot(62, 43, 3.6, blush, 1.55) +
    [34, 37, 40, 57, 60, 63]
      .map((x, i) => spot(x, 43.7 + (i % 2) * 1 - (x > 50 ? 1 : 0), 0.58, low))
      .join('') +
    stroke('M46 43Q48 42 50 43', blush, 1.55) +
    stroke('M44 46Q49 50 55 45M30 42L32 41M63 39L65 40', auburn, 1.25);
  const hat =
    cut('M20 27Q23 8 35 10Q46 4 59 9Q72 10 75 26Z', oil) +
    path('M47 8L59 10L57 12L67 17L69 27L57 25L54 15Z', shade) +
    path('M25 21Q27 11 44 11L37 14L46 13L31 18Z', shine) +
    shape('M22 21L33 19Q54 15 73 22L75 28L19 28Z', sea) +
    path('M23 22L42 19L28 25L22 25Z', teal) +
    cut('M12 32Q16 24 36 22Q62 17 81 27L86 34L83 37L71 34L65 29Q47 24 27 32Q15 37 12 32Z', oil) +
    path('M13 32Q42 19 73 27L80 28L85 34L82 36L72 33L65 28Q50 25 27 32L16 34Z', shade) +
    path('M17 30Q31 20 58 22L42 24L46 25L31 26Z', shine) +
    stroke('M76 28L80 32', shine, 1.25);
  const lamp = swing(
    71,
    53,
    a.sway * 6 + a.turn,
    stroke('M67 62Q67 51 75 52Q83 52 83 62', ink, 3) +
      stroke('M67 62Q67 51 75 52Q83 52 83 62', brass, 1.45) +
      cut('M65 63L70 58H80L85 63L83 75L85 78L83 80H66L64 78L66 75Z', sea) +
      shape('M66 64H84L82 75H68Z', '#f88928') +
      path('M67 65H83L80 74L70 74Z', '#ffcf42') +
      stroke('M68 68H82M69 71H81M69 77H80', light, 1.1) +
      sparkle(75, 69.5, 5.1 + a.pulse * 0.85, '#fffef4') +
      path('M67 62L71 59H77L73 62Z', teal)
  );
  const arms =
    cut('M29 63L34 60L38 65L33 70L24 69L20 65Z', oil) +
    mitten(34, 64, sea, ink, -1, 0.93) +
    stroke('M31 61L36 61', teal, 1.5) +
    mitten(71, 54, sea, ink, 1, 0.97) +
    stroke('M69 52L73 51', teal, 1.4);
  return body + head(a, braid + face + hat, 1.45) + at(0, a.breath * 0.65, lamp + arms);
}

// Tomás checks the painter on his life ring. A steadying tug lifts the whole ring.
function tomas(a) {
  const navy = '#193451',
    denim = '#2b6085',
    scarlet = '#e8463c',
    wine = '#85243a',
    skin = '#c87649',
    lightSkin = '#f5a65c',
    darkSkin = '#864133',
    hair = '#281e31',
    plum = '#4f2b3c',
    foam = '#fff6d9';
  const body =
    shoes(1.4) +
    cut('M34 44Q27 46 22 57L15 66Q16 74 26 73L27 78Q47 83 72 77L71 69L80 67L74 55Q72 48 61 45Z', navy) +
    path('M26 58L33 55L28 75L39 76L46 59L59 58L61 78L69 76L66 60L69 55L75 60L72 52L58 46L34 45Z', denim) +
    shape('M31 51L40 52L51 63L62 51L67 60L58 62L60 65L50 72L35 60L39 58Z', navy) +
    stroke('M29 75Q52 81 69 74', brass, 1.5) +
    [65, 72].map((y) => [42, 55].map((x) => spot(x, y, 1.9, brass, 1.9, ink, 1)).join('')).join('') +
    shape('M32 47L66 46L66 52L50 59L32 54Z', scarlet) +
    path('M33 50L61 50L44 56L33 52Z', wine);
  const tail = swing(
    64,
    54,
    5 * a.sway,
    cut('M59 54L70 49Q75 46 82 48L87 44L86 55L81 54L85 59L69 58Z', scarlet) +
      path('M61 53L81 51L79 54L84 58L70 57Z', wine) +
      stroke('M81 50L84 49', brass)
  );
  const face =
    cut('M24 27L29 21H65L74 30L71 43L65 46L26 43Z', hair) +
    shape(
      'M31 34Q22 31 23 38Q24 44 31 43Q34 52 48 53Q65 53 68 42Q75 42 74 35Q73 32 67 33L65 22L30 23Z',
      skin
    ) +
    path('M30 28L57 29L38 32L35 41L49 45L61 42L60 33L66 31L66 44Q64 52 48 52Q30 52 30 40Z', darkSkin) +
    path('M32 30L60 27L62 39L53 38L49 35L41 36L37 34L32 38Z', lightSkin) +
    stroke('M25 36L28 38M72 36L70 38', darkSkin, 1.5) +
    shape('M29 37L36 43L45 46L57 44L66 38L65 47Q62 55 48 55Q32 55 30 47Z', hair) +
    path('M31 41L40 51L41 49L53 54Q37 54 32 48Z', plum) +
    path('M43 46Q45 52 53 46Z', foam) +
    shape('M48 40Q44 38 39 42L34 41Q38 48 48 44Q60 48 63 40L57 42L51 39Z', plum, ink, 1.1) +
    spot(48, 40.3, 3.1, lightSkin, 1.9) +
    eye(a, 38, 36.5, 2.35, 3.1) +
    eye(a, 57, 36.5, 2.35, 3.1) +
    stroke('M34 31Q37 29 42 31M54 31Q58 28 61 30', hair, 2.15);
  const cap =
    cut('M23 25L16 19L19 13Q30 13 37 9Q50 3 64 11L75 15Q80 21 70 27Z', foam) +
    path('M30 23L43 16L37 17L53 10L71 15L76 19L69 26Z', '#93acbf') +
    path('M18 19L23 15L32 14L28 17L40 12L28 20Z', '#fff') +
    shape('M24 22Q50 15 71 22L70 28L24 28Z', navy) +
    cut('M23 24Q46 18 71 24L65 28L39 28L22 31L15 29Z', hair) +
    stroke('M19 28Q39 21 65 24', brass, 1.7) +
    shape('M39 15L47 12L54 15L52 22L47 25L40 22Z', navy) +
    stroke('M47 15V22M43 19Q46 25 51 19M45 17H49', brass, 1.28);
  const buoy = swing(
    27,
    62,
    -4 * a.sway + 2 * a.turn,
    cut('M13 53Q19 45 30 47Q43 51 42 64Q41 79 26 80Q10 79 9 65Q8 58 13 53Z', brass) +
      spot(25.5, 63.5, 15, scarlet, 15, ink, 1.6) +
      path('M12 68Q24 79 39 61Q40 74 26 78Q16 78 12 68Z', wine) +
      path(
        'M20 50Q25 48 29 49V59H21Z M20 77L21 68H29L30 77Q25 79 20 77Z M12 58L20 60V67L12 68Q10 63 12 58Z M31 59L39 58Q41 63 39 68L31 67Z',
        foam
      ) +
      spot(25.5, 63.5, 6.2, navy, 6.2, ink, 1.5) +
      stroke('M14 57L18 52M32 52L36 55', brass, 1.6) +
      stroke('M17 75L25 72L35 61', ink, 3.8) +
      stroke('M17 75L25 72L35 61', brass, 1.8) +
      mitten(35, 63, skin, darkSkin, 1, 1.03) +
      stroke('M31 60L36 60', lightSkin, 1.6)
  );
  const sleeve =
    cut('M73 57L80 57Q85 69 75 73L63 72L61 64Z', denim) +
    path('M79 62L76 68L65 71L75 72L81 68Z', navy) +
    stroke('M69 63L71 71', brass, 1.7) +
    mitten(63, 67, skin, darkSkin, -1) +
    stroke('M59 65L63 64', lightSkin, 1.6);
  return tail + body + head(a, face + cap, 0.85) + at(0, a.breath * 0.52, buoy + sleeve);
}

// Bea unspools a length of raspberry silk for the next costume.
function bea(a) {
  const purple = '#503279',
    iris = '#8762b9',
    silk = '#df4778',
    ruby = '#982955',
    gold = '#ee9639',
    skin = '#8f493c',
    darkSkin = '#602c33',
    highSkin = '#c16c45',
    plum = '#281c38',
    curl = '#4c2e52',
    sheen = '#90516a';
  const skirt =
    shoes(0.97) +
    cut('M35 46L60 46L63 59Q73 66 78 75Q50 84 20 75Q26 63 34 59Z', purple) +
    path('M29 74L39 60L33 73L42 62L40 76Z M53 63L59 74L54 72Z M64 64L74 74L66 71Z', iris) +
    stroke('M24 74Q46 81 74 74', brass, 1.5) +
    shape('M30 47L49 53L62 46L60 59L48 70L34 60Z', silk) +
    path('M38 56L48 59L59 53L58 59L47 68L47 62Z', ruby) +
    stroke('M34 58L47 63L60 58', brass, 2.2) +
    shape('M43 62L47 58L51 62L47 66Z', '#54e2c0', plum, 1.1);
  const shoulder = (x) =>
    at(
      x,
      51,
      cut('M-9 2Q-10-8 0-8Q10-7 8 2L6 7H-6Z', purple) +
        path('M-7 3Q-8-6 0-6L-4 2L0-1L-1 5Z', iris) +
        stroke('M-6 6H6', brass, 1.7)
    );
  const puff = swing(
    60,
    26,
    a.sway * 2,
    cut('M51 22Q43 12 54 10Q58 4 65 8Q73 5 76 13Q85 14 81 22Q86 29 77 32Q76 39 67 35L57 31Z', plum) +
      path(
        'M53 20Q48 12 56 12Q58 6 64 10Q72 7 74 14Q82 16 78 22Q84 28 73 29Q77 23 68 23L65 17L59 18Z',
        curl
      ) +
      stroke('M53 16L56 13L60 14M63 11L68 11L70 14M72 17L76 18L77 21', sheen, 1.65)
  );
  const face =
    cut(
      'M25 48Q14 45 19 36Q14 28 23 24Q20 17 29 16Q32 8 41 12Q51 6 57 15Q65 12 70 22Q78 24 74 33Q80 42 70 47L64 48L32 47Z',
      plum
    ) +
    shape('M26 33Q21 32 23 39L29 42Q33 53 47 53Q62 53 67 42Q75 41 72 34L66 32L58 20L31 23Z', skin) +
    path(
      'M32 28L32 40L37 48L47 52L35 49L29 43L26 38L24 37L27 35L30 37Z M62 31L66 38L63 44L56 50L58 46Z',
      darkSkin
    ) +
    path('M34 29L49 29L56 28L61 33L51 31L38 32L33 36Z', highSkin) +
    shape(
      'M24 37Q14 28 25 25Q22 18 32 18Q33 11 41 14Q49 8 54 17Q64 13 68 23Q76 26 67 38Q60 38 59 29Q53 30 50 25Q47 31 39 29Q37 34 31 34L30 39Z',
      plum
    ) +
    path(
      'M21 31Q21 25 29 26Q25 19 34 20Q35 13 42 17Q49 10 53 19Q64 16 66 25Q59 21 56 25Q49 19 44 24Q33 26 32 30L29 29Z',
      curl
    ) +
    stroke('M26 27L30 27L31 24M35 21L38 18L41 19M46 17L49 16L51 19M57 20L60 20', sheen, 1.6) +
    stroke('M34 35Q37 32 41 34 M53 32Q57 29 61 33', plum, 1.65) +
    eye(a, 38, 39.2, 2.65, 3.8) +
    eye(a, 56.5, 38.6, 2.65, 3.8) +
    (a.lid ? stroke('M33 36L37 38M58 37L61 35', ink, 1.35) : '') +
    spot(34, 44, 3.4, '#b74a49', 1.5) +
    spot(61, 43, 3.4, '#b74a49', 1.5) +
    stroke('M45 42L47 42', highSkin, 1.6) +
    shape('M42 46L47 46L52 45Q49 51 42 46Z', rim, darkSkin, 1.25) +
    [26, 69]
      .map((x) =>
        swing(
          x,
          41,
          -4 * a.sway,
          spot(x, 42, 1.7, brass, 1.7, ink, 1) +
            shape(`M${x} 43l3.5 5-3.5 4-3.5-4Z`, '#53e5be', ink, 1.3) +
            sparkle(x, 47, 1.9)
        )
      )
      .join('');
  const pins =
    stroke('M64 25L77 13M65 21L80 23', brass, 1.65) +
    spot(77, 13, 2.75, silk, 2.75, ink, 1.25) +
    spot(80, 23, 2.7, '#61f0c5', 2.7, ink, 1.25) +
    spot(76, 12, 1, rim) +
    spot(79, 22, 1, rim) +
    shape('M60 25L64 18L69 24L65 31Z', brass) +
    path('M63 25L64 21L67 24L65 28Z', ruby);
  const tape =
    shape('M31 50L37 53Q31 65 43 69L40 74Q26 70 31 50Z', brass, ink, 1.15) +
    stroke('M31 55H34M31 60H33M32 65L35 64M35 69L37 67M39 72L40 70', plum, 1.2);
  const spool = swing(
    25,
    58,
    a.sway * 5 - 10,
    cut('M11 46H30V50H28V65H31V69H10V65H13V50H11Z', gold) +
      path('M12 47H28V49H12Z M12 66H26V68H12Z', light) +
      shape('M13 50H28V65H13Z', silk, ink, 1.2) +
      path('M23 51H27V64H20Z', ruby) +
      stroke('M14 53L25 56M14 57L26 54M14 59L23 61M14 62L20 60', '#ffac96', 1.35) +
      mitten(27, 64, skin, darkSkin, -1) +
      stroke('M23 62L26 61', highSkin)
  );
  const thread = `M16 60C20 ${88 + a.breath} 53 ${82 + a.pulse * 2} 71 62`;
  const arm =
    cut('M59 55L70 54L75 62L69 68L59 64Z', iris) +
    stroke('M62 57L70 55', brass, 2) +
    mitten(72, 62, skin, darkSkin, -1) +
    stroke('M68 60L72 59', highSkin);
  return (
    skirt +
    at(0, a.breath * 0.53, shoulder(29) + shoulder(65) + tape) +
    head(a, puff + face + pins, 1.6) +
    at(0, a.breath * 0.58, stroke(thread, ink, 3.65) + stroke(thread, silk, 1.85) + spool + arm)
  );
}

// Lucien rehearses with a comedy mask. The smile looks over his own shoulder.
function lucien(a) {
  const hair = '#201a35',
    indigo = '#3d3058',
    silver = '#a3a2c2',
    cuff = '#fff9dc',
    cool = '#9faabe',
    wine = '#722044',
    red = '#cc303f',
    skin = '#ffbe83',
    shade = '#c66b47',
    blush = '#ef8058';
  const tails =
    shoes(0.98) +
    cut('M38 45L59 46L71 54L76 65L66 69L72 81L54 76L49 70L44 76L26 81L30 69L18 66L26 51Z', hair) +
    path('M30 78L39 66L39 75Z M56 64L68 78L57 74Z', wine) +
    path('M23 58L30 52L34 60L28 61L30 63L22 65Z M63 54L70 58L72 65L66 62L62 64Z', indigo) +
    shape('M34 47L61 46L56 63L48 73L40 63Z', cool) +
    path('M35 48H56L48 70Z', cuff) +
    shape('M34 48L27 57L35 56L33 62L48 73Z M61 47L68 55L62 55L64 60L48 73Z', indigo) +
    stroke('M35 56L45 68M60 54L52 66', brass, 1.2) +
    shape('M37 49L48 53L57 49L59 60L48 56L37 60Z', red) +
    path('M39 56L47 54L57 57L48 55Z', wine) +
    spot(48, 54, 2.5, brass, 2.5, ink, 1.35) +
    spot(48, 62, 1.3, hair) +
    spot(48, 66, 1.3, hair);
  const face =
    cut('M23 31L31 16L56 13L71 24L73 41L67 47L61 43L27 43Z', hair) +
    shape('M29 31Q23 31 24 38L30 42Q32 50 47 52Q64 52 67 41Q74 40 73 34L65 31L59 21L31 22Z', skin) +
    path(
      'M28 28L54 22L43 33L45 29L35 34L32 40L30 37L26 35Z M59 25L65 35L63 43L59 48L48 51L58 51L66 45L70 36L66 39L65 27Z',
      shade
    ) +
    stroke('M34 32Q39 28 42 31M54 33L60 31', hair, 1.7) +
    eye(a, 39, 37.2, 2.5, 3.8) +
    eye(a, 57, 38, 2.5, 3.8) +
    spot(34, 42, 3.45, blush, 1.25) +
    spot(61, 42, 3.45, blush, 1.25) +
    stroke('M46 42L48 43', shade, 1.3) +
    spot(49, 46.5, 2.3, wine, 1.3) +
    spot(56.5, 45, 0.76, hair);
  const hairdo =
    cut(
      'M27 39L20 30L22 25L15 26Q18 16 31 14L25 9L44 11Q55 5 60 14Q68 11 75 20L70 20L75 27L67 40L63 32Q59 30 56 22Q48 30 32 31L37 26L29 31Z',
      hair
    ) +
    path(
      'M20 23L39 16L32 12L44 14Q54 8 57 15L49 16L48 19L38 18L32 22L35 18Z M60 16L69 18L66 20L71 26L65 33L65 26Z',
      indigo
    ) +
    path('M22 22L35 17L32 20L46 16L41 20L50 18Q39 27 29 27L35 23Z', silver) +
    stroke('M28 22L34 20M38 21L41 20', rim, 1.1);
  const script = swing(
    32,
    66,
    a.sway * 2 - 13,
    cut('M16 53L36 52L34 76L14 74Z', red) +
      shape('M17 54L35 53L34 57L16 57Z', cuff, ink, 1.1) +
      path('M19 58L34 57L33 75L18 73Z', wine) +
      stroke('M20 59L32 59L31 72L19 71Z M23 63L29 63M24 66L28 66', brass, 1.15) +
      mitten(17, 66, skin, shade, 1, 0.92)
  );
  const mask = swing(
    72,
    67,
    5 + a.sway * 4 + a.turn,
    cut('M70 44L73 44L75 74H71Z', brass) +
      cut('M62 36Q74 40 85 34L84 45Q83 56 75 57Q64 55 62 36Z', cuff) +
      path('M82 37L85 36L83 46Q80 53 75 56Q69 53 68 49L74 52L73 41L78 44L77 41Z', '#da9252') +
      stroke('M66 44Q68 40 71 43M76 42Q78 38 81 41', hair, 1.6) +
      shape('M69 47Q74 49 80 45Q76 56 69 47Z', wine, hair, 1.15) +
      sparkle(66, 39.5, 2.6, '#fff') +
      shape('M61 65L67 60L71 70L66 72Z', cuff) +
      mitten(72, 64, skin, shade, -1, 0.93)
  );
  return tails + head(a, face + hairdo, 1.6) + at(0, a.breath * 0.62, script + mask);
}

// Yuna rocks a glass plate across the light. Bright stars come and go on the emulsion.
function yuna(a) {
  const night = '#182345',
    indigo = '#354376',
    midnight = '#211c36',
    blue = '#4773ab',
    sky = '#75dcef',
    ice = '#dcfffb',
    snow = '#fff9e1',
    scarlet = '#e53a5f',
    shadow = '#8b2754',
    skin = '#ffcd9d',
    shade = '#d77855',
    blush = '#f58d64';
  const boots = shoes(1.16) + stroke('M33 78L45 78M51 78L64 78', sky, 2);
  const parka =
    cut('M29 47Q21 52 18 69L25 71L23 76Q48 85 74 76L71 71L80 68Q79 54 65 47Z', blue) +
    path('M25 55L30 60L25 69L21 68Z M34 58L44 60L37 76L28 74Z M64 57L77 64L69 64L69 72L64 72Z', sky) +
    path('M58 54L62 72L42 79L70 76L66 61L77 66L73 56Z', indigo) +
    shape('M24 72Q47 79 72 72L74 76Q51 84 23 76Z', ice) +
    stroke('M48 59V75M39 64H58M39 70H58', night, 1.7) +
    stroke('M43 64H53M43 70H53', brass, 2.15);
  const scarf = swing(
    66,
    52,
    5 * a.sway + 1,
    cut('M57 51L68 49Q77 58 86 54L87 67Q77 63 67 65Z', scarlet) +
      path('M66 54Q74 60 86 58V66L69 63Z', shadow) +
      stroke('M81 55L82 65M78 56L79 62', brass, 1.55)
  );
  const hood =
    cut(
      'M19 33Q16 26 23 23Q23 16 31 16Q33 10 40 11Q49 4 56 10Q63 9 66 15Q75 16 75 23Q82 26 78 34Q84 40 78 45Q79 52 71 54Q68 60 60 57H35Q28 59 24 53Q16 52 18 44Q12 40 19 33Z',
      blue
    ) +
    shape(
      'M19 35Q18 29 25 25Q25 19 32 18Q36 13 42 14Q49 9 55 14Q61 12 64 18Q71 18 72 26Q79 27 76 34Q81 42 75 45Q76 51 69 51Q66 58 59 54H36Q29 57 26 51Q20 51 21 44Q15 41 19 35Z',
      snow,
      night,
      1.2
    ) +
    path(
      'M21 35L24 35L22 40L28 43L26 46L36 49L59 49L70 42L71 36L72 39L74 29L73 35L76 35L77 41L73 44L74 47L67 51L61 54L35 53L29 52L27 49L24 49L23 42L19 40Z',
      '#98d0df'
    ) +
    path('M23 27L31 20L30 23L42 15L51 13L37 20L39 16L33 26Z', ice);
  const face =
    shape('M26 39Q24 21 44 17Q61 15 68 29L72 46Q65 52 60 48L36 51L26 47Z', midnight) +
    shape('M29 33Q30 52 48 52Q65 52 67 35L64 28L31 25Z', skin) +
    path('M33 33L44 33L48 30L46 35L57 34L61 31L64 40L60 48Q65 46 66 37L64 26L29 27L32 41Z', shade) +
    shape(
      'M26 38Q24 25 38 20Q54 12 64 26L68 43L65 48L61 32L57 28L57 32H46L48 27L43 32L35 31L34 44L31 48L27 44Z',
      midnight
    ) +
    path(
      'M29 36Q28 19 49 19L39 23L44 23L38 25L37 29L31 28Z M53 20L61 24L64 32L55 25Z M30 42L32 39L31 45Z',
      indigo
    ) +
    stroke('M34 26L37 24M41 22L46 21', blue, 1.4) +
    stroke('M36 35L41 34M53 34L58 34', midnight, 1.25) +
    eye(a, 39, 39.7, 2.7, 3.56) +
    eye(a, 56, 39.3, 2.7, 3.56) +
    spot(35.5, 44.2, 2.85, blush, 1.25) +
    spot(59.5, 43.9, 2.85, blush, 1.25) +
    smile(48, 47) +
    shape('M61 27L64 21L66 26L71 28L66 30L64 35L62 30L57 29Z', brass, night, 1.15) +
    sparkle(64, 28, 3.3, snow);
  const muffler =
    shape('M29 48L48 52L66 48L67 55L48 61L30 56Z', scarlet) +
    path('M31 51L47 56L64 51L64 54L47 60L32 55Z', shadow) +
    stroke('M37 53L46 55', brass, 1.4);
  const plate = at(
    2,
    0,
    swing(
      29,
      64,
      a.sway * 5 - 12,
      cut('M9 45H34V72H9Z', sky) +
        shape('M11 47H32V70H11Z', night, indigo, 1) +
        path('M12 48H30L12 62Z', indigo) +
        spot(21, 56.5, 6.6, ice) +
        spot(23, 55, 5.1, sky) +
        path('M16 56L26 53L25 55L29 56L20 60L21 58Z', night) +
        sparkle(14, 51, 2.1 + 0.5 * a.pulse, snow) +
        sparkle(27, 63, 3.1 - 0.65 * a.pulse, sky) +
        spot(14, 61, 1, snow) +
        spot(29, 50, 0.83, snow) +
        spot(22, 67, 0.87, snow) +
        stroke('M11 48L22 48M11 51V57', ice, 1.4) +
        mitten(18, 69, indigo, night, 1, 1.1) +
        stroke('M14 66L17 65L19 66', sky, 1.6)
    )
  );
  const hand = swing(
    67,
    66,
    -7 * a.sway + 2 * a.turn,
    cut('M78 64L72 73L59 67L59 60L68 60Z', blue) +
      shape('M61 58L68 60L64 70L57 66Z', ice) +
      mitten(55, 60, indigo, night, -1, 1.06) +
      stroke('M51 58L54 57L56 58', sky, 1.5)
  );
  return boots + scarf + parka + head(a, hood + face + muffler) + at(0, a.breath * 0.62, plate + hand);
}

// Ivo works the seized dome bearing loose, one small turn at a time.
function ivo(a) {
  const copper = '#bb4526',
    orange = '#ff772e',
    ginger = '#8d3330',
    tan = '#ffa958',
    leather = '#68353a',
    skin = '#ffbd82',
    shade = '#dc7852',
    steel = '#84a7bd',
    gleam = '#fffad8',
    cold = '#426385',
    ocean = '#148aa1',
    turquoise = '#73f5de',
    wool = '#ffe0a2';
  const jacket =
    shoes(1.4) +
    cut('M33 45Q20 45 16 63L20 72L25 72L25 77Q44 82 72 77L72 71L82 64L75 49L65 44Z', orange) +
    path('M21 57L29 51L26 65L31 63L33 56L38 59L34 76L26 75L26 67L18 63Z M55 65L57 76L68 74L64 56Z', tan) +
    path(
      'M18 64L25 65L21 70L25 71L27 76L36 68L32 77L57 78L70 76L70 67L79 64L75 54L71 60L66 55L61 62L68 69L52 71L43 57L40 59L37 65L26 64Z',
      copper
    ) +
    stroke('M47 55V78M30 70L34 60M66 61L70 69', leather, 1.5) +
    shape('M25 69Q45 74 71 69L72 75Q48 81 25 75Z', leather) +
    shape('M40 71L53 71V78H40Z', brass, ink, 1.2) +
    stroke('M44 74H49', leather, 1.6) +
    shape('M29 47L63 44L70 50L57 64L46 57L37 64L24 50Z', wool) +
    path('M28 51L41 58L37 62Z M55 58L67 51L57 62Z', steel);
  const beard =
    cut('M25 35Q21 25 31 17L28 12L42 13L51 7L55 12L63 10L65 15L73 17L70 20L76 27L71 35Z', ginger) +
    path('M31 16L44 15L50 10L49 16L60 13L55 19L30 23Z', orange) +
    path('M42 14L50 10L45 15L51 14L45 18L36 19Z', gleam) +
    shape(
      'M27 29L68 28L70 37Q76 34 74 40L68 44L67 52L61 51L59 57L52 56L48 60L37 55L30 55L29 47L23 46Z',
      ginger
    ) +
    path(
      'M25 39L34 47L32 50L42 50L47 56L50 54L56 55L60 48L66 46L61 46L58 52L54 51L51 55L43 50L35 48L28 38Z',
      orange
    ) +
    path('M25 31L29 42L35 48L32 42L40 45L33 37Z M63 36L67 43L62 49L62 45L56 49Z', wool);
  const face =
    shape('M29 25Q26 40 35 45L48 48L63 44L68 28Z', skin, leather, 1.2) +
    path('M30 29L46 31L33 35L32 41L30 39Z M60 29L66 30L64 41L59 42L61 35L52 32Z', shade) +
    eye(a, 38.5, 38.5, 2.45, 3.55) +
    eye(a, 57, 38.5, 2.45, 3.55) +
    stroke('M34 33L41 34M54 34L60 32', ginger, 2.5) +
    shape('M40 47Q48 58 56 46Z', gleam, leather, 1) +
    shape('M48 41Q43 39 38 44L32 43Q36 54 48 47Q62 53 66 42L58 44Q53 39 48 41Z', orange, leather, 1.3) +
    path('M35 45L42 45L45 43L42 47L38 48Z M54 45L59 46L63 44L60 47L56 47Z', tan) +
    spot(48, 42, 4.1, shade, 2.6) +
    spot(47, 41, 1.45, light, 0.75);
  const goggles =
    cut('M22 21L39 20L62 18L73 20L74 29L59 28L40 29L22 31Z', leather) +
    path('M23 23L70 20L71 23L24 27Z', tan) +
    [36, 59]
      .map((x, i) =>
        at(
          x,
          24 - i,
          spot(0, 0, 10.05, brass, 8.8, ink, 1.8) +
            spot(0, 0, 7.4, ocean, 6.35, leather, 1.5) +
            path('M-6 1Q-7-5 1-6L5-4L-3 5Z', turquoise) +
            stroke('M-5 0L-2-3M-3 2L1-2', gleam, 1.3)
        )
      )
      .join('');
  const wrench = swing(
    75,
    61,
    a.sway * 7,
    cut('M72 69L72 46Q64 42 68 35L73 40L78 37L78 30Q90 34 84 44L79 47L78 72L74 74Z', steel) +
      path('M79 32L83 34L84 41L78 45L77 69L74 70L74 44L80 41Z', cold) +
      stroke('M69 39L72 43M80 33L82 35M74 47V53', gleam, 1.6) +
      spot(75, 69, 1.75, ink) +
      mitten(74, 59, leather, ink, 1, 1.15) +
      stroke('M69 56L74 56', tan, 1.65)
  );
  const bolt = at(
    0,
    a.breath * 0.35,
    cut('M16 57L20 55L29 59L34 64L32 70L26 74L18 71L15 66Z', leather) +
      shape('M24 58L29 54L35 56L38 62L33 68L26 67L23 63Z', steel) +
      path('M26 59L30 55L35 57L29 58L25 63Z', gleam) +
      spot(31, 61, 3.3, cold, 3.3, ink, 1.3) +
      mitten(21, 65, leather, ink, -1, 1.15) +
      stroke('M18 63L22 62', tan, 1.6)
  );
  return jacket + head(a, beard + face + goggles, 1.15) + bolt + at(0, a.breath * 0.5, wrench);
}

// Zahra holds a resist-dyed shawl open while it turns blue in the air.
function zahra(a) {
  const madder = '#ad2845',
    ochre = '#ed5933',
    saffron = '#ffa62d',
    plum = '#401e39',
    indigo = '#212659',
    blue = '#3456ad',
    azure = '#48afda',
    milk = '#fff2be',
    skin = '#ad553b',
    shade = '#713133',
    warm = '#e08049',
    coral = '#d54b49';
  const hem =
    shoes(1.1) +
    cut('M31 43L61 45L76 61L67 68L74 78Q47 82 23 77L30 67L17 62Z', madder) +
    path('M28 61L35 58L26 76L36 78L40 64L41 77L56 78L57 67L65 77L72 77L62 59Z', ochre) +
    stroke('M28 74L39 77L48 75L55 77L67 75', brass, 1.65);
  const tail = swing(
    65,
    45,
    5 * a.sway - 1,
    cut('M61 31L71 36Q74 50 87 45L84 55L89 61Q70 63 62 47Z', ochre) +
      path('M67 41Q76 53 85 47L83 52L76 53L86 58L71 57Z', madder) +
      stroke('M80 48L78 53L81 60', brass, 2)
  );
  const scarf =
    cut('M22 50Q18 32 26 22Q30 9 45 10Q63 6 70 25L74 47L68 55L48 63L29 57Z', madder) +
    path('M23 46L25 30L29 44L37 50L48 56L37 54L41 59L30 55Z M64 20L71 43L67 42L71 49L63 54L57 54Z', ochre) +
    shape('M27 34L29 20Q48 12 65 24L69 38Q65 53 43 53Q28 48 27 34Z', plum) +
    shape('M30 33L38 19L63 25L65 38Q66 48 48 52Q31 52 30 33Z', skin) +
    path('M33 30L47 25L59 29L63 36L53 33L48 34L39 31L34 38Z', warm) +
    path('M31 36L37 44L35 46L49 51Q37 52 32 43Z M56 29L63 37L59 47L64 43L64 32Z', shade) +
    stroke('M36 35Q39 33 42 33M54 33Q58 29 61 32', plum, 1.75) +
    eye(a, 39.5, 38.8, 2.6, 3.5) +
    eye(a, 56.5, 38, 2.6, 3.5) +
    (a.lid ? stroke('M34 36L38 37M58 36L61 34', ink, 1.35) : '') +
    spot(35.5, 43.6, 3, coral, 1.45) +
    spot(61, 42, 3, coral, 1.45) +
    spot(49.8, 42, 1.2, brass) +
    stroke('M43 46Q47 50 53 45M56 46L55 47', plum, 1.35) +
    shape('M23 37Q23 11 46 10Q65 6 71 32L60 30L47 25Q37 32 23 37Z', saffron) +
    path('M26 29L29 21Q37 11 50 12L41 16L55 14L38 20L43 21Z', light) +
    path('M24 35Q58 17 62 18L67 23L52 25L47 24L36 31Z', ochre) +
    shape('M25 34Q44 29 58 15L63 17L46 29L28 38Z', madder, plum, 1.15) +
    stroke('M24 35L35 30L42 27L58 15', brass, 1.7) +
    [30, 36, 42, 48, 54]
      .map((x, i) => spot(x, [33, 30, 27, 23, 19][i], 1.75, brass, 1.75, plum, 0.95))
      .join('') +
    shape('M46 24L51 27L49 33L45 30Z', brass, plum, 1.1) +
    shape('M26 37L30 43L28 49L24 46Z M66 36L69 41L66 48L63 43Z', brass, plum, 1.25) +
    shape('M25 45L37 52L54 55L65 49L67 54L49 62L31 55Z', saffron) +
    stroke('M31 52L46 56L56 56', light, 1.55);
  const cloth = swing(
    51,
    62,
    a.pulse * 1.6,
    cut('M16 48Q41 67 74 51L77 72Q47 87 14 68Z', indigo) +
      path('M18 52Q44 66 69 55L72 66L64 64L64 74L42 76L45 72L29 71L24 63L19 68Z', blue) +
      path('M27 56L39 59L45 73L37 70Z M64 57L71 55L73 71L68 73Z', azure) +
      stroke('M20 55Q42 68 71 55M18 66Q42 82 73 70', milk, 1.4) +
      [24, 35, 46, 57, 68]
        .map((x, i) =>
          at(
            x,
            [63, 67, 68, 68, 65][i],
            shape('M-4 0L0-4L4 0L0 4Z', azure, milk, 1) + spot(0, 0, 1.3, indigo)
          )
        )
        .join('') +
      [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70]
        .map((x, i) =>
          at(
            x,
            [71, 73, 75, 76, 77, 77, 77, 77, 76, 75, 74][i],
            swing(0, 0, a.sway * 8 - 5, cut('M-1 0L1 0L1.5 3L-1 3Z', milk, 1))
          )
        )
        .join('')
  );
  const sleeves =
    cut('M17 55L21 49L33 59L27 72L18 67Z M69 55L75 50L82 56L80 68L68 73Z', ochre) +
    stroke('M21 57L25 67M76 56L76 66', brass, 2.15);
  const hands =
    mitten(18, 51, blue, indigo, 1) +
    mitten(73, 54, blue, indigo, -1) +
    path('M13 48L19 47L21 49L16 51L16 53L13 52Z M69 52L75 50L78 53L76 55L72 53Z', skin) +
    stroke('M14 49L18 48M71 52L74 52', warm, 1.3);
  return tail + hem + head(a, scarf, 1.55) + at(0, a.breath * 0.7, sleeves + cloth + hands);
}

// Samir raises his quill and glances over his spectacles before making an entry.
function samir(a) {
  const pine = '#124858',
    teal = '#108777',
    mint = '#53d6b5',
    mahogany = '#472238',
    mulberry = '#8a2040',
    red = '#d84a3f',
    skin = '#c77048',
    shade = '#8c4239',
    sun = '#efa05f',
    silver = '#9eb1c3',
    hair = '#39344b',
    beard = '#625064',
    ivory = '#fff4d3';
  const coat =
    shoes(1.24) +
    cut('M30 45L66 45L78 54L82 68L72 70L72 77L52 80L47 75L43 80L22 76L26 68L14 60Z', pine) +
    path('M27 55L42 54L32 76L24 75L28 64L18 59Z M58 50L77 56L78 67L67 67L68 76L55 77Z', teal) +
    shape('M36 49L58 49L51 65L51 78L42 77L43 64Z', ivory) +
    path('M37 51L52 52L47 56L47 67Z', silver) +
    stroke('M39 55L33 74L27 73M57 54L60 76L66 75', brass, 1.7) +
    shape('M34 64L61 61L61 68L33 72Z', mulberry) +
    stroke('M38 69L58 65', red, 1.35) +
    shape('M43 67L47 62L52 66L48 71Z', brass, ink, 1.2);
  const face =
    cut('M26 28L33 21H63L70 29L68 46L62 52L56 50L33 51L26 43Z', hair) +
    shape('M29 28L66 28L67 35Q74 34 73 40Q72 43 66 43Q65 53 49 54Q31 54 29 44Q21 43 23 37L29 36Z', skin) +
    path('M32 31L53 28L63 32L62 42L51 45L37 42Z', sun) +
    path('M27 36L32 42L39 47L57 48L65 40L67 37L66 45L57 53L39 52L30 43Z', shade) +
    path('M26 31L31 28L30 40L28 37Z M64 28L70 31L66 38Z', silver) +
    shape('M35 47L43 50L49 48L53 50L61 47L57 54L47 58L38 53Z', beard, ink, 1.1) +
    path('M46 51L56 50L48 56L42 53Z', silver) +
    stroke('M33 33L40 32M54 32L61 34', hair, 1.85) +
    eye(a, 38.5, 38.7, 2.4, 3.3) +
    eye(a, 56.5, 38.7, 2.4, 3.3) +
    at(
      0,
      a.turn * -0.52,
      stroke('M26 37L32 39L32 43L35 46H41L45 43V39Q48 37 51 39V43L54 46H59L63 43V39L69 37', mahogany, 1.85) +
        stroke('M32 41L35 45H41L44 43M52 43L54 45H60L63 41', brass, 1.25) +
        stroke('M35 41L34 42M54 41L53 42', ivory, 1.1)
    ) +
    spot(47.5, 42.8, 2.6, skin, 1.9) +
    shape('M47 45Q43 43 38 48Q43 51 47 48Q52 51 57 48Q51 43 47 45Z', silver, hair, 1.1);
  const turban =
    cut('M24 35Q16 24 24 17Q30 7 42 10Q57 5 68 12Q80 18 71 36L66 32Q50 27 31 32Z', teal) +
    path('M23 26Q23 16 36 12L30 17L47 10L55 10L36 21Z M48 22L69 14L73 22L61 23Z', mint) +
    path('M24 31L33 23L57 14L52 19L67 13L53 26L39 26Z', pine) +
    shape('M25 16Q45 14 72 29L71 36Q49 24 22 26Z', teal) +
    path('M23 19L42 20L55 25L24 24Z', mint) +
    shape('M23 28Q41 27 68 12L73 18L73 23Q48 26 25 35Z', teal) +
    path('M25 29Q54 21 67 14L65 18L69 18L47 26L26 33Z', mint) +
    stroke('M26 34L39 29L53 26L71 22', brass, 1.35) +
    shape('M32 20L40 26L34 34L28 28Z', brass) +
    shape('M32 23L36 26L34 31L31 27Z', red, mahogany, 1.1) +
    sparkle(33, 26, 2.2);
  const ledger = swing(
    64,
    64,
    -8 + a.sway * 3,
    cut('M55 51L77 47L81 70L57 75Z', mulberry) +
      shape('M56 52L76 49L77 53L57 57Z', ivory, ink, 1.3) +
      path('M58 58L63 57L65 72L59 74Z', red) +
      stroke('M65 58L75 56L77 68L67 70Z M69 61L73 60M69 64L74 63', brass, 1.3) +
      mitten(77, 66, skin, shade, -1) +
      stroke('M75 63L79 63', sun)
  );
  const quill = swing(
    24,
    61,
    a.sway * 7 + a.pulse * 2,
    cut('M24 59Q14 54 12 43L15 45L11 39L11 30Q19 32 23 40L21 42L25 43L25 54Z', ivory) +
      path('M12 33L24 55L24 45L19 42L22 40Z', brass) +
      stroke('M14 37L23 55L31 73', mahogany, 2) +
      stroke('M22 53L30 70', brass, 1.15) +
      shape('M27 68L30 67L32 74L29 72Z', brass, mahogany, 1.15) +
      shape('M30 61L35 67L29 71L25 68Z', mint) +
      mitten(24, 62, skin, shade) +
      stroke('M21 59L25 59', sun)
  );
  return coat + head(a, face + turban, 0.9) + at(0, a.breath * 0.5, ledger + quill);
}
