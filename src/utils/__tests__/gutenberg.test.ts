import { describe, it, expect } from 'vitest';
import { stripGutenbergHeader, normalizeLineBreaks, readingParagraphs } from '../gutenberg';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { BookYaml } from '../contentLoader';

describe('reading excerpts', () => {
  const { books } = parse(readFileSync('public/content/books.yaml', 'utf8')) as { books: BookYaml[] };
  function read(id: string) {
    const fragment = books.flatMap(book => book.fragments).find(f => f.id === id)!;
    const text = readFileSync('public/content/texts/' + fragment.textFile, 'utf8');
    return readingParagraphs({ text, proseLines: fragment.proseLines }).map(p => p.trimEnd());
  }

  it.each(['frankenstein-chapter-4', 'douglass-bread-of-knowledge'])(
    'lets the browser wrap %s as one paragraph', (id) => {
      const paragraphs = read(id);
      expect(paragraphs).toHaveLength(1);
      expect(paragraphs[0]).not.toContain('\n');
    },
  );
  it('restores the paragraph after the removed footnote in National Education', () => {
    expect(read('vindication-national-education')).toEqual([
      expect.stringMatching(/^To render .*parents\.$/),
      expect.stringMatching(/^Ushers would .*play hours\?$/),
      expect.stringMatching(/^But nothing .*socratic form\.$/),
    ]);
  });
  it('keeps Bottom’s cue on a line of its own before his prose speech', () => {
    expect(read('midsummer-bottom')).toEqual([expect.stringMatching(/^BOTTOM\.\n\[Waking\.\] .*at her death\.$/)]);
  });
  it('keeps lines, indentation and stanza breaks when normalizing line endings', () => {
    expect(readingParagraphs({ text: 'A\r\n    B\r\n\r\nC\rD' })).toEqual(['A\n    B', 'C\nD']);
  });
});

describe('stripGutenbergHeader', () => {
  it('strips everything before *** START OF marker', () => {
    const text = [
      'Project Gutenberg blah blah',
      '*** START OF THE PROJECT GUTENBERG EBOOK ***',
      '',
      'Chapter 1',
      'It was a dark and stormy night.',
    ].join('\n');

    const result = stripGutenbergHeader(text);
    expect(result).toBe('Chapter 1\nIt was a dark and stormy night.');
  });

  it('returns original text when no START OF marker exists', () => {
    const text = 'Just a plain text with no Gutenberg header.';
    expect(stripGutenbergHeader(text)).toBe(text);
  });

  it('returns original text when no double newline follows the marker', () => {
    const text = '*** START OF THE PROJECT GUTENBERG EBOOK ***\nNo blank line after marker.';
    expect(stripGutenbergHeader(text)).toBe(text);
  });

  it('trims leading/trailing whitespace from the result', () => {
    const text = [
      'Header stuff',
      '*** START OF THIS EBOOK ***',
      '',
      '   Hello World   ',
    ].join('\n');

    const result = stripGutenbergHeader(text);
    expect(result).toBe('Hello World');
  });
});

describe('normalizeLineBreaks', () => {
  it('converts Windows line endings (\\r\\n) to Unix (\\n)', () => {
    expect(normalizeLineBreaks('a\r\nb\r\nc')).toBe('a\nb\nc');
  });

  it('converts old Mac line endings (\\r) to Unix (\\n)', () => {
    expect(normalizeLineBreaks('a\rb\rc')).toBe('a\nb\nc');
  });

  it('leaves Unix line endings unchanged', () => {
    expect(normalizeLineBreaks('a\nb\nc')).toBe('a\nb\nc');
  });

  it('handles mixed line endings', () => {
    expect(normalizeLineBreaks('a\r\nb\rc\nd')).toBe('a\nb\nc\nd');
  });

  it('handles empty string', () => {
    expect(normalizeLineBreaks('')).toBe('');
  });
});
