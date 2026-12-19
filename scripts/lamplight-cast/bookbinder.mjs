// Kit Finch reads over her half-moons, tilting a fresh binding to catch the light.
// Her thumb bears the weight of the boards as she marks her place.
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
  arm,
  group,
  sparkle,
  cut,
  shoes,
  swing,
  head,
  eye,
  mitten,
  outlined,
} from './brush.mjs';

const ice = '#d9eeef',
  silver = '#8daec5',
  slate = '#4b5b80',
  pearl = '#fff9df';
const sea = '#178f91',
  deep = '#164260',
  mint = '#65ece1';
const red = '#cf3045',
  ruby = '#781f40',
  coral = '#ff7258';
const skin = '#f3b078',
  shade = '#bd604c';

function hair() {
  const coil =
    cut('M38 22Q34 34 22 30C9 28 9 13 19 11Q26 3 35 9Q41 13 38 22Z', slate) +
    path('M15 25Q9 14 20 12Q28 5 35 11L28 11L31 15Q18 11 15 25Z', ice) +
    path('M18 26Q16 14 29 16Q21 17 21 25Z M22 13L26 9L33 10L28 10Z', silver) +
    path('M14 19Q13 12 23 12L19 14L22 14Z', pearl) +
    cut('M17 9L38 33L34 34L14 12Z', brass, 1.15) +
    cut('M15 7L20 10L17 15L12 12Z', brass, 1.25) +
    sparkle(16, 11, 2.2, pearl);
  return (
    coil +
    cut('M29 46Q22 46 23 35Q19 30 25 22Q30 12 43 12Q49 7 59 12Q74 15 72 31Q73 47 63 49Z', slate) +
    path('M26 39Q21 28 32 23L33 44L27 35Z M60 17Q76 21 70 36L66 31Z', silver)
  );
}

function face(a) {
  const glance = a.read * 0.87;
  const features =
    cut('M31 35Q23 33 25 41Q26 46 33 46Q39 54 53 52Q69 51 69 38L67 25L54 19L34 22Z', shade) +
    path('M34 31Q40 32 58 24L66 31Q70 46 59 50Q41 55 34 44Q25 45 27 37Q31 36 32 39Z', skin) +
    path('M37 34Q49 34 59 27L66 32L64 27L57 22L37 26Z M30 39Q32 42 29 42L28 39Z', '#de805b') +
    path('M62 29L66 33L67 39L64 36Z M39 32L49 29L48 31Z', '#ffda96') +
    spot(38, 43, 3.9, '#e88061', 1.85) +
    spot(63, 42.5, 3.65, '#e88061', 1.8) +
    stroke('M37 33Q40 30 45 32M56 29Q60 26 63 29', slate, 2.1) +
    stroke('M37 32.6Q40 30 44 31.6M57 28Q59 26 62 28', pearl, 0.86) +
    eye(a, 42 - a.read * 0.23, 37.4 + glance, 2.55, 3.5) +
    eye(a, 60 - a.read * 0.46, 36.7 + glance, 2.46, 3.45) +
    stroke('M39 36L37 35M62 35L64 34', ink, 1.45) +
    stroke('M36 38L34 37M65 37L66 36M49 42Q51 41 53 42', shade, 1.04) +
    stroke('M47 46.4Q52 49.8 57 45M56 44.6L57.8 45.5', '#732639', 1.38) +
    stroke('M35 44L37 45M62 45L64 44', shade, 0.95);
  const frames =
    'M26 36L34 40Q41 41 48 39C49 46 36 48 34 40M48 39Q51 37 54 39Q60 40 67 38Q66 46 56 43Q54 42 54 39';
  const specs =
    stroke(frames, ink, 2.15) + stroke(frames, brass, 1.04) + stroke('M37 41L39 43M57 40L59 42', pearl, 1.23);
  const fringe =
    cut(
      'M26 35Q19 25 32 17Q38 12 44 13Q58 6 66 15Q76 24 70 35Q66 28 59 24Q54 29 45 29L50 25Q41 32 32 30L32 38Z',
      silver
    ) +
    path(
      'M24 29Q27 16 45 14Q59 8 66 17L61 15Q71 19 71 29L66 24L68 29Q59 22 59 17Q55 25 49 26L53 21Q44 30 30 28L29 33Z',
      ice
    ) +
    path('M26 25Q35 15 50 15L44 18L49 18L37 22L40 19Z M58 13Q66 14 67 21L64 18L64 20Z', pearl) +
    path('M32 30Q42 29 47 26L41 29.6Z M59 21Q60 25 67 29L60 23L57 25Z', slate) +
    stroke('M31 29Q28 34 32 39', silver, 2.15) +
    shape('M26 46L29 43L32 46L29 50Z', brass, ink, 1.05) +
    sparkle(29, 46, 1.9, pearl);
  return hair() + features + specs + fringe;
}

function apron(deck) {
  return (
    shoes(1.13) +
    cut('M32 57L29 78L45 79L48 73L52 79L66 78L63 58Z', '#342042') +
    cut(
      deck
        ? 'M33 46Q23 47 19 58Q15 63 27 68L35 64L32 74Q47 78 66 74L64 46Z'
        : 'M33 46Q23 47 19 58Q15 63 27 68L35 64L32 74Q47 78 66 74L63 63L74 66Q84 54 64 46Z',
      '#c27c5a'
    ) +
    path('M20 59Q23 48 34 47L27 57L25 54L25 58Z' + (deck ? '' : ' M62 48Q73 49 77 57L69 54L66 57Z'), pearl) +
    cut('M33 46L40 47L42 53H56L58 47L65 47L63 58L70 76Q49 82 26 76L33 59Z', deep) +
    path('M34 48H38L39 57L59 56L60 49L63 48L59 60L64 75L49 76L48 73L42 77L31 75L37 58Z', sea) +
    stroke('M29 75Q47 80 67 75M36 49L36 57M61 49L60 55', mint, 1.2) +
    cut('M18 56L29 59L28 66L16 62Z', '#f5cf8a', 1.3) +
    path('M18 57L27 60L25 63L17 61Z', pearl) +
    (deck
      ? ''
      : cut('M69 56L79 53L81 59L73 63Z', '#f5cf8a', 1.3) +
        path('M70 57L78 54L79 56L73 60Z', pearl) +
        cut('M17 62Q19 69 32 70L33 63L26 64Z', skin, 1.35) +
        cut('M74 60L79 59Q81 67 71 68Z', skin, 1.35))
  );
}

function book(a) {
  const tie = swing(
    54,
    70,
    -3 + 9 * a.sway,
    cut('M52 70Q53 77 60 81L56 81L54 83Q49 76 50 71Z', red, 1.15) + path('M51 72Q53 78 57 80L55 80Z', coral)
  );
  return (
    tie +
    cut('M31 56Q40 53 52 58Q62 52 74 52L76 68L55 74L51 74L31 71Z', ruby) +
    shape('M32 54Q43 53 52 58Q61 52 73 51L73.6 55L52 61L32 57Z', '#f7cd86', ink, 1.1) +
    path('M33 55Q44 54 50 58L34 56Z M55 58Q62 54 72 52L72 54Z', rim) +
    shape('M30 56L50 59L54 59L75 53L76 69L55 75L50 75L30 72Z', ruby, ink, 1.4) +
    path('M31 57L49 60L49 73L32 70Z M55 60L74 54L73 65L56 71Z', red) +
    stroke('M34 60L46 62L46 71L34 69Z M58 61L72 57L72 67L59 71Z', brass, 0.9) +
    stroke('M51 61L53 61M52 63L54 63M52 71L54 71M52 73L54 73', light, 1.15) +
    path('M31 57L37 58L31 62Z M74 54L69 56L75 59Z M75 68L70 70L75 64Z', brass) +
    sparkle(65, 64, 4.8, light) +
    stroke('M38 64L43 65M38 66L41 66.5', light, 1.05) +
    (a.deck ? '' : mitten(30, 66, skin, shade, 1, 0.95) + mitten(75, 63, skin, shade, -1, 0.9)) +
    (a.returned && !a.deck ? at(35, 64, swing(0, 0, -25, thimble())) : '')
  );
}

// A brass tea stand at elbow height, with its own saucer. The steaming cup
// at the far edge of the deck painting belongs to a different table.
function stand() {
  return (
    cut('M76 84Q81 83 80 74H84Q83 83 88 84L89 86H75Z', '#9d5336', 1.3) +
    stroke('M77 84Q82 83 81 76M78 85H87', brass, 1.25) +
    cut('M72 70Q81 66 91 70L90 74Q82 77 73 74Z', '#8a4937', 1.3) +
    stroke('M74 73Q82 75 89 73', brass, 1.25) +
    cut('M71 69Q82 66 92 69Q90 74 81 73Q72 73 71 69Z', ice, 1.2) +
    spot(81.5, 69.5, 8.9, pearl, 1.45) +
    spot(81.5, 69.5, 6.1, silver, 1)
  );
}

// A crescent of missing glaze interrupts the gilded rim. The fingers
// close on the loop itself so the bowl can stay level through the lift.
function cup() {
  return (
    cut('M-7-4C-19-11-19 8-6 5L-6 2C-16 4-15-5-7-1Z', ice, 1.2) +
    cut('M-9-5Q-3-9 4-7L5-4L7-6L9-5Q9 5 5 6L5 8Q0 9-5 8L-5 6Q-9 5-9-5Z', silver, 1.5) +
    path('M-8-5L8-5Q7 8-3 5L-5 4Z', ice) +
    path('M-6-4L8-4Q7 3 1 4L-4 3Z', pearl) +
    stroke('M-4 7H4M-8-3Q-2-1 3-2M7-3L8-3.4', brass, 1.1) +
    path('M-7-5Q-3-7 3-6L5-4L7-5Q2-2-7-5Z', ruby) +
    stroke('M4-7L5-4L7-6', ink, 1.35) +
    sparkle(1, 1.3, 3.45, red)
  );
}

// The index still marks the page during the first welcome. The dimpled silver
// thimble on the next finger catches the needle at the head of the binding.
function thimble() {
  return (
    cut('M-4-3L1-3Q5-3 5 0Q5 3 1 3H-4Z', slate, 1.28) +
    path('M-3-2.6H2Q5-2 4 1L1 1L-3 2Z', ice) +
    stroke('M-3-3V3', silver, 1.75) +
    stroke('M-3-3V0', pearl, 1.06) +
    spot(-.6, -.7, .64, slate) + spot(1.4, .5, .62, slate) + spot(2, -1.45, .54, slate) +
    sparkle(2.5, -2.6, 2.4, pearl)
  );
}

function stitch(a) {
  const push = a.read;
  const x = 29 + 5 * push;
  const y = 63 - 2.5 * push;
  const thread = `M42 65Q${33 - push * 6} ${74 + 3 * push} ${x + 4} ${y}`;
  const needle = `M${x + 3} ${y}L42 60`;
  return (
    stroke(thread, ruby, 2.05) + stroke(thread, light, 1.06) +
    stroke(needle, ink, 2.3) + stroke(needle, ice, 1.1) +
    cut(
      `M19 62L${x - 8} ${y - 1}Q${x - 7} ${y - 7} ${x - 2} ${y - 3}L${x} ${y + 3}Q${x - 5} ${y + 7} 20 67Z`,
      skin, 1.27
    ) +
    at(x, y,
      stroke('M-7-3L-5-1M-7 4L-3 3', shade, 1.05) +
      swing(0, 0, -14 + 8 * push, thimble()))
  );
}

function markPlace(mark) {
  // The index curls over the top edge while the thumb holds the cover.
  return (
    group(
      `translate(22 62) scale(${0.32 + 0.68 * mark} ${0.19 + 0.81 * mark})`,
      cut('M-1 1Q-1-8 7-10Q13-12 14-7L12-5Q9-8 5-4L4 2Z', skin, 1.25) +
        stroke('M3-6Q6-9 10-9', '#ffdf9f', 1.1)
    ) +
    cut('M20 62Q19 59 23 59L27 61L32 59Q36 59 33 63L29 66Q25 70 20 67Z', skin, 1.45) +
    stroke('M22 65Q25 68 29 64M27 61L25 62', shade, 1.2)
  );
}

function offer(a) {
  const { mark, reach, lift } = a;
  const x = 81.5 + 1.45 * lift;
  const y = 61 - 16.5 * lift;
  const wristX = 60 - 6 * mark + reach * (x - 75 + 6 * mark);
  const wristY = 63 + 2 * mark + reach * (y - 63 - 2 * mark) - 4 * Math.sin(Math.PI * reach);
  const sleeve = arm([61, 49], [66 + 6 * lift, 57 - 5 * lift], [wristX, wristY], {
    cloth: '#c27c5a',
    highlight: pearl,
    cuff: '#f5cf8a',
    skin,
    shade,
  });
  const grip = at(
    wristX,
    wristY,
    swing(
      0,
      0,
      -40 * (1 - reach),
      cut('M-4 1Q-6-2-3-5Q-1-6 2-5L5-4Q6-2 3-2Q6-2 5 1L4 3Q2 6-3 4Z', skin, 1.5) +
        stroke('M-2-2H3M1 1L4 1M-3 3Q0 5 3 3', shade, 1.1) +
        stroke('M-2-4L1-4', '#ffdf9f', 1.2)
    )
  );
  const hand = a.returned && !a.welcome
    ? stitch(a)
    : markPlace(mark) + (a.returned ? at(32, 62, swing(0, 0, -19, thimble())) : '');
  const boards = group(`translate(1 ${a.breath * 0.4}) scale(${0.79 - 0.08 * mark} 1)`, book(a));
  return (
    stand() +
    apron(true) +
    sleeve +
    head(a, face(a), 1.45) +
    swing(25, 63, 5 * mark + 1.2 * a.sway, boards + hand) +
    at(x, y, cup()) +
    grip
  );
}

function paint(a) {
  return apron() + head(a, face(a), 1.45) + at(0, a.breath * 0.51, swing(49, 64, a.sway * 2.25, book(a)));
}

export function bookbinder(frame = 0, deck = false, returned = false) {
  const t = (frame * Math.PI) / 12;
  if (frame >= 24) {
    const step = frame - 24;
    const ease = (start, span) =>
      0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (step - start) / span)));
    const look = ease(3, 7);
    const lift = ease(9, 8);
    return outlined(offer, {
      deck,
      returned,
      welcome: true,
      mark: ease(0, 5),
      reach: ease(5, 4),
      lift,
      breath: 1 - 2.4 * look + 0.45 * lift,
      sway: 1.65 - 3.8 * look - 0.6 * lift,
      read: 1 - 3 * look,
      lid: step === 4 ? 0 : step === 5 ? 0.67 : 1,
    });
  }
  return outlined(deck ? offer : paint, {
    deck,
    returned,
    mark: 0,
    reach: 0,
    lift: 0,
    breath: -0.86 * Math.sin(t),
    sway: 0.9 * Math.sin(t) + 0.36 * Math.sin(2 * t),
    read: (1 - Math.cos(t)) / 2,
    lid: frame === 16 ? 0 : frame === 15 ? 0.72 : 1,
  });
}
