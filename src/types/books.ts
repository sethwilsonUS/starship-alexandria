import type { ContentThemeId, ProseLines, PublicDomainSource } from './content';

/** BookFragment is an included excerpt presented in the player's library. */

export interface BookFragment {
  id: string;
  bookId: string;
  label: string; // e.g. "Canto I"
  order: number;
  text: string; // Full text from Project Gutenberg
  /** Available for catalog-loaded excerpts; optional on legacy save fixtures. */
  sourceLocation?: string;
  themeAffinities?: ContentThemeId[];
  proseLines?: ProseLines;
  editorialContext?: string;
}

/** Canonical, fully loaded catalog work presented by the data adapter. */
export interface Book {
  id: string;
  title: string;
  author: string;
  /** The ship archivist's personal note, shown once the work reaches the shelf. */
  archivistNote: string;
  source: PublicDomainSource;
  includedFragmentCount: number;
  fragments: FragmentDef[];
}

/** Canonical excerpt definition after its public/content text has loaded. */
export interface FragmentDef {
  id: string;
  bookId: string;
  label: string;
  order: number;
  text: string;
  sourceLocation: string;
  themeAffinities: ContentThemeId[];
  proseLines?: ProseLines;
  editorialContext?: string;
}
