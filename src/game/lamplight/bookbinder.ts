import { crewLine } from './shipCrew';
import type { Inventory } from '../inventory';
import type { BookFragment } from '@/types/books';
import type { DialogueLine } from '@/types/store';
import lines from '../../../public/content/bookbinder.json';
import { shipView, type ShipDeck } from './ship';

const kit = { id: 'kit', name: 'Kit Finch', role: 'Ship’s bookbinder' };
type Story = keyof typeof lines;

// A haul from 19 to 23 pages still earns the full-shelf joke.
// An exact milestone works after reloading too.
function greeting(count: number, total: number, newlyReceived: number, room: ShipDeck['room']): Story | undefined {
  if (total > 0 && count >= total) return 'knot';
  if (!count) return 'ladder';
  if (count <= 6) return count <= 3 || count === newlyReceived ? 'kettle' : 'stitch';
  const now = shipView(count);
  const before = shipView(count - Math.max(1, newlyReceived));
  if (now.dome && !before.dome) return 'dome';
  if (room === 'rose' && now.room === 'rose' && before.room !== 'rose') return 'blue';
  if (now.bridge && !before.bridge) return 'bridge';
  if (now.starboard && !before.starboard) return 'corner';
  if (now.port && !before.port) return 'shelf';
  if (room === 'garden' && now.room === 'garden' && before.room === 'hearth') return 'seed';
  if (now.manuscript && !before.manuscript) return 'glass';
}

/** The greeting changes with the archive. Between milestones, shift the
 * starting story after each haul so Kit has fresh news on the next trip.
 * The visit counter is local to the current stay aboard. */
export function bookbinderDialogue(
  library: readonly BookFragment[],
  total: number,
  visit: number,
  newlyReceived = 0,
  room: ShipDeck['room'] = shipView(library.length).room,
  find: Inventory['thimble'] = 'unseen',
): DialogueLine[] {
  const count = library.length;
  const first = greeting(count, total, newlyReceived, room);
  const stories: (Story | 'tap' | 'seal')[] = ['april', 'list'];
  if (find === 'unseen') stories.push('thimble');
  if (find === 'returned') {
    stories.unshift('tap');
    if (library.some(({ id }) => id === 'treasure-island-map')) stories.splice(1, 0, 'seal');
  }
  const deck = shipView(count);
  if (count > 0 && first !== 'stitch') stories.push('stitch');
  if (deck.manuscript && first !== 'glass') stories.push('glass');
  if (deck.bridge && first !== 'bridge') stories.push('bridge');
  if (deck.dome && first !== 'dome') stories.push('dome');
  // Point only to details actually visible on this visit. A failed
  // download can temporarily leave the previous gallery on screen.
  if (room === 'garden' && first !== 'seed') stories.push('seed');
  if (room === 'rose' && first !== 'blue') stories.push('blue');
  const offset = (find === 'returned' ? 0 : Math.floor(count / 3)) + visit - (first ? 1 : 0);
  const id = first && visit === 0 ? first : stories[offset % stories.length];
  if (id === 'tap' || id === 'seal') return [crewLine('kit', id)];
  return [{ survivor: kit, speaker: kit.name, text: lines[id], voiceLineId: 'npc.kit.' + id }];
}
