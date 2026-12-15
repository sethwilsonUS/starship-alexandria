import { describe, expect, it } from 'vitest';
import { narrationContent } from '../../../scripts/lib/narration-lines.mjs';
import { navigationLines } from '../../../scripts/lib/navigation-lines.mjs';
import { storyLines } from '../../../scripts/lib/story-lines.mjs';
import { yamlToJournal } from '@/data/journalEntries';
import type { DialogueLine } from '@/types/store';
import type { BookYaml, JournalYaml, VaultYaml } from '@/utils/contentLoader';
import { transporterLine } from '../storyScript.mjs';
import {
  choiceVoiceId, keepsakeLine, lastNote, mapMessage, pendingExcerpt,
  recoveredExcerpt, vaultLines, victoryDialogue,
} from '../storyVoice';

const content = narrationContent();
const { books, journals, npcs, sites } = content;
const script: { lineId: string; text: string; actor?: string }[] = storyLines(content);
const transcript = new Map(
  [...script, ...navigationLines({ books, journals, npcs, sites })].map(({ lineId, text }) => [lineId, text]),
);
const words = (text: string) => text.match(/[\p{L}\p{N}]+/gu);

/** Reassemble the exact words the player hears, including inserted clips from
 * the map and navigation library. Punctuation at a splice can be silent. */
function check(line: DialogueLine) {
  const ids = typeof line.voiceLineId === 'string' ? [line.voiceLineId] : line.voiceLineId;
  if (!ids?.length) throw new Error('No recording for ' + line.text);
  const parts = ids.map((id) => {
    const text = transcript.get(id);
    if (!text) throw new Error('Missing clip ' + id);
    return text;
  });
  expect(words(parts.join(' ')), ids.join(' ')).toEqual(words(line.text));
  for (const choice of line.choices ?? []) {
    expect(transcript.get(choiceVoiceId(choice))).toBe(`Press ${choice.key.toUpperCase()} for ${choice.label}.`);
  }
}

describe('story recordings', () => {
  it('preserves the words in journals, keepsakes, map messages and the epilogue', () => {
    expect(new Set(script.map((line) => line.lineId)).size).toBe(script.length);
    for (const journal of journals as JournalYaml[]) yamlToJournal(journal).lines.forEach(check);
    content.artifacts.map(keepsakeLine).forEach(check);
    check(mapMessage('missing'));
    check(mapMessage('found'));
    victoryDialogue(content.gameloop).forEach(check);
    expect(transcript.get('story.controls.continue')).toBe('Press space to continue.');
    expect(transcript.get('story.controls.close')).toBe('Press space to close.');
  });

  it('keeps the archivist’s notes in the keeper’s voice and covers the empty cabinet hint', () => {
    for (const { id, archivistNote } of books as BookYaml[]) {
      const line = script.find(({ lineId }) => lineId === 'story.archive.' + id);
      expect(line).toMatchObject({ text: archivistNote, actor: 'felix' });
    }
    check({ text: content.gameloop.archive.emptyCuriosities, voiceLineId: 'story.archive.empty' });
  });

  it('reads each vault combination digit by digit in place, including leading zeroes and repeated numbers', () => {
    for (const vault of content.vaults as VaultYaml[]) {
      for (const stage of ['clue', 'locked', 'opening', 'opened'] as const) {
        const lines = vaultLines(vault, stage, '0077');
        if (stage === 'clue' || stage === 'opening') {
          expect(lines.some(({ text }) => text.includes('0-0-7-7'))).toBe(true);
        }
        lines.forEach(check);
      }
      check(lastNote(vault));
    }
  });

  it('lets the writer read a handwritten quotation after the narrator introduces it', () => {
    for (const [part, writer] of [
      ['scriptorium.clue.1', 'martha'],
      ['cathedral.clue.1', 'anselm'],
      ['theatre.locked.1', 'bea'],
    ]) {
      const id = 'story.vault.' + part;
      expect(script.find((line) => line.lineId === id + '.quote')?.actor).toBe(writer);
      expect(transcript.get(id)).not.toContain('“');
    }
  });

  it('offers every possible vault reward by name, including a return to an open vault', () => {
    for (const book of books as BookYaml[]) {
      for (const fragment of book.fragments) {
        check(recoveredExcerpt(fragment, book));
        check(pendingExcerpt(fragment.id, book));
      }
    }
    const fallback = books[0].fragments[0];
    check(recoveredExcerpt(fallback));
    check(pendingExcerpt(fallback.id));
  });

  it('uses complete transporter questions for each possible count and the appropriate key hints', () => {
    const { transporter } = content.dialogue;
    check(transporterLine(transporter, 0, 5));
    for (let remaining = 0; remaining <= 5; remaining++) {
      const line = transporterLine(transporter, 1, remaining);
      check(line);
      if (remaining > 0) expect(line.text).toContain(remaining + (remaining === 1 ? ' fragment.' : ' fragments.'));
    }
  });
});
