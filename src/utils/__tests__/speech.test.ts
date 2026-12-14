import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearVoiceManifestCacheForTests, type VoiceManifest } from '../voiceManifest';
import {
  cancelSpeech,
  getTTSEnabled,
  onNarrationActivity,
  playBumpSound,
  playDiscoveryChime,
  setAudioUnlockedGlobal,
  setBrowserTtsFallbackEnabled,
  setMasterVolumeGlobal,
  setSfxEnabledGlobal,
  setTTSEnabledGlobal,
  speak,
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
      model: 'gpt-4o-mini-tts',
      voice: 'marin',
      durationMs: null,
      formats: [
        {
          format: 'mp3',
          path: '/audio/voices/opening/opening.welcome.01.mp3',
          bytes: 100,
          sha256: 'a'.repeat(64),
          provenance: {
            encoder: 'openai-audio-speech',
            encoderVersion: 'gpt-4o-mini-tts',
            sourceFormat: 'text',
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

    constructor(public src: string) {
      super();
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
  setBrowserTtsFallbackEnabled(false);
});

afterEach(() => {
  cancelSpeech();
  clearVoiceManifestCacheForTests();
  setAudioUnlockedGlobal(false);
  setTTSEnabledGlobal(true);
  setSfxEnabledGlobal(true);
  setMasterVolumeGlobal(0.7);
  setBrowserTtsFallbackEnabled(false);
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
    instances[0].dispatchEvent(new Event('ended'));
    const stop = tryPlayIntercom(id, vi.fn());
    await flushPromises();
    speak('Higher-priority line.', { voiceLineId: id });
    await flushPromises();
    stop?.();
    expect(instances[1].pause).toHaveBeenCalledOnce();
    expect(instances[2].pause).not.toHaveBeenCalled();
  });
});

describe('speak', () => {
  it('does not construct or play narration before the launch gesture unlocks audio', async () => {
    const synth = installBrowserSpeech();
    const fetchMock = installManifestFetch();
    const { instances, play } = installAudio();
    setAudioUnlockedGlobal(false);

    speak('Dynamic room announcement.');
    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
      allowBrowserFallback: true,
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

    speak('Nell, a lighthouse keeper.');
    speak('Hello from the library.', { voiceLineId: 'npc.martha.first-meet.0' });

    expect(synth.speak).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses browser TTS for dynamic text without a voice line id', () => {
    const synth = installBrowserSpeech();

    speak('Dynamic room announcement.');

    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(synth.speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Dynamic room announcement.' })
    );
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
        expect(instances).toHaveLength(i + 1);
        expect(instances[i].src).toBe('/' + ids[i] + '.mp3');
        expect(activity.mock.calls).toEqual([[true]]);
        expect(onEnd).not.toHaveBeenCalled();
        instances[i].dispatchEvent(new Event('ended'));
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
    const options = { voiceLineId: [id, id], allowBrowserFallback: true, onEnd };
    speak('First line.', options);
    await flushPromises();
    speak('Next line.', options);
    await flushPromises();
    expect(instances[0].pause).toHaveBeenCalledOnce();
    instances[0].dispatchEvent(new Event('ended'));
    instances[0].dispatchEvent(new Event('error'));
    setTTSEnabledGlobal(false);
    expect(instances[1].pause).toHaveBeenCalledOnce();
    instances[1].dispatchEvent(new Event('ended'));
    expect(instances).toHaveLength(2);
    expect(onEnd).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('never starts a cancelled line when the manifest arrives', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { play } = installAudio();
    speak('First line.', { voiceLineId: 'opening.welcome.01', allowBrowserFallback: true });
    setTTSEnabledGlobal(false);
    await flushPromises();
    expect(play).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('ignores a cancelled browser announcement ending under a new recording', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    installAudio();
    const activity = vi.fn();
    const unsubscribe = onNarrationActivity(activity);
    try {
      speak('The reading room.');
      const announcement = synth.speak.mock.calls[0][0];
      announcement.onstart();
      speak('First line.', { voiceLineId: 'opening.welcome.01' });
      await flushPromises();
      announcement.onend();
      announcement.onerror();
      expect(activity.mock.calls).toEqual([[true], [false], [true]]);
    } finally {
      unsubscribe();
    }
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

  it('falls back to one complete utterance if any room clip is missing', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    const text = 'Look here. The reading room.';
    speak(text, { voiceLineId: ['opening.welcome.01', 'missing.room'], allowBrowserFallback: true });
    await flushPromises();
    expect(instances).toHaveLength(0);
    expect(synth.speak).toHaveBeenCalledWith(expect.objectContaining({ text }));
  });

  it('handles a recording that fails after playback has begun', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch();
    const { instances } = installAudio();
    const onEnd = vi.fn();
    speak('The refectory.', { voiceLineId: 'opening.welcome.01', allowBrowserFallback: true, onEnd });
    await flushPromises();
    instances[0].dispatchEvent(new Event('error'));
    instances[0].dispatchEvent(new Event('ended'));
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();
    synth.speak.mock.calls[0][0].onend();
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('does not fall back to browser TTS for missing local clips by default', async () => {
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

  it('falls back to browser TTS for missing clips when explicitly allowed', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch({ ...voiceManifest, clips: [] });
    installAudio();

    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
      allowBrowserFallback: true,
    });
    await flushPromises();

    expect(synth.speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Welcome aboard the Starship Alexandria.' })
    );
  });

  it('falls back to browser TTS for missing clips when global fallback is enabled', async () => {
    const synth = installBrowserSpeech();
    installManifestFetch({ ...voiceManifest, clips: [] });
    installAudio();
    setBrowserTtsFallbackEnabled(true);

    speak('Welcome aboard the Starship Alexandria.', {
      voiceLineId: 'opening.welcome.01',
      allowBrowserFallback: false,
    });
    await flushPromises();

    expect(synth.speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Welcome aboard the Starship Alexandria.' })
    );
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
