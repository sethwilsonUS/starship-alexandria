import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const shortHash = (text) => sha256(text.trim()).slice(0, 16);
const load = (file) => parse(readFileSync('public/content/' + file + '.yaml', 'utf8'));
const cast = JSON.parse(readFileSync(new URL('./survivor-cast.json', import.meta.url)));
const directions = JSON.parse(readFileSync(new URL('./survivor-directions.json', import.meta.url)));
const stages = {
  firstMeet: 'first-meet',
  return: 'return',
  returnWithClue: 'return-with-clue',
  postVault: 'post-vault',
};
export const model = 'eleven_v3';

// Hash the exact request we send. A change to the delivery settings must
// invalidate both published recordings and still-unpublished cached takes.
export function recordingRequest(voiceId, input) {
  return {
    endpoint: 'text-to-speech/' + encodeURIComponent(voiceId) + '/with-timestamps?output_format=mp3_44100_128',
    body: { text: input, model_id: model, language_code: 'en', voice_settings: { stability: 0.5 } },
  };
}

/** Build both the generation plan and the independent list of required recordings. */
export function survivorLines() {
  const lines = [];
  const voices = new Set();
  function add(actor, suffix, value, original = false) {
    const lineId = 'npc.' + actor + '.' + suffix;
    const text = value.trim();
    const { name: voice, voiceId } = cast[actor];
    // Tags are per sentence. They never enter the visible or fallback text.
    const delivery = directions[lineId];
    const tags = Array.isArray(delivery) ? delivery : [delivery];
    const sentences = text.split(/(?<=[.!?]) /);
    if (tags.length > sentences.length) throw new Error('Check acting directions for ' + lineId);
    const input = sentences.map((sentence, i) => [tags[i], sentence].filter(Boolean).join(' ')).join(' ');
    const generationHash = original
      ? shortHash([model, voiceId, input].join('\n'))
      : shortHash(JSON.stringify(recordingRequest(voiceId, input)));
    lines.push({ lineId, voice, voiceId, text, input, textHash: shortHash(text), generationHash, original });
  }
  for (const npc of load('npcs').npcs) {
    const voice = cast[npc.id];
    if (!voice?.voiceId || !voice.name || voices.has(voice.voiceId))
      throw new Error('Assign a distinct voice to ' + npc.id);
    voices.add(voice.voiceId);
    for (const [key, slug] of Object.entries(stages)) {
      npc[key].forEach(({ speaker, text }, i) => {
        if (!speaker || text.includes('{{')) return;
        add(npc.id, slug + '.' + i, text, npc.id === 'martha' && key === 'firstMeet' && i === 0);
      });
    }
  }
  const hint = load('dialogue').marthaHint;
  if (!hint.template.endsWith('{rooms}')) throw new Error('Place {rooms} at the end of the hint.');
  add('martha', 'hint.intro', hint.template.slice(0, -7));
  load('sites').scriptorium.roomNames.forEach((room, i) =>
    add('martha', 'hint.room.' + i, room[0].toUpperCase() + room.slice(1) + '.'),
  );
  add('martha', 'hint.fallback', hint.fallback);
  const { narrator, readingRoom, alexandria } = load('gameloop').prologue;
  const text = [narrator, readingRoom, alexandria].join(' ');
  const voice = 'George, Laura, Chris';
  lines.push({
    lineId: 'prologue.transmission',
    original: true,
    text,
    voice,
    textHash: shortHash(text),
    generationHash: shortHash([model, voice, text].join('\n')),
  });
  for (const id of Object.keys(directions)) {
    if (!lines.some((line) => line.lineId === id)) throw new Error('Unused acting direction for ' + id);
  }
  return lines;
}
