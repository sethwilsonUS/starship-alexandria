import type { Inventory, SupplyStack } from './inventory';
import type { ShipStopId } from './lamplight/shipStops';

export type BoardFinish = 'oak' | 'orbits';
export type StationChange =
  | { kind: 'finish'; finish: BoardFinish }
  | { kind: 'meal'; meal: SupplyStack['id'] }
  | { kind: 'charm'; charm: NonNullable<Inventory['equipped']['charm']> }
  | { kind: 'take' | 'identify' | 'handoff' };

type Progress = { inventory: Inventory; boardFinish: BoardFinish | null; lastShipStop: ShipStopId | null };

/** A single store update changes the find, the actions, and Kit’s bench.
 * A delayed confirmation from another station cannot spend or grant anything. */
export function stationChange({ inventory, lastShipStop: stop }: Progress, change: StationChange) {
  switch (change.kind) {
    case 'finish':
      return stop === 'folding-table' ? { boardFinish: change.finish } : null;
    case 'meal': {
      if (stop !== 'counter') return null;
      const pack = inventory.pack.slice();
      // Only starter food exists in 1B. Leave unrelated test stacks alone.
      let slot = pack.findIndex((s) => s?.quantity === 1 && (s.id === 'soup' || s.id === 'pancake'));
      if (slot < 0) slot = pack.indexOf(null);
      if (slot < 0) return null;
      pack[slot] = { id: change.meal, quantity: 1 };
      return { inventory: { ...inventory, pack } };
    }
    case 'charm':
      return stop === 'fitting-bench'
        ? { inventory: { ...inventory, equipped: { ...inventory.equipped, charm: change.charm } } }
        : null;
    case 'take':
      if (stop === 'passage-window' && inventory.thimble === 'unseen')
        return { inventory: { ...inventory, thimble: 'found' as const } };
      return null;
    case 'identify':
      if (stop === 'red' && inventory.thimble === 'found')
        return { inventory: { ...inventory, thimble: 'identified' as const } };
      return null;
    case 'handoff':
      if (stop === 'kit' && inventory.thimble === 'identified')
        return { inventory: { ...inventory, thimble: 'returned' as const } };
      return null;
  }
}
