// @ts-check
// Shared by the recording script and the game's dialogue adapters. Keep the
// script separate from acting directions so the player always sees the copy.
export const prompts = {
  'story.deck.walk': 'W, A, S, D, or arrows to walk.',
  'story.deck.desk': 'Reading desk. Press E.',
  'story.deck.shelves': 'Bookshelves. Press E.',
  'story.deck.pad': 'Transporter. Press E.',
  'story.deck.kit': 'Press E to talk to Kit.',
  'story.deck.felix': 'Press E to talk to Felix.',
  'story.surface': 'W, A, S, D to move. E to interact. M for the map. I for status. O for options. Question mark for the guide.',
  'story.controls.continue': 'Press space to continue.',
  'story.controls.close': 'Press space to close.',
  'story.map.missing': "You haven't found the map to this area yet.",
  'story.map.found': 'You picked up the map. Press M to open it. Choose a room or a discovery, then press Enter to walk there.',
  'story.reward.filed': 'Filed under Curiosities aboard the Alexandria.',
  'story.reward.inside': 'Inside is',
  'story.reward.unknown': 'a recovered text',
  'story.reward.pending': 'Your excerpt is still waiting inside.',
  'story.reward.from': 'Your excerpt from',
  'story.reward.waiting': 'is still waiting inside.',
};

/** @param {string} fragmentId */
export function readChoice(fragmentId) {
  return { key: 'r', label: 'Read recovered excerpt', action: 'vault-reward-fragment:' + fragmentId };
}

/** @param {Pick<import('../types/store').DialogueChoice, 'key' | 'label'>} choice */
export function choiceVoiceId({ key, label }) {
  return 'story.choice.' + key.toLowerCase() + '.' + label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

/** @param {import('../utils/contentLoader').DialogueContentYaml['transporter']} script
 *  @param {number} recovered
 *  @param {number} remaining */
export function transporterLine(script, recovered, remaining) {
  if (!recovered) return { ...script.noFragments, voiceLineId: 'story.transporter.none' };
  if (!remaining) return { ...script.allCollected, voiceLineId: 'story.transporter.complete' };
  const { text, choices } = script.fragmentsRemaining;
  return {
    text: text.replace('{count}', String(remaining)).replace('{plural}', remaining === 1 ? 'fragment' : 'fragments'),
    voiceLineId: 'story.transporter.remaining.' + remaining,
    choices,
  };
}

// At these turns the writer's voice takes over from the narrator.
const letters = new Set([
  'vault.scriptorium.clue.1',
  'vault.cathedral.clue.1',
  'vault.theatre.locked.1',
]);

/** The null entry holds the place for four individual digit recordings.
 * @param {string} lineId
 * @param {string} text
 * @returns {Array<{lineId: string, text: string} | null>} */
export function vaultParts(lineId, text) {
  if (letters.has(lineId)) {
    const quote = text.indexOf('“');
    if (quote < 1) throw new Error('Missing quotation in ' + lineId);
    return [
      { lineId, text: text.slice(0, quote).trim() },
      { lineId: lineId + '.quote', text: text.slice(quote) },
    ];
  }
  if (!text.includes('{code}')) return [{ lineId, text }];
  return text.split('{code}').flatMap((part, i) => {
    const spoken = part.replace(/^[.,]?\s*/, '').trim();
    const clip = { lineId: lineId + '.' + i, text: spoken };
    return [...(i ? [null] : []), ...(spoken ? [clip] : [])];
  });
}
