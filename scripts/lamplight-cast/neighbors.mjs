import {
  ink, rim, brass, light, path, stroke, shape, spot, at, sparkle, cut,
  shoes, swing, head, eye, smile, mitten, arm,
} from './brush.mjs';

export const neighbors = { dot, luis, june, walter, denise, ravi, pearl, benji };

const ruby = '#c02c48',
  coral = '#ff6250',
  honey = '#ec8d31',
  plum = '#362039',
  royal = '#294974',
  sky = '#72cbec',
  lagoon = '#14737a',
  mint = '#50ead1';

const trousers = (color, fold) =>
  shoes(1.13) +
  cut('M31 61Q27 70 31 79H43L48 69L52 79H65Q68 71 64 61Z', color) +
  path('M32 64Q30 72 32 77H37L37 70L45 66ZM54 66L56 77H64L59 74L61 68Z', fold);

// Dot rocks a dry mop from one side of the hall to the other. Each strand
// drags along the floor while the pole turns in her glove.
function dot(a) {
  const blue = '#396e9d', shade = '#243d60', skin = '#ffcf9e', cheeks = '#e48462';
  const uniform =
    trousers(shade, blue) +
    cut('M30 44H61Q72 47 76 61L68 69L64 64L67 74Q47 79 27 74L30 64L21 68L15 56Q18 47 30 44Z', blue) +
    path('M20 64L29 53L32 58L32 72L39 75L28 73L31 62ZM55 56L65 52L74 60L69 66L65 61L64 71L59 75L51 75Z', shade) +
    shape('M34 46L31 57L39 55L46 62L51 55L60 57L57 45Z', sky) +
    stroke('M46 61V75M29 72Q46 76 65 72', shade, 1.4) +
    shape('M51 60H62L61 65H51Z', rim, ink, 1.2) +
    spot(56.5, 62.5, 2, coral, 1.5) +
    stroke('M25 56L18 60M66 58L73 54', sky, 2);
  const hair =
    cut('M27 23Q14 15 25 9Q32 4 41 13Q58 7 70 21L75 40L68 48H25Q18 44 20 35Z', shade) +
    path('M23 15Q26 6 37 12L29 12L32 14L24 20Z', '#bed7dd') +
    cut('M26 29Q34 21 62 21L69 35Q76 32 74 40Q73 44 67 44Q63 54 46 53Q30 53 27 43Q19 43 20 36L25 35Z', skin) +
    path('M28 31L32 37L32 34L55 30L64 36L68 36L65 23L28 23ZM28 40Q33 51 55 51Q31 56 28 40Z', cheeks) +
    eye(a, 37, 39, 2.4, 3.65) + eye(a, 57, 39, 2.4, 3.65) +
    stroke('M32 34Q35 31 40 33M54 34Q58 33 61 34', shade, 1.7) +
    stroke('M30 40L32 41M62 40L64 39', cheeks, 1.1) +
    spot(34, 44, 4, '#fa9465', 1.7) + spot(61, 44, 4, '#fa9465', 1.7) +
    smile(47, 47) +
    cut('M20 34Q16 22 31 17Q61 5 72 30L71 38Q67 37 58 27Q50 32 37 30L42 26Q36 29 29 30L26 38Z', '#a6bfd6') +
    path('M22 32Q27 13 56 16Q42 19 36 26L38 21L32 26L31 24Z M43 28L54 20L63 22L50 28Z', rim) +
    shape('M20 35Q13 17 41 12Q68 7 73 32Q56 9 20 35Z', ruby) +
    path('M20 30Q19 13 50 13Q34 16 20 30Z', coral) +
    cut('M59 17Q54 9 66 6L69 15L78 14L78 24Q66 27 59 17Z', coral) +
    shape('M57 16Q60 10 67 15L64 22Q56 22 57 16Z', ruby, ink, 1.2) +
    [[24,24],[32,19],[41,16],[50,16],[63,11],[73,19]].map(([x,y]) => spot(x,y,1.3,rim)).join('') +
    spot(25,44,2.2,brass,2.3,ink,1) + spot(70,44,2.2,brass,2.3,ink,1);
  const angle = a.sway * 4.5 + a.turn;
  const foot = angle * -0.42;
  const mop =
    swing(19, 57, angle,
      cut('M12 17L16 16L25 80L21 81Z', honey) +
      stroke('M14 19L22 78', light, 1.25) +
      shape('M19 70L25 69L26 75L19 76Z', sky)) +
    at(foot,0,
      cut('M18 74Q11 75 9 84Q12 86 16 84Q20 87 24 84Q28 86 31 84L36 84Q35 75 26 74Z', '#95b3bf') +
      path('M11 83L15 77L20 75L17 79L22 77L21 82L25 77L31 81L29 76Q16 71 11 83Z', rim) +
      stroke('M16 84L18 79M24 84L24 78M31 84L29 80', shade, 1));
  const gloves =
    mitten(20, 57, '#ffdd65', honey, -1) +
    stroke('M19 54L21 54', rim) +
    at(0, a.breath,
      cut('M63 61L72 57L78 64L71 69L64 67Z', brass) +
      mitten(69, 62, '#ffdd65', honey));
  return uniform + head(a, hair, 1.7) + mop + gloves;
}

// Luis traces the route on a folded map with the eraser end of his pencil.
function luis(a) {
  const skin = '#e59a64', shade = '#ac5542', hair = '#292338', rust = '#863139';
  const sweater =
    trousers(plum, '#65526b') +
    cut('M32 44L61 42Q76 48 76 66L62 66L64 73L29 73L31 65L16 66Q19 46 32 44Z', rust) +
    path('M21 56L25 50L30 48L36 52L32 54L28 62L22 60ZM53 51L62 48L72 57L64 56L60 73L55 72Z', coral) +
    shape('M34 47L48 68L59 47Z', rim) +
    shape('M42 48L45 53L43 61L48 68L53 61L50 53L52 48Z', lagoon);
  const face =
    cut('M24 34Q18 32 21 41Q23 45 28 44Q33 51 48 52Q65 52 68 43Q75 43 75 37Q75 32 69 33L64 19L27 21Z', skin) +
    path('M28 40Q36 51 56 50Q42 55 30 45ZM28 34L36 29L46 33L60 28L68 35L66 23L28 25Z', shade) +
    cut('M24 36L18 24L22 25L18 17L25 18Q25 8 43 13Q54 4 65 9L61 12Q79 14 73 27L77 26L70 37L65 31L61 24Q56 30 40 30L43 25Q36 29 29 27L29 37Z', hair) +
    path('M22 20L28 21Q29 11 44 16L54 10L51 15L64 13Q50 23 36 22L42 18L28 24ZM64 18Q77 17 69 31Z', '#75434b') +
    stroke('M25 23L30 22L34 18M65 19L68 22', '#ca6857', 1.5) +
    stroke('M32 33L40 32M54 32Q59 29 62 32', hair, 2.2) +
    eye(a, 38, 39, 2.4, 3.35) + eye(a, 57, 38, 2.4, 3.35) +
    spot(34, 45, 3.2, '#ff8761', 1.25) + spot(62, 44, 3.2, '#ff8761', 1.25) +
    stroke('M43 46Q48 50 54 45', plum) +
    stroke('M28 35L31 43Q34 46 43 43L45 35L28 35ZM50 35L52 43Q60 45 65 41L67 33Z M45 36H50M24 35L28 36M67 35L70 34', ink, 2) +
    stroke('M33 37L32 39M54 37L53 39', light, 1.4);
  const chart = swing(48, 66, 1.8 * a.sway,
    cut('M20 55L38 58L54 54L73 55L72 77L56 76L38 80L21 76Z', '#f9def3') +
    path('M21 56L38 59V79L22 75ZM54 55L72 56L71 76L56 75Z', light) +
    path('M38 59L54 55L56 75L38 79Z', '#efb96d') +
    path('M29 63L37 67L40 64L44 65L45 62L51 63L55 58L63 60L60 68L55 67L51 73L44 70L39 74L37 70Z', lagoon) +
    path('M32 66L42 67L51 64L57 60L60 61L56 65L52 65L50 71L44 68L40 71L38 69Z', mint) +
    stroke('M26 61L32 62M30 73L34 74M62 71L67 72M40 60L43 59', honey, 1.2) +
    stroke('M51 64L56 69M51 69L55 64', ruby, 2.1) +
    mitten(24, 67, skin, shade, -1));
  const pencil = at(a.turn * -1.5, a.breath,
    swing(66, 68, a.sway * 14,
      cut('M49 62L52 57L83 73L87 79L79 79Z', brass) +
      path('M52 62L53 60L80 75L79 77Z', honey) +
      shape('M51 56L57 59L54 65L48 62Z', coral) +
      stroke('M58 60L56 64', rim, 2) +
      path('M79 78L83 73L87 79Z', plum) +
      mitten(68, 67, skin, shade)));
  return sweater + head(a, face, 2.1) + at(0, a.breath * 0.6, chart + pencil);
}

// June's dragon has one fresh button eye and a hinged felt jaw.
function june(a) {
  const skin = '#ffcb96', shade = '#e88564', violet = '#6e499e', lilac = '#c199e5', hair = '#22203a';
  const dress =
    shoes() +
    cut('M24 43L60 43L74 52L67 61L58 58L67 75Q48 82 20 75L26 61L17 65L14 53Z', violet) +
    path('M32 49L46 59L61 49Q64 51 70 51L66 57L57 55L53 59L60 73L51 75L44 64L32 74L26 72Z', lilac) +
    shape('M28 47L44 61L55 48Z', rim) +
    shape('M35 53Q44 58 53 52L51 58Q44 62 38 57Z', coral) +
    path('M36 56Q43 61 52 56L53 59Q44 64 38 59Z', brass) +
    path('M38 59Q44 63 52 59L53 62Q44 67 39 62Z', mint) +
    stroke('M23 73Q46 79 64 73', brass, 2);
  const face =
    cut('M20 18Q25 8 41 9Q62 5 68 23L67 40L71 49L53 51L42 44L20 51L13 48Q17 45 15 35Q13 24 20 18Z', hair) +
    path('M16 45L21 26L29 42L23 40L25 46ZM56 36L65 33L66 46L62 41L60 47Z', violet) +
    shape('M20 27H60Q70 48 47 52Q24 55 22 38Z', skin) +
    path('M22 25H63L62 34L55 31L55 34L30 34L26 40Z M23 39Q29 52 48 51Q28 55 23 39Z', shade) +
    spot(29,43,4,'#ff9670',1.7) + spot(54,43,4,'#ff9670',1.7) +
    eye(a, 33, 38, 2.6, 3.7) + eye(a, 51, 38, 2.6, 3.7) +
    stroke('M29 34Q32 31 36 33M47 33Q50 30 54 32', hair, 1.5) +
    shape('M38 45Q42 46 46 44Q43 51 38 45Z', rim, plum, 1.3) +
    cut('M18 33Q14 14 35 12Q58 5 64 22L63 36L56 25V30L45 31L43 26L42 31L24 31L24 25Z', hair) +
    path('M19 27Q23 13 42 13L30 20L35 19L27 26L28 22ZM37 24L49 15L45 22L39 23L37 27Z', '#573c75') +
    stroke('M23 24L27 19M30 18L34 16', lilac) +
    shape('M18 37Q11 16 32 9Q53 2 63 21Q49 8 33 14Q19 19 18 37Z', coral) +
    cut('M19 25L16 19L20 18L21 13L25 16L30 14L29 20L32 23L26 23L23 28Z', brass) +
    sparkle(23.5,20,4,rim);
  const book = at(0, a.breath * 0.65,
    swing(28, 64, -5 + a.sway * 3,
      cut('M10 53L33 52L35 75L11 76Z', ruby) +
      shape('M10 54L13 50H35L33 55Z', rim) +
      stroke('M14 55L15 74M19 57H30M20 70H30', brass, 1.25) +
      sparkle(24,64,5,light) +
      mitten(15,65,skin,shade,-1)));
  const jaw = swing(73, 45, 10 * a.pulse,
    cut('M61 44L77 43L82 51Q78 55 66 51Z', lagoon) +
    shape('M61 43L74 42L78 48Q69 52 61 43Z', ruby) +
    path('M66 47L73 45L75 49L69 49Z', coral));
  const puppet = at(0, a.breath, swing(67, 61, a.sway * 6 + a.turn * 1.6,
    cut('M65 60L59 53L71 47L72 36L83 35L82 56L76 63Z', lagoon) +
    path('M77 48L79 56L70 60L66 54Z', mint) +
    stroke('M67 61L72 57M75 56L79 54', brass, 1.25) +
    cut('M68 30L63 19L72 25L78 16L81 26L87 24L84 36L89 37L83 45Z', brass) +
    jaw +
    cut('M61 42Q56 36 62 34H66Q68 20 78 26Q85 30 82 42L76 45L70 42Z', lagoon) +
    path('M62 41Q56 35 69 36Q71 25 78 28L80 37L75 41Z', mint) +
    shape('M63 42L65 47L68 42Z', rim, ink, 1) +
    spot(74,33,4.2,brass,4.2,ink,1.3) +
    stroke('M72 31L76 35M72 35L76 31', plum, 1.4) +
    spot(63.5,38,1,ink)));
  return dress + head(a, face, 1.8) + book + puppet;
}

// Walter adjusts a courier strap. The delivery bag shifts under the weight
// of three hardbacks. The orange helmet has a loose chin strap.
function walter(a) {
  const skin = '#935039', shade = '#683133', warmth = '#b76845', silver = '#a5b6c9';
  const coat =
    trousers('#22334c', royal) +
    cut('M29 46L59 45Q72 45 79 55L74 65L67 66L65 74Q48 77 22 73L25 60L19 65L13 55Z', lagoon) +
    path('M15 56L25 48L28 57L21 56L18 59ZM38 54L57 52L55 70L41 75ZM65 48L72 57L76 55L67 51Z', '#39b9ac') +
    stroke('M24 58L68 60M41 72L41 58', light, 2) +
    shape('M23 51L28 46L54 68L49 73Z', '#8c422d') +
    stroke('M26 49L51 70', brass, 1) +
    shape('M34 54L40 58L36 62L30 57Z', brass) +
    path('M34 56L38 58L36 60L32 57Z', plum);
  const face =
    cut('M23 24Q16 25 19 37L25 45Q27 55 44 54Q60 55 64 45Q71 45 72 36Q71 32 66 34L63 24Z', skin) +
    path('M26 31L61 29L62 43L56 46L33 46L27 40Z', warmth) +
    eye(a,35,38,2.25,3.7) + eye(a,54,37.5,2.25,3.7) +
    stroke('M30 33L37 32M50 32Q56 30 58 32', silver, 2.35) +
    stroke('M28 39L30 40M59 39L61 38', shade, 1.3) +
    shape('M37 47L52 46Q47 53 37 47Z', rim, shade, 1.1) +
    shape('M45 42Q41 39 36 43L31 45Q32 50 45 46Q54 49 59 44Q56 44 53 41Q49 39 45 42Z', silver, plum, 1) +
    path('M34 46Q39 44 42 42L40 45ZM47 42Q50 40 55 44L52 45Z', rim) +
    spot(45,41,3,'#e78550',1.8) +
    cut('M20 26L28 28L27 38L23 35ZM61 26L70 26L68 35L63 39Z', silver);
  const helmet =
    cut('M15 31Q15 7 39 6Q63 3 72 22L74 32L61 30Q37 29 15 31Z', '#db4e33') +
    path('M17 27Q18 8 42 7Q56 6 65 17L48 14L55 20L21 27Z', '#ffa428') +
    stroke('M23 19L34 12M43 10L58 15', light, 2.5) +
    shape('M21 23L39 14L35 21ZM44 13L57 17L62 22L47 19Z', shade, ink, 1.4) +
    cut('M12 28Q31 20 70 24L75 29L71 33Q48 25 22 32L12 32Z', royal) +
    stroke('M15 29Q39 21 69 26', mint, 1.35) +
    swing(67,31,a.sway*6,
      stroke('M66 31L68 46L65 54', ink, 3.2) +
      stroke('M66 32L68 46L65 52', silver, 1.4) +
      shape('M63 52L68 53L67 57L62 56Z', brass));
  const bag = at(-a.sway*0.45, a.breath*0.62, swing(51,64,a.sway*3,
    cut('M49 56L78 51L84 78L48 81Z', '#813938') +
    cut('M51 55L49 48L59 49L60 57L60 46L69 46L72 56L70 48L78 46L80 58Z', ruby) +
    path('M52 53L51 50L57 51L58 56L54 56ZM62 48H68L70 56H63ZM72 49L77 48L78 56L74 56Z', light) +
    shape('M48 58L81 55L85 75L50 79Z', honey) +
    shape('M47 57L82 54L82 66L51 70Z', brass) +
    stroke('M51 59L78 57M54 76L78 73', light, 1.2) +
    shape('M61 64L69 63L70 72L63 73Z', '#813938') +
    spot(66,68,1.6,rim)));
  const arms =
    arm([25, 53], [20, 65], [32+a.sway, 58+a.breath], {cloth: lagoon, highlight: mint, cuff: royal, skin, shade}) +
    mitten(32+a.sway, 58+a.breath, warmth, skin, -1, .94) +
    mitten(77,58+a.breath, warmth, skin);
  return coat + head(a, face + helmet) + bag + arms;
}

// Denise raises her stopwatch to time a lap. The whistle on her lanyard
// keeps swinging after her arm settles.
function denise(a) {
  const skin = '#a45238', shade = '#673039', cheek = '#cf6447',
    red = '#e5334d', hair = '#28213a', curl = '#59304c';
  const jersey =
    trousers('#232346', royal) +
    cut('M30 44L59 42Q72 45 79 55L71 63L64 62L65 73Q47 78 28 72L30 63L23 65L14 56Q17 46 30 44Z', red) +
    path('M19 52L30 48L28 52L21 56ZM34 58L50 64L63 56L62 68L54 71L46 67L30 68Z', coral) +
    path('M31 59L39 64L34 66L37 71L58 72L60 57L63 61L64 72Q48 77 29 71Z', '#a42645') +
    stroke('M30 68L44 72L63 67M22 49L29 54M68 49L62 54', rim, 1.5) +
    shape('M33 46L46 57L55 46Z', sky) +
    stroke('M26 63L18 54M68 61L76 52', light, 1.4);
  const puff = swing(44,24,a.sway*4,
    cut('M30 23Q22 20 27 14Q25 6 36 9Q40 3 47 7Q56 4 59 11Q69 11 64 19Q65 25 53 24Z', hair) +
    path('M29 17Q27 8 37 12Q43 5 48 10Q55 6 59 15L50 13L45 16L39 13L34 16Z', curl) +
    stroke('M32 13Q34 11 37 13M40 10L44 9M50 11L54 12', '#a4545a', 1.4) +
    shape('M28 16Q46 20 62 16L59 21L32 22Z', brass));
  const face =
    cut('M22 34Q15 29 23 22Q25 15 35 19Q44 13 54 19Q63 13 68 24Q74 26 69 35L63 44L31 46Z', hair) +
    cut('M24 34Q19 34 20 40Q21 44 26 44Q32 53 45 53Q61 53 64 44Q73 42 71 36Q70 34 66 35L62 28L28 26Z', skin) +
    path('M27 34L38 34L46 32L57 34L64 31L61 25L25 27ZM34 49Q45 53 57 49Q49 54 34 50Z', shade) +
    stroke('M29 36Q32 33 37 35M48 34Q54 31 58 34', hair, 2) +
    eye(a, 34, 39, 2.5, 3.7) + eye(a, 53, 38, 2.5, 3.7) +
    stroke('M30 36L32 37M54 36L57 34', ink, 1.4) +
    spot(31,44,3.8,cheek,1.65) + spot(57,43,4,cheek,1.75) +
    spot(44,42,2.2,'#ec8c52',1.3) +
    shape('M38 46Q45 47 51 44Q46 53 38 46Z', rim, plum, 1.15) +
    spot(24,43.5,1.7,light) + spot(67,43,1.7,light);
  const goggles =
    stroke('M21 32L26 25L60 23L70 30', ink, 6) +
    stroke('M21 32L26 25L60 23L70 30', sky, 3.2) +
    [[31,25],[55,24]].map(([x,y]) => at(x,y,
      spot(0,0,11,ink,8.5) +
      spot(0,0,9.4,brass,7) +
      spot(0,0,7.6,lagoon,5.8) +
      path('M-7-1Q-3-8 7-2L2 2L-6 2Z', mint) +
      stroke('M-5 2L0-3M0 2L3-1', rim, 1.45))).join('');
  const whistle = swing(45,51,a.turn * 4 + a.sway * 9,
    stroke('M37 52L44 62L55 51', ink, 2.2) +
    cut('M40 59L53 61L53 65L46 65Q42 69 39 66Q36 63 40 59Z', brass, 1.2) +
    spot(42,63,2,honey) + path('M45 61H48V63H45Z', shade));
  const wrist = [76 + 1.2 * a.turn, 54 + 4.2 * a.turn];
  const watch = at(...wrist, swing(0,0, a.sway * 8,
    mitten(0,2,skin,shade) +
    cut('M-7-10H-3V-14H4V-10Q11-8 9 0Q8 7 0 7Q-9 7-9-2Q-10-8-7-10Z', brass) +
    spot(0,-2,7,rim,7,ink,1.3) +
    stroke('M0-2L-3-1', ink, 1.5) +
    swing(0,-2, 100 + a.turn * 38, stroke('M0-2V-7', ruby, 1.4)) +
    spot(0,-2,1.4,ink)));
  const arms =
    cut('M15 56L24 56L24 62L34 64L32 70Q15 70 15 56Z', skin) +
    mitten(32,65,skin,shade,-1) +
    arm([65,51],[73,62],wrist,{cloth:red,highlight:coral,cuff:rim,skin,shade});
  return jersey + arms + whistle + head(a, puff + face + goggles, 1.75) + watch;
}

// A double-handled beginner's cup for Captain Venn. Ravi turns the handles
// around their shared center so the tiny moons in the glaze catch the light.
function ravi(a) {
  const skin = '#c47748', shade = '#883f32', hair = '#2d2034', maroon = '#753848',
    apron = '#476a96', denim = '#233758';
  const body =
    trousers(maroon, '#b55642') +
    cut('M29 41L67 43Q79 45 81 64L66 69H29L13 63Q15 46 29 41Z', honey) +
    path('M17 56L26 46L35 48L26 58L19 59ZM61 47L75 53L76 62L68 61Z', brass) +
    cut('M27 47L32 46L37 56H58L63 46L68 47L65 58L71 76Q47 79 25 75L30 58Z', denim) +
    path('M31 60L63 58L66 73Q46 77 29 73Z', apron) +
    stroke('M30 73Q48 77 66 73', sky, 1.2) +
    spot(32,55,1.9,brass) + spot(63,54,1.9,brass);
  const face =
    cut('M26 33Q18 33 21 42L16 40Q21 50 32 47L63 48Q72 50 77 43L74 41Q78 34 71 27Z', hair) +
    cut('M27 30Q24 36 23 38Q20 45 29 44Q35 52 47 52Q64 50 66 42Q74 42 72 35Q71 33 66 34L63 23L29 20Z', skin) +
    path('M29 38L35 32L41 34L49 30L60 31L64 38L67 31L57 19L27 24Z', shade) +
    eye(a, 38, 38.5, 2.6, 3.8) + eye(a, 57, 37.5, 2.6, 3.8) +
    stroke('M32 34Q36 31 41 33M52 32Q55 30 61 32', hair, 2.4) +
    cut('M27 37L33 43L41 44Q47 41 53 43L62 42L68 35L68 45L65 44Q66 51 54 54L55 56L47 55L42 57L41 55L30 51L31 49L26 47Z', hair) +
    path('M30 43L39 46L43 44L40 47L45 52L41 51L41 53L31 46ZM52 49L58 47L62 44L62 47L58 51L53 51Z', maroon) +
    shape('M42 46Q49 47 54 45Q49 53 42 46Z', rim, shade, 1) +
    spot(47,42,2.4,'#f8a861',1.25) +
    stroke('M34 43L32 41M58 42L59 40', '#e4bf9f', 1.6);
  const waves =
    cut('M23 35Q12 30 20 22L17 20Q22 11 32 15Q31 7 45 9L43 6Q56 5 62 14Q74 10 74 22L79 24Q74 32 68 31L65 36L58 25Q55 30 42 30L45 26Q37 31 30 29L27 36Z', hair) +
    path('M21 25Q24 14 36 19Q34 7 50 11L43 13L52 16Q37 21 35 26L32 23L23 27ZM55 13L65 18L70 17L68 23L74 25L69 27Q63 22 56 22L50 25L58 19Z', maroon) +
    stroke('M24 22Q29 18 34 21M39 15L44 12M62 19L66 20', '#bd6858', 1.5) +
    spot(30,25,1.6,'#e4bf9f') + spot(27,26,.8,light);
  const handle = (x) =>
    at(x,63,spot(0,0,8,lagoon,7.8,ink,1.5) + spot(0,0,5,denim,4.5,ink,1.15));
  const cup = at(0, a.breath * 1.45, swing(47, 65, a.sway * 5,
    handle(33) + handle(61) +
    cut('M33 57Q45 54 61 57L58 73Q47 77 36 73Z', '#235d9d') +
    path('M35 59L59 58L56 66L42 71L36 67Z', '#2b93be') +
    spot(47,57,14.5,lagoon,2.8,ink,1.25) +
    stroke('M34 57Q44 61 60 57M37 72Q47 75 57 72', mint, 1.5) +
    sparkle(46,65,4.5 + .6 * a.pulse, light) + sparkle(54,68,2.3 - a.pulse) +
    spot(40,67,1.2,rim) + spot(51,63,1,brass) +
    mitten(28,68,skin,shade,-1) + mitten(67,68,skin,shade) +
    stroke('M28 67L30 69M64 68L66 67', '#f7ca97', 1.55)));
  const cuffs =
    cut('M12 59L23 55L28 65L16 69Z', rim) +
    cut('M74 54L82 59L78 69L69 65Z', rim) +
    stroke('M16 66L24 63M72 62L78 65', '#c9a791', 1.5);
  return body + head(a, face + waves, 1.45) + cuffs + cup;
}

// Pearl works a ticket punch over a long paper strip. The little round
// punches in the edge are her idea of lace.
function pearl(a) {
  const navy = '#292441', plumRed = '#763450', curl = '#a85c52', skin = '#c67752', shade = '#914249';
  const coat =
    trousers(navy, royal) +
    cut('M30 44Q14 48 15 66L24 68L26 61L21 75L40 75L45 71L50 75L70 74L65 63L72 65L81 60Q78 46 59 43Z', royal) +
    path('M32 50L25 64L24 73L37 74L44 70L55 73L68 73L63 60L65 50L58 52L44 63Z', navy) +
    shape('M32 46L46 64L59 46Z', rim) +
    shape('M39 50L46 53L54 48V56L45 54L40 57Z', coral) +
    stroke('M35 50L45 64L59 50M25 73H37M54 73H66', brass, 1.3) +
    [37,53].map(x => spot(x,63,1.6,brass) + spot(x,69,1.6,brass)).join('');
  const curls =
    cut('M23 26L64 23Q76 25 72 35Q79 38 74 45Q78 54 66 51L63 45L28 46Q20 54 17 48Q12 46 16 39Q12 34 20 29Z', plumRed) +
    stroke('M18 38Q18 34 21 34M19 46Q17 42 21 42M71 40L69 38M68 46Q71 44 70 42', curl, 1.9);
  const face =
    cut('M24 27L65 24Q72 42 58 49Q45 56 30 48Q21 42 24 27Z', skin) +
    path('M25 30L31 37L43 32L48 35L54 30L65 35V27ZM29 45Q46 53 58 48Q44 56 29 45Z', shade) +
    stroke('M30 33Q33 30 37 32M49 33Q55 31 58 34', plum, 1.7) +
    eye(a,34,38,2.5,3.7) + eye(a,54,38,2.5,3.7) +
    stroke('M29 34L34 36M54 36L59 34', ink, 1.3) +
    spot(30,43,3.8,'#f07a5d',1.5) + spot(58,43,3.8,'#f07a5d',1.5) +
    spot(44,42,2.1,'#ef9b6d',1.1) + smile(44,46) +
    spot(22,45,2.6,rim,2.6,ink,1) + spot(66,45,2.6,rim,2.6,ink,1);
  const cap =
    cut('M19 28L13 15Q36 2 67 8L76 12L69 26Z', ruby) +
    path('M15 15Q34 6 63 9L41 13L47 14L19 20Z', coral) +
    shape('M17 20Q39 14 70 18L69 26L20 27Z', navy) +
    stroke('M19 22Q44 17 68 20', brass, 1.45) +
    cut('M16 27Q40 19 69 25Q61 34 49 29L25 31Z', royal) +
    stroke('M20 27Q43 22 65 26', brass, 1.3) +
    shape('M28 14L37 16L42 11L47 15L58 13L53 19L44 21L41 24L37 21L31 20Z', brass) +
    sparkle(42,17.5,3.8,rim);
  const tickets = swing(25,64,6*a.sway,
    cut('M10 54L23 53L27 78L13 80Z', light) +
    path('M14 60L21 59L23 71L16 72Z', coral) +
    [57,61,65,69,73,77].map((y,i)=>spot(12+i*.5,y,1,navy)).join('') +
    stroke('M16 62L19 61M17 65L21 64M17 68L21 67', rim, 1.1) +
    mitten(27,63,skin,shade,-1));
  const punch = at(0,a.breath, swing(70,59,a.turn * 5,
    cut('M59 56L84 46L86 51L68 63L60 61Z', sky) +
    swing(65,59, a.pulse*6,
      cut('M59 54L65 50L69 56L84 61L84 66L67 62L59 62Z', '#829bbb') +
      stroke('M65 55L78 62', rim, 1.4)) +
    spot(65,58,2.3,brass,2.3,ink,1) +
    mitten(76,59,skin,shade)));
  return coat + head(a,curls+face+cap,1.85) + tickets + punch;
}

// Benji gives the peanut bag a little shake. The top pair bounce separately.
function benji(a) {
  const skin = '#e49b63', shade = '#bb5942', curls = '#462038', red = '#e53349';
  const apron =
    trousers(royal, sky) +
    cut('M29 44L63 43Q72 46 81 56L72 65L65 62L66 73H30L29 62L22 65L13 56Q13 49 29 44Z', lagoon) +
    path('M14 55L24 49L29 53L23 60ZM62 47L77 55L73 59L65 52Z', mint) +
    shape('M28 48L32 47L38 56L58 55L63 47L67 49L63 59L68 75L27 75L32 58Z', rim) +
    path('M34 60H38L36 74H31ZM41 58H45V74H40ZM49 58H53L55 74H49ZM56 58H61L65 74H60Z', red) +
    shape('M35 51L47 54L57 51V58L47 56L36 58Z', ruby);
  const face =
    cut('M23 30Q16 35 23 43L27 42Q32 51 46 52Q62 52 68 43L73 42Q78 36 71 34L65 24L30 25Z', skin) +
    path('M28 29L33 34L45 31L57 33L64 31L67 38L70 28L35 25Z', shade) +
    eye(a, 38,38) + eye(a, 57,38) +
    stroke('M33 32Q37 30 40 32M53 33L61 32', curls, 1.8) +
    spot(33,43,4,'#ff8152',1.6) + spot(62,43,3.8,'#ff8152',1.6) +
    [31,34,37,59,62,65].map((x,i)=>spot(x,43+(i%2),.67,shade)).join('') +
    shape('M42 45Q48 47 54 44Q51 52 42 45Z', rim, curls, 1.1) +
    cut('M24 36Q17 32 20 28Q12 23 26 18L58 15Q74 13 73 22Q81 27 71 36L68 33L65 36L64 27Q58 30 56 25Q49 33 43 27Q31 34 31 28L30 36Z', curls) +
    path('M21 25L28 21L39 24L35 28L32 25L25 29ZM47 27Q48 21 53 23L50 28ZM61 24Q72 18 72 29L70 25L66 30Z', '#994339');
  const paper =
    cut('M22 23L25 6L66 8L72 24Q47 20 22 23Z', rim) +
    path('M25 7L41 15L65 9L68 19L33 19L28 16Z', '#f5b47a') +
    path('M25 6L46 13L62 9L43 16Z', red) +
    shape('M23 14L68 18L71 25L22 23Z', coral) +
    stroke('M25 18L66 21', rim, 2);
  const peanut = (x,y,r) => at(x,y,swing(0,0,r,
    cut('M-4-1Q-7-6-2-8Q3-9 3-4Q2 0 5 3Q7 8 1 8Q-4 8-4 4Z', brass, 1.2) +
    stroke('M-3-5L1-3M-1 3L3 4M-1 5L2 6', honey, 1.2)));
  const bag = at(0,a.breath,swing(30,65,3 * a.pulse,
    peanut(18,53+a.turn,-26) + peanut(28,52+2*a.turn,24) +
    cut('M9 56L13 57L18 55L22 58L26 55L31 58L37 54L34 76L14 78Z', red) +
    path('M12 60L35 59L34 63L13 65ZM14 72L33 70L33 74L15 76Z', rim) +
    sparkle(23,68,5,light) + mitten(33,65,skin,shade,-1)));
  const snack = at(0, a.turn*3, swing(72,59, a.sway*7,
    peanut(77,54,22) + mitten(73,62,skin,shade)));
  return apron + head(a,face+paper,1.8) + bag + snack;
}
