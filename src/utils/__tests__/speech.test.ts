import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearVoiceManifestCacheForTests, type VoiceManifest } from '../voiceManifest';
import {
  cancelSpeech,
  getTTSEnabled,
  onNarrationActivity,
  playBumpSound,
  playDiscoveryChime,
  setAudioUnlockedGlobal,
  setMasterVolumeGlobal,
  setSfxEnabledGlobal,
  setTTSEnabledGlobal,
  speak,
  speakAnnouncement,
  tryPlayIntercom,
} from '../speech';

const voiceManifest: VoiceManifest = {
  version: 1,
  generatedAt: '2026-05-19T00:00:00.000Z',
  clips: [
    {
      lineId: 'opening.welcome.01',
      textHash: 'hash-1',
      path: '/audio/voices/opening/opening.welcome.01.mp3',
      model: 'eleven_v3',
      voice: 'George',
      durationMs: null,
      formats: [
        {
          format: 'mp3',
          path: '/audio/voices/opening/opening.welcome.01.mp3',
          bytes: 100,
          sha256: 'a'.repeat(64),
          provenance: {
            encoder: 'ffmpeg',
            encoderVersion: '8.1',
            sourceFormat: 'mp3',
          },
        },
        {
          format: 'ogg',
          path: '/audio/voices/opening/opening.welcome.01.ogg',
          bytes: 90,
          sha256: 'b'.repeat(64),
          provenance: {
            encoder: 'ffmpeg',
            encoderVersion: '8.1',
            sourceFormat: 'mp3',
          },
        },
      ],
    },
  ],
};

class TestUtterance {
  rate = 1;
  pitch = 1;

  constructor(public text: string) {}
}

async function flushPromises(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function installBrowserSpeech() {
  const synth = {
    cancel: vi.fn(),
    speak: vi.fn(),
  };

  vi.stubGlobal('window', { speechSynthesis: synth });
  vi.stubGlobal('SpeechSynthesisUtterance', TestUtterance);

  return synth;
}

function installManifestFetch(manifest: unknown = voiceManifest) {
  const json = vi.fn().mockResolvedValue(manifest);
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function installAudio(playImpl: () => Promise<void> = () => Promise.resolve()) {
  const instances: TestAudio[] = [];
  const playMock = vi.fn(playImpl);

  class TestAudio extends EventTarget {
    currentTime = 0;
    volume = 1;
    pause = vi.fn();
    src = '';
    ended = false;
    error: { code: number } | null = null;
    canPlayType = () => '';

    removeAttribute(key: string) {
      if (key === 'src') this.src = '';
    }

    load() {
      this.currentTime = 0;
      this.ended = false;
      this.error = null;
    }

    finish() {
      this.ended = true;
      this.dispatchEvent(new Event('ended'));
    }

    fail() {
      this.error = { code: 4 };
      this.dispatchEvent(new Event('error'));
    }

    constructor(src = '') {
      super();
      this.src = src;
      instances.push(this);
    }

    play = playMock;
  }

  vi.stubGlobal('Audio', TestAudio);

  return { instances, play: playMock };
}

beforeEach(() => {
  clearVoiceManifestCacheForTests();
  setAudioUnlockedGlobal(true);
  setTTSEnabledGlobal(true);
  setSfxEnabledGlobal(true);
  setMasterVolumeGlobal(0.7);
});

afterEach(() => {
  cancelSpeech();
  clearVoiceManifestCacheForTests();
  setAudioUnlockedGlobal(false);
  setTTSEnabledGlobal(true);
  setSfxEnabledGlobal(true);
  setMasterVolumeGlobal(0.7);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('tryPlayIntercom', () => {
  const id = 'opening.welcome.01';

  it('plays over the sound effects channel at master volume when automatic narration is off', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    setTTSEnabledGlobal(false);
    setMasterVolumeGlobal(0.35);
    const start = vi.fn();
    const stop = tryPlayIntercom(id, start);
    await flushPromises();
    expect(start).toHaveBeenCalledOnce();
    expect(instances[0].volume).toBe(0.35);
    expect(getTTSEnabled()).toBe(false);
    stop?.();
    expect(instances[0].pause).toHaveBeenCalledOnce();
  });

  it('permits captions without requesting sound when muted and waits for the launch gesture', () => {
    const fetch = installManifestFetch();
    setAudioUnlockedGlobal(false);
    expect(tryPlayIntercom(id, vi.fn())).toBeNull();
    setAudioUnlockedGlobal(true);
    setSfxEnabledGlobal(false);
    expect(tryPlayIntercom(id, vi.fn())).toBeTypeOf('function');
    setSfxEnabledGlobal(true);
    setMasterVolumeGlobal(0);
    expect(tryPlayIntercom(id, vi.fn())).toBeTypeOf('function');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('yields to speech during loading, playback and cancellation', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    speak('Earlier line.', { voiceLineId: id });
    expect(tryPlayIntercom(id, vi.fn())).toBeNull();
    await flushPromises();
    expect(tryPlayIntercom(id, vi.fn())).toBeNull();
    instances[0].finish();
    const stop = tryPlayIntercom(id, vi.fn());
    await flushPromises();
    speak('Higher-priority line.', { voiceLineId: id });
    await flushPromises();
    stop?.();
    expect(instances[0].pause).toHaveBeenCalledOnce();
    expect(instances[0].src).toBe(voiceManifest.clips[0].path);
    expect(tryPlayIntercom(id, vi.fn())).toBeNull();
  });
});

describe('speak', () => {
  it('does not construct or play narration before the launch gesture unlocks audio', async () => {
    const synth = installBrowserSpeech();
    const fetchMock = installManifestFetch();
    const { instances, play } = installAudio();
    setAudioUnlockedGlobal(false);

    speak('Dynamic room announcement.', { voiceLineId: ['nav.room.crypt'] });
    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
    });
    await flushPromises();

    expect(synth.speak).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(instances).toHaveLength(0);
    expect(play).not.toHaveBeenCalled();
  });

  it('keeps unrecorded and recorded greetings silent when narration is off', () => {
    const synth = installBrowserSpeech();
    const fetchMock = installManifestFetch();
    setTTSEnabledGlobal(false);

    speak('Nell, a lighthouse keeper.', { voiceLineId: 'nav.npc.nell' });
    speak('Hello from the library.', { voiceLineId: 'npc.martha.first-meet.0' });

    expect(synth.speak).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('plays a local voice clip for a matching voice line id', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const onStart = vi.fn();

    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
      onStart,
    });
    await flushPromises();

    expect(instances[0]?.src).toBe('/audio/voices/opening/opening.welcome.01.mp3');
    expect(play).toHaveBeenCalledTimes(1);
    expect(synth.speak).not.toHaveBeenCalled();
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('makes a manual replay possible without changing the narration preference or unlocking audio', async () => {
    installBrowserSpeech();
    const fetch = installManifestFetch();
    const { instances } = installAudio();
    const options = { voiceLineId: 'opening.welcome.01', manualPlayback: true };
    setTTSEnabledGlobal(false);
    setAudioUnlockedGlobal(false);
    speak('Welcome aboard.', options);
    expect(fetch).not.toHaveBeenCalled();
    setAudioUnlockedGlobal(true);
    setMasterVolumeGlobal(0.35);
    speak('Welcome aboard.', options);
    await flushPromises();
    expect(instances[0].volume).toBe(0.35);
    expect(getTTSEnabled()).toBe(false);
    speak('Another line.', { voiceLineId: options.voiceLineId });
    await flushPromises();
    expect(instances).toHaveLength(1);
  });

  it('keeps the music ducked through the entire room list and releases it once', async () => {
    installBrowserSpeech();
    const ids = ['npc.martha.hint.intro', 'npc.martha.hint.room.3', 'npc.martha.hint.room.2'];
    installManifestFetch({
      ...voiceManifest,
      clips: ids.map((lineId) => ({ ...voiceManifest.clips[0], lineId, path: '/' + lineId + '.mp3' })),
    });
    const { instances } = installAudio();
    const activity = vi.fn();
    const unsubscribe = onNarrationActivity(activity);
    const onStart = vi.fn();
    const onEnd = vi.fn();
    try {
      speak('Look here. The refectory. The reading room.', { voiceLineId: ids, onStart, onEnd });
      for (let i = 0; i < ids.length; i++) {
        await flushPromises();
        expect(instances).toHaveLength(2);
        const current = instances[i % 2];
        expect(current.src).toBe('/' + ids[i] + '.mp3');
        if (i + 1 < ids.length) expect(instances[(i + 1) % 2].src).toBe('/' + ids[i + 1] + '.mp3');
        expect(activity.mock.calls).toEqual([[true]]);
        expect(onEnd).not.toHaveBeenCalled();
        current.finish();
      }
      expect(activity.mock.calls).toEqual([[true], [false]]);
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onEnd).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });

  it('drops late audio callbacks when a different line has started or narration is disabled', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    const id = 'opening.welcome.01';
    const onEnd = vi.fn();
    const options = { voiceLineId: [id, id], onEnd };
    speak('First line.', options);
    await flushPromises();
    speak('Next line.', options);
    await flushPromises();
    expect(instances[0].pause).toHaveBeenCalledOnce();
    instances[0].dispatchEvent(new Event('ended'));
    instances[0].dispatchEvent(new Event('error'));
    setTTSEnabledGlobal(false);
    expect(instances).toHaveLength(2);
    for (const audio of instances) {
      expect(audio.src).toBe('');
      audio.dispatchEvent(new Event('ended'));
    }
    expect(onEnd).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('recycles both players across interruptions without retaining a pending preload', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const id = 'opening.welcome.01';
    for (let i = 0; i < 20; i++) {
      speak('Directions.', { voiceLineId: [id, id] });
      await flushPromises();
    }
    expect(play).toHaveBeenCalledTimes(20);
    expect(instances).toHaveLength(2);
    cancelSpeech();
    expect(instances.map((audio) => audio.src)).toEqual(['', '']);
  });

  it.each(['resolve', 'reject'] as const)('ignores a late %s of play after the same player changes owners', async (outcome) => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const pending = Promise.withResolvers<void>();
    play.mockReturnValueOnce(pending.promise);
    const oldStart = vi.fn();
    const onError = vi.fn();
    const onEnd = vi.fn();
    const voiceLineId = 'opening.welcome.01';
    speak('Old reading.', { voiceLineId, onStart: oldStart, onError });
    await flushPromises();
    speak('New reading.', { voiceLineId, onError, onEnd });
    await flushPromises();
    expect(instances).toHaveLength(1);
    instances[0].dispatchEvent(new Event('error'));
    instances[0].dispatchEvent(new Event('ended'));
    expect(onEnd).not.toHaveBeenCalled();
    if (outcome === 'resolve') pending.resolve();
    else pending.reject(new Error('Superseded'));
    await flushPromises();
    expect(oldStart).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(instances[0].pause).toHaveBeenCalledOnce();
    instances[0].finish();
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('does not let the first clip’s controls pause a later digit on the same player', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const id = 'opening.welcome.01';
    const onStart = vi.fn();
    speak('A repeated digit.', { voiceLineId: [id, id, id], onStart });
    await flushPromises();
    instances[0].finish();
    await flushPromises();
    instances[1].finish();
    await flushPromises();
    const controls = onStart.mock.calls[0][0];
    controls.pause();
    controls.resume();
    expect(play).toHaveBeenCalledTimes(3);
    expect(instances[0].pause).not.toHaveBeenCalled();
    expect(instances[0].src).toBe(voiceManifest.clips[0].path);
  });

  it('stops just the displaced reading and ignores cleanup from a previous control', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    const voiceLineId = 'opening.welcome.01';
    const cancelled = vi.fn();
    const ended = vi.fn();
    const stop = speak('On the shelf.', { voiceLineId, onCancel: cancelled });
    await flushPromises();
    const next = speak('Open the book.', { voiceLineId, onCancel: cancelled, onEnd: ended });
    await flushPromises();
    stop();
    expect(cancelled).toHaveBeenCalledOnce();
    expect(instances[0].pause).toHaveBeenCalledOnce();
    expect(instances).toHaveLength(1);
    instances[0].finish();
    next();
    expect(ended).toHaveBeenCalledOnce();
    expect(cancelled).toHaveBeenCalledOnce();
  });

  it('does not let a displaced announcement claim speech started by a cancellation handler', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const voiceLineId = 'opening.welcome.01';
    const onEnd = vi.fn();
    speak('Old reading.', {
      voiceLineId,
      onCancel: () => { speak('New dialogue.', { voiceLineId, onEnd }); },
    });
    await flushPromises();
    const announcement = speakAnnouncement('Room.', voiceLineId);
    await flushPromises();
    expect(announcement.pending()).toBe(false);
    announcement.cancel();
    expect(play).toHaveBeenCalledTimes(2);
    instances[0].finish();
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('never starts a cancelled line when the manifest arrives', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { play } = installAudio();
    speak('First line.', { voiceLineId: 'opening.welcome.01' });
    setTTSEnabledGlobal(false);
    await flushPromises();
    expect(play).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('reports a rejected play and subsequent error just once', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio(() => Promise.reject(new Error('Audio blocked')));
    const onError = vi.fn();
    speak('First line.', { voiceLineId: 'opening.welcome.01', onError });
    await flushPromises();
    instances[0].dispatchEvent(new Event('error'));
    expect(onError).toHaveBeenCalledOnce();
  });

  it('rejects the whole room announcement when any recording is missing', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    const text = 'Look here. The reading room.';
    const onError = vi.fn();
    speak(text, { voiceLineId: ['opening.welcome.01', 'missing.room'], onError });
    await flushPromises();
    expect(instances).toHaveLength(0);
    expect(synth.speak).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
  });

  it('handles a recording that fails after playback has begun', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    const onEnd = vi.fn();
    const onError = vi.fn();
    speak('The refectory.', { voiceLineId: 'opening.welcome.01', onEnd, onError });
    await flushPromises();
    instances[0].canPlayType = () => 'probably';
    instances[0].fail();
    instances[0].dispatchEvent(new Event('ended'));
    expect(synth.speak).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
  });

  it('never falls back to browser speech for missing local clips', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch({ ...voiceManifest, clips: [] });
    installAudio();

    const onError = vi.fn();
    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
      onError,
    });
    await flushPromises();

    expect(synth.speak).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('tries the same performance in OGG if its MP3 cannot load', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const onError = vi.fn();
    const pending = Promise.withResolvers<void>();
    // Simulate a decoder failing the MP3 before playback, then rejecting
    // its old play promise after the replacement has already started.
    // The OGG must remain in control of the reused player.
    play.mockReturnValueOnce(pending.promise);
    speak('Welcome aboard.', { voiceLineId: 'opening.welcome.01', onError });
    await flushPromises();
    instances[0].canPlayType = () => 'probably';
    instances[0].fail();
    await flushPromises();
    pending.reject(new Error('Unsupported source'));
    await flushPromises();
    expect(instances[0].src).toBe(voiceManifest.clips[0].formats[1].path);
    expect(synth.speak).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it.each([true, false])('handles preloads that fail before their turn with OGG support %s', async (supported) => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const id = 'opening.welcome.01';
    const onError = vi.fn();
    const onEnd = vi.fn();
    const activity = vi.fn();
    const unsubscribe = onNarrationActivity(activity);
    try {
      speak('Two directions.', { voiceLineId: [id, id], onError, onEnd });
      await flushPromises();
      const preload = instances[1];
      preload.canPlayType = () => supported ? 'probably' : '';
      preload.error = { code: 2 };
      preload.dispatchEvent(new Event('error'));
      expect(onError).not.toHaveBeenCalled();
      instances[0].finish();
      await flushPromises();
      if (supported) {
        expect(preload.src).toBe(voiceManifest.clips[0].formats[1].path);
        preload.finish();
      }
      expect(play).toHaveBeenCalledTimes(supported ? 2 : 1);
      expect(onEnd).toHaveBeenCalledTimes(supported ? 1 : 0);
      expect(onError).toHaveBeenCalledTimes(supported ? 0 : 1);
      expect(activity.mock.calls).toEqual([[true], [false]]);
    } finally {
      unsubscribe();
    }
  });

  it('pauses a reading in place, restores music, and cannot resume after close', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const onStart = vi.fn();
    const activity = vi.fn();
    const unsubscribe = onNarrationActivity(activity);
    try {
      speak('Hope', { voiceLineId: 'opening.welcome.01', onStart });
      await flushPromises();
      instances[0].currentTime = 14;
      const controls = onStart.mock.calls[0][0];
      controls.pause();
      expect(instances[0].pause).toHaveBeenCalledOnce();
      expect(instances[0].currentTime).toBe(14);
      controls.resume();
      await flushPromises();
      expect(activity.mock.calls).toEqual([[true], [false], [true]]);
      expect(instances).toHaveLength(1);
      cancelSpeech();
      controls.resume();
      expect(play).toHaveBeenCalledTimes(2);
      expect(instances[0].currentTime).toBe(0);
    } finally {
      unsubscribe();
    }
  });

  it('keeps the bookmark when pausing interrupts a buffering resume', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances, play } = installAudio();
    const onStart = vi.fn();
    const onError = vi.fn();
    speak('Hope', { voiceLineId: 'opening.welcome.01', onStart, onError });
    await flushPromises();
    const controls = onStart.mock.calls[0][0];
    instances[0].currentTime = 14;
    controls.pause();
    let interrupt!: (reason: Error) => void;
    play.mockImplementationOnce(() => new Promise<void>((_, reject) => { interrupt = reject; }));
    controls.resume();
    controls.pause();
    controls.resume();
    interrupt(new DOMException('Interrupted by pause', 'AbortError'));
    await flushPromises();
    expect(onError).not.toHaveBeenCalled();
    expect(instances[0].pause).toHaveBeenCalledTimes(2);
    expect(instances[0].currentTime).toBe(14);
    controls.pause();
    expect(instances[0].pause).toHaveBeenCalledTimes(3);
  });

  it('cancels a spoken hint in the breath after a journal reading', async () => {
    installBrowserSpeech();
    const ids = ['story.diary', 'story.controls.close'];
    installManifestFetch({
      ...voiceManifest,
      clips: ids.map((lineId) => ({ ...voiceManifest.clips[0], lineId })),
    });
    const { instances, play } = installAudio();
    speak('I hope she’s right.', { voiceLineId: ids });
    await flushPromises();
    vi.useFakeTimers();
    try {
      instances[0].finish();
      expect(play).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(1);
      cancelSpeech();
      expect(vi.getTimerCount()).toBe(0);
      expect(instances[1].src).toBe('');
      await vi.runAllTimersAsync();
      expect(play).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels active local audio', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();

    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
    });
    await flushPromises();

    cancelSpeech();

    expect(instances[0]?.pause).toHaveBeenCalledTimes(1);
    expect(instances[0]?.currentTime).toBe(0);
  });

  it('applies live master-volume changes to active local narration', async () => {
    installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();

    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
    });
    await flushPromises();
    setMasterVolumeGlobal(0.25);

    expect(instances[0]?.volume).toBe(0.25);
  });
});

describe('sound effects', () => {
  it('does not create an audio context before the launch gesture', () => {
    const AudioContextMock = vi.fn();
    vi.stubGlobal('window', { AudioContext: AudioContextMock });
    setAudioUnlockedGlobal(false);

    playBumpSound();

    expect(AudioContextMock).not.toHaveBeenCalled();
  });

  it('does not create or schedule browser tones at zero master volume', () => {
    const createOscillator = vi.fn();
    const createGain = vi.fn();
    const AudioContextMock = vi.fn(class {
      state = 'running';
      currentTime = 0;
      createOscillator = createOscillator;
      createGain = createGain;
    });
    vi.stubGlobal('window', { AudioContext: AudioContextMock });
    setMasterVolumeGlobal(0);

    playBumpSound();
    playDiscoveryChime();

    expect(AudioContextMock).not.toHaveBeenCalled();
    expect(createOscillator).not.toHaveBeenCalled();
    expect(createGain).not.toHaveBeenCalled();
  });

  it('ramps audible browser tones all the way to silence without exponential zero targets', () => {
    const gainParams = Array.from({ length: 2 }, () => ({
      cancelScheduledValues: vi.fn(),
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    }));
    let gainIndex = 0;
    const createGain = vi.fn(() => ({
      connect: vi.fn(),
      gain: gainParams[gainIndex++],
    }));
    const createOscillator = vi.fn(() => ({
      connect: vi.fn(),
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      start: vi.fn(),
      stop: vi.fn(),
      type: 'sine',
    }));
    const AudioContextMock = vi.fn(class {
      state = 'running';
      currentTime = 12;
      destination = {};
      createOscillator = createOscillator;
      createGain = createGain;
      resume = vi.fn();
    });
    vi.stubGlobal('window', { AudioContext: AudioContextMock });
    setMasterVolumeGlobal(0.5);

    playBumpSound();
    playBumpSound();
    expect(createOscillator).toHaveBeenCalledTimes(1);
    expect(gainParams[0].setValueAtTime).toHaveBeenCalledWith(0, 12);
    expect(gainParams[0].linearRampToValueAtTime).toHaveBeenNthCalledWith(1, 0.05, 12.003);
    playDiscoveryChime();

    expect(gainParams[0].cancelScheduledValues).toHaveBeenCalledWith(12);
    expect(gainParams[0].linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 12.1);
    expect(gainParams[1].cancelScheduledValues).toHaveBeenCalledWith(12);
    expect(gainParams[1].linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 12.4);
    expect(gainParams[0].exponentialRampToValueAtTime).not.toHaveBeenCalled();
    expect(gainParams[1].exponentialRampToValueAtTime).not.toHaveBeenCalled();

    setMasterVolumeGlobal(0);
    playBumpSound();
    playDiscoveryChime();
    expect(createOscillator).toHaveBeenCalledTimes(2);
    expect(createGain).toHaveBeenCalledTimes(2);
  });
});
