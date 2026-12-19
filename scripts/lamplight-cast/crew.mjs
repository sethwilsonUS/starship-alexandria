// Alexandria's cook, armorer, maintenance robot and captain. Keep their tools
// readable in the still pose as well as at the top of each movement.
import {
  ink, rim, brass, light, path, stroke, shape, spot, at, arm, group, sparkle, cut,
  shoes, swing, head, eye, mitten, outlined,
} from './brush.mjs';

function cycle(frame, blink) {
  const phase = frame * Math.PI / 12;
  return {
    phase,
    lift: (1 - Math.cos(phase)) / 2,
    breath: -0.86 * Math.sin(phase),
    sway: Math.sin(phase) + 0.32 * Math.sin(phase * 2),
    lid: frame === blink ? 0 : frame === blink - 1 ? 0.66 : 1,
  };
}

// Nessa Pike. The tie on the right and the ends of her tea towel pick up the
// same saffron as the headwrap. A star of carrot is stitched to her pocket.
const cook = {
  skin: '#965044', shade: '#642c35', cloth: '#167a77', highlight: '#81f0cd', cuff: '#36b89c',
};
const yolk = '#ffae25', spice = '#bd4227', sun = '#ffdf59';

function turban(a) {
  const tails = swing(67, 22, a.sway * 4,
    cut('M63 19Q58 13 60 6Q71 3 74 12Q79 7 86 10Q87 18 80 23L72 25Z', spice) +
    path('M62 7Q74 6 72 19L67 13L68 20Q60 16 62 7Z M73 19Q76 10 85 11L82 15Q77 15 73 19Z', yolk) +
    stroke('M64 9Q68 9 70 13M81 13L78 15', sun, 1.5) +
    cut('M68 16Q77 12 80 22Q78 29 68 25Z', yolk) +
    path('M71 16Q77 15 78 20L74 18L74 20Z', sun)
  );
  return (
    cut('M21 30Q18 19 28 14Q41 4 59 10Q73 10 74 26L71 30L58 22H31Z', spice) +
    path('M21 31Q21 17 37 15Q48 6 62 12Q70 11 72 24Q49 14 34 21Z', yolk) +
    path('M26 20Q33 13 50 12L45 14L53 14Q38 16 26 20Z', sun) +
    tails +
    cut('M20 29Q30 16 52 16Q64 13 69 20L74 35L63 30Q46 19 20 36Z', yolk) +
    path('M21 31Q40 16 61 21L68 27Q48 17 21 35Z', spice) +
    path('M24 27Q42 14 62 17Q50 19 49 19L54 20Q41 18 24 27Z', sun) +
    sparkle(32, 23, 2.55, rim) + sparkle(62, 21, 2.6, rim) + spot(66, 23, 1.05, rim)
  );
}

function nessaFace(a) {
  const hair = '#301f38', shine = '#63334a';
  const { skin, shade } = cook;
  const look = a.lift * 1.3;
  return (
    cut('M26 39Q14 37 20 27Q18 21 28 17L68 19Q79 16 78 25Q86 28 80 36Q83 45 71 47L50 44Z', hair) +
    path('M70 22Q78 19 76 27Q82 28 79 34L76 31L74 32Z M70 38Q76 34 79 38L74 38L77 41L72 42Z', shine) +
    cut('M25 31L34 20L64 23L68 35Q75 31 74 40Q73 46 65 45Q58 54 45 53Q28 53 24 41Z', shade) +
    path('M26 33Q29 26 41 25L61 28L64 39Q69 33 72 37Q75 42 66 43L64 41Q60 52 42 51Q24 51 26 33Z', skin) +
    path('M26 37L28 29L46 25L38 29L32 29Z M67 39Q73 35 71 40L69 42L69 39Z', '#cd7350') +
    spot(30, 42, 4.1, '#cf6050', 2.2) + spot(59, 42.5, 4.8, '#cf6050', 2.3) +
    stroke('M29 32Q32 29 37 31 M49 31Q55 28 59 32', hair, 2.1) +
    eye(a, 34 - look * .7, 37 + look, 2.7, 3.9) + eye(a, 53 - look, 37.5 + look, 2.75) +
    stroke('M31 36L29 34M56 36L58 34', ink, 1.45) +
    path('M40 41Q42 38 44 41Q42 42 40 41Z', '#f5985f') +
    shape('M37 45Q44 46 50 44Q44 53 37 45Z', '#ffedc9', '#51202d', 1.33) +
    stroke('M49 43.6L51 44.5', '#51202d', 1.04) +
    spot(60, 42, .67, shade) + spot(57, 43, .62, shade) + spot(31, 43, .67, shade) +
    cut('M22 36Q17 30 26 22L51 17L66 22Q73 27 66 37L63 35L61 29Q54 31 49 26Q40 29 36 27Q25 32 26 37Z', hair) +
    path('M27 28L37 21L56 22Q49 26 43 25L45 23Z M54 24Q65 22 65 31L61 28L62 30Z', shine) +
    turban(a) +
    swing(69, 43, -8 * a.sway,
      spot(69, 46, 3.8, 'none', 4.1, ink, 3.7) +
      spot(69, 46, 3.8, 'none', 4.1, yolk, 1.9) + sparkle(72, 48, 2.4, light))
  );
}

function apron() {
  return (
    shoes(1.13) +
    cut('M32 62H63L67 79L52 80L48 77L44 80L28 79Z', '#462540') +
    cut('M26 52L35 46L61 46L71 54L63 65L70 76Q50 82 26 76L33 65Z', cook.cloth) +
    cut('M31 49L36 47L41 56L55 56L60 47L65 49L61 60L67 75Q50 80 29 75L35 61Z', '#e89c59') +
    path('M33 50L36 50L40 57L56 57L62 49L58 62L63 74L55 75L53 71L52 76L34 75L37 67L34 70L38 60Z', rim) +
    path('M38 58H57L55 62H38Z M38 73L41 64H48L46 73Z', '#fffcee') +
    stroke('M33 61Q46 64 62 60', spice, 2) +
    shape('M41 65Q48 66 56 65L55 72Q50 75 42 72Z', '#fff6d8', '#ce7550', 1) +
    path('M49 65L50 68L54 68L51 70L52 73L49 71L46 73L47 70L44 68L48 68Z', '#e36b25')
  );
}

function pancake(a) {
  const steel = '#a9e6df';
  return (
    cut('M4 6L-3 2L-8 2L-11 1L-29 1L-29-3L-11-5L-5-1L6 2Z', '#54779a', 1.2) +
    stroke('M-27-1L-8-2L-4 0L3 2', steel, 1.7) +
    cut('M-7-1L6 1Q9 4 5 6L-7 2Z', '#9c4134', 1.3) +
    stroke('M-5 0L4 2', '#ff9762', 1) +
    at(-18, -4,
      cut('M-10-1Q-10-6 3-5Q11-4 11 0L10 2Q9 5-4 4Q-12 4-10-1Z', '#df7831', 1.3) +
      path('M-10-1Q-9-5 1-4Q10-4 10 0Q10 3-4 3Q-10 2-10-1Z', sun) +
      spot(-1, -1.4, 8.7, '#de7925', 2.75) +
      stroke('M-9 1Q-4 4 5 2', light, 1.2) +
      spot(-5, -1, .9, '#ac411d', .6) + spot(2, 0, .66, '#ac411d', .5) +
      swing(1, -3, 7 * a.sway,
        shape('M-3-3L2-5L5-3L2-1L-2-1Z', light, '#bd5721', .86) +
        path('M-2-3L2-4L4-3L1-2Z', '#fffbd2'))) +
    mitten(0, 2, cook.skin, cook.shade, -1, .94)
  );
}

function serve(a) {
  const x = 35 + 1.4 * a.sway;
  const y = 63 - 5.6 * a.lift;
  const towel = swing(71, 59, -4 * a.sway,
    cut('M67 57L76 57L81 72L75 76L73 74L68 75Z', '#b53448', 1.25) +
    path('M68 58L75 58L78 72L75 74L73 66L73 73L69 74Z', '#fa6a4c') +
    stroke('M69 69L78 67M70 72L73 71M75 71L79 70', light, 1.18));
  return (
    apron() +
    arm([33, 51], [23, 61 - 2 * a.lift], [x, y + 2], cook) +
    arm([62, 51], [74, 59], [65, 64], cook) + towel +
    mitten(65, 64, cook.skin, cook.shade, 1, .88) +
    head(a, nessaFace(a), 1.9) +
    at(x, y, swing(0, 2, 4 + 7 * a.lift - 2 * a.sway, pancake(a)))
  );
}

export function nessa(frame = 0) {
  return outlined(serve, cycle(frame, 15));
}

// Otis Hale. A hinged loupe lifts clear of his eye with one finger, then
// swings back down over the clasp. Its hinge stays attached to his headband.
const smith = {
  skin: '#de905c', shade: '#a34e3b', cloth: '#983548', highlight: '#ff8b68', cuff: '#eed098',
};
const pewter = '#77849a', silver = '#d1dce2', snow = '#fff9dd';

function otisFace(a) {
  const { skin, shade } = smith;
  const look = 1 - a.lift;
  const tufts = [-1, 1].map(side => group('translate(48 0) scale(' + side + ' 1)',
    cut('M19 31L19 18Q27 17 29 24L33 22L32 30L34 32L28 42L17 35Z', pewter) +
    path('M19 19Q27 17 28 27L32 24L28 32L23 30L26 36L19 33Z', silver) +
    path('M21 19Q26 19 27 24L25 22L24 24Z', snow))).join('');
  const whisker =
    cut('M49 44Q54 38 60 42Q67 48 70 42Q71 52 61 53Q52 53 49 48Q41 54 32 52Q25 50 26 43L30 45Q34 46 38 42Q44 39 49 44Z', pewter, 1.22) +
    path('M27 45Q33 48 39 42Q45 40 49 45Q54 39 60 43Q66 48 69 45Q67 52 60 51L62 49Q56 51 51 47L53 50L49 47L46 49L46 47Q41 51 36 50L38 48L33 50Q28 49 27 45Z', silver) +
    path('M34 46L41 42L45 44L42 44L37 47Z M53 44L56 42L64 47L59 46L61 48Z', snow);
  const chin =
    cut('M24 35Q16 31 16 40Q17 47 26 46Q31 57 49 58Q65 58 70 46Q79 46 79 39Q79 33 71 35Q71 9 49 9Q25 9 24 35Z', shade) +
    path('M25 34Q26 10 48 10Q70 10 70 38Q77 33 77 40Q76 45 69 44Q62 57 49 56Q32 55 27 44Q19 46 18 39Q17 34 25 38Z', skin) +
    path('M27 30Q28 10 49 10Q66 10 69 28Q62 23 55 25Q39 24 27 30Z', '#f6ae6b') +
    path('M28 25Q33 9 53 12Q37 14 36 19L43 17Q37 19 28 25Z', '#ffe19c') +
    path('M19 38Q24 36 24 42L22 43Z M72 42Q71 37 76 38L75 42L75 40Z', shade) +
    stroke('M37 19Q43 16 49 17M43 20Q50 18 55 20', '#d27a49', 1) +
    spot(32, 41, 4.75, '#c75f45', 2.1) + spot(65, 41, 4.25, '#c75f45', 2.1) +
    eye(a, 38 + look * .7, 36 + look, 2.55, 3.65) + eye(a, 59 - look * .45, 36 + look, 2.55 + look, 3.65 + look * 1.3) +
    stroke('M29 37L32 38M30 35L32 36M66 37L69 36M66 39L68 39', shade, 1.05) +
    shape('M30 34Q31 27 40 28Q45 28 44 31Q35 31 30 34Z M54 31Q53 27 59 27Q66 28 67 34Q64 31 54 31Z', silver, ink, 1.1) +
    stroke('M33 31Q36 29 40 29M56 29Q61 28 63 30', snow, 1.15) +
    stroke('M44 51Q49 54 54 50', '#843733', 1.55) +
    whisker +
    shape('M43 41Q47 37 52 40Q55 42 52 44Q47 46 43 43Z', '#eb9262', shade, 1.2) +
    stroke('M46 41L49 40.6', '#ffc27e', 1.4);
  const band =
    cut('M23 28Q34 20 58 23L74 26L74 32L64 28Q42 23 24 33Z', '#582c34', 1.25) +
    stroke('M25 29Q41 20 71 27', '#cd7950', 1.25) +
    shape('M26 26L31 24L32 29L27 32Z', brass, ink, 1.12);
  return tufts + chin + band;
}

function loupe(a) {
  const x = 59, y = 36;
  return (
    swing(68, 25, 87 * a.lift,
      cut('M61 29L66 22L70 25L65 32Z', '#8f4637', 1.35) +
      spot(x, y, 9.5, 'none', 9.5, ink, 4.55) +
      spot(x, y, 9.5, 'none', 9.5, brass, 2.35) +
      // The eye stays behind the moving glass and its reflections.
      spot(x, y, 7.7, '#85fadd55') +
      path('M52 32Q55 28 60 29L53 37Z M61 38L66 34Q67 41 59 43Z', '#dcfff1') +
      stroke('M50 34Q51 27 60 26M65 44L68 40', light, 1.34) +
      sparkle(54, 32, 2.6, snow)) +
    spot(68, 25, 3.1, brass, 3.1, ink, 1.25) +
    stroke('M67 24L69 26', '#8f4637', 1.2)
  );
}

function leatherApron() {
  return (
    shoes(1.18) +
    cut('M30 57L27 80L44 79L47 74L51 79L68 79L65 57Z', '#27213c') +
    cut('M31 45Q38 47 57 46L68 49L67 59L71 77Q49 80 25 78L30 56Z', '#123c3d') +
    path('M34 50L63 48L65 72L56 74L55 69L53 75L32 76L35 65L32 67Z', '#266755') +
    stroke('M27 76L44 77L69 75M34 57L30 48M60 56L65 47', '#65b188', 1.15) +
    shape('M51 62L64 61L63 71L60 74L52 72Z', '#143f3d', ink, 1.3) +
    path('M52 66L63 64L62 71L59 73L54 71Z', '#34755b') +
    stroke('M52 64L63 63', '#8fc079', .85) +
    spot(53, 63, 1, brass) + spot(62, 62, 1, brass) +
    cut('M23 61L30 63L26 72L19 69Z', '#733735') +
    stroke('M21 68L27 70', brass, 1.3)
  );
}

function clasp(a) {
  return swing(37, 66, 4 * a.sway,
    cut('M18 61Q28 57 47 59L49 67L45 76L41 79L38 76L41 67L19 68Z', '#733637', 1.36) +
    path('M19 62Q36 58 46 61L47 67L42 76L40 76L43 66L20 65Z', '#d57845') +
    stroke('M20 63L31 61L44 61L46 65', '#ffa96a', 1) +
    shape('M36 58L48 57L51 64L48 71L37 70L34 65Z', '#ae5631', ink, 1.4) +
    path('M37 59L47 58L50 64L47 69L38 68L36 64Z', brass) +
    shape('M39 61L46 60L47 66L39 67Z', '#703538', ink, 1.25) +
    stroke('M37 64L43 63', light, 2.6) + sparkle(47, 61, 2.9, snow) +
    spot(43, 73, 1.1, ink) + mitten(28, 65, smith.skin, smith.shade, 1));
}

function fit(a) {
  const angle = a.lift * 87 * Math.PI / 180;
  // Pin the fingertip to a point on the brass bezel near his ear.
  const x = 78 - 9 * Math.cos(angle) - 11 * Math.sin(angle);
  const y = 29 - 9 * Math.sin(angle) + 11 * Math.cos(angle);
  const sleeve = arm([62, 57], [76 + a.lift * 3, 58 - 8 * a.lift], [x + 2, y + 5], smith);
  const hand = at(x, y,
    cut('M1 10Q-4 8-4 5L-1 3Q-4-2 0-3Q3-4 4 1L7 2Q9 5 5 10Z', smith.skin, 1.35) +
    stroke('M2 3L6 4M1 6L5 7', smith.shade, 1.12) +
    stroke('M0-1L1 1', '#ffca80', 1.33));
  return (
    leatherApron() + arm([30, 51], [20, 58], [28, 65], smith) +
    head(a, otisFace(a) + loupe(a) + sleeve + hand, -1.2) +
    at(0, a.breath * .5, clasp(a))
  );
}

export function otis(frame = 0) {
  const a = cycle(frame, 18);
  // Pause at both ends so the eye behind the glass can come into focus.
  a.lift = a.lift ** 2 * (3 - 2 * a.lift);
  return outlined(fit, a);
}

// Red keeps the box low enough to fit through a vent. His arms fold clear of
// the tread guards. Only the inspection lamp needs to telescope upwards.
const paint = '#ed4330', rust = '#842139', coral = '#ff9161', iron = '#33435e';
const mint = '#6cffe1', dark = '#14243f', teal = '#14757f';

function tread() {
  return (
    cut('M-10-5Q-10-10-5-10H6Q10-10 10-5V-2Q10 0 5 0H-6Q-10 0-10-5Z', dark, 1.65) +
    shape('M-8-7Q1-9 8-7L9-4L-8-3Z', iron, ink, 1.34) +
    stroke('M-6-7L-4-4M-1-7L1-4M4-7L6-4', '#718ba0', 1.25)
  );
}

function chassis() {
  return (
    at(31, 86, tread()) + at(65, 86, tread()) +
    cut('M29 60H66V80H29Z', iron) +
    cut('M19 73Q20 67 27 67H69Q76 67 77 76L76 78H20Z', rust) +
    path('M20 74Q21 69 27 69H68Q75 69 76 74Z', paint) +
    stroke('M22 72L25 70H69L73 72', coral, 1.25) +
    cut('M36 64H60L62 78L58 81H38L34 78Z', dark) +
    stroke('M39 74H57M39 77H55', '#759bb8', 1.4) +
    cut('M25 58H71L67 71L27 70Z', '#24324a') +
    path('M29 62H68L67 64L35 66Z', '#95b9c9')
  );
}

function pincer(open) {
  return (
    cut('M-4 8L-7 3L-4-1H5L7 3L4 9Z', '#a4593a') +
    stroke('M-5 3H5', brass, 1.6) +
    [-1, 1].map(s => group('scale(' + s + ' 1)',
      swing(0, 2, 10 * open,
        cut('M0 3L-3-1L-5-5L-3-9L-5-10L-10-6L-9 0L-3 5Z', iron, 1.3) +
        path('M-4-9L-6-6L-6-2L-8-5Z M-7-1L-5 2L-3 2Z', '#a1ccd2') +
        stroke('M-5-8L-6-5', rim, 1.05)))).join('') +
    spot(0, 2, 3.9, rust, 3.9, ink, 1.35) + spot(-.5, 1, 2.75, paint, 2.3) +
    stroke('M-2 1L0 0', coral, 1.15)
  );
}

function robotArm(a, side) {
  const bend = side * a.sway;
  const wrist = { x: 31 + bend * .66, y: side > 0 ? 57 - 8 * a.lift : 48 + 4 * a.lift };
  const elbow = { x: 31 + bend, y: side > 0 ? 70 - 3 * a.lift : 66 + 2 * a.lift };
  const lower = 'M' + elbow.x + ' ' + elbow.y + 'L' + wrist.x + ' ' + wrist.y;
  const upper = 'M19 60L' + elbow.x + ' ' + elbow.y;
  return (
    group('translate(48 0) scale(' + side + ' 1)',
      stroke(upper, ink, 10) + stroke(upper, rust, 7.2) + stroke(upper, paint, 4.2) +
      stroke(lower, ink, 7.75) + stroke(lower, '#56849b', 5.25) + stroke(lower, '#a4e0e0', 2.1) +
      at(elbow.x, elbow.y,
        cut('M-5 2L-5-3L-1-6L4-5L6-1L5 3L1 6L-4 5Z', iron, 1.26) +
        spot(0, 0, 3.1, brass, 3.1, ink, 1.1) + stroke('M-1-1L1 1', '#905038', 1.16)) +
      at(wrist.x, wrist.y, swing(0, 2, 6 + bend * 6, pincer(side > 0 ? 1 - a.lift : a.lift))))
  );
}

function inspectionLamp(a) {
  return (
    at(42, 36,
      cut('M-4 0V-9H4V0Z', iron) +
      stroke('M-2-8V-1', '#bed3da', 1.65) +
      at(0, -6 * a.lift,
        cut('M-2 5V-12H2V5Z', teal, 1.25) +
        stroke('M-.5-11V4', mint, 1.2) +
        swing(0, -9, 6 + 13 * a.sway,
          cut('M-10-11L-7-16L6-17L10-13V-7L7-4H-7L-10-7Z', rust) +
          path('M-8-12L-6-15H6L9-11H-8Z', paint) +
          stroke('M-6-14H7M-6-8H7', brass, 1.27) +
          spot(2, -11, 7, brass, 7, ink, 1.54) +
          spot(2, -11, 4.8, light, 4.8, '#9a502a', 1.2) +
          spot(2, -11, 3.9, '#fffcef') + sparkle(2, -11, 3.8, '#ffffff'))) +
      cut('M-7 2L-5-6H5L7 2Z', '#985232', 1.36) +
      stroke('M-4-4H4M-4-1H4', brass, 1.4))
  );
}

function redFace(a) {
  const height = a.lid ? a.lid * 5.8 : .9;
  const lens = (x) => at(x + 1.8 * a.sway, 48 + a.lift * 1.5,
    spot(0, 0, 4.8, teal, height + 1) +
    spot(0, 0, 3.5, mint, height) +
    (!a.lid ? '' : spot(-.8, -1.6, 1.7, '#ffffea', 2.05)));
  return (
    inspectionLamp(a) +
    cut('M24 34L35 32L58 32L70 34L75 41V57L70 64L61 67L34 66L23 63L20 55V42Z', rust) +
    path('M22 42L26 35L58 33L68 35L73 42V54L68 59L64 62L31 63L23 58Z', paint) +
    path('M24 42L28 36L42 34L64 35L70 39L56 37L35 37Z', coral) +
    stroke('M26 39L29 36L38 35M61 35L66 36', light, 1.46) +
    cut('M27 42L31 39L63 38L70 42L69 55L64 60H32L26 56Z', teal, 1.68) +
    path('M28 43L32 40L63 39L68 42L67 54L63 58H33L28 55Z', dark) +
    path('M29 44L32 41H60L52 44L35 45L29 52Z M56 54L67 46L65 54L62 57Z', iron) +
    lens(37) + lens(59) +
    stroke('M45 53Q48 56 51 53', mint, 1.68) +
    stroke('M34 63H42M54 63H62', light, 1.27) +
    spot(48, 63, 1.86, brass, 1.86, ink, 1.15) +
    shape('M20 43L24 42L23 55L20 54Z M72 43L75 43V54L72 55Z', brass, ink, 1.06)
  );
}

function inspect(a) {
  return chassis() + head(a, redFace(a), 3.5) + robotArm(a, -1) + robotArm(a, 1);
}

export function red(frame = 0) {
  return outlined(inspect, cycle(frame, 19));
}

// Captain Venn. A child's folded star rides in the breast pocket, distinct
// from the brass marks of rank on her shoulders. She squares it up by hand.
const navy = '#192141', blue = '#2a4971', braid = '#547ba6';
const captain = {
  skin: '#b36050', shade: '#74344a', cloth: navy, highlight: blue, cuff: brass,
};

function curls() {
  return (
    cut('M19 27Q17 18 26 17Q26 11 36 13Q41 5 49 10Q56 3 64 10Q73 9 74 18Q83 18 80 29Q86 38 78 43Q80 51 68 51Q66 57 58 54L33 53Q24 57 23 49Q15 49 17 40Q9 34 19 27Z', '#554d79') +
    path('M20 27Q19 19 30 18Q29 12 36 14L64 12Q71 10 73 19Q81 19 78 29Q84 35 78 39L77 37Q76 43 71 42Q75 37 67 33L70 25L45 25L32 36Q24 40 29 47Q20 45 24 36L21 37L23 30L17 34Q17 30 20 27Z', pewter) +
    path('M21 26Q19 19 33 19L29 23L28 22Z M76 25Q80 29 75 36Q76 29 70 29Z M26 43Q21 42 24 35Z', silver) +
    stroke('M24 46L22 44M74 47L76 45', '#b9aec7', 1.6)
  );
}

function fringe() {
  return (
    cut('M23 36Q15 30 24 23Q19 17 28 15Q32 8 43 12Q48 5 57 9Q66 5 71 16Q77 17 76 24Q80 32 70 37Q64 34 65 29Q58 28 58 23Q50 30 44 27Q37 35 31 32L31 39Q24 40 23 36Z', pewter) +
    path('M25 35Q17 31 26 24Q21 17 30 17Q33 10 44 13Q49 6 57 10Q69 8 70 18Q78 18 73 26Q78 32 70 35L73 29L70 31Q66 27 68 22Q63 22 62 17Q63 23 53 23L56 19Q45 29 40 23Q43 29 32 28L34 24Q25 27 29 35L25 32Z', silver) +
    path('M25 22Q24 16 34 17Q33 13 42 14Q37 14 37 19Q28 18 25 22Z M46 14Q51 7 59 12Q65 10 68 17L62 14L63 17L56 12Z M69 19Q74 18 72 24L71 21L69 23Z M37 22Q41 15 54 16Q49 22 42 21L46 18Z', snow) +
    stroke('M27 24L30 25M33 30Q39 30 41 27M64 24L66 26', '#554d79', 1.2)
  );
}

function vennFace(a) {
  const { skin, shade } = captain;
  const look = a.lift * .94;
  return (
    curls() +
    cut('M29 34Q23 32 23 39Q23 45 31 45Q36 53 51 53Q71 52 72 36L67 22L39 17Z', shade) +
    path('M31 35Q36 33 42 26L59 21L68 28L70 36Q70 51 51 51Q37 51 32 43Q27 45 25 39Q25 35 30 38Z', skin) +
    path('M67 30L69 38L66 36Z M39 31L47 28L43 31Z', '#e58d60') +
    path('M26 39L29 38L30 42Z', shade) +
    spot(37, 43, 4.2, '#d86452', 1.95) + spot(65, 42, 3.6, '#d86452', 1.82) +
    stroke('M37 33Q42 29 46 32M55 29Q60 26 63 30', '#584055', 2.24) +
    stroke('M38 32Q42 29 45 31M56 28.5Q60 26 63 29', silver, 1.22) +
    eye(a, 42 + look, 37.6 + look, 2.56, 3.68) + eye(a, 60 + look * .7, 36.7 + look, 2.48, 3.62) +
    stroke('M39 36L37 35M63 35L65 33.5', ink, 1.6) +
    stroke('M37 39L35 39M66 38L68 37M35 44L38 45M65 44L63 45', shade, 1.03) +
    stroke('M50.5 41.5L52.5 41', '#ffd48e', 1.65) +
    stroke('M46 46Q51 50 57 45M56 44L58 45', '#63253b', 1.48) +
    spot(39, 44.2, .78, '#6b3444') +
    fringe() +
    spot(28, 45.5, 3.25, brass, 3.25, ink, 1.28) + spot(27.6, 45, 2, snow)
  );
}

function coat() {
  const shoulder = [-1, 1].map(s => group('translate(48 0) scale(' + s + ' 1)',
    cut('M9 47L18 45L30 52L27 57L11 52Z', '#a15735', 1.28) +
    path('M11 47L18 46L29 52L27 54L15 51Z', brass) +
    stroke('M14 48L18 47L27 52M24 55L23 57M27 56L26 58', light, 1.05)
  )).join('');
  return (
    shoes(1.1) +
    cut('M31 64H65L66 79L52 81L48 75L44 81L30 80Z', '#17132f') +
    cut('M31 47L65 47L79 56Q83 66 70 72L65 67L69 78L51 79L46 76L27 80L31 69L23 72Q11 62 19 54Z', navy) +
    path('M31 51L45 53L48 72L31 77L35 66L29 60L30 66L19 62L20 56Z M52 52H66L69 59L64 62L66 76H57Z M73 56L77 57L77 63L71 68L69 62Z', blue) +
    shape('M36 49L60 49L48 66Z', '#e2edda', ink, 1.24) +
    shape('M42 52H54L51 56L53 60L48 65L44 61L46 56Z', '#c93844', ink, 1.13) +
    stroke('M47 55H50M47 58L48 61', '#ff8452', 1.2) +
    shape('M29 50L37 48L48 65L32 60L35 57L27 55Z M60 49L67 51L70 54L62 57L64 60L48 65Z', blue, ink, 1.4) +
    stroke('M34 50L48 66L64 51M31 77L45 74M53 77L66 75', brass, 1.26) +
    path('M34 51L43 61L33 55L36 55Z M62 52L59 56L64 54L59 58Z', braid) +
    spot(45, 67, 1.68, brass) + spot(51, 67, 1.68, brass) +
    spot(45, 72, 1.68, brass) + spot(51, 72, 1.68, brass) +
    shoulder
  );
}

function paperStar(a) {
  return (
    swing(61, 62, -11 + a.lift * 15,
      at(0, -1.8 * a.lift,
        cut('M61 51L64 56L70 57L66 62L67 68L61 65L55 68L56 62L52 57L58 56Z', '#ffdda1', 1.25) +
        path('M61 52L61 59L54 58L58 57Z M61 60L69 58L65 62L66 66Z M61 60L61 64L56 67Z', '#fffcea') +
        path('M61 53L63 57L61 59Z M61 60L57 62L54 58Z M61 60L65 62L66 66Z', '#d88353'))) +
    shape('M54 62L68 60L69 69L62 72L55 70Z', blue, ink, 1.34) +
    stroke('M56 64L67 62', braid, 1.05) + spot(62, 67, 1.38, brass)
  );
}

function captainPose(a) {
  const { skin, shade } = captain;
  const x = 40 + 12 * a.lift, y = 68 - 7 * a.lift + a.breath;
  const sleeve = swing(26, 61, -10 * a.lift,
    cut('M27 52Q15 54 16 65L21 70L31 68L34 55Z', blue) +
    path('M18 62Q18 56 27 55L24 59L27 60L23 60Z', braid));
  const lower = at(23, 66 - a.lift,
    swing(0, 0, Math.atan2(y - 66 + a.lift, x - 23) * 180 / Math.PI,
      group('scale(' + ((x - 23) / 17) + ' 1)',
        cut('M-5-4Q1-7 10-5L15-4L14 6L1 6Q-7 6-5-4Z', navy) +
        path('M-4-2Q0-6 9-4L11 0L-3 4Z', blue) +
        stroke('M8-4L7 5M11-4L10 5M14-3L13 5', brass, 1.37))));
  const grip = at(x, y, swing(0, 0, -4 - 6 * a.lift,
    cut('M-3-4Q1-7 4-4L9-5Q12-2 7 0Q8 5 3 5L-4 4Z', skin, 1.34) +
    stroke('M6 1L3 1M4 3H1M4-4L6-3', shade, 1.23) +
    stroke('M0-4L2-4', '#f3a46b', 1.2)));
  return coat() + sleeve + head(a, vennFace(a), 1.5) + paperStar(a) + lower + grip;
}

export function venn(frame = 0) {
  return outlined(captainPose, cycle(frame, 11));
}
