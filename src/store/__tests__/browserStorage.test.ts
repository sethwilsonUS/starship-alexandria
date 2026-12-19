import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('does not read, write or clear a server-wide save when Node exposes localStorage', async () => {
  const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
  vi.stubGlobal('localStorage', storage);
  const { useGameStore } = await import('../gameStore');
  const { actions } = useGameStore.getState();
  actions.setMasterVolume(0.4);
  actions.resetGame();
  expect(useGameStore.getState().settings.masterVolume).toBe(0.4);
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.removeItem).not.toHaveBeenCalled();
});

const key = 'starship-alexandria-save';
const page = { id: 'inferno-stars', bookId: 'inferno', text: 'Read me', label: 'Stars', order: 1 };
const v7 = {
  version: 7,
  state: {
    schemaVersion: 7,
    hasSeenHowToPlay: true,
    collectedFragmentIds: [page.id],
    player: { id: 'archivist', name: 'Reader' },
    settings: { narrationEnabled: false, masterVolume: 0.25, motionPreference: 'reduce' },
  },
};

const inventory = {
  pack: [{ id: 'soup', quantity: 2 }, null, null, null, null, { id: 'pancake', quantity: 1 }],
  equipped: { weapon: null, armor: null, charm: 'wren-spring' },
  thimble: 'found',
};

function browser(initial?: string) {
  const data = new Map([['unrelated', 'keep me']]);
  if (initial !== undefined) data.set(key, initial);
  const storage = {
    getItem: vi.fn((name: string) => data.get(name) ?? null),
    setItem: vi.fn((name: string, bytes: string) => { data.set(name, bytes); }),
  };
  vi.stubGlobal('window', { localStorage: storage });
  return { storage, data };
}

async function load() {
  const { useGameStore } = await import('../gameStore');
  const { useSaveProblem } = await import('../browserStorage');
  return { actions: useGameStore.getState().actions, current: useGameStore.getState, problem: useSaveProblem.getState };
}

it.each([
  ['missing', undefined, false],
  ['empty', JSON.stringify({ version: 7, state: { ...v7.state, collectedFragmentIds: [] } }), true],
] as const)('distinguishes a %s, writable save from a blocked one', async (_, initial, returning) => {
  const { data, storage } = browser(initial);
  const { actions, current, problem } = await load();
  expect(storage.getItem).toHaveBeenCalledWith(key);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(current().hasSeenHowToPlay).toBe(returning);
  expect(current().savedFragmentIds).toEqual([]);
  actions.setContentReady();
  expect(problem()).toBeNull();
  expect(JSON.parse(data.get(key)!)).toMatchObject({ version: 8, state: { schemaVersion: 8, collectedFragmentIds: [] } });
});

it.each([
  v7,
  {
    version: 4,
    state: {
      library: [page],
      hasSeenWelcome: true,
      player: { ...v7.state.player, currentMapId: 'surface', position: { x: 9, y: 8 } },
      settings: { ttsEnabled: false },
    },
  },
])('recalls a v$version collection and preferences aboard ship before autosaving', async (save) => {
  const { storage, data } = browser(JSON.stringify(save));
  const { actions, current, problem } = await load();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(current()).toMatchObject({
    player: { ...v7.state.player, currentMapId: 'ship', position: { x: 0, y: 0 } },
    savedFragmentIds: [page.id],
    hasSeenHowToPlay: true,
    settings: { narrationEnabled: false },
    session: { launchGateOpen: true, audioUnlocked: false, gamePhase: 'ship' },
  });
  if (save.version === 7) expect(current().settings).toMatchObject(v7.state.settings);
  actions.acceptLaunchGate();
  expect(problem()).toBeNull();
  expect(JSON.parse(data.get(key)!)).toMatchObject({
    version: 8, state: { collectedFragmentIds: [page.id], settings: { narrationEnabled: false } },
  });
  expect(data.get(key)).not.toMatch(/currentMapId|position|session|Read me/);
});

it.each([
  '', 'not JSON', 'null', '[]', '{}',
  JSON.stringify({ state: v7.state }),
  JSON.stringify({ version: 7, state: {} }),
  JSON.stringify({ version: 8, state: { ...v7.state, schemaVersion: 8 } }),
  JSON.stringify({ version: 9, state: { ...v7.state, schemaVersion: 9, inventory } }),
  JSON.stringify({ version: 7, state: { ...v7.state, schemaVersion: 8 } }),
  JSON.stringify({ version: 7, state: { ...v7.state, collectedFragmentIds: [page.id, null] } }),
  JSON.stringify({ version: 7, state: { ...v7.state, exploration: { discoveredNPCs: false } } }),
  JSON.stringify({ version: 7, state: { ...v7.state, settings: { masterVolume: 'loud' } } }),
  JSON.stringify({ version: 4, state: { library: [{ text: 'missing ID' }] } }),
])('protects unreadable save %# through pickup, preferences, return and reload', async (bytes) => {
  const { storage, data } = browser(bytes);
  const { actions, current, problem } = await load();
  expect(problem()).toBe('unreadable');
  actions.setContentReady();
  actions.acceptLaunchGate();
  actions.beamToSurface('earth', 'library');
  actions.movePlayer({ x: 2, y: 1 });
  actions.collectFragment(page);
  expect(current().session.currentBookFragment).toEqual(page);
  actions.closeBook();
  actions.beamToShip();
  actions.setMasterVolume(0.35);
  actions.loadFromLocalStorage();
  expect(current().library).toEqual([page]);
  expect(current().settings.masterVolume).toBe(0.35);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(data.get(key)).toBe(bytes);
  vi.resetModules();
  expect((await load()).problem()).toBe('unreadable');
  expect(data.get(key)).toBe(bytes);
});

it('protects a supported save if its migration throws', async () => {
  const bytes = JSON.stringify({ version: 4, state: { library: [page], settings: { ttsEnabled: false } } });
  const { data, storage } = browser(bytes);
  const migration = await import('../saveMigration');
  vi.spyOn(migration, 'migratePersistedSave').mockImplementationOnce(() => { throw new Error('migration failed'); });
  const { actions, current, problem } = await load();
  actions.setContentReady();
  expect(problem()).toBe('unreadable');
  expect(current().settings.narrationEnabled).toBe(false);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(data.get(key)).toBe(bytes);
});

it.each(['storage getter', 'getItem'])('contains denial at the %s without attempting a write', async (failure) => {
  const { storage } = browser(JSON.stringify(v7));
  const denied = () => { throw new DOMException('Denied', 'SecurityError'); };
  if (failure === 'storage getter') vi.stubGlobal('window', { get localStorage() { return denied(); } });
  else storage.getItem.mockImplementation(denied);
  const { actions, current, problem } = await load();
  actions.acceptLaunchGate();
  actions.collectFragment(page);
  expect(problem()).toBe('unavailable');
  expect(actions.resetGame()).toBe(false);
  expect(current().library).toEqual([page]);
  expect(storage.setItem).not.toHaveBeenCalled();
});

const full = () => { throw new DOMException('Full', 'QuotaExceededError'); };

it('stops writing after the first quota failure and keeps readable progress in memory', async () => {
  const bytes = JSON.stringify(v7);
  const { storage, data } = browser(bytes);
  storage.setItem.mockImplementationOnce(full);
  const { actions, current, problem } = await load();
  actions.setContentReady();
  actions.acceptLaunchGate();
  actions.setMasterVolume(0.5);
  expect(current().savedFragmentIds).toEqual([page.id]);
  expect(problem()).toBe('unchanged');
  expect(storage.setItem).toHaveBeenCalledOnce();
  expect(data.get(key)).toBe(bytes);
});

it('retains the last saved pickup when a later pickup exceeds the quota', async () => {
  const { storage, data } = browser();
  const { actions, current, problem } = await load();
  actions.acceptLaunchGate();
  actions.collectFragment(page);
  actions.closeBook();
  const lastGood = data.get(key);
  const second = { ...page, id: 'second' };
  storage.setItem.mockClear().mockImplementationOnce(full);
  actions.collectFragment(second);
  expect(current().session.currentBookFragment).toEqual(second);
  actions.closeBook();
  actions.beamToShip();
  actions.setNarrationEnabled(false);
  expect(problem()).toBe('unchanged');
  expect(current().library).toEqual([page, second]);
  expect(storage.setItem).toHaveBeenCalledOnce();
  expect(data.get(key)).toBe(lastGood);
  vi.resetModules();
  expect((await load()).current().savedFragmentIds).toEqual([page.id]);
});

it('avoids overwriting an externally changed save', async () => {
  const { storage, data } = browser();
  const { actions, problem } = await load();
  data.set(key, 'replaced since the first read');
  actions.acceptLaunchGate();
  expect(problem()).toBe('unchanged');
  expect(storage.setItem).not.toHaveBeenCalled();
});

it('replaces only the confirmed save, preserving preferences and the current game if replacement fails', async () => {
  const bytes = JSON.stringify({ ...v7, version: 8 });
  const { data, storage } = browser(bytes);
  const { actions, current, problem } = await load();
  actions.acceptLaunchGate();
  actions.collectFragment(page);
  storage.setItem.mockImplementationOnce(full);
  expect(actions.resetGame()).toBe(false);
  expect(data.get(key)).toBe(bytes);
  expect(current().library).toEqual([page]);
  expect(current().session.launchGateOpen).toBe(false);
  expect(actions.resetGame()).toBe(true);
  expect(problem()).toBeNull();
  expect(current().library).toEqual([]);
  expect(JSON.parse(data.get(key)!)).toMatchObject({
    version: 8,
    state: { settings: v7.state.settings, collectedFragmentIds: [], hasSeenHowToPlay: false },
  });
  expect(data.get('unrelated')).toBe('keep me');
});

it('signals one presented warning, independently of observer timing or failure', async () => {
  const { markSaveWarningShown, onSaveWarning } = await import('../saveWarning');
  const removed = vi.fn();
  const stop = onSaveWarning(removed);
  stop();
  stop();
  const observer = vi.fn();
  onSaveWarning(() => { throw new Error('blocked'); });
  onSaveWarning(observer);
  expect(observer).not.toHaveBeenCalled();
  markSaveWarningShown();
  markSaveWarningShown();
  expect(observer).toHaveBeenCalledExactlyOnceWith();
  expect(removed).not.toHaveBeenCalled();
  const late = vi.fn();
  onSaveWarning(late);
  expect(late).toHaveBeenCalledExactlyOnceWith();
});

function inventorySave(items: unknown) {
  return JSON.stringify({
    version: 8,
    state: { ...v7.state, schemaVersion: 8, inventory: items },
  });
}

it('keeps inventory through viewing, a surface trip and reload, clearing it only on new game', async () => {
  const { storage, data } = browser(inventorySave(inventory));
  const { actions, current } = await load();
  expect(current().inventory).toEqual(inventory);
  actions.openInventory();
  expect(current().session.activeUtility).toBeNull();
  actions.acceptLaunchGate();
  storage.setItem.mockClear();
  actions.openInventory();
  expect(current().session.activeUtility).toBe('inventory');
  actions.openArchive();
  expect(current().session.activeUtility).toBe('inventory');
  actions.closeUtility();
  expect(storage.setItem).not.toHaveBeenCalled();
  actions.beamToSurface('earth', 'library');
  actions.openInventory();
  expect(current().session.activeUtility).toBeNull();
  actions.collectFragment(page);
  actions.closeBook();
  actions.beamToShip();
  expect(JSON.parse(data.get(key)!).state.inventory).toEqual(inventory);
  vi.resetModules();
  const next = await load();
  expect(next.current().inventory).toEqual(inventory);
  expect(next.actions.resetGame()).toBe(true);
  expect(JSON.parse(data.get(key)!).state.inventory).toEqual({
    pack: Array(6).fill(null), equipped: { weapon: null, armor: null, charm: null }, thimble: 'unseen',
  });
});

it.each([
  null,
  { ...inventory, pack: inventory.pack.slice(1) },
  { ...inventory, pack: [...inventory.pack, null] },
  { ...inventory, pack: Array(6).fill({ id: 'soup', quantity: 0 }) },
  { ...inventory, pack: Array(6).fill({ id: 'soup', quantity: 1.1 }) },
  { ...inventory, pack: Array(6).fill({ id: 'constructor', quantity: 1 }) },
  { ...inventory, equipped: { ...inventory.equipped, charm: 'soup' } },
  { ...inventory, thimble: 'lost' },
])('leaves a malformed inventory untouched on autosave %#', async (items) => {
  const original = inventorySave(items);
  const { storage, data } = browser(original);
  const { actions, problem } = await load();
  expect(problem()).toBe('unreadable');
  actions.acceptLaunchGate();
  actions.openInventory();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(data.get(key)).toBe(original);
});

it('upgrades an inventory-only save and resumes at named places across trips and reset', async () => {
  const { storage, data } = browser(inventorySave(inventory));
  const { actions, current } = await load();
  expect(current().lastShipStop).toBeNull();
  actions.rememberShipStop('pad'); // The scene is still hidden by the gate.
  expect(storage.setItem).not.toHaveBeenCalled();
  actions.acceptLaunchGate();
  actions.rememberShipStop('desk');
  const atDesk = data.get(key)!;
  expect(JSON.parse(atDesk).state).toMatchObject({ lastShipStop: 'desk', inventory });
  storage.setItem.mockClear();
  actions.rememberShipStop('desk');
  actions.openMissionPicker();
  actions.rememberShipStop('pad');
  actions.closeMissionPicker();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(data.get(key)).toBe(atDesk);

  actions.selectExpeditionTheme('library');
  actions.rememberShipStop('kit');
  expect(current().lastShipStop).toBe('desk');
  actions.beamToSurface('earth', 'library');
  actions.rememberShipStop('pad');
  expect(JSON.parse(data.get(key)!).state.lastShipStop).toBeNull();
  actions.beamToShip();
  expect(JSON.parse(data.get(key)!).state.lastShipStop).toBe('pad');
  vi.resetModules();
  const restored = await load();
  expect(restored.current()).toMatchObject({
    lastShipStop: 'pad', inventory, previousThemeId: 'library',
    session: { gamePhase: 'ship', launchGateOpen: true, activeUtility: null, currentDialogue: null },
  });
  expect(restored.actions.resetGame()).toBe(true);
  expect(JSON.parse(data.get(key)!).state.lastShipStop).toBeNull();
});

it.each(['constructor', 'unknown-room', { x: 123, y: 456 }])(
  'preserves the original bytes if this build cannot restore stop %j',
  async (lastShipStop) => {
    const bytes = JSON.stringify({
      version: 8, state: { ...v7.state, schemaVersion: 8, inventory, lastShipStop },
    });
    const { storage, data } = browser(bytes);
    const { actions, problem } = await load();
    expect(problem()).toBe('unreadable');
    actions.acceptLaunchGate();
    actions.rememberShipStop('kit');
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(data.get(key)).toBe(bytes);
  },
);
