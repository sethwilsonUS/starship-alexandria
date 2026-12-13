import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXPEDITION_THEME_IDS, generateExpedition } from '../../expeditions';
import { buildScenery } from '../ruins';
import { STEP } from '../scenery';

const frames = Object.assign(
  {},
  ...['frames', 'journeys', 'aftermath'].map((name) =>
    JSON.parse(readFileSync('public/lamplight/ruins/' + name + '.json', 'utf8')),
  ),
);
const broken = /^(buckled|lancet|portico|trellis|wreck|boxSeat|buried|awning)[01]$/;
const panel = /^(inkspill|impact|astrolabe|seedtrail|washout|velvetspill|frost|kelim)$/;

describe('damaged architecture', () => {
  it.each(EXPEDITION_THEME_IDS)('keeps the %s skyline distinct and debris on the ground', (themeId) => {
    for (const seed of ['theme-' + themeId, 'winter', 'salvage', 'steady-lantern']) {
      const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
      const { walls, inlay, details } = buildScenery(world);
      const skyline = walls.filter(({ name }) => broken.test(name));
      for (const { name, x, y } of skyline) {
        // Duplicate fallen beams or torn curtains side-by-side read as one
        // repeating wallpaper pattern, even when their lighting differs.
        const neighbors = skyline.filter(
          (other) =>
            other.name === name && Math.abs(other.y - y) < 8 && Math.abs(other.x - x) < 2.5 * STEP,
        );
        expect(neighbors, name + ' ' + seed).toHaveLength(1);
      }
      expect(
        [...walls, ...inlay, ...details].filter(({ name }) => name !== 'orangery' && !frames[name]),
      ).toEqual([]);
      expect(details.some(({ name }) => /^(tidemark|fault)/.test(name))).toBe(false);
      for (const patch of inlay.filter(({ name }) => panel.test(name))) {
        expect(details.some(({ x, y, solid }) => solid && x === patch.x && y === patch.y)).toBe(true);
      }
      for (const { x, y, scale, name } of details.filter(({ name }) => name.startsWith('flotsam'))) {
        const { w, h, ox, oy } = frames[name];
        expect(Math.min((x % STEP) - ox * scale, (y % STEP) - oy * scale)).toBeGreaterThan(0);
        expect(Math.max((x % STEP) + (w - ox) * scale, (y % STEP) + (h - oy) * scale)).toBeLessThan(
          STEP,
        );
      }
    }
  });

  it('reserves the Athenaeum rotunda and keeps a path around the masonry', () => {
    for (const seed of ['theme-gardens', 'winter', 'salvage']) {
      const world = generateExpedition({ themeId: 'gardens', seed, collectedFragmentIds: [] });
      const { spawn, cells } = world;
      expect(buildScenery(world).walls.filter(({ name }) => name === 'orangery')).toHaveLength(1);
      for (let dx = -3; dx <= 3; dx++) {
        for (let dy = -5; dy <= -1; dy++) {
          expect(cells[spawn.y + dy][spawn.x + dx].walkable).toBe(
            Math.abs(dx) === 3 || dy === -5 || dy === -1,
          );
        }
      }
    }
  });
});
