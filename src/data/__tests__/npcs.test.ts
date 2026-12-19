import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { VoiceManifest } from '@/utils/voiceManifest';
import { describe, it, expect } from 'vitest';
import { EXPEDITION_THEMES } from '@/game/expeditions/themes';
import shipCrew from '../../../public/content/ship-crew.json';
import { marthaBookHint, yamlToNPC } from '../npcs';
import type { DialogueContentYaml, NPCYaml } from '@/utils/contentLoader';

const sampleNPCYaml: NPCYaml = {
  id: 'martha',
  name: 'Martha Penrose',
  role: 'Head librarian',
  themeIds: ['scriptorium'],
  firstMeet: [
    { speaker: 'Martha', text: 'Oh! A visitor from the sky.' },
    { text: 'She adjusts her glasses.' },
    { speaker: 'Martha', text: 'Are you looking for books too?' },
  ],
  return: [{ speaker: 'Martha', text: 'Welcome back, dear.' }],
  returnWithClue: [{ speaker: 'Martha', text: 'That card is the shelf mark that never existed.' }],
  postVault: [{ speaker: 'Martha', text: 'The archive safe opened at last.' }],
};

describe('yamlToNPC', () => {
  it('preserves the index of every authored line, including unvoiced directions', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.firstMeet.map((line) => line.voiceLineId)).toEqual([
      'npc.martha.first-meet.0',
      undefined,
      'npc.martha.first-meet.2',
    ]);
    expect(npc.return[0].voiceLineId).toBe('npc.martha.return.0');
    expect(npc.returnWithClue[0].voiceLineId).toBe('npc.martha.return-with-clue.0');
    expect(npc.postVault[0].voiceLineId).toBe('npc.martha.post-vault.0');
  });

  it('leaves custom dialogue with runtime substitutions unvoiced', () => {
    const npc = yamlToNPC({
      ...sampleNPCYaml,
      return: [{ speaker: 'Martha', text: 'Check {{eli_room}}.' }],
    });
    expect(npc.return[0].voiceLineId).toBeUndefined();
  });

  it('maps id and name from YAML', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.id).toBe('martha');
    expect(npc.name).toBe('Martha Penrose');
    expect(npc.role).toBe('Head librarian');
    expect(npc.themeIds).toEqual(['scriptorium']);
  });

  it('converts firstMeet dialogue lines preserving speaker and text', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.firstMeet).toHaveLength(3);
    expect(npc.firstMeet[0]).toMatchObject({ speaker: 'Martha', text: 'Oh! A visitor from the sky.' });
  });

  it('handles lines without a speaker (narration)', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.firstMeet[1].speaker).toBeUndefined();
    expect(npc.firstMeet[1].text).toBe('She adjusts her glasses.');
  });

  it('converts return dialogue lines', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.return).toHaveLength(1);
    expect(npc.return[0]).toMatchObject({ speaker: 'Martha', text: 'Welcome back, dear.' });
  });

  it('converts post-vault dialogue lines', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.postVault).toMatchObject([{ speaker: 'Martha', text: 'The archive safe opened at last.' }]);
  });

  it('converts clue-in-hand dialogue lines', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.returnWithClue).toMatchObject([
      { speaker: 'Martha', text: 'That card is the shelf mark that never existed.' },
    ]);
  });

  it('handles empty dialogue arrays', () => {
    const minimal: NPCYaml = {
      id: 'ghost',
      name: 'Ghost',
      role: 'Echo',
      themeIds: ['cathedral'],
      firstMeet: [],
      return: [],
      returnWithClue: [],
      postVault: [],
    };
    const npc = yamlToNPC(minimal);
    expect(npc.firstMeet).toEqual([]);
    expect(npc.return).toEqual([]);
  });
});

describe('Martha’s changing room hint', () => {
  const hint = { template: 'Look here. {rooms}', fallback: 'Try the archives.' };

  it('reads only the remaining rooms in order, with one article and one clip per room', () => {
    expect(marthaBookHint(['the west stacks', 'the west stacks', 'the reading room'], hint)).toEqual({
      speaker: 'Martha',
      text: 'Look here. The west stacks. The reading room.',
      voiceLineId: ['npc.martha.hint.intro', 'npc.martha.hint.room.6', 'npc.martha.hint.room.2'],
    });
    expect(marthaBookHint([], hint)).toEqual({
      speaker: 'Martha',
      text: hint.fallback,
      voiceLineId: 'npc.martha.hint.fallback',
    });
  });

  it('keeps the actual room instead of playing a partial hint for a new area', () => {
    expect(marthaBookHint(['the west stacks', 'an unknown alcove'], hint)).toEqual({
      speaker: 'Martha',
      text: 'Look here. The west stacks. An unknown alcove.',
    });
  });
});

it('matches the text and distinct voice of every survivor and crew member', () => {
  const { npcs }: { npcs: NPCYaml[] } = parse(readFileSync('public/content/npcs.yaml', 'utf8'));
  const { marthaHint }: DialogueContentYaml = parse(readFileSync('public/content/dialogue.yaml', 'utf8'));
  const { clips }: VoiceManifest = JSON.parse(readFileSync('public/audio/voices/manifest.json', 'utf8'));
  const recordings = clips.filter(({ lineId }) => lineId.startsWith('npc.'));
  const hash = (text: string) => createHash('sha256').update(text.trim()).digest('hex').slice(0, 16);
  const spoken = new Map<string, string>();
  function record(id: string, text: string) {
    expect(spoken.has(id), id).toBe(false);
    spoken.set(id, hash(text));
  }

  const actors = new Set<string>();
  function checkActor(id: string, name: string) {
    const prefixes = id === 'captain' ? ['npc.captain.', 'npc.venn.'] : [`npc.${id}.`];
    const voices = new Set(
      recordings.filter((clip) => prefixes.some((prefix) => clip.lineId.startsWith(prefix))).map((clip) => clip.voice),
    );
    expect(voices.size, name).toBe(1);
    const [voice] = voices;
    expect(actors.has(voice), name).toBe(false);
    actors.add(voice);
  }

  for (const npc of npcs.map(yamlToNPC)) {
    const parts = [...npc.firstMeet, ...npc.return, ...npc.returnWithClue, ...npc.postVault];
    for (const { voiceLineId, text, speaker } of parts) {
      if (!speaker || text.includes('{{')) continue;
      if (typeof voiceLineId !== 'string') throw new Error(`Missing voice ID for ${npc.name}: ${text}`);
      record(voiceLineId, text);
    }
    checkActor(npc.id, npc.name);
  }
  const { guide, ...aboard } = shipCrew;
  for (const [key, text] of Object.entries(guide)) {
    const id = 'nav.ship.guide.' + key;
    expect(clips.find(({ lineId }) => lineId === id), id).toMatchObject({ voice: 'George', textHash: hash(text) });
  }
  for (const [actor, script] of Object.entries(aboard)) {
    for (const [key, text] of Object.entries(script)) record(`npc.${actor}.${key}`, text);
    // Kit also has archive greetings. Venn also has intercom notices.
    if (actor !== 'kit' && actor !== 'venn') checkActor(actor, actor);
  }
  const crew = { kit: 'bookbinder', felix: 'felix', captain: 'captain' };
  for (const [actor, file] of Object.entries(crew)) {
    const script: Record<string, string> = JSON.parse(readFileSync(`public/content/${file}.json`, 'utf8'));
    for (const [key, text] of Object.entries(script)) record(`npc.${actor}.${key}`, text);
    checkActor(actor, actor);
  }
  const reply = recordings.find(({ lineId }) => lineId === 'npc.felix.radio');
  expect(reply?.voice).toBe('Chris');
  for (const clip of recordings.filter(({ lineId }) => lineId.startsWith('npc.captain.'))) {
    // The intercom leaves captions in place for the full recording.
    expect(clip.durationMs, clip.lineId).toBeGreaterThan(0);
  }

  record('npc.martha.hint.fallback', marthaHint.fallback);
  record('npc.martha.hint.intro', marthaHint.template.replace('{rooms}', ''));
  EXPEDITION_THEMES.scriptorium.roomNames.forEach((room, index) => {
    const spokenRoom = marthaBookHint([room], marthaHint).text.slice(marthaHint.template.indexOf('{rooms}'));
    record(`npc.martha.hint.room.${index}`, spokenRoom);
  });
  expect(spoken).toEqual(new Map(recordings.map(({ lineId, textHash }) => [lineId, textHash])));
});
