/** Destination identifiers shared by narrative content and expedition generation. */
export const CONTENT_THEME_IDS = [
  'scriptorium',
  'cathedral',
  'university',
  'gardens',
  'harbor', 'theatre', 'observatory', 'caravan',
  'school', 'library', 'rec', 'depot',
] as const;

export type ContentThemeId = (typeof CONTENT_THEME_IDS)[number];

/** Inclusive, one-based source lines forming each fixed-width prose paragraph. */
export type ProseLines = [first: number, last: number][];

/** Provenance retained with every public-domain work in the catalog. */
export interface PublicDomainSource {
  provider: 'Project Gutenberg';
  ebookNumber: number;
  edition: string;
  url: string;
  publicDomainNote: 'Public domain in the USA';
}
