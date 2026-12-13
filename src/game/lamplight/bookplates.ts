// Unillustrated titles in later catalogs use the ship's emblem.
const illustrated = new Set([
  'dickinson',
  'tempest',
  'inferno',
  'frankenstein',
  'canterbury',
  'bible-kjv',
  'paradise-lost',
  'vindication',
  'douglass-narrative',
  'faerie-queene',
]);

export function bookplate(bookId?: string) {
  return bookId && illustrated.has(bookId) ? `/lamplight/plates/${bookId}.svg` : '/lamplight/emblem.svg';
}
