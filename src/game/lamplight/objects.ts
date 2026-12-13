import type { Scene } from 'phaser';
import type { ThemeId } from '@/game/expeditions/types';

const base = '/lamplight/objects/';
const common = ['book', 'journal', 'map', 'transporter'] as const;
const themes: Record<ThemeId, true> = {
  scriptorium: true,
  cathedral: true,
  university: true,
  gardens: true,
  harbor: true,
  theatre: true,
  observatory: true,
  caravan: true,
};

export type ObjectKind = (typeof common)[number] | 'fragment' | 'vault' | 'clue';

function nameFor(kind: ObjectKind, themeId: ThemeId, open: boolean): string {
  if (kind === 'fragment') return 'book';
  if (kind === 'clue') return 'clue-' + themeId;
  if (kind === 'vault') return 'vault-' + themeId + (open ? '-open' : '');
  return kind;
}

/** Square sprites use a centered origin. The glyph sits beneath the archivist's feet. */
export function objectKey(kind: ObjectKind, themeId: ThemeId, open = false): string {
  return 'lamplight-object-' + nameFor(kind, themeId, open);
}

export function siteArt(themeId: ThemeId): string {
  return base + 'site-' + themeId + '.png';
}

export function preloadObjects(scene: Scene): void {
  const load = (kind: ObjectKind, themeId: ThemeId, open = false) => {
    const key = objectKey(kind, themeId, open);
    if (!scene.textures.exists(key)) scene.load.image(key, base + nameFor(kind, themeId, open) + '.png');
  };
  for (const kind of common) load(kind, 'scriptorium');
  for (const id of Object.keys(themes) as ThemeId[]) {
    load('clue', id);
    load('vault', id);
    load('vault', id, true);
  }
}
