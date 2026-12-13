// Closed and open states share a base silhouette and accent palette.
// Keep each lock distinct. Open vaults show empty interiors, since the reward was taken.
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
} from './brush.mjs';

const green = '#248166',
  stone = '#b0ced6',
  dusk = '#324567';
const rivet = (x, y) => at(x, y, disk(0, 0, 2.1, brass, 2.1, brown, 0.9) + disk(-0.45, -0.65, 1.15, snow));
const slots = (x, y, dx, lit) =>
  rep(4, (i) =>
    at(
      x + dx * i,
      y,
      r(-3.3, -4, 6.6, 8, ink, 1.5, brown, 1) +
        r(-1.7, -3, 3.4, 6, lit ? mint : gold, 1) +
        l('M-2 1H2', lit ? '#2ba597' : brass, 1),
    ),
  );
const iris = (x, y, n = 1) =>
  g(
    'translate(' + x + ' ' + y + ') scale(' + n + ')',
    disk(0, 0, 11, ink, 11, brass, 3) +
      disk(0, 0, 10, gold, 10, ink, 1) +
      disk(0, -1, 8, cream) +
      cut('M-2 1A4.1 4.1 0 1 1 2 1L3 5H-3Z', ink, 1.3),
  );
function safe(open, sticker) {
  const casework = 'M11 23L24 11H75L87 23V79H80V86H67V79H30V86H17V79H11Z';
  const door = 'M14 21L4 9L5 73L16 81H25V21Z';
  const side =
    cut(casework, '#334a63', 2.3) +
    cut('M11 24L24 11H75L87 23Z', '#7cabb1') +
    p('M25 12H62L41 22H14Z', '#c4d5cc') +
    cut('M11 23H87V79H11Z', '#8e4f34') +
    cut('M14 23H84V76H14Z', gold, 1.4) +
    cut('M18 26H80V73H18Z', '#36566b', 1.4) +
    rep(2, (i) => rep(2, (j) => rivet(17 + 64 * i, 27 + 45 * j))) +
    l('M20 82H27M70 82H77', gold, 2);
  const hinged =
    cut(door, '#537285') +
    cut('M7 15L16 23V76L8 71Z', dusk, 1) +
    l('M13 28V65', gold, 2.4) +
    l('M20 23V75', brass, 4) +
    rep(2, (i) => at(0, 34 + i * 29, r(15, -6, 10, 13, gold, 2, ink, 2)));
  const locked =
    r(23, 30, 53, 40, '#17334c', 3, ink, 2) +
    p('M25 35L28 32H72L52 48H25Z', '#49667e') +
    r(25, 32, 49, 36, 'none', 3, '#769baf', 1.5) +
    r(31, 32, 36, 11, brass, 2, ink, 1.5) +
    slots(36, 37, 8.6, false) +
    rep(2, (i) => at(0, 38 + i * 23, r(17, -5, 10, 10, gold, 2, ink, 2) + l('M20-2H24', snow, 1.7))) +
    at(
      48,
      56,
      disk(0, 0, 14, brass, 14, ink, 2.2) +
        disk(0, 0, 10.8, ink, 10.8, cream, 2) +
        rep(3, (i) => spin(i * 120, 0, 0, l('M0 0V-12', gold, 3.3) + disk(0, -12, 2.4, snow))) +
        disk(0, 0, 5.2, brass, 5.2, ink, 1) +
        disk(0, -1, 3.8, gold),
    ) +
    r(68, 45, 5, 19, gold, 2, ink, 1.6) +
    gleam(75, 23, 7);
  const empty =
    r(20, 29, 58, 42, ink, 2) +
    p('M66 31L77 29V69L66 59Z', '#1d756f') +
    p('M23 69L30 58H66L77 69Z', '#376575') +
    rep(2, (i) => at(0, 47 + i * 19, cut('M22 0L29-6H66L77 0Z', '#499e9c', 1.4) + l('M23 1H76', mint, 2.2))) +
    hinged +
    gleam(62, 33, 6, mint);
  return sticker([casework, ...(open ? [door] : [])], side + (open ? empty : locked));
}

function reliquary(open, sticker) {
  const outline =
    'M9 84V74L16 70V35L11 31L16 15L21 30Q29 17 42 14L48 5L54 14Q69 18 75 30L80 15L85 31L80 35V70L87 74V84Z';
  const arch = 'M27 67V44Q27 30 48 17Q69 30 69 44V67Z';
  const masonry =
    cut(outline, dusk, 2.4) +
    cut('M18 69V47Q18 26 48 10Q78 26 78 47V69Z', stone) +
    cut('M24 68V45Q24 26 48 14Q72 26 72 45V68Z', gold, 1.5) +
    rep(2, (i) =>
      at(
        16 + 64 * i,
        0,
        cut('M-6 33L0 13L6 33L4 39V70H-4V39Z', stone) +
          p('M0 16L5 32L3 39V69H0Z', '#5d7896') +
          p('M-5 33L0 15L5 33H-5Z', gold) +
          l('M-5 34H5M-5 62H5', ink, 2) +
          l('M-4 38H4M-5 65H5', cream, 2.5),
      ),
    ) +
    cut('M8 74L15 68H81L88 74V84H8Z', stone, 2) +
    p('M12 79H84V82H12Z', '#56648c') +
    l('M12 74H84', cream, 2.2) +
    slots(33, 76, 10, open) +
    cut('M48 5L54 14L48 22L42 14Z', gold) +
    gleam(48, 13, 7);
  const gates =
    cut(arch, '#334978') +
    p('M29 59H67V66H29Z', brass) +
    l('M31 64V46Q31 34 48 24Q65 34 65 46V64', gold, 1.7) +
    at(
      48,
      42,
      rep(8, (i) => spin(i * 45, 0, 0, cut('M0 1Q-12-9 0-17Q12-9 0 1Z', i % 2 ? mint : '#709bf2', 1.6))),
    ) +
    iris(48, 48, 1.02) +
    l('M48 59V66', ink, 2) +
    gleam(66, 25, 8, snow);
  const openGates =
    cut(arch, ink) +
    p('M27 67L37 56H59L69 67Z', '#528eab') +
    p('M33 57Q48 47 64 57Q48 67 33 57Z', url('beam')) +
    rep(2, (i) =>
      g(
        'translate(' + (i ? 96 : 0) + ' 0) scale(' + (i ? -1 : 1) + ' 1)',
        cut('M27 41L35 30V58L25 66L14 58V33L26 22Z', '#344972') +
          l('M18 36L23 31V59L18 56Z', gold, 1.6) +
          l('M32 36V53', mint, 2),
      ),
    ) +
    gleam(44, 45, 6, mint) +
    gleam(55, 33, 4);
  return sticker([outline], masonry + (open ? openGates : gates));
}

function lockbox(open, sticker) {
  const box = 'M6 46L16 27H80L90 46V73L83 81H13L6 73Z';
  const lid = open ? 'M11 51L8 19L16 10H80L88 19L85 51Z' : 'M6 44L17 24H24L29 17H67L72 24H80L90 44V56H6Z';
  const back = open
    ? cut(lid, brass) +
      cut('M13 20L18 14H78L83 20L81 40H15Z', dusk) +
      p('M18 18H78L75 34H20Z', ink) +
      rep(5, (i) => at(27 + i * 10, 0, l('M0 20V32', '#2f4864', 4))) +
      l('M17 34H79', mint, 2.4) +
      cut('M6 50L16 38H80L90 50V55H6Z', gold) +
      cut('M15 49L21 42H75L80 49V52H15Z', ink) +
      l('M20 49H76', '#427988', 2.5)
    : '';
  const lower =
    cut('M6 52H90V73L83 81H13L6 73Z', '#405e76') +
    p('M7 54H89V61H7Z', '#273650') +
    p('M11 58H32V77H17Z', '#688fa0') +
    rep(2, (i) => at(15 + 66 * i, 0, cut('M-7 61H5V79H-1L-7 73Z', '#f06834') + rivet(0, 68))) +
    l('M26 77H70', ink, 3) +
    l('M27 74H69', '#b9c6cc', 1.8);
  const top =
    cut(lid, '#b34025', 2.3) +
    cut('M27 24L31 17H66L71 24Z', gold) +
    cut('M6 44L17 24H80L90 44Z', '#fb8043') +
    p('M19 25H78L64 37H12Z', '#ffbd75') +
    l('M16 40H81', gold, 1.7) +
    cut('M25 25H72L77 40H20Z', dusk) +
    cut('M30 35L46 26H55L69 35Z', gold, 1.3) +
    rep(2, (i) => at(20 + i * 54, 0, r(-6, 42, 12, 16, gold, 2, ink, 1.8) + l('M-3 47H3', cream, 2.1))) +
    l('M31 49H65', ink, 6) +
    slots(34, 49, 9, false) +
    gleam(76, 27, 7);
  const screen = at(
    49,
    open ? 63 : 65,
    r(-20, -8, 40, 16, ink, 3, brass, 2) +
      r(-16, -4, 20, 8, '#124556', 1) +
      l('M-14 0H-11L-8-2L-6 2L-3 0H1', mint, 1.8) +
      disk(12, 0, 4, open ? mint : '#ff6736', 4, cream, 1.2) +
      disk(11, -1, 1.4, snow),
  );
  return sticker([box, lid], back + lower + (open ? '' : top) + screen);
}

function cache(open, sticker) {
  const form = 'M15 33Q15 22 48 22Q81 22 81 33V73Q81 85 48 85Q15 85 15 73Z';
  const rim = open
    ? 'M13 26Q14 6 48 6Q83 6 83 26V43H13Z'
    : 'M10 27Q10 16 48 16Q86 16 86 27V38Q86 47 48 47Q10 47 10 38Z';
  const plant = 'M39 29Q31 9 12 15Q14 31 39 29Z M46 31Q44 11 63 5Q72 27 46 31Z';
  const lower =
    cut(form, green) +
    p('M18 32L32 33L35 82Q22 80 18 75Z', '#47c484') +
    p('M64 29H78V75L61 81Z', '#20414e') +
    cut('M12 67Q48 82 84 67V77Q48 94 12 77Z', brass) +
    l('M14 70Q48 85 82 70', gold, 3.4) +
    rep(4, (i) =>
      at(
        [23, 33, 63, 73][i],
        i === 0 || i === 3 ? 51 : 57,
        r(-4, -8, 8, 17, ink, 3) + cut('M0 6Q-7 1 0-5Q6 1 0 6Z', open ? mint : gold, 1.1),
      ),
    );
  const packed =
    cut(rim, '#268979') +
    disk(48, 27, 38, gold, 11, ink, 2.2) +
    disk(48, 27, 30, green, 7, brown, 1.5) +
    l('M14 36Q49 47 83 36', '#73dfa7', 2) +
    cut('M39 35L57 35V62L48 69L39 62Z', brass) +
    iris(48, 52);
  const opened =
    cut(rim, brass) +
    disk(48, 24, 33, green, 16, ink, 2) +
    disk(48, 24, 28, ink, 12, '#96d189', 2) +
    disk(48, 37, 38, gold, 10, ink, 2) +
    disk(48, 37, 32, ink, 7, brass, 1.7) +
    disk(48, 40, 22, url('beam'), 5) +
    cut('M41 46H55V61H41Z', gold) +
    rivet(48, 56);
  const sprout =
    cut(plant, '#95db47') +
    p('M16 17Q33 17 37 27Q19 26 16 17Z', '#d7ed7a') +
    l('M42 29Q39 22 24 20M41 31Q46 22 57 15', '#255d49', 2.6) +
    gleam(66, 21, 7, snow);
  const root =
    l('M19 36Q4 45 19 69M78 66Q92 52 81 42', ink, 5) +
    l('M19 36Q4 45 19 69M78 66Q92 52 81 42', '#68af54', 2.6);
  return sticker([form, rim, plant], lower + (open ? opened : packed) + sprout + root);
}
// Banded sea chest, velvet prompt box, bevelled plate case and cedar coffer.
// The four locks follow the same dial convention as their printed clues.
function travellingChest(theme, open, sticker) {
  const [main, lit, side, lid, crest] = {
    harbor: [
      '#147386',
      '#62d7d2',
      '#15455e',
      'M11 40Q10 14 29 14H67Q86 14 85 40Z',
      l('M0-8V8M-6-3H6M-9 0Q-6 8 0 8Q6 8 9 0', cream, 2.6) + disk(0, -8, 3, 'none', 3, cream, 2),
    ],
    theatre: [
      '#992044',
      '#f05a58',
      '#521637',
      'M10 38L12 17Q24 7 39 17L48 9L57 17Q71 7 84 17L86 38Z',
      l('M-4 4V-6L7-9V2', cream, 3) + disk(-7, 5, 4, snow, 3) + disk(4, 3, 4, snow, 3),
    ],
    observatory: [
      '#3a5582',
      '#8abfea',
      '#212f59',
      'M10 39V25L20 13H76L86 25V39Z',
      disk(0, 0, 8, 'none', 8, mint, 1.3) +
        spin(-28, 0, 0, disk(0, 0, 13, 'none', 3, gold, 1.5)) +
        gleam(0, 0, 9),
    ],
    caravan: [
      '#9c4627',
      '#ffab49',
      '#5b2334',
      'M10 40V29Q22 27 24 19H35L48 8L61 19H72Q74 27 86 29V40Z',
      cut('M0-10L9 0L0 10L-9 0Z', gold, 1.6) + p('M0-6L5 0L0 6L-5 0Z', green),
    ],
  }[theme];
  const base = 'M9 37H87V78H80V84H68V78H28V84H16V78H9Z';
  const raised = 'M11 42V15Q11 7 19 7H77Q85 7 85 15V42Z';
  const casework =
    cut(base, main, 2.4) +
    p('M11 40H84V47H11Z M69 47H85V76H22Z', side) +
    r(8, 70, 80, 7, brass, 2, ink, 2) +
    l('M11 72H85', gold, 1.6) +
    rep(2, (i) =>
      at(
        13 + i * 61,
        0,
        r(0, 40, 9, 37, gold, 1.7, ink, 1.4) + r(1, 43, 3, 29, brass) + rivet(5, 51) + rivet(5, 70),
      ),
    ) +
    r(26, 51, 44, 16, side, 2, ink, 2) +
    slots(32, 59, 10.5, open);
  const unlatched =
    cut(raised, brass, 2.4) +
    r(15, 11, 66, 23, side, 3, gold, 2) +
    r(19, 15, 58, 16, main, 2, ink, 1.4) +
    r(36, 12, 24, 6, gold, 2, ink, 1.2) +
    cut('M8 33H88V47H8Z', gold) +
    r(13, 35, 70, 10, ink, 2) +
    disk(48, 39, 31, url('beam'), 5) +
    cut('M41 45H55V52H41Z', brass, 1.4) +
    rivet(48, 49);
  const closed =
    cut(lid, lit, 2.5) +
    p('M13 30H83L85 38H11Z', main) +
    rep(2, (i) => at(14 + i * 59, 0, cut('M0 38L3 21L10 17L8 38Z', gold, 1.5) + rivet(6, 27))) +
    r(8, 36, 80, 8, brass, 2, ink, 2) +
    l('M11 38H85', gold, 2) +
    disk(48, 30, 15, ink, 15, gold, 2.6) +
    at(48, 30, crest) +
    gleam(62, 21, 7) +
    cut('M43 41H53V49H43Z', gold, 1.2) +
    disk(48, 45, 2, ink);
  const trim = {
    harbor:
      l('M9 50Q-1 61 13 67M87 51Q96 61 84 67', brown, 4) + l('M9 50Q-1 61 13 67M87 51Q96 61 84 67', gold, 2),
    theatre: rep(2, (i) =>
      at(15 + i * 66, 46, cut('M0 0Q1 12 7 16L0 21L-7 16Q-1 12 0 0', lit, 1.5) + rivet(0, 4)),
    ),
    observatory: p(
      'M9 41H32L26 44L23 55L21 45L17 49L13 44H9Z M89 41H63L67 46L71 44L76 60L78 45L83 50L86 45Z',
      snow,
    ),
    caravan: rep(2, (i) => at(17 + i * 62, 60, cut('M0-9L6 0L0 9L-6 0Z', '#5959c1', 1.4) + gleam(0, 0, 5))),
  }[theme];
  return sticker([base, open ? raised : lid], casework + (open ? unlatched : closed) + trim);
}
export function vault(theme, open, sticker) {
  if (['harbor', 'theatre', 'observatory', 'caravan'].includes(theme))
    return travellingChest(theme, open, sticker);
  const kinds = { scriptorium: safe, cathedral: reliquary, university: lockbox, gardens: cache };
  return kinds[theme](open, sticker);
}
