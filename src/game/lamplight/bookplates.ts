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
  'pride-prejudice',
  'jane-eyre',
  'moby-dick',
  'alice',
  'treasure-island',
  'odyssey',
  'time-machine',
  'midsummer',
  'little-women',
  'anne',
  'gitanjali',
  'souls',
  'wallpaper',
  'arabian-nights',
  'oz',
  'willows',
  'meditations',
  'holmes',
  'secret-garden',
  'rubaiyat',
  'tao',
  'dorian-gray',
]);

export function bookplate(bookId?: string) {
  return bookId && illustrated.has(bookId) ? `/lamplight/plates/${bookId}.svg` : '/lamplight/emblem.svg';
}
