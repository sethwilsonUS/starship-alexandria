import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  Scene: class {
    constructor(_config?: unknown) {}
  },
}));

import { ASSET_KEYS } from '@/game/assets/assetManifest';
import { useGameStore } from '@/store/gameStore';
import BootScene from '../BootScene';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useGameStore.getState().actions.resetGame();
});

type LoaderCallback = (value?: { key: string; src?: string }) => void;

function createBootHarness(
  failedAssetKey: string,
  failedAssetType: 'image' | 'audio' = 'image',
  reportFailure = true,
) {
  const loadedTextures = new Set<string>();
  const loadedAudio = new Set<string>();
  const onceCallbacks = new Map<string, LoaderCallback>();
  const eventCallbacks = new Map<string, LoaderCallback>();
  let onAdd: ((key: string, type: string) => void) | undefined;
  const graphics = {
    fillStyle: vi.fn(),
    fillRect: vi.fn(),
    generateTexture: vi.fn((key: string) => loadedTextures.add(key)),
    destroy: vi.fn(),
  };
  const load = {
    json: vi.fn(),
    spritesheet: vi.fn((key: string) => {
      onAdd?.(key, 'spritesheet');
      if (failedAssetType !== 'image' || key !== failedAssetKey) loadedTextures.add(key);
    }),
    image: vi.fn((key: string) => {
      onAdd?.(key, 'image');
      if (failedAssetType !== 'image' || key !== failedAssetKey) loadedTextures.add(key);
    }),
    audio: vi.fn((key: string) => {
      if (failedAssetType !== 'audio' || key !== failedAssetKey) loadedAudio.add(key);
    }),
    once: vi.fn((event: string, callback: LoaderCallback) => onceCallbacks.set(event, callback)),
    on: vi.fn((event: string, callback: LoaderCallback | typeof onAdd) => {
      if (event === 'addfile') onAdd = callback as typeof onAdd;
      else eventCallbacks.set(event, callback as LoaderCallback);
    }),
    off: vi.fn(),
  };
  const sceneStart = vi.fn();
  const bootScene = new BootScene();
  Object.assign(bootScene, {
    load,
    textures: { exists: (key: string) => loadedTextures.has(key) },
    cache: { audio: { exists: (key: string) => loadedAudio.has(key) } },
    add: { graphics: vi.fn(() => graphics) },
    scene: { manager: {}, start: sceneStart },
  });

  bootScene.preload();
  if (reportFailure) eventCallbacks.get('loaderror')?.({ key: failedAssetKey });
  onceCallbacks.get('complete')?.();

  return { bootScene, sceneStart };
}

describe('BootScene loading lifecycle', () => {
  it.each(['meridian-deck-sunrise', 'meridian-wren'])(
    'requires a decoded %s texture even when the server reported success',
    async (key) => {
      const { bootScene, sceneStart } = createBootHarness(key, 'image', false);
      await bootScene.create();
      expect(sceneStart).not.toHaveBeenCalled();
      expect(useGameStore.getState().session.contentError).toContain(key);
    },
  );

  it('continues to content loading when a failed image has a generated fallback', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('content unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', fetchMock);
    const { bootScene } = createBootHarness(ASSET_KEYS.tilesets.cathedral);

    await bootScene.create();

    expect(fetchMock).toHaveBeenCalled();
  });

  it('keeps a missing character sheet out of the playable world', async () => {
    const { bootScene, sceneStart } = createBootHarness('lamplight-archivist');
    await bootScene.create();
    expect(sceneStart).not.toHaveBeenCalled();
    expect(useGameStore.getState().session.contentError).toContain('lamplight-archivist');
  });

  it('keeps content loading blocked when a failed asset has no fallback', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const failedAudioKey = ASSET_KEYS.audio.ambience.ship;
    const { bootScene } = createBootHarness(failedAudioKey, 'audio');

    await bootScene.create();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['vault-locked', 'vault-open'])('allows a silent fallback if %s cannot load', async (key) => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('content unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', fetchMock);
    const { bootScene } = createBootHarness(key, 'audio');
    await bootScene.create();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('does not start a playable scene when content loading fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('content unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const sceneStart = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const bootScene = new BootScene();
    Object.assign(bootScene, { scene: { manager: {}, start: sceneStart } });

    await bootScene.create();

    expect(sceneStart).not.toHaveBeenCalled();
  });
});
