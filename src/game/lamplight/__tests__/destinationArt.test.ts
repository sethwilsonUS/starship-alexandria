import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXPEDITION_THEMES, EXPEDITION_THEME_IDS, type ThemeId } from '../../expeditions';
import { DestinationArt, destinationArt, JOURNEYS } from '../destinationArt';
import { preloadCast } from '../cast';
import manifest from '../../../../public/lamplight/ruins/manifest.json';
import castManifest from '../../../../public/lamplight/cast/manifest.json';

const dimensions = new Map<string, { width?: number; height?: number }>([
  ...manifest.assets.map((asset) => [asset.file.slice('public'.length), asset] as const),
  ...castManifest.assets.map((asset) => ['/lamplight/cast/' + asset.file, asset] as const),
]);
const survivors = (theme: ThemeId) => EXPEDITION_THEMES[theme].npcIds;

function harness(decode: (url: string) => Promise<void> = async () => {}) {
  const requests: string[] = [];
  const aborted: string[] = [];
  class TestImage {
    src = '';
    get naturalWidth() { return dimensions.get(this.src)?.width; }
    get naturalHeight() { return dimensions.get(this.src)?.height; }
    decode() {
      requests.push(this.src);
      return decode(this.src);
    }
    removeAttribute() { aborted.push(this.src); }
  }
  vi.stubGlobal('Image', TestImage);

  const cache = new Map<string, { source: unknown[]; dataSource: unknown[] }>();
  const addImage = vi.fn((key: string, image: TestImage, normal?: TestImage) => {
    cache.set(key, {
      source: [dimensions.get(image.src)],
      dataSource: normal ? [dimensions.get(normal.src)] : [],
    });
  });
  const addSpriteSheet = vi.fn((key: string, image: TestImage) => {
    cache.set(key, { source: [dimensions.get(image.src)], dataSource: [] });
  });
  const textures = {
    exists: (key: string) => cache.has(key),
    get: (key: string) => cache.get(key),
    remove: (key: string) => cache.delete(key),
    addImage,
    addSpriteSheet,
  };
  const art = new DestinationArt(textures as unknown as Phaser.Textures.TextureManager);
  return { art, cache, requests, aborted, addImage, addSpriteSheet };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('destination artwork', () => {
  it.each(EXPEDITION_THEME_IDS)('lists only %s scenery and its own survivors without fetching anything', (theme) => {
    const { requests } = harness();
    const pictures = destinationArt(theme, survivors(theme));
    const files = pictures.flatMap(({ url, normal }) => normal ? [url, normal] : [url]);
    const expected = survivors(theme).map((id) => '/lamplight/cast/' + id + '-sheet.webp');
    if (['harbor', 'theatre', 'caravan', 'observatory', 'school'].includes(theme)) {
      expected.push('/lamplight/ruins/journeys.png', '/lamplight/ruins/journeys-normal.png');
    }
    if (theme === 'gardens') expected.push('/lamplight/ruins/orangery.webp');
    if (theme === 'harbor') expected.push('/lamplight/ruins/quay.webp');
    if (theme === 'observatory') expected.push('/lamplight/ruins/summit.webp');
    expect(files).toEqual(expected);
    expect(requests).toEqual([]);
    for (const { url, normal, width, height } of pictures) {
      expect(dimensions.get(url)).toMatchObject({ width, height });
      if (normal) expect(dimensions.get(normal)).toMatchObject({ width, height });
    }
  });

  it('has all the East Branch cast at boot and queues nothing else for that trip', async () => {
    const { art, requests, cache } = harness();
    const spritesheet = vi.fn((key: string, url: string) => {
      cache.set(key, { source: [dimensions.get(url)], dataSource: [] });
    });
    preloadCast({ textures: { exists: () => false }, load: { spritesheet } } as unknown as Phaser.Scene, survivors('library'));
    expect([...cache.keys()].sort()).toEqual([
      'lamplight-archivist', 'lamplight-deck-archivist', 'lamplight-felix',
      'lamplight-june', 'lamplight-kit', 'lamplight-walter',
    ]);
    await art.prepare('library', survivors('library'));
    expect(requests).toEqual([]);
  });

  it('shares in-flight downloads across the theatre and school, including duplicate clicks', async () => {
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => { release = resolve; });
    const { art, requests, cache, addImage, addSpriteSheet } = harness(() => blocked);
    const pending = Promise.all([
      art.prepare('school', survivors('school')),
      art.prepare('theatre', survivors('theatre')),
      art.prepare('theatre', survivors('theatre')),
    ]);
    expect(cache.size).toBe(0);
    expect(requests).toHaveLength(6);
    release();
    await pending;
    await art.prepare('school', survivors('school'));
    await art.prepare('caravan', []);
    expect(requests).toHaveLength(6);
    expect(addImage).toHaveBeenCalledTimes(1);
    expect(addSpriteSheet).toHaveBeenCalledTimes(4);
    expect(cache.get(JOURNEYS)?.dataSource).toHaveLength(1);
  });

  it('keeps a failed normal map out of the texture manager and retries just the missing half', async () => {
    let failed = true;
    const { art, requests, cache } = harness(async (url) => {
      if (failed && url.endsWith('-normal.png')) throw new Error('decode failed');
    });
    await expect(art.prepare('theatre', [])).rejects.toThrow('decode failed');
    expect(cache.has(JOURNEYS)).toBe(false);
    failed = false;
    await art.prepare('theatre', []);
    expect(requests).toEqual([
      '/lamplight/ruins/journeys.png', '/lamplight/ruins/journeys-normal.png', '/lamplight/ruins/journeys-normal.png',
    ]);
    expect(cache.get(JOURNEYS)?.dataSource).toHaveLength(1);
  });

  it('repairs an incomplete cache entry before allowing departure', async () => {
    const { art, cache } = harness();
    cache.set(JOURNEYS, { source: [{ width: 2048, height: 1408 }], dataSource: [] });
    await art.prepare('theatre', []);
    expect(cache.get(JOURNEYS)?.dataSource).toHaveLength(1);
  });

  it('rejects a decodable placeholder of the wrong dimensions and allows retry', async () => {
    const { art, cache } = harness();
    const width = vi.spyOn(Image.prototype, 'naturalWidth', 'get').mockReturnValue(1);
    await expect(art.prepare('gardens', [])).rejects.toThrow('Unexpected image dimensions');
    expect(cache.size).toBe(0);
    width.mockRestore();
    await art.prepare('gardens', []);
    expect(cache.size).toBe(1);
  });

  it('bounds a stalled request, ignores its late completion and lets a new attempt succeed', async () => {
    vi.useFakeTimers();
    let release!: () => void;
    let stall = true;
    const { art, cache, aborted } = harness(() => stall
      ? new Promise<void>((resolve) => { release = resolve; })
      : Promise.resolve());
    const failure = expect(art.prepare('gardens', [])).rejects.toThrow('interrupted');
    await vi.advanceTimersByTimeAsync(15_001);
    await failure;
    expect(aborted).toEqual(['/lamplight/ruins/orangery.webp']);
    release();
    await Promise.resolve();
    expect(cache.size).toBe(0);
    stall = false;
    await art.prepare('gardens', []);
    expect(cache.size).toBe(1);
  });

  it('never registers a pending pair after scene shutdown', async () => {
    const { art, cache, aborted } = harness(() => new Promise(() => {}));
    const failure = expect(art.prepare('theatre', [])).rejects.toThrow('interrupted');
    art.destroy();
    await failure;
    expect(aborted).toHaveLength(2);
    expect(cache.size).toBe(0);
  });
});
