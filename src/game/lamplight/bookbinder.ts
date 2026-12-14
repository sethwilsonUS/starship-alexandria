import type { BookFragment } from '@/types/books';
import type { DialogueLine } from '@/types/store';
import lines from '../../../public/content/bookbinder.json';
import { shipView } from './ship';

const kit = { id: 'kit', name: 'Kit Finch', role: 'Ship’s bookbinder' };
type Story = keyof typeof lines;

// A haul from 19 to 23 pages still earns the full-shelf joke.
// An exact milestone works after reloading too.
function greeting(count: number, total: number, newlyReceived: number): Story | undefined {
  if (total > 0 && count >= total) return 'knot';
  if (!count) return 'ladder';
  if (count <= 6) return count <= 3 || count === newlyReceived ? 'kettle' : 'stitch';
  const now = shipView(count);
  const before = shipView(count - Math.max(1, newlyReceived));
  if (now.dome && !before.dome) return 'dome';
  if (now.bridge && !before.bridge) return 'bridge';
  if (now.starboard && !before.starboard) return 'corner';
  if (now.port && !before.port) return 'shelf';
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
): DialogueLine[] {
  const count = library.length;
  const first = greeting(count, total, newlyReceived);
  const stories: Story[] = ['april', 'list', 'thimble'];
  const deck = shipView(count);
  if (count > 0 && first !== 'stitch') stories.push('stitch');
  if (deck.manuscript && first !== 'glass') stories.push('glass');
  if (deck.bridge && first !== 'bridge') stories.push('bridge');
  if (deck.dome && first !== 'dome') stories.push('dome');
  const offset = Math.floor(count / 3) + visit - (first ? 1 : 0);
  const id = first && visit === 0 ? first : stories[offset % stories.length];
  return [{ survivor: kit, speaker: kit.name, text: lines[id], voiceLineId: 'npc.kit.' + id }];
}
