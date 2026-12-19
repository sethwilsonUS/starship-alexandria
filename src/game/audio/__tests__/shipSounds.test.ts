import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import * as speech from '@/utils/speech';
import manifest from '../../../../public/lamplight/ship-sounds/manifest.json';
import { quietRoom, setNarrationDucking, startAmbience, stopAmbience } from '../AudioDirector';
import { createShipSounds } from '../shipSounds';

const initial = useGameStore.getState();
const cues = {
  archive: 'wren', passage: 'frame', lending: 'paper', pantry: 'plates',
  armory: 'clasp', workshop: 'ratchet', bridge: 'radio',
} as const;
const rooms = Object.keys(cues) as (keyof typeof cues)[];
const directory = '/lamplight/ship-sounds/';
const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

it('ships both checked encodings of every original sound', () => {
  const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex');
  expect(hash(readFileSync(manifest.source))).toBe(manifest.sourceSha256);
  const files = [...Object.values(cues), 'thimble'].flatMap(name => [name + '.ogg', name + '.mp3']);
  expect(manifest.clips.map(clip => clip.file).sort()).toEqual(files.sort());
  expect(readdirSync('public' + directory).sort()).toEqual([...files, 'manifest.json'].sort());
  for (const clip of manifest.clips) {
    const data = readFileSync('public' + directory + clip.file);
    expect(data.length).toBe(clip.bytes);
    expect(hash(data)).toBe(clip.sha256);
    if (clip.file.endsWith('.ogg')) {
      expect(data.toString('ascii', 0, 4)).toBe('OggS');
      expect(data.subarray(0, 60).includes('vorbis')).toBe(true);
    } else {
      expect(data.toString('ascii', 0, 3) === 'ID3' || data[0] === 0xff).toBe(true);
    }
  }
});

let release: (() => void) | undefined;
afterEach(() => {
  release?.();
  release = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setNarrationDucking(false);
  useGameStore.setState(initial);
});

function rig(room: keyof typeof cues = 'archive') {
  vi.useFakeTimers();
  const busy = vi.spyOn(speech, 'isNarrationBusy').mockReturnValue(false);
  const fetch = vi.fn(async (url: string, _options: RequestInit) => ({
    ok: true, arrayBuffer: async () => url,
  }));
  vi.stubGlobal('fetch', fetch);
  const create = vi.fn(() => ({
    buffer: '', playbackRate: { value: 1 }, start: vi.fn(), stop: vi.fn(),
    connect: vi.fn(), disconnect: vi.fn(), onended: () => {},
  }));
  const context = {
    state: 'running', createBufferSource: create,
    decodeAudioData: vi.fn(async (url: string) => url),
  };
  const bed = {
    muteNode: { context }, isPlaying: true, volume: 0, play: vi.fn(() => true),
    setVolume: vi.fn(), pause: vi.fn(), resume: vi.fn(), stop: vi.fn(), destroy: vi.fn(),
  };
  const scene = {
    events: new EventEmitter(),
    sound: { add: () => bed },
    time: {
      addEvent: ({ callback }: { callback: () => void }) => {
        for (let i = 0; i < 14; ++i) callback();
      },
      delayedCall(ms: number, callback: () => void) {
        const timer = setTimeout(callback, ms);
        return { remove: () => clearTimeout(timer) };
      },
    },
  } as unknown as Phaser.Scene;
  useGameStore.setState({
    session: { ...initial.session, launchGateOpen: false, contentReady: true, audioUnlocked: true, gamePhase: 'ship' },
    settings: { ...initial.settings, masterVolume: 0.7, ambienceEnabled: true, sfxEnabled: false },
  });
  startAmbience(scene, 'ship-engine');
  const sounds = createShipSounds(scene, room);
  release = () => {
    sounds.destroy();
    stopAmbience(scene);
  };
  const last = () => create.mock.results.at(-1)!.value as ReturnType<typeof create>;
  return { scene, sounds, last, bed, create, busy, context, fetch };
}

it('moves each accent onto the same engine bed with effects off, and never overlaps', async () => {
  const { bed, sounds, last, fetch, create } = rig();
  for (const room of rooms) {
    const previous = create.mock.calls.length ? last() : undefined;
    sounds.enter(room);
    if (previous) {
      expect(previous.stop).toHaveBeenCalledOnce();
      expect(previous.disconnect).toHaveBeenCalledOnce();
    }
    await advance(10_000);
    expect(last().buffer).toBe(directory + cues[room] + '.ogg');
    expect(last().connect).toHaveBeenCalledWith(bed.muteNode);
    expect(last().start).toHaveBeenCalledOnce();
  }
  await advance(30_000);
  expect(create).toHaveBeenCalledTimes(7);
  const radio = last();
  radio.onended();
  expect(radio.disconnect).toHaveBeenCalledOnce();
  await advance(1000);
  expect(create).toHaveBeenCalledTimes(8);
  expect(fetch).toHaveBeenCalledTimes(7);
  expect(bed.play).toHaveBeenCalledOnce();
  expect(bed.stop).not.toHaveBeenCalled();
});

it('lets speech and intercom finish, ducks under a new voice, and respects quiet views', async () => {
  const { bed, busy, create, fetch } = rig('passage');
  busy.mockReturnValue(true);
  await advance(3000);
  expect(fetch).not.toHaveBeenCalled();
  busy.mockReturnValue(false);
  const resume = quietRoom();
  try {
    await advance(3000);
    expect(create).not.toHaveBeenCalled();
  } finally { resume(); }
  await advance(1000);
  expect(create).toHaveBeenCalledOnce();
  setNarrationDucking(true);
  expect(bed.setVolume).toHaveBeenLastCalledWith(0.7 * 0.18 * 0.35);
});

it('drops outdated decodes even if we have already returned through the same door', async () => {
  const { context, create, fetch, sounds, last } = rig('passage');
  const first = Promise.withResolvers<string>();
  context.decodeAudioData.mockReturnValueOnce(first.promise);
  await advance(2000);
  sounds.enter('pantry');
  await advance(400);
  sounds.enter('passage');
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  await advance(2000);
  first.resolve('old');
  await advance(50);
  expect(create).toHaveBeenCalledOnce();
  expect(last().buffer).toBe(directory + 'frame.ogg');
  expect(last().stop).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('waits through loading speech and a suspended engine and can fall back to MP3', async () => {
  const { context, fetch, busy, create, last } = rig('pantry');
  context.state = 'suspended';
  await advance(3000);
  expect(fetch).not.toHaveBeenCalled();
  context.state = 'running';
  context.decodeAudioData.mockRejectedValueOnce(new Error('Vorbis not supported'))
    .mockImplementationOnce(async url => {
      busy.mockReturnValue(true);
      return url;
    });
  await advance(3000);
  expect(create).not.toHaveBeenCalled();
  busy.mockReturnValue(false);
  await advance(1000);
  expect(last().buffer).toBe(directory + 'plates.mp3');
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('gives Kit the gap between turns of the wren only after the handoff, including revisits', async () => {
  const { last, sounds, create } = rig();
  useGameStore.setState(s => ({ inventory: { ...s.inventory, thimble: 'identified' } }));
  await advance(10_000);
  expect(last().buffer).toBe(directory + 'wren.ogg');
  last().onended();
  await advance(14_000);
  expect(create).toHaveBeenCalledOnce();
  useGameStore.setState(s => ({ inventory: { ...s.inventory, thimble: 'returned' } }));
  await advance(2000);
  expect(last().buffer).toBe(directory + 'thimble.ogg');
  last().onended();
  await advance(13_000);
  expect(last().buffer).toBe(directory + 'wren.ogg');
  sounds.enter('bridge');
  await advance(2000);
  expect(last().buffer).toBe(directory + 'radio.ogg');
  sounds.enter('archive');
  await advance(2000);
  expect(last().buffer).toBe(directory + 'thimble.ogg');
});

it('silences muted, covered and departing rooms, including an in-flight request', async () => {
  const { context, create, last, fetch } = rig('armory');
  const late = Promise.withResolvers<string>();
  context.decodeAudioData.mockReturnValueOnce(late.promise);
  await advance(2000);
  const { actions } = useGameStore.getState();
  actions.setAmbienceEnabled(false);
  late.resolve('stale');
  await advance(4000);
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(create).not.toHaveBeenCalled();
  actions.setAmbienceEnabled(true);
  await advance(1000);
  expect(last().buffer).toBe(directory + 'clasp.ogg');
  actions.setMasterVolume(0);
  expect(last().stop).toHaveBeenCalledOnce();
  await advance(28_000);
  actions.setMasterVolume(0.5);
  await advance(1000);
  expect(create).toHaveBeenCalledTimes(2);
  useGameStore.setState(s => ({ session: { ...s.session, activeUtility: 'inventory' } }));
  expect(last().stop).toHaveBeenCalledOnce();
  await advance(30_000);
  useGameStore.setState(s => ({ session: { ...s.session, activeUtility: null, gamePhase: 'departing' } }));
  await advance(30_000);
  expect(create).toHaveBeenCalledTimes(2);
});

it.each(['shutdown', 'destroy'])('stops on blur, then releases every listener and timer on %s', async event => {
  const window = new EventTarget();
  vi.stubGlobal('window', window);
  const removed = vi.spyOn(window, 'removeEventListener');
  const { scene, sounds, create, last } = rig('workshop');
  await advance(2000);
  window.dispatchEvent(new Event('blur'));
  expect(last().stop).toHaveBeenCalledOnce();
  sounds.enter('bridge');
  await advance(2000);
  scene.events.emit(event);
  expect(last().disconnect).toHaveBeenCalledOnce();
  expect(scene.events.listenerCount('shutdown')).toBe(0);
  expect(scene.events.listenerCount('destroy')).toBe(0);
  expect(removed).toHaveBeenCalledWith('blur', expect.any(Function));
  sounds.enter('archive');
  await advance(30_000);
  expect(vi.getTimerCount()).toBe(0);
  expect(create).toHaveBeenCalledTimes(2);
});

it('lets a missing room sound fail quietly and keeps the other rooms available', async () => {
  const { create, sounds, last, fetch } = rig('armory');
  fetch.mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'));
  await advance(60_000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(create).not.toHaveBeenCalled();
  sounds.enter('lending');
  await advance(2000);
  expect(last().buffer).toBe(directory + 'paper.ogg');
});

it('drops a late decode on hide or shutdown and never plays into an unfocused tab', async () => {
  const document = Object.assign(new EventTarget(), { hidden: false, hasFocus: vi.fn(() => true) });
  vi.stubGlobal('document', document);
  const { scene, context, create, fetch } = rig('workshop');
  const pending = Promise.withResolvers<string>();
  context.decodeAudioData.mockReturnValue(pending.promise);
  await advance(2000);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  await advance(3000);
  document.hidden = false;
  document.hasFocus.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  await advance(3000);
  expect(fetch).toHaveBeenCalledOnce();
  document.hasFocus.mockReturnValue(true);
  await advance(1000);
  expect(fetch).toHaveBeenCalledTimes(2);
  scene.events.emit('shutdown');
  pending.resolve('stale');
  await advance(30_000);
  expect(create).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it('stops an active room accent immediately during a quiet view and when stopping the engine', async () => {
  const { scene, sounds, last } = rig('bridge');
  await advance(1900);
  const first = last();
  const resume = quietRoom();
  try {
    expect(first.stop).toHaveBeenCalledOnce();
    expect(first.disconnect).toHaveBeenCalledOnce();
  } finally { resume(); }
  sounds.enter('armory');
  await advance(1900);
  expect(last()).not.toBe(first);
  stopAmbience(scene);
  expect(last().stop).toHaveBeenCalledOnce();
  expect(last().disconnect).toHaveBeenCalledOnce();
});

it('survives a context closing under an active voice and unregisters on shutdown', async () => {
  const { sounds, scene, last } = rig('pantry');
  await advance(1900);
  last().stop.mockImplementation(() => { throw new Error('closed'); });
  last().disconnect.mockImplementation(() => { throw new Error('closed'); });
  sounds.destroy();
  expect(scene.events.listenerCount('shutdown')).toBe(0);
  expect(last().disconnect).toHaveBeenCalledOnce();
});

it('remembers a failed Vorbis decode on the current audio context across doors', async () => {
  const { sounds, context, fetch, last } = rig('pantry');
  context.decodeAudioData.mockRejectedValueOnce(new Error('unsupported codec'));
  await advance(1900);
  sounds.enter('bridge');
  await advance(1900);
  expect(last().buffer).toBe(directory + 'radio.mp3');
  expect(fetch).toHaveBeenCalledTimes(3);
});
