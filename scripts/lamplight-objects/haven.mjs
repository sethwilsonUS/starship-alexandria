// Haven in the window light. The little forehead M, warm ears, pale chin,
// striped tail and the paw hanging off the edge survive down to tile size.
import { ink, snow, rep, g, at, spin, p, l, cut, disk, artboard } from './brush.mjs';
import { transform } from './landscape.mjs';

const coal = '#29273a', fur = '#575568', silver = '#9495a0', chin = '#e2d4be', rim = '#ffdfa4';
const mirror = (art) => art + g('scale(-1 1)', art);

function face(blink = false, back = false) {
  const head = cut('M-37-9L-44-48Q-43-52-38-49L-16-32Q1-38 17-32L37-49Q42-52 42-46L38-11Q48 9 27 24Q3 41-21 28Q-46 17-37-9Z', fur, 4);
  const light = l('M-38-12L-43-48L-16-31Q0-36 17-31L40-48', rim, 3);
  if (back) return head + mirror(p('M8-31Q15-12 11 15L22-29L38-43L34-9L27-18L22 12L40 0Q36 25 0 30Z', coal)) + light;
  const eye = blink
    ? l('M7-3Q17 4 27-4', ink, 4)
    : cut('M6-2Q14-14 27-8Q25 5 12 4L7 2Z', '#d4d975', 3) +
      disk(16.5, -3, 4, ink, 7) + disk(19, -6, 2.5, snow);
  return head + mirror(
    p('M19-26L38-43L33-15L28-22L27-18Z', '#c38681') +
    l('M36-36L34-23M23-26L30-30', '#f6cdb0', 1.8) +
    p('M2-30L7-19L14-30L17-27L9-12L3-20L0-13L-1-26Z', coal) +
    p('M24-23L18-14L31-18L34-11L12-11ZM6 4L8 21L29 19L38 6L27 8L37-3L22 6L12 7Z', silver) +
    p('M15 8L38-3L36 3L22 9L39 8L33 14L17 13L29 19L24 22Z', coal) +
    eye) + light +
    disk(0, 23, 11, chin, 8) + mirror(disk(7, 17, 10, '#d2c1af', 8) +
      l('M0 19Q4 24 10 21', coal, 1.7) +
      l('M14 15Q30 10 48 10M14 18Q34 17 51 21M14 21L43 29', snow, 1.6)) +
    cut('M-6 12Q0 10 6 12L0 19Z', '#aa6965', 2.1) + disk(-2, 13, 1.3, chin);
}

export function havenOnDuty() {
  return disk(1, 38, 115, '#21162c', 14) +
    cut('M-100 28C-116-22-44-72 28-44Q71-37 78 17L53 39H-84Z', fur, 4) +
    l('M-102 15C-102-21-44-65 21-45', rim, 4) +
    p('M-90-8Q-65-18-51 3Q-58-26-73-25L-64-31Q-50-32-32-9L-48-39L-36-43L-15-21L-20-47L-9-48L2-21L9-46L24-42L27 20L-21 31L-58 23L-88 34Z', coal) +
    cut('M-101 6Q-93 31-56 23Q-15 14 4 30Q19 45-4 46Q-55 38-80 46Q-118 43-101 6Z', silver, 4) +
    p('M-101 16L-92 24L-99 38L-90 43L-80 26L-69 26L-78 45L-68 43L-58 25L-45 23L-53 41L-42 41L-33 22L-22 23L-29 42L-16 42L-12 25Q16 35 2 45L-9 44L-6 40Q-77 31-89 45Q-111 38-101 16Z', coal) +
    disk(23, 36, 22, silver, 10, ink, 3) +
    at(54, 0, spin(-7, 0, 0, transform(0, 0, 1.19, face()))) +
    cut('M76 31Q83 4 104 10Q118 12 115 30L108 51Q104 63 92 60Q68 59 76 31Z', silver, 4) +
    p('M81 22L104 14L82 32L107 25L77 43Z', fur) +
    l('M82 56L87 47M94 59L97 49', coal, 2.6) +
    l('M110 44L106 53Q98 66 80 54', chin, 3);
}

// The tail follows a curled spine. Draw the stripes across it at constant
// intervals even as the tip sways, without scaling or shearing a flat image.
function tail(x, y, length, bend, tip) {
  const points = Array.from({ length: 23 }, (_, i) => {
    const t = i / 22;
    return [x + bend * Math.sin(t * 1.7) + tip * t ** 4, y - length * (t - t ** 7 * .18)];
  });
  const path = (from, to) => 'M' + points.slice(from, to).join('L');
  return l(path(0), ink, 14) + l(path(0), silver, 9) +
    '<g stroke-linecap="butt">' + rep(4, i => l(path(i * 5, i * 5 + 3), coal, 9.5)) + '</g>';
}

// One continuous contour from the rump to the toes and back over the spine.
// On contact the heel is raised and the toes spread. During recovery the
// hock stays behind the knee and the forepaw folds in under the chest.
const rear = [
  'C-40 8-29 12-40 23C-46 29-46 43-40 45C-38 46-28 47-27 43Q-26 39-33 38C-37 29-19 28-9 15',
  'C-40 5-33 14-36 22C-40 30-40 43-36 45C-31 47-21 46-21 43Q-20 39-27 37C-30 29-21 25-15 21Q-11 18-9 15',
  'C-41 9-29 14-30 23C-31 31-29 44-24 46C-17 47-10 46-10 43Q-10 39-17 37C-24 26-11 23-9 15',
  'C-42 10-26 12-24 24C-23 33-16 45-12 46C-7 47 1 46 1 42Q1 38-7 37C-19 26-5 24-9 15',
  'C-42 10-26 14-25 25C-24 33-18 44-12 45C-5 47-1 44-2 40Q-3 37-9 36C-20 25-2 20-9 15',
  'C-41 10-29 15-26 24C-23 32-17 40-9 40C-3 40 0 36-4 33Q-6 31-11 31C-19 25-8 23-9 15',
  'C-40 9-30 13-32 21C-35 30-23 37-18 36Q-11 35-14 31Q-15 29-20 29C-27 25-12 22-9 15',
  'C-40 8-33 11-39 19C-47 28-41 37-33 39Q-25 41-25 36Q-25 33-31 30C-34 25-15 24-9 15',
];
const front = [
  'C13 32 27 33 31 42C34 47 46 47 47 43Q48 38 41 37C30 27 34 13 28 4',
  'C10 30 23 35 24 42C26 48 40 47 40 43Q41 38 34 37C25 24 34 12 28 4',
  'C7 29 13 36 14 42C15 47 29 48 30 43Q30 38 24 37C21 28 33 14 28 4',
  'C6 33 3 36 5 42C7 48 19 47 20 43Q21 39 15 37C15 29 33 15 28 4',
  'C5 28 1 34 3 41C5 46 16 47 17 43Q18 38 13 36C12 29 33 16 28 4',
  'C7 27 2 31 7 36C10 40 19 40 20 35Q20 31 15 30C20 24 33 16 28 4',
  'C9 27 20 25 19 29C15 36 24 38 29 32Q33 27 26 23C23 19 31 15 28 4',
  'C11 27 28 26 30 35C32 40 42 40 43 36Q44 31 38 29C31 23 34 12 28 4',
];
const coat = 'url(#coat)', shade = 'url(#shade)';
const colors = '<linearGradient id="coat" x2="0" y2="1"><stop stop-color="#4b485b"/><stop offset=".45" stop-color="#686778"/><stop offset=".82" stop-color="#9698a4"/><stop offset="1" stop-color="#dfd2bc"/></linearGradient>' +
  '<linearGradient id="shade" x2="0" y2="1"><stop stop-color="#262537"/><stop offset=".7" stop-color="#454559"/><stop offset="1" stop-color="#888795"/></linearGradient>';

function profile(i, bob, leap) {
  // Hind and front stance end half a cycle apart. The lifted pair passes
  // inside the planted pair. In flight all four paws leave the ground.
  const far = (i + 4) % 8;
  const stride = (back, fore) => 'M-37-3' + rear[back] + 'Q-4 18 8 17' + front[fore] +
    'Q29-24 1 ' + (-14 + bob) + 'C-9 ' + (-13 + bob) + ' -30 ' + (-21 + bob) + ' -37-3Z';
  const [hind, fore] = leap ?? [(8 - i) % 8, i];
  const body = stride(hind, fore);
  const toe = (x, y) => at(x, y, l('M-3 0Q-3-2-5-3M0 0Q0-2-2-3', '#8b8289', 1.3));
  const backPaw = [[-31,44],[-25,44],[-14,45],[-3,44],[-6,44],[-7,38],[-18,34],[-29,37]];
  const frontPaw = [[43,44],[36,44],[26,45],[16,45],[13,44],[16,38],[25,34],[39,38]];
  return tail(-30, 0, 55, -20, 9 + 7 * Math.cos(i * Math.PI / 4)) +
    at(3, -6, cut(stride(...(leap ?? [(8 - far) % 8, far])), shade, 3.5)) +
    cut(body, coat, 3.4) + toe(...backPaw[hind]) + toe(...frontPaw[fore]) +
    at(0, bob, p('M-33-7Q-19-16-12 2Q-22-7-33-7M-19-13Q-8-15-7 6Q-10-3-19-13M-9-14Q-2-9 3 3L1-14L6-15Q6-5 12 4L12-15Z', coal) +
      l('M-34-7Q-29-17-7-14Q2-13 11-16', rim, 2.5)) +
    p('M-37-2Q-28-6-20 2Q-29-1-36 2ZM-35 6Q-27 1-22 8Q-29 5-34 10Z', '#444354') +
    p('M-10 15Q-8 9-10 4Q-5 11-10 15M7 15L11 8Q10 14 9 16Z', '#504d62') +
    p('M14 7L18 18L20 15L23 20L28 10Z', chin) +
    transform(28, -9 + bob, .61, face());
}

// The left and right contours meet in one curve under the chest. The heel
// rises before the toes leave the ground, bringing the paw back in an arc.
function straight(i, bob, away, lift) {
  const push = Math.cos(i * Math.PI / 4);
  const plume = tail(0, away ? 9 : -4, 55, 27 + push * 9, -13);
  const head = transform(push * 2, (away ? -18 : -7) + bob, away ? .67 : .81, face(false, away));
  const paw = side => {
    const step = lift === null ? side * push : 0;
    const flex = lift ?? Math.max(0, -side * Math.sin(i * Math.PI / 4));
    const end = 44 + step * 9 - 12 * flex;
    const x = side * (11 - 1.5 * step + 2 * flex);
    const wrist = x + side * (away ? 8 : 6);
    return {
      x, end, wrist,
      toes: at(x, end, l('M-3.6-.5Q-4-2-2-4M2-.5Q2-3 4-4', '#787685', 1.45)),
    };
  };
  const a = paw(-1), b = paw(1);
  const hip = away ? 30 : 26;
  const low = lift === null ? 24 + bob : 24 - lift * 5;
  const body = [
    'M-23 1',
    'C', -hip, 15, a.wrist, a.end - 17, a.wrist, a.end - 10,
    'c0 3 -5 6 -2 9', 'Q', a.x - 2, a.end + 2, a.x + 5, a.end - 1,
    'C', a.x + 13, a.end - 5, -10, low + 5, 0, low,
    'C', 10, low + 5, b.x - 13, b.end - 5, b.x - 5, b.end - 1,
    'Q', b.x + 2, b.end + 2, b.wrist + 2, b.end - 1,
    'c3-3 -2-6 -2-9', 'C', b.wrist, b.end - 17, hip, 15, 23, 1,
    'Q1-27-23 1Z',
  ].join(' ');
  const far = [-1, 1].map(j => {
    const end = lift === null ? 35 - 7 * j * push : 36 - 10 * lift;
    return g('scale(' + j + ' 1)', cut('M8 9Q30 18 22 ' + (end - 8) + 'q5 9-5 8Q4 ' + end + ' 8 9Z', shade, 3));
  }).join('');
  return far + (away ? head : plume) + cut(body, coat, 3.4) +
    mirror(p('M24 7Q15 5 11 14Q18 8 24 12ZM24 15Q17 12 12 20Q16 16 23 18Z', '#454355')) +
    a.toes + b.toes +
    (away ? l('M-20-1Q-16-7-8-8', rim, 2.6) + plume + p('M-3 15Q-1 18 4 16L7 9L-5 6Z', '#716f7e')
      : p('M-13 10Q-14 18-8 21L-9 18Q-6 22 0 23Q10 21 14 10Z', chin) + head);
}

function sit(i, nuzzle = false) {
  const breath = Math.sin(i * Math.PI / 4);
  const lean = nuzzle ? Math.sin(i * Math.PI / 7) : 0;
  const heart = nuzzle && i > 0 && i < 7 ? transform(-46, -34 - 2 * i, lean,
    cut('M0 11C-24-4-10-17 0-7C10-17 24-4 0 11Z', '#ef4b59', 3) +
    l('M-8-3Q-8-7-5-6', snow, 2)) : '';
  return tail(-18, 34, 56, -29, 10 + 9 * breath) +
    cut('M-26 43C-41 36-31 18-25 13L-21-5H21L25 13C31 18 41 36 26 43Z', fur, 3.4) +
    mirror(p('M-32 23Q-26 18-19 24L-33 27L-32 31Q-22 24-20 34L-30 37L-24 41L-9 43L-20 12Z', coal)) +
    cut('M-22 9C-27 17-19 32-20 42Q-24 53-12 52Q-3 53 0 47Q3 53 12 52Q24 53 20 42C19 32 27 17 22 9Z', coat, 3.3) +
    mirror(p('M21 20Q15 17 10 25Q16 21 21 23ZM20 26Q14 23 11 31Q16 27 19 29Z', '#525264') +
      l('M8 51Q7 48 9 46M14 51Q13 48 15 46', '#777480', 1.6)) +
    l('M0 47Q2 40 0 34', coal, 2.2) +
    p('M-20 7Q-19 22-12 26L-12 22L0 34L8 25L8 28Q17 23 20 8Z', chin) +
    transform(11 * lean, -9 + breath + 4 * lean, .86,
      spin(breath * 4 + lean * 17, 0, 0, face(nuzzle ? i > 0 && i < 7 : i === 7))) + heart;
}

// In flight, the cat reaches, gathers, and reaches again before landing.
const jump = [
  [3, 3], [1, 1], [0, 0], [7, 7], [6, 6], [5, 6], [4, 7], [3, 2],
];

function pose(row, i) {
  if (row === 0 || row === 7) return sit(i, row === 7);
  const leap = row >= 4;
  const lift = leap ? Math.sin(i * Math.PI / 7) : 0;
  const bob = leap ? 5 - lift * 8 : 2 * Math.cos(i * Math.PI / 2);
  const direction = (row - 1) % 3;
  return direction === 0 ? profile(i, bob, leap ? jump[i] : null) : straight(i, bob, direction === 2, leap ? lift : null);
}

// Seated (last cell blinks), then three directions each for trotting and jumping, then a nuzzle.
export function havenSheet() {
  return artboard(1024, 1024, colors, rep(8, row => rep(8, i =>
    at(64 + i * 128, 64 + row * 128, pose(row, i)))));
}
