import type { Artifact } from '@/data/artifacts';
import type { Book, BookFragment } from '@/types/books';
import type { DialogueLine } from '@/types/store';
import type { GameloopYaml, VaultYaml } from '@/utils/contentLoader';
import { prompts, readChoice, vaultParts } from './storyScript.mjs';

export { choiceVoiceId } from './storyScript.mjs';

export function mapMessage(state: 'found' | 'missing'): DialogueLine {
  const voiceLineId = `story.map.${state}` as const;
  return { text: prompts[voiceLineId], voiceLineId };
}

export function vaultLines(
  vault: VaultYaml,
  stage: 'clue' | keyof VaultYaml['dialogue'],
  code: string,
): DialogueLine[] {
  const entries = stage === 'clue' ? vault.clue.lines : vault.dialogue[stage];
  const digits = code.split('');
  return entries.map(({ text }, i) => {
    const parts = vaultParts(`vault.${vault.themeId}.${stage}.${i}`, text);
    return {
      text: text.replaceAll('{code}', digits.join('-')),
      // Preserve repeated digits and leading zeroes. Some clues and openings
      // have more text after the combination, or a second reader for a quote.
      voiceLineId: parts.flatMap((part) =>
        part ? ['story.' + part.lineId] : digits.map((digit) => 'nav.number.' + digit),
      ),
    };
  });
}

export function lastNote(vault: VaultYaml): DialogueLine {
  return {
    text: vault.exhaustedReward.journalText,
    voiceLineId: `story.vault.${vault.themeId}.note`,
  };
}

export function keepsakeLine({ name, description, id }: Artifact): DialogueLine {
  return {
    text: `${name}. ${description} ${prompts['story.reward.filed']}`,
    voiceLineId: ['story.' + id, 'story.reward.filed'],
  };
}

type Work = Pick<Book, 'id' | 'title'>;

export function pendingExcerpt(fragmentId: string, book?: Work): DialogueLine {
  return {
    text: book
      ? `${prompts['story.reward.from']} ${book.title} ${prompts['story.reward.waiting']}`
      : prompts['story.reward.pending'],
    voiceLineId: book
      ? ['story.reward.from', 'nav.book.' + book.id, 'story.reward.waiting']
      : 'story.reward.pending',
    choices: [readChoice(fragmentId)],
  };
}

export function recoveredExcerpt(fragment: Pick<BookFragment, 'id' | 'label'>, book?: Work): DialogueLine {
  return {
    text: `${prompts['story.reward.inside']} ${book?.title ?? prompts['story.reward.unknown']}: ${fragment.label}.`,
    voiceLineId: [
      'story.reward.inside',
      book ? 'nav.book.' + book.id : 'story.reward.unknown',
      'nav.fragment.' + fragment.id,
    ],
    choices: [readChoice(fragment.id)],
  };
}

export function victoryDialogue({ victory }: GameloopYaml): DialogueLine[] {
  return victory.lines.map(({ text, choices }, index) => ({
    text,
    choices,
    voiceLineId: 'story.victory.' + index,
  }));
}
