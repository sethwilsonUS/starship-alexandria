import items from '../../public/content/inventory.json';

export const PACK_SIZE = 6;

export interface SupplyStack {
  id: keyof typeof items.supplies;
  quantity: number;
}

export interface Inventory {
  pack: (SupplyStack | null)[];
  equipped: {
    // The first descent will introduce weapons and armor.
    weapon: null;
    armor: null;
    charm: keyof typeof items.charms | null;
  };
  // One source of truth for the pickup, appraisal, handoff and bench.
  thimble: 'unseen' | keyof typeof items.finds | 'returned';
}

export function emptyInventory(): Inventory {
  return {
    pack: Array(PACK_SIZE).fill(null),
    equipped: { weapon: null, armor: null, charm: null },
    thimble: 'unseen',
  };
}

function isStack(slot: unknown): slot is SupplyStack {
  return typeof slot === 'object' && slot !== null && !Array.isArray(slot)
    && 'id' in slot && typeof slot.id === 'string' && Object.hasOwn(items.supplies, slot.id)
    && 'quantity' in slot && typeof slot.quantity === 'number'
    && Number.isSafeInteger(slot.quantity) && slot.quantity > 0;
}

/** An invalid item must leave the original save recoverable, never silently empty a slot. */
export function isInventory(value: unknown): value is Inventory {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !('pack' in value) || !('equipped' in value) || !('thimble' in value)) return false;
  const { pack, equipped, thimble } = value;
  return Array.isArray(pack) && pack.length === PACK_SIZE
    && Array.from(pack).every((slot: unknown) => slot === null || isStack(slot))
    && typeof equipped === 'object' && equipped !== null && !Array.isArray(equipped)
    && 'weapon' in equipped && equipped.weapon === null
    && 'armor' in equipped && equipped.armor === null
    && 'charm' in equipped && (equipped.charm === null
      || (typeof equipped.charm === 'string' && Object.hasOwn(items.charms, equipped.charm)))
    && (thimble === 'unseen' || thimble === 'returned'
      || (typeof thimble === 'string' && Object.hasOwn(items.finds, thimble)));
}
