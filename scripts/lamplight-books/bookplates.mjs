// Regenerate only the expedition titles by running node scripts/lamplight-books/bookplates.mjs.
// All vignettes use the ship's existing engraved border and 320 × 400 coordinates.
import { writeFileSync } from 'node:fs';
const output = new URL('../../public/lamplight/plates/', import.meta.url);
const ink = '#0d2234',
  blue = '#133947',
  gold = '#e8b863',
  pale = '#ffedaf',
  green = '#67b8a2',
  fair = '#abdec2',
  red = '#cc6637';
function p(d, f = ink, s = 'none', w = 1) {
  return '<path d="' + d + '" fill="' + f + '" stroke="' + s + '" stroke-width="' + w + '"/>\n';
}
const l = (d, s = gold, w = 1.5) => p(d, 'none', s, w),
  c = (x, y, q, f = pale, s = 'none', w = 1) =>
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    q +
    '" fill="' +
    f +
    '" stroke="' +
    s +
    '" stroke-width="' +
    w +
    '"/>\n';
const g = (t, content) => '<g transform="' + t + '">\n' + content + '</g>\n';
const at = (x, y, z, a, s) => g('translate(' + x + ' ' + y + ') rotate(' + a + ') scale(' + z + ')', s);
const many = (n, fn) => Array.from({ length: n }, (_, j) => fn(j)).join('');
const star = (x, y, s, col = pale) => at(x, y, s, 0, p('M0 -12Q1 -1 8 0Q1 1 0 12Q-1 1 -8 0Q-1 -1 0 -12', col));
const sky = () =>
  [
    [83, 114, 0.6],
    [110, 85, 0.46],
    [161, 81, 0.62],
    [232, 136, 0.72],
    [258, 189, 0.5],
    [57, 184, 0.48],
    [194, 64, 0.45],
  ]
    .map((x) => star(...x))
    .join('') +
  [
    [153, 106],
    [121, 62],
    [94, 102],
    [154, 63],
    [163, 57],
    [208, 103],
    [238, 97],
    [252, 161],
    [122, 119],
    [66, 154],
    [57, 211],
    [232, 196],
    [87, 158],
    [69, 122],
    [182, 93],
    [216, 86],
    [230, 110],
    [71, 176],
    [182, 121],
    [139, 88],
    [112, 110],
    [144, 72],
    [225, 159],
    [236, 143],
    [216, 132],
  ]
    .map(([x, y], i) => c(x, y, i % 3 ? 1.25 : 1.8, i % 2 ? fair : gold))
    .join('');
const leaf = (x, y, z, a, f = green, hr = pale) =>
  at(
    x,
    y,
    z,
    a,
    p('M0 0Q-16 -21 1 -47Q20 -18 0 0', f, ink, 1.1) + l('M0 0Q5 -20 1 -40M3 -17L-4 -27M3 -9L9 -20', hr, 1.1),
  );
const bloom = (x, y, z, a, f = pale) =>
  at(
    x,
    y,
    z,
    a,
    many(7, (i) =>
      g(
        'rotate(' + Math.round((i * 360) / 7) + ')',
        p('M-3 -3Q-10 -19 0 -21Q10 -19 3 -3', f, ink, 0.85) + l('M0 -5V-14', gold, 0.95),
      ),
    ) +
      c(0, 0, 6, gold, ink, 1.2) +
      c(0, 0, 2, red),
  );
const sun = (x, y, size, fill = pale) =>
  c(x, y, size + 10, 'none', gold, 0.8) + c(x, y, size + 6, 'none', gold, 1.4) + c(x, y, size, fill);
const scene = (name, art, fg, tones = ['#10203f', '#23707b', '#abdbc3']) => {
  const outer = 'M30 349V160A130 130 0 0 1 290 160V349Z',
    inner = 'M39 340V160A121 121 0 0 1 281 160V340Z';
  const corners = [0, 1]
    .map((side) =>
      g(
        side ? 'translate(320 0) scale(-1 1)' : 'translate(0 0)',
        l('M16 191V127Q16 61 97 33M12 156V122Q12 97 32 73', gold, 1.35) +
          star(16, 198, 0.9) +
          star(36, 63, 0.7) +
          c(16, 211, 2, gold) +
          p('M41 57Q52 30 88 29Q69 48 41 57Z', gold) +
          l('M44 55Q69 36 81 33', ink, 1.3) +
          l('M36 358H116Q130 358 144 366M52 363H103Q121 363 132 371', gold, 1.4) +
          c(29, 358, 2.2, gold) +
          c(44, 363, 1.5, gold),
      ),
    )
    .join('');
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" stroke-linejoin="round" stroke-linecap="round">\n<defs>\n<clipPath id="window">' +
    p(inner) +
    '</clipPath>\n<linearGradient id="sky" x2="0" y2="1"><stop stop-color="' +
    tones[0] +
    '"/><stop offset=".6" stop-color="' +
    tones[1] +
    '"/><stop offset="1" stop-color="' +
    tones[2] +
    '"/></linearGradient>\n<linearGradient id="foil" x2=".5" y2="1"><stop stop-color="#ffe7a8"/><stop offset=".3" stop-color="#cc8c43"/><stop offset=".6" stop-color="#ffecb2"/><stop offset="1" stop-color="#dc9c4f"/></linearGradient>\n</defs>\n' +
    corners +
    p(outer, ink, 'url(#foil)', 3.5) +
    p(inner, 'url(#sky)') +
    '<g clip-path="url(#window)">\n' +
    art +
    '</g>\n' +
    p(inner, 'none', gold, 1.3) +
    p('M160 9L167 25L189 30L167 36L160 53L153 36L131 30L153 25Z', ink, gold, 1.7) +
    star(160, 30, 1.35) +
    l('M110 347Q135 347 160 373Q185 347 210 347', gold, 2) +
    p('M160 342L178 355L160 384L142 355Z', ink, gold, 2) +
    star(160, 361, 1.18, green) +
    fg +
    '</svg>\n';
  writeFileSync(new URL(name + '.svg', output), svg);
};

// Shared scenery and finishing work. The two outer sprays can overlap the gilt rule.
const cream = '#fff4d4',
  cherry = '#ad3441',
  coral = '#f28063',
  rose = '#f7ae95',
  mint = '#81d3bb',
  pine = '#24615b',
  sea = '#217785',
  foil = 'url(#foil)',
  copper = '#a65034';
const wine = ['#201633', '#773555', '#db755c'],
  tide = ['#112846', '#176479', '#67baa6'],
  twilight = ['#301c46', '#475675', '#eca271'],
  jade = ['#102d3e', '#135756', '#63a66b'],
  dusk = ['#233048', '#ae5947', '#ffc471'];
const pair = (draw) => draw(0) + g('translate(320 0) scale(-1 1)', draw(1));
const disc = (x, y, a, b, f, s = ink, w = 2) =>
  g('translate(' + x + ' ' + y + ') scale(1 ' + (b / a).toFixed(3) + ')', c(0, 0, a, f, s, w));
const band = (y, d, f, s = ink) => at(0, y, 1, 0, p('M10 0' + d + 'V180H10Z', f, s, 2));
const flowers = (col = pale, alt = coral, leaves = green) =>
  pair(
    (i) =>
      l('M27 253Q42 326 116 341M32 315Q66 350 83 351', gold, 2) +
      leaf(33, 276, 0.84, -16, leaves) +
      leaf(44, 301, 0.81, 26, leaves) +
      leaf(66, 326, 0.88, -59, leaves) +
      leaf(94, 336, 0.72, -11, leaves) +
      bloom(50, 306, 0.83, i * 13, col) +
      bloom(79, 334, 1.04, i * 39, alt) +
      bloom(112, 340, 0.6, 6, col),
  );
const scrolls = () =>
  pair(
    () =>
      l('M125 347H70C-11 347 0 290 28 303C52 316 24 342 20 321M100 354H68C2 354 -2 316 16 316', gold, 2) +
      star(25, 307, 0.55),
  );
const surf = (y = 256) =>
  band(y, 'Q61 -27 105 -5T195 -7T300 -5', sea, mint) +
  band(y + 21, 'Q50 14 88 -4T180 0T280 0L300 5', blue, green) +
  band(y + 46, 'Q64 -26 107 -3T195 -3T300 0', ink, green) +
  at(
    0,
    y,
    1,
    0,
    l(
      'M25 5Q69 -13 101 1M130 12Q183 11 204 -3M69 34Q130 12 166 38M195 40Q226 45 262 27M29 56Q70 40 105 58M91 67Q127 83 161 69M189 60Q240 36 270 76',
      mint,
      2,
    ),
  );
const stars = () =>
  pair(() => star(57, 163, 0.91) + star(97, 105, 0.8) + star(124, 74, 0.68) + star(68, 127, 0.48));
const rosebud = (x, y, z, a) =>
  at(
    x,
    y,
    z,
    a,
    p('M0 35Q-38 25 -31 -4Q-26 -32 -8 -25Q11 -40 29 -15Q44 6 23 23L10 34Z', cherry, ink, 2.4) +
      p('M-31 -1Q-15 -10 4 9Q13 -6 33 -10Q29 26 0 32Q-21 19 -31 -1', coral, ink, 2) +
      p('M-24 -9Q-13 -32 15 -19Q30 -11 9 6Q-3 -5 -24 -9', rose, ink, 1.7) +
      p('M-8 -12Q7 -22 14 -11Q18 -1 1 -2Q-2 -6 5 -7', cherry, ink, 1.4) +
      l('M-25 4Q-4 8 2 27M23 -2Q6 2 2 20', pale, 2.2),
  );
const roses = () =>
  pair(
    (i) =>
      leaf(41, 316, 1.2, -17) +
      leaf(49, 318, 1.35, 17) +
      leaf(95, 340, 1, 65) +
      leaf(86, 331, 1.1, 11) +
      rosebud(53, 316, 0.98, i ? 10 : -26) +
      rosebud(90, 339, 0.65, -16),
  );
const hills = () =>
  band(224, 'Q64 -61 158 -17T311 -42', pine) +
  band(249, 'Q135 -60 295 -6', green) +
  band(278, 'Q164 -28 304 -18', blue);

// Elizabeth’s fan. Each painted leaf folds along a separate rib.
const fan = at(
  160,
  278,
  1,
  0,
  many(11, (i) =>
    at(
      0,
      0,
      1,
      (i - 5) * 8,
      p('M-2 1L-5 -60L-10 -149L0 -165L10 -149L5 -60L2 1Z', i % 2 ? cream : rose, ink, 2) +
        p('M0 -163L10 -149L5 -61H0Z', i % 2 ? rose : coral) +
        p('M-9 -148L0 -158L9 -148L8 -126H-8Z', cherry, ink, 1) +
        star(0, -141, 0.72) +
        l('M0 -71V-115M-4 -65H4M0 -61V-12', copper, 1.7) +
        c(0, -96, 3, gold, ink, 1),
    ),
  ) +
    c(0, 0, 11, foil, ink, 2.5) +
    c(0, 0, 5, cherry),
);
scene(
  'pride-prejudice',
  sky() +
    stars() +
    pair(
      () => l('M90 88C60 123 50 185 81 231Q103 268 131 278', gold, 2) + c(90, 88, 3, pale) + star(131, 278, 0.8),
    ) +
    p('M37 288C129 285 172 342 286 257V366H32Z', ink) +
    l('M179 282C102 273 128 345 200 320Q235 302 263 315', gold, 5) +
    p('M225 314L244 303Q260 291 270 305L255 338Z', foil, ink, 2) +
    l('M230 315L258 328M235 311L262 318M239 308L265 312', copper, 1.5) +
    fan +
    star(160, 84, 1.55) +
    star(76, 218, 1.3) +
    star(244, 218, 1.3),
  roses(),
  wine,
);

// Thornfield at night, one room still lit.
const turret = (x, y, z) =>
  at(
    x,
    y,
    z,
    0,
    p('M-19 180V0H19V180', blue, ink, 3) +
      p('M-24 0L0 -66L24 0Z', ink, gold, 2) +
      p('M-15 -5L-3 -44L-8 -5Z', green) +
      l('M0 -80V-58', gold, 2) +
      many(3, (i) =>
        at(
          0,
          22 + i * 32,
          1,
          0,
          p('M-6 13V-3Q0 -19 6 -3V13Z', i === 0 ? pale : ink, ink, 2) + l('M0 -6V14M-6 3H6', ink, 1.5),
        ),
      ),
  );
scene(
  'jane-eyre',
  sky() +
    sun(130, 158, 71) +
    hills() +
    turret(93, 204, 0.85) +
    turret(211, 168, 1.09) +
    p('M88 300V231H207V300Z', ink) +
    p('M79 230L111 184H206L231 230Z', blue, ink, 3) +
    p('M119 300V209L149 169L179 209V300Z', pine, ink, 3) +
    p('M136 293V256Q149 228 162 256V293Z', ink) +
    many(3, (i) => at(134 + 15 * i, 219, 1, 0, p('M-5 8V-8L0 -17L5 -8V8Z', i === 1 ? pale : blue, ink, 2))) +
    p(
      'M17 343L30 111L50 162Q55 135 71 115L57 153Q53 173 64 208Q90 190 125 184Q96 194 61 225L52 262L78 310L115 345Z',
      ink,
    ) +
    l(
      'M48 207Q84 156 101 102M48 176Q128 141 145 90M76 162Q96 173 121 152M111 140Q145 138 166 113M91 133L85 112M134 112L122 101M153 124L160 110M48 154L86 96M57 215L85 176M97 197L145 163',
      ink,
      3.5,
    ) +
    band(290, 'Q85 -41 166 -5T296 -17', ink) +
    p('M149 282Q130 304 176 306T173 344H95Q216 326 140 308Q121 301 149 282', gold),
  flowers(rose, pale, pine),
  twilight,
);

// White flukes cutting through a copper sunset.
const fluke = pair(() =>
  p(
    'M160 149C125 102 79 131 47 109Q61 158 108 173C142 183 151 223 104 265L166 293L173 208L160 149Z',
    cream,
    ink,
    3,
  ),
);
scene(
  'moby-dick',
  sky() +
    sun(160, 152, 77, '#f59051') +
    band(231, 'H300', sea) +
    at(
      160,
      201,
      1,
      10,
      at(
        -160,
        -201,
        1,
        0,
        fluke +
          p('M158 151H162L189 270L134 270Z', cream) +
          pair(
            () =>
              p('M61 124Q77 155 118 168Q161 186 126 258L154 257Q166 182 128 167Q86 153 61 124', mint) +
              l('M80 133Q113 139 142 161M120 141L142 152', sea, 1.8),
          ),
      ),
    ) +
    pair(
      () =>
        p('M25 225Q94 254 68 194Q97 205 98 224Q116 191 135 249L84 286Z', mint, ink, 2) +
        c(76, 183, 4, cream) +
        c(108, 201, 3, cream) +
        star(87, 170, 0.91),
    ) +
    surf(237),
  scrolls(),
  dusk,
);

// The White Rabbit’s watch and the court of Hearts.
const clock = (x, y, z, a) =>
  at(
    x,
    y,
    z,
    a,
    c(0, -95, 17, 'none', gold, 6) +
      p('M-12 -73V-89H12V-73Z', foil, ink, 2) +
      c(0, 0, 82, foil, ink, 4) +
      c(0, 0, 73, cream, ink, 2) +
      c(0, 0, 51, 'none', gold, 1.5) +
      many(12, (i) => at(0, 0, 1, i * 30, p('M0 -69L4 -61L0 -54L-4 -61Z', i % 3 ? ink : cherry))) +
      p('M-4 8L-40 -26L-20 -22L9 4L6 9Z', ink) +
      p('M-5 8L2 -5L31 -38L39 -39L8 4L4 11Z', ink) +
      c(0, 0, 8, cherry, ink, 2),
  );
const heart = (x, y, z, f) => at(x, y, z, 0, p('M0 15C-30 -4 -10 -22 0 -9C10 -22 30 -4 0 15Z', f));
const card = (x, y, a, f) =>
  at(
    x,
    y,
    0.89,
    a,
    p('M-30 -46H30V46H-30Z', cream, ink, 3) +
      heart(-20, -36, 0.4, f) +
      heart(0, 0, 1.28, f) +
      heart(20, 36, 0.4, f),
  );
scene(
  'alice',
  sky() +
    stars() +
    l('M34 115C87 206 78 43 163 84Q178 90 189 106', gold, 5) +
    clock(157, 207, 0.99, 15) +
    card(75, 264, -24, cherry) +
    card(243, 270, 21, ink) +
    card(129, 315, 15, cherry),
  flowers(cherry, cream),
  ['#292044', '#6d4072', '#b06169'],
);

// Jim’s chart, stitched route and eight-point compass rose.
const compass = (x, y, z) =>
  at(
    x,
    y,
    z,
    0,
    c(0, 0, 61, blue, gold, 3) +
      c(0, 0, 54, 'none', pale, 1) +
      many(8, (i) =>
        at(
          0,
          0,
          i % 2 ? 0.7 : 1,
          45 * i,
          p('M-12 -10L0 -72L12 -10L0 0Z', cream, ink, 2) + p('M0 -70L10 -10L0 0Z', i % 2 ? red : gold),
        ),
      ) +
      c(0, 0, 11, cherry, ink, 2),
  );
scene(
  'treasure-island',
  sky() +
    stars() +
    surf(240) +
    at(
      162,
      217,
      0.94,
      -15,
      p('M-83 -120H76L89 -102V36L80 45L89 58V110L-68 112L-89 103L-85 2L-72 -13L-86 -11Z', '#edba71', ink, 3) +
        p('M-72 -99H72V98H-71Z', pale, copper, 2) +
        p('M-37 -76Q51 -104 38 -56T21 -13L54 45L37 78L12 75L-22 48L-48 53L-36 26L-49 19L-20 0Z', green, pine, 2) +
        l('M-31 -62L-15 -84L-4 -51L7 -65L17 -46M-19 22L0 2L20 35L27 18L41 49', pine, 2) +
        '<path d="M-59 59C-66 -17 86 56 15 -51" fill="none" stroke="#802e31" stroke-dasharray="5 8" stroke-width="4"/>' +
        l('M6 -64L36 -39M8 -36L32 -64', cherry, 7),
    ) +
    compass(228, 276, 0.91),
  scrolls(),
  tide,
);

// Ulysses follows the evening star. Painted eye on the prow.
scene(
  'odyssey',
  sky() +
    sun(197, 158, 58, '#ffbb78') +
    star(132, 86, 1.32) +
    band(223, 'H300', sea) +
    p(
      'M65 245Q106 254 219 229Q201 197 241 183L266 196L228 202L242 237L269 230Q249 290 114 279Q61 277 47 214L87 228Z',
      ink,
      gold,
      3,
    ) +
    p('M64 245Q133 269 245 234Q161 302 64 245', copper, gold, 2) +
    c(240, 225, 8, cream, ink, 3) +
    c(242, 226, 4, ink) +
    l('M142 104V246M70 134L204 109', ink, 6) +
    l('M144 104V241M70 132L204 107', gold, 2) +
    p('M75 133L206 109Q244 156 205 209L73 231Q111 174 75 133', cream, ink, 3) +
    many(3, (i) => at(91 + 42 * i, 130 - 8 * i, 1, 0, p('M0 0L17 -3Q54 40 18 95L0 98Q36 42 0 0', red))) +
    l('M70 133L51 225M203 105L239 183', ink, 2) +
    many(6, (i) => at(110 + i * 18, 250 - i, 1, 24, p('M-2 0H2V27L6 34V56H-5V34L-2 27Z', gold, ink, 1.5))) +
    surf(278),
  scrolls(),
  twilight,
);

// Time drains out of the stars and into a dying sun.
const dial = (x, y, radius) =>
  at(
    x,
    y,
    radius / 100,
    0,
    c(0, 0, 100, 'none', gold, 1.5) +
      many(36, (i) =>
        at(
          0,
          0,
          1,
          10 * i,
          l(i % 3 === 0 ? 'M0 -110V-91' : 'M0 -106V-98', i % 3 ? gold : pale, i % 3 ? 1.4 : 2.4),
        ),
      ),
  );
const glass = 'M-55 -88C-55 -17 -4 -27 -5 0C-5 21 -55 24 -55 86H55C55 26 5 21 5 0C5 -26 55 -18 55 -88Z';
const rail = p('M-81 -87H81L87 -97L78 -106H-78L-87 -97Z', foil, ink, 3) + l('M-81 -98H81', copper, 2.5);
scene(
  'time-machine',
  sky() +
    dial(160, 199, 113) +
    at(
      160,
      205,
      1,
      9,
      [-66, 66]
        .map((x) => at(x, 0, 1, 0, l('M0 -90V90', ink, 11) + l('M0 -90V90', gold, 6) + c(0, 0, 9, foil, ink, 3)))
        .join('') +
        p(glass, '#133757', ink, 7) +
        p(glass, 'none', mint, 3) +
        p('M-44 -62Q-22 -69 1 -57T44 -61C28 -25 7 -31 0 -9C-9 -34 -33 -34 -44 -62', foil) +
        star(0, -43, 1.18, cream) +
        many(6, (i) => c(0, i * 9 - 3, i % 2 ? 2 : 1.6, pale)) +
        c(0, 62, 22, red, gold, 2) +
        p('M-52 84Q-35 78 -8 59L2 49L15 63L24 60L51 84', gold) +
        l('M-43 76Q-38 56 -24 46M36 -76L21 -76M34 -50L21 -37', cream, 2.7) +
        rail +
        at(0, 0, 1, 180, rail),
    ),
  scrolls(),
  ['#1a1d36', '#25435b', '#ad4d42'],
);

// A silk moth on the outskirts of the fairy court.
const moth =
  pair(
    () =>
      p(
        'M157 213C125 159 73 168 48 130C41 196 74 222 115 225C82 234 88 281 71 300C127 286 146 269 161 225Z',
        '#65ccb6',
        ink,
        4,
      ) +
      p('M152 212Q108 177 65 158Q72 215 143 218Q93 228 99 271Q139 255 153 222Z', sea, ink, 2) +
      p('M148 215Q92 181 82 182Q97 212 148 215M137 230L115 252L135 241Z', gold) +
      c(100, 196, 14, foil, ink, 2) +
      c(99, 196, 8, ink) +
      star(99, 196, 0.61) +
      c(108, 249, 6, pale, ink, 2) +
      l('M153 205Q144 171 130 174Q119 177 128 182', ink, 3) +
      l('M57 163L69 171M66 194L78 198M81 210L94 211M97 222L116 219M85 284L104 271M92 266L101 265', gold, 2),
  ) +
  p('M160 200C175 206 169 247 160 265C151 247 145 206 160 200', ink, gold, 2) +
  c(160, 199, 8, gold, ink, 2) +
  l('M155 215H165M155 221H165M155 227H165', pale, 2);
scene(
  'midsummer',
  sky() +
    p('M180 74C113 61 89 158 156 173C188 181 209 161 215 143C178 177 111 110 180 74', cream, gold, 2) +
    star(179, 115, 1.65) +
    star(197, 131, 0.72) +
    moth +
    star(160, 293, 1.08) +
    pair(() => leaf(118, 340, 1.23, -39) + leaf(136, 337, 0.84, -8) + bloom(131, 338, 0.72, 24, rose)),
  flowers('#d9b5fa', cream),
  ['#171638', '#434283', '#a47195'],
);

// Jo’s manuscript, writing in progress.
const page = at(
  146,
  218,
  0.93,
  -13,
  p('M-92 -101H97V110H-92Z', cream, ink, 3) +
    l('M-73 -99V110', coral) +
    many(9, (i) =>
      at(
        -61,
        -77 + i * 17,
        1,
        0,
        l(
          i === 5 ? 'M0 1q10 -7 16 -3t13 -1t13 3' : 'M0 0q11 -6 20 -2t14 -1t14 0l15 -2q11 6 22 3t12 -2t10 0l11 1',
          blue,
          2,
        ),
      ),
    ),
);
const quill = at(
  174,
  258,
  1,
  -8,
  p('M4 -19C1 -88 30 -134 98 -159Q110 -122 75 -79L60 -78L67 -71Q50 -42 18 -32L11 -30Z', red, ink, 3) +
    p('M8 -26Q22 -119 98 -159Q51 -131 28 -64Q44 -93 68 -111L46 -80L54 -85Q33 -51 8 -26', coral) +
    p('M0 0L-6 -3C16 -72 44 -115 96 -155Q35 -99 0 0', foil, ink, 1.5) +
    l('M21 -58L26 -89M34 -85L38 -111M47 -102L68 -112M30 -74L58 -88M20 -52L44 -62', gold, 2),
);
const inkpot = at(
  176,
  258,
  1,
  0,
  p('M-17 -7H17V6L32 19V51Q0 62 -32 51V19L-17 6Z', blue, ink, 3) +
    p('M-24 -12H24V1H-24Z', foil, ink, 2) +
    disc(0, -12, 23, 7, ink, gold, 3) +
    l('M-22 39V25L-14 17M-19 47H15', green, 4) +
    star(6, 31, 1.2),
);
scene(
  'little-women',
  sky() +
    stars() +
    band(230, 'H300', copper) +
    l('M29 250H291M29 257H291M29 319H291', gold, 2) +
    page +
    inkpot +
    quill,
  flowers(coral, cream, pine),
  dusk,
);

// A house with green gables at the end of a lane.
const windowPane = (x, y) =>
  at(
    x,
    y,
    1,
    0,
    p('M-11 -15H11V15H-11Z', blue, ink, 2) + p('M-8 -12H8V12H-8Z', gold) + l('M0 -13V14M-9 -1H9', ink, 2),
  );
scene(
  'anne',
  sky() +
    sun(147, 148, 61) +
    hills() +
    pair(
      () =>
        p('M47 239Q28 210 40 192Q32 160 55 160Q65 143 79 171Q104 177 86 223L88 258Z', pine, ink, 2) +
        l('M51 165L63 251M55 206L74 184M57 227L41 201', ink, 4),
    ) +
    p('M81 249V162H237V252Z', cream, ink, 2.5) +
    p('M196 154V117H212V155Z', copper, ink, 2) +
    p('M66 168L97 132H219L252 168Z', pine, ink, 3) +
    l('M79 160H236M91 147H229', green, 2) +
    p('M75 251V177L121 117L167 177V251Z', pale, ink, 2.6) +
    p('M65 182L120 103L177 182H163L121 124L79 182Z', green, ink, 3) +
    p('M103 165L121 135L139 165Z', pine) +
    windowPane(122, 183) +
    windowPane(122, 228) +
    windowPane(218, 225) +
    p('M172 250V205H196V250Z', pine, ink, 2) +
    p('M158 204L169 190H240L252 204Z', green, ink, 2) +
    p('M171 251Q32 276 149 301Q222 327 113 345H210Q265 307 135 285Q93 273 197 251', foil, ink, 2) +
    pair(() => bloom(52, 167, 0.76, 27, cream) + bloom(65, 189, 0.84, 0, rose) + bloom(44, 204, 0.7, 3, cream)),
  flowers(cream, rose),
  tide,
);

// Gitanjali. A little offering of light on a wide river.
const lotus = (x, y, z) =>
  at(
    x,
    y,
    z,
    0,
    p('M0 20Q-18 4 0 -38Q17 -4 0 20', rose, ink, 2) +
      [-1, 1]
        .map((k) =>
          g(
            'scale(' + k + ' 1)',
            p('M0 21Q-28 17 -27 -27Q-1 -15 0 21', coral, ink, 2) +
              p('M1 20Q-29 27 -48 -6Q-16 -8 1 20', rose, ink, 2) +
              l('M-21 -15L-5 12M-33 1L-10 14', pale, 1.8),
          ),
        )
        .join(''),
  );
const flame =
  p('M161 219C100 188 172 154 146 121C186 131 193 174 180 187Q195 184 196 163Q211 212 161 219', red, ink, 3) +
  p('M161 213C139 197 154 181 166 159Q163 178 178 189L186 189Q185 207 161 213', gold) +
  p('M162 212Q153 200 166 189Q175 204 162 212', cream);
scene(
  'gitanjali',
  sky() +
    sun(160, 117, 36, rose) +
    pair(
      () =>
        p('M35 222V179L54 149L63 169L82 141L104 192L132 215Z', ink) +
        l('M74 156L82 142L92 164M57 183L63 173L78 200', copper, 2),
    ) +
    band(212, 'H306', blue, gold) +
    many(6, (i) =>
      at(50 + (i % 2) * 22, 230 + i * 17, 1, 0, l('M-30 0H26M43 0H121M140 0H202', i % 2 ? green : sea, 2)),
    ) +
    disc(160, 250, 87, 32, foil, ink, 3) +
    disc(160, 245, 81, 26, ink, gold, 3) +
    lotus(161, 227, 1.34) +
    flame +
    l('M122 292H193M140 300H209M124 311H177M145 324H185', gold, 3) +
    stars(),
  pair(() => leaf(47, 307, 0.97, -19) + leaf(63, 324, 1.08, 32) + leaf(76, 340, 1, 61) + lotus(54, 326, 0.92)),
  ['#401f50', '#a14a62', '#e79263'],
);

// The musical epigraphs of The Souls of Black Folk.
const staff = at(
  160,
  195,
  1,
  -13,
  many(5, (i) => at(0, i * 15, 1, 0, l('M-141 0Q-72 -38 0 -2T145 -5', cream, 2.4))),
);
const note = at(
  152,
  201,
  0.93,
  3,
  p('M-51 -39L62 -73V52H50V-37L-38 -12V77H-51Z', ink, gold, 3) +
    p('M-45 -33L56 -63V-53L-45 -23', gold) +
    [-1, 1]
      .map((k, i) =>
        at(
          -64 + i * 112,
          77 - i * 26,
          1,
          -24,
          disc(0, 0, 27, 19, ink, gold, 3) + l('M-15 -5Q0 -17 17 -5', pale, 2),
        ),
      )
      .join(''),
);
scene(
  'souls',
  sky() +
    sun(155, 166, 73, '#faab5d') +
    band(190, 'Q79 -63 158 -9T304 -39', copper) +
    band(225, 'Q73 -58 139 -14T300 -41', pine) +
    band(240, 'Q133 -64 298 5', sea) +
    staff +
    note +
    band(300, 'Q55 -40 151 -8T308 -16', blue) +
    l('M30 322Q115 288 170 315T290 319M103 307L119 304M220 333L247 330', gold, 1.8),
  flowers(gold, cream, '#539e87'),
  dusk,
);

// A damaged length of paper. The torn edge reveals a second pattern.
const damask = at(
  0,
  0,
  1,
  0,
  p('M0 21C-17 -5 -11 -9 0 -25Q16 -9 0 21', copper) +
    [-1, 1]
      .map((s) =>
        g(
          'scale(' + s + ' 1)',
          p('M0 25Q-3 2 -24 14Q-11 18 -15 24Q-21 30 -27 20C-39 5 -14 -6 -8 6Q-32 -8 -17 -23Q-24 -10 0 25', copper),
        ),
      )
      .join('') +
    c(0, 30, 3, copper),
);
const wallpaper = many(6, (j) => many(5, (i) => at(i * 62 + 35 + (j % 2 ? 30 : 0), 55 + j * 59, 0.94, 0, damask)));
scene(
  'wallpaper',
  p('M0 0H320V351H0Z', gold) +
    wallpaper +
    p(
      'M120 40L170 111L158 138L198 165L174 206L237 254L195 268L240 354H59L102 272L79 221L135 170L97 137L127 106Z',
      ink,
      cream,
      4,
    ) +
    p(
      'M146 174Q147 142 167 160Q175 166 169 181L160 190Q161 208 175 212C208 228 180 258 200 312L117 311L133 232L109 267L113 207L145 189Z',
      pine,
    ) +
    l('M114 176V334M143 142V334M173 143V334M203 241V334', blue, 9) +
    p('M238 255Q208 232 175 208Q191 246 155 295Q208 282 238 255', cream, copper, 2) +
    p('M154 296Q202 278 238 255Q220 317 154 296', copper, ink, 1.5) +
    p('M80 221Q99 213 122 225L136 169Z', pale, copper, 2) +
    p('M55 328Q133 307 209 332T302 287V358H31Z', ink),
  scrolls(),
  dusk,
);

// Three wonders from the markets of the Arabian Nights.
const minaret = (x, y, z) =>
  at(
    x,
    y,
    z,
    0,
    p('M-10 110V-7H10V111ZM-14 -11H14V1H-14Z', blue, ink, 2.5) +
      p('M-10 -11Q-20 -17 0 -44Q19 -18 10 -11Z', foil, ink, 2) +
      l('M0 -44V-59M-12 -9H12', gold, 1.7) +
      c(0, -46, 3, pale) +
      p('M-3 23V10L0 6L3 10V23Z', gold),
  );
const palace =
  pair(() => minaret(73, 240, 1.1) + minaret(112, 252, 0.76)) +
  p('M116 269C89 234 145 221 160 186C175 221 231 234 204 269Z', copper, ink, 2) +
  p('M114 269Q96 238 158 196Q123 234 137 269Z', gold) +
  l('M160 193V169', gold, 2) +
  c(160, 183, 4, cream) +
  band(281, 'H301', ink) +
  p('M86 272H236V318H86Z', ink) +
  many(6, (i) => at(99 + i * 24, 291, 1, 0, p('M-5 5V-6L0 -15L5 -6V5Z', i % 2 ? pale : gold)));
const rug = at(
  161,
  158,
  1,
  -15,
  p('M-99 -40Q-29 -7 4 -34T102 -32L76 36Q41 17 3 47T-93 46Z', cherry, ink, 3) +
    p('M-85 -25Q-39 1 13 -29Q37 -44 86 -29L69 19Q33 10 -3 38Q-28 60 -78 39Z', '#59305b', gold, 3) +
    p('M-52 17L-7 -9L59 -6L3 30Z', red, gold, 2) +
    p('M-19 13L1 1L25 0L2 17Z', mint, ink, 1.5) +
    star(-65, 7, 0.82) +
    star(59, -18, 0.82) +
    many(8, (i) => at(-92 + i * 0.9, 43 - i * 11, 1, -10, l('M-2 0L-11 7', gold, 2.3) + c(-14, 9, 2, pale))) +
    many(8, (i) => at(76 + i * 3.5, 35 - i * 9, 1, 0, l('M1 0L10 6', gold, 2.3) + c(12, 8, 2, pale))),
);
scene(
  'arabian-nights',
  sky() +
    p('M172 63Q152 95 191 100Q160 118 144 90Q135 65 172 63', pale) +
    star(185, 78, 0.86) +
    palace +
    rug +
    band(319, 'Q143 -42 189 -13T308 -24', pine, ink) +
    band(320, 'Q85 6 124 -4T297 10', ink, gold),
  scrolls(),
  ['#231243', '#8e4671', '#ee8847'],
);

// A road of yellow brick leads right into the City of Emeralds.
const emerald = (x, y, z) =>
  at(
    x,
    y,
    z,
    0,
    p('M-19 100V0L0 -44L19 0V100Z', mint, ink, 2.8) +
      p('M-17 0L-2 -31V91H-17Z', pine) +
      p('M-2 3L8 -5V91H-2Z', '#24ad79') +
      l('M-20 6H20M-20 13H20M0 -46V-58', gold, 2.6) +
      many(3, (j) => at(-11 + j * 10, 39, 1, 0, p('M-3 8V-7L0 -13L3 -7V8Z', ink))) +
      star(0, -46, 0.77),
  );
const emeraldCity =
  pair(() => emerald(66, 206, 0.91) + emerald(101, 169, 1.03) + emerald(123, 143, 0.76)) +
  emerald(165, 130, 1.22) +
  pair(() => emerald(87, 220, 0.65) + emerald(116, 197, 0.95)) +
  p('M129 250V187L160 150L191 187V250', green, ink, 3) +
  p('M140 247V201L160 180L180 201V248', ink) +
  star(160, 166, 0.75);
scene(
  'oz',
  sky() +
    sun(160, 176, 84, '#ffeb93') +
    hills() +
    emeraldCity +
    band(244, 'Q104 -27 151 -3T301 -14', pine) +
    band(258, 'Q171 -26 301 4', blue) +
    p(
      'M143 230H176C173 253 72 246 166 266C310 291 210 334 168 345H60C123 301 240 310 133 277C30 248 139 252 143 230',
      foil,
      ink,
      3,
    ) +
    l(
      'M127 239L145 244M102 248L115 253M97 262L120 259M125 274L142 260M146 281L168 267M186 270L164 289M214 276L184 292M229 294L172 303M220 316L161 308M185 335L141 312M130 341L109 322M115 256C114 275 286 280 122 327',
      copper,
      1.6,
    ),
  flowers('#f35438', cherry, pine),
  jade,
);

// Rat’s boat on a quiet backwater. Long willow fronds hang over the frame.
const willow = (x, y, z, a) =>
  at(
    x,
    y,
    z,
    a,
    l('M0 0Q-18 83 0 162', gold, 2) +
      many(8, (i) =>
        at(
          i > 4 ? i * 2 - 15 : -i * 2,
          17 * i,
          0.96,
          i % 2 ? 15 : 1,
          p('M0 0Q-22 6 -20 39Q-4 21 0 0M1 -7Q17 9 12 29Q0 13 1 -7', i % 2 ? green : pine, ink, 1.3) +
            l('M-1 4L-17 28M3 0L9 16', fair, 1),
        ),
      ) +
      leaf(0, 153, 0.81, 165),
  );
const boat = at(
  161,
  242,
  0.99,
  -7,
  p('M-99 -19Q-21 -49 96 -20Q84 13 48 31Q-4 41 -68 26Q-91 4 -99 -19', copper, ink, 3) +
    p('M-99 -19Q-17 -45 96 -20Q-14 14 -99 -19', blue, ink, 2) +
    p('M-49 -26L-34 -28L-18 -7L-31 -7ZM3 -30H20L38 -8H23Z', gold, ink, 2) +
    l('M-96 -18Q-14 15 94 -19M-85 1Q-8 25 78 3', pale, 3) +
    l('M-78 11Q-2 34 64 17', red, 2) +
    at(
      10,
      -7,
      1,
      -49,
      p('M-3 -43H3V64L10 79V112Q0 119 -10 112V79L-3 64Z', gold, ink, 2.5) + l('M0 73V108', copper, 2),
    ),
);
scene(
  'willows',
  sky() +
    sun(160, 152, 47) +
    band(215, 'Q72 -79 140 -17T312 -60', pine) +
    band(220, 'H301', sea) +
    many(8, (i) =>
      at(
        0,
        229 + i * 15,
        1,
        0,
        l(i % 2 ? 'M48 0H113M146 0H185M215 0H264' : 'M86 0H128M141 0H161M172 0H212', i % 3 ? green : gold, 2),
      ),
    ) +
    pair(() => willow(70, 61, 0.89, 7) + willow(95, 49, 0.7, -5) + willow(128, 13, 0.65, 10)) +
    disc(152, 274, 81, 9, blue, 'none') +
    boat +
    disc(102, 321, 33, 7, pine, green) +
    disc(187, 306, 27, 6, pine, green) +
    lotus(108, 311, 0.55),
  pair(
    () => leaf(43, 346, 1.7, -12, pine) + leaf(46, 342, 1.4, 10) + leaf(55, 336, 1, 41) + leaf(63, 345, 0.88, 83),
  ),
  jade,
);

// Colonnade, cypresses and a laurel wreath.
const column = (x, y, z) =>
  at(
    x,
    y,
    z,
    0,
    p('M-20 170L-15 0H15L20 170Z', pale, ink, 3) +
      p('M0 168V0H13L18 168Z', gold) +
      p('M-27 -11H27V-2H18V10H-18V-2H-27ZM-26 170H26V182H-26Z', foil, ink, 2) +
      l('M-8 19L-12 158M1 19V158M8 19L11 158', copper, 2.3) +
      c(-17, 4, 9, pale, ink, 2) +
      c(17, 4, 9, pale, ink, 2) +
      c(-17, 4, 4, copper) +
      c(17, 4, 4, copper),
  );
const cypress = (x, y, z) =>
  at(
    x,
    y,
    z,
    0,
    p('M-3 0V-18Q-34 -25 -1 -134Q35 -31 4 -18V0Z', pine, ink, 2) +
      l('M0 -23V-99M0 -41L-9 -64M0 -60L7 -85', green, 2),
  );
const laurel = pair(
  () =>
    l('M41 221Q32 320 137 350', gold, 3) +
    many(5, (i) =>
      at(44 + i * i * 3, 236 + 23 * i, 0.82, i * -15, leaf(0, 0, 0.9, 24, gold) + leaf(0, 8, 1.04, -31, green)),
    ),
);
scene(
  'meditations',
  sky() +
    sun(150, 150, 57, '#ffe594') +
    hills() +
    cypress(176, 275, 0.76) +
    cypress(139, 268, 0.43) +
    column(80, 112, 1) +
    column(236, 112, 1) +
    p('M26 110V100L158 56L294 100V110Z', pale, ink, 2) +
    p('M69 97L158 68L249 97Z', copper, ink, 2) +
    star(159, 85, 0.9) +
    l('M46 103H275', copper, 2) +
    band(288, 'H310', copper) +
    p('M68 286H255L269 333H52Z', gold, ink, 3) +
    l('M62 302H261M59 318H266', cream, 4),
  laurel,
  dusk,
);

// London through a lens, with the gas lamp magnified.
const lamp = at(
  0,
  0,
  1,
  0,
  p('M-6 78L-4 39H4L6 78Z', ink) +
    p('M-22 39L-31 -21L0 -34L31 -21L22 39Z', gold, ink, 4) +
    p('M-7 34L-15 -24L0 -29L15 -24L7 34Z', cream) +
    p('M-39 -22L0 -47L39 -22L0 -27Z', ink) +
    l('M-14 -24L-8 38M14 -24L8 38M-25 43H25', ink, 3) +
    c(0, -49, 5, ink),
);
const lens = at(
  134,
  174,
  0.99,
  -2,
  c(0, 0, 88, foil, ink, 4) +
    c(0, 0, 78, pine, ink, 4) +
    c(0, 0, 61, green) +
    c(0, 0, 46, pale) +
    at(0, 0, 0.99, 0, lamp) +
    p('M-54 57Q0 103 54 57Q14 95 -54 57', ink) +
    l('M-64 -29Q-47 -61 -19 -67M-67 -17L-68 -10M67 12Q64 35 44 50', cream, 5) +
    at(
      0,
      0,
      1,
      -39,
      p('M-8 83H8L14 106L18 184Q0 204 -18 184L-14 106Z', copper, ink, 4) +
        l('M-11 91H11M-13 102H13M-14 179H14', gold, 7) +
        l('M-7 113L-9 169', rose, 2.2),
    ),
);
scene(
  'holmes',
  sky() +
    p('M17 311V232L57 206V174H72V195L110 224H202L244 151L255 168V125H274V180L310 206V360H0Z', ink) +
    many(4, (i) =>
      at(
        49 + i * 66,
        240,
        1,
        0,
        p('M0 0H13V22H0ZM20 0H33V22H20ZM0 39H13V61H0ZM20 39H33V61H20Z', i % 2 ? gold : pine) +
          l('M-1 8H34M-1 47H34', ink, 2),
      ),
    ) +
    lens,
  scrolls(),
  twilight,
);

// Mary Lennox’s key, with the ivy beginning to move.
const gate =
  p('M60 336V188A100 100 0 0 1 260 188V336Z', pine, ink, 5) +
  p('M75 336V185A85 85 0 0 1 245 185V336Z', blue, gold, 2.4) +
  pair(() => l('M92 136V336M115 114V336M138 105V336M160 100V336M71 194H247M71 289H247', ink, 3));
const key = at(
  188,
  156,
  1,
  28,
  p('M-11 37H11V170H-11Z', foil, ink, 4) +
    p('M8 127H49V144H35V157H49V178H8', gold, ink, 4) +
    l('M-4 53V164M17 136V169', cream, 2) +
    p('M-19 48H19V60H-19Z', foil, ink, 2.5) +
    c(0, 0, 51, foil, ink, 4) +
    c(0, 0, 36, blue, ink, 2) +
    many(3, (i) => at(0, 0, 1, i * 120, c(0, -16, 14, 'none', gold, 7))) +
    star(0, 0, 0.84),
);
const archIvy = pair(
  () =>
    l('M160 69Q48 77 39 210', gold, 2) +
    leaf(86, 99, 0.82, 64) +
    leaf(72, 110, 0.77, -27) +
    leaf(62, 133, 0.78, 73) +
    leaf(53, 154, 1.12, -15) +
    leaf(45, 187, 0.81, 35) +
    bloom(76, 97, 0.73, 17, rose) +
    bloom(52, 143, 0.63, 31, cream),
);
scene(
  'secret-garden',
  sky() + gate + key + star(225, 127, 1.29) + star(73, 215, 0.84) + star(174, 291, 1.05),
  flowers(rose, pale) + archIvy,
  jade,
);

// A book of verse and wine under the bough.
const goblet = at(
  173,
  194,
  1,
  0,
  p('M-57 -61H57Q56 16 11 27L6 68L30 77V82H-30V77L-6 68L-11 27Q-57 16 -57 -61', foil, ink, 3) +
    p('M-44 -39H44Q39 6 0 14Q-37 6 -44 -39', cherry, ink, 2) +
    disc(0, -61, 57, 14, cream, ink, 2) +
    disc(0, -59, 47, 9, cherry, ink, 2) +
    many(5, (i) => at(i * 16 - 32, -17 + (2 - Math.abs(i - 2)) * 6, 0.83, 0, star(0, 0, 0.87))) +
    l('M-31 -28L-23 -11M-6 31H6M-6 39H6', cream, 3),
);
const volume = at(
  145,
  293,
  1,
  -6,
  p('M-97 5L-68 -23H91L100 -15V12L-63 27H-96Z', cream, ink, 3) +
    p('M-97 6L-66 -33H89L103 -17L-58 5Z', pine, ink, 2.5) +
    l('M-60 10L93 -9M-60 19L97 4', gold, 1.6) +
    l('M95 13L-59 28H-93Q-110 22 -98 3H-62', blue, 6) +
    p('M-10 11L18 8L3 51L-5 41L-21 50Z', cherry, ink, 2),
);
scene(
  'rubaiyat',
  sky() +
    sun(134, 134, 55, '#eea163') +
    band(216, 'Q54 -33 128 -7T307 -48', copper) +
    band(234, 'Q89 -36 168 -14T310 -26', blue) +
    volume +
    goblet +
    stars(),
  roses(),
  wine,
);

// Mountain water finding its own path.
const ridge = (x, y, z, f) =>
  at(
    x,
    y,
    z,
    0,
    p('M-115 188L-51 77L-40 81L-2 -9L26 58L34 52L85 158L128 214H-126Z', f, ink, 2.8) +
      p('M-42 89L-3 -5L5 38L-5 23L-22 62L-18 85L-28 71Z', mint) +
      l('M-60 142L-22 86M-31 122L-13 86M3 18L22 74', green, 2),
  );
const waterfall =
  p('M147 183L187 178C178 218 183 241 209 277H109Q160 240 147 183', mint, ink, 2) +
  p('M154 185H172Q164 241 184 273H137Q160 233 154 185', cream) +
  l('M147 180H188M148 189H182M164 221L154 267M177 247L185 267', sea, 1.7);
scene(
  'tao',
  sky() +
    sun(176, 126, 45, cream) +
    ridge(103, 101, 0.91, pine) +
    ridge(238, 138, 0.89, sea) +
    band(188, 'Q138 -8 301 -14', pine) +
    waterfall +
    ridge(71, 159, 0.74, blue) +
    ridge(247, 188, 0.66, ink) +
    band(275, 'H302', sea, mint) +
    disc(159, 278, 62, 9, mint, 'none') +
    l('M83 285H123M151 289H216M118 304H172M207 301H255M47 314H98M105 324H173M224 334H285', fair, 2) +
    pair(() => p('M14 300L72 270L113 278L59 293L96 300L55 317L135 344H20Z', ink)),
  pair(() => lotus(65, 315, 0.82)),
  ['#112845', '#27738b', '#b6dcc0'],
);

// The picture and the veil.
const frame =
  p('M79 94H242V280H79Z', foil, ink, 4) +
  p('M91 106H230V268H91Z', '#421e38', ink, 3) +
  pair(() => c(95, 110, 12, gold, ink, 2) + star(95, 110, 0.87, ink) + l('M106 100H146M84 121V242', pale, 2)) +
  p('M127 94Q145 87 160 67Q177 89 194 94Z', foil, ink, 2) +
  star(160, 89, 0.95, ink);
const cameo =
  p(
    'M101 264Q105 227 132 219L146 210L143 191Q131 181 128 160Q121 136 149 127C177 118 197 146 190 165L199 180L191 183L187 200Q185 206 171 202L168 218L198 245L205 264Z',
    pale,
    ink,
    2.7,
  ) +
  p('M105 264Q103 227 143 214L167 246L166 212L216 259L217 266Z', ink, gold, 2) +
  p(
    'M141 191Q96 171 120 141Q115 120 145 124Q163 108 179 124Q206 126 191 149Q182 156 164 140Q161 164 146 157L149 183Z',
    copper,
    ink,
    3,
  ) +
  l('M125 141Q135 124 154 138M133 159L142 146M155 128Q171 116 181 137M177 172L188 169M182 191L189 190', ink, 1.9);
scene(
  'dorian-gray',
  sky() +
    frame +
    cameo +
    p('M67 298C91 256 171 305 206 180L230 118L219 188L266 313L105 345Z', '#922f4a', ink, 3) +
    p('M85 309C141 302 188 282 217 171Q213 258 168 284Q225 267 226 218C234 297 128 293 85 309', coral) +
    l('M124 322Q212 291 236 256M170 327L224 304M155 276Q196 252 202 217', gold, 2),
  roses(),
  wine,
);
