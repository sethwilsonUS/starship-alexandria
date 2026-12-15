// Four field paintings. Fixed seeds keep foliage, dust and reflections out
// of the expedition's random streams. All dimensions are in the 800 × 350 frame.
import { havenOnDuty } from './haven.mjs';
import {
  ink, cream, gold, brass, snow, brown, mint, rep, g, at, spin, p, l, cut,
  r, disk, gleam, url, gradient,
} from './brush.mjs';
import {
  marine, night, fade, pair, transform, color, flare, horizon, brush,
  herb, rust, moss, shelves, sepiaPage, fracture,
} from './landscape.mjs';

function clock(x, y, s, hands = 'M-22-14L0 0L18-21') {
  return transform(x, y, s,
    disk(0, 0, 47, brass, 47, night, 5) +
    disk(0, 0, 41, cream, 41, brown, 3) +
    rep(12, (i) => spin(30 * i, 0, 0, r(-1.6, -37, 3.2, i % 3 ? 5 : 9, ink))) +
    l(hands, ink, 5) + disk(0, 0, 4.2, '#b44832'));
}

function book(x, y, s, c) {
  return transform(x, y, s, r(0, 0, 92, 17, c, 5, ink, 2) +
    r(7, 3, 85, 11, cream, 3, brown, 1.3) + l('M32 7H91M14 11H76', '#ca9571', 1.1) +
    p('M67 8H76L74 25L70 22L65 25Z', '#bd4433'));
}

function school() {
  const b = brush(42346);
  const defs = horizon(196, ['#8a7088', '#ef9160', '#ffdf83', '#fff7b9']) +
    gradient('tile', ['#e89952', '#995557', '#281f3b']) +
    gradient('locker', ['#20656d', '#39848a', '#113253']) +
    gradient('shaft', ['#ffeb82/.52', '#ffc763/0']);
  const lockers = (n) => rep(n, (i) => at(59 * i, 0,
    r(0, 0, 59, 224, url('locker'), 3, ink, 3) +
    l('M3 221V3H56M5 218H55', '#6fb8a6', 2) +
    rep(4, (j) => r(15, 16 + j * 6, 29, 2.8, ink, 1)) +
    rep(3, (j) => r(15, 198 + j * 5, 29, 2.6, ink, 1)) +
    r(6, 81, 12, 34, '#203143', 3, night, 2) +
    disk(12, 93, 6, '#bf9564', 6, ink, 2) +
    (i % 3 === 1 ? spin(-7, 30, 60, r(23, 50, 26, 29, '#f2c978') +
      l('M29 62H44M29 67H40', brown) + r(31, 47, 9, 7, '#eadbaf')) : '')));
  const back = b.sky(0) + disk(486, 122, 48, snow) + b.ridge(201, 45, '#b16559') +
    b.woods(196, 38, rust) + b.birds(330, 78, .65) +
    r(0, 203, 800, 147, url('tile')) +
    rep(12, (i) => l('M405 147L' + (i * 137 - 370) + ' 359', '#67394a', 2)) +
    rep(5, (i) => r(0, 211 + i * i * 8, 800, 2, '#733844')) +
    r(200, 0, 450, 50, '#693f47') +
    rep(6, (i) => r(234 + i * 69, 48, 7, 156, brown)) +
    l('M210 51H610M210 99H610M210 199H610', '#6d3840', 9) +
    l('M210 55H610M210 104H610', gold, 2) +
    fracture('M467 54L475 70L465 81L471 97M475 70L492 76L504 69') +
    clock(398, 41, .65, 'M0-28V0L21 6');
  // A pocket exhibition in the open locker. The paper chart has been
  // pinned over yesterday's homework and Saturn hangs on fishing line.
  const exhibit = at(116, 28,
    r(0, 0, 55, 218, night, 2, ink, 3) +
    r(1, 16, 52, 5, '#a17a59') + r(1, 103, 52, 6, '#a17a59') +
    rep(3, (i) => at(10 + i * 15, 0, l('M0 20V' + [47, 79, 39][i], '#96bfbc', 1))) +
    disk(10, 46, 7, '#e07235') + disk(40, 42, 5, mint) +
    disk(26, 76, 14, gold) + spin(-19, 26, 76,
      l('M13 71C-16 84 69 87 39 71', '#ffcf9f', 3.5)) +
    flare(26, 76, 52, .42) +
    rep(6, (i) => r(3 + i * 8, 161 - i % 3 * 6, 7, 42 + i % 3 * 6, b.pick([brass, marine, '#bc4843']), 1, ink, 1)) +
    cut('M-2 0L-48 25V236L-2 219Z', '#1a5360', 3) +
    l('M-42 226V31L-6 10', '#519692', 2) +
    p('M-44 64L-5 46V137L-44 148Z', '#f8d48a') +
    p('M-39 77L-29 72L-19 85L-25 108L-14 116L-34 131Z', '#8a975d') +
    l('M-33 85Q-11 81-23 104T-17 126', brown, 2) +
    l('M-24 122L-11 131M-24 133L-11 119', '#ac311b', 3) +
    disk(-25, 58, 3, '#ca5132') + gleam(-22, 177, 8, gold));
  const wings = g('matrix(1 .16 0 1 -8 6)', lockers(5)) +
    exhibit + g('matrix(1 -.15 0 1 565 42)', lockers(5)) +
    cut('M0 0L287 43V59L0 18ZM565 34L800-6V12L565 52Z', '#5d3a40', 3) +
    l('M0 14L287 54M566 47L800 7', '#f19e59', 3) +
    b.ivy(260, 45, .9, 123, moss) + b.ivy(231, 38, .88, 77, herb) +
    b.ivy(582, 37, 1.1, 110, herb) + b.ivy(656, 27, .95, 81, moss);
  const sunlight = flare(478, 121, 169, .86) +
    p('M451 53H519L372 350H158Z M532 53H548L420 350H390Z', url('shaft')) +
    fade(p('M430 205H516L392 350H207Z', gold), .3) +
    b.motes(96);
  const plane = spin(-9, 407, 154,
    cut('M301 136L520 110L372 204L371 166Z', '#fff6c8', 3) +
    p('M371 166L520 110L395 170L372 204Z', '#c47b46') +
    cut('M395 170L520 110L429 201Z', '#ffd882', 2.3) +
    l('M314 137L502 114L374 165', snow, 3));
  const desk = cut('M-8 285L220 259L328 305L310 321L-8 352Z', '#543142', 4) +
    cut('M-8 271L230 254L328 303L-8 337Z', '#ad6546', 3) +
    l('M0 331L316 301', gold, 3) +
    book(80, 254, 1.55, '#8d393d') + book(99, 233, 1.42, marine) +
    at(161, 214, l('M1-7Q2-26 13-27', brown, 5) +
      p('M5-13Q-18-11-18-30Q3-30 5-13Z', '#53954d') +
      cut('M0-8C-35-22-30 11-15 23Q-10 27 0 24C17 32 37-2 19-11Q9-16 0-8Z', '#ce4433') +
      disk(12, -4, 6, '#ffb960', 3)) +
    sepiaPage(579, 274, -13, 1.2) + b.foliage(780, 305, 2.2, 64, moss);
  return [defs, back + wings + sunlight + plane + desk];
}

function library() {
  const b = brush(35732);
  const defs = horizon(211, ['#152052', '#495385', '#dd8980', '#ffd290']) +
    gradient('desk', ['#965044', '#371d32', '#180e27']) +
    gradient('shade', ['#6cffce', '#008975', '#034545', '#23d798']);
  const windows = b.sky() + color(339, 100, 166, 170, 'moon', .78) +
    disk(339, 100, 42, '#fffadb') + b.ridge(212, 41, '#383553') +
    rep(19, (i) => {
      const h = b.rand(71) + 25;
      return at(21 + i * 45, 220 - h, r(0, 0, 48, h, '#222141') +
        rep(4, (j) => r(5 + j * 11, 9, 5, 10, b.pick([gold, '#694067', ink]))));
    }) +
    b.birds(366, 104, .54) + rep(7, (i) => r(188 + 73 * i, 0, 8, 221, '#371d3e')) +
    l('M150 57H683M150 167H683', '#371d3e', 7) +
    fracture('M406 56L417 41L411 30L430 0M417 41L447 33') +
    shelves(b, -19, -18, 243, 6, .13) + shelves(b, 570, 13, 244, 6, -.13) +
    b.ivy(202, -5, 1.13, 100, herb) + b.ivy(235, 0, 1, 167, moss) +
    b.ivy(584, 0, .9, 125, herb) + b.ivy(615, -3, 1, 84, moss);
  const desk = r(-8, 222, 816, 128, url('desk'), 0, night, 5) +
    l('M242 224H284', brass, 4) + r(0, 299, 800, 4, brass) + r(0, 308, 800, 9, night) +
    color(340, 237, 339, 62, 'lamp', .55) +
    book(98, 241, 1.61, '#863f43') + book(102, 216, 1.43, '#1d5262') +
    book(94, 197, 1.3, '#b05f35') + book(513, 232, 1.48, '#164944') +
    book(532, 213, 1.3, '#ab4c38');
  const lamp = at(245, 83, disk(0, 145, 50, '#734138', 10, night, 4) +
    r(-6, 0, 12, 145, brass, 3, ink, 3) + l('M3 16V138', gold, 2) +
    disk(0, 133, 24, brass, 8, night, 2) +
    l('M-51 66Q-51 25-48 8H54L55 76', gold, 2) + disk(55, 76, 4.5, gold) +
    disk(0, 26, 72, cream, 8, '#074641', 3) +
    cut('M-78 25Q-77-25-49-29H49Q77-25 78 25Z', url('shade'), 4) +
    l('M-60-9Q-57-21-43-21H31', '#aaffc4', 4) + flare(1, 36, 99, .65));
  const cat = at(407, 206, havenOnDuty());
  return [defs, windows + lamp + desk + cat + b.motes(68) + b.foliage(42, 309, 2.7, 65, moss)];
}

function rec() {
  const b = brush(4654);
  const defs = horizon(178, ['#25385d', '#428fa1', '#e4e7b2', '#ffbd82']) +
    gradient('pool', ['#0f4664', '#2bbeb7', '#197792', '#102e59']) +
    gradient('beam', ['#fff3a8/.48', '#ddfff0/0']);
  const roof = b.sky(53) + disk(538, 98, 42, snow) + flare(538, 98, 173, .7) +
    b.ridge(177, 44, '#507a75') + b.woods(169, 31, herb) +
    rep(11, (i) => r(i * 80 - 6, 0, 12, 180, marine)) +
    l('M0 74H800M0 140H800M0 171H800', marine, 6) +
    l('M0 78H800M0 137H800M0 173H800', '#76b2ae', 2) +
    p('M0 0H800V20L687 28L667 12L582 33L568 18L501 38L0 24Z', ink) +
    rep(6, (i) => b.ivy(i * 146 + 17, 0, .95, 58 + b.rand(79), moss)) +
    b.ivy(663, 15, 1.1, 112, herb) +
    fracture('M400 76L424 88L418 96L432 123L421 136M422 90L444 84') +
    l('M27 10Q361 159 780 36', ink, 3) +
    rep(17, (i) => {
      const u = (i + .45) / 17;
      return at(27 + 668 * u + 85 * u * u, 10 + 298 * u - 272 * u * u,
        spin(21 - i * 2.4, 0, 0, cut('M-15 0H15L0 32Z', ['#df6d59', cream, '#349e9a'][i % 3], 1.8)));
    });
  const water = r(0, 172, 800, 178, url('pool')) +
    rep(9, (i) => p('M' + (i * 100 - 12) + ' 175l' + (i - 4) * 95 + ' 185h38L' +
      (i * 100 + 9) + ' 175Z', '#123f6466')) +
    rep(400, () => r(b.rand(800), b.rand(177) + 173, b.rand(38) + 2, b.rand(2.2) + .6,
      b.pick(['#4bcbbd88', '#14456a77', '#fffee767', '#55ffdfcc']), 1)) +
    color(527, 187, 124, 28, 'lamp', .69) +
    rep(70, () => r(457 + b.rand(114), 180 + b.rand(68), 5 + b.rand(35), 1.5, '#fff8909a')) +
    rep(2, (i) => rep(35, (j) => {
      const y = 178 + j * j * .16;
      const size = 3 + j * .27;
      return disk(400 + (i ? 1 : -1) * (70 + .81 * (y - 170)), y, size,
        j % 6 < 3 ? '#f8e1ae' : '#e55d4f', size * .62, '#17526a', 1);
    }));
  const board = cut('M50 175V64Q58 32 86 34H171V51H84Q67 51 67 66V176Z', '#699c99', 4) +
    cut('M16 72H297L278 87H16Z', '#f5d9a4', 4) +
    r(20, 77, 254, 5, '#d97154') +
    rep(6, (i) => r(98, 84 + i * 16, 53, 6, '#70989f', 1, ink, 2)) +
    l('M98 181V51Q106 26 125 26Q145 26 148 51V181', night, 10) +
    l('M97 181V51Q104 26 125 26Q143 26 147 51V181', '#aedfd5', 4) +
    b.ivy(197, 72, .84, 92, herb) + b.ivy(229, 75, 1, 61, moss);
  const ball = disk(380, 241, 61, '#145475', 8) +
    at(378, 201, disk(0, 0, 42, cream, 42, ink, 3) +
      p('M-11-7Q-32-11-34-23Q-21-42 3-41Q-21-27-11-7M-11-7Q12-22 37-17Q47 4 32 25Q19 3-11-7M-11-7Q-14 17 5 41Q-16 42-30 29Q-30 8-11-7', '#ed6448') +
      disk(-12, -6, 8, '#37858c', 9, '#16556c', 2) +
      l('M-23-26Q-13-36 1-36', snow, 3)) +
    l('M315 241Q361 235 389 242T450 240M365 249H405', '#b9fff4', 2.5);
  const foreground = p('M800 183H735L502 350H800Z', ink) +
    p('M800 216H727L540 350H800Z', '#356b77') +
    l('M537 343L745 196', '#94d4c7', 5) +
    book(631, 295, 1.28, '#cc5442') + book(648, 276, 1.18, '#192749') +
    b.foliage(799, 272, 2.4, 60, herb);
  return [defs, roof + water + board + p('M493 0H564L438 253H238Z', url('beam')) +
    ball + b.motes(67) + foreground];
}

function depot() {
  const b = brush(6271);
  const defs = horizon(226, ['#101b45', '#324575', '#6583a4', '#dd9c7a']) +
    gradient('nose', ['#3e7872', '#1b585e', '#123347', '#0a1f33']) +
    gradient('paving', ['#47647a', '#182443', '#080f24']) +
    gradient('mist', ['#ffde94/0', '#ffde94/.48']);
  const air = b.sky(67) + color(572, 109, 168, 168, 'moon', .67) +
    disk(572, 109, 35, '#d5f1f2') + b.ridge(219, 42, '#333c5e') +
    b.ridge(231, 36, '#1b2747') +
    rep(7, (i) => at(i * 130, 159, r(0, 0, 5, 76, ink) + r(-14, 5, 34, 4, ink) +
      l('M0 3Q70 28 130 3', marine))) +
    r(0, 232, 800, 118, url('paving')) +
    p('M615 232L128 350H0V232Z', '#091326') +
    l('M324 241L-211 350M514 239L45 350M616 241L193 350', '#657888', 6) +
    rep(107, () => r(b.rand(800), 242 + b.rand(111), b.rand(54), 1.8, '#a4e9ff3a', 1));
  const train = cut('M-10 6L348 84V241L-10 327Z', url('nose'), 4) +
    p('M0 14L350 87V99L0 58Z', '#508381') +
    p('M0 185L360 169V186L0 212Z', gold) +
    l('M-9 225L347 193M0 282L348 221', '#bf7641', 4) +
    rep(6, (i) => {
      const x = i * 58;
      const y = 76 + i * 6;
      return at(x, y, r(0, 0, 45 - 2 * i, 87 - i * 6, i === 2 ? marine : '#ffb257', 7, ink, 5) +
        r(3, 7, 38 - 2 * i, 9, '#ffdf8f', 3) +
        l('M18 0V' + (87 - 6 * i), ink, 3));
    }) +
    cut('M297 232V135C297 43 473 35 499 138L507 227L484 257H318Z', url('nose'), 5) +
    l('M302 138Q302 80 396 75Q472 79 489 135', '#94b497', 3.5) +
    cut('M314 146Q322 92 381 100V147Z', '#142037', 4) +
    cut('M414 100Q474 94 484 146H414Z', '#132039', 4) +
    p('M337 113L320 140H341L366 104ZM434 105L418 133V141H428L451 110Z', '#40667e') +
    cut('M298 163L401 190L500 161V177L401 210L298 178Z', '#ffc565') +
    l('M299 187L401 219L501 185', '#df9252', 3.7) +
    r(319, 230, 167, 14, night, 5, '#80604a', 3) +
    disk(399, 139, 22, brass, 22, ink, 4) +
    disk(399, 139, 15, snow) +
    p('M387 143L415 143L745 346H495Z', url('mist')) +
    flare(399, 139, 120) + gleam(399, 139, 33) +
    color(510, 269, 94, 17, 'lamp', .7);
  const roof = p('M-5 0H803V121L720 118L641 69L471 31H-5Z', night) +
    p('M515 13H800V95L734 96Z', '#26334c') +
    l('M531 21L729 100H800M700 16L798 81M600 20L749 96', '#526477', 4) +
    r(739, 60, 27, 235, night) + r(743, 123, 5, 148, '#64404b') +
    l('M627 22V71', ink, 10) + clock(627, 110, 1.01) +
    b.ivy(761, 116, 1.16, 119, moss) + b.ivy(729, 105, .99, 73, moss);
  const luggage = at(614, 255,
    cut('M0 6Q0-14 16-14H48Q62-14 62 6H53Q53-5 45-5H16Q9-5 9 6Z', brass, 3) +
    r(-31, 5, 128, 69, '#9b4939', 8, night, 4) + r(-29, 21, 124, 5, gold) +
    rep(2, (i) => at(i * 82 - 13, 6, r(0, 0, 12, 66, '#432339', 2, ink, 2) +
      r(-2, 12, 16, 14, brass, 2, ink, 2))) +
    spin(19, 43, 19, r(28, 12, 24, 34, cream, 3, ink, 2) + l('M32 23H47M32 29H44', brown)));
  return [defs, air + train + roof + rep(184, () =>
    at(b.rand(800), b.rand(350), l('M0 0L-6 19', '#cdefff45', 1))) + luggage +
    book(448, 313, 1.34, '#096a69') + sepiaPage(534, 298, -6, .87)];
}

export const neighborhoods = { school, library, rec, depot };
