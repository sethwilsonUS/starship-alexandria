/**
 * NPC definitions: name, dialogue trees.
 * Content is loaded from the canonical public/content/npcs.yaml.
 */

import type { DialogueLine } from '@/types/store';
import { EXPEDITION_THEMES } from '@/game/expeditions/themes';
import type { ContentThemeId } from '@/types/content';
import {
  getAllNPCs,
  getNPCById as getContentNPCById,
  type DialogueContentYaml,
  type NPCYaml,
} from '@/utils/contentLoader';

export interface NPC {
  id: string;
  name: string;
  role: string;
  themeIds: ContentThemeId[];
  firstMeet: DialogueLine[];
  return: DialogueLine[];
  /** Spoken while the vault clue is in hand and the vault is still sealed. */
  returnWithClue: DialogueLine[];
  postVault: DialogueLine[];
}

export function yamlToNPC(yaml: NPCYaml): NPC {
  const lines = (stage: string, entries: NPCYaml['firstMeet']): DialogueLine[] =>
    entries.map(({ speaker, text }, index) => ({
      speaker,
      text,
      // A stage direction with no speaker is still read by browser narration.
      ...(speaker && !text.includes('{{') ? { voiceLineId: `npc.${yaml.id}.${stage}.${index}` } : {}),
    }));

  return {
    id: yaml.id,
    name: yaml.name,
    role: yaml.role,
    themeIds: [...yaml.themeIds],
    firstMeet: lines('first-meet', yaml.firstMeet),
    return: lines('return', yaml.return),
    returnWithClue: lines('return-with-clue', yaml.returnWithClue),
    postVault: lines('post-vault', yaml.postVault),
  };
}

/** The recorded room order comes from sites.yaml. Speak only rooms that still contain pages. */
export function marthaBookHint(
  roomNames: readonly string[],
  hint: DialogueContentYaml['marthaHint'],
): DialogueLine {
  if (!roomNames.length) {
    return { speaker: 'Martha', text: hint.fallback, voiceLineId: 'npc.martha.hint.fallback' };
  }
  const rooms = [...new Set(roomNames)];
  const roomText = rooms.map((name) => name.charAt(0).toUpperCase() + name.slice(1) + '.').join(' ');
  const text = hint.template.replace('{rooms}', roomText);
  const indexes = rooms.map((name) => EXPEDITION_THEMES.scriptorium.roomNames.indexOf(name));
  // A custom area should use browser speech rather than an unrelated recording.
  if (indexes.includes(-1)) return { speaker: 'Martha', text };
  return {
    speaker: 'Martha',
    text,
    voiceLineId: ['npc.martha.hint.intro', ...indexes.map((index) => `npc.martha.hint.room.${index}`)],
  };
}

export async function loadNPCCatalog(): Promise<NPC[]> {
  const npcs = await getAllNPCs();
  return npcs.map(yamlToNPC);
}

export async function getNPCById(id: string): Promise<NPC | undefined> {
  const yaml = await getContentNPCById(id);
  return yaml ? yamlToNPC(yaml) : undefined;
}

// Phaser scenes use this catalog only after BootScene has loaded canonical content.
let _cachedCatalog: NPC[] | null = null;

export function setCachedNPCCatalog(npcs: NPC[]): void {
  _cachedCatalog = npcs;
}

export function getNPCCatalogSync(): NPC[] {
  if (!_cachedCatalog) {
    throw new Error('NPC_CATALOG not loaded. Call loadNPCCatalog() first or use async getNPCById().');
  }
  return _cachedCatalog;
}

export function getNPCByIdSync(id: string): NPC | undefined {
  return getNPCCatalogSync().find((n) => n.id === id);
}

export function getNPCsForThemeSync(themeId: ContentThemeId): NPC[] {
  return getNPCCatalogSync().filter((npc) => npc.themeIds.includes(themeId));
}
