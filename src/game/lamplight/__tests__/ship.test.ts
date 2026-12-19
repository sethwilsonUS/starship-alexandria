import { describe, expect, it } from 'vitest';
import { interiorZoom, deckCenterY, deckFootY, departureCenter, describeShip, shipBayCount, shipBayFill, shipView, SHIP_PAD, SHIP_CENTER, SHIP_WALK } from '../ship';
import { ARCHIVE_CREW } from '../shipStops';
import { desktopViewport } from '../../viewport';

describe('deck framing', () => {
  it('keeps a clear sightline over the hood and an invertible walk near both crew members', () => {
    const crew = ARCHIVE_CREW;
    for (const person of crew) {
      for (const dx of [-30, 0, 30]) {
        const x = person.x + dx;
        const back = deckFootY(x, 554, crew);
        expect(back - 117).toBeGreaterThan(person.y - 42);
        let prev = back - 1;
        for (let y = 554; y <= SHIP_WALK.bottom; y += 3) {
          const sole = deckFootY(x, y, crew);
          expect(sole).toBeGreaterThan(prev);
          expect(deckFootY(x, sole, crew, true)).toBeCloseTo(y);
          prev = sole;
        }
      }
    }
    expect(deckFootY(720, 554, crew)).toBe(554);
    expect(deckFootY(SHIP_PAD.x, SHIP_PAD.y, crew)).toBe(SHIP_PAD.y);
  });

  it('keeps the wider archive clear of both control bars without exposing a painted edge', () => {
    for (const density of [1, 1.25, 5 / 3]) {
      for (const [w, h] of [[1536, 864], [512, 384], [320, 720], [3840, 1080]]) {
        const { width, height } = desktopViewport(w, h, density);
        const zoom = interiorZoom(width, height, density);
        expect(width / zoom).toBeLessThanOrEqual(2336.001);
        expect(height / zoom).toBeLessThanOrEqual(1312.001);
        if (w !== 1536) continue;
        const center = deckCenterY(height / zoom, SHIP_WALK.bottom, h);
        expect((99 - center) * zoom / density + h / 2).toBeGreaterThan(72);
        expect((SHIP_WALK.bottom - center) * zoom / density + h / 2).toBeLessThan(h - 98);
      }
    }
  });

  it('holds the camera still at 16:9 and reveals more glass after the fifth shelf', () => {
    expect(deckCenterY(864, SHIP_CENTER.y, 864)).toBe(432);
    expect(deckCenterY(864, SHIP_CENTER.y, 864, true)).toBeLessThan(400);
    expect(deckCenterY(864, 554, 864, true)).toBe(deckCenterY(864, SHIP_CENTER.y, 864, true));
  });

  it('reveals the wren on approach at 32:9 without hiding the traveller behind the dock', () => {
    const height = 648;
    expect(deckCenterY(height, 554, 720, true) - height / 2 + 64).toBeLessThan(103);
    let previous = -Infinity;
    for (let y = 554; y <= SHIP_WALK.bottom; y++) {
      const center = deckCenterY(height, y, 720, true);
      expect(center + height / 2 - 98 * (height / 720)).toBeGreaterThanOrEqual(y + 15);
      // Screen travel must never reverse the direction of the key press.
      expect(y - center).toBeGreaterThan(previous);
      previous = y - center;
    }
  });
});

describe('departure framing', () => {
  it('preserves the wide shot and keeps both head and boots in view after resizing', () => {
    const shot = { x: 838, y: 455 };
    const zoom = 1.27;
    expect(departureCenter(shot, SHIP_PAD, { width: 1536, height: 864, zoom })).toEqual(shot);
    for (const [w, h] of [[320, 690], [3840, 1080], [2048, 360]]) {
      const frame = desktopViewport(w, h);
      for (const z of [zoom, 1.95]) {
        const { x, y } = departureCenter(shot, SHIP_PAD, { ...frame, zoom: z });
        expect(Math.abs(x - SHIP_PAD.x) + 70).toBeLessThanOrEqual(frame.width / (2 * z) + 0.001);
        expect(y - frame.height / (2 * z)).toBeLessThanOrEqual(SHIP_PAD.y - 120);
        expect(y + frame.height / (2 * z)).toBeGreaterThanOrEqual(SHIP_PAD.y + 16);
      }
    }
  });
});

describe('The growing orbital library', () => {
  it('changes light with recovery, without a timer or save migration', () => {
    expect([0, 2, 3, 6, 9, 12, 155].map((n) => shipView(n).phase)).toEqual([
      'sunrise',
      'sunrise',
      'day',
      'sunset',
      'night',
      'sunrise',
      'night',
    ]);
    expect(describeShip(0)).toContain('Sunrise');
    expect(describeShip(9)).toContain('aurora');
    expect(shipView(-42)).toEqual(shipView(0));
    expect(shipView(NaN)).toEqual(shipView(0));
  });

  it.each([
    [7, 'manuscript', 'restored manuscript'],
    [21, 'port', 'left window'],
    [42, 'starboard', 'Two domed galleries'],
    [84, 'bridge', 'vaulted bridge'],
    [147, 'dome', 'Dome of the Index'],
  ] as const)('shows and describes the change at %i fragments', (at, stage, feature) => {
    expect(shipView(at - 1)[stage]).toBe(false);
    expect(describeShip(at - 1)).not.toContain(feature);
    expect(shipView(at)[stage]).toBe(true);
    expect(describeShip(at)).toContain(feature);
    expect(shipView(1000)[stage]).toBe(true);
  });

  it('keeps filling browsable bays after all gallery lamps have come on', () => {
    expect(shipView(167).lamps).toBe(0);
    expect(describeShip(168)).toContain('1 reading lamp is lit');
    expect(describeShip(210)).toContain('2 reading lamps are lit');
    expect(shipView(1000).lamps).toBe(20);
    expect(shipView(10000).lamps).toBe(20);
    expect(shipBayCount(10000)).toBe(477);
    expect(shipBayFill(10000, 476)).toBe(4);
  });
});

describe('the four reading rooms', () => {
  it.each([
    [0, 'hearth', 'above the first shelves'],
    [11, 'hearth', 'above the first shelves'],
    [12, 'garden', 'Flowers trail'],
    [41, 'garden', 'Flowers trail'],
    [42, 'orrery', 'brass dial'],
    [104, 'orrery', 'brass dial'],
    [105, 'rose', 'rose window'],
    [155, 'rose', 'rose window'],
    [1000, 'rose', 'rose window'],
  ] as const)('describes the room at %i even when a different shelf is in view', (n, room, text) => {
    expect(shipView(n).room).toBe(room);
    expect(describeShip(n)).toContain(text);
    expect(describeShip(n)).toContain('clockwork wren');
  });
});
