import { describe, expect, it, vi } from 'vitest';
import { TILE_SIZE } from '@/config/gameConfig';
import { Player } from '../../entities/Player';
import { archivistFrame, lanternOffsets, PET_DURATION_MS, victoryFrame } from '../cast';
import * as lights from '../characterLight';

vi.mock('phaser', () => ({ BlendModes: { ADD: 1 } }));

const exploring = { gamePhase: 'exploring', activeUtility: null } as const;
const center = 4.5 * TILE_SIZE;

function archivist() {
  const ring = {
    alpha: 1,
    scaleX: 1,
    setStrokeStyle() { return this; },
    setScale(x: number) { this.scaleX = x; return this; },
    setAlpha(a: number) { this.alpha = a; return this; },
  };
  const layer = () => ({
    frame: { width: 192, height: 192 },
    texture: { getSourceImage: () => null },
    setAlpha() { return this; },
    setTint() { return this; },
    setDisplaySize() { return this; },
    setOrigin() { return this; },
    setFrame() { return this; },
    setPosition() { return this; },
    setBlendMode() { return this; },
    once() {},
  });
  const scene = {
    game: { renderer: {} },
    textures: { exists: () => true, createCanvas: () => ({}) },
    add: {
      ellipse: () => ring,
      sprite: layer,
      image: layer,
      container: (x: number, y: number) => ({
        x, y, scene, depth: 0,
        add(child: { parentContainer: unknown }) { child.parentContainer = this; },
        setPosition(u: number, v: number) { this.x = u; this.y = v; },
        setDepth(n: number) { this.depth = n; return this; },
      }),
    },
  } as unknown as Phaser.Scene;
  return Object.assign(new Player(scene, 4, 4), { locator: ring });
}

describe('the archivist offers a hand', () => {
  it('places the rim light and lamp in world space at rest, midstep and in a salute', () => {
    const player = archivist();
    const illuminate = vi.spyOn(lights, 'characterLight');
    vi.stubGlobal('HTMLImageElement', class {});
    vi.stubGlobal('HTMLCanvasElement', class {});
    function check(frame: number, x: number, y: number) {
      player.bearer.illuminate('library', 'wood', []);
      expect(illuminate.mock.lastCall?.[2]).toEqual({ x, y });
      const [dx, dy] = lanternOffsets[frame];
      expect(player.bearer.lamp.x).toBeCloseTo(x + dx * player.bearer.size / 96);
      expect(player.bearer.lamp.y).toBeCloseTo(y + player.bearer.feet + dy * player.bearer.size / 96);
    }
    try {
      player.update(16, false, exploring);
      check(archivistFrame('down', null, 16), center, center);
      player.petHaven({ x: 3, y: 3 }, 21);
      player.update(16, true, exploring);
      const pet = player.petPose!;
      check(pet.frame, center + pet.x, center + pet.y);
      player.setDirection('right');
      player.beginStep();
      player.container.x += TILE_SIZE / 2;
      player.update(16, false, exploring);
      check(archivistFrame('right', 0.5, 0), center + TILE_SIZE / 2, center);
      player.container.x += TILE_SIZE / 2;
      player.endStep();
      player.setGridPosition(5, 4);
      player.celebrate('fragment');
      player.update(16, false, exploring);
      check(victoryFrame('fragment', 'right', 0, false)!, center + TILE_SIZE, center);
    } finally {
      illuminate.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it.each([0, 21, 27, 38])('reaches the near ear from every side at height %d and keeps the lamp behind', (height) => {
    const player = archivist();
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      if (height && !dx && !dy) continue;
      player.petHaven({ x: 4 + dx, y: 4 + dy }, height);
      const frames = new Set<number>();
      for (let t = 40; t < PET_DURATION_MS; t += 40) {
        expect(player.update(40, false, exploring)).toBeNull();
        const { side, frame, x, y, hand, reach, paws } = player.petPose!;
        frames.add(frame);
        expect(player.getDirection()).toBe(side === 1 ? 'right' : 'left');
        expect(player.container.depth).toBeGreaterThan(10.45);
        expect(player.celebrating).toBe(false);
        expect(player.getPixelPosition()).toEqual({ x: center, y: center });
        const [lampX, lampY] = lanternOffsets[frame];
        expect(lampX * side).toBeLessThan(0);
        expect(player.bearer.lamp.x).toBeCloseTo(center + x + lampX * player.bearer.size / 96);
        expect(player.bearer.lamp.y).toBeCloseTo(center + y + player.bearer.feet + lampY * player.bearer.size / 96);
        if (height) {
          expect(paws.x).toBeCloseTo(center + dx * TILE_SIZE);
          expect(paws.y).toBeCloseTo(center + dy * TILE_SIZE + 17 - height);
        }
        if (reach === 1) {
          expect(Math.abs(hand.x - (paws.x - side * 12))).toBeLessThan(4);
          expect(Math.abs(hand.y - (paws.y - 44))).toBeLessThan(4);
        }
      }
      expect(frames.size).toBe(16);
      player.update(40, false, exploring);
      expect(player.petPose).toBeNull();
      expect(player.bearer.parent.x).toBe(0);
      expect(player.bearer.parent.y).toBe(0);
      expect(player.container.depth).toBe(10);
      expect(player.getGridPosition()).toEqual({ x: 4, y: 4 });
    }
  });

  it.each([-1, 1] as const)('keeps Haven on his tile when reaching to side %d in a narrow aisle', (side) => {
    const player = archivist();
    for (const dy of [-1, 1]) {
      player.petHaven({ x: 4, y: 4 + dy }, 0, side);
      player.update(20, true, exploring);
      const { x, paws, hand } = player.petPose!;
      expect(x * side).toBeLessThan(0);
      expect(Math.abs(paws.x - center) + 30).toBeLessThanOrEqual(TILE_SIZE / 2);
      expect(Math.abs(hand.x - (paws.x - side * 12))).toBeLessThan(4);
    }
  });

  it('can switch sides for a blocked aisle and holds one static pose with reduced motion', () => {
    const player = archivist();
    player.petHaven({ x: 4, y: 3 }, 38, 1);
    player.update(20, true, exploring);
    const contact = player.petPose!;
    expect(contact).toMatchObject({ side: 1, reach: 1, frame: 267 });
    for (let i = 0; i < 24; i++) {
      player.update(100, true, exploring);
      expect(player.petPose).toMatchObject({ frame: contact.frame, hand: contact.hand, reach: 1 });
    }
  });

  it('lets the first step, a modal or a recovery immediately end the gesture', () => {
    const player = archivist();
    const pet = () => {
      expect(player.petHaven({ x: 4, y: 4 })).toBe(true);
      player.update(20, true, exploring);
      expect(player.petPose).toMatchObject({ side: 1, reach: 1 });
      expect(player.locator.scaleX).toBeLessThan(0.65);
      expect(player.locator.alpha).toBeGreaterThan(0.6);
    };
    pet();
    player.beginStep();
    expect(player.petHaven({ x: 4, y: 4 })).toBe(false);
    expect(player.petPose).toBeNull();
    expect(player.locator).toMatchObject({ scaleX: 1, alpha: 1 });
    expect(player.bearer.parent.x).toBe(0);
    player.endStep();
    pet();
    player.update(20, false, { ...exploring, activeUtility: 'settings' });
    expect(player.petPose).toBeNull();
    expect(player.locator).toMatchObject({ scaleX: 1, alpha: 1 });
    pet();
    player.celebrate('fragment');
    expect(player.petHaven({ x: 4, y: 4 })).toBe(false);
    expect(player.petPose).toBeNull();
    expect(player.locator).toMatchObject({ scaleX: 1, alpha: 1 });
    expect(player.celebrating).toBe(true);
  });
});
