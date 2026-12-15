import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { ambienceInput } from '../../audio/AudioDirector';
import { createHavenPurr, fillPurr } from '../havenPurr';

vi.mock('../../audio/AudioDirector', () => ({ ambienceInput: vi.fn() }));

it('keeps the loop seam quiet and the purr softer than the library bed', () => {
  const samples = new Float32Array(16_000 * 5.2);
  fillPurr(samples);
  const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
  expect(rms).toBeGreaterThan(0.015);
  expect(rms).toBeLessThan(0.031);
  expect(samples[0]).toBeCloseTo(samples.at(-1)!, 3);
});

it('tracks Haven through the ambience bus, yields to fog and releases the loop on remount', () => {
  const scene = { events: new EventEmitter() } as unknown as Phaser.Scene;
  const level = { gain: { value: 1, setTargetAtTime: vi.fn() }, connect: vi.fn(n => n), disconnect: vi.fn() };
  const side = { pan: { setTargetAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() };
  const source = { start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn(), onended: () => {} };
  const input = { context: {
    currentTime: 10, state: 'running',
    createBuffer: (_channels: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => source, createGain: () => level, createStereoPanner: () => side,
  } } as unknown as GainNode;
  vi.mocked(ambienceInput).mockReturnValueOnce(undefined).mockReturnValue(input);
  const purr = createHavenPurr(scene);
  purr.update(1, 0, true);
  purr.update(0, 0, false);
  purr.update(0, 6, true);
  expect(source.start).not.toHaveBeenCalled();
  purr.update(1, 0, true);
  expect(side.connect).toHaveBeenCalledWith(input);
  expect(side.pan.setTargetAtTime.mock.lastCall![0]).toBeGreaterThan(0);
  const near = level.gain.setTargetAtTime.mock.lastCall![0];
  purr.update(1, 0, true, 1);
  expect(level.gain.setTargetAtTime.mock.lastCall![0]).toBeGreaterThan(near);
  purr.update(-1, 2, true);
  expect(side.pan.setTargetAtTime.mock.lastCall![0]).toBeLessThan(0);
  expect(level.gain.setTargetAtTime.mock.lastCall![0]).toBeLessThan(near);
  purr.update(-1, 2, false);
  expect(level.gain.setTargetAtTime.mock.lastCall![0]).toBe(0);
  scene.events.emit('destroy');
  source.onended();
  purr.update(1, 0, true);
  purr.destroy();
  expect(source.start).toHaveBeenCalledOnce();
  expect(source.stop).toHaveBeenCalledOnce();
  expect(side.disconnect).toHaveBeenCalledOnce();
});
