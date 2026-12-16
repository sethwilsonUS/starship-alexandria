import { describe, expect, it } from 'vitest';
import { TILE } from '@/data/tilesets';
import { edgeVeil } from '../FogRenderer';

describe('painted scenery at the edge of the fog', () => {
  const walls = Array.from({ length: 10 }, (_, y) => Array.from({ length: 12 }, (_, x) =>
    (y === 5 && x >= 3 && x <= 8) || (x === 8 && y === 6) ? TILE.EMPTY : TILE.WALL,
  ));
  const { alpha, w, resolution: n } = edgeVeil(walls);
  const row = (x: number, y: number) =>
    Array.from({ length: n }, (_, i) => alpha[(y * n + 2) * w + x * n + i]);

  it('adds no opacity to any painted floor, including the narrow walkway', () => {
    walls.forEach((cells, y) => cells.forEach((cell, x) => {
      if (cell !== TILE.EMPTY) return;
      for (let i = 0; i < n; i++) {
        const at = (y * n + i) * w + x * n;
        expect(alpha.slice(at, at + n).every(value => value === 0)).toBe(true);
      }
    }));
  });

  it('softens the last tile of sea and leaves the tall painted backdrop intact', () => {
    const edge = row(2, 5);
    expect(edge[0]).toBe(255);
    expect(edge.at(-1)).toBeLessThan(10);
    expect(edge.every((v, i) => i === 0 || edge[i - 1] > v)).toBe(true);
    expect(row(5, 3).every(v => v === 0)).toBe(true);
    expect(row(5, 1).every(v => v === 255)).toBe(true);
  });
});
