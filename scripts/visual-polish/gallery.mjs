// Run from the worktree root after both matching walks and local film exports.
// The review is a standalone local document. No game server or CDN is needed.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';
import assert from 'node:assert/strict';
const root = 'artifacts/polish/';
const sites = parse(readFileSync('public/content/sites.yaml', 'utf8'));
const groups = [];
let group;
const sides = ['before', 'after'];
function section(label) {
  group = { label, items: [] };
  groups.push(group);
}
function add(file, title, meta, scene, before, after) {
  group.items.push({ file, title, meta, scene, before, after });
}
function pair(file, original, revised) {
  for (const [index, side] of sides.entries()) {
    const dir = root + side + '/';
    mkdirSync(dir, { recursive: true });
    const source = index ? revised : original;
    if (existsSync(source)) copyFileSync(source, dir + file);
    else assert.ok(existsSync(dir + file), 'Missing comparison source ' + source);
  }
}
function contact(file, title, meta, scene, before, after) {
  pair(file, ...sides.map((s) => '.scratch/contact/' + s + '/' + file));
  add(file, title, meta, scene, before, after);
}
function film(file, title, meta, scene, before, after) {
  const take = file + '.jpg';
  pair(take, '.scratch/baseline/original/.scratch/uhd/' + take, '.scratch/uhd/' + take);
  add(take, title, meta, scene, before, after);
}
const cart = 'East Branch · theme-library · returns cart';
const pose =
  'A teal hood bends toward a gray tabby perched on a blue book cart. A gold lantern hangs on the left and a pink heart floats above Haven.';
const boots = 'The right boot and cyan oval meet the cart. Bright paper catches the lantern light.';
const stance =
  'Both boots stay inside a complete cyan oval on clear floorboards. The glove passes behind the near ear. A small shadow holds the paws to the book.';
section('Haven · the returns cart');
for (const [i, t, detail] of [
  [499, 'Behind the ear', 'Haven closes his eyes under the Archivist’s outstretched hand.'],
  [
    135,
    'Waiting among the books',
    'Haven sits upright facing us, with both front paws on the top book. The Archivist waits below and to his left.',
  ],
  [440, 'The first stroke', 'The glove comes down over the forehead as the little heart appears.'],
  [550, 'The slow lean', 'Haven tilts into the glove, eyes shut and tail curled up on the right.'],
]) {
  film(
    'haven-' + i,
    t,
    cart + ' · 4K camera · frame ' + i,
    detail,
    i === 135
      ? 'Soft, overlapping covers nearly merge with the paws. A pale sheet cuts into the silhouette.'
      : boots,
    i === 135
      ? 'The green and red bindings, gilt spines, page blocks and wheel rims read separately. The paws rest on a level book.'
      : stance,
  );
}
contact(
  'cart.mp4',
  'Watch the entire gesture',
  cart + ' · Standard · 30 fps',
  'The camera moves toward the pair for two strokes, holds for the lean, then pulls back to the library floor.',
  boots,
  stance,
);
contact(
  'interrupt.mp4',
  'Walk away mid-stroke',
  cart + ' · Standard · 30 fps',
  'The Archivist steps left while the camera is close to Haven.',
  'The view jumps from 1.84× to 1× in a single frame.',
  'The step starts immediately. The camera eases back during the next 240 milliseconds.',
);
for (const [name, title, mode] of [
  ['standard-ready', 'At play size', '1×'],
  ['standard-stroke', 'At petting distance', '1.84×'],
  ['reduced-stroke', 'Reduced motion', '1×'],
  ['canvas-stroke', 'Canvas fallback', '1.84×'],
]) {
  const waiting = name.endsWith('ready');
  contact(
    name + '.jpg',
    title,
    cart + ' · ' + mode,
    waiting
      ? 'The pair stand just left of the transporter, between the green terminal and the round pad.'
      : pose,
    waiting ? 'A white cluster of sheets crowds the lantern.' : boots,
    waiting
      ? 'A ribbon of bare wood separates the terminal, lantern and cart. The sheets are further up the room.'
      : stance,
  );
}
contact(
  'floor-same.jpg',
  'Sharing a floor tile',
  'East Branch · theme-library · reduced motion',
  'Haven and the Archivist share a tile to the right of the glowing pad.',
  'The pose overlaps the very small patch of floor beside the boots.',
  'Haven leans toward the hand from beside the boots. The locator remains on the floor.',
);
film(
  'tag-138',
  'Tag in the aisle',
  'East Branch · zoomies-439 · 4K camera · frame 138',
  'Haven darts in from the right to tag a heel. A green screen glows above them.',
  'The fine detail on the terminal and book cart softens at this camera distance.',
  'The screen frame, bindings and the edge of the rug stay distinct. There is clear timber under the heel.',
);
section('Lighting · people and places');
const looks = {
  scriptorium: [
    'Warm candle, cool stone',
    'Eli and the Archivist face each other on a strip of stone beneath a writing desk.',
    'The lantern warms Eli’s face and leaves a cool edge on the hood.',
  ],
  cathedral: [
    'Through the stained glass',
    'Imani stands beside the Archivist on a purple runner beneath colored shafts of light.',
    'Violet window light crosses the hood while the lantern warms their meeting point.',
  ],
  university: [
    'The professor’s office',
    'Dr. Reyes faces the Archivist between a tall window and a patch of bare wall.',
    'The amber floor and the bright window cast different colors across the two coats.',
  ],
  gardens: [
    'A shaft of garden light',
    'Theo and the Archivist stand on grass below a dirt path, with a small brown chest nearby.',
    'The cooler light on top and green reflected light on the boots meet the warm lantern.',
  ],
  harbor: [
    'The keeper on the quay',
    'The Archivist stands just behind Nell at the water’s edge. The brass globe is on the right.',
    'The paper near the feet has moved. The hat still overlaps a little of the locator, with both faces visible.',
  ],
  theatre: [
    'Stage light',
    'Beatrice and the Archivist meet on the red stage between two strips of gold trim.',
    'The warm stage light catches both costumes. The eyes and pale ink outlines stay legible.',
  ],
  observatory: [
    'Ice and lamplight',
    'Dr. Park stands left of the Archivist on blue stone lit by snow and glass.',
    'Cool cyan edges separate the hood from its amber center. The lantern lights both figures.',
  ],
  caravan: [
    'Market sunlight',
    'Samir and the Archivist stand above a striped stall between bright candles and patterned tiles.',
    'Gold light falls across their hoods. Dark seams and eyes are still distinct in the brightest part of the market.',
  ],
  school: [
    'Light from the classroom',
    'Dot and the Archivist stand on a checkerboard floor near the left wall.',
    'A narrow patch of sunlight warms both faces while the lower edges pick up cooler tile light.',
  ],
  library: [
    'The volunteer and the reader',
    'Walter and the Archivist face each other below a round transporter in the wood-paneled library.',
    'A warm wash crosses Walter’s jacket. The rim on the hood and the lantern still have distinct edges.',
  ],
  rec: [
    'At the pool edge',
    'Denise stands beside the Archivist where the blue mosaic meets the pale deck.',
    'Turquoise pool light reaches the boots. The lantern side of the figures stays warm.',
  ],
  depot: [
    'By the railway tracks',
    'Pearl and the Archivist meet at the left edge of a long blue waiting hall.',
    'Cool station light falls on their upper edges. Warm reflected light joins their faces.',
  ],
};
for (const [id, [title, scene, after]] of Object.entries(looks))
  add(
    id + '-approach.jpg',
    title,
    sites[id].title + ' · theme-' + id + ' · Standard',
    scene,
    'The local light is concentrated along the outline. The middle of the costumes keeps much of its painted color.',
    after,
  );
section('Ship · life on deck');
for (const pages of [0, 105]) {
  const meta = 'Deck · ' + pages + ' pages · ' + (pages ? 'Ultra' : 'Standard');
  const prior = 'The hood covers much of Kit’s face on the back edge of the rug.';
  const now = 'The walking line bends around the desk. Kit’s face stays visible just above the hood.';
  add(
    'deck' + pages + '-behind.jpg',
    pages ? 'Kit at the rose window' : 'Passing Kit at sunrise',
    meta,
    'The Archivist crosses in front of the bookbinder, to the left of the central shelves.',
    prior,
    now,
  );
  add(
    'deck' + pages + '-crew.mp4',
    pages ? 'The night walk' : 'The morning walk',
    meta + ' · 30 fps',
    'The Archivist walks back toward the shelves, turns left past Kit, then turns toward the desk.',
    prior,
    now,
  );
}
for (const pages of [0, 3, 6, 9, 12, 15, 18, 21, 42, 45, 48, 51, 108, 111, 114, 105]) {
  const room = pages >= 105 ? 'Rose window' : pages >= 42 ? 'Orrery' : pages >= 12 ? 'Garden' : 'Hearth';
  const phase = ['sunrise', 'day', 'sunset', 'night'][(pages / 3) % 4];
  add(
    'deck' + pages + '-deck.jpg',
    room + ' · ' + phase,
    'Deck · ' + pages + ' pages · ' + (pages === 105 ? 'Ultra' : 'Standard'),
    'A hooded Archivist stands in the center of the rug between the open book and the round transporter. The crew stand at either end of the shelves.',
    'Thin edge light traces the characters.',
    'The sky at ' +
      phase +
      ' shades the crew and the Archivist across their costumes. The book and transporter remain the brightest guides.',
  );
}
const details = {
  scriptorium: [
    'polish-1',
    'jam',
    'A writing desk and a bookcase sit side by side above the player.',
    'The edges fuse near the desktop.',
    'A narrow gap separates the desk from its neighbor.',
  ],
  cathedral: [
    'polish-1',
    'choir',
    'An annotated hymnal and key float above the hood on a long purple carpet.',
    'Two loose pages compete with the hood.',
    'Clear carpet separates the key from the lantern.',
  ],
  university: [
    'polish-4',
    'proofs',
    'The professor stands just below the Archivist on a green rug.',
    'Small sheets interfere with the lamp and the professor.',
    'The light falls on a worn tile. The hairline crack remains.',
  ],
  gardens: [
    'polish-23',
    'arbor',
    'Theo stands just in front of the player, between the path and the pond.',
    'The wide straw hat overlaps the bottom of the ring.',
    'The faces and lamp are readable. The brim still covers part of the locator in this direction.',
  ],
  harbor: [
    'polish-1',
    'harbor',
    'A ferryman stands above the player beside a coil of rope at the edge of the dock.',
    'Cool water and a warm beacon flank the two figures.',
    'The rope stays in place and the lantern is clear of the pier edge.',
  ],
  theatre: [
    'polish-15',
    'opera',
    'A fragment hangs above the player among red seats and musical scores.',
    'Loose sheets touch the locator.',
    'The closest scraps are clear of the ring. The sheets beside the stand stay in place.',
  ],
  observatory: [
    'winter',
    'chart',
    'The Archivist faces left between a telescope case and the transporter.',
    'The corner of a chart meets the lamp.',
    'The chart sits further out on the ice. The lamp has its own outline.',
  ],
  caravan: [
    'winter',
    'vellum',
    'A page hangs above the Archivist beside a small open book box.',
    'Vellum crowds the box.',
    'The box has room and the checked tile pattern is intact.',
  ],
  school: [
    'polish-13',
    'school',
    'A paper plane lies on pale tile near Dot and the lantern.',
    'The paper distracts from the custodian.',
    'The plane sits to the side of the lamp. A staggered desk remains below.',
  ],
  library: [
    'meridian',
    'radio',
    'Walter carries a box beside a green terminal with a red chair at the bottom of the view.',
    'Paper lies across the approach.',
    'The middle of the approach is clear while the room keeps its cracks and papers.',
  ],
  rec: [
    'meridian',
    'pool',
    'The instructor and the player meet near dark lockers, on warm, worn tile.',
    'Most of the small overlap is hidden beneath the player.',
    'The wet marks are still there. The lamp lights the instructor’s face.',
  ],
  depot: [
    'polish-0',
    'magazine',
    'A low rack of magazines stands next to a reading desk under the station lights.',
    'The two pieces of furniture appear joined.',
    'A gap separates the magazine rack and desk. Their board edges are visible.',
  ],
};
for (const [id, [seed, key, scene, before, after]] of Object.entries(details)) {
  section(sites[id].title);
  const detail = key + '-view.png';
  pair(detail, '.scratch/dressing/original/' + detail, '.scratch/dressing/final/' + detail);
  add(detail, 'At close range', seed + ' · diagnostic camera · 3×', scene, before, after);
  if (id === 'library') {
    pair('desk.mp4', '.scratch/dressing/original/desk.mp4', '.scratch/dressing/final/desk.mp4');
    add(
      'desk.mp4',
      'Behind the green terminal',
      'theme-library · 40 fps · still holds at both ends',
      'The Archivist walks past the desk. The screen crosses in front of the boots.',
      'The terminal flashes bright and goes dark as its layer changes.',
      'The glow stays with the screen through the crossing.',
    );
  }
  for (const suffix of ['', '-b']) {
    const name = id + suffix;
    const [a, b] = sides.map((side) => JSON.parse(readFileSync(root + side + '/' + name + '.json', 'utf8')));
    for (const k of ['seed', 'world', 'plan', 'target', 'dialog'])
      assert.deepEqual(a[k], b[k], name + ' ' + k);
    const meta = b.seed + ' · ' + b.mode[0].toUpperCase() + b.mode.slice(1);
    const target = b.frames.approach.prompt.replace(/^E(Talk to |Read book fragment: )/, '');
    const action = b.plan.path
      .slice(-6)
      .map((s) => s.key)
      .map(
        (k) =>
          ({
            w: 'north',
            a: 'west',
            s: 'south',
            d: 'east',
            ArrowUp: 'north',
            ArrowDown: 'south',
            ArrowLeft: 'west',
            ArrowRight: 'east',
          })[k] || k,
      )
      .join(', ');
    const ord = suffix ? 'Second route' : 'First route';
    const light = 'The lantern and the thin outline carry most of the light.';
    const change =
      'The hood takes on the room color as the player moves. The dark contact shadow stays close to the feet.';
    add(
      name + '-walk.mp4',
      ord + ' · passing furniture',
      meta + ' · 30 fps',
      'The Archivist walks ' +
        action +
        ' and stops near the furniture. Watch the locator and the front edge of the nearest piece.',
      light,
      change,
    );
    for (const frame of ['crowd', 'approach', 'interact', 'arrival']) {
      assert.deepEqual(a.frames[frame], b.frames[frame], name + ' ' + frame);
      const { x, y } = b.frames[frame].at;
      const [t, s, old, newer] = {
        arrival: [
          'Arrival',
          'The Archivist stands on the round transporter, with a blue center and concentric brass rings.',
          light,
          'Cyan light reaches the costume above the pad. The fog keeps unexplored rooms dark.',
        ],
        crowd: [
          'In the foreground',
          'The Archivist stops at the crowded end of the path. The nearest object may cover the front of the locator.',
          light,
          change,
        ],
        approach: [
          suffix ? 'Before reading' : 'Before talking',
          suffix ? 'The player reaches a page of ' + target + '.' : looks[id][1],
          light,
          suffix ? 'The prompt is kept separate from the page.' : looks[id][2],
        ],
        interact: [
          suffix ? 'Reading' : 'Conversation',
          'The interaction panel opens for ' + target + '.',
          'The original text and controls are visible.',
          'The same text and controls open from the same square. The lighting change stays within the scene.',
        ],
      }[frame];
      add(name + '-' + frame + '.jpg', ord + ' · ' + t, meta + ' · tile ' + x + ', ' + y, s, old, newer);
    }
  }
}
section('Film · the finished edit');
for (const [t, title, scene, early, later] of [
  [
    '55',
    '55 seconds · on the cart',
    'Haven waits on the books as the Archivist holds up the lantern.',
    'The cart has soft wheels and a pale cluster crowds the lantern.',
    'The close-up holds separate page edges and a clear pair of paws.',
  ],
  [
    '59',
    '59 seconds · space under the boots',
    'The camera moves closer to Haven, his nose above the two books.',
    'The lower cyan arc goes beyond the picture edge during the long hold.',
    'The camera settles a little lower and wider. Both ear tips and the complete oval stay in the picture.',
  ],
  ['74', '74 seconds · the pet', pose, boots, stance],
  [
    'deck',
    'From the deck to departure',
    'The crew wait beneath the observation window as the Archivist approaches the lit pad.',
    'The costumes keep flat centers as the deck brightens.',
    'The window and deck lamps shade the crew and hood.',
  ],
  [
    'transport',
    'Beam down',
    'The orbital beam gives way to the Archivist materializing under a stone arch.',
    'The figure settles with little reflected light.',
    'The costume picks up light from the landing pad as the beam fades.',
  ],
  [
    'water',
    'Along the quay',
    'A book carrier walks across timber above deep blue water.',
    'The water ends in dark steps at the edge of sight.',
    'A softer boundary fades over the water. Hidden areas stay hidden.',
  ],
  [
    'chase',
    'The heel tap and leap',
    'Haven taps a heel, darts past a green screen and bounds up onto the books.',
    'Floor marks, soft bindings and small light spots crowd the run.',
    'The outline stays easy to follow from the floor to the top book.',
  ],
  [
    'blink',
    'The slow blink',
    'Haven rests on the top book and closes his eyes.',
    'The lower edge of the cyan oval falls outside the frame as the camera moves in.',
    'The bindings stay in focus. The framing keeps the ears and the entire ring in view.',
  ],
  [
    'nuzzle',
    'The return to Haven',
    'The edit cuts from a printer back to the library. The glove lowers and the heart rises.',
    boots,
    stance,
  ],
  [
    'vault',
    'The four tags',
    'A locked chest, a tally on indigo thread, and a chest opening on a tiled floor.',
    'The character keeps a flat center against the patterned floor.',
    'The light crosses the hood and boots. The tally and the latch are unchanged.',
  ],
  [
    'recovery',
    'The last page',
    'A page rises above the Archivist before the return to the pad.',
    'The hood stays bright and the lamp is close to the outline.',
    'The grass and light on the path influence the hood and boots.',
  ],
]) {
  const still = Number.isFinite(+t);
  add(
    'film-' + t + (still ? '.png' : '.mp4'),
    title,
    still ? 'Described master · full 4K frame' : 'Described edit · silent 720p excerpt · 30 fps',
    scene,
    early,
    later,
  );
}
const filmGroup = groups.pop();
groups.splice(1, 0, filmGroup);
if (!process.env.PREVIEW)
  for (const { items } of groups)
    for (const { file } of items)
      for (const side of sides) assert.ok(existsSync(root + side + '/' + file), side + '/' + file);
const template = readFileSync('scripts/visual-polish/review.html', 'utf8');
writeFileSync(
  root + 'Review.html',
  template.replace(/['"]REVIEW_ITEMS['"]/, JSON.stringify(groups).replaceAll('<', '\\u003c')),
);
console.log(groups.length + ' chapters, ' + groups.flatMap((g) => g.items).length + ' matched pairs.');
