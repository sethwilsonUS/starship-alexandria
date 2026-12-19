import { describe, expect, it } from 'vitest';
import { emptyInventory } from '../../inventory';
import { inventoryAnnouncement } from '../inventoryNarration';

describe('inventory narration', () => {
  it('explains empty groups without reading every empty slot', () => {
    const line = inventoryAnnouncement(emptyInventory());
    expect(line.voiceLineId).toEqual([
      'nav.ship.inventory.intro', 'nav.ship.inventory.emptypack',
      'nav.ship.inventory.emptygear', 'nav.ship.inventory.emptyfinds',
    ]);
    expect(line.text).toContain('All six supply slots are empty.');
    expect(line.text).toContain('Weapon, armor and charm slots are empty.');
    expect(line.text).not.toMatch(/thimble/i);
  });

  it('reads slot numbers, effects and quantities, with the charm and find outside the pack', () => {
    const inventory = emptyInventory();
    inventory.pack[2] = { id: 'pancake', quantity: 1 };
    inventory.pack[5] = { id: 'soup', quantity: 12 };
    inventory.equipped.charm = 'wren-spring';
    inventory.thimble = 'found';
    const line = inventoryAnnouncement(inventory);
    expect(line.voiceLineId).toEqual([
      'nav.ship.inventory.intro', 'nav.number.2', 'nav.ship.inventory.pack',
      'nav.ship.inventory.slot', 'nav.number.3', 'nav.ship.inventory.pancake', 'nav.ship.inventory.quantity', 'nav.number.1',
      'nav.ship.inventory.slot', 'nav.number.6', 'nav.ship.inventory.soup', 'nav.ship.inventory.quantity', 'nav.number.12',
      'nav.ship.inventory.charm', 'nav.ship.inventory.wren-spring',
      'nav.ship.inventory.finds', 'nav.ship.inventory.found',
    ]);
    expect(line.text).toContain('Spare wren spring. Restores extra magic when you guard.');
    expect(line.text).toContain('Ask Red');
    expect(line.text).not.toMatch(/thimble/i);
  });

  it('names the thimble only between appraisal and return', () => {
    const inventory = emptyInventory();
    inventory.thimble = 'identified';
    inventory.equipped.charm = 'book-clasp';
    const line = inventoryAnnouncement(inventory);
    expect(line.voiceLineId.slice(-3)).toEqual([
      'nav.ship.inventory.book-clasp', 'nav.ship.inventory.finds', 'nav.ship.inventory.identified',
    ]);
    expect(line.text).toContain('Kit’s thimble');
    inventory.thimble = 'returned';
    expect(inventoryAnnouncement(inventory).text).not.toMatch(/thimble/i);
  });
});
