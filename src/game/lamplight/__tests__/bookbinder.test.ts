import { describe, expect, it } from 'vitest';
import type { BookFragment } from '@/types/books';
import lines from '../../../../public/content/bookbinder.json';
import { bookbinderDialogue } from '../bookbinder';

const pages = (count: number): BookFragment[] =>
  Array.from({ length: count }, (_, order) => ({
    id: 'excerpt-' + order,
    bookId: 'sample',
    order,
    label: 'Page',
    text: 'First line.',
  }));

describe('Kit Finch on the library deck', () => {
  it.each([
    [0, 'ladder'],
    [1, 'kettle'],
    [3, 'kettle'],
    [4, 'stitch'],
    [6, 'stitch'],
    [7, 'glass'],
    [12, 'seed'],
    [21, 'shelf'],
    [42, 'corner'],
    [84, 'bridge'],
    [105, 'blue'],
    [147, 'dome'],
    [155, 'knot'],
  ] as const)('opens with a matching recording and story at %i pages', (count, slug) => {
    expect(bookbinderDialogue(pages(count), 155, 0)).toEqual([
      expect.objectContaining({
        survivor: { id: 'kit', name: 'Kit Finch', role: 'Ship’s bookbinder' },
        text: lines[slug],
        voiceLineId: 'npc.kit.' + slug,
      }),
    ]);
  });

  it.each([
    [0, 5, 'kettle'],
    [6, 11, 'glass'],
    [10, 13, 'seed'],
    [19, 23, 'shelf'],
    [41, 44, 'corner'],
    [82, 86, 'bridge'],
    [102, 107, 'blue'],
    [145, 150, 'dome'],
  ] as const)('notices a return from %i to %i pages', (before, count, slug) => {
    expect(bookbinderDialogue(pages(count), 155, 0, count - before)[0].text).toBe(lines[slug]);
  });

  it('reserves the final knot for an actual complete collection, including shorter catalogs', () => {
    expect(bookbinderDialogue([], 0, 0)[0].text).toBe(lines.ladder);
    expect(bookbinderDialogue(pages(7), 7, 0)[0].text).toBe(lines.knot);
  });

  it('rotates her personal stories on repeat visits without changing the shelf', () => {
    const collection = Object.freeze(pages(0));
    const replies = [1, 2, 3, 4].map((visit) => bookbinderDialogue(collection, 155, visit)[0].text);
    expect(new Set(replies.slice(0, 3))).toEqual(new Set([lines.april, lines.list, lines.thimble]));
    expect(replies[3]).toBe(replies[0]);
    expect(bookbinderDialogue(collection, 155, 0)[0].text).toBe(lines.ladder);
  });

  it('also changes the first story between ordinary trips and avoids spoilers', () => {
    const talk = (count: number, visit = 0) => bookbinderDialogue(pages(count), 155, visit)[0].text;
    const news = [87, 90, 93, 96, 99, 102].map((count) => talk(count));
    expect(new Set(news).size).toBe(news.length);
    expect(news).toContain(lines.bridge);
    expect(news).not.toContain(lines.dome);
    const beforeGlass = Array.from({ length: 6 }, (_, visit) => talk(6, visit));
    expect(beforeGlass).not.toContain(lines.glass);
    expect(beforeGlass).not.toContain(lines.bridge);
    expect(beforeGlass).not.toContain(lines.dome);
  });

  it('does not point out flowers or glass that failed to download', () => {
    for (let visit = 0; visit < 12; visit++) {
      expect(bookbinderDialogue(pages(12), 155, visit, 3, 'hearth')[0].text).not.toBe(lines.seed);
      expect(bookbinderDialogue(pages(105), 155, visit, 3, 'orrery')[0].text).not.toBe(lines.blue);
    }
  });
});
