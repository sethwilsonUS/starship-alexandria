import { SeededRandom } from '../expeditions/rng';

/** Time the rise, contact and return wash from one clock. A hidden tab
 * shouldn't queue up a minute of impacts to play on the next frame. */
export class QuayTide {
  private readonly random: SeededRandom;
  private last?: number;
  private contact = -4;
  private next = 2.3;
  private nextSide = -0.52;
  private nextHeight = 0.88;

  seconds = 0;
  pan = 0;
  strength = 0;

  constructor(seed: string) {
    this.random = new SeededRandom(seed + '|swell');
  }

  get age() { return this.seconds - this.contact; }
  get until() { return this.next - this.seconds; }
  get approachingPan() { return this.nextSide; }
  get approachingStrength() { return this.nextHeight; }

  advance(timeMs: number) {
    const delta = timeMs - (this.last ?? timeMs);
    this.last = timeMs;
    this.seconds += Math.min(100, Math.max(0, delta)) / 1000;
    if (this.seconds < this.next) return false;
    this.contact = this.next;
    this.pan = this.nextSide;
    this.strength = this.nextHeight;
    this.next += 3.05 + this.random.next() * 1.9;
    const side = this.random.chance(0.7) ? -Math.sign(this.pan) : Math.sign(this.pan);
    this.nextSide = side * (0.23 + this.random.next() * 0.49);
    this.nextHeight = 0.55 + this.random.next() * 0.45;
    return true;
  }
}
