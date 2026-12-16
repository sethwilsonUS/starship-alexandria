import type { ThemeId } from '../expeditions/types';
import { castSheet } from './cast';
import { isJourney } from './journeys';
import { horizonFor } from './ruinsHorizon';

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
  frame?: { frameWidth: number; frameHeight: number };
}

const ruins = '/lamplight/ruins/';

export function destinationArt(theme: ThemeId, survivors: readonly string[]): Picture[] {
  const pictures: Picture[] = survivors.map((id) => ({ ...castSheet(id), width: 1152, height: 768 }));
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
  private readonly lifetime = new AbortController();
  private readonly textures: Phaser.Textures.TextureManager;

  constructor(textures: Phaser.Textures.TextureManager) {
    this.textures = textures;
  }

  destroy() {
    this.lifetime.abort();
    this.images.clear();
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
    const image = new Image();
    const request = new Promise<HTMLImageElement>((resolve, reject) => {
      const cancel = () => {
        image.removeAttribute('src');
        reject(new Error('Image load interrupted: ' + url));
      };
      const timer = setTimeout(cancel, TIMEOUT_MS);
      signal.addEventListener('abort', cancel, { once: true });
      image.src = url;
      image.decode().then(() => {
        if (image.naturalWidth !== width || image.naturalHeight !== height) {
          reject(new Error('Unexpected image dimensions: ' + url));
        } else resolve(image);
      }, reject).finally(() => {
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
      });
    }).catch((error) => {
      // Leave a successfully decoded companion available for a Retry.
      this.images.delete(url);
      throw error;
    });
    this.images.set(url, request);
    return request;
  }
}
