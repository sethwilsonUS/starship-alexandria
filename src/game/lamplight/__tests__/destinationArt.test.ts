import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXPEDITION_THEMES, EXPEDITION_THEME_IDS, type ThemeId } from '../../expeditions';
import { DestinationArt, destinationArt, JOURNEYS } from '../destinationArt';
import manifest from '../../../../public/lamplight/ruins/manifest.json';
import objects from '../../../../public/lamplight/objects/manifest.json';
import castManifest from '../../../../public/lamplight/cast/manifest.json';

const dimensions = new Map<string, { width?: number; height?: number }>([
  ...manifest.assets.map((asset) => [asset.file.slice('public'.length), asset] as const),
  ...objects.assets.map((asset) => ['/lamplight/objects/' + asset.file, asset] as const),
  ...castManifest.assets.map((asset) => ['/lamplight/cast/' + asset.file, asset] as const),
]);
const survivors = (theme: ThemeId) => EXPEDITION_THEMES[theme].npcIds;

function harness(decode: (url: string) => Promise<void> = async () => {}) {
  const requests: string[] = [];
  const aborted: string[] = [];
  class TestImage {
    src = '';
    get size() { return dimensions.get(this.src.split('?')[0]); }
    get naturalWidth() { return this.size?.width; }
    get naturalHeight() { return this.size?.height; }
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
      source: [image.size],
      dataSource: normal ? [normal.size] : [],
    });
  });
  const addSpriteSheet = vi.fn((key: string, image: TestImage) => {
    cache.set(key, { source: [image.size], dataSource: [] });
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
    const expected = ['archivist', ...survivors(theme)].map((id) => '/lamplight/cast/' + id + '-sheet.webp');
    for (const name of ['book', 'journal', 'map', 'transporter']) expected.push('/lamplight/objects/' + name + '.png');
    if (EXPEDITION_THEMES[theme].vault) {
      for (const name of ['clue-' + theme, 'vault-' + theme, 'vault-' + theme + '-open']) {
        expected.push('/lamplight/objects/' + name + '.png');
      }
    }
    const atlases = ['archive', 'traces', 'aftermath'];
    if (['school', 'library', 'depot', 'rec'].includes(theme)) atlases.push('neighborhoods');
    for (const atlas of atlases) {
      expected.push('/lamplight/ruins/' + atlas + '.webp', '/lamplight/ruins/' + atlas + '-normal.webp');
    }
    if (['scriptorium', 'cathedral', 'university', 'gardens', 'caravan', 'school', 'library'].includes(theme)) {
      expected.push('/lamplight/ruins/dapple.webp');
    }
    if (['cathedral', 'gardens', 'harbor', 'theatre', 'school', 'rec', 'depot'].includes(theme)) {
      expected.push('/lamplight/ruins/rainpool.webp');
    }
    if (['harbor', 'theatre', 'caravan', 'observatory', 'school'].includes(theme)) {
      expected.push('/lamplight/ruins/journeys.png', '/lamplight/ruins/journeys-normal.png');
    }
    if (theme === 'gardens') expected.push('/lamplight/ruins/orangery.webp');
    if (theme === 'harbor') expected.push('/lamplight/ruins/quay.webp');
    if (theme === 'observatory') expected.push('/lamplight/ruins/summit.webp');
    expect(files.sort()).toEqual(expected.sort());
    expect(requests).toEqual([]);
    for (const { url, normal, width, height, frame } of pictures) {
      expect(dimensions.get(url)).toMatchObject({ width, height });
      if (normal) expect(dimensions.get(normal)).toMatchObject({ width, height });
      if (frame) {
        expect(width % frame.frameWidth).toBe(0);
        expect(height % frame.frameHeight).toBe(0);
      }
    }
  });

  it('repairs an incomplete shared neighborhood normal map on the next trip', async () => {
    const { art, cache, requests } = harness();
    await art.prepare('library', survivors('library'));
    const texture = cache.get('lamplight-neighborhoods')!;
    texture.dataSource = [{ width: 1, height: 1 }];
    requests.length = 0;
    await art.prepare('library', survivors('library'));
    expect(requests.sort()).toEqual(['/lamplight/ruins/neighborhoods-normal.webp', '/lamplight/ruins/neighborhoods.webp']);
    expect(cache.get('lamplight-neighborhoods')?.dataSource[0]).toMatchObject({ width: 2048, height: 896 });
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
    const sites: ThemeId[] = ['school', 'theatre'];
    const expected = new Map(sites.flatMap((theme) =>
      destinationArt(theme, survivors(theme)).map((picture) => [picture.key, picture] as const)));
    const urls = [...expected.values()].flatMap(({ url, normal }) => normal ? [url, normal] : [url]);
    expect(requests.sort()).toEqual(urls.sort());
    release();
    await pending;
    await art.prepare('school', survivors('school'));
    expect(requests.sort()).toEqual(urls.sort());
    expect(addImage.mock.calls.length + addSpriteSheet.mock.calls.length).toBe(expected.size);
    expect(cache.get(JOURNEYS)?.dataSource).toHaveLength(1);
  });

  it('keeps a failed normal map out of the texture manager and retries just the missing half', async () => {
    let failed = true;
    const { art, requests, cache } = harness(async (url) => {
      if (failed && url.includes('journeys-normal.png')) throw new Error('decode failed');
    });
    await expect(art.prepare('theatre', [])).rejects.toThrow('decode failed');
    expect(cache.has(JOURNEYS)).toBe(false);
    requests.length = 0;
    await expect(art.prepare('theatre', [])).rejects.toThrow('decode failed');
    failed = false;
    await art.prepare('theatre', []);
    expect(requests).toEqual([
      '/lamplight/ruins/journeys-normal.png?retry=1', '/lamplight/ruins/journeys-normal.png?retry=2',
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
    expect(cache.size).toBe(destinationArt('gardens', []).length);
  });

  it('bounds a stalled request, ignores its late completion and lets a new attempt succeed', async () => {
    vi.useFakeTimers();
    let release!: () => void;
    let stall = true;
    const { art, cache, aborted } = harness((url) => stall && url.endsWith('/orangery.webp')
      ? new Promise<void>((resolve) => { release = resolve; })
      : Promise.resolve());
    const failure = expect(art.prepare('gardens', [])).rejects.toThrow('interrupted');
    await vi.advanceTimersByTimeAsync(15_001);
    await failure;
    expect(aborted).toEqual(['/lamplight/ruins/orangery.webp']);
    release();
    await Promise.resolve();
    expect(cache.has('lamplight-orangery')).toBe(false);
    stall = false;
    await art.prepare('gardens', []);
    expect(cache.size).toBe(destinationArt('gardens', []).length);
  });

  it('drops a stalled request’s abort listener once it times out', async () => {
    vi.useFakeTimers();
    const { art, aborted } = harness((url) => url.endsWith('/orangery.webp')
      ? new Promise(() => {}) : Promise.resolve());
    const failure = expect(art.prepare('gardens', [])).rejects.toThrow('interrupted');
    await vi.advanceTimersByTimeAsync(15_001);
    await failure;
    art.destroy();
    expect(aborted).toEqual(['/lamplight/ruins/orangery.webp']);
  });

  it('never registers a pending pair after scene shutdown', async () => {
    vi.useFakeTimers();
    const { art, cache, aborted } = harness(() => new Promise(() => {}));
    const failure = expect(art.prepare('theatre', [])).rejects.toThrow('interrupted');
    art.destroy();
    await failure;
    expect(aborted).toContain('/lamplight/ruins/journeys-normal.png');
    expect(aborted).toContain('/lamplight/cast/archivist-sheet.webp');
    expect(vi.getTimerCount()).toBe(0);
    expect(cache.size).toBe(0);
  });
});
