import { readFileSync } from 'node:fs';
import {
  bearings, bookCount, journalCount, labelId, lastWholeNumber, mapDetails, mapIntro,
  prompts, remainingText, roundNumbers, totalText, vaultCue,
} from '../../src/game/audio/navigationScript.mjs';

// Read a vault zero as "zero" even at the front of a combination. A route
// count is always a quantity, never a year or a string of individual digits.
const units = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function cardinal(n) {
  if (n < 20) return units[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? '-' + units[n % 10] : '');
  const scale = n < 1000 ? 100 : 1000;
  return cardinal(Math.floor(n / scale)) + (scale === 100 ? ' hundred' : ' thousand')
    + (n % scale ? ' ' + cardinal(n % scale) : '');
}

const roman = { I: 'one', II: 'two', III: 'three', IV: 'four', VII: 'seven', IX: 'nine', XII: 'twelve' };
function spoken(text) {
  const words = text
    .replace(/^E or Space/, 'E or space')
    .replace(/\b(Canto|Book|Chapter|Act) ([IVX]+)\b/g, (match, part, n) => roman[n] ? part + ' ' + roman[n] : match)
    .replace('1 Corinthians', 'First Corinthians')
    .replace(/\b\d+\b/g, (digits) => cardinal(Number(digits)))
    .replace('The Faerie Queene', 'The Fairy Queen')
    .replace('Redcrosse', 'Red Cross')
    .replace('Unvisited', 'UN-visited')
    .replace('Gitanjali', 'Ghee-tahn-juh-lee')
    .replace('Rowan Reyes', 'Rowan Ray-ess')
    .replace('Noman', 'No Man')
    .replace('The Drowned Quay', 'The Drowned Key')
    .replace('Dr. ', 'Doctor ')
    .replace(/ \(/g, ', ').replace(/\)/g, '');
  return /[.?!]$/.test(words) ? words : words + '.';
}

// Keep the last consonant audible on short, isolated pickups.
const holdEnding = new Set([
  'nav.ship.guide.orbits', 'nav.ship.guide.pancake', 'nav.ship.guide.cart',
  'nav.detail.unvisited', 'nav.npc.yuna', 'nav.fragment.anne-kindred', 'nav.fragment.rubaiyat-finger',
  'nav.book.dorian-gray', 'nav.book.inferno', 'nav.fragment.bible-revelation-21', 'nav.book.gitanjali',
  'nav.npc.rowan', 'nav.person.dr-rowan-reyes',
  'nav.chart.depot', 'nav.room.the-waiting-room', 'nav.room.the-ticket-office',
  'nav.room.the-computer-lab', 'nav.npc.walter', 'nav.journal.journal-library-deliveries',
  'nav.journal.journal-library-haven', 'nav.pet', 'nav.petted', 'nav.tag',
  'nav.journal.journal-depot-specials', 'nav.room.booked-solid', 'nav.journal.journal-depot-cashbox',
]);

export function navigationLines({ books, journals, npcs, sites }) {
  const lines = new Map();
  const add = (lineId, text) => {
    if (lines.has(lineId) && lines.get(lineId).text !== text) throw new Error('Ambiguous voice label ' + lineId);
    const direction = lineId === 'nav.tag' ? '[playfully] ' : '';
    const input = direction + spoken(text) + (holdEnding.has(lineId) ? ' [short pause]' : '');
    lines.set(lineId, { lineId, text, input });
  };
  const label = (kind, text) => add(labelId(kind, text), text);
  for (const [key, text] of Object.entries(prompts)) add('nav.' + key, text);
  const directory = JSON.parse(readFileSync(new URL('../../public/content/ship-directory.json', import.meta.url)));
  for (const [group, labels] of Object.entries(directory)) {
    for (const [id, text] of Object.entries(labels)) add('nav.ship.' + group + '.' + id.toLowerCase(), text);
  }
  const { guide } = JSON.parse(readFileSync(new URL('../../public/content/ship-crew.json', import.meta.url)));
  for (const [key, text] of Object.entries(guide)) add('nav.ship.guide.' + key, text);
  const items = JSON.parse(readFileSync(new URL('../../public/content/inventory.json', import.meta.url)));
  for (const [key, item] of Object.entries({ ...items.lines, ...items.supplies, ...items.charms, ...items.finds })) {
    add('nav.ship.inventory.' + key.toLowerCase(), typeof item === 'string' ? item : item.name + '. ' + item.effect);
  }
  for (const direction of [...bearings, 'Here']) label('bearing', direction);
  for (const detail of Object.values(mapDetails)) label('detail', detail);

  for (let n = 0; n <= lastWholeNumber; n++) add('nav.number.' + n, String(n));
  for (const n of roundNumbers) add('nav.number.' + n, String(n));
  // At most four loose fragments plus one vault reward, one journal and one clue.
  for (let n = 0; n <= 5; n++) add('nav.remaining.' + n, remainingText(n));
  for (let n = 1; n <= 4; n++) add('nav.books.' + n, bookCount(n));
  for (let n = 1; n <= 2; n++) add('nav.journals.' + n, journalCount(n));
  const total = books.reduce((sum, b) => sum + b.fragments.length, 0);
  add('nav.total.' + total, totalText(total));

  label('room', 'a passage');
  add('nav.chart.expedition', mapIntro('Expedition'));
  for (const site of Object.values(sites)) {
    add('nav.chart.' + site.id, mapIntro(site.title));
    for (const name of site.roomNames) label('room', name);
    if (site.vault) {
      label('vault', site.vault.label);
      for (const opened of [false, true]) {
        const cue = vaultCue(site.vault.label, opened);
        add(cue.lineId, cue.text);
      }
      label('clue', site.vault.clueLabel);
    }
  }
  for (const npc of npcs) {
    label('person', npc.name);
    add('nav.npc.' + npc.id, npc.name + ', ' + npc.role);
  }
  for (const journal of journals) add('nav.journal.' + journal.id, journal.title);
  for (const book of books) {
    add('nav.book.' + book.id, book.title);
    for (const fragment of book.fragments) add('nav.fragment.' + fragment.id, fragment.label);
  }
  return [...lines.values()];
}
