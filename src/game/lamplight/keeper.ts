import type { BookFragment } from '@/types/books';
import type { DialogueLine } from '@/types/store';
import stories from '../../../public/content/felix.json';

const felix = { id: 'felix', name: 'Felix Moss', role: 'Archive keeper' };
const asides = ['radio', 'home', 'wren', 'beacon', 'cards'] as const;
type Story = keyof typeof stories;

function line(slug: Story): DialogueLine {
  return { survivor: felix, speaker: felix.name, text: stories[slug], voiceLineId: 'npc.felix.' + slug };
}

/** A newly added title can still be read before its performance is recorded. */
export function felixNote(bookId: string): DialogueLine | undefined {
  if (!Object.hasOwn(stories, bookId) || asides.some((slug) => slug === bookId)) return;
  return line(bookId as Story);
}

/** Lead with the last work shelved, then visit the others in reverse recovery
 * order, with a personal story between rounds. Never count the same title twice. */
export function keeperDialogue(library: readonly BookFragment[], visit: number): DialogueLine[] {
  const titles = new Set(library.map((fragment) => fragment.bookId).reverse());
  const notes = Array.from(titles, felixNote).filter((note) => note !== undefined);
  if (!notes.length) return [line(asides[visit % asides.length])];
  const index = visit % (notes.length + 1);
  if (index < notes.length) return [notes[index]];
  return [line(asides[(library.length + Math.floor(visit / (notes.length + 1))) % asides.length])];
}
