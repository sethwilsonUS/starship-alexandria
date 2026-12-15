// Artwork uses a 96-unit field. The sole line is y=86 and remains fixed through a cycle.
const ink = '#101729',
  rim = '#fff3cf',
  brass = '#ffc865',
  light = '#ffedac',
  pink = '#f18a57';
const path = (d, c, s = 'none', w = 0) =>
  '<path d="' + d + '" fill="' + c + '" stroke="' + s + '" stroke-width="' + w + '"/>';
const stroke = (d, c = ink, w = 1.5) => path(d, 'none', c, w);
const shape = (d, c, s = ink, w = 1.5) => path(d, c, s, w);
const spot = (x, y, r, c, h = r, s = 'none', w = 0) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  r +
  '" ry="' +
  h +
  '" fill="' +
  c +
  '" stroke="' +
  s +
  '" stroke-width="' +
  w +
  '"/>';
const group = (a, b) => '<g transform="' + a + '">' + b + '</g>';
const at = (x, y, o) => group('translate(' + x + ' ' + y + ')', o);
const sparkle = (x, y, r, c = light) =>
  group(
    'translate(' + x + ' ' + y + ') scale(' + r + ')',
    path('M0-1 Q.1-.13 .84 0 Q.1.13 0 1 Q-.1.13-.84 0 Q-.1-.13 0-1Z', c)
  );
let outer = false;
const cut = (d, c, w = 1.5) =>
  outer ? shape(d, outer, outer, outer === ink ? 5.6 : 3.8) : shape(d, c, ink, w);
function shoes(sw = 1) {
  return [1, -1]
    .map((s) =>
      group(
        'translate(' + (48 + s * 8.5 * sw) + ' 86) scale(' + s + ' 1)',
        cut('M-5-13H4L5-7Q11-5 8-1Q3 .7-5-.4L-6-3Z', '#352331') +
          path('M-4-8L4-9L4-6Q1-6-3-4Z', '#99604a') +
          stroke('M-3-1.6Q2-.8 7-2', '#996349', 1) +
          stroke('M3-5L6-4', '#ffc372', 1.3)
      )
    )
    .join('');
}
const swing = (x, y, angle, art) => group('rotate(' + angle + ' ' + x + ' ' + y + ')', art);
const head = (a, art, tilt = 1.2) => at(a.sway * 0.36, a.breath, swing(48, 52, tilt * a.sway, art));
const eye = (a, x, y, w = 2.62, h = 4.12) => {
  if (!a.lid) return at(x, y, stroke('M-2.65 1Q0 2.3 2.65 1', ink, 1.6));
  return at(
    x,
    y + (1 - a.lid) * 1.4,
    group('scale(1 ' + a.lid + ')', spot(0, 0, w, ink, h) + spot(-0.57, -1.42, 0.98, rim))
  );
};
const smile = (x = 48, y = 47) => at(x, y, stroke('M-3.2-.7 Q-.2 2.3 3.2-.7', '#652e33', 1.35));

// Draw the upper arm and forearm on their own axes. The cuff follows the
// sleeve and the wrist always meets the hand, even in foreshortened poses.
export function arm(shoulder, elbow, wrist, { cloth, highlight, cuff, skin, shade }) {
  const between = ([x, y], [u, v], draw) =>
    at(x, y, swing(0, 0, (Math.atan2(v - y, u - x) * 180) / Math.PI, draw(Math.hypot(u - x, v - y))));
  return (
    between(
      shoulder,
      elbow,
      (length) =>
        cut(`M0-5Q${length / 2}-7 ${length}-5V5Q${length / 2} 6-2 4Q-7 0 0-5Z`, cloth) +
        path(`M-3 0Q-3-5 ${length - 2}-4L${length - 3} 1L${length - 5}-1L${length - 6} 2Z`, highlight) +
        at(length, 0, cut('M-4-5Q-3 0-4 5L0 6Q2 0 0-6Z', cuff, 1.25) + stroke('M-2-4V2', highlight, 1.3))
    ) +
    between(
      elbow,
      wrist,
      (length) =>
        cut(`M-1-3.5L${length}-3V3L0 4Q-5 3-1-3.5Z`, skin, 1.25) + path(`M-1 0Q0 3 ${length} 1V2L0 3Z`, shade)
    )
  );
}

const mitten = (x, y, normal, shade, facing = 1, scale = 1) =>
  at(
    x,
    y,
    group(
      'scale(' + scale * facing + ' ' + scale + ')',
      cut('M-4-4Q1-6 3-4L4-3Q6-.4 5 2Q2 6-3 5Q-6 5-6 2L-5-.5Q-7-1-6-3Q-5-5-4-4Z', normal, 1.4) +
        path('M-4 3Q.5 3 1 1L1-4Q6-2 4 2Q3 4 0 4Q-4 5-4 3Z', shade) +
        stroke('M-4-2 Q-3.4-1-3.7 0', shade, 1.05)
    )
  );

// Trace one continuous ink silhouette and ivory rim behind the finished pose.
function outlined(paint, a) {
  let result = '';
  for (outer of [ink, rim, false]) result += paint(a);
  return result;
}
export {
  ink,
  rim,
  brass,
  light,
  pink,
  path,
  stroke,
  shape,
  spot,
  group,
  at,
  sparkle,
  cut,
  shoes,
  swing,
  head,
  eye,
  smile,
  mitten,
  outlined,
};
