import type { ExpeditionTheme, ThemeId } from '@/game/expeditions/types';

const base = '/lamplight/objects/';
const common = ['book', 'journal', 'map', 'transporter'] as const;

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

export function objectArt({ id, vault }: ExpeditionTheme) {
  const picture = (kind: ObjectKind, open = false) => ({
    key: objectKey(kind, id, open),
    url: base + nameFor(kind, id, open) + '.png',
    width: 256,
    height: 256,
  });
  const pictures = common.map((kind) => picture(kind));
  if (vault) pictures.push(picture('clue'), picture('vault'), picture('vault', true));
  return pictures;
}
