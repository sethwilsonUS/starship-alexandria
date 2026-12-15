/**
 * Browser/local narration + lightweight sound effects.
 *
 * The module starts locked on every page load. `unlockAudioSystem()` must be
 * called from the launch button's user gesture before any browser audio API is
 * created or used.
 */

import { createRecoveryChime } from '@/game/audio/recoveryChime';
import { findVoiceClip, loadVoiceManifest } from './voiceManifest';

// Global TTS state - avoids circular import with store
let ttsEnabled = true;
let sfxEnabled = true;
let audioUnlocked = false;
let masterVolume = 0.7;
let browserTtsFallbackEnabled = false;
let activeVoiceAudio: HTMLAudioElement | null = null;
let speechRequestId = 0;
// The intercom must also yield while a voice is loading, before music ducks.
let speechPending = false;
const e2eAudioMuted = process.env.NEXT_PUBLIC_E2E === '1';

export function setTTSEnabledGlobal(enabled: boolean): void {
  if (ttsEnabled && !enabled) cancelSpeech();
  ttsEnabled = enabled;
}

export function getTTSEnabled(): boolean {
  return ttsEnabled;
}

export function setSfxEnabledGlobal(enabled: boolean): void {
  sfxEnabled = enabled;
  updateChimeVolume();
}

export function setMasterVolumeGlobal(volume: number): void {
  masterVolume = Number.isFinite(volume)
    ? Math.min(1, Math.max(0, volume))
    : 0;
  updateChimeVolume();
  if (activeVoiceAudio) activeVoiceAudio.volume = masterVolume;
}

export function setAudioUnlockedGlobal(unlocked: boolean): void {
  audioUnlocked = unlocked;
  updateChimeVolume();
  if (!unlocked) cancelSpeech();
}

/**
 * Unlock audio from a real pointer/keyboard gesture. Existing Web Audio
 * contexts are resumed here; none are constructed before this call.
 */
export function unlockAudioSystem(): void {
  audioUnlocked = true;
  const context = getAudioContext();
  if (context?.state === 'suspended') void context.resume().catch(() => {});
}

export function setBrowserTtsFallbackEnabled(enabled: boolean): void {
  browserTtsFallbackEnabled = enabled;
}

export interface SpeakOptions {
  voiceLineId?: string | readonly string[];
  /** Only set by an explicit Play button, never by an automatic announcement. */
  manualPlayback?: boolean;
  allowBrowserFallback?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/**
 * Narration activity broadcast: AudioDirector ducks its loop channels while a
 * voice (recorded clip or browser TTS) is speaking. Kept as a subscription so
 * this module never imports the audio layer (avoids an import cycle).
 */
type NarrationListener = (active: boolean) => void;
const narrationListeners = new Set<NarrationListener>();
let narrationActive = false;

export function onNarrationActivity(listener: NarrationListener): () => void {
  narrationListeners.add(listener);
  return () => narrationListeners.delete(listener);
}

function setNarrationActive(active: boolean): void {
  speechPending = false;
  if (narrationActive === active) return;
  narrationActive = active;
  narrationListeners.forEach((listener) => listener(active));
}

/** A recorded ship sound on the shared voice channel. Return null to defer
 * while another voice has priority. A silent ship still gets the caption. */
export function tryPlayIntercom(lineId: string, onStart: (durationMs: number) => void): (() => void) | null {
  if (!audioUnlocked || speechPending || narrationActive) return null;
  if (!sfxEnabled || masterVolume <= 0) return () => {};

  const id = ++speechRequestId;
  void speakLocalVoiceLine([lineId], '', id, {
    onStart: () => {
      const seconds = activeVoiceAudio?.duration ?? 0;
      onStart(Number.isFinite(seconds) ? seconds * 1000 : 0);
    },
  });
  return () => {
    // A conversation may already have claimed the channel.
    if (id === speechRequestId && (speechPending || narrationActive)) cancelSpeech();
  };
}

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  return window.speechSynthesis;
}

export function speak(text: string, options: SpeakOptions = {}): void {
  // Playing a line on request must not change the saved automatic narration setting.
  if (!audioUnlocked || (!ttsEnabled && !options.manualPlayback)) return;
  const trimmedText = text.trim();
  if (!trimmedText) return;

  const requestId = ++speechRequestId;
  cancelCurrentPlayback();
  if (options.voiceLineId) {
    const ids = typeof options.voiceLineId === 'string' ? [options.voiceLineId] : options.voiceLineId;
    void speakLocalVoiceLine(ids, trimmedText, requestId, options);
  } else {
    speakWithBrowserTts(trimmedText, requestId, options);
  }
}

/** Track just this utterance, including the wait for the browser to start it. */
export function speakAnnouncement(text: string) {
  const previous = speechRequestId;
  let finished = false;
  const finish = () => { finished = true; };
  speak(text, { onEnd: finish, onError: finish });
  const id = speechRequestId;
  // Disabling speech or starting dialogue invalidates the request. Browsers
  // don't reliably fire an end event for cancelled utterances.
  const pending = () => previous !== id && !finished && id === speechRequestId;
  return {
    pending,
    cancel: () => { if (pending()) cancelSpeech(); },
  };
}

async function speakLocalVoiceLine(
  ids: readonly string[],
  fallbackText: string,
  requestId: number,
  options: SpeakOptions,
): Promise<void> {
  speechPending = true;
  const manifest = await loadVoiceManifest();
  if (requestId !== speechRequestId) return;

  const fallback = () => {
    setNarrationActive(false);
    if (fallbackText && (options.allowBrowserFallback || browserTtsFallbackEnabled)) {
      speakWithBrowserTts(fallbackText, requestId, options);
    } else {
      options.onError?.();
    }
  };

  // Check the whole sequence before starting. A hint must never point to only
  // some of the rooms because one recording was omitted from the manifest.
  const paths: string[] = [];
  if (!manifest || !ids.length) return fallback();
  for (const id of ids) {
    const clip = findVoiceClip(manifest, id);
    if (!clip) return fallback();
    paths.push(clip.path);
  }

  // One request owns the entire line. Stale end/error events after skipping a
  // line must neither start the next clip nor unduck music under a new voice.
  const play = async (index: number) => {
    if (requestId !== speechRequestId) return;
    let audio: HTMLAudioElement;
    try {
      audio = new Audio(paths[index]);
    } catch {
      return fallback();
    }
    audio.volume = masterVolume;
    audio.muted = e2eAudioMuted;
    activeVoiceAudio = audio;
    const current = () => requestId === speechRequestId && activeVoiceAudio === audio;
    const failed = () => {
      if (!current()) return;
      activeVoiceAudio = null;
      audio.pause();
      fallback();
    };
    audio.addEventListener('error', failed, { once: true });
    audio.addEventListener(
      'ended',
      () => {
        if (!current()) return;
        activeVoiceAudio = null;
        if (index + 1 < paths.length) {
          void play(index + 1);
        } else {
          setNarrationActive(false);
          options.onEnd?.();
        }
      },
      { once: true },
    );
    try {
      await audio.play();
    } catch {
      failed();
      return;
    }
    if (!current()) {
      audio.pause();
      return;
    }
    if (index === 0) {
      setNarrationActive(true);
      options.onStart?.();
    }
  };

  await play(0);
}

function speakWithBrowserTts(text: string, requestId: number, options: SpeakOptions): void {
  const synth = getSynth();
  if (!synth || e2eAudioMuted || typeof SpeechSynthesisUtterance === 'undefined') {
    options.onError?.();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;
  utterance.pitch = 1;
  utterance.volume = masterVolume;
  utterance.onstart = () => {
    if (requestId !== speechRequestId) return;
    setNarrationActive(true);
    options.onStart?.();
  };
  utterance.onend = () => {
    if (requestId !== speechRequestId) return;
    setNarrationActive(false);
    options.onEnd?.();
  };
  utterance.onerror = () => {
    if (requestId !== speechRequestId) return;
    setNarrationActive(false);
    options.onError?.();
  };
  speechPending = true;
  synth.speak(utterance);
}

export function cancelSpeech(): void {
  speechRequestId += 1;
  cancelCurrentPlayback();
}

function cancelCurrentPlayback(): void {
  getSynth()?.cancel();
  if (activeVoiceAudio) {
    activeVoiceAudio.pause();
    activeVoiceAudio.currentTime = 0;
    activeVoiceAudio = null;
  }
  setNarrationActive(false);
}

// Audio context for sound effects
let audioContext: AudioContext | null = null;
let recoveryChime: ReturnType<typeof createRecoveryChime> | undefined;

function updateChimeVolume() {
  recoveryChime?.setVolume(audioUnlocked && sfxEnabled ? masterVolume : 0);
}

function getAudioContext(): AudioContext | null {
  if (
    e2eAudioMuted
    || !audioUnlocked
    || !sfxEnabled
    || masterVolume <= 0
    || typeof window === 'undefined'
  ) return null;
  if (!audioContext) {
    const AudioContextConstructor = window.AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return null;
    try {
      audioContext = new AudioContextConstructor();
    } catch {
      // The browser can expose Web Audio even when no device is available.
      return null;
    }
  }
  return audioContext;
}

let bumpEndsAt = 0;

/** One soft contact per impact. Leave the speech channel alone. */
export function playBumpSound(): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.currentTime < bumpEndsAt) return;
  if (ctx.state === 'suspended') void ctx.resume();

  const now = ctx.currentTime;
  bumpEndsAt = now + 0.1;
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();
  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  // A short attack keeps the contact audible on small speakers without a click.
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(165, now);
  oscillator.frequency.exponentialRampToValueAtTime(72, now + 0.085);
  gainNode.gain.cancelScheduledValues(now);
  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(0.1 * masterVolume, now + 0.003);
  gainNode.gain.linearRampToValueAtTime(0.028 * masterVolume, now + 0.032);
  gainNode.gain.linearRampToValueAtTime(0, bumpEndsAt);
  oscillator.start(now);
  oscillator.stop(bumpEndsAt);
}

export function playRecoveryChime(areaComplete: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    recoveryChime ??= createRecoveryChime(ctx);
    updateChimeVolume();
    recoveryChime.play(areaComplete);
  } catch {
    // A missing audio node must never interrupt pickup cleanup or the reader.
  }
}

export type DiscoveryKind = 'book' | 'journal' | 'map' | 'generic';

/** Each discoverable gets its own small motif so the ear learns the difference. */
const DISCOVERY_MOTIFS: Record<DiscoveryKind, readonly number[]> = {
  // A short D on approach leaves the full melody for actually taking the fragment.
  book: [587.33],
  journal: [392, 494, 587],
  map: [523, 659],
  generic: [440, 554, 659],
};

/**
 * Play a gentle chime when discovering something.
 */
export function playDiscoveryChime(kind: DiscoveryKind = 'generic'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  
  if (ctx.state === 'suspended') {
    ctx.resume();
  }
  
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);
  
  // Pleasant ascending motif, one note every 100ms
  const motif = DISCOVERY_MOTIFS[kind];
  oscillator.type = 'sine';
  motif.forEach((frequency, index) => {
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime + index * 0.1);
  });
  const sustainEnd = kind === 'book' ? 0.16 : motif.length * 0.1 + 0.1;
  
  gainNode.gain.cancelScheduledValues(ctx.currentTime);
  if (kind === 'book') {
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.1 * masterVolume, ctx.currentTime + 0.006);
  } else {
    gainNode.gain.setValueAtTime(0.2 * masterVolume, ctx.currentTime);
    gainNode.gain.setValueAtTime(0.2 * masterVolume, ctx.currentTime + sustainEnd - 0.2);
  }
  gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + sustainEnd);
  
  oscillator.start(ctx.currentTime);
  oscillator.stop(ctx.currentTime + sustainEnd);
}

type UiCueName = 'confirm' | 'select' | 'close' | 'page-turn-1' | 'page-turn-2' | 'book-open';

const UI_CUE_FILES: Record<UiCueName, string> = {
  confirm: 'ui-confirm',
  select: 'ui-select',
  close: 'ui-close',
  'page-turn-1': 'page-turn-1',
  'page-turn-2': 'page-turn-2',
  'book-open': 'book-open',
};

let uiCuePreferredExtension: 'ogg' | 'mp3' | null = null;

/**
 * Small interface cues for the HTML overlays, which live outside Phaser's
 * sound system. Follows the same policy as the synthesized chimes: silent
 * until the launch gesture, gated by the sound-effects preference.
 */
export function playUiCue(name: UiCueName, volume = 0.4): void {
  if (e2eAudioMuted || !audioUnlocked || !sfxEnabled) return;
  if (typeof Audio === 'undefined') return;
  if (!uiCuePreferredExtension) {
    const probe = new Audio();
    uiCuePreferredExtension = probe.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
  }
  const audio = new Audio(`/game-assets/audio/cues/${UI_CUE_FILES[name]}.${uiCuePreferredExtension}`);
  audio.volume = Math.min(1, masterVolume * volume);
  void audio.play().catch(() => {
    // UI cues are decoration; a blocked or missing clip stays silent.
  });
}

/** Short, incidental sounds yield to narration, including a pending voice download. */
export function quietEffectsBus() {
  if (speechPending || narrationActive) return;
  const context = getAudioContext();
  if (!context || context.state !== 'running') return;
  return { context, masterVolume };
}
