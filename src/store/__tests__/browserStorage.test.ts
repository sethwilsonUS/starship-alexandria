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
