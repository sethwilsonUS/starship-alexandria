import { afterEach, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { useGameStore } from '@/store/gameStore';
import { quietRoom, setNarrationDucking, startAmbience, stopAmbience } from '../AudioDirector';
import { createLapping, fillLap } from '../lapping';

const initial = useGameStore.getState();

afterEach(() => {
  vi.unstubAllGlobals();
  setNarrationDucking(false);
  useGameStore.setState(initial);
});

it('gives successive contacts different swashes with a soft onset and a fading tail', () => {
  const samples = new Float32Array(24_000 * 1.7);
  const peak = (slice: Float32Array) => slice.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const crests = new Set<number>();
  for (let take = 0; take < 6; ++take) {
    fillLap(samples, take);
    const crest = peak(samples.subarray(0, 12_000));
    expect(crest).toBeGreaterThan(0.04);
    expect(peak(samples)).toBeLessThan(0.5);
    expect(peak(samples.subarray(0, 400))).toBeLessThan(crest / 4);
    expect(peak(samples.subarray(-3600))).toBeLessThan(crest / 5);
    expect(samples.at(-1)).toBeCloseTo(0);
    crests.add(crest);
  }
  expect(crests.size).toBe(6);
});

function rig() {
  const source = {
    start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn(),
    onended: () => {},
  };
  const level = { gain: { value: 0 }, connect: vi.fn(n => n), disconnect: vi.fn() };
  const pan = { pan: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() };
  const context = {
    state: 'running',
    createBuffer: () => ({ getChannelData: () => new Float32Array(40_800) }),
    createBufferSource: () => source,
    createGain: () => level,
    createStereoPanner: () => pan,
  };
  const bed = {
    muteNode: { context }, isPlaying: true, volume: 0,
    setVolume: vi.fn(), pause: vi.fn(), stop: vi.fn(), destroy: vi.fn(), play: () => true,
  };
  const scene = {
    events: new EventEmitter(),
    sound: { add: () => bed },
    time: { addEvent: ({ callback }: { callback: () => void }) => { for (let i = 0; i < 14; ++i) callback(); } },
  } as unknown as Phaser.Scene;
  useGameStore.setState({
    settings: { ...initial.settings, ambienceEnabled: true, masterVolume: 0.7, sfxEnabled: false },
    session: { ...initial.session, activeThemeId: 'harbor', gamePhase: 'exploring', launchGateOpen: false, audioUnlocked: true },
  });
  startAmbience(scene, 'ambience-harbor');
  return { scene, bed, source, level, pan, context };
}

it('mixes through the playing ambience even with effects off, and yields to quiet rooms', () => {
  const { scene, source, bed, pan, level, context } = rig();
  const lap = createLapping(scene);
  try {
    context.state = 'suspended';
    lap.hit(1, 0);
    context.state = 'running';
    lap.hit(0.75, -0.7);
    lap.hit(1, 0.7);
    expect(source.start).toHaveBeenCalledTimes(1);
    expect(pan.pan.value).toBeLessThan(0);
    expect(pan.connect).toHaveBeenCalledWith(bed.muteNode);
    setNarrationDucking(true);
    expect(bed.setVolume).toHaveBeenLastCalledWith(0.7 * 0.18 * 0.35);
    const before = level.gain.value;
    source.onended();
    expect(level.disconnect).toHaveBeenCalledOnce();
    const restore = quietRoom();
    try {
      lap.hit(0.55, 0.6);
      expect(source.start).toHaveBeenCalledTimes(1);
    } finally { restore(); }
    lap.hit(0.55, 0.6);
    expect(level.gain.value).toBeLessThan(before);
    expect(pan.pan.value).toBeGreaterThan(0);
    expect(source.start).toHaveBeenCalledTimes(2);
    useGameStore.getState().actions.setAmbienceEnabled(false);
    expect(source.stop).toHaveBeenCalledOnce();
    lap.hit(1, 0);
    expect(source.start).toHaveBeenCalledTimes(2);
  } finally {
    lap.destroy();
    stopAmbience(scene);
  }
});

it.each(['departure', 'remount'])('stops on blur, utility overlays and %s, and releases the scene listeners', exit => {
  const { scene, source } = rig();
  const window = new EventTarget();
  vi.stubGlobal('window', window);
  const removed = vi.spyOn(window, 'removeEventListener');
  const lap = createLapping(scene);
  try {
    lap.hit(1, 0);
    window.dispatchEvent(new Event('blur'));
    expect(source.stop).toHaveBeenCalledOnce();
    lap.hit(1, 0);
    useGameStore.setState(s => ({ session: { ...s.session, activeUtility: 'settings' } }));
    lap.hit(1, 0);
    expect(source.start).toHaveBeenCalledTimes(2);
    expect(source.stop).toHaveBeenCalledTimes(2);
    useGameStore.setState(s => ({ session: { ...s.session, activeUtility: null } }));
    lap.hit(1, 0);
    if (exit === 'remount') scene.events.emit('destroy');
    else lap.destroy();
    expect(scene.events.listenerCount('destroy')).toBe(0);
    expect(source.stop).toHaveBeenCalledTimes(3);
    expect(removed).toHaveBeenCalledWith('blur', expect.any(Function));
    lap.hit(1, 0);
    expect(source.start).toHaveBeenCalledTimes(3);
  } finally {
    lap.destroy();
    stopAmbience(scene);
  }
});
