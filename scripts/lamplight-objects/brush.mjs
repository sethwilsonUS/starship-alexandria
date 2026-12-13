// Shared vector brush. All art is drawn in game coordinates and rasterized only at build time.
export const ink = '#101833',
  cream = '#fff1bf',
  gold = '#ffc765',
  brass = '#c06a2e',
  snow = '#fffcdf',
  brown = '#643335',
  mint = '#59fbe2';
export const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
export const g = (transform, art, opacity = 1) =>
  '<g transform="' + transform + '" opacity="' + opacity + '">' + art + '</g>';
export const at = (x, y, art) => g('translate(' + x + ' ' + y + ')', art);
export const spin = (a, x, y, art) => g('rotate(' + a + ' ' + x + ' ' + y + ')', art);
export const p = (d, c, s = 'none', w = 0) =>
  '<path d="' + d + '" fill="' + c + '" stroke="' + s + '" stroke-width="' + w + '"/>';
export const l = (d, c = ink, w = 1.6) => p(d, 'none', c, w);
export const cut = (d, c, w = 1.9) => p(d, c, ink, w);
export const r = (x, y, a, b, c, rx = 0, s = 'none', w = 0) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  a +
  '" height="' +
  b +
  '" rx="' +
  rx +
  '" fill="' +
  c +
  '" stroke="' +
  s +
  '" stroke-width="' +
  w +
  '"/>';
export const disk = (x, y, a, c, b = a, s = 'none', w = 0) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  a +
  '" ry="' +
  b +
  '" fill="' +
  c +
  '" stroke="' +
  s +
  '" stroke-width="' +
  w +
  '"/>';
export const gleam = (x, y, s, c = snow) =>
  g(
    'translate(' + x + ' ' + y + ') scale(' + s + ')',
    p('M0-1Q.1-.1.77 0Q.1.1 0 1Q-.1.1-.77 0Q-.1-.1 0-1Z', c),
  );
export const url = (id) => 'url(#' + id + ')';
export function gradient(name, colors, radial = false, direction = 'x1="0" y1="0" x2="0" y2="1"') {
  const tag = radial ? 'radialGradient' : 'linearGradient';
  return (
    '<' +
    tag +
    ' id="' +
    name +
    '" ' +
    (radial ? '' : direction) +
    '>' +
    colors
      .map((entry, i) => {
        const [color, opacity] = entry.split('/');
        return (
          '<stop offset="' +
          i / (colors.length - 1) +
          '" stop-color="' +
          color +
          '" stop-opacity="' +
          (opacity ?? '1') +
          '"/>'
        );
      })
      .join('') +
    '</' +
    tag +
    '>'
  );
}
export function artboard(width, height, defs, content, outWidth = width, outHeight = height) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    outWidth +
    '" height="' +
    outHeight +
    '" viewBox="0 0 ' +
    width +
    ' ' +
    height +
    '" stroke-linejoin="round" stroke-linecap="round"><defs>' +
    defs +
    '</defs>' +
    content +
    '</svg>'
  );
}
