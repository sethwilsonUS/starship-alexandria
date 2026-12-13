import type { ThemeId } from '../expeditions/types';
import type { Artifact } from '@/data/artifacts';

/** An object's home is a catalog property. Older saves already store its stable ID. */
const cabinets: Partial<Record<ThemeId, readonly string[]>> = {
  scriptorium: ['artifact-glasses', 'artifact-drawing'],
  cathedral: ['artifact-music-box', 'artifact-locket'],
  university: ['artifact-chess-piece', 'artifact-pocket-watch'],
  gardens: ['artifact-pressed-flower', 'artifact-letter'],
};

export function cabinetFor(id: string) {
  return (Object.keys(cabinets) as ThemeId[]).find((theme) => cabinets[theme]?.includes(id));
}

export function nextKeepsake(theme: ThemeId, artifacts: Artifact[], collected: string[]) {
  for (const id of cabinets[theme] ?? []) {
    const item = artifacts.find((a) => a.id === id);
    if (item && !collected.includes(id)) return item;
  }
  return null;
}
