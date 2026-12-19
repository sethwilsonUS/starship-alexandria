import { describe, expect, it } from 'vitest';
import { isSupportedSave, migratePersistedSave } from '@/store/saveMigration';
import type { BookFragment } from '@/types/books';
import { DEFAULT_FRAGMENT_CATALOG } from '../../expeditions/contentIndex';
import { emptyInventory, type Inventory } from '../../inventory';
import { stationChange, type StationChange } from '../../shipProgress';
import { bookbinderDialogue } from '../bookbinder';
import { captainLog, crewLine, guide, itemLine, talk } from '../shipCrew';
import { availableStop, resolveShipAction, roomOf, shipHere, shipStop, type ShipStopId } from '../shipStops';

type Find = Inventory['thimble'];
const stages: Find[] = ['unseen', 'found', 'identified', 'returned'];

function at(lastShipStop: ShipStopId, thimble: Find = 'unseen') {
  return { inventory: { ...emptyInventory(), thimble }, boardFinish: null, lastShipStop };
}

describe('preparing aboard', () => {
  it('saves a favorite at the table without granting a board or spending a supply', () => {
    const state = { ...at('folding-table'), schemaVersion: 8, collectedFragmentIds: [] };
    const oak = stationChange(state, { kind: 'finish', finish: 'oak' });
    expect(oak).toEqual({ boardFinish: 'oak' });
    const orbits = stationChange({ ...state, ...oak }, { kind: 'finish', finish: 'orbits' });
    expect(orbits).toEqual({ boardFinish: 'orbits' });
    expect(isSupportedSave({ version: 8, state: { ...state, ...orbits } })).toBe(true);
    expect(migratePersistedSave({ ...state, ...orbits }, 8)).toMatchObject({ ...state, boardFinish: 'orbits' });
    const early = { schemaVersion: 8, collectedFragmentIds: [], inventory: emptyInventory() };
    expect(isSupportedSave({ version: 8, state: early })).toBe(true);
    expect(migratePersistedSave(early, 8).boardFinish).toBeNull();
    expect(isSupportedSave({ version: 8, state: { ...state, boardFinish: 'future finish' } })).toBe(false);
  });

  it('reuses one slot across swaps and identical meals, even with stacks ahead of the serving', () => {
    const state = at('counter', 'identified');
    const stack = { id: 'soup', quantity: 3 } as const;
    state.inventory.pack[0] = stack;
    for (const meal of ['soup', 'soup', 'pancake', 'soup'] as const) {
      const next = stationChange(state, { kind: 'meal', meal });
      expect(next?.inventory?.pack).toEqual([stack, { id: meal, quantity: 1 }, null, null, null, null]);
      expect(next?.inventory?.thimble).toBe('identified');
      state.inventory = next!.inventory!;
    }
    state.inventory.pack.fill(stack);
    expect(stationChange(state, { kind: 'meal', meal: 'pancake' })).toBeNull();
  });

  it('exchanges the equipped charm without moving the meal or the find', () => {
    const state = at('fitting-bench', 'found');
    state.inventory.pack[4] = { id: 'pancake', quantity: 1 };
    const original = structuredClone(state.inventory);
    for (const charm of ['book-clasp', 'wren-spring', 'book-clasp'] as const) {
      const equipped = { weapon: null, armor: null, charm };
      const next = stationChange(state, { kind: 'charm', charm });
      expect(next).toEqual({ inventory: { ...original, equipped } });
      state.inventory = next!.inventory!;
    }
  });

  it('rejects a delayed confirmation from a different station', () => {
    const changes: StationChange[] = [
      { kind: 'finish', finish: 'oak' }, { kind: 'meal', meal: 'soup' }, { kind: 'charm', charm: 'book-clasp' },
      { kind: 'take' }, { kind: 'identify' }, { kind: 'handoff' },
    ];
    for (const find of stages) {
      for (const change of changes) expect(stationChange(at('pad', find), change)).toBeNull();
    }
  });

  it('keeps inspection and conversation separate from each of the three choices', () => {
    expect(availableStop('folding-table', 'unseen').actions.map(a => a.id)).toEqual(['inspectTable', 'previewBoard']);
    expect(availableStop('counter', 'unseen').actions.map(a => a.id)).toEqual(['talkNessa', 'inspectCounter', 'packMeal']);
    expect(availableStop('fitting-bench', 'unseen').actions.map(a => a.id)).toEqual(['talkOtis', 'inspectBench', 'equipCharm']);
    expect(talk('nessa', 0, 0, 'unseen')).toMatchObject({ speaker: 'Nessa Pike', text: expect.stringMatching(/pancakes/i) });
    expect(talk('otis', 0, 0, 'unseen')).toMatchObject({ speaker: 'Otis Hale', voiceLineId: 'npc.otis.gauntlets' });
  });
});

describe('one missing thimble', () => {
  it('permits each transition once, in order, with six full slots and no shelf progress', () => {
    const inventory = emptyInventory();
    inventory.pack.fill({ id: 'soup', quantity: 2 });
    const steps = [
      ['passage-window', 'take', 'unseen', 'found'],
      ['red', 'identify', 'found', 'identified'],
      ['kit', 'handoff', 'identified', 'returned'],
    ] as const;
    for (const [stop, kind, before, after] of steps) {
      for (const thimble of stages) {
        const state = { ...at(stop), inventory: { ...inventory, thimble } };
        const prior = structuredClone(state);
        const result = stationChange(state, { kind });
        expect(state).toEqual(prior);
        if (thimble !== before) {
          expect(result).toBeNull();
          continue;
        }
        expect(result).toEqual({ inventory: { ...inventory, thimble: after } });
        const restored = migratePersistedSave({ ...state, ...result }, 8);
        expect(restored.lastShipStop).toBe(stop);
        expect(restored.inventory).toEqual(result?.inventory);
        expect(restored.collectedFragmentIds).toEqual([]);
        expect(restored.exploration.collectedArtifacts).toEqual([]);
      }
    }
  });

  it.each([
    ['unseen', ['lookOutside', 'inspectFind'], ['talkRed'], ['talkKit']],
    ['found', ['lookOutside'], ['talkRed', 'identify'], ['talkKit']],
    ['identified', ['lookOutside'], ['talkRed', 'report'], ['talkKit', 'handoff']],
    ['returned', ['lookOutside'], ['talkRed', 'report'], ['talkKit']],
  ] as const)('offers the right choices in Here and at the station when %s', (find, window, red, kit) => {
    for (const [id, expected] of [
      ['passage-window', window], ['red', red], ['kit', kit], ['cart', ['inspectCart']],
    ] as const) {
      const stop = availableStop(id, find);
      const local = shipHere(stop.approach, roomOf(id), find).stops.find(s => s.direction === 'here');
      expect(local?.name).toBe(shipStop(id).name);
      expect(local?.actions).toEqual(stop.actions);
      expect(stop.actions.map(a => a.id)).toEqual(expected);
      expect(resolveShipAction(stop.actions)).toBe(expected.length > 1 ? 'choose' : expected[0]);
      if (id === 'kit' && find === 'identified') expect(stop.prompt).toBe(stop.name);
    }
  });

  it('withdraws each old choice as soon as the item changes state', () => {
    expect(resolveShipAction(availableStop('passage-window', 'found').actions, 'inspectFind')).toBeUndefined();
    expect(resolveShipAction(availableStop('red', 'identified').actions, 'identify')).toBeUndefined();
    expect(resolveShipAction(availableStop('kit', 'returned').actions, 'handoff')).toBeUndefined();
  });

  it('keeps the identity for the appraisal and retires both search clues on pickup', () => {
    const hint = talk('red', 0, 0, 'unseen');
    expect(hint.text).toMatch(/glass passage/i);
    for (const line of [hint, guide('tick'), guide('object'), guide('taken'), itemLine('found')]) {
      expect(line.text).not.toMatch(/thimble|Kit Finch/i);
    }
    expect(crewLine('red', 'report').text).toMatch(/Kit Finch/);
    expect(itemLine('identified').text).toMatch(/Kit’s bench/);
    for (const find of ['found', 'identified', 'returned'] as const) {
      for (let visit = 0; visit < 10; visit++) {
        expect(talk('red', visit, 0, find).voiceLineId).not.toBe('npc.red.tick');
        expect(bookbinderDialogue([], 155, visit, 0, 'hearth', find)[0].voiceLineId).not.toBe('npc.kit.thimble');
      }
    }
  });

  it('preserves Kit’s red silk greeting before or after handoff and ties the seal to the recovered map', () => {
    const shelf: BookFragment[] = DEFAULT_FRAGMENT_CATALOG.map(({ id }, order) => ({
      id, order, bookId: 'sample', label: 'Page', text: 'One line.',
    }));
    const reply = (books: BookFragment[], visit: number, find: Find) =>
      bookbinderDialogue(books, shelf.length, visit, 1, 'rose', find)[0].voiceLineId;
    expect(reply(shelf, 0, 'identified')).toBe('npc.kit.knot');
    expect(reply(shelf, 0, 'returned')).toBe('npc.kit.knot');
    expect(reply(shelf, 1, 'returned')).toBe('npc.kit.tap');
    const rotation = (books: BookFragment[], find: Find) =>
      Array.from({ length: 16 }, (_, visit) => reply(books, visit, find));
    expect(rotation(shelf, 'returned')).toContain('npc.kit.seal');
    expect(rotation(shelf, 'identified')).not.toContain('npc.kit.seal');
    expect(rotation(shelf.filter(f => f.id !== 'treasure-island-map'), 'returned')).not.toContain('npc.kit.seal');
  });
});

describe('the Bridge on the first visit', () => {
  it.each([
    [0, [0]], [1, [1, 0]], [20, [1, 0]], [21, [21, 1, 0]], [22, [21, 1, 0]],
    [104, [21, 1, 0]], [105, [105, 21, 1, 0]], [154, [105, 21, 1, 0]], [155, [155, 105, 21, 1, 0]],
  ] as const)('leads with the latest briefing and preserves earlier entries at %i fragments', (count, expected) => {
    const log = captainLog(count);
    expect(log.map(e => e.count)).toEqual(expected);
    expect(new Set(log.map(e => e.key)).size).toBe(log.length);
    for (const { key } of log) expect(crewLine('venn', key).voiceLineId).toBe('npc.venn.' + key);
  });

  it('greets the completed archive immediately and lets a new archivist inspect the school ship', () => {
    expect(talk('venn', 0, 154, 'unseen').voiceLineId).toBe('npc.venn.welcome');
    expect(talk('venn', 0, 155, 'unseen').voiceLineId).toBe('npc.venn.welcome-full');
    expect(availableStop('venn', 'unseen').actions.map(a => a.id)).toEqual(['talkVenn', 'briefing']);
    expect(resolveShipAction(availableStop('fleet', 'unseen').actions)).toBe('fleetView');
    expect(crewLine('venn', 'atlas').text).toMatch(/every Thursday.*atlas/i);
  });
});
