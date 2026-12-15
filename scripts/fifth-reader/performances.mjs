// Re-stage the original vectors at their native 320 × 400 engraving scale.
// Only the reading copies move. No script or external reference runs in the images.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const work = 'public/fifth/reader';
mkdirSync(work, { recursive: true });
function source(title) {
  return readFileSync('public/lamplight/plates/' + title + '.svg', 'utf8');
}
function between(svg, from, to) {
  const i = svg.indexOf(from), j = svg.indexOf(to, i + 1);
  if (i < 0 || j < i) throw Error('Missing plate layer between ' + from + ' and ' + to);
  return svg.slice(i, j);
}
function timing(start, duration, values, keys) {
  const times = keys ?? values.map((_, i) => i / (values.length - 1));
  if (times.length !== values.length) throw Error('Each pose needs a cue.');
  return `begin="${start}s" dur="${duration}s" fill="freeze" keyTimes="${times.join(';')}" values="${values.join(';')}"`;
}
function turn(x, y, start, length, angles, keys) {
  return `<animateTransform attributeName="transform" type="rotate" ${timing(start, length,
    angles.map(a => [a, x, y].join(' ')), keys)}/>`;
}
function drift(start, length, offsets, keys) {
  return `<animateTransform attributeName="transform" type="translate" ${timing(start, length, offsets, keys)}/>`;
}
function fade(start, length, opacity, keys) {
  return `<animate attributeName="opacity" ${timing(start, length, opacity, keys)}/>`;
}
function layer(paths, action) {
  return '<g>' + action + paths + '</g>\n';
}
function write(id, illustration) {
  writeFileSync(work + '/' + id + '.svg', illustration);
}

const original = source('dickinson');
const feathers = between(original, '<path d="M177 175', '<path d="M211 339');
const tail = between(feathers, '<path d="M177 175', '<path d="M142 216');
const feet = between(feathers, '<path d="M142 216', '<path d="M96 150');
const breast = between(feathers, '<path d="M96 150', '<circle cx="121"');
const eye = between(feathers, '<circle cx="121"', '<path d="M98 144');
const beak = between(feathers, '<path d="M98 144', '<path d="M142 157');
const wing = between(feathers, '<path d="M142 157', '<path d="M130 181');
const flecks = feathers.slice(feathers.indexOf('<path d="M130 181'));

// Dickinson. Let the draught reach the foliage just before it touches the bird.
// Both claws keep their original grip as the bird dips from the hip joint.
const blades = between(original, '<g transform="translate(208 236)', '<path d="M177 175');
const leaves = blades.replace(/<g transform="translate\((\d+) (\d+)\)[^>]+>[\s\S]*?<\/g>/g,
  (paths, x, y) => layer(paths, turn(x, y, 0.3 + x / 800, 1.65,
    [0, 18, 11, 23, -6, 3, 0], [0, .17, .28, .44, .69, .85, 1])));
const gust = `<g opacity="0" fill="none" stroke="#e8f4d4" stroke-width="2">
  ${fade(.45, 1.02, [0, .84, .67, 0])}${drift(.45, 1.02, ['-163 -5', '282 27'])}
  <path d="M0 84H77q18 0 18-11t-15 0M-51 94H36M39 116H152M-102 201H13Q54 201 54 185q0-15-20-6"/>
</g>`;
const jaw = `<path d="M106 151L86 158Q97 163 106 156Z" stroke="#0d2234" stroke-width="2" fill="#e59b38"/>`;
const beats = [0, .12, .28, .37, .49, .58, .69, .78, 1];
const bill = layer(jaw, turn(105, 153, 2.06, 1.34, [0, -17, -9, 0, -18, 0, -22, -22, 0], beats)) +
  layer(beak, turn(105, 153, 2.06, 1.34, [0, 10, 7, 0, 12, 0, 14, 14, 0], beats));
const notes = [0,.48,.84].map((delay, i) => {
  const start = 2.06 + delay;
  return `<g opacity="0">${fade(start, .91, [0,1,.94,0])}
    ${drift(start, .91, ['85 145','73 132','65 112', '67 86'])}
    <g transform="rotate(${[8,-6,14][i]})" fill="#0d2234" stroke="#ffedaf" stroke-width="1.5">
      <path d="M2 -2V-21Q13 -16 11 -10L6 -13V-1C6 7-10 8-8 1Q-6 -4 2 -2Z"/>
    </g>
  </g>`;
}).join('');
const pose = layer(tail, turn(186, 191, .67, 2.98, [0,-17,-10,-20,7,0,-5,3,0])) +
  breast + layer(eye, fade(.84, .53, [1, 0, 0, 1], [0, .18, .8, 1])) +
  '<path d="M113 139Q120 146 129 139" fill="none" stroke="#0d2234" stroke-width="3" opacity="0">' +
  fade(.84,.53,[0,1,1,0],[0,.18,.8,1]) + '</path>' + bill +
  layer(wing, turn(148, 165, .66, 2.96, [0,-11,-6,-16,2,-5,0,-6,0], [0,.08,.14,.22,.42,.6,.69,.78,1])) + flecks;
write('dickinson', original.replace(blades, leaves).replace(feathers,
  gust + feet + layer(pose, turn(153, 222, .59, 3.18,
    [0,-3,-10,-8,-12,-1,10,8,10,7,12,10,0],
    [0,.05,.1,.15,.22,.35,.46,.55,.63,.68,.76,.85,1])) + notes));

// The Secret Garden. Keep the original gate, engraved key and flowering arch.
// Re-seat the key among clods of earth, leaving the trefoil above ground.
const garden = source('secret-garden');
const key = between(garden, '<g transform="translate(188 156)', '<g transform="translate(225 127)');
const rusty = key.replace('188 156) rotate(28) scale(1)', '163 275) rotate(60) scale(.55)')
  .replaceAll('url(#foil)', 'url(#rust)').replaceAll('#e8b863', '#d8904b').replaceAll('#133947', '#391e24');
const soil = `<defs><linearGradient id="rust" x2=".6" y2="1">
  <stop stop-color="#ffd793"/><stop offset=".3" stop-color="#dd8b4a"/>
  <stop offset=".6" stop-color="#783028"/><stop offset="1" stop-color="#cf6b31"/>
</linearGradient></defs>
<path fill="#604033" stroke="#0d2234" stroke-width="4"
  d="M25 281Q65 267 101 266Q140 264 177 241Q213 226 292 240V349H20Z"/>
<path fill="#391e24" d="M24 294Q79 264 134 273Q195 251 240 253L299 251V351H27Z"/>
<path fill="none" stroke="#b97947" stroke-width="2.5" d="M120 266L130 264M207 242q12-3 15 0M222 277l5 -2 5 2M80 280l7 -3"/>
${rusty}
<path fill="#4c2926" stroke="#0d2234" stroke-width="3" d="M6 277Q20 266 60 275L90 282L107 278L118 289L142 293L151 301L176 296L182 303Q245 284 306 289V349H26Z"/>
<path fill="none" stroke="#b97947" stroke-width="3" d="M93 284h10l7 7M128 296l6 1M175 302l5 3M193 279l4 -3 4 3M75 271l8 -5"/>
<path fill="#67b8a2" stroke="#0d2234" stroke-width="2" d="M112 284q-19 -9 -19 -30q16 4 19 30q1 -17 15 -24q-2 15 -15 24M204 295q3 -14 18 -18q-6 15 -18 18q-2 -8 -9 -10q0 7 9 10Z"/>`;
// Push off, fold the toes back, then three strokes through the arch.
// The lower wing follows the shoulder and the opposite wing shows in profile.
const launch = [0,.16,.26,.4,.54,.69,.86,1];
const stroke = [0,-94,24,-91,28,-96,25,-93,2];
const pinions = `<path fill="#754330" stroke="#0d2234" stroke-width="2.6"
   d="M157 161Q196 153 241 194L227 193L242 204L213 198L220 210Q168 206 157 161Z"/>
  <path d="M183 172L229 189M188 183L220 196M182 188L206 200" fill="none" stroke="#e89e52" stroke-width="2"/>`;
const openingWing = layer(pinions, turn(160,168,.96,1.4,[18,-12,23,-14,28,-16,28,-17,20])) +
  wing.replaceAll('#d66a31','#a95c39');
const kick = `<path d="M120 278Q134 258 157 273L158 288L179 285Q175 301 147 296Z" fill="#604033" stroke="#331e21" stroke-width="2"/>`;

const flight = `<g>${drift(.98,.48,['0 0','-17 -8','-31 -2','-34 12'])}
    ${layer(kick,turn(157,289,.98,.48,[0,-12,-17,-32]))}
  </g>
<g transform="translate(160 278)">
  <ellipse cx="-4" cy="1"  rx="56" ry="9" opacity=".6" fill="#130f22">${fade(1.06,.61,[.6,0])}</ellipse>
  <g>${drift(.63, 1.96, ['0 0','0 0','1 -17','11 -62','20 -113','25 -170','34 -226','61 -334'],launch)}
    <g transform="scale(-.71 .71)">
      <g>${turn(0,-45,.63,1.96,[0,-7,10,28,32,28,18,10],launch)}
        <g transform="translate(-155 -246)">
          ${layer(wing.replaceAll('#d66a31','#75372b'), turn(155,166,.99,1.49,stroke.map(a=>a*.71)))}
          ${layer(tail,turn(184,193,.89,1.4,[0,-6,15,8,20,13,16]))}
          ${layer(feet,turn(156,217,.88,.47,[0,-2,-37,-50]))}
          ${breast.replaceAll('#b95c32','#9e4c2b').replaceAll('#f6bd69','#f36938').replaceAll('#ffedaf','#ffa257')}
          ${eye + beak + flecks}
          ${layer(openingWing,turn(151,166,.92,1.49,stroke))}
        </g>
      </g>
    </g>
  </g>
</g>`;
const buried = between(garden, '<g transform="translate(188 156)', '</g>\n<path d="M39 340V160');
write('secret-garden', garden.replace(buried, soil + flight));

// A backwater. Move the contact shadow with the hull. Detached chevrons
// spread from the stern and drift on after it has passed under the leaves.
const river = source('willows');
const branches = between(river, '<g transform="translate(70 61)', '<g transform="translate(152 274)');
const punt = between(river, '<g transform="translate(152 274)', '<g transform="translate(102 321)');
const oar = between(punt,'<g transform="translate(10 -7)', '</g>\n</g>');
const moving = punt.replace(oar + '</g>', layer(oar + '</g>',turn(10,-7, .65,2.12,[0,-8,-4,-4,-1,0,0])));
const stream = Array.from({length:5}, (_,i) => {
  const at = 1.66 + i * .33;
  return `<g opacity="0">${fade(at, 1.76, [0,.94,.72,0])}
    ${drift(at, 1.76, [(65+i*48)+' 262',(87+i*48)+' 256'])}
    <path fill="none" stroke="#9be4cf" stroke-width="3">
      <animate attributeName="d" ${timing(at,1.76,[
        'M0 -2Q-8 -3 -14 -3M0 1Q-6 3 -12 4',
        'M0 -8Q-20 -5 -43 -17M0 7Q-15 6 -37 20',
        'M0 -20Q-29 -16 -64 -31M0 22Q-21 19 -57 41'])}/>
    </path>
  </g>`;
}).join('');
const glide = `<g>
  ${drift(0,3.56,['-253 8','-137 5','0 0','127 -1','251 -6'], [0,.255,.53,.77,1])}
  ${layer(moving, turn(160,245,.2,3.44,[0,1.7,-1,0,1.3,-1,1,0]))}
</g>`;
write('willows', river.replace(branches + punt, stream + glide + branches));
