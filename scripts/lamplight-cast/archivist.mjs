import { petDrawing } from '../../src/game/lamplight/petDrawing.mjs';

function draw(treatment) {
  const deck = treatment === 'deck';
  const lit = treatment === 'lamplight' || deck;
  const ink = lit ? '#10162e' : '#080f24',
    brass = lit ? '#ffd47b' : '#ffcf54';
  const rim = lit ? '#fff2c7' : '#fff6d9',
    gold = '#9b4a26';
  const moon = lit ? '#a3ffe1' : '#38dfc2',
    sea = lit ? '#2bc6ac' : '#38dfc2',
    tide = lit ? '#137a85' : '#114263',
    deep = lit ? '#213654' : '#114263';
  const bounce = deck ? '#48baa9' : lit ? '#ffa145' : '#114263';
  const palette = {
    hood: sea,
    cape: tide,
    fold: deep,
    deep: '#0a1125',
    glove: '#864330',
    boot: '#482331',
    book: '#b84725',
    silk: '#ffe7a5',
    robe: lit ? '#1b2748' : '#111934',
    trim: brass,
    gem: '#2af2d2',
    lamp: '#ffeb98',
    glow: 'url(#glow)',
  };
  const defs = deck
    ? ''
    : '<radialGradient id="glow"><stop stop-color="#fff598" stop-opacity="0.91"/><stop offset=".38" stop-color="#ffb916" stop-opacity=".5"/><stop offset="1" stop-color="#ff9300" stop-opacity="0"/></radialGradient>';
  const paint = (c) => palette[c] || c;
  const shape = (d, c = 'none', s = ink, w = 1.4) =>
    '<path d="' + d + '" fill="' + paint(c) + '" stroke="' + paint(s) + '" stroke-width="' + w + '"/>';
  const line = (d, c, w) => shape(d, 'none', c, w);
  const wash = (d, c) => shape(d, c, 'none', 0);
  const oval = (x, y, w, h, c) =>
    '<ellipse cx="' + x + '" cy="' + y + '" rx="' + w + '" ry="' + h + '" fill="' + paint(c) + '"/>';
  const group = (t, art) => '<g transform="' + t + '">' + art + '</g>';
  const at = (x, y, art) => group('translate(' + x + ' ' + y + ')', art);
  const star = (x, y, r, color) =>
    group(
      'translate(' + x + ' ' + y + ') scale(' + r + ')',
      wash('M0-1 Q.11-.19 .83 0 Q.12.13 0 1 Q-.14.16-.83 0 Q-.14-.22 0-1', color)
    );

  // Repaint silhouettes behind the whole character to keep the pale keyline on exterior contours only.
  let edge = false;
  function cut(d, c, width = 1.5) {
    return edge
      ? shape(d, edge, edge, edge === ink ? (lit ? 6.2 : 6.8) : lit ? 3.85 : 4.15)
      : shape(d, c, ink, lit ? width : width * 1.24);
  }
  function lens(x, y) {
    return at(
      x,
      y,
      line('M-4-8 Q-5-16 0-16 Q5-16 4-8', ink, 3.3) +
        line('M-4-8 Q-5-16 0-16 Q5-16 4-8', brass, 1.45) +
        cut('M-7-6L-2-10H2L7-6L6 6L7 8L6 10H-6L-7 8L-6 6Z', 'glove', 1.6) +
        wash('M-6-6L-2-9H1L-2-6Z M2-9L6-6H3Z', 'trim') +
        line('M-6-5H6 M-6 7H6', brass, 1.2) +
        shape('M-5-4H5L4.5 5.5H-4.5Z', 'lamp', gold, 0.7) +
        line('M-3-4L-2.8 5 M3.2-4L3 5', '#ec9122', 0.85) +
        oval(0, 0, 13.5, 13.5, 'glow') +
        star(0, 0, 5, '#ffffdc') +
        line('M-5 9H.5', '#ffd15e', 1)
    );
  }

  function bookbag(x, y, tilt) {
    return group(
      'translate(' + x + ' ' + y + ') rotate(' + tilt + ')',
      cut('M-8-6L-4-10H7L10-6L9 8L6 10H-7L-10 7Z', 'glove') +
        shape('M-8-5L-4-9H6L8-5Z', 'silk', ink, 1) +
        wash('M1-9H3L4-5H2Z', '#d33932') +
        shape('M-9-5Q0-4 9-6L8 8Q2 10-8 8Z', lit ? '#843027' : '#b8402a', ink, 1.3) +
        wash('M-7 3L-4 3L-3 7L-7 7Z M5 4L7 2L7 7L3 7Z', lit ? '#c6532c' : '#692439') +
        shape('M-10-6Q0-4 9-6L9 0L1 4L-10 0Z', lit ? '#d95d2f' : '#f56c33', '#521d29', 1.5) +
        wash('M-9-5 Q-1-4 8-5L7-3L-6-3Z', '#ffaf57') +
        shape('M-3 1L0-2L3 1L0 5Z', 'trim', '#5a2431', 1) +
        oval(0, 1.25, 0.95, 1.2, ink)
    );
  }
  const rotate = (deg, x, y, art) => group('rotate(' + deg + ' ' + x + ' ' + y + ')', art);

  // The soles anchor at (48,86). Phases 0 and 1/2 are heel strikes, with a soft drop
  // after impact. The torso, bag, scarf and lamp follow at successively later phases.
  const tau = 2 * Math.PI;
  function gait(col) {
    const walk = col >= 1 && col <= 12;
    const phase = walk ? (col - 1) / 12 : 0;
    const wave = (lag = 0) => (walk ? Math.cos(tau * phase - lag) : 0);
    const rise = (lag = 0) => (walk ? Math.cos(2 * tau * phase - 1.05 - lag) : 0);
    const inhale = col === 15 ? 1 : 0;
    const blink = col === 13 ? 1 : col === 14 ? 0.5 : 0;
    const bob = 1.38 * rise() - 0.47 * inhale;
    const tilt = wave(1.85);
    const headY = 1.45 * rise(0.26) - 1.1 * inhale + 0.56 * blink;
    const bagY = 1.7 * rise(0.58) - 0.4 * inhale;
    return { walk, phase, wave, rise, blink, bob, tilt, headY, bagY, inhale };
  }

  // A slower, slightly asymmetric breath. Hands, cloth and the hanging lamp lag
  // behind the shoulders. These rows keep both soles planted throughout the loop.
  function rest(col) {
    const phase = col / 16;
    const a = tau * phase;
    const breath = (lag = 0) => Math.sin(a + 0.18 * Math.sin(a) - lag);
    const inhale = breath();
    const blink = col === 13 ? 1 : 0;
    const wave = (lag = 0) => 0.27 * Math.sin(a - lag + 0.36);
    const rise = (lag = 0) => 0.14 * Math.sin(2 * a - lag - 0.16);
    const tilt = 0.47 * Math.sin(a - 0.42);
    const bob = -0.73 * inhale;
    const headY = -1.22 * breath(0.11) + 0.32 * blink;
    const bagY = -0.54 * breath(0.42);
    const reach = {
      dx: 0.54 * Math.sin(a - 0.38),
      dy: -0.91 * breath(0.26) + 0.16 * Math.sin(2 * a),
      angle: -4.1 * Math.sin(a - 0.96) + 0.68 * Math.sin(2 * a - 0.84),
    };
    return { walk: false, phase, wave, rise, blink, bob, tilt, headY, bagY, inhale, reach };
  }

  // Keep both feet planted. An intake of breath precedes the lift, then the
  // satchel, scarf and suspended lamp settle a beat after the hands.
  function gesture(kind, frame, profile, up) {
    const last = kind === 'complete';
    // The lamp sits lower in profile at the final salute to leave space
    // between the lifted page and the brass handle.
    const target = {
      fragment: { depth: 0.8, tilt: 1.25, headY: 1.1, turn: 7, lampX: -1, lampY: -3 },
      vault: { depth: 0.65, tilt: -1.6, headY: -1.8, turn: -6, lampX: 2, lampY: -20 },
      complete: {
        depth: 1,
        tilt: 1.85,
        headY: -2.5,
        turn: -9,
        lampX: profile ? 1 : -1,
        lampY: profile ? 1.5 : -8,
      },
    }[kind];
    const dip = target.depth * [0.52, 1, 0.56, 0.18, 0, 0, 0, 0][frame];
    const lift = [0, 0.04, 0.23, 0.52, 0.82, 0.98, 1.04, 1][frame];
    const trail = [0, 0, 0.08, 0.29, 0.57, 0.82, 0.97, 1][frame];
    const swing = [0, 0.8, 1, 0.5, -0.6, -1, -0.36, 0][frame];
    const bob = 1.3 * dip - (last ? 2.3 : 1.3) * lift;
    const reach = {
      dx: target.lampX * lift,
      dy: 1.55 * dip + target.lampY * lift,
      angle: (kind === 'vault' ? 4 : 3) * swing,
    };
    return {
      ...gait(0),
      kind,
      frame,
      lift,
      trail,
      reach,
      bob,
      tilt: lift * target.tilt,
      wave: (lag = 0) => 0.47 * swing * Math.cos(lag),
      rise: () => 0.29 * swing,
      inhale: lift - dip,
      headY: 2.6 * dip + target.headY * lift,
      headTurn: target.turn * lift + 3 * dip,
      bagY: dip - 1.7 * trail,
      blink: kind === 'fragment' && !up && frame >= 5 ? 1 : frame === 1 ? 0.5 : 0,
    };
  }

  // During stance, each foot travels linearly back relative to the body. A Hermite
  // arc on the recovery half matches that speed at both ends, rolling toe to heel.
  function stride(g, opposite, profile) {
    if (!g.walk) return { advance: 0, lift: 0, pitch: 0 };
    const phase = (g.phase + (opposite ? 0.5 : 0)) % 1;
    const swing = Math.max(0, 2 * phase - 1);
    const advance = 1 - 4 * phase + 4 * swing * swing * (3 - 2 * swing);
    const lift = Math.sin(swing * Math.PI) * (profile ? 6.4 : 4.5);
    const pitch = profile ? 18 * Math.sin(tau * swing) - 5 * advance : 0;
    return { advance, lift, pitch };
  }
  function wrist(g, profile) {
    const { dx, dy, angle } = g.reach ?? {
      dx: -0.85 * Number(g.walk) - (profile ? 1.45 : 1.12) * g.wave(0.3),
      dy: 1.26 * g.rise(0.38) + (profile ? 0.44 : 1.29) * g.wave(0.35) - 0.75 * g.inhale,
      angle: (profile ? 5 : 4) * g.wave(1.02) + 1.1 * g.rise(0.97),
    };
    const rad = (angle * Math.PI) / 180;
    return {
      x: 30 + dx - 16 * Math.sin(rad),
      y: -46 + dy + 16 * Math.cos(rad),
      arm: (art) => at(dx, dy, art),
      lamp: at(
        dx,
        dy,
        rotate(angle, 78, 40, lens(78, 56)) +
          (g.kind
            ? cut('M70 43L71 39Q73 36 78 38L80 40Q80 44 77 43L75 46Z', 'glove') +
              line('M73 39Q75 37 78 40 M75 41L76 42', '#ffbb6c', 1.25)
            : '')
      ),
    };
  }

  // The bent elbow stays attached to the shoulder even when the lamp is
  // lifted to see into a vault. Stop the brass cuff just behind the glove.
  function bentSleeve(x0, y0, ex, ey, x, y, color) {
    const angle = Math.atan2(y - ey, x - ex);
    const u = Math.cos(angle),
      v = Math.sin(angle);
    const seam = `M${x0} ${y0} Q${ex} ${ey} ${x - u * 3} ${y - v * 3}`;
    const turn = `M${x0} ${y0} Q${(x0 + ex) / 2} ${(y0 + ey) / 2} ${(x0 + 2 * ex + x) / 4} ${(y0 + 2 * ey + y) / 4}`;
    if (edge) return line(seam, edge, edge === ink ? 15 : 12.7);
    return (
      line(seam, ink, 10.5) +
      line(seam, color, 7.7) +
      at(-1.5, -1, line(turn, color === 'cape' ? sea : tide, 2.8)) +
      at(x - 5 * u, y - 5 * v, rotate((angle * 180) / Math.PI, 0, 0, line('M0-4V4', brass, 2)))
    );
  }

  function raisedLamp(g, profile) {
    const x = 74 + g.reach.dx,
      y = 42 + g.reach.dy;
    return bentSleeve(
      profile ? 53 : 61,
      49 + g.bob,
      72,
      49 + g.reach.dy * 0.25,
      x,
      y,
      profile ? 'fold' : 'cape'
    );
  }

  // One illuminated leaf, with the same ruby initial and ribbon as the
  // manuscript on the ground. The thumb overlaps the lower corner.
  function leaf(g) {
    const scale = [0, 0.34, 0.66, 0.9, 1, 1, 1, 1][g.frame];
    if (!scale) return '';
    const gilded = g.kind === 'complete';
    return group(
      `scale(${scale}) rotate(${gilded ? -12 + 16 * g.trail : -12})`,
      cut('M-7 1L-8-15Q-3-17 7-15L8 1Q1-1-7 1Z', '#f9b644', 1.45) +
        wash('M-6 0L-7-14Q0-16 6-14L7-1Q2-3-6 0Z', '#fffbe2') +
        wash('M-5-13H-1V-9H-5Z M3-4H6L7 5L5 3L3 5Z', '#bf3525') +
        line('M1-12H4 M1-9H4 M-4-6H3 M-4-4H1', '#93451f', 1.1) +
        (gilded ? star(0, -15, 5.8 * g.trail, ink) + star(0, -15, 4.5 * g.trail, '#ffdf7d') : '')
    );
  }

  function salute(g, profile, up = false) {
    const vault = g.kind === 'vault';
    const high = g.kind === 'complete';
    const reach = high ? g.trail : g.lift;
    const sx = profile ? 47 : 34;
    const [dx, dy] = {
      fragment: [profile ? 11 : up ? -8 : 19, up ? 18 : 4],
      vault: [profile ? 11 : up ? 6 : 19, 10],
      complete: [profile ? 27 : -11, 33],
    }[g.kind];
    const x = (profile ? 46 : 25) + g.lift * dx;
    const y = (profile ? 65 : 63) - reach * dy + g.bob;
    const ex = profile ? 48 + 15 * reach : 24 - (up && vault ? 4 : 7) * reach;
    const ey = 63 - (high ? 12 : up ? 5 : 0) * reach + g.bob;
    return {
      arm: bentSleeve(sx, (profile ? 54 : 49) + g.bob, ex, ey, x, y, 'cape'),
      grip: at(
        x,
        y,
        (vault ? '' : leaf(g)) +
          cut('M-4-3Q-2-5-1-3L0-2Q5-4 5 0Q5 5 0 5Q-5 5-4-3Z', 'glove') +
          line('M-3-2L-1 0 M1-1H3', '#ffb767', 1.3)
      ),
    };
  }

  // On the deck his left hand hangs just clear of the belt. Keep the sleeve
  // rooted at the shoulder, foreshorten its swing in the front and rear views
  // and show the underside of the cuff as the arm swings forward in profile.
  function deckArm(g, profile, up = false) {
    const swing = g.wave(0.28);
    if (profile) {
      return at(
        55,
        49 + g.bob,
        rotate(
          26 * swing - 8,
          0,
          0,
          cut('M-5 0Q-4 10 0 15L8 13Q5 9 5 3L3 0Z', 'fold') +
            cut('M0 14L7 12Q12 19 6 20Q3 21 1 18Z', 'glove') +
            line('M0 14L7 12', brass, 1.8) +
            line('M6 15L7 17', '#d9894b', 1.2)
        )
      );
    }
    return at(
      62 - 1.45 * g.tilt,
      48 + g.bob,
      rotate(
        -5 * swing,
        0,
        0,
        group(
          'scale(1 ' + (1 + (up ? -0.105 : 0.105) * swing) + ')',
          cut('M-5 1Q-1-3 3-1Q9 2 11 13L3 15L-3 8Z', 'cape') +
            wash('M3 0Q8 4 9 10L6 8L4 9L3 5Z', sea) +
            cut('M3 13L10 12Q12 18 8 20Q4 21 3 18L2 17Z', 'glove') +
            line('M3 13L10 11', brass, 2) +
            line('M8 14L9 16', '#d9894b', 1.3)
        )
      )
    );
  }

  function eyes(x, blink) {
    if (blink === 1) return at(x, 38.5, line('M-2.45 0Q0 1.8 2.45 0', '#fff7c6', 1.8));
    const h = 1 - 1.1 * blink;
    return (
      oval(x, 37.5 + blink, 2.55, 4.05 * h, '#ffbe49') + oval(x, 36.95 + blink, 2.3, 3.36 * h, '#fffced')
    );
  }
  function boot(x, y, side, up = false, pitch = 0) {
    return group(
      'translate(' + x + ' ' + y + ') rotate(' + pitch + ') scale(' + side + ' 1)',
      cut('M-4-15H4L4-7Q10-4 6-1Q3 1-4 0L-5-3Z', 'boot') +
        wash('M-4-6Q0-4 5-7L5-9Q0-7-4-9Z', '#c05c30') +
        wash('M-3-4Q1-8 6-4L3-3L1-4L-1-2Z', lit ? '#a14a30' : '#c96330') +
        line(up ? 'M-3-4Q1-3 4-4' : 'M2-5Q5-5 6-3', lit ? '#ffb655' : '#f29542', 1.1) +
        line('M-3-1Q3 0 6-2', ink, 1.6)
    );
  }
  function faceHood(g) {
    const gaze = eyes(40.5, g.blink) + eyes(55.5, g.blink);
    return (
      cut(
        'M27 40Q23 34 28 23Q31 15 40 12L49 8L57 12Q71 18 69 33L71 40Q68 50 48 51Q33 52 25 43Z',
        'hood'
      ) +
      // The cowl catches warm lamplight on Earth and cool window light aboard.
      wash(
        'M49 9Q66 16 68 27L68 33L70 40Q54 58 26 42L28 36L35 28L35 33L48 19L53 22L55 19L61 23Q57 13 49 9Z',
        tide
      ) +
      wash('M29 35L27 32Q28 18 44 11L49 9L54 12L51 12Q40 15 34 24L35 19Q30 23 29 35Z', moon) +
      (lit
        ? wash('M59 22Q67 26 67 36L70 40L65 44L64 35Z', deep) +
          wash('M66 23Q69 30 68 34L70 40L65 44L64 41L67 37Z', bounce) +
          wash('M38 17L41 13L47 11L42 14Z M31 23L32 20L34 19Z', '#f2ffe0')
        : '') +
      shape('M28 41Q29 28 48 18Q65 25 68 41Q64 49 48 50Q34 49 28 41Z', deep, ink, 1.55) +
      wash('M31 41Q32 30 48 22Q64 29 65 41Q60 48 48 49Q38 48 31 41Z', '#090f20') +
      (lit && !deck
        ? wash('M56 29Q63 34 64 41Q61 44 56 44L60 40Z', '#673037') +
          wash('M62 37L64 41L59 43Z', '#e06b36')
        : '') +
      line('M29 41Q31 28 48 19Q65 28 67 41', 'trim', 2.25) +
      line('M29 39Q33 26 47 20', rim, 1.2) +
      (g.kind
        ? at(
            g.kind === 'vault' ? g.lift * 2 : -g.lift * 2,
            g.kind === 'fragment' ? 0 : -g.lift * 2.5,
            gaze
          )
        : gaze) +
      star(48, 19, 6.9, ink) +
      star(48, 19, 5.4, '#fff6bd')
    );
  }
  function backHood() {
    return (
      cut('M25 39Q24 28 29 21Q32 15 43 12L50 8Q69 15 70 31L70 40Q60 52 48 53Q30 48 25 39Z', 'hood') +
      wash('M26 35Q26 18 50 9L55 12Q40 13 31 28L32 23Z', moon) +
      wash('M27 34Q44 42 53 26L51 33Q64 26 58 14Q72 23 69 40Q60 50 48 52Q27 46 26 39Z', tide) +
      wash('M27 39Q43 46 50 42L48 45Q61 42 68 31L69 39Q57 51 48 52Z', deep) +
      (lit ? wash('M67 24Q70 32 69 39L56 48Q65 38 67 24Z', bounce) : '') +
      line('M26 36Q37 46 48 48Q61 45 69 37', 'trim', 1.9) +
      line('M50 10Q44 16 45 24L48 48', tide, 1.6) +
      shape('M48 20Q51 28 58 32Q51 35 48 44Q45 35 38 32Q45 28 48 20Z', deep, brass, 1.85) +
      star(48, 32, 6.7, rim)
    );
  }
  function scarf() {
    return (
      cut('M31 42Q44 50 64 42L65 49Q53 56 46 57Q35 55 30 49Z', 'silk', 1.5) +
      wash('M31 44Q45 50 62 43Q49 52 32 47Z', '#ffffdc') +
      wash('M32 49Q43 54 56 48L51 52L61 50L46 56Z', lit ? '#d6873e' : '#ae5033') +
      shape('M55 49L60 44L65 49L60 55Z', 'trim', '#52212a', 1.3) +
      oval(60, 49, 2.25, 2.25, deep) +
      oval(60, 48.6, 1.6, 1.6, moon)
    );
  }
  function front(g, up) {
    const { wave, tilt, bob, headY, bagY, inhale } = g;
    const hand = deck ? null : wrist(g, false);
    const sway = -1.45 * tilt;
    const left = stride(g, false, false);
    const right = stride(g, true, false);
    const project = up ? -3.7 : 3.7;
    const feet =
      boot(40 - 0.22 * left.lift, 85 + project * left.advance - left.lift, -1, up) +
      boot(56 + 0.22 * right.lift, 85 + project * right.advance - right.lift, 1, up);
    const hem = rotate(
      4.1 * wave(0.76),
      48,
      49,
      cut('M33 52L63 52L67 73Q61 79 48 79Q36 80 28 74Z', 'robe') +
        line('M32 73Q47 78 64 73', brass, 1.7) +
        cut(
          'M36 44Q30 47 27 57L21 72L24 70L24 74Q34 74 39 68L49 58L58 68Q65 73 72 73L69 68L75 70Q65 56 64 46Z',
          'cape'
        ) +
        wash('M33 51L26 68L31 64L28 71L37 65Z', sea) +
        wash('M59 54L70 70L62 67Z', lit ? bounce : sea) +
        line('M25 71L33 69L43 61 M55 61L63 69L69 71', 'trim', 1.6)
    );
    const base = at(
      sway,
      bob,
      hem +
        shape('M36 45L55 46L59 71H37Z', 'fold', ink, 1) +
        wash('M36 52L45 55L44 65L37 65Z', tide) +
        wash('M52 55L56 53L57 63L54 64Z', lit && !deck ? '#cf7534' : tide) +
        line('M48 59V73', brass, 1.5) +
        shape('M35 63Q48 66 60 62V67Q48 71 35 67Z', 'glove', ink, 1) +
        shape('M45 65H51V69H45Z', 'trim', '#6c3023', 1) +
        line('M58 48L35 66', ink, 5.7) +
        line('M58 48L35 66', '#b25c37', 3.7) +
        line('M57 48L35 65', brass, 1) +
        (up
          ? shape('M29 44Q26 59 33 67L49 73Q64 68 67 65L64 44Z', 'cape') +
            wash('M33 55L46 63L59 51L63 60L49 69Z', deep) +
            line('M32 63L49 70L65 63', 'trim', 1.6) +
            wash('M38 47L36 62L45 65Z M57 47L54 65L62 60Z', '#17556a') +
            star(49, 59, 7, brass)
          : '')
    );
    const free = at(
      sway - 1.6 * wave(0.38),
      bob - (deck && up ? -1.85 : 1.85) * wave(0.1),
      cut('M32 46Q25 45 22 60L28 63L39 53Z', 'cape') +
        cut('M23 58L29 60Q32 66 27 67Q19 66 23 58Z', 'glove') +
        line('M23 57L29 59', brass, 2)
    );
    const reach =
      cut('M59 45Q66 44 70 43L75 40L78 46Q69 57 61 56Z', 'cape') +
      line('M70 43L73 49', 'trim', 2.2) +
      cut('M72 42Q76 36 80 40Q83 44 78 46L74 46Z', 'glove') +
      line('M75 41Q78 39 79 41', '#f8b966', 1.1);
    const bag = at(sway - 0.76 * wave(0.44), bagY, bookbag(34, 62, -9 + 5.8 * wave(0.67)));
    const cowl = at(
      -1.65 * wave(2.09),
      headY,
      rotate((g.kind ? -4.5 : -1.8) * tilt, 48, 40, up ? backHood() : faceHood(g))
    );
    const wrap = at(sway, bob - 0.3 * inhale, rotate(2.4 * wave(0.3), 48, 48, scarf()));
    if (g.kind) {
      const { arm, grip } = salute(g, false, up);
      return (
        feet +
        base +
        raisedLamp(g, false) +
        (up ? arm + grip + bag + wrap + cowl : bag + arm + cowl + wrap + grip) +
        hand.lamp
      );
    }
    const arm = hand ? hand.arm(reach) : deckArm(g, false, up);
    return feet + base + free + arm + bag + (up ? wrap + cowl : cowl + wrap) + (hand?.lamp ?? '');
  }
  function profileHood(blink) {
    return (
      cut('M25 38Q21 25 32 17L44 8Q61 10 67 24L71 32L68 37Q66 47 55 50L31 46Z', 'hood') +
      wash('M25 32Q25 22 33 17L44 9L54 12Q42 13 34 22L34 19Z', moon) +
      wash('M25 29Q26 34 40 30L35 34Q53 32 57 24L57 27L65 24L59 43L44 46L26 38Z', tide) +
      wash('M26 36L35 38L32 39L46 37L45 40L55 32L54 44L45 45L26 38Z', deep) +
      (lit
        ? wash('M35 17L44 10L48 11L44 12Z M30 21L32 18L34 18Z', '#e6ffef') +
          wash('M58 15L66 23L59 28L61 22Z', deck ? moon : '#ffe196')
        : '') +
      shape('M49 43Q54 26 64 22L71 32L67 43L59 49Z', 'deep', ink, 1.35) +
      (lit && !deck
        ? wash('M66 26L70 32L66 42L59 45L66 38Z', '#a4422d') + wash('M69 31L69 34L66 41L62 43Z', bounce)
        : '') +
      line('M30 43Q52 50 54 34Q57 25 64 22', 'trim', 2.2) +
      line('M55 31Q58 24 64 22', rim, 1.35) +
      star(57, 29, 6, ink) +
      star(57, 29, 4.75, rim) +
      eyes(62, blink)
    );
  }
  function side(g) {
    const { wave, rise, bob, headY, bagY, blink, inhale } = g;
    const hand = deck ? null : wrist(g, true);
    const far = stride(g, false, true);
    const near = stride(g, true, true);
    const brace = g.pet?.brace ?? 0;
    const feet =
      boot(50 + 10.7 * far.advance + (g.step ?? 0) - brace, 85 - far.lift - (g.pet?.farLift ?? 0), 1, false, far.pitch) +
      boot(46 + 10.7 * near.advance - (g.step ?? 0) - brace, 86 - near.lift - (g.pet?.nearLift ?? 0), 1, false, near.pitch);
    const tails = rotate(
      3.5 * wave(0.9) + 2.5 * rise(0.81),
      40,
      50,
      cut('M55 46L40 42Q29 43 23 53L12 67L20 66L16 72Q29 75 45 69Z', 'cape') +
        wash('M39 51L22 67L42 61Z', sea) +
        line('M17 65Q30 62 35 57 M20 70L30 70L41 65', 'trim', 1.7)
    );
    const cloth = rotate(
      8 * rise(1.18) + 3 * wave(0.91) + 1.8 * inhale,
      37,
      46,
      cut('M37 46Q26 45 21 44L12 40L15 45L10 48Q21 53 34 52Z', 'silk', 1.25) +
        wash('M14 47L22 49L32 48L21 51Z', '#b06334')
    );
    // Keep the hood upright and fit the stance under the sloping hem.
    // The cloak flutters behind the shoulders independently of the boots.
    const tunic = cut('M41 46L59 48L63 73Q58 81 27 75L38 56Z', 'robe') +
        line('M32 73Q50 76 62 72', brass, 1.7) +
        shape('M41 49L58 48L58 69L32 68Z', 'cape', ink, 1.2) +
        line('M48 50L33 66', ink, 6) +
        line('M48 50L33 66', '#aa5432', 3.5) +
        line('M41 66L60 65', ink, 6) +
        line('M41 66L60 65', '#a35838', 3);
    const base = at(
      0,
      bob,
      tails +
        cloth +
        (brace ? group('matrix(1 0 ' + -brace / 50 + ' 1 ' + (brace * 36 / 50) + ' 0)', tunic) : tunic) +
        bookbag(35 - 0.9 * wave(0.7) - brace * 0.21, 63 + bagY - bob, -9 + 5.1 * wave(0.6))
    );
    const reach =
      cut('M50 50L67 45L76 40L78 46Q65 58 54 60Z', 'fold') +
      line('M69 45L73 50', 'trim', 2) +
      cut('M72 42Q76 36 80 40Q83 44 78 46L74 46Z', 'glove') +
      line('M75 41Q78 39 79 41', '#efaf63', 1.2);
    const sleeve = group(
      'translate(47 ' + (49 + bob) + ') rotate(' + -23 * wave(0.22) + ')',
      cut('M-4 0Q-9 9-6 15L2 16Q7 9 5 1Z', 'cape') +
        cut('M-6 13L2 14Q6 20-1 20Q-8 19-6 13Z', 'glove') +
        wash('M-4 1Q-8 7-5 11L-2 11L-2 6L1 7Z', sea) +
        line('M-6 12L2 13', brass, 2)
    );
    const cowl = at(
      1.22 * Number(g.walk) + 0.6 * rise(0.4) - (g.kind === 'complete' ? 4 * g.lift : 0),
      headY,
      rotate(g.headTurn ?? 1.6 * rise(0.54) + 0.8 * wave(), 46, 38, profileHood(blink))
    );
    const saluting = g.kind && salute(g, true);
    return (
      feet +
      (g.pet ? g.pet.farSleeve : g.kind ? raisedLamp(g, true) : hand ? hand.arm(reach) : deckArm(g, true)) +
      base +
      (g.kind || g.pet ? '' : sleeve) +
      cowl +
      at(
        0,
        bob,
        cut('M29 40Q41 43 50 45L65 44L63 51L55 56Q40 54 29 47Z', 'silk', 1.4) +
          wash('M31 42Q49 46 64 45L59 48Q39 47 31 42Z', rim) +
          wash('M31 47L46 50L54 49L56 54L48 54Z', '#c57836') +
          shape('M50 49L54 45L58 49L54 54Z', 'trim', '#6f352e', 0.9) +
          oval(54, 49, 2, 2, 'gem')
      ) +
      (g.pet ? g.pet.lamp + g.pet.stroke : (hand?.lamp ?? '')) +
      (saluting ? saluting.arm + saluting.grip : '')
    );
  }

  // Put the light safely on the far side of the satchel. The brass rim,
  // thumb seam and three curled fingers stay legible in the close-up.
  function offerHand(i, raised, mirrored, offsets) {
    const { x, y, bend, brush, lift, brace, lampX, lampY } = petDrawing(i, raised);
    const bob = (raised ? -1.8 : 5.6) * bend - 0.58 * lift;
    const g = {
      ...gait(0),
      bob,
      step: (raised ? 4 : 9) * bend,
      bagY: bob - 1.2 * bend,
      wave: (lag = 0) => brush * 0.18 + bend * Math.sin(lag) * 0.7,
      rise: () => -0.72 * bend + 0.2 * lift,
      headY: bob + (raised ? -1 : 1.1) * bend,
      headTurn: (raised ? -3 - 5 * bend : 2 + 13 * bend) + brush,
      blink: i >= 10 && i <= 13 ? 1 : i === 9 || i === 14 ? 0.5 : 0,
    };
    offsets.push([(mirrored ? -1 : 1) * (lampX - 48), lampY - 86].map((v) => Number(v.toFixed(3))));
    let art = '';
    for (edge of [ink, rim, false]) {
      g.pet = {
        brace,
        farLift: i === 1 ? 2 : i === 2 ? 4 : 0,
        nearLift: i === 3 ? 4 : i === 4 ? 3 : 0,
        farSleeve: bentSleeve(47, 50 + bob, 35, 55 + bob, lampX + 3, lampY - 14, 'fold'),
        lamp: lens(lampX, lampY) + at(lampX, lampY - 15,
          cut('M-2-1Q0-5 4-3L7 0L6 4L1 3Q-3 3-2-1Z', 'glove') +
          line('M0-1Q1-3 4-1 M2 0L4 1', '#ffbf7b', 1.15)),
        stroke: bentSleeve(47 - 0.19 * brace, 52 + bob, 48 + 13 * bend, 70 + bob - (raised ? 16 : 3) * bend, x, y, 'cape') +
          at(x, y, rotate(59 * (1 - bend) + 7 * brush, 0, 0,
            cut('M-4-2Q-3-5 0-5Q6-5 7-1Q8 1 6 2L1 1L1 3Q-3 4-5 1Z', 'glove') +
            wash('M-3-2Q0-6 6-2L6 0L3-1L0-1L-1 1Z', '#c46538') +
            line('M0-3Q3-4 5-2', '#ffce84', 1.3) +
            line('M1 1L3-1 M4 1L5 0', '#44202d', 0.9))),
      };
      art += side(g);
    }
    return mirrored ? group('translate(96 0) scale(-1 1)', art) : art;
  }

  function pose(row, col, offsets, kind) {
    const idle = row >= 4;
    row %= 4;
    const mirrored = row === 1 || row === 3;
    const profile = row === 1 || row === 2;
    const g = kind ? gesture(kind, col, profile, row === 3) : idle ? rest(col) : gait(col);
    if (!deck && offsets) {
      const hand = wrist(g, profile);
      offsets.push([mirrored ? -hand.x : hand.x, hand.y].map((v) => Number(v.toFixed(3))));
    }
    let art = '';
    for (edge of [ink, rim, false]) art += profile ? side(g) : front(g, row === 3);
    return mirrored ? group('translate(96 0) scale(-1 1)', art) : art;
  }
  return { defs, pose, at, offerHand };
}

const styles = { lamplight: draw('lamplight'), deck: draw('deck') };
function svg(defs, art, w, h, scale) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w * scale +
    '" height="' +
    h * scale +
    '" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" stroke-linecap="round" stroke-linejoin="round"><defs>' +
    defs +
    '</defs>' +
    art +
    '</svg>'
  );
}
export function portrait(key, frame) {
  const { defs, pose } = styles[key];
  return svg(defs, pose(frame >> 4, frame % 16), 96, 96, 7);
}
export function sheet(key) {
  const { defs, pose, at, offerHand } = styles[key];
  const offsets = [];
  let art = '';
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 16; col++) art += at(col * 96, row * 96, pose(row, col, offsets));
  let rows = 8;
  if (key === 'lamplight') {
    for (const kind of ['fragment', 'vault', 'complete']) {
      for (let dir = 0; dir < 4; dir++)
        for (let i = 0; i < 8; i++)
          art += at(
            ((dir % 2) * 8 + i) * 96,
            (rows + Math.floor(dir / 2)) * 96,
            pose(dir, i, offsets, kind)
          );
      rows += 2;
    }
    for (const raised of [false, true]) {
      for (const mirrored of [false, true]) {
        for (let i = 0; i < 16; i++)
          art += at(i * 96, rows * 96, offerHand(i, raised, mirrored, offsets));
        rows++;
      }
    }
  }
  return { svg: svg(defs, art, 1536, rows * 96, 2), offsets };
}
