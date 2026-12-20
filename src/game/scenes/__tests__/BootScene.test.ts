import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as bundledTexts } from '@/app/content/fragment-texts/route';
import { getBookCatalogSync } from '@/data/books';
import { DEFAULT_FRAGMENT_CATALOG } from '@/game/expeditions/contentIndex';
import { clearContentCache } from '@/utils/contentLoader';

vi.mock('phaser', () => ({
  Scene: class {
    constructor(_config?: unknown) {}
  },
}));

import { ASSET_KEYS } from '@/game/assets/assetManifest';
import { useGameStore } from '@/store/gameStore';
import BootScene from '../BootScene';

function serveContent(url: string) {
  if (url === '/content/fragment-texts') return bundledTexts();
  return new Response(readFileSync('public' + url, 'utf8'));
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => serveContent(url)));
});

afterEach(() => {
  clearContentCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useGameStore.getState().actions.resetGame();
});

type LoaderCallback = (value?: { key: string; src?: string }) => void;

function createBootHarness(
  failedAssetKey = '',
  failedAssetType: 'image' | 'audio' | 'normalMap' = 'image',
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
    image: vi.fn((key: string, url: string | string[]) => {
      if (Array.isArray(url)) onAdd?.(key, 'normalMap');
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
    textures: {
      exists: (key: string) => loadedTextures.has(key),
      get: (key: string) => ({
        source: [{ width: 1024, height: 768 }],
        dataSource: [{ width: failedAssetType === 'normalMap' && key === failedAssetKey ? 1 : 1024, height: 768 }],
      }),
    },
    cache: { audio: { exists: (key: string) => loadedAudio.has(key) } },
    add: { graphics: vi.fn(() => graphics) },
    scene: { manager: {}, start: sceneStart },
  });

  bootScene.preload();
  if (failedAssetKey && reportFailure) eventCallbacks.get('loaderror')?.({ key: failedAssetKey });
  onceCallbacks.get('complete')?.();

  return { bootScene, sceneStart, loadedTextures };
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

  it('starts all catalogs before Phaser completes and shares a pending boot', async () => {
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => { release = resolve; });
    const requests = vi.fn(async (url: string) => {
      await blocked;
      return serveContent(url);
    });
    vi.stubGlobal('fetch', requests);
    const first = createBootHarness();
    const second = createBootHarness();
    expect(requests).toHaveBeenCalledTimes(8);
    expect(requests).toHaveBeenCalledWith('/content/fragment-texts');
    const creating = Promise.all([first.bootScene.create(), second.bootScene.create()]);
    expect(second.sceneStart).not.toHaveBeenCalled();
    release();
    await creating;
    expect(requests).toHaveBeenCalledTimes(8);
    expect(second.sceneStart).toHaveBeenCalledWith('ShipScene');
    expect(getBookCatalogSync().flatMap((b) => b.fragments)).toHaveLength(DEFAULT_FRAGMENT_CATALOG.length);
    // Only ShipScene can open the launch gate once the deck is usable.
    expect(useGameStore.getState().session.contentReady).toBe(false);
  });

  it('fills incomplete bundles with individual texts and keeps the rest cached', async () => {
    const bundle = await bundledTexts().json();
    const [missing, blank] = Object.keys(bundle);
    delete bundle[missing];
    bundle[blank] = ' ';
    const requests = vi.fn(async (url: string) =>
      url === '/content/fragment-texts' ? Response.json(bundle) : serveContent(url));
    vi.stubGlobal('fetch', requests);
    const { bootScene, sceneStart } = createBootHarness();
    await bootScene.create();
    expect(sceneStart).toHaveBeenCalledWith('ShipScene');
    expect(requests).toHaveBeenCalledTimes(10);
    for (const file of [missing, blank]) expect(requests).toHaveBeenCalledWith('/content/texts/' + file);
  });

  it('falls back to individual files after a missing bundle, without a second bundle request', async () => {
    const requests = vi.fn(async (url: string) =>
      url === '/content/fragment-texts' ? new Response(null, { status: 404 }) : serveContent(url));
    vi.stubGlobal('fetch', requests);
    const { bootScene, sceneStart } = createBootHarness();
    await bootScene.create();
    expect(sceneStart).toHaveBeenCalledWith('ShipScene');
    expect(requests.mock.calls.filter(([path]) => path === '/content/fragment-texts')).toHaveLength(1);
    expect(getBookCatalogSync().flatMap((b) => b.fragments).every((page) => page.text.trim())).toBe(true);
  });

  it('boots with only the deck cast and no surface scenery or pickups', async () => {
    const { bootScene, sceneStart, loadedTextures } = createBootHarness();
    await bootScene.create();
    expect(sceneStart).toHaveBeenCalledWith('ShipScene');
    expect([...loadedTextures].filter((key) => key.startsWith('lamplight-')).sort()).toEqual([
      'lamplight-deck-archivist', 'lamplight-felix', 'lamplight-kit',
    ]);
  });

  it('ignores a late content result after teardown', async () => {
    const { bootScene, sceneStart } = createBootHarness();
    const loading = bootScene.create();
    Object.assign(bootScene, { scene: null });
    await loading;
    expect(sceneStart).not.toHaveBeenCalled();
    expect(useGameStore.getState().session.contentError).toBeNull();
  });

  it('continues when a failed image has a generated fallback', async () => {
    const { bootScene, sceneStart } = createBootHarness(ASSET_KEYS.tilesets.cathedral);
    await bootScene.create();
    expect(sceneStart).toHaveBeenCalledWith('ShipScene');
  });

  it('keeps a missing character sheet out of the playable world', async () => {
    const { bootScene, sceneStart } = createBootHarness('lamplight-deck-archivist');
    await bootScene.create();
    expect(sceneStart).not.toHaveBeenCalled();
    expect(useGameStore.getState().session.contentError).toContain('lamplight-deck-archivist');
  });

  it('reports only one failure when required audio and catalogs both fail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('content unavailable')));
    const report = vi.spyOn(useGameStore.getState().actions, 'setContentError');
    const key = ASSET_KEYS.audio.ambience.ship;
    const { bootScene, sceneStart } = createBootHarness(key, 'audio');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(report).not.toHaveBeenCalled();
    await bootScene.create();
    expect(sceneStart).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(expect.stringContaining(key));
  });

  it.each(['vault-locked', 'vault-open'])('allows a silent fallback if %s cannot load', async (key) => {
    const { bootScene, sceneStart } = createBootHarness(key, 'audio');
    await bootScene.create();
    expect(sceneStart).toHaveBeenCalledWith('ShipScene');
  });

  it.each([
    ['books', 'books: []'],
    ['books', 'books: [{ id: broken, fragments: [] }]'],
    ['npcs', 'npcs: not-an-array'],
    ['gameloop', 'irrelevant: response'],
    ['dialogue', 'broken: ['],
    ['vaults', ''],
  ])('blocks launch for invalid %s and permits a fresh attempt', async (name, invalid) => {
    const path = '/content/' + name + '.yaml';
    const requests = vi.fn(async (url: string) =>
      url === path ? new Response(invalid) : serveContent(url));
    vi.stubGlobal('fetch', requests);
    const { bootScene, sceneStart } = createBootHarness();
    await bootScene.create();
    expect(sceneStart).not.toHaveBeenCalled();
    expect(useGameStore.getState().session.contentError).toContain(path);
    requests.mockImplementation(async (url) => serveContent(url));
    const retry = createBootHarness();
    await retry.bootScene.create();
    expect(retry.sceneStart).toHaveBeenCalledWith('ShipScene');
    expect(requests.mock.calls.filter(([url]) => url === path)).toHaveLength(2);
  });
});
