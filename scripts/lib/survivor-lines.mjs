import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const shortHash = (text) => sha256(text.trim()).slice(0, 16);
const load = (file) => parse(readFileSync('public/content/' + file + '.yaml', 'utf8'));
const cast = JSON.parse(readFileSync(new URL('./survivor-cast.json', import.meta.url)));
const directions = JSON.parse(readFileSync(new URL('./survivor-directions.json', import.meta.url)));
// Spoken spellings for the cast. Keep the printed names in the dialogue,
// captions, fallback text, and transcript hash.
const pronunciations = {
  'npc.lucien.first-meet.2': ['Bea', 'Bee'],
  'npc.felix.jane-eyre': ['Currer', 'Kerr-er'],
  'npc.felix.odyssey': ['Noman', 'No Man'],
  'npc.felix.souls': ['Du Bois', 'Doo Boys'],
};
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
    // Venn is the same captain in person. Only npc.captain.* gets the radio mix.
    const { name: voice, voiceId } = cast[actor === 'venn' ? 'captain' : actor];
    // Tags are per sentence. They never enter the visible or fallback text.
    const delivery = directions[lineId];
    const tags = Array.isArray(delivery) ? delivery : [delivery];
    const pronunciation = pronunciations[lineId];
    const spoken = pronunciation ? text.replace(...pronunciation) : text;
    const sentences = spoken.split(/(?<=[.!?]) /);
    // Some reads cut the last consonant short. A terminal pause lets it
    // resolve before the voice engine stops, without touching the transcript.
    const pause = tags.at(-1) === '[short pause]';
    const cues = pause ? tags.slice(0, -1) : tags;
    if (cues.length > sentences.length) throw new Error('Check acting directions for ' + lineId);
    const directed = sentences.map((sentence, i) => [cues[i], sentence].filter(Boolean).join(' ')).join(' ');
    const input = pause ? directed + ' [short pause]' : directed;
    const generationHash = original
      ? shortHash([model, voiceId, input].join('\n'))
      : shortHash(JSON.stringify(recordingRequest(voiceId, input)));
    lines.push({ lineId, voice, voiceId, text, input, textHash: shortHash(text), generationHash, original });
  }
  function checkVoice(id) {
    const voice = cast[id];
    if (!voice?.voiceId || !voice.name || voices.has(voice.voiceId))
      throw new Error('Assign a distinct voice to ' + id);
    voices.add(voice.voiceId);
  }
  for (const npc of load('npcs').npcs) {
    checkVoice(npc.id);
    for (const [key, slug] of Object.entries(stages)) {
      npc[key]?.forEach(({ speaker, text }, i) => {
        if (!speaker || text.includes('{{')) {
          throw new Error('Add a recorded narration sequence for ' + npc.id + '.' + slug + '.' + i);
        }
        add(npc.id, slug + '.' + i, text, npc.id === 'martha' && key === 'firstMeet' && i === 0);
      });
    }
  }
  // The ship's crew have no expedition stages or destination pools.
  function addCrew(id, script) {
    for (const [key, text] of Object.entries(script)) {
      if (!/^[a-z0-9-]+$/.test(key) || typeof text !== 'string' || !text.trim()) {
        throw new Error('Invalid dialogue for ' + id + '.' + key);
      }
      add(id, key, text);
    }
  }
  for (const [id, file] of Object.entries({ kit: 'bookbinder', felix: 'felix', captain: 'captain' })) {
    checkVoice(id);
    addCrew(id, JSON.parse(readFileSync('public/content/' + file + '.json', 'utf8')));
  }
  const crew = JSON.parse(readFileSync('public/content/ship-crew.json', 'utf8'));
  for (const [id, script] of Object.entries(crew)) {
    if (id === 'guide') continue; // The ship narrator records these with the navigation prompts.
    if (id !== 'kit' && id !== 'venn') checkVoice(id);
    addCrew(id, script);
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
