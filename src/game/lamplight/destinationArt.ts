import type { ThemeId } from '../expeditions/types';
import { EXPEDITION_THEMES } from '../expeditions/contentIndex';
import { isNeighborhood } from './neighborhoods';
import { objectArt } from './objects';
import { castSheet } from './cast';
import { isJourney } from './journeys';
import { horizonFor } from './ruinsHorizon';

export const ATLAS = 'lamplight-ruins';
export const AFTERMATH = 'lamplight-aftermath';
export const NEIGHBORHOODS = 'lamplight-neighborhoods';
export const sunlight: Partial<
  Record<ThemeId, [alpha: number, angle: number, width: number]>
> = {
  scriptorium: [0.15, -0.34, 435],
  cathedral: [0.12, 0.34, 480],
  university: [0.19, -0.53, 682],
  gardens: [0.19, -0.35, 649],
  caravan: [0.17, -0.43, 730],
  school: [0.21, -0.49, 638],
  library: [0.16, 0.32, 624],
};

export const TRACES = 'lamplight-traces';
export const DAPPLE = 'lamplight-dapple';
export const POOL = 'lamplight-rainpool';

export const JOURNEYS = 'lamplight-journeys';
export const ORANGERY = 'lamplight-orangery';

// The school auditorium borrows its folding seats from the theatre.
export function usesJourneyAtlas(theme: ThemeId) {
  return isJourney(theme) || theme === 'school';
}

interface Picture {
  key: string;
  url: string;
  normal?: string;
  width: number;
  height: number;
  frame?: { frameWidth: number; frameHeight: number; endFrame?: number };
}

const ruins = '/lamplight/ruins/';

function atlas(key: string, name: string, width: number, height: number): Picture {
  return { key, url: ruins + name + '.webp', normal: ruins + name + '-normal.webp', width, height };
}

export function destinationArt(theme: ThemeId, survivors: readonly string[]): Picture[] {
  const pictures: Picture[] = [
    { ...castSheet('archivist'), width: 3072, height: 3456 },
    ...survivors.map((id) => ({ ...castSheet(id), width: 1152, height: 768 })),
    ...objectArt(EXPEDITION_THEMES[theme]),
    atlas(ATLAS, 'archive', 2048, 1600),
    atlas(AFTERMATH, 'aftermath', 2048, 848),
    atlas(TRACES, 'traces', 1664, 480),
  ];
  if (isNeighborhood(theme)) pictures.push(atlas(NEIGHBORHOODS, 'neighborhoods', 2048, 896));
  if (sunlight[theme]) {
    pictures.push({
      key: DAPPLE, url: ruins + 'dapple.webp', width: 1120, height: 1120,
      frame: { frameWidth: 112, frameHeight: 112, endFrame: 99 },
    });
  }
  // Surface puddles, the leaking roofs and Riverside's pool share the same reflections.
  if (['cathedral', 'gardens', 'harbor', 'theatre', 'school', 'rec', 'depot'].includes(theme)) {
    pictures.push({
      key: POOL, url: ruins + 'rainpool.webp', width: 1600, height: 800,
      frame: { frameWidth: 160, frameHeight: 80, endFrame: 95 },
    });
  }
  if (usesJourneyAtlas(theme)) {
    pictures.push({
      key: JOURNEYS, url: ruins + 'journeys.png', normal: ruins + 'journeys-normal.png', width: 2048, height: 1408,
    });
  }
  const horizon = horizonFor(theme);
  if (horizon) {
    pictures.push({ key: horizon.key, url: ruins + horizon.name + '.webp', width: 1024, height: 576 });
  }
  if (theme === 'gardens') {
    pictures.push({ key: ORANGERY, url: ruins + 'orangery.webp', width: 672, height: 378 });
  }
  return pictures;
}

// Keep a bounded, independent request per file. Back to deck can interrupt
// the selection without shutting down Phaser's loader or delaying East Branch.
const TIMEOUT_MS = 15_000;

export class DestinationArt {
  private readonly images = new Map<string, Promise<HTMLImageElement>>();
  private readonly retries = new Map<string, number>();
  private readonly lifetime = new AbortController();
  private readonly textures: Phaser.Textures.TextureManager;

  constructor(textures: Phaser.Textures.TextureManager) {
    this.textures = textures;
  }

  destroy() {
    this.lifetime.abort();
    this.images.clear();
    this.retries.clear();
  }

  async prepare(theme: ThemeId, survivors: readonly string[]) {
    await Promise.all(destinationArt(theme, survivors).map((picture) => this.ensure(picture)));
  }

  private ready({ key, normal, width, height }: Picture): boolean {
    if (!this.textures.exists(key)) return false;
    const texture = this.textures.get(key);
    const matches = (source?: Phaser.Textures.TextureSource) => source?.width === width && source.height === height;
    return matches(texture.source[0]) && (!normal || matches(texture.dataSource[0]));
  }

  private async ensure(picture: Picture) {
    if (this.ready(picture)) return;
    const { key, url, normal, frame } = picture;
    const [image, lighting] = await Promise.all([
      this.decode(url, picture),
      normal ? this.decode(normal, picture) : undefined,
    ]);
    if (this.lifetime.signal.aborted) throw new Error('Transporter closed');
    // Two sites can be awaiting the same atlas. Register it only once and
    // only after both halves have decoded, including on the Canvas renderer.
    if (this.ready(picture)) return;
    if (this.textures.exists(key)) this.textures.remove(key);
    if (frame) this.textures.addSpriteSheet(key, image, frame);
    else this.textures.addImage(key, image, lighting);
    if (!this.ready(picture)) throw new Error('Incomplete texture: ' + key);
    this.images.delete(url);
    if (normal) this.images.delete(normal);
  }

  private decode(url: string, { width, height }: Picture) {
    const pending = this.images.get(url);
    if (pending) return pending;
    const { signal } = this.lifetime;
    const retry = this.retries.get(url) ?? 0;
    const image = new Image();
    const request = new Promise<HTMLImageElement>((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
      };
      const cancel = () => {
        // A stalled decode may never settle, even after removing its source.
        cleanup();
        image.removeAttribute('src');
        reject(new Error('Image load interrupted: ' + url));
      };
      const timer = setTimeout(cancel, TIMEOUT_MS);
      signal.addEventListener('abort', cancel, { once: true });
      // A browser can reuse a corrupt HTTP 200 response even for a new Image.
      // Give just that file a fresh address while sharing requests by canonical URL.
      image.src = retry ? url + '?retry=' + retry : url;
      image.decode().then(() => {
        if (image.naturalWidth !== width || image.naturalHeight !== height) {
          reject(new Error('Unexpected image dimensions: ' + url));
        } else resolve(image);
      }, reject).finally(cleanup);
    }).catch((error) => {
      // Leave a successfully decoded companion available for a Retry.
      this.images.delete(url);
      if (!signal.aborted) this.retries.set(url, retry + 1);
      throw error;
    });
    this.images.set(url, request);
    return request;
  }
}
