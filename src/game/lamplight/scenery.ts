import { SeededRandom } from '@/game/expeditions/rng';
import type { GeneratedExpedition, Zone } from '@/game/expeditions/types';

export interface RuinLight {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  color: number;
}

export type Stamp = { name: string; x: number; y: number; scale: number; alpha: number; solid?: boolean };
export type Wash = { name: string; x: number; y: number; w: number; h: number; alpha: number; tint: number };
export const STEP = 80;
export const BRASS = 0xff983f;

export function center(index: number): number {
  return STEP * (index + 0.5);
}

/** Draw from the semantic map, never from collision tile numbers. This seeded
 * scenery stream does not consume or change any of the generator's streams. */
export abstract class Scenery {
  readonly floors: Stamp[] = [];
  readonly inlay: Stamp[] = [];
  readonly shadow: Wash[] = [];
  readonly details: Stamp[] = [];
  readonly walls: Stamp[] = [];
  readonly glow: Wash[] = [];
  readonly lights: RuinLight[] = [];
  protected readonly rng: SeededRandom;
  protected readonly occupied = new Set<string>();
  protected readonly byId = new Map<string, Zone>();

  constructor(protected readonly world: GeneratedExpedition) {
    this.rng = new SeededRandom(world.seed + '|' + world.themeId + '|lamplight');
    for (const z of world.zones) this.byId.set(z.id, z);
    for (const {
      position: { x, y },
    } of [...world.entities, world.vault])
      this.occupied.add(x + ',' + y);
  }

  protected sortByDepth() {
    this.details.sort((a, b) => a.y - b.y);
    this.walls.sort((a, b) => a.y - b.y);
  }

  protected open(x: number, y: number): boolean {
    return this.world.cells[y]?.[x]?.walkable ?? false;
  }

  protected variant(name: string, n = 3): string {
    return name + this.rng.int(0, n - 1);
  }

  protected place(list: Stamp[], name: string, x: number, y: number, scale = 1, alpha = 1): void {
    list.push({ name, x, y, scale, alpha });
  }

  protected shade(x: number, y: number, w: number, h: number, alpha: number): void {
    this.shadow.push({ name: 'shade', x, y, w, h, alpha, tint: 0xffffff });
  }

  protected halo(x: number, y: number, w: number, h: number, tint: number, alpha: number): void {
    this.glow.push({ name: 'glow', x, y, w, h, tint, alpha });
  }

  protected fire(x: number, y: number, color = BRASS, radius = 166, intensity = 0.67): void {
    this.halo(x, y, radius * 1.65, radius * 1.52, color, 0.23);
    this.halo(x, y, radius * 0.45, radius * 0.43, color, 0.32);
    if (!this.lights.some((light) => Math.hypot(x - light.x, y - light.y) < 71)) {
      this.lights.push({ x, y, color, radius, intensity });
    }
  }

  protected feature(name: string, x: number, y: number, scale = 1, solid = false): void {
    const wide = ['desk', 'lab', 'pew', 'seedbank', 'sphere', 'telescope'].includes(name);
    this.shade(x + 3, y + 8, (wide ? 210 : 108) * scale, (wide ? 110 : 67) * scale, 0.81);
    this.details.push({ name, x, y, scale, alpha: 1, solid });
    switch (name) {
      case 'broken':
        this.fire(x + 21 * scale, y - 28 * scale, BRASS, 112, 0.53);
        break;
      case 'seedbank':
        this.fire(x + 6 * scale, y - 69 * scale, 0x6ae7c0, 174, 0.58);
        break;
      case 'stand':
        this.fire(x, y - 78 * scale, BRASS, 184);
        break;
      case 'lamp':
        this.fire(x, y - 16 * scale, BRASS, 167);
        break;
      case 'candles0':
        this.fire(x + 4 * scale, y - 28 * scale, BRASS, 145);
        break;
      case 'lab':
        this.fire(x - 40 * scale, y - 68 * scale, 0x73fae5, 155);
        break;
      case 'desk':
        this.fire(x - 70 * scale, y - 91 * scale, BRASS, 175);
        break;
      case 'sphere':
        this.fire(x, y - 89 * scale, 0xffb15b, 158, 0.42);
        break;
    }
  }

  /** Depth available for a north wall before it would overpaint another passage. */
  protected headroom(x: number, y: number): number {
    let count = 0;
    while (count < 5 && !this.open(x, y - count)) count++;
    return count;
  }
}
