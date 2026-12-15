import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { storyLines } from './story-lines.mjs';
import { navigationLines } from './navigation-lines.mjs';
import { recordingRequest, shortHash } from './survivor-lines.mjs';
import { getHowToPlayVoiceLines } from './how-to-play-voice-lines.mjs';

const read = (file) => readFileSync('public/content/' + file, 'utf8');
const cast = JSON.parse(readFileSync(new URL('./survivor-cast.json', import.meta.url)));

export function narrationContent() {
  return Object.fromEntries(
    ['books', 'journals', 'vaults', 'artifacts', 'npcs', 'sites', 'dialogue', 'gameloop'].map((key) => {
      const doc = parse(read(key + '.yaml'));
      return [key, doc[key] ?? doc];
    }),
  );
}

export function performance({ lineId, text, input = text, actor = 'george' }) {
  if (!cast[actor]?.voiceId || !/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/.test(lineId) || !text?.trim() || !input?.trim())
    throw new Error('Check recording ' + lineId + ' / ' + actor);
  const { voiceId, name: voice } = cast[actor];
  const generationHash = shortHash(JSON.stringify(recordingRequest(voiceId, input)));
  return { lineId, text, input, voiceId, voice, textHash: shortHash(text), generationHash };
}

export function reading(fragment, direction) {
  if (!direction) throw new Error('Missing reading direction for ' + fragment.id);
  const { actor, direction: tag, pronunciations = [] } = direction;
  const label = 'Reading ' + fragment.label + '.';
  const body = read('texts/' + fragment.textFile).trim();
  const text = [label, fragment.editorialContext, body].filter(Boolean).join(' ');
  let input = text;
  for (const [from, to] of pronunciations) {
    if (!input.includes(from)) throw new Error(fragment.id + ': unmatched pronunciation ' + from);
    input = input.replaceAll(from, to);
  }
  // Preserve verse and stanza breaks. Remove typographic indentation, which
  // otherwise makes the model pause in the middle of a line of poetry.
  input = input.replace(/[ \t]+/g, ' ').replace(/\n +/g, '\n').replace(/\. /, '.\n\n')
    .replace(/([!?])\.(?=\n\n)/, '$1');
  // Let the last vowel settle before Eleven v3 closes the recording.
  if (direction.endPause !== false) input += ' [short pause]';
  return { lineId: 'book.' + fragment.id, actor, text, input: [tag, input].filter(Boolean).join(' ') };
}

export function guideLines() {
  const [guide] = getHowToPlayVoiceLines(JSON.parse(read('how-to-play.json')));
  const input = '[warmly] ' + guide.text.replace('Press I to', 'Press eye to').replace('Press O to', 'Press oh to');
  return [{ ...guide, input }];
}

export function narrationLines() {
  const content = narrationContent();
  const directions = JSON.parse(readFileSync(new URL('./book-directions.json', import.meta.url)));
  const books = content.books.flatMap((book) => {
    const parts = book.fragments.map((f) => reading(f, directions[f.id]));
    if (new Set(parts.map((part) => part.actor)).size !== 1) throw new Error('Check reader for ' + book.id);
    return parts;
  });
  if (Object.keys(directions).length !== books.length) throw new Error('Unused reading direction');
  const lines = [...guideLines(), ...storyLines(content), ...books, ...navigationLines(content)].map(performance);
  if (new Set(lines.map((line) => line.lineId)).size !== lines.length) throw new Error('Duplicate voice ID');
  return lines;
}
