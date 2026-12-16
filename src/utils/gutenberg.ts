import type { ProseLines } from '@/types/content';

/**
 * Helpers for formatting Project Gutenberg text.
 * Use when displaying or transforming book fragment text.
 */
export function stripGutenbergHeader(text: string): string {
  const start = text.indexOf('*** START OF');
  if (start === -1) return text;
  const after = text.indexOf('\n\n', start);
  return after === -1 ? text : text.slice(after + 2).trim();
}

export function normalizeLineBreaks(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/** Only fold printer's wraps. Verse, speaker cues and the recording script
 * keep their original line endings. Two prose paragraphs can be adjacent
 * in the source when a footnote has been removed between them. */
export function readingParagraphs({ text, proseLines = [] }: { text: string; proseLines?: ProseLines }) {
  const lines = normalizeLineBreaks(text).split('\n');
  const result: string[] = [];
  let next = 0;
  for (const [first, last] of proseLines) {
    result.push(...lines.slice(next, first - 1));
    if (next && next === first - 1) result.push('');
    result.push(lines.slice(first - 1, last).join(' ').replace(/\s+/g, ' ').trim());
    next = last;
  }
  return result.concat(lines.slice(next)).join('\n').split(/\n(?:[ \t]*\n)+/);
}
