import { names } from '../../../public/content/ship-directory.json';
import type { ShipRoomId } from './shipStops';
import type { DialogueLine } from '@/types/store';
import type { Inventory } from '../inventory';
import script from '../../../public/content/ship-crew.json';
import items from '../../../public/content/inventory.json';

const people = {
  nessa: { id: 'nessa', name: 'Nessa Pike', role: 'Ship’s cook' },
  otis: { id: 'otis', name: 'Otis Hale', role: 'Ship’s armorer' },
  red: { id: 'red', name: 'Red', role: 'Maintenance robot' },
  kit: { id: 'kit', name: 'Kit Finch', role: 'Ship’s bookbinder' },
  venn: { id: 'venn', name: 'Captain Venn', role: 'Captain of Alexandria' },
};

type Actor = keyof typeof people;
export function crewLine<A extends Actor>(id: A, key: keyof typeof script[A] & string): DialogueLine {
  const survivor = people[id];
  return { survivor, speaker: survivor.name, text: String(script[id][key]), voiceLineId: 'npc.' + id + '.' + key };
}

export function guide(key: keyof typeof script.guide) {
  return { text: script.guide[key], voiceLineId: 'nav.ship.guide.' + key };
}

export function roomDetail(room: ShipRoomId, find?: Inventory['thimble']) {
  if (room === 'passage' && find === 'unseen') return guide('tick');
  if (room === 'archive' && find === 'returned') return guide('stitch');
}

export function itemLine(id: keyof typeof items.charms | keyof typeof items.supplies | keyof typeof items.finds) {
  const item = { ...items.supplies, ...items.charms, ...items.finds }[id];
  return { text: item.name + '. ' + item.effect, voiceLineId: 'nav.ship.inventory.' + id };
}

export function talk(id: Exclude<Actor, 'kit'>, visit: number, count: number, find: Inventory['thimble']) {
  switch (id) {
    case 'nessa': return crewLine('nessa', (['clock', 'stars', 'receipt'] as const)[visit % 3]);
    case 'otis': return crewLine('otis', (['gauntlets', 'felt', 'spring'] as const)[visit % 3]);
    case 'red': {
      const topics = find === 'unseen' ? ['tick', 'grille', 'vent'] as const : ['grille', 'vent'] as const;
      return crewLine('red', topics[visit % topics.length]);
    }
    case 'venn': return crewLine('venn', visit === 0
      ? (count >= 155 ? 'welcome-full' : 'welcome')
      : visit % 2 ? 'star' : 'blanket');
  }
}

const entries = [
  { count: 155, title: names['log-full'], key: 'log-full' },
  { count: 105, title: names['log-rose'], key: 'log-rose' },
  { count: 21, title: names['log-shelf'], key: 'log-shelf' },
  { count: 1, title: names['log-first'], key: 'log-first' },
  { count: 0, title: names['log-empty'], key: 'log-empty' },
] as const;

export function namedLine(id: keyof typeof names) {
  return { text: names[id], voiceLineId: 'nav.ship.names.' + id };
}

export function captainLog(collected: number) {
  return entries.filter(({ count }) => count <= collected);
}
