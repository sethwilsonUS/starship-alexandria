import type { FootstepSurface } from '@/game/expeditions';
import { ASSET_KEYS } from '@/game/assets/assetManifest';
import { useGameStore } from '@/store/gameStore';
import { onNarrationActivity } from '@/utils/speech';

export interface AudioPolicyInput {
  audioUnlocked: boolean;
  sfxEnabled: boolean;
  ambienceEnabled: boolean;
  musicEnabled: boolean;
  masterVolume: number;
}

export function resolveAudioPolicy(input: AudioPolicyInput): {
  sfxVolume: number;
  ambienceVolume: number;
  musicVolume: number;
} {
  const master = Math.min(1, Math.max(0, input.masterVolume));
  if (!input.audioUnlocked) return { sfxVolume: 0, ambienceVolume: 0, musicVolume: 0 };
  return {
    sfxVolume: input.sfxEnabled ? master : 0,
    ambienceVolume: input.ambienceEnabled ? master : 0,
    musicVolume: input.musicEnabled ? master : 0,
  };
}

type VolumeSound = Phaser.Sound.BaseSound & {
  volume: number;
  setVolume: (value: number) => VolumeSound;
};

type SoundBackendState = {
  pendingRemove?: boolean;
  volumeNode?: { gain: unknown } | null;
};

let visibilityListenerInstalled = false;
let policyListenerInstalled = false;
const fades = new WeakMap<VolumeSound, () => void>();

/** While narration speaks, the loop channels sit back at this fraction. */
const NARRATION_DUCK_FACTOR = 0.35;
let narrationDucked = false;
let quietViews = 0;

function currentPolicy() {
  // E2E exercises audio policy and asset requests without sending output to
  // the workstation's speakers. Production bundles inline this as false.
  if (process.env.NEXT_PUBLIC_E2E === '1') {
    return { sfxVolume: 0, ambienceVolume: 0, musicVolume: 0 };
  }
  const state = useGameStore.getState();
  return resolveAudioPolicy({
    audioUnlocked: state.session.audioUnlocked,
    sfxEnabled: state.settings.sfxEnabled,
    ambienceEnabled: state.settings.ambienceEnabled,
    musicEnabled: state.settings.musicEnabled,
    masterVolume: state.settings.masterVolume,
  });
}

export function playCue(scene: Phaser.Scene, key: string, baseVolume = 1): void {
  const volume = currentPolicy().sfxVolume * baseVolume;
  if (volume <= 0) return;
  scene.sound.play(key, { volume });
}

/** The lock answers immediately, just before the dialogue starts speaking. */
export function playVaultLatch(scene: Phaser.Scene, result: 'open' | 'locked'): void {
  const { vaultOpen, vaultLocked } = ASSET_KEYS.audio.cues;
  const key = result === 'open' ? vaultOpen : vaultLocked;
  if (!scene.cache.audio.exists(key)) return;
  const { narrationEnabled } = useGameStore.getState().settings;
  try {
    playCue(scene, key, narrationEnabled ? 0.48 : 0.6);
  } catch {
    // A lost audio backend must never interrupt the vault dialogue or reward.
  }
}

interface StepBag {
  remaining: string[];
  last: string;
}

const footstepBags = new WeakMap<Phaser.Scene, Partial<Record<FootstepSurface, StepBag>>>();

/** Draw each take once per surface, keeping the last one out of the next draw even after a refill. */
export function playFootstep(scene: Phaser.Scene, surface: FootstepSurface): void {
  const volume = currentPolicy().sfxVolume;
  if (volume <= 0) return;

  let bags = footstepBags.get(scene);
  if (!bags) {
    bags = {};
    footstepBags.set(scene, bags);
  }
  const bag = bags[surface] ??= { remaining: [], last: '' };
  if (!bag.remaining.length) bag.remaining = [...ASSET_KEYS.audio.footsteps[surface]];
  const choices = bag.remaining.filter((key) => key !== bag.last);
  bag.last = choices[Math.floor(Math.random() * choices.length)];
  bag.remaining.splice(bag.remaining.indexOf(bag.last), 1);

  // Vary the weight of the landing without moving it off the animation's contact frame.
  scene.sound.play(bag.last, {
    volume: volume * (0.39 + Math.random() * 0.06),
    rate: 0.97 + Math.random() * 0.06,
  });
}

/**
 * A persistent looping channel (ambience bed or music pad) with crossfade,
 * tab-visibility pause, and live policy tracking.
 */
interface LoopChannel {
  start(scene: Phaser.Scene, key: string): void;
  stop(scene: Phaser.Scene): void;
  syncPolicy(): void;
  input(scene: Phaser.Scene): GainNode | undefined;
}

function createLoopChannel(volumeScale: number, selectVolume: (policy: ReturnType<typeof currentPolicy>) => number): LoopChannel {
  let current: (VolumeSound & { muteNode?: GainNode }) | null = null;
  let currentKey: string | null = null;
  let requested: { scene: Phaser.Scene; key: string } | null = null;
  const activeSounds = new Set<VolumeSound>();

  const targetVolume = () =>
    quietViews ? 0 : selectVolume(currentPolicy()) * volumeScale * (narrationDucked ? NARRATION_DUCK_FACTOR : 1);

  const destroySound = (sound: VolumeSound) => {
    if (!activeSounds.delete(sound)) return;
    if (sound === current) {
      current = null;
      currentKey = null;
    }
    cancelFade(sound);
    try {
      sound.stop();
    } catch {
      // The backend was never fully initialized.
    }
    try {
      sound.destroy();
    } catch {
      // Nothing further to release.
    }
  };

  const start = (scene: Phaser.Scene, key: string) => {
    requested = { scene, key };
    installVisibilityListener();
    installPolicyListener();
    const volume = targetVolume();
    if (volume <= 0 || (typeof document !== 'undefined' && document.hidden)) {
      // The next unmute must start the requested bed, even when the scene
      // changed while silent and there was no audible crossfade.
      if (current && currentKey !== key) destroySound(current);
      return;
    }

    if (current && currentKey === key) {
      syncPolicy();
      return;
    }

    const previous = current;
    const previousKey = currentKey;
    let next: VolumeSound;
    try {
      next = scene.sound.add(key, { loop: true, volume: 0 }) as VolumeSound;
    } catch {
      return;
    }
    current = next;
    currentKey = key;
    activeSounds.add(next);
    try {
      if (!next.play()) {
        destroySound(next);
        current = previous;
        currentKey = previousKey;
        return;
      }
    } catch {
      destroySound(next);
      current = previous;
      currentKey = previousKey;
      return;
    }
    fadeSound(scene, next, volume, 700, destroySound);
    if (previous) fadeSound(scene, previous, 0, 500, destroySound);
  };

  const stop = (scene: Phaser.Scene) => {
    requested = null;
    const sound = current;
    if (!sound) return;
    current = null;
    currentKey = null;
    fadeSound(scene, sound, 0, 350, destroySound);
  };

  const syncPolicy = () => {
    const sound = current;
    const volume = targetVolume();
    const hidden = typeof document !== 'undefined' && document.hidden;
    for (const outgoing of activeSounds) {
      if (outgoing === sound) continue;
      safeSetVolume(outgoing, 0);
      try {
        if (outgoing.isPlaying) outgoing.pause();
      } catch {
        // A destroyed outgoing backend needs no further policy work.
      }
      destroySound(outgoing);
    }
    if (!sound) {
      if (volume > 0 && !hidden && requested) {
        const { scene, key } = requested;
        start(scene, key);
      }
      return;
    }
    cancelFade(sound);
    if (volume <= 0 || hidden) {
      if (!safeSetVolume(sound, 0)) {
        destroySound(sound);
        return;
      }
      try {
        if (sound.isPlaying) sound.pause();
      } catch {
        destroySound(sound);
      }
      return;
    }

    if (!safeSetVolume(sound, volume)) {
      destroySound(sound);
      return;
    }
    try {
      if (sound.isPaused) sound.resume();
    } catch {
      destroySound(sound);
    }
  };

  function input(scene: Phaser.Scene) {
    if (requested?.scene !== scene || !current?.isPlaying || targetVolume() <= 0) return;
    return current.muteNode;
  }

  return { start, stop, syncPolicy, input };
}

const ambienceChannel = createLoopChannel(0.18, (policy) => policy.ambienceVolume);
const musicChannel = createLoopChannel(0.14, (policy) => policy.musicVolume);
const loopChannels = [ambienceChannel, musicChannel];

/** Route a local accent through the playing bed's mute, volume and ducking
 * nodes. HTML audio and silent backends simply keep the original loop. */
export const ambienceInput = ambienceChannel.input;

// A Web Audio accent connected to the same gain node has its own source.
// Pausing the loop alone would leave that source playing or ready to resume.
const roomCues = new Map<Phaser.Scene, () => void>();
export function onAmbienceStop(scene: Phaser.Scene, stop: () => void) {
  roomCues.set(scene, stop);
  return () => { if (roomCues.get(scene) === stop) roomCues.delete(scene); };
}

/** Give a short film or silent print the room without changing saved preferences. */
export function quietRoom() {
  quietViews++;
  for (const stop of roomCues.values()) stop();
  for (const channel of loopChannels) channel.syncPolicy();
  return () => {
    quietViews--;
    for (const channel of loopChannels) channel.syncPolicy();
  };
}

export function startAmbience(scene: Phaser.Scene, key: string): void {
  ambienceChannel.start(scene, key);
}

export function stopAmbience(scene: Phaser.Scene): void {
  roomCues.get(scene)?.();
  ambienceChannel.stop(scene);
}

export function startMusic(scene: Phaser.Scene, key: string): void {
  musicChannel.start(scene, key);
}

export function stopMusic(scene: Phaser.Scene): void {
  musicChannel.stop(scene);
}

/** Narration ducking: the beds sit back while a voice speaks, then recover. */
export function setNarrationDucking(active: boolean): void {
  if (narrationDucked === active) return;
  narrationDucked = active;
  for (const channel of loopChannels) channel.syncPolicy();
}

onNarrationActivity(setNarrationDucking);

function fadeSound(
  scene: Phaser.Scene,
  sound: VolumeSound,
  target: number,
  durationMs: number,
  destroySound: (sound: VolumeSound) => void,
): void {
  cancelFade(sound);
  if (!hasUsableVolumeBackend(sound)) return destroySound(sound);
  let start: number;
  try {
    start = Number.isFinite(sound.volume) ? sound.volume : 0;
  } catch {
    return destroySound(sound);
  }

  // Sounds live on the game, but the clock driving a fade belongs to a
  // scene. If its clock goes away, the last tick will never release the
  // outgoing sound. Preserve the current bed for the next crossfade.
  let timer: Phaser.Time.TimerEvent | undefined;
  const cancel = () => {
    fades.delete(sound);
    scene.events.off('shutdown', finish);
    timer?.remove(false);
  };
  const finish = () => {
    if (fades.get(sound) !== cancel) return;
    cancel();
    if (target === 0) destroySound(sound);
  };
  fades.set(sound, cancel);
  scene.events.once('shutdown', finish);

  const steps = 14;
  let step = 0;
  timer = scene.time.addEvent({
    delay: durationMs / steps,
    repeat: steps - 1,
    callback: () => {
      if (fades.get(sound) !== cancel) return;
      const volume = start + (target - start) * (++step / steps);
      if (!safeSetVolume(sound, volume)) return destroySound(sound);
      if (step === steps) finish();
    },
  });
}

function safeSetVolume(sound: VolumeSound, value: number): boolean {
  if (!hasUsableVolumeBackend(sound)) return false;
  try {
    sound.setVolume(value);
    return true;
  } catch {
    // Phaser's no-audio/partially initialized WebAudio backends may expose a
    // sound object without a gain node. Silence is the accessible fallback.
    return false;
  }
}

function hasUsableVolumeBackend(sound: VolumeSound): boolean {
  const backend = sound as VolumeSound & SoundBackendState;
  if (backend.pendingRemove) return false;
  return !('volumeNode' in backend) || backend.volumeNode !== null;
}

function cancelFade(sound: VolumeSound): void {
  fades.get(sound)?.();
}

function installPolicyListener(): void {
  if (policyListenerInstalled) return;
  policyListenerInstalled = true;
  useGameStore.subscribe((state, previousState) => {
    const policyChanged =
      state.session.audioUnlocked !== previousState.session.audioUnlocked
      || state.settings.ambienceEnabled !== previousState.settings.ambienceEnabled
      || state.settings.musicEnabled !== previousState.settings.musicEnabled
      || state.settings.masterVolume !== previousState.settings.masterVolume;
    if (policyChanged) {
      for (const channel of loopChannels) channel.syncPolicy();
    }
  });
}

function installVisibilityListener(): void {
  if (visibilityListenerInstalled || typeof document === 'undefined') return;
  visibilityListenerInstalled = true;
  document.addEventListener('visibilitychange', () => {
    for (const channel of loopChannels) channel.syncPolicy();
  });
}
