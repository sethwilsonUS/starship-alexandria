import {
  EXPEDITION_THEMES,
  EXPEDITION_THEME_IDS as themeIds,
  DEFAULT_FRAGMENT_CATALOG,
} from '@/game/expeditions/themes';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

const contentRoot = path.resolve(process.cwd(), 'public', 'content');

type Catalog = {
  books: Array<{
    id: string;
    totalFragments?: number;
    source: {
      provider: string;
      ebookNumber: number;
      edition: string;
      url: string;
      publicDomainNote: string;
    };
    fragments: Array<{
      id: string;
      textFile: string;
      sourceLocation: string;
      themeAffinities: string[];
      editorialContext?: string;
    }>;
  }>;
};

type NPCContent = {
  npcs: Array<{
    id: string;
    themeIds: string[];
    postVault?: Array<{ text: string }>;
  }>;
};

type VaultContent = {
  vaults: Array<{
    id: string;
    themeId: string;
    clue: { id: string; lines: Array<{ text: string }> };
  }>;
};

type JournalContent = {
  journals: Array<{ id: string; themeIds: string[] }>;
};

function readYaml<T>(filename: string): T {
  return parseYaml(readFileSync(path.join(contentRoot, filename), 'utf8')) as T;
}

describe('the shipped literary catalog', () => {
  it('covers every sourced excerpt in the synchronous expedition index', () => {
    const catalog = readYaml<Catalog>('books.yaml');
    const fragments = catalog.books.flatMap((book) => book.fragments);

    expect(fragments.length).toBeGreaterThanOrEqual(155);
    expect(catalog.books.length).toBeGreaterThanOrEqual(32);
    expect(DEFAULT_FRAGMENT_CATALOG, 'Run node scripts/refresh-game-index.mjs').toEqual(
      fragments.map(({ id, themeAffinities }) => ({ id, themeIds: themeAffinities })),
    );
    expect(catalog.books.find((book) => book.id === 'canterbury')?.fragments.map((page) => page.id)).toEqual(
      expect.arrayContaining([
        'canterbury-general-prologue',
        'canterbury-knights-tale',
        'canterbury-millers-tale',
        'canterbury-wife-of-bath',
      ]),
    );
    expect(catalog.books.map((book) => book.id)).toEqual(
      expect.arrayContaining([
        'paradise-lost',
        'canterbury',
        'faerie-queene',
        'frankenstein',
        'vindication',
        'douglass-narrative',
      ]),
    );
    expect(catalog.books.every((book) => book.totalFragments === undefined)).toBe(true);
  });

  it('provides source provenance and valid destination affinities for every excerpt', () => {
    const catalog = readYaml<Catalog>('books.yaml');

    for (const book of catalog.books) {
      expect(book.source.provider).toBe('Project Gutenberg');
      expect(book.source.ebookNumber).toBeGreaterThan(0);
      expect(book.source.url).toBe(`https://www.gutenberg.org/ebooks/${book.source.ebookNumber}`);
      expect(book.source.edition.length).toBeGreaterThan(0);
      expect(book.source.publicDomainNote).toBe('Public domain in the USA');

      for (const fragment of book.fragments) {
        expect(fragment.sourceLocation.length).toBeGreaterThan(0);
        expect(fragment.themeAffinities.length).toBeGreaterThan(0);
        expect(fragment.themeAffinities.every((id) => themeIds.includes(id as never))).toBe(true);

        const text = readFileSync(path.join(contentRoot, 'texts', fragment.textFile), 'utf8');
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text).not.toMatch(/START OF THE PROJECT GUTENBERG|END OF THE PROJECT GUTENBERG/i);
      }
    }
  });
});

describe('the shipped destination characters and vaults', () => {
  it('keeps the synchronous theme registry in step with the writers’ field notes', () => {
    expect(EXPEDITION_THEMES, 'Run node scripts/refresh-game-index.mjs').toEqual(readYaml('sites.yaml'));
    for (const [id, site] of Object.entries(EXPEDITION_THEMES)) {
      expect(site.id).toBe(id);
      if (site.vault) expect(site.roomNames).toContain(site.vault.preferredZoneName);
      for (const [npc, room] of Object.entries(site.workplaces ?? {})) {
        expect(site.npcIds).toContain(npc);
        expect(site.roomNames).toContain(room);
      }
    }
  });

  it('offers exactly two distinct NPCs with appropriate dialogue per destination', () => {
    const { npcs } = readYaml<NPCContent>('npcs.yaml');

    expect(npcs).toHaveLength(themeIds.length * 2);
    for (const themeId of themeIds) {
      const pool = npcs.filter((npc) => npc.themeIds.includes(themeId));
      expect(pool.map((npc) => npc.id).sort()).toEqual([...EXPEDITION_THEMES[themeId].npcIds].sort());
      expect(new Set(pool.map((npc) => npc.id)).size).toBe(2);
      for (const npc of pool) {
        expect(Boolean(npc.postVault?.length)).toBe(Boolean(EXPEDITION_THEMES[themeId].vault));
      }
    }
  });

  it('provides the journal IDs consumed by every destination registry entry', () => {
    const { journals } = readYaml<JournalContent>('journals.yaml');
    const idsByTheme = Object.fromEntries(
      themeIds.map((themeId) => [
        themeId,
        journals.filter((journal) => journal.themeIds.includes(themeId)).map((journal) => journal.id),
      ]),
    );

    for (const id of themeIds) {
      expect(idsByTheme[id]).toEqual(expect.arrayContaining([...EXPEDITION_THEMES[id].journalIds]));
    }
  });

  it('defines one unique clue-bearing vault for each site that has one', () => {
    const { vaults } = readYaml<VaultContent>('vaults.yaml');

    const vaultSites = themeIds.filter((id) => EXPEDITION_THEMES[id].vault);
    expect(vaults).toHaveLength(8);
    for (const id of vaultSites) {
      const definition = EXPEDITION_THEMES[id].vault;
      const vault = vaults.find((v) => v.themeId === id);
      expect(vault?.id).toEqual(definition?.contentId);
      expect(vault?.clue.id).toEqual(definition?.clueContentId);
    }
    expect(vaults.map((vault) => vault.themeId).sort()).toEqual(vaultSites.sort());
    expect(new Set(vaults.map((vault) => vault.id)).size).toBe(vaultSites.length);
    expect(new Set(vaults.map((vault) => vault.clue.id)).size).toBe(vaultSites.length);
    expect(vaults.every((vault) => vault.clue.lines.some((line) => line.text.includes('{code}')))).toBe(true);
  });
});
