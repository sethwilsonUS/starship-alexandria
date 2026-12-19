import items from '../../../public/content/inventory.json';
import type { Inventory } from '../inventory';
import type { NavigationLine } from './navigationNarration';
import { lastWholeNumber } from './navigationScript.mjs';

const script = { ...items.lines, ...items.supplies, ...items.charms, ...items.finds };

/** A single playback request, with no roll call of empty slots. */
export function inventoryAnnouncement({ pack, equipped, thimble }: Inventory): NavigationLine {
  const words: string[] = [];
  const voiceLineId: string[] = [];
  function say(key: keyof typeof script) {
    const line = script[key];
    words.push(typeof line === 'string' ? line : line.name + '. ' + line.effect);
    voiceLineId.push('nav.ship.inventory.' + key.toLowerCase());
  }
  function count(n: number) {
    words.push(String(n));
    // A future stack larger than the recorded collection counts still has a reading.
    const numbers = n <= lastWholeNumber ? [String(n)] : [...String(n)];
    voiceLineId.push(...numbers.map((part) => 'nav.number.' + part));
  }

  say('intro');
  const occupied = pack.filter(Boolean).length;
  if (!occupied) say('emptyPack');
  else {
    count(occupied);
    say('pack');
    pack.forEach((slot, index) => {
      if (!slot) return;
      say('slot');
      count(index + 1);
      say(slot.id);
      say('quantity');
      count(slot.quantity);
    });
  }
  if (equipped.charm) {
    say('charm');
    say(equipped.charm);
  } else say('emptyGear');
  if (thimble === 'found' || thimble === 'identified') {
    say('finds');
    say(thimble);
  } else say('emptyFinds');
  return { text: words.join(' '), voiceLineId };
}
