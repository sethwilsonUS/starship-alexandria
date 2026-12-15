// Shared by cue assembly in the player and the offline recording list. One
// recording can serve a place on the chart, a room entrance and a pickup.
export const prompts = {
  contains: 'Contains',
  and: 'and',
  book: 'Book fragment',
  journal: 'Journal',
  map: 'Area map',
  pad: 'Transporter pad',
  talk: 'E or Space to talk.',
  pet: 'Haven is within reach. Press E to pet him.',
  petted: 'Haven leans into your hand and purrs.',
  tag: 'Haven nips your heel and bolts. You’re it.',
  interact: 'E or Space to interact.',
  beam: 'E or Space to beam up.',
  routes: 'Arrows preview routes. Enter walks there. Escape closes the map.',
  unreachable: 'No route',
  nearby: '1 step away',
  steps: 'steps away',
  inside: 'One fragment is inside the vault.',
  waiting: 'A recovered fragment is waiting in the open vault.',
  collection: 'Collection progress',
  explored: 'Area explored',
  percent: 'percent',
};
export const bearings = ['East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest', 'North', 'Northeast'];
export const mapDetails = {
  book: 'Fragment',
  npc: 'Survivor',
  transporter: 'Return to ship',
  opened: 'Open',
  vault: 'Locked',
  journal: 'Manuscript',
  current: 'Current room',
  visited: 'Visited',
  unvisited: 'Unvisited',
};

// Rooms, survivors and locks come from the expedition as printed names.
// Generated vault and clue IDs contain the seed, so key these by label.
export function labelId(kind, name) {
  const slug = name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return 'nav.' + kind + '.' + slug;
}

// Record the whole phrase so “open” describes the object, rather than
// sounding like a command to open it. A clue alone doesn't turn the lock.
export function vaultCue(label, opened) {
  return {
    lineId: labelId(opened ? 'vault-open' : 'vault-locked', label),
    text: (opened ? 'an open ' : 'a locked ') + label.toLowerCase(),
  };
}

export const bookCount = (n) => n + (n === 1 ? ' book fragment' : ' book fragments');
export const journalCount = (n) => n + (n === 1 ? ' journal or clue' : ' journals or clues');
export const remainingText = (n) => n ? bookCount(n) + ' remaining.' : 'No book fragments left in this area.';
export const totalText = (n) => 'of ' + n + ' total.';
export const mapIntro = (title) => 'Map of ' + title + '. You are in';

// A normal statistic is one take, including percentages and the entire
// collection. Longer winding routes can exceed it on the 50 by 50 grid.
export const lastWholeNumber = 155;
export const roundNumbers = [200, 300, 400, 500, 600, 700, 800, 900, 1000, 2000];
