import { describe, expect, it } from 'vitest';
import { advanceArrival, ARRIVAL_MS } from '../arrival';

describe('surface arrival', () => {
  it('keeps the transporter sound and camera on their original cues', () => {
    expect(advanceArrival(0, 0)).toEqual({ elapsed: 0, zoom: 1.94, playCue: false });
    expect(advanceArrival(660, 19).playCue).toBe(false);
    expect(advanceArrival(660, 20).playCue).toBe(true);
    expect(advanceArrival(680, 16).playCue).toBe(false);
    expect(advanceArrival(1140, 20).zoom).toBeCloseTo(1.47);
    expect(advanceArrival(2300, 20).zoom).toBe(1);
    expect(ARRIVAL_MS).toBe(2340);
  });

  it('finishes on slow WebGL without skipping the reveal or firing a late sound', () => {
    let elapsed = 0;
    let zoom = 1.94;
    let cues = 0;
    for (let i = 0; i < 12; i++) {
      const step = advanceArrival(elapsed, 1490);
      expect(step.zoom).toBeLessThanOrEqual(zoom);
      if (step.playCue) cues++;
      if (i === 3) expect(cues).toBe(1);
      if (i < 11) expect(step.elapsed).toBeLessThan(ARRIVAL_MS);
      ({ elapsed, zoom } = step);
    }
    expect({ elapsed, zoom, cues }).toEqual({ elapsed: ARRIVAL_MS, zoom: 1, cues: 1 });
  });

  it('waits while hidden and bounds a long interval on resume', () => {
    expect(advanceArrival(600, 0)).toMatchObject({ elapsed: 600, playCue: false });
    expect(advanceArrival(600, 60_000)).toMatchObject({ elapsed: 800, playCue: true });
  });
});
