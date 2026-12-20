/**
 * Recorded narration + lightweight sound effects.
 *
 * The module starts locked on every page load. `unlockAudioSystem()` must be
 * called from the launch button's user gesture before any browser audio API is
 * created or used.
 */

import { createRecoveryChime } from '@/game/audio/recoveryChime';
import { findVoiceClip, loadVoiceManifest, type VoiceClip } from './voiceManifest';

// Shared audio preferences avoid a circular import with the store.
let ttsEnabled = true;
let sfxEnabled = true;
let audioUnlocked = false;
let masterVolume = 0.7;
// The voice channel needs at most two players, the current recording and
// one preload. Keep them separate from overlapping, independent UI sounds.
const idlePlayers: HTMLAudioElement[] = [];
let activeVoice: { audio: HTMLAudioElement; release: () => void } | undefined;
let nextVoice: HTMLAudioElement | undefined;
let hintDelay: ReturnType<typeof setTimeout> | undefined;
let speechRequestId = 0;
let onPlaybackCancelled: (() => void) | undefined;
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
  if (activeVoice) activeVoice.audio.volume = masterVolume;
}

export function setAudioUnlockedGlobal(unlocked: boolean): void {
  audioUnlocked = unlocked;
  updateChimeVolume();
  if (!unlocked) {
    cancelSpeech();
    idlePlayers.length = 0;
  }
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

/** Only single-recording book readings pause and resume. Other controls
 * stop or replay their entire sequence. */
export interface ReadingControls {
  pause: () => void;
  resume: () => void;
}

export interface SpeakOptions {
  voiceLineId: string | readonly string[];
  /** Only set by an explicit Play button, never by an automatic announcement. */
  manualPlayback?: boolean;
  onStart?: (controls: ReadingControls) => void;
  onEnd?: () => void;
  onError?: () => void;
  onCancel?: () => void;
}

/**
 * Narration activity broadcast: AudioDirector ducks its loop channels while a
 * recording is playing. Kept as a subscription so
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

/** Optional asides must yield to navigation, including a clip that is still loading. */
export function isNarrationBusy(): boolean {
  return speechPending || narrationActive || !!activeVoice;
}

/** A recorded ship sound on the shared voice channel. Return null to defer
 * while another voice has priority. A silent ship still gets the caption. */
export function tryPlayIntercom(lineId: string, onStart: (durationMs: number) => void): (() => void) | null {
  if (!audioUnlocked || isNarrationBusy()) return null;
  if (!sfxEnabled || masterVolume <= 0) return () => {};

  const id = ++speechRequestId;
  void speakLocalVoiceLine(id, {
    voiceLineId: lineId,
    onStart: () => {
      const seconds = activeVoice?.audio.duration ?? 0;
      onStart(Number.isFinite(seconds) ? seconds * 1000 : 0);
    },
  });
  return () => {
    // A conversation may already have claimed the channel.
    if (id === speechRequestId && (speechPending || narrationActive)) cancelSpeech();
  };
}

function startSpeech(text: string, options: SpeakOptions): number | undefined {
  if (!audioUnlocked || (!ttsEnabled && !options.manualPlayback) || !text.trim()) return;
  const requestId = ++speechRequestId;
  cancelCurrentPlayback();
  // The displaced control can start a newer request during cancellation.
  if (requestId !== speechRequestId) return;
  onPlaybackCancelled = options.onCancel;
  void speakLocalVoiceLine(requestId, options);
  return requestId;
}

/** The returned cleanup owns only this request, even if a new line starts
 * before the previous control or proximity prompt leaves the screen. */
export function speak(text: string, options: SpeakOptions): () => void {
  const requestId = startSpeech(text, options);
  return () => {
    if (requestId === speechRequestId) cancelSpeech();
  };
}

/** Track a whole announcement, including the wait for its first recording. */
export function speakAnnouncement(text: string, voiceLineId: SpeakOptions['voiceLineId']) {
  let finished = false;
  const finish = () => { finished = true; };
  const id = startSpeech(text, { voiceLineId, onEnd: finish, onError: finish });
  // A new line or a change in settings can cancel playback without an end event.
  const pending = () => !finished && id === speechRequestId;
  return {
    pending,
    cancel: () => { if (pending()) cancelSpeech(); },
  };
}

function prepareVoice(path: string) {
  const audio = idlePlayers.pop() ?? new Audio();
  audio.preload = 'auto';
  audio.src = path;
  return audio;
}

function releaseVoice(audio: HTMLAudioElement) {
  // Abort pending downloads and play promises, and reset the bookmark. An
  // empty src string can request the document itself in some browsers.
  audio.removeAttribute('src');
  audio.load();
  idlePlayers.push(audio);
}

function clearVoiceQueue() {
  clearTimeout(hintDelay);
  hintDelay = undefined;
  if (nextVoice) {
    releaseVoice(nextVoice);
    nextVoice = undefined;
  }
  if (activeVoice) {
    activeVoice.audio.pause();
    activeVoice.release();
  }
}

async function speakLocalVoiceLine(requestId: number, options: SpeakOptions): Promise<void> {
  speechPending = true;
  const manifest = await loadVoiceManifest();
  if (requestId !== speechRequestId) return;

  const unavailable = () => {
    clearVoiceQueue();
    onPlaybackCancelled = undefined;
    setNarrationActive(false);
    options.onError?.();
  };

  // Check the complete sequence before starting. Never skip a missing
  // digit, destination or choice, or switch to a system voice.
  const ids = typeof options.voiceLineId === 'string' ? [options.voiceLineId] : options.voiceLineId;
  if (!manifest || !ids?.length) return unavailable();
  const clips: VoiceClip[] = [];
  for (const id of ids) {
    const clip = findVoiceClip(manifest, id);
    if (!clip) return unavailable();
    clips.push(clip);
  }

  const play = async (index: number, alternate?: string) => {
    if (requestId !== speechRequestId) return;
    const clip = clips[index];
    let audio: HTMLAudioElement;
    try {
      audio = nextVoice ?? prepareVoice(alternate ?? clip.path);
      nextVoice = undefined;
    } catch {
      return unavailable();
    }
    audio.volume = masterVolume;
    audio.muted = e2eAudioMuted;
    // Even within one request the same element can play several clips.
    // Each play owns a distinct release function and controls.
    const release = () => {
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
      activeVoice = undefined;
      releaseVoice(audio);
    };
    const current = () => requestId === speechRequestId && activeVoice?.release === release;
    let started = false;
    const failed = () => {
      if (!current()) return;
      // A network or decoder error can leave the other rendition usable.
      // Never restart a long reading in the middle or retry a blocked gesture.
      const ogg = clip.formats?.find((format) => format.format === 'ogg');
      if (!alternate && !started && !audio.currentTime && audio.error && ogg && audio.canPlayType?.('audio/ogg; codecs="vorbis"')) {
        clearVoiceQueue();
        void play(index, ogg.path);
      } else {
        unavailable();
      }
    };
    // Ignore events queued for a previous source on this player.
    const onError = () => { if (audio.error) failed(); };
    const onEnded = () => {
      if (!current() || !audio.ended) return;
      release();
      if (index + 1 < clips.length) {
        // Leave a breath before instructions, especially after a vault code.
        // play() still checks ownership if the player advances in this pause.
        if (/^story\.(controls|choice)\./.test(ids[index + 1])) {
          hintDelay = setTimeout(() => {
            hintDelay = undefined;
            void play(index + 1);
          }, 260);
        } else {
          void play(index + 1);
        }
      } else {
        onPlaybackCancelled = undefined;
        setNarrationActive(false);
        options.onEnd?.();
      }
    };
    activeVoice = { audio, release };
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);
    // A preload may have failed while the previous clip was playing, before
    // we started listening. Some network errors leave play() pending.
    if (audio.error) return failed();
    try {
      await audio.play();
    } catch {
      failed();
      return;
    }
    // Cancellation already stopped this recording. Its player may be
    // speaking a different line by the time the old promise settles.
    if (!current()) return;
    started = true;
    if (index === 0) {
      setNarrationActive(true);
      if (!current()) return;
      // Pausing can reject an outstanding play() even after a later resume.
      // Only the latest attempt may change ducking or report a failure.
      let attempt = 0;
      options.onStart?.({
        pause: () => {
          if (!current()) return;
          attempt++;
          audio.pause();
          setNarrationActive(false);
        },
        resume: () => {
          if (!current()) return;
          const token = ++attempt;
          speechPending = true;
          void audio.play().then(() => {
            if (token === attempt && current() && !audio.paused) setNarrationActive(true);
          }, () => {
            if (token === attempt) failed();
          });
        },
      });
    }
    if (current() && index + 1 < clips.length) {
      try {
        nextVoice = prepareVoice(clips[index + 1].path);
      } catch {
        // Try again when playback reaches this clip.
      }
    }
  };

  await play(0);
}

export function cancelSpeech(): void {
  speechRequestId += 1;
  cancelCurrentPlayback();
}

function cancelCurrentPlayback(): void {
  const notify = onPlaybackCancelled;
  onPlaybackCancelled = undefined;
  clearVoiceQueue();
  setNarrationActive(false);
  notify?.();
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
