// A large illuminated transit cover for the journey from pad to shelf.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const corners = [];
const horizon = [];
for (const a of [0, 90, 180, 270]) {
  const horizontal = a % 180 === 0;
  const side = a >= 180 ? -1 : 1;
  corners.push(`<g transform="translate(${horizontal ? (a === 0 ? 28 : 136) : a === 90 ? 136 : 28} ${side > 0 ? 22 : 164}) rotate(${a})">
    <path d="M-3-3H27L17 3H3V17L-3 27Z" fill="url(#brass)"/>
    <path d="M3 5L17 5L5 17Z" fill="none" stroke="#d79a48" stroke-width="1.5"/>
    <path d="M8 11L11 8L14 11L11 14Z" fill="#ffe9a0"/>
  </g>`);
}
for (let i = 0; i < 32; i++) {
  horizon.push(
    `<path transform="rotate(${i * 11.25} 82 93)" d="M82 49 V${i % 4 === 0 ? 57 : 53}" stroke="#ffc96a" stroke-width="${i % 4 === 0 ? 2.8 : 1.45}"/>`,
  );
}
// Lit edge, centre and shaded corner in the order used by deck.py's place_book.
const leathers = [
  ['#cb5942', '#97362c', '#441f2b'],
  ['#28b6a3', '#146474', '#0d2947'],
  ['#a75b76', '#5d3047', '#351f37'],
  ['#c9974a', '#8a5a29', '#472f20'],
  ['#438abb', '#20557a', '#142947'],
  ['#50b7ac', '#287070', '#143642'],
];
const covers = await Promise.all(leathers.map(async ([edge, hide, shadow], i) => {
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="328" height="424" viewBox="0 0 164 212">
  <defs>
    <linearGradient id="brass" x1="0" y1="0" x2="0.48" y2="1">
      <stop stop-color="#fff4af"/><stop offset=".29" stop-color="#d3832c"/><stop offset=".52" stop-color="#ffec9c"/>
      <stop offset=".82" stop-color="#db8933"/><stop offset="1" stop-color="#ffe48b"/>
    </linearGradient>
    <linearGradient id="hide" x1=".1" y1="0" x2=".9" y2="1">
      <stop stop-color="${edge}"/><stop offset=".47" stop-color="${hide}"/><stop offset="1" stop-color="${shadow}"/>
    </linearGradient>
    <linearGradient id="spine"><stop stop-color="#122237"/><stop offset=".45" stop-color="${hide}"/><stop offset="1" stop-color="${shadow}"/></linearGradient>
    <linearGradient id="leaf"><stop stop-color="#f3be59"/><stop offset=".3" stop-color="#fff2b9"/><stop offset=".82" stop-color="#ffe5a2"/><stop offset="1" stop-color="#bc6b34"/></linearGradient>
  </defs>
  <path d="M6 23Q6 11 21 12H145Q151 12 151 22V165L157 184Q157 191 150 191H22Q6 191 6 176Z" fill="#0a1c32" stroke="#ffcd6e" stroke-width="2.5"/>
  <path d="M16 167H145L149 185H20Q10 183 16 167Z" fill="url(#leaf)"/>
  <path d="M30 180H141M19 177H122M39 183H106" stroke="#9c562e" stroke-width="1.1"/>
  <path d="M106 175H119L121 209L114 201L106 209Z" fill="#d94d32" stroke="#732734" stroke-width="1"/>
  <path d="M6 23Q6 8 19 8H143Q149 8 149 15V172H18Q10 172 6 178Z" fill="url(#hide)" stroke="#092338" stroke-width="4"/>
  <path d="M23 10Q8 8 8 23V173L23 170Z" fill="url(#spine)"/>
  <path d="M24 9V172M9 32Q14 27 23 28M9 38Q14 33 23 34M9 152Q14 147 23 148M9 146Q14 141 23 142" fill="none" stroke="url(#brass)" stroke-width="3"/>
  <rect x="31" y="21" width="105" height="142" rx="3" fill="none" stroke="url(#brass)" stroke-width="2.7"/>
  <rect x="35" y="25" width="97" height="134" fill="none" stroke="#e2ad63"/>
  ${corners.join('')}
  <circle cx="82" cy="93" r="44" fill="#0b364b" stroke="url(#brass)" stroke-width="3"/>
  ${horizon.join('')}
  <circle cx="82" cy="93" r="34" stroke="#e9ae56" stroke-width="1.8" fill="none"/>
  <path d="M82 41Q88 87 123 93Q88 99 82 145Q76 99 41 93Q76 87 82 41Z" fill="url(#brass)"/>
  <path d="M82 68L101 93L82 118L63 93Z" fill="#0e4653" stroke="#ffdf6f" stroke-width="2"/>
  <path d="M82 78L94 93L82 108L70 93Z" fill="#85f1dc"/>
  <path d="M82 78L94 93H70Z" fill="#ffffcc"/>
</svg>`;
  const input = await sharp(Buffer.from(markup)).resize(98, 126, { fit: 'fill' }).png().toBuffer();
  return { input, top: 0, left: i * 98 };
}));
const output = fileURLToPath(new URL('../../public/lamplight/ship/binding.png', import.meta.url));
await sharp({ create: { width: 98 * covers.length, height: 126, channels: 4, background: '#0000' } })
  .composite(covers)
  .png()
  .toFile(output);
