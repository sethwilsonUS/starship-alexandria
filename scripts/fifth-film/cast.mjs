// Close-ups for Red Silk. Kit's linen, the traveller's leather gloves and
// Nell's oilskin follow bookbinder.mjs, archivist.mjs and travelers.mjs.
import { path, stroke, shape, spot, group, at, sparkle, swing } from '../lamplight-cast/brush.mjs';
import { sum, ease, rect } from './boards.mjs';

const ink = '#291b2c';
const brass = '#ffbd64';
const line = (d, fill, w = 3.2) => shape(d, fill, ink, w);
const scale = (size, g) => group('scale(' + size + ')', g);
const linear = (id, colors, axes = 'x1="0" x2=".5" y1="0" y2="1"') =>
  `<linearGradient id="${id}" ${axes}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const paint = (name) => 'url(#' + name + ')';

export const pigments =
  '<defs>' +
  linear('linen', ['#ffd17f', '#ffedbc', '#df9666', '#644559']) +
  linear('nail', ['#ffe1ae', '#ffb488', '#dc7a68']) +
  linear('skin', ['#ffe0a7', '#f5ad70', '#db7755', '#8b4751']) +
  linear('leather', ['#d88147', '#83412d', '#522536', '#241f35']) +
  linear('reinforcement', ['#f6a15b', '#b55937', '#75372e', '#422034']) +
  linear('wrist', ['#94e9cd', '#238883', '#124365', '#202a50']) +
  linear('jacket', ['#ffde76', '#ff9d27', '#c54922', '#642533']) +
  linear('hair', ['#ff9942', '#c74e2e', '#7a2a2b', '#331a2a']) +
  linear('brim', ['#fff6a2', '#ffb533', '#f98121', '#9c352d']) +
  linear('glove', ['#3c8987', '#145169', '#101e39']) +
  linear('canvas', ['#ffe89b', '#deb277', '#937254', '#594a42']) +
  '</defs>';

// Four curled fingertips and a thumb on the lower edge. Weight shifts from
// the index to the pad of the thumb as the stitch is pulled tight.
function hold(press) {
  const crease = '#ad5144',
    sun = '#ffdfaa';
  return at(
    0,
    press * 1.6,
    line(
      'M-35 200L140 192C176 188 203 161 242 154Q316 143 382 170Q401 176 394 190Q391 196 379 198L309 193L364 216L364 247Q406 252 402 268Q392 293 329 280Q319 292 297 294Q238 309 198 303L122 344L-35 346Z',
      paint('skin'),
    ) +
      path('M188 297Q266 289 303 262L377 271Q336 275 307 293L240 311Z', '#ba5749') +
      stroke('M211 166Q253 134 355 165M336 187L350 188', sun, 4.1) +
      stroke('M317 161L313 170M309 162L307 168M248 172Q247 168 250 166', crease, 2.6) +
      line('M231 218Q265 163 359 189L413 195Q441 200 436 219Q433 231 396 228L309 219', paint('skin')) +
      path('M236 211Q260 175 332 187Q266 187 251 212Z', sun) +
      stroke('M302 189L299 198M313 190L311 196M358 199L356 204', crease, 2.2) +
      line(
        'M245 247Q268 209 359 219L443 225Q475 229 469 249Q466 269 411 261L336 258L301 263',
        paint('skin'),
      ) +
      path('M271 229Q315 207 441 228L429 231L310 224Z', sun) +
      stroke('M337 224L334 232M344 223L342 231M393 227L391 234M403 228L401 233', crease, 2.4) +
      line(
        'M257 277Q326 242 371 252L430 262Q450 269 441 285Q437 294 404 291L354 286Q342 289 326 294',
        paint('skin'),
      ) +
      stroke('M346 256L345 262M354 255L353 261M390 260L389 266', crease, 2) +
      // A fingertip follows the ridge of the swelling left page.
      swing(
        227,
        280,
        press * 3.4 - 1.5,
        line(
          'M170 241Q195 217 235 222Q282 214 322 266C340 281 364 284 398 303Q425 309 443 307C474 303 479 335 451 349Q431 360 401 353L339 345C301 344 263 360 217 332Q202 323 160 326',
          paint('skin'),
        ) +
          path(
            'M192 234Q231 215 261 230Q280 239 293 251L248 239Q219 233 192 241Z M315 265Q377 302 418 309L411 315L380 305Z',
            sun,
          ) +
          path(
            'M281 343Q316 333 342 335L404 345Q441 352 458 339L448 349Q427 361 402 353L330 344Z',
            '#b85849',
          ) +
          stroke('M367 303L361 313M375 306L369 316M312 292Q322 283 337 281', crease, 2.4) +
          line(
            'M420 319Q442 310 455 315Q468 326 456 336Q440 341 422 337Q414 331 420 319Z',
            paint('nail'),
            1.7,
          ) +
          path('M450 315Q467 318 456 336L451 337Q458 324 448 316Z', '#fff4ce') +
          stroke('M425 320L443 318', '#ffeed4', 2.5),
      ) +
      line('M-10 161Q66 175 120 138L166 359L-50 412Z', paint('linen'), 5) +
      path('M-35 253L57 171L23 249L99 217L20 288L-10 272Z M66 356L137 270L114 336Z', '#b75a48') +
      line(
        'M73 156L139 128L154 144C142 177 145 264 200 342L193 371L124 380Q69 275 73 156Z',
        paint('linen'),
        5,
      ) +
      path('M79 161L139 134L135 147L89 168Q94 271 122 319L100 293Z', '#fff6ce') +
      stroke('M126 137Q111 239 181 363M119 142Q103 237 174 364', '#ab5348', 2) +
      stroke('M109 163L85 178M155 335L133 349', sun, 4),
  );
}

// Pinch the needle between leather pads. Catch the light on the eye first,
// then on the bevel at the far side as the wrist rolls away from the reader.
function drawNeedle(turn) {
  const glint = '#ffdb8f',
    shade = '#482337';
  const seam = (d) => '<g stroke-dasharray="4 6">' + stroke(d, '#fcaa65', 1.6) + '</g>';
  return swing(
    0,
    0,
    turn,
    line('M147 -69Q191 -71 251 -104L292 6Q241 -9 192 42C130 83 94 77 63 63L16 22L68 -52Z', paint('leather')) +
      line('M95 24Q120 9 154 43L145 62Q123 84 88 65L62 50Z', paint('leather')) +
      line('M63 12Q82 -9 118 23L102 51Q91 68 65 59Q37 49 37 25Z', paint('leather')) +
      line('M28 -7Q51 -32 92 7L73 35Q57 53 28 44Q10 38 6 19Z', paint('leather')) +
      stroke('M31 31L57 32M66 49L82 50M101 58L118 61', shade, 3) +
      // Index finger pinched behind the steel.
      line(
        'M19 17Q-4 17 -11 4Q-21 -15 0 -36L29 -62Q61 -82 114 -88Q166 -94 215 -68L225 0L143 22L91 -8L58 -13Q34 22 19 17Z',
        paint('reinforcement'),
      ) +
      path('M-9 -15Q12 -56 71 -70L60 -62L113 -80Q141 -89 175 -75L126 -72Q73 -71 28 -43Z', '#ffb367') +
      path(
        'M51 -48Q55 -34 49 -23L43 -36L29 -29L40 -51L36 -56Z M112 -68Q126 -47 119 -27L114 -38L99 -54L109 -53Z',
        shade,
      ) +
      seam('M-8 -11Q17 -62 94 -77L156 -80') +
      // Steel needle is anchored by the eye at the silk endpoint, not the wrist.
      stroke('M2 -3L-109 -78', '#4b3042', 6) +
      stroke('M2 -4L-108 -78', '#f8e9c1', 3) +
      stroke('M-85 -65L-110 -79', '#fffbd6', 2.2) +
      swing(0, 0, 34, spot(0, 0, 10, '#f5da97', 5, shade, 1.8) + spot(0, 0, 6, '#451b2a', 2)) +
      stroke('M0 4L-1 0', '#f33532', 5) +
      line(
        'M187 -24Q144 -1 110 -24Q78 -47 45 -40Q20 -35 7 -11Q-3 9 18 24Q41 38 78 19Q119 19 140 44Q171 60 206 31',
        paint('reinforcement'),
      ) +
      line('M31 -29Q47 -36 65 -26Q81 -16 76 1L50 17Q30 23 17 7Q10 -6 31 -29Z', paint('leather'), 2) +
      seam('M36 -24Q77 -29 69 -2L41 13Q20 13 23 -2L32 -20') +
      path('M89 -35Q129 -4 162 -12L142 -4L111 -11L82 -27Z M108 2L127 0L149 10L141 22L132 10Z', shade) +
      stroke('M33 -32Q54 -46 84 -31', glint, 3) +
      line('M189 -83L239 -118L317 1L209 48Q211 -40 189 -83Z', paint('leather'), 4) +
      seam('M199 -78Q220 -19 218 35') +
      line(
        'M209 -111Q291 -104 428 -237L693 -141L672 36Q454 -52 244 58Q260 -17 209 -111Z',
        paint('wrist'),
        5,
      ) +
      path('M252 -24L396 -133L366 -80L447 -116L406 -43L478 -24L344 -19L262 18Z', '#123853') +
      line('M196 -109L225 -128Q278 -45 261 53L234 66Q252 -43 196 -109Z', '#b26840') +
      path('M200 -107L222 -122Q266 -42 252 53L246 52Q252 -38 200 -107Z', brass) +
      sparkle(240, -46, 11, '#fff5bb'),
  );
}

export function tension(t) {
  const p = ease(0.21, 2.46, t),
    press = ease(0.25, 0.99, t) - 0.27 * ease(2.05, 2.69, t);
  const x = 550 + 87 * (1 - p) + 32 * Math.sin(Math.PI * p);
  const y = 356 - 409 * p;
  const hand = at(x, y, scale(1 + 0.14 * p, drawNeedle(8 - 25 * p)));
  const left = hold(press);
  const stitches = 'M438 87Q453 127 466 163M494 239L522 315';
  const thread = `M550 391C${550 - 183 * (1 - p)} ${511 - 182 * p} ${x - 145 * (1 - p)} ${y + 26 + 132 * (1 - p)} ${x} ${y}`;
  const silk = (d) =>
    stroke(d, '#66192a', 8.4) +
    stroke(d, '#ee202a', 6.4) +
    at(-1, -0.8, stroke(d, '#ff7861', 1.6)) +
    '<g stroke-dasharray="1 4">' +
    stroke(d, '#e34830', 3) +
    '</g>';
  return {
    left,
    hand,
    press,
    p,
    fiber: silk(stitches) + silk(thread),
    cast:
      at(1, 1, stroke(stitches, '#421729', 9)) +
      stroke(
        `M550 391C${556 - 184 * (1 - p)} ${516 - 186 * p} ${x + 14 + p * 28 - 145 * (1 - p)} ${y + 32 + 132 * (1 - p)} ${x + 23 + p * 24} ${y + 8 + p * 11}`,
        '#421729',
        7.3,
      ),
  };
}

// The hand descends exactly as far as the lower rail rises. Solve a bent arm
// against the shoulder and wrist so the cuff stays on the hand throughout.
function oilskin(y) {
  const sx = 774,
    sy = 282;
  const dx = 586 - sx,
    dy = y + 13 - sy,
    d = Math.hypot(dx, dy);
  const elbow = Math.sqrt(153 ** 2 - 0.25 * d * d);
  const ex = sx + dx / 2 + (elbow * dy) / d,
    ey = sy + dy / 2 - (elbow * dx) / d;
  const angle = (x, y) => (Math.atan2(y, x) * 180) / Math.PI;
  const upper = swing(
    sx,
    sy,
    angle(ex - sx, ey - sy),
    at(
      sx,
      sy,
      line(
        'M-23 -55Q9 -70 53 -46L148 -45Q195 -42 196 0Q190 47 151 44L27 57Q-28 64 -45 19Z',
        paint('jacket'),
        4,
      ) +
        path('M60 -42L102 -43L73 -14L123 -37L163 -38L130 -23L152 -22L106 -8L131 -26Z', '#a13323') +
        path('M29 40Q114 21 156 35L91 40L110 39L43 49Z', '#ffe588'),
    ),
  );
  const fore = swing(
    ex,
    ey,
    angle(sx + dx - ex, sy + dy - ey),
    at(
      ex,
      ey,
      line(
        'M-25 -38Q20 -46 47 -36Q73 -41 159 -36L158 34L76 40L51 37Q28 47 -7 42Q-31 36 -38 15',
        paint('brim'),
        4,
      ) +
        path(
          'M-29 -30L2 -35L47 -31L7 -26L36 -23L9 -14L-11 -18Z M104 -33L128 -13L141 -28L156 -30L155 32L109 36L122 17L63 27L91 13L70 6L117 3Z',
          '#bf4021',
        ) +
        stroke('M25 34L43 26L53 27L82 20M64 -34L101 -31', '#ffdb66', 3) +
        line('M120 -38L154 -39L153 37L114 39L121 11Z', paint('jacket'), 3) +
        stroke('M131 -33L128 -11L130 27', '#9a2a2d', 2) +
        spot(141, 23, 5, brass, 5, ink, 2),
    ),
  );
  const hand = at(
    550,
    y,
    line('M-13 -29Q10 -40 21 -26L42 -13L48 35L-14 29Q-41 19 -33 -16Q-31 -31 -13 -29Z', paint('glove')) +
      stroke('M0 -40V40', '#891832', 11) +
      stroke('M0 -40V40', '#ef352b', 7) +
      sum(3, (i) =>
        at(
          -4 + i * 2,
          -13 + 14 * i,
          line('M-21 -9L10 -9Q27 -3 14 8L-19 9Q-34 4 -21 -9Z', paint('glove'), 2.4) +
            stroke('M-21 -6L-8 -6', '#62dad1', 1.6),
        ),
      ) +
      line('M39 -15Q16 -34 5 -36Q-14 -42 -16 -26Q-15 -17 5 -13Q4 15 32 22L47 18', paint('glove'), 3) +
      stroke('M-7 -30Q3 -35 18 -24M-18 23L-8 24', '#6cd3ca', 2.3) +
      line('M26 -13L51 -16L55 34L34 39Q35 14 26 -13Z', paint('glove')) +
      stroke('M44 -11Q49 4 47 30', '#47c7c8', 2.5),
  );
  return upper + fore + hand;
}

function coat(p) {
  return (
    line(
      'M710 239Q798 190 916 215Q1028 229 1061 333L1019 567H677Q670 467 683 392Q649 280 710 239Z',
      paint('jacket'),
      5,
    ) +
    path(
      'M696 268L833 281L895 429L811 351L881 449L759 398L793 470L708 431L724 482L679 529L681 430L694 401L681 360Z',
      '#d65e24',
    ) +
    line('M699 272Q664 315 692 381L707 405', paint('brim'), 3) +
    path('M703 282Q679 335 693 369L702 333L710 347L724 301Z', '#fff7ad') +
    stroke('M703 384L723 420M722 399L739 420M678 506L703 499M926 400L885 515', '#80302d', 4) +
    path('M822 264L884 317L938 335L978 385L974 496L935 448L852 512L879 413L826 343Z', '#963027') +
    line('M684 188L955 175L980 266Q882 310 694 276L684 222Z', paint('glove'), 4) +
    path('M690 222L733 238L754 280L697 268Z M833 241Q880 268 949 226L928 259L885 273Z', '#37bcae') +
    stroke('M694 261Q828 294 971 251', '#7cdfcd', 3) +
    // Choosing the low shoulder lets the elbow cross the silhouette cleanly.
    (p > 0.01 ? path(`M687 364Q692 329 725 303L706 317L693 357Z`, '#ffdc6b') : '')
  );
}

function look(p, sway) {
  const plait = sum(4, (i) =>
    at(
      8 * Math.sin(i * 3.5),
      i * 46,
      scale(
        1 - i * 0.095,
        line('M-33 -30Q4 -52 38 -17L42 6Q39 28 4 51Q-39 34 -42 11Q-43 -6 -33 -30Z', paint('hair'), 4) +
          path('M-34 -7Q-15 -24 28 20L4 43L-9 27L-23 29Q-39 17 -34 -7Z', '#a1332c') +
          path('M-35 -13Q-13 -13 15 20Q-6 6 -17 5L-29 15Z M35 -10L12 1L14 12L27 10Z', '#ff7d32') +
          stroke('M-21 -13Q-5 -15 27 15M4 38L-16 11', '#582033', 3),
      ),
    ),
  );
  return at(
    -8 * p,
    -4 * p,
    swing(
      824,
      222,
      -4 * p,
      line('M656 100Q667 197 689 212L738 223L742 128Z', paint('skin')) +
        line('M651 54Q692 278 849 252Q957 245 980 67Z', paint('hair'), 5) +
        path('M679 103Q702 216 834 238Q716 208 706 93Z M931 104Q907 215 862 213Q926 188 949 90Z', '#f96828') +
        stroke('M708 119Q740 189 818 210M771 135Q810 208 838 198M913 140Q889 192 855 208', '#6f1d27', 5) +
        at(
          844 + p * 12,
          228,
          swing(
            0,
            0,
            sway,
            line('M-17 162Q-28 217 -4 231L20 209L15 166Z', paint('hair')) +
              plait +
              line('M-22 163L23 163L20 183L-19 185Z', paint('glove')) +
              stroke('M-19 168L14 168', '#62d8bd', 3),
          ),
        ) +
        line('M632 85Q673 -72 782 -63Q931 -90 984 76L868 91Z', paint('brim'), 5) +
        path('M684 -15L758 -41L725 -14L813 -34L724 12L676 52Z M867 -21L908 -11L945 26L889 14Z', '#fff4a2') +
        line('M649 53Q792 21 964 49L983 95L632 91Z', paint('glove'), 4) +
        path('M665 60L800 42L751 52L778 58L650 79Z', '#42cabb') +
        line(
          'M603 105Q646 62 765 63L952 69Q1011 83 1028 125Q861 176 626 143Q591 137 603 105Z',
          paint('brim'),
          5,
        ) +
        path('M611 105Q671 60 858 73L699 83L732 82L656 98L620 119Z', '#fff4a2') +
        stroke('M604 124Q805 169 996 123', '#b4471b', 5),
    ),
  );
}

export function raise(t) {
  const p = ease(0.29, 2.16, t);
  const sway = 7 * Math.sin(7 * t) * Math.sin(Math.PI * p) + 2 * Math.sin(4 * t) * p;
  const y = 104 + 214 * p;
  const cord =
    stroke(`M550 -3V${y + 34}l${-46 * Math.sin((sway * Math.PI) / 180)} 46`, '#6f1423', 11) +
    stroke(`M550 -3V${y + 34}l${-46 * Math.sin((sway * Math.PI) / 180)} 46`, '#ed2a2d', 7.6) +
    stroke(`M548 -3V${y + 34}l${-46 * Math.sin((sway * Math.PI) / 180)} 46`, '#ff9264', 1.5) +
    '<g stroke-dasharray="1 3.4">' +
    stroke(`M552 -3V${y + 34}l${-46 * Math.sin((sway * Math.PI) / 180)} 46`, '#d61c28', 2.7) +
    '</g>' +
    at(
      550,
      y + 80,
      swing(
        0,
        -44,
        sway,
        line('M-4 -3L5 -3L13 14Q13 22 -13 15Z', brass, 2) +
          spot(0, 14, 12, '#be6833', 4, ink, 1.5) +
          stroke('M-4 2L-8 10', '#ffecac', 2.5),
      ),
    );
  const shade = at(
    256,
    231 - 214 * p,
    rect(-5, -312, 263, 310, paint('canvas'), 3) +
      sum(66, (i) => stroke(`M${i * 4 - 4} -238v233`, '#986339', 0.35)) +
      sum(13, (i) => stroke(`M-1 ${-18 - i * 17}h254`, '#fecd77', 0.65)) +
      stroke('M3 -231V-5M248 -231V-5', '#994436', 3) +
      sum(2, (i) =>
        at(17 + 218 * i, -105, stroke('M0 -107V100', '#f6b763', 2) + stroke('M5 -107V100', '#764239', 3)),
      ) +
      line('M-9 -8H261V2H-9Z', '#612820', 2) +
      stroke('M-7 -6H260', '#f79549', 2) +
      [0, 243].map((x) => rect(x, -8, 14, 10, brass, 2)).join(''),
  );
  return { p, shade, cord, keeper: oilskin(y) + coat(p) + look(p, sway) };
}
