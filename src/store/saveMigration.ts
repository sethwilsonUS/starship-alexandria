import type { BoardFinish } from '@/game/shipProgress';
import { CONTENT_THEME_IDS, type ContentThemeId } from '@/types/content';
import type { BookFragment } from '@/types/books';
import type { ShipStopId } from '@/game/lamplight/shipStops';
import { stops } from '../../public/content/ship-directory.json';
import { emptyInventory, isInventory, type Inventory } from '@/game/inventory';

export type MotionPreference = 'system' | 'reduce' | 'full';
export type SavedThemeId = ContentThemeId;

export interface SavedSettingsV7 {
  narrationEnabled: boolean;
  sfxEnabled: boolean;
  ambienceEnabled: boolean;
  musicEnabled: boolean;
  intercomEnabled: boolean;
  masterVolume: number;
  motionPreference: MotionPreference;
}

export interface SaveV7 {
  schemaVersion: 7;
  player: {
    id: string;
    name: string;
  };
  collectedFragmentIds: string[];
  exploration: {
    visitedMaps: string[];
    discoveredNPCs: string[];
    readJournals: string[];
    collectedArtifacts: string[];
  };
  hasSeenHowToPlay: boolean;
  hasSeenSurfaceHints: boolean;
  settings: SavedSettingsV7;
  previousThemeId: SavedThemeId | null;
}

export const SAVE_VERSION = 8;

export interface SaveV8 extends Omit<SaveV7, 'schemaVersion'> {
  schemaVersion: typeof SAVE_VERSION;
  inventory: Inventory;
  boardFinish?: BoardFinish | null;
  /** Null starts the archivist on the central floor of the archive. */
  lastShipStop: ShipStopId | null;
}

const DEFAULT_SETTINGS: SavedSettingsV7 = {
  narrationEnabled: true,
  sfxEnabled: true,
  ambienceEnabled: true,
  musicEnabled: true,
  intercomEnabled: true,
  masterVolume: 0.7,
  motionPreference: 'system',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function record(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isIdList(value: unknown): boolean {
  return Array.isArray(value) && value.every(isId);
}

function isShipStop(value: unknown): value is ShipStopId {
  return typeof value === 'string' && Object.hasOwn(stops, value);
}

/** Verify the envelope and progression before the forgiving normalizer can drop data. */
export function isSupportedSave(value: unknown): value is { version: number; state: Record<string, unknown> } {
  if (!isRecord(value)) return false;
  const { version, state } = value;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version > SAVE_VERSION) return false;
  if (!isRecord(state)) return false;
  if (state.schemaVersion !== undefined && state.schemaVersion !== version) return false;
  if (version >= 5) {
    if (state.schemaVersion !== version || !isIdList(state.collectedFragmentIds) || 'library' in state) return false;
  } else if (!Array.isArray(state.library)
    || !state.library.every((entry) => isRecord(entry) && isId(entry.id))
    || 'collectedFragmentIds' in state) return false;

  if (version >= 8 && !isInventory(state.inventory)) return false;
  if (version >= 8 && state.boardFinish != null && state.boardFinish !== 'oak' && state.boardFinish !== 'orbits') return false;
  // An early v8 save has an inventory but no stop. Protect saves from
  // another build that knows about a room this one cannot yet restore.
  if (version >= 8 && state.lastShipStop != null && !isShipStop(state.lastShipStop)) return false;

  const { player, exploration, settings } = state;
  if (player !== undefined && (!isRecord(player) || !isId(player.id) || !isId(player.name))) return false;
  if (exploration !== undefined) {
    if (!isRecord(exploration)) return false;
    for (const key of ['visitedMaps', 'discoveredNPCs', 'readJournals', 'collectedArtifacts']) {
      if (key in exploration && !isIdList(exploration[key])) return false;
    }
  }
  if (settings !== undefined) {
    if (!isRecord(settings)) return false;
    for (const key of ['ttsEnabled', 'narrationEnabled', 'sfxEnabled', 'ambienceEnabled', 'musicEnabled', 'intercomEnabled']) {
      if (key in settings && typeof settings[key] !== 'boolean') return false;
    }
    if ('masterVolume' in settings && !Number.isFinite(settings.masterVolume)) return false;
    if ('motionPreference' in settings && !isMotionPreference(settings.motionPreference)) return false;
  }
  return ['hasSeenWelcome', 'hasSeenHowToPlay', 'hasSeenSurfaceHints'].every(
    (key) => !(key in state) || typeof state[key] === 'boolean',
  );
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0))]
    : [];
}

function finiteNumber(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function isThemeId(value: unknown): value is SavedThemeId {
  return CONTENT_THEME_IDS.some((id) => id === value);
}

function isMotionPreference(value: unknown): value is MotionPreference {
  return value === 'system' || value === 'reduce' || value === 'full';
}

export function readSavedSettings(value: unknown): SavedSettingsV7 {
  const oldSettings = record(value);
  const legacyTts = typeof oldSettings.ttsEnabled === 'boolean' ? oldSettings.ttsEnabled : true;
  const narrationEnabled = typeof oldSettings.narrationEnabled === 'boolean'
    ? oldSettings.narrationEnabled
    : legacyTts;

  return {
    narrationEnabled,
    sfxEnabled: typeof oldSettings.sfxEnabled === 'boolean'
      ? oldSettings.sfxEnabled
      : DEFAULT_SETTINGS.sfxEnabled,
    ambienceEnabled: typeof oldSettings.ambienceEnabled === 'boolean'
      ? oldSettings.ambienceEnabled
      : DEFAULT_SETTINGS.ambienceEnabled,
    musicEnabled: typeof oldSettings.musicEnabled === 'boolean'
      ? oldSettings.musicEnabled
      : DEFAULT_SETTINGS.musicEnabled,
    intercomEnabled: typeof oldSettings.intercomEnabled === 'boolean'
      ? oldSettings.intercomEnabled
      : DEFAULT_SETTINGS.intercomEnabled,
    masterVolume: finiteNumber(oldSettings.masterVolume, DEFAULT_SETTINGS.masterVolume, 0, 1),
    motionPreference: isMotionPreference(oldSettings.motionPreference)
      ? oldSettings.motionPreference
      : DEFAULT_SETTINGS.motionPreference,
  };
}

/**
 * Converts every historical persisted shape into the deliberately small v8 save.
 * Active expedition state is intentionally discarded: loading always starts aboard ship.
 */
export function migratePersistedSave(persisted: unknown, version: number): SaveV8 {
  const source = record(persisted);
  const inventory = version < 8 ? emptyInventory() : source.inventory;
  if (!isInventory(inventory)) throw new Error('Invalid inventory');
  const player = record(source.player);
  const exploration = record(source.exploration);

  const idsFromCurrentSave = strings(source.collectedFragmentIds);
  const idsFromLegacyLibrary = Array.isArray(source.library)
    ? source.library
        .map((fragment) => record(fragment).id)
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  const collectedFragmentIds = [...new Set(idsFromCurrentSave.length > 0 ? idsFromCurrentSave : idsFromLegacyLibrary)];

  const readJournals = strings(exploration.readJournals).filter(
    (id) => !id.startsWith('journal-vault') && !id.startsWith('vault-clue'),
  );

  return {
    schemaVersion: SAVE_VERSION,
    inventory: {
      pack: inventory.pack.map((slot) => slot && { id: slot.id, quantity: slot.quantity }),
      equipped: { weapon: null, armor: null, charm: inventory.equipped.charm },
      thimble: inventory.thimble,
    },
    player: {
      id: typeof player.id === 'string' && player.id ? player.id : 'explorer',
      name: typeof player.name === 'string' && player.name ? player.name : 'Explorer',
    },
    collectedFragmentIds,
    exploration: {
      visitedMaps: strings(exploration.visitedMaps),
      discoveredNPCs: strings(exploration.discoveredNPCs),
      readJournals,
      collectedArtifacts: strings(exploration.collectedArtifacts),
    },
    hasSeenHowToPlay: typeof source.hasSeenHowToPlay === 'boolean'
      ? source.hasSeenHowToPlay
      : typeof source.hasSeenWelcome === 'boolean'
        ? source.hasSeenWelcome
        : version < 3,
    // Anyone who has already explored doesn't need the first-surface hint bar.
    hasSeenSurfaceHints: typeof source.hasSeenSurfaceHints === 'boolean'
      ? source.hasSeenSurfaceHints
      : strings(exploration.visitedMaps).length > 0,
    settings: readSavedSettings(source.settings),
    previousThemeId: isThemeId(source.previousThemeId) ? source.previousThemeId : null,
    boardFinish: version >= 8 && (source.boardFinish === 'oak' || source.boardFinish === 'orbits') ? source.boardFinish : null,
    lastShipStop: version >= 8 && isShipStop(source.lastShipStop) ? source.lastShipStop : null,
  };
}

/** Resolve persisted IDs against canonical content after YAML has loaded. */
export function resolveSavedFragments(
  ids: readonly string[],
  catalog: readonly BookFragment[],
): BookFragment[] {
  const byId = new Map(catalog.map((fragment) => [fragment.id, fragment]));
  const resolved: BookFragment[] = [];

  for (const id of new Set(ids)) {
    const fragment = byId.get(id);
    if (fragment) resolved.push(fragment);
  }

  return resolved;
}

export const DEFAULT_SAVED_SETTINGS = DEFAULT_SETTINGS;
