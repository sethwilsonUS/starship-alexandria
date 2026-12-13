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
import { vault } from './vaults.mjs';
const ruby = '#df4836',
  sea = '#16777b';
const defs =
  gradient('sun', ['#fffde1', '#ffffbc/.85', '#ffbc31/.32', '#ff981a/0'], true) +
  gradient('beam', ['#e4ffff', '#7affff/.83', '#48d2ff/.4', '#4172ff/0'], true) +
  gradient('pages', ['#fffff6', '#ffe391', '#e78a3e']);
const light = (x, y, a) => disk(x, y, a, url('sun'));
const shine = (x, y, a) => disk(x, y, a, url('beam'));

// Two passes of linework around the union keep each pickup easy to find on a speckled floor.
export function sticker(outline, paint, edge = cream) {
  return (
    rep(2, (i) => outline.map((d) => p(d, i ? edge : ink, i ? edge : ink, i ? 4.7 : 7.4)).join('')) + paint
  );
}
const half = (art) => art + g('translate(96 0) scale(-1 1)', art);
function book() {
  const back = 'M7 29Q30 24 48 34Q66 24 89 29L90 77Q68 72 48 82Q29 72 6 77Z';
  const ribbon = 'M66 59L75 58L76 87L71 83L66 90Z';
  const page = 'M10 24Q26 15 48 28Q68 15 86 24L85 69Q63 65 48 76Q33 65 11 69Z';
  const star = 'M48 7Q50 22 62 23Q50 25 48 39Q46 25 34 23Q46 22 48 7Z';
  return sticker(
    [back, ribbon, page, star],
    cut(back, brown, 2.5) +
      half(
        p('M8 33V74Q33 69 48 79V38Z', ruby) +
          p('M8 63L11 67L18 74L8 75Z', gold) +
          cut('M8 28Q35 24 48 33V76Q25 69 8 72Z', '#eda340', 1.3),
      ) +
      cut(page, url('pages')) +
      half(
        p('M11 25Q23 17 46 28L47 73Q33 63 12 66Z', snow) +
          l('M13 62Q27 59 42 65', '#e9973c', 1.5) +
          at(
            0,
            42,
            rep(3, (i) => at(0, i * 5, l('M16 0Q24-2 39 3', i === 0 ? '#a84e24' : '#cc8a44', 2.4))),
          ),
      ) +
      l('M48 28V75', '#d4842c', 2.5) +
      cut(ribbon, ruby) +
      p('M68 61H72L73 81L70 80L68 83Z', '#ff9345') +
      p('M16 30Q27 27 30 33Q27 39 16 37Z', ruby) +
      gleam(22, 33, 4) +
      l('M65 35Q70 33 79 34', '#b86429', 2.5) +
      cut(star, gold, 1.4) +
      light(48, 23, 21) +
      gleam(48, 23, 14) +
      gleam(72, 12, 6, gold),
  );
}
function journal() {
  const b = 'M21 15L68 12Q74 12 75 17V77L24 82Q13 82 13 74V24Q13 17 21 15Z';
  const feather = 'M38 64L49 39Q49 20 85 7Q85 38 71 43L75 44Q66 52 51 51Z';
  const tag = 'M45 71L55 70V88L50 84L45 89Z';
  return spin(
    -6,
    48,
    48,
    sticker(
      [b, feather, tag],
      cut(b, '#482548', 2.4) +
        r(16, 68, 57, 10, cream, 3) +
        l('M20 75L72 71', brass, 1.2) +
        cut(tag, ruby) +
        cut('M24 15L74 12V66L20 70L14 73V19Z', '#7a4383') +
        p('M21 16L73 13L25 56Z', '#b66195') +
        p('M20 15L26 15V68L19 70Z', '#442247') +
        l('M29 21L68 18V61L29 64Z', gold, 2) +
        rep(3, (i) => at(0, 27 + i * 16, cut('M10-2L25-3V2L10 3Z', gold, 1.4))) +
        cut('M60 65L73 53V65Z', gold, 1.4) +
        cut(feather, '#239ba1') +
        p('M48 48Q51 21 83 9L75 17L68 19L70 20Z', snow) +
        p('M53 48L83 11L73 35L62 42L68 42Z', mint) +
        l('M39 64Q54 37 74 21', ink, 2.5) +
        gleam(37, 34, 7, gold),
    ),
  );
}
function map() {
  const scroll = 'M15 12H71Q84 13 79 26L72 31V71Q68 84 55 82H11Q2 81 5 68L12 64V23Q7 16 15 12Z';
  const seal = 'M61 64A15 15 0 1 0 91 64A15 15 0 1 0 61 64Z';
  return spin(
    -5,
    48,
    48,
    sticker(
      [scroll, seal],
      cut(scroll, '#d2853c') +
        p('M20 20L72 21L69 71L13 74V23Z', '#ffe2a4') +
        p('M20 22L71 27L57 64L14 64L15 33Z', snow) +
        cut('M11 26Q7 14 14 12H70Q80 12 80 25H61L55 22L51 25Z', '#efb962') +
        p('M12 20Q13 13 18 14H71Q76 14 77 18Z', cream) +
        cut('M15 83Q23 76 17 66L68 68Q74 79 63 82Z', '#efb962') +
        disk(13, 74, 8, cream, 9, ink, 2) +
        l('M15 76Q15 70 11 71Q8 73 12 76', brown, 2) +
        p('M14 40L22 36L28 38L37 33L30 44L21 46L20 56L14 62Z', '#69c9b8') +
        p('M34 65L44 53L54 56L59 44L70 41V68Z', '#69c9b8') +
        l('M25 55L30 51M35 48L39 48M44 47L47 44M47 39L51 37', '#975439', 3.2) +
        l('M55 29L66 41M66 30L55 41', ruby, 4) +
        disk(74, 65, 17, gold, 17, ink, 2.5) +
        disk(74, 65, 13, sea, 13, brown, 2) +
        spin(
          24,
          74,
          65,
          cut('M74 52L79 65L74 78L69 65Z', snow, 1.6) +
            p('M74 53L78 65H70Z', '#f96232') +
            disk(74, 65, 2, ink),
        ),
    ),
  );
}
function transporter() {
  const body =
    disk(48, 52, 46, '#111d46', 23, ink, 1.3) +
    disk(48, 50, 46, brass, 23, ink, 1.3) +
    disk(48, 48, 46, '#3d5978', 23, gold, 1) +
    disk(48, 47, 43, '#13325f', 21.5, '#84edfa', 1.2);
  const flat = g(
    'translate(48 47) scale(1 .5)',
    rep(36, (i) =>
      spin(i * 10, 0, 0, l(i % 3 ? 'M0-38V-40' : 'M0-36V-41', i % 3 ? '#4793bf' : cream, i % 3 ? 1 : 2)),
    ) +
      disk(0, 0, 35, '#114777', 35, mint, 0.7) +
      disk(0, 0, 29, '#257b9c', 29, gold, 1) +
      rep(8, (i) => spin(i * 45, 0, 0, cut('M0-28L6-8L0 0L-6-8Z', cream, 0.4) + p('M0-28L6-8L0 0Z', brass))) +
      disk(0, 0, 12, '#112e55', 12, gold, 1.7) +
      disk(0, 0, 5, mint),
  );
  const guides = rep(10, (i) => {
    const a = i * Math.PI * 0.2,
      x = 48 + Math.cos(a) * 42,
      y = 47 + Math.sin(a) * 21;
    return at(
      x,
      y,
      disk(0, 1, 3, brass, 2, ink, 0.8) + disk(0, 0, 2.7, mint, 1.8, cream, 0.6) + shine(0, 0, 5),
    );
  });
  return body + flat + guides + g('translate(48 47) scale(1 .42)', shine(0, 0, 41)) + gleam(48, 47, 8);
}
const key = 'M70 46A13 13 0 1 1 73 71L57 88L46 78L52 72L57 76L60 73L57 70L64 63Q61 51 70 46Z';
function clue(theme) {
  let outline, layers;
  const filigree = rep(4, (i) => at(21 + i * 9, 56, disk(0, 0, 3, ink)));
  switch (theme) {
    case 'scriptorium': {
      outline = 'M9 24H18V15H46L51 24H78V69H9Z';
      layers =
        cut(outline, '#ef6d3c') +
        p('M21 17H45L49 23H21Z', gold) +
        cut('M9 25H78V69H9Z', '#ffe2a5') +
        p('M11 27H74L35 64H11Z', snow) +
        disk(30, 20, 2, brown) +
        l('M10 37H76M21 29V66', '#e3835a', 2) +
        l('M28 32H48M27 43H64M27 48H50', brown, 2.3) +
        at(5, 0, filigree) +
        l('M23 61H60M24 64H58', ruby, 1.7);
      break;
    }
    case 'university': {
      outline = 'M11 34L42 9L78 29L80 70H12Z';
      layers =
        cut(outline, '#ab5230') +
        cut('M17 17L63 10L72 66L22 68Z', cream) +
        p('M19 18L61 12L63 33L25 56Z', snow) +
        l('M26 22L48 19M27 27L57 23M28 31L49 28', brown, 2.1) +
        spin(-7, 42, 40, at(7, -16, filigree) + disk(42, 40, 19, 'none', 7, ruby, 2.5)) +
        cut('M11 34L44 57L78 29L80 70H12Z', '#df7746') +
        p('M14 36L42 57L14 67Z', '#ffb865') +
        cut('M12 69L41 51L80 70Z', gold, 1.4) +
        disk(41, 54, 9, '#ca3240', 9, brown, 1.7) +
        gleam(41, 54, 6);
      break;
    }
    case 'cathedral': {
      outline = 'M16 13L68 8L78 70L19 78Q11 79 11 71L7 24Q7 15 16 13Z';
      layers =
        cut(outline, '#32417e') +
        p('M21 14L67 10L75 61L27 68Z', '#5866b2') +
        cut('M12 71Q10 67 17 66L73 59L74 69L18 76Q12 76 12 71Z', cream) +
        l('M22 14L27 63M27 18L62 14L69 54L31 60Z', gold, 1.8) +
        l('M40 46V30L57 25V39', snow, 4.2) +
        l('M40 32L57 27', snow, 3) +
        disk(36, 46, 6, snow, 5) +
        disk(53, 41, 6, snow, 5) +
        rep(3, (i) => at(0, 24 + 12 * i, cut('M7 0L21-2L22 2L8 4Z', gold, 1.2)));
      break;
    }
    case 'gardens': {
      outline = 'M14 16L73 11L76 73L17 77Z M34 54Q19 30 4 32Q7 54 34 54Z M42 31Q34 12 48 4Q64 21 42 31Z';
      layers =
        cut('M14 16L73 11L76 73L17 77Z', '#245957') +
        cut('M25 19L70 16L71 65L27 70Z', cream, 1.2) +
        p('M28 21L66 18L32 62Z', snow) +
        rep(4, (i) => at(0, 24 + 14 * i, cut('M11 0L25-1V3L11 4Z', gold, 1.3))) +
        l('M39 59Q42 27 44 14', '#346643', 3.4) +
        cut('M43 33Q32 19 48 4Q62 19 43 33Z', '#a6d84a') +
        cut('M42 48Q46 25 68 26Q64 47 42 48Z', '#41c982') +
        cut('M40 54Q34 29 4 32Q9 55 40 54Z', '#59c951') +
        l('M13 37L38 52M45 45L59 34M43 30L48 12', '#22644a', 1.8);
      break;
    }
  }
  const badge =
    cut(key, gold, 2.5) +
    l('M53 78L72 59', snow, 2.6) +
    disk(75, 58, 5, ink, 5, brown, 1.6) +
    l('M65 57Q69 40 84 53', snow, 2) +
    gleam(84, 48, 8) +
    l('M52 82L57 86L66 76', brass, 1.9);
  return sticker([outline, key], layers + badge);
}
export function objectArt(id) {
  const theme = id.split('-')[1];
  const draw =
    id === 'book'
      ? book()
      : id === 'journal'
        ? journal()
        : id === 'map'
          ? map()
          : id === 'transporter'
            ? transporter()
            : id.startsWith('clue-')
              ? clue(theme)
              : vault(theme, id.endsWith('-open'), sticker);
  return artboard(96, 96, defs, g('translate(2 2) scale(.95833)', draw), 256, 256);
}
