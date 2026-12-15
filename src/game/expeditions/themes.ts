import { EXPEDITION_THEME_IDS, type ExpeditionTheme, type ThemeId } from './types';
import { SeededRandom } from './rng';
import { EXPEDITION_THEMES } from './contentIndex';

export { EXPEDITION_THEME_IDS } from './types';
export { EXPEDITION_THEMES, DEFAULT_FRAGMENT_CATALOG } from './contentIndex';

// Mix neighborhood stops into each row. Surprise me draws from the stable
// registry so rearranging cards never changes a seeded choice.
export const TRANSPORTER_ORDER: readonly ThemeId[] = [
  'library', 'scriptorium', 'cathedral',
  'gardens', 'depot', 'theatre',
  'observatory', 'school', 'caravan',
  'harbor', 'rec', 'university',
];

export function isThemeId(value: string): value is ThemeId {
  return (EXPEDITION_THEME_IDS as readonly string[]).includes(value);
}

export function getExpeditionTheme(themeId: ThemeId): ExpeditionTheme {
  return EXPEDITION_THEMES[themeId];
}

export function chooseSurpriseTheme(seed: string, previousThemeId?: ThemeId | null): ThemeId {
  const eligible = previousThemeId
    ? EXPEDITION_THEME_IDS.filter((themeId) => themeId !== previousThemeId)
    : [...EXPEDITION_THEME_IDS];
  return new SeededRandom(`${seed}|surprise`).pick(eligible) ?? EXPEDITION_THEME_IDS[0];
}
