import { stationChange } from '@/game/shipProgress';
/** Runtime game state plus the deliberately small, versioned local save. */

import { create } from 'zustand';
import { emptyInventory } from '@/game/inventory';
import { loadBrowserSave, useSaveProblem, writeBrowserSave } from './browserStorage';
import { v4 as uuidv4 } from 'uuid';
import type {
  GameState,
  GameActions,
  PersistedState,
  PlayerState,
  ExplorationState,
  DialogueLine,
  SettingsState,
  SessionVaultInfo,
  UtilityOverlay,
} from '@/types/store';
import type { BookFragment } from '@/types/books';
import type { Position, Interactive } from '@/types/game';
import type { MapRoom } from '@/types/store';
import {
  setAudioUnlockedGlobal,
  setMasterVolumeGlobal,
  setSfxEnabledGlobal,
  setTTSEnabledGlobal,
} from '@/utils/speech';
import { getBookCatalogSync } from '@/data/books';
import {
  DEFAULT_SAVED_SETTINGS,
  SAVE_VERSION,
  resolveSavedFragments,
  type MotionPreference,
  type SavedThemeId,
} from './saveMigration';

const createInitialPlayer = (): PlayerState => ({
  id: uuidv4(),
  name: 'Explorer',
  position: { x: 0, y: 0 },
  currentMapId: 'ship',
});

const initialExploration: ExplorationState = {
  visitedMaps: [],
  discoveredNPCs: [],
  readJournals: [],
  collectedArtifacts: [],
};

const initialSettings: SettingsState = {
  ...DEFAULT_SAVED_SETTINGS,
};

const createInitialSession = () => ({
  contentReady: false,
  currentDialogue: null,
  currentJournal: null,
  isReadingBook: false,
  currentBookFragment: null,
  gamePhase: 'ship' as const,
  exploredTiles: [] as string[],
  booksOnThisMap: 0,
  booksRemainingOnThisMap: 0,
  roomsWithBooksOnMap: [] as string[],
  npcRoomsOnMap: {} as Record<string, string>,
  npcPositionsOnMap: [] as Array<{ id: string; name: string; x: number; y: number; roomName: string }>,
  explorableTileCount: 0,
  fragmentsAtExpeditionStart: 0,
  hasAreaMap: false,
  mapRooms: [] as MapRoom[],
  landmarks: [],
  mapWalls: [] as number[][],
  mapSpawn: { x: 0, y: 0 },
  currentZoneId: null as string | null,
  visitedRooms: [] as string[],
  vaultInfo: null as SessionVaultInfo | null,
  vaultOpened: false,
  activeThemeId: null as SavedThemeId | null,
  activeExpeditionId: null as string | null,
  discoveredClueIds: [] as string[],
  launchGateOpen: true,
  audioUnlocked: false,
  contentError: null as string | null,
  activeUtility: null as UtilityOverlay | null,
});

type GameStore = GameState;

const createActions = (
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
  get: () => GameStore
): GameActions => ({
  movePlayer: (position: Position) =>
    set((s) => ({
      player: { ...s.player, position },
    })),

  collectFragment: (fragment: BookFragment) =>
    set((s) => {
      // Prevent collecting duplicate fragments
      const alreadyHave = s.library.some((f) => f.id === fragment.id);
      if (alreadyHave) {
        // Still show the book (re-reading), but don't add to library
        return {
          session: {
            ...s.session,
            currentDialogue: null,
            currentBookFragment: fragment,
            isReadingBook: true,
            gamePhase: 'reading',
          },
        };
      }
      return {
        library: [...s.library, fragment],
        savedFragmentIds: [...new Set([...s.savedFragmentIds, fragment.id])],
        session: {
          ...s.session,
          currentDialogue: null,
          currentBookFragment: fragment,
          isReadingBook: true,
          gamePhase: 'reading',
        },
      };
    }),

  markMapVisited: (mapId: string) =>
    set((s) => ({
      exploration: {
        ...s.exploration,
        visitedMaps: s.exploration.visitedMaps.includes(mapId)
          ? s.exploration.visitedMaps
          : [...s.exploration.visitedMaps, mapId],
      },
    })),

  discoverNPC: (npcId: string) =>
    set((s) => ({
      exploration: {
        ...s.exploration,
        discoveredNPCs: s.exploration.discoveredNPCs.includes(npcId)
          ? s.exploration.discoveredNPCs
          : [...s.exploration.discoveredNPCs, npcId],
      },
    })),

  readJournal: (journalId: string) =>
    set((s) => ({
      exploration: {
        ...s.exploration,
        readJournals: s.exploration.readJournals.includes(journalId)
          ? s.exploration.readJournals
          : [...s.exploration.readJournals, journalId],
      },
    })),

  openDialogue: (lines: DialogueLine[]) =>
    set((s) => ({
      session: {
        ...s.session,
        currentDialogue: lines,
        currentBookFragment: null,
        isReadingBook: false,
        gamePhase: 'dialogue',
      },
    })),

  closeDialogue: () =>
    set((s) => {
      // Determine the correct phase to return to
      let nextPhase: 'ship' | 'exploring' | 'reading' = 'ship';
      
      if (s.session.isReadingBook || s.session.currentBookFragment) {
        nextPhase = 'reading';
      } else if (s.player.currentMapId && s.player.currentMapId !== 'ship' && s.player.currentMapId !== 'default') {
        nextPhase = 'exploring';
      }
      // Default to 'ship' for safety (handles undefined/null/ship/default mapId)
      
      return {
        session: {
          ...s.session,
          currentDialogue: null,
          gamePhase: nextPhase,
        },
      };
    }),

  closeBook: () =>
    set((s) => ({
      session: {
        ...s.session,
        currentDialogue: null,
        isReadingBook: false,
        currentBookFragment: null,
        gamePhase: s.session.gamePhase === 'reading' && s.player.currentMapId === 'ship'
          ? 'ship'
          : 'exploring',
      },
    })),

  openLibraryBook: (fragment: BookFragment) =>
    set((s) => ({
      session: {
        ...s.session,
        currentBookFragment: fragment,
        isReadingBook: true,
        gamePhase: 'reading',
      },
    })),

  confirmStationChange: (change) => {
    const state = get();
    if (state.session.gamePhase !== 'ship' || state.session.launchGateOpen) return false;
    const next = stationChange(state, change);
    if (next) set(() => next);
    return !!next;
  },

  rememberShipStop: (station) => {
    const { lastShipStop, session } = get();
    if (session.gamePhase === 'ship' && !session.launchGateOpen && lastShipStop !== station) {
      set(() => ({ lastShipStop: station }));
    }
  },

  beamToShip: () =>
    set((s) => ({
      lastShipStop: 'pad',
      // Returning from a first expedition retires the surface hint bar.
      hasSeenSurfaceHints: true,
      player: {
        ...s.player,
        currentMapId: 'ship',
      },
      session: {
        ...s.session,
        currentDialogue: null,
        currentJournal: null,
        isReadingBook: false,
        currentBookFragment: null,
        gamePhase: 'ship',
        exploredTiles: [],
        booksOnThisMap: 0,
        booksRemainingOnThisMap: 0,
        roomsWithBooksOnMap: [],
        npcRoomsOnMap: {},
        npcPositionsOnMap: [],
        explorableTileCount: 0,
        hasAreaMap: false,
        mapRooms: [],
        landmarks: [],
        mapWalls: [],
        mapSpawn: { x: 0, y: 0 },
        currentZoneId: null,
        visitedRooms: [],
        vaultInfo: null,
        vaultOpened: false,
        activeThemeId: null,
        activeExpeditionId: null,
        discoveredClueIds: [],
      },
    })),

  beamToSurface: (mapId: string, themeId?: SavedThemeId) =>
    set((s) => ({
      // An interrupted surface trip resumes on the central floor. Only
      // a successful departure discards the station that opened the picker.
      lastShipStop: null,
      previousThemeId: themeId ?? s.previousThemeId,
      player: {
        ...s.player,
        currentMapId: mapId,
        position: { x: 0, y: 0 },
      },
      session: {
        ...s.session,
        currentDialogue: null,
        currentJournal: null,
        isReadingBook: false,
        currentBookFragment: null,
        gamePhase: 'exploring',
        hasAreaMap: false,
        mapRooms: [],
        landmarks: [],
        mapWalls: [],
        mapSpawn: { x: 0, y: 0 },
        currentZoneId: null,
        visitedRooms: [],
        vaultInfo: null,
        vaultOpened: false,
        activeThemeId: themeId ?? s.session.activeThemeId,
        activeExpeditionId: mapId,
        discoveredClueIds: [],
      },
    })),

  saveToLocalStorage: () => {
    // Store changes are saved synchronously, including pickups before beam-up.
  },

  addExploredTiles: (coords: string[]) =>
    set((s) => ({
      session: {
        ...s.session,
        exploredTiles: [...new Set([...s.session.exploredTiles, ...coords])],
      },
    })),

  clearExploredTiles: () =>
    set((s) => ({
      session: { ...s.session, exploredTiles: [] },
    })),

  setBooksOnThisMap: (total: number) =>
    set((s) => ({
      session: {
        ...s.session,
        booksOnThisMap: total,
        booksRemainingOnThisMap: total,
      },
    })),

  setBooksRemainingOnThisMap: (remaining: number) =>
    set((s) => ({
      session: { ...s.session, booksRemainingOnThisMap: remaining },
    })),

  setRoomsWithBooksOnMap: (roomNames: string[]) =>
    set((s) => ({
      session: { ...s.session, roomsWithBooksOnMap: roomNames },
    })),

  setNpcRoomsOnMap: (npcRooms: Record<string, string>) =>
    set((s) => ({
      session: { ...s.session, npcRoomsOnMap: npcRooms },
    })),

  setNpcPositionsOnMap: (npcs: Array<{ id: string; name: string; x: number; y: number; roomName: string }>) =>
    set((s) => ({
      session: { ...s.session, npcPositionsOnMap: npcs },
    })),

  setExplorableTileCount: (count: number) =>
    set((s) => ({
      session: { ...s.session, explorableTileCount: count },
    })),

  startExpedition: () =>
    set((s) => ({
      session: {
        ...s.session,
        fragmentsAtExpeditionStart: s.library.length,
      },
    })),

  setContentReady: () =>
    set((s) => {
      let library = s.library;
      let savedFragmentIds = s.savedFragmentIds;
      try {
        const fragments = getBookCatalogSync().flatMap((book) => book.fragments);
        library = resolveSavedFragments(savedFragmentIds, fragments);
        savedFragmentIds = library.map((fragment) => fragment.id);
      } catch {
        // BootScene owns the visible load failure/retry state. Keep IDs intact.
      }
      return {
        library,
        savedFragmentIds,
        session: { ...s.session, contentReady: true, contentError: null },
      };
    }),

  resetGame: () => {
    const fresh = initialState();
    fresh.settings = get().settings;
    if (!writeBrowserSave(toSave(fresh), true)) return false;
    set(() => fresh);
    return true;
  },

  loadFromLocalStorage: () => {
    // A retry must never discard an in-memory trip after a storage failure.
    if (useSaveProblem.getState()) return;
    const restored = restoreState();
    if (!useSaveProblem.getState()) set(() => restored);
  },

  setMapLayoutData: (rooms: MapRoom[], walls: number[][], spawn: Position, landmarks: Interactive[] = []) =>
    set((s) => ({
      session: {
        ...s.session,
        mapRooms: rooms,
        mapWalls: walls,
        landmarks,
        mapSpawn: spawn,
      },
    })),

  setCurrentZone: (zoneId: string | null) =>
    set((s) => ({
      session: { ...s.session, currentZoneId: zoneId },
    })),

  collectMap: () =>
    set((s) => ({
      session: {
        ...s.session,
        hasAreaMap: true,
      },
    })),

  clearAreaMap: () =>
    set((s) => ({
      session: {
        ...s.session,
        hasAreaMap: false,
        mapRooms: [],
        landmarks: [],
        mapWalls: [],
        mapSpawn: { x: 0, y: 0 },
        currentZoneId: null,
        visitedRooms: [],
        vaultInfo: null,
        vaultOpened: false,
        activeThemeId: null,
        activeExpeditionId: null,
        discoveredClueIds: [],
      },
    })),

  openMap: () =>
    set((s) => ({
      session: {
        ...s.session,
        gamePhase: 'viewing-map',
      },
    })),

  closeMap: () =>
    set((s) => ({
      session: {
        ...s.session,
        gamePhase: 'exploring',
      },
    })),

  setNarrationEnabled: (enabled: boolean) => {
    setTTSEnabledGlobal(enabled); // Sync with global state for speech module
    set((s) => ({
      settings: { ...s.settings, narrationEnabled: enabled },
    }));
  },

  setTTSEnabled: (enabled: boolean) => {
    setTTSEnabledGlobal(enabled);
    set((s) => ({ settings: { ...s.settings, narrationEnabled: enabled } }));
  },

  setSfxEnabled: (enabled: boolean) => {
    setSfxEnabledGlobal(enabled);
    set((s) => ({ settings: { ...s.settings, sfxEnabled: enabled } }));
  },

  setAmbienceEnabled: (enabled: boolean) =>
    set((s) => ({ settings: { ...s.settings, ambienceEnabled: enabled } })),

  setMusicEnabled: (enabled: boolean) =>
    set((s) => ({ settings: { ...s.settings, musicEnabled: enabled } })),

  setIntercomEnabled: (enabled: boolean) =>
    set((s) => ({ settings: { ...s.settings, intercomEnabled: enabled } })),

  setMasterVolume: (volume: number) => {
    const normalizedVolume = Number.isFinite(volume)
      ? Math.min(1, Math.max(0, volume))
      : 0;
    setMasterVolumeGlobal(normalizedVolume);
    set((s) => ({
      settings: {
        ...s.settings,
        masterVolume: normalizedVolume,
      },
    }));
  },

  setMotionPreference: (preference: MotionPreference) =>
    set((s) => ({ settings: { ...s.settings, motionPreference: preference } })),

  markSurfaceHintsSeen: () => set(() => ({ hasSeenSurfaceHints: true })),

  acceptLaunchGate: () => {
    setAudioUnlockedGlobal(true);
    set((s) => ({
      hasSeenHowToPlay: true,
      session: { ...s.session, launchGateOpen: false, audioUnlocked: true },
    }));
  },

  reopenLaunchGate: () => {
    setAudioUnlockedGlobal(false);
    set((s) => ({
      session: { ...s.session, launchGateOpen: true, audioUnlocked: false },
    }));
  },

  openShipUtility: (utility) =>
    set(({ session }) => session.gamePhase === 'ship' && !session.launchGateOpen && session.contentReady && !session.activeUtility
      ? { session: { ...session, activeUtility: utility } } : {}),

  openArchive: () =>
    set(({ session }) => session.gamePhase === 'ship' && !session.launchGateOpen && !session.activeUtility
      ? { session: { ...session, activeUtility: 'archive' } } : {}),

  openInventory: () =>
    set(({ session }) => session.gamePhase === 'ship' && !session.launchGateOpen && !session.activeUtility
      ? { session: { ...session, activeUtility: 'inventory' } } : {}),

  openHowToPlay: () =>
    set((s) => {
      const canOpen = !s.session.launchGateOpen
        && s.session.activeUtility === null
        && (s.session.gamePhase === 'ship' || s.session.gamePhase === 'exploring');
      return canOpen
        ? { session: { ...s.session, activeUtility: 'how-to' } }
        : {};
    }),

  openSettings: () =>
    set((s) => {
      const canOpen = !s.session.launchGateOpen
        && s.session.activeUtility === null
        && (s.session.gamePhase === 'ship' || s.session.gamePhase === 'exploring');
      return canOpen
        ? { session: { ...s.session, activeUtility: 'settings' } }
        : {};
    }),

  closeUtility: () =>
    set((s) => ({
      session: { ...s.session, activeUtility: null },
    })),

  setContentError: (message: string | null) =>
    set((s) => ({
      session: {
        ...s.session,
        contentReady: message ? false : s.session.contentReady,
        contentError: message,
      },
    })),

  openMissionPicker: () =>
    set((s) => ({ session: { ...s.session, gamePhase: 'mission-select' } })),

  closeMissionPicker: () =>
    set((s) => ({ session: { ...s.session, gamePhase: 'ship' } })),

  selectExpeditionTheme: (themeId: SavedThemeId) =>
    // 'departing' keeps the Archives shelf hidden while the transporter
    // sequence plays; beamToSurface moves the phase on to 'exploring'.
    set((s) => ({
      session: { ...s.session, activeThemeId: themeId, gamePhase: 'departing' },
    })),

  discoverVaultClue: (clueId: string) =>
    set((s) => ({
      session: {
        ...s.session,
        discoveredClueIds: s.session.discoveredClueIds.includes(clueId)
          ? s.session.discoveredClueIds
          : [...s.session.discoveredClueIds, clueId],
      },
    })),

  hasDiscoveredVaultClue: (clueId: string) =>
    get().session.discoveredClueIds.includes(clueId),

  visitRoom: (roomName: string) =>
    set((s) => ({
      session: {
        ...s.session,
        visitedRooms: s.session.visitedRooms.includes(roomName)
          ? s.session.visitedRooms
          : [...s.session.visitedRooms, roomName],
      },
    })),

  setVaultInfo: (info: SessionVaultInfo | null) =>
    set((s) => ({
      session: {
        ...s.session,
        vaultInfo: info,
      },
    })),

  openVault: () =>
    set((s) => ({
      session: {
        ...s.session,
        vaultOpened: true,
      },
    })),

  collectArtifact: (artifactId: string) =>
    set((s) => ({
      exploration: {
        ...s.exploration,
        collectedArtifacts: s.exploration.collectedArtifacts.includes(artifactId)
          ? s.exploration.collectedArtifacts
          : [...s.exploration.collectedArtifacts, artifactId],
      },
    })),
});

type GameData = Omit<GameStore, 'actions'>;

function initialState(): GameData {
  return {
    player: createInitialPlayer(),
    library: [],
    savedFragmentIds: [],
    exploration: initialExploration,
    inventory: emptyInventory(),
    boardFinish: null,
    lastShipStop: null,
    hasSeenHowToPlay: false,
    hasSeenSurfaceHints: false,
    previousThemeId: null,
    settings: initialSettings,
    session: createInitialSession(),
  };
}

function restoreState(): GameData {
  const state = initialState();
  const save = loadBrowserSave();
  if (save) {
    state.settings = save.settings;
    if ('collectedFragmentIds' in save) {
      // Restore identity and progress. Every trip starts back aboard the ship.
      state.player = { ...state.player, ...save.player };
      state.savedFragmentIds = save.collectedFragmentIds;
      state.exploration = save.exploration;
      state.inventory = save.inventory;
      state.boardFinish = save.boardFinish ?? null;
      state.lastShipStop = save.lastShipStop;
      state.hasSeenHowToPlay = save.hasSeenHowToPlay;
      state.hasSeenSurfaceHints = save.hasSeenSurfaceHints;
      state.previousThemeId = save.previousThemeId;
    }
  }
  setTTSEnabledGlobal(state.settings.narrationEnabled);
  setSfxEnabledGlobal(state.settings.sfxEnabled);
  setMasterVolumeGlobal(state.settings.masterVolume);
  setAudioUnlockedGlobal(false);
  return state;
}

function toSave(state: GameData): PersistedState {
  return {
    schemaVersion: SAVE_VERSION,
    inventory: state.inventory,
    boardFinish: state.boardFinish,
    lastShipStop: state.lastShipStop,
    player: { id: state.player.id, name: state.player.name },
    collectedFragmentIds: state.savedFragmentIds,
    exploration: state.exploration,
    hasSeenHowToPlay: state.hasSeenHowToPlay,
    hasSeenSurfaceHints: state.hasSeenSurfaceHints,
    settings: state.settings,
    previousThemeId: state.previousThemeId,
  };
}

export const useGameStore = create<GameStore>()((set, get) => ({
  ...restoreState(),
  actions: createActions(set, get),
}));

// Hydration finishes before autosaving starts. The first content-ready update
// tests a real write even for a new or empty shelf. Walking between stops changes no save data.
useGameStore.subscribe((state) => {
  if (!useSaveProblem.getState()) writeBrowserSave(toSave(state));
});
