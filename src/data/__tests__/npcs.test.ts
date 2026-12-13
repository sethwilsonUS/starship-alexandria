import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { VoiceManifest } from '@/utils/voiceManifest';
import { describe, it, expect } from 'vitest';
import { yamlToNPC } from '../npcs';
import type { NPCYaml } from '@/utils/contentLoader';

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
  return: [
    { speaker: 'Martha', text: 'Welcome back, dear.' },
  ],
  returnWithClue: [
    { speaker: 'Martha', text: 'That card is the shelf mark that never existed.' },
  ],
  postVault: [
    { speaker: 'Martha', text: 'The archive safe opened at last.' },
  ],
};

describe('yamlToNPC', () => {
  it('only assigns recorded voice IDs to opted-in greetings', () => {
    const npc = yamlToNPC({ ...sampleNPCYaml, recordedGreeting: true });
    expect(npc.firstMeet.map((line) => line.voiceLineId)).toEqual([
      'npc.martha.first-meet.0',
      'npc.martha.first-meet.1',
      'npc.martha.first-meet.2',
    ]);
    expect(npc.return[0]).not.toHaveProperty('voiceLineId');
  });

  it('routes unrecorded introductions through normal browser narration', () => {
    for (const recordedGreeting of [undefined, false]) {
      const npc = yamlToNPC({ ...sampleNPCYaml, recordedGreeting });
      expect(npc.firstMeet.every((line) => line.voiceLineId === undefined)).toBe(true);
    }
  });

  it('matches each shipped recording with the introduction heard in game', () => {
    const { npcs }: { npcs: NPCYaml[] } = parse(readFileSync('public/content/npcs.yaml', 'utf8'));
    const { clips }: VoiceManifest = JSON.parse(readFileSync('public/audio/voices/manifest.json', 'utf8'));
    const recordings = clips.filter(({ lineId }) => /^npc\.[^.]+\.first-meet\.\d+$/.test(lineId));
    const spoken = new Map<string, string>();
    for (const line of npcs.flatMap((npc) => yamlToNPC(npc).firstMeet)) {
      if (!line.voiceLineId) continue;
      const hash = createHash('sha256').update(line.text.trim()).digest('hex').slice(0, 16);
      spoken.set(line.voiceLineId, hash);
    }
    expect(spoken).toEqual(new Map(recordings.map(({ lineId, textHash }) => [lineId, textHash])));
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
    expect(npc.firstMeet[0]).toEqual({ speaker: 'Martha', text: 'Oh! A visitor from the sky.' });
  });

  it('handles lines without a speaker (narration)', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.firstMeet[1].speaker).toBeUndefined();
    expect(npc.firstMeet[1].text).toBe('She adjusts her glasses.');
  });

  it('converts return dialogue lines', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.return).toHaveLength(1);
    expect(npc.return[0]).toEqual({ speaker: 'Martha', text: 'Welcome back, dear.' });
  });

  it('converts post-vault dialogue lines', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.postVault).toEqual([
      { speaker: 'Martha', text: 'The archive safe opened at last.' },
    ]);
  });

  it('converts clue-in-hand dialogue lines', () => {
    const npc = yamlToNPC(sampleNPCYaml);
    expect(npc.returnWithClue).toEqual([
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
