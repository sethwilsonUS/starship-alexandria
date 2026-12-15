// Felix Moss has just found the card he was looking for. He fans the next
// two with his thumb while the accession book stays tucked under his arm.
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
  sparkle,
  cut,
  shoes,
  swing,
  head,
  eye,
  mitten,
  outlined,
} from './brush.mjs';

const skin = '#ae5740',
  warm = '#d97a4a',
  shade = '#703340';
const plum = '#381f3e',
  violet = '#68406a',
  shadow = '#271b36';
const cinnamon = '#c3572c',
  gold = '#ffad33',
  bright = '#ffe770';
const jade = '#087e7c',
  emerald = '#12b495',
  mint = '#74f6cc';
const berry = '#91223d',
  rose = '#ff5b56',
  indigo = '#3a3864';

function haircut() {
  // A deep violet bounce on the short sides, with broken sunlit curls above.
  return (
    cut(
      'M20 33L18 27C12 25 13 17 19 16Q18 10 26 11Q29 5 36 9Q41 3 48 8Q56 3 61 9Q70 8 70 14C80 15 81 25 76 29L72 40L66 42L59 24Q49 29 43 25Q38 29 33 26L26 34Z',
      shadow
    ) +
    path(
      'M20 30L19 24Q13 21 20 17Q20 11 27 13Q30 7 36 11Q42 5 47 11Q56 5 60 11Q68 10 69 16Q79 16 76 26Q68 21 65 27L61 23Q56 26 49 23Q44 28 39 24Q35 29 28 25Z',
      plum
    ) +
    path(
      'M17 23Q14 17 21 17Q20 11 28 13Q30 8 37 11Q43 6 48 11Q55 6 60 11Q68 10 68 16Q75 15 77 22L70 19L66 21L68 18Q65 13 59 15Q54 10 50 15Q43 11 39 15Q33 10 30 16Q24 14 23 20Q18 19 17 23Z',
      violet
    ) +
    path(
      'M20 17L25 13L29 14L30 12L35 11L33 14L30 14L27 17L25 16Z M37 12L42 9L46 11L42 11L40 13Z',
      '#db8268'
    ) +
    path(
      'M23 23Q25 18 31 20L27 21L27 23Z M34 20Q37 15 42 18L38 18L38 20Z M49 18Q55 15 57 20L53 18Z M57 24L64 20L62 24Z',
      violet
    ) +
    stroke('M28 24Q32 28 37 24M41 24Q46 28 51 24M53 23Q58 26 61 22', ink, 1.6) +
    path('M64 29Q70 25 75 27L71 37L65 37Z', indigo) +
    stroke('M67 31L73 29M68 34L72 33', violet, 1.45)
  );
}

function face(a) {
  const ears =
    cut('M24 35C17 32 16 42 24 43Q26 51 40 53Q60 55 66 46L69 34L62 20L25 22Z', shade) +
    path('M24 28L58 23L65 36L65 44Q62 50 48 52Q23 53 24 36Z', skin) +
    path('M25 32L39 27L49 31L55 28L59 36Q60 42 49 42L42 40L30 42L24 39Z', warm) +
    path('M21 39Q18 36 22 36L23 41Z', shade);
  const eyes =
    stroke('M29.5 31.5Q33 28.8 37 31.5M47 31Q52 27.5 57 30.5', ink, 2.1) +
    eye(a, 32.5 - a.look, 36.8 + a.look * 0.7, 2.62, 4.0) +
    eye(a, 51.4 - a.look, 36.6 + a.look * 0.7, 2.76, 4.08) +
    spot(29, 42.5, 3.49, '#cf6452', 1.81) +
    spot(55.5, 42.2, 4.21, '#cf6452', 2.12) +
    [27, 30, 33, 52, 55, 58].map((x, i) => spot(x, 42 + (i % 3 === 1 ? 1 : -0.6), 0.68, shade)).join('') +
    stroke('M39 42L41 41L42 42', shade, 1.14) +
    (a.sigh
      ? spot(44.5, 46.5, 2 + a.sigh, '#54213b', 1 + a.sigh) + stroke('M43 49.6L45 49.6', warm, 1)
      : a.listening
        ? stroke('M38 46Q44 45 48 46', '#54213b', 1.6)
        : shape('M36 45Q43 46 50 43.5Q46 52 38 48Z', shade, '#54213b', 1.18) +
          path('M37 45.5Q42 46.8 48 45Q42 49 37 45.5Z', rim) +
          stroke('M49 43L51 43.5', '#54213b', 1.22));
  // The point disappears behind the ear. Both coloured ends sit on the
  // same diagonal so the pencil stays a single straight rod as Felix nods.
  const pencil =
    cut('M65 40L80 18L84 21L69 42Z', gold, 1.3) +
    path('M66 39L80 19L81 20L67 40Z', bright) +
    cut('M78 20L81 16Q85 16 86 20L83 24Z', rose, 1.28) +
    shape('M77 22L79 19L84 23L82 26Z', brass, ink, 0.88) +
    stroke('M79 21L81 22.6', rim, 1.12) +
    cut('M63 41Q69 33 73 37Q74 45 65 45', skin, 1.24) +
    stroke('M67 41Q71 38 70 41', warm, 1.4) +
    spot(66, 44.6, 1.88, brass, 1.93, ink, 1.1) +
    spot(65.7, 44, 0.8, rim);
  const radio = a.deck
    ? cut('M16 33Q16 24 24 20Q27 19 27 22Q21 26 21 33Z', brass, 1.5) +
      cut('M21 43Q19 51 26 53L34 54L33 52Q20 51 24 42Z', jade, 1.2) +
      cut('M14 31Q24 27 26 34L26 41Q24 48 15 44Q9 40 14 31Z', shadow) +
      spot(19, 37.5, 5.8, brass, 6.6, ink, 1.1) +
      spot(18.5, 37.5, 4.55, jade, 5, ink, 1.1) +
      spot(18.5, 37.5, 2.4, mint, 3) +
      spot(18, 37, 1, rim, 1.6)
    : '';
  return ears + haircut() + eyes + pencil + radio;
}

function waistcoat(arriving) {
  return (
    shoes(1.18) +
    cut('M32 62L29 77L44 79L48 69L52 79L67 77L62 61Z', shadow) +
    path('M33 67L42 70L39 77L31 75Z M52 67L63 65L65 75L60 76Z', indigo) +
    stroke('M32 75L42 77M54 77L64 75', brass, 1.44) +
    cut(
      arriving
        ? 'M35 44Q24 42 25 58L32 66L30 73L45 70L52 74L69 69L78 64Q80 49 59 43Z'
        : 'M35 44Q24 42 21 58L15 60L23 71L32 66L30 73L45 70L52 74L69 69L78 64Q80 49 59 43Z',
      cinnamon
    ) +
    path(
      (arriving ? '' : 'M23 56Q25 45 34 46L30 53L28 51L27 57Z ') + 'M60 48Q72 45 77 58L69 55L67 59Z',
      gold
    ) +
    cut('M32 46L39 47L45 59L56 46L63 48L63 59L69 71L49 76L45 71L29 74L32 64Z', shadow) +
    path('M34 48L42 58L43 69L32 72L35 61Z M59 50L47 60L48 69L51 73L63 70Z', indigo) +
    shape('M34 47L44 62L60 46Z', gold) +
    shape('M36 50L42 54L41 59L37 56Z M49 54L57 49L53 59L49 58Z', rim, ink, 1.15) +
    shape('M40 53L45 51L50 54L46 58L42 57Z', berry, ink, 1.22) +
    path('M42 53L45 52L48 54L44 55Z', rose) +
    stroke('M32 71L43 68L44 63M47 64L50 72L64 68', gold, 1.3) +
    [62, 66].map((y) => spot(45, y, 1.12, brass, 1.12, ink, 0.7)).join('') +
    (arriving
      ? ''
      : cut('M23 57L30 65Q24 73 18 67L13 59Z', gold, 1.35) +
        path('M16 60L21 56L28 65L23 67Z', bright) +
        stroke('M19 60L24 66', cinnamon, 1.36))
  );
}

function slip(tint, glyph) {
  return (
    cut('M-6-18H-5V-21H3V-18H6V0H-6Z', tint, 1.15) +
    shape('M-6-17H6V0H-6Z', rim, ink, 0.95) +
    path('M-5-6L5-10V-1H-5Z', '#efc392') +
    stroke('M-4-9H4M-4-6H2', '#945457', 0.92) +
    glyph
  );
}

function index(a, open = 1) {
  return (
    swing(22, 60, (5 + 5 * a.fan) * open, at(22, 61, slip(rose, path('M-4-14H3V-12H-4Z', rose)))) +
    swing(21, 61, (-15 + 3 * a.fan) * open, at(21, 62, slip(brass, path('M-4-14H3V-12H-4Z', cinnamon)))) +
    swing(22, 61, (-39 - 5 * a.fan) * open, at(22, 62, slip(mint, sparkle(0, -13, 2.7, jade)))) +
    (open < 0.1
      ? ''
      : mitten(21, 59, warm, skin, -1, 1) +
        path('M17 57L19 56L20 57L19 59L17 59Z', indigo) +
        spot(20.5, 59.5, 0.71, indigo))
  );
}

function ledger() {
  return swing(
    63,
    62,
    -12,
    cut('M52 50H74L75 72H52Z', '#0c505d', 1.6) +
      shape('M53 50L56 48H77L74 52H53Z', rim, ink, 1.23) +
      shape('M74 52L77 48V69L74 72Z', jade, ink, 1.15) +
      path('M55 52H73L56 69Z', emerald) +
      shape('M58 54H71V69H58Z', jade, brass, 1.04) +
      stroke('M55 52L55 70', mint, 1.2) +
      sparkle(64.5, 61, 5.7, light) +
      spot(64.5, 61, 1.18, mint) +
      stroke('M52 56H55M52 65H55', brass, 1.45) +
      cut('M77 56Q81 57 81 64L80 67L74 71L68 65Z', gold, 1.34) +
      path('M77 59L79 63L78 66L73 69L70 65Z', bright) +
      stroke('M76 62L78 66', cinnamon, 1.08) +
      mitten(69, 66, warm, skin, 1, 0.94)
  );
}

function paint(a) {
  return (
    waistcoat() +
    head(a, face(a), 1.5) +
    at(1.0, 2 + a.breath * 0.36, swing(24, 62, a.sway * 3.1, index(a))) +
    at(0, a.breath * 0.38, ledger())
  );
}

// The hand leaves the receiver before the first breath. It lands at his
// waistcoat pocket, then brings out the cards he fans on the quiet deck.
function release(a) {
  const { drop, draw, inhale } = a;
  const pull = Math.min(1, 2 * draw);
  const fan = Math.max(0, 2 * draw - 1);
  const x = 13 + 21 * drop - 12 * fan - 9 * Math.sin(Math.PI * drop) - inhale;
  const y = 42 + 20 * drop - 8 * pull + 7 * fan - 1.8 * inhale;
  const elbow = [16 + 5 * drop, 55 + 10 * drop - 2 * draw - inhale];
  const sleeve = arm([29, 54], elbow, [x, y], {
    cloth: cinnamon,
    highlight: gold,
    cuff: bright,
    skin: warm,
    shade: skin,
  });
  const hand = at(
    x,
    y,
    swing(
      0,
      0,
      70 * drop - 16 * Math.sin(Math.PI * drop),
      cut('M-4-1Q-5-5-2-6L2-8Q5-9 5-6L3-4Q5-2 2 0L5-2Q8-1 6 2L2 5Q-4 6-4-1Z', warm, 1.35) +
        stroke('M-3 0L1-4M-2 3L3-1M1 4L4 2', skin, 1.2) +
        stroke('M-2-4L2-7', '#ffad67', 1.2) +
        spot(-1, -1, 0.9, indigo)
    )
  );
  const cards = at(13 - 12 * fan, 12 - 15 * pull + 5 * fan, index(a, fan));
  const pocket =
    shape('M26 60L41 61L41 72L29 74Z', indigo, ink, 1.2) + stroke('M27 61L40 62M30 72L40 70', gold, 1.2);
  return (
    waistcoat(true) +
    head(a, face(a), 1.5) +
    (fan === 0 ? cards + pocket + sleeve + hand : pocket + sleeve + cards) +
    at(0, a.breath * 0.75, ledger())
  );
}
export function keeper(frame = 0, deck = false) {
  if (frame >= 24) {
    const step = frame - 24;
    const ease = (start, span) =>
      0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (step - start) / span)));
    const inhale = ease(0, 4) - ease(4, 6);
    const drop = ease(4, 6);
    const draw = ease(11, 6);
    return outlined(release, {
      deck,
      inhale,
      drop,
      draw,
      breath: 0.5 - inhale * 2.3 + drop * 1.8 - draw * 2.3,
      sway: -1.6 + inhale * 1.1 + drop * 3.8 - draw * 2.2,
      look: -1.6 + drop * 2.6 - draw,
      listening: step < 7,
      sigh: step < 13 ? Math.sin(Math.PI * ease(6, 7)) : 0,
      lid: step >= 7 && step <= 12 ? 0 : step === 6 || step === 13 ? 0.56 : 1,
      fan: -0.23,
    });
  }
  const t = (frame * Math.PI) / 12;
  return outlined(paint, {
    deck,
    breath: -1.08 * Math.sin(t),
    sway: Math.sin(t) * 0.78 + 0.35 * Math.sin(2 * t),
    look: (1 - Math.cos(t)) / 2,
    fan: Math.sin(t - 0.23),
    lid: frame === 10 ? 0 : frame === 9 ? 0.63 : 1,
  });
}
