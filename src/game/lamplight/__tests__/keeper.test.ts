import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import type { BookFragment } from '@/types/books';
import { felixNote, keeperDialogue } from '../keeper';
import { SHIP_BINDINGS, SHIP_SOCKETS, shipFolio } from '../ship';

function page(bookId: string, order: number): BookFragment {
  return { bookId, order, id: bookId + order, text: '', label: 'Recovered' };
}

describe('Felix and the working press', () => {
  it('has a named, recorded anecdote for every title in the game', () => {
    const catalog = YAML.parse(readFileSync('public/content/books.yaml', 'utf8'));
    for (const { id } of catalog.books) {
      const note = felixNote(id);
      expect(note?.text.length, id).toBeGreaterThan(0);
      expect(note?.voiceLineId).toBe('npc.felix.' + id);
    }
    expect(felixNote('radio')).toBeUndefined();
    expect(felixNote('not-yet-recorded')).toBeUndefined();
  });

  it('talks about the last page first, skips duplicates and never reveals an unrecovered title', () => {
    const books = [page('tempest', 1), page('odyssey', 2), page('tempest', 3)];
    const talk = (visit: number) => keeperDialogue(books, visit)[0].voiceLineId;
    expect(talk(0)).toBe('npc.felix.tempest');
    expect(talk(1)).toBe('npc.felix.odyssey');
    expect(talk(2)).toBe('npc.felix.beacon');
    expect(talk(3)).toBe(talk(0));
    expect(books[0].order).toBe(1);
    expect(keeperDialogue([], 0)[0].voiceLineId).toBe('npc.felix.radio');
    expect(keeperDialogue([], 2)[0].voiceLineId).toBe('npc.felix.wren');
    expect(felixNote('wren')).toBeUndefined();
  });

  it('keeps one unique binding per socket and the flight path of the film’s nineteenth book clear', () => {
    expect(new Set(SHIP_BINDINGS)).toEqual(new Set(SHIP_SOCKETS));
    expect(SHIP_BINDINGS[18]).toEqual([720, 417]);
    expect(SHIP_BINDINGS.slice(0, 18)).toEqual(expect.arrayContaining([[703, 417], [737, 417]]));
    expect(shipFolio(18, 0).cover).toBe(1);
    expect(shipFolio(0, 0).cover).toBe(1);
  });
});
