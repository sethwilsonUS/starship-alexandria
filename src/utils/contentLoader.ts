/**
 * Content loader: loads YAML content files and text files at runtime.
 * This allows narrative content to be edited without touching TypeScript code.
 */

import { parse as parseYaml } from 'yaml';
import { transporterLine } from '@/content/storyScript.mjs';
import type { ContentThemeId, ProseLines, PublicDomainSource } from '@/types/content';

// ─────────────────────────────────────────────────────────────────────────────
// Types for YAML content structures
// ─────────────────────────────────────────────────────────────────────────────

export interface DialogueLineYaml {
  speaker?: string;
  text: string;
  voiceLineId?: string;
}

export interface NPCYaml {
  id: string;
  name: string;
  role: string;
  themeIds: ContentThemeId[];
  firstMeet: DialogueLineYaml[];
  return: DialogueLineYaml[];
  /** Spoken while the vault clue is in hand and the vault is still sealed. */
  returnWithClue?: DialogueLineYaml[];
  postVault?: DialogueLineYaml[];
}

export interface JournalYaml {
  id: string;
  title: string;
  themeIds: ContentThemeId[];
  lines: DialogueLineYaml[];
}

export interface FragmentYaml {
  id: string;
  label: string;
  order: number;
  textFile: string;
  proseLines?: ProseLines;
  sourceLocation: string;
  themeAffinities: ContentThemeId[];
  editorialContext?: string;
}

export interface BookYaml {
  id: string;
  title: string;
  author: string;
  /** The ship archivist's personal note, shown once the work reaches the shelf. */
  archivistNote: string;
  source: PublicDomainSource;
  /** Derived from fragments; never stored in books.yaml. */
  includedFragmentCount: number;
  fragments: FragmentYaml[];
}

type StoredBookYaml = Omit<BookYaml, 'includedFragmentCount'>;

export interface DialogueChoiceYaml {
  label: string;
  key: string;
  action: string;
}

export interface TransporterDialogueYaml {
  text: string;
  voiceLineId?: string;
  choices: DialogueChoiceYaml[];
}

export interface DialogueContentYaml {
  transporter: {
    noFragments: TransporterDialogueYaml;
    fragmentsRemaining: TransporterDialogueYaml;
    allCollected: TransporterDialogueYaml;
  };
  marthaHint: {
    template: string;
    fallback: string;
  };
}

export interface ArtifactYaml {
  id: string;
  name: string;
  description: string;
}

export interface GameloopDialogueLineYaml {
  text: string;
  voiceLineId?: string;
  choices?: DialogueChoiceYaml[];
}

export interface GameloopYaml {
  prologue: {
    narrator: string;
    readingRoom: string;
    alexandria: string;
  };
  archive: { emptyCuriosities: string };
  victory: {
    lines: GameloopDialogueLineYaml[];
  };
}

export interface VaultYaml {
  id: string;
  themeId: ContentThemeId;
  name: string;
  clue: {
    id: string;
    title: string;
    lines: GameloopDialogueLineYaml[];
  };
  dialogue: {
    locked: GameloopDialogueLineYaml[];
    opening: GameloopDialogueLineYaml[];
    opened: GameloopDialogueLineYaml[];
  };
  exhaustedReward: {
    journalTitle: string;
    journalText: string;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Cache for loaded content
// ─────────────────────────────────────────────────────────────────────────────

let npcsCache: NPCYaml[] | null = null;
let journalsCache: JournalYaml[] | null = null;
let booksCache: BookYaml[] | null = null;
let dialogueCache: DialogueContentYaml | null = null;
let artifactsCache: ArtifactYaml[] | null = null;
let gameloopCache: GameloopYaml | null = null;
let vaultsCache: VaultYaml[] | null = null;
const textFileCache: Map<string, string> = new Map();

// ─────────────────────────────────────────────────────────────────────────────
// Content loading functions
// ─────────────────────────────────────────────────────────────────────────────

async function fetchYaml<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status}`);
  }
  const text = await response.text();
  try {
    return parseYaml(text) as T;
  } catch {
    throw new Error(`Invalid content in ${path}`);
  }
}

async function fetchCatalog<T extends { id: string }>(name: string): Promise<T[]> {
  const path = `/content/${name}.yaml`;
  const data = await fetchYaml<Record<string, T[]>>(path);
  const items = data?.[name];
  if (!Array.isArray(items) || !items.length || items.some((item) => !item?.id)) {
    throw new Error(`Invalid catalog in ${path}`);
  }
  return items;
}

async function fetchText(path: string): Promise<string> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status}`);
  }
  return response.text();
}

// ─────────────────────────────────────────────────────────────────────────────
// NPCs
// ─────────────────────────────────────────────────────────────────────────────

export async function loadNPCs(): Promise<NPCYaml[]> {
  if (npcsCache) return npcsCache;
  npcsCache = await fetchCatalog<NPCYaml>('npcs');
  return npcsCache;
}

export async function getNPCById(id: string): Promise<NPCYaml | undefined> {
  const npcs = await loadNPCs();
  return npcs.find((n) => n.id === id);
}

export async function getAllNPCs(): Promise<NPCYaml[]> {
  return loadNPCs();
}

export async function getNPCsForTheme(themeId: ContentThemeId): Promise<NPCYaml[]> {
  const npcs = await loadNPCs();
  return npcs.filter((npc) => npc.themeIds.includes(themeId));
}

// ─────────────────────────────────────────────────────────────────────────────
// Journals
// ─────────────────────────────────────────────────────────────────────────────

export async function loadJournals(): Promise<JournalYaml[]> {
  if (journalsCache) return journalsCache;
  journalsCache = await fetchCatalog<JournalYaml>('journals');
  return journalsCache;
}

export async function getJournalById(id: string): Promise<JournalYaml | undefined> {
  const journals = await loadJournals();
  return journals.find((j) => j.id === id);
}

export async function getRandomJournalEntries(count: number): Promise<JournalYaml[]> {
  const journals = await loadJournals();
  const shuffled = [...journals].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

export async function getJournalsForTheme(themeId: ContentThemeId): Promise<JournalYaml[]> {
  const journals = await loadJournals();
  return journals.filter((journal) => journal.themeIds.includes(themeId));
}

// ─────────────────────────────────────────────────────────────────────────────
// Books & Fragments
// ─────────────────────────────────────────────────────────────────────────────

export async function loadBooks(): Promise<BookYaml[]> {
  if (booksCache) return booksCache;
  const books = await fetchCatalog<StoredBookYaml>('books');
  if (books.some(({ fragments }) => !Array.isArray(fragments) || !fragments.length ||
    fragments.some((page) => !page?.id || !page.textFile || !Array.isArray(page.themeAffinities)))) {
    throw new Error('Invalid fragments in /content/books.yaml');
  }
  booksCache = books.map((book) => ({
    ...book,
    includedFragmentCount: book.fragments.length,
  }));
  return booksCache;
}

export async function getBookById(id: string): Promise<BookYaml | undefined> {
  const books = await loadBooks();
  return books.find((b) => b.id === id);
}

export async function getAllBooks(): Promise<BookYaml[]> {
  return loadBooks();
}

export async function loadFragmentText(textFile: string): Promise<string> {
  if (textFileCache.has(textFile)) {
    return textFileCache.get(textFile)!;
  }
  const text = await fetchText(`/content/texts/${textFile}`);
  if (!text.trim()) throw new Error(`Missing fragment text in ${textFile}`);
  textFileCache.set(textFile, text);
  return text;
}

export interface FragmentWithText {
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

export async function getFragmentById(id: string): Promise<FragmentWithText | undefined> {
  const books = await loadBooks();
  for (const book of books) {
    const fragment = book.fragments.find((f) => f.id === id);
    if (fragment) {
      const text = await loadFragmentText(fragment.textFile);
      return {
        id: fragment.id,
        bookId: book.id,
        label: fragment.label,
        order: fragment.order,
        text,
        sourceLocation: fragment.sourceLocation,
        themeAffinities: [...fragment.themeAffinities],
        proseLines: fragment.proseLines,
        editorialContext: fragment.editorialContext,
      };
    }
  }
  return undefined;
}

// Bundling cuts a full catalog sync from one round trip per leaf to one
// request. An older deployment or a custom catalog can still serve loose pages.
async function fetchFragmentBundle(): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetch('/content/fragment-texts');
    return response.ok ? await response.json() : null;
  } catch {
    // loadFragmentText will surface failures for any missing individual file.
    return null;
  }
}

async function warmFragmentCache() {
  if (booksCache?.every((book) => book.fragments.every((page) => textFileCache.has(page.textFile)))) {
    return booksCache;
  }
  const [books, bundle] = await Promise.all([loadBooks(), fetchFragmentBundle()]);
  for (const book of books) {
    for (const { textFile } of book.fragments) {
      const text = bundle?.[textFile];
      if (typeof text === 'string' && text.trim()) textFileCache.set(textFile, text);
      else await loadFragmentText(textFile);
    }
  }
  return books;
}

export async function getAllFragments(): Promise<FragmentWithText[]> {
  const books = await warmFragmentCache();
  const fragments: FragmentWithText[] = [];
  for (const book of books) {
    for (const fragment of book.fragments) {
      const text = await loadFragmentText(fragment.textFile);
      fragments.push({
        id: fragment.id,
        bookId: book.id,
        label: fragment.label,
        order: fragment.order,
        text,
        sourceLocation: fragment.sourceLocation,
        themeAffinities: [...fragment.themeAffinities],
        proseLines: fragment.proseLines,
        editorialContext: fragment.editorialContext,
      });
    }
  }
  return fragments;
}

export async function getRandomFragmentsForMap(count: number): Promise<FragmentWithText[]> {
  const fragments = await getAllFragments();
  const shuffled = [...fragments].sort(() => Math.random() - 0.5);
  const picked: FragmentWithText[] = [];
  const usedBooks = new Set<string>();

  for (const f of shuffled) {
    if (picked.length >= count) break;
    if (usedBooks.has(f.bookId)) continue;
    picked.push(f);
    usedBooks.add(f.bookId);
  }

  if (picked.length < count) {
    const remaining = shuffled.filter((f) => !picked.includes(f));
    while (picked.length < count && remaining.length > 0) {
      picked.push(remaining.pop()!);
    }
  }

  return picked;
}

// ─────────────────────────────────────────────────────────────────────────────
// Dialogue
// ─────────────────────────────────────────────────────────────────────────────

export async function loadDialogue(): Promise<DialogueContentYaml> {
  if (dialogueCache) return dialogueCache;
  const data = await fetchYaml<DialogueContentYaml>('/content/dialogue.yaml');
  if (!data?.transporter?.noFragments?.text || !data.transporter.fragmentsRemaining?.text ||
    !data.transporter.allCollected?.text || !data.marthaHint?.template) {
    throw new Error('Invalid dialogue in /content/dialogue.yaml');
  }
  dialogueCache = data;
  return dialogueCache;
}

export async function getTransporterDialogue(
  newFragmentsThisTrip: number,
  fragmentsRemaining: number
): Promise<{ text: string; voiceLineId?: string; choices?: DialogueChoiceYaml[] }[]> {
  const { transporter } = await loadDialogue();
  return [transporterLine(transporter, newFragmentsThisTrip, fragmentsRemaining)];
}

// ─────────────────────────────────────────────────────────────────────────────
// Artifacts
// ─────────────────────────────────────────────────────────────────────────────

export async function loadArtifacts(): Promise<ArtifactYaml[]> {
  if (artifactsCache) return artifactsCache;
  artifactsCache = await fetchCatalog<ArtifactYaml>('artifacts');
  return artifactsCache;
}

export async function getArtifactById(id: string): Promise<ArtifactYaml | undefined> {
  const artifacts = await loadArtifacts();
  return artifacts.find((a) => a.id === id);
}

export async function getAllArtifacts(): Promise<ArtifactYaml[]> {
  return loadArtifacts();
}

// ─────────────────────────────────────────────────────────────────────────────
// Gameloop (welcome, victory, vault dialogues)
// ─────────────────────────────────────────────────────────────────────────────

export async function loadGameloop(): Promise<GameloopYaml> {
  if (gameloopCache) return gameloopCache;
  const data = await fetchYaml<GameloopYaml>('/content/gameloop.yaml');
  if (!data?.archive?.emptyCuriosities || !data.victory?.lines?.length) {
    throw new Error('Invalid content in /content/gameloop.yaml');
  }
  gameloopCache = data;
  return gameloopCache;
}

// ─────────────────────────────────────────────────────────────────────────────
// Themed vaults
// ─────────────────────────────────────────────────────────────────────────────

export async function loadVaults(): Promise<VaultYaml[]> {
  if (vaultsCache) return vaultsCache;
  vaultsCache = await fetchCatalog<VaultYaml>('vaults');
  return vaultsCache;
}

export async function getVaultByTheme(themeId: ContentThemeId): Promise<VaultYaml | undefined> {
  const vaults = await loadVaults();
  return vaults.find((vault) => vault.themeId === themeId);
}

/** Synchronous access after preloadAllContent has completed. */
export function getVaultByThemeSync(themeId: ContentThemeId): VaultYaml | undefined {
  if (!vaultsCache) {
    throw new Error('Vault content not loaded. Call preloadAllContent() first.');
  }
  return vaultsCache.find((vault) => vault.themeId === themeId);
}

// ─────────────────────────────────────────────────────────────────────────────
// Preload all content (call at game start for better UX)
// ─────────────────────────────────────────────────────────────────────────────

let pendingCatalogs: Promise<void> | undefined;

export function preloadAllContent(): Promise<void> {
  // A remount can join a live boot. Let every cache writer finish before
  // allowing another attempt, even if one of the required catalogs fails.
  return pendingCatalogs ??= Promise.allSettled([
    loadNPCs(),
    loadJournals(),
    warmFragmentCache(),
    loadDialogue(),
    loadArtifacts(),
    loadGameloop(),
    loadVaults(),
  ]).then((results) => {
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) throw failed.reason;
  }).finally(() => {
    pendingCatalogs = undefined;
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Clear cache (useful for hot reload during development)
// ─────────────────────────────────────────────────────────────────────────────

export function clearContentCache(): void {
  npcsCache = null;
  journalsCache = null;
  booksCache = null;
  dialogueCache = null;
  artifactsCache = null;
  gameloopCache = null;
  vaultsCache = null;
  textFileCache.clear();
}
