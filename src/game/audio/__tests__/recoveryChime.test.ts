import { afterEach, expect, it, vi } from 'vitest';
import {
  playRecoveryChime,
  setAudioUnlockedGlobal,
  setMasterVolumeGlobal,
  setSfxEnabledGlobal,
} from '@/utils/speech';

function connect<T>(target: T) {
  return target;
}

afterEach(() => {
  setAudioUnlockedGlobal(false);
  setSfxEnabledGlobal(true);
  setMasterVolumeGlobal(0.7);
  vi.unstubAllGlobals();
});

it('rings the same three bells on every recovery and resolves the last with two more', () => {
  const attacks: { time: number; hz: number }[] = [];
  const context = vi.fn(class {
    sampleRate = 8000;
    currentTime = 1;
    createBuffer = () => ({ numberOfChannels: 0 });
    createConvolver = () => ({ connect });
    createStereoPanner = () => ({ connect, pan: { value: 0 } });
    createGain = () => ({
      connect,
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
    });
    createOscillator = () => {
      const frequency = { value: 0 };
      return {
        connect, frequency,
        start: (time: number) => attacks.push({ time, hz: frequency.value }),
        stop: vi.fn(),
      };
    };
  });
  vi.stubGlobal('window', { AudioContext: context });
  playRecoveryChime(false);
  setAudioUnlockedGlobal(true);
  setSfxEnabledGlobal(false);
  playRecoveryChime(true);
  setSfxEnabledGlobal(true);
  setMasterVolumeGlobal(0);
  playRecoveryChime(true);
  expect(context).not.toHaveBeenCalled();

  setMasterVolumeGlobal(0.7);
  playRecoveryChime(false);
  const ordinary = attacks.splice(0);
  expect(ordinary).toHaveLength(9);
  playRecoveryChime(true);
  expect(context).toHaveBeenCalledTimes(1);
  expect(attacks).toHaveLength(15);
  expect(attacks.slice(0, 9)).toEqual(ordinary);
  for (const [index, hz] of [293.665, 440, 659.255, 880, 1174.659].entries()) {
    const bell = attacks.slice(index * 3, index * 3 + 3);
    expect(bell[0].hz).toBeCloseTo(hz);
    for (const partial of bell) expect(partial.time).toBeCloseTo(1.19 + index * 0.23);
  }
});
